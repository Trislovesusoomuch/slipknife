// Things that leave your hand: a knife that flies point first and sticks, and a grenade that bounces.
import * as THREE from 'three';
import { C, H } from './core.js';
import { Parts, partsMaterial, lathe } from './geo.js';
import { gunModel } from './guns.js';
import { duckling } from './arsenal.js';
import { knifeModel, finishMaterial, GRIPS } from './view.js';
const X = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, -1);
export class Thrown {
  constructor(scene, env) {
    this.scene = scene; this.env = env; this.mat = partsMaterial(env); this.l = [];
    const p = new Parts(), st = { c: 0xb9c0ca, metal: 1, rough: .3 }; p.add(lathe([[1e-3, -.05], [.022, -.046], [.036, -.03], [.041, 0], [.037, .028], [.024, .044], [.016, .05], [.016, .062], [1e-3, .064]], 26, true), { c: 0x3e5a3a, rough: .5, metal: .2 }); p.add(new THREE.TorusGeometry(.0405, .003, 8, 30), { c: 0xff5a3c, rough: .4, rot: [Math.PI / 2, 0, 0] }); p.add(new THREE.CylinderGeometry(.0125, .0125, .022, 18), { ...st, at: [0, .07, 0] }); p.add(new THREE.BoxGeometry(.012, .062, .006), { ...st, at: [.026, .05, 0], rot: [0, 0, .42] }); p.add(new THREE.TorusGeometry(.012, .0018, 6, 18), { ...st, at: [-.022, .075, 0] }); this.nade = p.build();
  }
  // by: who threw it, when it was somebody else
  knife(o, d, fin, grip, by) {
    const k = knifeModel('stiletto', finishMaterial(fin, this.env), this.mat, GRIPS[grip][1]).root, g = new THREE.Group(), t = new THREE.Group(); k.position.y = -.05; t.add(k); g.add(t); k.traverse(m => { if (m.isMesh) m.layers.enable(1); });
    this.scene.add(g); this.l.push({ kind: 'knife', by, g, t, x: o.x, y: o.y, z: o.z, vx: d.x * 38, vy: d.y * 38 + 1.6, vz: d.z * 38, a: 0, life: 9 });
  }
  frag(o, d, body, by) { const g = new THREE.Mesh(this.nade, this.mat); g.layers.enable(1); this.scene.add(g); this.l.push({ kind: 'frag', by, g, x: o.x, y: o.y, z: o.z, vx: d.x * 17 + body.vx * .5, vy: d.y * 17 + 3.4, vz: d.z * 17 + body.vz * .5, a: 0, life: 1.65 }); }
  // crossbow bolt: s is where the eye is, so it goes where you aim, while m is the muzzle it seems to leave from
  bolt(s, m, d, G) { const g = new THREE.Group(), e = new THREE.Mesh(gunModel('bow').mag, this.mat); e.position.set(0, -.0655, .5); g.add(e); g.scale.setScalar(1.25); e.layers.enable(1); this.scene.add(g); this.l.push({ kind: 'bolt', G, g, x: s.x, y: s.y, z: s.z, ox: m.x - s.x, oy: m.y - s.y, oz: m.z - s.z, vx: d.x * G.v, vy: d.y * G.v + .5, vz: d.z * G.v, a: 0, life: 5 }); }
  duck(s, m, d, G, body) { const g = new THREE.Mesh(duckling(), this.mat); g.layers.enable(1); g.scale.setScalar(1.7); this.scene.add(g); this.l.push({ kind: 'duck', G, g, x: s.x, y: s.y, z: s.z, ox: m.x - s.x, oy: m.y - s.y, oz: m.z - s.z, vx: d.x * G.v + body.vx * .4, vy: d.y * G.v + 2.2, vz: d.z * G.v + body.vz * .4, a: 0, sq: 0, life: 2.1 }); }
  clear() { for (const o of this.l) this.scene.remove(o.g); this.l.length = 0; }
  // cb: trace(x,y,z,dx,dy,dz,max) -> {f, t, head}, stick, bounce, boom, struck
  update(dt, S, cb) {
    for (let i = this.l.length - 1; i >= 0; i--) {
      const o = this.l[i]; o.life -= dt; if (o.ox !== undefined) { const k = Math.exp(-11 * dt); o.ox *= k; o.oy *= k; o.oz *= k; }
      if (o.kind === 'bolt' && !o.stuck) {
        o.vy -= 7 * dt; const sp = Math.hypot(o.vx, o.vy, o.vz), dx = o.vx / sp, dy = o.vy / sp, dz = o.vz / sp, r = cb.trace(o.x, o.y, o.z, dx, dy, dz, sp * dt + .05, o);
        if (r.f) { cb.struck(r.f, r.head, o.x + dx * r.t, o.y + dy * r.t, o.z + dz * r.t, dx, dz, o); o.life = 0; } else if (r.t < sp * dt + .04 && H.p) { o.stuck = true; o.life = 7; o.ox = o.oy = o.oz = 0; o.x += dx * (r.t + .1); o.y += dy * (r.t + .1); o.z += dz * (r.t + .1); cb.stick(o.x - dx * .1, o.y - dy * .1, o.z - dz * .1, H.x, H.y, H.z); } else { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; cb.trail(o); }
        o.g.quaternion.setFromUnitVectors(FW, v.set(dx, dy, dz)); o.g.position.set(o.x + o.ox, o.y + o.oy, o.z + o.oz);
      } else if (o.kind === 'knife' && !o.stuck) {
        o.vy -= 11 * dt; const sp = Math.hypot(o.vx, o.vy, o.vz), dx = o.vx / sp, dy = o.vy / sp, dz = o.vz / sp, r = cb.trace(o.x, o.y, o.z, dx, dy, dz, sp * dt + .12, o);
        if (r.f) { cb.struck(r.f, r.head, o.x + dx * r.t, o.y + dy * r.t, o.z + dz * r.t, dx, dz); o.life = 0; }
        else if (r.t < sp * dt + .1 && H.p) { o.stuck = true; o.life = 6; o.x += dx * (r.t - .1); o.y += dy * (r.t - .1); o.z += dz * (r.t - .1); o.a = 0; cb.stick(o.x + dx * .1, o.y + dy * .1, o.z + dz * .1, H.x, H.y, H.z); }
        else { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += dt * 26; }
        q.setFromUnitVectors(up, v.set(dx, dy, dz)); o.g.quaternion.copy(q); o.t.rotation.x = o.a; o.g.position.set(o.x, o.y, o.z);
      } else if (o.kind === 'frag' || o.kind === 'duck') {
        const dk = o.kind === 'duck', e = dk ? .74 : .45;
        o.vy -= 19 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; let hit = 0;
        for (const p of S.near(o.x, o.z)) { const d = S.sep(p, o.x, o.y - .06, o.z, .06, .12); if (d >= 0) continue; const nx = C.x, ny = C.y, nz = C.z; o.x -= nx * d; o.y -= ny * d; o.z -= nz * d; const n = o.vx * nx + o.vy * ny + o.vz * nz; if (n < 0) { hit = Math.max(hit, -n); o.vx = (o.vx - nx * n * (1 + e)) * (dk ? .9 : .8); o.vy = (o.vy - ny * n * (1 + e)) * (dk ? .95 : .8); o.vz = (o.vz - nz * n * (1 + e)) * (dk ? .9 : .8); } }
        if (hit > 1.4) cb.bounce(o, Math.min(1, hit / 9));
        if (dk) { if (hit > 1.4) o.sq = 1; o.sq *= Math.exp(-9 * dt); o.a += dt; o.g.scale.set(1.7 * (1 + o.sq * .35), 1.7 * (1 - o.sq * .45), 1.7 * (1 + o.sq * .35)); o.g.position.set(o.x + o.ox, o.y + o.oy, o.z + o.oz); o.g.rotation.set(Math.sin(o.a * 14) * .25, Math.atan2(-o.vx, -o.vz), Math.sin(o.a * 11) * .3); if (cb.near(o)) o.life = 0; }
        else { o.a += dt * Math.hypot(o.vx, o.vz) * 3; o.g.position.set(o.x, o.y, o.z); o.g.quaternion.setFromAxisAngle(X, o.a); } if (o.life <= 0) cb.boom(o);
      }
      if (o.life <= 0) { this.scene.remove(o.g); this.l.splice(i, 1); }
    }
  }
}
