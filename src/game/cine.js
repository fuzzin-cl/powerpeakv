// Transformation scene: everyone else holds still while one fighter powers up.
import * as THREE from 'three';
import { FORMS } from '../fighter/model.js';
import { C } from '../fx/effects.js';
import { sfx } from './audio.js';
import { HP, UNLOCK } from './fighter.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), CHARGE = 1.25, hold = f => .85 + f.tier * .14;
export class Cine {
  constructor(G, f, wind, quick) {
    this.quick = quick; Object.assign(this, { G, f, wind, t: 0, k: 0, fired: false, side: Math.random() < .5 ? -1 : 1 }); f.act = null; f.stun = f.launch = 0; f.v.set(0, 0, 0); f.rage = 0; f.orb.visible = f.beam.visible = f.hd.visible = false; if (!quick) { document.body.classList.add('cine'); sfx('rise', 0, f.p); G.fx.clear(f.p.clone(), 45); G.banner('', ''); }
    if (f.target) { f.f.copy(f.target.p).sub(f.p); f.f.addScaledVector(f.up, -f.f.dot(f.up)); if (f.f.lengthSq() < .1) f.f.set(f.up.y, f.up.z, f.up.x).cross(f.up); f.f.normalize(); f.aim.copy(f.f); }
    this.g = G.planet.raycast(f.p, _a.copy(f.up).negate(), 40);
  }
  update(dt) {
    const { G, f } = this, I = f.in, i = f.tier + 1; this.t += dt; f.v.set(0, 0, 0); f.inv = .6; for (const k in I) if (typeof I[k] === 'boolean') I[k] = false; I.move.set(0, 0, 0); I.sv = 0;
    if (!this.fired) {
      I.charge = true; const k = this.t / CHARGE; G.shake(.12 + k * .4 + f.tier * .05, true); this.k += dt * (30 + k * 70);
      while (this.k > 1) { this.k--; const d = new V().randomDirection(), r = 9 - k * 3; G.fx.sparks.spawn({ p: f.p.clone().addScaledVector(d, r), v: d.multiplyScalar(-r * 3.4), s: .12 + k * .12, l: .28, c: f.col }); if (this.g >= 0 && Math.random() < .28) { _b.randomDirection().cross(f.up).normalize().multiplyScalar(3 + Math.random() * (10 + i * 5)); _a.copy(f.p).addScaledVector(f.up, -this.g + .5).add(_b); G.fx.rocks.spawn({ p: _a.clone(), v: f.up.clone().multiplyScalar(26 + k * 24), s: .2 + Math.random() * (.5 + i * .2), q: new THREE.Quaternion().random(), a: new V().randomDirection(), w: Math.random() * 6, l: 1.6, c: new THREE.Color().setHSL(.05, .3, .5) }); } }
      if (this.t > CHARGE) this.fire(i);
    }
    f.update(dt); return this.t > CHARGE + hold(f);
  }
  fire(i) {
    const { G, f } = this; this.fired = true; f.in.charge = false; if (!this.quick) G.li = -9; f.setTier(i); f.inv = .6; f.hp = this.wind ? HP * .5 : Math.min(HP, f.hp + HP * .35); f.ki = 100; f.jug = 0; if (!this.quick) G.stop(.14 + i * .04); if (!this.quick) G.banner(FORMS[i].name, (this.wind ? 'REFUSES TO FALL - ' : '') + UNLOCK[i], 1200, FORMS[i].aura[1]);
    if (this.quick && G.mode === 'royale') G.mine(f, () => G.say(FORMS[i].name, UNLOCK[i], 1200, FORMS[i].aura[1]));
    const r = 12 + i * 18, dig = [0, 6, 17, 30, 45, 62][i]; G.cities.blast(f.p, r * .4, r * 1.7); G.nature(f.p, r); G.fx.star(f.p, 7 + i, C.whi, .3); G.fx.shell(f.p, r * 5, f.col, 1.1); if (this.g >= 0) { const q = f.p.clone().addScaledVector(f.up, -this.g); G.planet.sphere(q, dig * (1 - .4 * this.g / 40)); G.fx.heat(q, dig * 1.3); G.fx.rubble(q, f.up, 5 + i * 3, 12 + i * 14, 36 + i * 16); G.fx.groundRing(q, r * 3.5, 1.1); if (i > 1) G.fx.fireball(q.addScaledVector(f.up, -dig * .4), dig * .7, .9); }
    for (const o of G.fighters) if (o !== f) { const d = _b.copy(o.p).sub(f.p), l = d.length(); if (l < 24 + r) { d.divideScalar(l || 1); o.v.addScaledVector(d, 80 + i * 38); } }
  }
  camera(cam, cs) {
    const { f, t } = this, pre = !this.fired, k = pre ? t / CHARGE : Math.min(1, (t - CHARGE) / hold(f)), u = f.up, e = k * k * (3 - 2 * k), an = this.side * (pre ? .95 - e * .55 : -.35 - e * .25), d = pre ? 11 - e * 5.2 : 9 + f.tier * 1.8 + e * (6 + f.tier * 3.5), h = pre ? .3 + e * 1.0 : -.6;
    _a.copy(f.f).addScaledVector(u, -f.f.dot(u)).normalize().applyAxisAngle(u, an); _b.copy(f.p).addScaledVector(u, pre ? .1 + e * .8 : .6); _a.multiplyScalar(d).addScaledVector(u, h); const l = _a.length(); _a.divideScalar(l); const q = this.G.planet.raycast(_c.copy(_b), _a, l, 1); cam.position.copy(_b).addScaledVector(_a, q >= 0 ? Math.max(3.5, q - .8) : l);
    cam.up.copy(u); cam.lookAt(_b); cam.fov = pre ? 48 : 60; const s = cs.shake * .35, T = performance.now() * .05; cam.position.x += Math.sin(T * 1.3) * s; cam.position.y += Math.sin(T * 1.7 + 2) * s; cam.position.z += Math.sin(T * 2.1 + 4) * s;
  }
  end() { this.G.fx.clr = null; document.body.classList.remove('cine'); }
}
