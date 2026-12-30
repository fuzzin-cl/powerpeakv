// Everything that happens to the picture after the scene is drawn. The scene is HDR: anything above 1 glows.
//   contact shadows (half size) + glow (a chain of shrinking copies) + sun shafts (quarter size) -> ink outlines, speed lines, impact frames, grade -> smooth edges
import * as THREE from 'three';
import { U } from '../world/toon.js';
const VS = 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', MIPS = 5;
const pass = (uniforms, fragmentShader, blend) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...(blend ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) });
// view distance from the depth buffer
const DEPTH = 'uniform sampler2D tD; uniform float uRev; uniform vec2 uNF; float Z(vec2 p){ float d=texture2D(tD,p).r; d=uRev>.5?d:1.-d; return uNF.x*uNF.y/(uNF.x+d*(uNF.y-uNF.x)); }';
const AO = /*glsl*/`varying vec2 v; uniform vec2 uPx,uTan; ${DEPTH}
vec3 P(vec2 p){ vec2 f=uPx*.5; p=(floor(p/f+1e-3)+.5)*f; float z=Z(p); // snap to a depth pixel, or flat walls shade themselves in stripes
  return vec3((p*2.-1.)*uTan*z,z); }
void main(){ vec3 c=P(v); if(c.z>1400.){ gl_FragColor=vec4(1.); return; }
vec3 r=P(v+vec2(uPx.x,0.))-c,l=c-P(v-vec2(uPx.x,0.)),u=P(v+vec2(0.,uPx.y))-c,d=c-P(v-vec2(0.,uPx.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(u.z)<abs(d.z)?u:d,n=normalize(cross(dy,dx)); if(dot(n,c)>0.)n=-n;
float R=2.6+c.z*.022,sr=min(.07,R/(c.z*uTan.y)*.5); // the reach grows with distance, so far-off houses still sit on the ground
vec2 g=mod(gl_FragCoord.xy,4.); float a0=(g.x*4.+g.y)*.3927*2.4,s=0.,as=uTan.y/uTan.x;
for(int i=0;i<12;i++){ float k=(float(i)+.5+fract(a0*.61))/13.,a=a0+float(i)*2.39996; vec2 o=vec2(cos(a)*as,sin(a))*sr*k; vec3 q=P(v+o)-c; float d2=dot(q,q); s+=max(0.,dot(q,n)/sqrt(d2+1e-4)-.12-c.z*.0004)*smoothstep(R*R,R*R*.16,d2); }
gl_FragColor=vec4(clamp(1.-s/12.*2.5*smoothstep(3.,11.,c.z),0.,1.)); }`;
const AOBLUR = /*glsl*/`varying vec2 v; uniform sampler2D tA; uniform vec2 uPx; ${DEPTH}
void main(){ float z=Z(v),s=0.,w=0.; for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){ vec2 p=v+(vec2(x,y)+.5)*uPx+uPx*.01; float k=max(.001,1.-abs(Z(p)-z)/(.6+z*.03)); s+=texture2D(tA,p).r*k; w+=k; } gl_FragColor=vec4(s/w); }`;
const BRIGHT = /*glsl*/`varying vec2 v; uniform sampler2D tA; uniform vec2 uPx;
vec4 g(vec2 o){ vec3 c=min(texture2D(tA,v+o*uPx).rgb,vec3(6.)); float m=max(c.r,max(c.g,c.b)),k=max(0.,m-1.); c/=max(m,1e-3); k*=mix(.38,1.,min(1.,(1.-min(c.r,min(c.g,c.b)))*1.6)); c*=k; // white cores glow less, so the glow takes the colour of the energy
  return vec4(c,1.)/(1.+k); }
void main(){ vec4 s=g(vec2(-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.)); gl_FragColor=vec4(s.rgb/s.w,1.); }`;
const DOWN = 'varying vec2 v; uniform sampler2D tA; uniform vec2 uPx; vec3 t(float x,float y){return texture2D(tA,v+vec2(x,y)*uPx).rgb;} void main(){ gl_FragColor=vec4(t(0.,0.)*.5+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125,1.); }';
const UP = 'varying vec2 v; uniform sampler2D tA; uniform vec2 uPx; uniform float uK; vec3 t(float x,float y){return texture2D(tA,v+vec2(x,y)*uPx).rgb;} void main(){ gl_FragColor=vec4((t(-1.,0.)+t(1.,0.)+t(0.,-1.)+t(0.,1.))*.1667+(t(-.7,-.7)+t(.7,-.7)+t(-.7,.7)+t(.7,.7))*.0833,1.)*uK; }';
const COPYZ = `varying vec2 v; ${DEPTH} void main(){ gl_FragColor=vec4(Z(v)); }`; // distance to everything, kept for next frame's reflections
// open sky near the sun, smeared away from it: whatever stands in between cuts the light into shafts
const SHAFT = /*glsl*/`varying vec2 v; uniform vec2 uSP; uniform float uAsp; ${DEPTH}
void main(){ float s=0.,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int i=0;i<28;i++){ float k=(float(i)+j)/28.; vec2 p=mix(v,uSP,k*.92),q=(p-uSP)*vec2(uAsp,1.); if(abs(p.x-.5)<.5&&abs(p.y-.5)<.5)s+=step(6000.,Z(p))*exp(-dot(q,q)*7.)*(1.-k*.45); } gl_FragColor=vec4(s/20.); }`;
// smooths the stair-steps that the ink lines leave, along the direction of each edge
const SMOOTH = /*glsl*/`varying vec2 v; uniform sampler2D tA; uniform vec2 uPx; const vec3 W=vec3(.299,.587,.114);
void main(){ vec4 c=texture2D(tA,v); float a=dot(texture2D(tA,v-uPx).rgb,W),b=dot(texture2D(tA,v+vec2(uPx.x,-uPx.y)).rgb,W),d=dot(texture2D(tA,v+vec2(-uPx.x,uPx.y)).rgb,W),e=dot(texture2D(tA,v+uPx).rgb,W),m=dot(c.rgb,W),lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));
if(hi-lo<max(.04,hi*.10)){ gl_FragColor=c; return; }
vec2 q=vec2(-((a+b)-(d+e)),(a+d)-(b+e)); q=clamp(q/(min(abs(q.x),abs(q.y))+max((a+b+d+e)*.03125,.0078)),-8.,8.)*uPx;
vec3 A=.5*(texture2D(tA,v-q*.16667).rgb+texture2D(tA,v+q*.16667).rgb),B=A*.5+.25*(texture2D(tA,v-q*.5).rgb+texture2D(tA,v+q*.5).rgb); float l=dot(B,W); gl_FragColor=vec4(l<lo||l>hi?A:B,1.); }`;
// brush strokes: around each point eight wedges are averaged and the calmest win, stretched along the nearest edge
const PAINT = /*glsl*/`varying vec2 v; uniform sampler2D tA; uniform vec2 uPx; uniform float uStyle,uFine; ${DEPTH}
float L(vec2 o){ return dot(texture2D(tA,v+o*uPx).rgb,vec3(.3,.59,.11)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ float sc=1./(uPx.y*1080.),k=2.*sc; vec2 g=vec2(L(vec2(k,0.))-L(vec2(-k,0.))+.5*(L(vec2(k))-L(vec2(-k,k))+L(vec2(k,-k))-L(vec2(-k))),L(vec2(0.,k))-L(vec2(0.,-k))+.5*(L(vec2(k))-L(vec2(k,-k))+L(vec2(-k,k))-L(vec2(-k)))); float gl=length(g); vec2 px=v/uPx/sc; float fa=n2(px/90.)*6.283; vec2 t=normalize(mix(vec2(cos(fa),sin(fa)),vec2(-g.y,g.x)/max(gl,1e-4),smoothstep(.02,.10,gl)));
 float R=sc*(uStyle>3.5?mix(1.3,7.5,smoothstep(16.,120.,Z(v))):mix(3.6,13.,smoothstep(9.,55.,Z(v)))); vec4 o=vec4(0.); // small brush close by, so faces stay readable
 vec3 c0=texture2D(tA,v).rgb; if(uFine<.5||uStyle>3.5&&(gl<.012||Z(v)>6000.))o=vec4(c0,1.); // nothing to paint over in calm spots
 else for(int i=0;i<8;i++){ float a=float(i)*.7854; vec3 m=c0,q=c0*c0; for(int j=1;j<7;j++){ float r=j<1?.0:j<3?.42:1.,b=a+(j<1?0.:j<3?(float(j)-1.5)*.5:(float(j)-4.5)*.22); vec2 d=vec2(cos(b)*1.7,sin(b)*.65)*r*R; d=t*d.x+vec2(-t.y,t.x)*d.y; vec3 c=texture2D(tA,v+d*uPx).rgb; m+=c; q+=c*c; } m/=7.; q=abs(q/7.-m*m); float w=1./(1.+pow((q.r+q.g+q.b)*900.,3.)); o+=vec4(m,1.)*w; }
 vec3 c=o.rgb/o.a; if(uStyle>3.5){ // the ink goes on top, a little soft like a pen on paper
  float k=texture2D(tA,v).a*.4; vec2 e=uPx*.75; k+=.15*(texture2D(tA,v+vec2(e.x,0.)).a+texture2D(tA,v-vec2(e.x,0.)).a+texture2D(tA,v+vec2(0.,e.y)).a+texture2D(tA,v-vec2(0.,e.y)).a); gl_FragColor=vec4(mix(c*vec3(.17,.11,.13),c,k),1.); return; }
 float br=0.; for(int j=-4;j<=4;j++)br+=n2((px+t*float(j)*3.4)*.42); br=(br/9.-.5)*2.; /* noise smeared along the stroke = bristles */ float cv=(n2(px*vec2(.9,.35))+n2(px*vec2(.35,.9)))*.5-.5; c*=1.+br*.24+cv*.05; gl_FragColor=vec4(c,1.); }`;
export class Post {
  constructor(r) {
    this.r = r; const s = r.getDrawingBufferSize(new THREE.Vector2()); const d = new THREE.DepthTexture(s.x, s.y, THREE.FloatType); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, depthTexture: d, type: THREE.HalfFloatType });
    const T = type => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type }), px = () => ({ value: new THREE.Vector2() }); this.ldr = T(THREE.UnsignedByteType); this.ao = T(THREE.UnsignedByteType); this.ao2 = T(THREE.UnsignedByteType); this.pz = T(THREE.HalfFloatType); this.sh = T(THREE.UnsignedByteType); this.pz.texture.minFilter = this.pz.texture.magFilter = THREE.NearestFilter; U.uPrev.value = this.ldr.texture; U.uPrevZ.value = this.pz.texture; this.mip = [...Array(MIPS)].map(() => T(THREE.HalfFloatType));
    this.u = { tC: { value: this.rt.texture }, tD: { value: d }, uPx: { value: new THREE.Vector2() }, uRev: { value: r.capabilities.reversedDepthBuffer || r.state?.buffers?.depth?.getReversed?.() ? 1 : 0 }, uT: { value: 0 }, uSpeed: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uInk: { value: 0 }, uSeed: { value: 0 }, uFlash: { value: 0 }, uWet: { value: 0 }, uAb: { value: 0 }, uDark: { value: 0 }, uFov: { value: 1 }, tB: { value: this.mip[0].texture }, tO: { value: this.ao2.texture }, tS: { value: this.sh.texture }, uShaft: { value: new THREE.Vector3() }, uGlow: { value: 1 }, uAO: { value: 1 } }; const D = { tD: this.u.tD, uRev: this.u.uRev, uNF: { value: new THREE.Vector2(.6, 9000) } }, A = () => ({ tA: { value: null }, uPx: px() });
    this.mA = pass({ ...D, uPx: px(), uTan: px() }, AO); this.mZ = pass({ ...D }, COPYZ); this.mSh = pass({ ...D, uSP: px(), uAsp: { value: 1 } }, SHAFT); this.mAB = pass({ ...D, ...A() }, AOBLUR); this.mAB.uniforms.tA.value = this.ao.texture; this.mBr = pass(A(), BRIGHT); this.mBr.uniforms.tA.value = this.rt.texture; this.mD = pass(A(), DOWN); this.mU = pass({ ...A(), uK: { value: .82 } }, UP, true); this.mS = pass(A(), SMOOTH); this.mS.uniforms.tA.value = this.ldr.texture; this.mP = pass({ ...D, tA: { value: this.ldr.texture }, uPx: this.mS.uniforms.uPx, uStyle: U.uStyle, uFine: { value: 1 } }, PAINT); this.u.uStyle = U.uStyle;
    this.m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: /*glsl*/`
varying vec2 v; uniform sampler2D tC,tD,tB,tO,tS; uniform float uGlow,uAO,uStyle; uniform vec3 uShaft; uniform vec2 uPx,uC; uniform float uRev,uT,uSpeed,uInk,uSeed,uFlash,uWet,uAb,uFov,uDark;
float D(vec2 p){ float d=texture2D(tD,p).r; return uRev>.5?d:1.-d; }
float ST(vec2 p){ return smoothstep(.028,.044,texture2D(tC,p).a); }
float h(float n){return fract(sin(n*91.17+uSeed*7.31)*43758.5);} float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
void main(){ float asp=uPx.y/uPx.x; vec2 d=v-uC; d.x*=asp; float r=length(d), an=atan(d.y,d.x);
vec4 s=texture2D(tC,v); vec3 c=s.rgb; if(uAb>0.){ vec2 o=(v-uC)*uAb*.02; c.r=texture2D(tC,v-o).r; c.b=texture2D(tC,v+o).b; }
float hot=max(c.r,max(c.g,c.b)); c/=max(1.,hot); float px=max(1.,1.25/(uPx.y*1080.)); if(uStyle>.5&&uStyle<1.5)px*=1.9; if(uStyle>3.5)px*=1.35; float line=0.; vec2 o=uPx*px; float z=D(v),a=D(v+vec2(o.x,0.)),b=D(v-vec2(o.x,0.)),e=D(v+vec2(0.,o.y)),f=D(v-vec2(0.,o.y));
float k=max(z,1e-7), lap=max(abs(a+b-2.*z),abs(e+f-2.*z))/max(k,min(max(max(a,b),max(e,f)),k*3.)); float pa=uPx.y*px*uFov;
// a silhouette belongs to whatever is in front, so grass and energy (outline strength 0) never put a dark rim on what is behind them
float fa=1.,zz=z*.97; if(a>zz)fa*=ST(v+vec2(o.x,0.)); if(b>zz)fa*=ST(v-vec2(o.x,0.)); if(e>zz)fa*=ST(v+vec2(0.,o.y)); if(f>zz)fa*=ST(v-vec2(0.,o.y));
float sil=smoothstep(.05,.11,lap)*min(1.,s.a*25.)*fa, cr=smoothstep(pa*.9,pa*1.7,lap)*min(1.,s.a); float zf=smoothstep(.00016,.0009,z); float ed=max(sil*mix(.35,1.,zf),cr*zf*.85);
if(uInk<.5){ float oc=smoothstep(.96,.50,texture2D(tO,v).r)*uAO*(1.-clamp(hot-1.,0.,1.))*mix(.35,1.,min(1.,s.a*25.))*step(s.a,1.2); /* outline strength 2 = gives off its own light, never shaded */ c*=mix(vec3(1.),uStyle>1.5?vec3(.42,.41,.47):vec3(.50,.43,.70),uStyle>.5&&uStyle<1.5?oc*.6:oc); if(uStyle<.5)c=mix(c,c*vec3(.20,.15,.30),ed*.92); else if(uStyle<1.5)c=mix(c,c*vec3(.05,.03,.09),ed); else if(uStyle>3.5)line=ed*mix(.30,1.,smoothstep(.0012,.010,z)); // inked after the brush has passed, lighter far away
 if(uDark>0.)c=mix(c,c*vec3(.34,.24,.58)+vec3(.02,.0,.05),uDark*smoothstep(.032,.018,z));
 c=mix(c,vec3(.10,.38,.55)+c*vec3(.25,.45,.45),uWet*.6);
 if(uSpeed>0.){ float q=n1(an*26.+floor(uT*24.)*13.7)*n1(an*61.+floor(uT*24.)*5.1); float l=smoothstep(.62-.24*uSpeed,.68-.24*uSpeed,q+(r-.62)*.55)*smoothstep(.30,.62,r); c=mix(c,vec3(1.),l*.75*min(1.,uSpeed*1.4)); }
 vec3 bl=texture2D(tB,v).rgb*uGlow*mix(1.,.10,clamp((hot-1.)*3.,0.,1.)); // light spills around the source, the painting inside it stays
  bl+=uShaft*texture2D(tS,v).r*(1.-.6*clamp((hot-1.)*3.,0.,1.)); c=1.-(1.-c)*exp(-bl*1.35); float gl=dot(c,vec3(.3,.59,.11)); c=clamp(mix(vec3(gl),c,1.07),0.,1.); c=mix(c,c*c*(3.-2.*c),.20); // glow, then a touch more colour and contrast
 if(uStyle>.5){ float q=dot(c,vec3(.3,.59,.11)); if(uStyle<1.5){ c=mix(vec3(q),c,1.16); c=mix(c,c*c*(3.-2.*c),.35); } else if(uStyle<2.5){ c=mix(vec3(q),c,.92); c=mix(c*vec3(.94,.97,1.06),c*vec3(1.05,1.,.90),smoothstep(.2,.8,q)); }
  else if(uStyle>3.5){ c=mix(vec3(q),c,1.04); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.95,.98,1.05),vec3(1.04,1.,.94),smoothstep(.15,.8,q)); c*=1.-smoothstep(.55,1.25,r)*.12; }
  else { c=mix(vec3(q),c,.84); c=mix(c,c*c*(3.-2.*c),.30); c*=mix(vec3(.93,1.,1.06),vec3(1.05,1.,.93),smoothstep(.15,.75,q)); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.022; c*=1.-smoothstep(.45,1.2,r)*.22; } c=clamp(c,0.,1.); }
 float vg=smoothstep(.55,1.25,r); c*=1.-vg*.16; c=mix(c,vec3(1.,.97,.90),uFlash);
} else { // drawn frame: paper, ink, one accent colour
 float L=dot(texture2D(tC,v+vec2(h(floor(v.y*90.))-.5,0.)*uPx*3.).rgb,vec3(.35,.5,.15)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 float hat=step(.5,fract((v.x*asp+v.y)*120.+n1(v.y*40.)*.8)); float bl=step(L,.36)+step(L,.52)*hat; float ink=clamp(bl+step(.25,max(sil,cr)),0.,1.);
 float w=n1(an*17.)*.6+n1(an*53.)*.4; float ray=step(.60-r*.28,w)*step(.13+.10*n1(an*9.),r); float ring=step(abs(r-.13-.07*n1(an*14.)),.006+.01*n1(an*31.));
 bool inv=mod(uInk,2.)<.5; vec3 pap=vec3(.99,.96,.90),blk=vec3(.07,.04,.10); vec3 acc=uInk<1.5?vec3(1.,.22,.42):uInk<2.5?vec3(.15,.85,1.):vec3(1.,.62,.12);
 float t=clamp(max(ink*step(r,9.),ray),0.,1.); if(ray>.5)t=1.-step(.5,ink)*.0; if(inv)t=1.-t; c=mix(pap,blk,t); c=mix(c,inv?pap:blk,ring); if(r<.13+.07*n1(an*14.)&&ink<.5)c=inv?acc:pap; if(sat>.62&&L>.42&&ray<.5)c=acc; }
gl_FragColor=vec4(c,1.-line); }` });
    this.fine = true; /* contact shadows, shafts and reflections */ this.sp = new THREE.Vector3(); this.fw = new THREE.Vector3(); this.sc = new THREE.Scene(); const q = this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.sc.add(q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.size();
  }
  size() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, s.x >> 1), h = Math.max(2, s.y >> 1); this.rt.setSize(s.x, s.y); this.ldr.setSize(s.x, s.y); this.ao.setSize(w, h); this.ao2.setSize(w, h); this.pz.setSize(w, h); this.sh.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.mip.forEach((m, i) => m.setSize(Math.max(2, w >> i), Math.max(2, h >> i)));
    this.u.uPx.value.set(1 / s.x, 1 / s.y); this.mS.uniforms.uPx.value.set(1 / s.x, 1 / s.y); this.mBr.uniforms.uPx.value.set(1 / s.x, 1 / s.y); this.mA.uniforms.uPx.value.set(1 / w, 1 / h); this.mAB.uniforms.uPx.value.set(1 / w, 1 / h);
  }
  draw(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(sc, cam) {
    const st = U.uStyle.value; if (st === 2 || st === 3) { this.u.uInk.value = 0; this.u.uSpeed.value *= .3; } // drawn frames belong to the anime styles
    const r = this.r, t = Math.tan(cam.fov * Math.PI / 360); this.u.uFov.value = 2 * t; r.setRenderTarget(this.rt); r.render(sc, cam); this.u.uRev.value = cam.reversedDepth ? 1 : 0; const ac = r.autoClear; for (const m of [this.mA, this.mAB, this.mZ, this.mSh, this.mP]) m.uniforms.uNF.value.set(cam.near, cam.far);
    if (this.u.uInk.value < .5) { // the drawn impact frames use neither
      if (this.fine) { this.mA.uniforms.uTan.value.set(t * cam.aspect, t); this.draw(this.mA, this.ao); this.draw(this.mAB, this.ao2); }
      const M = this.mip, step = (m, a, b) => { m.uniforms.tA.value = a.texture; m.uniforms.uPx.value.set(1 / a.width, 1 / a.height); this.draw(m, b); }; this.draw(this.mBr, M[0]); for (let i = 1; i < MIPS; i++) step(this.mD, M[i - 1], M[i]); r.autoClear = false; for (let i = MIPS - 1; i > 0; i--) step(this.mU, M[i], M[i - 1]); r.autoClear = ac;
    }
    // the sun in the frame, or just outside it, sends shafts of light
    const S = U.uSun.value; let p = this.sp.copy(cam.position).addScaledVector(S, 1000).project(cam), f = S.dot(cam.getWorldDirection(this.fw)), k = f <= .05 ? 0 : (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x), Math.abs(p.y)), 1, 1.7)) * U.uKeyK.value * (1 - U.uSpace.value * .8) * (.34 + .8 * Math.max(0, 1 - U.uAmb.value.y) * (1 - U.uNight.value));
    this.u.uAO.value = this.fine ? this.aoK ??= this.u.uAO.value : 0; if (!this.fine) k = 0; if (k > .01 && this.u.uInk.value < .5) { this.mSh.uniforms.uSP.value.set(p.x * .5 + .5, p.y * .5 + .5); this.mSh.uniforms.uAsp.value = cam.aspect; this.draw(this.mSh, this.sh); } this.u.uShaft.value.copy(U.uGlowC.value).multiplyScalar(k);
    this.mP.uniforms.uFine.value = this.fine ? 1 : 0; this.draw(this.m, this.ldr); this.draw(st === 2 || st === 4 && this.u.uInk.value < .5 ? this.mP : this.mS, null);
    if (this.fine) this.draw(this.mZ, this.pz); U.uPrevVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uMirror.value = this.fine && this.u.uInk.value < .5 ? 1 : 0;
  }
}
