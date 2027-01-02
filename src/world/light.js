// The light of the scene: time of day, three sizes of sun shadow, and coloured lights that follow beams, spheres, auras and explosions.
import * as THREE from 'three';
import { U, LAMPS } from './toon.js';
import { moon, sun, upAt } from './gravity.js';
const V = THREE.Vector3, _t = new V(), _x = new V(), _y = new V(), _p = new V(), lerp = THREE.MathUtils.lerp;
// key: sunlight, amb: tint of everything in shade, flat: tint of things drawn without shading, glow: haze around the sun, sky: horizon, low, middle, top
// el: height of the sun (sine), k: strength of the sun, night: stars and lit windows
const P = (key, amb, flat, glow, sky, el, k, night) => ({ key, amb, flat, glow, sky: sky.flat(), el: [el], k: [k], night: [night] });
const DAY = P([1.03, 1, .94], [1, 1, 1], [1, 1, 1], [1, .91, .76], [[.99, .93, .82], [.66, .88, .98], [.36, .70, .96], [.16, .45, .88]], .69, 1, 0);
const GOLD = P([1.12, .80, .52], [.94, .80, .92], [1, .84, .70], [1, .70, .38], [[1, .82, .48], [.99, .72, .52], [.60, .56, .80], [.24, .34, .72]], .27, 1, .12);
const DUSK = P([.95, .55, .45], [.72, .62, .84], [.70, .55, .68], [1, .50, .36], [[1, .56, .36], [.82, .42, .50], [.34, .26, .58], [.11, .13, .40]], .10, 0, .7);
const NIGHT = P([.50, .64, 1], [.42, .50, .74], [.30, .37, .62], [.36, .48, .80], [[.24, .34, .58], [.13, .22, .47], [.06, .11, .32], [.03, .05, .19]], .62, 1, 1);
const DAWN = P([1.08, .78, .66], [.88, .78, .95], [.96, .80, .80], [1, .66, .56], [[1, .78, .62], [.96, .68, .68], [.52, .56, .84], [.22, .36, .76]], .27, 1, .15);
const KEYS = [[0, DAY], [.36, DAY], [.48, GOLD], [.56, DUSK], [.63, NIGHT], [.86, NIGHT], [.92, DUSK], [.96, DAWN], [1, DAY]], F = Object.keys(DAY);
export const CYCLE = 420, TIMES = ['Moving', 'Day', 'Golden hour', 'Night'], FIXED = [0, .15, .48, .74]; // a full day lasts seven minutes
const LAVA = new THREE.Color(1, .42, .14), now = P([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], 0, 0, 0);
export class Light {
  constructor(scene) {
    this.t = .10; this.n = 0; this.all = false; /* two cameras: every shadow is redrawn for each */ this.moon = false; this.S = new V(0, 1, 0); this.list = [];
    // sharp around the fighters, medium for the neighbourhood, wide for the landscape. The wider ones refresh less often
    this.sh = [[38, .06, -.00006, 1], [135, .3, -.00016, 2], [520, 1.3, -.0006, 5]].map(([r, nb, b, every]) => { const l = new THREE.DirectionalLight(0xffffff, 1), s = l.shadow; l.castShadow = true; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 1700 }); s.normalBias = nb; s.bias = b; s.radius = r < 50 ? 1.6 : 1; s.autoUpdate = false; s.needsUpdate = true; scene.add(l, l.target); return { l, r, every }; });
  }
  quality(n) { for (const { l } of this.sh) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; l.shadow.needsUpdate = true; } }
  update(dt, up, eye, look, { mode = 0, deep = 0 } = {}) {
    if (mode) this.t = FIXED[mode]; else this.t = (this.t + dt / CYCLE) % 1;
    let i = 0; while (KEYS[i + 1][0] < this.t) i++; const [a, A] = KEYS[i], [b, B] = KEYS[i + 1], q = (this.t - a) / (b - a), k = q * q * (3 - 2 * q), sp = U.uSpace.value; // no night in space. Caves only lift the shade: the sky seen from a crater stays what it is
    for (const f of F) for (let j = 0; j < now[f].length; j++) now[f][j] = lerp(lerp(A[f][j], B[f][j], k), DAY[f][j], f === 'amb' ? Math.max(sp, deep) : sp);
    U.uKey.value.fromArray(now.key).multiplyScalar(now.k[0]); U.uAmb.value.fromArray(now.amb).multiplyScalar(1 + deep * .22); U.uFlat.value.fromArray(now.flat); U.uGlowC.value.fromArray(now.glow); for (let j = 0; j < 4; j++) U.uSk.value[j].fromArray(now.sky, j * 3); U.uNight.value = now.night[0]; U.uKeyK.value = now.k[0];
    const S = this.S, night = this.t > .56 && this.t < .92; if (night !== this.moon) { this.moon = night; const c = S.dot(up); S.addScaledVector(up, -2 * c).negate(); if (night && _t.copy(moon.c).sub(eye).normalize().dot(up) > .15) S.copy(_t); } // the sun has set: moonlight from now on, from the moon itself where it is up
    if (sp < 1) {
    const c = S.dot(up), lo = Math.max(.08, now.el[0] - .13), hi = Math.min(.9, now.el[0] + .13); // it trails you around the globe
    if (c < lo || c > hi) { _t.copy(S).addScaledVector(up, -c); if (_t.lengthSq() < 1e-4) _t.set(1, .3, .2).cross(up); _t.normalize(); const e = c < lo ? lo : hi; S.copy(up).multiplyScalar(e).addScaledVector(_t, Math.sqrt(1 - e * e)).normalize(); }
    }
    this.aim(S, _t.copy(sun.c).sub(eye).normalize(), sp); const L = U.uSun.value; // up in space the light comes from where the sun really is
    this.n++; _x.set(0, 1, 0).cross(L).normalize(); _y.crossVectors(L, _x);
    for (const { l, r, every } of this.sh) { if (this.n % (this.low ? every * 4 : every) && this.n > 9 && (!this.all || this.low)) continue; const px = 2 * r / l.shadow.mapSize.x; _p.copy(eye).addScaledVector(look, r * .62); _p.addScaledVector(_x, Math.round(_p.dot(_x) / px) * px - _p.dot(_x)).addScaledVector(_y, Math.round(_p.dot(_y) / px) * px - _p.dot(_y)); l.target.position.copy(_p); l.position.copy(_p).addScaledVector(L, 760); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true; }
  }
  aim(a, b, k) { const w = a.angleTo(b), o = U.uSun.value; if (w > 3.1 || w < 1e-4) return o.copy(k < .5 ? a : b); return o.copy(a).multiplyScalar(Math.sin((1 - k) * w)).addScaledVector(b, Math.sin(k * w)).normalize(); }
  // p: one end, q: other end (or none), r: reach, c: colour, k: strength
  add(p, r, c, k, q) { if (k > .02 && r > .1) this.list.push({ p, q: q || p, r, c, k }); }
  // everything that shines right now. The eight that matter most on screen are sent to the shaders
  gather(G, cam) {
    const L = this.list, t = U.uTime.value; L.length = 0; const boost = 1 + U.uNight.value * .35;
    for (const f of G.fighters) {
      if (f.auraK > .06 && f.root.visible && !(f.veil > 0) && !G.ghosts.some(g => g.of === f)) this.add(f.p, 13 + f.tier * 5 + f.auraK * 9, f.col, Math.min(1, f.auraK) * (.72 + .10 * Math.sin(t * 23 + f.slot * 2)));
      const b = f.beam; if (b.vis.visible) { const w = b.u.uW.value, o = b.vis.position; this.add(o.clone(), 26 + w * 10, f.col, b.u.uK.value * (.95 + .08 * Math.sin(t * 40)), o.clone().addScaledVector(b.u.uAxis.value, b.u.uLen.value)); }
      if (f.orb.visible) this.add(f.orb.position, 12 + f.orb.scale.x * 8, f.col, .95); if (f.hd.visible) this.add(f.hd.position, 14, f.pa, .6);
    }
    for (const o of G.shots) this.add(o.m.position, o.k === 'orb' ? 16 + o.s * 9 : o.k === 'disc' ? 20 + o.s * 3 : 14 + o.s * 5, o.own.col, o.k === 'orb' ? 1 : .8);
    for (const m of G.fx.cols) if (m.vis.visible) this.add(m.vis.position, 22 + m.u.uW.value * 9, m.u.uB.value, m.u.uK.value, m.vis.position.clone().addScaledVector(m.u.uAxis.value, m.u.uLen.value));
    for (const f of G.fx.fl) if (f.p && f.t < f.l) this.add(f.p, f.r, f.c, Math.min(1, (1 - f.t / f.l) * 1.8) * f.k);
    for (const h of G.fx.hot) if (h.h > .15) this.add(h.p.clone().addScaledVector(upAt(h.p, _t), h.r * .25), h.r * 2.4 + 6, LAVA, Math.min(1, h.h) * .62); // glowing craters
    for (const l of L) { _p.copy(cam.position).sub(l.p); const D = _t.copy(l.q).sub(l.p), n = D.lengthSq(), h = n ? THREE.MathUtils.clamp(_p.dot(D) / n, 0, 1) : 0; l.w = l.k * l.r / (l.r * .5 + _p.addScaledVector(D, -h).length()); }
    L.sort((a, b) => b.w - a.w); const n = U.uLN.value = Math.min(LAMPS, L.length); for (let i = 0; i < n; i++) { const l = L[i]; U.uLA.value[i].set(l.p.x, l.p.y, l.p.z, l.r); U.uLB.value[i].set(l.q.x, l.q.y, l.q.z, l.k * boost); U.uLC.value[i].copy(l.c); }
  }
}
