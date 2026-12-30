// Enemy bodies: one skinned mesh each, posed procedurally, holding a real weapon model.
import { FX } from './abuse.js';
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, H } from './core.js';
import { partsMaterial, toThree } from './geo.js';
import { gunModel, GUNS, knifeModel, finishMaterial, GRIPS } from './view.js';
import { bodyShape, bones, paint, UP, FORE, THIGH, SHIN, ARM } from './body.js';
import { WRIST } from './flesh.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), Qn = () => new THREE.Quaternion();
export const COLORS = [0xff4b33, 0xffb41f, 0x8a3ffc, 0x12a578, 0xf0307e, 0xff7a1a, 0x0fa3c7, 0xc22be0];
// c main cloth (takes the pattern), d dark, l armour, g webbing, a accent, v visor
export const OUTFITS = {
  aegean: { name: 'Aegean', lvl: 1, c: 0x3a628f, d: 0x1b2029, l: 0xc9cfd4, g: 0x39404b, a: 0xd9583a, v: 0x0b1220 }, coral: { name: 'Coral', lvl: 3, c: 0xb8503a, d: 0x262024, l: 0xd8cfc4, g: 0x433a3e, a: 0x3a72b8, v: 0x101a2c },
  dune: { name: 'Dune scout', lvl: 5, c: 0xb99a6b, d: 0x3d3224, l: 0xd8c39a, g: 0x5d4a33, a: 0xe2543a, v: 0x5a3410, pat: 'dune' }, deep: { name: 'Deep diver', lvl: 8, c: 0x0f8a94, d: 0x07161f, l: 0x12303d, g: 0x0b4a66, a: 0x4fd6c4, v: 0x18e0ff, pat: 'reef' },
  hornet: { name: 'Hornet', lvl: 11, c: 0xffc531, d: 0x14151a, l: 0x1d1f26, g: 0x2b2d36, a: 0xffc531, v: 0xffb020, pat: 'tiger' }, bone: { name: 'Bone', lvl: 15, c: 0xf3efe6, d: 0x6b655a, l: 0xffffff, g: 0xb4ab9a, a: 0x1b1f27, v: 0x000000 },
  crimson: { name: 'Crimson guard', lvl: 19, c: 0xb01228, d: 0x160a0e, l: 0x23262e, g: 0x3a1219, a: 0xf1f3f5, v: 0xff2a2a, pat: 'crimson' }, statue: { name: 'Living statue', lvl: 24, c: 0xf1ece2, d: 0xcfc8ba, l: 0xfaf7f0, g: 0xd9d2c4, a: 0xd6a23e, v: 0xd6a23e, pat: 'marble' },
  volcano: { name: 'Volcano', lvl: 30, c: 0x26201f, d: 0x100d0d, l: 0x1c1818, g: 0x2a2020, a: 0xff5a1c, v: 0xff6a1c, pat: 'ember' }, midas: { name: 'Midas', lvl: 38, c: 0xf0b84a, d: 0x16130c, l: 0xf0b84a, g: 0x2b2416, a: 0xffffff, v: 0x1a1204, pat: 'gold' },
  ranger: { name: 'Ranger', lvl: 1, c: 0x6b6b4e, d: 0x24251e, l: 0x4a4a38, g: 0x504a36, a: 0xc8a050, v: 0x3a2a12, pat: 'scrub' }, harbour: { name: 'Harbour patrol', lvl: 4, c: 0x35465a, d: 0x14181e, l: 0x2a323c, g: 0x252b34, a: 0xe0a530, v: 0x101820 }, blackout: { name: 'Blackout', lvl: 10, c: 0x24262a, d: 0x0e0f11, l: 0x191a1d, g: 0x1c1d21, a: 0x5a5e66, v: 0x050608, m: 0x15161a },
  snowline: { name: 'Snowline', how: '25 headshots', need: p => [p.stats.heads, 25], c: 0xdfe3e5, d: 0x3c4248, l: 0xc3c9cc, g: 0x8e969b, a: 0x4a90b8, v: 0x2a5a7a, pat: 'arctic' }, lumber: { name: 'Lumberjack', how: '10 knife kills', need: p => [p.stats.knife, 10], c: 0x9e2e26, d: 0x2a2320, l: 0x5a4632, g: 0x4e3b28, a: 0xd6be8c, v: 0x2a1a0c, pat: 'flannel', t: 0x34465c }, foreman: { name: 'Foreman', how: '100 kills', need: p => [p.stats.kills, 100], c: 0xd98a24, d: 0x26282c, l: 0xd8c030, g: 0xc26a1c, a: 0xf0f0e0, v: 0x2a2a2a },
  nightshift: { name: 'Night shift', how: '5 wins', need: p => [p.stats.wins, 5], c: 0x1b2a44, d: 0x0a0e16, l: 0x141c2c, g: 0x16202f, a: 0x46d0ff, v: 0x46d0ff, glow: 1 }, reaper: { name: 'Reaper', how: '15 kill streak', need: p => [p.stats.best, 15], c: 0x1e1f23, d: 0x0c0c0e, l: 0x26272b, g: 0x222327, a: 0xc8452c, v: 0xff3a20, glow: 1, pat: 'reaper' }, racer: { name: 'Racer', how: '10 kills in the air', need: p => [Object.values(p.gk).reduce((s, g) => s + (g.a || 0), 0), 10], c: 0xe6e8ea, d: 0x15171b, l: 0xc8202c, g: 0x20242a, a: 0xc8202c, v: 0xff9a2a }, sweets: { name: 'Sweet shop', how: '15 kills with 😜 guns', need: p => [p.stats.silly || 0, 15], c: 0xff9ccf, d: 0x6a2a50, l: 0xfff0f6, g: 0x9adfe8, a: 0xffe14a, v: 0x46d0ff, m: 0xfff0f6, hr: 0xff6ab0, pat: 'sprinkles' },
  fallout: { name: 'Fallout', how: 'Call in a nuke', need: p => [Math.min(1, p.stats.nukes), 1], c: 0x3a4a22, d: 0x12160c, l: 0x2a3218, g: 0x1d2412, a: 0xb8ff3c, v: 0xb8ff3c, pat: 'fallout' }, eclipse: { name: 'Eclipse', how: 'Unlock the Eclipse camo', eclipse: true, c: 0x2a0a5e, d: 0x05030f, l: 0x140a2a, g: 0x1c0d3c, a: 0xff4fb8, v: 0xff4fb8, pat: 'eclipse' },
};
// The people. Different builds and kit, one skeleton.
export const OPS = {
  rook: { name: 'Rook', note: 'Heavy plates, helmet, skull mask' }, ash: { name: 'Ash', note: 'Cap, headset and balaclava' },
  nyx: { name: 'Nyx', note: 'Sealed helmet, light armour' }, vale: { name: 'Vale', note: 'Hood, goggles and respirator' },
};
export const bodyGeo = (o, q) => bodyShape(q, o.op).F.build(paint(o));
// what someone is wearing, all in one: the person, the outfit's colours and up to three camos on top
export const fitOut = (op, out, w = {}) => ({ ...OUTFITS[out], op, wear: { c: w.c && w.c !== 'none' ? w.c : '', v: w.v && w.v !== 'none' ? w.v : '', h: w.h && w.h !== 'none' ? w.h : '' } });
const FIELD = [[0x6f6a52, 0x23221d, 0x3b3a31, 0x46412f], [0x4a5140, 0x1c1f19, 0x2c3027, 0x33382b], [0x5a6068, 0x1b1e22, 0x3a3f45, 0x2a2e33], [0x8a7a5c, 0x2b261d, 0x5d5240, 0x4c4231], [0x3c4552, 0x15181d, 0x262b33, 0x2a313b], [0x7b8084, 0x23262a, 0xb9bdbf, 0x4a4f54]], WORN = ['', 'woodland', 'digital', 'scrub', 'fleck', 'tigerstripe', 'splinter', 'dune', 'arctic'], any = l => l[Math.random() * l.length | 0];
// bots come in field colours, with one bright accent so you can tell them apart
export const botOutfit = (c, i = 0) => { const [m, d, l, g] = FIELD[i % 6], w = any(WORN); return { op: Object.keys(OPS)[i % 4], c: m, d, l, g, a: c, v: any([0x0b1220, 0x5a3410, 0x18262e]), wear: { c: w, v: Math.random() < .4 ? w : '', h: w } }; };
const a = V(), b = V(), c = V(), d0 = V(), p0 = V(), p1 = V(), tg = V(), pole = V(), q = Qn(), qh = Qn(), qs = Qn(), qg = Qn(), qu = Qn(), m4 = new THREE.Matrix4(), E = new THREE.Euler(), RX = V(1, 0, 0);
const RHQ = Qn().setFromAxisAngle(RX, -.28), LHQ = Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0))), RHQ90 = Qn().setFromEuler(new THREE.Euler(0, .5, 1.45)), ease = x => x * x * (3 - 2 * x);
const shadowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(20,20,40,.5)'); g.addColorStop(.55, 'rgba(20,20,40,.2)'); g.addColorStop(1, 'rgba(20,24,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }; let smat;
const FALL = [[1, .3, .1, .1], [2, -.45, .3, .1], [3, .3, 0, -1.3], [4, .7, 0, -.1], [5, .1, 0, 1.1], [6, .9, 0, .1], [7, .75, 0, -.1], [8, -1, 0, 0], [9, -.1, 0, .14], [10, -.45, 0, 0], [13, -.4, 0, 0], [14, -.5, 0, 0]];
export class Actor {
  constructor(scene, env, outfit, { shadowOnly = false } = {}) {
    this.q = shadowOnly ? 1 : 1.6; this.env = env;
    const mat = this.mat = partsMaterial(env, { envMapIntensity: .7 }, false, true), gmat = this.gmat = partsMaterial(env, { envMapIntensity: .9 }); this.cover(outfit); smat ||= new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const B = this.b = bones();
    this.g = new THREE.Group(); this.tilt = new THREE.Group(); this.g.add(this.tilt); this.m = new THREE.SkinnedMesh(bodyGeo(outfit, this.q), mat); this.m.receiveShadow = true; this.m.add(B[0]); this.tilt.add(this.m); this.g.updateMatrixWorld(true); this.m.bind(new THREE.Skeleton(B, bodyShape(this.q, outfit.op).inv()), new THREE.Matrix4()); this.m.computeBoundingSphere(); this.m.boundingSphere.radius = 1.8;
    this.gun = new THREE.Group(); this.gb = new THREE.Mesh(undefined, gmat); this.gm = new THREE.Mesh(undefined, gmat); this.go = new THREE.Mesh(undefined, gmat); this.gun.add(this.gb, this.gm, this.go); this.tilt.add(this.gun); this.sh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), smat); this.sh.rotation.x = -PI / 2; scene.add(this.g, this.sh); this.g.traverse(m => { if (!m.isMesh) return; if (shadowOnly) m.layers.set(1); else m.layers.enable(1); }); if (shadowOnly) this.sh.layers.set(3);
    this.ph = 0; this.crouch = 0; this.air = 0; this.sl = 0; this.dead = 0; this.lx = 0; this.lz = 0; this.recoil = 0; this.flinch = 0; this.dance = 0; this.cr2 = 0; this.gait = 0; this.left = [0, .03, -.3]; this.floor = 0;
  }
  cover(o) { const w = o.wear || {}; this.mat.camos(w.c || o.pat || 'none', w.v || 'none', w.h || o.pat || 'none'); }
  dress(outfit) { this.m.geometry.dispose(); this.m.geometry = bodyGeo(outfit, this.q); this.m.boundingSphere = null; this.m.computeBoundingSphere(); this.m.boundingSphere.radius = 1.8; this.cover(outfit); }
  // swap the gun for a knife in the same hand
  blade(on) { if (!!this.kn?.visible === on) return; if (!this.kn) { this.kn = new THREE.Group(); const k = knifeModel('bayonet', finishMaterial('steel', this.env), this.gmat, GRIPS[0][1]).root; k.rotation.x = -PI / 2; k.position.set(0, .01, .06); this.kn.add(k); this.kn.traverse(m => { if (m.isMesh) m.layers.mask = this.gb.layers.mask; }); this.gun.add(this.kn); } this.kn.visible = on; this.gb.visible = this.gm.visible = !on; this.go.visible = !on && this.bolted; }
  weapon(id, camo = 'none', att) { const m = gunModel(id, att), G = GUNS[id]; this.gmat.camo(camo); this.bolted = !!m.bolt; if (this.kn) this.kn.visible = false; this.gb.visible = this.gm.visible = true; this.go.visible = !!m.bolt; if (m.bolt) this.go.geometry = m.bolt; this.gb.geometry = m.body; this.gm.geometry = m.mag; this.left = G.left; this.one = G.side; }
  // two-bone limb: from joint p to target t, bending towards the pole. Everything is in body space; pq is the parent's turn there.
  limb(u, f, p, t, L1, L2, pq, out) {
    a.copy(t).sub(p); const d = clamp(a.length(), .06, (L1 + L2) * .998); a.normalize(); const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize();
    c.copy(a).multiplyScalar(x).addScaledVector(b, h).divideScalar(L1); d0.copy(a).multiplyScalar(d).addScaledVector(c, -L1).normalize(); // upper and lower directions
    a.crossVectors(c, b).normalize(); const turn = (dir, k) => { b.copy(dir).negate(); p1.crossVectors(k, b).normalize(); return q.setFromRotationMatrix(m4.makeBasis(k, b, p1)); }; if (out < 0) a.negate();
    turn(c, a); qu.copy(q); this.b[u].quaternion.copy(pq).invert().multiply(q); turn(d0, a); this.b[f].quaternion.copy(qu).invert().multiply(q); return q;
  }
  die(dx, dz, power) { this.dead = 1e-4; this.dx = dx; this.dz = dz; this.pw = power; this.vy = 2 + power; this.y0 = 0; }
  revive() { this.dead = 0; this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0); this.g.scale.setScalar(1); this.g.visible = this.sh.visible = true; }
  update(dt, o, solids) { // o: body, pitch, alpha for interpolation
    const B = this.b, p = o.body, g = this.g;
    if (this.dead) {
      this.dead += dt; const t = this.dead; if (t > 2.6) { g.visible = this.sh.visible = false; return; }
      const k = Math.min(1, t * 2.6), e = k * k * (3 - 2 * k), slow = Math.exp(-t * 3.2); this.vy -= 15 * dt; g.position.x += this.dx * this.pw * slow * dt * 2; g.position.z += this.dz * this.pw * slow * dt * 2; const fl = o.floor; g.position.y = Math.max(fl, g.position.y + this.vy * dt); if (g.position.y <= fl) this.vy = 0;
      const lx = this.dx * Math.cos(-g.rotation.y) + this.dz * Math.sin(-g.rotation.y), lz = -this.dx * Math.sin(-g.rotation.y) + this.dz * Math.cos(-g.rotation.y); this.tilt.rotation.set(lz * e * 1.5, 0, -lx * e * 1.5); this.tilt.position.y = e * .14;
      for (const [i, x, y, z] of FALL) B[i].quaternion.slerp(q.setFromEuler(E.set(x, y, z)), 1 - Math.exp(-6 * dt)); this.gun.position.y = damp(this.gun.position.y, .9, 5, dt); this.gun.quaternion.slerp(q.copy(this.tilt.quaternion).invert().multiply(RHQ90), 1 - Math.exp(-7 * dt));
      const s = (1 - smooth((t - 2) / .55)) * FX.size; g.scale.setScalar(Math.max(.001, s)); this.sh.position.set(g.position.x, fl + .03, g.position.z); this.sh.scale.setScalar(1.3 * Math.max(.001, s)); return;
    }
    const x = lerp(p.px, p.x, o.alpha), y = lerp(p.py, p.y, o.alpha), z = lerp(p.pz, p.z, o.alpha); g.position.set(x, y, z); g.rotation.y = p.yaw; g.scale.setScalar(FX.size); B[2].scale.setScalar(FX.heads);
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), f = -(p.vx * sy + p.vz * cy), s = p.vx * cy - p.vz * sy, sp = Math.hypot(f, s);
    this.crouch = damp(this.crouch, p.crouching ? 1 : 0, 14, dt); this.sl = damp(this.sl, p.sliding ? 1 : 0, 12, dt); this.air = damp(this.air, p.g ? 0 : 1, 12, dt); this.lx = damp(this.lx, s, 9, dt); this.lz = damp(this.lz, f, 9, dt); this.dance = damp(this.dance, o.dance ? 1 : 0, 9, dt); this.recoil = damp(this.recoil, 0, 16, dt); this.flinch = damp(this.flinch, 0, 10, dt);
    this.pose(dt, o, sp);
    this.tilt.rotation.z = -clamp(this.lx * .012, -.12, .12); const hit = solids.ray(x, y + .5, z, 0, -1, 0, 9, solids.near(x, z)), fy = hit ? H.t - .5 : 9; this.sh.position.set(x, y - fy + .03, z); this.sh.scale.setScalar(clamp(1 - fy * .16, .2, 1)); this.sh.visible = hit && fy < 5;
  }
  // feet are placed on the ground and the knees follow, so nobody skates
  pose(dt, o, sp) {
    const B = this.b, on = 1 - this.air, sl = this.sl, cr = this.crouch * (1 - sl), dn = this.dance, v = Math.hypot(this.lx, this.lz), run = clamp(v / 8, 0, 1) * on * (1 - sl), mx = v > .3 ? this.lx / v : 0, mz = v > .3 ? -this.lz / v : -1, back = this.lz < -1 ? -1 : 1;
    const A = (.17 + .031 * v) * (1 - cr * .25), duty = lerp(.62, .34, clamp(v / 7, 0, 1)); this.gait = damp(this.gait, clamp(v / 1.4, 0, 1) * on * (1 - sl) * (1 - dn), 14, dt); this.ph = (this.ph + dt * (v > .3 ? v * duty / (2 * A) : 0)) % 1; this.tm = (this.tm || Math.random() * 9) + dt;
    const g = this.gait, two = Math.cos((this.ph - duty * .5) * 4 * PI), hip = clamp(Math.atan2(this.lx * back, Math.abs(this.lz) + 1.2), -.95, .95) * on * (1 - sl), br = Math.sin(this.tm * 1.7) * .004, D = this.tm * 8.6;
    // hips
    p0.set(Math.sin(this.ph * 2 * PI) * .016 * g + dn * Math.sin(D * .5) * .09, .925 - .045 * run - cr * .36 - sl * .56 - this.air * .02 - two * .024 * g * (.4 + run) + br * (1 - g) - dn * (.05 + .05 * Math.abs(Math.sin(D * .5))), sl * .12 + cr * .05); B[0].position.copy(p0);
    qh.setFromEuler(E.set(-sl * .5 - run * .13 * back + cr * .12, -hip * .62 + Math.sin(this.ph * 2 * PI) * .1 * g + dn * Math.sin(D * .5) * .5, Math.cos(this.ph * 2 * PI) * .035 * g + dn * Math.cos(D * .5) * .16, 'YXZ')); B[0].quaternion.copy(qh);
    for (const [t, k, f, s, off] of [[7, 8, 13, -1, 0], [9, 10, 14, 1, .5]]) {
      const ph = (this.ph + off) % 1; let z, y, roll; if (ph < duty) { z = 1 - 2 * ph / duty; y = 0; roll = ph > duty * .6 ? -(ph / duty - .6) * 1.3 * run : Math.max(0, .2 - ph / duty) * .9 * run; } else { const w = (ph - duty) / (1 - duty), e = ease(w); z = -1 + 2 * e; y = Math.sin(w * PI) * (.09 + .2 * run) * (1 - .35 * w); roll = lerp(-.75 * run, .22 * run, e); }
      const wide = lerp(.15, .1 - .035 * run, g) + cr * .05, st = this.stance = 1 - g; tg.set(s * wide + mx * A * z * g, .083 + y * g, mz * A * z * g + (s < 0 ? -.13 : .15) * st * (1 - sl) * on * (1 - dn) - run * .02);
      if (y === 0 || g < .3) tg.y += Math.max(0, -roll) * .11; if (this.air > .01) { const e = this.air; tg.x = lerp(tg.x, s * .12, e); tg.y = lerp(tg.y, s < 0 ? .4 : .2, e); tg.z = lerp(tg.z, s < 0 ? -.2 : .24, e); roll = lerp(roll, s < 0 ? -.2 : -.7, e); }
      if (sl > .01) { tg.x = lerp(tg.x, s < 0 ? -.13 : .16, sl); tg.y = lerp(tg.y, s < 0 ? .13 : .1, sl); tg.z = lerp(tg.z, s < 0 ? -.68 : -.12, sl); roll = lerp(roll, s < 0 ? .5 : -.35, sl); } if (dn > .01) { tg.x = lerp(tg.x, s * .19, dn); tg.y = lerp(tg.y, .083 + Math.max(0, Math.sin(D * .5 + (s > 0 ? PI : 0))) * .13, dn); tg.z = lerp(tg.z, s * .03, dn); }
      p1.set(s * .098, -.03, 0).applyQuaternion(qh).add(p0); pole.set(s * (.16 + cr * .35 + dn * .5) + mx * .1 * g, .1, -1); const ft = p1.clone(); const lq = this.limb(t, k, ft, tg, THIGH, SHIN, qh, 1); this.b[f].quaternion.copy(lq).invert().multiply(q.clone().setFromEuler(E.set(roll, -s * .1 - hip * .5 * g, 0, 'YXZ')));
    }
    // chest turned a little side-on, weapon tucked into the shoulder, both arms reaching for it
    const pit = o.pitch, blade = (this.one ? -.1 : -.52) * (1 - dn), lean = -run * .1 * back - cr * .16 + sl * .26 - this.flinch * .2 + this.recoil * .05; qs.setFromEuler(E.set(pit * .55 + lean, blade - Math.sin(this.ph * 2 * PI) * .07 * g - dn * Math.sin(D * .5 + .6) * .5, -this.lx * .008 + this.flinch * .06 - dn * Math.cos(D * .5) * .2, 'YXZ')); B[1].quaternion.copy(qh).invert().multiply(qs);
    p1.set(0, .08, 0).applyQuaternion(qh).add(p0); const ch = p1.clone(), nod = Math.sin(D) * .22 * dn; B[2].quaternion.copy(qs).invert().multiply(q.setFromEuler(E.set(pit * .9 - .07 * (1 - dn) + this.flinch * .12 + nod, dn * Math.sin(D * .5) * .3, (this.one ? 0 : -.1) * (1 - dn) + dn * Math.sin(D * .5) * .2, 'YXZ')));
    qg.setFromEuler(E.set(pit + this.recoil * .06 + br, 0, -.03, 'YXZ')); const G = this.gun, low = Math.sin(this.ph * 4 * PI) * .008 * g; tg.set(this.one ? .03 : .075, (this.one ? .035 : .012) + low, (this.one ? -.42 : -.285) + this.recoil * .055).applyQuaternion(qg); G.position.set(0, .375, 0).applyQuaternion(qs).add(ch).add(tg); G.quaternion.copy(qg);
    if (dn > .01) { const e = ease(dn); G.position.lerp(tg.set(.34, .98, -.05), e); G.quaternion.slerp(q.setFromEuler(E.set(-1.1, .3, .2)), e); }
    for (const [u, f, h, s] of [[5, 6, 12, 1], [3, 4, 11, -1]]) {
      const Q = s > 0 ? RHQ : LHQ, W = WRIST; p1.set(s * .192, .392, .012).applyQuaternion(qs).add(ch); const from = p1.clone(); if (s > 0) tg.set(W[0], W[1], W[2]).applyQuaternion(Q).add(a.set(0, -.03, .018)); else tg.set(-W[0], W[1], W[2]).applyQuaternion(Q).add(a.set(this.left[0], this.left[1] - .01, this.left[2])); tg.applyQuaternion(G.quaternion).add(G.position); const hand = G.quaternion.clone().multiply(Q); pole.set(s * .55, -1, s > 0 ? .5 : -.1);
      if (dn > .01) { const e = ease(dn), w = Math.sin(D * .5 + (s > 0 ? 0 : PI)); if (s < 0) { tg.lerp(a.set(-.34 - .08 * w, 1.62 + .16 * w, -.12), e); hand.slerp(q.setFromEuler(E.set(1.4, 0, .3)), e); pole.lerp(a.set(-1, -.3, 0), e); } }
      const lq = this.limb(u, f, from, tg, UP, FORE, qs, -1); B[h].quaternion.copy(lq).invert().multiply(hand);
    }
  }
}
