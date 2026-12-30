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
// tiling surface relief as slopes. rg: broken rock, ba: fine grain
function reliefTex() {
  const n = 512, h = [new Float32Array(n * n), new Float32Array(n * n)], d = new Uint8Array(n * n * 4); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lat = c => { const g = Float32Array.from({ length: c * c }, rnd); return (x, y) => { x *= c / n; y *= c / n; const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = X % c, b = (X + 1) % c, e = (Y % c) * c, f = ((Y + 1) % c) * c; return (g[e + a] * (1 - u) + g[e + b] * u) * (1 - v) + (g[f + a] * (1 - u) + g[f + b] * u) * v; }; };
  const R = [6, 13, 29, 61, 127].map(lat), G = [64, 128, 256].map(lat);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { let a = 1, r = 0; for (const f of R) { r += (1 - Math.abs(f(x, y) * 2 - 1)) * a; a *= .52; } h[0][i] = r * 13; h[1][i] = G[0](x, y) * 2.4 + G[1](x, y) * 1.8 + G[2](x, y) * 1.2; }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) for (let k = 0; k < 2; k++) { const H = h[k], r = y * n + (x + 1) % n, l = y * n + (x + n - 1) % n, u = ((y + 1) % n) * n + x, b = ((y + n - 1) % n) * n + x, q = v => Math.max(0, Math.min(255, 127.5 + v * 100)); d[i * 4 + k * 2] = q(H[r] - H[l]); d[i * 4 + k * 2 + 1] = q(H[u] - H[b]); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const LAMPS = 8; // coloured lights at once
const v3 = (n, ...a) => [...Array(n)].map(() => new THREE.Vector3(...a)), one = () => ({ value: new THREE.Vector3(1, 1, 1) });
export const STYLES = ['Original', 'Battle anime', 'Painted', 'Cinematic', 'Mixed'];
export const U = {
  uStyle: { value: 0 }, // art style, index into STYLES
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSpace: { value: 0 }, uNoise: { value: noiseTex() }, uPaint: { value: paintTex() },
  uLN: { value: 0 }, uLA: { value: v4(LAMPS) }, uLB: { value: v4(LAMPS) }, uLC: { value: [...Array(LAMPS)].map(() => new THREE.Color()) }, uRelief: { value: reliefTex() }, uKey: one(), uAmb: one(), uFlat: one(), uGlowC: one(), uSk: { value: v3(4, 1, 1, 1) }, uNight: { value: 0 }, uKeyK: { value: 1 },
  uPrev: { value: null }, uPrevZ: { value: null }, uPrevVP: { value: new THREE.Matrix4() }, uMirror: { value: 0 }, // last frame, for reflections
  uHot: { value: v4(12) }, uHeat: { value: new Float32Array(12) }, uRing: { value: v4(4) }, uDamage: { value: 0 }, uHeight: { value: null }, uDry: { value: null }, uSea: { value: 0 },
};
// grass colour, shared by the ground and the blades that grow out of it. n1, n2: tri() at .0061 and .031
export const TURF = /*glsl*/`vec3 turf(vec4 n1,vec4 n2,float bio){ float n=n1.r*.6+n2.g*.4;
vec3 a=mix(vec3(.47,.77,.38),vec3(.70,.86,.42),smoothstep(.42,.57,n)),b=mix(vec3(.35,.66,.42),vec3(.46,.76,.42),smoothstep(.45,.54,n2.g)); return mix(a,b,smoothstep(.47,.57,bio+(n1.g-.5)*.35)); }`;
// what a mirror sees: walk along the ray through last frame's picture. a = found something
export const MIRROR = /*glsl*/`uniform sampler2D uPrev,uPrevZ; uniform mat4 uPrevVP; uniform float uMirror;
vec4 mirror(vec3 p,vec3 r){ if(uMirror<.5)return vec4(0.); float cd=distance(p,cameraPosition); if(cd>900.)return vec4(0.); float t=.6+.012*cd,lt=0.; t*=.75+.5*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
vec4 A=uPrevVP*vec4(p,1.),B=uPrevVP*vec4(r,0.); // a straight line stays straight on screen: project it once, then only step along it
for(int i=0;i<15;i++){ vec4 q=A+B*t; if(q.w<.6)break; vec2 u=q.xy/q.w*.5+.5; if(abs(u.x-.5)>.5||abs(u.y-.5)>.5)break; float z=textureLod(uPrevZ,u,0.).r;
 if(q.w>z){ if(q.w-z>(t-lt)*1.6+q.w*.02){ lt=t; t=t*1.42+.5; continue; } float a=lt,b=t; for(int k=0;k<5;k++){ float m=(a+b)*.5; q=A+B*m; u=q.xy/q.w*.5+.5; if(q.w>textureLod(uPrevZ,u,0.).r)b=m; else a=m; }
  vec2 e=smoothstep(vec2(0.),vec2(.10),.5-abs(u-.5)); return vec4(textureLod(uPrev,u,0.).rgb,e.x*e.y); }
 lt=t; t=t*1.42+.5; } return vec4(0.); }`;
export const GLSL = /*glsl*/`
uniform float uTime,uSpace,uDamage,uStyle; float UGR=-1.,HT=1.; uniform vec3 uSun; uniform sampler2D uNoise,uPaint;  uniform sampler2D uRelief; uniform int uLN; uniform vec4 uLA[${LAMPS}],uLB[${LAMPS}]; uniform vec3 uLC[${LAMPS}],uKey,uAmb,uFlat,uGlowC,uSk[4]; uniform float uNight,uKeyK;
// surface: RO roughness, ME metal, RF a reflection laid over the finished colour (rgb, amount)
float RO=.9,ME=0.,BR=1.; /* BR: brush strokes, 0 on fighters */ vec4 RF=vec4(0.);
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z; float k=uStyle<.5?0.:uStyle<1.5?4.:uStyle<2.5?.5:2.; /* blurrier noise = calmer surfaces */ return texture2D(uNoise,p.yz,k)*w.x+texture2D(uNoise,p.zx,k)*w.y+texture2D(uNoise,p.xy,k)*w.z;}
vec4 paint(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uPaint,p.yz)*w.x+texture2D(uPaint,p.zx)*w.y+texture2D(uPaint,p.xy)*w.z;}
vec3 SH=vec3(.56,.55,.84);
// sky colour by height above the horizon, e = sine of the angle
vec3 skyAt(float e){ vec3 c=mix(uSk[0],uSk[1],smoothstep(-.06,.12,e)); c=mix(c,uSk[2],smoothstep(.08,.42,e)); return mix(c,uSk[3],smoothstep(.35,.95,e)); }
vec3 haze(vec3 c,vec3 w){float d=distance(w,cameraPosition);float a=smoothstep(60.,1700.,d)*.72*(1.-uSpace*.85),s=max(0.,dot(w-cameraPosition,uSun)/max(d,.01));return mix(c,mix(mix(uSk[1],mix(uSk[1],uSk[2],.18)+.03*uFlat,clamp(a,0.,1.)),uGlowC,s*s*s*.6)*mix(vec3(1.),vec3(1.10,.72,.66),uDamage*.85),a);}
// relief from the slope texture, for ground that never moves. k strength, x 0 rock .. 1 grain
vec3 relief(vec3 p,vec3 n,float k,float x){ if(uStyle>.5&&uStyle<1.5)k*=.2; vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec4 A=texture2D(uRelief,p.yz)-.5,B=texture2D(uRelief,p.zx)-.5,C=texture2D(uRelief,p.xy)-.5; vec2 a=mix(A.xy,A.zw,x),b=mix(B.xy,B.zw,x),c=mix(C.xy,C.zw,x); vec3 g=vec3(0.,a)*w.x+vec3(b.y,0.,b.x)*w.y+vec3(c,0.)*w.z; g-=n*dot(g,n); return normalize(n-g*k); }
// relief from a height worked out in the shader, in world units: follows things that fall and spin
vec3 bump(vec3 w,vec3 n,float h){ if(uStyle>.5&&uStyle<1.5)h*=.12; vec3 sx=dFdx(w),sy=dFdy(w),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1),a=max(abs(d),1e-12); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)/a; g/=max(1.,length(g)/.8); return normalize(n-g); }
// energy lights: a point, or a line for beams. rough decides how tight the shine is
vec3 lamps(vec3 al,vec3 N,vec3 w,vec3 V,float rough){ vec3 o=vec3(0.); for(int i=0;i<${LAMPS};i++){ if(i>=uLN)break; vec3 a=uLA[i].xyz,b=uLB[i].xyz-a; float R=uLA[i].w; vec3 d=a+b*clamp(dot(w-a,b)/max(dot(b,b),1e-4),0.,1.)-w; float l=length(d); if(l>R)continue; d/=max(l,.01);
  float f=1.-l/R,v=f*f*(1.5-.5*f)*smoothstep(-.30,.75,dot(N,d)); v=v*.72+.24*smoothstep(.20,.25,v); float e=2./(rough*rough*rough*rough+.002),sp=pow(max(dot(N,normalize(d+V)),0.),e)*(1.-rough)*f*1.6; o+=uLC[i]*uLB[i].w*((al*1.15+.10)*v+sp*mix(vec3(1.),al,ME)); } return o; }
// brush strokes that stay put on the surface. They grow with distance in steps, so they keep about the same size on screen
float strokes(vec3 w,vec3 n){ float l=log2(max(distance(w,cameraPosition),6.)/6.),i=floor(l); return mix(paint(w*.17*exp2(-i),n).g,paint(w*.085*exp2(-i),n).g,smoothstep(.2,.8,l-i))-.5; }
vec3 toon(vec3 al,vec3 N,vec3 w,float sh){
  vec3 V=normalize(cameraPosition-w),up=normalize(w); float nl=dot(N,uSun),nv=max(dot(N,V),.02); float lit=smoothstep(-.02,.05,nl)*sh, hi=smoothstep(.60,.70,nl)*sh;
  float dots=length(fract(gl_FragCoord.xy*mat2(.7071,.7071,-.7071,.7071)/5.)-.5);
  float band=smoothstep(.22,.0,nl)*lit*HT; lit*=1.-.40*band*smoothstep(.36,.30,dots);
  // shade: cool light from the sky above, warm light bounced off the ground below
  float hu=dot(N,up)*.5+.5; vec3 sc=(al*SH*mix(vec3(1.08,.94,.82),vec3(.96,1.03,1.10),hu)+vec3(.035,.02,.09))*uAmb,lc=al*uKey*(.86+.20*clamp(nl,0.,1.))+sc*(1.-uKeyK)+vec3(.02,.012,0.)*uKeyK;
  lc=max(lc,sc); vec3 c=mix(sc,lc,lit); c=mix(c,max(c,min(al*1.1+.045,vec3(1.))*min(uKey,vec3(1.))),hi*.5);
  if(uStyle>.5){ float gr=dot(al,vec3(.3,.59,.11));
   if(uStyle<1.5){ // battle anime: two hard tones, rich shade, a thin bright rim
    al=clamp(mix(vec3(gr),al,1.28),0.,1.); float t=step(.02,nl)*smoothstep(.45,.55,sh); vec3 dk=mix(al*al,al,.35)*mix(SH,vec3(.52,.42,.86),.5)*.82*uAmb+vec3(.02,.0,.06); { float hl=abs(fract((gl_FragCoord.x+gl_FragCoord.y)/7.)-.5); dk*=1.-.30*step(hl,.17)*smoothstep(-.15,-.55,nl)*step(.5,HT); } /* pen hatching in the deepest shade */ c=mix(dk,max(al*uKey*1.04+.015,dk),t); c=mix(c,min(c*1.22+.05,vec3(1.)),step(.80,nl)*t*.6); c+=step(.74,1.-nv)*step(-.1,nl)*.22*uKey*(.4+.6*sh)*step(HT,.99); }
   else if(uStyle<2.5){ // painted: light wraps softly, warm where it lands, cool where it does not
    al=mix(vec3(gr),al,.90)*vec3(1.,.97,.93); float t=smoothstep(-.45,.95,nl)*mix(.22,1.,sh); vec3 dk=al*mix(vec3(.46,.36,.44),vec3(.40,.46,.68),hu)*uAmb+vec3(.02,.02,.05); c=mix(dk,al*uKey*vec3(1.12,1.02,.88),t); c+=al*vec3(.30,.12,.04)*smoothstep(.0,.35,t)*smoothstep(.75,.35,t)*uKeyK; }
   else if(uStyle>3.5){ // mixed: drawn shadow edge, painted colour, camera light
    float b=BR>0.?strokes(w,N)*BR:0.,skin=step(HT,.45),t=smoothstep(-.02,.07,nl+b*.22)*smoothstep(.30,.70,sh+b*.35);
    al=pow(clamp(mix(vec3(gr),al,BR>0.?.97:1.06)*(1.+b*.34),0.,1.),vec3(2.2))*.80*mix(vec3(1.),vec3(1.02,.84,.72),skin); vec3 k3=pow(uKey,vec3(2.2))*(1.-.45*uNight),sk=pow(mix(vec3(dot(skyAt(.55),vec3(.3,.59,.11))),skyAt(.55),.45),vec3(2.2));
    vec3 E=k3*vec3(1.62,1.44,1.18)*t*(.66+.34*max(nl,0.))+mix(vec3(.30,.22,.19)*k3,sk*vec3(.62,.60,.70)+.05,hu)*mix(uAmb,vec3(1.),.35)*(1.+skin*.7)+vec3(.10,.13,.27)*uNight*(1.+1.6*smoothstep(985.,920.,UGR>0.?UGR:length(w))); E+=vec3(.60,.17,.05)*k3*t*smoothstep(.34,.04,nl)*(.5+.5*skin); // light turns warm just before it falls into shade
    vec3 x=al*E; c=pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2)); }
   else { // cinematic: light adds up as it does in a camera, then film response
    al=pow(clamp(mix(vec3(gr),al,.80),0.,1.),vec3(2.4))*.62; vec3 k3=pow(uKey,vec3(2.2)),sk=pow(mix(vec3(dot(skyAt(.55),vec3(.3,.59,.11))),skyAt(.55),.38),vec3(2.2)),gd=vec3(.20,.17,.13)*k3; vec3 E=k3*vec3(2.45,2.15,1.75)*max(nl,0.)*sh+mix(gd,sk*.62+.03,hu)*mix(uAmb,vec3(1.),.3); vec3 x=al*E; c=pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2)); }
   }
  // shine: GGX highlight of the sun, and the sky mirrored more the smoother the surface and the flatter the view
  vec3 F0=mix(vec3(.04),al,ME),H=normalize(V+uSun),R=reflect(-V,N); float a=RO*RO,a2=a*a,nh=max(dot(N,H),0.),q=nh*nh*(a2-1.)+1.,D=a2/(3.1416*q*q+1e-5),kk=a*.5+.02,G=.25/((nv*(1.-kk)+kk)*(max(nl,0.)*(1.-kk)+kk));
  vec3 Fs=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.); float gk=uStyle<.5?1.:uStyle<1.5?.3:uStyle<2.5?.7:.6; c=mix(c,c*.45,ME); c+=min(Fs*D*G,vec3(1.4))*max(nl,0.)*uKey*sh*.9*(RO>.7?gk*gk:1.);
  vec3 Fe=F0+(max(vec3(1.-RO),F0)-F0)*pow(1.-nv,5.); c+=mix(skyAt(max(dot(R,up),-.05)),mix(uSk[1],uSk[2],.5),RO)*Fe*(1.-RO*.6)*mix(.35,1.,sh)*(1.-uSpace*.7)*(RO>.7?gk*.5+.5*step(uStyle,.5):1.);
  float wr=UGR>0.?UGR:length(w), ug=smoothstep(945.,720.,wr); if(ug>0.)c+=(al+.12)*vec3(1.,.42,.22)*ug*(.32+.55*smoothstep(-.12,-.08,-dot(N,w/wr)-.05));
  vec3 e=lamps(al,N,w,V,RO); c+=e*(1.-clamp(c,0.,1.)*.72); c=min(c,vec3(.84))+.16*(1.-exp(-max(c-.84,vec3(0.))/.16)); /* highlights ease off, so white things keep their shape */ // energy adds to dark places more than bright ones
  return mix(c,RF.rgb,RF.a); }
`;
// color: GLSL body that sets `vec3 col` (albedo), may edit N, RO (roughness), ME (metal), RF (reflection), set glow (0..1 = unlit), hdr (how far it shines past white) and edge (outline strength)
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
float sunShade(){
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 3
 if(!receiveShadow)return 1.; vec2 a=abs(vDirectionalShadowCoord[0].xy-.5),b=abs(vDirectionalShadowCoord[1].xy-.5); float f=smoothstep(.42,.48,max(a.x,a.y)),g=smoothstep(.44,.49,max(b.x,b.y)),s=1.;
 #define SHD(i) getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,1.,directionalLightShadows[i].shadowBias,directionalLightShadows[i].shadowRadius,vDirectionalShadowCoord[i])
 if(f<1.)s=SHD(0); if(f>0.){ float m=1.; if(g<1.)m=SHD(1); if(g>0.)m=mix(m,SHD(2),g); s=mix(s,m,f); } return s;
#else
 return 1.;
#endif
}
varying vec3 vW,vN,vL,vLN; varying vec2 vU; ${GLSL} ${fpars}
void main(){ vec3 N=normalize(vN); float glow=0.,edge=1.,hdr=0.,sh=sunShade(); vec3 col=vec3(1.);
${color}
vec3 c=mix(toon(col,N,vW,sh),col*mix(uFlat,vec3(1.),step(.01,hdr)),glow); gl_FragColor=vec4(haze(c,vW)*(1.+hdr),edge); }`,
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
