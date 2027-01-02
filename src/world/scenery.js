// Terrain, ocean, lava, sky, clouds, trees, grass materials + objects
import * as THREE from 'three';
import { toon, fx, U, GLSL, TURF, MIRROR } from './toon.js';
import { R0, LAVA_R, CORE_R, CITY_R, CITY_N, BLOCK, STREET, ARENA, ARENA_D, APRON, PAD, TILED, arenaDist, faceDir, ss, noise } from './heightfield.js';

export function cityFrames(cities) { // local axes: columns east, north, up
  return cities.map(c => { const u = new THREE.Vector3(...c), e = new THREE.Vector3(0, 1, 0).cross(u).normalize(), n = u.clone().cross(e); return { u, e, n, m: new THREE.Matrix3().set(e.x, e.y, e.z, n.x, n.y, n.z, u.x, u.y, u.z) }; });
}
export function terrainMaterial(planet, frames, broken) { // broken: chunks ride on moving fragments, so texture from their original position. Only the old seabed keeps its water tint, not the rock beneath
  const fix = c => broken ? 'vec3 PW=vL; UGR=length(vL);' + c.replace(/\bvW\b/g, 'PW').replace(/distance\(PW,/g, 'distance(vW,').replace('uDamage*.12', '.045').replace('dot(N,dir)', 'dot(normalize(vLN),dir)').replace('if(h0<0.&&', 'if(dep<4.&&h0<0.&&') : c;
  U.uHeight.value = planet.heightTex; U.uDry.value = planet.dryTex;
  return toon({
    uniforms: { uCity: { value: frames.map(f => f.m) }, uArena: { value: (({ u, e, n }) => new THREE.Matrix3().set(e.x, e.y, e.z, n.x, n.y, n.z, u.x, u.y, u.z))(planet.arena) }, uPad: { value: planet.sites.slice(0, TILED).map(p => new THREE.Vector4(p.u.x, p.u.y, p.u.z, p.D)) } },
    fpars: TURF + MIRROR + /*glsl*/`
uniform samplerCube uHeight,uDry; uniform mat3 uCity[${CITY_N}],uArena; uniform vec4 uPad[${TILED}]; uniform vec4 uHot[12]; uniform float uHeat[12]; uniform vec4 uRing[4];
vec2 cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 q=i+g;vec3 o=vec3(h13(q),h13(q+17.3),h13(q+41.7));vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
vec3 street(vec2 q,vec3 base,float n,out float paved){
  vec2 g=abs(fract(q/${BLOCK}.+.5)-.5)*${BLOCK}.; float st=min(g.x,g.y), o=max(g.x,g.y); paved=1.;
  vec3 road=vec3(.55,.55,.64)+.03*step(.5,n);
  if(st<${STREET / 2 - 1.6}){ float along=g.x<g.y?q.y:q.x; vec3 c=road; if(st<.28&&o>9.&&fract(along/5.)<.55)c=vec3(.98,.93,.78); if(o<9.6&&o>6.6&&st<3.6&&fract((g.x<g.y?q.x:q.y)/1.7)<.55)c=vec3(.95,.94,.90); return c; }
  if(st<${STREET / 2 - 1.3})return vec3(.82,.79,.76);
  if(st<${STREET / 2 + 1.6}){ vec2 t=fract(q/1.7); return vec3(.93,.86,.76)*(1.-.10*step(.92,max(t.x,t.y))); }
  vec2 b=floor(q/${BLOCK}.+.5); if(h13(vec3(b,3.))<.55){ vec2 t=fract(q/3.4+vec2(floor(q.y/3.4)*.5,0.)); return mix(vec3(.96,.83,.68),vec3(.92,.74,.62),step(.5,fract(floor(q.x/3.4+floor(q.y/3.4)*.5)*.5)))*(1.-.08*step(.94,max(t.x,t.y))); }
  paved=0.; return base; }`,
    color: fix(/*glsl*/`
float r=length(vW); vec3 dir=vW/r; vec2 hb=textureCube(uHeight,dir).rg; float h0=hb.x, alt=r-${R0}., dep=h0-alt, bio=hb.y;
vec4 n1=tri(vW*.0061,dir), n2=tri(vW*.031,dir), n3=tri(vW*.12,dir); float n=n1.r*.6+n2.g*.4, flat_=dot(N,dir); edge=.05;
float skin=dep; if(dep>2.6&&dep<40.){ vec3 e1=normalize(cross(dir,abs(dir.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),e2=cross(dir,e1); vec2 g=vec2(textureCube(uHeight,dir+e1*.004).r,textureCube(uHeight,dir+e2*.004).r)-h0; skin=dep/sqrt(1.+dot(g,g)*.0625); } // how far in from the old surface, not straight down: on a cliff those differ, and the rim of a cut would show as a ragged patch
if(skin<2.6+n2.r){
  col=turf(n1,n2,bio); col=mix(col,mix(vec3(.96,.84,.56),vec3(.93,.75,.50),smoothstep(.5,.52,n2.b)),smoothstep(.36,.33,bio+(n-.5)*.12));
  float flower=step(.80,n3.a)*step(.60,n1.g)*step(.4,bio); vec3 fc=mix(vec3(1.,.72,.80),vec3(1.,.95,.62),step(.5,n2.r)); col=mix(col,fc,flower*.8*smoothstep(260.,60.,distance(vW,cameraPosition)));
  col*=1.+.09*(step(.54,n3.b)-.5);
  col=mix(col,mix(vec3(.99,.90,.70),vec3(.95,.82,.60),step(.52,n2.b)),smoothstep(4.6,3.8,h0+(n-.5)*3.));
  if(h0<0.)col=mix(vec3(.80,.83,.62),vec3(.36,.56,.66),smoothstep(-2.,-34.,h0+(n-.5)*12.));
  float rk=smoothstep(.80,.76,flat_+(n2.r-.5)*.14); vec3 rock=mix(vec3(.70,.64,.74),vec3(.56,.52,.68),smoothstep(.48,.52,n2.b)); rock=mix(rock,vec3(.83,.74,.74),smoothstep(.60,.63,n1.b+n3.b*.2-.1)); if(h0>0.)col=mix(col,rock,max(rk,smoothstep(62.,74.,h0+(n-.5)*50.)));
  // materials: rock is broken and rough, sand and soil are grainy, paving is smoother
  float rr=h0>0.?max(rk,smoothstep(62.,74.,h0+(n-.5)*50.)):0.; float nearK=smoothstep(420.,60.,distance(vW,cameraPosition)); N=relief(vW*mix(.21,.045,rr),N,mix(.34,1.15,rr),1.-rr); if(rr>.2)N=relief(vW*.17,N,.55*rr*nearK,0.); RO=mix(.94,.78,rr);
  float snow=smoothstep(98.,102.,h0+(n-.5)*70.+(abs(dir.y)-.6)*150.)*smoothstep(.55,.62,flat_+n2.r*.12); if(h0>1.)col=mix(col,vec3(.97,.98,1.),snow); RO=mix(RO,.50,snow);
  for(int i=0;i<${CITY_N};i++){ vec3 q=uCity[i]*dir; if(q.z>.9){ vec2 p=q.xy/q.z*${R0}.; float l=length(p); if(l<${CITY_R}.+14.){ float pv; vec3 s=street(p,col,n3.r,pv); float ct=step(l,${CITY_R}.+n2.r*26.-10.); col=mix(col,s,ct); if(ct>.5&&pv>.5){ float wear=smoothstep(.46,.60,n2.r); N=relief(vW*.42,N,.30,1.); RO=mix(.72,.48,wear); } } } }
} else {
  N=relief(vW*.05,N,1.1,0.); N=relief(vW*.19,N,.5*smoothstep(260.,40.,distance(vW,cameraPosition)),0.); RO=.74; edge=.05; float b=dep+(n1.r-.5)*34.+(n2.g-.5)*9.; float k=fract(b/46.);
  vec3 s=k<.22?vec3(.85,.56,.38):k<.45?vec3(.72,.42,.33):k<.58?vec3(.93,.70,.48):k<.82?vec3(.60,.36,.36):vec3(.50,.31,.38);
  vec3 bas=mix(vec3(.36,.28,.44),vec3(.28,.22,.38),step(.5,n2.b)); if(k<.2)bas=vec3(.45,.33,.48);
  col=mix(s,bas,smoothstep(95.,125.,b)); col*=1.+.14*(step(.55,n3.b)-.5)+.10*(step(.6,n2.b)-.5);
  col=mix(col,vec3(.30,.42,.26),smoothstep(4.4,3.8,skin+n3.r)*step(.5,h0));
  float hot=smoothstep(${R0 - 190}.,${LAVA_R}.,r); hot=1.-smoothstep(${LAVA_R}.,${R0 - 190}.,r);
  if(hot>0.){ vec2 c=cells(vW*.028+n1.rgb*.7); float cr=smoothstep(.16*hot+.03,.02,c.y-c.x); vec3 lv=mix(vec3(1.,.36,.10),vec3(1.,.86,.36),smoothstep(.09,.02,c.y-c.x)); col=mix(col,lv,cr); glow=cr*.95; hdr=cr*.6; }
  if(r<${CORE_R + 30}.){ vec2 c=cells(vW*.045+uTime*.05); float e=c.y-c.x; col=e<.07?vec3(1.,1.,.86):e<.2?vec3(1.,.80,.30):mix(vec3(1.,.42,.22),vec3(.93,.20,.46),smoothstep(.35,.36,c.x+.08*sin(uTime*2.))); glow=1.; edge=2.; hdr=e<.2?.6:.12; }
}
{ vec3 q=uArena*dir; if(q.z>.8&&dep<9.){ vec2 p=q.xy/q.z*${ARENA_D}.; float m=max(abs(p.x),abs(p.y)); if(m<${ARENA + APRON}.+5.){ // white tiles, 6 m across
  float cd=distance(vW,cameraPosition),px=cd*.003,rr=length(p); vec2 fp=abs(fract(p/12.)-.5),g=(.5-fp)*12.,k=floor(p/12.); float gd=min(g.x,g.y),fade=1./(1.+px*1.5),ln=(1.-smoothstep(.09,.14+px,gd))*fade, tn=h13(vec3(k,5.)), wear=smoothstep(.38,.74,n2.g*.6+n3.r*.4);
  col=vec3(.80,.815,.85)*(1.+.07*(tn-.5)-.055*mod(k.x+k.y,2.)); col*=1.-.05*step(.55,n3.b); // glazed white tiles, no two quite alike
  // inlay: rings and an eight pointed star in the middle, two bands along the rim
  float an=atan(p.y,p.x),st=abs(fract(an/6.2832*8.)-.5)*2.,star=mix(17.,43.,st*st); vec3 navy=vec3(.27,.30,.50),gold=vec3(.90,.70,.40);
  if(rr<62.){ if(rr<54.&&rr>51.)col=navy; else if(abs(rr-57.)<.6)col=gold; if(rr<star)col*=mix(vec3(.80,.85,.96),vec3(.90,.93,1.),step(.5,fract(an/6.2832*16.))); if(abs(rr-star)<.45)col=gold; if(rr<13.)col=navy; if(abs(rr-13.)<.5||abs(rr-9.)<.3||rr<3.)col=gold; }
  float rim=${ARENA}.-m; if(rim<16.&&rim>10.)col=navy; else if(rim<9.&&rim>7.6)col=gold;
  col=mix(col,vec3(.47,.49,.60),ln*.85); if(min(abs(p.x),abs(p.y))<.5&&rr>62.&&rim>16.)col=mix(col,navy,.8*fade);
  glow=0.; hdr=0.; edge=.05; ME=0.; RF=vec4(0.); RO=.5; N=normalize(vN); vec3 au=normalize(vec3(uArena[0].z,uArena[1].z,uArena[2].z));
  if(m>${ARENA}.+4.5&&m<${ARENA + APRON}.+.2&&dep<2.&&dot(N,au)>.9){ // the lower step: big slabs of blue stone
    bool ew=abs(p.x)>abs(p.y); float al=ew?p.y:p.x,j=min((.5-abs(fract(al/18.)-.5))*18.,abs(abs(p.x)-abs(p.y))*.7); float t=h13(vec3(floor(al/18.),ew?1.:2.,step(0.,ew?p.x:p.y)));
    col=mix(vec3(.40,.50,.76),vec3(.52,.53,.56),uNight)*(1.+.12*(t-.5))*(1.-.05*step(.55,n3.b)); col=mix(col,vec3(.22,.27,.47),(1.-smoothstep(.10,.16+px,j))*fade*.85); N=au; RO=mix(.34,.5,wear); }
  else if(m>${ARENA}.+.2||dep>2.){ col=mix(vec3(.46,.51,.70),vec3(.44,.44,.47),uNight); N=relief(vW*.12,N,.5,0.); } else if(dot(N,au)>.96){ N=au; RO=mix(.22,.36,wear); /*MIRROR*/ } } } }
for(int i=0;i<${TILED};i++){ vec3 pu=uPad[i].xyz; float q=dot(pu,dir); if(q>.97&&dep<9.){ // the places of the trainers that have a floor. Small arenas and tournament grounds: the same tiles, a ring in the middle and a band round the edge
  vec3 pe=normalize(cross(vec3(0.,1.,0.),pu)); vec2 p=vec2(dot(pe,dir),dot(cross(pu,pe),dir))/q*uPad[i].w; float m=max(abs(p.x),abs(p.y)); if(m<${PAD}.+5.){
    float px=distance(vW,cameraPosition)*.003,rr=length(p),rim=${PAD}.-m; vec2 g=(.5-abs(fract(p/11.)-.5))*11.,k=floor(p/11.); vec3 navy=vec3(.27,.30,.50),gold=vec3(.90,.70,.40);
    col=vec3(.80,.815,.85)*(1.+.07*(h13(vec3(k,5.))-.5)-.055*mod(k.x+k.y,2.))*(1.-.05*step(.55,n3.b)); if(rr<16.&&rr>13.5||rim<6.&&rim>3.)col=navy; else if(abs(rr-18.)<.5||rr<3.||rim<2.4&&rim>1.6)col=gold;
    if(i>=${TILED / 28 * 12}&&i<${TILED / 28 * 18}){ g=vec2(9.); col=vec3(.97,.92,.84)*(1.-.04*step(.55,n3.b)); if(rim<9.||rr<15.&&rr>12.5||rr<5.)col=vec3(.93,.40,.33); if(rim<9.&&rim>7.8)col=vec3(1.,.97,.92); } // boxing rings: canvas
    else if(i>=${TILED / 28 * 18}){ float an=atan(p.y,p.x)*2.5465,ri=floor(rr/9.); g=vec2(min(fract(rr/9.),1.-fract(rr/9.))*9.,rr>9.?(.5-abs(fract(an+ri*.5)-.5))*rr*.39:9.); col=mix(vec3(.36,.56,.58),vec3(.46,.66,.66),h13(vec3(ri,mod(floor(an+ri*.5),16.),7.)))*(1.-.05*step(.55,n3.b)); if(rr<9.||abs(rr-31.5)<1.)col=vec3(.80,.95,.90); if(rr<6.5)col=vec3(.16,.36,.40); } // sword arenas: rings of dark stone
    col=mix(col,vec3(.47,.49,.60),(1.-smoothstep(.09,.14+px,min(g.x,g.y)))/(1.+px*1.5)*.85); glow=0.; hdr=0.; edge=.05; N=normalize(vN); RO=.4;
    if(rim<-.2||dep>2.){ col=mix(vec3(.46,.51,.70),vec3(.44,.44,.47),uNight); N=relief(vW*.12,N,.5,0.); } else if(dot(N,pu)>.96)N=pu; } } }
if(uDamage>0.&&r>${LAVA_R}.){ vec2 c=cells(dir*11.+(n1.rgb-.5)*.7); float e=(c.y-c.x)-(n2.g-.5)*.05, w=uDamage*.12*mix(1.,.6,smoothstep(300.,1500.,distance(vW,cameraPosition))); float a=smoothstep(w,w*.7,e)*step(.02,uDamage); vec3 lv=mix(vec3(1.,.30,.16),vec3(1.,.88,.42),smoothstep(w*.6,w*.4,e)); col=mix(col,lv,a); glow=max(glow,a); hdr=max(hdr,a*.6); }
float mt=0.,soot=0.; for(int i=0;i<12;i++){ if(uHeat[i]<=0.)continue; float d=distance(vW,uHot[i].xyz)/uHot[i].w; if(d<1.5&&dep>1.)mt=max(mt,min(1.3,(1.5-d)*1.5)*uHeat[i]); else if(d<1.7&&dep<3.)soot=max(soot,smoothstep(1.62,.95,d+(n2.g-.5)*.55+(n3.r-.5)*.25)*.72); }
col=mix(col,vec3(.30,.24,.34),soot); if(soot>0.){ RF.a*=1.-soot; RO=mix(RO,.9,soot); }
if(mt>.02){ // molten rock cools from the outside in: a skin of dark plates, cracks that shine between them, open pools only where it is hottest
  float T=mt+(n2.g-.5)*.55+(n1.r-.5)*.3; vec2 c=cells(vW*.085+(n2.rgb-.5)*1.1); float e=c.y-c.x, w=clamp(T,0.,1.2)*.30, cr=smoothstep(w,w*.35,e)*smoothstep(.04,.25,T), pool=smoothstep(.86,1.,T+.10*sin(uTime*.8+n1.g*30.)), a=max(cr,pool);
  vec3 sk=mix(vec3(.30,.20,.27),vec3(.17,.12,.18),smoothstep(.1,.5,T)); sk+=vec3(.34,.07,.03)*smoothstep(w*2.6+.02,w,e)*T; col=mix(col,sk,smoothstep(.02,.22,T)); RO=mix(RO,.55,smoothstep(.1,.4,T)); RF=vec4(0.);
  float q=clamp(T*.75+(1.-e/max(w,.01))*.35*cr+pool*.15+(n3.r-.5)*.25,0.,1.); vec3 lv=mix(vec3(.80,.13,.10),vec3(1.,.42,.12),smoothstep(.15,.45,q)); lv=mix(lv,vec3(1.,.74,.26),smoothstep(.50,.74,q)); lv=mix(lv,vec3(1.,.95,.66),smoothstep(.84,.98,q)); col=mix(col,lv,a); glow=max(glow,a); hdr=max(hdr,a*(.10+.55*q)); }
for(int i=0;i<4;i++){ if(uRing[i].w<=0.)continue; float d=distance(vW,uRing[i].xyz)-uRing[i].w; float ug=step(3.,dep), w=(3.+uRing[i].w*.05)*mix(1.,.22,ug); if(abs(d+(n2.g-.5)*w)<w){ col=mix(col,mix(vec3(1.,.97,.90),col*1.5+vec3(.22,.10,.04),ug),.85); glow=max(glow,.7*(1.-ug*.6));} } // underground a shockwave is a thin warm ripple, not a white band
{ vec3 w=vec3(textureCube(uDry,dir).r); if(h0<0.&&alt<-uSea&&w.r<.4){ float ca=abs(tri(vW*.02+uTime*.01,dir).g-tri(vW*.023-uTime*.012,dir).g); col=mix(col*vec3(.55,.80,.92),vec3(.80,1.,.95),smoothstep(.03,.01,ca)*.5*smoothstep(-45.,0.,h0)); } }`.replace(/uSea/g, '1.')).replace('/*MIRROR*/', broken ? '' : /*glsl*/`vec3 V=normalize(cameraPosition-vW),mn=normalize(au+(n3.rgb-.5)*.030*(1.-smoothstep(20.,160.,cd))+(vec3(tn,h13(vec3(k,8.)),h13(vec3(k,9.)))-.5)*.012),R=reflect(-V,mn); float fz=(.07+.60*pow(1.-max(dot(V,mn),0.),3.))*(1.-wear*.35)*(1.-ln)*mix(1.,.40,smoothstep(50.,260.,cd))*(1.-uSpace*.6); vec4 mr=cd<260.?mirror(vW+au*.15,R)*vec4(1.,1.,1.,smoothstep(260.,170.,cd)):vec4(0.); RF=vec4(mix(skyAt(dot(R,dir)),mr.rgb,mr.a),clamp(fz+mr.a*.10*(1.-wear*.4),0.,.75));`),
  });
}
function cubeSphere(n) {
  const p = [], ix = [], o = [0, 0, 0]; for (let f = 0; f < 6; f++) { const b = p.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { faceDir(f, i / n * 2 - 1, j / n * 2 - 1, o); p.push(...o); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g;
}
export function ocean() {
  const m = fx({
    add: false, depthWrite: true, vpars: 'uniform samplerCube uHeight,uDry; uniform float uSea; varying float vDry;',
    vmain: `float h=texture(uHeight,position).r; vDry=texture(uDry,position).r; float k=max(vDry,smoothstep(5.,16.,h)); vec3 q=position*${R0}.; transformed=position*(${R0}.-uSea-k*k*(3.-2.*k)*82.+.35*sin(uTime*1.3+q.x*.05+q.z*.04)*sin(uTime+q.y*.06));`,
    fpars: 'uniform samplerCube uHeight,uDry; varying float vDry; uniform vec4 uRing[4];' + MIRROR,
    frag: /*glsl*/`vec3 d=normalize(vW); float h=-textureCube(uHeight,d).r; vec4 a=tri(vW*.010+uTime*.006,d), b=tri(vW*.027-uTime*.010,d); float n=(a.r+b.g)*.5;
if(vDry>.80||h<-3.)discard; /* the sheet dips under the land here: never show it inside craters */ float dist=distance(vW,cameraPosition); float dd=h+(n-.5)*14.; vec3 c=dd<5.?vec3(.52,.90,.86):dd<14.?vec3(.32,.78,.86):dd<34.?vec3(.20,.62,.86):vec3(.15,.48,.80);
float wl=abs(a.g-b.r); c=mix(c,c*1.12+.07,smoothstep(.05,.04,wl)*.7); vec4 e=tri(vW*.05+vec3(uTime*.02,0.,uTime*.013),d); float sp=smoothstep(.695,.70,e.g*.6+b.g*.4)*smoothstep(1100.,200.,dist); c=mix(c,vec3(1.),sp);
vec3 H=normalize(V+uSun); float gl=pow(max(dot(H,normalize(d+(a.rgb-.5)*.35)),0.),60.); float gs=step(.4,gl)*uKeyK;
float fo=h+(b.g-.5)*2.4-sin(uTime*.7+n*9.)*.55; float f=step(fo,1.2)+step(abs(fo-3.),.35)*.8; f=max(f,step(.06,vDry+(b.g-.5)*.08)*step(.5,fract(a.g*7.+vDry*5.+uTime*.5))); c=mix(c,vec3(.98,1.,1.),clamp(f,0.,1.)*.95);
for(int i=0;i<4;i++){ if(uRing[i].w<=0.)continue; float q=distance(vW,uRing[i].xyz)-uRing[i].w, w=4.+uRing[i].w*.06; if(abs(q+(b.g-.5)*w)<w)c=vec3(1.); }
c*=mix(vec3(.62,.60,.88)*uAmb,mix(uFlat,min(uKey,vec3(1.)),.18),smoothstep(-.02,.06,dot(d,uSun))*uKeyK);
// mirror: sky, and whatever last frame shows along the reflected ray, on a gently moving surface
float df=smoothstep(900.,60.,dist); vec3 wn=normalize(d+((a.rgb-.5)*.22+(b.rgb-.5)*.10+(e.rgb-.5)*.07*df)*(1.-.5*smoothstep(200.,1500.,dist))),wr=reflect(-V,wn); wr=normalize(wr+d*max(0.,.03-dot(wr,d))); float fz=(.05+.85*pow(1.-max(dot(V,wn),0.),3.2)); fz=(fz+.75*max(0.,uGlowC.r-uGlowC.b-.25))*(1.-clamp(f,0.,1.)*.85)*(1.-uSpace*.8);
vec4 mr=f<.9?mirror(vW+d*.3,wr):vec4(0.); c=mix(c,mix(skyAt(dot(wr,d)),mr.rgb,mr.a),clamp(fz+mr.a*.10,0.,.92)); c+=lamps(c,wn,vW,V,.28)*(1.-c*.6); c=mix(c,max(uKey,vec3(.0))+.02,gs*.85); hdr=gs*.35;
o=vec4(haze(c,vW),mix(.72,.96,smoothstep(1.,16.,h+f*20.)));`
  });
  const s = new THREE.Mesh(cubeSphere(150), m); s.frustumCulled = false; s.renderOrder = 1; return s;
}
export function lava() {
  const m = fx({
    solid: true, vpars: 'uniform samplerCube uDry;', vmain: `transformed=position*(${LAVA_R}.-texture(uDry,position).g*${LAVA_R - CORE_R + 60}.);`,
    frag: /*glsl*/`vec3 d=normalize(vW); vec4 a=tri(vW*.007+uTime*.008,d),b=tri(vW*.019-uTime*.012,d); float n=a.r*.55+b.g*.45; vec3 c=n<.42?vec3(.62,.12,.24):n<.49?vec3(.93,.26,.18):n<.55?vec3(1.,.52,.14):n<.61?vec3(1.,.78,.26):vec3(1.,.96,.68); hdr=smoothstep(.42,.61,n)*.55; o=vec4(c,2.);`
  });
  const s = new THREE.Mesh(cubeSphere(60), m); s.frustumCulled = false; s.renderOrder = 1; return s;
}
export function sky() {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uUp: { value: new THREE.Vector3(0, 1, 0) }, uDip: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p;}',
    fragmentShader: `varying vec3 vD; uniform vec3 uUp; uniform float uDip; ${GLSL}
void main(){ vec3 d=normalize(vD); float e=dot(d,uUp)+uDip*.8;
vec3 c=skyAt(e);
vec4 q=tri(d*vec3(.42,1.05,.42)+.37,d); /* three flat projections: no pole for the clouds to pinch into */ float ci=q.b*.7+q.r*.3; c=mix(c,mix(uFlat,uGlowC,.35*(1.-uNight)*pow(max(dot(d,uSun),0.),3.)),(1.-.45*uNight)*(uStyle>1.5?smoothstep(.40,.75,ci)*(uStyle>2.5?.22:.7):smoothstep(.60,.63,ci))*smoothstep(.18,.4,e)*smoothstep(.95,.5,e)*.55);
vec3 s=mix(vec3(.05,.04,.17),vec3(.13,.07,.30),smoothstep(.40,.60,vn(d*3.+4.))); float nb=vn(d*2.6+vn(d*6.)*.8); s=mix(s,vec3(.42,.13,.46),smoothstep(.60,.64,nb)*.6); s=mix(s,vec3(.15,.38,.62),smoothstep(.62,.66,vn(d*2.9+9.+vn(d*7.)*.7))*.55);
for(int k=0;k<2;k++){ vec3 p=d*(k==0?46.:90.); vec3 i=floor(p); float h=h13(i); if(h>.93){ float r=length(fract(p)-.5); vec3 st=vec3(1.,.95,.88)*step(r,.05+.13*fract(h*77.)); s+=st; c+=st*smoothstep(.45,1.,uNight)*smoothstep(.02,.35,e)*(.55+.45*sin(uTime*2.+h*900.)); } }
c=mix(c,c*vec3(1.08,.66,.62)+vec3(.10,.01,.05),uDamage*.85); c=mix(c,s,uSpace);
if(uMoonK>0.){ vec4 pq=tri(d*.31+uTime*.0015,d); float pn=pq.r*.7+pq.g*.3,g=smoothstep(.10,.95,e*.75+(pn-.5)*2.2+.32); vec3 pk=mix(vec3(.97,.64,.90),vec3(1.,.93,.56),g); pk=mix(pk,vec3(1.,.85,.86),smoothstep(.54,.62,pq.g*.6+pq.b*.4)*.35); c=mix(c,pk,uMoonK); } /* the moon has a sky of its own, pink and yellow */
float sd=acos(clamp(dot(d,uSun),-1.,1.)); vec3 t=normalize(cross(uSun,vec3(.1,1.,.2))),b=cross(uSun,t); float an=atan(dot(d,t),dot(d,b)); float ray=uSunA*1.53+.02*step(.0,sin(an*12.+uTime*.3)),mo=smoothstep(.5,.9,uNight)*(1.-uSpace),on=smoothstep(0.,.25,uKeyK),disc=step(sd,uSunA)*on*(1.-smoothstep(.0,.3,mo)); // at night there is only the real moon
c+=(uGlowC*vec3(.20,.15,.10)+uGlowC*.22*(1.-uKeyK)*step(.0,1.-uNight))*exp(-sd*mix(3.,4.5,mo))*(1.-uSpace); c=mix(c,mix(vec3(1.,.95,.74),uGlowC,.4),step(sd,ray)*.55*on*(1.-mo)*(1.-uSpace)); float mr=smoothstep(.45,.55,texture2D(uNoise,vec2(dot(d,t),dot(d,b))*4.+.3).r);
c=mix(c,mix(mix(vec3(1.,.99,.90),uGlowC+.12,.25),mix(vec3(.96,.98,1.),vec3(.78,.84,.95),mr),mo),disc); c*=1.+disc*mix(.9,.35,mo)+.12*step(sd,ray)*on*(1.-mo)*(1.-uSpace); gl_FragColor=vec4(c,0.); }` });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); dome.frustumCulled = false; dome.renderOrder = -10; g.add(dome); g.dome = m;
  const at = new THREE.Mesh(new THREE.SphereGeometry(R0 * 1.16, 64, 48), fx({ side: THREE.BackSide, frag: 'float a=pow(clamp(-dot(N,V)*2.15,0.,1.),2.2); a=floor(a*6.+.5)/6.*.35+a*.65; o=vec4(.42,.80,1.,a*.95*uSpace);' })); at.renderOrder = -5; g.add(at); return g;
}

// ---- instanced things spread over the globe, rebuilt per frame from the visible buckets
const _f = new THREE.Frustum(), _pm = new THREE.Matrix4(), _s = new THREE.Sphere();
export const range = { d: 1e9 }; // nothing that stands on the planet is drawn further away than this (Settings > View distance). The ground itself always is
export class Field {
  constructor(near, far, mat, items, { nearD = 260, farD = 900, cap = 1500, cast = true, top = 40, pad = 30 } = {}) {
    Object.assign(this, { items, nearD, farD, top, pad }); this.group = new THREE.Group(); this.b = new Map(); const G = 14;
    for (const it of items) { const d = it.p.clone().normalize(), k = Math.round(d.x * G) + ',' + Math.round(d.y * G) + ',' + Math.round(d.z * G); let q = this.b.get(k); if (!q) this.b.set(k, q = { c: new THREE.Vector3(), l: [], r: 0 }); q.l.push(it); q.c.add(it.p); it.alive = true; it.bk = q; }
    for (const q of this.b.values()) { q.c.divideScalar(q.l.length); for (const it of q.l) q.r = Math.max(q.r, it.p.distanceTo(q.c)); q.d = q.c.clone().normalize(); }
    const mk = (geo, cap, cast) => { const g = geo.clone(); const im = new THREE.InstancedMesh(g, mat, cap); im.seed = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.seed.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSeed', im.seed); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; this.group.add(im); return im; };
    this.near = mk(near, Math.min(cap, items.length), cast); this.far = far && mk(far, items.length, false);
  }
  update(cam) {
    _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _f.setFromProjectionMatrix(_pm, cam.coordinateSystem, cam.reversedDepth); const p = cam.position, L = p.length(), hz = Math.acos(Math.min(1, (R0 - 5) / Math.max(L, R0 - 4))) + Math.acos((R0 - 5) / (R0 + this.top + 60)); let a = 0, b = 0; const N = this.near, F = this.far || N, far = Math.min(this.farD, range.d), lim = range.d ** 2;
    for (const q of this.b.values()) {
      const D = p.distanceTo(q.c); if (D - q.r > far) continue; if (Math.acos(Math.min(1, q.d.dot(p) / L)) > hz + q.r / R0) continue;
      if (D > q.r + 150) { _s.center.copy(q.c); _s.radius = q.r + this.pad; if (!_f.intersectsSphere(_s)) continue; }
      for (const it of q.l) { if (!it.alive) continue; const e = p.distanceToSquared(it.p); if (e > lim) continue; const n = this.far ? e < this.nearD ** 2 : true; const T = n ? N : F, i = n ? a : b; if (i >= T.instanceMatrix.count) continue; it.m.toArray(T.instanceMatrix.array, i * 16); T.seed.array.set(it.seed, i * 3); n ? a++ : b++; }
    }
    const fin = (T, n) => { T.count = n; for (const q of [T.instanceMatrix, T.seed]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = n > 0; } };
    fin(N, a); if (this.far) fin(F, b);
  }
  near_(p, r, cb) { for (const q of this.b.values()) if (q.c.distanceTo(p) < r + q.r) for (const it of q.l) if (it.alive && it.p.distanceToSquared(p) < r * r) cb(it); }
}
export const natureMaterial = () => toon({
  vpars: 'attribute vec3 aSeed; varying vec3 vS;', vmain: `vS=aSeed; int id=int(uv.x*16.); if(id==7||id==13)transformed.xz+=vec2(sin(uTime*1.3+aSeed.x*40.),cos(uTime*1.1+aSeed.y*40.))*.018*max(0.,position.y-3.);`.replace('uTime', 'uTime'),
  fpars: 'varying vec3 vS;', color: `int id=int(vU.x*16.); float n=tri(vL*.055+vS,normalize(vLN)).g; edge=.15; if(distance(vW,cameraPosition)<4.+7.*texture2D(uNoise,gl_FragCoord.xy*.005).g)discard;
RO=.86; if(id==8){ col=vec3(.52,.36,.34); N=bump(vW,N,tri(vL*vec3(.30,.05,.30),normalize(vLN)).g*.5); } else { vec3 ln=normalize(vLN); vec4 lf=paint(vL*.062+vS,ln); float dab=lf.g*.75+paint(vL*.15-vS,ln).g*.25, cd=distance(vW,cameraPosition);
 // ragged leafy outline close up, and dabs of leaf that break the line between light and shade
 if(id!=5&&1.-abs(dot(normalize(vN),normalize(cameraPosition-vW)))>.60+dab*.55+smoothstep(120.,230.,cd))discard; if(uStyle>.5)dab=mix(.5,dab,.22); // clean leaves: only the outline stays ragged
 vec3 a=vS.x<.33?vec3(.38,.68,.36):vS.x<.66?vec3(.52,.75,.34):vec3(.30,.60,.42); if(id==13)a=vS.x<.6?vec3(1.,.70,.78):vec3(1.,.80,.60); col=a*(.95+.10*smoothstep(.40,.60,n)); col=mix(col,min(col*vec3(1.20,1.17,1.0)+.02,vec3(1.)),smoothstep(.60,.66,dab)*.75); col=mix(col,col*vec3(.78,.84,.92),smoothstep(.40,.34,dab)*.8); HT=uStyle>2.5?.6:.25; col=mix(col,col*vec3(.70,.74,.86),smoothstep(10.,5.,vL.y)*.6); N=normalize(mix(N,normalize(vW),.12)+uSun*(dab-.5)*1.1); }` });
export const cloudMaterial = () => toon({
  vpars: 'attribute vec3 aSeed; varying vec3 vS;', vmain: 'vS=aSeed; transformed+=normal*sin(uTime*.4+position.x*.12+aSeed.x*9.)*1.2;', fpars: 'varying vec3 vS;',
  color: `vec3 up=normalize(vW); float n=tri(vL*.014,normalize(vLN)).r; float k=dot(N,uSun)*.62+dot(N,up)*.45+(n-.5)*.5; col=k>.30?vec3(1.):k>-.02?vec3(.94,.97,1.):k>-.30?vec3(.83,.89,.99):vec3(.74,.80,.96); if(uStyle>1.5)col=mix(vec3(.66,.72,.84),vec3(1.,.99,.97),smoothstep(-.6,.7,k)); glow=1.; edge=.05; col=mix(col,col*mix(vec3(.80,.74,.90),uGlowC*1.05,smoothstep(-.3,.6,k)),clamp(1.-uAmb.g,0.,.5)*1.4*(1.-uNight)); col+=lamps(col,N,vW,up,1.)*.6;` });
export function makeClouds(geos) {
  const g = new THREE.Group(), fields = [], all = []; let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const lists = geos.map(() => []); const N = 210;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963 + rnd() * .3, d = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); if (noise(d.x * 3 + 3, d.y * 3, d.z * 3) < -.18) continue;
    const alt = 175 + rnd() * 130, sc = .7 + rnd() * rnd() * 1.7, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28));
    const it = { p: d.clone().multiplyScalar(R0 + alt), q, sc, seed: [rnd(), rnd(), rnd()], m: new THREE.Matrix4() }; it.m.compose(it.p, q, new THREE.Vector3(sc, sc, sc)); lists[i % geos.length].push(it); all.push(it);
  }
  const mat = cloudMaterial(); geos.forEach((geo, i) => { const f = new Field(geo, null, mat, lists[i], { farD: 6000, top: 330, cast: false, cap: 200, pad: 140 }); g.add(f.group); fields.push(f); });
  const v = new THREE.Vector3();
  return { group: g, update: (cam, dt) => { for (const c of all) { if (c.v) { c.p.add(v.copy(c.v).multiplyScalar(dt)); c.v.multiplyScalar(1 - dt * 1.2); c.sc *= 1 - dt * c.fade; if (c.sc < .12) c.alive = false; c.m.compose(c.p, c.q, v.set(c.sc, c.sc, c.sc)); } } fields.forEach(f => f.update(cam)); },
    push: (p, r) => { for (const c of all) { const d = c.p.distanceTo(p); if (d < r) { c.v = c.p.clone().sub(p).normalize().multiplyScalar(r * .7 * (1 - d / r) + 10); c.fade = .25 + 1.2 * (1 - d / r); } } } };
}
// grass tufts follow the camera on a fixed lattice
export class Grass {
  constructor(planet, frames) {
    this.p = planet; this.fr = frames; const pos = [], nor = [], uv = [], ix = [], N = 9; // each blade: two base points, two in the middle, a tip, bending outward
    for (let i = 0; i < N; i++) {
      const a = i * 2.399963, c = Math.cos(a), s = Math.sin(a), r = .22 + .95 * Math.sqrt(i / N), h = .72 + ((i * 7) % 5) * .13, w = .085, l = .20 + ((i * 3) % 4) * .13, id = (i + .5) / N, b = pos.length / 3;
      for (const [t, W, o, y] of [[0, w, 0, -.35], [0, -w, 0, -.35], [.55, w * .8, l * .3, h * .55], [.55, -w * .8, l * .3, h * .55], [1, 0, l, h]]) { pos.push(c * (r + o) - s * W, y, s * (r + o) + c * W); nor.push(0, 1, 0); uv.push(id, t); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
    }
    const g = new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.cap = 7000; this.thin = false; const mat = toon({
      side: THREE.DoubleSide, vpars: `uniform sampler2D uNoise; uniform samplerCube uHeight; varying float vF,vG; varying vec3 vT; ${TURF}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uNoise,p.yz)*w.x+texture2D(uNoise,p.zx)*w.y+texture2D(uNoise,p.xy)*w.z;}`,
      // blades start in the colour of the ground they stand on, lean with gusts that travel across the field, and sink away with distance
      vmain: `vec3 ip=instanceMatrix[3].xyz,dir=normalize(ip); vF=fract(sin(dot(ip,vec3(12.9,78.2,37.7)))*4375.5); vT=turf(tri(ip*.0061,dir),tri(ip*.031,dir),texture(uHeight,dir).g);
vG=tri(ip*.012+vec3(uTime*.045),dir).r; float bend=uv.y*uv.y; transformed.xz+=bend*(vec2(.75,.4)*smoothstep(.45,.68,vG)+vec2(sin(uTime*2.3+ip.x*.3+uv.x*9.),cos(uTime*1.9+ip.y*.3+uv.x*7.))*.09);
transformed*=smoothstep(86.,58.,distance(ip,cameraPosition));`,
      fpars: 'varying float vF,vG; varying vec3 vT;', color: `N=normalize(vW); edge=0.; HT=0.; RO=.95; vec3 tip=mix(vT*vec3(1.16,1.12,.98)+.03,vec3(.90,.94,.55),step(.72,vF)*.45); col=mix(vT*.86,tip,smoothstep(.1,.95,vU.y)); col+=.07*smoothstep(.52,.68,vG)*vU.y;
if(vF>.90&&vU.y>.78&&fract(vU.x*4.5)<.4)col=vF>.965?vec3(1.,.62,.76):vF>.93?vec3(1.,.97,.88):vec3(1.,.86,.42);` });
    this.mesh = new THREE.InstancedMesh(g, mat, this.cap); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.key = ''; this.mesh.count = 0;
  }
  update(p, force) {
    const l = p.length(), alt = l - R0; if (alt > 160 + Math.max(0, this.p.h0(p.x / l, p.y / l, p.z / l))) { this.mesh.count = 0; this.key = ''; return; }
    const ST = 1.9, D = 84; const ax = Math.abs(p.x) > Math.abs(p.y) ? (Math.abs(p.x) > Math.abs(p.z) ? 0 : 2) : (Math.abs(p.y) > Math.abs(p.z) ? 1 : 2), A = ['x', 'y', 'z'], u = A[(ax + 1) % 3], v = A[(ax + 2) % 3], w = A[ax], sg = Math.sign(p[w]), cu = Math.round(p[u] / p[w] * sg * R0 / 10), cv = Math.round(p[v] / p[w] * sg * R0 / 10), key = ax + ',' + sg + ',' + cu + ',' + cv; if (key === this.key && !force) return; this.key = key;
    const n = Math.ceil(D / ST), d = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(); let c = 0;
    const H = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let j = -n; j <= n && c < this.cap; j++) for (let i = -n; i <= n && c < this.cap; i++) {
      const r2 = i * i + j * j; if (r2 > n * n) continue; const gi = Math.round(cu * 10 / ST) + i, gj = Math.round(cv * 10 / ST) + j, h = H(gi, gj); if (h < .12 + .45 * r2 / (n * n)) continue;
      if (this.off || this.thin && gi + gj & 1) continue; d[u] = (gi + H(gj, gi) * .9) * ST / R0; d[v] = (gj + H(gi + 9, gj) * .9) * ST / R0; d[w] = sg; d.normalize(); const h0 = this.p.h0(d.x, d.y, d.z); if (h0 < 5 || h0 > 62 || arenaDist(d.x, d.y, d.z, this.p.arenaA) < ARENA + APRON + 5 || this.p.padGap(d.x, d.y, d.z, true) < 5 || this.p.biome(d.x, d.y, d.z) < .4) continue;
      if (Math.abs(this.p.h0(d.x + .004, d.y, d.z + .002) - h0) + Math.abs(this.p.h0(d.x, d.y + .004, d.z - .002) - h0) > 4.2) continue; let city = false; for (const f of this.fr) if (d.dot(f.u) > Math.cos((CITY_R + 14) / R0)) { city = true; break; } if (city) continue;
      const r = R0 + h0, sv = this.p.sample(d.x * r, d.y * r, d.z * r); if (sv < -1.6 || sv > 2.5) continue; const s = .8 + H(gi + 3, gj + 5) * .9; q.setFromUnitVectors(Y, d).multiply(q2.setFromAxisAngle(Y, h * 40)); m.compose(d.multiplyScalar(r + sv * .8), q, sc.set(s, s, s)); m.toArray(this.mesh.instanceMatrix.array, c++ * 16);
    }
    this.mesh.count = c; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
