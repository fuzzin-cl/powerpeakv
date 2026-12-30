// Shared cel shading. Every solid thing in the game is lit by toon().
import * as THREE from 'three';
const v4 = n => [...Array(n)].map(() => new THREE.Vector4());
function noiseTex() { // tiling painterly noise: r soft, g fine, b strokes, a dots
  const N = 256, d = new Uint8Array(N * N * 4), rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const lay = f => { const g = [...Array(f * f)].map(rnd); return (x, y) => { x *= f; y *= f; const i = Math.floor(x), j = Math.floor(y); let s = x - i, t = y - j; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); const G = (a, b) => g[((b % f) + f) % f * f + ((a % f) + f) % f]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  const L = [4, 8, 16, 32, 64].map(lay), T = [6, 12, 48].map(lay);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4, a = L[0](u, v) * .5 + L[1](u, v) * .3 + L[2](u, v) * .2, wx = u + a * .12, wy = v + L[1](u, v) * .12;
    d[i] = a * 255; d[i + 1] = (L[2](wx, wy) * .5 + L[3](wx, wy) * .3 + L[4](u, v) * .2) * 255; d[i + 2] = (T[0](wx, wy) * .35 + T[1](wx * 1, wy * 4) * .35 + T[2](wx, wy * 3) * .3) * 255; d[i + 3] = L[4](u, v) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// tiling paint for the power effects. r soft blotches, g brush strokes
function paintTex() {
  const n = 512, d = new Uint8Array(n * n * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lattice = c => { const g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { x *= c; y *= c; const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = X % c, b = (X + 1) % c, e = (Y % c) * c, f = ((Y + 1) % c) * c; return (g[e + a] * (1 - u) + g[e + b] * u) * (1 - v) + (g[f + a] * (1 - u) + g[f + b] * u) * v; }; };
  const A = [4, 9, 19, 40].map(lattice), st = new Float32Array(n * n).fill(.5);
  for (let k = 0; k < 2600; k++) { const cx = rnd() * n, cy = rnd() * n, a = (rnd() - .5) * .9 + (rnd() < .3 ? 1.2 : 0), L = 10 + rnd() * 26, W = 2 + rnd() * 4.5, v = rnd(), ca = Math.cos(a), sa = Math.sin(a); for (let y = -L | 0; y <= L; y++) for (let x = -L | 0; x <= L; x++) { const p = (x * ca + y * sa) / L, q = (-x * sa + y * ca) / W, e = p * p + q * q; if (e > 1) continue; const i = ((cy + y + n | 0) % n) * n + ((cx + x + n | 0) % n); st[i] += (v - st[i]) * Math.min(1, (1 - e) * 3) * .75; } }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { let r = 0, a = .5; for (const f of A) { r += f(x / n, y / n) * a; a *= .5; } d[i * 4] = Math.min(255, Math.max(0, ((r / .94 - .5) * 1.9 + .5) * 255)); d[i * 4 + 1] = st[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSpace: { value: 0 }, uNoise: { value: noiseTex() }, uPaint: { value: paintTex() },
  uFlP: { value: v4(4) }, uFlC: { value: v4(4) }, uHot: { value: v4(12) }, uHeat: { value: new Float32Array(12) }, uRing: { value: v4(4) }, uDamage: { value: 0 }, uHeight: { value: null }, uDry: { value: null }, uSea: { value: 0 },
};
// grass colour, shared by the ground and the blades that grow out of it. n1, n2: tri() at .0061 and .031
export const TURF = /*glsl*/`vec3 turf(vec4 n1,vec4 n2,float bio){ float n=n1.r*.6+n2.g*.4;
vec3 a=mix(vec3(.47,.77,.38),vec3(.70,.86,.42),smoothstep(.42,.57,n)),b=mix(vec3(.35,.66,.42),vec3(.46,.76,.42),smoothstep(.45,.54,n2.g)); return mix(a,b,smoothstep(.47,.57,bio+(n1.g-.5)*.35)); }`;
export const GLSL = /*glsl*/`
uniform float uTime,uSpace,uDamage; float UGR=-1.,HT=1.; uniform vec3 uSun; uniform sampler2D uNoise,uPaint; uniform vec4 uFlP[4]; uniform vec4 uFlC[4];
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uNoise,p.yz)*w.x+texture2D(uNoise,p.zx)*w.y+texture2D(uNoise,p.xy)*w.z;}
vec4 paint(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uPaint,p.yz)*w.x+texture2D(uPaint,p.zx)*w.y+texture2D(uPaint,p.xy)*w.z;}
vec3 SH=vec3(.56,.55,.84);
vec3 haze(vec3 c,vec3 w){float d=distance(w,cameraPosition);float a=smoothstep(60.,1700.,d)*.72*(1.-uSpace*.85),s=max(0.,dot(w-cameraPosition,uSun)/max(d,.01));return mix(c,mix(mix(vec3(.66,.86,.98),vec3(.80,.88,1.),clamp(a,0.,1.)),vec3(1.,.91,.76),s*s*s*.6)*mix(vec3(1.),vec3(1.10,.72,.66),uDamage*.85),a);}
vec3 toon(vec3 al,vec3 N,vec3 w,float sh){
  float nl=dot(N,uSun); float lit=smoothstep(-.02,.03,nl)*sh, hi=smoothstep(.62,.66,nl)*sh;
  float dots=length(fract(gl_FragCoord.xy*mat2(.7071,.7071,-.7071,.7071)/5.)-.5);
  float band=smoothstep(.30,.0,nl)*lit*HT; lit*=1.-.55*band*smoothstep(.36,.30,dots);
  vec3 sc=al*SH+vec3(.035,.02,.09); vec3 lc=al*vec3(1.03,1.,.94)+vec3(.02,.012,0.);
  vec3 c=mix(sc,lc,lit); c=mix(c,min(al*1.1+.045,vec3(1.)),hi*.65);
  float wr=UGR>0.?UGR:length(w), ug=smoothstep(945.,720.,wr); if(ug>0.)c+=(al+.12)*vec3(1.,.42,.22)*ug*(.32+.55*smoothstep(-.12,-.08,-dot(N,w/wr)-.05));
  for(int i=0;i<4;i++){ if(uFlP[i].w<=0.)continue; vec3 d=uFlP[i].xyz-w; float l=length(d); float k=(1.-smoothstep(uFlP[i].w*.5,uFlP[i].w,l))*step(-.15,dot(N,d/l))*uFlC[i].w; c=mix(c,al*uFlC[i].rgb*1.25+uFlC[i].rgb*.18,k*.8); }
  return c; }
`;
// color: GLSL body that sets `vec3 col` (albedo), may edit N, set glow (0..1 = unlit), hdr (how far it shines past white) and edge (outline strength)
export function toon({ uniforms = {}, vpars = '', vmain = '', fpars = '', color, side, defines, vertexColors }) {
  return new THREE.ShaderMaterial({
    side: side ?? THREE.FrontSide, lights: true, defines, vertexColors,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...uniforms },
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec3 vW,vN,vL,vLN; varying vec2 vU; uniform float uTime; ${vpars}
void main(){ vU=uv;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
vL=transformed; vLN=normal; ${vmain}
#include <skinning_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
vW=(modelMatrix*wp).xyz; vN=inverseTransformDirection(transformedNormal,viewMatrix); }`,
    fragmentShader: `#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vW,vN,vL,vLN; varying vec2 vU; ${GLSL} ${fpars}
void main(){ vec3 N=normalize(vN); float glow=0.,edge=1.,hdr=0.,sh=getShadowMask(); vec3 col=vec3(1.);
${color}
vec3 c=mix(toon(col,N,vW,sh),col,glow); gl_FragColor=vec4(haze(c,vW)*(1.+hdr),edge); }`,
  });
}
// unlit effects: keep the alpha channel untouched since it stores outline strength. solid: opaque, cut out with discard, and o.a is its own outline strength
export function fx({ uniforms = {}, vpars = '', vmain = '', fpars = '', frag, add = true, side = THREE.FrontSide, depthWrite = false, depthTest = true, solid, hdr = solid ? .7 : 0 }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: depthWrite || !!solid, depthTest, side, uniforms: { ...U, ...uniforms }, blending: solid ? THREE.NoBlending : THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `#include <common>
varying vec3 vW,vN,vL; varying vec2 vU; uniform float uTime; uniform sampler2D uNoise; ${vpars}
void main(){ vU=uv; vec3 transformed=position; vec3 nn=normal; ${vmain}
vL=transformed; vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp; nn=mat3(instanceMatrix)*nn;
#endif
wp=modelMatrix*wp; vW=wp.xyz; vN=normalize(mat3(modelMatrix)*nn); gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `#include <common>
varying vec3 vW,vN,vL; varying vec2 vU; ${GLSL} ${fpars}
void main(){ vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vN); float fr=1.-abs(dot(V,N)),hdr=${hdr.toFixed(2)}; vec4 o=vec4(1.);
${frag}
o.rgb*=1.+hdr; gl_FragColor=o; }`,
  });
}
