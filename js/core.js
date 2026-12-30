// Shared maths, collision primitives and the movement controller.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
// lets the page repaint mid-load; unlike setTimeout it is not throttled in background tabs
export const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
export function seeded(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- collision world ----------
   Solids are oriented boxes, upright cylinders and spheres. Everything the
   player touches, every bullet and the baked lighting use the same set. */
const CELL = 4, GRID = 24, HALF = CELL * GRID / 2;
export class Solids {
  constructor() { this.list = []; this.grid = Array.from({ length: GRID * GRID }, () => []); }
  // y is the bottom of the box
  box(x, y, z, w, h, d, yaw = 0, o = {}) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return this.push({ t: 0, x, y: y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, X: [c, 0, -s], Y: [0, 1, 0], Z: [s, 0, c], flat: true, ...o });
  }
  // sloped slab whose top surface runs from (x,y,z) up along yaw
  slope(x, y, z, yaw, width, run, rise, th = .5) {
    const a = Math.atan2(rise, run), L = Math.hypot(run, rise), s = Math.sin(yaw), c = Math.cos(yaw), ca = Math.cos(a), sa = Math.sin(a);
    const Z = [s * ca, sa, c * ca], Y = [-s * sa, ca, -c * sa], X = [c, 0, -s];
    return this.push({ t: 0, x: x + Z[0] * L / 2 - Y[0] * th / 2, y: y + Z[1] * L / 2 - Y[1] * th / 2, z: z + Z[2] * L / 2 - Y[2] * th / 2, hx: width / 2, hy: th / 2, hz: L / 2, X, Y, Z, flat: false });
  }
  cyl(x, y, z, r, h, o = {}) { return this.push({ t: 1, x, y: y + h / 2, z, r, hy: h / 2, ...o }); }
  // cut: only the part above this height exists (domes)
  sph(x, y, z, r, cut = -1e9) { return this.push({ t: 2, x, y, z, r, cut }); }
  push(p) {
    const e = [0, 0, 0];
    if (p.t === 0) for (let i = 0; i < 3; i++) e[i] = Math.abs(p.X[i]) * p.hx + Math.abs(p.Y[i]) * p.hy + Math.abs(p.Z[i]) * p.hz;
    else if (p.t === 1) { e[0] = e[2] = p.r; e[1] = p.hy; } else e.fill(p.r);
    p.br = Math.hypot(...e); p.ext = e;
    this.list.push(p);
    const lo = v => clamp(Math.floor((v + HALF) / CELL), 0, GRID - 1);
    for (let i = lo(p.x - e[0] - 1); i <= lo(p.x + e[0] + 1); i++) for (let j = lo(p.z - e[2] - 1); j <= lo(p.z + e[2] + 1); j++) this.grid[i * GRID + j].push(p);
    return p;
  }
  near(x, z) { return this.grid[clamp(Math.floor((x + HALF) / CELL), 0, GRID - 1) * GRID + clamp(Math.floor((z + HALF) / CELL), 0, GRID - 1)]; }

  // Separation between an upright capsule (foot at x,y,z) and one solid. Fills C.
  sep(p, x, y, z, r, h) {
    const lo = y + r, hi = y + h - r, dx = x - p.x, dz = z - p.z;
    if (p.t === 0 && p.flat) {
      const lx = dx * p.X[0] + dz * p.X[2], lz = dx * p.Z[0] + dz * p.Z[2], b0 = p.y - p.hy, b1 = p.y + p.hy;
      const ox = lx - clamp(lx, -p.hx, p.hx), oz = lz - clamp(lz, -p.hz, p.hz), oy = lo > b1 ? lo - b1 : hi < b0 ? hi - b0 : 0;
      const d = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (d > 1e-6) { const nx = ox / d, nz = oz / d; C.d = d - r; C.x = nx * p.X[0] + nz * p.Z[0]; C.y = oy / d; C.z = nx * p.X[2] + nz * p.Z[2]; return C.d; }
      const px = p.hx - Math.abs(lx), pz = p.hz - Math.abs(lz), up = b1 - lo, dn = hi - b0, m = Math.min(px, pz, up, dn);
      C.d = -m - r; C.x = C.y = C.z = 0;
      if (m === up) C.y = 1; else if (m === px) { const s = Math.sign(lx) || 1; C.x = s * p.X[0]; C.z = s * p.X[2]; }
      else if (m === pz) { const s = Math.sign(lz) || 1; C.x = s * p.Z[0]; C.z = s * p.Z[2]; } else C.y = -1;
      return C.d;
    }
    if (p.t === 0) {
      let best = 1e9;
      for (let k = 0; k < 3; k++) {
        const dy = lerp(lo, hi, k / 2) - p.y, { X, Y, Z } = p;
        const a = dx * X[0] + dy * X[1] + dz * X[2], b = dx * Y[0] + dy * Y[1] + dz * Y[2], c = dx * Z[0] + dy * Z[1] + dz * Z[2];
        let u = a - clamp(a, -p.hx, p.hx), v = b - clamp(b, -p.hy, p.hy), w = c - clamp(c, -p.hz, p.hz), d = Math.hypot(u, v, w), sd;
        if (d > 1e-6) { u /= d; v /= d; w /= d; sd = d - r; }
        else { sd = -(p.hy - Math.abs(b)) - r; u = w = 0; v = Math.sign(b) || 1; }
        if (sd < best) { best = sd; C.d = sd; C.x = u * X[0] + v * Y[0] + w * Z[0]; C.y = u * X[1] + v * Y[1] + w * Z[1]; C.z = u * X[2] + v * Y[2] + w * Z[2]; }
      }
      return best;
    }
    if (p.t === 1) {
      const q = Math.hypot(dx, dz) || 1e-6, b0 = p.y - p.hy, b1 = p.y + p.hy, o = Math.max(0, q - p.r), oy = lo > b1 ? lo - b1 : hi < b0 ? hi - b0 : 0, d = Math.hypot(o, oy);
      if (d > 1e-6) { C.d = d - r; C.x = o / d * dx / q; C.y = oy / d; C.z = o / d * dz / q; return C.d; }
      const pr = p.r - q, up = b1 - lo, dn = hi - b0, m = Math.min(pr, up, dn);
      C.d = -m - r; C.x = C.y = C.z = 0; if (m === up) C.y = 1; else if (m === pr) { C.x = dx / q; C.z = dz / q; } else C.y = -1;
      return C.d;
    }
    const cy = clamp(p.y, lo, hi); if (cy < p.cut) return C.d = 1e9;
    const dy = cy - p.y, d = Math.hypot(dx, dy, dz) || 1e-6;
    C.d = d - p.r - r; C.x = dx / d; C.y = dy / d; C.z = dz / d; return C.d;
  }
  clear(x, y, z, r = .38, h = 1.78, slack = .03) { for (const p of this.near(x, z)) if (this.sep(p, x, y, z, r, h) < -slack) return false; return true; }

  // Nearest hit along a unit ray. Rays starting inside a solid ignore it. Fills H.
  ray(ox, oy, oz, dx, dy, dz, max = 200, list = this.list) {
    H.t = max; H.p = null;
    for (const p of list) {
      if (p.clip) continue;
      const rx = p.x - ox, ry = p.y - oy, rz = p.z - oz, b = rx * dx + ry * dy + rz * dz, br = p.br;
      if (b < -br || b - br > H.t || rx * rx + ry * ry + rz * rz - b * b > br * br) continue;
      if (p.t === 0) {
        let t0 = -1e9, t1 = 1e9, ax = 0, sg = 1, ok = true;
        for (let i = 0; i < 3; i++) {
          const A = i === 0 ? p.X : i === 1 ? p.Y : p.Z, e = i === 0 ? p.hx : i === 1 ? p.hy : p.hz;
          const f = A[0] * rx + A[1] * ry + A[2] * rz, g = A[0] * dx + A[1] * dy + A[2] * dz;
          if (Math.abs(g) < 1e-9) { if (Math.abs(f) > e) { ok = false; break; } continue; }
          let a = (f - e) / g, c = (f + e) / g, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; }
          if (a > t0) { t0 = a; ax = i; sg = s; } if (c < t1) t1 = c;
          if (t0 > t1) { ok = false; break; }
        }
        if (ok && t0 > 0 && t0 < H.t) { const A = ax === 0 ? p.X : ax === 1 ? p.Y : p.Z; H.t = t0; H.p = p; H.x = A[0] * sg; H.y = A[1] * sg; H.z = A[2] * sg; }
      } else if (p.t === 1) {
        const a = dx * dx + dz * dz, fx = -rx, fz = -rz;
        if (a > 1e-9) {
          const hb = fx * dx + fz * dz, c = fx * fx + fz * fz - p.r * p.r, q = hb * hb - a * c;
          if (q > 0) { const t = (-hb - Math.sqrt(q)) / a, yy = oy + dy * t - p.y; if (t > 0 && t < H.t && Math.abs(yy) <= p.hy) { H.t = t; H.p = p; H.x = (fx + dx * t) / p.r; H.y = 0; H.z = (fz + dz * t) / p.r; } }
        }
        if (Math.abs(dy) > 1e-9) { const s = dy > 0 ? -1 : 1, t = (p.y + s * p.hy - oy) / dy; if (t > 0 && t < H.t) { const u = fx + dx * t, v = fz + dz * t; if (u * u + v * v <= p.r * p.r) { H.t = t; H.p = p; H.x = 0; H.y = s; H.z = 0; } } }
      } else {
        const q = b * b - (rx * rx + ry * ry + rz * rz) + p.r * p.r;
        if (q > 0) { const t = b - Math.sqrt(q); if (t > 0 && t < H.t && oy + dy * t >= p.cut) { H.t = t; H.p = p; H.x = (dx * t - rx) / p.r; H.y = (dy * t - ry) / p.r; H.z = (dz * t - rz) / p.r; } }
      }
    }
    return H.p !== null;
  }
  sees(a, b) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = Math.hypot(x, y, z) || 1; return !this.ray(a.x, a.y, a.z, x / d, y / d, z / d, d - .05); }
}
export const C = { d: 0, x: 0, y: 0, z: 0 };
export const H = { t: 0, p: null, x: 0, y: 0, z: 0 };

/* ---------- movement ---------- */
export const MOVE = {
  gravity: 21, jump: 7.7, accel: 95, friction: 9.5, air: 17, control: 5.2, cap: 15.5,
  slideBoost: 4.2, slideMax: 13.2, slideDrag: 3.6, slideCd: .85, r: .4, stand: 1.8, crouch: 1.15,
};
export class Body {
  constructor(solids) {
    this.w = solids; this.x = this.y = this.z = 0; this.vx = this.vy = this.vz = 0; this.px = this.py = this.pz = 0;
    this.yaw = 0; this.h = MOVE.stand; this.g = false; this.nx = 0; this.ny = 1; this.nz = 0;
    this.coyote = 0; this.sliding = false; this.slideCd = 0; this.wasCrouch = false; this.ev = 0; this.landV = 0; this.crouching = false;
  }
  put(x, y, z) { this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z; this.vx = this.vy = this.vz = 0; this.sliding = false; this.g = false; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  // ev bits: 1 jumped, 2 landed, 4 slide started
  step(dt, f, s, jump, crouch, max) {
    const M = this.m || MOVE; if (this.m) { max *= M.rush; if (this.y > M.sky && this.vy > 0) this.vy *= .9; } this.px = this.x; this.py = this.y; this.pz = this.z;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * f + cy * s, wz = -cy * f - sy * s; const wl = Math.hypot(wx, wz); if (wl > 1e-4) { wx /= wl; wz /= wl; }
    this.slideCd -= dt; let sp = this.speed;

    if (crouch) { this.h = M.crouch; this.crouching = true; }
    else if (this.crouching && this.w.clear(this.x, this.y + .02, this.z, M.r - .04, M.stand)) { this.h = M.stand; this.crouching = false; }
    if (this.g && crouch && !this.sliding && sp > 5.2) {
      this.sliding = true; this.ev |= 4;
      if (this.slideCd <= 0) { const t = Math.max(sp, Math.min(sp + M.slideBoost, M.slideMax)); this.vx *= t / sp; this.vz *= t / sp; sp = t; this.slideCd = M.slideCd; }
    }
    if (this.sliding && (!crouch || (this.g && sp < 3.6))) this.sliding = false;

    const canJump = this.g || this.coyote > 0; let jumped = false;
    if (jump && canJump) { this.vy = Math.max(M.jump, this.g && this.sliding ? this.vy + M.jump : M.jump); this.vy = Math.min(this.vy, M.jump + 1.5); this.g = false; this.coyote = 0; jumped = true; this.ev |= 1; }

    if (this.g) {
      if (this.sliding) {
        const k = Math.max(0, sp - M.slideDrag * (this.glide || 1) * dt) / (sp || 1); this.vx *= k; this.vz *= k;
        // gravity pulls you along slopes, so downhill slides build speed
        this.vx += this.nx * this.ny * M.gravity * 1.1 * dt; this.vz += this.nz * this.ny * M.gravity * 1.1 * dt;
        this.turn(wx, wz, wl, 2.4 * dt);
      } else {
        const top = crouch ? max * .5 : max, drop = Math.max(sp, 3) * M.friction * dt, k = sp > 0 ? Math.max(0, sp - drop) / sp : 0;
        this.vx *= k; this.vz *= k;
        if (wl > 1e-4) { const add = Math.min(top - (this.vx * wx + this.vz * wz), M.accel * dt); if (add > 0) { this.vx += wx * add; this.vz += wz * add; } }
      }
      this.vy = -(this.vx * this.nx + this.vz * this.nz) / this.ny;
    } else {
      if (wl > 1e-4) {
        const add = Math.min(max - (this.vx * wx + this.vz * wz), M.air * dt); if (add > 0) { this.vx += wx * add; this.vz += wz * add; }
        this.turn(wx, wz, wl, M.control * dt);
      }
      this.vy -= M.gravity * dt;
    }
    sp = this.speed; if (sp > M.cap) { const k = lerp(sp, M.cap, 1 - Math.exp(-3 * dt)) / sp; this.vx *= k; this.vz *= k; }

    const was = this.g, fall = this.vy;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.g = false; let best = .68;
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const p of this.w.near(this.x, this.z)) {
        const d = this.w.sep(p, this.x, this.y, this.z, M.r, this.h); if (d > .015) continue;
        if (C.y > best && !jumped) { best = C.y; this.g = true; this.nx = C.x; this.ny = C.y; this.nz = C.z; }
        if (d < 0) {
          this.x -= C.x * d; this.y -= C.y * d; this.z -= C.z * d; hit = true;
          const vn = this.vx * C.x + this.vy * C.y + this.vz * C.z; if (vn < 0) { this.vx -= C.x * vn; this.vy -= C.y * vn; this.vz -= C.z * vn; }
        }
      }
      if (!hit) break;
    }
    if (was && !this.g && !jumped && this.w.ray(this.x, this.y + .5, this.z, 0, -1, 0, .85, this.w.near(this.x, this.z)) && H.y > .68) {
      this.y = this.y + .5 - H.t + M.r * (1 / H.y - 1); this.g = true; this.nx = H.x; this.ny = H.y; this.nz = H.z;
    }
    if (M.bounce && this.g && !was && fall < -3) { this.vy = Math.min(16, -fall * M.bounce); this.g = false; jumped = true; this.ev |= 1; }
    if (this.g) { this.coyote = .09; if (!was && fall < -2.5) { this.ev |= 2; this.landV = -fall; } } else if (!jumped) this.coyote -= dt;
  }
  // rotate horizontal velocity towards the wish direction without losing speed
  turn(wx, wz, wl, k) {
    const sp = this.speed; if (wl < 1e-4 || sp < .5) return; const d = (this.vx * wx + this.vz * wz) / sp; if (d <= 0) return;
    let x = this.vx / sp + wx * k * d, z = this.vz / sp + wz * k * d; const l = Math.hypot(x, z); this.vx = x / l * sp; this.vz = z / l * sp;
  }
}
