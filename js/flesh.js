// Soft shapes: bodies, gloves and anything organic. A shape is a distance function; it is turned into one seamless
// mesh, shaded by how enclosed each point is, and bound to several bones at once so joints bend instead of breaking.
import * as THREE from 'three';
import { toThree } from './geo.js';
const { abs, min, max, sqrt, sin, cos, ceil, exp, PI } = Math;
export const sat = (a, b, v) => { v = (v - a) / (b - a); return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
// tapered limb from a to b; sz squashes it front to back around cz
export const limb = (x, y, z, ax, ay, az, bx, by, bz, ra, rb, sz = 1, cz = 0) => { if (sz !== 1) { z = cz + (z - cz) / sz; } const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = max(0, min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1))), u = px - dx * t, v = py - dy * t, w = pz - dz * t; return (sqrt(u * u + v * v + w * w) - ra - (rb - ra) * t) * min(1, sz); };
export const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz, k = sqrt(u * u + v * v + w * w), g = sqrt(u * u / rx / rx + v * v / ry / ry + w * w / rz / rz) || 1 / min(rx, ry, rz); return k * (k - 1) / g; };
export const slab = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { const u = abs(x - cx) - hx + r, v = abs(y - cy) - hy + r, w = abs(z - cz) - hz + r, a = max(u, 0), b = max(v, 0), c = max(w, 0); return sqrt(a * a + b * b + c * c) + min(max(u, v, w), 0) - r; };

// distance function -> indexed mesh (surface nets, then every point is pulled exactly onto the surface)
export function solidify(f, lo, hi, h) {
  const n = [0, 1, 2].map(i => ceil((hi[i] - lo[i]) / h) + 2), [X, Y, Z] = n, XY = X * Y, V = new Float32Array(XY * Z).fill(1), K = 4, R = h * K * .87 * 1.35, at = (i, a) => lo[a] + i * h;
  for (let c = 0; c < Z; c += K) for (let b = 0; b < Y; b += K) for (let a = 0; a < X; a += K) {
    const d = f(at(a + 1.5, 0), at(b + 1.5, 1), at(c + 1.5, 2)); if (d > R) continue; const e = min(Z, c + K), q = min(Y, b + K), s = min(X, a + K), deep = d < -R;
    for (let k = c; k < e; k++) for (let j = b; j < q; j++) for (let i = a; i < s; i++) V[k * XY + j * X + i] = deep ? -1 : f(at(i, 0), at(j, 1), at(k, 2));
  }
  const id = new Int32Array(XY * Z).fill(-1), p = [], nr = [], ix = [], C = [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = h * .35;
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const o = k * XY + j * X + i; let m = 0; for (let q = 0; q < 8; q++) if (V[o + C[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, c = 0;
    for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const u = V[o + C[a]], w = V[o + C[b]], t = u / (u - w); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    x = at(i + x / c, 0); y = at(j + y / c, 1); z = at(k + z / c, 2); let gx = 0, gy = 1, gz = 0;
    for (let s = 0; s < 2; s++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l; if (s < 1) { const d = max(-h * .6, min(h * .6, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; } }
    id[o] = p.length / 3; p.push(x, y, z); nr.push(gx, gy, gz);
  }
  const D = [1, X, XY]; for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = k * XY + j * X + i, s = V[o] < 0; for (let a = 0; a < 3; a++) { if (V[o + D[a]] < 0 === s) continue; const u = D[(a + 1) % 3], v = D[(a + 2) % 3], A = id[o], B = id[o - u], Q = id[o - u - v], W = id[o - v]; if (A < 0 || B < 0 || Q < 0 || W < 0) continue; s ? ix.push(A, B, Q, A, Q, W) : ix.push(A, Q, B, A, W, Q); }
  }
  return { p, n: nr, ix };
}
const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), V3 = new THREE.Vector3(), col = new THREE.Color();
const I4 = new THREE.Matrix4();
/* Collects soft meshes and hard parts into one skinned geometry. `key` names a colour that an outfit or glove fills in later. */
export class Flesh {
  constructor() { this.p = []; this.n = []; this.b = []; this.w = []; this.ao = []; this.tone = []; this.run = []; this.ix = []; }
  open(o) { this.run.push({ s: this.p.length / 3, o }); }
  // weigh(x,y,z) -> [bone, weight, ...] up to 4; or a single bone number
  soft(g, o, weigh, xf = I4, flip = false) {
    this.open(o); const b0 = this.p.length / 3; N3.getNormalMatrix(xf);
    for (let i = 0; i < g.p.length; i += 3) {
      V3.set(g.p[i], g.p[i + 1], g.p[i + 2]).applyMatrix4(xf); const { x, y, z } = V3; this.p.push(x, y, z); V3.set(g.n[i], g.n[i + 1], g.n[i + 2]).applyMatrix3(N3).normalize(); this.n.push(V3.x, V3.y, V3.z); this.tone.push(o.tone ? o.tone(g.p[i], g.p[i + 1], g.p[i + 2], g.n[i], g.n[i + 1], g.n[i + 2]) : 1); this.ao.push(1);
      const W = typeof weigh === 'number' ? [weigh, 1] : weigh(x, y, z); let s = 0; for (let k = 1; k < W.length; k += 2) s += W[k]; for (let k = 0; k < 4; k++) { this.b.push(W[k * 2] ?? 0); this.w.push((W[k * 2 + 1] ?? 0) / s); }
    }
    for (let i = 0; i < g.ix.length; i += 3) flip ? this.ix.push(b0 + g.ix[i], b0 + g.ix[i + 2], b0 + g.ix[i + 1]) : this.ix.push(b0 + g.ix[i], b0 + g.ix[i + 1], b0 + g.ix[i + 2]); return this;
  }
  // three.js geometry fixed to one bone
  hard(g, o, bone, at = [0, 0, 0], rot = [0, 0, 0], s = 1, bind = I4) {
    if (g.p) g = toThree(g); M.compose(V3.set(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))); const m = M.clone().premultiply(bind), P = g.attributes.position.array, Q = g.attributes.normal.array;
    return this.soft({ p: P, n: Q, ix: g.index ? g.index.array : Array.from({ length: P.length / 3 }, (_, i) => i) }, o, bone, m);
  }
  // enclosed corners get darker: probe the finished shape a little way out from every point
  shade(f, R = [.012, .04], k = [.55, .5]) { for (let i = 0; i < this.ao.length; i++) { const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2], a = this.n[i * 3], b = this.n[i * 3 + 1], c = this.n[i * 3 + 2]; let s = 1; for (let j = 0; j < R.length; j++) s *= 1 - k[j] * max(0, min(1, 1 - f(x + a * R[j], y + b * R[j], z + c * R[j]) / R[j])); this.ao[i] = max(.18, s); } return this; }
  // shared shape, own colours
  build(paint) {
    if (!this.base) { const F = THREE.Float32BufferAttribute, g = this.base = new THREE.BufferGeometry(); g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.b, 4)); g.setAttribute('skinWeight', new F(this.w, 4)); g.setIndex(this.ix); }
    const n = this.p.length / 3, c = new Float32Array(n * 3), m = new Float32Array(n * 4); this.run.forEach((r, i) => { const e = this.run[i + 1]?.s ?? n, o = { rough: .8, metal: 0, camo: 0, wear: 0, ...r.o, ...paint[r.o.key] }; col.set(o.c); for (let v = r.s; v < e; v++) { const t = this.ao[v] * this.tone[v]; c[v * 3] = col.r * t; c[v * 3 + 1] = col.g * t; c[v * 3 + 2] = col.b * t; m[v * 4] = o.metal; m[v * 4 + 1] = o.rough; m[v * 4 + 2] = o.camo; m[v * 4 + 3] = o.wear; } });
    const g = new THREE.BufferGeometry(); for (const k in this.base.attributes) g.setAttribute(k, this.base.attributes[k]); g.setIndex(this.base.index); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('mr', new THREE.BufferAttribute(m, 4)); return g;
  }
}

/* ---------- the hand ----------
   Right hand: back towards +x, fingers along -z, thumb on +y. Bones: 0 palm, 1..12 fingers (three each, index first), 13 and 14 thumb, 15 forearm. */
export const FL = [[.034, .025, .021], [.037, .027, .022], [.034, .026, .021], [.028, .021, .018]], FY = [.0325, .011, -.011, -.0315], WRIST = [.037, 0, .066];
const FR = [[.0104, .0096, .0088, .0078], [.0107, .0099, .009, .008], [.0103, .0095, .0087, .0077], [.0092, .0085, .0078, .0069]], SPLAY = [.13, .035, -.05, -.15];
export function handBones() {
  const B = Array.from({ length: 16 }, () => new THREE.Bone()); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const q = B[1 + i * 3 + j]; q.rotation.order = 'YXZ'; j ? q.position.z = -FL[i][j - 1] : q.position.set(.034, FY[i], -.028); (j ? B[i * 3 + j] : B[0]).add(q); }
  B[13].position.set(.03, .036, .034); B[14].position.z = -.034; B[15].position.set(...WRIST); B[0].add(B[13], B[15]); B[13].add(B[14]); return B;
}
const lay = B => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B[1 + i * 3 + j].rotation.set(j ? 0 : SPLAY[i], j ? .06 : .02, 0); B[13].rotation.set(.62, .34, 0); B[14].rotation.set(0, .06, 0); B[15].rotation.set(0, 0, 0); B[0].updateMatrixWorld(true); return B; };
const mix = (a, b, t) => a + (b - a) * t;
export function curl(B, idx, rest, th = rest) { // 0 open .. 1 closed around a handle
  for (let i = 0; i < 4; i++) { const c = i ? rest : idx, q = 1 + i * 3; B[q].rotation.y = mix(.12, 1.12, c); B[q].rotation.x = SPLAY[i] * .7 * max(0, 1 - c * 1.3); B[q + 1].rotation.y = mix(.14, 1.52, c); B[q + 2].rotation.y = mix(.1, .95, c); }
  B[13].rotation.set(mix(.5, .12, th), mix(.35, 1.02, th), 0); B[14].rotation.y = mix(.1, .75, th);
}
// A living hand: every joint of every finger hangs on its own spring. Index leads and little finger trails, tips lag knuckles,
// and loose fingers swing with the movement of the hand while a tight grip stays tight.
const JW = [40, 32, 26], FW = [1, .93, .86, .79], LAX = [0, .05, .1, .16];
export class Fingers {
  constructor(B) { this.B = B; this.c = [.5, .5, .5, .5, .5]; this.x = new Float32Array(18); this.v = new Float32Array(18); this.t = new Float32Array(18); this.o = [0, 0, 0, 0, 0]; this.sw = this.sp = 0; this.on = false; }
  set(idx, rest, th = rest) { const c = this.c; c[0] = idx; c[1] = c[2] = c[3] = rest; c[4] = th; this.o.fill(0); }
  // fingers opening and closing one after another; phase is usually how far round the thing in the hand has turned
  wave(phase, amt, lag = .85) { for (let i = 0; i < 5; i++) this.o[i] += amt * sin(phase - (i === 4 ? -.9 : i * lag)); }
  add(i, d) { this.o[i] += d; }
  tick(dt) {
    const { B, c, o, x, v, t } = this; for (let i = 0; i < 4; i++) { let q = max(-.12, min(1.04, c[i] + o[i])); q += max(0, 1 - q) * LAX[i]; const s = this.sw * max(0, 1 - q * .85); t[i * 4] = mix(.12, 1.12, q) + s * .55; t[i * 4 + 1] = mix(.14, 1.52, q) + s * .9; t[i * 4 + 2] = mix(.1, .95, q) + s; t[i * 4 + 3] = SPLAY[i] * .7 * max(0, 1 - q * 1.3) + this.sp * max(0, 1 - q); }
    const h = max(0, min(1.04, c[4] + o[4])); t[16] = h; t[17] = h; if (!this.on) { this.on = true; x.set(t); v.fill(0); }
    const n = ceil(dt / .006), d = dt / n; for (let k = 0; k < n; k++) for (let i = 0; i < 18; i++) { const f = i >> 2, j = i & 3, w = i > 15 ? (i === 16 ? 32 : 25) : j === 3 ? 26 : JW[j] * FW[f]; v[i] += ((t[i] - x[i]) * w * w - 1.26 * w * v[i]) * d; x[i] += v[i] * d; }
    for (let i = 0; i < 4; i++) { const q = 1 + i * 3; B[q].rotation.y = min(1.2, x[i * 4]); B[q].rotation.x = x[i * 4 + 3]; B[q + 1].rotation.y = max(-.05, min(1.6, x[i * 4 + 1])); B[q + 2].rotation.y = max(-.08, min(1.05, x[i * 4 + 2])); }
    B[13].rotation.set(mix(.5, .12, x[16]), mix(.35, 1.02, x[16]), 0); B[14].rotation.y = mix(.1, .75, x[17]);
  }
}
function handShape() {
  const B = lay(handBones()), v = new THREE.Vector3(), W = (b, z) => { v.set(0, 0, z).applyMatrix4(B[b].matrixWorld); return [v.x, v.y, v.z]; };
  const J = FL.map((L, i) => [W(1 + i * 3, 0), W(2 + i * 3, 0), W(3 + i * 3, 0), W(3 + i * 3, -L[2] + .006)]), Th = [W(13, 0), W(14, 0), W(14, -.022)];
  // far from a part, the distance to its box is close enough and much cheaper
  const box = (P, r) => [0, 1, 2].flatMap(a => [min(...P.map(q => q[a])) - r, max(...P.map(q => q[a])) + r]), off = (b, x, y, z) => { const u = max(b[0] - x, x - b[1], 0), v = max(b[2] - y, y - b[3], 0), w = max(b[4] - z, z - b[5], 0); return u > .017 || v > .017 || w > .017 ? sqrt(u * u + v * v + w * w) : 0; };
  const FB = J.map(P => box(P, .013)), TB = box([[.027, .016, .047], ...Th], .017);
  const finger = (i, x, y, z) => { const q = off(FB[i], x, y, z); if (q) return q; const P = J[i], R = FR[i]; let d = 9; for (let j = 0; j < 3; j++) { const A = P[j], C = P[j + 1]; d = j ? smin(d, limb(x, y, z, ...A, ...C, R[j] - .0004, R[j + 1] - .0004), .004) : limb(x, y, z, ...A, ...C, R[0], R[1] - .0004); d = smin(d, limb(x, y, z, A[0] - .0022, A[1], A[2] - .009, C[0] - .0022, C[1], C[2] + .009, R[j + 1] - .0004, R[j + 1] - .0006), .003); } for (let j = 1; j < 3; j++) d = smin(d, limb(x, y, z, P[j][0] + .0012, P[j][1], P[j][2], P[j][0] + .0012, P[j][1], P[j][2] + .001, R[j] - .0002, R[j] - .0002), .003); return d; };
  const thumb = (x, y, z) => { const q = off(TB, x, y, z); if (q) return q; let d = limb(x, y, z, .027, .016, .047, ...Th[0], .0165, .0142); d = smin(d, limb(x, y, z, ...Th[0], ...Th[1], .0138, .0112), .008); d = smin(d, limb(x, y, z, ...Th[1], ...Th[2], .0112, .0092), .004); return d; };
  const palm = (x, y, z) => { let d = slab(x, y, z, .033, 0, .012, .0135, .038, .042, .0125); for (let i = 0; i < 4; i++) d = smin(d, limb(x, y, z, .0375, FY[i] * .72, .046, .0365, FY[i], -.026, .0125, .0116), .007); d = smin(d, limb(x, y, z, .025, -.026, .044, .0265, -.029, -.004, .0135, .0115), .01); d = smin(d, limb(x, y, z, .036, 0, .052, .037, 0, .1, .0275, .0285, 1), .018); return d; };
  const all = (x, y, z) => { let d = smin(palm(x, y, z), thumb(x, y, z), .013), f = 9; for (let i = 0; i < 4; i++) f = min(f, finger(i, x, y, z)); return smin(d, f, .007); };
  const inv = B.map(b => b.matrixWorld.clone().invert()), loc = (b, x, y, z) => v.set(x, y, z).applyMatrix4(inv[b]);
  const weigh = (x, y, z) => {
    const arm = sat(.056, .078, z), t = thumb(x, y, z), p = palm(x, y, z); let bi = 0, bf = 9; for (let i = 0; i < 4; i++) { const f = finger(i, x, y, z); if (f < bf) { bf = f; bi = i; } }
    if (t < bf && t < p + .004 && z < .05 || (t < bf && y > .042)) { const a = sat(.012, -.012, loc(13, x, y, z).z), b = sat(.006, -.006, loc(14, x, y, z).z); return [0, 1 - a, 13, a * (1 - b), 14, a * b]; }
    const q = 1 + bi * 3, a = sat(.007, -.008, loc(q, x, y, z).z), b = sat(.0065, -.0065, loc(q + 1, x, y, z).z), c = sat(.006, -.006, loc(q + 2, x, y, z).z); return arm > 0 ? [0, 1 - arm, 15, arm] : [0, 1 - a, q, a * (1 - b), q + 1, b * (1 - c), q + 2, c];
  };
  return { B, all, finger, weigh, J };
}
let shape; const kept = {};
// one mesh for the whole glove; h sets how fine it is
export function handMesh(h) {
  if (kept[h]) return kept[h]; const S = shape ||= handShape(), F = new Flesh(), fine = h < .003, { all, finger, weigh, J } = S;
  F.soft(solidify(all, [-.025, -.062, -.128], [.066, .1, .1], h), { key: 'g', rough: .86, tone: (x, y, z, nx) => 1 - .34 * sat(-.15, -.6, nx) }, weigh);
  // moulded guards follow the glove underneath
  const kn = (x, y, z) => limb(x, y, z, .046, FY[0], -.019, .046, FY[3], -.019, .0135, .0125), guard = (x, y, z) => smax(all(x, y, z) - .0034, kn(x, y, z) + .0036 * (.5 + .5 * cos(y / .0216 * 2 * PI)) ** 4, .0022);
  F.soft(solidify(guard, [.026, -.052, -.044], [.066, .056, .004], fine ? .0016 : h), { key: 'p' }, 0);
  if (fine) {
    for (let i = 0; i < 4; i++) { const A = J[i][0], C = J[i][1], my = (A[1] + C[1]) / 2, mz = (A[2] + C[2]) / 2 - .003, R = FR[i][0]; F.soft(solidify((x, y, z) => smax(finger(i, x, y, z) - .0022, egg(x, y, z, .034 + R, my, mz, .0075, R * .72, .0115), .0018), [.03, my - .014, mz - .016], [.056, my + .014, mz + .016], .0014), { key: 'p' }, 1 + i * 3); }
    // grippy patches on the palm and the inside of every finger joint
    F.soft(solidify((x, y, z) => smax(all(x, y, z) - .0015, slab(x, y, z, .01, -.004, .016, .0135, .031, .03, .012), .0016), [-.01, -.04, -.018], [.03, .032, .05], .0019), { key: 'q' }, weigh);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const A = J[i][j], C = J[i][j + 1], t = j === 2 ? .7 : .5, c = [0, 1, 2].map(k => mix(A[k], C[k], t)), R = FR[i][j], L = FL[i][j]; F.soft(solidify((x, y, z) => smax(finger(i, x, y, z) - .0013, egg(x, y, z, c[0] - R, c[1], c[2], .0095, R * .8, L * (j === 2 ? .5 : .38)), .0014), [c[0] - .022, c[1] - .013, c[2] - .017], [c[0] + .002, c[1] + .013, c[2] + .017], .0015), { key: 'q' }, 1 + i * 3 + j); }
    // back-of-hand panel, wrist strap and piping
    F.soft(solidify((x, y, z) => smax(all(x, y, z) - .0019, slab(x, y, z, .056, .001, .026, .012, .021, .0145, .006), .0018), [.036, -.026, .006], [.066, .028, .046], .0016), { key: 'k' }, 0);
    F.soft(solidify((x, y, z) => smax(all(x, y, z) - .0026, abs(z - .064) - .0072, .002), [0, -.036, .052], [.072, .036, .076], .0017), { key: 'k' }, weigh);
    F.hard(new THREE.BoxGeometry(.004, .017, .012), { key: 'p' }, 15, [WRIST[0] + .0298, 0, .064]); for (const y of [-.004, .004]) F.hard(new THREE.BoxGeometry(.001, .0016, .009), { key: 'g' }, 15, [WRIST[0] + .0318, y, .064]);
  }
  F.shade(all, [.004, .013], [.6, .5]); F.shape = S; return kept[h] = F;
}
// folds bunch where fabric is pushed up the arm, and run at a slant like real cloth
export function sleeve(r0, r1, len, seg = 44, n = 60) {
  const p = [], nr = [], ix = [], rid = (v, k) => (1 - abs(sin(v))) ** k, R = (t, a) => { const m = .5 + .5 * sin(a + t * 10 + .8), q = .5 + .5 * sin(a * 2 - t * 15 + 2.2), e = exp(-t * 7); return mix(r0, r1, t) + (t < .012 ? -.004 * (1 - t / .012) : 0) - .0088 * m * rid(t * 15 + 1.1 * sin(a + .6) + .7 * sin(a * 2 + t * 9), 2.6) * (.65 + .7 * e) - .006 * q * rid(t * 24 - 1.4 * sin(a - .9) + .5 * sin(a * 3 + t * 13), 2.2) * (.6 + .7 * e) + .0022 * sin(t * 9 + 2 * sin(a + 1)) + .001 * sin(a * 3 + t * 21); }, P = (t, a) => [cos(a) * R(t, a) * .94, sin(a) * R(t, a), t * len];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= seg; j++) { const t = i / n, a = j / seg * 2 * PI, q = P(t, a), u = P(t + .003, a), v = P(t, a + .02), A = u.map((e, k) => e - q[k]), B = v.map((e, k) => e - q[k]), c = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]], l = Math.hypot(...c) || 1; p.push(...q); nr.push(c[0] / l, c[1] / l, c[2] / l); }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return { p, n: nr, ix };
}
// a hand frozen in a grip, for bodies seen from outside
export function posedHand(h, idx, rest) {
  const F = handMesh(h), S = F.shape, B = handBones(); curl(B, idx, rest, rest); B[0].updateMatrixWorld(true); const inv = S.B.map(b => b.matrixWorld.clone().invert()), X = B.map((b, i) => b.matrixWorld.clone().multiply(inv[i])), out = [], q = new THREE.Vector3(), r = new THREE.Vector3(), m = new THREE.Matrix3();
  F.run.forEach((u, k) => { const e = F.run[k + 1]?.s ?? F.p.length / 3, g = { p: [], n: [], ix: [], ao: [], o: u.o }; for (let i = u.s; i < e; i++) { const P = [0, 0, 0], N = [0, 0, 0]; for (let j = 0; j < 4; j++) { const w = F.w[i * 4 + j]; if (!w) continue; const x = X[F.b[i * 4 + j]]; q.set(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]).applyMatrix4(x); r.set(F.n[i * 3], F.n[i * 3 + 1], F.n[i * 3 + 2]).applyMatrix3(m.setFromMatrix4(x)); P[0] += q.x * w; P[1] += q.y * w; P[2] += q.z * w; N[0] += r.x * w; N[1] += r.y * w; N[2] += r.z * w; } g.p.push(P[0] - WRIST[0], P[1] - WRIST[1], P[2] - WRIST[2]); g.n.push(...N); g.ao.push(F.ao[i]); } for (const i of F.ix) if (i >= u.s && i < e) g.ix.push(i - u.s); out.push(g); }); return out;
}
