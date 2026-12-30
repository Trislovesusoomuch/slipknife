// Game loop, player, weapons, match flow and interface.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, rand, pick, wrapPi, Body, MOVE, H } from './core.js';
import { buildWorld, SUN, MAPS } from './world.js';
import { GUNS, KNIVES, FINISHES, GRIPS, ANIMS, GLOVES, ViewModel, knifeModel, finishMaterial, poseKnife } from './view.js';
import { Actor, COLORS, OPS, OUTFITS, fitOut, botOutfit } from './actor.js';
import { hasShape, growShape } from './body.js';
import { Brain, SKILL } from './bot.js';
import { FX, Cloud } from './fx.js';
import { Post, DynShadow, DYN, cloudAt } from './post.js';
import { CAMOS, camoTex, camoSwatch } from './tex.js';
import { gunModel, markTex, MARK } from './guns.js';
import { breathe } from './core.js';
import { tuned, PERKS, THROWS } from './loadout.js';
import { Thrown } from './thrown.js';
import { net, send, join, leave, pulse, sample, viewTime } from './net.js';
import { look as aimLook, drop as aimDrop } from './aim.js';
import { HIT, bodies, hurt, blast, slash } from './combat.js';
import { FX as RULES } from './abuse.js'; import { fun, setFx, feel, stunt, banner } from './stunts.js';
import { MODES, given, onKill, score, rank } from './modes.js';
import { save, store, level, unlocked, track, freshDay, connect, className, STREAKS, cloud } from './profile.js';
import { ui, draw as drawUI, tab, bind, openMp, openMove, card, esc, $ } from './ui.js';
import { medal } from './medals.js';
import { initAudio, buildAudio, play, setVolume, ear } from './audio.js';
import { mobile, phoneName, guard, awake, bigScreen, buzz } from './device.js';
import { touch, begin, place, clear as liftAll, setTouch, editLayout, label, flag } from './touch.js';
const show = (e, v) => { if (e._o !== v) { e._o = v; e.style.opacity = v; } }, text = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } };

/* ---------- renderer ---------- */
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(72, 1, .06, 1500); cam.rotation.order = 'YXZ';
// phones keep their own graphics choice, so playing on one never changes your computer
const QK = mobile ? 'mq' : 'quality', fast = () => save[QK] === 'fast';
let scale = 1, W = 1, HH = 1; const maxPR = () => Math.min(devicePixelRatio || 1, ultra() ? 2 : fast() ? (mobile ? 1.4 : 1) : 1.5);
function resize() { W = innerWidth || 1; HH = innerHeight || 1; renderer.setPixelRatio(maxPR() * scale); renderer.setSize(W, HH, false); cam.aspect = W / HH; cam.updateProjectionMatrix(); stillFor = ''; if (vm) { vm.cam.aspect = W / HH; vm.cam.updateProjectionMatrix(); } }
let vm, world, fx, solids, bench, post, dyn, nukeFx, mine, stillFor = ''; const ultra = () => save[QK] === 'ultra';
function setQuality() { scale = 1; post.sun = world.sun; capped = false; lastMs = slow = slowN = 0; world.ultra(ultra(), fast()); if (fast()) post.drop(); renderer.setClearColor(0x1b2f5e); const n = ultra() ? 2048 : fast() ? 512 : 1024; if (!dyn || dyn.n !== n) { dyn?.rt.dispose(); dyn = new DynShadow(SUN, n); } const s = vm.sun.shadow; if (s.mapSize.x !== n) { s.mapSize.set(n, n); s.map?.dispose(); s.map = null; } resize(); }
const vfov = () => Math.min(95, 2 * Math.atan(Math.tan(save.fov * Math.PI / 360) * 9 / 16) * 180 / Math.PI * (cam.aspect < 1 ? 1.25 : 1));

/* ---------- match state ---------- */
const NAMES = ['kestrel', 'mira_x', 'Tobias', 'noodle', 'salt', 'orbit9', 'Fenn', 'halcyon', 'Pixl', 'juno', 'driftwood', 'Vex', 'marlow', 'quill', 'zephyr', 'Brine'];
const mk = (name, color) => ({ name, color, body: new Body(solids), hp: 100, alive: false, kills: 0, deaths: 0, streak: 0, gun: 'ar', G: tuned('ar'), ammo: 30, rel: 0, cd: 0, pitch: 0, spread: 0, last: 0, shield: 0, respawn: 0, foot: 0, floor: 0, actor: null, brain: null });
let me, fighters = [], state = 'menu', clock = 480, now = 0, mode = 'ffa', lim = 50;
const G = { get oneShot() { return mode === 'one'; }, get fighters() { return fighters; }, get solids() { return solids; }, get nav() { return world.nav; }, pathBudget: 1, skill: () => SKILL[save.skill], fire, reload, melee };
const I = { f: 0, b: 0, l: 0, r: 0, jump: 0, crouch: 0, fire: false, ads: false, mdx: 0, mdy: 0 };
const L = { yaw: 0, pitch: 0, rp: 0, ry: 0, eye: 1.62, roll: 0, kick: 0, shake: 0, fov: 72, slot: 0, lastGun: 0, pistol: 10, primary: 30, multi: 0, multiT: 0, adsT: false, killer: null, showT: 0, slideSnd: 0, eqT: 0, hitT: 9, killT: 9, chain: 0, chainT: -9, thr: 0, hitR: 0, tagT: 0 };
// K is what you spawned with. Editing a class changes the saved one, and you pick it up the next time you spawn.
let K = null; const kit = () => save.classes[save.cls], snap = () => { const c = kit(), n = save.kn[c.knife], w = given(mode, me); if (w) return { ...c, gun: w.gun, side: null, att: {}, thr: null, perk: null, fin: n.fin, hilt: n.grip, camo: { [w.gun]: save.camo[w.gun] } }; return { ...c, att: { ...c.att }, fin: n.fin, hilt: n.grip, camo: { [c.gun]: save.camo[c.gun], [c.side]: save.camo[c.side] } }; };
const curGun = () => L.slot === 1 ? K.side : K.gun, has = p => me.perk === p;
// the player's current gun with every fitted part counted in
const arm = () => { me.gun = curGun(); me.G = tuned(me.gun, L.slot === 1 ? {} : K.att, me.perk); if (mode === 'one') { me.G.mag = 1; me.G.fan = 0; } return me.G; }, held = quick => vm.showGun(me.gun, quick, K.camo[me.gun], me.G);
function carry() { vm.setKnife(K.knife, K.fin, K.hilt); mine.weapon(K.gun, K.camo[K.gun], K.att); }
function equip() { const k = K = snap(); carry(); me.perk = k.perk; me.thr = k.thr; me.sly = has('ghost') ? 2.2 : 1; me.body.glide = has('sprinter') ? .62 : 1; vm.swift = has('hands'); L.thr = 0; if (k.side) L.pistol = tuned(k.side, {}, me.perk).mag; L.bq = 0; }
// set modes hand you a new weapon in the middle of a life
function rearm() { K = snap(); carry(); me.blade = !!given(mode, me)?.blade; L.bq = 0; me.rel = 0; me.cd = 0; L.eqT = .16; L.slot = me.blade ? 2 : 0; arm(); me.ammo = L.primary = me.G.mag; if (me.blade) { L.lastGun = 0; vm.showKnife('draw'); } else held(); play('cloth', .9); }
function botGun(f) { const w = given(mode, f); f.gun = w ? w.gun : pick(BOTGUNS); f.blade = !!w?.blade; f.G = tuned(f.gun); f.ammo = mode === 'one' ? 1 : f.G.mag; f.rel = 0; f.actor.weapon(f.gun, f.camo); f.actor.blade(f.blade); f.brain.bq = 0; }

function spawn(f) {
  let best = null, bs = -1; const T = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 26; i++) { const n = pick(world.nav.nodes); let m = 60, see = 0; for (const o of fighters) { if (o === f || !o.alive) continue; m = Math.min(m, Math.hypot(o.body.x - n.x, o.body.z - n.z)); if (i < 14) { T.x = n.x; T.y = n.y + 1.5; T.z = n.z; Q.x = o.body.x; Q.y = o.body.y + 1.5; Q.z = o.body.z; if (solids.sees(T, Q)) see++; } } const s = Math.min(m, 24) - see * 6 + (i < 14 ? 3 : 0) + rand(3); if (s > bs || !best) { bs = s; best = n; } }
  put(f, best.x, best.y + .02, best.z, Math.atan2(best.x, best.z) + rand(-.4, .4));
}
function put(f, x, y, z, yaw) {
  f.body.put(x, y, z); f.body.yaw = yaw; f.hp = 100; f.alive = true; f.rel = 0; f.cd = 0; f.pitch = 0; f.shield = f === me ? 1.2 : .6; f.streak = 0; f.hold = f.danceT = f.gr = f.noDance = 0; f.last = -9;
  if (f === me) { L.yaw = f.body.yaw; L.pitch = 0; L.slot = 0; equip(); arm(); L.primary = f.G.mag; L.trk = -1; f.ammo = L.primary; f.blade = !!given(mode, f)?.blade; if (f.blade) { L.slot = 2; L.lastGun = 0; vm.showKnife('draw'); } else held(); L.roll = 0; show($('#dead'), 0); }
  else { f.actor.revive(); f.brain.reset(); botGun(f); }
}
const FANCY = ['dune', 'reef', 'crimson', 'tiger', 'carbon', 'marble', 'frost', 'koi', 'ember', 'gold', 'santorini', 'meander', 'leopard', 'splatter', 'topo', 'blossom', 'honey', 'glass', 'poseidon', 'sprinkles'];
function fresh(md) { // a clean slate, for a match here or online
  setFx(null, me); HIT.s = HIT.k = 1;
  mode = md; fighters.forEach(f => { f.kills = f.deaths = f.streak = f.tier = 0; f.alive = false; }); me.name = save.name; L.nukeReady = false; L.nuk = null; L.adsT = 0; nukeFx.stop(); thrown.clear(); post.fin.uniforms.exp1.value = 1; show($('#flash'), 0); $('#medal').className = ''; $('#nuke').className = ''; dressMe(); freshDay(); open0 = unlocked(); known = open0; medals = []; played = 0; save.stats.games++; clock = MODES[mode].time; lim = MODES[mode].limit; xp0 = save.xp; $('#feed').innerHTML = '';
}
function startMatch() {
  fresh(save.mode); names.length = 0; fighters.forEach((f, i) => { if (f === me) return; f.gone = false; if (f.dressed) { f.dressed = ''; f.actor.dress(botOutfit(f.color, i)); } let n; do n = pick(NAMES); while (names.includes(n)); names.push(n); f.name = n; f.camo = Math.random() < .3 ? 'none' : pick(FANCY); }); fighters.forEach(spawn); tips();
}
const tips = () => { if (mode !== 'ffa') hint(MODES[mode].note.replace(/First to \d+/, 'First to ' + lim), 7); else if (net.on && lim !== MODES.ffa.limit) hint(`First to ${lim} kills`, 7); else hint(touch.on ? 'Hold Jump to keep hopping. Tap Slide while running.' : 'Hold Space to keep hopping. Tap Shift while running to slide.', 6); };
const BOTGUNS = ['ar', 'ar', 'ar', 'smg', 'smg', 'smg', 'burst', 'burst', 'lmg', 'lmg', 'lever', 'lever', 'shotgun', 'sniper', 'bread', 'fish'];
const names = []; let xp0 = 0, open0 = new Map(), known = open0, medals = [], played = 0;

/* ---------- combat ---------- */
const D = new THREE.Vector3(), O = { x: 0, y: 0, z: 0 }, HP = { x: 0, y: 0, z: 0 };
const hitF = HIT;
const trace = (from, ox, oy, oz, dx, dy, dz, max) => { solids.ray(ox, oy, oz, dx, dy, dz, max); return bodies(fighters, from, ox, oy, oz, dx, dy, dz, H.t); }; // world first, then bodies in front of it
// tint for tracers; casings and smoke only where a real cartridge went off
const TRC = { burst: [.35, .85, 1.1], disco: 1, fish: [.35, .8, 1.1], bread: [1.2, .75, .35] }, CASE = { ar: 1, smg: 1, pistol: 1, shotgun: 1, burst: 1, lmg: 1 }, HUE = new THREE.Color(), hue = () => { HUE.setHSL(Math.random(), 1, .6); return [HUE.r * 1.3, HUE.g * 1.3, HUE.b * 1.3]; };
function fire(f, fan) {
  const g = f.G, id = f.gun, b = f.body, mine = f === me; if (!g.quiet && now - (f.loud || 0) > .5) { f.loud = now; for (const o of fighters) if (o !== f && o.alive && o.brain && Math.random() < .4 && Math.hypot(o.body.x - b.x, o.body.z - b.z) < 32) o.brain.hear(f); } f.cd = (f.cd > -.03 ? f.cd : 0) + 60 / (fan ? g.fan : g.rpm); if (!RULES.ammo) f.ammo--; const calm = g.settle ? f.hold = Math.min(1, (f.hold || 0) + .05) : 0; const eye = mine ? L.eye : b.h - .18; O.x = b.x; O.y = b.y + eye; O.z = b.z; const yaw = mine ? L.yaw + L.ry : b.yaw, pit = mine ? L.pitch + L.rp : f.pitch;
  const ads = mine ? vm.ads : .5; let sp = lerp(g.hip, g.ads, smooth(ads)) + f.spread * (1 - ads * .7); sp *= 1 - calm * .62; if (fan) sp = g.hip * 2.1; if (mine) sp += (b.g ? 0 : g.hip * .5) * (1 - ads) + b.speed * .0007 * (1 - ads * .75);
  const mx = mine ? cam.position.x + Math.cos(yaw) * .13 * (1 - ads) - Math.sin(yaw) * .55 : b.x - Math.sin(yaw) * .75 + Math.cos(yaw) * .12, my = mine ? cam.position.y - .09 + Math.sin(pit) * .5 : b.y + b.h - .46 + Math.sin(f.pitch) * .6, mz = mine ? cam.position.z - Math.sin(yaw) * .13 * (1 - ads) - Math.cos(yaw) * .55 : b.z - Math.cos(yaw) * .75 - Math.sin(yaw) * .12;
  const hits = new Map(), n = g.pellets || 1, dirs = net.on ? [] : null;
  if (g.shot === 'bolt' || g.shot === 'duck') { const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, y = yaw + Math.cos(a) * r, p = clamp(pit + Math.sin(a) * r, -1.55, 1.55), m = mine ? vm.muzzle(cam, MZ) : MZ.set(mx, my, mz); D.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); dirs?.push(D.toArray()); thrown[g.shot](O, m, D, { ...g, id: f.gun, by: f }, b); }
  else for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, y = yaw + Math.cos(a) * r, p = clamp(pit + Math.sin(a) * r, -1.55, 1.55), cp = Math.cos(p); D.set(-Math.sin(y) * cp, Math.sin(p), -Math.cos(y) * cp); dirs?.push(D.toArray());
    const t = trace(f, O.x, O.y, O.z, D.x, D.y, D.z, 220), x = O.x + D.x * t, yy = O.y + D.y * t, z = O.z + D.z * t;
    if (g.shot !== 'beam' && (n === 1 || i % 3 === 0)) { const m = mine && !g.scope ? vm.muzzle(cam, MZ) : MZ.set(mx, my, mz), c = TRC[f.gun]; fx.tracer(m.x, m.y, m.z, x, yy, z, g.scope ? 420 : 230, c === 1 ? hue() : c); }
    if (hitF.f) { const o = hitF.f, dm = hurt(g, t, hitF.head), e = hits.get(o) || { d: 0, h: false, x, y: yy, z }; e.d += dm; e.h ||= hitF.head; hits.set(o, e); fx.hit(x, yy, z, D.x, D.y, D.z, o === me ? 0xff4f30 : o.color, mine ? 7 : 4); }
    else if (H.p) { HP.x = x; HP.y = yy; HP.z = z; if (g.shot === 'beam') { for (let q = 0; q < 2; q++) fx.put(x, yy, z, H.x * 2 + rand(-1.5, 1.5), H.y * 2 + rand(0, 2), H.z * 2 + rand(-1.5, 1.5), .3, .05, 5, 6, 2.6, .5); } else if (n === 1 || i % 2 === 0) fx.impact(HP, H.x, H.y, H.z); if (!mine && Math.random() < .3) play('ric', .5, 1, HP); }
  }
  if (dirs) send({ t: 'f', s: L.slot, o: at3(O), d: dirs.map(d => d.map(r4)), v: viewTime() }); const dx = D.x, dz = D.z; for (const [o, e] of hits) damage(o, e.d, f, { head: e.h, weapon: g.name, x: e.x, y: e.y, z: e.z, dx, dz, noscope: mine && g.scope && ads < .5 }); for (const [o, e] of hits) if (o.shield <= 0) { if (g.refund && e.h) f.ammo = Math.min(g.mag, f.ammo + 1); if (g.feed) f.hp = Math.min(100, f.hp + g.feed); if (g.dance) groove(o, g.dance); }
  f.spread = Math.min(f.spread + g.hip * .16, g.hip * 1.1);
  if (mine) { play(g.quiet && !g.shot ? 'supp' : id, .75); if (CASE[id]) play('shell', .5); if (g.shot === 'beam') L.rayT = .1; if (g.boost) { const k = g.boost, c = Math.cos(pit); b.vx += Math.sin(yaw) * c * k * .75; b.vz += Math.cos(yaw) * c * k * .75; const up = -Math.sin(pit) * k; if (up > 2.5 || !b.g) { b.vy = Math.max(b.vy, 0) * .4 + up; b.g = false; b.coyote = 0; b.y += .03; } } vm.fire(); L.kick = 1; const cy = Math.cos(yaw), sy = Math.sin(yaw), cw = Math.cos(pit); if (!g.shot) fx.smoke(mx, my, mz, -sy * cw, Math.sin(pit), -cy * cw); if (id === 'bread') for (let q = 0; q < 3; q++) fx.put(mx, my, mz, -sy * 3 + rand(-1, 1), rand(0, 2), -cy * 3 + rand(-1, 1), .5, .012, 9, .9, .6, .25); if (id === 'fish') for (let q = 0; q < 12; q++) fx.put(mx, my, mz, -sy * cw * 7 + rand(-2, 2), Math.sin(pit) * 7 + rand(-1, 2), -cy * cw * 7 + rand(-2, 2), .4, .02, 9, .5, .9, 1.2); if (CASE[id]) fx.shell(cam.position.x + cy * (.17 - ads * .12) - sy * .42, cam.position.y - .1 + Math.sin(pit) * .42 + ads * .05, cam.position.z - sy * (.17 - ads * .12) - cy * .42, cy, -sy); const k = (vm.ads > .5 ? .75 : 1) * (1 - calm * .55); L.rpv = (L.rpv || 0) + g.kick * 17 * k; L.ryv = (L.ryv || 0) + rand(-g.side, g.side) * 15 * k; if (L.slot === 1) L.pistol = f.ammo; else L.primary = f.ammo; }
  else { play(id, .8, 1, b); fx.flash(mx, my, mz); f.actor.recoil = 1; if (mode === 'one' && f.ammo <= 0) f.actor.blade(true); }
}
const MZ = new THREE.Vector3(), RLD = { bow: ['ratchet', 'catch'], beam: ['vent', 'hum'], duck: ['squeak', 'squeak'], bread: ['crunch', 'crunch'], fish: ['slap', 'slap'], disco: ['click', 'magin'], rev: ['click', 'ratchet'] };
// Disco Fever: enough hits and they cannot help themselves
const r4 = v => Math.round(v * 1e4) / 1e4, at3 = o => [r4(o.x), r4(o.y), r4(o.z)];
function groove(o, n) { if (net.on || o === me || !o.alive || o.danceT > 0 || now < (o.noDance || 0)) return; o.gr = now - (o.grT || -9) < 4 ? (o.gr || 0) + 1 : 1; o.grT = now; if (o.gr < n) return; o.gr = 0; o.danceT = 2.4; o.noDance = now + 5; o.brain.bq = 0; play('groove', 1.3, 1, o.body); }
function reload(f) { const g = f.G; if (mode === 'one') return; if (f.rel > 0 || f.ammo >= g.mag) return; f.rel = g.reload; if (f === me) { if (net.on) send({ t: 'r', s: L.slot }); play((RLD[f.gun] || ['magout'])[0], .8); L.relS = false; L.bq = 0; } else play('magout', .5, 1, f.body); }
function melee(f, heavy) {
  const b = f.body, mine = f === me; f.cd = heavy ? .95 : .44; play('swing', mine ? .7 : .5, heavy ? .8 : 1, mine ? null : b); const yaw = mine ? L.yaw : b.yaw, pit = mine ? L.pitch : f.pitch, reach = (heavy ? 2.5 : 2.9) + (mine && has('cut') ? .9 : 0), r = slash(fighters, f, b, yaw, reach, solids); if (mine && net.on) send({ t: 'm', h: heavy ? 1 : 0, y: r4(yaw), v: viewTime() });
  if (r) { const best = r.f, o = best.body, { dx, dz, back } = r; play('stab', .9, 1, mine ? null : b); fx.hit(o.x - dx * .3, o.y + 1.2, o.z - dz * .3, dx, .3, dz, best.color || 0xff4f30, 16); damage(best, back || heavy ? 120 : mine ? 55 : 45, f, { knife: true, back, weapon: mine ? KNIVES[K.knife].name : 'Knife', x: o.x, y: o.y + 1.3, z: o.z, dx, dz }); }
  else if (mine) { D.set(-Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)); if (solids.ray(b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 2.2)) { HP.x = b.x + D.x * H.t; HP.y = b.y + L.eye + D.y * H.t; HP.z = b.z + D.z * H.t; const nx = H.x, ny = H.y, nz = H.z; setTimeout(() => { play('clank', .6); fx.impact(HP, nx, ny, nz); }, 110); } }
}
// a hit you landed: the number, the click, the marker
function landed(h, amt, o, alive) { number(h, amt, h.head, o); L.chain = now - (L.chainT || 0) < .7 ? Math.min(8, L.chain + 1) : 0; L.chainT = now; if (alive) play(h.head ? 'head' : 'hit', h.head ? .8 : .75, 1 + L.chain * .02); mark(h.head ? 'head' : ''); }
function stung(by, dealt) { if (touch.on && save.tc.buzz) buzz(25); play('hurt', .7); L.shake = Math.min(1, L.shake + dealt * .018); if (by !== me) dirHit(by); }
function damage(o, amt, by, h) {
  if (net.on) return; // the server decides
  if (!o.alive || o.shield > 0 || state !== 'play' || L.nuk) return; if (mode === 'one') amt = 999; else if (by !== me) amt *= SKILL[save.skill].dmg / (o === me ? 1 : .7) * (o === me ? 1 : .55); if (o.danceT > 0) amt *= 2; amt = Math.max(1, Math.round(amt)); const dealt = Math.min(o.hp, amt); o.hp -= amt; if (mode === 'one') amt = 100; o.last = now;
  if (by === me) landed(h, amt, o, o.hp > 0);
  if (o === me) stung(by, dealt); else { o.actor.flinch = 1; o.brain.hurtBy(by); }
  if (o.hp <= 0) kill(o, by, h);
}
const HEAVY = new Set(['sniper', 'shotgun', 'rev', 'lever', 'fish', 'duck', 'bow'].map(k => GUNS[k].name)), DEED = { duck: 'Quacked', bread: 'Toasted', fish: 'Fish slapped', disco: 'Danced out', beam: 'Sunburnt', bow: 'Bolted' };
function kill(o, by, h) {
  o.alive = false; o.deaths++; o.streak = 0; if (by !== o) { by.kills++; by.streak++; } const R = net.on ? {} : onKill(mode, by, o, h); if (by.alive && !net.on) by.hp = Math.min(100, by.hp + (h.knife ? 100 : 35)); feed(by, o, h);
  if (o !== me) { o.respawn = 2.8; const b = o.body; o.floor = solids.ray(b.x, b.y + .5, b.z, 0, -1, 0, 20) ? b.y + .5 - H.t : b.y; const l = Math.hypot(h.dx, h.dz) || 1; o.actor.die(h.dx / l, h.dz / l, h.knife ? 3 : HEAVY.has(h.weapon) ? 5 : 2.4); fx.burst(b.x, b.y + 1.1, b.z, o.color); play('die', .5, 1, b); }
  if (by === me && o !== me) {
    L.multi = now - L.multiT < 4 ? L.multi + 1 : 1; L.multiT = now; play('kill', 1, 1 + Math.min(L.multi - 1, 5) * .035); if (touch.on && save.tc.buzz) buzz([18, 30, 40]); if (h.head) play('head', .6); mark(h.head ? 'kill gold' : 'kill'); if (has('rush') && !h.knife && !h.frag && !h.gun && L.slot !== 2) { me.ammo = me.G.mag; me.rel = 0; if (L.slot === 1) L.pistol = me.ammo; else L.primary = me.ammo; } const m = []; let xp = 100; { const w = h.knife || h.frag ? '' : h.gun || me.gun, d = DEED[w]; if (d) m.push(d); }
    if (L.multi > 1) { m.push(['Double kill', 'Triple kill', 'Quad kill', 'Rampage'][Math.min(L.multi - 2, 3)]); xp += 50 * (L.multi - 1); } if (h.thrown) { m.push('Thrown knife'); xp += 100; } else if (h.frag) { m.push('Frag'); xp += 50; } else if (h.back) { m.push('Backstab'); xp += 100; } else if (h.knife) { m.push('Knifed'); xp += 75; } if (h.head) { m.push('Headshot'); xp += 30; } if (h.noscope) { m.push('No-scope'); xp += 75; } if (!me.body.g && me.body.vy !== 0 && !h.knife) { m.push('Airborne'); xp += 25; } if (me.body.sliding) { m.push('Slide kill'); xp += 25; } xp += streakMedal(me.streak); record(h, o);
    gainXp(xp); text($('#kname'), 'Dropped ' + o.name); text($('#kxp'), '+' + xp + ' XP'); $('#medals').innerHTML = m.slice(0, 3).map(t => `<span>${t}</span>`).join(''); L.killT = 0;
  }
  if (o === me) { save.stats.deaths++; L.killer = by; o.respawn = 2; L.deadT = 0; I.ads = false; text($('#dead span'), by === me ? 'You slipped' : by.name + ' got you'); show($('#dead'), 1); vm.gun.visible = vm.knife.visible = false; play('die', .8); }
  if (R.win) return finish(); if (R.down && o === me) hint('Knifed. That costs you a gun.', 3); if (mode === 'one') { if (by === me) { if (L.slot === 0) L.primary = me.ammo; else { L.primary++; me.ammo = L.primary; } } else by.actor?.blade(false); } else if (R.up && by.alive) by === me ? rearm() : botGun(by);
}
function gainXp(n) {
  const a = level().l; save.xp += n; const b = level().l, u = unlocked(), fresh = [...u].filter(([k]) => !known.has(k)).map(x => x[1]); known = u;
  if (b > a) { play('level', .7); hint(`Level ${b}` + (fresh[0] ? `. Unlocked: ${fresh[0]}` : ''), 4); } else if (fresh[0]) { play('level', .6); hint('Unlocked: ' + fresh[0], 4); } store();
}
function record(h, o) { // everything a kill counts towards
  const st = save.stats, S = me.streak; st.kills++; st.best = Math.max(st.best, S); const done = [...track('kill'), ...track('streak', S)];
  if (h.knife) { st.knife++; if (!h.thrown) save.kk[K.knife]++; done.push(...track('knife')); } else if (!h.frag) { const id = h.gun || me.gun, q = save.gk[id], far = Math.hypot(o.body.x - me.body.x, o.body.y - me.body.y, o.body.z - me.body.z); q.k++; if (far >= 25) { q.fr++; done.push(...track('far')); } if (far <= 5) q.cl++; if (me.hp - 35 <= 30) q.lo++; if (me.body.sliding) q.sl++; else if (!me.body.g) q.a++; if (L.multi > 1) q.m++; if (GUNS[id].silly) { st.silly++; done.push(...track('silly')); } if (h.head) { q.h++; st.heads++; done.push(...track('head')); } done.push(...track('gun:' + id)); L.gs = L.gsId === id && S > 1 ? L.gs + 1 : 1; L.gsId = id; q.s = Math.max(q.s, L.gs); }
  if (h.thrown || h.frag) { st.thrown++; done.push(...track('thrown')); }
  if (me.body.sliding) { st.slides++; done.push(...track('slide')); } else if (!me.body.g && !h.knife) { st.airs++; done.push(...track('air')); } if (L.multi > 1) { st.multis++; done.push(...track('multi')); } for (const d of done) { save.xp += d.xp; hint(`Challenge done: ${d.text}. +${d.xp} XP`, 4); }
}
let medT = 0; function streakMedal(n) {
  const i = STREAKS.findIndex(q => q[0] === n); if (i < 0) return 0; const e = $('#medal'); save.med[n]++; medals.push(n); e.className = ''; e.children[0].innerHTML = medal(n); text(e.children[1], STREAKS[i][1]); text(e.children[2], n + ' kills without dying'); void e.offsetWidth; e.className = 'on'; medT = 2.9; play('medal', .8, 1 + i * .09);
  if (n === 30 && mode === 'ffa') { L.nukeReady = true; text($('#nuke b'), touch.on ? 'Tap here to call in the nuke' : 'Press N to call in the nuke'); text($('#nuke span'), ''); $('#nuke').className = 'on ready'; } return 100 * (i + 1);
}
/* ---------- the nuke ---------- */
const BOOM = 5; function callNuke() { if (!L.nukeReady || L.nuk || state !== 'play' || !me.alive) return; L.nukeReady = false; if (net.on) return send({ t: 'nk' }); siren(me); }
function siren(by) { L.nuk = { t: 0, n: 9, by }; I.fire = I.ads = false; $('#medal').className = ''; $('#nuke').className = 'on'; text($('#nuke span'), by === me ? 'Everybody else should run' : by.name + ' called it in'); play('siren', .9); }
function nukeStep(dt) {
  const mineToo = !net.on || L.nuk.by === me;
  const N = L.nuk, t = N.t += dt, B = nukeFx.bomb;
  if (t < BOOM) { const c = Math.ceil(BOOM - t); if (c !== N.n) { N.n = c; text($('#nuke b'), 'Nuke in ' + c); play('tock', 1); } const k = clamp((t - 2.2) / (BOOM - 2.2), 0, 1); if (k > 0) { B.visible = true; const e = k * k; B.position.set(lerp(-46, 0, k), lerp(120, 7, e), lerp(-70, 0, k)); B.rotation.set(-.55 * (1 - k * .7), 0, -.36 * (1 - k * .7)); for (let i = 0; i < 2; i++) fx.put(B.position.x + rand(-.4, .4), B.position.y + 3, B.position.z + rand(-.4, .4), 0, 2, 0, 1.4, .8, -.4, 3, 1.8, .9); } return; }
  if (!N.boom) {
    N.boom = true; B.visible = false; play('boom', 1.3); document.body.classList.add('cine'); show($('#flash'), 1); if (mineToo) save.stats.nukes++; const by = L.nuk.by || me; for (const f of fighters) if (f !== by && f.alive) { f.alive = false; f.deaths++; by.kills++; if (f === me) continue; const b = f.body, l = Math.hypot(b.x, b.z) || 1; f.actor.die(b.x / l, b.z / l, 9); f.floor = b.y; f.respawn = 99; }
    { const [x, y, z] = world.map.nuke; cam.position.set(x, y, z); } cam.lookAt(0, 19, 0); cam.fov = 62; cam.updateProjectionMatrix(); nukeFx.start(cam); mine.g.visible = false; if (mineToo) gainXp(2000); L.shake = 1; text($('#nuke b'), 'Nuclear'); text($('#nuke span'), 'Nobody left standing');
  }
  const q = t - BOOM; nukeFx.m.material.uniforms.t.value = q; show($('#flash'), +Math.max(0, 1 - q / 1.1).toFixed(3)); post.fin.uniforms.exp1.value = 1 + 1.3 * Math.exp(-q * 1.5) - .22 * smooth(q / 3); if (q > 6.2 && !net.on) finish(me);
}
function finish(nuked) {
  if (state !== 'play') return; state = 'over'; document.body.className = 'over'; if (!net.on) text($('#wait'), ''); document.exitPointerLock?.(); const rank2 = rank(mode, fighters.filter(f => !f.gone)), R = [...rank2].sort((a, b) => nuked ? (b === nuked) - (a === nuked) || b.kills - a.kills : rank2.indexOf(a) - rank2.indexOf(b)), pl = R.indexOf(me) + 1; play('level', .8, pl === 1 ? 1 : .75); L.nuked = !!nuked;
  if (pl === 1) { save.stats.wins++; let x = 500; for (const d of track('win')) x += d.xp; save.xp += x; } save.stats.time += played | 0; known = unlocked();
  text($('#over h2'), nuked === me ? 'Nuke victory' : nuked ? nuked.name + ' nuked everyone' : pl === 1 ? 'You won it' : `${pl}${['st', 'nd', 'rd'][pl - 1] || 'th'} place`); text($('#over p'), `${me.kills} kills, ${me.deaths} deaths, +${(save.xp - xp0).toLocaleString()} XP. ` + (() => { const l = level(); return `Level ${l.l}, ${l.n - l.x} XP to go.`; })());
  const got = [...known].filter(([k]) => !open0.has(k)).map(x => x[1]); $('#earned').innerHTML = medals.map(n => medal(n)).join('') + got.slice(0, 6).map(t => `<span>${esc(t)}</span>`).join('') + (got.length > 6 ? `<span>and ${got.length - 6} more</span>` : ''); $('#over table').innerHTML = table(R); text($('#again'), net.on ? 'Next match' : 'Play again'); store(true);
}
const table = R => '<tr><th>#</th><th>Player</th>' + (mode === 'gun' ? '<th>Gun</th>' : '') + '<th>Kills</th><th>Deaths</th><th>K/D</th></tr>' + R.map((f, i) => `<tr class="${f === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(f.name)}</td>${mode === 'gun' ? `<td>${Math.min(f.tier + 1, MODES.gun.limit)}</td>` : ''}<td>${f.kills}</td><td>${f.deaths}</td><td>${(f.kills / Math.max(1, f.deaths)).toFixed(1)}</td></tr>`).join('');

/* ---------- player tick ---------- */
function toSlot(s) {
  if (!me.alive || L.nuk?.boom || L.slot === s || (s === 1 && !K.side) || (s !== 2 && me.blade)) return; if (s === 2) { L.lastGun = L.slot; L.slot = 2; me.rel = 0; L.bq = 0; vm.showKnife('draw'); L.eqT = has('hands') ? .11 : .22; return; }
  L.slot = s; L.bq = 0; arm(); me.ammo = s === 1 ? L.pistol : L.primary; me.rel = 0; me.cd = 0; held(); L.eqT = has('hands') ? .12 : .24; play('cloth', .8);
}
// smooth aim, for clips: against bots and in private rooms, never in a quick match with strangers
const mayClip = () => save.all || save.clip.own, clipOk = () => mayClip() && save.clip.on && (!net.on || net.priv);
function clipAim(dt) {
  const o = save.clip, knife = L.slot === 2, ready = clipOk() && me.alive && !L.nuk?.boom && !knife; if (L.trig) { L.trig = false; I.fire = false; } if (!ready || (o.when === 'hold' && !I.fire && !I.ads)) return aimDrop();
  const r = aimLook(o, me, L, me.G, fighters, solids, dt); if (!r) return; L.yaw = wrapPi(L.yaw + r.y); L.pitch = clamp(L.pitch + r.p, -1.54, 1.54); I.mdx -= r.y * 260; I.mdy -= r.p * 260; // the gun sways with the turn, as it would by hand
  if (!o.fire || I.fire) return; const g = me.G, y = L.yaw + L.ry, p = L.pitch + L.rp, b = me.body; if (g.scope && vm.ads < .9) return; if (g.shot === 'bolt' || g.shot === 'duck') { if (Math.abs(r.y) > .01) return; } else { D.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); trace(me, b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 120); if (hitF.f !== r.f) return; } I.fire = L.trig = true; if (me.cd <= 0 && L.eqT <= 0) I.tap = true;
}
function clipKey() { if (!mayClip()) return; if (net.on && !net.priv) return hint('Smooth aim is off in quick match.', 2.5); save.clip.on = !save.clip.on; store(); syncOpts(); hint('Smooth aim ' + (save.clip.on ? 'on' : 'off'), 2); }
function control(dt) {
  clipAim(dt);
  const b = me.body, g = me.G; L.eqT -= dt; if (L.thr > 0 && (L.thr -= dt) <= 0) play('magin', .5, 1.3); const knife = L.slot === 2;
  if (!me.alive) return;
  if (knife) {
    if (L.slot === 2 && L.eqT <= 0 && me.cd <= 0) { if (I.adsTap) { vm.play('stab'); melee(me, true); } else if (I.fire) { vm.play('slash'); melee(me); } }
  } else {
    if (me.rel > 0) { me.rel -= dt; if (!L.relS && me.rel < g.reload * .42) { L.relS = true; play((RLD[me.gun] || [0, 'magin'])[1], .8); } if (me.rel <= 0) { me.ammo = g.mag; if (L.slot === 1) L.pistol = me.ammo; else L.primary = me.ammo; } }
    L.holdT = I.fire ? (L.holdT || 0) + dt : 0; const firing = I.fire && me.ammo > 0 && me.rel <= 0, fan = g.fan && L.holdT > .14 && vm.ads < .5; if (g.settle && !firing) me.hold = damp(me.hold || 0, 0, 4, dt);
    if (g.charge) { L.idle = firing ? 0 : (L.idle || 0) + dt; if (L.idle > .35 && me.rel <= 0 && me.ammo < g.mag) { L.chg = (L.chg || 0) + g.charge * dt; const q = L.chg | 0; if (q) { L.chg -= q; me.ammo = L.primary = Math.min(g.mag, me.ammo + q); } } }
    if (L.bq > 0 && me.cd <= 0) { if (me.ammo > 0 && me.rel <= 0) fire(me); if (!--L.bq || me.ammo <= 0) { L.bq = 0; me.cd = g.gap; } I.tap = false; }
    else if ((g.auto || g.burst || fan ? I.fire || I.tap : I.tap) && me.cd <= 0 && L.eqT <= 0) { if (me.ammo > 0) { me.rel = 0; fire(me, fan); if (g.burst && me.G === g) { L.bq = Math.min(g.burst - 1, me.ammo); if (!L.bq) me.cd = g.gap; } } else { if (I.tap) play('dry', .7); reload(me); } I.tap = false; } else if (I.tap && me.cd > .12) I.tap = false;
    if (me.ammo <= 0 && me.rel <= 0 && me.cd <= 0) reload(me);
  }
  if (knife) I.tap = false; I.adsTap = false;
}
function stepPlayer(dt) {
  const b = me.body; if (!me.alive) return; b.yaw = L.yaw; const amble = touch.on ? touch.mag : 1; const g = me.G, sp = 8.3 * (has('sprinter') ? 1.07 : 1) * (L.slot === 2 ? (has('cut') ? 1.3 : 1.14) : g.move) * (1 - vm.ads * (L.slot === 2 || g.stroll ? 0 : .34)) * amble; const vy = b.vy; b.step(dt, I.f - I.b, I.r - I.l, !!I.jump, !!I.crouch, sp); pads(me);
  if (b.ev) { if (b.ev & 1) { play('jump', .5); } if (b.ev & 2) { vm.land = clamp(b.landV * .09, .2, 1.3); play('land', clamp(b.landV * .05, .15, .8)); fx.dust(b.x, b.y, b.z, 3); } if (b.ev & 4) { play('slide', .75); fx.dust(b.x, b.y, b.z, 6, 3); } b.ev = 0; }
}
function pads(f) { const b = f.body; for (const p of world.pads) if (Math.hypot(b.x - p.x, b.z - p.z) < p.r && b.y < p.y + .35 && b.vy < 3) { b.vy = p.v; b.g = false; b.coyote = 0; b.sliding = false; b.y += .02; play('pad', .7, 1, f === me ? null : b); } }

/* ---------- thumbs: what the touch buttons do, and the help that makes them fair ---------- */
const AS = { f: null, k: 0, t: 0, was: false, snap: 0, free: 0, vy: 0, vp: 0, ey: 0, ep: 0, auto: false, hold: 0, tap: 0 }, held0 = { jump: 0, crouch: 0 };
// the best person to help you aim at. wide: you just raised your sights, so look a little further out
function seek(b, wide) {
  const was = AS.f, ads = I.ads && L.slot !== 2; let bs = 1, near = 1; AS.f = null; O.x = b.x; O.y = b.y + L.eye; O.z = b.z;
  for (const f of fighters) {
    if (f === me || !f.alive || f.gone || f.shield > 0) continue; const c = f.body, d = Math.hypot(c.x - b.x, c.z - b.z); if (d > 80 || d < .5) continue;
    const a = Math.abs(wrapPi(Math.atan2(-(c.x - b.x), -(c.z - b.z)) - L.yaw - L.ry)), p = Math.abs(Math.atan2(c.y + c.h * .7 - O.y, d) - L.pitch - L.rp), s = Math.hypot(a, p * .7) / (wide ? clamp(4 / d, .12, .42) : clamp((ads ? 2.8 : 2.3) / d, .075, .34)), w = f === was ? s * .7 : s; // stays with whoever it has
    if (w >= bs) continue; HP.x = c.x; HP.y = c.y + c.h * .7; HP.z = c.z; if (solids.sees(O, HP)) { bs = w; near = s; AS.f = f; }
  } if (AS.f !== was) AS.vy = AS.vp = 0; AS.k = AS.f ? clamp(1 - near, 0, 1) : 0;
}
// keeps pace with someone crossing your view, and draws the sights onto them. Pulling away hard always wins
function helpAim(b, dt) {
  const c = AS.f.body, rx = c.x - b.x, rz = c.z - b.z, d = Math.hypot(rx, rz) || 1, vx = c.vx - b.vx, vz = c.vz - b.vz, snap = AS.snap > 0, ads = vm.ads > .5, own = now < AS.free ? .15 : 1, in_ = snap ? 1 : Math.min(1, .25 + AS.k * 2);
  const ey = AS.ey = wrapPi(Math.atan2(-rx, -rz) - L.yaw - L.ry), ep = AS.ep = Math.atan2(c.y + c.h * .72 - b.y - L.eye, d) - L.pitch - L.rp, off = (e, w) => snap ? e : Math.sign(e) * Math.max(0, Math.abs(e) - w);
  AS.vy = damp(AS.vy, clamp((rz * vx - rx * vz) / (d * d), -5, 5), 16, dt); AS.vp = damp(AS.vp, clamp((c.vy - b.vy) / d, -2, 2), 12, dt);
  const pull = (e, g, m) => clamp(e * (1 - Math.exp(-g * dt)), -m * dt, m * dt), g = snap ? 20 : ads ? 7 : 4, m = snap ? 7 : ads ? 2.4 : 1.4;
  L.yaw = wrapPi(L.yaw + (AS.vy * dt * (ads ? .82 : .6) + pull(off(ey, .2 / d), g, m)) * in_ * own); L.pitch = clamp(L.pitch + (AS.vp * dt * .55 + pull(off(ep, .2 / d), g * .8, m * .6)) * in_ * own, -1.54, 1.54);
}
touch.look = (dx, dy) => {
  if (state !== 'play') return; const aim = L.slot === 2 ? 0 : vm.ads, z = lerp(1, me.G.fov * save.tc.asens, aim), q = Math.hypot(dx, dy), away = AS.f && Math.abs(dx) > 3 && -dx * AS.ey < 0 && Math.abs(AS.ey) > .02; if (away) AS.free = now + .12; const k = .0062 * save.tc.sens * z * (1 + Math.min(.7, q / 40)) * (save.tc.assist && AS.k > .3 && !away ? .6 : 1); I.mdx += dx * 1.6; I.mdy += dy * 1.6; if (!me.alive) return; L.yaw = wrapPi(L.yaw - dx * k); L.pitch = clamp(L.pitch - dy * k * .85, -1.54, 1.54); };
touch.act = (id, on) => {
  if (state !== 'play' || L.nuk?.boom) return; const n = now;
  if (id === 'jump' || id === 'slide') { const k = id === 'jump' ? 'jump' : 'crouch'; if (on) { I[k] = 1; held0[k] = 9e9; } else held0[k] = Math.max(n + .02, (L['t' + k] || 0) + (id === 'jump' ? .07 : .55)); if (on) L['t' + k] = n; return; } // a quick tap still counts, and a tapped slide runs its length
  if (id === 'fire' || id === 'fire2') { if (on) { I.fire = I.tap = true; AS.tap = now + .7; } return; } if (id === 'inspect') return on ? doInspect() : vm.release(); if (id === 'board') { if (on) { L.showT = 0; document.body.classList.add('tab'); } else document.body.classList.remove('tab'); return; }
  if (!on) return; if (id === 'ads') { if (L.slot === 2) I.adsTap = true; else if (AS.auto) AS.auto = false; else I.ads = !I.ads; } else if (id === 'reload') { if (L.slot !== 2) reload(me); } else if (id === 'knife') toSlot(L.slot === 2 ? L.lastGun : 2); else if (id === 'swap') toSlot(L.slot === 1 ? 0 : 1); else if (id === 'throw') toss(); else if (id === 'pause') pause();
};
touch.moved = () => { document.body.classList.toggle('thumbs', touch.on); if (touch.on) { free = true; if (locked) document.exitPointerLock?.(); } else { free = false; clearKeys(); } };
function thumbs(dt) {
  for (const k in held0) if (I[k] && now >= held0[k]) I[k] = 0; I.fire = touch.firing; const b = me.body, T = save.tc; if (!me.alive || L.nuk?.boom) { AS.f = null; AS.k = AS.tap = 0; AS.auto = AS.was = I.ads = false; return; } const knife = L.slot === 2, g = me.G;
  if ((AS.t -= dt) <= 0) { AS.t = .05; seek(b, false); } if (I.ads && !AS.was) { seek(b, true); AS.snap = AS.f ? .16 : 0; } AS.was = I.ads; AS.snap -= dt;
  if (T.assist && AS.f?.alive && !knife && (touch.looking || touch.firing || AS.snap > 0 || I.f || I.b || I.l || I.r)) helpAim(b, dt);
  let on = false; if (T.auto) {
    const y = L.yaw + L.ry, p = L.pitch + L.rp; D.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); const t = trace(me, b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 120), f = hitF.f; on = !!f && f.shield <= 0 && (knife ? t < 2.8 : t < Math.min(95, g.far * 1.7) && (!g.scope || T.ads || vm.ads > .9)); if (!on && !knife && AS.f && AS.k > .55 && (g.pellets || g.shot === 'duck' || g.shot === 'bolt')) on = Math.hypot(AS.f.body.x - b.x, AS.f.body.z - b.z) < Math.min(40, g.far * 1.3);
    L.af = on ? (L.af || 0) + dt : Math.max(0, (L.af || 0) - dt * 3); if (L.af > .15) L.af = .15; if (L.af > .06) { I.fire = true; if (me.cd <= 0 && L.eqT <= 0) I.tap = true; }
  }
  // shooting raises your sights by itself, and the first shot waits for them. A quick tap still counts
  if (!I.ads) AS.auto = false; if (!T.ads || knife) { if (AS.auto) AS.auto = I.ads = false; AS.tap = 0; }
  else {
    const queued = AS.tap > now && me.ammo > 0; if (I.fire || queued) { AS.hold = .35; if (!I.ads) I.ads = AS.auto = true; } else if (AS.auto && (AS.hold -= dt) <= 0) AS.auto = I.ads = false;
    if (I.fire || queued) { if (vm.ads > (g.scope ? .9 : .5) || g.pellets || (!g.scope && me.rel > 0 && me.ammo > 0)) { if (queued) { I.fire = I.tap = true; if (me.cd <= 0 && L.eqT <= 0) AS.tap = 0; } } else I.fire = I.tap = false; }
  }
  label('knife', knife ? 'Gun' : 'Knife'); label('ads', knife ? 'Stab' : 'Aim'); label('swap', L.slot === 1 ? 'Primary' : 'Sidearm'); flag('ads', 'lit', I.ads); flag('swap', 'off', !K.side); flag('throw', 'off', !me.thr); flag('knife', 'off', !!me.blade); flag('reload', 'off', mode === 'one'); flag('throw', 'wait', L.thr > 0); flag('reload', 'want', !knife && me.rel <= 0 && me.ammo <= g.mag * .25 && g.mag > 2);
}
/* ---------- interface bits ---------- */
const cross = [...document.querySelectorAll('#cross i')], numP = Array.from({ length: 14 }, () => { const e = document.createElement('span'); $('#nums').append(e); return { e, t: 9, p: new THREE.Vector3() }; }), dirP = Array.from({ length: 4 }, () => { const e = document.createElement('i'); $('#dirs').append(e); return { e, t: 9, by: null }; }); let ni = 0, di = 0;
function number(h, n, head, o) { let q = numP[ni]; const add = q.o === o && q.t < .45; if (!add) { q = numP[ni = (ni + 1) % numP.length]; q.n = 0; q.o = o; } n = q.n += n; q.t = 0; q.p.set(h.x, h.y + .15, h.z); q.dx = rand(-24, 24); q.e.textContent = n; q.e.className = head ? 'head' : ''; }
function mark(k) { const e = $('#mark'); if (!k.startsWith('kill') && e.className.startsWith('kill') && L.hitT < .22) return; e.className = k; L.hitT = 0; L.hitR = rand(-5, 5); }
function dirHit(by) { const q = dirP[di = (di + 1) % 4]; q.t = 0; q.by = { x: by.body.x, z: by.body.z }; }
function feed(a, b, h) { const e = document.createElement('div'); e.className = a === me ? 'me' : b === me ? 'you' : ''; e.innerHTML = `${esc(a.name)}<em>${esc(h.weapon)}${h.head ? ', headshot' : ''}</em>${esc(b.name)}`; const F = $('#feed'); F.append(e); while (F.children.length > 5) F.firstChild.remove(); setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 400); }, 4500); }
/* ---------- throwables ---------- */
const dot = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .5, .2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); dot.visible = false; scene.add(dot); let thrown;
function toss() {
  if (state !== 'play' || !me.alive || L.nuk?.boom || !me.thr || L.thr > 0 || L.eqT > 0) return; L.thr = THROWS[me.thr].wait; me.cd = Math.max(me.cd, .28); if (vm.inspecting) vm.stop(.12); D.set(-Math.sin(L.yaw) * Math.cos(L.pitch), Math.sin(L.pitch), -Math.cos(L.yaw) * Math.cos(L.pitch)); play('throw', .9); if (net.on) { const b = me.body; send({ t: 'g', o: [r4(b.x), r4(b.y + L.eye - .06), r4(b.z)], d: at3(D), v: viewTime() }); }
  vm.fv[1] -= .9; vm.fv[2] -= 1.1; vm.fv[3] -= 5; vm.fv[5] += 3; const b = me.body, o = { x: b.x, y: b.y + L.eye - .06, z: b.z }; me.thr === 'knife' ? thrown.knife(o, D, K.fin, K.hilt) : thrown.frag(o, D, b);
}
const TR = {}, THROW = {
  trace(x, y, z, dx, dy, dz, max, o) { TR.t = trace(o?.G?.by || o?.by || me, x, y, z, dx, dy, dz, max); TR.f = hitF.f; TR.head = hitF.head; return TR; },
  struck(f, head, x, y, z, dx, dz, o) { HP.x = x; HP.y = y; HP.z = z; if (o?.kind === 'bolt') { play('stab', 1, 1.2, HP); fx.hit(x, y, z, dx, .3, dz, f.color, 18); return damage(f, o.G.dmg * (head ? o.G.head : 1), o.G.by, { gun: 'bow', head, weapon: o.G.name, x, y, z, dx, dz }); } play('stab', 1.1, 1.1, HP); fx.hit(x, y, z, dx, .3, dz, f.color, 18); damage(f, 150, me, { knife: true, thrown: true, head, weapon: 'Throwing knife', x, y, z, dx, dz }); },
  stick(x, y, z, nx, ny, nz) { HP.x = x; HP.y = y; HP.z = z; play('clank', .9, 1.15, HP); fx.impact(HP, nx, ny, nz); },
  bounce(o, k) { play(o.kind === 'duck' ? 'squeak' : 'bounce', .5 + k * .7, 1, o); },
  trail(o) { fx.put(o.x + o.ox, o.y + o.oy, o.z + o.oz, 0, 0, 0, .28, .035, 0, .5, 1.5, 1); },
  near(o) { for (const f of fighters) { if (f === o.G.by || !f.alive || f.shield > 0) continue; const b = f.body; if (Math.hypot(b.x - o.x, b.z - o.z) < .62 && o.y > b.y - .1 && o.y < b.y + b.h + .15) return true; } return false; },
  boom(o) {
    const duck = o.kind === 'duck', by = o.G?.by || o.by || me, R = duck ? o.G.blast : 7.5; const { x, y, z } = o, d0 = Math.hypot(x - me.body.x, y - me.body.y, z - me.body.z); play(duck ? 'pop' : 'frag', 1.5, 1, o); if (duck) for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, u = Math.random(), q = Math.sqrt(1 - u * u), s = 2 + Math.random() * 6; fx.put(x, y + .2, z, Math.cos(a) * q * s, u * s + 1, Math.sin(a) * q * s, .9 + Math.random() * .8, .07 + Math.random() * .05, 2.4, 1.5, 1.05 - (i % 3) * .2, .12 + (i % 4 ? 0 : 1)); } L.shake = Math.min(1, L.shake + clamp(1.3 - d0 / 14, 0, 1)); fx.put(x, y + .5, z, 0, 0, 0, .1, 4.2, 0, 14, 9, 4); fx.put(x, y + .4, z, 0, 1, 0, .2, 2.4, 0, 8, 3, .8);
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, s = 1 + Math.random() * 4; fx.put(x + Math.cos(a) * .4, y + .2 + Math.random() * .8, z + Math.sin(a) * .4, Math.cos(a) * s, 1 + Math.random() * 2.5, Math.sin(a) * s, .8 + Math.random() * .8, 1 + Math.random() * 1.1, -.5, .34, .3, .27); }
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 7, h = Math.random(); fx.put(x + Math.cos(a) * h, y + .3 + h * 1.3, z + Math.sin(a) * h, Math.cos(a) * s, 1 + Math.random() * 4, Math.sin(a) * s, .22 + Math.random() * .3, .9 + Math.random() * 1.1, -2, 5 + h * 3, 2 + h * 1.4, .4); }
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, u = Math.random(), s = 5 + Math.random() * 11, q = Math.sqrt(1 - u * u); fx.put(x, y + .1, z, Math.cos(a) * q * s, u * s, Math.sin(a) * q * s, .3 + Math.random() * .5, .035 + Math.random() * .04, 14, 7, 3, .7); }
    for (const f of [...fighters]) { if (!f.alive || state !== 'play') continue; const b = f.body, dx = b.x - x, dy = b.y + .9 - y, dz = b.z - z, d = Math.hypot(dx, dy, dz); if (d > R) continue; O.x = x; O.y = y + .25; O.z = z; HP.x = b.x; HP.y = b.y + 1.1; HP.z = b.z; if (d > 1.2 && !solids.sees(O, HP)) continue; let amt = blast(duck, o.G, d); const l = Math.hypot(dx, dz) || 1; if (f === me && by === me) { amt = Math.min(me.hp - 1, amt * (duck ? .2 : .5)); if (duck) { const k = 1 - d / R; b.vx += dx / l * 9 * k; b.vz += dz / l * 9 * k; b.vy = Math.max(b.vy, 0) + 13 * k; b.g = false; b.coyote = 0; b.y += .03; } } if (amt < 1 || (f === by && f !== me)) continue; if (net.on && (f !== me || by !== me)) continue; if (f === me && by === me) { if (!net.on) me.hp -= amt; me.last = now; play('hurt', .7); } else damage(f, amt, by, { ...(duck ? { gun: 'duck', weapon: o.G.name } : { frag: true, weapon: 'Frag' }), x: b.x, y: b.y + 1.3, z: b.z, dx: dx / l, dz: dz / l }); }
  },
};
ui.net = net; ui.online = async (req, say) => { say('Finding a match'); initAudio(save.vol); try { await goOnline(req); $('#mp').close(); } catch (e) { leave(); say(e.message); } };
const roomLink = () => location.origin + location.pathname + '?room=' + net.code; $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(roomLink()); text($('#copy'), 'Link copied'); } catch { text($('#copy'), roomLink()); } setTimeout(() => text($('#copy'), 'Copy invite link'), 2500); };
let hintT = 0; function hint(t, s) { text($('#hint'), t); show($('#hint'), 1); hintT = s; }
const V = new THREE.Vector3();
function hud(dt) {
  const b = me.body, g = me.G, knife = L.slot === 2, scoped = !knife && g.scope && vm.ads > .82 && me.alive; $('#scope').style.display = scoped ? 'block' : 'none'; const cr = $('#cross'); show(cr, me.alive && !scoped && (knife || vm.ads < .55) ? 1 : 0);
  const pxr = HH / (2 * Math.tan(cam.fov * Math.PI / 360)), gap = Math.round(knife ? 6 : clamp((lerp(g.hip, g.ads, vm.ads) + me.spread + (b.g ? 0 : g.hip * .5) + b.speed * .0007) * pxr * .62, 4, 70)); if (cr._g !== gap) { cr._g = gap; cross[0].style.left = gap + 'px'; cross[1].style.left = -gap - 9 + 'px'; cross[2].style.top = gap + 'px'; cross[3].style.top = -gap - 9 + 'px'; }
  // hitmarker: snaps in from wide, bites past the centre, then lets go
  { L.hitT += dt; const M = $('#mark'), big = M.className.startsWith('kill'), dur = big ? .5 : M.className ? .3 : .22, u = L.hitT / dur; show(M, u < 1 ? +(1 - clamp((u - .45) / .55, 0, 1) ** 1.5).toFixed(2) : 0); if (u < 1) { const s = L.hitT, bite = s < .045 ? lerp(big ? 26 : 19, big ? 5 : 5.5, smooth(s / .045)) : (big ? 5 : 5.5) + (1 - Math.exp(-(s - .045) * 26)) * (big ? 6 : 3) + (u > .45 ? (u - .45) * (big ? 16 : 7) : 0); M.style.setProperty('--o', bite.toFixed(2) + 'px'); M.style.transform = `rotate(${(L.hitR * Math.exp(-s * 14)).toFixed(2)}deg)`; if (big) { const r = $('#mark b').style; r.transform = `scale(${(.25 + 1.15 * (1 - Math.exp(-s * 11))).toFixed(3)})`; r.opacity = +(1 - Math.min(1, s / .34)).toFixed(2); } } }
  $('#thr').style.visibility = me.thr ? '' : 'hidden'; if (me.thr) { const T = $('#thr'), w = THROWS[me.thr].wait, p = L.thr > 0 ? 1 - L.thr / w : 1; if (T._k !== me.thr) { T._k = me.thr; T.className = me.thr; text($('#thr span'), THROWS[me.thr].name); } const q = Math.round(p * 100); if (T._p !== q) { T._p = q; T.style.setProperty('--p', q + '%'); T.classList.toggle('ready', q === 100); } }
  L.killT += dt; const k = L.killT; show($('#kill'), k < 2.1 ? +clamp((2.1 - k) * 3, 0, 1).toFixed(2) : 0); if (k < .3) $('#kill').style.transform = `translateX(-50%) scale(${(1 + .35 * (1 - smooth(k / .14))).toFixed(3)})`;
  const hp = Math.max(0, Math.ceil(me.hp)); text($('#hp strong'), hp); const bar = $('#hp i'); if (bar._h !== hp) { bar._h = hp; bar.style.transform = `scaleX(${hp / 100})`; bar.style.background = hp < 35 ? '#ff4f30' : '#fff'; } show($('#vig'), +clamp((55 - hp) / 60 + L.shake * .5, 0, .6).toFixed(2));
  text($('#ammo strong'), knife ? '' : me.ammo); text($('#ammo span'), knife ? '' : mode === 'one' ? me.ammo === 1 ? 'bullet' : me.ammo ? 'bullets' : 'Use your knife' : '/ ' + g.mag); text($('#gname'), knife ? `${KNIVES[K.knife].name}, ${FINISHES[K.fin].name}` : me.rel > 0 ? (g.charge ? 'Venting' : 'Reloading') : g.name); text($('#speed'), b.speed.toFixed(1) + ' m/s');
  const s = Math.max(0, Math.ceil(clock)); text($('#clock'), (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0')); let top = null; for (const f of fighters) if (f !== me && !f.gone && (!top || score(mode, f) > score(mode, top))) top = f; const pts = f => mode === 'gun' ? Math.min(f.tier + 1, MODES.gun.limit) : f.kills; text($('#lead'), top ? `${top.name} ${pts(top)}` : 'Waiting for players'); text($('#you'), `You ${pts(me)}`); text($('#goal'), mode === 'gun' ? (me.blade ? 'Get a knife kill to win' : `Gun ${me.tier + 1} of ${MODES.gun.limit}. Next: ${given(mode, { tier: me.tier + 1 }).blade ? 'Knife' : GUNS[given(mode, { tier: me.tier + 1 }).gun].name}`) : mode === 'one' ? `First to ${lim} kills` : '');
  for (const q of numP) { if (q.t > .75) { show(q.e, 0); continue; } q.t += dt; V.copy(q.p).project(cam); if (V.z > 1) { show(q.e, 0); continue; } const u = q.t / .75; q.e.style.transform = `translate(${((V.x * .5 + .5) * W + 14 + q.dx * u).toFixed(1)}px,${((-V.y * .5 + .5) * HH - 20 - 46 * (1 - (1 - u) ** 2)).toFixed(1)}px) scale(${(1.3 - .3 * smooth(u * 6)).toFixed(2)})`; show(q.e, +clamp((1 - u) * 2.5, 0, 1).toFixed(2)); }
  for (const q of dirP) { if (q.t > 1) { show(q.e, 0); continue; } q.t += dt; const a = Math.atan2(-(q.by.x - b.x), -(q.by.z - b.z)); q.e.style.transform = `rotate(${(-wrapPi(a - L.yaw)).toFixed(3)}rad)`; show(q.e, +(1 - q.t).toFixed(2)); }
  if (L.trk !== me.streak) { L.trk = me.streak; const T = $('#track'); if (!T.firstChild) T.innerHTML = STREAKS.map(([n]) => `<div>${medal(n)}</div>`).join(''); show(T, me.streak && me.alive && mode === 'ffa' ? 1 : 0); [...T.children].forEach((e, i) => { const n = STREAKS[i][0]; e.className = me.streak >= n ? 'got' : ''; e.style.setProperty('--p', clamp((me.streak - n + 5) / 5, 0, 1) * 100 + '%'); }); } if (medT > 0 && (medT -= dt) <= 0) $('#medal').className = '';
  let far = 0; if (g.laser && !knife && me.alive && !scoped) { D.set(-Math.sin(L.yaw + L.ry) * Math.cos(L.pitch + L.rp), Math.sin(L.pitch + L.rp), -Math.cos(L.yaw + L.ry) * Math.cos(L.pitch + L.rp)); far = Math.min(90, trace(me, b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 90)); dot.position.set(b.x + D.x * (far - .03), b.y + L.eye + D.y * (far - .03), b.z + D.z * (far - .03)); dot.scale.setScalar(.012 + far * .0021); dot.quaternion.copy(cam.quaternion); } dot.visible = far > 0 && far < 89;
  { const Y = fx.ray, on = L.rayT > 0 && me.alive && !knife; if (on) { L.rayT -= dt; const y = L.yaw + L.ry, p = L.pitch + L.rp; D.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); const t = trace(me, b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 220), U = Y.material.uniforms; U.b.value.set(b.x + D.x * t, b.y + L.eye + D.y * t, b.z + D.z * t); vm.muzzle(cam, U.a.value); U.k.value = clamp(L.rayT / .05, 0, 1); } Y.visible = on; }
  // name appears on whoever you are looking at
  let t = null; if (me.alive && me.shield <= 0) { D.set(-Math.sin(L.yaw) * Math.cos(L.pitch), Math.sin(L.pitch), -Math.cos(L.yaw) * Math.cos(L.pitch)); trace(me, b.x, b.y + L.eye, b.z, D.x, D.y, D.z, 90); t = hitF.f; } const tg = $('#tag'); if (t) { L.tag = t; L.tagT = .35; } if ((L.tagT -= dt) > 0 && L.tag.alive) { const c = L.tag.body; V.set(lerp(c.px, c.x, .5), c.y + c.h + .28, lerp(c.pz, c.z, .5)).project(cam); if (V.z < 1) { text(tg.firstChild, L.tag.name); tg.style.transform = `translate(${((V.x * .5 + .5) * W).toFixed(1)}px,${((-V.y * .5 + .5) * HH).toFixed(1)}px) translate(-50%,-100%)`; tg.lastChild.firstChild.style.width = L.tag.hp + '%'; show(tg, 1); } } else show(tg, 0);
  if (hintT > 0 && (hintT -= dt) <= 0) show($('#hint'), 0); if (document.body.classList.contains('tab')) { L.showT -= dt; if (L.showT <= 0) { L.showT = .4; $('#board table').innerHTML = table(rank(mode, fighters.filter(f => !f.gone))); } }
}

/* ---------- online ---------- */
// The server owns health, hits, scores and the clock. You own your own movement, so it feels exactly like playing alone.
const GUN_IDS = Object.keys(GUNS), seats = [], at = (T, k, d) => typeof k === 'string' && Object.hasOwn(T, k) ? k : d; let life = -1, turnN = 0;
const myKit = () => { const c = kit(), n = save.kn[c.knife]; return { gun: c.gun, side: c.side, at: c.att, th: c.thr, pk: c.perk, kn: c.knife, fin: n.fin, hilt: +n.grip || 0, cm: save.camo[c.gun], cs: save.camo[c.side], op: save.op, out: save.out, gl: save.glove, w: save.wear }; };
function sit(p) { // someone takes a seat, or changes what they wear
  if (p.i === net.id) { seats[p.i] = me; me.name = p.n; return; } let f = seats[p.i]; if (!f || f === me) { f = fighters.find(q => q !== me && !seats.includes(q)); if (!f) return; seats[p.i] = f; } f.gone = false; f.name = p.n; f.bot = !!p.b; f.gi = -1; const i = fighters.indexOf(f) - 1;
  const look = p.b ? 'bot' + i : JSON.stringify([p.op, p.out, p.w]); if (f.dressed !== look) { f.dressed = look; f.actor.dress(p.b ? botOutfit(f.color, i) : fitOut(at(OPS, p.op, 'rook'), at(OUTFITS, p.out, 'aegean'), { c: at(CAMOS, p.w?.c, 'none'), v: at(CAMOS, p.w?.v, 'none'), h: at(CAMOS, p.w?.h, 'none') })); }
  f.camo = p.b ? FANCY[(p.i * 7 + p.n.length) % FANCY.length] : at(CAMOS, p.cm, 'none'); f.camo2 = p.b ? f.camo : at(CAMOS, p.cs, 'none'); f.prim = p.gun; f.att = p.at && typeof p.at === 'object' ? p.at : {};
}
const freeSeat = i => { const f = seats[i]; if (!f || f === me) return; f.gone = true; f.alive = false; f.actor.g.visible = f.actor.sh.visible = false; f.actor.dead = 9; seats[i] = null; };
async function arrive(w) { // walk into a match: right map, right people, then tell the server we are here
  const n = ++turnN; if (world.id !== w.map) await goMap(w.map); while (moving) await new Promise(r => setTimeout(r, 100)); if (world.id !== w.map) { leave(); if (state !== 'menu') toLobby(); throw new Error('The map would not load. Check your connection.'); } if (!net.on || n !== turnN) return false; seats.length = 0; for (const f of fighters) if (f !== me) { f.gone = true; f.actor.g.visible = f.actor.sh.visible = false; } fresh(w.mode); bend(w.fx); L.next = 0; w.p.forEach(sit); clock = w.c; if (w.lim) lim = w.lim; life = -1; me.respawn = 1; L.killer = null; L.deadT = 0; send({ t: 'rd' }); return true;
}
async function goOnline(req) {
  const w = await join({ ...req, n: save.name, k: myKit() }, NET); stopHands(); if (!await arrive(w)) return; enter('net'); tips(); if (net.priv) hint(`Room ${net.code}. Friends can join with this code. First to ${mode === 'gun' ? 'finish every gun' : lim + ' kills'}.`, 9);
}
// an admin of a private room changed the rules of nature
function bend(f) { if (!f) return; const g = RULES.gun; setFx(f, me); HIT.s = RULES.size; HIT.k = RULES.heads; if (RULES.gun !== g && me.alive && mode === 'ffa' && !L.edit) rearm(); }
const pick3 = m => ({ x: m.x, y: m.y, z: m.z, head: !!m.h });
const NET = {
  i: m => { const f = seats[m.p.i], was = f && f !== me ? f.name : ''; sit(m.p); if (!m.p.b && was !== m.p.n) hint(m.p.n + ' joined', 3); }, l: m => { const f = seats[m.i]; if (f && !f.bot) hint(f.name + ' left', 3); freeSeat(m.i); },
  n: m => { clock = m.c; for (const q of m.p) { const f = seats[q[0]]; if (!f) continue; f.kills = q[9]; f.deaths = q[10]; if (f === me) { if (me.alive && (q[6] & 16)) me.hp = q[8]; if (mode !== 'gun') me.tier = q[11]; } else { f.hp = q[8]; f.tier = q[11]; } } },
  s: m => { const f = seats[m.i]; if (!f) return; if (f === me) { life = m.n; me.tier = m.k; put(me, m.x, m.y, m.z, m.w); acc = 0; if (state === 'play') document.body.classList.add('playing'); } else { f.tier = m.k; f.alive = true; f.hp = 100; f.body.put(m.x, m.y, m.z); f.streak = 0; f.actor.revive(); f.gi = -1; } },
  x: m => { if (m.n !== life || !me.alive) return; const b = me.body; b.x = b.px = m.x; b.y = b.py = m.y; b.z = b.pz = m.z; },
  h: m => { const o = seats[m.o]; if (o) landed(pick3(m), m.a, o, !m.d); }, u: m => { me.hp = m.hp; me.last = now; const by = seats[m.i]; if (by) stung(by, m.a); }, d: m => { const f = seats[m.i]; if (f) { f.danceT = 2.4; play('groove', 1.3, 1, f.body); } },
  k: m => {
    const o = seats[m.o], by = seats[m.b]; if (!o || !by) return; if (L.edit && o === me) toast('You were caught while changing class.'); const g = at(GUNS, m.w, null), h = { head: !!m.h, knife: !!m.kn, thrown: !!m.th, frag: !!m.fr && m.w !== 'duck', back: !!m.bk, dx: m.dx, dz: m.dz, gun: g && !m.kn ? g : undefined, weapon: g ? GUNS[g].name : { knife: by === me ? KNIVES[K?.knife]?.name || 'Knife' : 'Knife', throw: 'Throwing knife', frag: 'Frag', fell: 'Gravity' }[m.w] || '' };
    if (o.alive || o === me) kill(o, by, h); by.streak = m.s; const up = by.tier !== m.bt; by.tier = m.bt; o.tier = m.ot; if (mode === 'one' && by === me) { L.primary = m.am; me.ammo = m.am; } if (mode === 'gun' && up && by === me && me.alive) rearm();
  },
  b: m => shots(m), m: m => { const f = seats[m.i]; if (f) { play('swing', .5, 1, f.body); f.actor.recoil = 1; } },
  g: m => { const f = seats[m.i]; if (!f || !Array.isArray(m.o)) return; const o = { x: m.o[0], y: m.o[1], z: m.o[2] }; D.set(...m.d); if (m.k === 'knife') thrown.knife(o, D, 'steel', 0, f); else if (m.k === 'frag') thrown.frag(o, D, f.body, f); else { const id = GUN_IDS[m.g]; thrown[m.k](o, o, D, { ...GUNS[id], id, by: f }, f.body); play(id, .8, 1, f.body); f.actor.recoil = 1; } },
  fx: m => { bend(m.f); if (m.say) banner(String(m.say).slice(0, 90)); }, ab: m => stunt(m, { me, L, fx, alive: me.alive && state !== 'over', who: { id: net.id, on: () => net.on, name: i => seats[i]?.name || 'Someone', all: i => seats.filter(f => f && !f.gone && f.alive && (i === undefined || i < 0 || f === seats[i])).map(f => f.body) } }),
  nk: m => { const by = seats[m.i]; if (by) siren(by); },
  o: m => { for (const [i, k, d, t] of m.p) { const f = seats[i]; if (f) { f.kills = k; f.deaths = d; f.tier = t; } } const nuker = m.by >= 0 ? seats[m.by] : null; if (L.edit) endEdit(); if (state !== 'over') { state = 'play'; finish(nuker); } L.next = m.n; L.again = false; },
  w: async w => { if (!await arrive(w).catch(e => toast(e.message))) return; if (L.again || touch.on) enter('net'); else { state = 'play'; hud(0); pause(); text($('#msg'), 'The next match has started.'); } tips(); },
  lost: why => { if (L.edit) endEdit(); awake(false); document.exitPointerLock?.(); toLobby(); toast(why); },
};
function toast(t) { $('#note').textContent = t; clearTimeout(ui.nt); ui.nt = setTimeout(() => $('#note').textContent = '', 6000); }
function shots(m) {
  const f = seats[m.i], id = GUN_IDS[m.g], g = GUNS[id]; if (!f || f === me || !g || !Array.isArray(m.e)) return; const b = f.body, mx = b.x - Math.sin(b.yaw) * .75 + Math.cos(b.yaw) * .12, my = b.y + b.h - .46 + Math.sin(f.pitch) * .6, mz = b.z - Math.cos(b.yaw) * .75 - Math.sin(b.yaw) * .12, c = TRC[id];
  for (const [x, y, z, hit] of m.e) { fx.tracer(mx, my, mz, x, y, z, g.scope ? 420 : 230, g.shot === 'beam' ? [1.5, 1.1, .4] : c === 1 ? hue() : c); const l = Math.hypot(x - mx, y - my, z - mz) || 1, dx = (x - mx) / l, dy = (y - my) / l, dz = (z - mz) / l; if (hit) fx.hit(x, y, z, dx, dy, dz, 0xff4f30, 4); else if (solids.ray(x - dx * .4, y - dy * .4, z - dz * .4, dx, dy, dz, 1)) { HP.x = x; HP.y = y; HP.z = z; const [nx, ny, nz] = [H.x, H.y, H.z]; fx.impact(HP, nx, ny, nz); if (Math.random() < .3) play('ric', .5, 1, HP); } }
  play(f.att?.muzzle === 'supp' && id === f.prim ? 'supp' : id, .8, 1, b); fx.flash(mx, my, mz); f.actor.recoil = 1;
}
// runs every frame you are in an online match, even while paused, because nobody else stops
function follow() {
  if (!net.on) return; const b = me.body; pulse(me.alive && life >= 0 && state !== 'over' ? [life, r4(b.x), r4(b.y), r4(b.z), r4(L.yaw), r4(clamp(L.pitch, -1.55, 1.55)), (b.crouching ? 1 : 0) | (b.sliding ? 2 : 0) | (b.g ? 4 : 0), L.slot] : null);
  sample((i, q) => { const f = seats[i]; if (!f || f === me) return; const c = f.body; c.x = c.px = q.x; c.y = c.py = q.y; c.z = c.pz = q.z; c.vx = q.vx; c.vy = q.vy; c.vz = q.vz; c.yaw = q.yaw; f.pitch = q.pitch; c.crouching = !!(q.fl & 1); c.h = q.fl & 1 ? MOVE.crouch : MOVE.stand; c.sliding = !!(q.fl & 2); c.g = !!(q.fl & 4); f.shield = q.fl & 64 ? .2 : 0; const blade = !!(q.fl & 8), g = q.gun * 2 + blade; if (!(q.fl & 32)) f.danceT = 0; if (f.gi !== g && GUN_IDS[q.gun]) { f.gi = g; f.gun = GUN_IDS[q.gun]; f.actor.weapon(f.gun, f.gun === f.prim || f.bot ? f.camo : f.camo2, f.gun === f.prim ? f.att : {}); f.actor.blade(blade); } });
  if (state === 'over' && L.next > 0) text($('#wait'), L.again ? `Starting in ${Math.ceil(L.next)}` : `Next match in ${Math.ceil(L.next)}`);
}
function online(dt, real) {
  if (L.nuk) { nukeStep(dt); if (state !== 'play' || L.nuk.boom) return; } for (const f of fighters) { f.cd -= dt; f.spread = damp(f.spread, 0, 8, dt); if (f.danceT > 0) f.danceT -= dt; } me.shield -= real; if (!me.alive) me.respawn = Math.max(0, me.respawn - real);
  thrown.update(dt, solids, THROW); if (touch.on) thumbs(dt); control(dt); acc += dt; let n = 0; while (acc >= 1 / 120 && n++ < 14) { acc -= 1 / 120; if (fun.ice > 0) { const b = me.body; b.px = b.x; b.py = b.y; b.pz = b.z; } else stepPlayer(1 / 120); } if (n > 13) acc = 0;
  for (const f of fighters) { const b = f.body; if (f !== me && f.alive && me.alive) { const a = me.body, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < .72 && d > 1e-3 && Math.abs(a.y - b.y) < 1.5) { const k = (.72 - d) * 6 / d; a.vx -= dx * k; a.vz -= dz * k; } } if (!f.alive || !b.g || b.sliding || b.speed < 2) continue; f.foot += b.speed * dt; if (f.foot > 2.7) { f.foot = 0; play('step', f === me ? .3 : .85, 1, f === me ? null : b); } }
}
/* ---------- frame ---------- */
let prev = 0, acc = 0, accB = 0, slow = 0, slowN = 0, lastMs = 0, lastScale = 1, capped = false; // capped: fewer pixels did not help, so the limit is elsewhere
function simulate(dt, real) {
  now += dt; played += dt; if (net.on) return online(dt, real); if (L.nuk) { nukeStep(dt); if (state !== 'play' || L.nuk.boom) return; } else if ((clock -= dt) <= 0) return finish(); G.pathBudget = 1;
  for (const f of fighters) { f.cd -= dt; f.shield -= dt; f.spread = damp(f.spread, 0, 8, dt); if (f.alive && f.hp < 100 && now - f.last > (f.perk === 'medic' ? 2 : 4.5)) f.hp = Math.min(100, f.hp + (f.perk === 'medic' ? 44 : 22) * dt); if (!f.alive) { f.respawn -= dt; if (f.respawn <= 0) { spawn(f); if (f === me) document.body.classList.add('playing'); } } else if (f !== me && f.rel > 0 && (f.rel -= dt) <= 0) f.ammo = f.G.mag; }
  thrown.update(dt, solids, THROW); if (state !== 'play') return; if (touch.on) thumbs(dt); control(dt); if (state !== 'play') return; acc += dt; let n = 0; while (acc >= 1 / 120 && n++ < 8) { acc -= 1 / 120; stepPlayer(1 / 120); } if (n > 7) acc = 0;
  accB += dt; n = 0; while (accB >= 1 / 60 && n++ < 4) { accB -= 1 / 60; for (const f of fighters) if (f !== me && f.alive) { if (f.danceT > 0) { f.danceT -= 1 / 60; f.body.step(1 / 60, 0, 0, false, false, 5); if (Math.random() < .12) { const c = hue(), p = f.body; fx.put(p.x + rand(-.6, .6), p.y + rand(1, 2.1), p.z + rand(-.6, .6), 0, 1.2, 0, .7, .06, -.4, c[0] * 2, c[1] * 2, c[2] * 2); } } else f.brain.think(1 / 60); pads(f); f.body.ev = 0; if (state !== 'play') return; } if (n > 3) accB = 0; }
  // nobody stands inside anybody
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) { const p = fighters[i], q = fighters[j]; if (!p.alive || !q.alive) continue; const a = p.body, c = q.body, dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz); if (d < .72 && d > 1e-3 && Math.abs(a.y - c.y) < 1.5) { const k = (.72 - d) * 6 / d; a.vx -= dx * k * .5; a.vz -= dz * k * .5; c.vx += dx * k * .5; c.vz += dz * k * .5; } }
  for (const f of fighters) { const b = f.body; if (f.alive && b.y < -20) { f.hp = 0; spawn(f); } if (!f.alive || !b.g || b.sliding || b.speed < 2) continue; f.foot += b.speed * dt; if (f.foot > 2.7) { f.foot = 0; play('step', f === me ? .3 : .85, 1, f === me ? null : b); } }
}
const look = new THREE.Vector3();
function frame(t) {
  requestAnimationFrame(frame); let dt = (t - prev) / 1000; prev = t; if (!(dt > 0) || moving) return; const raw = dt; dt = Math.min(dt, .05);
  if (net.on) { follow(); if (state === 'over' && L.next > 0) L.next -= dt; } const real = dt; dt *= RULES.time; if (net.on && state === 'play') feel(real, t, L, me.danceT > 0 && me.alive); if (state === 'play') simulate(dt, real); fx.update(state === 'pause' ? 0 : dt, renderer.getPixelRatio() * HH / (2 * Math.tan(cam.fov * Math.PI / 360))); world.update(now + t / 1000, dt);
  const b = me.body, alpha = acc * 120, al = accB * 60, lobby = state === 'menu', over = state === 'over', menu = lobby || over, cine = L.nuk?.boom, onBench = lobby && ui.show() !== 'me';
  if (lobby) lobbyCam(dt); else if (cine) { const q = L.nuk.t - BOOM; L.shake = damp(L.shake, 0, .9, dt); if (over) { L.nuk.t += dt; nukeFx.m.material.uniforms.t.value = q + dt; } const N = world.map.nuke; cam.position.set(N[0] + Math.sin(t * .05) * L.shake * .5, N[1] + Math.sin(t * .063) * L.shake * .5, N[2]); cam.lookAt(0, 19 + q * .4, 0); }
  else if (over) { const a = t * .00004 + 2.2; const [r, h] = world.map.over; cam.position.set(Math.sin(a) * r, h + Math.sin(a * 2) * 1.5, Math.cos(a) * r); cam.lookAt(0, 2, 0); if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); } }
  else {
    // recoil spring sits on top of the mouse, so aim itself is never smoothed
    L.rpv = (L.rpv || 0); L.ryv = (L.ryv || 0); for (let i = 0; i < 2; i++) { const h = dt / 2; L.rpv += (-L.rp * 190 - L.rpv * 19) * h; L.rp += L.rpv * h; L.ryv += (-L.ry * 190 - L.ryv * 19) * h; L.ry += L.ryv * h; }
    const eye = b.crouching ? (b.sliding ? .86 : 1.02) : 1.62; L.eye = damp(L.eye, eye, 15, dt); const st = I.r - I.l; L.roll = damp(L.roll, b.sliding ? .045 : -st * .012, 9, dt); L.shake = damp(L.shake, 0, 6, dt);
    if (me.alive) { cam.position.set(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha) + L.eye - vm.land * .09, lerp(b.pz, b.z, alpha)); const q = L.shake * .02; cam.rotation.set(clamp(L.pitch + L.rp + Math.sin(t * .071) * q, -1.56, 1.56), L.yaw + L.ry + Math.sin(t * .053) * q, L.roll + (net.on ? fun.roll : 0) + Math.sin(t * .061) * q); }
    else { L.deadT += dt; const k = L.killer?.body; if (k && L.killer !== me) { look.set(k.x, k.y + 1.3, k.z); const y = Math.atan2(-(look.x - cam.position.x), -(look.z - cam.position.z)), p = Math.atan2(look.y - cam.position.y, Math.hypot(look.x - cam.position.x, look.z - cam.position.z)); cam.rotation.y += wrapPi(y - cam.rotation.y) * (1 - Math.exp(-5 * dt)); cam.rotation.x = damp(cam.rotation.x, p, 5, dt); } cam.rotation.z = damp(cam.rotation.z, .22, 3, dt); cam.position.y = Math.max(b.y + .45, cam.position.y - dt * 2.2); text($('#dead p'), `Back in ${Math.max(0, me.respawn).toFixed(1)}`); }
    const g = me.G, base = vfov(), want = L.slot !== 2 ? lerp(base, base * g.fov, smooth(vm.ads)) : base, sp = me.alive ? clamp((b.speed - 9) / 7, 0, 1) * 7 * (1 - vm.ads) : 0; L.fov = damp(L.fov, sp, 7, dt); const f = net.on && Math.abs(fun.fov) > .05 ? clamp(want + L.fov + fun.fov, 14, 135) : want + L.fov; if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
  ear.x = cam.position.x; ear.y = cam.position.y; ear.z = cam.position.z; ear.yaw = menu ? 0 : L.yaw;
  if (state !== 'pause' && !lobby) for (const f of fighters) if (f !== me && !f.gone) f.actor.update(dt, { body: f.body, pitch: f.pitch, alpha: al, floor: f.floor, dance: f.danceT > 0 }, solids);
  // someone right on top of you is not drawn, so you never see the inside of a body
  if (state === 'play' && !cine) for (const f of fighters) if (f !== me && !f.gone && !(f.actor.dead > 2.6)) f.actor.g.visible = Math.abs(f.body.y + .9 - cam.position.y) > 1.3 || Math.hypot(f.body.x - cam.position.x, f.body.z - cam.position.z) > .48;
  if (state === 'play' && !cine) { mine.g.visible = me.alive; if (me.alive) mine.update(dt, { body: b, pitch: L.pitch, alpha }, solids); mine.sh.visible = false; } else if (over) mine.g.visible = mine.sh.visible = false;
  // picture: world, then whatever is in your hands, then the grade
  const H2 = !fast(); if (H2) { const k = renderer.getPixelRatio(); post.size(W * k, HH * k, mobile ? 2 : 4); } DYN.dynOn.value = 0; post.fin.uniforms.dead.value = damp(post.fin.uniforms.dead.value, state === 'play' && !me.alive ? 1 : 0, 6, dt);
  const benchStill = onBench && H2 && stillFor > 3;
  if (benchStill) post.back(); else { if (H2 && !cine) dyn.render(renderer, scene, cam.position.x, cam.position.y, cam.position.z); renderer.setRenderTarget(H2 ? post.rt : null); renderer.setViewport(0, 0, W, HH); renderer.clear(); if (onBench) mine.g.visible = mine.sh.visible = false; if (H2 || !onBench) renderer.render(scene, cam); if (H2 && !onBench && (ultra() || scale > .8)) post.shade(cam, ultra()); if (lobby) mine.g.visible = true; if (onBench && H2) { post.still(); post.back(); stillFor = (+stillFor || 0) + 1; } }
  if (!onBench) stillFor = '';
  if (onBench) { renderer.setRenderTarget(H2 ? post.rt : null); drawBench(dt, t); }
  else if (!menu && me.alive && !cine) {
    L.lightT = (L.lightT || 0) - dt; if (L.lightT <= 0) { L.lightT = .1; L.lit = solids.ray(b.x, b.y + 1.5, b.z, SUN.x, SUN.y, SUN.z, 60) ? 0 : cloudAt(b.x, b.z, DYN.cloudT.value); }
    if (H2 && vm.focus > .02 && !vm.ads) post.defocus(Math.min(1, vm.focus) * .85);
    if (state === 'play') vm.update({ dt, speed: b.speed, grounded: b.g, sliding: b.sliding, vy: b.vy, strafe: I.r - I.l, mdx: I.mdx, mdy: I.mdy, ads: I.ads && L.slot !== 2 && me.rel <= 0 && L.eqT <= 0, reload: L.slot !== 2 && me.rel > 0 ? 1 - me.rel / me.G.reload : -1, ammo: me.ammo, sun: SUN }, cam.quaternion, L.lit); vm.sun.castShadow = H2; if (H2) renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(H2 ? post.rt : null); renderer.clearDepth(); renderer.render(vm.scene, vm.cam);
  }
  if (H2) { post.fin.uniforms.shp.value = onBench ? 0 : .12; post.finish(cam, SUN, t / 1000, !onBench && !cine); }
  I.mdx = I.mdy = 0; if (state === 'play') hud(dt);
  // keep it smooth: drop render resolution if this machine is struggling
  if (state === 'play' && raw < .2) { slow += raw; if (++slowN === 90) { const ms = slow / 90 * 1000; if (lastMs && ms > lastMs * .94) { scale = lastScale; capped = true; lastMs = 0; resize(); } else if (ms > 18.5 && scale > (ultra() ? .7 : .55) && !capped) { lastMs = ms; lastScale = scale; scale = Math.max(ultra() ? .7 : .55, scale - .12); resize(); } else lastMs = 0; slow = slowN = 0; } }
}

/* ---------- changing map ---------- */
let moving = null, mapped = 'isle';
// Only the map you picked is in memory. The old one goes once the new one has been downloaded.
async function goMap(id) {
  if (!MAPS[id] || moving || world.id === id) return; const el = $('#load'), step = (p, t) => { $('#load i').style.width = p * 100 + '%'; text($('#load p'), t); }; moving = id; document.body.classList.add('moving'); step(.02, 'Travelling to ' + MAPS[id].name); await breathe(); await breathe();
  try { let w; try { const old = world; w = await buildWorld(renderer, scene, id, step, fast(), () => old.free()); } catch (e) { console.warn(e); if (state === 'menu') { save.map = mapped; stillFor = ''; tab('home'); } toast('That map would not load. Check your connection.'); return false; }
    settle(w); fighters.forEach(f => { f.body.w = solids; f.alive = false; }); setQuality(); warm(); } finally { moving = null; document.body.classList.remove('moving'); prev = performance.now(); stillFor = ''; if (state === 'menu' && !net.on && !L.edit && world.id !== save.map) queueMicrotask(() => goMap(save.map)); }
}
function settle(w) { world = w; mapped = w.id; solids = w.solids; spot = w.map.lobby; L.lob = 0; }
function warm() { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; if (post.rt || fast()) { cam.position.set(10, 8, 26); cam.lookAt(0, 2, 0); renderer.setRenderTarget(fast() ? null : post.rt); renderer.render(scene, cam); renderer.setRenderTarget(null); } }

/* ---------- lobby ---------- */
let spot = MAPS.isle.lobby; const stand = { px: 0, x: 0, py: 0, y: 0, pz: 0, z: 0, yaw: 0, vx: 0, vz: 0, g: true }; let turn = 0;
function setMine(vis) { mine.g.traverse(m => { if (m.isMesh) vis ? m.layers.enable(0) : m.layers.disable(0); }); mine.sh.layers.set(vis ? 0 : 3); }
let worn = ''; function dressMe() {
  const O = fitOut(save.op, save.out, save.wear), fine = hasShape(1, save.op), key = JSON.stringify([save.op, save.out, save.glove, save.wear, fine]);
  if (worn !== key) { worn = key; mine.q = fine ? 1 : 1.6; mine.dress(O); vm.setSkin({ c: O.c, a: O.a }, GLOVES[save.glove], O.wear.c || O.pat || 'none'); if (!fine) growShape(1, save.op, breathe).then(() => { if (state === 'menu') dressMe(); }); } // a lighter body stands in while the detailed one is made
  mine.weapon(save.gun, save.camo[save.gun], kit().att); vm.setKnife(save.knife, save.fin, save.grip); }
function toLobby() { setFx(null, me); HIT.s = HIT.k = 1; if (net.on) leave(); if (world.id !== save.map) queueMicrotask(() => goMap(save.map)); L.edit = false; ui.live = false; state = 'menu'; document.body.className = 'menu'; nukeFx.stop(); thrown.clear(); dot.visible = false; L.nuk = null; L.nukeReady = false; post.fin.uniforms.exp1.value = 1; show($('#flash'), 0); setMine(true); mine.revive(); for (const f of fighters) if (f.actor) f.actor.g.visible = f.actor.sh.visible = false; stillFor = ''; dressMe(); tab('home'); }
const shift = c => { const r = $('#stage').getBoundingClientRect(); c.setViewOffset(W, HH, W / 2 - (r.left + r.width / 2), HH / 2 - (r.top + r.height / 2), W, HH); return r; };
function lobbyCam(dt) {
  const d = ui.tab === 'class' ? (ui.slot === 'op' && ui.step.op === 'wear' && ui.piece === 'h' ? 2.1 : 2.95) : 3.35, sx = -Math.sin(spot.yaw), cz = -Math.cos(spot.yaw); cam.position.set(spot.x, spot.y, spot.z); cam.rotation.set(-.03, spot.yaw, 0); const sr = shift(cam); cam.fov = 2 * Math.atan(Math.tan(22 * Math.PI / 180) * Math.max(1, .86 * HH / Math.max(120, sr.height))) * 180 / Math.PI; cam.updateProjectionMatrix(); if (!bench.drag) turn = damp(turn, wrapPi(turn), 1, dt);
  L.lob = damp(L.lob || d, d, 8, dt); stand.px = stand.x = spot.x + sx * L.lob; stand.pz = stand.z = spot.z + cz * L.lob; stand.yaw = spot.yaw + Math.PI + .5 + turn; mine.update(dt, { body: stand, pitch: -.1 + Math.sin(performance.now() * .0011) * .012, alpha: 1 }, solids); mine.mat.tick(now + performance.now() / 1000); mine.gmat.tick(performance.now() / 1000);
}
/* ---------- weapon and knife bench ---------- */
function makeBench() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 2, .01, 10), d = new THREE.DirectionalLight(0xffe9cc, 4.2), e = new THREE.DirectionalLight(0x9fc4ff, 2); d.position.set(-1, 1.7, 1.6); e.position.set(1.5, .4, -1.2); const pivot = new THREE.Group(), hold = new THREE.Group(), gun = new THREE.Group(), gs = new THREE.Group(); pivot.add(hold); gs.add(gun); s.add(d, e, new THREE.HemisphereLight(0xdcebff, 0xf0dcc0, .8), pivot, gs);
  const mk = m => { const o = new THREE.Mesh(undefined, m); gun.add(o); return o; }; return { s, c, pivot, hold, gun, gs, b: mk(vm.gmat), m: mk(vm.gmat), o: mk(vm.gmat), g: mk(vm.glass.material), k: (() => { const o = mk(vm.markM.material); o.geometry = vm.markM.geometry; o.rotation.y = -Math.PI / 2; return o; })(), ry: 0, rx: .1, vy: .35, t: 9, anim: null, kn: null };
}
function dressBench() {
  if (bench.kn) bench.hold.remove(bench.kn.root); bench.kn = knifeModel(save.knife, finishMaterial(save.fin, world.env), vm.mat, GRIPS[save.grip][1]); bench.hold.add(bench.kn.root); const y = { karambit: .035, butterfly: -.045, bayonet: -.082, stiletto: -.06, kukri: -.085 }[save.knife]; bench.kn.root.position.set(0, y, save.knife === 'karambit' ? .03 : 0);
  const id = ui.gun || save.gun, m = gunModel(id, kit().att), B = bench; B.id = id; B.b.geometry = m.body; B.m.geometry = m.mag; B.o.visible = !!m.bolt; if (m.bolt) B.o.geometry = m.bolt; B.g.visible = !!m.glass; if (m.glass) B.g.geometry = m.glass; vm.gmat.camo(save.camo[id]); vm.gmat.vol(m); const k = MARK[id]; B.act = m.act; if (B.k.visible = !!k) { B.k.position.set(k[0] - .0006, k[1], k[2]); B.k.scale.setScalar(k[3]); vm.markM.material.map = markTex(id); vm.markM.material.needsUpdate = true; } B.o.position.set(0, 0, 0); B.o.rotation.set(0, 0, 0); B.ao = { p: [0, 0, 0], r: [0, 0, 0], s: 1 }; m.body.computeBoundingBox(); m.body.boundingBox.getCenter(B.gun.position).multiplyScalar(-1); const bb = m.body.boundingBox; B.len = Math.max(bb.max.z - bb.min.z, (bb.max.y - bb.min.y) * 1.75);
}
function drawBench(dt, t) {
  const r = $('#stage').getBoundingClientRect(), B = bench, knife = ui.show() === 'knife'; if (r.width < 20) return; if (B.live) return drawHands(dt, r); if (!B.drag) { B.ry += B.vy * dt; B.vy = damp(B.vy, .35, 2, dt); B.rx = damp(B.rx, .1, 2, dt); } B.pivot.visible = knife; B.gs.visible = !knife;
  const size = knife ? .3 : Math.max(.3, B.len * 1.02), th = Math.tan(13 * Math.PI / 180), z = size / 2 / th * Math.max(HH / r.width, .45 * HH / r.height); B.c.position.z = z; B.c.aspect = W / HH; shift(B.c); vm.gmat.tick(t / 1000); B.gs.rotation.set(B.rx, B.ry + Math.PI / 2, 0); if (B.act) { const o = B.ao; o.p.fill(0); o.r.fill(0); o.s = 1; B.act(o, 1, 0, t / 1000, -1, 1, 0); B.o.position.set(...o.p); B.o.rotation.set(...o.r); }
  if (knife) { B.pivot.rotation.set(B.rx, 0, save.knife === 'karambit' ? -1.25 : -1.02); B.hold.rotation.set(0, B.ry + Math.PI / 2, 0); B.t += dt; const live = B.anim && B.t < B.anim.d; if (live && B.anim.s) while (B.cue < B.anim.s.length && B.t >= B.anim.s[B.cue][0]) play(B.anim.s[B.cue++][1], .8); poseKnife(B.kn, live && B.anim, B.t); }
  renderer.clearDepth(); renderer.render(B.s, B.c);
}

/* ---------- menus ---------- */
const flick = () => { bench.anim = ANIMS[save.knife].flourish; bench.t = 0; bench.cue = 0; };
// Inspect from the home screen plays the real first-person hands, in place of the turntable, until the move ends
ui.inspect = () => { initAudio(save.vol); if (ui.show() === 'me') return; const knife = ui.show() === 'knife'; if (!bench.live) { if (knife) { vm.showKnife('draw'); vm.stop(.01); } else { const id = ui.gun || save.gun; vm.showGun(id, true, save.camo[id], tuned(id, kit().att)); } vm.ads = vm.slide = vm.focus = 0; } bench.live = true; bench.anim = null; vm.inspect(); };
ui.letGo = () => { if (bench?.live) vm.release(); }; const benchSun = new THREE.Vector3(-.62, .62, .55).normalize(), level0 = new THREE.Quaternion();
function drawHands(dt, r) { const c = vm.cam; c.aspect = W / HH; c.fov = 2 * Math.atan(Math.tan(25 * Math.PI / 180) * Math.max(HH / r.height, .82 * HH / r.width * 1.25)) * 180 / Math.PI; shift(c); vm.update({ dt, speed: 0, grounded: true, sliding: false, vy: 0, strafe: 0, mdx: 0, mdy: 0, ads: false, reload: -1, sun: benchSun }, level0, 1); vm.cam.position.set(.03, -.02, .03); vm.sun.castShadow = true; renderer.shadowMap.needsUpdate = true; renderer.clearDepth(); renderer.render(vm.scene, c); if (!vm.kind) stopHands(); }
function stopHands() { if (!bench?.live) return; bench.live = false; vm.stop(0); const c = vm.cam; c.position.set(0, 0, 0); c.clearViewOffset(); c.fov = 56; c.aspect = W / HH; c.updateProjectionMatrix(); vm.gmat.envMapIntensity = vm.mat.envMapIntensity = 1; dressBench(); }
ui.go = () => enter(true); ui.travel = goMap; ui.changed = what => { initAudio(save.vol); stopHands(); if (what === 'flick') return flick(); if (['class', 'outfit', 'glove', 'gun', 'camo', 'knife', 'part', 'tab'].includes(what)) { dressMe(); dressBench(); } if (what === 'knife' && ui.show() === 'knife') flick(); if (what === 'gun' || what === 'tab') bench.ry = 0; };
const OPT = [['sens', 'Mouse sensitivity', .2, 8, .05], ['fov', 'Field of view', 80, 120, 1], ['vol', 'Volume', 0, 1, .05], ['skill', 'Bot difficulty', { easy: 'Easy', normal: 'Normal', hard: 'Hard' }], [QK, 'Graphics', { fast: 'Fast', normal: 'Normal', ultra: 'Ultra' }], ['cross', 'Crosshair colour', { '#ffffff': 'White', '#39ff6a': 'Green', '#ff3df0': 'Magenta', '#ffe600': 'Yellow', '#00e5ff': 'Cyan' }], ['toggleAds', 'Toggle aim instead of hold']];
const optHtml = (L, id) => L.map(([k, n, a, b, s]) => `<label>${n}` + (typeof a === 'object' ? `<select data-o="${k}">${Object.entries(a).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>` : a === undefined ? `<input type="checkbox" data-o="${k}">` : `<input type="range" data-o="${k}" min="${a}" max="${b}" step="${s}"><output></output>`) + '</label>').join('');
const GFX = { fast: 'Fast', normal: 'Normal', ultra: 'Ultra' }, HELP = [['tc.ads', 'Aim down sights when you shoot'], ['tc.auto', 'Auto fire when you aim at someone'], ['tc.assist', 'Aim assist'], ['tc.buzz', 'Vibrate on hits and kills']];
$('#opts').innerHTML = optHtml(OPT); $('#popts').innerHTML = optHtml([['sens', 'Sensitivity', .2, 8, .05], ['tc.sens', 'Look speed', .2, 3, .05], ['tc.asens', 'Aiming speed', .2, 3, .05], ['fov', 'View', 80, 120, 1], ['vol', 'Volume', 0, 1, .05], [QK, 'Graphics', GFX], ['tc.ads', 'Aim when you shoot'], ['tc.auto', 'Auto fire']]); $('#topt').innerHTML = optHtml([['tc.sens', 'Look speed', .2, 3, .05], ['tc.asens', 'Look speed while aiming', .2, 3, .05], ...HELP, ['tc.left', 'Left handed'], ['tc.op', 'Button visibility', .2, 1, .05]]); $('#helps').innerHTML = optHtml(HELP);
$('#clipo').innerHTML = optHtml([['clip.on', 'Smooth aim (V in a match)'], ['clip.when', 'Works', { hold: 'While you shoot or aim', always: 'All the time' }], ['clip.smooth', 'Smoothness', 1, 10, .5], ['clip.range', 'How far it reaches', 5, 180, 5], ['clip.at', 'Aims for', { head: 'Head', chest: 'Chest' }], ['clip.fire', 'Shoot by itself when on target']]);
if (/[?&]clips\b/.test(location.search)) { save.clip.own = true; store(); }
const geto = k => { const [a, b] = k.split('.'); return b ? save[a][b] : save[a]; }, seto = (k, v) => { const [a, b] = k.split('.'); if (b) save[a][b] = v; else save[a] = v; };
const syncOpts = () => { $('#clip').hidden = !mayClip(); for (const e of document.querySelectorAll('[data-o]')) { const k = e.dataset.o; if (e.type === 'checkbox') e.checked = geto(k); else e.value = geto(k); if (e.type === 'range') e.nextElementSibling.textContent = k === 'clip.range' ? geto(k) + '°' : k === 'vol' || k === 'tc.op' ? Math.round(geto(k) * 100) + '%' : +(+geto(k)).toFixed(2); } }; syncOpts();
for (const e of document.querySelectorAll('[data-o]')) e.oninput = () => { const k = e.dataset.o; seto(k, e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value); store(); if (k === 'tc.left' || k === 'tc.op') place(); syncOpts(); if (k === 'vol') setVolume(save.vol); if (k === QK) { setQuality(); if (state === 'pause' || state === 'menu') drawUI(); } if (k === 'cross') document.documentElement.style.setProperty('--ch', save.cross); if (k === 'skill' && state === 'menu') drawUI(); };
document.documentElement.style.setProperty('--ch', save.cross);
$('#keys').innerHTML = [['WASD', 'Move'], ['Space', 'Jump, hold to hop'], ['Shift', 'Slide'], ['Q', 'Knife / gun'], ['F', 'Inspect. Keep tapping to spin it up'], ['G', 'Throw'], ['R', 'Reload'], ['1 2 3', 'Weapons'], ['Right mouse', 'Aim'], ['Tab', 'Scores'], ['N', 'Call in a nuke']].map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('');

/* ---------- input ---------- */
let locked = false, free = false;
async function lock() { if (touch.on) { free = true; return; } try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch (e) { if (e?.name === 'NotSupportedError') try { await canvas.requestPointerLock(); return; } catch { } if (!document.pointerLockElement && !free) { if (e?.name === 'SecurityError' || e?.name === 'InvalidStateError' || relock) { text($('#msg'), 'The browser needs a second before it can grab the mouse again. Press Resume once more.'); pause(true); } else { free = true; } } } relock = true; }
let relock = false;
function enter(fresh) {
  stopHands(); initAudio(save.vol); play('draw', .7); if (fresh) { cam.clearViewOffset(); setMine(false); if (fresh !== 'net') startMatch(); else for (const f of fighters) if (f.actor && !f.gone && f.alive) f.actor.g.visible = true; } else { if (L.edit) endEdit(); if (net.on) send({ t: 'kit', k: myKit() }); if (me.alive && JSON.stringify(snap()) !== JSON.stringify(K)) hint('You get the new class when you respawn.'); }
  state = 'play'; document.body.className = L.nuk?.boom ? 'playing cine' : 'playing'; text($('#msg'), ''); clearKeys(); awake(true); if (touch.on) bigScreen(); acc = accB = 0; document.activeElement?.blur?.(); lock();
}
// The same class screen as at home, opened in the middle of a match. Nothing moves while you are in it.
function startEdit() { if (state !== 'pause') return; L.edit = true; ui.live = true; state = 'menu'; document.body.className = 'menu editing'; setMine(true); mine.revive(); for (const f of fighters) if (f.actor) f.actor.g.visible = f.actor.sh.visible = false; vm.release?.(); stillFor = ''; dressMe(); tab('class'); $('#back').focus({ preventScroll: true }); }
function endEdit() { stopHands(); L.edit = ui.live = false; cam.clearViewOffset(); setMine(false); for (const f of fighters) if (f.actor && !f.gone && (f.alive || f.actor.dead)) f.actor.g.visible = f.actor.sh.visible = true; carry(); L.fov = 0; cam.fov = vfov(); cam.updateProjectionMatrix(); if (me.alive) { if (me.rel > 0) me.rel = 0; L.slot === 2 ? vm.showKnife('draw') : held(); } }
$('#edit').onclick = () => { play('ui'); startEdit(); }; $('#back').onclick = () => enter(false);
const pclass = () => $('#pclass').innerHTML = save.classes.map((c, i) => `<button role="radio" data-i="${i}" aria-checked="${i === save.cls}"><b>${esc(className(i))}</b><small>${GUNS[c.gun].name}</small></button>`).join('');
function pause(keep) { if (state !== 'play') return; if (L.nuk?.boom) return; state = 'pause'; if (!keep) text($('#msg'), ''); document.body.className = 'paused'; clearKeys(); pclass(); syncOpts(); $('#share').style.display = net.on && net.priv ? 'flex' : ''; if (net.on) { text($('#room'), 'Room ' + net.code); } $('#resume').focus({ preventScroll: true }); }
const clearKeys = () => { I.f = I.b = I.l = I.r = I.jump = I.crouch = 0; I.fire = I.ads = I.tap = I.adsTap = false; liftAll(); document.body.classList.remove('tab'); };
$('#pclass').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.cls = +b.dataset.i; ui.gun = save.gun; store(); play('ui'); pclass(); $(`#pclass [data-i="${save.cls}"]`).focus(); };
$('#resume').onclick = () => enter(false); $('#again').onclick = () => { if (!net.on) return enter(true); L.again = true; if (!touch.on) canvas.requestPointerLock?.()?.catch?.(() => { }); play('ui'); }; $('#leave').onclick = () => { awake(false); toLobby(); }; $('#quit').onclick = () => { save.stats.time += played | 0; store(true); awake(false); toLobby(); };
$('#cog').onclick = () => { syncOpts(); $('#set').showModal(); }; bind();
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked) pause(); }); document.addEventListener('pointerlockerror', () => { });
addEventListener('mousemove', e => { if (state !== 'play' || touch.on || !(locked || free)) return; const k = save.sens * .022 * Math.PI / 180 * (vm.ads > .3 && L.slot !== 2 ? lerp(1, me.G.fov, vm.ads) : 1); let x = e.movementX, y = e.movementY; if (Math.abs(x) > 900 || Math.abs(y) > 900) return; I.mdx += x; I.mdy += y; if (!me.alive) return; L.yaw = wrapPi(L.yaw - x * k); L.pitch = clamp(L.pitch - y * k, -1.54, 1.54); });
canvas.addEventListener('mousedown', e => { if (state !== 'play' || L.nuk?.boom || touch.on) return; if (!locked && !free) return void lock(); if (e.button === 0) { I.fire = I.tap = true; L.trig = false; } if (e.button === 1) { e.preventDefault(); doInspect(); } if (e.button === 2) { I.adsTap = true; I.ads = save.toggleAds ? !I.ads : true; } });
addEventListener('mouseup', e => { if (e.button === 1) vm?.release(); if (e.button === 0) I.fire = false; if (e.button === 2 && !save.toggleAds) I.ads = false; }); 
const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'jump', ShiftLeft: 'crouch', ShiftRight: 'crouch', KeyC: 'crouch' };
addEventListener('keydown', e => {
  if (L.edit && state === 'menu' && e.code === 'Escape') { endEdit(); state = 'play'; return pause(); }
  if (state === 'menu' && e.code === 'KeyF' && !e.repeat && !e.target.closest?.('input,select,dialog')) return void ui.inspect();
  if (state !== 'play' || L.nuk?.boom) return; if (KEY[e.code]) { I[KEY[e.code]] = 1; e.preventDefault(); return; } if (e.code === 'Tab') { e.preventDefault(); L.showT = 0; document.body.classList.add('tab'); return; } if (e.repeat) return;
  if (e.code === 'Escape' && free) pause(); if (e.code === 'KeyQ') toSlot(L.slot === 2 ? L.lastGun : 2); if (e.code === 'Digit1') toSlot(0); if (e.code === 'Digit2') toSlot(1); if (e.code === 'Digit3') toSlot(2); if (e.code === 'KeyN') callNuke(); if (e.code === 'KeyV') clipKey(); if (e.code === 'KeyG') toss();
  if (e.code === 'KeyR') { if (L.slot !== 2) reload(me); } if (e.code === 'KeyF') doInspect();
});
const doInspect = () => { if (me.alive && !(L.slot !== 2 && me.rel > 0) && !I.ads && L.eqT <= 0) vm.inspect(); };
addEventListener('keyup', e => { if (e.code === 'KeyF') vm?.release(); if (KEY[e.code]) I[KEY[e.code]] = 0; if (e.code === 'Tab') document.body.classList.remove('tab'); }); addEventListener('blur', () => { clearKeys(); if (state === 'play') { document.exitPointerLock?.(); pause(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
guard(() => state === 'play', () => state === 'play' || state === 'pause' || !!L.edit);
for (const b of document.querySelectorAll('.mover')) b.onclick = () => { play('ui'); const s = $('#set').open; $('#set').close(); editLayout(() => { if (s) $('#set').showModal(); }); };
$('#nuke').addEventListener('pointerdown', () => { if (touch.on) callNuke(); });
function welcome() { if (!touch.on || save.tc.asked) return; text($('#hello h2'), `Playing on your ${phoneName()}?`); save.tc.auto = true; syncOpts(); $('#hello').showModal(); $('#hello').onclose = () => { save.tc.asked = true; store(); syncOpts(); initAudio(save.vol); play('ui'); }; }
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state === 'play') pause(); store(true); $('#load').style.display = 'flex'; text($('#load p'), 'Your device needed its graphics memory back. Tap to reload.'); $('#load').onclick = () => location.reload(); });
addEventListener('wheel', e => { if (state !== 'play') return; const n = performance.now(); if (n - (L.wh || 0) < 120) return; L.wh = n; const go = e.deltaY > 0 ? 1 : 2, q = (L.slot + go) % 3; toSlot(q === 1 && !K.side ? (q + go) % 3 : q); }, { passive: true }); addEventListener('resize', resize);
{ const s = $('#stage'); let px = 0, py = 0; s.onpointerdown = e => { bench.drag = true; px = e.clientX; py = e.clientY; s.setPointerCapture(e.pointerId); }; s.onpointermove = e => { if (!bench?.drag) return; const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; bench.ry += dx * .011; turn += dx * .011; bench.rx = clamp(bench.rx + dy * .008, -1, 1); bench.vy = dx * .5; }; s.onpointerup = s.onpointercancel = () => bench.drag = false; }

// camos nobody is wearing yet are painted a few at a time once you are in the menu
async function paintRest() { for (const id of Object.keys(CAMOS)) { while (state === 'play') await new Promise(r => setTimeout(r, 500)); camoTex(id); await breathe(); camoSwatch(id); await breathe(); } }

/* ---------- boot ---------- */
try {
  const step = (p, t) => { $('#load i').style.width = p * 100 + '%'; text($('#load p'), t); }; settle(await buildWorld(renderer, scene, MAPS[save.map] ? save.map : 'isle', (p, t) => step(p * .74, t), fast())); fx = new FX(scene); post = new Post(renderer); nukeFx = new Cloud(scene, SUN);
  await buildAudio(p => step(.74 + p * .06, 'Tuning the sound'));
  step(.82, 'Fitting the gear'); await breathe();
  vm = new ViewModel(world.env, (s, r = 1, v = 1) => play(s, .75 * v, r)); me = mk(save.name, 0xff4f30); begin(I); fighters = [me]; thrown = new Thrown(scene, world.env); mine = new Actor(scene, world.env, fitOut(save.op, save.out, save.wear), { shadowOnly: true });
  for (let i = 0; i < 7; i++) { const f = mk(NAMES[i], COLORS[i]); f.camo = 'none'; f.actor = new Actor(scene, world.env, botOutfit(f.color, i)); await breathe(); f.brain = new Brain(f, G); fighters.push(f); }
  for (const k in GUNS) { vm.showGun(k); await breathe(); } vm.showGun(save.gun, false, save.camo[save.gun]); bench = makeBench(); setQuality(); fighters.forEach(f => { if (f !== me) spawn(f); }); fx.impact({ x: 0, y: -50, z: 0 }, 0, 1, 0);
  // draw everything once now, so nothing hitches the first time it appears
  const rt = fast() ? null : post.rt || (post.size(W, HH, mobile ? 2 : 4), post.rt); cam.position.set(10, 8, 26); cam.lookAt(0, 2, 0); renderer.shadowMap.needsUpdate = true; for (const f of fighters) if (f.actor) f.actor.g.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = false; for (const f of fighters) if (f.actor) f.actor.g.visible = true; nukeFx.m.visible = nukeFx.ring.visible = nukeFx.bomb.visible = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); vm.gun.visible = vm.knife.visible = true; vm.fl.intensity = 1; vm.sun.castShadow = true; renderer.shadowMap.needsUpdate = true; renderer.render(vm.scene, vm.cam); if (rt) post.finish(cam, SUN, 0);
  toLobby(); welcome(); { const c = new URLSearchParams(location.search).get('room'); if (net.ready && c && /^[a-z]{5}$/i.test(c)) { const go = () => openMp(c.toUpperCase()), h = $('#hello'); h.open ? h.addEventListener('close', go, { once: true }) : go(); } } { // a link that carries a profile. The part after # never leaves the browser
    const take = () => { const m = /^#(SLIP-[\w-]+)$/.exec(location.hash); if (!m || state !== 'menu') return; history.replaceState(null, '', location.pathname + location.search); const h = $('#hello'), go = () => openMove(m[1]); h.open ? h.addEventListener('close', go, { once: true }) : go(); }; take(); addEventListener('hashchange', take); }
  prev = performance.now(); requestAnimationFrame(frame); paintRest(); connect(full => { if (state === 'menu' && !L.edit) { if (save.map !== world.id) goMap(save.map); if (full) { syncOpts(); if (touch.on) place(); if (save.tc.asked && $('#hello').open) $('#hello').close(); setQuality(); dressMe(); dressBench(); } drawUI(); } });
  if (location.hostname === 'localhost') window.__g = { net, seats, online: goOnline, leave, get life() { return life; }, get mode() { return mode; }, rearm, touch, setTouch, thumbs, AS, goMap, me, L, I, G, vm, get world() { return world; }, renderer, save, fighters, simulate, kill, damage, toSlot, frame, get state() { return state; }, set free(v) { free = v; }, enter, cam, post, ui, tab, callNuke, streakMedal, toss, thrown, kit, equip, arm, held, doInspect, setQuality, dressBench, get world2() { return world; }, get scale() { return scale; }, pause, spot, mine, finish };
} catch (e) { console.error(e); text($('#load p'), 'Could not start: this game needs WebGL 2 and hardware acceleration turned on in your browser.'); }
