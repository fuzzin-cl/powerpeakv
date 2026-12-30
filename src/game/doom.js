// The planet's own reaction: fissures and eruptions as it weakens, then the break-up.
import * as THREE from 'three';
import { fx as fxMat } from '../world/toon.js';
import { C } from '../fx/effects.js';
import { R0 } from '../world/heightfield.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _c = new V(), ORA = new THREE.Color(1, .5, .2);
const STAGE = [[.8, 'THE CRUST IS SPLITTING'], [.6, 'THE SEAS ARE DRAINING'], [.4, 'THE MANTLE IS BLEEDING'], [.2, 'THE CORE IS FAILING']];
export class Doom {
  constructor(G) { this.G = G; this.sm = this.mkShaft(); this.stage = 0; this.rifts = []; this.et = 2; this.state = ''; this.t = 0; }
  mkShaft() { return fxMat({ side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, fpars: 'uniform float uK;', frag: 'float n=texture2D(uNoise,vec2(vU.x*3.,vU.y*.4-uTime*.9)).g; float a=pow(1.-fr,1.5)*(1.-vU.y)*smoothstep(0.,.12,vU.y); o=vec4(mix(vec3(1.,.55,.25),vec3(1.,.97,.75),step(.55,a+n*.3)),step(.12,a+n*.12)*a*uK*1.3);' }); }
  update(dt) {
    const G = this.G, P = G.planet, h = P.health;
    if (!this.state) {
      while (this.stage < 4 && h < STAGE[this.stage][0]) { if (G.phase === 'fight') G.banner(STAGE[this.stage][1], 'PLANET ' + Math.round(h * 100) + '%', 1500, '#ff7a3c'); this.stage++; this.rift(this.stage); }
      for (let i = this.rifts.length - 1; i >= 0; i--) this.walk(this.rifts[i], dt) && this.rifts.splice(i, 1);
      if (h < .8) { this.et -= dt; if (this.et < 0) { this.et = (.5 + Math.random()) * (.6 + h * 3.5); this.erupt(); } }
      if (h <= 0 && G.phase !== 'ready') this.begin();
    } else if (this.state === 'crack') {
      this.t += dt; G.shake(.25 + Math.min(.4, this.t * .1), true); this.et -= dt; if (this.et < 0) { this.et = .22; this.erupt(); } this.shaft(Math.min(1, this.t / 4) * .5);
      if (this.t > 3 && this.ready && !G.net?.waiting && !G.clash && !G.cine) this.startCut(G.me.up.clone());
    }
  }
  mirror(dt) { if (this.state === 'crack') { this.t += dt; this.shaft(Math.min(1, this.t / 4) * .5); } } // guests only grow the light shafts, the host decides the rest
  startCut(u) { const G = this.G; G.net?.rec('cutaway', [u]); this.state = 'cut'; this.t = 0; this.n = 0; document.body.classList.add('cine'); this.view = u.clone().applyAxisAngle(_a.set(u.y, u.z, u.x).cross(u).normalize(), .75); this.vup = _a.clone().cross(this.view).normalize(); G.shots.forEach(s => s.t = 99); G.say('', '');
  }
  // fissure: a trench that races along the surface past the fighters
  rift(n) { const G = this.G, u = G.me.p.clone().normalize(), s = new V().randomDirection().cross(u).normalize(); this.rifts.push({ p: u.addScaledVector(s, -.32 - n * .06).normalize(), ax: u.clone().cross(s).normalize(), n, i: 0, l: 9 + n * 4, t: 0, last: null }); G.shake(1); sfx('quake'); }
  walk(r, dt) {
    const G = this.G; r.t -= dt; if (r.t > 0) return false; r.t = .13; r.p.applyAxisAngle(r.ax, .055).normalize(); const jag = _a.copy(r.ax).multiplyScalar((Math.random() - .5) * .05).add(r.p).normalize(), g = G.planet.raycast(_b.copy(jag).multiplyScalar(R0 + 220), _c.copy(jag).negate(), 420), q = jag.clone().multiplyScalar(g < 0 ? R0 - 40 : R0 + 220 - g), R = 18 + r.n * 13;
    if (r.last) { G.planet.capsule(r.last.clone().addScaledVector(jag, -R * .5), q.clone().addScaledVector(jag, -R * .5), R); G.cities.blast(q, R, R * 2.4); G.nature(q, R * 1.7); G.fx.heat(q, R * 1.6); G.fx.dust(q, R * .8, 6, jag); G.fx.rubble(q, jag, R * .6, 12, 45); G.fx.spark(q, 10, 60, C.yel, 1.1, _b.copy(jag)); G.shake(.45 * Math.min(1, 200 / q.distanceTo(G.cam.position))); sfx('boom', .4, q); } r.last = q; return ++r.i > r.l;
  }
  erupt() { // lava geyser somewhere in view
    const G = this.G, d = _a.copy(G.cs.look).multiplyScalar(120 + Math.random() * 420).add(_b.randomDirection().multiplyScalar(170)).add(G.me.p).normalize().clone(), g = G.planet.raycast(_b.copy(d).multiplyScalar(R0 + 240), _c.copy(d).negate(), 600); if (g < 0) return; const p = d.clone().multiplyScalar(R0 + 240 - g), r = (7 + Math.random() * 12) * (1 + (1 - G.planet.health) * 1.6); if (p.distanceTo(G.me.p) < 45) return;
    for (let i = 0; i < 4; i++) G.fx.fireball(p.clone().addScaledVector(d, i * r * 1.2), r * (1 - i * .16), .7 + i * .22); G.fx.rubble(p, d, r * .7, 14, 70); G.fx.spark(p, 26, 55, ORA, 1.3, _b.copy(d).multiplyScalar(1.6)); G.fx.heat(p, r * 1.8); G.fx.dust(p, r, 5, d); G.fx.groundRing(p, r * 5, .8); G.planet.sphere(p, r); G.cities.blast(p, r, r * 2); G.nature(p, r * 1.5); G.shake(.3 * Math.min(1, 150 / p.distanceTo(G.cam.position))); sfx('boom', .35, p);
  }
  begin(at = this.G.me.p.clone()) { // fight goes on while the workers cut the globe along its fracture planes
    const G = this.G, net = G.net; net?.rec('crack', [at]); if (net) net.depth++; this.state = 'crack'; this.t = 0; this.ready = false; this.rifts.length = 0; G.banner('THE PLANET IS BREAKING', '', 2400, '#ff4f7d'); sfx('quake'); G.shake(1.3); G.planet.crack(at).then(() => { this.ready = true; if (net?.guest) net.toHost({ c: 1 }); });
    const g = new THREE.CylinderGeometry(1, .28, 1, 14, 1, true); g.translate(0, .5, 0); const S = G.planet.seeds, m = this.sm; this.shafts = new THREE.Group();
    for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { if (S[i].distanceTo(S[j]) > 760) continue; const d = S[i].clone().add(S[j]).normalize(), o = new THREE.Mesh(g, m); o.position.copy(d).multiplyScalar(340); o.quaternion.setFromUnitVectors(_a.set(0, 1, 0), d); o.frustumCulled = false; o.renderOrder = 7; o.len = 1500 + Math.random() * 900; o.w = 50 + Math.random() * 70; this.shafts.add(o); } G.scene.add(this.shafts); if (net) net.depth--;
  }
  shaft(k) { this.sm.uniforms.uK.value = Math.min(1, k * 1.4); for (const o of this.shafts.children) o.scale.set(o.w * k, o.len * Math.min(1, k * 1.6), o.w * k); this.shafts.visible = k > .01; }
  // the cutaway. dt is unfrozen time. returns true when it is over
  cut(dt) {
    const G = this.G, t = this.t += dt; if (t < 1.5) { this.shaft(.5 + t * .5); G.shake(.2, true); G.fx.flash(_a.set(0, 0, 0), 1500, ORA, .2, .4 + .3 * Math.sin(t * 30)); }
    const n = t < 1.5 ? 0 : t < 1.62 ? 1 : t < 1.74 ? 2 : t < 1.86 ? 3 : t < 1.98 ? 4 : 5; if (n !== this.n) { this.n = n; if (n > 0 && n < 5) { G.still(n, .14); if (n === 1) sfx('ko'); else sfx('impact'); } if (n === 5) this.burst(); }
    if (n === 5) { this.flash = Math.max(0, 1 - (t - 1.98) / .7); this.shaft(Math.max(0, 1 - (t - 1.98) / 1.4)); } G.post.u.uFlash.value = n === 5 ? this.flash : 0; if (t < 7) return false;
    G.post.u.uFlash.value = 0; G.scene.remove(this.shafts); this.state = 'done'; document.body.classList.remove('cine'); if (!G.net?.guest) for (const f of G.fighters) { const u = f.p.clone().normalize(); if (f.p.length() < R0 * .55) f.p.setLength(R0 * .55); for (let i = 0; i < 400 && G.planet.solid(f.p) > -7.5; i++) f.p.addScaledVector(u, 5); f.v.set(0, 0, 0); f.model.scarf = null; if (f.stun < 90) f.stun = f.launch = 0; f.act = null; }
    if (G.phase === 'fight') G.say('NO GROUND LEFT', 'finish it among the pieces', 1800); else G.verdict?.(); return true;
  }
  burst() { const G = this.G, o = _a.set(0, 0, 0).clone(); G.wipe(); G.planet.split(); sfx('nova', 1); G.shake(1.4); G.fx.shell(o, 3600, C.ora, 2.6); G.fx.shell(o, 2500, C.mag, 1.7); G.fx.ring(o, 3900, this.vup.clone().lerp(this.view, .35).normalize(), C.whi, 2.8); G.fx.fireball(o, 760, 2.8); for (let i = 0; i < 9; i++) G.fx.fireball(new V().randomDirection().multiplyScalar(760), 170 + Math.random() * 200, 1.2 + Math.random() * 1.6);
    for (let i = 0; i < 260; i++) { const d = new V().randomDirection(); G.fx.rocks.spawn({ p: d.clone().multiplyScalar(700 + Math.random() * 350), v: d.multiplyScalar(180 + Math.random() * 520), s: 6 + Math.random() * 26, q: new THREE.Quaternion().random(), a: new V().randomDirection(), w: Math.random() * 4, l: 5 + Math.random() * 3, c: new THREE.Color().setHSL(.02 + Math.random() * .08, .4, .35 + Math.random() * .3) }); } G.fx.spark(o, 200, 1400, C.yel, 9); }
  camera(cam, cs) { const t = this.t, d = t < 1.98 ? 3500 - t * 420 : 2900 + (1 - Math.exp(-(t - 1.98) * .9)) * 900; cam.position.copy(this.view).applyAxisAngle(this.vup, t * .035).multiplyScalar(d); const s = cs.shake * 22, T = performance.now() * .05; cam.position.addScaledVector(this.vup, Math.sin(T * 1.7) * s); cam.up.copy(this.vup); cam.lookAt(0, 0, 0); cam.fov = 48; }
}
