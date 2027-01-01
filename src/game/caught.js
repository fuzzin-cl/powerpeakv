// Somebody is held in a beam. Like in a clash they mash to get out: how long that takes depends on how far the beam was charged, its rarity and the two forms.
import { C } from '../fx/effects.js';
import { sfx } from './audio.js';
import { tell } from './grab.js';
const RATE = 3.5; // how fast the bar fills
export function caught(f, by, k) { // the beam just hit. k: how far it was charged
  if (!(f.caught > 0)) f.mash = f.esc = 0; f.caught = .25; f.caughtBy = by; f.grip = Math.max(.05, .14 + .16 * k + .12 * (by.tier - f.tier) + .15 * (by.mul - 1));
}
export const mash = f => { f.mash = Math.min(.4, (f.mash || 0) + .062); }; // one press, as strong as in a clash
export function struggle(f, dt) {
  if (!(f.caught > 0)) return; const G = f.G; if ((f.caught -= dt) <= 0 || f.hp <= 0 || G.phase !== 'fight' || G.clash?.has(f)) { f.caught = f.esc = 0; return; }
  const ai = G.ais.find(x => x.f === f); let p; if (ai) p = ai.dummy ? 0 : ai.L.push * (.55 + .9 * Math.random()); else { const m = Math.min(f.mash, dt * 1.4); f.mash -= m; p = .10 + m / dt * .9; }
  f.esc = Math.max(0, f.esc + (p - f.grip) * dt * RATE); if (f.esc >= 1) loose(f);
}
function loose(f) { // out of it, to one side, and the beam is over
  const G = f.G, by = f.caughtBy, F = G.fighters, side = by.aim.clone().cross(f.up); if (side.lengthSq() < .01) side.copy(f.f); side.normalize(); f.caught = f.esc = 0; f.breakout(by); f.v.copy(side).multiplyScalar(Math.random() < .5 ? 60 : -60); by.act = null; by.beam.visible = false;
  G.fx.star(f.p, 6, C.whi, .25); sfx('clash', 0, f.p); G.net?.rec('grab', [F.indexOf(by), F.indexOf(f), 'THEY BROKE OUT', 'BROKE OUT']); tell(G, by, f, 'THEY BROKE OUT', 'BROKE OUT');
}
