// First-person view: gun models, jointed gloves, knives with finishes, and their animation.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, seeded } from './core.js';
import { Parts, partsMaterial, prof, tube, pill, rbox, toThree, lathe } from './geo.js';
import { GUNS, gunModel, markTex, MARK } from './guns.js';
import { INSPECT, SPIN, GUNSPECT, FLOW, GUNFLOW } from './inspect.js';
import { tuned } from './loadout.js';
import { handMesh, handBones, Fingers, sleeve } from './flesh.js';
import { bladeSkin, fanMaterial, reticle, TINT } from './metal.js';
export { GUNS, gunModel };
const V3 = THREE.Vector3, PI = Math.PI;
const box = (w, h, d, r = .004) => toThree(rbox(w, h, d, r, 1));

/* ---------- gloves ---------- */
export const GLOVES = {
  ink: { name: 'Ink', lvl: 1, g: 0x1e232d, p: 0xf1f3f5, k: 0xff5a3c }, sand: { name: 'Sand', lvl: 2, g: 0x9a7c54, p: 0x3a3128, k: 0xe8d3a6 }, reef: { name: 'Reef', lvl: 5, g: 0x0d5f6e, p: 0x0a2833, k: 0x4fd6c4 }, blush: { name: 'Blush', lvl: 7, g: 0xd76a92, p: 0xffffff, k: 0x5a1f3a },
  racer: { name: 'Racer', lvl: 10, g: 0xe8ebef, p: 0xc3202e, k: 0x15181d }, moss: { name: 'Moss', lvl: 14, g: 0x46573a, p: 0x1f2719, k: 0xc7e08a }, royal: { name: 'Royal', lvl: 18, g: 0x3a1f7a, p: 0xe6b84a, k: 0xe6b84a, m: 1 }, chrome: { name: 'Chrome', lvl: 25, g: 0x15181d, p: 0xdfe6ee, k: 0xdfe6ee, m: 1 },
};
const sleeveG = {};
function makeHand(mat, sl, gv) {
  const m = gv.m, P = { c: gv.p, metal: m ? 1 : .05, rough: m ? .16 : .4, wear: m ? 0 : .12 }, g = new THREE.Group(), B = handBones(), e = new V3(), fwd = new V3(0, 0, 1), arm = B[15];
  const glove = new THREE.SkinnedMesh(handMesh(.0019).build({ g: { c: gv.g }, p: P, q: { c: new THREE.Color(gv.g).lerp(new THREE.Color(gv.p), .16).multiplyScalar(.42), rough: .64 }, k: { c: gv.k, rough: .55 } }), mat); const S = handMesh(.0019).shape.B; g.add(B[0], glove); glove.bind(new THREE.Skeleton(B, S.map(b => b.matrixWorld.clone().invert())), new THREE.Matrix4());
  const p = new Parts(); sleeveG.g ||= toThree(sleeve(.0365, .074, .66, 56, 120)); p.add(sleeveG.g, { at: [0, 0, .026], c: sl.c, rough: .92, camo: 1 }); p.add(new THREE.TorusGeometry(.0338, .0026, 10, 44), { at: [0, 0, .029], s: [.94, 1, 1], c: sl.a, rough: .8 }); p.add(new THREE.TorusGeometry(.0352, .0018, 8, 44), { at: [0, 0, .036], s: [.94, 1, 1], c: sl.a, rough: .85 }); arm.add(new THREE.Mesh(p.build(), mat));
  const F = new Fingers(B), eq = new THREE.Quaternion(), tip = new V3(), was = new V3(), inv = new THREE.Matrix4(), el = new V3(); let seen = false;
  return { g, arm, F, curl: (i, r, t) => F.set(i, r, t),
    // x y z: where the elbow would like to be. It drifts after the hand, and the wrist never folds further than a wrist can
    aim(root, x, y, z, dt, dx = 0, dy = 0, dz = 0) {
      g.updateWorldMatrix(true, false); if (!seen) el.set(0, 0, 0); const k = 1 - Math.exp(-7 * dt); el.x += (dx * .55 - el.x) * k; el.y += (dy * .6 - el.y) * k; el.z += (dz * .4 - el.z) * k; e.set(x + el.x, y + el.y, z + el.z); root.localToWorld(e); g.worldToLocal(e).sub(arm.position).normalize();
      const a = Math.acos(clamp(e.z, -1, 1)), m = g.scale.x < 0 ? 1.4 : 1.12, b = m * Math.tanh(a / m); if (a > .01) { const q = Math.sin(b) / Math.hypot(e.x, e.y); e.set(e.x * q, e.y * q, Math.cos(b)); } eq.setFromUnitVectors(fwd, e); seen ? arm.quaternion.slerp(eq, 1 - Math.exp(-26 * dt)) : arm.quaternion.copy(eq);
      // how fast the fingertips are being dragged through the air, seen from the hand
      tip.set(.03, 0, -.085); g.localToWorld(tip); root.worldToLocal(tip); if (!seen) was.copy(tip); seen = true; const n = e.copy(tip).sub(was).divideScalar(Math.max(dt, .001)); was.copy(tip); if (n.lengthSq() > 60) n.setLength(0); inv.copy(g.matrixWorld).invert().multiply(root.matrixWorld); const E = inv.elements, sx = g.scale.x, vx = E[0] * n.x + E[4] * n.y + E[8] * n.z, vy = E[1] * n.x + E[5] * n.y + E[9] * n.z;
      F.sw = damp(F.sw, clamp(vx * sx * .34, -.42, .55), 16, dt); F.sp = damp(F.sp, clamp(-vy * .08, -.14, .14), 14, dt); F.tick(dt); } };
}

/* ---------- knives: blades are lofted between a spine curve and an edge curve, with a real ground bevel ---------- */
const catmull = (P, t) => { const n = P.length - 1, f = Math.min(t * n, n - 1e-6), i = f | 0, u = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
function blade(spine, edge, th = .0042, grind = .48, n = 96, wave, wave0) {
  const p = [], uv = [], ix = [], zn = [], ful = th > .005 && !wave0 ? 1 : 0; const S = [], E = []; for (let i = 0; i <= n; i++) { S.push(catmull(spine, i / n)); const e = catmull(edge, i / n); if (wave) { const w = wave(i / n), s = S[i]; e[0] += (s[0] - e[0]) * w; e[1] += (s[1] - e[1]) * w; } E.push(e); }
  const strip = (f0, h0, f1, h1, sd, z) => { const b = p.length / 3; for (let i = 0; i <= n; i++) for (const [f, h] of [[f0, h0], [f1, h1]]) { const taper = 1 - Math.pow(i / n, 3) * .75; p.push(sd * h * taper, lerp(S[i][0], E[i][0], f), lerp(S[i][1], E[i][1], f)); uv.push(i / n, f); zn.push(z, ful, sd); } for (let i = 0; i < n; i++) { const a = b + i * 2; sd > 0 ? ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
  const T = th / 2; for (const s of [1, -1]) { strip(0, T * .72, .06, T, s, 0); strip(.06, T, grind, T, s, 1); strip(grind, T, .93, T * .22, s, 2); strip(.93, T * .22, 1, 0, s, 3); }
  const b = p.length / 3; for (let i = 0; i <= n; i++) for (const s of [1, -1]) { const taper = 1 - Math.pow(i / n, 3) * .75; p.push(s * T * .72 * taper, S[i][0], S[i][1]); uv.push(i / n, 0); zn.push(0, 0, s); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('zn', new THREE.Float32BufferAttribute(zn, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// handle swept along a [y,z] curve with rounded cross-section; w is half width at t
function sweep(path, w, tx, seg = 16, n = 26) {
  const p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, c = catmull(path, t), a = catmull(path, Math.max(0, t - .01)), b = catmull(path, Math.min(1, t + .01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ny = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, cap = Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(t * 2 - 1), 14))); for (let j = 0; j < seg; j++) { const q = j / seg * PI * 2, cs = Math.cos(q), sn = Math.sin(q), k = Math.pow(Math.abs(cs), .7) * Math.sign(cs), m = Math.pow(Math.abs(sn), .7) * Math.sign(sn), W = w(t) * cap; p.push(m * tx * cap, c[0] + ny * k * W, c[1] + nz * k * W); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; ix.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const GRIPS = [['Ink', 0x1b1f27], ['Coral', 0xff5a3c], ['Aegean', 0x1f6fd6], ['Bone', 0xf0e9da], ['Olive', 0x6f8f4e], ['Fuchsia', 0xe0357f], ['Saffron', 0xffb928]];
export const KNIVES = {
  karambit: { name: 'Karambit', note: 'Ring grip, spins on the finger', pivot: [0, .066, -.006], rest: { p: [.125, -.098, -.33], r: [.45, .35, -1.2] } },
  butterfly: { name: 'Butterfly', note: 'Two loose handles, constant flips', pivot: [0, .054, 0], rest: { p: [.14, -.145, -.34], r: [-.62, .5, .5] } },
  bayonet: { name: 'Bayonet', note: 'Broad blade, full toss', pivot: [0, 0, 0], rest: { p: [.14, -.145, -.34], r: [-.62, .5, .5] } },
  stiletto: { name: 'Stiletto', note: 'Snaps open on the draw', pivot: [0, .02, 0], rest: { p: [.14, -.14, -.33], r: [-.58, .5, .5] } },
  kukri: { name: 'Kukri', note: 'Heavy forward curve', pivot: [0, 0, 0], rest: { p: [.15, -.155, -.37], r: [-.58, .55, .5] } },
};
export function knifeModel(id, bladeMat, partMat, gripCol) {
  const root = new THREE.Group(), spin = new THREE.Group(), inner = new THREE.Group(), P = KNIVES[id].pivot; spin.position.set(...P); inner.position.set(-P[0], -P[1], -P[2]); spin.add(inner); root.add(spin);
  const k = { id, root, spin, A: null, B: null }, h = new Parts(), gr = { c: gripCol, metal: .05, rough: .42 }, st = { c: 0xc9ced6, metal: 1, rough: .22 }, dk = { c: 0x2b2f38, metal: .9, rough: .35 };
  const rivet = (y, z, r = .0032, x = .0174, o = st) => { const c = new THREE.CylinderGeometry(r, r, x, 14); h.add(c, { ...o, at: [0, y, z], rot: [0, 0, PI / 2] }); };
  const mesh = (p, par) => { const m = new THREE.Mesh(p.build(), partMat); par.add(m); return m; }, bl = (g, par) => { const m = new THREE.Mesh(g, bladeMat); par.add(m); return m; };
  if (id === 'karambit') {
    bl(blade([[-.046, .0145], [-.085, .0145], [-.126, .002], [-.153, -.036], [-.156, -.102]], [[-.046, -.0135], [-.076, -.017], [-.102, -.03], [-.126, -.057], [-.156, -.102]], .005, .42), inner);
    h.add(sweep([[.056, -.002], [.03, .0035], [0, .003], [-.03, -.001], [-.056, .002]], t => .0125 + .0022 * Math.cos(t * PI * 6), .0085), gr); h.add(new THREE.TorusGeometry(.0162, .0044, 14, 34), { ...st, at: [0, .069, -.006], rot: [0, PI / 2, 0], s: [1, 1, 1] }); rivet(.03, .003); rivet(-.005, .002); rivet(-.038, 0); h.add(sweep([[-.044, .001], [-.052, .001]], () => .0165, .0092), dk); mesh(h, inner);
  } else if (id === 'butterfly') {
    k.A = new THREE.Group(); k.A.position.set(0, .056, 0); inner.add(k.A); k.B = new THREE.Group(); k.A.add(k.B);
    bl(blade([[-.004, .0105], [.05, .0115], [.09, .011], [.118, .005], [.142, -.008]], [[-.004, -.0105], [.05, -.012], [.09, -.0125], [.12, -.0115], [.142, -.008]], .0042, .5), k.A);
    const handle = o => { const q = new Parts(), z = o; for (const s of [-1, 1]) q.add(sweep([[.004, z], [-.05, z * 1.1], [-.106, z]], t => .0072 + .0008 * Math.cos(t * 22), .0021), { ...gr, at: [s * .0052, 0, 0] }); q.add(sweep([[-.1, z], [-.108, z]], () => .0074, .0074), st); for (const y of [0, -.03, -.055, -.08]) { const c = new THREE.CylinderGeometry(y ? .0028 : .0045, y ? .0028 : .0045, .0162, 14); q.add(c, { ...st, at: [0, y, z], rot: [0, 0, PI / 2] }); } return q; };
    const a = mesh(handle(.0085), inner); a.position.y = .056; mesh(handle(-.0085), k.B);
  } else if (id === 'bayonet') {
    bl(blade([[.058, .0155], [.12, .0155], [.165, .0155], [.192, .006], [.226, -.014]], [[.058, -.0155], [.12, -.0165], [.17, -.0175], [.2, -.018], [.226, -.014]], .0055, .46, 60, t => t < .3 ? .0 : 0), inner);
    h.add(sweep([[.052, 0], [0, 0], [-.058, 0]], t => .0135 + .0012 * Math.cos(t * 40), .0105), gr); h.add(box(.017, .009, .056, .004), { ...dk, at: [0, .056, -.004] }); h.add(box(.021, .013, .031, .005), { ...dk, at: [0, -.06, 0] }); rivet(-.06, 0, .004, .024); mesh(h, inner);
  } else if (id === 'stiletto') {
    k.A = new THREE.Group(); k.A.position.set(0, .056, .001); inner.add(k.A); bl(blade([[0, .0075], [.05, .0085], [.1, .006], [.14, .0005]], [[0, -.0075], [.05, -.0085], [.1, -.006], [.14, .0005]], .0042, .5), k.A);
    h.add(sweep([[.056, 0], [.02, -.001], [-.03, .001], [-.07, .003]], t => .0098 + .0022 * Math.sin(t * PI), .0075), gr); h.add(box(.017, .008, .044, .0035), { ...st, at: [0, .054, 0] }); h.add(sweep([[-.062, .003], [-.074, .003]], () => .0112, .0085), st); h.add(new THREE.SphereGeometry(.0035, 12, 8), { c: 0xff5a3c, metal: .3, rough: .3, at: [.0078, .03, 0] }); rivet(.045, 0, .0028, .0165); rivet(-.045, .001, .0028, .0165); mesh(h, inner);
  } else {
    bl(blade([[.05, .013], [.095, .02], [.14, .016], [.19, -.008], [.236, -.046]], [[.05, -.012], [.09, -.008], [.135, -.022], [.185, -.05], [.236, -.046]], .0062, .52, 56), inner);
    h.add(sweep([[.05, 0], [0, .003], [-.045, .001], [-.062, -.005]], t => .0132 + .003 * t * t + .0012 * Math.cos(t * 26), .0108), gr); h.add(sweep([[.044, 0], [.054, 0]], () => .0165, .0118), st); h.add(sweep([[-.058, -.003], [-.066, -.006]], () => .0185, .0118), st); rivet(.02, .002, .0035, .022); rivet(-.025, .002, .0035, .022); mesh(h, inner);
  }
  return k;
}

/* finishes are painted per pixel, then lit as real metal */
export const FINISHES = {
  steel: { name: 'Bare steel', lvl: 1, sw: '#c8d2dc' }, sunset: { name: 'Sunset fade', lvl: 1, sw: 'linear-gradient(90deg,#ffc02e,#ff4d6d,#8a35ff)' }, tide: { name: 'Tidal', lvl: 1, sw: 'linear-gradient(90deg,#061a4a,#1a6cf0,#26e0d0)' },
  damascus: { name: 'Damascus', lvl: 2, sw: 'repeating-linear-gradient(60deg,#50565f 0 4px,#c9cfd6 4px 7px)' }, web: { name: 'Crimson web', lvl: 3, sw: 'linear-gradient(90deg,#c0122c,#3a0510)' }, tiger: { name: 'Tiger', lvl: 4, sw: 'repeating-linear-gradient(110deg,#ffb52e 0 7px,#7a3a08 7px 10px)' },
  forge: { name: 'Case hardened', lvl: 6, sw: 'linear-gradient(90deg,#2b5fd9,#c9a94a,#7a4fc0)' }, orchid: { name: 'Orchid phase', lvl: 8, sw: 'linear-gradient(90deg,#1c0524,#ff2fb0,#5a12a8)' }, gold: { name: 'Votive gold', lvl: 10, sw: 'linear-gradient(90deg,#a86a10,#ffe08a,#c98a1c)' }, pearl: { name: 'Pearl', lvl: 13, sw: 'linear-gradient(90deg,#ffe3ee,#e4f6ff,#fff7d9)' },
  rime: { name: 'Rime', lvl: 16, sw: 'linear-gradient(90deg,#eafaff,#5bb8ee,#dff6ff)' }, aurora: { name: 'Aurora', lvl: 22, sw: 'linear-gradient(90deg,#04122a,#1fe39a,#3a7bff,#b04dff)' }, obsidian: { name: 'Obsidian', lvl: 28, sw: 'linear-gradient(90deg,#08080c,#3a2f55,#08080c)' },
  blood: { name: 'Blood moon', how: '50 knife kills', need: p => [p.stats.knife, 50], sw: 'linear-gradient(90deg,#1a0204,#e0142c,#ff8a4a)' }, nuclear: { name: 'Nuclear', how: 'Call in a nuke', need: p => [Math.min(1, p.stats.nukes), 1], sw: 'linear-gradient(90deg,#10160a,#b8ff3c,#10160a)' },
};
const finCache = {};
export function finishMaterial(id, env) {
  if (finCache[id]) return finCache[id];
  const W = 512, H = 128, r = seeded(id.length * 77 + 5), G = Array.from({ length: 4096 }, r), h = (i, j) => G[((i * 73 + j * 151) % 4096 + 4096) % 4096];
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return lerp(lerp(h(i, j), h(i + 1, j), s), lerp(h(i, j + 1), h(i + 1, j + 1), s), t); }, fbm = (x, y) => vn(x, y) * .53 + vn(x * 2.1 + 9, y * 2.1) * .27 + vn(x * 4.3, y * 4.3 + 5) * .14 + vn(x * 8.7, y * 8.7) * .06;
  const ramp = (S, t) => { t = clamp(t, 0, .9999) * (S.length - 1); const i = t | 0, f = t - i; return [0, 1, 2].map(k => lerp(S[i][k], S[i + 1][k], f)); };
  const pts = Array.from({ length: 26 }, () => [r() * 8, r() * 2]);
  const F = {
    steel: (x, y) => { const v = 205 + vn(x * 1.5, y * 120) * 26; return [v, v + 3, v + 8]; },
    sunset: (x, y) => ramp([[255, 196, 40], [255, 120, 30], [255, 45, 95], [214, 40, 190], [110, 50, 255]], x / 8 + (fbm(x, y * 2) - .5) * .12 + (y - 1) * .06),
    tide: (x, y) => { const f = fbm(x * .9 + fbm(x, y) * 2.4, y * 1.5 + fbm(y + 7, x) * 2.4); return ramp([[4, 10, 44], [10, 32, 120], [20, 98, 240], [30, 200, 225], [170, 255, 240]], (f - .25) * 1.9); },
    damascus: (x, y) => { const f = vn(x * .8, y * .9) * .75 + vn(x * 1.9 + 4, y * 2) * .25, v = Math.sin((f * 5 + y * .35) * 6.3) * .5 + .5; return ramp([[58, 63, 72], [112, 119, 130], [226, 231, 237]], smooth(v * 1.3 - .15)); },
    web: (x, y) => { let a = 9, b = 9; for (const p of pts) { const d = Math.hypot(p[0] - x, (p[1] - y) * 1.2); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const l = clamp((b - a) / .07, 0, 1), s = clamp(Math.abs(Math.sin(a * 19)) * 7 - .6, 0, 1), k = Math.min(l, lerp(s, 1, .55)), g = .72 + fbm(x, y) * .55; return [lerp(14, 205 * g, k), lerp(6, 14, k), lerp(10, 34, k)]; },
    tiger: (x, y) => { const v = Math.sin((x * 2.1 + y * 1.5 + fbm(x * 1.2, y * 1.6) * 3.2) * 3.4), k = smooth((v + .42) * 2.6); return [lerp(92, 255, k), lerp(38, 178, k), lerp(8, 44, k)]; },
    forge: (x, y) => { const f = fbm(x * 1.1 + 3, y * 1.7), g = fbm(x * 1.6 + 20, y * 2 + 4); return ramp([[24, 66, 200], [40, 120, 240], [120, 90, 190], [196, 160, 70], [226, 200, 120], [150, 160, 180]], (f * .75 + g * .25 - .24) * 1.9); },
    orchid: (x, y) => { const f = fbm(x * .8 + fbm(x * .7, y + 3) * 3, y * 1.3 + fbm(y, x * .7) * 2.4); return ramp([[16, 3, 26], [70, 8, 110], [225, 24, 150], [255, 90, 190], [34, 8, 60]], (f - .24) * 1.9); },
    gold: (x, y) => { const a = Math.sin(x * 9 + Math.sin(y * 7 + x * 3) * 2.2), k = smooth((Math.abs(a) - .12) * 6); return [lerp(150, 255, k), lerp(92, 204, k), lerp(20, 96, k)]; },
    rime: (x, y) => { let a = 9, b = 9; for (const p of pts) { const d = Math.hypot(p[0] - x, (p[1] - y) * 1.6); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const k = clamp((b - a) * 7, 0, 1); return ramp([[250, 254, 255], [150, 214, 246], [52, 138, 214]], k * .8 + fbm(x * 2, y * 2) * .2); },
    aurora: (x, y) => { const f = fbm(x * .7 + fbm(x, y * 2) * 1.6, y * 3); return ramp([[4, 14, 40], [8, 60, 90], [30, 226, 150], [50, 120, 255], [180, 70, 255], [10, 10, 40]], (f - .22) * 1.8); },
    obsidian: (x, y) => { const v = Math.abs(fbm(x * 1.4 + fbm(x, y) * 3, y * 2) - .5) * 12, k = clamp(1 - v, 0, 1); return [lerp(9, 190, k), lerp(8, 150, k), lerp(14, 255, k)]; },
    blood: (x, y) => { const f = fbm(x * 1.2 + fbm(x * 2, y) * 2, y * 1.6); return ramp([[18, 2, 4], [92, 4, 12], [224, 20, 40], [255, 130, 66], [60, 2, 8]], (f - .24) * 1.9); },
    nuclear: (x, y) => { const f = fbm(x * 1.3 + fbm(y, x) * 2, y * 2), k = clamp(1 - Math.abs(f - .5) * 11, 0, 1); return [lerp(22, 200, k), lerp(28, 255, k), lerp(16, 60, k)]; },
    pearl: (x, y) => { const f = fbm(x, y) * 9; return [234 + Math.sin(f) * 20, 232 + Math.sin(f + 2.1) * 20, 238 + Math.sin(f + 4.2) * 17]; },
  }[id];
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let q = F(i / W * 8, j / H * 2); if (j > H * .93) q = [222, 228, 235]; const o = (j * W + i) * 4; d.data[o] = q[0]; d.data[o + 1] = q[1]; d.data[o + 2] = q[2]; d.data[o + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  return finCache[id] = bladeSkin(new THREE.MeshPhysicalMaterial({ map: t, envMap: env, metalness: id === 'pearl' ? .55 : 1, roughness: { steel: .26, damascus: .3, web: .24, gold: .16 }[id] ?? .19, envMapIntensity: 1.35, side: 2, clearcoat: .5, clearcoatRoughness: .08, anisotropy: .6, anisotropyRotation: PI / 2, iridescence: { pearl: 1, sunset: .4, orchid: .4, aurora: .6 }[id] || 0, iridescenceIOR: 1.6 }));
}

/* ---------- animation ----------
   Tracks are [time, ...values] added to the resting pose. p move, r turn, k spin about the pivot,
   a/b butterfly or switchblade hinge, t toss, c fingers [index, others], s sound cues. */
const T = 2 * PI, R0 = [0, 0, 0, 0];
const rise = (t = .2) => [[0, .1, -.34, .12], [t, -.01, .02, 0]];
export const ANIMS = {
  karambit: {
    draw: { d: .95, p: [...rise(.2), [.62, -.03, .03, .02], R0.with(0, .95)], r: [[0, -.9, .3, .8], [.25, .1, .1, .15], [.62, .15, .2, .1], [.95, 0, 0, 0]], k: [[0, -T * 2], [.12, -T * 1.75], [.68, -.35], [.82, .06], [.95, 0]], c: [[0, .75, .12], [.6, .75, .12], [.76, 1, 1]], s: [[.05, 'draw'], [.22, 'whirl'], [.45, 'whirl'], [.72, 'catch']] },
    flourish: { d: 1.25, p: [...rise(.16), [.5, -.1, .09, .02], [.95, -.06, .05, 0], [1.25, 0, 0, 0]], r: [[0, -.9, .3, .8], [.2, .1, .1, .15], [.55, .2, -.3, .35], [.95, .05, .1, .1], [1.25, 0, 0, 0]], k: [[0, -T * 3], [.1, -T * 2.8], [.92, -.4], [1.04, .08], [1.16, 0]], c: [[0, .75, .1], [.86, .75, .1], [1, 1, 1]], s: [[.04, 'draw'], [.18, 'whirl'], [.42, 'whirl'], [.66, 'whirl'], [.94, 'catch']] },
    slash: [{ d: .42, p: [R0, [.07, .1, .08, .04], [.17, -.22, -.02, -.2], [.42, 0, 0, 0]], r: [R0, [.07, .2, -.5, -.3], [.17, -.2, .9, .5], [.42, 0, 0, 0]] }, { d: .42, p: [R0, [.07, -.2, .06, 0], [.17, .13, 0, -.2], [.42, 0, 0, 0]], r: [R0, [.07, 0, .8, .4], [.17, .1, -.8, -.3], [.42, 0, 0, 0]] }],
    stab: { d: .9, p: [R0, [.14, .05, .14, .1], [.26, -.12, -.03, -.3], [.4, -.1, -.05, -.24], [.9, 0, 0, 0]], r: [R0, [.14, .9, 0, -.1], [.26, -.9, .2, .1], [.4, -.8, .2, .1], [.9, 0, 0, 0]] },
  },
  butterfly: {
    draw: { d: 1.05, p: [...rise(.18), [.7, -.03, .03, 0], [1.05, 0, 0, 0]], r: [[0, .5, .3, -.5], [.3, .1, .3, .1], [.7, .05, .15, .1], [1.05, 0, 0, 0]], a: [[0, PI], [.1, PI], [.32, 0], [.5, -PI], [.74, 0], [.8, .05], [.86, 0]], b: [[0, -PI], [.2, -PI], [.4, -T - .3], [.58, -PI], [.84, 0]], c: [[0, .55, .6], [.74, .5, .6], [.9, 1, 1]], s: [[.04, 'draw'], [.28, 'click'], [.48, 'click'], [.72, 'click'], [.86, 'catch']] },
    flourish: { d: 1.3, p: [...rise(.15), [.5, -.09, .08, 0], [1, -.05, .04, 0], [1.3, 0, 0, 0]], r: [[0, .5, .3, -.5], [.25, .15, .4, 0], [.6, .1, -.3, 0], [1, .05, .1, 0], [1.3, 0, 0, 0]], k: [[.5, -T], [.78, 0]], a: [[0, PI], [.08, PI], [.26, 0], [.44, -PI], [.62, 0], [.8, PI], [1, 0]], b: [[0, -PI], [.16, -PI], [.34, -T - .2], [.52, -PI], [.7, 0], [.88, -PI], [1.07, 0]], c: [[0, .5, .55], [1, .5, .55], [1.12, 1, 1]], s: [[.04, 'draw'], [.24, 'click'], [.42, 'click'], [.6, 'whirl'], [.8, 'click'], [1.03, 'catch']] },
  },
  bayonet: {
    draw: { d: .85, p: [...rise(.2), [.85, 0, 0, 0]], r: [[0, .9, .2, -.6], [.24, -.12, 0, .1], [.5, .05, 0, 0], [.85, 0, 0, 0]], k: [[0, -T], [.42, .12], [.55, 0]], c: [[0, .5, .45], [.4, .6, .6], [.52, 1, 1]], s: [[.03, 'draw'], [.2, 'whirl'], [.46, 'catch']] },
    flourish: { d: 1.15, p: [...rise(.16), [.4, -.06, -.01, 0], [.8, -.06, .05, 0], [1.15, 0, 0, 0]], r: [[0, .9, .2, -.6], [.2, .1, 0, .1], [.8, .2, -.2, 0], [1.15, 0, 0, 0]], k: [[0, 0], [.2, 0], [.78, T * 2], [.86, T * 2 + .12], [.98, T * 2]], t: [[.18, 0], [.48, .13], [.78, 0]], c: [[0, 1, 1], [.18, .8, .8], [.26, .1, .1], [.68, .15, .15], [.8, 1, 1]], s: [[.03, 'draw'], [.24, 'whirl'], [.5, 'whirl'], [.78, 'catch']] },
  },
  stiletto: {
    draw: { d: .7, p: [...rise(.17), [.34, -.02, .035, .03], [.7, 0, 0, 0]], r: [[0, .5, .2, -.4], [.2, .15, -.2, 0], [.36, -.25, .1, .1], [.7, 0, 0, 0]], a: [[0, PI], [.24, PI], [.36, -.1], [.44, 0]], c: [[0, .8, 1], [.4, 1, 1]], s: [[.02, 'draw'], [.26, 'snap']] },
    flourish: { d: 1.05, p: [...rise(.15), [.6, -.07, .07, .01], [1.05, 0, 0, 0]], r: [[0, .5, .2, -.4], [.2, .15, -.4, 0], [.6, .1, -.1, .1], [1.05, 0, 0, 0]], a: [[0, PI], [.18, PI], [.28, -.1], [.36, 0]], k: [[.34, 0], [.8, -T], [.92, -T]], c: [[.3, 1, 1], [.42, .7, .2], [.74, .8, .4], [.86, 1, 1]], s: [[.02, 'draw'], [.2, 'snap'], [.4, 'whirl'], [.8, 'catch']] },
  },
};
ANIMS.kukri = { ...ANIMS.bayonet, draw: { ...ANIMS.bayonet.draw, d: .95 } };
const FWD = { slash: [{ d: .42, p: [R0, [.07, .12, .1, .02], [.17, -.24, -.04, -.17], [.42, 0, 0, 0]], r: [R0, [.07, .3, -.3, -.7], [.17, -.55, .4, 1.1], [.42, 0, 0, 0]] }, { d: .42, p: [R0, [.07, -.2, .05, 0], [.17, .14, .02, -.18], [.42, 0, 0, 0]], r: [R0, [.07, -.3, .3, 1.2], [.17, -.4, -.3, -.7], [.42, 0, 0, 0]] }], stab: { d: .9, p: [R0, [.14, .05, -.02, .14], [.25, -.12, .06, -.3], [.38, -.1, .05, -.24], [.9, 0, 0, 0]], r: [R0, [.14, -.35, .1, 0], [.25, -.75, .1, -.2], [.38, -.7, .1, -.2], [.9, 0, 0, 0]] } };
for (const k of ['butterfly', 'bayonet', 'stiletto', 'kukri']) Object.assign(ANIMS[k], FWD);
// monotone cubic sampling: smooth, never overshoots a key
const out = [0, 0, 0];
function sample(tr, t, n, def = 0) {
  if (!tr) { out[0] = out[1] = out[2] = def; return out; } const N = tr.length;
  if (t <= tr[0][0] || N === 1) { for (let k = 0; k < n; k++) out[k] = tr[0][k + 1]; return out; } if (t >= tr[N - 1][0]) { for (let k = 0; k < n; k++) out[k] = tr[N - 1][k + 1]; return out; }
  let i = 0; while (t > tr[i + 1][0]) i++; const a = tr[i], b = tr[i + 1], h = b[0] - a[0], u = (t - a[0]) / h;
  for (let k = 1; k <= n; k++) { const s = (b[k] - a[k]) / h, tan = (p, q, r) => { if (!p || !r) return 0; const x = (q[k] - p[k]) / (q[0] - p[0]), y = (r[k] - q[k]) / (r[0] - q[0]); return x * y <= 0 ? 0 : 2 * x * y / (x + y); }, m0 = tan(tr[i - 1], a, b), m1 = tan(a, b, tr[i + 2]), u2 = u * u, u3 = u2 * u; out[k - 1] = a[k] * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2); }
  return out;
}

const HIP = { ar: [.13, -.168, -.33], smg: [.13, -.158, -.33], sniper: [.135, -.172, -.31], shotgun: [.135, -.163, -.32], pistol: [.11, -.125, -.4], rev: [.11, -.13, -.4], burst: [.13, -.166, -.31], lmg: [.142, -.185, -.33], lever: [.128, -.158, -.33], bow: [.132, -.156, -.31], beam: [.135, -.165, -.31], duck: [.135, -.176, -.36], bread: [.132, -.16, -.32], fish: [.14, -.166, -.33], disco: [.142, -.178, -.34] };
export function poseKnife(q, A, t) {
  q.spin.rotation.x = sample(A && A.k, t, 1)[0]; q.spin.position.y = KNIVES[q.id].pivot[1] + sample(A && A.t, t, 1)[0];
  if (q.A) q.A.rotation.x = sample(A && A.a, t, 1)[0]; if (q.B) q.B.rotation.x = sample(A && A.b, t, 1)[0];
}
export class ViewModel {
  constructor(env, onSound) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(56, 1, .01, 10); this.root = new THREE.Group(); this.scene.add(this.root); this.env = env; this.snd = onSound;
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3); this.hemi = new THREE.HemisphereLight(0xcfe2ff, 0xe8d6ba, 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -.55, right: .55, top: .55, bottom: -.55, near: .1, far: 4 }); this.sun.shadow.bias = -.0016; this.sun.shadow.normalBias = .002; this.sun.shadow.radius = 2.2;
    this.mat = partsMaterial(env, { envMapIntensity: 1 }, true); this.gmat = partsMaterial(env, { envMapIntensity: 1.05 }, true); this.gun = new THREE.Group(); this.gx = new THREE.Group(); this.gin = new THREE.Group(); this.gx.add(this.gin); this.gun.add(this.gx); this.knife = new THREE.Group(); this.root.add(this.gun, this.knife);
    const M = () => { const m = new THREE.Mesh(undefined, this.gmat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }; this.body = M(); this.mag = M(); this.bolt = M(); this.gin.add(this.body, this.mag, this.bolt); this.glass = new THREE.Mesh(undefined, new THREE.MeshPhysicalMaterial({ color: 0x9fc4ff, envMap: env, metalness: 0, roughness: .03, transparent: true, opacity: .09, envMapIntensity: .7, depthWrite: false, side: 2 })); this.gin.add(this.glass);
    this.markM = new THREE.Mesh(new THREE.PlaneGeometry(1, .25), new THREE.MeshBasicMaterial({ transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.markM.rotation.y = -PI / 2; this.gin.add(this.markM); this.fl = new THREE.PointLight(0xffa24a, 0, 3, 1.6); this.gin.add(this.fl);
    this.setSkin({ c: 0x2f6fd0, a: 0xffffff }, GLOVES.ink); const flash = document.createElement('canvas'); flash.width = flash.height = 128; const x = flash.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 7; i++) { x.rotate(T / 7); const g = x.createLinearGradient(0, 0, 0, -60); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,130,30,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-7, 0); x.quadraticCurveTo(0, -30, 0, i % 2 ? -62 : -42); x.quadraticCurveTo(0, -30, 7, 0); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 26); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(flash), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.gin.add(this.flash); this.flash.visible = false;
    this.beam = laserBeam(); this.gin.add(this.beam); this.dot = reticle(); this.gin.add(this.dot); this.fan = [fanMaterial(), fanMaterial()].map(m => { const q = new THREE.Mesh(undefined, m); q.frustumCulled = false; return q; });
    this.last = {}; this.now = {}; this.blend = 1; this.blendT = .16; this.fp = new Float32Array(6); this.fv = new Float32Array(6); this.turns = 0; this.pk = this.pa = this.fk = this.fa = 0; this.keyT = -1; this.phi = this.w = 0; this.glint = 2; this.heat = 0; this.bag = {}; this.focus = 0;
    this.mode = 'gun'; this.id = ''; this.anim = null; this.at = 0; this.eq = 1; this.eqDur = .3; this.kz = this.kr = this.kv = this.kvr = this.roll = 0; this.sx = this.sy = 0; this.bob = 0; this.bobA = 0; this.land = 0; this.ads = 0; this.slide = 0; this.rel = -1; this.flashT = 0; this.fall = 0; this.pump = 1; this.light = 1; this.idx = 0; this.time = 0; this.str = 0;
  }
  setSkin(sleeve, glove, pattern = 'none') {
    for (const h of [this.hr, this.hl, this.hk]) h?.g.removeFromParent(); this.hr = makeHand(this.mat, sleeve, glove); this.hl = makeHand(this.mat, sleeve, glove); this.hk = makeHand(this.mat, sleeve, glove); this.mat.camo(pattern); this.hl.g.scale.x = -1; this.gun.add(this.hr.g, this.hl.g); this.knife.add(this.hk.g); for (const h of [this.hr, this.hl, this.hk]) h.g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } });
    this.hr.g.position.set(0, -.03, .018); this.hr.g.rotation.x = -.28; this.hr.curl(.42, .97); if (this.kn) this.hk.g.add(this.kn.root);
  }
  setKnife(id, fin, grip) {
    if (this.kn) this.hk.g.remove(this.kn.root); this.bm = finishMaterial(fin, this.env); this.kn = knifeModel(id, this.bm, this.mat, GRIPS[grip][1]); this.hk.g.add(this.kn.root); this.kn.root.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); this.kid = id;
    // motion fans: one for the whole knife turning, one for a blade on a hinge
    const K = this.kn, tip = { karambit: [-.156, -.102], butterfly: [.198, -.008], bayonet: [.226, -.014], stiletto: [.196, 0], kukri: [.236, -.046] }[id], P = KNIVES[id].pivot, [f0, f1] = this.fan; f0.removeFromParent(); f1.removeFromParent(); f0.geometry = fanGeo(tip[0] - P[1], tip[1] - P[2]); f0.position.set(...P); K.root.add(f0); f1.visible = false;
    if (K.A) { f1.geometry = fanGeo(tip[0] - .056, tip[1]); f1.position.copy(K.A.position); K.A.parent.add(f1); } for (const f of this.fan) f.material.uniforms.c.value.set(TINT[fin] || 0xcfe4ff);
  }
  // G: the gun's stats with its fitted parts
  showGun(id, quick, camo, G = tuned(id)) {
    if (camo) this.gmat.camo(camo); this.mode = 'gun'; const m = gunModel(id, G.att); this.G = G; this.gmat.vol(m); if (m.key !== this.key) {
      this.id = id; this.key = m.key; this.body.geometry = m.body; this.mag.geometry = m.mag; this.bolt.visible = !!m.bolt; if (m.bolt) this.bolt.geometry = m.bolt; this.glass.visible = !!m.glass; if (m.glass) this.glass.geometry = m.glass; const k = MARK[id]; if (this.markM.visible = !!k) { this.markM.position.set(k[0] - .0006, k[1], k[2]); this.markM.scale.setScalar(k[3]); this.markM.material.map = markTex(id); this.markM.material.needsUpdate = true; } this.act = m.act; this.ao = { p: [0, 0, 0], r: [0, 0, 0], s: 1 }; this.one = !!G.one; this.bolt.scale.set(1, 1, 1); this.bolt.rotation.set(0, 0, 0); this.mag.rotation.set(0, 0, 0); this.mag.visible = this.bolt.visible; this.mag.visible = true; this.cyl = 0; this.mz = m.mz; this.fl.position.set(0, m.mz[1] + .03, m.mz[2] - .05); this.flash.position.set(...m.mz); this.beam.visible = !!m.laser; if (m.laser) this.beam.position.set(...m.laser);
      this.dot.on = !!G.glass; this.dot.position.set(0, G.sight, (G.dotz || 0) + .001); if (G.glass) { this.dot.scale.set(G.glass[0], G.glass[1], 1); this.dot.material.uniforms.kind.value = G.glass[2]; } const q = G.one ? [0, -.006, -.04] : [0, -.03, 0]; this.gx.position.set(...q); this.gin.position.set(-q[0], -q[1], -q[2]); this.heat = 0;
    } this.eq = 0; this.eqDur = (quick ? .16 : .3) * (this.swift ? .5 : 1); this.rel = -1; this.stop(0);
  }
  showKnife(kind = 'draw') { this.mode = 'knife'; this.rel = -1; this.stop(0); this.play(kind); }
  // whatever pose the hands are in now becomes the start of the next move, so nothing ever snaps
  snap(t) { for (const k in this.now) this.last[k] = [...this.now[k]]; this.blend = t ? 0 : 1; this.blendT = t || .16; }
  stop(t = .12) { this.snap(t); if (!t) { this.last = {}; this.fresh = true; } this.anim = null; this.kind = ''; this.keyT = -1; }
  play(kind) { let a = ANIMS[this.kid][kind]; if (kind === 'slash') a = a[this.idx++ & 1]; this.start(a, kind, kind === 'slash' || kind === 'stab' ? .05 : .1); }
  start(a, kind, t) { this.snap(t); this.anim = a; this.kind = kind; this.at = 0; this.cue = 0; this.pk = this.pa = null; }
  get inspecting() { return !!L_INS[this.kind]; }
  // tap for the next move; holding it down is picked up in update()
  inspect() {
    const again = this.time - (this.tapT ?? -9) < .9; this.tapT = this.time; if (this.inspecting || again) return this.tap(); this.combo = 0; const id = this.mode === 'gun' ? this.id : this.kid, S = this.mode === 'gun' ? GUNSPECT[id] : INSPECT[id]; const n = this.bag[id] = ((this.bag[id] ?? -1) + 1) % S.length;
    this.start(S[n], 'inspect', this.inspecting ? .22 : .14); this.keyT = 0; this.glint = -.3;
  }
  // every further tap adds momentum to the same motion instead of starting a new one, so mashing it only ever gets smoother
  tap() {
    const L = this, gun = L.mode === 'gun', roll = !gun || L.one, n = ++L.combo; L.keyT = 0; L.glint = -.15;
    if (L.kind !== 'flow' && L.kind !== 'spin') { if (L.kind !== 'out') { const k = L.now[gun ? 'x' : 'k']?.[0] || 0; L.phi = roll ? (gun ? -k : k) : 0; L.w = roll ? clamp(gun ? 0 : L.fk, 0, 16) : 0; L.fp0 = 0; L.tz = L.tv = 0; L.flip = 2; } L.snap(.26); L.anim = null; L.kind = 'flow'; L.at = 0; }
    const s = n & 1 ? 1 : -1, F = FLOW[n % FLOW.length]; L.fl0 = F; L.rack = 0;
    if (roll) { const top = SPIN[gun ? L.id : L.kid][3]; L.w = Math.min(top, L.w * .8 + 8.5); if (n % 5 === 0 && L.tz <= 0) { L.tv = 1.3; L.fv[1] += .3; L.snd('throw', 1.25, .3); } } else if (n % 5 === 0 && !NOFLIP[L.id]) L.flip = 0;
    L.fv[1] += .1; L.fv[3] -= 1.1; L.fv[4] += 1.1 * s; L.fv[5] += 1.9 * s; L.snd(gun && !roll ? 'rack' : 'flick', Math.min(1.35, .92 + n * .025), gun && !roll ? .75 : .8);
  }
  release() { this.keyT = -1; if (this.kind === 'spin') { this.kind = 'out'; const R = Math.max(PI, T * 2 * .18); let e = Math.ceil((this.phi + R) / T) * T; this.o0 = this.phi; this.o1 = e; this.oT = (e - this.phi) / (Math.max(9, this.w) * .72); this.at = 0; } }
  cueUp(n) { if (n === 'punch') { this.hit(.5); return; } this.snd(n === 'toss' ? 'whirl' : n); if (n === 'catch') { this.hit(1); this.glint = -.2; } else if (n === 'snap') { this.hit(.6); this.glint = -.2; } else if (n === 'toss') this.fv[1] += .35; }
  hit(k) { this.fv[1] -= .75 * k; this.fv[2] += .3 * k; this.fv[3] -= 2.6 * k; this.fv[5] += 1.4 * k; }
  // one channel of the current move, blended from wherever it was
  ch(name, n, def = 0, turn = false) {
    const A = this.anim, tr = A && A[name], o = this.now[name] ||= Array(n).fill(def), l = this.last[name], s = this.spun?.[name] || sample(tr, this.at, n, def), u = smooth(this.blend); for (let k = 0; k < n; k++) { let v = s[k]; if (l && u < 1) { let f = l[k]; if (turn) f += Math.round((v - f) / T) * T; v = lerp(f, v, u); } o[k] = v; } return o;
  }
  step(dt, gun) {
    const L = this; L.blend = Math.min(1, L.blend + dt / L.blendT); L.spun = null; if (L.keyT >= 0 && (L.keyT += dt) > .3 && (L.kind === 'inspect' || L.kind === 'flow') && (!gun || L.one)) { const k = L.now[gun ? 'x' : 'k']?.[0] || 0; if (L.kind === 'inspect') { L.phi = gun ? -k : k; L.w = 7; } L.snap(.25); L.kind = 'spin'; L.anim = null; L.at = 0; L.keyT = -1; L.held = true; }
    if (L.kind === 'flow') {
      L.at += dt; const idle = L.time - L.tapT, F = L.fl0; L.rack += dt;
      if (gun && !L.one) {
        const q = GUNFLOW[L.id][L.combo % GUNFLOW[L.id].length]; L.flip = Math.min(2, L.flip + dt / .56); const f = Math.min(1, L.flip), on = L.flip < 1, u = Math.sin(f * PI), o = { p: q[0], r: q[1], bo: [L.rack < .17 ? Math.sin(L.rack / .17 * PI) : 0] };
        if (on) Object.assign(o, { p: [q[0][0] + .02 * u, q[0][1] - .05 * u, q[0][2] - .3 * u], x: [smooth(f) * T], u: [u * .15], rc: [lerp(.42, .06, Math.min(1, u * 2)), lerp(.97, .08, Math.min(1, u * 2))], l: [-.05 * Math.min(1, u * 2), -.2 * Math.min(1, u * 2), .1 * Math.min(1, u * 2)] }); else { o.rc = [.42, .97]; if (L.wasOn) { L.now.x[0] = 0; L.cueUp('catch'); } } L.wasOn = on; L.spun = o; if (idle > .95 && !on) { L.spun = null; L.snap(.4); L.kind = ''; L.snd('cloth'); } return;
      }
      const S = SPIN[gun ? L.id : L.kid], t = L.time, air = L.tz > 0 || L.tv > 0; L.w *= Math.exp(-(idle > .3 ? 1.5 : .5) * dt); L.phi += L.w * dt; if (air) { L.tz += L.tv * dt; L.tv -= 9 * dt; if (L.tz <= 0) { L.tz = L.tv = 0; L.cueUp('catch'); } }
      const op = clamp(L.tz * 14, 0, 1), o = { p: [S[0][0] + F[0][0], S[0][1] + F[0][1] - .035, S[0][2] + F[0][2]], r: [S[1][0] + F[1][0] + Math.sin(t * 2.3) * .06, S[1][1] + F[1][1] + Math.sin(t * 1.9) * .1, S[1][2] + F[1][2]] }; drive(o, L.phi, Math.min(1, L.w / S[3])); const c = [lerp(S[2][0], .06, op), lerp(S[2][1], .05, op)];
      if (gun) Object.assign(o, { x: [-L.phi], u: [L.tz], rc: c, l: [-.14, -.24, .1] }); else { Object.assign(o, { k: [L.phi], t: [L.tz], c }); if (L.kid === 'butterfly') { o.a = [-PI * Math.sin(L.phi)]; o.b = [PI * Math.sin(L.phi - .45)]; } } L.spun = o; if (idle > .42 && !air && L.keyT < 0) { L.kind = 'spin'; L.release(); } return;
    }
    if (L.kind === 'spin' || L.kind === 'out') {
      const S = SPIN[gun ? L.id : L.kid], q = Math.min(1, L.w / S[3]); L.at += dt; let ease = 1;
      if (L.kind === 'spin') { L.w = damp(L.w, S[3], 1.1, dt); L.phi += L.w * dt; } else { const u = Math.min(1, L.at / L.oT); L.phi = L.o0 + (L.o1 - L.o0) * (u * 1.3 - u * u * .3); ease = 1 - u; if (u >= 1) { L.now[gun ? 'x' : 'k'][0] = 0; L.cueUp('catch'); L.snap(.42); L.last[gun ? 'rc' : 'c'] = gun ? [.42, .97] : [1, 1]; L.kind = ''; L.w = 0; return; } }
      const t = L.time, p = S[0], r = S[1], o = { p: [p[0] + Math.sin(t * 1.9) * .022, p[1] + Math.sin(t * 3.1) * .012 + q * .01, p[2]], r: [r[0] + Math.sin(t * 2.3) * .13, r[1] + Math.sin(t * 1.9 + .6) * .3, r[2] + Math.cos(t * 1.5) * .1] }; drive(o, L.phi, q * ease);
      if (gun) Object.assign(o, { x: [-L.phi], rc: S[2], l: [-.14, -.24, .1] }); else { Object.assign(o, { k: [L.phi], c: S[2] }); if (L.kid === 'butterfly') { o.a = [-PI * Math.sin(L.phi)]; o.b = [PI * Math.sin(L.phi - .45 * ease)]; } } L.spun = o; return;
    }
    const A = L.anim; if (!A) return; L.at += dt; while (A.s && L.cue < A.s.length && L.at >= A.s[L.cue][0]) L.cueUp(A.s[L.cue++][1]); if (L.at >= A.d) L.stop(.1);
  }
  // the hand follows its path on springs, which is what gives a catch its weight
  follow(p, r, dt) { const L = this, fl = L.kind === 'flow', w = fl ? 15.5 : L.inspecting || !L.kind ? 21 : 62, z = fl ? .66 : L.inspecting || !L.kind ? .8 : .95, m = Math.ceil(dt / .0045), h = dt / m; if (L.fresh) { L.fresh = false; for (let i = 0; i < 6; i++) { L.fp[i] = i < 3 ? p[i] : r[i - 3]; L.fv[i] = 0; } } for (let j = 0; j < m; j++) for (let i = 0; i < 6; i++) { const g = i < 3 ? p[i] : r[i - 3]; L.fv[i] += ((g - L.fp[i]) * w * w - 2 * z * w * L.fv[i]) * h; L.fp[i] += L.fv[i] * h; } return L.fp; }
  // a soft whoosh for every turn, pitched by how fast it goes
  tickTurns(v, pv, dt, vol = 1) { if (pv == null || !L_INS[this.kind]) return; if (Math.floor(v / T + .35) !== Math.floor(pv / T + .35)) this.snd('whirl', clamp(.55 + Math.abs(v - pv) / dt / 26, .7, 1.7), vol); }
  // where the muzzle appears to be, as a point in the main camera's world
  muzzle(cam, o) { this.gin.updateWorldMatrix(true, false); this.cam.updateMatrixWorld(); o.set(...this.mz).applyMatrix4(this.gin.matrixWorld).project(this.cam); o.z = .5; o.unproject(cam).sub(cam.position).normalize(); return o.multiplyScalar(.75).add(cam.position); }
  fire() { const G = this.G, s = this.ads > .7 ? .45 : 1; if (this.kind) this.stop(.07); this.heat = Math.min(1, this.heat + G.kick * 2.2 + .025); this.kv += (G.kick * 42 + .35) * s; this.kvr += (G.kick * 75 + .5) * s; this.roll += (Math.random() - .5) * .09 * s; this.flashT = G.shot || G.silly && this.id !== 'bread' ? 0 : .045; this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(.75 + Math.random() * .6); this.pump = 0; this.shots = (this.shots || 0) + 1; }
  // st: {dt, speed, grounded, sliding, vy, strafe, mdx, mdy, ads, reload(0..1 or -1)}
  update(st, quat, sunVis) {
    const dt = st.dt, L = this; L.time += dt; L.root.quaternion.copy(quat); L.cam.quaternion.copy(quat); L.sun.target.position.set(0, -.08, -.42).applyQuaternion(quat); L.sun.target.updateMatrixWorld(); L.sun.position.copy(st.sun).multiplyScalar(1.8).add(L.sun.target.position); L.light = damp(L.light, sunVis, 10, dt); L.sun.intensity = .15 + 4.6 * L.light; L.hemi.intensity = .28 + .22 * L.light; L.gmat.envMapIntensity = L.mat.envMapIntensity = .62 + .5 * L.light; if (L.bm) L.bm.envMapIntensity = .85 + .55 * L.light;
    L.sx = damp(L.sx, clamp(-st.mdx * .0011, -.05, .05), 13, dt); L.sy = damp(L.sy, clamp(st.mdy * .0011, -.05, .05), 13, dt); L.str = damp(L.str, st.strafe, 9, dt);
    L.ads = damp(L.ads, st.ads ? 1 : 0, 17 * (L.G?.aim || 1), dt); L.slide = damp(L.slide, st.sliding ? 1 : 0, 12, dt); L.fall = damp(L.fall, st.grounded ? 0 : clamp(st.vy * .006, -.06, .05), 9, dt); L.land = damp(L.land, 0, 9, dt);
    L.bobA = damp(L.bobA, st.grounded && !st.sliding ? clamp(st.speed / 9, 0, 1.1) : 0, 9, dt); L.bob += dt * (5 + st.speed * .82);
    for (let i = 0, h = dt / 2; i < 2; i++) { L.kv += (-L.kz * 420 - L.kv * 30) * h; L.kz += L.kv * h * .1; L.kvr += (-L.kr * 380 - L.kvr * 27) * h; L.kr += L.kvr * h * .5; } L.roll = damp(L.roll, 0, 12, dt); L.eq = Math.min(1, L.eq + dt / L.eqDur);
    const still = 1 - L.ads * .88, bx = Math.sin(L.bob) * .0085 * L.bobA * still, by = -Math.abs(Math.cos(L.bob)) * .0095 * L.bobA * still, br = Math.sin(L.time * 1.5) * .0022 * still, dy = by + br + L.fall * still - L.land * .06 * still;
    const isGun = L.mode === 'gun'; L.gun.visible = isGun && !(L.G?.scope && L.ads > .82); L.knife.visible = !isGun;
    if (isGun && L.kind && (st.ads || st.reload >= 0)) L.stop(.1); L.step(dt, isGun); L.focus = damp(L.focus, L.inspecting ? 1 : 0, L.inspecting ? 5 : 10, dt); L.glint += dt * 1.7; if (L.bm) L.bm.u.uG.value = L.glint; const P0 = L.ch('p', 3), R1 = L.ch('r', 3);
    if (isGun) {
      const G = L.G, h = HIP[L.id], a = smooth(L.ads), e = 1 - smooth(L.eq), rl = st.reload, F = L.follow(P0, R1, dt), li = 1 - a; let rx = 0, ry = 0, rz = 0, ly = 0, my = 0, mx = 0, mz = 0;
      if (rl >= 0) { const w = smooth(rl / .18) * (1 - smooth((rl - .78) / .22)); rx = .32 * w; rz = -.42 * w; ry = .22 * w; ly = -.03 * w; const m = rl < .42 ? smooth((rl - .14) / .28) : 1 - smooth((rl - .42) / .26); my = -m * .3; mx = -m * .1; if (rl > .68 && rl < .84) rx += Math.sin((rl - .68) / .16 * PI) * -.09; }
      const hx = h[0] + bx + L.sx * still - L.slide * .02 - L.str * .006, hy = h[1] + dy + L.sy * still - e * .26 + ly, hz = h[2] + L.kz + e * .05;
      L.gun.rotation.set(L.kr * (1 - a * .6) + e * -.9 + rx + L.sy * 1.4 * still + L.land * .1 * still + F[3] * li, lerp(.035, 0, a) + L.sx * 1.6 * still + ry + F[4] * li, L.roll + L.slide * lerp(.32, .11, a) + rz - L.str * .05 * still + F[5] * li);
      // aiming: hang the gun from its sight, so rolling into a slide turns it around the reticle instead of swinging it away
      sv.set(0, G.sight, G.dotz || 0).applyEuler(L.gun.rotation); L.gun.position.set(lerp(hx + F[0], bx * .35 + L.sx * .05 - sv.x, a), lerp(hy + F[1], dy * .35 + L.sy * .05 - e * .26 + ly - sv.y, a), lerp(hz + F[2], (G.dotz || 0) - .25 + L.kz + e * .05 - sv.z, a));
      const X = L.ch('x', 1, 0, true)[0], U = L.ch('u', 1)[0], Mo = L.ch('m', 3), Bo = L.ch('bo', 1)[0], Lh = L.ch('l', 3), Rc = L.ch('rc', 2); if (!L.spun && !(L.anim && L.anim.rc)) { const u = L.last.rc ? smooth(L.blend) : 1; Rc[0] = lerp(L.last.rc?.[0] ?? .42, .42, u); Rc[1] = lerp(L.last.rc?.[1] ?? .97, .97, u); } L.gx.rotation.x = X; L.gx.position.y = (L.one ? -.006 : -.03) + U; L.tickTurns(X, L.pk, dt, .9); L.pk = X; { const H = L.hr.F, sp = L.one || U > .01 ? clamp(Math.abs(X - (L.px ?? X)) / dt / 14, 0, 1) : 0, loose = 1 - Math.min(1, Rc[1]); L.px = X; H.set(Rc[0], Rc[1]); if (Rc[1] > .9) { const calm = L.inspecting ? 1 : 0; L.trig = damp(L.trig || 0, L.flashT > -.06 && L.pump < .5 ? 1 : 0, 30, dt); H.add(0, calm * -.3 + L.trig * .26 + (calm ? .04 * Math.sin(L.time * 2.1) : 0)); if (calm) { H.wave(L.time * 1.7, .05, .8); H.add(4, -.18 * clamp(Math.abs(F[5]) * 1.4, 0, 1)); } } else { H.add(0, .1 * Math.sin(X) * sp); H.wave(X * .5, .2 * sp * loose, .8); } }
      L.pump = Math.min(1, L.pump + dt * (L.id === 'pistol' ? 9 : L.id === 'lever' ? 2.3 : L.id === 'rev' ? 4.5 : L.G.auto || L.G.burst ? 3.2 : 2.1)); const pump = L.id === 'shotgun' ? Math.sin(clamp((L.pump - .3) / .6, 0, 1) * PI) * .07 + Bo * .07 : L.id === 'pistol' ? (L.pump < 1 ? Math.sin(L.pump * PI) * .03 : 0) + Bo * .032 : 0;
      const slideMag = L.id === 'shotgun' || L.id === 'pistol' || L.id === 'rev'; mx += Mo[0]; my += Mo[1]; mz = Mo[2]; L.mag.position.set(slideMag ? 0 : mx, slideMag ? 0 : my, slideMag ? pump + (L.id === 'shotgun' && rl >= 0 ? Math.sin(rl * PI * 4) ** 2 * .05 : 0) : mz);
      const rm = rl >= 0 ? 1 : 0, hl = L.hl.g, l = G.left, rx0 = rm * mx, ry0 = rm * my; if (L.one) { hl.position.set(l[0] + rx0, l[1] - .008 + ry0, l[2]); hl.rotation.set(-.3, .5, .12); L.hl.curl(.72, .75, .3); if (rl < 0) L.hl.F.wave(L.time * 1.3, .03); } else { const wide = G.wide ?? (L.id === 'ar' || L.id === 'sniper' ? .012 : .006); hl.position.set(l[0] + rx0 * 1.2, l[1] - wide + ry0 * .9, l[2] + L.mag.position.z * (L.id === 'shotgun' ? 1 : 0) + (rl >= 0 && !slideMag ? smooth(rl / .15) * (1 - smooth((rl - .72) / .15)) * .2 : 0)); hl.rotation.set(0, 0, 0); hl.quaternion.setFromRotationMatrix(LM); const away = clamp(Math.hypot(...Lh) * 6, 0, 1); L.hl.curl(lerp(.62, .4, away), lerp(.62, .45, away), .35); } hl.position.x += Lh[0]; hl.position.y += Lh[1]; hl.position.z += Lh[2];
      { const H = L.hl.F, d = Math.hypot(...Lh), A = L.anim, free = A ? !A.m && !A.work : !!L.spun; if (rl >= 0) { const grab = smooth((rl - .1) / .08), hold = grab * (1 - smooth((rl - .66) / .05)), reach = smooth(rl / .06) * (1 - smooth((rl - .86) / .1)); H.set(lerp(lerp(.62, .1, reach), .66, hold), lerp(lerp(.62, .12, reach), .74, hold), lerp(lerp(.35, .1, reach), .7, hold)); }
        else if (d > .01 && free) { // let go of the gun: the hand drops to a loose rest of its own instead of riding round with it
          const w = smooth(d / .17); L.gun.updateMatrix(); hm.copy(L.gun.matrix).invert(); ho.set(-.15 + Math.sin(L.time * 1.7) * .006, -.285 + Math.sin(L.time * 2.3) * .006, -.37).applyMatrix4(hm); hl.position.lerp(ho, w); hq.setFromRotationMatrix(hm).multiply(REST); hl.quaternion.slerp(hq, w); H.set(lerp(.62, .22, w), lerp(.62, .3, w), .3); H.wave(L.time * 2.4, .07 * w, .7); }
        else if (d > .01) { const g = Math.min(1, d * 6), open = clamp(Math.abs(Lh[2] - (L.lz ?? Lh[2])) / dt * .5, 0, 1); H.set(lerp(.62, .7 - open * .5, g), lerp(.62, .78 - open * .5, g), lerp(.35, .7 - open * .5, g)); }
        else if (L.inspecting) { const roll = clamp(F[5], -.7, .7); hq.setFromAxisAngle(ZA, -roll * .42); hl.quaternion.premultiply(hq); H.add(0, -.2 * Math.abs(roll)); H.wave(L.time * 2.2 + F[5] * 3, .09, .75); H.add(4, -.25 * Math.max(0, roll)); }
        L.lz = Lh[2]; }
      L.flashT -= dt; L.flash.visible = L.flashT > 0; L.fl.intensity = L.flashT > 0 ? 1.9 : 0; L.gmat.tick(L.time); L.heat = damp(L.heat, 0, .55, dt); L.gmat.u.uH.value.set(L.mz[2], Math.max(0, L.heat - .3) * 1.4); const cy = L.pump, hp = Math.PI; if (L.act) {
        const o = L.ao, M = L.mag; o.p[0] = o.p[1] = o.p[2] = o.r[0] = o.r[1] = o.r[2] = 0; o.s = 1; o.hide = false; L.act(o, cy, Bo, L.time, rl, st.ammo ?? 1, Math.min(1, L.heat * 2)); L.bolt.position.set(...o.p); L.bolt.rotation.set(...o.r); L.bolt.scale.set(1, 1, o.s); if (L.id === 'bow') M.visible = !o.hide;
        if (L.id === 'rev') { const want = L.shots * hp / 3; L.cyl = damp(L.cyl, want, 22, dt); const w = rl >= 0 ? smooth(rl / .16) * (1 - smooth((rl - .8) / .16)) : 0, sp = L.cyl + (rl >= 0 ? smooth((rl - .3) / .5) * hp * 6 : 0) + (Bo ? L.time * 14 * Bo : 0), c = Math.cos(sp), s = Math.sin(sp); M.rotation.z = sp; M.position.set(.036 * s - .034 * w, .036 * (1 - c) - .012 * w, 0); }
      } else if (L.id === 'sniper') { const u = clamp((cy - .12) / .8, 0, 1); L.bolt.rotation.z = 0; L.bolt.position.set(0, 0, Math.max(Bo, Math.sin(u * hp)) * .062); } else if (L.id !== 'pistol') L.bolt.position.set(0, 0, Math.max(Bo * .035, cy < .14 ? Math.sin(cy / .14 * hp) * .035 : L.id === 'shotgun' ? pump * .7 : 0)); const da = clamp(L.ads * 1.6 - .5, 0, 1); L.dot.material.uniforms.k.value = da; L.dot.visible = L.dot.on && da > 0;
      L.hr.aim(L.root, .3, -.5, .12, dt, F[0] * li, F[1] * li, F[2] * li); L.hl.aim(L.root, -.26, -.46, -.02, dt, F[0] * li, F[1] * li, F[2] * li);
    } else {
      const K = KNIVES[L.kid].rest, A = L.anim, P = L.knife, q = L.kn, t = L.at; const far = L.kind === 'flow' || L.kind === 'spin' || L.kind === 'out' ? 1 : A && (L.kind === 'inspect' || L.kind === 'flourish' || L.kind === 'draw') ? smooth(t / .18) * (1 - smooth((t - A.d + .4) / .4)) : 0; L.far = damp(L.far || 0, far * (L.kid === 'karambit' ? .06 : .015), 16, dt); const F = L.follow(P0, R1, dt);
      P.position.set(K.p[0] + F[0] + bx * 1.5 + L.sx * 1.1 - L.str * .008, K.p[1] + F[1] + dy * 1.3 + L.sy, K.p[2] + F[2] - L.far); P.rotation.set(K.r[0] + F[3] + L.sy * 1.8 + L.land * .2 + Math.cos(L.bob) * .03 * L.bobA, K.r[1] + F[4] + L.sx * 2, K.r[2] + F[5] + L.slide * .3 + Math.sin(L.bob) * .035 * L.bobA - L.str * .06);
      const k = L.ch('k', 1, 0, true)[0], a = L.ch('a', 1, 0, true)[0], b = L.ch('b', 1, 0, true)[0], to = L.ch('t', 1)[0], c = L.ch('c', 2, 1); q.spin.rotation.x = k; q.spin.position.y = KNIVES[L.kid].pivot[1] + to; if (q.A) q.A.rotation.x = a; if (q.B) q.B.rotation.x = b;
      const jump = (v, o) => o == null || Math.abs(v - o) > 2.5 ? 0 : (v - o) / dt; L.fk = damp(L.fk, jump(k, L.pk), 30, dt); L.fa = damp(L.fa, jump(a, L.pa), 30, dt); L.tickTurns(k, L.pk, dt); if (q.B && L.pa != null && L_INS[L.kind] && (a > 1.57) !== (L.pa > 1.57) | (a < -1.57) !== (L.pa < -1.57)) L.snd('click', .85 + Math.min(.6, Math.abs(L.fa) / 40), .9); L.pk = k; L.pa = a;
      const fan = (f, ang, w) => { const s = clamp(w * .055, -2.4, 2.4), u = f.material.uniforms; f.visible = Math.abs(s) > .3; u.a.value = ang; u.s.value = s; u.k.value = clamp((Math.abs(s) - .3) * .75, 0, .6) * (.4 + .6 * L.light); }; fan(L.fan[0], k, L.fk); L.fan[0].position.y = q.spin.position.y; if (q.A) fan(L.fan[1], a, L.fa); if (q.B) L.fan[0].visible &&= Math.abs(L.fa) < 6;
      { const H = L.hk.F, sp = clamp(Math.abs(L.fk) / 14, 0, 1), loose = 1 - c[1]; H.set(c[0], c[1], L.kid === 'karambit' ? c[1] * .9 : c[1]);
        if (L.kid === 'butterfly' && L_INS[L.kind]) { const o = .5 - .5 * Math.cos(a + b), s = Math.min(1, Math.abs(L.fa) / 5); if (s > .05 || o > .1) { for (let i = 1; i < 4; i++) H.add(i, (lerp(.96, -.02 + i * .04, Math.min(1, o * 1.7)) - c[1]) * smooth(Math.max(s, o * 2))); H.add(0, .16 * Math.sin(a) * s); H.add(4, .22 * Math.sin(a * .5 + 1) * s); } }
        else if (sp > .02 && c[1] < .95) { if (L.kid === 'karambit') { H.add(0, .1 * Math.sin(k) * sp); H.wave(k * .5, .16 * sp * loose, .7); } else H.wave(k, .34 * sp * loose, 1.05); }
        if (L.kind && !A && L.kind !== 'out') H.wave(L.time * 3.1, .05, .6); if (!L.kind) { const n = L.time * .9; H.wave(n, .035 * smooth(Math.sin(n * .37) * 2), .9); if (Math.abs(st.speed) > 4) H.wave(L.bob, .03, .5); }
      } L.hk.aim(L.root, .32, -.52, .12, dt, F[0], F[1], F[2]);
    }
  }
}
// small circles of the wrist that look like they are what keeps the thing turning
const drive = (o, f, k) => { const s = Math.sin(f), c = Math.cos(f); o.p[0] += c * .011 * k; o.p[1] += s * .014 * k; o.r[0] += c * .15 * k; o.r[2] += s * .16 * k; };
const hm = new THREE.Matrix4(), ho = new V3(), hq = new THREE.Quaternion(), ZA = new V3(0, 0, 1), REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(.35, .25, -.9));
const NOFLIP = { sniper: 1, shotgun: 1, lmg: 1, bow: 1 };
const L_INS = { inspect: 1, flow: 1, spin: 1, out: 1 }, sv = new V3();
function laserBeam() { const g = new THREE.PlaneGeometry(.0022, 2.6); g.rotateX(-PI / 2); g.translate(0, 0, -1.3); const h = g.clone(); h.rotateZ(PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'varying float d;void main(){d=-position.z/2.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float d;void main(){gl_FragColor=vec4(vec3(2.6,.12,.05)*(.5*(1.-d)*(1.-d)+3.*exp(-d*90.)),1.);}' }), o = new THREE.Group(); for (const q of [g, h]) { const e = new THREE.Mesh(q, m); e.frustumCulled = false; o.add(e); } o.visible = false; return o; }
// a quarter-turn-style fan: x is how far back along the sweep, y runs from hilt to tip
function fanGeo(y, z) { const g = new THREE.PlaneGeometry(1, 1, 28, 1), p = g.attributes.position, tip = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + .5, p.getY(i) + .5, 0); tip[i * 2] = y; tip[i * 2 + 1] = z; } g.setAttribute('tip', new THREE.BufferAttribute(tip, 2)); return g; }
const LM = new THREE.Matrix4().makeBasis(new V3(0, 1, 0), new V3(0, 0, -1), new V3(-1, 0, 0));
