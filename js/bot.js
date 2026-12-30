// Bot brain. Bots use exactly the same movement code as the player; they only choose the inputs.
import { clamp, damp, lerp, rand, pick, wrapPi, MOVE } from './core.js';
import { GUNS } from './stats.js';
export const SKILL = { easy: { react: .6, err: .062, turn: 5, dmg: .5, see: 38 }, normal: { react: .38, err: .038, turn: 8, dmg: .7, see: 55 }, hard: { react: .2, err: .02, turn: 13, dmg: .95, see: 80 } };
const E = { x: 0, y: 0, z: 0 }, F = { x: 0, y: 0, z: 0 };
export class Brain {
  constructor(me, game) { this.me = me; this.G = game; this.reset(); }
  reset() { this.path = null; this.pi = 0; this.tgt = null; this.vis = false; this.seen = 0; this.sense = rand(.12); this.lost = 0; this.stuck = 0; this.sx = 1; this.strT = 0; this.crT = 0; this.jT = rand(1, 3); this.burst = 0; this.rest = 0; this.bq = 0; this.nx = rand(9); this.repath = 0; this.wait = .25; this.hunt = null; }
  hurtBy(a) { if (!this.vis && a && a.alive) { this.tgt = a; this.hunt = { x: a.body.x, y: a.body.y, z: a.body.z }; this.path = null; this.lookT = 1; } }
  hear(a) { if (this.vis || this.tgt) return; this.hunt = { x: a.body.x, y: a.body.y, z: a.body.z }; this.path = null; }
  think(dt) {
    const { me, G } = this, b = me.body, S = G.skill(); this.nx += dt; this.wait -= dt; E.x = b.x; E.y = b.y + b.h - .18; E.z = b.z;
    if ((this.sense -= dt) <= 0) {
      this.sense = .11 + rand(.05); let best = null, bs = 1e9; const lx = -Math.sin(b.yaw), lz = -Math.cos(b.yaw);
      for (const o of G.fighters) { if (o === me || !o.alive || o.shield > 0) continue; const c = o.body, dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz, c.y - b.y); if (d > S.see) continue; const dot = (dx * lx + dz * lz) / (Math.hypot(dx, dz) || 1); if (dot < .1 && d > 5 && o !== this.tgt) continue; const sc = d * (o === this.tgt ? .7 : 1); if (sc > bs) continue; F.x = c.x; F.y = c.y + c.h * .72; F.z = c.z; if (G.solids.sees(E, F)) { best = o; bs = sc; } }
      if (best) { if (best !== this.tgt) this.seen = 0; this.tgt = best; this.vis = true; this.lost = 0; } else { if (this.vis && this.tgt) { this.hunt = { x: this.tgt.body.x, y: this.tgt.body.y, z: this.tgt.body.z }; this.path = null; } this.vis = false; }
    }
    if (this.tgt && !this.tgt.alive) { this.tgt = null; this.vis = false; } if (this.vis) this.seen += dt; else { this.seen = Math.max(0, this.seen - dt); this.lost += dt; if (this.lost > 3) this.tgt = null; }
    // route
    this.repath -= dt; if (!this.path && this.repath <= 0 && G.pathBudget > 0) {
      G.pathBudget--; this.repath = .4; let goal = this.hunt; this.hunt = null;
      if (!goal) { const o = pick(G.fighters.filter(f => f !== me && f.alive)), n = pick(G.nav.nodes); goal = o && Math.random() < .55 ? o.body : n; } this.path = G.nav.path(b, goal); this.pi = 1; this.best = 1e9; this.stuck = 0;
    }
    let wx = 0, wz = 0, jump = false, crouch = false;
    if (this.path) {
      const P = this.path; let n = P[this.pi]; while (n && Math.hypot(n.x - b.x, n.z - b.z) < (P[this.pi + 1]?.jump ? .5 : .95) && Math.abs(n.y - b.y) < 1.6) { n = P[++this.pi]; this.best = 1e9; this.stuck = 0; }
      if (!n) this.path = null; else { const d = Math.hypot(n.x - b.x, n.z - b.z); wx = (n.x - b.x) / d; wz = (n.z - b.z) / d; if (n.jump && d < 1.7 && b.g) jump = true; if (d < this.best - .08) { this.best = d; this.stuck = 0; } else if ((this.stuck += dt) > .55) { jump = true; if (this.stuck > 1.1) { this.path = null; } } }
    }
    const T = this.vis && this.tgt, Gn = GUNS[me.gun], blade = me.blade || (G.oneShot && me.ammo <= 0); let ty = b.yaw, tp = 0, d = 99;
    if (T) {
      const c = T.body, fl = Gn.v ? Math.hypot(c.x - b.x, c.z - b.z) / Gn.v : 0, dx = c.x - b.x + c.vx * fl, dz = c.z - b.z + c.vz * fl, dy = (Gn.v ? .5 * (Gn.shot === 'duck' ? 19 : 7) * fl * fl - (Gn.shot === 'duck' ? 2.2 : .5) * fl : 0) + c.y + c.h * (me.gun === 'sniper' ? .66 : .74) - E.y; d = Math.hypot(dx, dz); const move = Math.hypot(c.vx - b.vx, c.vz - b.vz), er = S.err * (1 + 1.8 * Math.exp(-this.seen * 1.6)) * (1 + move * .05) * (Gn.scope ? .62 : 1);
      ty = Math.atan2(-dx, -dz) + er * (Math.sin(this.nx * 2.3) + .6 * Math.sin(this.nx * 5.1 + 1)); tp = Math.atan2(dy, d) + er * .55 * Math.sin(this.nx * 3.1 + 2);
      this.strT -= dt; if (this.strT <= 0) { this.strT = rand(.3, .95); this.sx = Math.random() < .5 ? -1 : 1; } const want = blade ? 0 : Gn.far < 20 ? 6 : Gn.scope ? 24 : 13, app = clamp((d - want) / 5, -1, 1), ux = dx / (d || 1), uz = dz / (d || 1), k = blade ? .25 : d < 28 ? .85 : .35; if (blade) { wx = ux; wz = uz; } wx = lerp(wx, ux * app * .6 - uz * this.sx, k); wz = lerp(wz, uz * app * .6 + ux * this.sx, k);
      // don't strafe off a ledge or into a wall
      const px = b.x + b.vx * .22 + wx * .9, pz = b.z + b.vz * .22 + wz * .9; if (b.g && !G.solids.ray(px, b.y + .7, pz, 0, -1, 0, 5, G.solids.near(px, pz))) { this.sx *= -1; this.edge = .35; this.ex = b.x - px; this.ez = b.z - pz; } if (this.edge > 0) { this.edge -= dt; const l = Math.hypot(this.ex, this.ez) || 1; wx = this.ex / l; wz = this.ez / l; this.crT = 0; this.jT = Math.max(this.jT, .4); }
    } else if (this.lookT > 0 && this.tgt) { this.lookT -= dt; ty = Math.atan2(-(this.tgt.body.x - b.x), -(this.tgt.body.z - b.z)); } else if (wx || wz) { ty = Math.atan2(-wx, -wz); const n = this.path?.[this.pi]; if (n) tp = clamp((n.y - b.y) * .22, -.5, .5); }
    // and never carry speed out over the water
    if (b.speed > 2 && !(this.path?.[this.pi]?.jump && !T)) { const q = b.g ? .32 : .5, px = b.x + b.vx * q, pz = b.z + b.vz * q; if (!G.solids.ray(px, b.y + .7, pz, 0, -1, 0, 30, G.solids.near(px, pz))) { wx = -b.vx / b.speed; wz = -b.vz / b.speed; this.crT = 0; this.jT = Math.max(this.jT, .4); this.sx *= -1; } }
    const dyaw = wrapPi(ty - b.yaw), rate = T ? S.turn : 7; b.yaw = wrapPi(b.yaw + clamp(dyaw * rate * dt, -9 * dt, 9 * dt)); me.pitch += clamp((tp - me.pitch) * rate * dt, -6 * dt, 6 * dt);
    this.jT -= dt; if (this.jT <= 0 && b.g && b.speed > 5) { this.jT = T ? rand(1, 3.4) : rand(1.2, 4); if (Math.random() < .55) this.crT = rand(.35, .75); else jump = true; } if (this.crT > 0) { this.crT -= dt; crouch = true; if (this.crT <= 0) jump = Math.random() < .6; }
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw); b.step(dt, clamp(-(wx * s + wz * c), -1, 1), clamp(wx * c - wz * s, -1, 1), jump, crouch, blade ? 8.6 : 7.7 * Gn.move);
    // trigger discipline
    this.rest -= dt; if (blade) { if (T && d < 2.4 && me.cd <= 0 && this.seen > .2 && Math.abs(dyaw) < .6) G.melee(me); return; } if (T && this.wait <= 0 && this.seen > S.react * (T.sly || 1) && Math.abs(dyaw) < .05 + .45 / (d + 1) && d < (Gn.range || Gn.far) * 2.2) { if (d < 2.1 && me.cd <= 0) G.melee(me); else if (this.bq > 0) { if (me.cd <= 0 && me.rel <= 0) { G.fire(me); if (!--this.bq) this.rest = Gn.gap + rand(.1, .35); } } else if (this.rest <= 0 && me.cd <= 0 && me.rel <= 0) { G.fire(me); if (Gn.burst) this.bq = Gn.burst - 1; else if (!Gn.auto) this.rest = rand(.05, .3) + (Gn.scope ? .5 : 0); else if (++this.burst > (d > 18 ? 4 : 11)) { this.burst = 0; this.rest = rand(.22, .5); } } }
    if (me.ammo <= 0 && me.rel <= 0) { this.bq = 0; G.reload(me); }
  }
}
