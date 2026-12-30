// Fighter: flight, body orientation, melee, energy attacks. Driven by an `in` object so an AI can use it later.
import * as THREE from 'three';
import { Model, FORMS, HIP, POSES } from '../fighter/model.js';
import { auraMesh, beamMesh, orbMesh, discMesh, C } from '../fx/effects.js';
import { R0, LAVA_R, CORE_R } from '../world/heightfield.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), YN = new V(0, 1, 0);
// how hard each form hits the world
export const TIERS = [
  { fly: 40, dash: 105, cruise: 330, punch: 0, smash: 5, blast: 4.5, beam: 2.6, drill: 14, reach: 260, disc: 12, orb: [7, 22] },
  { fly: 52, dash: 140, cruise: 420, punch: 4, smash: 13, blast: 9, beam: 5, drill: 34, reach: 420, disc: 26, orb: [12, 48] },
  { fly: 66, dash: 185, cruise: 520, punch: 8, smash: 28, blast: 16, beam: 10, drill: 90, reach: 700, disc: 48, orb: [22, 105] },
  { fly: 82, dash: 235, cruise: 640, punch: 13, smash: 72, blast: 30, beam: 20, drill: 240, reach: 1100, disc: 80, orb: [55, 180] },
  { fly: 100, dash: 300, cruise: 780, punch: 20, smash: 140, blast: 50, beam: 40, drill: 620, reach: 1900, disc: 130, orb: [110, 270] },
];
export const HP = 1000;
const COST = { blast: 2.2, disc: 12, beam: 10, orb: 22 };
export class Fighter {
  constructor(G, skin, team = 0) {
    this.team = team; this.skin = skin; this.pow = this.tough = 1; this.total = this.best = 0; this.hp = this.hpS = HP; this.stun = 0; this.launch = 0; this.inv = 0; this.byTier = 0; this.target = null; this.locked = false; this.hits = 0; this.rage = 0; this.hitT = 0; this.hid = 0;
    this.G = G; this.model = new Model(skin); this.root = this.model.root; G.scene.add(this.root); this.p = new V(); this.v = new V(); this.f = new V(0, 0, 1); this.up = new V(0, 1, 0); this.q = new THREE.Quaternion(); this.tier = 0; this.aim = new V(0, 0, 1);
    this.in = { move: new V(), dash: false, charge: false, guard: false, vanish: false, sv: 0, punch: false, smash: false, blast: false, beam: false, disc: false, orb: false }; this.cd = 0; this.act = null; this.dashT = 0; this.cruise = 0; this.side = 1; this.runT = 0; this.lean = 0; this.combo = 0; this.ki = 100;
    this.aura = auraMesh(); G.scene.add(this.aura); this.auraK = 0; this.beam = beamMesh(); G.scene.add(this.beam); this.orb = orbMesh(); this.orb.visible = false; G.scene.add(this.orb); this.hd = discMesh(); this.hd.visible = false; this.hd.frustumCulled = false; G.scene.add(this.hd); this.setTier(0, true);
  }
  get T() { return TIERS[this.tier]; }
  setTier(i, quiet) {
    this.tier = i; this.model.setForm(i); const a = FORMS[i].aura; this.aura.u.uA.value.set(a[0]); this.aura.u.uB.value.set(a[1]); this.beam.u.uA.value.set(a[0]); this.beam.u.uB.value.set(a[1]); this.orb.material.uniforms.uA.value.set(a[0]); this.orb.material.uniforms.uB.value.set(a[1]); this.col = new THREE.Color(a[1]);
    if (quiet) return; const G = this.G; sfx('form'); this.burst = 1.1; this.model.uni.uFlash.value = 1; G.impact(this.p, .10, 2 + i % 2); this.shk(.5 + i * .12); G.fx.shell(this.p, 26 + i * 16, this.col, .7); G.fx.shell(this.p, 14 + i * 9, C.whi, .5); G.fx.ring(this.p, 30 + i * 18, this.up, this.col, .7); G.fx.spark(this.p, 40, 60 + i * 20, this.col, .5); G.fx.flash(this.p, 60 + i * 25, this.col, .8);
    const g = G.planet.raycast(this.p, _a.copy(this.up).negate(), 14 + i * 9); if (g >= 0) { _a.copy(this.p).addScaledVector(this.up, -g); G.fx.groundRing(_a, 60 + i * 35, 1); G.fx.dust(_a, 8 + i * 4, 14, this.up); G.fx.rubble(_a, this.up, 8, 14 + i * 8, 26 + i * 6); if (i > 1) G.planet.sphere(_a, 5 + i * 5); }
  }
  gain(n) { if (this.hp > 0 && this.tier < 4) this.rage = Math.min(100, this.rage + n); }
  transform(wind) { const G = this.G; if (this.tier > 3 || G.cine || G.clash || G.phase !== 'fight' || !wind && (this.rage < 100 && !this.free || this.stun > 0 || this.hp <= 0)) return false; G.startCine(this, wind); return true; }
  hide() { this.root.visible = this.aura.visible = this.beam.visible = this.orb.visible = this.hd.visible = false; }
  near(k = 90) { return Math.min(1, k / Math.max(1, this.p.distanceTo(this.G.cam.position))); }
  shk(k, soft) { this.G.shake(k * this.near(), soft); }
  stp(t) { if ((this.G.net ? this.G.ear(this) : this.near()) > .7) this.G.stop(t); }
  foe() { // locked target, or whoever is right in front
    if (this.target && this.target.hp > 0 && this.locked) return this.target; let b = null, bd = 26; for (const f of this.G.fighters) { if (f.team === this.team || f.hp <= 0) continue; const d = f.p.distanceTo(this.p); if (d < bd && _c.copy(f.p).sub(this.p).normalize().dot(this.aim) > .5) { b = f; bd = d; } } return b;
  }
  // returns 0 missed, 1 guarded, 2 hit
  hurt(by, dmg, dir, { launch = 0, stun = .3, light = false, at = null, quiet = false } = {}) {
    if (this.hp <= 0 || this.inv > 0) return 0; const G = this.G, m = Math.pow(1.5, by.tier - this.tier); dmg *= m * by.pow * this.tough * [1, 1, .9, .75, .58][this.tier]; if (!quiet && !light && !this.immortal && this.jug >= 10) { this.breakout(by); return 0; } at = (at || this.chest(new V())).clone();
    if (this.guarding && dir.dot(this.f) < .35) {
      this.hp -= dmg * .12; this.ki -= dmg * .11; if (!quiet) { G.fx.ring(at, 4, _b.copy(dir).negate(), C.cya, .22); G.fx.spark(at, 7, 26, C.cya, .22); sfx('guard'); } this.v.addScaledVector(dir, 6 + launch * .18);
      this.gain(dmg * .05); if (this.ki <= 0) { this.ki = 0; this.guarding = false; this.gb = 1; this.stun = 1.1; this.act = null; G.fx.shell(this.p, 14, C.cya, .4); G.fx.star(at, 7, C.cya, .35); this.shk(.5); sfx('boom', .2); } if (this.hp <= 0) this.ko(by, dir); return 1;
    }
    if (!quiet && !light) this.jug = (this.jug || 0) + 1; dmg *= Math.max(.4, 1 - .05 * ((G.time - by.hitT < 1.6 ? by.hits : 0))); this.hp -= dmg; this.gain(dmg * .11); by.gain(dmg * .075); by.hits = G.time - by.hitT < 1.6 ? by.hits + 1 : 1; by.hitT = G.time; by.best = Math.max(by.best, by.hits); by.total += dmg; by.dealt = (by.hits > 1 ? by.dealt : 0) + dmg; if (!quiet || Math.random() < .3) this.model.uni.uFlash.value = Math.max(this.model.uni.uFlash.value, .8); this.byTier = by.tier;
    if (light) { this.lj = G.time - (this.lt || -9) < .7 ? (this.lj || 0) + 1 : 1; this.lt = G.time; } const armour = light && this.lj > 5 || light && (this.act?.n === 'beam' || this.act?.n === 'orb'); if (!armour) { this.act = null; this.stun = Math.max(this.stun, stun); this.guarding = false; }
    if (launch) { this.v.copy(dir).multiplyScalar(launch * Math.min(1.5, Math.sqrt(m))); this.launch = this.stun; this.bore = null; } else if (!armour) this.v.addScaledVector(dir, light ? 3 : 9);
    if (this.hp <= 0) this.ko(by, dir); return 2;
  }
  // long combos end with the victim bursting free
  breakout(by) { const G = this.G; this.jug = 0; this.stun = this.launch = 0; this.act = null; this.inv = .9; this.burst = .45; this.v.set(0, 0, 0); G.fx.shell(this.p, 16, this.col, .45); G.fx.ring(this.p, 13, this.up, C.whi, .35); G.fx.spark(this.p, 26, 55, this.col, .35); sfx('boom', .3); this.shk(.5); if (by.p.distanceTo(this.p) < 14) { by.act = null; by.stun = .45; by.launch = .3; by.byTier = 0; by.v.copy(by.p).sub(this.p).normalize().multiplyScalar(62); } }
  ko(by, dir) { if (this.immortal) { this.hp = 1; return; } if (this.tier < 4 && this.rage >= (this.G.fighters.length > 2 ? 75 : 50)) { this.hp = 1; this.wind = .55; this.inv = 9; return; } // will not stay down while there is another form to reach
    this.hp = 0; this.stun = this.launch = 99; this.act = null; this.guarding = false; this.v.copy(dir).multiplyScalar(110 + by.tier * 50).addScaledVector(this.up, 20); this.G.onKO(this, by); }
  // short teleport. attack: land beside the target
  vanish(attack) {
    const G = this.G, st = this.stun > 0, cost = st ? 28 : 12; if (this.vcd > 0 || this.ki < cost || this.hp <= 0) return false; this.ki -= cost; this.vcd = st ? .8 : .42; const t = this.target && this.target.hp > 0 && (this.locked || attack) ? this.target : null, from = this.p.clone(), d = t ? t.p.distanceTo(this.p) : 1e9; let to;
    const mv = this.in.move, side = _b.copy(mv).addScaledVector(this.aim, -mv.dot(this.aim)); if (t && (attack || d < 34) && (attack || side.lengthSq() < .2 || st)) { _a.copy(t.v.lengthSq() > 900 ? t.v : _c.copy(t.p).sub(this.p)).normalize(); to = t.p.clone().addScaledVector(_a, attack ? 4.5 : 5.5); if (attack) to.addScaledVector(t.v, .05); this.f.copy(_a).negate(); }
    else { _a.copy(mv.lengthSq() > .1 ? mv : this.aim); if (mv.lengthSq() <= .1) _a.negate(); to = this.p.clone().addScaledVector(_a.normalize(), 15 + this.tier * 3); }
    const u = to.clone().normalize(); for (let i = 0; i < 20 && G.planet.solid(to) > -2; i++) to.addScaledVector(u, 2); this.puff(from); this.p.copy(to); this.v.multiplyScalar(.15); this.stun = this.launch = 0; this.act = null; this.inv = .3; this.hid = .07; this.puff(to); sfx('vanish'); return true;
  }
  puff(p) { const G = this.G; for (let i = 0; i < 9; i++) { const q = p.clone().addScaledVector(this.up, (i / 8 - .5) * 4).add(new V().randomDirection().multiplyScalar(.7)); G.fx.sparks.spawn({ p: q, v: _c.crossVectors(this.up, this.aim).multiplyScalar((i % 2 ? 1 : -1) * 34).clone(), s: .2, l: .18, c: this.col }); } G.fx.ring(p, 3.4, this.aim, C.whi, .16); }
  hand(s, o) { return this.model.bonePos(s > 0 ? 'hand_L' : 'hand_R', o); }
  chest(o) { return o.copy(this.p).addScaledVector(this.up, 1.1); }
  start(n, l, d = {}) { this.act = { n, t: 0, l, ...d }; this.f.copy(this.aim); }
  update(dt) {
    const G = this.G, P = G.planet, I = this.in, T = this.T, up = this.up.copy(this.p).normalize(); this.cd -= dt;
    this.stun = Math.max(0, this.stun - dt); this.launch = this.stun > 0 ? Math.max(0, this.launch - dt) : 0; this.inv -= dt; this.vcd = (this.vcd || 0) - dt; this.hid -= dt; this.root.visible = this.hid <= 0; this.hpS += (this.hp - this.hpS) * Math.min(1, dt * 2.5); if (!this.stun) { this.gb = 0; if (this.wasL) { this.inv = Math.max(this.inv, .3); this.wasL = false; } this.jt = (this.jt || 0) + dt; if (this.jt > .8) this.jug = 0; } else { this.jt = 0; if (this.launch > 0) this.wasL = true; }
    if (this.free) this.ki = 100; if (G.phase === 'fight') this.gain(dt * .5); if (this.wind > 0 && (this.wind -= dt) <= 0) { this.wind = 0.01; if (this.transform(true)) { this.wind = 0; return; } } if (this.hp > 0) this.ki = Math.min(100, this.ki + dt * (this.act?.n === 'beam' ? 0 : 4)); if (I.vanish) { I.vanish = false; this.vanish(false); }
    if (this.stun > 0) { this.act = null; for (const k of ['move']) I[k].set(0, 0, 0); I.dash = I.charge = false; } this.guarding = !!I.guard && !this.act && this.stun <= 0 && this.ki > 0; if (this.guarding) { I.charge = I.dash = false; if (this.foe()) this.f.lerp(_a.copy(this.aim), Math.min(1, dt * 12)); }
    this.attacks(dt); const busy = this.act && this.act.root;
    // ---- movement
    const mv = _a.copy(I.move), moving = mv.lengthSq() > .01; if (I.dash && moving && !busy) this.dashT += dt; else this.dashT = 0;
    const cw = this.dashT > .7 ? 1 : 0; const was = this.cruise; this.cruise += (cw - this.cruise) * Math.min(1, dt * (cw ? .9 : 3)); if (cw && !this.cr) { this.cr = true; sfx('fire'); G.fx.shell(this.p, 22, C.whi, .5); G.fx.ring(this.p, 20, _b.copy(mv).normalize(), this.col, .5); this.shk(.35); } if (!cw) this.cr = false;
    let sp = I.dash ? T.dash : T.fly; sp += (T.cruise - T.dash) * this.cruise * (I.dash ? 1 : 0); if (this.grounded && !I.dash) sp = Math.min(sp, 30 + this.tier * 8); if (busy) sp *= this.act.slow ?? .12; if (I.charge) sp *= .15; if (this.guarding) sp *= .4;
    const wish = mv.multiplyScalar(sp); const ac = I.dash ? 5 : moving ? 6.5 : 4.5; if (this.stun > 0) { this.v.multiplyScalar(Math.exp(-(this.launch > 0 ? (this.hp > 0 ? .75 : .3) : 4.5) * dt)); if (this.launch > 0) this.v.addScaledVector(up, -(this.hp > 0 ? 12 : 46) * dt); } else if (!this.act?.rush) this.v.lerp(wish, 1 - Math.exp(-ac * dt)); if (this.kick) { this.v.add(this.kick); this.kick = null; }
    // ---- integrate with collision
    const spd = this.v.length(), n = Math.min(24, Math.ceil(spd * dt / 1.6) || 1); this.grounded = false; const L_ = this.launch > 0, pt = L_ ? this.byTier : this.tier; let hitB = false;
    for (let i = 0; i < n; i++) {
      this.p.addScaledVector(this.v, dt / n); const s = P.solid(this.p) + HIP; if (s > -.35) {
        P.normal(this.p, _b); if (_b.dot(up) > .55) this.grounded = true;
        if (s > 0) { const vn = this.v.dot(_b); const plow = pt >= 2 && (I.dash || L_) && spd > (L_ ? 85 : 120) && (vn < -.22 * spd || this.boring > 0);
          if (plow) { this.boring = .12; if (!this.bore || this.bore.distanceTo(this.p) > 6) { this.bore = this.p.clone(); const r = 4.5 + pt * 3; P.capsule(this.p, _c.copy(this.p).addScaledVector(this.v, .05 + r / spd), r); G.nature(this.p, r + 6); } this.plow(); this.v.multiplyScalar(1 - (L_ ? .013 : .02) * (5 - pt)); this.tun = (this.tun || 0) + spd * dt / n; }
          else { this.p.addScaledVector(_b, Math.min(s, 3)); if (vn < 0) this.v.addScaledVector(_b, -vn); if (vn < (L_ ? -38 : -70) && !this.landed) { if (L_ && this.hp > 0) { this.hp = Math.max(1, this.hp - 18); this.stun += .25; } this.landed = .4; G.fx.dust(this.p, 3.5, 10, up); G.fx.rubble(this.p, up, 3, 10, 22); this.shk(.4); sfx('hit'); const r = (L_ ? 3 : 2) + (L_ ? [0, 13, 34, 72, 130][pt] * (.55 + Math.min(.6, -vn * .0022)) : pt * 4); if (L_) this.v.addScaledVector(_b, -vn * .32); if (r > 5) { P.sphere(_c.copy(this.p).addScaledVector(up, -HIP), r); G.fx.groundRing(this.p, r * 5, .7); if (r > 16) { G.cities.blast(this.p, r * .9, r * 2.2); G.nature(this.p, r * 1.3); G.fx.explode(this.p, r * .55, this.col); this.shk(.5 + r * .004); sfx('boom', r / 90); if (r > 45) G.impact(this.p, .1, 3); } } } }
        } }
      if (!hitB) { const b = G.cities.hit(this.p, .6); if (b) { hitB = true; if (spd > 75) { const s = G.cities.take(b); G.fx.dust(this.p, 7, 8, up); G.fx.rubble(this.p, up, 6, 12, 36); if (pt === 0 && b.H > 50) { s.gen = 1; G.cities.cutPiece(s, s.parts, this.p, _c.copy(up).addScaledVector(this.v, -.4 / spd).normalize(), b); } else G.cities.shatter(Object.assign(s, { gen: 1 }), s.parts, 8, _c.copy(this.p).addScaledVector(this.v, -8 / spd), 26 + pt * 9); this.shk(.45); sfx('boom', .25); this.stp(.05); this.v.multiplyScalar(.93); } else { _c.copy(this.p).sub(b.p); _c.addScaledVector(b.up, -_c.dot(b.up)).normalize(); this.p.addScaledVector(_c, .4); const k = this.v.dot(_c); if (k < 0) this.v.addScaledVector(_c, -k); } } }
    }
    if (this.boring > 0 && this.boring - dt <= 0) { if (this.tun > 22 && P.solid(this.p) < -1) { const d = _c.copy(this.v).normalize().clone(), r = 8 + pt * 3; G.fx.ring(this.p, r * 2.4, d, C.whi, .4); G.fx.dust(this.p, r, 12, d); G.fx.rubble(this.p, d, r * .8, 26, 70); G.fx.fireball(this.p, r * .9, .6); this.shk(.6); sfx('boom', .6); } this.tun = 0; } this.boring = Math.max(0, (this.boring || 0) - dt); this.landed = Math.max(0, (this.landed || 0) - dt); const L = this.p.length(); if (L > R0 + 1500) this.p.multiplyScalar((R0 + 1500) / L); if (L < CORE_R * .2) this.p.setLength(CORE_R * .2);
    this.trails(dt, spd, up);
    // ---- facing + lean
    const aiming = this.act && this.act.aim || (!moving && G.time - (this.lastAtk || -9) < 1); _b.copy(aiming ? this.aim : spd > 6 ? this.v : this.f); const el = Math.asin(THREE.MathUtils.clamp(_b.clone().normalize().dot(up), -1, 1)); _b.addScaledVector(up, -_b.dot(up)); if (_b.lengthSq() > .02) { _b.normalize(); const c = this.f.clone(); this.f.addScaledVector(up, -this.f.dot(up)).normalize().lerp(_b, 1 - Math.exp(-14 * dt)); if (this.f.lengthSq() < .01) this.f.copy(_b); this.f.normalize(); this.bank = THREE.MathUtils.lerp(this.bank || 0, THREE.MathUtils.clamp(c.cross(this.f).dot(up) / Math.max(dt, .004) * -.22, -.9, .9), 1 - Math.exp(-6 * dt)); }
    const fast = THREE.MathUtils.smoothstep(spd, 24, 70); if (L_ && spd > 14) { this.f.copy(this.v).negate().addScaledVector(up, this.v.dot(up)); if (this.f.lengthSq() < .1) this.f.set(up.y, up.z, up.x).cross(up); this.f.normalize(); } let th = this.hp <= 0 && spd < 14 ? -1.5 : L_ && spd > 14 ? -(Math.PI / 2 - Math.asin(THREE.MathUtils.clamp(this.v.dot(up) / spd, -1, 1))) : this.stun > 0 || this.guarding ? 0 : aiming ? -el * .75 : this.grounded && !I.dash ? 0 : fast * (Math.PI / 2 - el) * .94; if (I.charge) th = 0; this.lean += (th - this.lean) * (1 - Math.exp(-10 * dt));
    _c.crossVectors(up, this.f).normalize(); _m.makeBasis(_c, up, _a.crossVectors(_c, up)); _q.setFromRotationMatrix(_m); this.q.copy(_q).multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), this.lean)).multiply(_q.setFromAxisAngle(_a.set(0, 1, 0), (this.bank || 0) * fast)); this.root.position.copy(this.p); this.root.quaternion.copy(this.q); if (I.charge) this.root.position.add(_a.random().subScalar(.5).multiplyScalar(.12));
    // ---- pose
    let pose = 'idle', sharp = 11, run = 0; if (this.hp <= 0 && spd < 14) pose = 'ko'; else if (this.stun > 0) { pose = this.launch > 0 && spd > 14 ? 'tumble' : 'hurt'; sharp = 30; } else if (this.guarding) { pose = 'guard'; sharp = 26; } else if (this.act) { pose = this.act.pose; sharp = this.act.sharp || 26; } else if (I.charge || this.burst > 0) pose = 'charge'; else if (this.grounded && spd > 5 && spd < 75 && !I.dash) { run = 1; this.runT += dt * (7 + spd * .22); } else if (spd > 90) pose = this.cruise > .25 ? 'dash' : 'fly'; else if (spd > 26) pose = 'fly'; else if (this.grounded && G.time - (this.lastAtk || -9) > 3) pose = 'stand';
    this.burst = Math.max(0, (this.burst || 0) - dt); this.model.setPose(pose); this.vis = { pose, sharp, run }; this.model.face(this.stun > 0 ? 'hurt' : this.burst > 0 || I.charge || this.act?.shout ? 'shout' : this.act || this.tier > 0 || spd > 90 || this.target ? 'fierce' : 'calm'); this.model.update(dt, G.time, { sharp, run, runT: this.runT }); this.root.updateMatrixWorld(true); this.model.cloth(dt, up, G.time); this.glow(dt, I.charge);
    if (I.charge) { this.ki = Math.min(100, this.ki + 30 * dt); if (Math.random() < dt * 30) G.fx.spark(_a.copy(this.p).addScaledVector(up, -1.5), 1, 14, this.col, .22, _b.copy(up).multiplyScalar(1.2)); if (this.grounded && Math.random() < dt * 14) { G.fx.dust(_a.copy(this.p).addScaledVector(up, -1.6), 2.2, 1, up); G.fx.rubble(_a, up, 3, 1, 9); } this.shk(.10 + this.tier * .03, true); }
  }
  glow(dt, charge) { // aura
    const ak = this.burst > 0 ? 1.5 : charge ? 1.15 : this.cruise > .2 ? .95 : this.tier > 1 ? .72 : this.act?.aura ? .9 : 0; this.auraK += (ak - this.auraK) * Math.min(1, dt * 9); const A = this.aura; A.visible = this.auraK > .06; A.u.uK.value = this.auraK * (1 + this.tier * .08); const vs = this.v.length(); this.trail = vs > (this.trail ? 16 : 26); // in flight the flames stream out behind, at rest they rise
    _q.copy(this.q); if (this.trail) _q.premultiply(_r.setFromUnitVectors(_a.set(0, 1, 0).applyQuaternion(this.q), _b.copy(this.v).multiplyScalar(-1 / vs))); this.auraK < .1 ? A.quaternion.copy(_q) : A.quaternion.slerp(_q, Math.min(1, dt * 14)); A.position.copy(this.p).addScaledVector(_a.set(0, 1, 0).applyQuaternion(A.quaternion), .3); A.scale.set(1.9, 2.4, 1.9);
  }
  plow() { const G = this.G; if (G.time - (this.pl || 0) < .06) return; this.pl = G.time; G.fx.dust(this.p, 7 + this.tier * 2, 4, this.up); G.fx.rubble(this.p, this.up, 7, 7, 50); this.shk(.3); sfx('boom', .3); G.fx.heat(this.p, 8 + this.tier * 3, .7); }
  trails(dt, spd, up) {
    const G = this.G; if (spd < 60) return; const L = this.p.length(), sea = G.planet.seaLevel(this.p); if (sea && Math.abs(L - sea) < 9 + spd * .012) { this.wk = (this.wk || 0) + dt * spd; if (this.wk > 7 + spd * .02) { this.wk = 0; _a.copy(this.p).setLength(sea); _c.crossVectors(this.v, up).normalize(); const a = _a.clone(); for (const s of [-1, 1]) G.fx.dust(_a.copy(a).addScaledVector(this.v, .11).addScaledVector(_c, s * (2.5 + spd * .008)), 1.8 + spd * .005, 2, up, SPRAY); } }
    else { const g = G.planet.raycast(this.p, _a.copy(up).negate(), 12); if (g > 0) { this.wk = (this.wk || 0) + dt * spd; if (this.wk > 9) { this.wk = 0; _b.copy(this.p).addScaledVector(up, -g).addScaledVector(this.v, .06).addScaledVector(_c.crossVectors(this.v, up).normalize(), (Math.random() - .5) * 9); G.fx.dust(_b, 1.8 + spd * .006, 2, up); if (this.cruise > .5) { G.fx.rubble(_b, up, 3, 2, 20); if (this.tier > 2) G.planet.sphere(_b, 3 + this.tier * 1.4, 0); } } } }
  }
  strike(big, c) {
    const G = this.G, t = this.foe(); if (!t || t.p.distanceTo(this.p) > (big ? 6.5 : 5.6)) return false; const at = this.chest(new V()).lerp(t.chest(new V()), .62), fin = big || c === 3, sv = this.in.sv, dir = _c.copy(t.p).sub(this.p).normalize().clone(); if (fin && sv) dir.multiplyScalar(.45).addScaledVector(this.up, sv).normalize(); if (fin && !sv) dir.addScaledVector(this.up, this.p.length() - R0 > (this.tier > 2 ? 16 : 70) ? this.p.length() - R0 > 130 ? -2.5 : -.7 : .14).normalize(); // high-altitude fights get knocked back down to earth
    if (!G.clash && !G.dummy && t.act && (t.act.n === 'punch' || t.act.n === 'smash') && !t.act.hit && t.act.t < .3 && t.stun <= 0 && t.f.dot(dir) < -.2 && G.time - (G.clashT ?? -9) > 7) { G.startClash(this, t, 'fist'); return true; }
    if (fin && !sv && this.tier > 1 && this.p.length() - R0 < (this.tier > 2 ? 16 : 80)) { let bd = 260, q = null; const h = _a.copy(dir).addScaledVector(this.up, -dir.dot(this.up)).normalize().clone(); for (const y of [0, .3, -.3, .6, -.6]) { const o = h.clone().applyAxisAngle(this.up, y).addScaledVector(this.up, -.05).normalize(), l = G.planet.raycast(t.p, o, bd, 5); if (l > 14 && l < bd) { bd = l; q = o; } } if (q) dir.copy(q); } // send them through the nearest mountain
    const res = t.hurt(this, big ? 62 : fin ? 30 : 13, dir, { launch: big ? 135 + this.tier * 62 : fin ? 72 + this.tier * 34 : 0, stun: big ? 1.25 : fin ? .85 : .42, at }); if (!res) { sfx('whoosh'); return true; } if (res === 1) { this.stp(.04); this.shk(.15); return true; }
    G.fx.star(at, big ? 8 : fin ? 5.4 : 2.3 + Math.random() * .8, fin ? this.col : C.ora, big ? .34 : .2); G.fx.spark(at, fin ? 22 : 9, fin ? 70 : 38, C.yel, .3, _b.copy(dir)); sfx('hit'); if (!fin) { t.v.copy(this.v).multiplyScalar(.5).addScaledVector(dir, 11); this.shk(.2); this.stp(.05); return true; }
    G.fx.ring(at, 9 + this.tier * 4, dir, C.whi, .32); G.fx.shell(at, 8 + this.tier * 6, this.col, .4); if (this.tier > 1) this.quake(at, (big ? 1 : .6) * [0, 0, 20, 48, 95][this.tier]); sfx('boom', big ? .35 + this.tier * .12 : .15); this.shk(big ? .75 : .4); if (big || this.tier > 2) G.impact(at, big ? .16 : .09, 1 + (Math.random() * 3 | 0)); else this.stp(.1);
    if (big && this.tier > 0) { const g = G.planet.raycast(this.p, _a.copy(this.up).negate(), 12 + this.tier * 10); if (g >= 0) { _a.copy(this.p).addScaledVector(this.up, -g); G.fx.groundRing(_a, 40 + this.tier * 40, .8); G.fx.dust(_a, 6 + this.tier * 3, 10, this.up); } } return true;
  }
  // top-form blows hit so hard the ground below caves in
  quake(at, r) { const G = this.G, u = at.clone().normalize(), g = G.planet.raycast(at, _a.copy(u).negate(), 60 + this.tier * 40, 5); if (g < 0) return; const q = at.clone().addScaledVector(u, -g); r *= 1 - .5 * g / (60 + this.tier * 40); G.planet.sphere(q, r); G.cities.blast(q, r * .8, r * 2); G.nature(q, r * 1.3); G.fx.groundRing(q, r * 5, .9); G.fx.dust(q, r * .7, 9, u); G.fx.rubble(q, u, r * .5, 16, 40 + r * .5); G.fx.heat(q, r); }
  melee(r, big) {
    const G = this.G, up = this.up, h = this.chest(_a).addScaledVector(this.aim, 3.2).clone(); sfx('whoosh'); let hit = false; const b = G.cities.hit(h, 1.6); if (b) { hit = true; const s = G.cities.take(b); s.gen = 1; if (big || this.tier > 1 || b.H < 16) G.cities.shatter(s, s.parts, 8, _b.copy(h).addScaledVector(this.aim, -7), 24 + r * .8); else G.cities.cutPiece(s, s.parts, h, _b.copy(up).addScaledVector(this.aim, -.35).normalize(), b); G.fx.dust(h, 6, 9, up); G.fx.rubble(h, up, 5, 16, 34); }
    const t = G.planet.raycast(this.chest(_b), this.aim, 6 + (big ? r * .2 : 0)); if (t >= 0) { hit = true; const q = this.chest(new V()).addScaledVector(this.aim, t); if (r > 0) { G.planet.sphere(q, Math.max(3.2, r)); G.cities.wake(q, r + 5); if (big) { G.cities.blast(q, r * .9, r * 2.2); G.nature(q, r * 1.15); G.fx.groundRing(q, r * 5, .8); G.fx.shell(q, r * 3, this.col, .5); } } G.fx.dust(q, 2.2 + r * .5, 8, up); G.fx.rubble(q, up, 2 + r * .4, 8 + r * .5, 20 + r); }
    if (hit) { G.fx.spark(h, 14, 45, C.yel, .35); G.fx.ring(h, 5 + r * .5, this.aim, C.whi, .25); this.shk(big ? .55 + r * .006 : .28); sfx('hit'); if (big) { sfx('boom', r / 80); if (r > 12) G.impact(h, .12, 1); else this.stp(.07); } else this.stp(.045); }
  }
  attacks(dt) {
    const G = this.G, I = this.in, T = this.T, a = this.act; if (a) a.t += dt;
    if (a) switch (a.n) {
      case 'punch': case 'smash': if (!a.hit) { const t = this.foe(), d = t ? t.p.distanceTo(this.p) : 0; a.rush = false; if (t && d > 3.6 && d < a.rg && a.lt < .42) { a.lt += dt; a.t = Math.min(a.t, a.n === 'smash' ? .24 : .05); a.rush = true; _c.copy(t.p).sub(this.p).normalize(); this.aim.copy(_c); this.f.lerp(_c, .5); this.v.copy(_c).multiplyScalar(Math.min(Math.max(T.dash * 1.7, t.v.length() + 70), (d - 3) / Math.max(dt, .004))); break; } if (t && d <= 3.6) this.v.lerp(t.v, .6); }
      if (a.n === 'smash') { if (a.t > .26 && !a.hit) { a.hit = true; a.pose = 'smash'; a.sharp = 40; if (!this.strike(true)) { this.kick = _c.copy(this.aim).multiplyScalar(34).clone(); this.melee(T.smash, true); } } break; }
      if (!a.hit && a.t > .06) { a.hit = true; if (!this.strike(false, a.c)) { this.kick = _c.copy(this.aim).multiplyScalar(16).clone(); this.melee(T.punch, false); } } break;
      case 'blast': if (!a.hit && a.t > .05) { a.hit = true; this.hand(this.side, _a); G.shoot('blast', this, _a, this.dir(_a), T.blast); sfx('blast'); G.fx.spark(_a, 5, 20, this.col, .25); } break;
      case 'disc': { this.hand(-1, _a); _a.addScaledVector(this.up, .9); this.hd.visible = !a.hit; this.hd.position.copy(_a); this.hd.quaternion.setFromUnitVectors(YN, this.up); this.hd.scale.setScalar(Math.min(1, a.t * 3.5) * (1.6 + this.tier * .4)); if (a.t > .38 && !a.hit) { a.hit = true; a.pose = 'discThrow'; a.sharp = 34; G.shoot('disc', this, _a, this.dir(_a), T.disc); sfx('slice'); } break; }
      case 'orb': {
        if (!a.go) { a.k = Math.min(1, a.t / 2.6); const r = this.orbR(a.k); this.orb.visible = true; this.orb.scale.setScalar(r); this.orb.position.copy(this.p).addScaledVector(this.up, 3.6 + r * 1.05); this.shk(.08 + a.k * .22, true); if (Math.random() < dt * 40) { const d = new V().randomDirection(), p = this.orb.position.clone().addScaledVector(d, r * 3); G.fx.sparks.spawn({ p, v: d.multiplyScalar(-r * 7), s: .15 + r * .04, l: .32, c: this.col }); } G.fx.flash(this.orb.position, r * 8 + 12, this.col, .1, .5); if ((!I.orb && a.t > .25) || a.t > 6) { a.go = true; a.pose = 'orbThrow'; a.t = 0; a.l = .4; a.shout = true; this.orb.visible = false; const q = this.orb.position.clone(); G.shoot('orb', this, q, this.dir(q), THREE.MathUtils.lerp(T.orb[0], T.orb[1], a.k ** 1.35), r); sfx('fire'); } } break;
      }
      case 'beam': {
        if (!a.go) { this.hand(1, _a).add(this.hand(-1, _b)).multiplyScalar(.5); if (Math.random() < dt * 60) G.fx.spark(this.hand(-1, _b), 1, 8, this.col, .3); this.orb.visible = true; this.orb.position.copy(this.hand(-1, _b)); this.orb.scale.setScalar(.25 + a.t * .9); if (a.t > .42) { a.go = true; a.pose = 'beamFire'; a.shout = true; a.len = 2; this.orb.visible = false; sfx('fire'); this.shk(.5); G.fx.ring(_a, 8 + T.beam * 2, this.aim, C.whi, .4); this.kick = _c.copy(this.aim).multiplyScalar(-14).clone(); } }
        else if (G.clash?.has(this)) break; else { this.hand(1, _a).add(this.hand(-1, _b)).multiplyScalar(.5); this.ki -= 17 * dt; G.beam(this, a, _a.clone(), this.dir(_a), dt); if ((!I.beam && a.t > .75) || this.ki <= 0) { this.act = null; this.beam.visible = false; } } break;
      }
    }
    if (this.act && !['orb', 'beam'].includes(this.act.n) && this.act.t > this.act.l) this.act = null; if (this.act?.n === 'orb' && this.act.go && this.act.t > this.act.l) this.act = null; if (this.act?.n !== 'beam') this.beam.visible = false; if (this.act?.n !== 'disc') this.hd.visible = false; if (!this.act) this.orb.visible = false; else this.lastAtk = G.time;
    if (this.act || this.cd > 0 || I.charge || this.guarding || this.stun > 0 || this.hp <= 0) return; const can = k => { if (this.ki < COST[k]) { this.dry = G.time; return false; } this.ki -= COST[k]; return true; }, rg = 34 + this.tier * 14; const tg = this.foe(), td = tg ? tg.p.distanceTo(this.p) : 0; if ((I.punch || I.smash) && tg && tg.launch > 0 && td > 9 && td < 190 + this.tier * 60 && this.ki > 20 && !(this.vcd > 0)) this.vanish(true); // chase a launched foe
    if (I.punch) { const c = this.combo = (G.time - (this.lp || -9) < .5 ? this.combo + 1 : 0) % 4; this.lp = G.time; this.start('punch', c === 3 ? .30 : .19, { pose: ['punchR', 'punchL', 'punchR', 'kick'][c], sharp: 38, aim: true, slow: .8, root: true, c, rg, lt: 0 }); }
    else if (I.smash) this.start('smash', .55, { pose: 'smashUp', sharp: 24, aim: true, root: true, slow: .5, rg, lt: 0 }); else if (I.beam && can('beam')) this.start('beam', 9, { pose: 'beamCharge', sharp: 14, aim: true, root: true, aura: true }); else if (I.orb && can('orb')) this.start('orb', 9, { pose: 'orbCharge', sharp: 10, aim: true, root: true, aura: true, slow: .3 }); else if (I.disc && can('disc')) this.start('disc', .65, { pose: 'discCharge', sharp: 16, aim: true, root: true, slow: .4 });
    else if (I.blast && can('blast')) { this.side *= -1; this.start('blast', .13, { pose: this.side > 0 ? 'blastL' : 'blastR', sharp: 34, aim: true }); }
  }
  orbR(k) { return THREE.MathUtils.lerp(.8, 2.2 + this.T.orb[1] * .085, k); }
  dir(from) { return this.G.aimPoint(this, _c).sub(from).normalize().clone(); }
}
const SPRAY = new THREE.Color(.90, .98, 1);
