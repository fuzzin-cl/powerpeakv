// One fighter seizes another, holds them up, then rams them into the ground, along underneath it and out the far side.
// The one who is held mashes to break free at any point. It takes the place of a clash (G.clash), so the bar, the cameras and online play treat it as one.
import * as THREE from 'three';
import { C } from '../fx/effects.js';
import { sfx } from './audio.js';
import { Clash } from './clash.js';
import { upAt, height } from '../world/gravity.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), level = (v, u) => v.addScaledVector(u, -v.dot(u));
export const GRAB = { cost: 10, cd: 6, reach: 3.9 };
const HOLD = .95, AIR = 2.4, STEEP = -.95, OUT = 1.0; // seconds held up, longest dive, angle going in and coming out
// per form: speed, radius of the bend under the ground, straight stretch before it, tunnel radius
const RAM = [[62, 20, 40, 4.6], [115, 32, 85, 6.5], [150, 46, 120, 9], [185, 64, 155, 12.5], [220, 88, 190, 17], [250, 105, 230, 20]], ram = f => RAM[Math.min(f.tier, RAM.length - 1)];
export class Grab extends Clash {
  constructor(G, a, b) {
    super(G, a, b, 'grab'); this.k = 1; this.L = 0; this.ang = 0; this.run = 0; this.under = false; this.cut = 0; this.h = level(a.aim.clone(), a.up); if (this.h.lengthSq() < .01) this.h.copy(a.f); this.h.normalize(); this.dir.copy(this.h); this.at = a.p.clone();
    a.gcd = GRAB.cd; b.stun = b.launch = 0; b.guarding = false; for (const f of [a, b]) f.act.rush = true; this.note();
  }
  note() { const G = this.G, all = G.split && G.views.every(v => this.has(v.me)), key = document.body.classList.contains('touch') ? 'TAP FAST' : 'MASH  ' + (document.body.classList.contains('pad') ? 'X' : 'E / CLICK'); if (this.ui) G.each(() => { if (this.has(G.me)) G.hud.querySelector('#push').firstChild.data = all ? `${this.b.name}: ${key}  TO BREAK FREE !` : this.a === G.me ? 'YOU HAVE THEM !' : `BREAK FREE!  ${key} !`; }); }
  press(f = this.G.me) { if (f === this.b) super.press(f); }
  // where the two of them are: the held one goes first on the way down
  place() {
    const { a, b } = this, u = upAt(this.at); for (const f of [a, b]) { f.v.set(0, 0, 0); f.act.t = 1; f.act.rush = true; f.inv = .1; f.f.copy(this.h); } a.aim.copy(this.dir); b.aim.copy(this.dir).negate(); b.f.negate();
    if (!this.L) { const sh = Math.sin(this.G.time * 34) * .07 * (1 + b.mash * 4); a.p.copy(this.at); b.p.copy(a.p).addScaledVector(this.h, 1.45 + sh).addScaledVector(u, .75 * Math.min(1, this.t * 5)); a.act.pose = 'grabHold'; b.act.pose = Math.sin(this.G.time * 17) > 0 ? 'hurt' : 'tumble'; }
    else { a.p.copy(this.at).addScaledVector(this.dir, -1.1); b.p.copy(this.at).addScaledVector(this.dir, 1.1); a.act.pose = 'grabRam'; b.act.pose = 'hurt'; }
    this.mid.copy(a.p).lerp(b.p, .5);
  }
  harm(n, dir) { const b = this.b; b.inv = 0; b.guarding = false; b.hurt(this.a, n, dir, { soft: true }); b.inv = .1; b.model.uni.uFlash.value = Math.max(b.model.uni.uFlash.value, .4); }
  update(dt) {
    const { G, a, b } = this, P = G.planet; if (a.hp <= 0 || b.hp <= 0 || a.stun > 0 || b.stun > 0 || !a.act || !b.act) { this.end(); return true; }
    this.t += dt; const T = ram(a), u = upAt(this.at); level(this.h, u).normalize();
    this.k -= (this.push(b, dt) * (G.ais.some(x => x.f === b) ? 1.25 : 1.7) - .12) * 2 * dt; this.k = Math.min(1, this.k); if (this.k <= -1) { this.free(); return true; }
    if (!this.L) { if (this.t > HOLD) { this.L = 1; this.rt = 0; this.ang = STEEP; this.sp = T[0] * .5; this.aim(); sfx('fire', 0, a.p); G.fx.ring(a.p, 12 + a.tier * 5, this.dir, C.whi, .35); G.fx.shell(a.p, 10 + a.tier * 6, a.col, .35); if (P.solid(this.at) > -4) this.hit(u); } }
    else {
      this.rt += dt; this.sp = Math.min(T[0] * (this.under ? 1 : 1.6), this.sp + T[0] * 4 * dt); const go = this.sp * dt, n = Math.min(16, Math.ceil(go / 2) || 1);
      for (let i = 0; i < n; i++) {
        const s = go / n; this.at.addScaledVector(this.dir, s);
        if (!this.under) { if (P.solid(this.at) > -1.5) { this.hit(u); if (b.hp <= 0) { this.end(); return true; } } }
        else {
          this.run += s; if (this.run > T[2]) this.ang = Math.min(OUT, this.ang + s / T[1]); else this.ang = Math.min(-.12, this.ang + s / T[1]); this.aim();
          if ((this.cut -= s) <= 0) this.bore(T[3]);
          if (this.ang > .15 && P.h0 && this.open(u)) { this.finish(); return true; }
        }
      }
      if (this.under) { this.harm(75 * dt, this.dir); if (b.hp <= 0) { this.end(); return true; } G.shake(.3 + a.tier * .07, true); if (Math.random() < dt * 30) G.fx.spark(b.p, 5, 40 + this.sp * .2, C.yel, .3, _b.copy(this.dir).negate()); if ((this.ht -= dt) <= 0) { this.ht = .14; G.fx.rubble(b.p, _b.copy(this.dir).negate(), T[3] * .5, 5, 30 + this.sp * .15); sfx('hit', 0, b.p); this.top(u, T[3]); } }
      else { const w = G.cities.hit(this.at, 2); if (w) { G.cities.blast(this.at, 6 + a.tier * 4, 12 + a.tier * 8); sfx('boom', .3, this.at); } }
      if (this.rt > (this.under ? 5 : AIR)) { this.finish(); return true; }
    }
    if (!a.act || !b.act) { this.end(); return true; } // the impact itself knocked them out
    this.place(); return false;
  }
  aim() { const u = upAt(this.at, _c); level(this.h, u).normalize(); this.dir.copy(this.h).multiplyScalar(Math.cos(this.ang)).addScaledVector(u, Math.sin(this.ang)).normalize(); }
  open(u) { return this.G.planet.raycast(_a.copy(this.at).addScaledVector(this.dir, 2), u, 400, 3) < 0 && this.G.planet.solid(_a) < 0 && height(this.at) > this.enter - 6; } // sky overhead again
  bore(r) { const ah = r * .9 + this.sp * .05; this.cut = r * .7; this.G.planet.capsule(this.at.clone(), _a.copy(this.at).addScaledVector(this.dir, ah).clone(), r); }
  top(u, r) { const G = this.G, g = G.planet.raycast(_a.copy(this.at).addScaledVector(u, 160), _b.copy(u).negate(), 170, 3); if (g >= 0) { const q = _a.addScaledVector(u, -g).clone(); G.fx.dust(q, r * .7, 4, u); G.fx.rubble(q, u, r * .6, 5, 22 + r); G.fx.heat(q, r * .8, .5); } } // the ground heaves above them
  hit(u) { // through the surface
    const G = this.G, a = this.a, r = 6 + a.tier * 6, q = this.at.clone(); this.under = true; this.rt = 0; this.run = 0; this.enter = height(q); this.harm(60, this.dir); G.planet.sphere(q, r); G.cities.blast(q, r * .9, r * 2); G.nature(q, r * 1.3); this.bore(ram(a)[3]);
    G.fx.groundRing(q, r * 6 + 20, .8); G.fx.dust(q, r * .6 + 3, 12, u); G.fx.rubble(q, u, r * .5 + 2, 20, 34 + r); G.fx.shell(q, r * 2.5, a.col, .45); G.li = -9; G.impact(q, .13, 1 + (Math.random() * 3 | 0)); G.shake(.8 * a.near()); sfx('boom', .4 + a.tier * .12, q);
  }
  finish() { // thrown clear
    const { G, a, b } = this, d = this.dir.clone(), at = b.p.clone(), won = this.under; this.end(); a.act = b.act = null; b.inv = 0; b.jug = b.lj = 0; a.inv = .3; this.told('SLAMMED THROUGH', 'YOU GOT SLAMMED'); b.hurt(a, won ? 50 : 30, d, { launch: 90 + a.tier * 45, stun: 1 }); a.v.copy(d).multiplyScalar(won ? 34 : 12); a.gain(10);
    G.fx.star(at, 8, a.col, .3); G.fx.ring(at, 14 + a.tier * 7, d, C.whi, .4); if (won) { const u = upAt(at), r = ram(a)[3]; G.fx.dust(at, r, 12, u); G.fx.rubble(at, d, r * .7, 24, 50 + this.sp * .2); G.fx.groundRing(at, r * 6, .7); G.nature(at, r * 1.5); } G.shake(.6 * a.near()); sfx('boom', .5, at);
  }
  free() { // broke loose: the holder is thrown back and left open
    const { G, a, b } = this, d = this.L ? upAt(this.at) : this.h.clone().negate(); this.end(); a.act = b.act = null; this.told('THEY BROKE FREE', 'BROKE FREE'); b.inv = .6; b.stun = b.launch = 0; b.gsafe = G.time + 6; b.burst = .4; a.inv = 0; a.stun = .6; a.launch = .2; a.v.copy(d).multiplyScalar(36); b.gain(8); if (this.L) b.v.copy(d).multiplyScalar(30);
    G.fx.shell(b.p, 15, b.col, .4); G.fx.ring(b.p, 12, b.up, C.whi, .35); G.fx.spark(b.p, 26, 55, b.col, .35); G.stop(.05); G.shake(.4 * b.near()); sfx('clash', 0, b.p);
  }
  told(x, y) { const F = this.G.fighters; this.G.net?.rec('grab', [F.indexOf(this.a), F.indexOf(this.b), x, y]); tell(this.G, this.a, this.b, x, y); }
  camera(cam, cs, dt) {
    if (!this.L) super.camera(cam, cs, dt);
    else { // follow them down the tunnel
      const c = this.mid, u = upAt(c), tier = this.a.tier, w = _b.copy(this.dir).multiplyScalar(-(9 + tier * 1.2)).addScaledVector(u, 1.6).clone(); if (!this.chase) { this.chase = true; this.cp = cam.position.clone().sub(c); } this.cp.lerp(w, 1 - Math.exp(-10 * dt)); if (this.cp.length() > 26) this.cp.setLength(26);
      const l = this.cp.length(), o = _b.copy(this.cp).divideScalar(l), h = this.G.planet.raycast(c, o, l, 1); cam.position.copy(c).addScaledVector(o, h >= 0 ? Math.max(3, h - 1) : l); const k = cs.shake * cs.shake * .4 + cs.shake * .1, T = performance.now() * .05; cam.position.addScaledVector(u, Math.sin(T * 1.7) * k); cam.up.copy(u); cam.lookAt(_c.copy(c).addScaledVector(this.dir, 2)); cam.fov += (74 - cam.fov) * Math.min(1, dt * 6);
    }
    this.G.hud.querySelector('#push .bar').style.transform = '';
  }
  end() { super.end(); for (const v of this.G.views) v.hud.querySelector('#push').firstChild.data = document.body.classList.contains('touch') ? 'TAP FAST !' : `MASH  ${document.body.classList.contains('pad') ? 'X' : 'E / CLICK'} !`; }
}
export const tell = (G, a, b, x, y) => G.each(() => { if (a === G.me || b === G.me) G.say(a === G.me ? x : y, '', 900); });
// the reach itself, called while a fighter's act is 'grab'
export function reach(f, a, dt) {
  const G = f.G, t = f.foe(), d = t ? t.p.distanceTo(f.p) : 99; a.rush = false; if (a.hit) return;
  if (t && d > GRAB.reach - .7 && d < a.rg && a.lt < .34) { a.lt += dt; a.t = Math.min(a.t, .12); a.rush = true; _c.copy(t.p).sub(f.p).normalize(); f.aim.copy(_c); f.f.lerp(_c, .5); f.v.copy(_c).multiplyScalar(Math.min(Math.max(f.T.dash * 1.4, t.v.length() + 50), (d - 2.4) / Math.max(dt, .004))); if (!f.flies && _a.copy(t.p).sub(f.p).dot(f.up) > 9) level(f.v, f.up); }
  if (a.t < .08 || !t || d > GRAB.reach) { if (a.t > .2) { a.hit = true; sfx('whoosh', 0, f.p); } return; }
  a.hit = true; if (!G.fighters.includes(t)) return t.hurt(f, 1, f.aim); // a copy: nothing there to hold
  if (t.ward > 0) return t.hurt(f, 1, f.aim); if (t.inv > 0 || G.time < (t.gsafe || 0) || t.act?.n === 'self') return sfx('whoosh', 0, f.p); G.startGrab(f, t);
}
