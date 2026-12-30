// One match. The server owns health, hits, scores, spawns and the clock; players own their own footwork, inside limits.
import { Body, C, H, rand, pick, clamp, wrapPi } from '../js/core.js';
import { GUNS } from '../js/stats.js';
import { Brain, SKILL } from '../js/bot.js';
import { tuned, CARRY, SIDES, PARTS, THROWS, PERKS, fits } from '../js/loadout.js';
import { MODES, LADDER, given, onKill, score, goal } from '../js/modes.js';
import { HIT, bodies, hurt, blast, slash } from '../js/combat.js';
import { world, MAP_IDS } from './world.mjs';
import { SWITCH, STUNTS, plain, tidy, called, moves } from '../js/abuse.js';
export const SEATS = 8; const GUN_IDS = Object.keys(GUNS), TICK = 1000 / 30, REST = 12, IDLE = 180e3, IDLE_PRIV = 900e3, HOLD = process.env.ROOM_HOLD ? +process.env.ROOM_HOLD : 600e3, LENS = [10, 20, 30, 60]; // minutes a private match can last; HOLD: how long an empty private room waits for people to come back
const NAMES = ['kestrel', 'mira_x', 'Tobias', 'noodle', 'salt', 'orbit9', 'Fenn', 'halcyon', 'Pixl', 'juno', 'driftwood', 'Vex', 'marlow', 'quill', 'zephyr', 'Brine'], BOTGUNS = ['ar', 'ar', 'smg', 'smg', 'burst', 'lmg', 'lever', 'shotgun', 'sniper', 'bread', 'fish'];
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi, word = (v, d) => typeof v === 'string' && /^[a-z0-9]{2,16}$/i.test(v) ? v : d, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const cleanName = s => (typeof s === 'string' ? s.normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '') || 'Player';
export function cleanKit(k) { // whatever a client claims to carry is checked against the real lists
  k = k && typeof k === 'object' ? k : {}; const gun = CARRY.includes(k.gun) ? k.gun : 'ar', at = {}, a = k.at && typeof k.at === 'object' ? k.at : {}, w = k.w && typeof k.w === 'object' ? k.w : {}; for (const s of fits(gun)) if (has(PARTS, s) && has(PARTS[s].o, a[s])) at[s] = a[s];
  return { gun, side: SIDES.includes(k.side) ? k.side : 'pistol', at, th: has(THROWS, k.th) ? k.th : 'knife', pk: has(PERKS, k.pk) ? k.pk : 'medic', kn: word(k.kn, 'karambit'), fin: word(k.fin, 'steel'), hilt: num(k.hilt, 0, 20) ? k.hilt | 0 : 0, cm: word(k.cm, 'none'), cs: word(k.cs, 'none'), op: word(k.op, 'rook'), out: word(k.out, 'aegean'), gl: word(k.gl, 'ink'), w: { c: word(w.c, 'none'), v: word(w.v, 'none'), h: word(w.h, 'none') } };
}
export class Room {
  constructor(o) { this.code = o.code; this.priv = !!o.priv; this.len = this.priv ? LENS.includes(o.len) ? o.len : 20 : 0; this.bots = o.bots !== false; this.skill = has(SKILL, o.skill) ? o.skill : 'normal'; this.seats = Array(SEATS).fill(null); this.onEmpty = o.onEmpty; this.shots = []; this.now = 0; this.idleAt = 0; this.fx = plain(); this.loose = 0; this.start(o.map, o.mode); this.run(); }
  run() { clearTimeout(this.hold); this.hold = null; clearInterval(this.timer); this.last = performance.now(); this.timer = setInterval(() => { try { this.tick(); } catch (e) { console.error('room', this.code, e); this.close('Something went wrong in that match.'); } }, TICK); }
  rest() { clearInterval(this.timer); this.hold = setTimeout(() => this.close(), HOLD); this.hold.unref(); } // nobody here: the clock stops, the code keeps working
  get list() { return this.seats.filter(Boolean); } get humans() { return this.list.filter(f => f.ws); }
  get solids() { return this.w.solids; } get nav() { return this.w.nav; } get fighters() { return this.fl; } get oneShot() { return this.mode === 'one'; }
  // what a bot brain expects of its game
  game() { const R = this; return { get fighters() { return R.fl; }, get solids() { return R.w.solids; }, get nav() { return R.w.nav; }, get oneShot() { return R.mode === 'one'; }, pathBudget: 1, skill: () => SKILL[R.skill], fire: f => R.botFire(f), reload: f => { if (R.mode !== 'one' && f.rel <= 0) f.rel = f.G.reload; }, melee: f => R.melee(f, false, f.body, f.body.yaw, null) }; }

  /* ---------- match ---------- */
  start(map, mode) {
    this.map = MAP_IDS.includes(map) ? map : pick(MAP_IDS); this.mode = has(MODES, mode) ? mode : 'ffa'; this.w = world(this.map); this.G = this.game(); this.clock = this.len ? this.len * 60 : MODES[this.mode].time; this.lim = goal(this.mode, this.len); this.over = 0; this.nuk = null; this.shots.length = 0;
    for (const f of this.list) { f.kills = f.deaths = f.streak = f.tier = 0; f.alive = false; f.respawn = 0; f.ready = !f.ws; f.body = new Body(this.w.solids); f.hist = []; f.nuke = false; if (f.brain) f.brain = new Brain(f, this.G); }
    this.fill(); this.bend(); for (const f of this.humans) this.welcome(f);
  }
  fill() { for (let i = 0; i < SEATS; i++) if (!this.seats[i] && this.bots) { const f = this.seats[i] = this.blank(i); const used = this.list.map(q => q.name); f.name = pick(NAMES.filter(n => !used.includes(n))); f.ready = true; f.brain = new Brain(f, this.G); f.tier = this.low(f); this.all({ t: 'i', p: this.info(f) }); } this.fl = this.list; if (this.fx) this.bend(); }
  low(f) { if (this.mode !== 'gun') return 0; const l = this.list.filter(q => q !== f).map(q => q.tier); return l.length ? Math.min(...l) : 0; }
  blank(id) { return { id, name: '', body: new Body(this.w.solids), hp: 100, alive: false, kills: 0, deaths: 0, streak: 0, tier: 0, gun: 'ar', G: tuned('ar'), ammo: 30, rel: 0, cd: 0, pitch: 0, spread: 0, last: -9, shield: 0, respawn: .1, hist: [], n: 0, ws: null, brain: null, danceT: 0, gr: 0, grT: -9, noDance: 0, slot: 0, flags: 0 }; }
  info(f) { return f.brain ? { i: f.id, n: f.name, b: 1 } : { i: f.id, n: f.name, b: 0, ...f.look }; }
  welcome(f) { f.ready = false; f.alive = false; this.send(f, { t: 'w', id: f.id, code: this.code, priv: this.priv, map: this.map, mode: this.mode, lim: this.lim, c: r2(this.clock), T: Math.round(this.now), fx: this.fx, adm: f.admin ? 1 : 0, p: this.list.map(q => this.info(q)) }); }
  join(ws, name, kit, admin) {
    if (this.hold) this.run(); let i = this.seats.findIndex(s => !s); if (i < 0) { const b = this.list.filter(f => f.brain).sort((a, c) => score(this.mode, a) - score(this.mode, c))[0]; if (!b) return null; i = b.id; }
    const f = this.seats[i] = this.blank(i), used = this.humans.map(q => q.name); let n = name, k = 2; while (used.includes(n)) n = name.slice(0, 13) + ' ' + k++; f.name = n; f.ws = ws; f.look = f.kit = kit; f.admin = !!admin; f.tier = this.low(f); f.seen = this.now; f.budget = 6; f.mt = this.now; f.tok = 1; this.fl = this.list; this.welcome(f); this.all({ t: 'i', p: this.info(f) }, f); return f;
  }
  leave(f) { if (this.seats[f.id] !== f) return; this.seats[f.id] = null; f.ws = null; f.alive = false; if (this.humans.length) { this.all({ t: 'l', i: f.id }); this.fill(); if (f.admin && !this.humans.some(q => q.admin)) this.set(plain()); } else { this.fl = this.list; if (this.priv && HOLD > 0 && !this.dead) this.rest(); else this.close(); } }
  close(why) { if (this.dead) return; this.dead = true; clearInterval(this.timer); clearTimeout(this.hold); for (const f of this.humans) f.ws.close(1000, why || ''); this.onEmpty?.(this); }

  /* ---------- talking ---------- */
  send(f, m) { f.ws?.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  all(m, not) { const s = JSON.stringify(m); for (const f of this.humans) if (f !== not) f.ws.send(s); }
  hear(f, m) {
    if (this.dead || this.seats[f.id] !== f) return;
    if (m.t === 'q') return num(m.c, 0, 1e13) && this.send(f, { t: 'q', c: m.c, s: Math.round(this.now) });
    if (m.t === 'rd') { if (!f.ready) { f.ready = true; f.respawn = .2; } return; }
    if (m.t === 'kit') { f.next = cleanKit(m.k); return; }
    if (m.t === 'ab') return this.abuse(f, m);
    if (!f.ready || this.over) return; if (m.t === 'p') return this.move(f, m); if (!f.alive || this.nuk?.boom) return;
    const view = clamp(num(m.v, 0, 1e13) ? m.v : this.now, this.now - 450, this.now);
    if (m.t === 'f') this.fire(f, m, view); else if (m.t === 'r') this.reload(f, m.s === 1 ? 1 : 0); else if (m.t === 'm') { if (this.now - (f.swung || -9e9) < (m.h ? 820 : 380) / this.quick) return; f.swung = this.now; this.melee(f, !!m.h, this.eye(f, m), num(m.y, -7, 7) ? m.y : f.body.yaw, view); } else if (m.t === 'g') this.toss(f, m, view); else if (m.t === 'nk') this.nuke(f);
  }
  eye(f, m) { const o = m.o; if (Array.isArray(o) && o.length === 3 && o.every(v => num(v, -500, 500)) && Math.hypot(o[0] - f.body.x, o[2] - f.body.z) < 1.6 && Math.abs(o[1] - f.body.y - 1.3) < 1.8) return { x: o[0], y: o[1], z: o[2] }; return { x: f.body.x, y: f.body.y + (f.body.crouching ? 1 : 1.62), z: f.body.z }; }

  /* ---------- admin powers: only for the owner's key, only in private rooms ---------- */
  get quick() { return Math.max(1, this.fx.time); }
  get slack() { return this.now < this.loose || moves(this.fx) || this.fx.time > 1 ? 5 : 1; } // how much further than usual people may move
  bend() { const m = moves(this.fx); for (const f of this.list) f.body.m = m; }
  set(s, say) { const gun = this.fx.gun; Object.assign(this.fx, s); this.loose = this.now + 4000; this.bend(); this.all({ t: 'fx', f: this.fx, say }); if (this.fx.gun !== gun) for (const f of this.fl) if (f.alive) this.arm(f); }
  put(f, x, y, z) { const b = f.body; b.put(x, y, z); f.hist.length = 0; f.mt = this.now; f.budget = 0; f.up = 0; if (f.brain) f.brain.path = null; else this.send(f, { t: 'x', n: f.n, x: r2(x), y: r2(y), z: r2(z) }); }
  abuse(f, m) {
    if (!f.admin || !this.priv || this.over || this.nuk || this.now - (f.abT ?? -9e9) < 60) return; f.abT = this.now;
    if (m.reset) return this.set(plain(), 'Everything back to normal'); const s = tidy(m.set), ks = Object.keys(s); if (ks.length) return this.set(s, ks.map(k => called(k, s[k])).join(' + ').slice(0, 90));
    if (typeof m.say === 'string') { const w = m.say.normalize('NFKC').replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, '').trim().slice(0, 60); return w && this.all({ t: 'fx', f: this.fx, say: w }); }
    if (!has(STUNTS, m.do)) return; const k = m.do, one = Number.isInteger(m.to) ? this.fl.find(q => q.id === m.to) : null, on = (one ? [one] : this.fl).filter(q => q.alive && q !== f); this.loose = this.now + 4000; if (!on.length) return;
    if (k === 'launch' || k === 'slap' || k === 'smite') for (const q of on) { if (k === 'smite') { q.hp = Math.max(1, q.hp * .5); q.last = this.now; } if (!q.brain) continue; const b = q.body, a = Math.random() * 6.283, h = k === 'slap' ? 17 : 0; b.vx += Math.cos(a) * h; b.vz += Math.sin(a) * h; b.vy = k === 'slap' ? 8 : 22; b.y += .03; b.g = false; b.coyote = 0; }
    else if (k === 'dance') for (const q of on) { q.danceT = 4; this.all({ t: 'd', i: q.id }); } else if (k === 'freeze') for (const q of on) q.ice = 3; else if (k === 'heal') for (const q of on) { q.hp = 100; q.shield = 3; }
    else if (k === 'swap') { const p = on.map(q => [q.body.x, q.body.y, q.body.z]), n = 1 + (Math.random() * (on.length - 1) | 0); on.forEach((q, i) => this.put(q, ...p[(i + n) % p.length])); }
    else if (k === 'gather') { const fits = (n, r) => on.every((q, i) => { const a = i / on.length * 6.283; return this.solids.clear(n.x + Math.cos(a) * r, n.y + .25, n.z + Math.sin(a) * r, .4, 1.5, .2); }), n = [...this.nav.nodes].sort(() => Math.random() - .5).find(n => fits(n, 1.5)); if (n) on.forEach((q, i) => { const a = i / on.length * 6.283; this.put(q, n.x + Math.cos(a) * 1.5, n.y + .05, n.z + Math.sin(a) * 1.5); }); }
    else if (k === 'scatter') for (const q of on) for (let i = 0; i < 20; i++) { const n = pick(this.nav.nodes); if (this.solids.clear(n.x, n.y + 26, n.z, .4, 1.5, .2)) { this.put(q, n.x, n.y + 26, n.z); break; } }
    else if (k === 'rain') { const G = { ...tuned('duck'), dmg: 24 }; for (let i = 0; i < 26; i++) { const c = i < on.length * 2 ? on[i % on.length].body : pick(this.nav.nodes), o = [r2(c.x + rand(-5, 5)), r2(c.y + rand(15, 30)), r2(c.z + rand(-5, 5))]; this.shots.push({ k: 'duck', G, id: 'duck', by: f, view: 0, x: o[0], y: o[1], z: o[2], vx: 0, vy: G.v * -.4 + 2.2, vz: 0, life: 2.1 }); this.all({ t: 'g', i: f.id, k: 'duck', g: GUN_IDS.indexOf('duck'), o, d: [0, -.4, 0] }); } }
    if (k === 'ban') return one?.ws && this.send(one, { t: 'ab', k, i: one.id }); this.all({ t: 'ab', k, i: one ? one.id : -1, by: f.id });
  }

  /* ---------- footwork ---------- */
  move(f, m) { // [life, x, y, z, yaw, pitch, flags, slot]
    const a = m.a; if (!Array.isArray(a) || a.length !== 8 || !f.alive || a[0] !== f.n) return; const [, x, y, z, yaw, pitch, fl, slot] = a; if (!num(x, -120, 120) || !num(y, -60, 90) || !num(z, -120, 120) || !num(yaw, -7, 7) || !num(pitch, -1.6, 1.6) || !num(fl, 0, 255)) return;
    const b = f.body, dt = clamp((this.now - f.mt) / 1000, 0, .6), K = this.slack, d = Math.hypot(x - b.x, z - b.z); f.budget = Math.min(7 * K, f.budget + dt * 21 * K); f.up = Math.min(5 * K, (f.up ?? 5) + dt * 24 * K); const h = fl & 1 ? 1.15 : 1.8;
    if (d > f.budget || y - b.y > f.up || !this.solids.clear(x, y + .2, z, .28, h * .75, .2)) { if (K === 1) f.bad = (f.bad || 0) + 1; f.mt = this.now; if (f.bad > 400) return f.ws.close(1008, 'Your game and the server stopped agreeing.'); return this.send(f, { t: 'x', n: f.n, x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
    f.budget -= d; if (y > b.y) f.up -= y - b.y; if (d > .02 || Math.abs(wrapPi(yaw - b.yaw)) > .01) f.seen = this.now; if (dt > .005) { b.vx = (x - b.x) / dt; b.vz = (z - b.z) / dt; } b.x = x; b.y = y; b.z = z; b.yaw = yaw; f.pitch = pitch; b.h = h; b.crouching = !!(fl & 1); b.sliding = !!(fl & 2); b.g = !!(fl & 4); f.flags = fl & 15; f.slot = slot === 1 ? 1 : slot === 2 ? 2 : 0; f.mt = this.now;
  }
  at(f, t) { const l = f.hist; if (t == null || !l.length || t >= l[l.length - 1].t) return f.body; let i = l.length - 1; while (i > 0 && l[i - 1].t > t) i--; const b = l[i], a = l[i - 1]; if (!a) return b; const k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, h: k > .5 ? b.h : a.h, yaw: b.yaw }; }
  spawn(f) {
    let best = null, bs = -1e9; const T = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 }; for (let i = 0; i < 22; i++) { const n = pick(this.nav.nodes); let m = 60, see = 0; for (const o of this.fl) { if (o === f || !o.alive) continue; m = Math.min(m, Math.hypot(o.body.x - n.x, o.body.z - n.z)); T.x = n.x; T.y = n.y + 1.5; T.z = n.z; Q.x = o.body.x; Q.y = o.body.y + 1.5; Q.z = o.body.z; if (this.solids.sees(T, Q)) see++; } const s = Math.min(m, 24) - see * 6 + rand(3); if (s > bs) { bs = s; best = n; } }
    if (f.next) { const old = JSON.stringify(f.look); f.kit = f.look = f.next; f.next = null; if (JSON.stringify(f.look) !== old) this.all({ t: 'i', p: this.info(f) }, f); }
    f.body.put(best.x, best.y + .02, best.z); f.body.yaw = Math.atan2(best.x, best.z) + rand(-.4, .4); f.body.crouching = false; f.body.h = 1.8; f.hp = 100; f.alive = true; f.rel = f.cd = f.pitch = 0; f.shield = f.ws ? 1.2 : .6; f.streak = 0; f.last = -9; f.danceT = 0; f.hist.length = 0; f.n = (f.n + 1) % 1e6; f.budget = 7; f.mt = this.now; f.flags = 4; f.slot = 0; f.thrAt = 0; this.arm(f); if (f.brain) f.brain.reset();
    this.all({ t: 's', i: f.id, n: f.n, x: r2(best.x), y: r2(best.y + .02), z: r2(best.z), w: r2(f.body.yaw), k: f.tier });
  }
  held(f) { return given(this.mode, f) || (this.fx.gun ? { gun: this.fx.gun, blade: false } : null); }
  arm(f) { const w = this.held(f), k = f.kit; f.gun = w ? w.gun : k ? k.gun : pick(BOTGUNS); f.blade = !!w?.blade; f.perk = w || !k ? null : k.pk; f.sly = f.perk === 'ghost' ? 2.2 : 1; f.G = tuned(f.gun, w || !k ? {} : k.at, f.perk); f.G2 = w || !k ? null : tuned(k.side, {}, f.perk); f.ammo = this.mode === 'one' ? 1 : f.G.mag; f.am2 = f.G2?.mag || 0; f.rl = [0, 0]; f.tok = 1; f.ft = this.now; f.rel = 0; if (f.brain) f.brain.bq = 0; }

  /* ---------- fighting ---------- */
  reload(f, s) { if (this.mode === 'one' || f.blade) return; const g = s ? f.G2 : f.G; if (g && !f.rl[s]) f.rl[s] = this.now + g.reload * 850 / this.quick; }
  fire(f, m, view) {
    const s = m.s === 1 && f.G2 ? 1 : 0, g = s ? f.G2 : f.G; if (f.blade || !Array.isArray(m.d) || !m.d.length || m.d.length > (g.pellets || 1)) return;
    const per = g.burst ? (60 / g.rpm * (g.burst - 1) + g.gap) / g.burst : 60 / (g.fan || g.rpm), cap = g.burst ? g.burst + .5 : 2.2; f.tok = Math.min(cap, f.tok + (this.now - f.ft) / 1000 / per * this.quick); f.ft = this.now; if (f.tok < .75) return; f.tok -= 1;
    if (f.rl[s] && this.now >= f.rl[s]) { f.rl[s] = 0; if (s) f.am2 = g.mag; else f.ammo = g.mag; } if (g.shot !== 'beam') { if ((s ? f.am2 : f.ammo) <= 0) return; if (this.fx.ammo) { f.ammo = f.G.mag; if (f.G2) f.am2 = f.G2.mag; } else if (s) f.am2--; else f.ammo--; if (f.rl[s] && (s ? f.am2 : f.ammo) > 0) f.rl[s] = 0; }
    const o = this.eye(f, m), dirs = []; for (const d of m.d) { if (!Array.isArray(d) || d.length !== 3 || !d.every(v => num(v, -1.01, 1.01))) return; const l = Math.hypot(...d); if (l < .5) return; dirs.push([d[0] / l, d[1] / l, d[2] / l]); }
    this.shoot(f, g, s ? f.kit.side : f.gun, o, dirs, view);
  }
  shoot(f, g, id, o, dirs, view) {
    HIT.s = this.fx.size; HIT.k = this.fx.heads;
    if (!g.quiet) for (const q of this.fl) if (q.brain && q !== f && q.alive && Math.random() < .12 && Math.hypot(q.body.x - o.x, q.body.z - o.z) < 32) q.brain.hear(f);
    if (g.shot === 'bolt' || g.shot === 'duck') { const [x, y, z] = dirs[0], dk = g.shot === 'duck'; this.shots.push({ k: g.shot, G: g, id, by: f, view: view == null ? 0 : this.now - view, x: o.x, y: o.y, z: o.z, vx: x * g.v + (dk ? f.body.vx * .4 : 0), vy: y * g.v + (dk ? 2.2 : .5), vz: z * g.v + (dk ? f.body.vz * .4 : 0), life: dk ? 2.1 : 5 }); return this.all({ t: 'g', i: f.id, k: g.shot, g: GUN_IDS.indexOf(id), o: [r2(o.x), r2(o.y), r2(o.z)], d: dirs[0].map(r3) }, f); }
    const hits = new Map(), ends = [], look = q => this.at(q, view);
    for (const [x, y, z] of dirs) { this.solids.ray(o.x, o.y, o.z, x, y, z, 220); const t = bodies(this.fl, f, o.x, o.y, o.z, x, y, z, H.t, look), v = HIT.f, hd = HIT.head; if (ends.length < 3) ends.push([r2(o.x + x * t), r2(o.y + y * t), r2(o.z + z * t), v ? 1 : 0]); if (v) { const e = hits.get(v) || { d: 0, h: false, x: o.x + x * t, y: o.y + y * t, z: o.z + z * t }; e.d += hurt(g, t, hd); e.h ||= hd; hits.set(v, e); } }
    this.all({ t: 'b', i: f.id, g: GUN_IDS.indexOf(id), e: ends }, f);
    const [dx, , dz] = dirs[dirs.length - 1]; for (const [v, e] of hits) { const soft = v.shield > 0; this.damage(v, e.d, f, { head: e.h, w: id, x: e.x, y: e.y, z: e.z, dx, dz }); if (soft) continue; if (g.refund && e.h) f.ammo = Math.min(g.mag, f.ammo + 1); if (g.feed) f.hp = Math.min(100, f.hp + g.feed); if (g.dance && v.brain && v.alive && v.danceT <= 0 && this.now > v.noDance) { v.gr = this.now - v.grT < 4000 ? v.gr + 1 : 1; v.grT = this.now; if (v.gr >= g.dance) { v.gr = 0; v.danceT = 2.4; v.noDance = this.now + 5000; v.brain.bq = 0; this.all({ t: 'd', i: v.id }); } } }
  }
  botFire(f) {
    const g = f.G, b = f.body; f.cd = 60 / g.rpm; if (!this.fx.ammo) f.ammo--; const sp = (g.hip + g.ads) * .5 + f.spread * .65, n = g.pellets || 1, dirs = []; for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, y = b.yaw + Math.cos(a) * r, p = clamp(f.pitch + Math.sin(a) * r, -1.55, 1.55); dirs.push([-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]); }
    f.spread = Math.min(f.spread + g.hip * .16, g.hip * 1.1); this.shoot(f, g, f.gun, { x: b.x, y: b.y + b.h - .18, z: b.z }, dirs, null);
  }
  melee(f, heavy, e, yaw, view) {
    f.cd = heavy ? .95 : .44; this.all({ t: 'm', i: f.id }, f); const reach = (heavy ? 2.5 : 2.9) + (f.perk === 'cut' ? .9 : 0) + (f.ws ? .25 : 0), r = slash(this.fl, f, f.body, yaw, reach, this.solids, q => this.at(q, view)); if (!r) return;
    const o = r.f.body; this.damage(r.f, r.back || heavy ? 120 : f.ws ? 55 : 45, f, { knife: 1, back: r.back ? 1 : 0, w: 'knife', x: o.x, y: o.y + 1.3, z: o.z, dx: r.dx, dz: r.dz });
  }
  toss(f, m, view) {
    if (this.held(f) || this.now < (f.thrAt || 0) || !Array.isArray(m.d) || m.d.length !== 3 || !m.d.every(v => num(v, -1.01, 1.01))) return; const k = f.kit.th, l = Math.hypot(...m.d); if (l < .5) return; f.thrAt = this.now + THROWS[k].wait * 960 / this.quick; const o = this.eye(f, m), [x, y, z] = m.d.map(v => v / l), kn = k === 'knife';
    this.shots.push({ k, by: f, view: this.now - view, x: o.x, y: o.y, z: o.z, vx: x * (kn ? 38 : 17) + (kn ? 0 : f.body.vx * .5), vy: y * (kn ? 38 : 17) + (kn ? 1.6 : 3.4), vz: z * (kn ? 38 : 17) + (kn ? 0 : f.body.vz * .5), life: kn ? 4 : 1.65 }); this.all({ t: 'g', i: f.id, k, o: [r2(o.x), r2(o.y), r2(o.z)], d: [r3(x), r3(y), r3(z)] }, f);
  }
  fly(dt) {
    HIT.s = this.fx.size; HIT.k = this.fx.heads;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const o = this.shots[i], S = this.solids, look = q => this.at(q, o.view ? this.now - o.view : null); o.life -= dt;
      if (o.k === 'bolt' || o.k === 'knife') { o.vy -= (o.k === 'bolt' ? 7 : 11) * dt; const sp = Math.hypot(o.vx, o.vy, o.vz), dx = o.vx / sp, dy = o.vy / sp, dz = o.vz / sp, L = sp * dt + .08; S.ray(o.x, o.y, o.z, dx, dy, dz, L); const wall = H.p, t = bodies(this.fl, o.by, o.x, o.y, o.z, dx, dy, dz, H.t, look); if (HIT.f) { o.life = 0; const h = { head: HIT.head, x: o.x + dx * t, y: o.y + dy * t, z: o.z + dz * t, dx, dz }; o.k === 'bolt' ? this.damage(HIT.f, o.G.dmg * (HIT.head ? o.G.head : 1), o.by, { ...h, w: 'bow' }) : this.damage(HIT.f, 150, o.by, { ...h, knife: 1, thrown: 1, w: 'throw' }); } else if (wall) o.life = 0; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; }
      else { const dk = o.k === 'duck', e = dk ? .74 : .45; o.vy -= 19 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; for (const p of S.near(o.x, o.z)) { const d = S.sep(p, o.x, o.y - .06, o.z, .06, .12); if (d >= 0) continue; const nx = C.x, ny = C.y, nz = C.z; o.x -= nx * d; o.y -= ny * d; o.z -= nz * d; const n = o.vx * nx + o.vy * ny + o.vz * nz; if (n < 0) { o.vx = (o.vx - nx * n * (1 + e)) * (dk ? .9 : .8); o.vy = (o.vy - ny * n * (1 + e)) * (dk ? .95 : .8); o.vz = (o.vz - nz * n * (1 + e)) * (dk ? .9 : .8); } } if (dk) for (const f of this.fl) { if (f === o.by || !f.alive || f.shield > 0) continue; const b = look(f); if (Math.hypot(b.x - o.x, b.z - o.z) < .62 && o.y > b.y - .1 && o.y < b.y + b.h + .15) { o.life = 0; break; } } if (o.life <= 0) this.boom(o); }
      if (o.life <= 0) this.shots.splice(this.shots.indexOf(o), 1); if (this.over) return;
    }
  }
  boom(o) { const dk = o.k === 'duck', a = { x: o.x, y: o.y + .25, z: o.z }; for (const f of [...this.fl]) { if (!f.alive || this.over) continue; const b = f.body, dx = b.x - o.x, dy = b.y + .9 - o.y, dz = b.z - o.z, d = Math.hypot(dx, dy, dz); let amt = blast(dk, o.G, d); if (amt < 1 || (d > 1.2 && !this.solids.sees(a, { x: b.x, y: b.y + 1.1, z: b.z }))) continue; if (f === o.by) { if (f.ws) { f.hp -= Math.min(f.hp - 1, amt * (dk ? .2 : .5)); f.last = this.now; } continue; } const l = Math.hypot(dx, dz) || 1; this.damage(f, amt, o.by, { frag: 1, w: dk ? 'duck' : 'frag', x: b.x, y: b.y + 1.3, z: b.z, dx: dx / l, dz: dz / l }); } }
  damage(o, amt, by, h) {
    if (!o.alive || o.shield > 0 || this.over || this.nuk || this.seats[by.id] !== by) return; if (this.mode === 'one') amt = 999; else if (by.brain) amt *= SKILL[this.skill].dmg * (o.brain ? .55 / .7 : 1); if (o.danceT > 0) amt *= 2; amt *= this.fx.dmg; amt = Math.max(1, Math.round(amt)); o.hp -= amt; o.last = this.now; const show = this.mode === 'one' ? 100 : amt;
    if (by.ws) this.send(by, { t: 'h', o: o.id, a: show, h: h.head ? 1 : 0, d: o.hp <= 0 ? 1 : 0, x: r2(h.x), y: r2(h.y), z: r2(h.z) }); if (o.ws) this.send(o, { t: 'u', i: by.id, a: Math.min(100, amt), hp: Math.max(0, Math.round(o.hp)) }); else o.brain.hurtBy(by); if (o.hp <= 0) this.kill(o, by, h);
  }
  kill(o, by, h) {
    o.alive = false; o.deaths++; o.streak = 0; o.respawn = o.ws ? 2 : 2.8; const self = o === by; let R = {}; if (!self) { by.kills++; by.streak++; R = onKill(this.mode, by, o, h, this.lim); if (by.alive) by.hp = Math.min(100, by.hp + (h.knife ? 100 : 35)); if (by.perk === 'rush' && !h.knife && !h.frag) { by.ammo = by.G.mag; by.am2 = by.G2?.mag || 0; by.rl = [0, 0]; } if (by.streak === 30 && this.mode === 'ffa') by.nuke = true; } const am = by.ammo; if (this.mode === 'gun' && R.up && by.alive) this.arm(by);
    this.all({ t: 'k', o: o.id, b: by.id, w: h.w, h: h.head ? 1 : 0, kn: h.knife ? 1 : 0, th: h.thrown ? 1 : 0, fr: h.frag ? 1 : 0, bk: h.back ? 1 : 0, dx: r2(h.dx || 0), dz: r2(h.dz || 0), bt: by.tier, ot: o.tier, am: this.mode === 'one' ? am : 0, s: by.streak }); if (R.win) this.finish();
  }
  nuke(f) { if (!f.nuke || this.nuk || this.mode !== 'ffa') return; f.nuke = false; this.nuk = { by: f, t: 0 }; this.all({ t: 'nk', i: f.id }); }
  finish(by) { if (this.over) return; this.over = REST; this.shots.length = 0; this.all({ t: 'o', by: by ? by.id : -1, n: REST, p: this.list.map(f => [f.id, f.kills, f.deaths, f.tier]) }); }

  /* ---------- clock ---------- */
  tick() {
    const n = performance.now(), real = Math.min(.1, (n - this.last) / 1000), dt = real * this.fx.time; this.last = n; this.now += real * 1000; if (this.dead) return;
    if (this.over) { if ((this.over -= real) <= 0) this.start(this.priv ? this.map : MAP_IDS[(MAP_IDS.indexOf(this.map) + 1) % MAP_IDS.length], this.mode); return; }
    if (this.nuk) { if ((this.nuk.t += real) > 5 && !this.nuk.boom) { this.nuk.boom = true; for (const f of this.fl) if (f !== this.nuk.by && f.alive) { f.alive = false; f.deaths++; f.respawn = 99; this.nuk.by.kills++; } } if (this.nuk.t > 11) return this.finish(this.nuk.by); } else if ((this.clock -= real) <= 0) return this.finish();
    this.G.pathBudget = 1; const boom = this.nuk?.boom;
    for (const f of this.fl) {
      f.cd -= dt; f.shield -= real; if (f.ice > 0) f.ice -= real; if (f.ws && f.danceT > 0) f.danceT -= real; f.spread *= Math.exp(-8 * dt); if (f.alive && f.hp < 100 && this.now - f.last > (f.perk === 'medic' ? 2000 : 4500)) f.hp = Math.min(100, f.hp + (f.perk === 'medic' ? 44 : 22) * dt);
      if (!f.alive) { if (f.ready && !boom && (f.respawn -= real) <= 0) this.spawn(f); } else if (f.brain && f.rel > 0 && (f.rel -= dt) <= 0) f.ammo = f.G.mag;
      if (f.alive && f.body.y < -20) { if (f.ws) this.kill(f, f, { w: 'fell' }); else { f.alive = false; f.respawn = 0; } } if (f.ws && this.now - f.seen > (this.priv ? IDLE_PRIV : IDLE)) f.ws.close(1000, 'You were away for a while, so your seat went to someone else.');
    }
    if (!boom) { this.acc = Math.min(.2, (this.acc || 0) + dt); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; for (const f of this.fl) if (f.brain && f.alive && !(f.ice > 0)) { const b = f.body; if (f.danceT > 0) { f.danceT -= 1 / 60; b.step(1 / 60, 0, 0, false, false, 5); } else f.brain.think(1 / 60); for (const p of this.w.pads) if (Math.hypot(b.x - p.x, b.z - p.z) < p.r && b.y < p.y + .35 && b.vy < 3) { b.vy = p.v; b.g = false; b.coyote = 0; b.sliding = false; b.y += .02; } b.ev = 0; if (this.over) return; } this.fly(1 / 60); if (this.over) return; } this.apart(dt); }
    const T = Math.round(this.now), P = []; for (const f of this.fl) { const b = f.body, fl = (b.crouching ? 1 : 0) | (b.sliding ? 2 : 0) | (b.g ? 4 : 0) | (f.blade || f.slot === 2 || (this.mode === 'one' && f.ammo <= 0) ? 8 : 0) | (f.alive ? 16 : 0) | (f.danceT > 0 ? 32 : 0) | (f.shield > 0 ? 64 : 0); f.hist.push({ t: this.now, x: b.x, y: b.y, z: b.z, h: b.h, yaw: b.yaw }); if (f.hist.length > 20) f.hist.shift(); P.push([f.id, r2(b.x), r2(b.y), r2(b.z), r3(b.yaw), r2(f.pitch), fl, GUN_IDS.indexOf(f.slot === 1 && f.kit && f.G2 ? f.kit.side : f.gun), Math.max(0, Math.ceil(f.hp)), f.kills, f.deaths, f.tier]); }
    const s = JSON.stringify({ t: 'n', T, c: r2(this.clock), p: P }); for (const f of this.humans) if (!f.ws.busy) f.ws.send(s);
  }
  apart(dt) { const l = this.fl; for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) { const p = l[i], q = l[j]; if (i === j || !p.brain || !p.alive || !q.alive) continue; const a = p.body, c = q.body, dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz); if (d < .72 && d > 1e-3 && Math.abs(a.y - c.y) < 1.5) { const k = (.72 - d) * 3 / d; a.vx += dx * k; a.vz += dz * k; } } }
}
