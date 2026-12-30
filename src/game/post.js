// One full-screen pass: ink outlines from depth, speed lines, and the hand-drawn impact frames.
import * as THREE from 'three';
export class Post {
  constructor(r) {
    this.r = r; const s = r.getDrawingBufferSize(new THREE.Vector2()); const d = new THREE.DepthTexture(s.x, s.y, THREE.FloatType); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, depthTexture: d, type: THREE.UnsignedByteType });
    this.u = { tC: { value: this.rt.texture }, tD: { value: d }, uPx: { value: new THREE.Vector2() }, uRev: { value: r.capabilities.reversedDepthBuffer || r.state?.buffers?.depth?.getReversed?.() ? 1 : 0 }, uT: { value: 0 }, uSpeed: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uInk: { value: 0 }, uSeed: { value: 0 }, uFlash: { value: 0 }, uWet: { value: 0 }, uAb: { value: 0 }, uDark: { value: 0 }, uFov: { value: 1 } };
    this.m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: /*glsl*/`
varying vec2 v; uniform sampler2D tC,tD; uniform vec2 uPx,uC; uniform float uRev,uT,uSpeed,uInk,uSeed,uFlash,uWet,uAb,uFov,uDark;
float D(vec2 p){ float d=texture2D(tD,p).r; return uRev>.5?d:1.-d; }
float h(float n){return fract(sin(n*91.17+uSeed*7.31)*43758.5);} float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
void main(){ float asp=uPx.y/uPx.x; vec2 d=v-uC; d.x*=asp; float r=length(d), an=atan(d.y,d.x);
vec4 s=texture2D(tC,v); vec3 c=s.rgb; if(uAb>0.){ vec2 o=(v-uC)*uAb*.02; c.r=texture2D(tC,v-o).r; c.b=texture2D(tC,v+o).b; }
float px=max(1.,1.25/(uPx.y*1080.)); vec2 o=uPx*px; float z=D(v),a=D(v+vec2(o.x,0.)),b=D(v-vec2(o.x,0.)),e=D(v+vec2(0.,o.y)),f=D(v-vec2(0.,o.y));
float k=max(z,1e-7), lap=max(abs(a+b-2.*z),abs(e+f-2.*z))/max(k,min(max(max(a,b),max(e,f)),k*3.)); float pa=uPx.y*px*uFov;
float sil=smoothstep(.05,.11,lap)*min(1.,s.a*25.), cr=smoothstep(pa*.9,pa*1.7,lap)*s.a; float zf=smoothstep(.00016,.0009,z); float ed=max(sil*mix(.35,1.,zf),cr*zf*.85);
if(uInk<.5){ c=mix(c,c*vec3(.20,.15,.30),ed*.92);
 if(uDark>0.)c=mix(c,c*vec3(.34,.24,.58)+vec3(.02,.0,.05),uDark*smoothstep(.032,.018,z));
 c=mix(c,vec3(.10,.38,.55)+c*vec3(.25,.45,.45),uWet*.6);
 if(uSpeed>0.){ float q=n1(an*26.+floor(uT*24.)*13.7)*n1(an*61.+floor(uT*24.)*5.1); float l=smoothstep(.62-.24*uSpeed,.68-.24*uSpeed,q+(r-.62)*.55)*smoothstep(.30,.62,r); c=mix(c,vec3(1.),l*.75*min(1.,uSpeed*1.4)); }
 float vg=smoothstep(.55,1.25,r); c*=1.-vg*.16; c=mix(c,vec3(1.,.97,.90),uFlash);
} else { // drawn frame: paper, ink, one accent colour
 float L=dot(texture2D(tC,v+vec2(h(floor(v.y*90.))-.5,0.)*uPx*3.).rgb,vec3(.35,.5,.15)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 float hat=step(.5,fract((v.x*asp+v.y)*120.+n1(v.y*40.)*.8)); float bl=step(L,.36)+step(L,.52)*hat; float ink=clamp(bl+step(.25,max(sil,cr)),0.,1.);
 float w=n1(an*17.)*.6+n1(an*53.)*.4; float ray=step(.60-r*.28,w)*step(.13+.10*n1(an*9.),r); float ring=step(abs(r-.13-.07*n1(an*14.)),.006+.01*n1(an*31.));
 bool inv=mod(uInk,2.)<.5; vec3 pap=vec3(.99,.96,.90),blk=vec3(.07,.04,.10); vec3 acc=uInk<1.5?vec3(1.,.22,.42):uInk<2.5?vec3(.15,.85,1.):vec3(1.,.62,.12);
 float t=clamp(max(ink*step(r,9.),ray),0.,1.); if(ray>.5)t=1.-step(.5,ink)*.0; if(inv)t=1.-t; c=mix(pap,blk,t); c=mix(c,inv?pap:blk,ring); if(r<.13+.07*n1(an*14.)&&ink<.5)c=inv?acc:pap; if(sat>.62&&L>.42&&ray<.5)c=acc; }
gl_FragColor=vec4(c,1.); }` });
    this.sc = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.sc.add(q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.size();
  }
  size() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()); this.rt.setSize(s.x, s.y); this.u.uPx.value.set(1 / s.x, 1 / s.y); }
  render(sc, cam) { this.u.uFov.value = 2 * Math.tan(cam.fov * Math.PI / 360); this.r.setRenderTarget(this.rt); this.r.render(sc, cam); this.u.uRev.value = cam.reversedDepth ? 1 : 0; this.r.setRenderTarget(null); this.r.render(this.sc, this.cam); }
}
