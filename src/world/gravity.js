// What pulls where: the planet at the origin, and the tiny moon with a small field of its own. The sun has no pull, only heat.
import * as THREE from 'three';
import { R0 } from './heightfield.js';
const V = THREE.Vector3, _d = new V();
export const MOON_R = 46, SUN_R = 260, EDGE = 3900 + R0; // EDGE: how far out anyone can fly
export const moon = { c: new V(0, 1e6, 0), props: [], ax: new V(0, 1, 0), town: new V(1, 0, 0) }, sun = { c: new V(0, 1e6, 0) };
const NEAR = 130, FAR = 400, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// both stand in the sky over the starting arena: the moon above the city in front of you, the sun behind your shoulder
export function placeOrbs({ u, e, n }) { moon.c.copy(u).multiplyScalar(1708).addScaledVector(e, 906).addScaledVector(n, -120); moon.c.setLength(moon.c.length() - 1000 + R0); sun.c.copy(u).multiplyScalar(.75).addScaledVector(e, -.35).addScaledVector(n, .55).setLength(3200 + R0);
  moon.town.copy(sun.c).sub(moon.c).normalize().addScaledVector(_d.copy(moon.c).normalize(), -.55).normalize(); moon.ax.copy(n).addScaledVector(e, .35).addScaledVector(moon.town, -moon.town.dot(_d.copy(n).addScaledVector(e, .35)) + .32).normalize(); } // the houses stand on the sunny side, turned towards the planet

export const pull = p => 1 - ss(NEAR, FAR, p.distanceTo(moon.c)); // 0 planet .. 1 moon
export const onMoon = p => p.distanceTo(moon.c) < 270;
export const away = p => p.length() > R0 + 420; // off the planet, in space or on the moon
export function upAt(p, o = new V()) {
  const k = pull(p); if (!k) return o.copy(p).normalize(); _d.copy(p).sub(moon.c).normalize(); if (k === 1) return o.copy(_d);
  const l = p.length(); o.copy(p).multiplyScalar((1 - k) / l).addScaledVector(_d, k); if (o.lengthSq() < .02) o.copy(_d).multiplyScalar(k < .5 ? -1 : 1); return o.normalize(); // on the line between the two they cancel out
}
export const height = p => onMoon(p) ? p.distanceTo(moon.c) - MOON_R : p.length() - R0; // above the ground of whichever is near
export const sunGap = p => p.distanceTo(sun.c) - SUN_R;
// a fighter's own up. It holds still in open space, and swings round to the ground on the way down to it. f: what the body faces, to roll over when up is upside down
const _t = new V(), _x = new V();
export function standUp(p, up, f, dt) {
  const m = onMoon(p), h = height(p); if (h > (m ? 210 : 560)) return up; if (m) _t.copy(p).sub(moon.c).normalize(); else _t.copy(p).normalize(); const a = up.angleTo(_t); if (!m && h < 0 || a < .12) return up.copy(_t);
  _x.crossVectors(up, _t); if (_x.lengthSq() < 1e-3) _x.crossVectors(f, up); if (_x.lengthSq() < 1e-6) _x.set(up.y, up.z, up.x).cross(up); return up.applyAxisAngle(_x.normalize(), Math.min(a, 4.5 * dt)).normalize();
}
