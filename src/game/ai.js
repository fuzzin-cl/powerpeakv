// Opponent brain: reads the world, writes the same `in` object the player uses.
import * as THREE from 'three';
import { HP } from './fighter.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), R = Math.random;
export const LEVELS = {
  easy: { think: .9, dodge: .06, guard: .16, aim: 2.2, rest: .55, escape: .05, smash: .25, push: .24, answer: .2 },
  normal: { think: .55, dodge: .16, guard: .32, aim: 4, rest: .3, escape: .14, smash: .45, push: .42, answer: .45 },
  hard: { think: .3, dodge: .34, guard: .45, aim: 8, rest: .1, escape: .35, smash: .6, push: .6, answer: .7 },
  brutal: { think: .2, dodge: .48, guard: .42, aim: 11, rest: .04, escape: .55, smash: .7, push: .78, answer: .9 },
};
export class AI {
  constructor(f, level = 'normal') { this.f = f; this.L = LEVELS[level]; this.plan = 'strafe'; this.t = 1; this.g = 0; this.seen = null; this.side = 1; this.esc = 0; this.tierT = 0; f.locked = true; }
  pick(d) { const p = this.choose(d), G = this.f.G; if (p === 'rush' && this.f.target.launch <= 0 && G.fighters.length > 2 && R() < .65 && G.ais.some(a => a !== this && a.f.team === this.f.team && a.plan === 'rush' && a.f.target === this.f.target && a.f.hp > 0)) { this.t = .8 + R(); return this.f.ki > 40 && R() < .6 ? 'blast' : 'strafe'; } return p; } // take turns instead of piling on
  choose(d) {
    const f = this.f, r = R() * (1 - f.tier * .04) + f.tier * .035, k = f.ki; this.side = R() < .5 ? -1 : 1; this.alt = f.tier > 1 && R() < .5 ? 12 + R() * 45 : (R() - .62) * 26; this.t = this.L.think * (.7 + R()); f.in.sv = 0; this.fin = R() < this.L.smash;
    if (k < 22 && d > 26) { this.t = 1.1 + R(); return 'charge'; } if (R() < this.L.rest) { this.t *= 1.4; return 'strafe'; }
    if (f.tier > 2 && k > 40 && d > 18 && R() < .1 + f.tier * .06) { this.t = 1.7 + R() * 1.2; this.alt = 25 + R() * 50; return 'orb'; } // top forms aim to level the place
    if (d > 260) return 'rush'; if (d > 60) { if (r < .34) { this.t = 1.6; return 'rush'; } if (r < .56) { this.t = .9 + R() * .6; return 'blast'; } if (r < .72 && k > 40) { this.t = 1 + R() * .9; return 'beam'; } if (r < .88 && k > 45) { this.t = .9 + R() * 1.4; return 'orb'; } if (r < .94 && k > 30) { this.t = .5; return 'disc'; } return k < 70 ? (this.t = .9, 'charge') : 'strafe'; }
    if (r < .66) { this.t = 1.5; return 'rush'; } if (r < .80) return 'blast'; if (r < .86 && k > 30) { this.t = .5; return 'disc'; } if (r < .93 && k > 40 && f.tier > 1) { this.t = 1; return 'beam'; } return r < .96 ? 'back' : 'strafe';
  }
  threat(d) { // something worth reacting to, once per attack
    const f = this.f, G = f.G, t = f.target; if (t.act && (t.act.n === 'punch' || t.act.n === 'smash') && d < 15 && !t.act.hit) return t.act; if (t.act?.n === 'beam' && t.act.go && _a.copy(f.p).sub(t.p).normalize().dot(t.aim) > .97) return t.act;
    for (const s of G.shots) if (s.own.team !== f.team) { _a.copy(f.p).sub(s.m.position); const q = _a.length(); if (q < 55 + s.s * 6 && _a.dot(s.d) / q > .9) return s; } return null;
  }
  update(dt) {
    const f = this.f, G = f.G, I = f.in; for (const k of ['dash', 'charge', 'guard', 'punch', 'smash', 'blast', 'beam', 'disc', 'orb', 'jump']) I[k] = false; I.move.set(0, 0, 0); if (f.hp <= 0 || G.phase !== 'fight') return;
    let t = null, bd = 1e9; for (const o of G.fighters) if (o.team !== f.team && o.hp > 0) { const q = o.p.distanceTo(f.p) * (o === f.target ? .7 : 1); if (q < bd) { bd = q; t = o; } } f.target = t; if (!t) return;
    if (G.clash?.has(f)) return;
    if (this.dummy) { if (t.tier !== f.tier) { this.tierT += dt; if (this.tierT > 2.2 && !f.stun && !f.act) { f.setTier(t.tier); this.tierT = 0; } } else this.tierT = 0; // training: stands there, takes hits, heals, walks back if knocked far away
      f.aim.copy(t.p).sub(f.p).normalize(); if (f.stun > 0) { this.idle = 0; return; } this.idle = (this.idle || 0) + dt; f.ki = 100; if (this.idle > 1.6) f.hp = Math.min(HP, f.hp + dt * 900);
      const q = f.p.distanceTo(t.p), air = G.planet.solid(_a.copy(f.p).addScaledVector(f.up, -6)) > 0 && f.p.length() < t.p.length() - 8; if (this.idle > 1.2 && (q > 150 || this.back)) { this.back = q > 45; I.move.copy(f.aim).addScaledVector(f.up, .35 + air).normalize(); I.dash = q > 80; this.hop(dt); } return;
    }
    const up = f.up, to = _b.copy(t.p).sub(f.p), d = to.length(); to.divideScalar(d); f.aim.lerp(to, 1 - Math.exp(-this.L.aim * dt * (f.act?.n === 'beam' && f.act.go ? .35 : 2.5))).normalize();
    if (f.stun > 0) { this.esc -= dt; if (this.esc <= 0) { this.esc = .3; if (f.ki > 30 && R() < this.L.escape) I.vanish = true; } return; }
    if (f.rage >= 100 && f.tier < 4 && !f.act) { this.tierT += dt; if (this.tierT > .5 + this.L.think * 2) { this.tierT = 0; f.transform(); return; } }
    const tb = t.act; if (tb?.n === 'beam' && !tb.go && tb !== this.seen && d > 22 && f.ki > 25 && !f.act) { this.seen = tb; if (R() < this.L.answer) { this.plan = 'beam'; this.t = 2.4; } }
    const th = this.threat(d); if (th && th !== this.seen) { this.seen = th; const r = R(); if (r < this.L.dodge) { I.move.crossVectors(to, up).multiplyScalar(this.side); I.vanish = true; return; } if (r < this.L.dodge + this.L.guard) this.g = .35 + R() * .5; }
    if (this.g > 0) { this.g -= dt; if (!f.act) { I.guard = true; return; } }
    this.t -= dt; if (this.t <= 0 && (!f.act || this.plan === 'beam' || this.plan === 'orb')) this.plan = this.pick(d); if (!f.flies && this.plan === 'rush' && _a.copy(t.p).sub(f.p).dot(up) > 13) this.plan = f.ki > 20 ? 'blast' : 'strafe'; const P = this.plan; // out of reach from the ground: shoot instead
    // steer: tangent toward the target, altitude handled apart so it never dives through the planet
    const el = f.p.length(), tl = t.p.length(), tan = _a.copy(to).addScaledVector(up, -to.dot(up)); if (tan.lengthSq() > 1e-4) tan.normalize(); const side = _c.crossVectors(up, tan).multiplyScalar(this.side); let climb = THREE.MathUtils.clamp((tl + (P === 'rush' && d < 60 ? 0 : this.alt || 0) - el) / 22, -1, 1);
    const top = 60 + f.tier * 15 + G.planet.h0(up.x, up.y, up.z); if (!G.planet.broken && el - 1000 > top && (P !== 'rush' || el - 1000 > top * 1.8)) climb = -1; // keep the brawl near things worth breaking
    if (G.planet.solid(_b.copy(f.p).addScaledVector(up, -7)) > 0) climb = Math.max(climb, P === 'rush' && d < 25 ? 0 : .5); if (d > 30 && G.planet.raycast(f.p, _b.copy(t.p).sub(f.p).normalize(), Math.min(d, 60), 4) >= 0) climb = 1;
    if (P === 'rush') { I.move.copy(tan).multiplyScalar(d > 9 ? 1 : .2).addScaledVector(up, climb); I.dash = d > 40; if (d < 32 + f.tier * 12) { if (f.combo === 2 && this.fin && G.time - (f.lp || -9) < .45) { I.sv = R() < .3 + f.tier * .08 ? -1 : R() < .25 ? 1 : 0; I.smash = true; } else I.punch = true; if (t.launch > 0) { if (d > 25 && R() > .02) I.punch = false; if (this.t > .5) this.t = .5; } } }
    else if (P === 'back') { I.move.copy(tan).negate().addScaledVector(side, .5).addScaledVector(up, .3); I.dash = true; }
    else if (P === 'charge') { if (d < 24) this.t = 0; else I.charge = true; }
    else { I.move.copy(side).multiplyScalar(.8).addScaledVector(tan, d > 130 ? .7 : d < 28 ? -.5 : .1).addScaledVector(up, climb * .8); if (P === 'blast') I.blast = true; else if (P === 'disc') I.disc = this.t > .2; else if (P === 'beam' || P === 'orb') I[P] = this.t > 0; if (P === 'strafe' && d > 180) I.dash = true; }
    if (I.move.lengthSq() > 1) I.move.normalize(); this.hop(dt, d < 30 && to.dot(up) * d > 4);
  }
  hop(dt, reach) { // on foot: jump when walled in, to reach someone just overhead, and now and then to be hard to hit
    const f = this.f; if (f.flies) return; this.stk = f.in.move.lengthSq() > .2 && f.v.length() < 7 && !f.act ? (this.stk || 0) + dt : 0; if (this.stk > .25 || R() < dt * (reach ? 3 : .3)) { f.in.jump = true; this.stk = 0; }
  }
}
