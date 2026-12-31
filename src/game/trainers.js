// Battle royale: everybody starts with a common ki blast and beam (START in tech.js) and learns the rest. Trainers stand at landmarks around the planet (world/landmarks.js) under a beam of light, and staying close to one for a
// moment teaches the single technique that trainer knows. Then the trainer is gone, so each one teaches only one fighter. The better the trainer, the rarer the version you learn: harder, cheaper and sooner ready again.
// Everything comes from one seed, so online guests build the same trainers. Only the host decides who has learned what (`learn` is sent as an event)
import * as THREE from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { Model, puppet, HIP } from '../fighter/model.js';
import { TECH, NAMES, START, known, free, slotOf } from './tech.js';
import { fx, toon } from '../world/toon.js';
import { sfx } from './audio.js';
import { FIRST, add, stepLoot, take, contested, useful as wants } from './loot.js';
import { stepStakes, mate } from './stakes.js';
import { BIG } from '../world/size.js';
import { R0, CITY_R, ARENA } from '../world/heightfield.js';
const V = THREE.Vector3, _a = new V(), _b = new V();
export const RARITY = [ // pow: damage. use: energy and cooldown
  { n: '', c: '#ffffff', pow: 1, use: 1 }, { n: 'COMMON', c: '#b9f0c4', pow: 1, use: 1, time: 1.2, count: 10 }, { n: 'RARE', c: '#4aa8ff', pow: 1.25, use: .85, time: 1.7, count: 7 },
  { n: 'EPIC', c: '#b45cff', pow: 1.5, use: .7, time: 2.3, count: 5 }, { n: 'LEGENDARY', c: '#ffb020', pow: 1.9, use: .5, time: 3, count: 3 },
];
export const REACH = 9;
const LEFT = ['fist', 'zap'], ART_C = { light: '#ff7a5c', heavy: '#35dcc4' }; // the trainers of the left and of the right click, and their colours
const ARTS = [...['zap', 'slash', 'ward'].flatMap(k => [1, 2, 3, 4].map(lv => [k, lv])), ['fist', 2], ['fist', 4], ['smash', 2], ['smash', 4]]; // everyone starts with common fists and a common smash. Basic attacks come in the same four versions as the techniques: one trainer for each entry. As many as there are boxing rings (left) and sword arenas (right) in PLACES, landmarks.js
const HAIR = [0, 0, 0, 4, 5];
// what the trainer on the island carries: a turtle's shell strapped to the back, domed behind and flat towards the wearer
function shell() {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) * .22); g.computeVertexNormals(); const m = new THREE.Mesh(g, toon({ color: `{ vec3 q=vL; vec2 h=vec2(q.x*2.3,q.y*2.); vec2 r=vec2(1.,1.732),a=mod(h,r)-r*.5,b=mod(h-r*.5,r)-r*.5,c=dot(a,a)<dot(b,b)?a:b; vec2 e=abs(c); float d=max(dot(e,vec2(.5,.866)),e.x); col=mix(vec3(.33,.58,.36),vec3(.47,.72,.42),step(d,.27)); col=mix(col,vec3(.16,.30,.24),step(.43,d)); float w=length(q.xy); if(w>.86||q.z>.0)col=vec3(.93,.80,.52); RO=.5; edge=.3; }` }));
  m.scale.set(.235, .30, .17); m.position.set(0, .02, -.17); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
export const dice = s => { s = (s % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };

// a random dry, fairly level spot that keeps `gap` away from everything in `taken`
const TALL = 20; // height of the light over every trainer: 10 m
export function wild(planet, rnd, taken, gap) {
  const u = new V(), e = new V(), n = new V(); for (let i = 0; i < 6000; i++) {
    u.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); if (u.lengthSq() > 1 || u.lengthSq() < .05) continue; u.normalize(); const h = planet.h0(u.x, u.y, u.z); if (h < 5 || h > 55) continue;
    if (planet.cities.some(c => u.x * c[0] + u.y * c[1] + u.z * c[2] > Math.cos((CITY_R + 25) / R0)) || u.dot(planet.arena.u) > Math.cos(ARENA * 1.5 / R0) || planet.padGap(u.x, u.y, u.z) < 25) continue; const g = gap * Math.max(.2, 1 - i / 4000); if (taken.some(t => t.angleTo(u) * R0 < g)) continue;
    e.set(u.y, u.z, u.x).cross(u).normalize(); n.crossVectors(u, e); let ok = true; for (let k = 0; k < 6 && ok; k++) { _a.copy(u).addScaledVector(e, Math.cos(k) * .012).addScaledVector(n, Math.sin(k) * .012).normalize(); ok = Math.abs(planet.h0(_a.x, _a.y, _a.z) - h) < 7; } if (ok) return u.clone();
  } return planet.pads[rnd() * planet.pads.length | 0].u.clone();
}

export class Trainers {
  constructor(G) { this.G = G; this.L = []; this.models = []; this.scanT = 0; this.spills = []; this.bag = []; this.nextT = FIRST; this.beam = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, .5, 0); }
  start(seed) {
    const G = this.G, rnd = dice(seed), deal = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; }, at = (...k) => deal(G.planet.sites.filter(s => k.includes(s.kind))), sites = [...at('isle'), ...at('tourney'), ...at('arena'), ...at('hall', 'cherry')], taken = [], deck = Array.from({ length: BIG ? 4 : 2 }, () => deal(NAMES)).flat(); this.stop();
    for (let lv = 4; lv > 0; lv--) for (let i = 0; i < RARITY[lv].count * (BIG ? 2 : 1); i++) { const s = sites.shift(); taken.push(s.spot); this.L.push(this.build(s.spot, lv, deck.splice(lv > 1 ? 0 : deck.findIndex(t => !START.includes(t)), 1)[0], s.n, s.kind === 'isle')); } // the best at the grandest places, and no common trainer for what everybody already has
    const rings = at('strike'), swords = at('blade'); for (const [k, lv] of BIG ? [...ARTS, ...ARTS] : ARTS) { const l = LEFT.includes(k), s = (l ? rings : swords).pop(); taken.push(s.spot); this.L.push(this.build(s.spot, lv, k, s.n, false, l ? 'light' : 'heavy')); } // those who teach a basic attack have arenas of their own: boxing rings for the left click, sword arenas for the right
    this.base = this.L.length; this.settle(true); return taken;
  }
  stop() { for (const t of this.L) { this.G.scene.remove(t.m, t.ray); t.m.traverse(o => o.isSkinnedMesh && o.skeleton.dispose()); } this.L.length = this.bag.length = this.spills.length = this.base = 0; this.nextT = FIRST; for (const f of this.G.fighters) { f.study = null; f.skip?.clear(); } }
  build(u, lv, tech, front, isle, art) {
    const id = art || (isle ? 'shell' : lv); let M = this.models[id]; if (!M) { M = this.models[id] = new Model(art || isle ? id : 'trainer' + lv); if (isle) { M.b.chest.add(shell()); M.b.scarf0.scale.setScalar(.01); /* the tail of the scarf would stick out through it */ } M.setForm(art === 'heavy' ? 1 : isle || art ? 0 : HAIR[lv]); M.face('calm'); M.setPose('stand'); M.update(1, 0, { sharp: 99 }); M.root.updateMatrixWorld(true); }
    const m = cloneRig(M.root), h = M.hair, css = art ? ART_C[art] : RARITY[lv].c, c = new THREE.Color(RARITY[lv].c); m.traverse(o => { if (o.isMesh) o.frustumCulled = false; if (o.geometry === h.a.geometry) { o.castShadow = false; o.onBeforeRender = h.a.onBeforeRender; } });
    const ray = new THREE.Mesh(this.beam, fx({ add: false, side: THREE.DoubleSide, uniforms: { uCol: { value: c }, uTall: { value: TALL } }, fpars: 'uniform vec3 uCol; uniform float uTall;', frag: 'float k=pow(max(0.,1.-vU.y),1.4),q=.5+.5*sin(vU.y*70.-uTime*5.); o=vec4(mix(uCol,vec3(1.),.25*q),k*(.34+.16*q)*(1.-fr*.55)*smoothstep(2.,6.,vL.y*uTall)); hdr=.35*k;' }));
    ray.scale.set(1.1 + lv * .5, TALL, 1.1 + lv * .5); ray.frustumCulled = false; _a.crossVectors(u, front).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(_a, u, _b.crossVectors(_a, u))); ray.quaternion.copy(m.quaternion); this.G.scene.add(m, ray); return { u, lv, tech, m, ray, p: new V(), chest(o) { return o.copy(this.p).addScaledVector(u, 1.1); }, rig: puppet(m, M), M, on: true, ...art && { kind: 'art', css, time: 1.2, tall: TALL, reach: 0, fall: 0 } };
  }
  settle(all, L = this.L) { // they come down with the ground, and are gone once there is none
    const P = this.G.planet; for (const t of L) { if (!all && !t.on) continue; const g = P.broken ? -1 : P.raycast(_a.copy(t.u).multiplyScalar(R0 + 160), _b.copy(t.u).negate(), 420); t.on = g >= 0; t.p.copy(t.u).multiplyScalar(R0 + 160 - Math.max(0, g) + HIP); t.m.position.copy(t.p); t.ray.position.copy(t.p).addScaledVector(t.u, -HIP - 1); }
  }
  useful(f, t) { if (t.pad) return !!mate(f) && !(f.skip?.get(t) > this.G.time); if (!t.on || f.bot && f.skip?.get(t) > this.G.time) return false; if (t.kind === 'art' || t.kind && !t.tech) return wants(f, t); const S = f.kit.s, r = f.rar; if (S.includes(t.tech)) return r[t.tech] < t.lv; return free(f) >= 0 || !f.bot || S.some(k => r[k] < t.lv); } // a player may trade for anything, the computer only for something rarer
  // with four techniques, a new one has to take the place of another: a player must press the key of the one to give up, the computer gives up its weakest
  trade(f) { const t = f.study?.of; return !!t?.tech && t.kind !== 'art' && free(f) < 0 && !f.kit.s.includes(t.tech) && this.useful(f, t); }
  outOf(f) { const S = f.kit.s, r = f.rar; let i = 0; for (let k = 1; k < 4; k++) if (r[S[k]] < r[S[i]]) i = k; return f.study?.out ?? i; }
  art(f) { const t = f.study?.of; return !f.bot && t?.kind === 'art' && f.kit[slotOf(t.tech)] !== t.tech && this.useful(f, t); } // about to swap a basic attack for another: a player has to agree, by pressing the button it goes on. A better version of the same one needs no asking
  asks(f) { return !f.bot && this.trade(f) && f.study.out === undefined; }
  // what the computer goes for before any trainer. Basic attacks only when they are on the way
  prize(f, max) { let b = null, bd = max; for (const t of this.L) { const d = t.p.distanceTo(f.p); if (t.kind && d < bd && (t.kind !== 'art' || d < 350) && this.useful(f, t)) { bd = d; b = t; } } return b; }
  capsule(f, max) { let b = null, bd = max; for (const t of this.L) { const d = t.reach ? t.p.distanceTo(f.p) : 1e9; if (d < bd && this.useful(f, t)) { bd = d; b = t; } } return b; }
  near(f, max = 1e9, want = true) { let b = null, bd = max; for (const t of this.L) { const d = t.p.distanceTo(f.p); if (d < bd && t.on && (!want || this.useful(f, t))) { bd = d; b = t; } } return b; }
  at(f) { let b = null, bd = 1e9; for (const t of this.L) { const d = t.p.distanceTo(f.p); if (d < bd && d < (t.reach || REACH) && t.on && this.useful(f, t)) { bd = d; b = t; } } return b; } // what somebody is close enough to take
  step(dt) {
    const G = this.G; if (!this.L.length) return; if ((this.scanT -= dt) <= 0) { this.scanT = .8; this.settle(); }
    for (const t of this.L) { const d = G.near(t.p); t.m.visible = t.on && (d < 700 || t.fall > 0); t.ray.visible = t.on && (d < 1500 || t.tall > 100); if (t.rig && t.m.visible && d < 220) t.rig.update(dt, G.time + t.lv, { sharp: 12 }); }
    stepLoot(this, dt); stepStakes(G, dt); if (G.phase === 'fight') for (const f of G.fighters) {
      const t = f.hp > 0 && !f.pod && !(f.stun > 0) && !f.act && this.at(f); if (!t || t.fall > 0) { f.study = null; continue; } if (f.study?.of !== t) f.study = { of: t, k: 0 }; if (contested(G, t, f)) continue; f.study.k = Math.min(1, f.study.k + dt / (t.time || RARITY[t.lv].time));
      if (f.study.k >= 1 && !this.asks(f) && !(this.art(f) && f.study.out === undefined) && !G.net?.guest) this.learn(f, t);
    }
  }
  learn(f, t, out = this.outOf(f)) {
    const G = this.G; if (!t?.on || t.tech && !this.useful(f, t)) return; f.study = null; const go = () => {
      if (t.rig) { const q = new THREE.Color(RARITY[t.lv].c); G.fx.shell(t.p, 9, q, .4); G.fx.spark(t.p, 22, 30, q, .4); } if (!t.tech || t.kind === 'art') return take(this, f, t); t.on = false; // a prize is there only once, and a trainer leaves after one lesson
      const S = f.kit.s, r = f.rar; let i = S.indexOf(t.tech); if (i < 0) { i = free(f); if (i < 0) { i = out; delete r[S[i]]; f.in[S[i]] = false; } S[i] = t.tech; }
      r[t.tech] = t.lv; f.scd[t.tech] = 0; f.rel[t.tech] = false; const c = new THREE.Color(RARITY[t.lv].c); G.fx.shell(f.p, 10 + t.lv * 5, c, .5); G.fx.ring(f.p, 12 + t.lv * 6, f.up, c, .5); G.fx.spark(f.p, 14 + t.lv * 10, 34 + t.lv * 8, c, .4); sfx('ready', 0, f.p);
      G.mine(f, () => { G.ui.keys(f.kit, G.views.find(v => v.me === f)); G.say(TECH[t.tech].n, `${RARITY[t.lv].n}  -  ON ${G.ui.cap(i, G.views.find(v => v.me === f))}`, 1500, RARITY[t.lv].c); });
    }; if (G.net?.host) { G.net.rec('learn', [G.fighters.indexOf(f), this.L.indexOf(t), out]); G.net.quiet(go); } else go();
  }
}
