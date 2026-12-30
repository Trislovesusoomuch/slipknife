// Turns a map into something you can stand in: surfaces, baked light, sky, sea, plants and the bots' walkable graph.
import * as THREE from 'three';
import { Solids, C, H, breathe, seeded, clamp, lerp } from './core.js';
import { DYN, DYN_FRAG } from './post.js';
import { buildNav } from './nav.js';
import { makeKit, SUNV, shade } from './kit.js';
import { MAPS } from './maps.js';
import { surface, loadImage } from './mat.js';
export { MAPS };
export const SUN = new THREE.Vector3(...SUNV).normalize();
const PI = Math.PI;

/* ---------- sky: a real one, photographed ---------- */
const SKY = `uniform sampler2D skT;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 photo(vec3 d){float u=(atan(d.z,d.x)-(${(Math.atan2(SUNV[2], SUNV[0]) - .5975).toFixed(5)}))/6.2831853+.5,v=1.-acos(clamp(d.y,-1.,1.))/3.14159265*1.889299;vec3 c=textureLod(skT,vec2(fract(u),max(v,.004)),0.).rgb;return c*c*5.;}
vec3 skyBase(vec3 d,vec3 sun){d.y=max(d.y,.004);vec3 c=photo(normalize(d))*vec3(1.2,1.3,1.42);float m=max(dot(d,sun),0.);return c*vec3(1.05,1.,.95)+vec3(1.,.82,.6)*(.12*pow(m,8.)+.5*pow(m,60.)+1.6*pow(m,500.));}`;
let sky; async function makeSky(renderer) {
  if (sky) return sky; const im = await loadImage('sky.webp'), tx = new THREE.Texture(im); tx.wrapS = THREE.RepeatWrapping; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; tx.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, skT: { value: tx } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 sun;${SKY}
    void main(){vec3 v=normalize(d);vec3 c=skyBase(v,sun);c=mix(c,vec3(.36,.38,.4),smoothstep(0.,-.12,v.y)*.8);c+=vec3(30.,26.,20.)*smoothstep(.99988,.99995,dot(v,sun));gl_FragColor=vec4(c,1.);}` });
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 40), mat)); const rt = new THREE.WebGLCubeRenderTarget(1536, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(.1, 50, rt).update(renderer, s);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); return sky = { bg: rt.texture, env, tx };
}
function makeSea() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { sun: { value: SUN }, t: { value: 0 }, uq: DYN.uq, skT: { value: sky.tx } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform vec3 sun;uniform float t,uq;${SKY}
    vec2 rip(vec2 q){float e=.35,a=vn(q);return vec2(a-vn(q+vec2(e,0.)),a-vn(q+vec2(0.,e)));}
    float cau(vec2 q){float a=abs(vn(q+t*.35)-.5)+abs(vn(q*1.7-t*.3+9.)-.5);return pow(1.-min(a*1.7,1.),5.);}
    void main(){vec3 v=cameraPosition-w;float dist=length(v);v/=dist;vec2 p=w.xz;float a=1./(1.+dist*.012);
     vec2 q=p*.22+vec2(t*.25,t*.13),r=p*.55-vec2(t*.21,-t*.3);
     float n0=vn(q)+.5*vn(r),nx=vn(q+vec2(.25,0.))+.5*vn(r+vec2(.55,0.)),nz=vn(q+vec2(0.,.25))+.5*vn(r+vec2(0.,.55));
     vec2 fine=vec2(0.);if(uq>.5){fine=rip(p*1.5+vec2(t*.7,-t*.4))*.42*smoothstep(170.,30.,dist)+rip(p*3.9+vec2(-t*1.1,t*.8))*.26*smoothstep(80.,12.,dist);}vec3 n=normalize(vec3((n0-nx)*a*.75+fine.x,1.,(n0-nz)*a*.75+fine.y));float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
     float isl=length(max(abs(p)-vec2(38.),0.));vec3 deep=mix(vec3(.05,.50,.55),vec3(.012,.13,.30),smoothstep(0.,48.,isl));
     if(uq>.5){float sh=smoothstep(26.,0.,isl);deep+=vec3(.35,.6,.5)*cau(p*.42+n.xz*1.5)*sh*.55;deep=mix(deep,vec3(.03,.34,.42),smoothstep(.75,1.3,n0)*.35);}vec3 rf=reflect(-v,n);rf.y=abs(rf.y);vec3 c=mix(deep,skyBase(rf,sun),f*.8);
     c+=vec3(1.,.9,.7)*pow(max(dot(rf,sun),0.),260.)*9.*smoothstep(.25,.75,vn(p*3.+t));
     float foam=smoothstep(2.4,0.,isl+vn(p*.7+t*.5)*1.6);if(uq>.5){c+=vec3(1.,.86,.6)*pow(max(dot(rf,sun),0.),900.)*26.;foam=max(foam,smoothstep(5.5,1.,isl+sin(t*.6+vn(p*.2)*6.)*1.4)*smoothstep(.5,.8,vn(p*2.1+t*.25)*.6+vn(p*4.7-t*.3)*.4)*.8);}c=mix(c,vec3(.95),foam*.75);
     c=mix(c,skyBase(normalize(vec3(-v.x,.03,-v.z)),sun),smoothstep(160.,620.,dist));gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), mat); m.rotation.x = -PI / 2; m.position.y = -5; return m;
}


/* ---------- plants: clusters cut from photographed leaves ---------- */
let leafT; const leafTex = async () => { if (leafT) return leafT; const im = await loadImage('leaf.webp'); leafT = new THREE.Texture(im); leafT.colorSpace = THREE.SRGBColorSpace; leafT.anisotropy = 4; leafT.needsUpdate = true; return leafT; };
function makeLeaves(L, tex) {
  const n = L.length, P = new Float32Array(n * 12), N = new Float32Array(n * 12), K = new Float32Array(n * 12), U = new Float32Array(n * 8), I = new Uint32Array(n * 6), c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), R = seeded(5);
  L.forEach(([x, y, z, nx, ny, nz, col, s, k], i) => {
    d.set(R() - .5, R() - .5, R() - .5).normalize(); a.set(nx, ny, nz).add(d.multiplyScalar(1.3)).normalize(); b.set(0, 1, 0).cross(a).normalize(); d.crossVectors(a, b); const q0 = R() * 6.28, cs = Math.cos(q0), sn = Math.sin(q0), bx = b.x * cs + d.x * sn, by = b.y * cs + d.y * sn, bz = b.z * cs + d.z * sn, ex = d.x * cs - b.x * sn, ey = d.y * cs - b.y * sn, ez = d.z * cs - b.z * sn; c.set(col).multiplyScalar((1.05 + 1.1 * k + .25 * ny)); const t = R() * 4 | 0, tu = (t & 1) * .5, tv = (t >> 1) * .5;
    for (let v = 0; v < 4; v++) { const q = v & 1 ? 1 : -1, w = v & 2 ? 1 : -1, o = i * 12 + v * 3; P[o] = x + (bx * q + ex * w) * s; P[o + 1] = y + (by * q + ey * w) * s; P[o + 2] = z + (bz * q + ez * w) * s; N[o] = nx + (bx * q + ex * w) * .35; N[o + 1] = ny + (by * q + ey * w) * .35; N[o + 2] = nz + (bz * q + ez * w) * .35; K[o] = c.r; K[o + 1] = c.g; K[o + 2] = c.b; U[i * 8 + v * 2] = tu + (q * .5 + .5) * .5; U[i * 8 + v * 2 + 1] = tv + (w * .5 + .5) * .5; }
    I.set([0, 1, 2, 1, 3, 2].map(q => q + i * 4), i * 6);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const time = { value: 0 }, m = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: .42, side: 2 }); m.alphaToCoverage = true; const sd = '[' + 0 + ']', L3 = `vec3(${SUNV.map(v => v.toFixed(4))})`;
  m.onBeforeCompile = s => { s.uniforms.time = time; Object.assign(s.uniforms, DYN); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=vec3(sin(time*1.7+position.x*1.3+position.y*3.),sin(time*2.3+position.z*2.)*.5,cos(time*1.4+position.z*1.6))*.018;vWp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <common>', '#include <common>\nuniform float uq;' + DYN_FRAG)
      .replace('#include <aomap_fragment>', `float dq=dynS();vec3 vv=normalize(cameraPosition-vWp);reflectedLight.directDiffuse*=dq;float thru=max(0.,dot(-vv,${L3}));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.2,1.05,.5)*(.22+1.1*thru*thru*thru)*dq;if(uq>.5){vec3 gn=normalize(cross(dFdx(vWp),dFdy(vWp)));reflectedLight.directDiffuse+=vec3(1.,.93,.8)*pow(abs(dot(gn,normalize(vv+${L3}))),20.)*.16*dq;}`); };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; return { mesh, time };
}

/* ---------- putting a map together ---------- */
const unpack = async (id, n) => { const t = (await import('./bake/' + id + '.js')).default, b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); if (b.length !== n * 4) throw new Error('baked light does not match the map'); return b; };
let envRT = null, PG = null; // one reflection map for the life of the page, so guns and people pick up each new place by themselves
// ready: called once everything has been downloaded, so the old map can go only when the new one is sure to come
export async function buildWorld(renderer, scene, id, tick, light, ready) {
  const map = MAPS[id], k = makeKit(map.seed), root = new THREE.Group(); tick(.02, 'Building ' + map.name); await breathe(); map.build(k); const { S, B, leaves, pads } = k, N = B.p.length / 3;
  await makeSky(renderer); scene.background = sky.bg; scene.fog = new THREE.Fog(new THREE.Color(.5, .54, .6), ...(map.fog || [60, 900])); tick(.2, 'Hanging the sky'); await breathe();
  const mat = surface(renderer, B.names, sky.env, light), [bk, lt] = await Promise.all([unpack(id, N).catch(e => { console.warn(e.message); return new Uint8Array(N * 4).fill(150); }), leafTex(), mat.load(t => tick(.2 + t * .5, 'Laying real stone'), ready)]); mat.u.uR.value.set(...(map.worn || [.6, 0])); mat.u.uAm.value = map.amb || 1;
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(B.p, 3)); g.setAttribute('normal', new F(B.n, 3)); g.setAttribute('color', new F(B.c, 3)); g.setAttribute('lay', new THREE.BufferAttribute(new Uint8Array(B.l), 1)); g.setAttribute('bk', new THREE.BufferAttribute(bk, 4, true)); g.setIndex(B.ix); const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh); tick(.75, 'Laying real stone'); await breathe();
  const lv = makeLeaves(leaves, lt); root.add(lv.mesh);
  // Ultra planting: fuller crowns
  const L2 = [], RR = seeded(19); for (let i = 0; i < leaves.length; i += 2) { const l = leaves[i], q = .08 + RR() * .1; L2.push([l[0] + l[3] * q + (RR() - .5) * .25, l[1] + l[4] * q, l[2] + l[5] * q + (RR() - .5) * .25, l[3], l[4], l[5], l[6], l[7] * .7, Math.min(1, l[8] + .2)]); } for (const l of k.litter || []) L2.push(l);
  const lush = makeLeaves(L2, lt); lush.mesh.castShadow = false; lush.mesh.visible = false; root.add(lush.mesh); let sea; if (map.sea) root.add(sea = makeSea());
  let blades; if (map.mill) { blades = new THREE.Group(); blades.position.set(27, 7.6, -27); blades.rotation.y = -PI / 4; const bm = new THREE.MeshLambertMaterial({ color: 0xc9bfa8, side: 2 }), wm = new THREE.MeshLambertMaterial({ color: 0x5b4630 }), sp = new THREE.Group(); for (let i = 0; i < 8; i++) { const g = new THREE.Group(); g.rotation.z = i * PI / 4; const a = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, 4.4, 6), wm); a.position.y = 2.2; const sh = new THREE.Shape([[.08, 1], [.08, 4.2], [1.25, 3.5]].map(p => new THREE.Vector2(...p))); g.add(a, new THREE.Mesh(new THREE.ShapeGeometry(sh), bm)); sp.add(g); } blades.add(sp); blades.sp = sp; root.add(blades); }
  const rings = pads.map(p => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.4, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float s=fract(u.y*2.-t*1.6);gl_FragColor=vec4(vec3(.25,.75,1.)*(1.-u.y)*(1.-u.y)*(.12+.6*s*s),1.);}' })); m.position.set(p.x, .85 + p.y, p.z); root.add(m); return m; });
  const h = map.half, sun = new THREE.DirectionalLight(new THREE.Color(1, .915, .777), 4.7); sun.position.copy(SUN).multiplyScalar(90); sun.castShadow = true; sun.shadow.mapSize.set(light ? 2048 : 4096, light ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 10, far: 190 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 1.6;
  const hemi = new THREE.HemisphereLight(new THREE.Color(.42, .5, .68), new THREE.Color(.42, .36, .29), 3); root.add(sun, hemi); scene.add(root);
  tick(.85, 'Teaching bots the streets'); await breathe(); const nav = buildNav(S, map.start || [12, 7], map.floors);
  // metal reflects the place itself: photograph it once and use that as the reflection map
  const shot = new THREE.WebGLCubeRenderTarget(light ? 128 : 512, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(.1, 900, shot); eye.position.set(...map.eye); renderer.shadowMap.needsUpdate = true; scene.updateMatrixWorld(); const hid = scene.children.filter(o => o !== root && o.visible); hid.forEach(o => o.visible = false); eye.update(renderer, scene); hid.forEach(o => o.visible = true); const pg = PG ||= new THREE.PMREMGenerator(renderer), er = pg.fromCubemap(shot.texture, envRT), env = er.texture; envRT = er; shot.dispose();
  const air = makeAir(); root.add(air); let dead = false;
  return { id, map, root, solids: S, ultra(on, light) { lush.mesh.visible = on; DYN.uq.value = on ? 1 : light ? -1 : 0; }, env, sky, sea, pads, nav, sun, hemi, free() { if (dead) return; dead = true; scene.remove(root); root.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== mat) o.material.dispose(); }); mat.free(); sun.shadow.map?.dispose();}, update(t, dt) { if (sea) sea.material.uniforms.t.value = t; lv.time.value = lush.time.value = air.material.uniforms.t.value = t; DYN.cloudT.value = t; for (const r of rings) r.material.uniforms.t.value = t; if (blades) blades.sp.rotation.z -= dt * .35; } };
}

// petals and lit dust that stay around the player: the box of air simply wraps as you move
function makeAir() {
  const n = 300, R = seeded(91), P = [], S = [], Q = [], I = []; for (let i = 0; i < n; i++) { const a = [R(), R(), R()], s = [R(), R(), i < 90 ? 1 : 0]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...a); S.push(...s); Q.push(x, y); } const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(P, 3)); g.setAttribute('sd', new F(S, 3)); g.setAttribute('q', new F(Q, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { t: { value: 0 } }, vertexShader: `attribute vec3 sd;attribute vec2 q;uniform float t;varying vec2 u;varying vec4 c;
    void main(){u=q;float pt=sd.z;vec3 B=vec3(26.,9.,26.);vec3 w=position*B+t*vec3(.7+sd.x*.5,mix(.05,-.55-.4*sd.y,pt),.35+sd.y*.4)+vec3(sin(t*.9+sd.x*40.),0.,cos(t*.7+sd.y*40.))*.5*pt;vec3 o=vec3(cameraPosition.x,4.3,cameraPosition.z);w=mod(w-o+B*.5,B)-B*.5+o;
    float d=distance(w,cameraPosition);vec4 v;if(pt>.5){float a=t*(1.5+sd.x*2.)+sd.y*20.,b=t*(1.+sd.y*2.);vec3 X=vec3(cos(a),sin(a)*sin(b),sin(a)*cos(b)),Y=vec3(-sin(b)*.3,cos(b),-sin(b));w+=(X*q.x+normalize(Y)*q.y*.7)*.045;v=viewMatrix*vec4(w,1.);c=vec4(mix(vec3(.95,.06,.24),vec3(1.1,.62,.72),step(.6,sd.x))*(.75+.45*abs(X.y)),1.);}
    else{v=viewMatrix*vec4(w,1.);v.xy+=q*.0075;c=vec4(1.5,1.25,.85,.32*smoothstep(11.,5.,d)*(.5+.5*sin(t*1.7+sd.x*50.)));}c.a*=smoothstep(.35,1.,d);gl_Position=projectionMatrix*v;}`,
    fragmentShader: 'varying vec2 u;varying vec4 c;void main(){float r=length(u*vec2(1.,1.+.35*u.x));if(r>1.)discard;gl_FragColor=vec4(c.rgb,c.a*(1.-smoothstep(.75,1.,r)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
