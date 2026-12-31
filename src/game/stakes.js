// Battle royale: a bounty on whoever has the most knockouts, and duos bringing a beaten partner back at one of the small arenas.
// Both sides of an online match keep the same count, because knockouts and returns reach the guests as events. Only the host decides that somebody is back
import * as THREE from 'three';
import { C } from '../fx/effects.js';
import { R0 } from '../world/heightfield.js';
import { HIP } from '../fighter/model.js';
import { resetMagic } from './magic.js';
import { HP } from './fighter.js';
import { best } from './loot.js';
import { sfx } from './audio.js';
const _a = new THREE.Vector3(), GOLD = '#ffd23d';
export const FROM = 2, KO = 40, PAYS = 100, REVIVE = 10, NEAR = 40, BACK = .5; // knockouts that put a price on you, how much of the pink bar (of 100) any knockout fills and how much that one does, seconds a partner has to hold an arena, how close to its middle, share of health they come back with
const say = (G, tell) => { for (const x of G.fighters) G.mine(x, () => { const m = tell(x); if (m) G.say(...m); }); };

// ---- the bounty
export function price(G) { // after every knockout. A tie leaves it with whoever had it first
  const L = G.fighters.filter(f => f.hp > 0), top = Math.max(0, ...L.map(f => f.kills)), was = G.bounty, b = top < FROM ? null : was?.hp > 0 && was.kills === top ? was : L.find(f => f.kills === top); G.bounty = b; if (b && b !== was) G.bountyT = 1.8; // told once the knockout has been
}
export const marked = (G, f) => G.bounty === f && f.hp > 0 && !(f.veil > 0) && !f.mask; // seen by everybody, unless it hides

// ---- bringing a partner back
export const mate = f => f.G.duos && f.hp > 0 && !f.G.planet.broken ? f.G.fighters.find(o => o !== f && o.team === f.team && o.hp <= 0 && !o.back) : null;
const spot = (P, d) => d.p ||= d.u.clone().multiplyScalar(d.D + HIP);
export function arenas(G) { return G.planet.pads.map(d => (spot(G.planet, d), d.pad = true, d)); }
export function arena(f) { let b = null, bd = 1e9; for (const d of arenas(f.G)) { const q = d.p.distanceTo(f.p); if (q < bd && !(f.bot && f.skip?.get(d) > f.G.time)) { bd = q; b = d; } } return b; }
const holds = f => { const d = arena(f), h = d && f.p.length() - d.D; return d && d.u.angleTo(f.up) * R0 < NEAR && h > -60 && h < 45; };
export const hot = f => f.G.time - (f.hitAt ?? -9) < 2 && f.hitAt <= f.G.time;

function back(G, m, f) {
  const t = best(m); if (t) { m.kit.s = m.kit.s.map(k => k === t ? null : k); delete m.rar[t]; } resetMagic(m); // what they dropped stays dropped
  _a.set(f.up.y, f.up.z, f.up.x).cross(f.up).normalize(); m.p.copy(f.p).addScaledVector(_a, 4).addScaledVector(f.up, 1); for (let i = 0; i < 20 && G.planet.solid(m.p) > -2; i++) m.p.addScaledVector(f.up, 2);
  Object.assign(m, { hp: HP * BACK, hpS: HP * BACK, ki: 80, stun: 0, launch: 0, inv: 2, act: null, due: 0, jug: 0, bound: 0, gsafe: 2, lost: false, grounded: false, target: null, locked: false, study: null, slam: null, tow: null, held: false, back: true, rhp: HP * BACK, hitAt: -9 }); m.v.set(0, 0, 0); m.up.copy(m.p).normalize(); f.rk = 0;
  G.fx.shell(m.p, 30, m.col, .6); G.fx.ring(m.p, 34, m.up, C.whi, .6); G.fx.spark(m.p, 40, 60, m.col, .5); G.fx.column(m.p.clone(), m.up.clone(), 5, 90, m.pa, m.pb); sfx('form', .3, m.p);
  G.mine(m, () => G.ui.keys(m.kit, G.views.find(v => v.me === m))); say(G, x => x === m ? ['YOU ARE BACK', '', 1600, GOLD] : [m.name + ' IS BACK', '', 1300]);
}
export function revive(G, m, f) { if (!m || !f) return; if (!G.net) return back(G, m, f); G.net.rec('revive', [G.fighters.indexOf(m), G.fighters.indexOf(f)]); G.net.quiet(() => back(G, m, f)); }

export function stepStakes(G, dt) {
  if (G.phase !== 'fight') return;
  if (G.bountyT > 0 && (G.bountyT -= dt) <= 0 && G.bounty?.hp > 0) { const b = G.bounty; say(G, x => x === b ? ['BOUNTY ON YOU', 'everyone can see you', 2000, GOLD] : ['BOUNTY ON ' + b.name, x.team === b.team ? 'protect your ally' : 'fills the whole pink bar', 1800, GOLD]); }
  if (!G.duos) return;
  for (const f of G.fighters) {
    if (f.hp < (f.rhp ?? HP) - .5) f.hitAt = G.time; f.rhp = f.hp; const m = mate(f); if (!m) { f.rk = 0; continue; }
    if (!holds(f)) { f.rk = Math.max(0, f.rk - dt / REVIVE); continue; } if (hot(f)) continue; // a hit stops the clock for two seconds
    if (!f.rk && !G.net?.guest && !(G.time - f.told < 20)) { f.told = G.time; G.banner(`${f.name} CALLS ${m.name} BACK`, `${REVIVE} seconds at a small arena`, 1600); }
    f.rk = Math.min(1, f.rk + dt / REVIVE); if (f.rk >= 1 && !G.net?.guest && !G.clash?.has(f) && !G.cine) revive(G, m, f);
  }
}
