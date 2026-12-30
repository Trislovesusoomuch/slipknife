// Who does a bullet or a blade reach, and how much does it hurt. The game and the multiplayer server both use this.
export const HIT = { f: null, t: 0, head: false, s: 1, k: 1 }; // s, k: how big people and their heads are, for silly rooms
// at(f): where to look for that person (the server looks back in time, the game looks at them now)
const here = f => f.body;
export function bodies(list, from, ox, oy, oz, dx, dy, dz, best, at = here) {
  HIT.f = null; HIT.head = false; const S = HIT.s, K = HIT.k, R2 = (.21 * S * K) ** 2, W2 = (.34 * S) ** 2;
  for (const f of list) {
    if (f === from || !f.alive) continue; const b = at(f), rx = b.x - ox, rz = b.z - oz, ry = b.y + (b.h - .2 + .12 * (K - 1)) * S - oy, q = rx * dx + ry * dy + rz * dz, d2 = rx * rx + ry * ry + rz * rz - q * q;
    if (q > 0 && d2 < R2) { const t = q - Math.sqrt(R2 - d2); if (t < best) { best = t; HIT.f = f; HIT.head = true; continue; } }
    const a = dx * dx + dz * dz; if (a < 1e-6) continue; const hb = -(rx * dx + rz * dz), c = rx * rx + rz * rz - W2, k = hb * hb - a * c; if (k < 0) continue; const t = (-hb - Math.sqrt(k)) / a, y = oy + dy * t; if (t > 0 && t < best && y > b.y + .02 && y < b.y + (b.h - .24) * S) { best = t; HIT.f = f; HIT.head = false; }
  } return HIT.t = best;
}
export const hurt = (g, t, head) => g.dmg * (head ? g.head : 1) * (t > g.far ? Math.max(.5, 1 - (t - g.far) / (g.far * 1.6)) : 1);
export const blast = (duck, G, d) => { const R = duck ? G.blast : 7.5, P = duck ? G.dmg * 1.25 : 165; return d > R ? 0 : P * (1 - (d / R) ** 1.3); };
const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
export function slash(list, from, b, yaw, reach, solids, at = here) { // nearest person in front of the blade
  let best = null, bd = 9; for (const o of list) { if (o === from || !o.alive) continue; const c = at(o), dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz); if (d > reach || Math.abs(c.y - b.y) > 1.9 || d > bd || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1) < .72) continue; A.x = b.x; A.y = b.y + 1.4; A.z = b.z; B.x = c.x; B.y = c.y + 1; B.z = c.z; if (!solids.sees(A, B)) continue; best = o; bd = d; }
  if (!best) return null; const c = at(best), dx = (c.x - b.x) / (bd || 1), dz = (c.z - b.z) / (bd || 1); return { f: best, d: bd, dx, dz, back: -Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz > .5 };
}
