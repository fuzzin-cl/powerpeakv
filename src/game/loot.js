// Battle royale prizes: supply capsules that fall from the sky, and the best technique of whoever gets knocked out.
// They sit in the same list as the trainers and are taken the same way, by standing close for a moment, so choosing what to swap out, the computer
// fighters and online play need nothing extra. The host decides what falls where (`drop` is sent as an event). The list only ever grows during a match
import * as THREE from 'three';
import { toon, fx } from '../world/toon.js';
import { orbMesh } from '../fx/effects.js';
import { BIG } from '../world/size.js';
import { R0 } from '../world/heightfield.js';
import { HIP } from '../fighter/model.js';
import { TECH, NAMES, ALL, START, known, slotOf } from './tech.js';
import { HP, TIERS } from './fighter.js';
import { RARITY, wild } from './trainers.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, R = Math.random, Y = new V(0, 1, 0), WHI = new THREE.Color('#ffffff');
export const FIRST = 50, EVERY = BIG ? 28 : 55, WAITING = BIG ? 6 : 3, FALL = 7, HEAL = .6; // seconds to the first capsule and between them, how many may lie around untaken, seconds a capsule falls, share of full health in a heal
export const PRIZE = { form: { n: 'NEXT FORM', c: '#ff5fb0', time: 4.8 }, heal: { n: 'HEALING', c: '#6dff8e', time: 3.3 }, tech: { time: 4.2 }, loot: { time: .6 }, art: { time: 1.2, c: '#5ff0ff' } };
const POD = new THREE.CapsuleGeometry(1.5, 2.2, 6, 20);
const pod = c => new THREE.Mesh(POD, toon({ uniforms: { uCol: { value: c } }, fpars: 'uniform vec3 uCol;', color: 'float b=step(abs(vL.y),.42); col=mix(vec3(.95,.92,.86),vec3(.27,.23,.40),step(1.15,abs(vL.y))); col=mix(col,uCol,b); glow=b*.8; hdr=b*.5;' }));

// kind: form, heal, tech (a capsule with a rare technique), loot (what a beaten fighter leaves behind) or art (a basic attack, there from the start)
export function add(T, kind, tech, lv, u, tall) {
  const G = T.G, cap = kind !== 'loot' && kind !== 'art', P = PRIZE[kind], css = P.c || RARITY[lv].c, c = new THREE.Color(css), m = cap ? pod(c) : orbMesh(c, WHI, true); u.normalize(); m.frustumCulled = false; if (!cap) m.scale.setScalar(1.1);
  const ray = new THREE.Mesh(T.beam, fx({ add: false, side: THREE.DoubleSide, uniforms: { uCol: { value: c }, uTall: { value: tall } }, fpars: 'uniform vec3 uCol; uniform float uTall;', frag: 'float k=pow(max(0.,1.-vU.y),1.2),q=.5+.5*sin(vL.y*uTall*.5-uTime*9.); o=vec4(mix(uCol,vec3(1.),.3*q),k*(.40+.22*q)*(1.-fr*.55)*smoothstep(3.,14.,vL.y*uTall)); hdr=.5*k;' }));
  const w = cap ? 2 : 1.2; ray.scale.set(w, tall, w); ray.frustumCulled = false; m.quaternion.setFromUnitVectors(Y, u); ray.quaternion.copy(m.quaternion); G.scene.add(m, ray);
  const t = { u, lv, tech, m, ray, p: new V(), chest(o) { return o.copy(this.p).addScaledVector(this.u, 1.1); }, on: true, kind, css, time: P.time, tall, fall: cap ? FALL : 0 }; T.L.push(t); T.settle(true, [t]); // only this one: a prize that was taken stays gone
  if (cap && t.on) { G.say('SUPPLY DROP', kind === 'tech' ? `${RARITY[lv].n} ${TECH[tech].n}` : P.n, 2200, css); sfx('sense', 0, null); } return t;
}
// the nearest spot that is not at the bottom of a crater or shaft
function level(P, u) {
  const e = new V(u.y, u.z, u.x).cross(u).normalize(), n = new V().crossVectors(u, e), q = new V(), o = new V(), d = new V();
  for (let i = 0; i < 90; i++) { const r = 9 * Math.sqrt(i) / R0, a = i * 2.4; q.copy(u).addScaledVector(e, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r).normalize(); const g = P.raycast(o.copy(q).multiplyScalar(R0 + 160), d.copy(q).negate(), 420); if (g >= 0 && P.h0(q.x, q.y, q.z) - (160 - g) < 9) return q; } return u;
}
export function drop(T, kind, tech, lv, u) { const G = T.G, tall = kind === 'loot' ? 30 : 50; u = level(G.planet, u.clone().normalize()); G.net?.rec('drop', [kind, tech, lv, u, tall]); const go = () => add(T, kind, tech, lv, u, tall); return G.net ? G.net.quiet(go) : go(); }

export function useful(f, t) { if (t.kind === 'art') { const now = f.kit[slotOf(t.tech)]; return now !== t.tech && (!f.bot || now === 'fist' || now === 'smash'); } return t.kind === 'form' ? f.tier < TIERS.length - 1 : f.hp < HP * (f.bot ? .7 : .995); }
export function take(T, f, t) { // form and heal. On a guest the numbers themselves come with the next snapshot
  const G = T.G, form = t.kind === 'form', art = t.kind === 'art'; t.on = false; if (art) { f.kit[slotOf(t.tech)] = t.tech; f.scd[t.tech] = 0; } else if (form) { f.due++; f.dueT = .25; } else f.hp = Math.min(HP, f.hp + HP * HEAL);
  const c = new THREE.Color(t.css); G.fx.shell(f.p, 22, c, .5); G.fx.ring(f.p, 26, f.up, c, .5); G.fx.spark(f.p, 34, 50, c, .4); sfx('ready', 0, f.p); G.mine(f, () => { if (!art) return G.say(form ? 'NEXT FORM' : 'HEALED', '', 1000, t.css); const v = G.views.find(v => v.me === f); G.ui.keys(f.kit, v); G.say(ALL[t.tech].n, ALL[t.tech].h, 1500, t.css); });
}

// what a beaten fighter leaves: their rarest technique, but never the two everybody starts with
export function best(f) { const S = known(f).filter(t => !(START.includes(t) && f.rar[t] === 1)); return S.length ? S.reduce((a, k) => (f.rar[k] || 0) > (f.rar[a] || 0) ? k : a) : ''; }
export function spill(T, f) { const b = best(f); if (b) T.spills.push([b, f.rar[b] || 1, f.p.clone().normalize()]); }

export function stepLoot(T, dt) {
  const G = T.G;
  for (const t of T.L) if (t.kind && t.on) {
    if (t.fall > 0 && (t.fall -= dt) <= 0) { t.fall = 0; if (!G.net?.guest) { const g = t.p.clone().addScaledVector(t.u, -HIP), c = new THREE.Color(t.css); G.fx.groundRing(g, 46, .8); G.fx.star(t.p.clone(), 9, c, .3); G.fx.dust(g, 22, 18, t.u.clone()); G.shake(.5, false, g, 160); sfx('boom', .25, g); } }
    const k = t.fall / FALL; t.m.position.copy(t.p).addScaledVector(t.u, t.kind === 'loot' || t.kind === 'art' ? .9 + Math.sin(G.time * 2.2) * .3 : k * 760 - (k ? 0 : .3)); if (t.kind !== 'loot' && t.kind !== 'art') t.m.rotateY(dt * (k ? 5 : .5));
  }
  if (G.net?.guest || G.phase !== 'fight' || G.planet.broken) return; for (const s of T.spills.splice(0)) drop(T, 'loot', ...s);
  if ((T.nextT -= dt) > 0) return; T.nextT = EVERY; if (T.L.filter(t => t.on && t.kind && t.kind !== 'loot' && t.kind !== 'art').length >= WAITING) return;
  // it comes down nearer to somebody who is behind than to anyone else, but never on top of them
  const L = G.fighters.filter(f => f.hp > 0), low = Math.min(...L.map(f => f.tier)), back = L.filter(f => f.tier === low), w = back[R() * back.length | 0]; if (!w) return; const here = T.L.filter(t => t.on).map(t => t.u); let u = null, bd = 1e9;
  for (let i = 0; i < 10; i++) { const q = wild(G.planet, R, here, 160), d = Math.abs(q.angleTo(w.up) * R0 - 500); if (d < bd) { bd = d; u = q; } }
  const x = R(), kind = x < .35 ? 'form' : x < .68 ? 'heal' : 'tech'; drop(T, kind, kind === 'tech' ? NAMES[R() * NAMES.length | 0] : '', kind === 'tech' ? R() < .3 ? 4 : 3 : 0, u);
}
