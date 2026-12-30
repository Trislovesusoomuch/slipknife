// Small procedural geometry kit: rounded boxes, lathes, arches, and batches with baked light.
import * as THREE from 'three';
import { camoTex, detailTex, CAMOS } from './tex.js';
const axis = (half, r, step, k = 1) => {
  r = Math.min(r, half * .98); const a = [], e = []; for (let i = k; i > 0; i--) e.push(Math.tan(i / k * Math.PI / 4) * r); for (const q of e) a.push(-half + r - q); const n = Math.max(1, Math.round((half - r) * 2 / step));
  for (let i = 0; i <= n; i++) a.push(-half + r + (half - r) * 2 * i / n); for (const q of e.reverse()) a.push(half - r + q); return a;
};
// k: how many facets round each corner off
export function rbox(w, h, d, r = .06, step = 1, k = 1) {
  const H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map(v => v * .98)), L = H.map(v => axis(v, R, step, k)), p = [], n = [], ix = [];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, A = L[u], B = L[v], base = p.length / 3;
    for (const a of A) for (const b of B) {
      const q = [0, 0, 0]; q[ax] = s * H[ax]; q[u] = a; q[v] = b;
      const c = q.map((t, i) => Math.max(-H[i] + R, Math.min(H[i] - R, t))), e = q.map((t, i) => t - c[i]), l = Math.hypot(...e) || 1;
      for (let i = 0; i < 3; i++) { p.push(c[i] + e[i] / l * R); n.push(e[i] / l); }
    }
    for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) {
      const a = base + i * B.length + j, b = a + B.length; s > 0 ? ix.push(a, b, a + 1, b, b + 1, a + 1) : ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { p, n, ix };
}
// profile: [[radius, y], ...] bottom to top. smooth joins normals along the profile.
export function lathe(prof, seg = 24, smooth = false) {
  const p = [], n = [], ix = [], N = prof.map((_, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l];
  });
  const strip = (a, b, na, nb) => {
    const base = p.length / 3;
    for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(a[0] * c, a[1], a[0] * s, b[0] * c, b[1], b[0] * s); n.push(na[0] * c, na[1], na[0] * s, nb[0] * c, nb[1], nb[0] * s); }
    for (let i = 0; i < seg; i++) { const k = base + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  };
  for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i], b = prof[i + 1]; if (smooth) { strip(a, b, N[i], N[i + 1]); continue; }
    const x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1, k = [x / l, y / l]; strip(a, b, k, k);
  }
  return { p, n, ix };
}
// plain sharp-edged box for small trim, cut up every `step` metres so baked light can vary along it
export function cube(w, h, d, step = 3) {
  const p = [], n = [], ix = [], S = [w, h, d];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, U = Math.max(1, Math.round(S[u] / step)), V = Math.max(1, Math.round(S[v] / step)), b = p.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const q = [0, 0, 0], m = [0, 0, 0]; q[a] = s * S[a] / 2; q[u] = (i / U - .5) * S[u]; q[v] = (j / V - .5) * S[v]; m[a] = s; p.push(...q); n.push(...m); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const k = b + i * (V + 1) + j, l = k + V + 1; s > 0 ? ix.push(k, l, k + 1, l, l + 1, k + 1) : ix.push(k, k + 1, l, l, k + 1, l + 1); } }
  return { p, n, ix };
}
export const dome = (r, squash = 1, seg = 32, rings = 10) => lathe(Array.from({ length: rings + 1 }, (_, i) => { const a = i / rings * Math.PI / 2; return [Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r * squash]; }), seg, true);
export const ball = (r, seg = 12, rings = 8, sy = 1) => lathe(Array.from({ length: rings + 1 }, (_, i) => { const a = i / rings * Math.PI - Math.PI / 2; return [Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r * sy]; }), seg, true);
// wall piece above a round-topped opening: springs at y=0, fills up to `top`
export function arch(w, top, d, nx = 18, ny = 3) {
  const R = w / 2, p = [], n = [], ix = [], X = Array.from({ length: nx + 1 }, (_, i) => -Math.cos(i / nx * Math.PI) * R), yy = x => Math.sqrt(Math.max(0, R * R - x * x));
  for (const s of [1, -1]) {
    const b = p.length / 3;
    for (const x of X) for (let j = 0; j <= ny; j++) { const y = yy(x); p.push(x, y + (top - y) * j / ny, s * d / 2); n.push(0, 0, s); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = b + i * (ny + 1) + j, c = a + ny + 1; s > 0 ? ix.push(a, c, a + 1, c, c + 1, a + 1) : ix.push(a, a + 1, c, c, a + 1, c + 1); }
  }
  const b = p.length / 3; for (const x of X) for (const s of [-1, 1]) { const y = yy(x); p.push(x, y, s * d / 2); n.push(-x / R, -y / R, 0); }
  for (let i = 0; i < nx; i++) { const a = b + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  return { p, n, ix };
}
// round-topped slab for windows and doors, centred, facing +z
export function panel(w, h, d, seg = 14) {
  const o = [[-w / 2, -h / 2], [w / 2, -h / 2]], p = [], n = [], ix = [], y = h / 2 - w / 2; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI; o.push([Math.cos(a) * w / 2, y + Math.sin(a) * w / 2]); }
  p.push(0, 0, d / 2); n.push(0, 0, 1); for (const q of o) { p.push(q[0], q[1], d / 2); n.push(0, 0, 1); } for (let i = 0; i < o.length; i++) ix.push(0, i + 1, (i + 1) % o.length + 1);
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1, k = p.length / 3; for (const [q, s] of [[a, 1], [b, 1], [a, -1], [b, -1]]) { p.push(q[0], q[1], s * d / 2); n.push(x / l, z / l, 0); } ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } return { p, n, ix };
}
// half-round moulding over an opening
export function hoop(r, t, seg = 16, k = 7) { const p = [], n = [], ix = []; for (let i = 0; i <= seg; i++) for (let j = 0; j <= k; j++) { const a = i / seg * Math.PI, b = j / k * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); p.push(Math.cos(a) * (r + c * t), Math.sin(a) * (r + c * t), s * t); n.push(Math.cos(a) * c, Math.sin(a) * c, s); } for (let i = 0; i < seg; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } return { p, n, ix }; }
// barrel vault: a half-round roof running along z
export function vault(w, len, sq = 1, seg = 16) { const p = [], n = [], ix = [], r = w / 2; for (const z of [-len / 2, len / 2]) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI; p.push(Math.cos(a) * r, Math.sin(a) * r * sq, z); n.push(Math.cos(a) * sq, Math.sin(a), 0); } for (let i = 0; i < seg; i++) ix.push(i, i + 1, i + seg + 1, i + 1, i + seg + 2, i + seg + 1); for (const s of [-1, 1]) { const b = p.length / 3; p.push(0, 0, s * len / 2); n.push(0, 0, s); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI; p.push(Math.cos(a) * r, Math.sin(a) * r * sq, s * len / 2); n.push(0, 0, s); } for (let i = 1; i <= seg; i++) s > 0 ? ix.push(b, b + i, b + i + 1) : ix.push(b, b + i + 1, b + i); } return { p, n, ix }; }
// hand-smoothed plaster where a wall meets the ground: runs along x, spreads towards +z
export function cove(len, r = .34, seg = 5) { const p = [], n = [], ix = [], m = Math.max(1, Math.round(len / 1.3)); for (let i = 0; i <= m; i++) for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI / 2, x = (i / m - .5) * len; p.push(x, r - Math.cos(a) * r, r - Math.sin(a) * r); n.push(0, Math.cos(a), Math.sin(a)); } for (let i = 0; i < m; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } return { p, n, ix }; }
export function toThree(g) {
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setIndex(g.ix); return b;
}
const col = new THREE.Color();
const white = { l: 'smooth', c: 0xffffff };
export class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.ix = []; this.bake = []; this.names = []; }
  // m: a surface from the kit, or a plain colour
  add(g, x, y, z, yaw = 0, m = white, bake = true, basis) {
    const s = Math.sin(yaw), c = Math.cos(yaw), b = this.p.length / 3; col.set(m.l ? m.c : m); const lay = m.l || 'smooth'; let li = this.names.indexOf(lay); if (li < 0) li = this.names.push(lay) - 1;
    const X = basis?.X || [c, 0, -s], Y = basis?.Y || [0, 1, 0], Z = basis?.Z || [s, 0, c];
    for (let i = 0; i < g.p.length; i += 3) {
      const a = g.p[i], q = g.p[i + 1], d = g.p[i + 2], A = g.n[i], Q = g.n[i + 1], D = g.n[i + 2];
      this.p.push(x + a * X[0] + q * Y[0] + d * Z[0], y + a * X[1] + q * Y[1] + d * Z[1], z + a * X[2] + q * Y[2] + d * Z[2]);
      this.n.push(A * X[0] + Q * Y[0] + D * Z[0], A * X[1] + Q * Y[1] + D * Z[1], A * X[2] + Q * Y[2] + D * Z[2]); this.c.push(col.r, col.g, col.b); this.l.push(li); this.bake.push(bake ? 1 : 0);
    }
    for (const i of g.ix) this.ix.push(b + i);
  }
}

/* Hard-surface collector: many parts, one draw call. Each part carries its own colour, metalness and roughness. */
const M = new THREE.Matrix4(), Nm = new THREE.Matrix3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
export class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.b = []; this.f = []; }
  add(g, o = {}) {
    const PT = o.paint; if (g.p) g = toThree(g); const src = g; g = g.index ? g.toNonIndexed() : g; g.userData = src.userData;
    const { at = [0, 0, 0], rot = [0, 0, 0], s = 1, c = 0xffffff, metal = 0, rough = .6, bone = 0, camo = 0, wear } = o, ew = wear ?? (g.userData.edge ? (metal > .5 ? 1 : .55) : 0);
    M.compose(V.set(...at), Q.setFromEuler(E.set(...rot)), Array.isArray(s) ? S.set(...s) : S.setScalar(s)); Nm.getNormalMatrix(M); col.set(c);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(Nm).normalize(); this.n.push(V.x, V.y, V.z);
      if (PT) { const q = PT(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)); col.set(q); } this.c.push(col.r, col.g, col.b); const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)), bev = Math.max(nx, ny, nz) < .96 && nx > .12 && nx < .97 ? 1 : 0; this.m.push(metal, rough, camo, ew * bev); this.b.push(bone, 0, 0, 0); this.f.push(1, 0, 0, 0);
    }
    return this;
  }
  build(skin = false) {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('color', new F(this.c, 3)); g.setAttribute('mr', new F(this.m, 4));
    if (skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.b, 4)); g.setAttribute('skinWeight', new F(this.f, 4)); }
    return g;
  }
}
// One material for hard goods and cloth. Every part brings colour, metalness, roughness, whether it
// takes a camo and whether its edges wear. The camo is projected on in object space, so it needs no UVs.
let nv; const noVol = () => { if (!nv) { nv = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); nv.needsUpdate = true; } return nv; };
export function partsMaterial(env, o = {}, fine = false, body = false) {
  const m = new THREE[fine ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial']({ vertexColors: true, envMap: env, metalness: 1, roughness: 1, ...(fine ? { clearcoat: 1, clearcoatRoughness: .12 } : {}), ...o });
  const u = m.u = { uCam: { value: camoTex('none') }, uDet: { value: detailTex() }, uP: { value: new THREE.Vector4(0, 0, .4, 0) }, uT: { value: 0 }, uI: { value: 0 }, uB: { value: fine ? 1 : 0 }, uH: { value: new THREE.Vector2() }, uV: { value: noVol() }, uV0: { value: new THREE.Vector3() }, uV1: { value: new THREE.Vector3() }, uVk: { value: 0 }, uC2: { value: camoTex('none') }, uC3: { value: camoTex('none') }, uP2: { value: new THREE.Vector4(0, 0, .4, 0) }, uP3: { value: new THREE.Vector4(0, 0, .4, 0) }, uX: { value: new THREE.Vector4() } }; // a second and third camo, for the vest and the helmet
  m.camos = (a, b, c) => { m.camo(a); [[b, u.uC2, u.uP2, 0], [c, u.uC3, u.uP3, 1]].forEach(([id, t, p, k]) => { const q = CAMOS[id] || CAMOS.none; t.value = camoTex(id); p.value.set(q.paint || q.art ? 1 : 0, q.m, q.r, q.glow || 0); u.uX.value.setComponent(k, q.iri || 0); m.sc2 = m.sc2 || [0, 0]; m.sc2[k] = q.scroll || 0; }); return m; };
  m.vol = g => { const v = g.vol; u.uV.value = v.t; u.uV0.value = v.min; u.uV1.value = v.inv; u.uVk.value = 1; };
  m.camo = id => { const c = CAMOS[id] || CAMOS.none; u.uCam.value = camoTex(id); u.uP.value.set(c.paint || c.art ? 1 : 0, c.m, c.r, c.glow || 0); u.uI.value = c.iri || 0; m.scroll = c.scroll || 0; return m; }; m.tick = t => { u.uT.value = t * (m.scroll || 0) % 1; if (m.sc2) { u.uX.value.z = t * m.sc2[0] % 1; u.uX.value.w = t * m.sc2[1] % 1; } };
  m.customProgramCacheKey = () => 'parts' + fine + body;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); if (body) { s.uniforms.uP0 = u.uP; s.uniforms.uT0 = u.uT; s.uniforms.uI0 = u.uI; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mr;varying vec4 vMr;varying vec3 vOp,vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr=mr;vOp=position;vOn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMr;varying vec3 vOp,vOn;uniform sampler2D uCam,uDet;uniform vec4 ${body ? 'uP0' : 'uP'};uniform float ${body ? 'uT0,uB,uI0;uniform sampler2D uC2,uC3;uniform vec4 uP2,uP3,uX;vec4 uP;float uT,uI' : 'uT,uB,uI'};${fine ? 'uniform highp sampler3D uV;uniform vec3 uV0,uV1;uniform float uVk;uniform vec2 uH;' : ''}
      vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 tw=pow(abs(normalize(vOn)),vec3(5.));tw/=tw.x+tw.y+tw.z;vec4 dtl=tri(uDet,vOp*(uB>.5?6.5:3.),tw);${body ? 'uP=vMr.z>2.5?uP3:vMr.z>1.5?uP2:uP0;uI=vMr.z>2.5?uX.y:vMr.z>1.5?uX.x:uI0;uT=vMr.z>2.5?uX.w:vMr.z>1.5?uX.z:uT0;float cK=min(vMr.z,1.)*uP.x;vec3 cq=vOp*2.3+vec3(0.,uT,uT);vec4 cm=vMr.z>2.5?tri(uC3,cq*1.5,tw):vMr.z>1.5?tri(uC2,cq,tw):tri(uCam,cq,tw);' : 'float cK=vMr.z*uP.x;vec4 cm=tri(uCam,vOp*(uB>.5?4.6:2.3)+vec3(0.,uT,uT),tw);'}
      if(uI>0.){float ff=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));vec3 ir=.5+.5*cos(6.283*(ff*1.3+dot(vOp,vec3(2.1,1.7,1.3))*(uB>.5?1.6:.7)+cm.r*.55)-vec3(0.,2.1,4.2));cm.rgb=mix(cm.rgb,ir*ir*(.25+.95*max(cm.r,cm.g)),uI);}
      diffuseColor.rgb=mix(diffuseColor.rgb,cm.rgb,cK);float wear=vMr.w*smoothstep(.5,.62,dtl.r+dtl.g*.25)*(1.-cK*uP.y*.8);diffuseColor.rgb=mix(diffuseColor.rgb*(.9+dtl.r*.2),vec3(.5,.51,.53),wear*.75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(mix(vMr.y,' + (body ? 'max(uP.z,vMr.y*.75*(1.-uP.y))' : 'uP.z') + ',cK)+(dtl.r-.5)*.28+dtl.g*.16*uB,.34,wear*.8),.04,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(mix(vMr.x>1.5?0.:vMr.x,uP.y,cK),.95,wear*.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uB>.5${body ? '||length(vViewPosition)<9.' : ''}){float cloth=smoothstep(.7,.85,vMr.y)*(1.-vMr.x)*(1.-cK*${body ? '.35' : '1.'});vec4 fg=tri(uDet,vOp*13.,tw);float br=tri(uDet,vOp*vec3(34.,34.,2.2),tw).b;float hh=(dtl.b*.35-dtl.g*.5)*.00016+fg.b*cloth*.00042+br*vMr.x*(1.-cK)*.00005+fg.b*(1.-vMr.x)*smoothstep(.5,.62,vMr.y)*(1.-cloth)*(1.-cK)*.00016;vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),A=cross(Y,normal),B=cross(normal,X);float D=dot(X,A);normal=normalize(abs(D)*normal-sign(D)*(dFdx(hh)*A+dFdy(hh)*B));}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cm.rgb*cm.a*uP.w*cK;' + 'if(vMr.x>1.5)totalEmissiveRadiance+=diffuseColor.rgb*(vMr.x-1.)*3.;' + (fine ? 'if(uH.y>0.){float hz=uH.y*smoothstep(.11,0.,vOp.z-uH.x)*min(1.,vMr.x);totalEmissiveRadiance+=mix(vec3(1.6,.12,.01),vec3(3.,1.3,.35),hz)*hz*hz;}' : ''))
      .replace('#include <aomap_fragment>', fine ? `if(uVk>.5){vec3 q=(vOp-uV0)*uV1;vec3 vn=normalize(vOn)*uV1;float o1=texture(uV,q+vn*.0065).r,o2=texture(uV,q+vn*.017).g;float vA=clamp(1.-max(0.,o1-.1)*1.5-max(0.,o2-.16)*1.15,.12,1.);reflectedLight.indirectDiffuse*=vA;float sA=clamp(vA*vA*1.15,0.,1.);reflectedLight.indirectSpecular*=sA;clearcoatSpecularIndirect*=sA;reflectedLight.directDiffuse*=mix(.55,1.,vA);reflectedLight.directSpecular*=mix(.4,1.,vA);}` : '')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + (fine ? 'material.clearcoat*=max(cK*.9,vMr.z*.5)*(1.-wear)*(1.-smoothstep(.7,.85,vMr.y));' : ''));
  };
  return m;
}
// Face-weighted normals: big faces stay flat and the bevels between them shade as one smooth curve, so edges catch light like machined metal.
function soften(g, lim = .62) {
  g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position.array, n = P.length / 9, F = new Float32Array(n * 3), A = new Float32Array(n), M = new Map(), N = new Float32Array(P.length), key = i => `${Math.round(P[i] * 2e5)},${Math.round(P[i + 1] * 2e5)},${Math.round(P[i + 2] * 2e5)}`, K = [];
  for (let f = 0; f < n; f++) { const o = f * 9, a = P[o + 3] - P[o], b = P[o + 4] - P[o + 1], c = P[o + 5] - P[o + 2], d = P[o + 6] - P[o], e = P[o + 7] - P[o + 1], q = P[o + 8] - P[o + 2], x = b * q - c * e, y = c * d - a * q, z = a * e - b * d, l = Math.hypot(x, y, z) || 1e-12; F[f * 3] = x / l; F[f * 3 + 1] = y / l; F[f * 3 + 2] = z / l; A[f] = l; for (let v = 0; v < 3; v++) { const k = key(o + v * 3); K.push(k); (M.get(k) || M.set(k, []).get(k)).push(f); } }
  for (let f = 0; f < n; f++) for (let v = 0; v < 3; v++) { let x = 0, y = 0, z = 0; for (const h of M.get(K[f * 3 + v])) { const d = F[f * 3] * F[h * 3] + F[f * 3 + 1] * F[h * 3 + 1] + F[f * 3 + 2] * F[h * 3 + 2]; if (d < lim) continue; x += F[h * 3] * A[h]; y += F[h * 3 + 1] * A[h]; z += F[h * 3 + 2] * A[h]; } const l = Math.hypot(x, y, z) || 1, o = f * 9 + v * 3; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// side-on outline (x forward, y up) given thickness: becomes a part pointing down -z
export function prof(pts, th, bev = .003) {
  if (bev >= .002 && bev < .006) bev = Math.min(bev * 1.7, th * .3);
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, th - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: bev > .0015 ? 4 : 1, curveSegments: 8 });
  g.translate(0, 0, -(th - bev * 2) / 2); g.rotateY(Math.PI / 2); const o = soften(g); o.userData.edge = true; return o;
}
// cross-section (x, y) pushed forward along -z
export function sec(pts, len, bev = .002, hole) {
  if (!hole && bev >= .002 && len > .03) bev *= 1.7;
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (hole) s.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0005, len - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: bev > .0015 ? 4 : 1 }); g.translate(0, 0, -len + bev); const o = soften(g, .78); o.userData.edge = true; return o;
}
export const oct = (w, h, c, y = 0) => { w /= 2; h /= 2; return [[-w, y - h + c], [-w + c, y - h], [w - c, y - h], [w, y - h + c], [w, y + h - c], [w - c, y + h], [-w + c, y + h], [-w, y + h - c]]; };
// cylinder along -z from z=0 to z=-len
export function tube(r, len, r2 = r, seg = 18) { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateX(-Math.PI / 2); g.translate(0, 0, -len / 2); return g; }
export const pill = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 5, seg);
