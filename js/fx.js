// Particles, tracers and bullet marks. The GPU moves everything; the CPU only writes on spawn.
import * as THREE from 'three';
import { detailTex } from './tex.js';
const WARM = [1, .82, .5], N = 1100, NT = 48, ND = 160;
export class FX {
  constructor(scene) {
    this.u = { t: { value: 0 }, h: { value: 900 } }; const add = { transparent: true, depthWrite: false };
    const g = new THREE.BufferGeometry(), A = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pos = A('position', 3); this.vel = A('vel', 3); this.col = A('col', 3); this.inf = A('inf', 4); this.inf.array.fill(-99); this.i = 0;
    const m = new THREE.ShaderMaterial({ ...add, uniforms: this.u, vertexShader: `attribute vec3 vel,col;attribute vec4 inf;uniform float t,h;varying vec3 c;varying float a;
      void main(){float q=t-inf.x,k=q/inf.y;a=1.-k;c=col;if(k<0.||k>1.){gl_Position=vec4(9.,9.,9.,1.);return;}float d=inf.w<0.?1.6:2.2;vec3 p=position+vel*(1.-exp(-q*d))/d;p.y-=.5*inf.w*q*q;
      vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(90.,inf.z*h*(inf.w<0.?1.+k*2.5:1.-k*.6)/-v.z);}`,
      fragmentShader: `varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float e=smoothstep(1.,.35,d)*min(1.,a*1.6);if(e<.02)discard;gl_FragColor=vec4(c,e);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; scene.add(this.pts);
    const tg = new THREE.BufferGeometry(); this.ta = new THREE.BufferAttribute(new Float32Array(NT * 12), 3); this.tb = new THREE.BufferAttribute(new Float32Array(NT * 12), 3); this.tc = new THREE.BufferAttribute(new Float32Array(NT * 16).fill(-99), 4); const ix = []; for (let i = 0; i < NT; i++) ix.push(...[0, 1, 2, 1, 3, 2].map(k => k + i * 4));
    tg.setAttribute('position', this.ta); tg.setAttribute('e', this.tb); tg.setAttribute('k', this.tc); this.tn = new THREE.BufferAttribute(new Float32Array(NT * 12).fill(1), 3); tg.setAttribute('n', this.tn); tg.setIndex(ix); this.ti = 0;
    this.tr = new THREE.Mesh(tg, new THREE.ShaderMaterial({ ...add, side: 2, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: `attribute vec3 e,n;attribute vec4 k;uniform float t;varying vec2 u;varying float a;varying vec3 c;
      void main(){c=n;float L=length(e-position),q=t-k.x,sp=k.w,h=q*sp;a=q<0.||h>L+9.?0.:1.;vec3 d=(e-position)/max(L,.01);float s=clamp(k.y>.5?h:h-9.,0.,L);vec3 p=position+d*s;vec3 w=normalize(cross(d,cameraPosition-p));float ds=length(cameraPosition-p);p+=w*k.z*(.012+ds*.0011);u=vec2(k.y,k.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 u;varying float a;varying vec3 c;void main(){float e=(1.-u.y*u.y)*u.x*u.x*a;gl_FragColor=vec4(c*e*5.,1.);}` })); this.tr.frustumCulled = false; scene.add(this.tr);
    // a steady ray from a to b, with a hot core and a rippling sheath
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3)); rg.setIndex([0, 1, 2, 1, 3, 2]); this.ray = new THREE.Mesh(rg, new THREE.ShaderMaterial({ ...add, side: 2, blending: THREE.AdditiveBlending, uniforms: { t: this.u.t, a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, k: { value: 1 } }, vertexShader: `uniform vec3 a,b;varying vec2 u;varying float l;void main(){vec3 d=b-a;l=length(d);d/=max(l,.01);vec3 p=mix(a,b,position.x);vec3 w=normalize(cross(d,cameraPosition-p));p+=w*position.y*(.045+.0035*length(cameraPosition-p));u=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float t,k;varying vec2 u;varying float l;void main(){float s=u.x*l,r=.75+.25*sin(s*5.-t*70.)*sin(s*1.7-t*31.),y=abs(u.y),c=smoothstep(.2,.06,y),g=exp(-y*y*7.)*(1.-y);gl_FragColor=vec4((vec3(6.,5.,3.)*c+vec3(3.,1.25,.18)*g*r)*k,1.);}` })); this.ray.frustumCulled = false; this.ray.visible = false; scene.add(this.ray);
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), q = x.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, 'rgba(25,22,24,.95)'); q.addColorStop(.35, 'rgba(45,40,40,.8)'); q.addColorStop(.5, 'rgba(120,108,98,.4)'); q.addColorStop(1, 'rgba(160,150,140,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32);
    this.dec = new THREE.InstancedMesh(new THREE.PlaneGeometry(.17, .17), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), ND); this.dec.frustumCulled = false; this.dec.count = 0; this.di = 0; this.o = new THREE.Object3D(); scene.add(this.dec); this.c = new THREE.Color();
  }
  put(x, y, z, vx, vy, vz, life, size, grav, r, g, b) { const i = this.i = (this.i + 1) % N; this.pos.setXYZ(i, x, y, z); this.vel.setXYZ(i, vx, vy, vz); this.col.setXYZ(i, r, g, b); this.inf.setXYZW(i, this.u.t.value, life, size, grav); this.dirty = true; }
  impact(p, nx, ny, nz) {
    for (let i = 0; i < 7; i++) { const s = 1 + Math.random() * 3.5; this.put(p.x, p.y, p.z, nx * s + (Math.random() - .5) * 3, ny * s + Math.random() * 2, nz * s + (Math.random() - .5) * 3, .3 + Math.random() * .35, .035, 12, .95, .9, .82); } this.put(p.x, p.y, p.z, nx * .9, ny * .9 + .3, nz * .9, .5, .16, -.2, .97, .94, .9);
    const o = this.o; o.position.set(p.x + nx * .012, p.y + ny * .012, p.z + nz * .012); o.up.set(0, Math.abs(ny) > .9 ? 0 : 1, Math.abs(ny) > .9 ? 1 : 0); o.lookAt(p.x + nx, p.y + ny, p.z + nz); o.rotateZ(Math.random() * 6); o.scale.setScalar(.7 + Math.random() * .5); o.updateMatrix(); this.dec.setMatrixAt(this.di, o.matrix); this.di = (this.di + 1) % ND; this.dec.count = Math.min(ND, this.dec.count + 1); this.dec.instanceMatrix.needsUpdate = true;
  }
  hit(x, y, z, dx, dy, dz, color, n = 8) { this.c.set(color); for (let i = 0; i < n; i++) { const s = Math.random() * 3.5; this.put(x, y, z, dx * s + (Math.random() - .5) * 4, dy * s + Math.random() * 2.5, dz * s + (Math.random() - .5) * 4, .28 + Math.random() * .3, .05, 11, this.c.r, this.c.g, this.c.b); } }
  burst(x, y, z, color) { this.c.set(color); for (let i = 0; i < 38; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = 2 + Math.random() * 6, w = i % 3 === 0; this.put(x, y + (Math.random() - .5) * .8, z, Math.cos(a) * q * s, u * s + 2.5, Math.sin(a) * q * s, .5 + Math.random() * .6, .06 + Math.random() * .06, 9, w ? 1 : this.c.r, w ? 1 : this.c.g, w ? 1 : this.c.b); } }
  shell(x, y, z, rx, rz) { const s = 1.6 + Math.random() * .8; this.put(x, y, z, rx * s, 1.9 + Math.random() * .7, rz * s, .6, .011, 12, 1.6, .95, .3); }
  smoke(x, y, z, dx, dy, dz) { this.put(x, y, z, dx * 1.4 + (Math.random() - .5) * .4, dy * 1.4 + .35, dz * 1.4 + (Math.random() - .5) * .4, .5, .035, -.25, .75, .73, .7); }
  dust(x, y, z, n = 3, s = 1.2) { for (let i = 0; i < n; i++) this.put(x + (Math.random() - .5) * .4, y + .05, z + (Math.random() - .5) * .4, (Math.random() - .5) * s, .5, (Math.random() - .5) * s, .55, .13, -.3, .93, .89, .82); }
  flash(x, y, z) { this.put(x, y, z, 0, 0, 0, .06, .42, 0, 7, 4.2, 1.6); this.put(x, y, z, 0, 0, 0, .05, .22, 0, 9, 8, 6); }
  tracer(ax, ay, az, bx, by, bz, speed = 260, tint = WARM) { const i = this.ti = (this.ti + 1) % NT; for (let v = 0; v < 4; v++) { const k = i * 4 + v; this.ta.setXYZ(k, ax, ay, az); this.tb.setXYZ(k, bx, by, bz); this.tc.setXYZW(k, this.u.t.value, v & 2 ? 1 : 0, v & 1 ? 1 : -1, speed); this.tn.setXYZ(k, ...tint); } this.tn.needsUpdate = true; this.ta.needsUpdate = this.tb.needsUpdate = this.tc.needsUpdate = true; }
  update(dt, h) { this.u.t.value += dt; this.u.h.value = h; if (this.dirty) { this.pos.needsUpdate = this.vel.needsUpdate = this.col.needsUpdate = this.inf.needsUpdate = true; this.dirty = false; } }
}

// The mushroom cloud. Puffs are placed by the GPU from one clock, so it costs one draw call.
export class Cloud {
  constructor(scene, sun) {
    const n = 420, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); this.k = new Float32Array(n * 4); g.setAttribute('k', this.a = new THREE.InstancedBufferAttribute(this.k, 4)); g.instanceCount = n; this.n = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, sun: { value: sun }, nz: { value: detailTex() } }, vertexShader: `attribute vec4 k;uniform float t;varying vec2 u;varying float heat,al,rn;
      void main(){u=uv;rn=fract(k.w*7.3);float g=1.-exp(-t*.75),H=5.+31.*(1.-exp(-t*.55)),a=k.y;vec3 p;float s;
      if(k.x<.5){float R=2.+12.*g,r=R*.5,o=k.z*6.283-t*1.1;p=vec3(cos(a)*(R+r*cos(o)),H+r*.72*sin(o),sin(a)*(R+r*cos(o)));s=(2.+4.8*g)*(.75+.5*rn);heat=exp(-t*.42)*(1.1-.55*sin(o))*1.15;}
      else if(k.x<1.5){float y=k.z;float R=2.2+5.*pow(1.-y,4.)+1.6*y*y;p=vec3(cos(a)*R*(.4+.6*rn),y*H,sin(a)*R*(.4+.6*rn));s=(1.6+2.2*g)*(.8+.4*rn);heat=exp(-t*.5)*(.5+y*.6);}
      else{float R=4.+44.*(1.-exp(-t*.62))*(.55+.45*k.z);p=vec3(cos(a)*R,1.2+rn*2.4+t*.3,sin(a)*R);s=2.4+3.4*g;heat=exp(-t*1.6)*.7;}
      al=smoothstep(0.,.25,t)*(k.x>1.5?.75*exp(-max(t-2.5,0.)*.3):1.);vec4 v=viewMatrix*vec4(p,1.);float an=k.w*6.28+t*.12*(rn-.5);vec2 q=position.xy;q=vec2(q.x*cos(an)-q.y*sin(an),q.x*sin(an)+q.y*cos(an));u=q*.5+.5;v.xy+=q*s;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform vec3 sun;uniform sampler2D nz;varying vec2 u;varying float heat,al,rn;void main(){vec2 p=u*2.-1.;float n=texture2D(nz,u*.55+rn*3.7).r,n2=texture2D(nz,u*1.6+rn*9.1).r,d=length(p)+(n-.5)*.75+(n2-.5)*.25;float a=smoothstep(.98,.5,d)*al;if(a<.01)discard;
      vec3 N=normalize(vec3(p+vec2(n-.5,n2-.5)*1.1,sqrt(max(.05,1.-dot(p,p))))),L=(viewMatrix*vec4(sun,0.)).xyz;float l=clamp(dot(N,L)*.6+.4,0.,1.);vec3 c=mix(vec3(.16,.13,.14),vec3(1.05,.86,.7),l)*(.7+.5*n);
      float h=clamp(heat*(1.35-l*.5)*(.55+n*.95),0.,1.3);c=mix(c,mix(vec3(1.5,.2,.03),vec3(9.,4.6,1.4),smoothstep(.45,1.1,h)),smoothstep(.16,.6,h));gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 5; scene.add(this.m);
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.m.material.uniforms, vertexShader: 'varying vec2 u;uniform float t;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(6.+t*62.),1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float d=length(u);float e=smoothstep(.8,.97,d)*smoothstep(1.,.97,d);gl_FragColor=vec4(vec3(2.2,1.6,1.)*e*exp(-t*1.3),1.);}' })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 7; this.ring.visible = false; this.ring.frustumCulled = false; scene.add(this.ring);
    const mg = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: .35, metalness: .3 }), dk = new THREE.MeshStandardMaterial({ color: 0xff5a1c, roughness: .4 }); const add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; mg.add(o); return o; }; add(new THREE.CylinderGeometry(.7, .7, 5, 20), mt, 0); add(new THREE.SphereGeometry(.7, 20, 14).scale(1, 2.4, 1), dk, -2.5); for (let i = 0; i < 4; i++) { const f = add(new THREE.BoxGeometry(2.6, 1.3, .1), dk, 2.3); f.rotation.y = i * Math.PI / 4; } this.bomb = mg; mg.visible = false; scene.add(mg);
  }
  start(cam) { const L = []; for (let i = 0; i < this.n; i++) L.push([i < 230 ? 0 : i < 320 ? 1 : 2, Math.random() * 6.283, Math.random(), Math.random()]); const c = Math.atan2(cam.position.z, cam.position.x), R = [14, 3, 34]; L.sort((a, b) => Math.cos(a[1] - c) * R[a[0]] - Math.cos(b[1] - c) * R[b[0]]); L.forEach((l, i) => this.k.set(l, i * 4)); this.a.needsUpdate = true; this.m.visible = this.ring.visible = true; this.m.material.uniforms.t.value = 0; }
  stop() { this.m.visible = this.ring.visible = this.bomb.visible = false; }
}
