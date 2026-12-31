// Where the trainers of the battle royale stand, so that an empty place means its trainer is gone: small arenas, tournament grounds, temple halls and giant
// bonsai trees. Planet.pickPads levels the ground for them, and this file builds what stands on it. The buildings belong to Cities, so they
// can be cut, blown up and toppled like any other. Every shape is made of closed convex parts, which is what cutting needs. z points to the front
import * as THREE from 'three';
const V = THREE.Vector3;
export const PLACES = [['arena', 8], ['tourney', 4], ['hall', 6], ['bonsai', 6]]; // in this order in planet.sites. The first two have a tiled floor
export const LAWN = { arena: [8, 2.5], tourney: [40, 2.5], hall: [8, 0], bonsai: [8, 0] }; // how far the level ground goes on past the floor, and how far below it that lies
export const MARKS = ['l_hall', 'l_bonsai', 'l_stand'], MARK_W = [14, 6, 11];
const STONE = 6, CREAM = 2, WOOD = 4, ROOF = 1, LEAF = 7, RED = 9, SEATS = 10, SHOJI = 13; // colours of buildingMaterial

class Shape {
  constructor() { this.P = []; this.N = []; this.T = []; this.I = []; }
  quad(v, n, m) { const b = this.P.length / 3; v.forEach((p, i) => { this.P.push(...p); this.N.push(...n[i]); this.T.push((m + .5) / 16, .5); }); for (let i = 1; i < v.length - 1; i++) this.I.push(b, b + i, b + i + 1); }
  // rings from the bottom up: [y, half width x, half width z, middle x, middle z]
  loft(R, m, S = 4) {
    const fl = S === 4, k = fl ? Math.SQRT2 : 1, at = (r, i) => { const a = (i + (fl ? .5 : 0)) / S * Math.PI * 2; return [Math.cos(a) * k * r[1] + (r[3] || 0), r[0], Math.sin(a) * k * r[2] + (r[4] || 0)]; }, a = new V(), b = new V();
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) {
      const q = [at(R[j], i), at(R[j + 1], i), at(R[j + 1], i + 1), at(R[j], i + 1)], n = (h => h.normalize().toArray())(a.fromArray(q[2]).sub(b.fromArray(q[0])).cross(new V().fromArray(q[3]).sub(new V().fromArray(q[1]))));
      const soft = (r, i) => { const t = i / S * Math.PI * 2, u = R[Math.max(0, r - 1)], w = R[Math.min(R.length - 1, r + 1)], dy = w[0] - u[0] || 1; return new V(Math.cos(t), (u[1] - w[1]) / dy, Math.sin(t)).normalize().toArray(); };
      this.quad(q, fl ? [n, n, n, n] : [soft(j, i), soft(j + 1, i), soft(j + 1, i + 1), soft(j, i + 1)], m);
    }
    const lo = [], hi = []; for (let i = 0; i < S; i++) { lo.push(at(R[0], i)); hi.unshift(at(R.at(-1), i)); } this.quad(lo, lo.map(() => [0, -1, 0]), m); this.quad(hi, hi.map(() => [0, 1, 0]), m); return this;
  }
  box(x, y, z, w, h, d, m) { return this.loft([[y, w / 2, d / 2, x, z], [y + h, w / 2, d / 2, x, z]], m); }
  blob(x, y, z, r, h, m, S = 14) { const R = []; for (let i = 0; i <= 6; i++) { const a = -1.35 + i / 6 * 2.7; R.push([y + Math.sin(a) * h, Math.cos(a) * r, Math.cos(a) * r, x, z]); } return this.loft(R, m, S); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setIndex(this.I); return g; }
}

function roof(s, y, w, d, w2, d2, h) { // two slopes, shallow at the eaves and steep above, with the corners turned up
  s.box(0, y - .55, 0, w * 2 - 1.6, .6, d * 2 - 1.6, RED); const mw = w2 + (w - w2) * .45, md = d2 + (d - d2) * .45;
  s.loft([[y, w, d], [y + .5, w, d], [y + h * .36, mw, md]], ROOF); s.loft([[y + h * .36 - .06, mw - .08, md - .08], [y + h, w2, d2]], ROOF);
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.loft([[y + .1, .9, .9, a * (w - .9), b * (d - .9)], [y + 2.1, .22, .22, a * (w + .9), b * (d + .9)]], RED);
}
function hall() {
  const s = new Shape(); s.box(0, -2, 0, 31, 3.6, 25, STONE); s.box(0, -2, 13.6, 9, 2.7, 2.6, STONE); s.box(0, -2, 15.8, 9, 1.6, 2, STONE);
  s.box(0, 1.5, -1, 23, 9, 16, CREAM); s.box(0, 1.55, 7.15, 7, 6.6, .5, WOOD); for (const x of [-7.6, 7.6]) s.box(x, 3, 7.15, 6, 5, .4, SHOJI);
  for (const z of [10.4, -10.6]) for (const x of [-13, -4.6, 4.6, 13]) s.loft([[1.5, .75, .75, x, z], [10.6, .65, .65, x, z]], RED, 10); s.box(0, 9.3, 10.4, 28, 1, .7, RED);
  roof(s, 10.9, 18, 15, 9.6, 6.6, 5); s.box(0, 15.7, 0, 17, 4.2, 11, CREAM); s.box(0, 16.4, 5.6, 11, 2.6, .35, SHOJI); for (const x of [-8.4, 8.4]) for (const z of [-5.4, 5.4]) s.box(x, 15.75, z, .9, 4.1, .9, RED);
  roof(s, 20.2, 12.4, 9.4, 6, .7, 6.4); s.box(0, 26.4, 0, 13, 1, 1.5, WOOD); for (const a of [-1, 1]) s.loft([[26.45, .8, .7, a * 6.6, 0], [29, .2, .2, a * 7.6, 0]], RED);
  for (const x of [-9, 9]) { s.box(x, 8.4, 12.4, .2, 1.6, .2, WOOD); s.blob(x, 7, 12.4, 1.25, 1.5, RED, 10); } return s.done();
}
function bonsai() {
  const s = new Shape(); s.loft([[-2, 10, 7.5], [1.2, 12, 9.2]], ROOF); s.loft([[1.15, 13, 10.2], [2.5, 13, 10.2]], ROOF); s.loft([[2.4, 11.6, 8.8], [3.2, 9, 6.6]], LEAF);
  const limb = (L, S = 10) => { for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]]; s.loft([[a[1] - (i ? .5 : 0), a[3], a[3], a[0], a[2]], [b[1], b[3] * 1.04, b[3] * 1.04, b[0], b[2]]], WOOD, S); } };
  limb([[1, 2.8, 0, 4.2], [-1.6, 6.5, .4, 2.9], [-3.4, 12, .8, 2.4], [-.6, 17.5, .2, 2], [3.4, 22.5, -.6, 1.6], [2.4, 28, -.6, 1.1], [.4, 33, 0, .7]]);
  limb([[-3.2, 12, .8, 1.3], [-8, 15.4, 1.6, 1], [-12, 17, 2, .6]], 8); limb([[2.8, 21.6, -.6, 1.2], [8, 23.6, .6, .9], [12, 24.6, 1.4, .5]], 8); limb([[-.8, 17, .2, 1.1], [-1, 19.6, -5.6, .7], [-1, 21, -9, .5]], 8); limb([[2.8, 25, -.6, .9], [-3, 27.4, 2, .6]], 8);
  for (const [x, y, z, r, h] of [[-12.6, 18.4, 2.2, 6.4, 2.5], [-8.4, 20, -.6, 4.6, 2.1], [12.8, 26, 1.6, 6, 2.4], [8.6, 27.4, -1.8, 4.6, 2.1], [-1, 22.4, -9.6, 5.4, 2.2], [-4.4, 29, 2.4, 5.4, 2.3], [.4, 35, 0, 6.4, 3], [3.4, 32.6, -2.4, 4.6, 2.2]]) s.blob(x, y, z, r, h, LEAF, 16);
  return s.done();
}
function stand() { // one block of a row of seats: a red wall in front, five steps, a parapet and two banners behind
  const s = new Shape(); s.box(0, -3, 9.6, 21.4, 6.6, 1, RED); s.box(0, 3.55, 9.6, 21.6, .7, 1.4, CREAM);
  for (let i = 0; i < 5; i++) { const z = 7.2 - i * 3.6; s.box(0, -3, z, 21.3, 5 + i * 1.9, 3.5, STONE); for (const x of [-5.6, 5.6]) s.box(x, 1.95 + i * 1.9, z - .5, 9.2, 1.5, 1.9, SEATS); }
  s.box(0, -3, -10, 21.4, 15.4, 1.4, CREAM); for (const x of [-10, 10]) { s.loft([[-3, .3, .3, x, -10.95], [23, .2, .2, x, -10.95]], WOOD, 8); s.box(x + (x < 0 ? 1.45 : -1.45), 14.2, -10.95, 2.4, 8.4, .16, x < 0 ? RED : ROOF); } return s.done();
}
export function markGeos(geos) { geos.l_hall = hall(); geos.l_bonsai = bonsai(); geos.l_stand = stand(); }

// calls put(which of MARKS, foot, up, front, scale, seed) for everything that stands on the sites
export function furnish(sites, put) {
  sites.forEach((s, i) => {
    const at = (m, a, b, fa, fb, k = 1) => put(m, s.u.clone().multiplyScalar(s.D - LAWN[s.kind][1]).addScaledVector(s.e, a).addScaledVector(s.n, b), s.u, s.e.clone().multiplyScalar(fa).addScaledVector(s.n, fb), k, [.5, [.3, .7, .1][i % 3], .5]);
    if (s.kind === 'hall') at(0, 0, -25, 0, 1); else if (s.kind === 'bonsai') at(1, 0, -21, 0, 1);
    else if (s.kind === 'tourney') { at(0, 0, -68, 0, 1, 1.1); for (const k of [-1, 1]) for (let j = 0; j < 4; j++) at(2, k * 64, -33 + j * 22, -k, 0); }
  });
}
