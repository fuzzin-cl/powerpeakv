// The moon: a tiny green world with a road round it, a house, trees and a car. The sun: a ball of fire you can fly up to.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, fx, U } from './toon.js';
import { R0 } from './heightfield.js';
import { moon, sun, MOON_R, SUN_R, sunGap } from './gravity.js';
const V = THREE.Vector3, Y = new V(0, 1, 0), _a = new V(), AX = moon.ax, OFF = 5, ROAD = 4.6; // the road runs round AX, a little off the middle
export const moonMaterial = () => toon({
  uniforms: { uAx: { value: AX } }, fpars: /*glsl*/`uniform vec3 uAx; uniform vec4 uHot[12]; uniform float uHeat[12]; uniform vec4 uRing[4];`,
  color: /*glsl*/`vec3 q=vW-uMoon.xyz; float r=length(q),dep=${MOON_R}.-r; vec3 dir=q/r; UGR=${R0}.; edge=.05;
vec4 n1=tri(q*.013,dir),n2=tri(q*.045,dir),n3=tri(q*.16,dir); vec4 pb=paint(q*.022,dir); float n=n1.r*.5+pb.g*.5;
if(dep<2.4+n2.r){
  col=mix(vec3(.30,.66,.24),vec3(.52,.80,.26),smoothstep(.38,.62,n)); col=mix(col,vec3(.66,.86,.30),smoothstep(.54,.80,pb.r*.6+n2.g*.4)*.8); col*=1.+.10*(step(.54,n3.b)-.5); RO=.94; N=relief(q*.21,N,.25,1.);
  float h=dot(q,uAx)-${OFF}.; float a=abs(h); if(a<${ROAD}+.5&&dot(N,dir)>.75){ vec3 t=normalize(cross(uAx,vec3(0.,0.,1.))),b=cross(uAx,t); float an=atan(dot(q,t),dot(q,b))*${MOON_R / 2.2};
    vec3 rd=vec3(.80,.80,.90)*(1.-.10*step(.82,fract(an)))*(1.+.06*(n3.g-.5)); if(a>${ROAD}-.55)rd=vec3(.97,.96,.98); col=mix(col,rd,smoothstep(${ROAD}+.5,${ROAD}+.2,a)); RO=.6; }
} else { N=relief(q*.12,N,.8,0.); RO=.82; float k=fract((dep+n1.r*9.)/11.); col=k<.4?vec3(.72,.46,.33):k<.7?vec3(.86,.62,.42):vec3(.56,.36,.36); col*=1.+.12*(step(.55,n3.b)-.5); if(r<14.)col=mix(vec3(1.,.62,.24),vec3(1.,.92,.55),n3.r),glow=.9,hdr=.4; }
float mt=0.,so=0.; for(int i=0;i<12;i++){ if(uHeat[i]<=0.)continue; float d=distance(vW,uHot[i].xyz)/uHot[i].w; if(d<1.5&&dep>1.)mt=max(mt,min(1.,(1.5-d)*1.5)*uHeat[i]); else if(d<1.6)so=max(so,smoothstep(1.55,.95,d+(n2.g-.5)*.5)*.7); }
col=mix(col,vec3(.30,.24,.34),so); if(mt>.02){ float T=mt+(n2.g-.5)*.6,a=smoothstep(.30,.75,T); col=mix(col,vec3(.24,.16,.22),smoothstep(.02,.25,T)); col=mix(col,mix(vec3(1.,.40,.12),vec3(1.,.86,.42),smoothstep(.6,1.,T)),a); glow=max(glow,a); hdr=max(hdr,a*.5); }
for(int i=0;i<4;i++){ if(uRing[i].w<=0.)continue; float w=2.+uRing[i].w*.04; if(abs(distance(vW,uRing[i].xyz)-uRing[i].w)<w){ col=mix(col,vec3(1.,.97,.90),.8); glow=max(glow,.6); } }
float ni=uNight*(1.-uSpace); col=mix(col,vec3(.90,1.,.86),ni*.45); glow=max(glow,max(.10,.92*ni)); hdr=max(hdr,.45*ni);`, // shines at night, seen from the planet
});
// ---- the things on it. Plain shapes with one colour each, melted into one mesh per thing
const part = (g, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.scale(sx, sy, sz); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('aC', new THREE.BufferAttribute(a, 3)); return g; };
const box = (...a) => part(new THREE.BoxGeometry(1, 1, 1), ...a), ball = (...a) => part(new THREE.SphereGeometry(1, 28, 18), ...a), cyl = (r0, r1, h, ...a) => part(new THREE.CylinderGeometry(r0, r1, h, 28), ...a), tor = (r, t, ...a) => part(new THREE.TorusGeometry(r, t, 10, 36), ...a);
const CREAM = '#f3dc9a', TAN = '#d9a95e', WHITE = '#fbf7ee', DARK = '#4a3a52', GLASS = '#8fd8ee', RED = '#d92f45', LEAF = '#5da544', WOOD = '#b77a45';
function dome(R) { // a round house: half ball, a cap with a chimney ring, windows and a door that sticks out
  const L = [ball(CREAM, 0, 0, 0, R, R, R), tor(R * .985, .35, TAN, 0, .5, 0, 1, 1, 1, Math.PI / 2), ball(WHITE, 0, R * .84, 0, R * .42, R * .24, R * .42), cyl(.9, 1.2, 1.6, TAN, 0, R * 1.1, 0)];
  L.push(cyl(R * .3, R * .3, R * .5, TAN, 0, R * .22, R * .82, 1, 1, 1, Math.PI / 2), cyl(R * .24, R * .24, R * .52, DARK, 0, R * .22, R * .82, 1, 1, 1, Math.PI / 2), box(TAN, 0, R * .02, R * .84, R * .6, R * .4, R * .46), box(WOOD, 0, R * .1, R * .9, R * .42, R * .52, R * .38));
  for (const a of [-1.05, 1.05, 2.4, -2.4]) { const s = Math.sin(a), c = Math.cos(a), y = R * .36; L.push(tor(R * .16, .28, WHITE, s * R * .91, y, c * R * .91, 1, 1, 1, 0, a), part(new THREE.CylinderGeometry(R * .15, R * .15, .5, 20), GLASS, s * R * .90, y, c * R * .90, 1, 1, 1, Math.PI / 2, 0, 0).applyMatrix4(new THREE.Matrix4())); }
  return L;
}
const shed = () => [part(new THREE.CapsuleGeometry(4.2, 6, 10, 24), CREAM, 0, 1, 0, 1, 1, 1, 0, 0, Math.PI / 2), tor(4.3, .4, TAN, 2.6, 1, 0, 1, 1, 1, 0, Math.PI / 2), tor(4.3, .4, TAN, -2.6, 1, 0, 1, 1, 1, 0, Math.PI / 2), box(WOOD, 0, 1.4, 3.9, 3, 4, 1), ball(GLASS, 6, 2.2, 0, 1.5, 1.5, 1.5)];
const table = () => [cyl(3.4, 3, 1.2, TAN, 0, .6, 0), cyl(2.9, 2.9, .3, WOOD, 0, 1.25, 0), ...[0, 1, 2, 3, 4].map(i => ball(LEAF, Math.cos(i * 1.257) * 1, 1.7, Math.sin(i * 1.257) * 1, 1.1, .45, .5, 0, -i * 1.257, .5))];
const car = () => [box(RED, 0, 1.3, 0, 3, .95, 6.4), ball(RED, 0, 1.4, 2.5, 1.5, .75, 1.6), ball(RED, 0, 1.4, -2.5, 1.5, .75, 1.3), box(WHITE, -.65, 1.95, -.9, 1.05, .8, 1.5), box(WHITE, .65, 1.95, -.9, 1.05, .8, 1.5), box(WHITE, 0, 2.4, -1.6, 2.4, 1, .35, -.2), box(GLASS, 0, 2.3, .75, 2.5, .9, .12, -.45), ball('#fff6c8', -.9, 1.45, 3.7, .32, .32, .32), ball('#fff6c8', .9, 1.45, 3.7, .32, .32, .32), box('#c9ccd8', 0, .95, 0, 3.25, .25, 6.7),
  ...[[-1.45, 2], [1.45, 2], [-1.45, -2], [1.45, -2]].flatMap(([x, z]) => [cyl(.85, .85, .7, DARK, x, .85, z, 1, 1, 1, 0, 0, Math.PI / 2), cyl(.42, .42, .76, WHITE, x, .85, z, 1, 1, 1, 0, 0, Math.PI / 2)])];
export class Moon {
  constructor(planet, tree, natureMat) {
    this.group = new THREE.Group(); this.items = moon.props; this.items.length = 0; this.n = 0;
    const mat = toon({ vpars: 'attribute vec3 aC; varying vec3 vC;', vmain: 'vC=aC;', fpars: 'varying vec3 vC;', color: 'col=vC; UGR=' + R0 + '.; float g=tri(vL*.09,normalize(vLN)).g; col*=.95+.10*smoothstep(.42,.58,g); RO=vC.r>.8&&vC.g<.3?.22:.7; edge=1.; glow=.30*uNight*(1.-uSpace);' });
    // lon goes along the road, lat away from it
    const t = moon.town.clone().addScaledVector(AX, -moon.town.dot(AX)).normalize().applyAxisAngle(AX, -1.35), b = AX.clone().cross(t), at = (lat, lon) => t.clone().multiplyScalar(Math.cos(lon) * Math.cos(lat)).addScaledVector(b, Math.sin(lon) * Math.cos(lat)).addScaledVector(AX, Math.sin(lat));
    const put = (m, d, sink, face, r, hh, col) => { m.position.copy(moon.c).addScaledVector(d, MOON_R - sink); const f = face.clone().addScaledVector(d, -face.dot(d)).normalize(), x = new V().crossVectors(d, f); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, f)); m.castShadow = m.receiveShadow = true; this.group.add(m); this.items.push({ m, alive: true, p: m.position.clone().addScaledVector(d, hh), r, col }); };
    const mesh = L => new THREE.Mesh(mergeGeometries(L), mat), S = AX.clone().negate(), road = Math.asin(OFF / MOON_R), tan = lon => at(road, lon + .01).sub(at(road, lon - .01));
    put(mesh(dome(9.5)), at(.62, 1.2), .9, S, 8.6, 1, '#f3dc9a'); put(mesh(shed()), at(.86, .62), .7, S, 4.6, 1.2, '#f3dc9a'); put(mesh(table()), at(.42, .72), .1, S, 0, .8, '#b77a45'); put(mesh(car()), at(road - .01, 1.75), -.05, tan(1.75), 2.1, 1.1, '#d92f45');
    const g = tree.clone(), T = [[1.02, 1.72, .95], [.78, 2.1, .8], [.95, -.7, 1.05], [-.55, .35, 1.15], [-.62, .75, .85], [-.72, 2.7, 1.1], [-.3, -1.7, .95], [.5, -2.3, 1]];
    T.forEach(([la, lo, s], i) => { const q = tree.clone(); q.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array([.8 + i * .017, i * .23 % 1, i * .37 % 1]), 3)); const m = new THREE.InstancedMesh(q, natureMat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.scale.setScalar(s); put(m, at(la, lo), .8, at(la, lo + 1), 0, 9 * s, '#4fa045'); });
  }
  near_(p, r, cb) { if (p.distanceTo(moon.c) > r + 80) return; for (const it of this.items) if (it.alive && it.p.distanceTo(p) < r + (it.r || 2) * .8) { cb(it); it.m.visible = it.alive; } }
}
export class Sun {
  constructor() {
    const g = this.group = new THREE.Group(), k = this.k = { value: 0 };
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(SUN_R, 24), fx({ solid: true, hdr: .5, vmain: 'transformed+=normal*(sin(uTime*.7+position.x*.05)+sin(uTime*.9+position.y*.06+position.z*.04))*2.2;', frag: /*glsl*/`vec3 d=normalize(vL); vec4 a=tri(vL*.0032+uTime*.006,d),b=tri(vL*.011-uTime*.012,d),e=tri(vL*.034+uTime*.02,d); float n=a.r*.4+b.g*.4+e.g*.2;
vec3 c=n<.40?vec3(.96,.40,.10):n<.45?vec3(1.,.58,.14):n<.53?vec3(1.,.77,.24):n<.60?vec3(1.,.90,.44):vec3(1.,.98,.76); float rim=pow(fr,2.5); c=mix(c,vec3(1.,.50,.12),smoothstep(.35,.9,rim)); hdr=.18+.5*smoothstep(.45,.62,n); o=vec4(c,1.);` })); core.renderOrder = 1;
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(SUN_R * 1.22, 12), fx({ side: THREE.BackSide, frag: 'float q=clamp(-dot(N,V)*1.75,0.,1.); q=q*q; o=vec4(1.,.66,.26,q*.75);' })); halo.renderOrder = 2;
    g.add(core, halo); this.arcs = [];
    const am = fx({ side: THREE.DoubleSide, frag: 'float n=texture2D(uNoise,vec2(vU.x*2.-uTime*.12,vU.y)).g; o=vec4(mix(vec3(1.,.36,.10),vec3(1.,.88,.45),smoothstep(.45,.62,n)),smoothstep(.30,.42,n)*(1.-fr*.6));' });
    for (let i = 0; i < 7; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(46 + i % 3 * 16, 4.5, 8, 40), am), y = 1 - 2 * (i + .5) / 7, r = Math.sqrt(1 - y * y), d = new V(r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)); a.position.copy(d).multiplyScalar(SUN_R - 8); a.quaternion.setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, i * 1.9)); a.renderOrder = 2; a.ph = i; this.arcs.push(a); g.add(a); }
    g.traverse(o => o.frustumCulled = false); g.visible = false;
  }
  // on the ground the sky paints a disc that trails you. On the way up that disc settles on where the sun really is and this takes its place
  update(eye) { const s = U.uSpace.value, g = this.group; g.visible = s > .02; if (!g.visible) return; if (s < 1) g.position.copy(eye).addScaledVector(U.uSun.value, eye.distanceTo(sun.c)); else g.position.copy(sun.c); const t = U.uTime.value; for (const a of this.arcs) a.scale.setScalar(.75 + .35 * Math.sin(t * .35 + a.ph * 1.7)); }
}
export { sunGap };
