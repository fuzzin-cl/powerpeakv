// The start of a battle royale: everybody comes in from space together, each in a ball just big enough for one, and chooses where to land.
// A pod flies by itself, along whatever its pilot looks at, and the planet pulls it down whatever they do: look down to go straight in, along the horizon to go far round.
// While somebody is in one (`f.pod`) podStep runs instead of Fighter.update. Nobody can hurt or see them (`unseen`). Online the host flies them all and guests get a flag in the snapshots (net.js).
import * as THREE from 'three';
import { toon, fx } from '../world/toon.js';
import { K } from '../world/size.js';
import { R0, CITY_R, ARENA } from '../world/heightfield.js';
import { moon, sun, MOON_R, SUN_R, standUp } from '../world/gravity.js';
import { C } from '../fx/effects.js';
import { HIP } from '../fighter/model.js';
import { mate } from './stakes.js';
import { dice } from './trainers.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _u = new V(), _d = new V(), _w = new V(), _q = new THREE.Quaternion(), Z = new V(0, 0, 1), ss = THREE.MathUtils.smoothstep;
const HIGH = 2600 * K, THRUST = 150 * K, DIVE = 1.7, BRAKE = .35, SLIDE = 90 * K; // how far up they start, speed along the look, times that when diving or braking, speed to the side
const SINK = 40, SINKS = .03; // slowest way down near the ground, and how much more per unit of height. So that the longest glide ends after about 40 seconds
export const POD_R = 1.8;

const BALL = new THREE.SphereGeometry(POD_R, 32, 20), JET = new THREE.ConeGeometry(1, 1, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), SHIELD = new THREE.SphereGeometry(1, 24, 16);
export function podMesh(col) { // +z is the way it flies, the window is on top, the engine behind
  const g = new THREE.Group(), heat = { value: 0 }, c = { value: col.clone() };
  const ball = new THREE.Mesh(BALL, toon({ uniforms: { uCol: c, uHeat: heat }, fpars: 'uniform vec3 uCol; uniform float uHeat;', color: `vec3 p=normalize(vL); float w=length(p.xz-vec2(0.,.1)),e=length(p.xy); col=vec3(.93,.92,.88); RO=.4;
col=mix(col,uCol,step(abs(p.z+.55),.13)); if(abs(p.z+.55)>.13&&abs(p.z+.55)<.16)col=vec3(.2,.18,.3); if(p.y>0.&&w<.5)col=vec3(.24,.22,.34); if(p.y>0.&&w<.4){ col=mix(vec3(.12,.4,.62),vec3(.6,.95,1.),step(.62,fract(p.x*1.1+p.z*.8+.3))); glow=.6; RO=.1; }
if(p.z<0.&&e<.46)col=vec3(.22,.2,.32); if(p.z<0.&&e<.34){ col=vec3(1.,.8,.4); glow=1.; hdr=1.; } float h=uHeat*smoothstep(.1,.9,p.z); col=mix(col,vec3(1.,.45,.15),h); glow=max(glow,h); hdr=max(hdr,h*.6);` }));
  const jet = new THREE.Mesh(JET, fx({ side: THREE.DoubleSide, uniforms: { uCol: c }, fpars: 'uniform vec3 uCol;', frag: 'float k=1.+vL.z,n=.8+.2*sin(vL.z*40.+uTime*60.); o=vec4(mix(uCol,vec3(1.,.95,.8),smoothstep(.45,.95,k)),k*k*n*.9); hdr=k*.8;' }));
  const shield = new THREE.Mesh(SHIELD, fx({ side: THREE.DoubleSide, uniforms: { uHeat: heat }, fpars: 'uniform float uHeat;', frag: 'float k=smoothstep(-.9,.9,vL.z),n=.75+.25*sin(vL.z*9.-uTime*45.+sin(atan(vL.y,vL.x)*5.)*1.5); o=vec4(mix(vec3(1.,.3,.1),vec3(1.,.85,.5),k*k),uHeat*k*n*(.25+.75*fr)); hdr=k;' }));
  ball.castShadow = true; for (const m of [ball, jet, shield]) { m.frustumCulled = false; g.add(m); } jet.renderOrder = shield.renderOrder = 6; g.userData = { heat, jet, shield, c }; g.visible = false; return g;
}
const sky = p => p.length() - R0;
const quiet = (G, fn) => G.net?.host ? G.net.quiet(fn) : fn(); // everybody draws the pods on their own screen: nothing to send

// everybody at their place in the sky, all on the same side of the planet. spots: where the computer's fighters are heading, one each
export function launch(G, seed, spots) {
  const rnd = dice(seed + 31), u = new V(), m = moon.c.clone().normalize(), s = sun.c.clone().normalize(); for (let i = 0; i < 500; i++) { u.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); if (u.lengthSq() > 1 || u.lengthSq() < .05) continue; u.normalize(); if (u.dot(m) < .45 && u.dot(s) < .6 && u.dot(s) > -.1) break; } // on the lit side, with neither the moon nor the sun in the way
  const e = new V(u.y, u.z, u.x).cross(u).normalize(), n = u.clone().cross(e);
  G.fighters.forEach((f, i) => { const k = G.duos ? i >> 1 : i, a = k * 2.4, r = 34 * Math.sqrt(k + .5), x = Math.cos(a) * r + (G.duos && i & 1 ? 9 : 0), y = Math.sin(a) * r;
    f.p.copy(u).multiplyScalar(R0 + HIGH).addScaledVector(e, x).addScaledVector(n, y); f.up.copy(f.p).normalize(); f.v.copy(f.up).multiplyScalar(-THRUST); f.f.copy(e).addScaledVector(f.up, -e.dot(f.up)).normalize(); f.aim.copy(f.up).negate(); f.q.setFromUnitVectors(Z, f.aim); f.grounded = f.lost = false; f.model.scarf = null;
    f.pod = { land: spots[i].clone(), dive: rnd() < .4, wet: false, spin: rnd() * 6 }; f.model.setPose('idle'); f.root.position.copy(f.p); f.root.quaternion.copy(f.q); show(G, f, 0); });
}
// what it looks like. Runs on every side
export function show(G, f, dt) {
  const m = f.podM ||= podMesh(f.col), d = m.userData, sp = f.v.length(), h = sky(f.p), near = G.near(f.p); if (!m.parent) G.scene.add(m); m.visible = true; f.root.visible = f.aura.visible = false; d.c.value.copy(f.podC ||= new THREE.Color().setHSL(f.slot * .618 % 1, .85, .58));
  m.position.copy(f.p); m.quaternion.copy(f.q); d.heat.value += (ss(-h, -900 * K, -250) * ss(sp, 60, 200) * (h < 0 ? 0 : 1) - d.heat.value) * Math.min(1, dt * 3);
  const far = Math.max(1, near / 160), t = G.time * 40 + f.slot; d.jet.position.z = -POD_R * .9; d.jet.scale.set(.6 * far, .6 * far, (2.5 + sp * .02) * far * (1 + .12 * Math.sin(t))); // from far off all there is to see is its flame, so that keeps its size
  d.shield.scale.set(POD_R * 1.25, POD_R * 1.25, POD_R * 1.6); d.shield.position.z = .4; d.shield.visible = d.heat.value > .02;
  if (near < 260 && d.heat.value > .3 && Math.random() < dt * 45 * d.heat.value) quiet(G, () => G.fx.sparks.spawn({ p: f.p.clone().addScaledVector(_a.randomDirection(), POD_R), v: f.v.clone().multiplyScalar(.35).addScaledVector(_a.randomDirection(), 14), s: .16, l: .5, c: Math.random() < .5 ? C.ora : C.yel }));
}
export function gone(f) { f.pod = null; if (f.podM) f.podM.visible = false; }
// out of the pod. Runs on every side
export function release(G, f, silent) {
  gone(f); f.root.visible = f.shown; if (silent) return;
  G.mine(f, () => { G.cs.land = 1.1; G.say('', 'FIND A TRAINER', 1500); });
}

export function podStep(G, f, dt) {
  const P = G.planet, p = f.p, I = f.in, D = f.pod, r = p.length(), up = _u.copy(p).divideScalar(r || 1), alt = Math.max(0, r - R0 - Math.max(0, P.h0(up.x, up.y, up.z))), look = f.aim, side = _a.crossVectors(look, f.up); if (side.lengthSq() > 1e-4) side.normalize();
  const x = I.move.dot(side), z = I.move.dot(look), slow = z < -.3 && !I.dash; I.vanish = false; f.inv = 1; f.stun = f.launch = 0; f.act = null; f.ki = 100; f.grounded = false;
  const want = _w.copy(look).multiplyScalar(THRUST * (I.dash ? DIVE : slow ? BRAKE : 1)).addScaledVector(side, x * SLIDE).addScaledVector(up, -25), sink = (SINK + alt * SINKS) * (slow ? .8 : 1), vr = want.dot(up); if (vr > -sink) want.addScaledVector(up, -sink - vr);
  if (D.wet) want.multiplyScalar(.45); f.v.lerp(want, 1 - Math.exp(-2.4 * dt)); for (const [o, R] of [[moon.c, MOON_R + 110], [sun.c, SUN_R + 260]]) { const d = _b.copy(p).sub(o), l = d.length(); if (l < R) { d.divideScalar(l || 1); p.addScaledVector(d, R - l); const k = f.v.dot(d); if (k < 0) f.v.addScaledVector(d, -k); } } // round them, never onto them
  const sp = f.v.length(), step = sp * dt, dir = _d.copy(f.v).divideScalar(sp || 1); let hit = alt < 400 ? P.raycast(p, dir, step + POD_R, 2) : -1, wall = false; if (hit < 0 && alt < 160 && !P.broken) for (let s = 0; s <= step; s += 3) if (G.cities.hit(_b.copy(p).addScaledVector(dir, s), POD_R)) { hit = s; wall = true; break; }
  const sea = P.seaLevel(p); if (!D.wet && sea && r + f.v.dot(up) * dt < sea) { D.wet = true; const q = p.clone().setLength(sea), n = up.clone(); G.fx.groundRing(q, 34, .8); G.fx.dust(q, 9, 22, n, new THREE.Color(.85, .96, 1)); sfx('boom', .2, q); }
  if (hit >= 0 || P.broken || r < R0 - 400) return land(G, f, dir.clone(), Math.max(0, hit), wall);
  p.addScaledVector(f.v, dt); standUp(p, f.up, f.f, dt); f.f.copy(dir).addScaledVector(f.up, -dir.dot(f.up)); if (f.f.lengthSq() < .01) f.f.set(f.up.y, f.up.z, f.up.x).cross(f.up); f.f.normalize();
  f.q.slerp(_q.setFromUnitVectors(Z, dir), 1 - Math.exp(-6 * dt)); f.root.position.copy(p); f.root.quaternion.copy(f.q); f.vis = { pose: 'idle', sharp: 11, run: 0 }; f.model.update(dt, G.time, { sharp: 11, run: 0, runT: 0 }); show(G, f, dt);
}
function land(G, f, dir, hit, wall) { // it bursts open in a small crater, and its passenger stands in it
  const P = G.planet, up = f.p.clone().normalize(), at = f.p.clone().addScaledVector(dir, hit); f.p.copy(at).addScaledVector(up, wall ? 1 : HIP + 1); for (let i = 0; i < 40 && P.solid(f.p) > -HIP; i++) f.p.addScaledVector(up, 1);
  f.v.copy(up).multiplyScalar(14); f.up.copy(up); f.inv = 1.5; f.stun = f.launch = 0; f.landed = .4; f.aim.addScaledVector(up, -f.aim.dot(up)); if (f.aim.lengthSq() < .01) f.aim.copy(f.f); f.aim.normalize(); f.f.copy(f.aim); (f.gn ||= new V()).copy(up); f.root.position.copy(f.p);
  if (!P.broken) G.explode(at, wall ? 11 : 7, C.ora); G.fx.groundRing(at, 40, .8); G.fx.rubble(at, up, 5, 22, 30, new THREE.Color(.93, .92, .88)); G.shake(.8, false, at, 60); release(G, f);
}

// the computer at the controls: towards its place, round the planet when that is on the far side. In duos it stays with a partner who is a player
export function steer(G, f, dt) {
  const D = f.pod, m = mate(f), p = f.p, r = p.length(), up = _u.copy(p).divideScalar(r); if (m && !m.bot) { if (m.pod) { const s = ahead(G, m); if (s) D.land.copy(s).normalize(); } else D.land.copy(m.p).normalize(); }
  const to = _b.copy(D.land).multiplyScalar(R0 + Math.max(0, G.planet.h0(D.land.x, D.land.y, D.land.z))).sub(p).normalize(), a = up.angleTo(D.land); if (a > Math.acos(Math.min(1, R0 / r)) - .05) to.copy(D.land).addScaledVector(up, -D.land.dot(up)).normalize().addScaledVector(up, -.12).normalize();
  f.aim.lerp(to, 1 - Math.exp(-3 * dt)).normalize(); const lead = m && !m.bot && m.pod; f.in.dash = !lead && D.dive && a < .5; if (lead && r < m.p.length() - 40) f.in.move.copy(f.aim).negate(); // waits for a partner who is a player
}
// where a pod comes down if it goes on like this, or null when it would miss the planet
export function ahead(G, f) {
  const d = _a.copy(f.v).normalize(), b = f.p.dot(d), R = R0 + 240, q = b * b - f.p.lengthSq() + R * R; if (q < 0 || b > 0) return null; const s = Math.max(0, -b - Math.sqrt(q)), o = f.p.clone().addScaledVector(d, s), g = G.planet.raycast(o, d, 1600 * K, 5); if (g < 0) return null;
  o.addScaledVector(d, g); const w = G.planet.seaLevel(o); if (w && o.length() < w) { const k = (w - o.length()) / Math.max(.05, -d.dot(_b.copy(o).normalize())); o.addScaledVector(d, -k); } return o;
}
const KIND = { arena: 'SMALL ARENA', tourney: 'TOURNAMENT GROUND', strike: 'BOXING RING', blade: 'SWORD ARENA', hall: 'TEMPLE HALL', cherry: 'GIANT CHERRY TREE', isle: 'BEACH HOUSE' };
export function placeName(G, p) {
  const P = G.planet, u = _b.copy(p).normalize(), near = (c, r) => u.angleTo(c) * R0 < r; if (P.cities.some(c => near(_a.fromArray(c), CITY_R))) return 'CITY'; if (near(P.arena.u, ARENA)) return 'GREAT ARENA'; const s = P.sites.find(s => near(s.u, 75)); if (s) return KIND[s.kind];
  return P.seaLevel(p) ? 'SEA' : P.h0(u.x, u.y, u.z) > 60 ? 'MOUNTAINS' : P.biome(u.x, u.y, u.z) > .5 ? 'FOREST' : 'OPEN LAND';
}
