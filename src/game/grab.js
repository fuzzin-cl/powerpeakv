// The grab: a technique. One fighter seizes another and flies them wherever they look, into walls, buildings, the ground and through it, then lets go:
// the one thrown keeps all that speed, cannot move, and is slammed into whatever is in the way.
// Whoever is held cannot fight back for the first moments. Then both mash: pushed all the way one side breaks free, all the way the other the holder gets
// more time before the next round. It takes the place of a clash (G.clash), so the bar and online play treat it as one, but everybody keeps their own camera.
import * as THREE from 'three';
import { C } from '../fx/effects.js';
import { sfx } from './audio.js';
import { Clash } from './clash.js';
import { TECH } from './tech.js';
import { HP } from './fighter.js';
import { RARITY } from './trainers.js';
import { CORE_R } from '../world/heightfield.js';
import { upAt, height, sunGap, EDGE } from '../world/gravity.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), level = (v, u) => v.addScaledVector(u, -v.dot(u)), REACH = 3.9;
const FREE = 1.5, MORE = 2.3, ROUND = 2.6, DRAIN = 12; // seconds of steering before the first round, extra seconds for winning one, longest round, energy a second
export const SPEED = [70, 140, 230, 300, 380, 460]; // flat out, per form
const DRAG = [.04, .03, .018, .0118, .0082, .0062]; // speed somebody thrown loses per meter of rock
const human = f => !f.G.ais.some(x => x.f === f);
// How wide a tunnel somebody leaves in the rock, per form: flying through it themselves, or knocked or carried through it by that form. The harder they were hit (sp: how fast they go), the wider
const OWN = [6, 9, 14, 21, 30, 42], HIT = [5, 9, 15, 24, 36, 52]; export const tunnelR = (tier, sp, own) => own ? OWN[tier] : HIT[tier] * (.7 + Math.min(.7, sp / 700));
export const bore = (P, at, dir, r, ah) => { if (at.length() - ah < CORE_R + 25) r = Math.max(r, Math.min(r, 26) / .38); P.capsule(at.clone(), _a.copy(at).addScaledVector(dir, ah).clone(), r); }; // the core only gives way to bigger cuts
// Somebody hits the ground at q, n pointing out of it: the faster, and the higher the form behind it, the bigger the crater. A wide bowl rather than a pit, so that those who cannot fly get out
const craterR = (sp, tier) => Math.min(200, (10 + sp * .24) * [.9, 1, 1.15, 1.35, 1.6, 1.9][tier]);
export function crater(G, q, n, sp, by) {
  const r = craterR(sp, by.tier); q = q.clone(); n = n.clone(); G.planet.sphere(_a.copy(q).addScaledVector(n, r * .4), r); G.cities.blast(q, r * .8, r * 2); G.cities.wake(q, r * 1.4); G.nature(q, r * 1.25);
  G.fx.groundRing(q, r * 4 + 14, .9); G.fx.dust(q, r * .5 + 3, 12, n); G.fx.rubble(q, n, r * .45 + 2, 20, 36 + r * .8); G.fx.shell(q, r * 1.8, by.col, .45); if (r > 40) G.fx.heat(q, r * .7); G.shake(Math.min(1.2, .5 + r * .008), false, q, 160 + r * 3); sfx('boom', Math.min(1, r / 80), q);
}
export class Grab extends Clash {
  constructor(G, a, b) {
    super(G, a, b, 'grab'); this.k = 0; this.L = 0; this.left = FREE; this.round = 0; this.sp = 12; this.dug = 0; this.cut = 0; this.crashT = 0; this.wallT = 0; this.dealt = 0; this.at = a.p.clone(); this.dir.copy(a.aim).normalize(); this.pow = RARITY[a.rar?.grab || 0].pow;
    a.slam = b.slam = null; b.stun = b.launch = b.ward = 0; b.guarding = false; for (const f of [a, b]) { f.act.rush = true; f.act.aim = false; f.tow = new V(); } b.held = true; this.place(); this.begin();
  }
  get wide() { return false; } // no shared side-on camera
  begin() { for (const f of [this.a, this.b]) f.tow ||= f.v; /* online guest: the speed comes in with the fighters */ this.was = this.G.views.map(v => this.has(v.me) && v.me.locked ? v.me : null); for (const f of this.was) if (f) f.locked = false; this.note(); } // looking around has to steer, so nobody stays locked on
  note() {
    const G = this.G, B = document.body.classList, key = B.contains('touch') ? 'TAP FAST' : 'MASH  ' + (B.contains('pad') ? 'X' : 'CLICK'); G.each(() => { if (!this.has(G.me)) return; const e = G.hud.querySelector('#push'), a = this.a === G.me; e.classList.toggle('calm', !this.L); e.firstChild.data = this.L ? a ? `${key}  TO KEEP HOLD !` : `${key}  TO BREAK FREE !` : a ? 'LOOK TO STEER.  PRESS AGAIN TO THROW' : 'HELD !'; });
  }
  place() {
    const { a, b } = this, gap = Math.min(1.1, .7 + this.t * 2); for (const f of [a, b]) { f.v.set(0, 0, 0); f.tow.copy(this.dir).multiplyScalar(this.sp); if (f.act) { f.act.t = 1; f.act.rush = true; } f.inv = .1; }
    a.p.copy(this.at).addScaledVector(this.dir, -gap); b.p.copy(this.at).addScaledVector(this.dir, gap); if (a.act) a.act.pose = this.sp > 34 ? 'grabRam' : 'grabHold'; if (b.act) b.act.pose = this.L && Math.sin(this.G.time * 17) > 0 ? 'tumble' : 'hurt'; this.mid.copy(this.at);
  }
  harm(n) { const { a, b } = this, m = a.mul; n *= Math.max(.25, 1 - this.dealt / (HP * .45)); this.dealt += n; b.inv = 0; b.guarding = false; a.mul = this.pow; b.hurt(a, n, this.dir, { soft: true }); a.mul = m; b.inv = .1; b.model.uni.uFlash.value = Math.max(b.model.uni.uFlash.value, .4); } // the longer the ride, the less each knock adds
  update(dt) {
    const { G, a, b } = this, P = G.planet; if (a.hp <= 0 || b.hp <= 0 || a.stun > 0 || !a.act || !b.act) { this.end(); return true; }
    if (!G.ais.some(x => x.f === a)) { if (!a.in.grab) this.up1 = true; else if (this.up1) this.drop = true; } // a second press lets go
    this.t += dt; a.ki = Math.max(0, a.ki - DRAIN * dt); if (this.meter(dt)) return true;
    // steering
    const ai = G.ais.find(x => x.f === a), u = upAt(this.at).clone(), want = ai ? this.pilot(ai, u) : _b.copy(a.eye?.look || a.aim).clone(), I = a.in, top = SPEED[a.tier] * (this.dug > 0 ? .62 : 1), brake = !ai && I.move.dot(want) < -.3;
    if (!a.flies && want.dot(u) > -.05) { const g = P.raycast(this.at, _a.copy(u).negate(), 60); if (g < 0 || g > 20) level(want, u).addScaledVector(u, -.25); } // Base can only leap with them
    this.dir.lerp(want.normalize(), 1 - Math.exp(-(6 - a.tier * .4) * dt)); if (this.dir.lengthSq() < .01) this.dir.copy(want); this.dir.normalize(); this.sp += ((brake ? 10 : top * (ai || I.dash ? 1 : .55)) - this.sp) * (1 - Math.exp(-(brake ? 5 : 2.4) * dt));
    this.dug -= dt; this.crashT -= dt; this.wallT -= dt; const was = this.dug > 0, go = this.sp * dt, n = Math.min(16, Math.ceil(go / 2) || 1), r = tunnelR(a.tier, this.sp);
    for (let i = 0; i < n; i++) {
      this.at.addScaledVector(this.dir, go / n); if (this.at.length() > EDGE) this.at.setLength(EDGE); this.cut -= go / n; const s = P.solid(this.at); if (s < -1.5 && !(this.dug > 0 && this.cut <= 0 && P.solid(_a.copy(this.at).addScaledVector(this.dir, r)) > -2)) continue;
      if (this.dug <= 0) { P.normal(this.at, _c); if (this.dir.dot(_c) > -.25 || this.sp < 30) { this.at.addScaledVector(_c, Math.min(3, s + 1.6)); this.scrape = true; continue; } if (this.crashT <= 0) this.crash(_c.clone()); if (b.hp <= 0) { this.end(); return true; } }
      if (this.cut <= 0) { this.cut = r * .7; bore(P, this.at, this.dir, r, r * .9 + this.sp * .05); } this.dug = .25;
    }
    if (this.dug > 0) { this.harm((26 + this.sp * .22) * dt); G.shake(.25 + a.tier * .06, true, this.at, 160); if (Math.random() < dt * 30) G.fx.spark(b.p, 5, 40 + this.sp * .2, C.yel, .3, _b.copy(this.dir).negate()); if ((this.ht -= dt) <= 0) { this.ht = .14; G.fx.rubble(b.p, _b.copy(this.dir).negate(), r * .5, 5, 30 + this.sp * .15); sfx('hit', 0, b.p); } }
    else if (was) { G.fx.ring(this.at, r * 2, this.dir, C.whi, .4); G.fx.dust(this.at, r, 10, u); G.fx.rubble(this.at, this.dir, r * .7, 18, 50 + this.sp * .15); sfx('boom', .4, this.at); } // out the other side
    if (this.scrape) { this.scrape = false; if (this.sp > 40) { this.harm(26 * dt); if (Math.random() < dt * 25) { G.fx.spark(b.p, 4, 34, C.yel, .25, u); G.fx.dust(this.at, 2, 2, u); } } }
    const w = this.dug <= 0 && this.wallT <= 0 && this.sp > 34 && G.cities.hit(this.at, 2); if (w) { this.wallT = .1; this.harm(14 + this.sp * .1); const s = G.cities.take(w); if (s) G.cities.shatter(Object.assign(s, { gen: 1 }), s.parts, 8, _c.copy(this.at).addScaledVector(this.dir, -6).clone(), 26 + a.tier * 9); G.fx.star(this.at, 5, C.whi, .2); G.fx.rubble(this.at, this.dir, 5, 12, 36); G.shake(.4, false, this.at, 160); sfx('boom', .3, this.at); this.sp *= .88; }
    if (sunGap(this.at) < 100) this.harm(90 * dt); if (b.hp <= 0 || !a.act || !b.act) { this.end(); return true; }
    this.place(); if (a.ki <= 0 || sunGap(this.at) < 8 || this.t > .4 && this.drop) { this.toss(); return true; } return false;
  }
  meter(dt) { // free steering, then a round of mashing, and again
    const { G, a, b } = this; this.left -= dt; if (!this.L) { a.mash = b.mash = 0; if (this.left <= 0) { this.L = 1; this.left = ROUND; this.k = 0; this.round++; this.note(); sfx('clash', 0, b.p); } return false; }
    this.k += (this.push(a, dt) - this.push(b, dt) - .08 * (this.round - 1)) * dt * 1.6; if (this.k <= -1 || this.left <= 0 && this.k < 0) { this.free(); return true; }
    if (this.k >= 1 || this.left <= 0) { this.L = 0; this.left = MORE; this.k = 0; this.note(); sfx('ready', 0, a.p); G.fx.ring(a.p, 9, this.dir, a.col, .3); } return false;
  }
  pilot(ai, u) { // the computer: up for a moment, then down hard. It lets go just before the ground, or rides them through it
    const { G, a } = this, h = this.h ||= level(this.dir.clone(), u).normalize(), up = this.up ??= a.flies ? .3 + Math.random() * .7 : 0, own = this.own ??= Math.random() < .4; level(h, u); if (h.lengthSq() < .01) h.set(u.y, u.z, u.x).cross(u); h.normalize(); a.in.dash = true;
    if (this.t < up && G.planet.solid(_a.copy(this.at).addScaledVector(u, 8)) < 0) return h.clone().multiplyScalar(.6).addScaledVector(u, .8); if (this.dug > 0) this.deep = (this.deep || 0) + 1 / 60; const w = h.clone().multiplyScalar(.45).addScaledVector(u, this.deep > .8 ? .9 : -.9).normalize();
    if (!own) { const g = G.planet.raycast(this.at, this.dir, 60 + this.sp * .4); this.drop = g >= 0 && this.dir.dot(u) < -.5 && g < 8 + this.sp * .22 && this.t > up + .35; } else this.drop = this.deep > .8 && this.dug <= 0 || this.deep > 3; return w;
  }
  crash(n) { // into the ground
    const G = this.G, a = this.a, q = this.at.clone(); this.crashT = .6; this.harm(22 + this.sp * .24); crater(G, q, n, this.sp, a); this.sp *= .8; G.li = -9; G.impact(q, .1, 1 + (Math.random() * 3 | 0));
  }
  toss() { // let go: all the speed stays with them
    const { G, a, b } = this, d = this.dir.clone(), sp = Math.max(this.sp, 36) * 1.25; this.end(); a.act = b.act = null; b.inv = 0; b.jug = b.lj = 0; a.inv = .3; a.v.copy(d).multiplyScalar(sp * .25); b.v.copy(d).multiplyScalar(sp); b.gsafe = G.time + 4; b.byTier = a.tier; b.stun = b.launch = .3; b.bore = null; b.guarding = false; b.slam = { by: a, t: 0, hit: 0, far: 0, wall: 0, pow: this.pow, hole: this.dug > 0 };
    G.fx.star(b.p, 6, a.col, .25); G.fx.ring(b.p, 10 + a.tier * 5, d, C.whi, .35); G.shake(.3, false, b.p, 120); sfx('fire', 0, b.p);
  }
  free() { // broke loose: the holder is thrown back and left open
    const { G, a, b } = this, d = this.dir.clone().negate(); this.end(); a.act = b.act = null; this.told('THEY BROKE FREE', 'BROKE FREE'); b.inv = .6; b.stun = b.launch = 0; b.gsafe = G.time + 6; b.burst = .4; a.inv = 0; a.stun = .7; a.launch = .2; a.v.copy(d).multiplyScalar(36); b.v.copy(this.dir).multiplyScalar(this.sp * .2);
    G.fx.shell(b.p, 15, b.col, .4); G.fx.ring(b.p, 12, b.up, C.whi, .35); G.fx.spark(b.p, 26, 55, b.col, .35); G.stop(.05); G.shake(.4 * b.near()); sfx('clash', 0, b.p);
  }
  told(x, y) { const F = this.G.fighters; this.G.net?.rec('grab', [F.indexOf(this.a), F.indexOf(this.b), x, y]); tell(this.G, this.a, this.b, x, y); }
  end() {
    super.end(); const { a, b, G } = this; for (const f of [a, b]) f.tow = null; b.held = false; a.scd.grab = TECH.grab.cd * RARITY[a.rar?.grab || 0].use; const B = document.body.classList; for (const v of G.views) { const e = v.hud.querySelector('#push'); e.classList.remove('calm'); e.firstChild.data = B.contains('touch') ? 'TAP FAST !' : `MASH  ${B.contains('pad') ? 'X' : 'CLICK'} !`; }
    (this.was || []).forEach(f => { if (f && f.hp > 0 && f.target?.hp > 0) f.locked = true; }); this.was = null;
  }
}
export const tell = (G, a, b, x, y) => G.each(() => { if (a === G.me || b === G.me) G.say(a === G.me ? x : y, '', 900); });
// the reach itself, called while a fighter's act is 'grab'
export function reach(f, a, dt) {
  const G = f.G, t = f.foe(), d = t ? t.p.distanceTo(f.p) : 99; a.rush = false; if (a.hit) return;
  if (t && d > REACH - .7 && d < a.rg && a.lt < .34) { a.lt += dt; a.t = Math.min(a.t, .12); a.rush = true; _c.copy(t.p).sub(f.p).normalize(); f.aim.copy(_c); f.f.lerp(_c, .5); f.v.copy(_c).multiplyScalar(Math.min(Math.max(f.T.dash * 1.4, t.v.length() + 50), (d - 2.4) / Math.max(dt, .004))); if (!f.flies && _a.copy(t.p).sub(f.p).dot(f.up) > 9) level(f.v, f.up); }
  if (a.t < .08 || !t || d > REACH) { if (a.t > .2) { a.hit = true; sfx('whoosh', 0, f.p); } return; }
  a.hit = true; if (!G.fighters.includes(t)) return t.hurt(f, 1, f.aim); // a copy: nothing there to hold
  if (t.ward > 0) return t.hurt(f, 1, f.aim); if (t.inv > 0 || G.time < (t.gsafe || 0) || t.act?.n === 'self') return sfx('whoosh', 0, f.p); G.startGrab(f, t);
}
// ---- somebody who has been thrown
export const slowing = (f, m) => Math.exp(-DRAG[f.byTier] * m); // over m meters of rock: the higher the thrower's form, the further they go
export function slamStep(f, dt) { // before they move
  const s = f.slam, sp = f.v.length(); s.t += dt; if (f.hp <= 0) f.slam = null; else if (s.t > (s.hit ? 4 : 3) || s.t > .15 && sp < 40) { f.slam = null; f.stun = .45; f.launch = 0; } else { f.stun = Math.max(f.stun, .3); f.launch = Math.max(f.launch, .3); }
}
export function slamHurt(f, first, far, wall) { // after they moved: what it ran into. first: speed at the first impact, far: distance through rock, wall: buildings
  const s = f.slam; if (!s) return; let n = far * .3; if (first && !s.hit) { s.hit = 1; n += 45 + first * .45; const G = f.G, F = G.fighters, i = F.indexOf(s.by), j = F.indexOf(f); G.net?.rec('grab', [i, j, 'SLAMMED', 'SLAMMED']); tell(G, s.by, f, 'SLAMMED', 'SLAMMED'); G.fx.star(f.p, 9, s.by.col, .3); G.impact(f.p, .1, 1 + (Math.random() * 3 | 0)); }
  if (wall && s.wall < 5) { s.wall++; n += 16 + f.v.length() * .05; } if (!n) return; const m = s.by.mul; s.by.mul = s.pow; f.inv = 0; f.guarding = false; f.hurt(s.by, n, _b.copy(f.v).normalize().clone(), { soft: true }); s.by.mul = m;
}
