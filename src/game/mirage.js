// After images that act on their own. Every copy rolls its own plan: which way it bolts, how it weaves, whether and when it turns round to lunge at an enemy.
// The blows look real and do nothing. A plan is plain data plus a seed, so online guests fly the same copies from the same numbers.
import * as THREE from 'three';
import { unseen } from './magic.js';
import { sfx } from './audio.js';
import { puppet, HIP } from '../fighter/model.js';
import { TIERS } from './fighter.js';
import { upAt } from '../world/gravity.js';
const V = THREE.Vector3, R = Math.random, _a = new V(), _b = new V(), _c = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), X = new V(1, 0, 0), BLOWS = ['punchR', 'punchL', 'kick'];
const dice = (s, i) => { const x = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); };
const level = (v, u) => v.addScaledVector(u, -v.dot(u));

// n plans for copies standing at `spots`. One of them, nobody knows which, always lunges; any other may as well
export function plans(f, spots, mid, foe) {
  const sure = R() * spots.length | 0, to = foe >= 0 ? f.G.fighters[foe].p.clone().sub(mid).normalize() : null;
  return spots.map((p, i) => {
    const h = p.clone().sub(mid); if (h.length() < 1) h.randomDirection(); level(h, f.up).normalize().applyAxisAngle(f.up, (R() - .5) * 1.4); if (to) h.addScaledVector(to, -.45); level(h, f.up); if (h.lengthSq() < .01) h.copy(f.f); h.normalize();
    return { h, y: .1 + R() * .8, v: .75 + R() * .5, s: R() * 1000 | 0, /* whole: rounding on the way to a guest must not change the dice */ j: 1 + R() * 2.2, w: .2 + R() * .6, at: foe >= 0 && (i === sure || R() < .35) ? .3 + R() * (i === sure ? 1.5 : 3) : 0, foe, n: 1 + (R() * 4 | 0), end: R() < .5 ? 1 : 0 };
  });
}
export function wake(g, b) { Object.assign(g, { b, t: 0, h: b.h.clone(), y: b.y, at: b.at, mode: 'flee', jn: 0, lean: 0, rig: puppet(g.m, g.of.model) }); }

export function stepMirage(G, g, dt) {
  const b = g.b, P = G.planet, T = TIERS[g.tier], u = upAt(g.p, g.up), show = !G.net?.guest; g.t += dt; level(g.h, u).normalize(); // guests get sounds and sparks from the host
  let foe = G.fighters[b.foe]; if (!foe || foe.hp <= 0 || unseen(foe, g.of)) foe = null; let pose = 'fly', sharp = 11; const want = _b;
  if (g.mode === 'flee' && g.at && g.t > g.at) { g.at = 0; if (foe) { g.mode = 'lunge'; g.mt = 0; g.act = { n: 'lunge', hit: false }; if (show) sfx('whoosh', 0, g.p); } }
  if (g.mode !== 'flee' && (!foe || (g.mt += dt) > 3)) away(g, foe);
  if (g.mode === 'flee') {
    const j = Math.floor(g.t * b.j); if (j !== g.jn) { g.jn = j; g.h.applyAxisAngle(u, (dice(b.s, j) - .5) * 1.9); g.y = -.1 + dice(b.s, j + 50) * .95; } // sudden changes of direction
    want.copy(g.h).applyAxisAngle(u, Math.sin(g.t * (3 + b.j) + b.s) * b.w).addScaledVector(u, g.y).normalize().multiplyScalar(THREE.MathUtils.clamp(T.dash * .8, 62, 150) * b.v); g.v.lerp(want, 1 - Math.exp(-5 * dt)); if (g.v.length() > 88) pose = 'dash';
  } else {
    _a.copy(foe.p).sub(g.p); const d = _a.length() || 1; _a.divideScalar(d);
    if (g.mode === 'lunge') { g.v.copy(_a).multiplyScalar(Math.min(Math.max(T.dash * 1.5, 130, foe.v.length() + 70), Math.max(0, d - 2.8) / Math.max(dt, .004))); pose = d < 16 ? 'punchR' : 'dash'; sharp = 24; if (d < 3.6) { g.mode = 'strike'; g.mt = 0; g.k_ = -1; } }
    else {
      g.v.copy(foe.v).addScaledVector(_a, (d - 2.8) * 9); const k = Math.floor(g.mt / .2); pose = BLOWS[Math.max(0, k) % 3]; sharp = 34;
      if (k !== g.k_) { g.k_ = k; if (k >= b.n) { if (!b.end) away(g, foe); else if (show) return g.hurt(); } else { g.act.hit = true; foe.model.uni.uFlash.value = Math.max(foe.model.uni.uFlash.value, .45); if (show) { const at = foe.chest(_c).addScaledVector(_a, -.8).clone(); G.fx.star(at, 3.2, g.of.col, .18); G.fx.spark(at, 8, 34, g.of.pa, .24); sfx(foe.guarding ? 'guard' : 'hit', 0, at); } } }
    }
  }
  const spd = g.v.length(), n = Math.min(12, Math.ceil(spd * dt / 1.6) || 1);
  for (let i = 0; i < n; i++) { g.p.addScaledVector(g.v, dt / n); const s = P.solid(g.p) + HIP; if (s > 0) { g.p.addScaledVector(upAt(g.p, _c), Math.min(s, 4)); g.y = Math.max(g.y, .35); } }
  if (g.mode === 'flee' && G.cities.hit(g.p, 1.5)) { g.y = 1.6; g.v.addScaledVector(u, 160 * dt); }
  // facing: flat out along its path, upright when it trades blows
  if (g.mode === 'strike' && foe) _a.copy(foe.p).sub(g.p); else _a.copy(g.v); const el = Math.asin(THREE.MathUtils.clamp(_a.dot(u) / (_a.length() || 1), -1, 1)); level(_a, u); if (_a.lengthSq() > .02) g.f.lerp(_a.normalize(), 1 - Math.exp(-14 * dt)); level(g.f, u); if (g.f.lengthSq() < .01) g.f.copy(g.h); g.f.normalize();
  const th = pose[0] === 'p' || pose === 'kick' ? -el * .75 : THREE.MathUtils.smoothstep(spd, 24, 70) * (Math.PI / 2 - el) * .94; g.lean += (th - g.lean) * (1 - Math.exp(-10 * dt));
  _c.crossVectors(u, g.f).normalize(); g.q.setFromRotationMatrix(_m.makeBasis(_c, u, _a.crossVectors(_c, u))).multiply(_q.setFromAxisAngle(X, g.lean)); g.m.position.copy(g.p); g.m.quaternion.copy(g.q);
  g.rig.setPose(pose); g.rig.update(dt, G.time + b.s, { sharp });
  if (show && spd > 40 && R() < dt * 16) G.fx.sparks.spawn({ p: g.p.clone(), v: g.v.clone().multiplyScalar(-.15), s: .2, l: .25, c: R() < .5 ? g.of.pa : g.of.pb });
}
function away(g, foe) { g.mode = 'flee'; g.act = null; if (foe) { g.h.copy(g.p).sub(foe.p); level(g.h, g.up); if (g.h.lengthSq() < .01) g.h.copy(g.f).negate(); g.h.normalize().applyAxisAngle(g.up, (dice(g.b.s, 99) - .5) * 2.4); } g.y = .3 + dice(g.b.s, 98) * .7; }
