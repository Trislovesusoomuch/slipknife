// Shaders for things held close to the eye: ground steel, the sight picture, the blur behind a spinning blade, and shade in the gaps of a gun.
import * as THREE from 'three';
import { detailTex } from './tex.js';
export const TINT = { sunset: 0xff8a5a, tide: 0x4fb8ff, web: 0xff4a5e, tiger: 0xffb84a, forge: 0x8aa0ff, orchid: 0xff5ad0, gold: 0xffd46a, rime: 0xa8e8ff, aurora: 0x5affc0, obsidian: 0xa890ff, blood: 0xff3a40, nuclear: 0xb8ff3c };
let etch; function etchTex() { if (etch) return etch; const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.font = 'italic 900 50px Archivo, Arial'; x.textBaseline = 'middle'; x.fillText('SLIPKNIFE', 8, 34); x.font = '700 21px Archivo, Arial'; x.fillText('N690  61 HRC', 338, 24); x.fillText('AEGEAN WORKS', 338, 48); etch = new THREE.CanvasTexture(c); etch.anisotropy = 8; return etch; }
export function bladeSkin(m) {
  const u = m.u = { uG: { value: 2 }, uDt: { value: detailTex() }, uEt: { value: etchTex() } }; m.customProgramCacheKey = () => 'blade';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 zn;varying vec3 vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ=zn;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vZ;uniform float uG;uniform sampler2D uDt,uEt;float grind,etchK,scr;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      float bev=step(1.5,vZ.x),edg=step(2.5,vZ.x);vec2 bu=vMapUv;grind=texture2D(uDt,vec2(bu.x*5.5,bu.y*.12)).b*.65+texture2D(uDt,vec2(bu.x*13.,bu.y*.2+.3)).b*.35;scr=texture2D(uDt,bu*vec2(2.2,.55)).g;
      float eu=(vZ.z>0.?bu.x-.09:.47-bu.x)/.38,ev=(bu.y-.16)/.2;etchK=(eu>0.&&eu<1.&&ev>0.&&ev<1.&&vZ.x>.5&&bev<.5)?texture2D(uEt,vec2(eu,ev)).r:0.;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*1.12,vec3(.86,.88,.91),smoothstep(.62,.95,bu.y)*.8),bev);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,.98),edg);diffuseColor.rgb*=mix(1.,.3,etchK);diffuseColor.rgb*=.94+grind*.12;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+mix(.02,.1,bev)*(1.-edg)+(grind-.5)*.16+scr*.14+etchK*.3-edg*.1,.05,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {float fl=vZ.y*step(.5,vZ.x)*(1.-bev)*smoothstep(.06,.1,bu.x)*(1.-smoothstep(.58,.66,bu.x));float q=clamp((bu.y-.13)/.17,0.,1.);float hh=-sin(q*3.1416)*.0011*fl+0.;vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),A=cross(Y,normal),B=cross(normal,X);float D=dot(X,A);normal=normalize(abs(D)*normal-sign(D)*(dFdx(hh)*A+dFdy(hh)*B));}`)
      .replace('#include <aomap_fragment>','reflectedLight.directSpecular=min(reflectedLight.directSpecular,material.specularColor*2.4);clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.6));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float g=max(0.,1.-abs(bu.x*.9+bu.y*.16-uG)*9.);totalEmissiveRadiance+=mix(diffuseColor.rgb,vec3(1.),.6)*g*g*(.5+1.3*edg+.5*bev);}');
  }; return m;
}
// Reflex sight: the reticle hangs far down the line of fire and the lens is only a window onto it, so it always marks where shots go.
export function reticle() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { k: { value: 0 }, kind: { value: 0 } }, vertexShader: 'varying vec3 v;varying vec2 q;void main(){q=uv*2.-1.;vec4 p=modelViewMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 v;varying vec2 q;uniform float k,kind;void main(){vec2 p=v.xy/-v.z;float r=length(p),w=fwidth(r)*.75+1e-5;float win=kind>.5?1.-smoothstep(.94,1.,length(q)):1.-smoothstep(.93,1.,max(abs(q.x),abs(q.y)));
     float a=1.-smoothstep(.0026-w,.0026+w,r);if(kind<.5){a=max(a,(1.-smoothstep(.0011-w,.0011+w,abs(r-.027)))*.8);vec2 b=abs(p);float t=min(b.x,b.y),l=max(b.x,b.y);a=max(a,(1.-smoothstep(.0011-w,.0011+w,t))*step(.027,l)*step(l,.034)*.8);}
     else a=max(a,(1.-smoothstep(.001-w,.001+w,abs(r-.013)))*.55);float glow=exp(-r*110.)*.3;gl_FragColor=vec4(mix(vec3(1.1,.02,.01),vec3(1.9,.05,.03),a),min(1.,a*1.25+glow)*win*k);}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
export const fanMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, s: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(0xcfe4ff) } }, vertexShader: 'attribute vec2 tip;uniform float a,s;varying vec2 u;void main(){u=position.xy;float q=a-u.x*s,r=.34+.66*u.y;vec2 t=tip*r;float C=cos(q),S=sin(q);gl_Position=projectionMatrix*modelViewMatrix*vec4(0.,t.x*C-t.y*S,t.x*S+t.y*C,1.);}', fragmentShader: 'varying vec2 u;uniform float k;uniform vec3 c;void main(){float f=1.-u.x;float e=smoothstep(0.,.35,u.y)*(.35+.65*smoothstep(.55,.97,u.y));gl_FragColor=vec4(mix(c,vec3(1.),.25)*f*f*e*k,1.);}' });
// Shade volume: the whole gun is written into a small 3D grid and blurred, so rails, screws and gaps darken each other.
export function shadeVolume(geos) {
  const C = .0036, b = new THREE.Box3(); geos.forEach(g => { g.computeBoundingBox(); b.union(g.boundingBox); }); b.expandByScalar(C * 6); const sz = b.getSize(new THREE.Vector3()), n = [sz.x, sz.y, sz.z].map(v => Math.ceil(v / C)), [X, Y, Zz] = n, N = X * Y * Zz; let v = new Float32Array(N);
  for (const g of geos) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) { const e1 = Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]), e2 = Math.hypot(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]), e3 = Math.hypot(p[i + 6] - p[i + 3], p[i + 7] - p[i + 4], p[i + 8] - p[i + 5]), k = Math.min(300, Math.ceil(Math.max(e1, e2, e3) / (C * .7))) || 1; for (let a = 0; a <= k; a++) for (let c = 0; c <= k - a; c++) { const s = a / k, t = c / k, q = 1 - s - t, x = (p[i] * q + p[i + 3] * s + p[i + 6] * t - b.min.x) / C | 0, y = (p[i + 1] * q + p[i + 4] * s + p[i + 7] * t - b.min.y) / C | 0, z = (p[i + 2] * q + p[i + 5] * s + p[i + 8] * t - b.min.z) / C | 0; v[(z * Y + y) * X + x] = 1; } } }
  const blur = (s, r) => { for (const [st, len] of [[1, X], [X, Y], [X * Y, Zz]]) { const o = new Float32Array(N), w = 1 / (2 * r + 1); for (let i = 0; i < N; i++) { const q = Math.floor(i / st) % len; let a = 0; for (let k = -r; k <= r; k++) if (q + k >= 0 && q + k < len) a += s[i + k * st]; o[i] = a * w; } s = o; } return s; };
  const s1 = blur(v, 1), s2 = blur(s1, 3), d = new Uint8Array(N * 2); for (let i = 0; i < N; i++) { d[i * 2] = s1[i] * 255; d[i * 2 + 1] = Math.min(255, s2[i] * 510); }
  const t = new THREE.Data3DTexture(d, X, Y, Zz); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { t, min: b.min.clone(), inv: new THREE.Vector3(1 / (X * C), 1 / (Y * C), 1 / (Zz * C)) };
}
