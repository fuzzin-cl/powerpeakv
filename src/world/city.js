// Cities: placement, slicing convex parts, toppling, debris physics
import * as THREE from 'three';
import { toon, MIRROR } from './toon.js';
import { Field } from './scenery.js';
import { MARKS, MARK_W, markGeos, furnish } from './landmarks.js';
import { R0, CITY_R, BLOCK, STREET, CITY_H, ARENA, ARENA_D, APRON, APRON_H } from './heightfield.js';
const V = THREE.Vector3, Y = new V(0, 1, 0);

export const buildingMaterial = () => toon({
  vpars: 'attribute vec3 aSeed,aO; varying vec3 vS;', vmain: 'vS=aSeed; vL+=aO;', fpars: MIRROR + `varying vec3 vS;
vec3 pick(float t,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){t*=5.;return t<1.?a:t<2.?b:t<3.?c:t<4.?d:e;}`,
  color: /*glsl*/`int id=int(vU.x*16.); float glass=0.,lamp=0.,hgt=0.; RO=.88; HT=.5; vec3 ln=normalize(vLN); vec3 t=normalize(vec3(ln.z,0.,-ln.x)+vec3(1e-5,0.,0.)); float u=dot(vL,t), y=vL.y; vec3 wall=pick(vS.x,vec3(.99,.92,.78),vec3(.99,.80,.72),vec3(.78,.89,.90),vec3(.96,.86,.90),vec3(.88,.92,.76)), roof=pick(vS.y,vec3(.93,.45,.36),vec3(.36,.60,.76),vec3(.95,.60,.34),vec3(.44,.68,.60),vec3(.76,.42,.56)); float far=smoothstep(520.,240.,distance(vW,cameraPosition)),nr=smoothstep(170.,40.,distance(vW,cameraPosition)); float wn=tri(vL*.05+vS,abs(ln)).b;
if(id==0){ col=wall; if(uStyle<.5)col*=1.+.07*(step(.52,wn)-.5); if(y<1.2)col=vec3(.76,.70,.72); vec2 c=vec2(fract(u/4.3+.5)-.5,fract(y/6.)-.5)*vec2(4.3,6.); c.y-=.2; vec2 a=abs(c); vec2 k=floor(vec2(u/4.3+.5,y/6.)); float h=h13(vec3(k,vS.z*50.+floor(ln.x*3.+ln.z*5.+.37))); hgt=tri(vL*.16+vS,abs(ln)).g*.022*far;
  if(y>1.2&&abs(ln.y)<.3){ if(a.x<.95&&a.y<1.5){ col=mix(vec3(.38,.60,.78),vec3(.70,.90,.97),step(.0,c.y*.7+c.x-.3+h)); glass=1.; if(h>.72-.30*uNight){ col=vec3(1.,.86,.52); lamp=1.; } if(a.x<.09||abs(c.y-.3)<.08){ col=vec3(1.,.98,.94); glass=lamp=0.; } } else if(a.x<1.18&&a.y<1.74){ col=vec3(1.,.98,.94); RO=.5; } else if(vS.z>.35&&a.x<1.95&&a.y<1.6)col=roof*(.86+.14*step(.5,fract(c.y*2.4))); else if(c.y<-1.5&&c.y>-2.1&&a.x<1.5&&h>.45)col=fract(u*1.4)<.5?vec3(1.,.55,.62):vec3(.42,.72,.40); } }
else if(id==1){ col=roof; RO=.46; float s=length(vec2(length(vL.xz)*0.,y))*1.15/max(.35,length(ln.xz)); float rw=floor(s); float q=fract(u*.62+mod(rw,2.)*.5); float sc=fract(s)+.5*(1.-4.*(q-.5)*(q-.5)); col*=1.+far*(.16*(h13(vec3(rw,floor(u*.62+mod(rw,2.)*.5),2.))-.5)); if(ln.y<.95&&ln.y>-.2)col=mix(col,col*vec3(.66,.60,.76),far*step(fract(sc),.17)); hgt=.05*abs(fract(sc)*2.-1.)*far; }
else if(id==2&&vU.x*16.<2.35){ float f=fract(y/.95); col=vec3(1.,.72,.60)*(1.-.05*step(.5,h13(vec3(floor(y/.95),floor(ln.xz*2.+.5))))); col=mix(col,vec3(.76,.44,.44),step(f,.10)*mix(.25,1.,far)); hgt=f*.05*far; } // painted boards
else if(id==4&&vU.x*16.<4.35){ float f=fract(y/1.3+.12*sin(u*1.5)); col=mix(vec3(.80,.64,.48),vec3(.62,.46,.38),step(f,.24)); hgt=f*.06*far; } // palm trunk
else if(id==2)col=vec3(.99,.96,.90); else if(id==3){ vec2 g=vec2(fract(u/2.9),fract(y/3.)); vec3 a=mix(vec3(.34,.70,.86),vec3(.62,.90,.96),step(.55,fract((y+u*1.4)*.021+vS.x))); float h=h13(vec3(floor(u/2.9),floor(y/3.),vS.z*9.)); col=a*(1.+.10*(h-.5)); glass=1.; if(h>.93-.42*uNight){ col=vec3(1.,.90,.62); lamp=1.; } if(g.x<.09||g.y<.12){ col=mix(col,vec3(.95,.97,.98),mix(.3,1.,far)); glass=mix(1.,0.,far); lamp*=1.-far; RO=.4; } }
else if(id==4)col=vec3(.66,.46,.36); else if(id==5)col=fract(vL.x*.36)<.5?vec3(1.,.97,.92):roof; else if(id==6){ col=vec3(.86,.80,.80); vec2 g=vec2(fract(u/3.4+floor(y/1.7)*.5),fract(y/1.7)); if(g.x<.04||g.y<.08)col=vec3(.70,.64,.70); hgt=tri(vL*.16+vS,abs(ln)).g*.03*far; }
else if(id==8){ col=mix(vec3(.60,.69,.92),vec3(.80,.88,1.),smoothstep(0.,22.,y)); RO=.24; RF=vec4(skyAt(dot(reflect(-normalize(cameraPosition-vW),N),normalize(vW))),.38*(1.-uSpace*.6)); } // polished stone
else if(id==11){ col=vec3(.42,.58,.58); RO=.34; ME=.6; if(abs(fract(vL.x*.5)-.5)>.42)col*=.8; } else if(id==12&&vU.x*16.<12.6){ col=vec3(.42,.44,.54); RO=.38; ME=.7; }
else if(id==7){ col=mix(vec3(.24,.47,.27),vec3(.50,.73,.33),step(.5,wn+.22*ln.y)); col=mix(col,vec3(.17,.36,.25),step(ln.y,-.25)); RO=.95; hgt=tri(vL*.3,abs(ln)).g*.12*far; } // leaves
else if(id==15&&vU.x*16.<15.5){ float r=tri(vL*vec3(.10,.55,.10)+vS,abs(ln)).g; col=mix(vec3(.36,.25,.29),vec3(.52,.37,.37),step(.5,r)); col=mix(col,vec3(.68,.52,.48),.7*step(.66,r)*far); RO=.92; hgt=r*.16*far; } // cherry bark
else if(id==15){ edge=0.; float m=tri(vL*.13+3.,abs(ln)).g,k=wn*.5+m*.5+.16*ln.y; col=k>.60?vec3(1.,.84,.90):k>.48?vec3(1.,.73,.83):vec3(.98,.60,.75); RO=.95;
  vec3 b=abs(cross(dFdx(vL),dFdy(vL))); vec2 p=(b.y>b.x&&b.y>b.z?vL.xz:b.x>b.z?vL.zy:vL.xy)*1.15+vec2(sin(vL.y*.9)+vL.x*.31,cos(vL.x*.8)*.7),c=floor(p); float h=h13(vec3(c,3.)),h2=h13(vec3(c,9.)); vec2 d=fract(p)-.5-(vec2(h,h2)-.5)*.34; float l=length(d),an=atan(d.y,d.x)+h*6.; if(h2>.25&&l<.40*(.62+.38*abs(cos(an*2.5))))col=mix(col,l<.09?vec3(.93,.36,.55):vec3(1.,.95,.97),.85*far*smoothstep(130.,50.,distance(vW,cameraPosition))); } // cherry blossom
else if(id==9&&vU.x*16.>9.6){ col=vec3(.95,.42,.34)*(1.-.07*step(.55,wn)); RO=.42; } // coral, the colour of the left click
else if(id==12&&vU.x*16.>12.6){ col=mix(vec3(.30,.74,.70),vec3(.74,.97,.92),step(.5,fract(y*.035+vL.x*.12+vS.x))); RO=.26; ME=.5; } // blades, teal for the right click
else if(id==9){ col=vec3(.82,.20,.17)*(1.-.10*step(.55,wn)); RO=.38; } // red lacquer
else if(id==10){ vec3 k=floor(vL/vec3(1.2,.75,1.)),f=fract(vL/vec3(1.2,.75,1.)); float h=h13(k+3.); col=mix(vec3(.80,.66,.66),pick(h13(k),vec3(.98,.42,.36),vec3(.98,.80,.34),vec3(.36,.62,.90),vec3(.98,.97,.92),vec3(.62,.46,.82)),step(.12,h)*mix(.6,1.,far)); if(f.x<.14||f.y<.12)col=mix(col,vec3(.32,.26,.42),.8*far); } // rows of coloured seats
else if(id==13){ vec2 g=abs(fract(vec2(vL.x/1.5,y/1.25))-.5); col=max(g.x,g.y)>.42?vec3(.42,.27,.22):vec3(1.,.97,.88); if(max(g.x,g.y)<=.42){ glow=uNight*.8; hdr=uNight*.4; } } // paper screens
else { float f=fract(y/6.); vec2 g=abs(fract(vL.xz/7.)-.5); col=f<.12?vec3(.58,.50,.56):(max(g.x,g.y)>.45?vec3(.93,.74,.58):mix(vec3(.70,.48,.44),vec3(.60,.40,.42),step(.5,wn))); if(abs(ln.y)>.75)col=max(g.x,g.y)>.45?vec3(.86,.70,.58):vec3(.62,.48,.50); hgt=tri(vL*.09,abs(ln)).g*.25*far; }
vec3 GN=N; if(nr>0.&&glass<.5)N=bump(vW,N,hgt*nr);
// panes: clear mirrors of the street and sky, each set at a slightly different angle. Lit rooms shine through at night
if(glass>0.){ RO=.10; vec3 V=normalize(cameraPosition-vW),up=normalize(vW),R=reflect(-V,normalize(GN+(vec3(h13(floor(vL/3.)),h13(floor(vL/3.)+7.),h13(floor(vL/3.)+13.))-.5)*.035*far)); float fz=.26+.62*pow(1.-max(dot(V,GN),0.),3.); vec4 m=far>.0?mirror(vW+GN*.4,R)*vec4(1.,1.,1.,far):vec4(0.); RF=vec4(mix(skyAt(dot(R,up)),m.rgb,m.a),glass*fz*(1.-lamp*.75)*(1.-uSpace*.6)); float on=lamp*uNight; glow=on*.92; hdr=lamp*.12+on*.55; }` });

// geometry -> convex parts, each a list of polygons
export function toParts(geo) {
  const p = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index, n = ix.count / 3, key = i => Math.round(p.getX(i) * 50) + '_' + Math.round(p.getY(i) * 50) + '_' + Math.round(p.getZ(i) * 50), par = new Map();
  const find = k => { while (par.get(k) !== k) { par.set(k, par.get(par.get(k))); k = par.get(k); } return k; };
  // join by shared position + same material, so touching parts of different material stay apart
  const K = i => key(i) + '|' + uv.getX(i).toFixed(3); const tris = [];
  for (let t = 0; t < n; t++) { const a = [0, 1, 2].map(k => ix.getX(t * 3 + k)); const ks = a.map(K); ks.forEach(k => par.has(k) || par.set(k, k)); par.set(find(ks[0]), find(ks[1])); par.set(find(ks[1]), find(ks[2])); tris.push([a, ks[0]]); }
  const g = new Map(); for (const [a, k] of tris) { const r = find(k); if (!g.has(r)) g.set(r, []); g.get(r).push({ v: a.map(i => new V().fromBufferAttribute(p, i)), m: uv.getX(a[0]) }); }
  return [...g.values()];
}
const CAP = 14.5 / 16;
export function splitParts(parts, n, w) { // plane n.x = w -> [above, below]
  const A = [], B = [];
  for (const part of parts) {
    let lo = 1e9, hi = -1e9; for (const f of part) for (const v of f.v) { const d = v.dot(n) - w; if (d < lo) lo = d; if (d > hi) hi = d; }
    if (lo > -.02) { A.push(part); continue; } if (hi < .02) { B.push(part); continue; }
    const a = [], b = [], cut = [];
    for (const f of part) {
      const fa = [], fb = [];
      for (let i = 0; i < f.v.length; i++) { const p = f.v[i], q = f.v[(i + 1) % f.v.length], dp = p.dot(n) - w, dq = q.dot(n) - w; if (dp >= 0) fa.push(p); if (dp <= 0) fb.push(p); if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const c = p.clone().lerp(q, dp / (dp - dq)); fa.push(c); fb.push(c); cut.push(c); } else if (dp === 0) cut.push(p); }
      if (fa.length > 2) a.push({ v: fa, m: f.m }); if (fb.length > 2) b.push({ v: fb, m: f.m });
    }
    if (cut.length > 2) { // cap: convex polygon by angle
      const c = cut.reduce((s, p) => s.add(p), new V()).divideScalar(cut.length), e = new V().crossVectors(n, Math.abs(n.y) < .9 ? Y : new V(1, 0, 0)).normalize(), g = new V().crossVectors(n, e), d = new V();
      const s = cut.map(p => { d.copy(p).sub(c); return [Math.atan2(d.dot(g), d.dot(e)), p]; }).sort((x, y) => x[0] - y[0]).filter((x, i, l) => !i || x[0] - l[i - 1][0] > 1e-3).map(x => x[1]);
      if (s.length > 2) { b.push({ v: s, m: CAP }); a.push({ v: [...s].reverse(), m: CAP }); }
    }
    if (a.length) A.push(a); if (b.length) B.push(b);
  }
  return [A, B];
}
function partsGeo(parts, seed, off) {
  let n = 0; for (const p of parts) for (const f of p) n += (f.v.length - 2) * 3; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), S = new Float32Array(n * 3); let i = 0; const a = new V(), b = new V(), c = new V();
  for (const p of parts) for (const f of p) { const v = f.v; c.set(0, 0, 0); for (let k = 1; k < v.length - 1; k++) c.add(a.copy(v[k]).sub(v[0]).cross(b.copy(v[k + 1]).sub(v[0]))); c.normalize(); for (let k = 1; k < v.length - 1; k++) for (const q of [v[0], v[k], v[k + 1]]) { q.toArray(P, i * 3); c.toArray(N, i * 3); T[i * 2] = f.m; S.set(seed, i * 3); i++; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('aSeed', new THREE.BufferAttribute(S, 3)); g.computeBoundingBox(); g.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g;
}
// The spires outside the arena's corners: a needle of polished stone on a turned foot, [from, radius, to, radius] from the ground up.
// Every ring is a closed convex part of its own, so a spire can be cut and shattered like a building
const SPIRE_H = 64, SPIRE = [[0, 3.8, 1.1, 3.8], [1.1, 3.4, 1.7, 3.1], [1.7, 2.9, 3.1, 2.1], [3.1, 2.1, 4.9, 1.8], [4.9, 1.8, 5.3, 2.4], [5.3, 2.4, 6, 2.45], [6, 2.4, 6.4, 1.8], [6.5, 1.7, 7.9, 1.6], [7.9, 2.2, 8.7, 2.2], [8.7, 1.6, 9.9, 1.8], [9.9, 1.8, 10.9, 2.2], [10.9, 2.2, 12, 3.2], [12, 3.4, SPIRE_H, .1]];
function spireGeo() {
  const P = [], N = [], T = [], I = [], S = 36, put = (x, y, z, a, b, c) => { P.push(x, y, z); N.push(a, b, c); T.push(8.5 / 16, .5); return P.length / 3 - 1; };
  for (let [y0, r0, y1, r1] of SPIRE) { if (y0) { y0 -= .08; r0 -= .05; } const l = Math.hypot(y1 - y0, r0 - r1), ny = (r0 - r1) / l, nr = (y1 - y0) / l, b = P.length / 3;
    for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); put(c * r0, y0, d * r0, c * nr, ny, d * nr); put(c * r1, y1, d * r1, c * nr, ny, d * nr); put(c * r0, y0, d * r0, 0, -1, 0); put(c * r1, y1, d * r1, 0, 1, 0); }
    for (let i = 0; i < S; i++) { const j = b + i * 4, k = b + (i + 1) % S * 4; I.push(j, j + 1, k, k, j + 1, k + 1); if (i && i < S - 1) I.push(b + 2, j + 2, k + 2, b + 3, k + 3, j + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
const TYPES = ['b_house1', 'b_house2', 'b_shop', 'b_apart', 'b_corner', 'b_tower', 'b_round', 'b_clock', 'spire', ...MARKS], HALFW = [9, 10, 8.5, 13, 12, 14, 14, 8, 4.2, ...MARK_W], SPIRE_T = 8;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

export class Cities {
  constructor(planet, frames, geos, fxs) {
    this.planet = planet; this.fx = fxs; this.group = new THREE.Group(); this.mat = buildingMaterial(); this.pieces = []; this.trees = []; let s = 99; const rnd = this.rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    geos.spire = spireGeo(); markGeos(geos); const lists = TYPES.map(() => []); this.h = TYPES.map(t => { geos[t].computeBoundingBox(); return geos[t].boundingBox.max.y; });
    frames.forEach((f, ci) => {
      const n = Math.ceil(CITY_R / BLOCK), place = (x, y, t, rot) => {
        if (Math.hypot(x, y) > CITY_R - 8) return; const d = f.u.clone().multiplyScalar(R0).addScaledVector(f.e, x).addScaledVector(f.n, y).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.e, d, _a.copy(f.n).negate())); q.setFromUnitVectors(Y, d);
        // align to the street grid
        const ex = f.e.clone().addScaledVector(d, -f.e.dot(d)).normalize(), ez = new V().crossVectors(ex, d); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, d, ez)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, rot * Math.PI / 2));
        const k = .92 + rnd() * .16, sc = new V(k, t < 5 ? .9 + rnd() * .25 : .8 + rnd() * .45, k), p = d.multiplyScalar(R0 + CITY_H); lists[t].push({ p, q, sc, m: new THREE.Matrix4().compose(p, q, sc), seed: [rnd(), rnd(), rnd()], t, up: p.clone().normalize(), H: this.h[t] * sc.y, W: HALFW[t], cityI: ci });
      };
      for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
        const cx = (i + .5) * BLOCK, cy = (j + .5) * BLOCK, D = Math.hypot(cx, cy) / CITY_R, r = rnd(); if (r < .07) { for (let k = 0; k < 6; k++) this.trees.push([f, cx + (rnd() - .5) * 30, cy + (rnd() - .5) * 30]); continue; }
        if (r < .30 - D * .2 && D < .75) { place(cx, cy, 5 + (rnd() * 3 | 0), rnd() * 4 | 0); for (const q of [[-1, -1], [1, 1], [1, -1]]) this.trees.push([f, cx + q[0] * 16.5, cy + q[1] * 16.5]); continue; }
        for (const [a, b, ro] of [[-1, -1, 3], [1, -1, 0], [-1, 1, 2], [1, 1, 1]]) { const t = D < .55 ? [3, 4, 2, 3][rnd() * 4 | 0] : [0, 1, 2, 0, 1][rnd() * 5 | 0]; const o = t === 3 ? 9.4 : 9.8; if (t === 3 && a * b > 0) { place(cx + a * o, cy + b * o, 2, ro); continue; } if (rnd() < .06) { this.trees.push([f, cx + a * 10, cy + b * 10]); continue; } place(cx + a * o, cy + b * o, t, ro); }
      }
    });
    { const { u, e, n } = planet.arena, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, u, new V().crossVectors(e, u))), c = ARENA + 4 + (APRON - 4) / 2; // on the lower step, in its corners
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = u.clone().multiplyScalar(ARENA_D - APRON_H).addScaledVector(e, a * c).addScaledVector(n, b * c), sc = new V(1, 1, 1); lists[SPIRE_T].push({ p, q: q.clone(), sc, m: new THREE.Matrix4().compose(p, q, sc), seed: [.5, .5, .5], t: SPIRE_T, up: u.clone(), spire: true, up0: p.clone().normalize(), H: SPIRE_H, W: HALFW[SPIRE_T] }); } }
    furnish(planet.sites, (k, p, u, f, z, seed) => { const t = SPIRE_T + 1 + k, sc = new V(z, z, z), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V().crossVectors(u, f), u, f)); lists[t].push({ p, q, sc, m: new THREE.Matrix4().compose(p, q, sc), seed, t, up: u.clone(), H: this.h[t] * z, W: HALFW[t] * z }); });
    this.parts = TYPES.map(t => toParts(geos[t])); this.spires = lists[SPIRE_T].length; this.total = lists.slice(0, SPIRE_T).reduce((a, l) => a + l.length, 0); this.lost = 0;
    this.items = lists.flat(); this.items.forEach((it, i) => it.id = i); this.fields = lists.map((l, i) => { const f = new Field(geos[TYPES[i]], null, this.mat, l, { farD: 3500, cap: l.length, top: 140, pad: 90 }); this.group.add(f.group); return f; });
  }
  each(p, r, cb) { for (const f of this.fields) f.near_(p, r, cb); }
  // building -> piece (local geometry baked with scale)
  take(it) { if (!it.alive) return null; it.alive = false; if (it.t === SPIRE_T) this.spires--; else if (it.t < SPIRE_T) this.lost++; const parts = this.parts[it.t].map(p => p.map(f => ({ v: f.v.map(v => v.clone().multiply(it.sc)), m: f.m }))); return { parts, seed: it.seed, p: it.p.clone(), q: it.q.clone(), gen: 0, id: it.id }; }
  add(parts, src, v = new V(), w = new V(), mode = 'free') {
    if (!parts.length) return null; if (this.pieces.length > 420) { const o = this.pieces.findIndex(x => x.mode === 'rest'); if (o >= 0) this.kill(o); else this.kill(0); }
    const g = partsGeo(parts, src.seed), c = g.boundingBox.getCenter(new V()); g.translate(-c.x, -c.y, -c.z); const off = c.clone().add(src.off || _a.set(0, 0, 0)), oa = g.attributes.aO.array; for (let i = 0; i < oa.length; i += 3) off.toArray(oa, i); g.computeBoundingBox(); g.computeBoundingSphere(); const pp = parts.map(p => p.map(f => ({ v: f.v.map(x => x.clone().sub(c)), m: f.m })));
    const b = new THREE.Mesh(g, this.mat); b.castShadow = b.receiveShadow = true; b.quaternion.copy(src.q); b.position.copy(c).applyQuaternion(src.q).add(src.p); const sz = g.boundingBox.getSize(new V());
    const pc = { mesh: b, parts: pp, off, seed: src.seed, v: v.clone(), w: w.clone(), mode, gen: src.gen || 0, r: sz.length() / 2, sz, t: 0, I: Math.max(4, sz.lengthSq() / 12) }; this.group.add(b); this.pieces.push(pc); return pc;
  }
  kill(i) { const p = this.pieces[i]; this.group.remove(p.mesh); p.mesh.geometry.dispose(); this.pieces.splice(i, 1); }
  src(pc) { return { p: pc.mesh.position.clone(), q: pc.mesh.quaternion.clone(), seed: pc.seed, off: pc.off, gen: pc.gen + 1 }; }
  shatter(src, parts, n, center, speed) {
    let L = [parts]; for (let k = 0; k < 8 && L.length < n; k++) { const N = []; for (const q of L) { if (N.length + (L.length) > n + 2) { N.push(q); continue; } let lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9); for (const p of q) for (const f of p) for (const v of f.v) { lo.min(v); hi.max(v); } const s = hi.clone().sub(lo), nn = new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.9); nn[s.y > s.x && s.y > s.z ? 'y' : s.x > s.z ? 'x' : 'z'] += 1; nn.normalize(); const c = lo.lerp(hi, .38 + Math.random() * .24); const [a, b] = splitParts(q, nn, c.dot(nn)); if (a.length) N.push(a); if (b.length) N.push(b); } L = N; }
    for (const q of L) { const pc = this.add(q, src); if (!pc) continue; _a.copy(pc.mesh.position).sub(center); const d = Math.max(4, _a.length()); _a.divideScalar(d).addScaledVector(_b.copy(pc.mesh.position).normalize(), .7); pc.v.copy(_a).multiplyScalar(speed * (.5 + Math.random() * .8)); pc.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5 * speed / 40); }
  }
  hinge(pc, pivot, axis, w0 = .12) { pc.mode = 'hinge'; pc.pivot = pivot.clone(); pc.axis = axis.clone(); pc.ang = 0; pc.om = w0; }
  // cut everything along a plane near segment a-b (radius r). returns number of cuts
  slice(a, b, n, r = 3) {
    let cuts = 0; const mid = _a.copy(a).add(b).multiplyScalar(.5).clone(), L = a.distanceTo(b) / 2, seg = new THREE.Line3(a, b), hit = new V();
    const jobs = []; this.each(mid, L + 90, it => { // closest approach between building axis and the segment
      const top = it.p.clone().addScaledVector(it.up, it.H); let bd = 1e9, bh = 0; for (let k = 0; k <= 10; k++) { _b.copy(it.p).lerp(top, k / 10); seg.closestPointToPoint(_b, true, hit); const d = hit.distanceTo(_b); if (d < bd) { bd = d; bh = k / 10; } } if (bd < it.W * .8 + r) jobs.push([it, bh]); });
    for (const [it] of jobs) { const s = this.take(it); this.cutPiece(s, s.parts, a, n, it); cuts++; }
    for (const pc of [...this.pieces]) { if (pc.gen > 2 || pc.r < 5 || pc.cd > 0) continue; seg.closestPointToPoint(pc.mesh.position, true, hit); if (hit.distanceTo(pc.mesh.position) > pc.r * .7 + r) continue; const s = this.src(pc); const nl = n.clone().applyQuaternion(_q.copy(s.q).invert()), w = nl.dot(_b.copy(a).sub(s.p).applyQuaternion(_q)); const [A, B] = splitParts(pc.parts, nl, w); if (!A.length || !B.length) { pc.cd = .3; continue; } this.kill(this.pieces.indexOf(pc)); for (const [q, sg] of [[A, 1], [B, -1]]) { const k = this.add(q, s, pc.v, pc.w); if (k) { k.v.addScaledVector(n, sg * 5); k.cd = .5; if (pc.mode === 'rest') k.mode = 'free'; } } cuts++; }
    return cuts;
  }
  cutPiece(s, parts, a, n, it) {
    if (n.dot(it.up) < 0) n = n.clone().negate(); const nl = n.clone().applyQuaternion(_q.copy(s.q).invert()), w = nl.dot(_b.copy(a).sub(s.p).applyQuaternion(_q)); const [A, B] = splitParts(parts, nl, w); s.gen = 1;
    if (B.length) this.add(B, s, new V(), new V(), 'rest'); if (!A.length) return; const t = this.add(A, s); t.cd = .8; // slides/topples toward the low side of the cut
    const low = n.clone().addScaledVector(it.up, -n.dot(it.up)); if (low.lengthSq() < .003) low.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(it.up, 0).cross(it.up); low.normalize(); const c = t.mesh.position.clone(); const cutH = c.addScaledVector(it.up, -t.sz.y / 2 * .9).addScaledVector(low, it.W * .7); this.hinge(t, cutH, new V().crossVectors(it.up, low).normalize(), .16);
  }
  topple(it, dir) { const s = this.take(it); if (!s) return; const t = this.add(s.parts, s), low = dir.clone().addScaledVector(it.up, -dir.dot(it.up)).normalize(); this.hinge(t, it.p.clone().addScaledVector(low, it.W * .8), new V().crossVectors(it.up, low).normalize(), .35); }
  blast(p, r, shock) { // r: destroyed, shock: pushed over
    const L = []; this.each(p, shock + 130, it => { let d = 1e9; for (let k = 0; k <= 6; k++) d = Math.min(d, _b.copy(it.p).addScaledVector(it.up, it.H * k / 6).distanceTo(p)); if (d < shock + it.W) L.push([d - it.W, it]); }); L.sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [d, it] of L) {
      if (d < r) { k++; if (k < 26 && this.pieces.length < 330) { const s = this.take(it); s.gen = 1; this.shatter(s, s.parts, k < 8 ? 9 : 5, p, 26 + r * .35); } else { this.take(it); this.fx.rubble(it.p, it.up, it.W, 6, 40 + r * .3); } this.fx.dust(it.p, it.W * 1.2, 5, it.up); }
      else if (!this.mirror && Math.random() < 1.15 - (d - r) / (shock - r + .01)) this.topple(it, _c.copy(it.p).sub(p).clone());
    }
    for (const pc of this.pieces) { const d = pc.mesh.position.distanceTo(p); if (d < shock * 1.1) { pc.mode = 'free'; pc.t = 0; _a.copy(pc.mesh.position).sub(p).normalize().addScaledVector(_b.copy(pc.mesh.position).normalize(), .6); pc.v.addScaledVector(_a, 45 * (1 - d / (shock * 1.1)) + 6); pc.w.add(_c.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(3)); } }
  }
  // anything whose ground has been dug away falls toward the hole
  undermine(p, r) { const L = []; this.each(p, r + 24, it => { let air = 0; const dir = new V(); for (let k = 0; k < 5; k++) { _a.set(k ? (k & 1 ? .6 : -.6) * it.W : 0, -5, k ? (k > 2 ? .6 : -.6) * it.W : 0).applyQuaternion(it.q); _b.copy(it.p).add(_a); if (this.planet.solid(_b) < 0) { air++; dir.add(_a); } } if (air > 2) L.push([it, dir]); }); for (const [it, d] of L) { d.addScaledVector(it.up, -d.dot(it.up)); if (d.lengthSq() < 1) d.set(it.up.y, it.up.z, it.up.x).cross(it.up); this.topple(it, d); } }
  wake(p, r) { for (const pc of this.pieces) if (pc.mode === 'rest' && pc.mesh.position.distanceTo(p) < r + pc.r) { pc.mode = 'free'; pc.t = 0; } }
  hit(p, r) { let res = null; this.each(p, 110, it => { if (res) return; const h = _b.copy(p).sub(it.p).dot(it.up); if (h < -2 || h > it.H * .93) return; _b.addScaledVector(it.up, -h).applyQuaternion(_q.copy(it.q).invert()); const w = it.W * .85 * (it.t === SPIRE_T ? 1 - h / it.H : 1) + r; if (Math.abs(_b.x) < w && Math.abs(_b.z) < w) res = it; }); return res; }
  update(dt, cam) {
    for (const f of this.fields) f.update(cam);
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const o = this.pieces[i], m = o.mesh; if (o.cd > 0) o.cd -= dt; if (o.mode === 'rest') continue; o.t += dt; const up = _d.copy(m.position).normalize();
      if (o.mode === 'hinge') {
        o.om += (.55 + Math.sin(o.ang) * 2.4) * dt; const da = o.om * dt; o.ang += da; _q.setFromAxisAngle(o.axis, da); m.position.sub(o.pivot).applyQuaternion(_q).add(o.pivot); m.quaternion.premultiply(_q); let hit = false; for (let k = 0; k < 4; k++) { _a.set((k & 1 ? .5 : -.5) * o.sz.x, o.sz.y * .48, (k & 2 ? .5 : -.5) * o.sz.z).applyQuaternion(m.quaternion).add(m.position); if (this.planet.solid(_a) > 0) hit = true; }
        if (o.ang > 1.0 || hit) { o.mode = 'free'; o.w.copy(o.axis).multiplyScalar(o.om); o.v.crossVectors(o.w, _a.copy(m.position).sub(o.pivot)); o.t = 0; } continue;
      }
      o.v.addScaledVector(up, -38 * dt); m.position.addScaledVector(o.v, dt); const wl = o.w.length(); if (wl > .001) { if (wl > 9) o.w.multiplyScalar(9 / wl); _q.setFromAxisAngle(_a.copy(o.w).divideScalar(wl), Math.min(wl, 9) * dt); m.quaternion.premultiply(_q); }
      if (m.position.length() < R0 * .62) { this.kill(i); continue; }
      let deep = 0, nh = 0; const imp = -o.v.dot(up);
      if (this.planet.solid(m.position) > 6 && o.r < 4) { this.kill(i); continue; }
      for (let k = 0; k < 8; k++) {
        const r = _a.set((k & 1 ? .46 : -.46) * o.sz.x, (k & 2 ? .46 : -.46) * o.sz.y, (k & 4 ? .46 : -.46) * o.sz.z).applyQuaternion(m.quaternion); const s = this.planet.sample(m.position.x + r.x, m.position.y + r.y, m.position.z + r.z); if (s <= 0) continue; nh++; deep = Math.max(deep, s);
        const vr = _b.crossVectors(o.w, r).add(o.v), vn = vr.dot(up); const rn = _c.crossVectors(r, up); const j = (vn < 0 ? -(1.15) * vn : 0) / (1 + rn.lengthSq() / o.I); o.v.addScaledVector(up, j * .5); o.w.addScaledVector(rn, j / o.I * .5); vr.addScaledVector(up, -vn); o.v.addScaledVector(vr, -Math.min(.25, 3.5 * dt)); o.w.addScaledVector(_c.crossVectors(r, vr), -Math.min(.2, 2.5 * dt) / o.I);
      }
      if (nh) {
        m.position.addScaledVector(up, Math.min(deep, 2) * .5); o.w.multiplyScalar(1 - Math.min(1, 1.6 * dt));
        if (imp > 13 && o.gen < 3 && o.r > 6 && o.t > .1) { const s = this.src(o), sp = Math.min(22, imp * .5); this.fx.dust(m.position, o.r * .9, 7, up); this.fx.boom && this.fx.boom(m.position, o.r); this.kill(i); this.shatter(s, o.parts, o.r > 16 ? 6 : 3, _c.copy(m.position).addScaledVector(up, -o.r * .5).clone(), sp); continue; }
        if (o.v.lengthSq() < 5 && o.w.lengthSq() < .5 && o.t > .5) { o.still = (o.still || 0) + dt; if (o.still > .35) { o.mode = 'rest'; o.still = 0; } } else o.still = 0; if (o.t > 9) o.mode = 'rest';
      }
    }
  }
}
