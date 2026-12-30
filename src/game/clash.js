// Two attacks meet head on. Whoever pushes harder wins, the ground underneath pays for it.
import * as THREE from 'three';
import { orbMesh, C } from '../fx/effects.js';
import { sfx } from './audio.js';
import { isBeam } from './tech.js';
import { upAt } from '../world/gravity.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), POSE = ['punchR', 'punchL', 'punchR', 'kick'];
export class Clash {
  constructor(G, a, b, type) {
    Object.assign(this, { G, a, b, type, k: 0, t: 0, pt: 0, ht: 0, jt: .5, n: 0 }); a.mash = b.mash = 0; this.mid = a.p.clone().lerp(b.p, .5); this.dir = b.p.clone().sub(a.p).normalize(); this.tier = Math.max(a.tier, b.tier);
    if (type === 'beam') { this.ball = orbMesh(a.pa, b.pb, true); this.ball.frustumCulled = false; G.scene.add(this.ball); } else for (const f of [a, b]) { f.act = null; f.start('clash', 99, { pose: 'punchR', sharp: 50, aim: true, root: true, shout: true, aura: true }); }
    G.li = -9; G.impact(this.mid, .14, 1 + (Math.random() * 3 | 0)); G.fx.shell(this.mid, 24 + this.tier * 14, a.col, .5); G.fx.shell(this.mid, 16 + this.tier * 10, b.col, .7); G.shake(.6); sfx('clash', 0, this.mid); this.ui = G.views.some(v => this.has(v.me)); if (this.ui) document.body.classList.add('clash');
  }
  get wide() { return true; } // one camera from the side for everybody in it
  has(f) { return f === this.a || f === this.b; }
  press(f = this.G.me) { if (this.has(f) && this.t > .12) f.mash = Math.min(.4, f.mash + .062); }
  push(f, dt) { const G = this.G, ai = G.ais.find(x => x.f === f), foe = f === this.a ? this.b : this.a; let p = .12 * (f.tier - foe.tier); if (ai) p += ai.dummy ? 0 : ai.L.push * (.55 + .9 * Math.random()); else { const m = Math.min(f.mash, dt * 1.4); f.mash -= m; p += .10 + m / dt * .9; } return p; }
  camera(cam, cs, dt) { // side-on, both fighters in frame
    const u = upAt(this.mid), s = _b.crossVectors(this.dir, u).normalize().clone(), G = this.G, beam = this.type === 'beam', d = beam ? 13 + (this.L || 40) * .72 : 9.5 + this.tier * .5, c = beam ? this.a.p.clone().lerp(this.b.p, .5) : this.mid.clone(); c.addScaledVector(u, .8);
    if (!this.side) { const free = k => { const o = s.clone().multiplyScalar(k).addScaledVector(u, .3).normalize(), h = G.planet.raycast(c, o, d, 2); let q = h < 0 ? d : h; for (let i = 3; i < q; i += 3) if (G.cities.hit(_c.copy(c).addScaledVector(o, i), 1)) return i; return q; }; const l = free(1), r = free(-1); this.side = s.dot(_c.copy(cam.position).sub(c)) > 0 === l > r - 4 || l >= d - .1 && r >= d - .1 ? (s.dot(_c.copy(cam.position).sub(c)) > 0 ? 1 : -1) : l > r ? 1 : -1; this.cp = cam.position.clone().sub(c); }
    const w = s.multiplyScalar(this.side * d).addScaledVector(u, d * .24).addScaledVector(this.dir, Math.sin(this.t * .7) * d * .12); this.cp.lerp(w, 1 - Math.exp(-9 * dt)); const l = this.cp.length(), o = _b.copy(this.cp).divideScalar(l), h = G.planet.raycast(c, o, l, 2); cam.position.copy(c).addScaledVector(o, h >= 0 ? Math.max(4, h - 1) : l); const k = cs.shake * cs.shake * .5 + cs.shake * .12, T = performance.now() * .05; cam.position.addScaledVector(u, Math.sin(T * 1.7) * k).addScaledVector(this.dir, Math.sin(T * 1.3) * k); cam.up.copy(u); cam.lookAt(c); cam.fov += (54 - cam.fov) * Math.min(1, dt * 6); const me = G.me, foe = me === this.a ? this.b : this.a; G.hud.querySelector('#push .bar').style.transform = _c.copy(me.p).sub(foe.p).dot(_b.crossVectors(_a.copy(c).sub(cam.position), u)) > 0 ? 'scaleX(-1)' : '';
  }
  ground(r) { const G = this.G, u = upAt(this.mid, _c), g = G.planet.raycast(this.mid, _b.copy(u).negate(), 60 + this.tier * 45); if (g < 0) return; const q = this.mid.clone().addScaledVector(u, -g); G.fx.groundRing(q, r * 5 + 24, .7); G.fx.dust(q, r * .5 + 4, 5, u); G.fx.rubble(q, u, r * .4 + 3, 8, 24 + r); if (this.tier > 0) { G.planet.sphere(q, r); G.nature(q, r * 1.3); G.cities.blast(q, r * .8, r * 1.9); } }
  update(dt) {
    const { G, a, b } = this; if (a.stun > 0 || b.stun > 0 || a.hp <= 0 || b.hp <= 0 || !a.act || !b.act) { this.end(); return true; }
    this.t += dt; const gain = 1 + this.t * .35; this.k += (this.push(a, dt) - this.push(b, dt)) * dt * gain; for (const f of [a, b]) { f.act.t = 1; f.v.set(0, 0, 0); f.inv = .1; } this.pt -= dt;
    if (this.type === 'beam') {
      const pa = a.muzzle(new V()), pb = b.muzzle(new V()), d = pb.clone().sub(pa), L = d.length(); d.divideScalar(L); this.dir.copy(d); a.aim.copy(d); b.aim.copy(d).negate(); const q = THREE.MathUtils.clamp(.5 + this.k * .42, .05, .95), jit = 1 + .12 * Math.sin(G.time * 60);
      this.mid.copy(pa).addScaledVector(d, L * q); const wa = Math.min(L * .055, a.T.beam) * (1.15 + this.k * .3), wb = Math.min(L * .055, b.T.beam) * (1.15 - this.k * .3); a.beam.visible = b.beam.visible = true; a.beam.set(pa, d, L * q, wa * jit); b.beam.set(pb, d.negate(), L * (1 - q), wb * jit); const s = Math.min(L * .13, Math.max(a.T.beam, b.T.beam) * .9 + 1.6) * (1 + this.t * .16) * jit; this.L = L; this.ball.position.copy(this.mid); this.ball.scale.setScalar(s);
      G.shake(.22 + this.tier * .06 + this.t * .04, true); G.fx.flash(this.mid, s * 10 + 25, Math.sin(G.time * 40) > 0 ? a.col : b.col, .1, .9); G.fx.spark(this.mid, 3, 50 + s * 5, Math.random() < .5 ? a.col : b.col, .3 + s * .04);
      if (Math.random() < dt * 24) { const f = Math.random() < .5 ? a : b; f.zap(this.mid, new V().randomDirection(), s * .95, s * 2.1, .12 + s * .025); }
      if (this.pt <= 0) { this.pt = .42; G.fx.ring(this.mid, s * 6 + 8, this.dir, C.whi, .4); G.fx.shell(this.mid, s * 5 + 10, Math.random() < .5 ? a.col : b.col, .4); this.ground(5 + this.tier * 9 * (1 + this.t * .2)); sfx('boom', .3, this.mid); }
    } else {
      this.jt -= dt; if (this.jt <= 0 && this.tier > 0) { this.jt = .48; a.puff(a.p); b.puff(b.p); const u = upAt(this.mid, _c), m = _a.randomDirection().cross(u).normalize().multiplyScalar(16 + this.tier * 13).addScaledVector(u, (Math.random() - .4) * 16).add(this.mid); upAt(m, u); for (let i = 0; i < 20 && G.planet.solid(m) > -6; i++) m.addScaledVector(u, 4); this.mid.copy(m); this.dir.applyAxisAngle(u, (Math.random() - .5) * 2.4); sfx('vanish', 0, this.mid); this.ground(4 + this.tier * 6); G.fx.ring(this.mid, 12 + this.tier * 6, u, C.whi, .3); }
      const u = upAt(this.mid, _c); this.dir.addScaledVector(u, -this.dir.dot(u)).normalize(); a.p.copy(this.mid).addScaledVector(this.dir, -1.75); b.p.copy(this.mid).addScaledVector(this.dir, 1.75); a.aim.copy(this.dir); b.aim.copy(this.dir).negate();
      this.ht -= dt; if (this.ht <= 0) { this.ht = .07; this.n++; a.act.pose = POSE[this.n % 4]; b.act.pose = POSE[(this.n + 1) % 4]; const p = this.mid.clone().addScaledVector(u, .4 + Math.random() * 2).addScaledVector(_b.crossVectors(this.dir, u), (Math.random() - .5) * 2); G.fx.star(p, 1.6 + Math.random() * 1.6, this.n & 1 ? a.col : b.col, .11); G.fx.spark(p, 4, 34, C.yel, .22); G.shake(.15 + this.tier * .03, true); sfx('hit', 0, p); }
    }
    if (Math.abs(this.k) < 1 && this.t < (this.type === 'beam' ? 4.5 : 2.6)) return false; this.finish(); return true;
  }
  finish() {
    const { G, a, b } = this, w = this.k >= 0 ? a : b, l = w === a ? b : a, d = l.p.clone().sub(w.p).normalize(), beam = this.type === 'beam'; this.end(); w.act = null; l.act = null; l.inv = 0; l.guarding = false; l.jug = 0; l.lj = 0; G.li = -9; G.net?.rec('won', [G.fighters.indexOf(w), G.fighters.indexOf(l)]); G.each(() => { if (this.has(G.me)) G.say(w === G.me ? 'CLASH WON' : 'CLASH LOST', '', 800); });
    if (beam) { const r = Math.min(120, w.T.orb[1] * .45); d.addScaledVector(l.up, -.12).normalize(); G.explode(l.p, Math.max(9, r), w.col); l.hurt(w, 150, d, { launch: 170 + w.tier * 60, stun: 1.4 }); }
    else { l.hurt(w, 85, d.addScaledVector(l.up, w.tier > 1 ? -.05 : .15).normalize(), { launch: 130 + w.tier * 62, stun: 1.25 }); G.fx.star(l.p, 9, w.col, .35); G.fx.ring(l.p, 12 + w.tier * 6, d, C.whi, .35); G.impact(l.p, .16, 1 + (Math.random() * 3 | 0)); sfx('boom', .6, l.p); }
    w.gain(12);
  }
  end() { if (this.ball) { this.G.scene.remove(this.ball); this.ball.material.dispose(); this.ball = null; } for (const f of [this.a, this.b]) { f.beam.visible = false; if (f.act?.n === 'clash' || isBeam(f.act)) f.act = null; } document.body.classList.remove('clash'); this.G.clashT = this.G.time; }
}
