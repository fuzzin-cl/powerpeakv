// Fighting styles: what can go on each button, plus everything magical (zaps, ward, slash and the six spells).
// A kit is { l: left click, h: right click, s: [Q, E, F, R] }. Each entry is a key of LIGHT, HEAVY or TECH.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fx, toon } from '../world/toon.js';
import { orbMesh, discMesh, C } from '../fx/effects.js';
import { HP } from './fighter.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), _x = new V(), _m = new THREE.Matrix4(), R = Math.random;

export const LIGHT = {
  fist: { n: 'FISTS', k: 'body', h: 'punch combo, chases', d: 'Four-hit punch combo that closes in and chases. Hits hardest, but only up close.' },
  zap: { n: 'ZAPS', k: 'magic', h: 'zap combo, short to mid range', d: 'Quick lightning from the fingertips, out to mid range. Weaker than fists; the fourth bolt knocks back.' },
};
export const HEAVY = {
  smash: { n: 'SMASH', k: 'body', h: 'smash (+ SPACE / C aims it)', d: 'Overhead blow that launches them through whatever is behind them. SPACE or C aims it up or down.' },
  slash: { n: 'ARC SLASH', k: 'magic', h: 'magical slash (+ SPACE / C turns it)', d: 'A wide crescent of force that flies a short way and cuts everything, buildings included. SPACE or C stands it upright.', cd: .75 },
  ward: { n: 'WARD', k: 'magic', h: 'brief shield, reflects blasts', d: 'Under a second of total protection from every side. Sends blasts and discs back and throws off anyone who punches it.', cost: 10, cd: 1.9 },
};
export const TECH = {
  blast: { n: 'BLASTS', k: 'ki', h: 'blasts', d: 'Rapid energy bolts.' },
  beam: { n: 'BEAM', k: 'ki', h: 'beam', hold: 1, d: 'Hold for a cutting beam. Two beams that meet become a clash.' },
  disc: { n: 'DISC', k: 'ki', h: 'cutting disc', d: 'Thrown blade of energy that slices through buildings and hills.' },
  orb: { n: 'SPHERE', k: 'ki', h: 'charged sphere', hold: 1, d: 'Hold to grow it, release to throw. The biggest explosion there is.' },
  blink: { n: 'TELEPORT', k: 'spell', h: 'teleport', cost: 14, cd: 1.4, d: 'Jump far to where you look or move. With a target locked, arrive right behind them.' },
  tk: { n: 'TELEKINESIS', k: 'spell', h: 'lift and throw rubble', hold: 1, cost: 12, cd: 1.2, d: 'Hold to tear boulders from the ground and lift wreckage around you. Release to hurl it all.' },
  veil: { n: 'INVISIBILITY', k: 'spell', h: 'invisibility', cost: 26, cd: 9, d: 'Vanish from sight and break their lock for a few seconds. Attacking or getting hit ends it.' },
  drain: { n: 'DRAIN', k: 'spell', h: 'drain life', hold: 1, cost: 6, cd: 2.5, d: 'Hold to siphon life from someone near: weak damage, and half of it heals you.' },
  web: { n: 'SLOW WEB', k: 'spell', h: 'slow web', cost: 18, cd: 6, d: 'Throw a web that opens into a field of slowness. They must dash to tear free, or teleport out.' },
  ghost: { n: 'SPECTERS', k: 'spell', h: 'summon specters', cost: 26, cd: 8, d: 'Small ghosts chase your enemy through walls. A dash outruns them, any attack destroys them.' },
};
export const SLOTS = ['KeyQ', 'KeyE', 'KeyF', 'KeyR'];
export const PRESETS = {
  body: { n: 'BODY & KI', l: 'fist', h: 'smash', s: ['blast', 'beam', 'disc', 'orb'] }, mage: { n: 'MAGE', l: 'zap', h: 'ward', s: ['blink', 'tk', 'web', 'ghost'] },
  blade: { n: 'SPELLBLADE', l: 'fist', h: 'slash', s: ['blink', 'veil', 'drain', 'disc'] }, storm: { n: 'STORMCALLER', l: 'zap', h: 'slash', s: ['blast', 'beam', 'web', 'tk'] },
};
const T_ = Object.keys(TECH), has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export function normKit(k) { // whatever came from storage or another player, made valid
  const d = PRESETS.body, s = []; for (let i = 0; i < 4; i++) { const t = k?.s?.[i]; s.push(has(TECH, t) && !s.includes(t) ? t : null); }
  return { l: has(LIGHT, k?.l) ? k.l : d.l, h: has(HEAVY, k?.h) ? k.h : d.h, s: s.map((t, i) => t || (s[i] = [...d.s, ...T_].find(x => !s.includes(x)))) };
}
export function randKit() { // for the computer
  if (R() < .5) { const p = Object.values(PRESETS); return normKit(p[R() * p.length | 0]); }
  const s = T_.slice().sort(() => R() - .5).slice(0, 4); if (!s.some(t => TECH[t].k === 'ki')) s[0] = ['blast', 'beam', 'orb'][R() * 3 | 0]; return normKit({ l: R() < .5 ? 'fist' : 'zap', h: ['smash', 'slash', 'ward'][R() * 3 | 0], s });
}
export const zapRange = f => 46 + f.tier * 7;
const drainRange = f => 38 + f.tier * 6;
export const ready = (f, t) => { const S = TECH[t] || HEAVY[t]; return !(f.scd[t] > 0) && f.ki >= (S.cost || 0); };
export const unseen = (f, by) => f.veil > 0 && f.team !== by.team;

// ---------------------------------------------------------------- shapes
const two = (a, b) => ({ uA: { value: a.clone() }, uB: { value: b.clone() } }), PV = 'uniform vec3 uA,uB;';
const BALL = new THREE.IcosahedronGeometry(1, 8);
export function wardMesh() {
  const m = new THREE.Mesh(BALL, fx({ solid: true, side: THREE.DoubleSide, uniforms: two(C.cya, C.mag), fpars: PV, frag: `vec3 p=normalize(vL); float k=fr*fr,y=asin(clamp(p.y,-1.,1.))*3.2+.5,row=floor(y); vec2 g=vec2(atan(p.z,p.x)*1.9099+mod(row,2.)*.5+uTime*.25*(mod(row,2.)*2.-1.),y); vec2 c=abs(fract(g)-.5);
float ln=step(.468,max(c.x,c.y)),dm=step(abs(c.x+c.y-.24),.022)*step(.5,fract(row*.37+uTime*1.5)); if(k<.38&&ln+dm<.5)discard; o=vec4(k>.62?vec3(1.):mix(uB,uA,step(.5,ln+step(.38,k))),0.);` })); m.renderOrder = 6; m.frustumCulled = false; m.visible = false; return m;
}
const webMesh = (a, b) => new THREE.Mesh(BALL, fx({ solid: true, side: THREE.DoubleSide, uniforms: two(a, b), vpars: 'varying float vR;', vmain: 'vR=length(modelMatrix[0].xyz);', fpars: PV + 'varying float vR;', frag: `vec3 p=normalize(vL); float a=atan(p.z,p.x)*2.2282,f=abs(fract(a)-.5)*2.,y=asin(clamp(p.y,-1.,1.))*4.4+uTime*.12-(1.-f*f)*.38,w=abs(fract(y)-.5); float cp=max(.12,sqrt(1.-p.y*p.y)); float th=min(.09,(.05+.0011*distance(vW,cameraPosition))/vR*4.45); if(distance(vW,cameraPosition)<min(16.,vR*1.2)||f<1.-th/cp&&w<.5-th)discard; /* threads keep their thickness however far it opens, and stay clear of the lens */ o=vec4(mix(uA,vec3(1.),step(.5,fract(a*.5+y*.31+uTime*.6))),0.);` }));
const GHOST = new THREE.LatheGeometry([[0, 1], [.34, .94], [.62, .74], [.78, .42], [.80, 0], [.74, -.5], [.70, -1], [.78, -1.6]].map(p => new THREE.Vector2(...p)), 28);
const ghostMesh = (a, b) => new THREE.Mesh(GHOST, fx({ solid: true, side: THREE.DoubleSide, hdr: .25, uniforms: { ...two(a, b), uSd: { value: R() * 9 } }, vpars: 'uniform float uSd;', vmain: 'float q=max(0.,.5-position.y); transformed.x+=sin(position.y*2.6+uTime*7.+uSd)*.13*q; transformed.z-=q*q*.32;',
  fpars: PV + 'uniform float uSd;', frag: `float an=atan(vL.x,vL.z); if(vL.y<-1.02+.42*sin(an*5.+uTime*6.+uSd))discard; vec3 c=mix(vec3(.97,.98,1.),uA,step(.52,fr)*.55); c=mix(c,uA,smoothstep(-.1,-1.3,vL.y)*.8); vec2 e=vec2((abs(vL.x)-.30)*1.25,vL.y-.28-abs(vL.x)*.25); if(vL.z>0.&&length(e)<.17)c=length(e-vec2(-.02,.05))<.05?vec3(1.):vec3(.13,.07,.22); if(vL.z>0.&&length(vec2(vL.x*.8,vL.y+.12))<.12)c=vec3(.13,.07,.22); o=vec4(c,.75);` }));
// a crescent lying in the xz plane, bulging toward +z, with a thin upright rim so it still reads edge-on
const CRES = (() => { const N = 40, flat = [], rim = [], uv = [], uw = [], ix = []; for (let i = 0; i <= N; i++) { const u = i / N, a = (u - .5) * 2.7, w = .5 * Math.cos((u - .5) * Math.PI) ** .8, s = Math.sin(a), c = Math.cos(a) - .35; flat.push(s, 0, c, s * (1 - w * .55), 0, c - w); uv.push(u, 0, u, 1); const h = w * .17; rim.push(s, h, c, s, -h, c); uw.push(u, .02, u, .30); if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const mk = (p, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix.slice()); g.computeVertexNormals(); return g; }; return mergeGeometries([mk(flat, uv), mk(rim, uw)]); })();
const slashMesh = (a, b) => new THREE.Mesh(CRES, fx({ solid: true, side: THREE.DoubleSide, uniforms: two(a, b), fpars: PV, frag: 'float n=texture2D(uPaint,vec2(vU.x*1.6-uTime*2.,vU.y*.4)).g,k=vU.y+(n-.5)*.5; if(k>.93)discard; o=vec4(k<.26?vec3(1.):k<.58?uA:uB,0.);' }));
let ROCK = null, rockMat = null;
export function shotMesh(G, k, own) {
  if (k === 'blast' || k === 'orb') return orbMesh(own.pa, own.pb, k === 'orb'); if (k === 'disc') return discMesh(own.pa, own.pb);
  if (k === 'rock') { if (!ROCK) { ROCK = G.fx.rocks.mesh.geometry.clone(); ROCK.computeBoundingSphere(); const s = ROCK.boundingSphere; ROCK.translate(-s.center.x, -s.center.y, -s.center.z).scale(1 / s.radius, 1 / s.radius, 1 / s.radius); rockMat = toon({ color: 'float n=tri(vL*.35,normalize(vLN)).g; col=mix(vec3(.50,.38,.40),vec3(.74,.60,.50),step(.47,n)); edge=.9;' }); } const m = new THREE.Mesh(ROCK, rockMat); m.castShadow = m.receiveShadow = m.userData.keep = true; return m; }
  const m = (k === 'web' ? webMesh : k === 'ghost' ? ghostMesh : slashMesh)(own.pa, own.pb); m.renderOrder = 6; return m;
}
// wreckage near p, taken out of the city's hands
export function takePiece(G, p, r, max) { const L = G.cities.pieces; let b = -1, bd = r; L.forEach((o, i) => { if (o.mode === 'hinge' || o.r > max || o.r < 1) return; const d = o.mesh.position.distanceTo(p); if (d < bd) { bd = d; b = i; } }); if (b < 0) return null; const o = L.splice(b, 1)[0], m = o.mesh; G.cities.group.remove(m); m.userData.piece = o.r; return m; }
export function dropShot(G, m) { G.scene.remove(m); if (m.userData.piece) m.geometry.dispose(); else if (!m.userData.keep) m.material.dispose(); }

function spawn(G, k, own, p, d, o = {}, mesh) {
  const m = mesh || shotMesh(G, k, own); m.frustumCulled = false; m.position.copy(p); if (!mesh) m.scale.setScalar(o.s || 1); G.scene.add(m); const q = { k, m, own, d: d.clone(), t: 0, sp: 0, s: 1, pow: 1, cut: 0, ...o }; G.shots.push(q); return q;
}
const face = (m, d, up) => { _x.crossVectors(up, d); if (_x.lengthSq() < 1e-4) _x.set(d.y, d.z, d.x).cross(d); _x.normalize(); m.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _c.crossVectors(d, _x).normalize(), d)); };

// specters die to anything
export function swat(G, by, p, r) { let n = 0; for (const o of G.shots) if (o.k === 'ghost' && !o.dead && o.own.team !== by.team && o.m.position.distanceTo(p) < r + o.s) { pop(G, o); n++; } return n; }
export function swatLine(G, by, a, d, len, r) { for (const o of G.shots) if (o.k === 'ghost' && !o.dead && o.own.team !== by.team) { const k = _a.copy(o.m.position).sub(a).dot(d); if (k > 0 && k < len && _a.copy(a).addScaledVector(d, k).distanceTo(o.m.position) < r + o.s) pop(G, o); } }
function pop(G, o) { o.dead = true; const p = o.m.position; G.fx.star(p, 3.4, o.own.pa, .18); G.fx.spark(p, 12, 26, C.whi, .28); G.fx.dust(p, 1.4, 4, _b.copy(p).normalize(), PALE); sfx('pop'); }
const PALE = new THREE.Color(.92, .94, 1);

// ---------------------------------------------------------------- things in flight. true = finished
export const isSpell = k => k === 'rock' || k === 'web' || k === 'ghost';
export function stepSpell(G, o, dt) {
  const f = o.own, m = o.m, p = m.position, P = G.planet; o.t += dt; if (o.dead) return true;
  if (o.k === 'rock') {
    m.rotateOnAxis(o.ax, dt * (o.hold ? 1.2 : 7)); const u = _x.copy(p).normalize();
    if (o.hold) {
      if (f.act?.n !== 'tk' || f.hp <= 0) { o.hold = false; o.t = 0; o.d.copy(u).negate(); o.sp = 45; o.lost = true; return false; }
      const a = (o.i - (Math.min(6, 3 + f.tier) - 1) / 2) * .62 + Math.sin(G.time * 1.6) * .12, e = _a.copy(f.f).addScaledVector(f.up, -f.f.dot(f.up)).normalize(), s = _b.crossVectors(f.up, e); _c.copy(f.p).addScaledVector(f.up, 1 + Math.cos(a) * (5 + o.s * 1.5) + Math.sin(G.time * 3 + o.i) * .4).addScaledVector(e, 3).addScaledVector(s, Math.sin(a) * (6 + o.s * 1.8)); p.lerp(_c, 1 - Math.exp(-7 * dt)); return false;
    }
    o.d.addScaledVector(u, -.12 * dt).normalize(); const t = !o.lost && f.locked && f.target; if (t && t.hp > 0 && !unseen(t, f) && o.t < 1) { _a.copy(t.p).sub(p).normalize(); if (_a.dot(o.d) > .5) o.d.lerp(_a, Math.min(1, dt * 2)).normalize(); }
    const mv = o.sp * dt, p0 = _c.copy(p).clone(), h = P.raycast(p0, o.d, mv + o.s * .5); p.addScaledVector(o.d, mv); if (!o.lost) swat(G, f, p, o.s + 1.5 + mv / 2);
    if (R() < dt * 30) G.fx.dust(p, o.s * .5, 1, u); let hf = null; if (!o.lost) for (const x of G.fighters) if (x.team !== f.team && x.hp > 0 && !(x.inv > 0)) { const k = THREE.MathUtils.clamp(_a.copy(x.p).sub(p0).dot(o.d), 0, mv); if (_a.copy(p0).addScaledVector(o.d, k).distanceTo(x.p) < o.s + 1.9) { hf = x; break; } }
    const sea = P.seaLevel(p); if (hf || h >= 0 || sea && p.length() < sea || G.cities.hit(p, o.s) || o.t > 5) {
      if (hf) { p.copy(hf.p); if (hf.hurt(f, 24, o.d, { launch: 48 + f.tier * 16, stun: .55 }) === 2) { G.fx.star(p, 5, C.ora, .22); f.stp(.05); hf.shk(.35); } sfx('hit'); } else if (h >= 0) p.copy(p0).addScaledVector(o.d, h);
      const U_ = _b.copy(p).normalize().clone(); G.fx.rubble(p.clone(), U_, o.s * 1.3, 12, 34); G.fx.dust(p.clone(), o.s * 1.5, 6, U_); if (o.lost) sfx('hit'); else { G.explode(p, o.pow, C.ora, false); G.area(p, o.pow + 2, 7, f, hf); } return true;
    } return false;
  }
  if (o.k === 'web') {
    if (!o.open) {
      const mv = o.sp * dt, h = P.raycast(p, o.d, mv + 1); p.addScaledVector(o.d, h >= 0 ? Math.max(0, h - 1) : mv); o.left -= mv; m.rotateY(dt * 9); let hit = h >= 0 || o.left <= 0; for (const x of G.fighters) if (x.team !== f.team && x.hp > 0 && x.p.distanceTo(p) < 5 + mv) { hit = true; p.copy(x.p); break; }
      if (hit) { o.open = true; o.t = 0; m.quaternion.setFromUnitVectors(_a.set(0, 1, 0), _b.copy(p).normalize()); G.fx.ring(p, o.R * 1.3, _b, f.pa, .4); G.fx.shell(p, o.R * 1.1, f.pb, .35); sfx('web', 1); } return o.t > 4;
    }
    const k = Math.min(1, o.t * 5), end = Math.max(0, (o.t - 5.5) * 3); m.scale.setScalar(Math.max(.05, o.R * (1 - (1 - k) ** 3) * (1 - end))); if (end >= 1) return true;
    for (const x of G.fighters) if (x.team !== f.team && x.hp > 0 && x.p.distanceTo(p) < o.R) { if (!(x.web > 0)) x.strug = 0; x.web = .12; if (x.strug > .95) { x.web = 0; x.strug = 0; x.inv = Math.max(x.inv, .25); G.fx.shell(p, o.R * 1.5, C.whi, .4); G.fx.spark(p, 30, 60, f.pa, .3); for (let i = 0; i < 6; i++) G.fx.arc(p, _a.randomDirection().multiplyScalar(o.R).add(p).clone(), C.whi, .1, .25); sfx('slice'); x.shk(.4); return true; } if (R() < dt * 10) G.fx.arc(x.p, _a.randomDirection().multiplyScalar(5).add(x.p).clone(), C.whi, .07, .18); } return false;
  }
  // specter: drifts through walls after the nearest enemy it can see
  if (f.hp <= 0 || o.t > 9.5) { pop(G, o); return true; } let t = f.target && f.target.hp > 0 && f.target.team !== f.team && !unseen(f.target, f) ? f.target : null, bd = 1e9; if (!t) for (const x of G.fighters) if (x.team !== f.team && x.hp > 0 && !unseen(x, f)) { const d = x.p.distanceTo(p); if (d < bd) { bd = d; t = x; } }
  const u = _x.copy(p).normalize().clone(), g = _a.copy(t ? t.p : f.p).sub(p), d = g.length(); g.divideScalar(d || 1); if (t || d > 9) o.d.lerp(g, Math.min(1, dt * (t ? 3 + 70 / (d + 4) : 2))).normalize(); else o.d.applyAxisAngle(u, dt * 2);
  const sp = o.sp * (t ? Math.min(1, .25 + o.t * .9) * (.45 + .55 * Math.max(0, o.d.dot(g))) : .4); p.addScaledVector(o.d, sp * dt).addScaledVector(u, Math.sin(o.t * 5 + o.i * 2) * 5 * dt); face(m, o.d, u); m.scale.setScalar(o.s * Math.min(1, o.t * 4)); if (R() < dt * 9) G.fx.sparks.spawn({ p: p.clone(), v: u.clone().multiplyScalar(-4), s: .16, l: .4, c: f.pa });
  if (t && d < o.s + 2.3) { const q = t.hurt(f, 20, o.d, { stun: .32 }); if (q || t.inv > 0) { if (q === 2) { t.v.multiplyScalar(.35); sfx('ghost'); t.shk(.25); } pop(G, o); return true; } } return false;
}

// ---------------------------------------------------------------- casting
export function castLight(f) { const G = f.G, c = f.combo = (G.time - (f.lp || -9) < .5 ? f.combo + 1 : 0) % 4; f.lp = G.time; f.side *= -1; f.start('zap', c === 3 ? .36 : .23, { pose: f.side > 0 ? 'blastL' : 'blastR', sharp: 40, aim: true, slow: .8, root: true, c }); }
export function castHeavy(f) { // ward or slash
  const G = f.G, t = f.kit.h, S = HEAVY[t]; if (f.scd[t] > 0) return; if (f.ki < (S.cost || 0)) { f.dry = G.time; return; } f.ki -= S.cost || 0; f.scd[t] = S.cd;
  if (t === 'ward') { f.start('ward', .9, { pose: 'guard', sharp: 40, root: true, slow: .5, aim: true }); f.ward = .9; f.v.multiplyScalar(.5); sfx('ward'); G.fx.ring(f.p, 9, f.up, f.pa, .3); G.fx.glint(f.chest(new V()), 5, f.pa, .16); swat(G, f, f.p, 8); }
  else { f.side *= -1; f.start('slash', .5, { pose: 'discCharge', sharp: 26, aim: true, root: true, slow: .5 }); sfx('whoosh'); }
}
export function castSpell(f) { // the first spell key that is down and ready
  const G = f.G; for (const t of f.kit.s) {
    const S = TECH[t]; if (S.k !== 'spell' || !f.in[t] || !f.rel[t] || f.scd[t] > 0) continue;
    if (t === 'ghost' && G.shots.filter(o => o.k === 'ghost' && o.own === f && !o.dead).length > 3) continue; if (f.ki < S.cost) { f.dry = G.time; f.rel[t] = false; continue; }
    if (t === 'drain') { const x = f.foe(); if (!x || x.p.distanceTo(f.p) > drainRange(f)) { if (G.time - (f.far || -9) > .5) { f.far = G.time; G.fx.spark(f.hand(1, new V()), 5, 12, f.pb, .2); } continue; } }
    f.ki -= S.cost; f.rel[t] = false; f.scd[t] = S.cd;
    if (t === 'blink') blink(f); else if (t === 'veil') { f.puff(f.p); G.fx.shell(f.p, 9, f.pb, .35); f.veil = 5; sfx('veil'); }
    else if (t === 'tk') f.start('tk', 99, { pose: 'orbCharge', sharp: 12, aim: true, root: true, slow: .5, aura: true, rt: 0, cnt: 0, held: [] });
    else if (t === 'drain') f.start('drain', 99, { pose: 'blastL', sharp: 20, aim: true, root: true, slow: .55, tk: 0 });
    else if (t === 'web') f.start('web', .38, { pose: 'discCharge', sharp: 26, aim: true, root: true, slow: .5 });
    else f.start('ghost', .6, { pose: 'orbCharge', sharp: 16, aim: true, root: true, slow: .4, aura: true, shout: true }); return;
  }
}
function blink(f) {
  const G = f.G, t = f.locked && f.target && f.target.hp > 0 && !unseen(f.target, f) ? f.target : null, mv = f.in.move, far = 110 + f.tier * 35, go = mv.lengthSq() > .1, from = f.p.clone(), to = new V();
  if (t && t.p.distanceTo(f.p) < far * 1.6 && (!go || _a.copy(mv).normalize().dot(f.aim) > .4)) { _a.copy(t.f).addScaledVector(t.up, -t.f.dot(t.up)); if (_a.lengthSq() < .01) _a.copy(t.p).sub(f.p); _a.normalize(); to.copy(t.p).addScaledVector(_a, -4.6); f.f.copy(_a); f.aim.copy(t.p).sub(to).normalize(); }
  else { const d = _a.copy(go ? mv : f.aim).normalize().clone(); let L = far; if (d.dot(f.aim) > .8) { d.copy(f.aim); const h = G.planet.raycast(f.p, d, far); if (h >= 0) L = Math.max(0, h - 3); } to.copy(f.p).addScaledVector(d, L); }
  const u = to.clone().normalize(); for (let i = 0; i < 70 && G.planet.solid(to) > -2; i++) to.addScaledVector(u, 2); if (G.planet.solid(to) > -2) to.copy(from);
  for (const p of [from, to]) { f.puff(p); G.fx.shell(p, 7, p === to ? f.pa : f.pb, .28); } G.fx.arc(from, to, f.pa, .25, .16); f.p.copy(to); f.v.multiplyScalar(.2); f.web = 0; f.inv = Math.max(f.inv, .25); f.hid = .09; sfx('vanish');
}
function raise(f, a) { // pull something heavy out of the world
  const G = f.G, P = G.planet, i = a.cnt; let p = null, m = takePiece(G, f.p, 75, 11 + f.tier * 2), s; if (m) { s = Math.min(4.5, m.userData.piece * .55); p = m.position.clone(); }
  else { s = 1.5 + f.tier * .55; _a.randomDirection().cross(f.up).normalize().multiplyScalar(6 + R() * 12).add(f.p); const dn = _b.copy(f.up).negate(), g = P.raycast(_a, dn, 100); if (g >= 0) { p = _a.clone().addScaledVector(dn, g); if (g > 0) { P.sphere(p, Math.max(3.2, s * 1.5), .3); G.fx.dust(p, s * 1.4, 5, f.up); G.fx.rubble(p, f.up, s, 6, 18); } p.addScaledVector(f.up, s); } else if (P.broken) p = _a.randomDirection().multiplyScalar(16).add(f.p).clone(); else return false; } // among the fragments there is always something drifting by
  a.held.push(spawn(G, 'rock', f, p, f.up, { s, ax: new V().randomDirection(), hold: true, i, pow: [3.5, 7, 12, 20, 30][f.tier], deb: m ? 1 : 0 }, m)); a.cnt++; sfx('stone'); f.shk(.15); return true;
}
// one step of a magic attack in progress
export function stepCast(f, a, dt) {
  const G = f.G, I = f.in, T = f.T, up = f.up; switch (a.n) {
    case 'zap': if (!a.hit && a.t > .05) { a.hit = true; zap(f, a.c); } break;
    case 'ward': if (f.ward > 0) swat(G, f, f.p, 6); break;
    case 'slash': if (!a.hit && a.t > .2) {
      a.hit = true; a.pose = 'discThrow'; a.sharp = 44; const p = f.chest(new V()).addScaledVector(f.aim, 2.5), d = f.dir(p), sv = I.sv, n = up.clone().addScaledVector(d, -up.dot(d)); if (n.lengthSq() < .01) n.set(d.y, d.z, d.x).cross(d); n.normalize().applyAxisAngle(d, sv ? Math.PI / 2 : .62 * f.side); swat(G, f, p, 7);
      const s = 5 + f.tier * 1.7, o = spawn(G, 'slash', f, p, d, { s, sp: 165 + f.tier * 30, pow: 5 + T.smash * .45, n, life: .28 + f.tier * .02, dmg: 50, push: 88 + f.tier * 38, sv }); _x.crossVectors(n, d); o.m.quaternion.setFromRotationMatrix(_m.makeBasis(_x, n, d)); sfx('slice'); G.fx.ring(p, 5 + f.tier, d, f.pa, .2); f.kick = _c.copy(f.aim).multiplyScalar(14).clone(); f.shk(.2);
    } break;
    case 'tk': {
      const max = Math.min(6, 3 + f.tier); if (!a.go) {
        a.rt -= dt; if (a.cnt < max && a.rt <= 0 && f.ki > 2) { a.rt = .3; if (raise(f, a)) f.ki -= 2; else if (!a.cnt && a.t > .5) { f.act = null; if (f === G.me) G.say('', 'NOTHING TO LIFT UP HERE', 900); return; } } if (R() < dt * 16) f.lift(); f.shk(.08, true);
        if (R() < dt * 14 && a.held.length) { const o = a.held[R() * a.held.length | 0]; if (!o.dead) G.fx.arc(f.hand(R() < .5 ? 1 : -1, _a), o.m.position, f.pb, .06, .14); }
        if (!I.tk && a.t > .3 || a.t > 3.6) { a.go = true; a.t = 0; a.rt = .04; a.pose = 'orbThrow'; a.sharp = 34; a.shout = true; }
      } else { a.rt -= dt; if (a.rt <= 0 && a.held.length) { a.rt = .1; const o = a.held.shift(); if (!o.dead) { o.hold = false; o.t = 0; o.sp = 190 + f.tier * 38; o.d.copy(f.dir(o.m.position)); sfx('whoosh'); G.fx.ring(o.m.position, o.s * 2 + 1, o.d, f.pa, .2); G.fx.trail(o.m, C.ora, f.pb, .5, .16); } if (!a.held.length) a.t = 0; } if (!a.held.length && a.t > .25) f.act = null; } break;
    }
    case 'drain': {
      const t = f.foe(), h = f.hand(1, new V()), e = t && t.chest(new V()), d = e && e.clone().sub(h), L = d ? d.length() : 0; if (d) d.divideScalar(L || 1); if (!t || L > drainRange(f) * 1.25 || a.t > .3 && !I.drain || a.t > 3.6 || f.ki <= 0 || G.planet.raycast(h, d, L, 4) >= 0) { f.act = null; f.scd.drain = TECH.drain.cd; return; }
      f.ki -= 9 * dt; a.tk -= dt; if (R() < dt * 60) { const l = .32; G.fx.sparks.spawn({ p: e.clone().add(_a.randomDirection()), v: d.clone().multiplyScalar(-L / l * 1.2), s: .24, l, c: R() < .6 ? LIFE : f.pb }); } if (a.tk > 0) return;
      a.tk = .14; const was = t.hp, r = t.hurt(f, 3.6, d, { soft: true, quiet: true, stun: 0 }); G.fx.arc(e, h, r === 2 ? LIFE : C.cya, .11, .16); if (r === 2) { f.hp = Math.min(HP, f.hp + Math.max(0, was - t.hp) * .5); if (R() < .3) G.fx.glint(h, 1.5, LIFE, .12); } if ((a.sn = (a.sn || 0) + 1) % 3 === 1) sfx('drain'); break;
    }
    case 'web': if (!a.hit && a.t > .14) { a.hit = true; a.pose = 'discThrow'; a.sharp = 40; const p = f.hand(-1, new V()), q = G.aimPoint(f, new V()); spawn(G, 'web', f, p, f.dir(p), { s: .9, sp: 190, left: Math.min(170, q.distanceTo(p)), R: 16 + f.tier * 3.5 }); sfx('web'); } break;
    case 'ghost': if (!a.hit && a.t > .3) { a.hit = true; const n = f.tier > 2 ? 4 : 3; for (let i = 0; i < n; i++) { const p = _a.copy(f.aim).cross(up).normalize().applyAxisAngle(f.aim, Math.PI * (i + .5) / n).multiplyScalar(4.5).add(f.p).clone(); spawn(G, 'ghost', f, p, _b.copy(p).sub(f.p).normalize(), { s: 1.25 + f.tier * .12, sp: 76 + f.tier * 16, i }); G.fx.shell(p, 3.5, f.pa, .3); } G.fx.ring(f.p, 9, up, f.pb, .4); sfx('ghost'); } break;
  }
}
const LIFE = new THREE.Color(1, .30, .48);
function zap(f, c) {
  const G = f.G, T = f.T, h = f.hand(f.side, new V()), L = zapRange(f), fin = c === 3, up = f.up; let t = null, e = null, bd = 24; for (const o of G.shots) if (o.k === 'ghost' && !o.dead && o.own.team !== f.team) { const d = o.m.position.distanceTo(f.p); if (d < bd) { bd = d; e = o; } }
  if (!e) { t = f.locked && f.target && f.target.hp > 0 && !unseen(f.target, f) && f.target.p.distanceTo(f.p) < L ? f.target : null; bd = L; if (!t) for (const x of G.fighters) if (x.team !== f.team && x.hp > 0 && !unseen(x, f)) { const d = x.p.distanceTo(f.p); if (d < bd && _c.copy(x.p).sub(f.p).normalize().dot(f.aim) > .9) { bd = d; t = x; } } }
  const q = e ? e.m.position.clone() : t ? t.chest(new V()) : h.clone().addScaledVector(f.dir(h), L), d = q.clone().sub(h), l = d.length(); d.divideScalar(l || 1); let wall = null; if (!e) { const g = G.planet.raycast(h, d, l, 2); if (g >= 0) { q.copy(h).addScaledVector(d, g); t = null; wall = 'rock'; } const D = q.distanceTo(h); for (let s = 3; s < D - (t ? 3 : 0); s += 3) { const b = G.cities.hit(_c.copy(h).addScaledVector(d, s), .5); if (b) { q.copy(h).addScaledVector(d, s); t = null; wall = b; break; } } }
  for (let i = fin ? 3 : 2; i--;) G.fx.arc(h, i ? _a.randomDirection().multiplyScalar(1 + R()).add(q).clone() : q, i & 1 ? f.pb : f.pa, (fin ? .26 : .13) + f.tier * .03, .13 + i * .03, .05); G.fx.glint(h, fin ? 3 : 1.8, f.pa, .1); G.fx.flash(q, 14 + f.tier * 4, f.pa, .15, .7); sfx('zap', fin ? 1 : 0);
  if (e) pop(G, e); else if (t) {
    const r = t.hurt(f, fin ? 20 : 8, d, { launch: fin ? 58 + f.tier * 24 : 0, stun: fin ? .7 : .24, at: q }); if (r === 2) { G.fx.star(q, fin ? 5 : 2.2, fin ? f.pa : C.yel, .18); G.fx.spark(q, fin ? 16 : 7, fin ? 55 : 32, f.pa, .26); sfx('hit'); f.shk(fin ? .3 : .12); if (fin) { G.fx.ring(q, 8 + f.tier * 3, d, C.whi, .3); f.stp(.06); } }
  } else if (wall) {
    G.fx.spark(q, 8, 34, f.pa, .28); const big = fin || f.tier > 1; if (wall !== 'rock') { if (big) { const s = G.cities.take(wall); if (s) { s.gen = 1; if (f.tier > 0 || wall.H < 16) G.cities.shatter(s, s.parts, 8, _b.copy(q).addScaledVector(d, -7), 24 + f.tier * 8); else G.cities.cutPiece(s, s.parts, q, _b.copy(up).addScaledVector(d, -.35).normalize(), wall); G.fx.dust(q, 6, 9, up); G.fx.rubble(q, up, 5, 12, 32); sfx('boom', .25); f.shk(.3); } } else G.fx.dust(q, 2, 3, up); }
    else { G.fx.dust(q, 1.6 + f.tier * .5, 3, up); G.fx.rubble(q, up, 1.5 + f.tier * .5, fin ? 7 : 3, 20); if (T.punch > 0) G.planet.sphere(q, Math.max(3.2, T.punch * (fin ? 1 : .6))); }
  }
}
// something struck an open ward
export function wardHit(f, by, dir, quiet) {
  const G = f.G; if (quiet && R() > .35) return; const at = _a.copy(dir).multiplyScalar(-3.6).add(f.p).clone(); G.fx.ring(at, 5, _b.copy(dir).negate(), f.pa, .22); G.fx.spark(at, 9, 34, f.pa, .25); sfx('guard');
  if (!quiet && ['punch', 'smash'].includes(by.act?.n) && by.p.distanceTo(f.p) < 9) { by.act = null; by.stun = .6; by.launch = .3; by.byTier = 0; by.v.copy(by.p).sub(f.p).normalize().multiplyScalar(66); G.fx.shell(f.p, 11, f.pa, .3); G.fx.star(at, 4, f.pa, .2); f.shk(.35); f.stp(.06); }
}
export function reflect(G, o, f) { // the ward sends it back where it came from
  const by = o.own; o.own = f; o.back = true; o.done = null; o.t = 0; o.deep = 0; o.sp *= 1.15; o.d.copy(by.hp > 0 && !unseen(by, f) ? _a.copy(by.p).sub(o.m.position).normalize() : _a.copy(o.d).negate()); o.m.position.copy(f.p).addScaledVector(o.d, 4.5); wardHit(f, by, _c.copy(o.d).negate(), false); G.fx.shell(f.p, 8, f.pa, .25); sfx('ward');
}
export function resetMagic(f) { f.ward = f.veil = f.web = f.strug = 0; f.scd = {}; f.rel = Object.fromEntries(T_.map(t => [t, true])); }
export const TECHS = T_;
