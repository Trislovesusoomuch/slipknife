// Scanned surfaces. Every map is one mesh; each point says which photo it wears, so the whole town is a single draw call.
import * as THREE from 'three';
import { LAYERS } from './kit.js';
import { DYN, DYN_FRAG } from './post.js';
import { detailTex } from './tex.js';
const FULL = 1024, at = f => new URL('../tex/' + f, import.meta.url).href;
export const loadImage = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + f)); i.src = at(f); });
// Fills a texture array straight from decoded pictures, without a slow trip through a canvas
function arrayTex(r, imgs, srgb, N = FULL) {
  if (N !== FULL) { const small = m => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').drawImage(m, 0, 0, N, N); return c; }; imgs = imgs.map(small); }
  const gl = r.getContext(), t = new THREE.DataArrayTexture(null, N, N, imgs.length), h = gl.createTexture(), A = gl.TEXTURE_2D_ARRAY; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(A, h);
  gl.texStorage3D(A, Math.log2(N) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, N, N, imgs.length); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  imgs.forEach((m, i) => gl.texSubImage3D(A, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, m)); gl.generateMipmap(A);
  gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(A, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.REPEAT); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(A, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(N < FULL ? 2 : 8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const p = r.properties.get(t); p.__webglTexture = h; p.__webglInit = true; r.state.unbindTexture?.(); t.free = () => { gl.deleteTexture(h); r.properties.remove(t); }; return t;
}
const COL = `#include <color_fragment>
vec3 gN=normalize(vWn),an=abs(gN),pX=dFdx(vWp),pY=dFdy(vWp);vec2 sq,sx,sy;vec3 sT,sB;
if(an.y>.7){sq=vWp.xz;sx=pX.xz;sy=pY.xz;sT=vec3(1.,0.,0.);sB=vec3(0.,0.,-1.);}else if(an.x>an.z){sq=vec2(vWp.z,-vWp.y);sx=vec2(pX.z,-pX.y);sy=vec2(pY.z,-pY.y);sT=vec3(0.,0.,1.);sB=vec3(0.,1.,0.);}else{sq=vec2(vWp.x,-vWp.y);sx=vec2(pX.x,-pX.y);sy=vec2(pY.x,-pY.y);sT=vec3(1.,0.,0.);sB=vec3(0.,1.,0.);}
int li=int(vL+.5);vec4 m1=uM[li],m2=uK[li];float it=m1.x,far=distance(vWp,cameraPosition),up=step(.7,an.y);
vec3 tc=textureGrad(tA,vec3(sq*it,m2.w),sx*it,sy*it).rgb;vec3 tn=textureGrad(tN,vec3(sq*it,m2.w),sx*it,sy*it).rgb;
float lo=texture2D(uWd,sq*.037).r,md=texture2D(uWd,sq*.21+.37).r,st=texture2D(uWd,vec2(sq.x*.55,sq.y*.021+.2)).r*texture2D(uWd,vec2(sq.x*1.7+.4,sq.y*.05)).r;
if(uq>-.5&&far>9.){float w=smoothstep(9.,34.,far)*.5;tc=mix(tc,textureGrad(tA,vec3(sq*it*.41+.3,m2.w),sx*it*.41,sy*it*.41).rgb,w);}
tc*=m1.y;float rl=m2.z,wG=0.;
vec3 tint=vColor.rgb;
if(rl>=0.){float k=lo*.62+md*.38+(1.-smoothstep(0.,1.3,vWp.y))*.07+(1.-vBk.a)*.05;k+=(md-.5)*.1*uR.y+(tn.r-.5)*.12*uR.y;k=smoothstep(uR.x,uR.x+mix(.018,.06,uR.y),k);if(k>0.){int rj=int(rl+.5);float i2=uM[rj].x;vec3 c2=textureGrad(tA,vec3(sq*i2,uK[rj].w),sx*i2,sy*i2).rgb*uM[rj].y,n2=textureGrad(tN,vec3(sq*i2,uK[rj].w),sx*i2,sy*i2).rgb;tc=mix(tc,c2*mix(vec3(1.),vec3(.93,.88,.8),step(.5,uR.y)),k);tn=mix(tn,n2,k);tint=mix(tint,vec3(mix(1.,.72,step(.5,uR.y))),k);m1.w=mix(m1.w,uM[rj].w,k);m2.x=mix(m2.x,uK[rj].x,k);}}
diffuseColor.rgb=tc*tint;
wG=(1.-up)*(smoothstep(.22,.45,st)*.4*smoothstep(1.,.5,vBk.a)+smoothstep(1.3,0.,vWp.y)*smoothstep(.25,.7,md)*.8)+up*smoothstep(.85,.3,vBk.a)*.6*md;wG=clamp(wG,0.,1.);
diffuseColor.rgb*=mix(vec3(.84,.85,.87),vec3(1.09,1.06,1.02),smoothstep(.28,.72,lo));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.51,.42),wG*.55);diffuseColor.rgb=min(diffuseColor.rgb,vec3(max(.86,max(tint.r,max(tint.g,tint.b))*.9)));`;
export function surface(r, names, env, light) {
  const list = [...names]; for (const n of names) { const q = LAYERS[n][6]; if (q && !list.includes(q)) list.push(q); }
  const uM = [], uK = []; for (let i = 0; i < 20; i++) { const n = list[i], L = LAYERS[n] || LAYERS.smooth; uM.push(new THREE.Vector4(1 / L[0], L[1], L[2], L[3])); uK.push(new THREE.Vector4(L[4], 0, L[6] ? list.indexOf(L[6]) : -1, Math.max(0, i < list.length ? i : 0))); }
  const u = { tA: { value: null }, tN: { value: null }, uM: { value: uM }, uK: { value: uK }, uWd: { value: detailTex() }, uAm: { value: 1 }, uR: { value: new THREE.Vector2(.6, 0) } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, envMapIntensity: 1 }); m.u = u; m.list = list;
  m.load = async (tick, ready) => { let k = 0; const step = q => { tick?.(++k / list.length / 2); return q; }, [a, b] = await Promise.all([Promise.all(list.map(n => loadImage(n + '.webp').then(step))), Promise.all(list.map(n => loadImage(n + '.n.jpg').then(step)))]); ready?.(); u.tA.value = arrayTex(r, a, true, light ? 512 : FULL); u.tN.value = arrayTex(r, b, false, light ? 512 : FULL); };
  m.free = () => { u.tA.value?.free(); u.tN.value?.free(); m.dispose(); };
  m.customProgramCacheKey = () => 'surface'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, DYN, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bk;attribute float lay;varying vec4 vBk;varying vec3 vWp,vWn;flat varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBk=vec4(bk.rgb*bk.rgb*5.,bk.a*bk.a);vWn=normal;vWp=position;vL=lay;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray tA,tN;uniform vec4 uM[20],uK[20];uniform vec2 uR;uniform float uAm;varying vec4 vBk;varying vec3 vWn;flat varying float vL;uniform float uq;uniform sampler2D uWd;' + DYN_FRAG)
      .replace('#include <color_fragment>', COL).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tn.b+m1.w+wG*.15,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=m2.x*(1.-wG);')
      .replace('#include <normal_fragment_maps>', 'vec2 nq=(tn.rg*2.-1.)*m1.z;if(uq>.5){float nr=smoothstep(7.,1.,far);if(nr>0.){float h0=texture2D(uWd,sq*2.7).r,h1=texture2D(uWd,sq*2.7+vec2(.004,0.)).r,h2=texture2D(uWd,sq*2.7+vec2(0.,.004)).r;nq+=vec2(h0-h1,h2-h0)*nr*.9;}}vec3 nW=normalize(gN+sT*nq.x+sB*nq.y);normal=normalize((viewMatrix*vec4(nW,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'vec3 irr=vBk.rgb*uAm*(1.+.5*(nW.y-gN.y));reflectedLight.indirectDiffuse=irr*diffuseColor.rgb*(1.-metalnessFactor)*RECIPROCAL_PI;reflectedLight.indirectSpecular*=min(1.,vBk.a*1.25);float dS=dynS();reflectedLight.directDiffuse*=dS;reflectedLight.directSpecular*=dS;');
  };
  return m;
}
