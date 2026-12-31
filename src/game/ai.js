// Opponent brain: reads the world, writes the same `in` object the player uses.
import { mate, arena, marked } from './stakes.js';
import * as THREE from 'three';
import { HP, LAST } from './fighter.js';
import { TECH, NAMES, isBeam, ready, known } from './tech.js';
import { unseen, zapRange } from './magic.js';
import { R0 } from '../world/heightfield.js';
import { onMoon, height, away, sunGap, sun, moon, upAt } from '../world/gravity.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), R = Math.random;
const any = L => L[R() * L.length | 0];
// is this spell worth casting right now?
const USE = { blink: (f, d) => d > 45, tk: (f, d) => d > 14 && d < 230, veil: f => !f.mask && (f.hp < HP * .55 || R() < .25), drain: (f, d) => d < 36 && f.hp < HP * .97, web: (f, d) => d > 9 && d < 130, ghost: (f, d) => d < 260 };
export const LEVELS = {
  easy: { think: .9, dodge: .06, guard: .16, aim: 2.2, rest: .55, escape: .05, smash: .25, push: .24, answer: .2 },
  normal: { think: .55, dodge: .16, guard: .32, aim: 4, rest: .3, escape: .14, smash: .45, push: .42, answer: .45 },
  hard: { think: .3, dodge: .34, guard: .45, aim: 8, rest: .1, escape: .35, smash: .6, push: .6, answer: .7 },
  brutal: { think: .2, dodge: .48, guard: .42, aim: 11, rest: .04, escape: .55, smash: .7, push: .78, answer: .9 },
};
// what it can notice: a cone ahead out to SIGHT, anything unobstructed within NEAR. Once locked on it follows any way you go, until you get HOLD away or stay hidden for HIDE seconds
const SIGHT = 420, HOLD = 560, NEAR = 40, CONE = .25, HIDE = 1.5;
export class AI {
  constructor(f, level = 'normal') { this.f = f; this.L = LEVELS[level]; this.plan = 'strafe'; this.t = 1; this.g = 0; this.seen = null; this.side = 1; this.esc = 0; this.tierT = 0; this.eyeT = 0; this.hideT = 0; this.lost = 0; this.scan = 0; this.goalT = 0; this.last = new V(); this.goal = new V(); this.mark = null; f.locked = true; }
  // swap a planned attack for something this fighter actually brought
  fit(p, d) {
    const f = this.f, K = known(f), last = f.hp < HP * .22 && (f.tier > 4 || f.rage < LAST) && d < f.selfR * .6, go = (n, t) => { this.t = t; return n; };
    const cast = () => { const n = any(sp); return go(n, ({ tk: 1.1, drain: 2.6 }[n] || .35) * (.8 + R() * .5)); }, sp = K.filter(t => USE[t]?.(f, d) && ready(f, t)); if (sp.length && p !== 'charge' && R() < .34) return cast();
    if (p === 'rush' && f.ki > 40 && d < 90 && K.includes('grab') && ready(f, 'grab') && !f.G.clash && R() < (f.target.guarding ? .6 : .16 + .2 * this.L.smash)) return go('grab', 1.8);
    if (p === 'rush' && f.ki > 30) { if (last && K.includes('self') && R() < .3) return go('self', 7); if (K.includes('nova') && d < f.novaR(1) * .6 && R() < .14) return go('nova', .5 + R()); if (K.includes('volley') && d < 40 && R() < .16) return go('volley', .3 + R() * .8); if (K.includes('after') && !f.mask && d < 60 && R() < .08) return go('after', .3); } // the close-range ones
    if (!TECH[p]) return p; const ki = K.filter(t => TECH[t].k === 'ki'), has = K.includes(p); if (!ki.length) return sp.length ? cast() : go('rush', 1.5); let n = has && R() < .5 ? p : any(ki); const ok = { nova: d < f.novaR(1) * .8, mouth: d < f.T.reach * .4, finger: d > 12, after: !f.mask && d < 90, self: last, volley: d < 60, mine: d < 80, grab: d < 90 && f.ki > 45 && ready(f, 'grab') && !f.G.clash, snare: d < 150 && !(f.target.freeT > f.G.time), rain: d > 15, guide: d > 25 && ready(f, 'guide') }[n] ?? true; if (!ok) n = has ? p : 'strafe';
    if (n !== p) this.t = { nova: .7 + R() * 1.3, finger: .4 + R() * 1.4, mouth: .4 + R(), self: 7, after: .3 + R() * .8, orb: .9 + R() * 1.4, beam: 1 + R() * .9, disc: .7 + R() * 1.6, volley: .4 + R(), swarm: .3 + R(), guide: .3 + R(), rain: .3 + R() * 1.2, mine: .3 + R() * .8, snare: .3, grab: 1.5 + R() * .7 }[n] ?? this.t; return n;
  }
  pick(d) { const p = this.fit(this.choose(d), d), G = this.f.G; if (p === 'rush' && this.f.target.launch <= 0 && G.fighters.length > 2 && R() < .65 && G.ais.some(a => a !== this && a.f.team === this.f.team && a.plan === 'rush' && a.f.target === this.f.target && a.f.hp > 0)) { this.t = .8 + R(); return this.f.ki > 40 && R() < .6 ? this.fit('blast', d) : 'strafe'; } return p; } // take turns instead of piling on
  choose(d) {
    const f = this.f, r = R() * (1 - f.tier * .04) + f.tier * .035, k = f.ki; this.side = R() < .5 ? -1 : 1; this.alt = f.tier > 1 && R() < .5 ? 12 + R() * 45 : (R() - .62) * 26; this.t = this.L.think * (.7 + R()); f.in.sv = 0; this.fin = R() < this.L.smash;
    if (k < 22 && d > 26) { this.t = 1.1 + R(); return 'charge'; } if (R() < this.L.rest) { this.t *= 1.4; return 'strafe'; }
    if (f.tier > 2 && k > 40 && d > 18 && R() < .1 + f.tier * .06) { this.t = 1.7 + R() * 1.2; this.alt = 25 + R() * 50; return 'orb'; } // top forms aim to level the place
    if (d > 260 + f.tier * 40) return 'rush'; if (d > 60) { if (r < .34) { this.t = 1.6; return 'rush'; } if (r < .56) { this.t = .9 + R() * .6; return 'blast'; } if (r < .72 && k > 40) { this.t = 1 + R() * .9; return 'beam'; } if (r < .88 && k > 45) { this.t = .9 + R() * 1.4; return 'orb'; } if (r < .94 && k > 30) { this.t = .7 + R() * 1.6; return 'disc'; } return k < 70 ? (this.t = .9, 'charge') : 'strafe'; }
    if (r < .66) { this.t = 1.5; return 'rush'; } if (r < .80) return 'blast'; if (r < .86 && k > 30) { this.t = .7 + R() * 1.6; return 'disc'; } if (r < .93 && k > 40 && f.tier > 1) { this.t = 1; return 'beam'; } return r < .96 ? 'back' : 'strafe';
  }
  threat(d) { // something worth reacting to, once per attack
    const f = this.f, G = f.G, t = f.target; if (t.act && (t.act.n === 'punch' || t.act.n === 'smash' || t.act.n === 'grab') && d < 15 && !t.act.hit) return t.act; if (t.act?.n === 'lunge' && d < 18 && !t.act.hit) return t.act; if (t.act?.n === 'slash' && d < 50 && !t.act.hit) return t.act; if (isBeam(t.act) && t.act.go && _a.copy(f.p).sub(t.p).normalize().dot(t.aim) > .97) return t.act;
    for (const s of G.shots) if (s.own.team !== f.team && !s.hold && !s.open && !s.dead && s.x !== 'mine') { _a.copy(f.p).sub(s.m.position); const q = _a.length(); if (s.k === 'ghost') { if (q < 9) return s; continue; } if (q < 55 + s.s * 6 && _a.dot(s.d) / q > .9) return s; } return null;
  }
  spots(o) { const f = this.f, eye = f.chest(new V()), to = o.chest(new V()).sub(eye), d = to.length(); return !unseen(o, f) && d < SIGHT && (d < NEAR || to.dot(f.aim) > d * CONE) && f.G.clear(eye, o); }
  look(dt) { // keeps f.target / f.locked honest: only someone it has seen, and only while it can keep track of them
    const f = this.f, G = f.G; let t = this.mark; if (t && unseen(t, f)) { t = null; this.search(); } if (t && (t.hp <= 0 || t.team === f.team)) { t = null; this.last.copy(f.p); this.search(); } if ((this.eyeT += dt) >= .12 || !t && !this.lost) {
      const el = this.eyeT; this.eyeT = 0; if (t) { const b = t.mask && this.fool?.hp > 0 && this.fool.of === t ? this.fool : t; if (G.clear(f.chest(new V()), b)) { this.hideT = 0; this.last.copy(b.p).addScaledVector(b.v, .5); } else this.hideT += el; if (this.hideT > HIDE || b.p.distanceTo(f.p) > (f.flies && (away(b.p) || away(f.p)) ? 6000 : HOLD)) { t = null; this.search(); } }
      let b = t, bd = t ? t.p.distanceTo(f.p) * .7 : 1e9; for (const o of G.fighters) if (o !== t && o.team !== f.team && o.hp > 0) { const q = o.p.distanceTo(f.p); if (q < bd && this.spots(o)) { bd = q; b = o; } } if (b !== t) { this.hideT = 0; this.last.copy(b.p); if (!t) { this.plan = 'strafe'; this.t = this.L.think * .5; } } t = b;
    }
    const by = f.hurtBy; f.hurtBy = null; if (!t && by && by.team !== f.team && by.hp > 0) { this.last.copy(by.p).addScaledVector(_a.randomDirection(), by.p.distanceTo(f.p) * .2); this.search(); f.aim.copy(this.last).sub(f.p).normalize(); } // a hit gives away roughly where it came from
    this.mark = f.target = t; f.locked = !!t; if (t) this.lost = 0; else this.lost += dt; return t;
  }
  search() { this.lost = 0; this.hideT = 0; this.scan = 0; this.goalT = 12; this.goal.copy(this.last); }
  hunt(dt) { // go where the target was last seen, look around, then try places further and further out
    const f = this.f, G = f.G, I = f.in, up = f.up; if (G.mode === 'royale' && (this.sniff = (this.sniff || 0) - dt) <= 0) { // spread over the whole planet they would never meet: everyone senses roughly where the nearest opponent is
      this.sniff = 4; let b = null, bd = 1e9; for (const o of G.fighters) if (o.team !== f.team && o.hp > 0) { const q = o.p.distanceTo(f.p) * (marked(G, o) ? .5 : 1); if (q < bd) { bd = q; b = o; } }
      const lead = G.duos && G.fighters.find(o => o.team === f.team && o.hp > 0), far = lead && lead !== f && lead.p.distanceTo(f.p); // duos: the second of a pair stays close to the first
      this.tr = mate(f) ? arena(f) : far > 260 ? null : !far && G.trainers.prize(f, 1300) || G.trainers.near(f, far ? 260 : known(f).length < 4 ? 1e9 : 500); if (far && !this.tr && (far > 60 || bd > 300)) { this.last.copy(lead.p); this.search(); return; } if (this.tr) this.last.copy(this.tr.p); else if (b && bd > 60) this.last.copy(b.p); if (this.tr || bd > 60) this.search(); } // techniques first, then a fight
    if (this.tr) { // down a shaft it cannot find its way into: no nearer for 12 seconds, so forget that one for a minute
      const d = this.tr.p.distanceTo(f.p); if (this.tr !== this.trW) { this.trW = this.tr; this.trD = 1e9; this.trT = 0; } if (d < this.trD - 5) { this.trD = d; this.trT = 0; } else if (!(this.tr.pad && f.rk > 0) && (this.trT += dt) > 12) { (f.skip ||= new Map()).set(this.tr, G.time + 60); this.trW = null; }
    }
    if (this.tr && !G.trainers.useful(f, this.tr)) { this.tr = null; this.sniff = 0; } if (this.tr) { const q = _b.copy(this.tr.p).sub(f.p), l = q.length(); if (l < 45) { f.aim.lerp(q.normalize(), Math.min(1, dt * 6)).normalize(); if (l > 6) I.move.copy(q); else f.f.lerp(f.aim, Math.min(1, dt * 6)); return; } } if (!this.goalT) { this.last.copy(f.p); this.search(); } if (f.flies && (away(this.goal) || away(f.p)) && this.voyage(this.goal, dt)) return; const luna = onMoon(f.p), el = height(f.p) + R0, ground = R0 + (luna ? 0 : G.planet.h0(up.x, up.y, up.z)), to = _b.copy(this.goal).sub(f.p), tan = _a.copy(to).addScaledVector(up, -to.dot(up)), d = up.angleTo(upAt(this.goal, _c)) * (luna ? f.p.distanceTo(moon.c) : el); if (tan.lengthSq() > 1e-4) tan.normalize(); else tan.copy(f.f);
    let climb = THREE.MathUtils.clamp((ground + 38 - el) / 22, -1, 1); if (G.planet.solid(_c.copy(f.p).addScaledVector(up, -7)) > 0) climb = Math.max(climb, .5); if (!f.flies) climb = 0; this.goalT -= dt;
    const rock = !luna && !G.planet.broken, below = rock && el < ground - 4, under = f.p.length() - this.goal.length(), dive = f.flies && rock && d < 45 && under > (below ? 8 : 45); // what it is after lies at the bottom of a hole: go down there
    if (!(below || dive) || !this.jamP || this.jamP.distanceTo(f.p) > 14) { (this.jamP ||= new V()).copy(f.p); this.jam = 0; } else if ((this.jam += dt) > 3) { this.jam = 0; this.mole = 4; this.cut = null; } // no way through: dig, on foot a ramp
    if (dive || this.mole > 0 && below) { if (dive) to.normalize(); else to.copy(up).multiplyScalar(f.flies ? 1 : .6).addScaledVector(tan, f.flies ? .2 : 1).normalize(); I.move.copy(to); I.dash = !dive || under > 60; f.aim.lerp(to, Math.min(1, dt * 6)).normalize();
      if (this.mole > 0 && !(this.cut?.distanceTo(f.p) < 8)) { this.cut = f.p.clone(); G.planet.capsule(this.cut, this.cut.clone().addScaledVector(to, 18), 7); G.fx.dust(f.p, 4, 5, up); } this.mole -= dt; return; } this.mole = 0;
    if (this.scan <= 0 && !this.tr && (d < 30 || this.goalT <= 0)) this.scan = 1.8;
    if (this.scan > 0) { // hover and turn on the spot, or peer down the hole it went into
      I.move.copy(up).multiplyScalar(climb * .6); if (!luna && this.goal.length() < ground - 15 && d < 60) f.aim.lerp(to.normalize(), Math.min(1, dt * 5)).normalize(); else f.aim.addScaledVector(up, -.2 - f.aim.dot(up)).normalize().applyAxisAngle(up, this.side * dt * 3.6); f.f.lerp(f.aim, Math.min(1, dt * 8));
      if ((this.scan -= dt) <= 0) { this.side = R() < .5 ? -1 : 1; const a = Math.min(Math.PI, (90 + this.lost * 22) / R0) * (.5 + .5 * R()), n = upAt(this.last, _a), ax = _b.randomDirection().cross(n).normalize(); this.goal.copy(n).applyAxisAngle(ax, luna ? a * 6 : a).multiplyScalar(luna ? 70 : R0 + 40); if (luna) this.goal.add(moon.c); this.goalT = Math.max(8, a * R0 / 60); } return;
    }
    const ray = _c.copy(tan).addScaledVector(up, climb * .5).normalize(); if (G.planet.raycast(f.p, ray, 60, 4) >= 0) climb = 1;
    I.move.copy(tan).addScaledVector(up, climb).normalize(); I.dash = d > 70; if (f.drills && !G.planet.broken && el < ground - 12) { I.move.copy(up); I.dash = true; } // dig itself out
    f.aim.lerp(_c.copy(tan).addScaledVector(up, -.15).normalize().applyAxisAngle(up, Math.sin(G.time * 2) * .9), Math.min(1, dt * 5)).normalize();
  }
  voyage(to, dt) { // off the planet: fly there in a straight line, round the planet or moon when it is in the way, and stay clear of the sun. True while on the way
    const f = this.f, I = f.in, d = f.p.distanceTo(to), hot = sunGap(f.p) < 170; if (!hot && d < 150) return false; const w = _a.copy(to).sub(f.p).normalize();
    if (hot && w.dot(_c.copy(sun.c).sub(f.p)) > 0) w.copy(f.p).sub(sun.c).normalize(); else if (height(f.p) < 120 && w.dot(f.up) < .5 && !onMoon(to) !== !onMoon(f.p) || f.G.planet.raycast(f.p, w, Math.min(d, 260), 6) >= 0) w.addScaledVector(f.up, 1.6).normalize();
    I.move.copy(w); I.dash = d > 60; f.aim.lerp(w, Math.min(1, dt * 6)).normalize(); return true;
  }
  update(dt) {
    const f = this.f, G = f.G, I = f.in; for (const k of ['dash', 'charge', 'guard', 'punch', 'smash', 'jump', ...NAMES]) I[k] = false; I.move.set(0, 0, 0); if (f.hp <= 0 || G.phase !== 'fight') return;
    if (!this.dummy && G.clash?.has(f)) return; let t = null, bd = 1e9; if (!this.dummy) t = this.look(dt); else for (const o of G.fighters) if (o.team !== f.team && o.hp > 0) { const q = o.p.distanceTo(f.p) * (o === f.target ? .7 : 1); if (q < bd) { bd = q; t = o; } } if (this.dummy) { f.target = t; if (!t || G.clash?.has(f)) return; }
    if (t?.mask && !this.dummy) { if (!(this.fool?.hp > 0) || this.fool.of !== t) { const L = G.ghosts.filter(g => g.of === t); this.fool = L[R() * L.length | 0] || t; } const lu = G.ghosts.find(g => g.of === t && g.act && g !== this.lu && g.p.distanceTo(f.p) < 45); if (lu) { this.lu = lu; if (R() < .6) this.fool = lu; } f.target = t = this.fool; } // goes for one of the copies
    if (this.dummy) { if (t.tier !== f.tier) { this.tierT += dt; if (this.tierT > 2.2 && !f.stun && !f.act) { f.setTier(t.tier); this.tierT = 0; } } else this.tierT = 0; // training: stands there, takes hits, heals, walks back if knocked far away
      f.aim.copy(t.p).sub(f.p).normalize(); if (f.stun > 0) { this.idle = 0; return; } this.idle = (this.idle || 0) + dt; f.ki = 100; if (this.idle > 1.6) f.hp = Math.min(HP, f.hp + dt * 900);
      const q = f.p.distanceTo(t.p), air = G.planet.solid(_a.copy(f.p).addScaledVector(f.up, -6)) > 0 && f.p.length() < t.p.length() - 8; if (this.idle > 1.2 && (q > 150 || this.back)) { this.back = q > 45; I.move.copy(f.aim).addScaledVector(f.up, .35 + air).normalize(); I.dash = q > 80; this.hop(dt); } return;
    }
    const up = f.up; if (t) f.aim.lerp(_b.copy(t.p).sub(f.p).normalize(), 1 - Math.exp(-this.L.aim * dt * (isBeam(f.act) && f.act.go ? .35 : 2.5))).normalize();
    if (f.stun > 0) { this.esc -= dt; if (this.esc <= 0) { this.esc = .3; if (f.ki > 30 && R() < this.L.escape) I.vanish = true; } return; }
    if (f.rage >= 100 && f.tier < 5 && !f.act) { this.tierT += dt; if (this.tierT > .5 + this.L.think * 2) { this.tierT = 0; f.transform(); return; } }
    if (!t) { this.hunt(dt); if (f.web > 0) I.dash = true; return this.hop(dt); } const to = _b.copy(t.p).sub(f.p), d = to.length(); to.divideScalar(d); const luna = onMoon(f.p);
    if (G.mode === 'royale' && (this.capT = (this.capT || 0) - dt) <= 0) { this.capT = 3; const c = G.trainers.capsule(f, 1300); if (c && c !== this.tr) { this.tr = c; this.last.copy(c.p); this.search(); } } // a supply drop is worth breaking off for, unless the opponent is close
    if (this.tr && f.G.trainers.useful(f, this.tr) && d > 90 && f.p.distanceTo(this.tr.p) < (this.tr.reach ? 1300 : 60) && f.hurtAt + 2 < G.time) return this.hunt(dt); // finish the lesson first
    if (f.flies && !f.act && (away(t.p) || away(f.p)) && this.voyage(t.p, dt)) { this.t = 0; return; } to.copy(t.p).sub(f.p).divideScalar(d);
    const tb = t.act; if (tb && (tb.n === 'nova' && !tb.go && d < t.novaR(1) || tb.n === 'self' && d < t.selfR) && tb !== this.seen && !f.act) { this.seen = tb; if (R() < this.L.answer) { this.plan = d < 30 && R() < .5 ? 'rush' : 'back'; this.t = 1.6; } }
    const an = ['beam', 'mouth'].find(n => f.kit.s.includes(n)); if (an && isBeam(tb) && !tb.go && tb !== this.seen && d > 22 && f.ki > 25 && !f.act) { this.seen = tb; if (R() < this.L.answer) { this.plan = an; this.t = 2.4; } }
    if (t.bound > .5 && this.plan !== 'rush' && !f.act) { this.plan = 'rush'; this.t = 1.5; } // caught in a ring: go and hit them
    const th = this.threat(d); if (th && th !== this.seen) { this.seen = th; const r = R(); if (th.k === 'ghost' && r < .4 + this.L.dodge) { I.punch = true; return; } if (f.kit.h === 'ward' && !f.act && ready(f, 'ward') && R() < this.L.guard + this.L.dodge) { I.smash = true; return; } if (r < this.L.dodge) { I.move.crossVectors(to, up).multiplyScalar(this.side); I.vanish = true; return; } if (r < this.L.dodge + this.L.guard) this.g = .35 + R() * .5; }
    if (this.g > 0) { this.g -= dt; if (!f.act) { I.guard = true; return; } }
    if (f.mask && f.mask !== this.mk) { this.mk = f.mask; if (R() < .75) { this.plan = 'back'; this.t = 1 + R() * 1.6; } } // scatters along with its own copies
    this.t -= dt; if (this.t <= 0 && (!f.act || TECH[this.plan]?.hold)) this.plan = this.pick(d); if (!f.flies && this.plan === 'rush' && f.kit.l === 'fist' && _a.copy(t.p).sub(f.p).dot(up) > 13) this.plan = f.ki > 20 ? this.fit('blast', d) : 'strafe'; const P = this.plan; // out of reach from the ground: shoot instead
    // steer: tangent toward the target, altitude handled apart so it never dives through the planet
    const el = height(f.p) + R0, tl = height(t.p) + R0, tan = _a.copy(to).addScaledVector(up, -to.dot(up)); if (tan.lengthSq() > 1e-4) tan.normalize(); const side = _c.crossVectors(up, tan).multiplyScalar(this.side); let climb = THREE.MathUtils.clamp((tl + (P === 'rush' && d < 60 ? 0 : this.alt || 0) - el) / 22, -1, 1);
    const top = 60 + f.tier * 15 + G.planet.h0(up.x, up.y, up.z); if (!G.planet.broken && !luna && !away(t.p) && el - R0 > top && (P !== 'rush' || el - R0 > top * 1.8)) climb = -1; if (luna && el - R0 > 50 && (P !== 'rush' || d > 60)) climb = -1; // keep the brawl near things worth breaking
    if (G.planet.solid(_b.copy(f.p).addScaledVector(up, -7)) > 0) climb = Math.max(climb, P === 'rush' && d < 25 ? 0 : .5); if (d > 30 && G.planet.raycast(f.p, _b.copy(t.p).sub(f.p).normalize(), Math.min(d, 60), 4) >= 0) climb = 1;
    if (P === 'rush' && !f.act && f.cd <= 0 && f.kit.s.includes('grab') && ready(f, 'grab') && f.ki > 45 && d < 20 + f.tier * 7 && t.launch <= 0 && !G.clash && R() < (t.guarding ? .5 : .15 + .25 * this.L.smash)) { I.grab = true; I.move.copy(tan); return; } // instead of a blow, more so against a guard
    if (P === 'grab') { I.move.copy(tan).addScaledVector(up, climb); I.dash = d > 14; I.grab = d < 16 + f.tier * 7 && t.launch <= 0; if (!f.act && f.scd.grab > 0) this.t = 0; } // run them down first
    else if (P === 'rush' && f.kit.l === 'zap') { const z = zapRange(f) * .85; I.move.copy(tan).multiplyScalar(d > z * .65 ? 1 : d < 12 ? -.5 : .1).addScaledVector(side, d < z ? .7 : 0).addScaledVector(up, climb); I.dash = d > 45; if (d < z && t.launch <= 0) { if (f.combo === 2 && this.fin && f.kit.h !== 'ward' && d < 34 && G.time - (f.lp || -9) < .45) I.smash = true; else I.punch = true; } }
    else if (P === 'rush') { I.move.copy(tan).multiplyScalar(d > 9 ? 1 : .2).addScaledVector(up, climb); I.dash = d > 40; if (d < 32 + f.tier * 12) { if (f.combo === 2 && this.fin && f.kit.h !== 'ward' && G.time - (f.lp || -9) < .45) { I.sv = R() < .3 + f.tier * .08 ? -1 : R() < .25 ? 1 : 0; I.smash = true; } else I.punch = true; if (t.launch > 0) { if (d > 25 && R() > .02) I.punch = false; if (this.t > .5) this.t = .5; } } }
    else if (P === 'back') { I.move.copy(tan).negate().addScaledVector(side, .5).addScaledVector(up, .3); I.dash = true; }
    else if (P === 'charge') { if (d < 24) this.t = 0; else I.charge = true; }
    else { I.move.copy(side).multiplyScalar(.8).addScaledVector(tan, d > 130 ? .7 : d < 28 ? -.5 : .1).addScaledVector(up, climb * .8); if (TECH[P]) { const a = f.act?.n === P ? f.act : null; I[P] = !TECH[P].hold || this.t > 0; if (P === 'blast') { if (!a) this.bh = R() < .3 ? .3 + R() * .9 : .03; else if (a.wind && (a.t > this.bh || a.top)) I.blast = false; } else if (P === 'self') { if (a && d < f.selfPower(a).r && a.dmg > t.hp + 40) I.self = false; } else if (TECH[P].chg && a && (a.top || a.go || isBeam(a) && isBeam(t.act) && t.act.go && a.t > .45)) { I[P] = false; if (a.top) this.t = 0; } if (P === 'blink') I.move.copy(tan); if (P === 'drain') I.move.copy(tan).multiplyScalar(d > 16 ? .7 : 0).addScaledVector(up, climb); } if (P === 'strafe' && d > 180) I.dash = true; }
    if (f.act?.n === 'guide' && f.act.go) I.guide = !!f.act.s && f.act.s.m.position.distanceTo(t.p) < 9;
    if (f.web > 0 && this.L.think < .6 + R() * .4) { I.dash = true; if (I.move.lengthSq() < .1) I.move.copy(side); }
    if (I.move.lengthSq() > 1) I.move.normalize(); this.hop(dt, d < 30 && to.dot(up) * d > 4);
  }
  hop(dt, reach) { // on foot: jump when walled in, to reach someone just overhead, and now and then to be hard to hit
    const f = this.f; if (f.flies) return; this.stk = f.in.move.lengthSq() > .2 && f.v.length() < 7 && !f.act ? (this.stk || 0) + dt : 0; if (this.stk > .25 || R() < dt * (reach ? 3 : .3)) { f.in.jump = true; this.stk = 0; }
  }
}
