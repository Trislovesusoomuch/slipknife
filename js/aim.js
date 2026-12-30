// Smooth aim, for clips. Works out where to look next; the game decides when it may be used.
import { wrapPi, clamp, damp } from './core.js';
const S = { f: null, vy: 0, vp: 0, k: 0, wait: 0, y: 0, p: 0 }, E = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 };
export const aimed = S; export const drop = () => { S.f = null; S.vy = S.vp = S.k = 0; };
// a critically damped spring: quick to leave, soft to arrive, never past the mark
export function look(o, me, L, g, list, solids, dt) { // o: the settings
  const b = me.body, dead = S.f && !S.f.alive; E.x = b.x; E.y = b.y + L.eye; E.z = b.z; if (dead) { S.f = null; S.wait = .1; S.k = 0; } if ((S.wait -= dt) > 0) return null;
  const spot = f => { const c = f.body, d = Math.hypot(c.x - b.x, c.z - b.z), fl = g?.v ? d / g.v : 0, G = g?.shot === 'duck' ? 19 : 7; Q.x = c.x; Q.z = c.z; Q.y = c.y + (o.at === 'head' ? c.h - .2 : c.h * .64); S.d = d; S.y = Math.atan2(-(c.x + c.vx * fl - b.x), -(c.z + c.vz * fl - b.z)); S.p = Math.atan2(Q.y + (fl ? .5 * G * fl * fl - (g.shot === 'duck' ? 2.2 : .5) * fl : 0) - E.y, d); }, off = () => Math.hypot(wrapPi(S.y - L.yaw - L.ry), S.p - L.pitch - L.rp), ok = f => f !== me && f.alive && !f.gone && !(f.shield > 0);
  const cone = o.range * Math.PI / 180, keep = S.f; let best = null, bs = 1e9;
  for (const f of list) { if (!ok(f)) continue; spot(f); if (S.d < .4 || S.d > 110) continue; const a = off() * (f === keep ? .5 : 1); if (a > cone || a >= bs || !solids.sees(E, Q)) continue; best = f; bs = a; } // stays with whoever it already has
  if (best !== keep) { S.f = best; S.k = 0; S.vy *= .3; S.vp *= .3; } if (!best) return null; spot(best); S.k = Math.min(1, S.k + dt * 5);
  const c = best.body, d2 = Math.max(1, S.d * S.d), rx = c.x - b.x, rz = c.z - b.z, vx = c.vx - b.vx, vz = c.vz - b.vz, turn = clamp((rz * vx - rx * vz) / d2, -4, 4), T = (.03 + o.smooth * .032) * (1.6 - .6 * S.k); // how fast they cross your view, so it follows without trailing behind
  const ey = wrapPi(S.y - L.yaw - L.ry), ep = S.p - L.pitch - L.rp, w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), t = S.turn = damp(S.turn || 0, turn, 14, dt);
  const step = (err, v) => { const q = (v - w * err) * dt; return [err + (-err + q) * e, (v - w * q) * e]; }; let my, mp; [my, S.vy] = step(ey, S.vy); [mp, S.vp] = step(ep, S.vp); return { f: best, y: my + t * dt, p: mp };
}
