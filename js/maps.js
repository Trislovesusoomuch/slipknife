// The maps. Each one is a function that places blocks, props and plants with the kit.
import { seeded, lerp } from './core.js';
import { rbox, lathe, dome, ball, arch, panel, hoop, vault, cove } from './geo.js';
import { mt } from './kit.js';
const PI = Math.PI;

/* ---------- Kalliste: the harbour town ---------- */
function isle(k) {
  const { WHITE, CREAM, BLUE, DEEP, TERRA, PAVE, WOOD, WOOD2, PINK, OCHRE, AQUA, GLASS, SOIL, BARK, IRON, MARBLE, LAMP, S, plaster, stone, leaves, pads, R, block, deco, cyl, clip, stairs, slideRamp, archWall, blueDome, window_, door, leafBall, tree, pot, creeper, pad, tri, barrel, crate, lamp, awning, string } = k;
  const pick3 = R => [mt('plaster', 0xe0bfa0), mt('plaster', 0xd9a890), mt('plaster', 0xe6d3a4)][R() * 3 | 0];
  // ground and quay
  stone.add(rbox(76, 9, 76, .25, 1), 0, -4.5, 0, 0, PAVE); S.box(0, -9, 0, 76, 9, 76);

  // centre: domed rotunda on a stepped drum
  cyl(0, 0, 0, 7.6, 1); stone.add(lathe([[7.3, 0], [7.3, .03], ...[6, 4.8, 3.6, 2.4, 1.2, 1e-3].map(q => [q, .03])], 48), 0, 1, 0);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2; stairs(-Math.sin(a) * 9.5, 0, -Math.cos(a) * 9.5, a, 4.4, 2.1, 1); }
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * PI / 4, x = Math.cos(a) * 5.9, z = Math.sin(a) * 5.9; S.cyl(x, 1, z, .4, 4.2);
    deco(lathe([[.56, 0], [.56, .16], [.44, .24], [.38, .34], [.36, 1.6], [.34, 3], [.33, 3.72], [.42, 3.82], [.54, 3.98], [.54, 4.2]], 20), x, 1, z, 0, WHITE);
  }
  plaster.add(lathe([[1e-3, 0], [2, 0], [4, 0], [5.2, 0], [6.6, 0], [6.7, .1], [6.7, .6], [6.9, .7], [6.9, .9], [6.2, .95], [1e-3, .95]].map(p => p).reverse().map(p => p).reverse(), 48), 0, 5.2, 0, 0, WHITE); S.cyl(0, 5.2, 0, 6.8, .95);
  blueDome(0, 6.1, 0, 6.1, .86);
  cyl(0, 1, 0, 1.5, .55, WHITE); cyl(0, 1.55, 0, .55, .75, WHITE); deco(lathe([[.3, 0], [1, .3], [1.15, .5], [1.05, .5], [.9, .36], [1e-3, .3]], 28, false), 0, 2.25, 0, 0, WHITE); S.cyl(0, 2.3, 0, 1.05, .45); deco(lathe([[.98, .43], [1e-3, .43]], 28), 0, 2.25, 0, 0, AQUA);

  // north terrace over an arcade, wrapping round to the west
  block(-9, 3.5, -28, 50, .5, 12, WHITE, { r: .06 }); stone.add(rbox(49.6, .06, 11.6, .02), -9, 4.02, -28, 0, PAVE);
  const px = [-33.2, -26.6, -20, -13.4, -6.8, -.2, 6.4, 13, 15.6];
  for (let i = 0; i < 8; i++) block(px[i], 0, -22.45, .9, 3.5, .9, WHITE);
  for (let i = 0; i < 7; i++) archWall((px[i] + px[i + 1]) / 2, .6, -22.45, 0, 5.7, 2.9, .8);
  for (const x of [-26.6, -13.4, -.2, 13]) block(x, 0, -28.2, 1, 3.5, 1, CREAM);
  for (const [a, b] of [[-15.8, -9], [-4, 4], [9, 15.8]]) block((a + b) / 2, 4, -22.25, b - a, .85, .4, WHITE);
  stairs(24.2, 0, -28, -PI / 2, 5, 8.2, 4); stairs(-19.8, 0, -13.6, PI, 4.6, 8.5, 4);
  block(20, 0, -31, 8.2, 3.4, 1, WHITE);
  // terrace cover
  block(-4, 4, -29.5, 3.4, 1.25, 1.2, CREAM); block(6, 4, -27, 1.2, 1.25, 3.4, CREAM); pot(-10, 4, -32.6, 1.3, TERRA, PINK); pot(12, 4, -32.8, 1.3, TERRA, PINK); pot(-20.5, 4, -32.4, 1.2, OCHRE, 0xffffff);
  block(-14, 4, -26, 1.2, 1.25, 2.6, WHITE);

  // west: two stepped terraces and a long slide ramp
  block(-31, 0, -5, 7, 4, 34, WHITE); stone.add(rbox(6.8, .06, 33.8, .02), -31, 4.02, -5, 0, PAVE);
  block(-24.5, 0, 0, 6, 2, 22, WHITE); stone.add(rbox(5.8, .06, 21.8, .02), -24.5, 2.02, 0, 0, PAVE);
  slideRamp(-14.4, 0, 0, -PI / 2, 5, 7.2, 2); stairs(-24.5, 0, 15.2, PI, 4, 4.3, 2); stairs(-24, 2, 6.5, -PI / 2, 4, 3.7, 2); slideRamp(-31, 0, 22.2, PI, 4.6, 10.3, 4);
  block(-27.8, 4, -8, .4, .85, 9, WHITE); block(-27.8, 4, 1.6, .4, .85, 4, WHITE); block(-21.8, 2, -7, .4, .85, 7.4, WHITE); block(-21.8, 2, 7.4, .4, .85, 6, WHITE);
  block(-32, 4, 1, 2, 1.3, 1.2, CREAM); block(-24.6, 2, -3.4, 1.2, 1.25, 2.6, CREAM); pot(-33, 4, -12, 1.3, TERRA, PINK); pot(-22.8, 2, 10, 1.1, TERRA, 0xffffff);

  // east: hollow house, roof reached by outside stairs
  const ex = 24, eh = 4;
  block(30.25, 0, 0, .5, eh, 17, WHITE);
  for (const [z, d] of [[-7.2, 2.6], [0, 3.4], [7.2, 2.6]]) block(18, 0, z, .6, eh, d, WHITE);
  for (const z of [-3.8, 3.8]) archWall(18, 1.1, z, PI / 2, 4.2, 2.9, .56);
  for (const z of [-8.25, 8.25]) { block(20.1, 0, z, 3.7, eh, .5, WHITE); block(28.1, 0, z, 4, eh, .5, WHITE); archWall(24.03, 1.1, z, 0, 4.2, 2.9, .46); }
  block(ex, eh, 0, 13.2, .5, 17.4, WHITE); stone.add(rbox(12.6, .06, 16.8, .02), ex, eh + .52, 0, 0, PAVE);
  block(18.05, eh + .5, -3, .4, .85, 11, WHITE); block(30.4, eh + .5, 0, .4, .85, 17.4, WHITE); block(24, eh + .5, -8.45, 12, .85, .4, WHITE);
  cyl(24, 0, 0, .6, eh, CREAM); block(27.6, 0, -2, 1.3, 1.25, 3, WOOD, { r: .05 }); block(21.6, 0, 0, 1.2, 1.2, 1.6, WOOD, { r: .05 });
  cyl(27.4, eh + .5, -5, 2.3, 1.1, WHITE); blueDome(27.4, eh + 1.55, -5, 2.1); block(22, eh + .5, 2, 2.8, 1.25, 1.1, CREAM);
  stairs(24.6, 0, 18, PI, 4, 9.35, 4.5); window_(17.66, 2.5, -7.2, -PI / 2); window_(17.66, 2.5, 7.2, -PI / 2);
  pot(17, 0, 0, 1.2, TERRA, PINK); creeper(17.55, 4.1, -8, 0, 1, 7);

  // windmill
  cyl(29.6, 0, -29.6, 3.3, 7, WHITE); deco(lathe([[3.7, 0], [3.5, .1], [1e-3, 2.8]], 36), 29.6, 7, -29.6, 0, TERRA); S.cyl(29.6, 7, -29.6, 2, 1.6); door(27.24, -27.2, -PI / 4);
  // south gate wall
  for (const x of [-9, -3, 3, 9]) block(x, 0, 16.5, 1.3, 4.6, 1, WHITE); for (const x of [-6, 0, 6]) archWall(x, 1.5, 16.5, 0, 4.7, 3.1, .86); block(0, 4.55, 16.5, 19.6, .28, 1.25, WHITE);
  creeper(-9.5, 4.95, 16.6, 1, 0, 8);
  // pergola on the harbour side, walkable roof
  for (const x of [-6, 0, 6]) for (const z of [23.5, 29.5]) cyl(x, 0, z, .32, 3.2, WHITE); block(0, 3.2, 26.5, 14, .35, 7.6, WOOD, { r: .06 }); for (let i = 0; i < 9; i++) deco(rbox(.22, .22, 8.6, .04), -6.4 + i * 1.6, 3.65, 26.5, 0, WOOD2); for (let i = 0; i < 9; i++) S.box(-6.4 + i * 1.6, 3.55, 26.5, .22, .2, 8.6);
  block(0, 0, 26.5, 3, 1.15, 1.2, CREAM); creeper(-7, 3.5, 22.8, 1, 0, 9);

  // trees, low walls and pots between the landmarks
  const olive = 0x7d9455; tree(12, 12.2, olive); tree(-12.5, 10.5, olive); tree(11.5, -13, olive); tree(-9.5, -14.5, PINK); tree(17, 25, PINK);
  block(-15.5, 0, 19, 5, 1.2, .8, WHITE); block(-13.4, 0, 21.2, .8, 1.2, 5, WHITE); block(14.6, 0, -4, .8, 1.25, 4.6, WHITE); block(1.5, 0, -16.2, 5.4, 1.2, .8, WHITE); block(-13.4, 0, -6.6, .8, 1.25, 3.6, WHITE); block(13, 0, 19.6, 5, 1.2, .8, WHITE); block(23, 0, -15, 4.6, 1.3, 1, WHITE); block(-9.6, 0, 29.5, 1, 1.25, 4, WHITE);
  for (const [x, z, s, c] of [[9.7, 16, 1.2, TERRA], [-10.6, 17, 1.2, TERRA], [16.4, -9, 1.1, OCHRE], [-17.6, 13.6, 1.1, TERRA], [12, 31, 1.3, TERRA], [-19, 30, 1.3, OCHRE], [16.8, -21, 1.2, TERRA], [-6.2, -21, 1.1, TERRA]]) pot(x, 0, z, s, c, s > 1.15 ? PINK : 0xf4a6c0);

  // corner houses and boundary
  block(29, 0, 29, 10, 5.5, 10, CREAM, { r: .05 }); blueDome(29.5, 5.5, 29.5, 3.6); window_(24, 2.6, 23.98, PI); window_(23.98, 2.6, 30.5, -PI / 2); door(27.6, 23.95, 0);
  block(-29.5, 0, 28.5, 9, 6.5, 11, WHITE, { r: .05 }); window_(-24.98, 3, 27, PI / 2); door(-25, 30.5, PI / 2); window_(-28, 3.6, 22.98, PI);
  for (const s of [-1, 1]) block(-29.5 + s * 1.2, 6.5, 25, .7, 3, .9, WHITE); archWall(-29.5, 8.1, 25, 0, 1.7, 1.9, .9); deco(lathe([[.42, 0], [.3, .2], [.24, .55], [1e-3, .7]], 16, true), -29.5, 8, 25, 0, OCHRE);
  block(35, 0, 0, 2, 7, 76, WHITE, { r: .05 }); block(-36, 0, 0, 3, 9, 76, WHITE, { r: .05 }); block(0, 0, -35.5, 76, 9, 3, WHITE, { r: .05 });
  // round towers, vaulted roofs and smoothed footings break up the long walls
  const Q = seeded(7), tower = (x, z, r, h, cap, c = WHITE) => { cyl(x, 0, z, r, h, c); deco(lathe([[r, 0], [r + .12, .06], [r + .15, .16], [r + .1, .26], [r, .3]], 28, true), x, h - .55, z, 0, WHITE); if (cap === 1) { deco(dome(r + .02, .95, 28, 9), x, h, z, 0, BLUE); deco(ball(.13, 10, 6), x, h + r * .95 + .08, z, 0, WHITE, false); } else if (cap === 2) deco(lathe([[r + .28, -.06], [r + .22, .04], [r * .5, r * .62], [1e-3, r * 1.05]], 28, true), x, h, z, 0, TERRA); else { deco(lathe([[r * .66, 0], [r * .66, .75], [r * .5, .95], [1e-3, 1.15]], 22), x, h, z, 0, CREAM); } };
  tower(-34.7, -14.5, 1.35, 10.2, 1); tower(-34.6, 4, 1.2, 9.9, 0, CREAM); tower(-34.7, 17, 1.25, 10.4, 2); tower(-23.7, -34.2, 1.4, 10.4, 2, CREAM); tower(-6.4, -34.3, 1.35, 10, 1); tower(10.2, -34.4, 1.2, 10.3, 0); tower(34.3, -4, 1.2, 8.4, 1, CREAM); tower(34.3, -21.5, 1.3, 8.6, 2); tower(34.3, 9.6, 1.1, 8.2, 0);
  const roof = (x, y, z, yaw, w, len) => { const k = Q(); if (k < .5) deco(vault(w, len, .8), x, y - .05, z, yaw, Q() < .3 ? CREAM : WHITE, false); else if (k < .72) deco(dome(w * .42, .9, 24, 8), x, y - .05, z, 0, Q() < .6 ? BLUE : TERRA, false); else { deco(lathe([[.34, 0], [.3, .8], [.42, .9], [.42, 1.02], [.2, 1.25], [1e-3, 1.3]], 16, true), x - .6, y, z, 0, WHITE, false); deco(rbox(1.5, 1, 1.5, .35, 2, 3), x + 1, y + .4, z, yaw, CREAM, false); } };
  for (let i = 0; i < 12; i++) { const t = -31 + i * 5.7; roof(t, 9, -36, 0, 3.6 + Q() * 1.4, 2.6); if (t < 30) { roof(-36.4, 9, t, PI / 2, 3.4 + Q() * 1.4, 2.4); roof(35.4, 7, t, PI / 2, 3 + Q() * 1.4, 1.9); } }
  const foot = (x, z, yaw, len, r) => deco(cove(len, r), x, 0, z, yaw, WHITE); foot(34, 8, -PI / 2, 30, .4); foot(34, -21, -PI / 2, 22, .4); foot(24, 29, -PI / 2, 9.2, .4); foot(29, 24, PI, 9.2, .4); foot(-25, 28.5, PI / 2, 10, .4); foot(-29.5, 23, PI, 8, .4); foot(-27.5, -16.5, PI / 2, 10.6, .34); foot(-21.5, -6.8, PI / 2, 8, .3); foot(-21.5, 6.8, PI / 2, 8, .3); foot(8, -34, 0, 0.01, .01); deco(lathe([[8, 0], [7.8, .07], [7.66, .2], [7.6, .4]], 48, true), 0, 0, 0, 0, WHITE);
  for (const [x, z, y] of [[-29.5, 28.5, 6.5], [24.5, 31, 5.5]]) deco(vault(3.4, 5, .8), x + 1.4, y - .05, z + 1.6, PI / 2, WHITE, false);
  for (let i = 0; i < 6; i++) { window_(-28 + i * 8.6, 6.6, -33.98, 0, i % 2 ? BLUE : AQUA); if (i < 5) window_(-34.48, 6.4, -18 + i * 7, PI / 2, i % 2 ? AQUA : BLUE); }
  window_(33.98, 4, 14, -PI / 2); window_(33.98, 4, 20, -PI / 2); window_(33.98, 4, -16, -PI / 2, AQUA); creeper(33.9, 5.6, 10, 0, 1, 12); creeper(-20, 8.6, -34, 1, 0, 9);
  block(0, 0, 34.6, 50, .18, .7, WHITE); block(0, .95, 34.6, 50, .16, .6, WHITE); S.box(0, 0, 34.6, 50, 1.1, .5); for (let i = 0; i < 62; i++) deco(lathe([[.1, 0], [.17, .2], [.08, .5], [.13, .77]], 8, true), -24.4 + i * .8, .18, 34.6, 0, WHITE);
  clip(0, 0, 35.4, 80, 30, 1); clip(35, 7, 0, 2, 25, 80); clip(-36, 9, 0, 3, 22, 80); clip(0, 9, -35.5, 80, 22, 3);

  // town climbing the hill behind, islands on the horizon: scenery only
  for (let i = 0; i < 95; i++) {
    const side = i % 3, t = R() * 104 - 52, k = Math.pow(R(), .8), o = 41 + k * 30, x = side === 0 ? t : (side === 1 ? 1 : -1) * o, z = side === 0 ? -o : t * .8 - 14; if (z > 32) continue;
    const w = 5 + R() * 5, h = 4 + R() * 3.5, y = -4.5 + k * (side === 0 ? 20 : 15), c = R() < .13 ? pick3(R) : R() < .5 ? WHITE : CREAM;
    const dd = 5 + R() * 4, kind = Q(); if (kind < .16) deco(lathe([[w * .42, 0], [w * .42, h + 5.6], [w * .39, h + 5.9], [w * .3, h + 6], [1e-3, h + 6]], 26), x, y - h / 2 - 3 + h / 2, z, 0, c, false); else deco(rbox(w, h + 6, dd, .55, 9, 3), x, y + h / 2, z, 0, c, false); if (kind > .62) deco(vault(w * .9, dd * .92, .75), x, y + h + 2.9, z, side === 0 ? 0 : PI / 2 * (Q() < .5 ? 1 : 0), Q() < .2 ? CREAM : c, false); const yaw = side === 0 ? 0 : side === 1 ? -PI / 2 : PI / 2;
    if (R() < .2 && kind <= .62) deco(dome(w * .36, .9, 20, 7), x, y + h + 2.9, z, 0, BLUE, false); else if (R() < .6) window_(x + Math.sin(yaw) * (w / 2 + .1), y + h - .2, z + Math.cos(yaw) * (w / 2 - .4), yaw, R() < .5 ? BLUE : AQUA);
  }
  for (let i = 0; i < 9; i++) { const a = .25 + i * .33, d = 330 + R() * 200, r = 38 + R() * 55, p = []; for (let j = 0; j <= 7; j++) p.push([r * Math.pow(1 - j / 7, .75) * (1 + .12 * Math.sin(j * 2.3 + i)) + .01, -6 + (12 + R() * 6 + i % 3 * 9) * Math.pow(j / 7, 1.15)]); deco(lathe(p, 22, true), Math.cos(a) * d, 0, Math.sin(a) * d, 0, mt('rubble', [0x8fa0b4, 0x8596ac, 0x9aabbd][i % 3]), false); }
  const boat = (x, z, yaw, c) => { deco(ball(1, 16, 8, .55), x, -4.8, z, yaw, c, false); };
  for (const [x, z, y, c] of [[-14, 47, .4, 0xf6f3ec], [4, 44, -.3, BLUE], [20, 50, .9, TERRA], [38, 64, .2, 0xf6f3ec]]) { const s = Math.sin(y), k = Math.cos(y), b = { X: [k * 1.1, 0, -s * 1.1], Y: [0, 1.3, 0], Z: [s * 3.2, 0, k * 3.2] }; plaster.add(ball(1, 18, 8, .8), x, -4.7, z, 0, c, false, b); plaster.add(rbox(1.3, .9, 2, .1), x, -3.4, z, y, 0xffffff, false); plaster.add(rbox(.09, 5, .09, .02), x, -1.6, z, y, WOOD, false); plaster.add(lathe([[1e-3, 0], [.02, 0]], 4), x, 0, z, 0, WHITE, false); }

  // life in the streets: cafe tables, barrels, lamps, awnings, bunting
  const cafe = (x, z, c) => { plaster.add(lathe([[.34, 0], [.32, .05], [.05, .09], [.045, .7], [.12, .73]], 18, true), x, 0, z, 0, IRON); deco(lathe([[1e-3, 0], [.6, 0], [.62, .02], [.6, .05], [1e-3, .05]].map(p => [p[0], p[1]]), 28), x, .73, z, 0, MARBLE); S.cyl(x, 0, z, .62, .8); deco(rbox(.06, 1.9, .06, .02), x, 1.7, z, 0, WOOD); S.cyl(x, .8, z, .06, 1.8); for (let i = 0; i < 12; i++) { const a = i * PI / 6, b = a + PI / 6, R0 = 1.75; plaster.add(tri([0, 0, 0], [Math.cos(b) * R0, -.55, Math.sin(b) * R0], [Math.cos(a) * R0, -.55, Math.sin(a) * R0]), x, 2.95, z, 0, i & 1 ? 0xffffff : c, false); plaster.add(rbox(.9, .16, .015, .004), x + Math.cos((a + b) / 2) * R0 * .966, 2.33, z + Math.sin((a + b) / 2) * R0 * .966, -(a + b) / 2 + PI / 2, i & 1 ? 0xffffff : c, false); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + x, cx = x + Math.cos(a) * 1.02, cz = z + Math.sin(a) * 1.02, y = -a - PI / 2, s = Math.sin(y), k = Math.cos(y), q = (g, u, h, w) => deco(g, cx + k * u + s * w, h, cz - s * u + k * w, y, BLUE); q(rbox(.42, .05, .42, .015), 0, .46, 0); q(rbox(.42, .09, .04, .015), 0, .9, -.2); q(rbox(.42, .07, .04, .015), 0, .72, -.2); for (const u of [-.18, .18]) { q(rbox(.04, .95, .04, .01), u, .475, -.2); q(rbox(.04, .46, .04, .01), u, .23, .18); } } };
  cafe(-18.5, 26, 0xe2543a); cafe(-15, 31, 0x2f7fe0); cafe(20.6, 21, 0xe2543a); cafe(-5, -12.4, 0x2f9a8c); cafe(21, 12.2, 0xf0a830);
  for (const [x, z, s] of [[16.2, -11.2, 1], [17, -10.5, 1.1], [-16.7, -8.6, 1], [27.5, 12, 1.05], [28.4, 12.5, 1], [27.9, 13.2, .9], [-23.9, 32.6, 1.1], [23.2, 24.9, 0.9], [-1.2, -20.7, 1]]) barrel(x, z, s);
  crate(31, 13.6, 1.1, .3); crate(24.6, -20.6, 1.15, -.2); crate(-21.8, -11, 1.1, .4); crate(16.6, 32.4, 1, .15);
  lamp(10.2, -6.4); lamp(-10.4, 6.6); lamp(10.4, 8.6); lamp(-10.4, -8.4); lamp(-2, 32.6); lamp(8, 32.6); lamp(-24, -23.2, 4); lamp(-2, -23.2, 4); lamp(-29, 10, 4);
  awning(33.95, 5.6, 14, -PI / 2, 3.2, 0xe2543a); awning(33.95, 5.6, 20, -PI / 2, 3.2, 0x2f7fe0); awning(27.6, 3.3, 23.95, PI, 2.8, 0xe2543a); awning(-24.95, 3.3, 30.5, PI / 2, 2.8, 0x2f7fe0); awning(17.6, 4, 7.2, -PI / 2, 2.4, 0xf0a830);
  string([6.6, 5.9, 1.5], [18, 4.9, 5], .7, 1); string([-1.5, 5.9, 6.6], [-3, 4.9, 16.4], .6, 1); string([-6.6, 5.9, -1.5], [-20.8, 5.2, -7], .8, 1); string([1, 5.9, -6.7], [4.2, 5.1, -22], .8, 0); string([6, 4.8, 16.5], [6, 3.7, 23], .35, 0); string([-6, 4.8, 16.5], [-6, 3.7, 23], .35, 0); string([24, 5.6, 24], [18.2, 5.2, 8], .9, 0);
  for (let i = 0; i < 60; i++) { const s = i % 5, t = R() * 60 - 30; const [x, z] = s === 0 ? [33.8, t] : s === 1 ? [t * .7, -33.8] : s === 2 ? [t * .7, 34.1] : s === 3 ? [-21.4, t * .33] : [17.5, t * .27]; leafBall(x, .06, z, .2 + R() * .14, R() < .2 ? 0xe8c04a : 0x7f9a4a, 12); }

  pad(10.6, 26.5, 13.4); pad(8.8, -18.6, 14.6); pad(14.4, 3.6, 15.2);
}

/* ---------- Shipyard: a tight container yard on a working quay ---------- */
const CB = [0x2f5f8f, 0xa8432c, 0x3f7a58, 0xc78a2c, 0x7a7f82, 0x8c2f3a, 0x2f7d8a, 0xb9b4a6];
function yard(k) {
  const { S, B, R, IRON, WOOD2, LAMP, GLASS, block, deco, cyl, clip, stairs, slideRamp, wall, beam, roof, box, jersey, pallet, drum, tyre, sandbags, crate, string, pad, leafBall } = k, C = i => mt('cont', CB[i % 8]), YEL = mt('paint', 0xd99a1c), RED = mt('paint', 0xb03a22), CON = mt('conc'), ASPH = mt('asph'), H = 2.59, STEEL = mt('plate');
  // ground: tarmac yard, concrete quay edge
  B.add(rbox(76, 9, 58, .05, 1), 0, -4.5, -9, 0, ASPH); B.add(rbox(76, 9.02, 18, .06, 1), 0, -4.5, 29, 0, CON); S.box(0, -9, 0, 76, 9, 76).al = [.14, .13, .12];
  for (let i = 0; i < 9; i++) deco(rbox(.14, .012, 3, .002), -12 + i * 3, .008, 17.8, 0, mt('paint', 0xc9b98a)); for (const x of [-19, 19]) deco(rbox(.16, .012, 36, .002), x * .87, .008, 0, 0, YEL);
  // the middle: four boxes with gaps between, two of them hollow
  box(-5.4, 0, -4.9, PI / 2, 6.06, C(0), { open: 1 }); box(5.4, 0, 4.9, PI / 2, 6.06, C(1), { open: 1 }); box(5.1, 0, -5.1, 0, 6.06, C(3)); box(-5.1, 0, 5.1, 0, 6.06, C(2));
  crate(0, -1.5, 1.3, .12); crate(.3, 1.1, 1.05, -.3); crate(7.2, -3.2, 1.3, 0); crate(-7.2, 3.2, 1.3, 0); drum(-1.2, 2.4, RED); drum(-.6, 2.8, mt('paint', 0x3a6a8c)); drum(1.6, -2.6, mt('rust'));
  block(-1.05, H, -4.9, 3, .08, 1.1, WOOD2); block(2.2, H, -4.9, 3.6, .08, 1.1, WOOD2); // plank across the tops
  // side stacks
  box(-13.2, 0, 5.2, 0, 12.19, C(5)); box(-13.2, H, 8.2, 0, 6.06, C(6)); box(13.2, 0, -5.2, 0, 12.19, C(4)); box(13.2, H, -8.2, 0, 6.06, C(1)); crate(-11.3, 0, 1.3, .1); crate(11.3, 0, 1.3, -.1); pallet(-11.2, 1.3, 0, .1, 2); pallet(11.2, 1.3, 0, -.1, 2);
  box(-3.2, 0, 12.6, PI / 2, 12.19, C(7), { open: 1 }); box(5.4, 0, -12.8, PI / 2, 12.19, C(6), { open: 1 }); box(-3.2, H, 12.6, PI / 2, 6.06, C(0)); crate(4.6, 13.2, 1.3, .2); crate(-2, -13.4, 1.3, -.15);
  jersey(-8.7, -9.6, .1); jersey(9, 9.8, .12); jersey(9.4, 15.4, PI / 2); jersey(-9.6, 15.6, PI / 2 + .1); sandbags(0, 8.2, .05, 4); sandbags(0, -8.8, -.05, 4); sandbags(-16.6, -2.4, 0, 4); sandbags(16.6, 2.6, 0, 4);
  // warehouse on the west side, with a loft over the doors
  const WS = mt('corr', 0x8c9aa0), WD = mt('board'); wall(-19, -19, -19, -1.4, 0, 6.4, .3, WS, [[3.4, 3.4, 3], [13.6, 3.4, 3], [8.5, 3.2, 4.9, 0, 3.7]]); block(-24.6, 0, -19.1, 11.2, 6.4, .3, WS); block(-24.6, 0, -1.3, 11.2, 6.4, .3, WS); block(-30.2, 0, -10.2, .3, 6.4, 18, WS); block(-24.6, -.03, -10.2, 11.2, .06, 17.6, CON);
  roof(-18.4, 6.3, -10.2, -PI / 2, 18.6, 6.3, 1.9, mt('corr', 0x6e7a80)); roof(-30.8, 6.3, -10.2, PI / 2, 18.6, 6.3, 1.9, mt('corr', 0x6e7a80)); for (const z of [-19, -1.4]) deco(k.tri([-5.7, 0, 0], [5.7, 0, 0], [0, 1.8, 0]), -24.6, 6.35, z, 0, WS);
  block(-21.6, 2.9, -10.2, 4.8, .16, 17.2, WOOD2); for (const z of [-17.5, -10.4, -3.2]) block(-24, 0, z, .24, 2.9, .24, YEL); stairs(-27.1, 0, -3.4, PI, 2, 5.4, 3.06, WD); block(-26, 2.9, -10, 4.2, .16, 2.6, WOOD2);
  for (const z of [-13.4, -7]) for (const a of [0, 1]) beam([-24, 3.6 + a * .45, z - 1.9], [-24, 3.6 + a * .45, z + 1.9], .06, YEL); S.box(-24, 3.06, -13.4, .1, 1, 3.8); S.box(-24, 3.06, -6.4, .1, 1, 3);
  for (let i = 0; i < 5; i++) { beam([-30, 6.1, -17.4 + i * 3.6], [-19.2, 6.1, -17.4 + i * 3.6], .16, IRON); beam([-24.6, 7.9, -17.4 + i * 3.6], [-24.6, 6.1, -17.4 + i * 3.6], .1, IRON); } for (const z of [-14, -6.5]) { deco(lathe([[.1, .5], [.42, 0], [.4, 0], [.08, .46]], 18, true), -23, 5.3, z, 0, IRON); deco(ball(.14, 10, 6), -23, 5.35, z, 0, LAMP, false); }
  for (const [x, y, z] of [[-23, 5, -14], [-23, 5, -6.5], [-28.4, 5, -10.2], [-21.6, 2.6, -14.4], [-21.6, 2.6, -6], [-28, 5, -16.5]]) k.lights.push([x, y, z, y > 4 ? 16 : 9]); for (const z of [-14.4, -6]) { deco(rbox(1.3, .07, .16, .02), -21.6, 2.8, z, 0, LAMP, false); } k.lights.push([-23.4, 2.6, 10.4, 10]); deco(rbox(1.5, .07, .16, .02), -23.4, 2.93, 10.4, 0, LAMP, false); // lit indoors
  crate(-28.6, -16.6, 1.4, .1); crate(-27, -17.4, 1.1, .3); crate(-29, -13, 1.3, -.1); pallet(-22, 3.06, -15, .2, 3); pallet(-27.6, 0, -8.4, .3, 4); drum(-20.4, -7.6, RED); drum(-20.5, -8.4, mt('paint', 0x3a6a8c)); drum(-29.5, -7, mt('rust'));
  // south-west: a workshop shelter you can climb on
  block(-23.4, 0, 6.4, 8.4, 3, .24, WS); wall(-19.3, 6.4, -19.3, 14.4, 0, 3, .24, WS, [[4, 3, 2.5]]); wall(-27.6, 14.4, -19.3, 14.4, 0, 3, .24, WS, [[4.2, 3, 2.5]]); block(-27.6, 0, 10.4, .24, 3, 8.2, WS); block(-23.4, 3, 10.4, 8.8, .18, 8.6, mt('corr', 0x5e6c72)); crate(-18.2, 13, 1.3, 0); block(-18.2, 0, 11.4, 1.4, 2.3, 1.4, WOOD2); crate(-26, 8, 1.2, .2); drum(-21, 7.2, RED); pallet(-24, 0, 12.6, .3, 5);
  // edges of the yard: stacks you cannot get past
  const row = (x, z, yaw, n, hi) => { for (let i = 0; i < n; i++) for (let j = 0; j < hi; j++) { const s = Math.sin(yaw), q = Math.cos(yaw), o = (i - (n - 1) / 2) * 12.5; if (j === hi - 1 && R() < .22) continue; box(x + s * o, j * H, z + q * o, yaw, 12.19, C(R() * 8 | 0)); } };
  row(20.6, 0, 0, 3, 3); row(0, -20.8, PI / 2, 3, 3); row(4, -23.5, PI / 2, 3, 4); row(23.4, -3, 0, 3, 4); row(-22, -21.8, PI / 2, 1, 2); row(-33.4, 2, 0, 4, 3); row(29.5, -30, PI / 2, 2, 4); row(-24, -29, PI / 2, 2, 4); row(30, 4, 0, 2, 3); box(-29.4, 0, 2.4, 0, 6.06, C(3)); box(-29.4, H, 2.4, 0, 6.06, C(4)); box(-24, 0, 1.6, PI / 2, 6.06, C(6)); box(-24, 0, 4.3, PI / 2, 6.06, C(2));
  // quay side: barriers and a fence you can see through, with the ship beyond
  for (let i = 0; i < 17; i++) jersey(-29 + i * 2.95, 19.4, (i % 3 - 1) * .02, 2.7); for (let i = 0; i < 17; i++) beam([-30.4 + i * 2.95, .9, 19.4], [-30.4 + i * 2.95, 2.9, 19.4], .06, STEEL); for (const y of [1.5, 2.2, 2.9]) beam([-30.4, y, 19.4], [17, y, 19.4], .04, STEEL);
  for (let i = 0; i < 9; i++) { deco(lathe([[.34, 0], [.3, .1], [.22, .3], [.24, .5], [.42, .56], [.42, .7], [.3, .78], [1e-3, .8]], 18, true), -32 + i * 8, 0, 36.6, 0, YEL); } for (const z of [23.5, 33.5]) deco(rbox(76, .06, .16, .01), 0, .03, z, 0, mt('rust'));
  // gantry crane straddling the quay
  for (const x of [-9, 7]) for (const z of [23.5, 33.5]) { beam([x, 0, z], [x, 19, z], .9, RED); deco(rbox(2.6, 1.1, 1.2, .08), x, .6, z, 0, YEL); } for (const z of [23.5, 33.5]) { beam([-9, 9, z], [7, 9, z], .5, RED); beam([-9, 9.2, z], [-1, 18.6, z], .3, RED); beam([7, 9.2, z], [-1, 18.6, z], .3, RED); beam([-9, 18.8, z], [7, 18.8, z], .8, RED); }
  for (const x of [-9, 7]) { beam([x, 9, 23.5], [x, 9, 33.5], .5, RED); beam([x, 9.2, 23.5], [x, 18.6, 33.5], .28, RED); } for (const x of [-2.6, .6]) { beam([x, 19.8, 10], [x, 19.8, 66], .7, RED); for (let i = 0; i < 14; i++) beam([x, 20, 10 + i * 4], [x, 22 - Math.abs(i - 6) * .1, 12 + i * 4], .14, RED); beam([x, 22, 12], [x, 21.6, 64], .3, RED); beam([-1, 29, 28.5], [x, 22, 60], .12, IRON); beam([-1, 29, 28.5], [x, 22, 12], .12, IRON); beam([x, 19, 28.5], [-1, 29, 28.5], .5, RED); }
  deco(rbox(3, 2.6, 3.4, .1), -1, 18, 40, 0, mt('paint', 0xd8d4c8)); deco(rbox(2.7, 1.1, .1, .02), -1, 18.2, 38.3, 0, GLASS); for (const x of [-2, 0]) beam([x, 18, 47], [x, 12.8, 47], .04, IRON); box(-1, 10, 47, PI / 2, 6.06, C(3));
  // ship alongside
  const hull = mt('paint', 0x1d3042), deckY = 3.4; B.add(rbox(96, 8, 17, .5, 3), 6, deckY - 4, 50, 0, hull); B.add(rbox(96.2, 1.3, 17.2, .1, 3), 6, -3.6, 50, 0, mt('paint', 0x8c2f24)); B.add(rbox(96.3, .5, 17.3, .1, 3), 6, deckY - .5, 50, 0, mt('paint', 0xd8d4c8)); S.box(6, -5, 50, 96, 8.4, 17);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const n = 1 + (R() * 3.6 | 0); for (let q = 0; q < n; q++) box(-30 + i * 12.8, deckY + q * H, 44.4 + j * 2.6, PI / 2, 12.19, C(R() * 8 | 0)); }
  B.add(rbox(9, 12, 15, .2, 2), 43, deckY + 6, 50, 0, mt('paint', 0xe4e0d6)); for (let j = 0; j < 4; j++) deco(rbox(.1, .8, 13, .02, 3), 38.45, deckY + 2.4 + j * 2.7, 50, 0, GLASS); B.add(rbox(11, 1.6, 17, .1, 2), 42, deckY + 12.8, 50, 0, mt('paint', 0xe4e0d6)); deco(rbox(.1, 1, 16, .02, 3), 36.45, deckY + 12.9, 50, 0, GLASS); B.add(lathe([[1.8, 0], [1.6, 5], [1.5, 5.4], [1e-3, 5.3]], 20), 46, deckY + 12, 50, 0, RED);
  // masts, tanks and sheds on the horizon
  for (const [x, z] of [[18.4, 18.4], [-18, 17.6], [18.6, -18.6]]) { beam([x, 0, z], [x, 11, z], .22, STEEL); for (const a of [-.7, 0, .7]) { deco(rbox(.55, .4, .16, .03), x + a, 11, z, PI / 4, IRON); deco(rbox(.44, .3, .04, .01), x + a, 10.98, z + .1, PI / 4, LAMP, false); } S.cyl(x, 0, z, .15, 11); }
  for (const [x, z, r, h] of [[-34, -34, 6, 13], [-20, -36, 5, 11], [36, -20, 5, 12]]) { B.add(lathe([[r, 0], [r, h * .33], [r, h * .66], [r, h], [r * .5, h + .8], [1e-3, h + 1]], 36), x, 0, z, 0, mt('paint', 0xcfc9bb)); S.cyl(x, 0, z, r, h); for (let i = 1; i < 4; i++) deco(lathe([[r, 0], [r + .08, .04], [r + .08, .16], [r, .2]], 36), x, h * i / 4, z, 0, STEEL); }
  for (let i = 0; i < 26; i++) { const x = R() * 34 - 17, z = R() * 34 - 17; deco(rbox(.1 + R() * .3, .01, .08 + R() * .2, .002), x, .01, z, R() * 6, mt('cloth', 0xb7a98c)); } for (const [x, z, n] of [[17.4, 13.6, 4], [16.7, 14.2, 3], [-16.8, 16.6, 4], [10.6, -16.6, 3]]) { for (let i = 0; i < n; i++) tyre(x, i * .24, z); S.cyl(x, 0, z, .42, n * .24); }
  for (let i = 0; i < 34; i++) { const s = i % 4, t = R() * 32 - 16; const [x, z] = [[18.9, t], [t, -19.1], [t, 18.9], [-18.6, t * .4 + 8]][s]; leafBall(x, .08, z, .16 + R() * .14, 0x8f9a55, 14); }
  drum(17, -13.4, RED); drum(17.5, -12.8, mt('rust')); drum(16.8, -12.6, YEL); crate(16.8, 9.8, 1.3, .2); crate(8.8, -17, 1.2, .1); crate(-10.6, -13, 1.3, .15); pallet(-10.6, 1.3, -13, .3, 2); pallet(3.6, 0, 16.6, .2, 6);
  pad(-15.8, -16.6, 12.4); pad(15.8, 16.4, 12.4);
  clip(0, 0, 19.6, 80, 24, .5); clip(19.6, 7, 0, .5, 20, 44); clip(0, 7, -19.8, 44, 20, .5); clip(-30.4, 3, 10, .5, 20, 24); clip(-24.6, 2.6, 2.9, 12, 20, 6);
}

/* ---------- Old Town: three lanes, a courtyard and low roofs ---------- */
function town(k) {
  const { S, B, R, IRON, WOOD, WOOD2, LAMP, GLASS, PINK, TERRA, SOIL, block, deco, cyl, clip, stairs, slideRamp, archWall, wall, beam, roof, gable, shutter, barrel, crate, lamp, awning, string, tree, pot, creeper, leafBall, sandbags, pad } = k;
  const COB = mt('cobble'), ASH = mt('ashlar'), RUB = mt('rubble'), BRI = mt('brick'), ROOF = mt('roof'), P = [mt('plaster', 0xead0a0), mt('plaster', 0xe3b498), mt('plaster', 0xf0e6d0), mt('plaster', 0xdca688), mt('plaster', 0xe6d8b2), mt('plaster', 0xdad0be)], G = [mt('paint', 0x3d5c46), mt('paint', 0x35566b), mt('paint', 0x6a3f2c), mt('paint', 0x55684a)], HH = 3.3;
  B.add(rbox(76, 9, 76, .05, 1), 0, -4.5, 0, 0, COB); S.box(0, -9, 0, 76, 9, 76).al = [.3, .27, .22];
  // four low houses between the lanes. Ground floors are open, roofs are walkable
  const house = (x, z, w, d, c, N, So, E, W) => { const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2; wall(a, e, b, e, 0, HH, .4, c, N); wall(a, f, b, f, 0, HH, .4, c, So); wall(b, e, b, f, 0, HH, .4, c, E); wall(a, e, a, f, 0, HH, .4, c, W);
    block(x, HH, z, w + .4, .3, d + .4, mt('pave')); deco(rbox(w - .4, .03, d - .4, .005), x, HH - .015, z, 0, mt('board', 0xe8d8c0)); for (const [X, Z, L, D] of [[x, e, w + .4, .28], [x, f, w + .4, .28]]) block(X, HH + .3, Z, L, .55, D, c); for (let i = 0; i <= d / 1.6; i++) deco(rbox(w - .5, .2, .16, .02), x, HH - .1, e + .4 + i * 1.6 * (d - .8) / (Math.floor(d / 1.6) * 1.6), 0, WOOD); deco(rbox(w - .3, .03, d - .3, .005), x, .015, z, 0, mt('pave')); for (const [X, Z] of [[a, e], [b, e], [a, f], [b, f]]) deco(rbox(.62, HH, .62, .04, 1, 1), X, HH / 2, Z, 0, ASH); };
  house(-7.8, -8.4, 6.6, 9.6, P[0], [[3.3, 1.8, 2.4]], [[3.3, 2, 2.5, 1]], [[3, 2.2, 2.6, 1], [7, 1.3, 2.2, 0, 1]], [[4.8, 2, 2.5, 1]]);
  house(-7.8, 8.4, 6.6, 9.6, P[3], [[3.3, 2, 2.5, 1]], [[3.3, 1.8, 2.4]], [[6.6, 2.2, 2.6, 1], [2.6, 1.3, 2.2, 0, 1]], [[2.4, 2, 2.5, 1]]);
  house(7.8, -8.4, 6.6, 9.6, P[2], [[3.3, 1.8, 2.4]], [[3.3, 2, 2.5, 1]], [[5, 2, 2.5, 1]], [[2.6, 2.2, 2.6, 1], [6.8, 1.3, 2.2, 0, 1]]);
  // south-east: an open arcade
  for (const z of [3.8, 7.0, 10.2, 13.4]) for (const x of [4.6, 11]) block(x, 0, z, .6, HH, .6, ASH); for (const z of [5.4, 8.6, 11.8]) for (const x of [4.6, 11]) archWall(x, 1.95, z, PI / 2, 2.6, HH - 1.95, .5, P[4]); for (const z of [3.8, 13.4]) { archWall(7.8, 1.0, z, 0, 5.8, HH - .95 < 2.95 ? 3.0 : HH, .5, P[4]); } block(7.8, HH + .65, 8.6, 7, .3, 10.2, mt('pave')); for (const z of [3.7, 13.5]) block(7.8, HH + .95, z, 7, .5, .28, P[4]); for (const x of [4.6, 11]) block(x, HH, 8.6, .5, .65, 9.6, P[4]);
  // bridges between roofs, over the cross street
  block(-7.8, HH, 0, 2.4, .3, 7.4, mt('pave')); for (const q of [-1, 1]) block(-7.8 + q * 1.1, HH + .3, 0, .22, .5, 7.2, P[0]); archWall(-7.8, .35, -.0, PI / 2, 5.8, HH - .35, 2.1, RUB);
  // the west alley: narrow, with steps to the roofs
  stairs(-12.2, 0, -13.6, 0, 1.7, 5.4, HH + .3, RUB); block(-11.75, HH, -7, 2.4, .3, 2.6, mt('pave')); block(-12.2, 0, -6.7, 1.7, HH, .4, RUB); stairs(-12.2, 0, 14.2, PI, 1.7, 5.4, HH + .3, RUB); block(-11.75, HH, 7.6, 2.4, .3, 2.6, mt('pave')); block(-12.2, 0, 7.3, 1.7, HH, .4, RUB);
  // the east street: rises over a low hump you can slide down
  block(14.9, 0, 0, 7, 1.5, 7.6, RUB); deco(rbox(6.9, .06, 7.5, .02), 14.9, 1.51, 0, 0, COB); slideRamp(14.9, 0, -10.8, 0, 7, 7, 1.5); slideRamp(14.9, 0, 10.8, PI, 7, 7, 1.5); stairs(10, 0, 0, PI / 2, 3.4, 1.4, 1.5, ASH); block(10.9, 0, 0, 1, 1.5, 3.4, ASH); for (const z of [-2.9, 2.9]) block(11.3, 1.5, z, .3, .8, 1.8, RUB); stairs(12.1, 1.5, 2.6, 0, 1.6, 3.2, HH + .95 - 1.5, ASH); block(11.7, HH + .65, 6.6, 2.2, .3, 1.8, mt('pave')); block(12.1, 1.2, 6.6, 1.2, HH - .5, .4, RUB);
  // the square: well, market stalls, carts
  cyl(0, 0, 0, 2.2, .3, ASH); cyl(0, .3, 0, 1.25, .75, RUB); deco(lathe([[1.0, 0], [1e-3, 0]], 22), 0, 1.06, 0, 0, mt('paint', 0x10181c)); for (const q of [-1, 1]) block(q * 1.05, .3, 0, .18, 2.3, .18, WOOD); beam([-1.2, 2.55, 0], [1.2, 2.55, 0], .12, WOOD); gable(0, 2.6, 0, 2.4, 1.7, .6, ROOF, WOOD, true);
  const stall = (x, z, yaw, c) => { const s = Math.sin(yaw), q = Math.cos(yaw), A = (a, b) => [x + q * a + s * b, z - s * a + q * b]; { const [X, Z] = A(0, .3); block(X, 0, Z, 2.6, .92, .9, WOOD2, { yaw }); } for (const a of [-1.3, 1.3]) for (const b of [-.75, .8]) { const [X, Z] = A(a, b); deco(rbox(.08, 2.3, .08, .01), X, 1.15, Z, yaw, WOOD); } { const [X, Z] = A(0, -1); awning(X, 2.65, Z, yaw, 2.9, c); S.box(x, 2.1, z, 2.8, .3, 1.6, yaw); }
    for (let i = 0; i < 3; i++) { const [X, Z] = A((i - 1) * .82, .32); deco(rbox(.72, .16, .62, .015), X, 1, Z, yaw, WOOD); for (let j = 0; j < 14; j++) { const [u, v] = A((i - 1) * .82 + (R() - .5) * .56, .32 + (R() - .5) * .46); deco(ball(.07, 8, 6), u, 1.11 + R() * .05, v, 0, mt('smooth', [0xc8542a, 0xd9a52c, 0x7f9a3a, 0xa83226][(i + (x > 0 ? 1 : 0)) % 4])); } } };
  stall(-1.6, -7.2, .08, 0xb8472f); stall(1.7, 7.4, PI + .06, 0x3f6f8a); stall(1.8, -12.6, -PI / 2, 0xd9a13a); stall(-1.6, 12.8, PI / 2, 0x55784a); crate(-2.6, -3.4, 1.2, .3); crate(2.9, 3.6, 1.25, -.2); barrel(3.2, -3.1); barrel(3.7, -2.5); barrel(-3.2, 3.8); barrel(-14.6, -2.6); barrel(-14.9, -1.9); crate(-14.3, 2.8, 1.2, .2); sandbags(14.9, -1.2, 0, 4); crate(16.6, 2.2, 1.2, .1); crate(12.8, -13.4, 1.25, .2); barrel(17.6, 12.6); barrel(17.2, 13.3); crate(12.8, 13.4, 1.2, -.2);
  for (const [x, z] of [[-7.8, -8.4], [-7.8, 8.4], [7.8, -8.4], [7.8, 8.6]]) { k.lights.push([x, 2.5, z, 6]); deco(ball(.15, 10, 7), x, 2.62, z, 0, LAMP, false); deco(rbox(.02, .5, .02, .005), x, 2.95, z, 0, IRON); } // a lantern in every house
  crate(-9.8, -11.6, 1.1, .2); barrel(-5.6, -5); crate(-5.8, 11.8, 1.1, .1); barrel(-10, 5); crate(9.8, -5.2, 1.2, .2); barrel(5.6, -12); crate(7.8, 8.4, 1.3, .3); barrel(9.4, 11.8); for (const [x, z] of [[-9.6, -10.6], [-6, 6], [9.4, -11.6], [6, 10]]) { pot(x, HH + .3 + (x > 0 && z > 0 ? .65 : 0), z, 1, TERRA, 0x7f9a4a); } crate(-7, -4.8 - 3, 1.1, .4); block(-7.4, HH + .3, 9.6, 1.8, 1, .7, mt('brick')); block(8.6, HH + .3, -8.6, 1, 1.5, 1, mt('brick')); block(-9, HH + .3, -8.6, 1, 1.4, 1, BRI);
  tree(-1, -17.2, 0x86a04e); tree(1.4, 17.2, 0x86a04e); tree(-14.8, 17.6, 0x9aa552); tree(15.2, -17.4, 0x9aa552);
  // tall houses round the edge
  const front = (x, z, yaw, w, h, c, o = {}) => { const s = Math.sin(yaw), q = Math.cos(yaw), d = 7, X = x - s * d / 2, Z = z - q * d / 2, al = Math.abs(q) > .5; block(X, 0, Z, w, h, d, c, { yaw }); deco(rbox(w + .06, .9, d + .06, .03), X, .45, Z, yaw, o.base || RUB); gable(X, h, Z, al ? w : d, al ? d : w, 1.9, ROOF, c, al); const F = (a, b, y, g, m) => deco(g, x + q * a + s * b, y, z - s * a + q * b, yaw, m); F(0, .06, h - .1, rbox(w + .3, .2, .4, .04), ASH);
    for (const e of [-1, 1]) for (let i = 0; i < h / .55 - 1; i++) F(e * (w / 2 - (i & 1 ? .24 : .17)), .012, .27 + i * .55, rbox(i & 1 ? .5 : .36, .5, .06, .02), ASH);
    const n = Math.max(1, Math.round(w / 2.7)), sh = G[R() * 4 | 0], dr = R() * n | 0; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * w / n, X2 = x + q * a, Z2 = z - s * a; for (let f = 1; f * 2.7 + 1.2 < h; f++) { shutter(X2 + s * .03, f * 2.7 + 1.4, Z2 + q * .03, yaw, sh, .95, 1.4, R()); if (R() < .3) for (let j = 0; j < 4; j++) leafBall(X2 + s * .3 + q * (j - 1.5) * .28, f * 2.7 + .72, Z2 + q * .3 - s * (j - 1.5) * .28, .22, [PINK, 0xe0713a, 0x86a04e][R() * 3 | 0], 34); }
      if (i === dr) { F(a, .04, 1.15, rbox(1.25, 2.3, .1, .02), G[R() * 4 | 0]); for (const e of [-1, 1]) F(a + e * .74, .06, 1.2, rbox(.24, 2.4, .2, .03), ASH); F(a, .06, 2.5, rbox(1.75, .28, .24, .03), ASH); for (const e of [-.3, .3]) for (const g of [.65, 1.65]) F(a + e, .1, g, rbox(.42, .72, .04, .015), G[2]); } else shutter(X2 + s * .03, 1.55, Z2 + q * .03, yaw, sh, .95, 1.25, R()); }
    if (o.balcony) { F(o.balcony, .5, 2.75, rbox(2.4, .14, 1.1, .02), ASH); for (let i = 0; i < 13; i++) F(o.balcony - 1.14 + i * .19, .98, 3.25, rbox(.03, .95, .03, .005), IRON); F(o.balcony, .98, 3.74, rbox(2.4, .05, .06, .01), IRON); for (const e of [-.8, .8]) F(o.balcony + e, .35, 2.55, rbox(.16, .3, .6, .03), ASH); } };
  const W = -15.8, E = 18.4, Nz = -21, Sz = 21; let c = 0; for (const [z, w, h, b] of [[-17.6, 6.8, 5.7], [-10.6, 7, 6.6], [-3.6, 6.8, 5.6, 1], [3.4, 7, 6.4], [10.4, 6.8, 5.6, -1], [17.6, 7.2, 6.2]]) front(W, z, PI / 2, w, h, P[c++ % 6], { balcony: b }); c = 2; for (const [z, w, h, b] of [[-17.6, 6.8, 8.6], [-10.6, 7, 7, 1], [-3.4, 7.2, 8.8], [3.8, 7, 7.4], [10.8, 6.8, 9, -1], [17.8, 7, 7.2]]) front(E, z, -PI / 2, w, h, P[c++ % 6], { balcony: b });
  c = 1; for (const [x, w, h, b] of [[-12.4, 7, 8.2], [-5.2, 7, 7, 1], [9, 6.8, 8.8, -1], [15.8, 6.6, 7.4]]) front(x, Nz, 0, w, h, P[c++ % 6], { balcony: b }); c = 3; for (const [x, w, h, b] of [[-12.6, 6.8, 5.7], [12.6, 7, 6.2, 1], [18.6, 5, 5.7]]) front(x, Sz, PI, w, h, P[c++ % 6], { balcony: b });
  // north gate
  block(-.6, 0, -23, 2.2, 8, 4, RUB); block(4.6, 0, -23, 2.2, 8, 4, RUB); archWall(2, 2, -23, 0, 3.1, 6, 3.6, RUB); block(2, 8, -23, 8, .5, 4.6, ASH); for (let i = 0; i < 5; i++) block(-1.2 + i * 1.6, 8.5, -21, .9, .8, .5, RUB); for (let i = 0; i < 9; i++) deco(rbox(.07, 3.6, .07, .01), .6 + i * .35, 1.8, -23.6, 0, IRON); block(2, 0, -23.7, 3.2, 3.6, .1, IRON, { solid: true });
  // church on the south side, with a bell tower
  const CH = mt('ashlar', 0xfff2dc); block(0, 0, 26.6, 13, 7.6, 11, CH); gable(0, 7.6, 26.6, 13, 11, 2.6, ROOF, CH, false); deco(k.tri([-6.9, 0, 0], [6.9, 0, 0], [0, 2.8, 0]), 0, 7.6, 21.02, 0, CH); for (const x of [-6.2, -2.4, 2.4, 6.2]) deco(rbox(.7, 7.6, .4, .05), x, 3.8, 21, 0, ASH); deco(rbox(13.4, .5, .6, .05), 0, 7.6, 21, 0, ASH); deco(rbox(13.2, .3, .5, .05), 0, 4.9, 21, 0, ASH); deco(k.tri([-1, 0, 0], [1, 0, 0], [0, .1, 0]), 0, 0, 21, 0, CH);
  deco(panel(2.6, 4.2, .2), 0, 2.1, 21.05, PI, G[2]); deco(hoop(1.5, .2), 0, 2.9, 20.95, 0, ASH); for (const q of [-1, 1]) deco(rbox(.34, 2.9, .4, .05), q * 1.5, 1.45, 20.95, 0, ASH); B.add(lathe([[1.1, 0], [1.1, .16], [.95, .2], [1e-3, .2]], 28), 0, 6.3, 21, 0, ASH, true, { X: [1, 0, 0], Y: [0, 0, -1], Z: [0, 1, 0] }); B.add(lathe([[.92, .21], [1e-3, .21]], 28), 0, 6.3, 21, 0, GLASS, true, { X: [1, 0, 0], Y: [0, 0, -1], Z: [0, 1, 0] }); block(0, 0, 20.4, 4.4, .18, 1.2, ASH); for (const q of [-4.3, 4.3]) deco(panel(1, 1.9, .14), q, 6.1, 21.05, PI, GLASS);
  block(9, 0, 25, 4.4, 15, 4.4, CH); for (const y of [5, 10, 15]) deco(rbox(4.8, .35, 4.8, .05), 9, y, 25, 0, ASH); for (const x of [-1, 1]) for (const z of [-1, 1]) block(9 + x * 1.8, 15, 25 + z * 1.8, .8, 3.4, .8, CH); for (const y of [0, 1]) for (const q of [-1, 1]) archWall(y ? 9 + q * 1.9 : 9, 16.9, y ? 25 : 25 + q * 1.9, y * PI / 2, 2.8, 2, .6, CH); deco(rbox(5, .35, 5, .05), 9, 19, 25, 0, ASH); deco(dome(2.2, 1.15, 28, 10), 9, 19.1, 25, 0, ROOF); S.sph(9, 19, 25, 2.2, 19); deco(lathe([[.7, 0], [.62, .2], [.4, .8], [.3, 1], [1e-3, 1.05]], 18, true), 9, 16.6, 25, 0, mt('paint', 0x8a6a2c));
  // houses further back
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28 + .1, r = 33 + R() * 5, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 15 && z > 0) continue; const w = 5 + R() * 4, d = 5 + R() * 3, h = 7 + R() * 5; block(x, 0, z, w, h, d, P[R() * 6 | 0]); gable(x, h, z, w, d, 1.8, ROOF, P[2], i & 1); for (let j = 0; j < 3; j++) shutter(x - Math.sign(x) * (w / 2 + .02), h - 1.6, z + (j - 1) * 1.6, x > 0 ? -PI / 2 : PI / 2, G[j], .8, 1.1); }
  // street dressing
  for (const [x, z] of [[-3.4, -10.4], [3.6, 10.4], [-13.9, -8.6], [-13.9, 9.2], [17.4, -6.4], [17.4, 6.6], [3.4, -17.6], [-3.6, 17.4]]) lamp(x, z);
  string([-4.4, 3.9, -3.6], [4.4, 3.9, -4], .5, 0); string([-4.4, 3.9, 3.6], [4.4, 4.4, 4], .5, 0); string([-4.4, 3.9, -12.8], [4.4, 3.9, -13], .5, 1); string([-4.4, 3.9, 12.9], [4.4, 4.4, 13], .5, 1); string([-15.7, 5, 0], [-9, 3.8, 0], .3, 0);
  const wash = (x0, z0, x1, z1, y) => { beam([x0, y, z0], [x1, y - .05, z1], .015, IRON); const n = Math.max(2, Math.hypot(x1 - x0, z1 - z0) / 1 | 0), yaw = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, h = .6 + R() * .5; deco(rbox(.7, h, .025, .008, .3), lerp(x0, x1, t), y - .03 - h / 2, lerp(z0, z1, t), yaw + (R() - .5) * .08, mt('cloth', [0xe6e0d2, 0x9c4b38, 0x5b7c94, 0xd8b56a, 0xe6e0d2][R() * 5 | 0])); } }; wash(-15.7, -11, -11.3, -10.6, 5.2); wash(-15.7, 4.6, -11.3, 4.8, 5.3); wash(11.4, -8.6, 18.2, -9, 5.4); wash(11.4, 9, 18.2, 8.8, 5.6); wash(-15.7, -4, -11.2, -3.8, 5.6);
  creeper(-4.35, 3.5, -5.4, 0, -1, 5); creeper(4.4, 3.3, -11.8, 0, 1, 5, 0x7f9a4a); creeper(18.1, 3.4, -13, 0, 1, 4); creeper(-15.6, 3.2, 12, 0, 1, 5, 0x7f9a4a); creeper(-4.4, 3.4, 9.6, 0, 1, 4, 0xe0b8c4);
  for (const [x, z] of [[-4.1, -12.6], [4.2, -3.2], [-4, 4], [12, -4.6], [18, 1], [-15.2, 6.6], [-15.3, -12.6], [6, 19.6], [-6.6, 19.6], [-5, -20.2], [7.4, -20.2]]) pot(x, z === 1 ? 1.5 : 0, z, .9, TERRA, R() < .5 ? PINK : 0x7f9a4a);
  for (let i = 0; i < 70; i++) { const s = i % 6, t = R() * 36 - 18; const [x, z] = [[-15.6, t], [t, -20.8], [18.2, t], [t * .7, 20.7], [-11.4, t * .6], [4.2, t * .6]][s]; if (x > 11 && Math.abs(z) < 11) continue; leafBall(x, .05, z, .14 + R() * .14, R() < .15 ? 0xe8c04a : 0x8a9c50, 12); }
  pad(1.8, -16.6 + 2.2, 12.6); pad(-1.8, 14.9, 12.6);
  clip(W - .2, 0, 0, .5, 30, 50); clip(E + .2, 0, 0, .5, 30, 50); clip(0, 0, -21.1, 50, 30, .3); clip(0, 0, 21, 50, 30, .3);
}
export const MAPS = {
  isle: { name: 'Santorini', note: 'Wide harbour town with rooftops and long sight lines', size: 'Large', build: isle, seed: 42, worn: [.7, 0], amb: 1.1, sea: true, mill: true, half: 54, eye: [-15, 2.1, 5], lobby: { x: -15.6, y: 1.08, z: 4.6, yaw: -1.12 }, nuke: [50, 21, 54], over: [27, 9.5] },
  yard: { name: 'Shipyard', note: 'Tight container yard. Close, fast and chaotic', size: 'Small', build: yard, seed: 7, worn: [.7, 1], amb: 1.4, sea: true, half: 44, eye: [-9.4, 2.1, -.4], start: [0, 6.6], lobby: { x: -16.2, y: 1.08, z: 17, yaw: -.55 }, nuke: [-46, 24, 56], over: [24, 9], fog: [70, 700] },
  town: { name: 'Old Town', note: 'Three lanes, a market square and low roofs to flank over', size: 'Small', build: town, seed: 11, worn: [.68, 0], amb: 1.75, half: 40, eye: [0, 2.1, 4.6], start: [0, 4], lobby: { x: -7, y: 1.08, z: 3, yaw: -.95 }, nuke: [40, 22, 48], over: [24, 9], fog: [50, 500] },
};
