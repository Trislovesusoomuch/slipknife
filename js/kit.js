// The map kit: surfaces, building blocks and plants that every map is put together from. No textures here, so the
// light bake can run the same code outside the browser.
import * as THREE from 'three';
import { Solids, seeded, lerp } from './core.js';
import { Batch, rbox, cube, lathe, dome, ball, arch, panel, hoop, vault, cove } from './geo.js';
const PI = Math.PI;
export const SUNV = [-.522, .7417, .4212];
// tile size in metres, brightness gain, bump, roughness shift, metal, brightness of the photo, what shows through where it is worn
export const LAYERS = {
  plaster: [3, 2.04, 1.1, .18, 0, [.49, .49, .49], 'peel'], peel: [1.6, 2.2, 1.2, .15, 0, [.45, .45, .45]], smooth: [2, 2.04, .8, .0, 0, [.49, .49, .49]], cobble: [2, 1.35, 1.3, .1, 0, [.264, .241, .202]], pave: [2.4, 1.4, 1.1, 0, 0, [.286, .262, .223]],
  conc: [3, 1.7, 1, .12, 0, [.182, .153, .104]], board: [3, 1.6, 1, 0, 0, [.204, .194, .175]], asph: [3.6, 1.25, 1.2, .08, 0, [.094, .093, .083]], ashlar: [2.6, 1.12, 1.2, .2, 0, [.457, .38, .289]], brick: [1.35, 1.7, 1.2, .15, 0, [.136, .086, .071]],
  cont: [2, 2.1, 1.5, -.12, .15, [.452, .452, .452], 'rust'], corr: [2.7, 2.1, 1.4, 0, .35, [.463, .463, .463], 'rust'], paint: [2.5, 2, .8, .08, 0, [.499, .499, .499]], rust: [1.6, 1, 1, .12, .1, [.36, .251, .118]],
  wood: [1.8, 2.3, 1.2, .05, 0, [.118, .073, .044]], roof: [2.5, 1.2, 1.3, 0, 0, [.281, .078, .024]], sand: [6, 1.15, 1, 0, 0, [.22, .169, .106]], cloth: [.6, 2.2, .7, .15, 0, [.438, .438, .438]], plate: [1, 2.4, 1.2, 0, .55, [.046, .032, .012]], rubble: [1.9, 1.35, 1.4, .1, 0, [.234, .169, .105]],
};
export const mt = (l, c = 0xffffff) => ({ l, c });
export const M = {
  WHITE: mt('plaster', 0xe9e1d2), CREAM: mt('plaster', 0xd6bd93), BLUE: mt('smooth', 0x2a62ab), DEEP: mt('paint', 0x1b4478), TERRA: mt('smooth', 0xb4633f), PAVE: mt('pave'), WOOD: mt('wood'), WOOD2: mt('wood', 0xffe9cc), PINK: 0xd22a63, OCHRE: mt('smooth', 0xcf9440), AQUA: mt('smooth', 0x3d8f97),
  GLASS: mt('paint', 0x16232c), SOIL: mt('sand', 0x9a7a5c), BARK: mt('wood', 0xd9cbb8), IRON: mt('paint', 0x23272c), MARBLE: mt('smooth', 0xe9e5dc), LAMP: { l: 'smooth', c: new THREE.Color(5, 3.6, 2) },
};
const tone = new THREE.Color();
export const shade = m => { const q = m.l ? m : mt('smooth', m), L = LAYERS[q.l]; tone.set(q.c); return [tone.r * L[1] * L[5][0], tone.g * L[1] * L[5][1], tone.b * L[1] * L[5][2]].map(v => Math.min(.85, v)); };
export function makeKit(seed = 42) {
  const { WHITE, CREAM, BLUE, DEEP, TERRA, PAVE, WOOD, WOOD2, PINK, OCHRE, AQUA, GLASS, SOIL, BARK, IRON, MARBLE, LAMP } = M, S = new Solids(), B = new Batch(), plaster = B, stone = B, leaves = [], blobs = [], pads = [], lights = [], R = seeded(seed);
  const paint = (s, c) => { s.al = shade(c); return s; };
  // block: drawn and solid
  const block = (x, y, z, w, h, d, c = WHITE, o = {}) => { const hi = o.top ?? 0, r = Math.min(o.r ?? .035, .05); B.add(rbox(w, h + .08 + hi, d, r, o.step ?? 1, 1), x, y + (h - .08 + hi) / 2, z, o.yaw || 0, c); if (o.solid !== false) paint(S.box(x, y, z, w, h, d, o.yaw || 0), c); };
  const deco = (g, x, y, z, yaw, c, bake = true) => B.add(g, x, y, z, yaw, c, bake);
  const cyl = (x, y, z, r, h, c = WHITE, o = {}) => {
    const b = Math.min(.035, r * .3), pr = [[r, 0]]; const n = Math.max(1, Math.round(h / 1.2)); for (let i = 1; i <= n; i++) pr.push([r, (h - b) * i / n]);
    pr.push([r - b, h]); const m = Math.max(1, Math.round(r / 1.1)); for (let i = 1; i <= m; i++) pr.push([Math.max(1e-3, (r - b) * (1 - i / m)), h]);
    B.add(lathe(pr, o.seg || (r > 3 ? 48 : 22)), x, y, z, 0, c); paint(S.cyl(x, y, z, r, h), c);
  };
  const clip = (x, y, z, w, h, d) => S.box(x, y, z, w, h, d, 0, { clip: true });
  // climbs along yaw from (x,y,z). Steps are drawn, but feet and bullets meet a smooth ramp.
  const stairs = (x, y, z, yaw, w, run, rise, c = WHITE) => {
    const n = Math.max(2, Math.round(rise / .25)), s = Math.sin(yaw), k = Math.cos(yaw);
    for (let i = 0; i < n; i++) { const L = run / n, d = (i + .5) * L; plaster.add(rbox(w, rise * (i + 1) / n, L + .03, .02, 1.2, 1), x + s * d, y + rise * (i + 1) / n / 2, z + k * d, yaw, c); }
    S.slope(x, y, z, yaw, w, run, rise); for (let i = 1; i < 6; i++) { const d = run * (i + .5) / 6; S.box(x + s * d, y, z + k * d, w, rise * i / 6 - .06, run / 6, yaw); }
  };
  const slideRamp = (x, y, z, yaw, w, run, rise) => {
    const p = S.slope(x, y, z, yaw, w, run, rise), s = Math.sin(yaw), k = Math.cos(yaw), L = Math.hypot(run, rise);
    stone.add(rbox(w, .5, L, .05, 1.1), p.x, p.y, p.z, 0, PAVE, true, p);
    for (let i = 1; i < 6; i++) { const d = run * (i + .5) / 6; S.box(x + s * d, y, z + k * d, w - .1, rise * i / 6 - .06, run / 6, yaw); deco(rbox(w - .1, rise * i / 6, run / 6, .02), x + s * d, y + rise * i / 12 - .05, z + k * d, yaw, WHITE); }
  };
  const archWall = (x, y, z, yaw, w, top, d, c = WHITE) => { // opening only; pillars are separate
    deco(arch(w, top, d), x, y, z, yaw, c); const Rr = w / 2; S.box(x, y + Rr, z, w, top - Rr, d, yaw);
    for (const s of [-1, 1]) { const o = s * Rr * .87; S.box(x + Math.cos(yaw) * o, y + Rr * .5, z - Math.sin(yaw) * o, Rr * .26, top - Rr * .5, d, yaw); }
  };
  const blueDome = (x, y, z, r, sq = .92) => { deco(dome(r, sq, 40, 12), x, y, z, 0, BLUE); S.sph(x, y - r * (1 - sq) * .5, z, r, y); deco(ball(r * .07, 10, 6), x, y + r * sq + .1, z, 0, WHITE, false); deco(rbox(.07, .8, .07, .02), x, y + r * sq + .55, z, 0, WHITE, false); deco(rbox(.42, .07, .07, .02), x, y + r * sq + .65, z, 0, WHITE, false); };
  const window_ = (x, y, z, yaw, c = BLUE) => { const s = Math.sin(yaw), k = Math.cos(yaw), P = (g, a, b, o, q) => deco(g, x + k * a + s * o, y + b, z - s * a + k * o, yaw, q); P(panel(1, 1.72, .1), 0, .16, .02, GLASS); P(hoop(.56, .075), 0, .52, .06, WHITE); for (const q of [-1, 1]) P(cube(.13, 1.26, .13), q * .56, -.1, .06, WHITE); P(cube(.05, 1.6, .05), 0, .12, .075, WHITE); P(cube(.94, .05, .05), 0, .42, .075, WHITE); P(cube(1.42, .13, .34), 0, -.8, .1, WHITE); for (const q of [-1, 1]) P(cube(.5, 1.3, .08), q * .9, -.08, .06, c); for (const q of [-.45, 0, .45]) for (const h of [-1, 1]) P(cube(.4, .05, .11), h * .9, q - .08, .07, DEEP); };
  const door = (x, z, yaw, c = BLUE) => { deco(panel(1.36, 2.6, .16), x, 1.3, z, yaw, c); deco(hoop(.76, .1), x, 1.92, z, yaw, WHITE); for (const q of [-1, 1]) deco(rbox(.2, 1.95, .2, .08, 2, 2), x + Math.cos(yaw) * q * .76, .97, z - Math.sin(yaw) * q * .76, yaw, WHITE); deco(ball(.05, 10, 6), x + Math.cos(yaw) * .4 + Math.sin(yaw) * .12, 1.1, z - Math.sin(yaw) * .4 + Math.cos(yaw) * .12, 0, OCHRE); };
  const leafBall = (x, y, z, r, c, n = 190) => { if (n > 50) blobs.push([x, y, z, r * .85]); for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * 6.283185307, q = Math.sqrt(1 - u * u), rr = r * (.55 + .45 * Math.cbrt(R())), d = [q * Math.cos(a), u, q * Math.sin(a)]; leaves.push([x + d[0] * rr, y + d[1] * rr * .8, z + d[2] * rr, ...d, c, .22 + R() * .16, R()]); } };
  const tree = (x, z, c) => {
    cyl(x, 0, z, 1.55, .8, WHITE); plaster.add(lathe([[1.3, 0], [1e-3, .04]], 20), x, .8, z, 0, SOIL);
    deco(lathe([[.24, 0], [.16, .7], [.13, 1.5], [.17, 2.3]], 9, true), x, .8, z, 0, BARK); S.cyl(x, .8, z, .17, 2.4);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + x; leafBall(x + Math.cos(a) * .95, 3.35 + (i % 3) * .42, z + Math.sin(a) * .95, .95, c); } leafBall(x, 4.3, z, 1, c);
  };
  const pot = (x, y, z, s, c, flower) => { deco(lathe([[.22, 0], [.36, .18], [.42, .45], [.34, .72], [.26, .82], [.33, .92], [.28, .92], [.22, .8]].map(p => [p[0] * s, p[1] * s]), 18, true), x, y, z, 0, c); S.cyl(x, y, z, .38 * s, .9 * s); if (flower) leafBall(x, y + 1.15 * s, z, .5 * s, flower, 90); };
  const creeper = (x, y, z, dx, dz, n, c = PINK) => { for (let i = 0; i < n; i++) leafBall(x + dx * i * .7, y + Math.sin(i * 1.9) * .22, z + dz * i * .7, .55, c, 110); };

  const tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); const N = n.map(q => q / l), M = N.map(q => -q); return { p: [...a, ...b, ...c, ...a, ...b, ...c], n: [...N, ...N, ...N, ...M, ...M, ...M], ix: [0, 1, 2, 3, 5, 4] }; };
  const barrel = (x, z, s = 1) => { deco(lathe([[.3, 0], [.37, .22], [.4, .48], [.37, .74], [.3, .96], [.27, .96], [.26, .92], [1e-3, .92]].map(p => [p[0] * s, p[1] * s]), 20, true), x, 0, z, 0, WOOD); for (const [h, r] of [[.14, .352], [.34, .394], [.62, .394], [.82, .352]]) deco(lathe([[r * s, 0], [(r + .012) * s, .01], [(r + .012) * s, .05], [r * s, .06]], 20), x, h * s, z, 0, IRON); S.cyl(x, 0, z, .39 * s, .96 * s); };
  const crate = (x, z, s, yaw) => { block(x, 0, z, s, s, s, WOOD2, { yaw, r: .03 }); const c = Math.cos(yaw), n = Math.sin(yaw); for (const u of [-1, 1]) for (const v of [-1, 1]) deco(rbox(.09, s + .03, .09, .015), x + c * u * s * .48 + n * v * s * .48, s / 2, z - n * u * s * .48 + c * v * s * .48, yaw, WOOD); for (const h of [.06, s - .05]) deco(rbox(s + .05, .1, s + .05, .015), x, h, z, yaw, WOOD); };
  const lamp = (x, z, y0 = 0) => { deco(lathe([[.17, 0], [.16, .12], [.07, .2], [.05, .5], [.045, 2.7], [.09, 2.76], [.05, 2.84]], 14, true), x, y0, z, 0, IRON); S.cyl(x, y0, z, .09, 2.8); plaster.add(ball(.17, 16, 10), x, y0 + 2.99, z, 0, LAMP, false); deco(lathe([[.19, 0], [.1, .1], [1e-3, .16]], 14, true), x, y0 + 3.1, z, 0, IRON); };
  const awning = (x, y, z, yaw, w, c) => { const s = Math.sin(yaw), k = Math.cos(yaw), n = Math.round(w / .4), a = .5, b = { X: [k, 0, -s], Y: [s * Math.sin(a), Math.cos(a), k * Math.sin(a)], Z: [s * Math.cos(a), -Math.sin(a), k * Math.cos(a)] }; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * w / n; plaster.add(rbox(w / n, .05, 1.5, .01), x + k * o + s * .68, y - .3, z - s * o + k * .68, 0, i & 1 ? 0xffffff : c, true, b); plaster.add(rbox(w / n, .26, .03, .008), x + k * o + s * 1.34, y - .8, z - s * o + k * 1.34, yaw, i & 1 ? 0xffffff : c, true); } };
  const string = (a, b, sag, kind) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L / (kind ? .75 : 1.1)), at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)], yaw = Math.atan2(b[0] - a[0], b[2] - a[2]) + PI / 2; for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), Z = [0, 1, 2].map(j => (q[j] - p[j]) / d), X = [Math.cos(yaw - PI / 2), 0, -Math.sin(yaw - PI / 2)]; plaster.add(rbox(.016, .016, d, .004, 9), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, IRON, false, { X, Y: [0, 1, 0], Z }); const m = at((i + .5) / n); kind ? plaster.add(tri([-.2, 0, 0], [.2, 0, 0], [0, -.42, 0]), ...m, yaw, [0xe2543a, 0xffffff, 0x2f7fe0, 0xf0a830][i % 4], false) : plaster.add(ball(.06, 8, 6), m[0], m[1] - .08, m[2], 0, LAMP, false); } };
  // straight wall from (ax,az) to (bx,bz) with openings [distance along, width, height, arched, sill height]
  const wall = (ax, az, bx, bz, y, h, t, c, holes = []) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, yaw = Math.atan2(-uz, ux); let p = 0; const seg = (a, b, y0, hh) => { if (b - a > .02 && hh > .02) block(ax + ux * (a + b) / 2, y0, az + uz * (a + b) / 2, b - a, hh, t, c, { yaw }); };
    for (const [at, w, H, arc, sill] of holes.slice().sort((a, b) => a[0] - b[0])) { seg(p, at - w / 2, y, h); if (sill) seg(at - w / 2, at + w / 2, y, sill); if (arc) archWall(ax + ux * at, y + H - w / 2, az + uz * at, yaw, w, h - H + w / 2, t, c); else seg(at - w / 2, at + w / 2, y + H, h - H); p = at + w / 2; } seg(p, L, y, h);
  };
  const beam = (a, b, t, c, solid) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), Z = d.map(v => v / l), m = Math.abs(Z[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let X = [m[1] * Z[2] - m[2] * Z[1], m[2] * Z[0] - m[0] * Z[2], m[0] * Z[1] - m[1] * Z[0]]; const q = Math.hypot(...X); X = X.map(v => v / q); const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]]; B.add(rbox(t, t, l, Math.min(.02, t * .2), 2), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0, c, true, { X, Y, Z }); if (solid) S.box((a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2, Math.abs(d[0]) + t, Math.abs(d[1]) + t, Math.abs(d[2]) + t); };
  // one pitched face of a roof: climbs along yaw from the eave
  const roof = (x, y, z, yaw, w, run, rise, c, th = .14) => { const p = paint(S.slope(x, y, z, yaw, w, run, rise, th), c); B.add(rbox(w, th, Math.hypot(run, rise), .02, 1.2), p.x, p.y, p.z, 0, c, true, p); };
  const gable = (x, y, z, w, d, rise, c, side, along) => { const o = .35; if (along) { roof(x, y - rise * o / (d / 2), z - d / 2 - o, 0, w + .5, d / 2 + o, rise * (1 + o / (d / 2)), c); roof(x, y - rise * o / (d / 2), z + d / 2 + o, PI, w + .5, d / 2 + o, rise * (1 + o / (d / 2)), c); for (const q of [-1, 1]) deco(tri([-d / 2, 0, 0], [d / 2, 0, 0], [0, rise, 0]), x + q * w / 2, y, z, PI / 2, side); deco(rbox(w + .5, .16, .26, .05), x, y + rise + .04, z, 0, c); } else { roof(x - w / 2 - o, y - rise * o / (w / 2), z, PI / 2, d + .5, w / 2 + o, rise * (1 + o / (w / 2)), c); roof(x + w / 2 + o, y - rise * o / (w / 2), z, -PI / 2, d + .5, w / 2 + o, rise * (1 + o / (w / 2)), c); for (const q of [-1, 1]) deco(tri([-w / 2, 0, 0], [w / 2, 0, 0], [0, rise, 0]), x, y, z + q * d / 2, 0, side); deco(rbox(.26, .16, d + .5, .05), x, y + rise + .04, z, 0, c); } };
  // shuttered town window, facing yaw
  const shutter = (x, y, z, yaw, c, w = .95, h = 1.35, open = .5) => { const s = Math.sin(yaw), q = Math.cos(yaw), P = (g, a, b, o, m, r = 0) => deco(g, x + q * a + s * o, y + b, z - s * a + q * o, yaw + r, m), ST = mt('ashlar'), WF = mt('paint', 0xd9d2c4);
    P(cube(w, h, .05), 0, 0, .0, GLASS); P(cube(w + .34, .16, .22), 0, -h / 2 - .08, .06, ST); P(cube(w + .3, .2, .14), 0, h / 2 + .1, .03, ST); for (const e of [-1, 1]) P(cube(.15, h, .14), e * (w / 2 + .075), 0, .03, ST); P(cube(.05, h, .05), 0, 0, .04, WF); for (const e of [-.17, .2]) P(cube(w, .04, .05), 0, e * h, .04, WF);
    for (const e of [-1, 1]) { const a = e * w * .74; P(cube(w * .48, h, .05), a + e * .16, 0, .13, c, e * -open * .3); for (let i = 0; i < 7; i++) P(cube(w * .38, .05, .03), a + e * .16, (i - 3) * h * .125, .17, c, e * -open * .3); } };
  // steel shipping container. o.open: both ends off so you can run through
  const box = (x, y, z, yaw, len, c, o = {}) => {
    const w = 2.44, h = 2.59, s = Math.sin(yaw), q = Math.cos(yaw), at = (a, b) => [x + q * a + s * b, z - s * a + q * b], P = (g, a, yy, b, m, r = 0) => { const [X, Z] = at(a, b); deco(g, X, y + yy, Z, yaw + r, m); }, F = mt('paint', new THREE.Color(c.c).multiplyScalar(.62).getHex()), FL = mt('wood', 0xa08a70);
    if (o.open) { for (const e of [-1, 1]) { const [X, Z] = at(e * (w / 2 - .05), 0); block(X, y + .1, Z, .08, h - .2, len - .1, c, { yaw }); } { const [X, Z] = at(0, 0); block(X, y + h - .12, Z, w, .12, len - .05, c, { yaw }); block(X, y - .02, Z, w - .1, .12, len - .05, FL, { yaw }); }
      if (o.doors !== false) for (const e of [-1, 1]) for (const f of [-1, 1]) { const g = f * (w / 2 + .56), r = f * e * .25; P(cube(1.15, h - .3, .06), g, h / 2, e * (len / 2 - .1), c, r); for (const u of [-.25, .25]) P(cube(.035, h - .3, .035), g + u, h / 2, e * (len / 2 - .1) + e * .05, IRON, r); const [X, Z] = at(g, e * (len / 2 - .1)); S.box(X, y + .1, Z, 1.15, h - .3, .08, yaw + r); }
    } else { block(x, y + .06, z, w - .06, h - .1, len - .06, c, { yaw, r: .01 }); for (const e of [-1, 1]) for (const u of [-.72, -.3, .3, .72]) { P(cube(.035, h - .35, .035), u, h / 2, e * (len / 2 + .015), IRON); P(cube(.13, .05, .06), u + .07, 1.1, e * (len / 2 + .03), IRON); } }
    for (const e of [-1, 1]) for (const f of [-1, 1]) { P(cube(.16, h, .16), f * (w / 2 - .06), h / 2, e * (len / 2 - .06), F); for (const g of [.08, h - .08]) P(cube(.2, .16, .22), f * (w / 2 - .08), g, e * (len / 2 - .08), IRON); }
    for (const f of [-1, 1]) for (const g of [.09, h - .07]) P(cube(.12, .14, len), f * (w / 2 - .03), g, 0, F); for (const e of [-1, 1]) { P(cube(w, .14, .12), 0, h - .07, e * (len / 2 - .03), F); if (!o.open) P(cube(w, .14, .12), 0, .09, e * (len / 2 - .03), F); }
  };
  // concrete roadside barrier
  const jersey = (x, z, yaw, L = 2.4, c = mt('conc')) => { const s = Math.sin(yaw), q = Math.cos(yaw); for (const [w, h, y] of [[.62, .2, 0], [.42, .28, .2], [.26, .5, .46]]) deco(rbox(L, h + .02, w, .03), x, y + h / 2, z, yaw, c); S.box(x, 0, z, L, .96, .45, yaw); };
  const pallet = (x, y, z, yaw, n = 1) => { const s = Math.sin(yaw), q = Math.cos(yaw), P = (g, a, yy, b) => deco(g, x + q * a + s * b, yy, z - s * a + q * b, yaw, WOOD2); for (let i = 0; i < n; i++) { const Y = y + i * .15; for (let k = 0; k < 6; k++) P(cube(1.2, .022, .13), 0, Y + .135, (k - 2.5) * .19); for (const a of [-.52, 0, .52]) P(cube(.1, .1, 1.05), a, Y + .07, 0); } S.box(x, y, z, 1.2, .15 * n, 1.08, yaw); };
  const drum = (x, z, c, y = 0) => { deco(lathe([[.29, 0], [.3, .02], [.3, .28], [.315, .3], [.3, .32], [.3, .58], [.315, .6], [.3, .62], [.3, .86], [.29, .88], [.27, .87], [1e-3, .87]], 22), x, y, z, 0, c); paint(S.cyl(x, y, z, .31, .88), c); };
  const tyre = (x, y, z) => { deco(lathe([[.2, .02], [.34, 0], [.42, .05], [.42, .19], [.34, .24], [.2, .22], [.2, .02]], 20, true), x, y, z, 0, mt('asph', 0x6a6a6a)); };
  const sandbags = (x, z, yaw, n = 4, rows = 3) => { const s = Math.sin(yaw), q = Math.cos(yaw); for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j & 1 ? 1 : 0); i++) { const a = (i - (n - (j & 1 ? 2 : 1)) / 2) * .62; deco(rbox(.64, .25, .38, .1, .2, 2), x + q * a, .12 + j * .21, z - s * a, yaw + (R() - .5) * .16, mt('cloth', 0xb9a27c)); } S.box(x, 0, z, n * .62, rows * .21 + .04, .4, yaw); };
  const pad = (x, z, v) => { B.add(lathe([[1.25, 0], [1.25, .08], [1.1, .12], [1e-3, .12]], 32), x, 0, z, 0, mt('plate')); B.add(lathe([[.98, .121], [.8, .135], [1e-3, .135]], 32), x, 0, z, 0, DEEP); pads.push({ x, y: 0, z, v, r: 1.15 }); };
  return { ...M, S, B, R, leaves, blobs, pads, lights, plaster, stone, paint, block, deco, cyl, clip, stairs, slideRamp, archWall, blueDome, window_, door, leafBall, tree, pot, creeper, pad, tri, barrel, crate, lamp, awning, string, wall, beam, roof, gable, shutter, box, jersey, pallet, drum, tyre, sandbags };
}
