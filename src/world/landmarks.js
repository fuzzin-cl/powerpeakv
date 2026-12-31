// Where the trainers of the battle royale stand, so that an empty place means its trainer is gone: small arenas, tournament grounds, temple halls, giant
// cherry trees in blossom, and a beach house on an island of its own. Planet.pickPads levels the ground for them, and this file builds what stands on it. The buildings belong to Cities, so they
// can be cut, blown up and toppled like any other. Every shape is made of closed convex parts, which is what cutting needs. z points to the front
import * as THREE from 'three';
const V = THREE.Vector3;
export const PLACES = [['arena', 8], ['tourney', 4], ['strike', 6], ['blade', 10], ['hall', 6], ['cherry', 6], ['isle', 1]]; // in this order in planet.sites. The first four have a floor (TILED). One boxing ring for every trainer of the left click, one sword arena for every trainer of the right click (ARTS in trainers.js)
export const LAWN = { arena: [8, 2.5], tourney: [40, 2.5], strike: [28, 2.5], blade: [28, 2.5], hall: [8, 0], cherry: [8, 0], isle: [8, 0] }; // how far the level ground goes on past the floor, and how far below it that lies
export const MARKS = ['l_hall', 'l_cherry', 'l_stand', 'l_beach', 'l_palm', 'l_ropes', 'l_fist', 'l_sword'], MARK_W = [14, 6, 11, 9, 2.5, 2, 8, 2];
const STONE = 6, CREAM = 2, WOOD = 4, ROOF = 1, RED = 9, SEATS = 10, SHOJI = 13, BARK = 14.75, PETAL = 15.25, LEAF = 7, BOARD = 1.7, PALM = 3.7, CORAL = 9.2, BLADE = 12.2, IRON = 12; // colours of buildingMaterial

const BALL = new THREE.IcosahedronGeometry(1, 1), TUFT = new THREE.IcosahedronGeometry(1, 0);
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
  // a round limb from a to b, whichever way it points, a little longer than asked so that the next one overlaps it
  tube(a, b, r0, r1, m, S) {
    const d = b.clone().sub(a).normalize(), e = new V(d.y, d.z, d.x).cross(d).normalize(), f = new V().crossVectors(d, e), A = a.clone().addScaledVector(d, -r0 * .3), B = b.clone().addScaledVector(d, r1 * .3), N = [], P = [];
    for (let i = 0; i <= S; i++) { const t = i % S / S * Math.PI * 2, n = e.clone().multiplyScalar(Math.cos(t)).addScaledVector(f, Math.sin(t)); N.push(n.toArray()); P.push([A.clone().addScaledVector(n, r0).toArray(), B.clone().addScaledVector(n, r1).toArray()]); }
    for (let i = 0; i < S; i++) this.quad([P[i][0], P[i + 1][0], P[i + 1][1], P[i][1]], [N[i], N[i + 1], N[i + 1], N[i]], m); const L = P.slice(0, S), n = d.toArray(), k = d.clone().negate().toArray(); this.quad(L.map(p => p[0]).reverse(), L.map(() => k), m); this.quad(L.map(p => p[1]), L.map(() => n), m); return this;
  }
  ball(c, r, h, turn, m, soft, B = BALL) { const p = B.attributes.position, a = new V(), C = Math.cos(turn), S = Math.sin(turn); for (let i = 0; i < p.count; i += 3) { const v = [], n = []; for (let k = 0; k < 3; k++) { a.fromBufferAttribute(p, i + k); const x = a.x * C - a.z * S, z = a.x * S + a.z * C; v.push([c.x + x * r, c.y + a.y * h, c.z + z * r]); n.push(new V(x / r, a.y / h, z / r).normalize().multiplyScalar(.45).add(soft).normalize().toArray()); } this.quad(v, n, m); } return this; }
  // a closed convex block between two outlines with the same number of corners
  span(A, B, m) {
    const c = new V(); for (const p of [...A, ...B]) c.add(p); c.divideScalar(A.length * 2); const k = A.length;
    const side = L => { const n = L[1].clone().sub(L[0]).cross(L[2].clone().sub(L[0])).normalize(); if (n.dot(L[0].clone().sub(c)) < 0) { L = [...L].reverse(); n.negate(); } this.quad(L.map(p => p.toArray()), L.map(() => n.toArray()), m); };
    side(A); side(B); for (let i = 0; i < k; i++) side([A[i], A[(i + 1) % k], B[(i + 1) % k], B[i]]); return this;
  }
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
// A cherry tree in full bloom, grown rather than drawn: roots, a leaning trunk, boughs that fork twice, and small clusters of blossom over all of it, hanging down at the rim
function cherry() {
  const s = new Shape(); let q = 4711; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, j = k => (rnd() - .5) * 2 * k, v = (x, y, z) => new V(x, y, z);
  const wood = (P, r0, r1, S = 8) => P.slice(1).forEach((b, i) => { const n = P.length - 1, r = t => r0 + (r1 - r0) * t; s.tube(P[i], b, r(i / n), r((i + 1) / n), BARK, S); });
  const mid = v(.4, 19, 0), sun = p => v((p.x - mid.x) / 17, (p.y - mid.y) / 13, p.z / 13).normalize(); // the whole crown is lit as one soft mass, not ball by ball
  const puff = (p, r, S = BALL, h = r * (.74 + rnd() * .14)) => s.ball(p, r, h, rnd() * 6, PETAL, sun(p), S), tuft = (p, r, h) => puff(p, r, TUFT, h);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + j(.25), l = 5.2 + rnd() * 2.4; wood([v(Math.cos(a) * 1.2, 2.9, Math.sin(a) * 1.2), v(Math.cos(a) * l * .55, .9, Math.sin(a) * l * .55), v(Math.cos(a + j(.3)) * l, -1.3, Math.sin(a + j(.3)) * l)], 1.5, .5, 7); }
  wood([v(0, -2, 0), v(.5, 2.6, .2), v(1.5, 6.4, .3), v(.9, 9.8, -.2)], 3.1, 2.1, 10);
  const tips = [], boughs = 5; for (let i = 0; i < boughs; i++) { // each bough leaves the trunk at its own height, sweeps outward and forks into three
    const a = i / boughs * Math.PI * 2 + .35 + j(.18), c = Math.cos(a), d = Math.sin(a) * .76, y = 8.6 + (i % 3) * .7, m = v(.9 + c * 5, y + 4.6 + j(.6), d * 5), e = v(.6 + c * 10.4, y + 8.6 + j(.8), d * 10.4); wood([v(.9 + c * .5, y, d * .5), v(.9 + c * 2.2, y + 2.6, d * 2.2), m, e], 1.55, .8);
    for (const [k, t] of [[-.5, .9], [.08, 1.15], [.55, .95]]) { const b = a + k, p = v(.4 + Math.cos(b) * 15.4 * t, e.y + 2.6 + j(1.2) - (t - 1) * 8, Math.sin(b) * 11.6 * t); wood([e, e.clone().lerp(p, .55).add(v(0, .9, 0)), p], .72, .28, 6); tips.push([p, b]); }
  }
  wood([v(.9, 9.4, -.2), v(-.3, 15, .5), v(.8, 21, -.5), v(.2, 27, 0)], 1.6, .5);
  const crown = []; for (const [p, b] of tips) { crown.push([p, 3.4 + rnd() * .8]); if (rnd() < .85) { const n = 2 + (rnd() * 2 | 0); let y = p.y - 3; for (let k = 0; k < n; k++) { tuft(v(p.x + Math.cos(b) * (1.4 + k * .4) + j(.25), y, p.z + Math.sin(b) * (1.1 + k * .3) + j(.25)), 1.3 - k * .25, 2 - k * .25); y -= 2.5 - k * .3; } } } // strands that hang from the ends
  for (let i = 0, n = 30; i < n; i++) { const t = (i + .5) / n, a = i * 2.39996 + j(.2), w = Math.sqrt(1 - (1 - t) ** 2); crown.push([v(.4 + Math.cos(a) * w * 14.4, 22.2 + (1 - t) * 8.8 + j(1.1), Math.sin(a) * w * 10.6), 3.4 + rnd() * 1.5]); }
  for (const [p, r] of crown) { puff(p, r); const o = sun(p); for (let k = 0; k < 3; k++) { const d = v(j(1), j(1), j(1)).normalize().addScaledVector(o, .75).normalize(); tuft(v(p.x + d.x * r * .97, p.y + d.y * r * .78, p.z + d.z * r * .97), 1 + rnd() * .9); } } // small tufts break up the outline
  return s.done();
}
function stand() { // one block of a row of seats: a red wall in front, five steps, a parapet and two banners behind
  const s = new Shape(); s.box(0, -3, 9.6, 21.4, 6.6, 1, RED); s.box(0, 3.55, 9.6, 21.6, .7, 1.4, CREAM);
  for (let i = 0; i < 5; i++) { const z = 7.2 - i * 3.6; s.box(0, -3, z, 21.3, 5 + i * 1.9, 3.5, STONE); for (const x of [-5.6, 5.6]) s.box(x, 1.95 + i * 1.9, z - .5, 9.2, 1.5, 1.9, SEATS); }
  s.box(0, -3, -10, 21.4, 15.4, 1.4, CREAM); for (const x of [-10, 10]) { s.loft([[-3, .3, .3, x, -10.95], [23, .2, .2, x, -10.95]], WOOD, 8); s.box(x + (x < 0 ? 1.45 : -1.45), 14.2, -10.95, 2.4, 8.4, .16, x < 0 ? RED : ROOF); } return s.done();
}
// a small wooden beach house: boarded walls under a steep roof, a dormer, a porch, and a fish that turns with the wind
function beach() {
  const s = new Shape(), v = (x, y, z) => new V(x, y, z), W = 9, D = 7.5, E = 7.4, T = 19;
  const gable = (x, w, y0, y1, z0, z1, m) => s.span([v(x - w, y0, z0), v(x + w, y0, z0), v(x, y1, z0)], [v(x - w, y0, z1), v(x + w, y0, z1), v(x, y1, z1)], m);
  const slope = (x0, y0, x1, y1, z0, z1, t) => { const L = z => [v(x0, y0, z), v(x1, y1, z), v(x1, y1 + t, z), v(x0, y0 + t, z)]; s.span(L(z0), L(z1), ROOF); };
  const pane = (x, y, z, w, h) => { s.box(x, y, z, w + .8, h + .8, .35, CREAM); s.box(x, y + .4, z + .12, w, h, .4, 3); };
  s.box(0, -3, 0, W * 2 + 1.2, 3.9, D * 2 + 1.2, STONE); s.box(0, .85, 0, W * 2, E - .8, D * 2, BOARD); gable(0, W, E, T, -D, D, BOARD);
  for (const k of [-1, 1]) slope(k * (W + 1.5), E - 1.93, 0, T, -D - 1.1, D + 1.1, .75);
  s.box(0, T + .3, 0, 1, .8, D * 2 + 2.4, CREAM);
  s.box(-4.4, 2.4, D + .1, 6.6, 4.6, .3, CREAM); s.box(-4.4, 2.8, D + .2, 5.8, 3.8, .4, 3); s.box(-4.4, 2.8, D + .3, .3, 3.8, .4, CREAM); for (const x of [-8.1, -.7]) s.box(x, 2.4, D + .15, .9, 4.6, .3, WOOD); // the wide window
  s.box(4.7, .9, D + .1, 3.8, 6, .4, WOOD); s.box(4.7, 3.6, D + .2, 2.6, 2.6, .4, 3); s.box(4.7, -3, D + 2.6, 7.6, 3.8, 5, WOOD); for (const x of [1.3, 8.1]) s.box(x, .7, D + 4.6, .6, 6.2, .6, CREAM);
  { const L = x => [v(x, 8.6, D - .2), v(x, 6.7, D + 5.6), v(x, 7.3, D + 5.6), v(x, 9.3, D - .2)]; s.span(L(.3), L(9.1), ROOF); } // porch
  { const L = r => Array.from({ length: 6 }, (_, i) => [Math.sin(i * Math.PI / 3) * r, 12.2 + Math.cos(i * Math.PI / 3) * r]), P = (r, z) => L(r).map(([x, y]) => v(x, y, z)); s.span(P(2.3, D - .1), P(2.1, D + .4), CREAM); s.span(P(1.7, D + .3), P(1.1, D + .9), LEAF); } // a shell over the door
  s.box(-6.7, 9.4, 1.6, 4.6, 4.2, 4.4, BOARD); s.span([v(-9, 13.5, 1.6 - 2.9), v(-9, 13.5, 1.6 + 2.9), v(-9, 16.4, 1.6)].map(p => p.setX(-9.7)), [v(-2.2, 13.5, 1.6 - 2.9), v(-2.2, 13.5, 1.6 + 2.9), v(-2.2, 16.4, 1.6)], ROOF); s.box(-9.05, 10.2, 1.6, .3, 2.8, 2.8, CREAM); s.box(-9.15, 10.5, 1.6, .3, 2.2, 2.2, 3); // dormer
  pane(-3.5, 2.5, -D - .2, 3, 3.4); s.box(W + .1, 2.5, -2, .3, 4, 4, CREAM); s.box(W + .2, 2.9, -2, .3, 3.2, 3.2, 3);
  s.box(0, T + .9, 5, .3, 3.6, .3, CREAM); s.box(0, T + 2.6, 5, 3.4, .25, .25, CREAM); s.box(0, T + 2.6, 5, .25, .25, 3.4, CREAM); s.span([v(-1.4, T + 5, 4.9), v(0, T + 4.2, 4.9), v(1.5, T + 5, 4.9), v(0, T + 5.9, 4.9)], [v(-1.4, T + 5, 5.1), v(0, T + 4.2, 5.1), v(1.5, T + 5, 5.1), v(0, T + 5.9, 5.1)], CREAM); s.span([v(-1.1, T + 5, 4.9), v(-2.4, T + 4.3, 4.9), v(-2.4, T + 5.8, 4.9)], [v(-1.1, T + 5, 5.1), v(-2.4, T + 4.3, 5.1), v(-2.4, T + 5.8, 5.1)], CREAM);
  return s.done();
}
function palm() { // a leaning, ringed trunk and eleven drooping leaves
  const s = new Shape(), v = (x, y, z) => new V(x, y, z), P = [v(0, -3, 0), v(.5, 4, 0), v(1.6, 11, .2), v(3.4, 17.5, .3), v(5.6, 23, .3)]; P.slice(1).forEach((b, i) => s.tube(P[i], b, 1.5 - i * .2, 1.3 - i * .2, PALM, 9)); const top = P[4];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39996, c = Math.cos(a), d = Math.sin(a), l = 9.5 + (i * 7 % 5) * .7, up = 2.4 + (i % 3) * 1.5, at = t => v(top.x + c * l * t, top.y + .4 + up * Math.sin(t * 2.1) - t * t * (6.5 - (i % 3)), top.z + d * l * t), w = t => .35 + 1.75 * Math.sin(Math.min(1, t * 1.15 + .08) * Math.PI) ** .8;
    const cut = t => { const p = at(t), k = w(t); return [v(p.x - d * k, p.y - k * .45, p.z + c * k), v(p.x, p.y + .22, p.z), v(p.x + d * k, p.y - k * .45, p.z - c * k), v(p.x, p.y - .5 - k * .4, p.z)]; };
    for (let j = 0; j < 5; j++) s.span(cut(j / 5), cut((j + 1.03) / 5), LEAF);
  }
  for (const a of [.4, 2.5, 4.6]) s.blob(top.x + Math.cos(a) * 1.2, top.y - .6, top.z + Math.sin(a) * 1.2, .8, .85, WOOD, 8); return s.done();
}
// The boxing ring: one corner post and the three ropes that run from it to the next corner
function ropes() {
  const s = new Shape(), v = (x, y, z) => new V(x, y, z), L = 78; s.loft([[-1, 1.7, 1.7], [15.5, 1.5, 1.5]], CORAL, 10); s.loft([[15.3, 2, 2], [16.6, 2, 2], [17.6, .8, .8]], CREAM, 10); s.box(1.5, 4.6, 1.5, 2, 9.4, 2, CREAM);
  for (const y of [6, 9.4, 12.8]) s.tube(v(1, y, 0), v(L - 1, y, 0), .42, .42, y === 9.4 ? CREAM : CORAL, 7); for (const x of [L / 3, L * 2 / 3]) s.box(x, 5.6, 0, .35, 7.6, .35, CREAM); return s.done();
}
// a raised fist the height of a house, wrapped at the wrist
function fist() {
  const s = new Shape(), v = (x, y, z) => new V(x, y, z), limb = (P, r) => P.slice(1).forEach((b, i) => s.tube(P[i], b, r, r, CORAL, 10)); s.box(0, -3, 0, 19, 4.4, 17, STONE); s.box(0, 1.35, 0, 15, 1.8, 13, STONE);
  s.loft([[3, 5.4, 4.8], [9, 4.7, 4.1], [17, 5, 4.2]], CORAL, 14); for (let i = 0; i < 4; i++) s.loft([[6.2 + i * 2.5, 5.45, 4.9], [8.3 + i * 2.5, 5.45, 4.9]], CREAM, 14);
  s.loft([[15.6, 5.6, 4.4], [18.5, 7.6, 5.2], [27.5, 7.7, 5], [29.6, 6.4, 3.6]], CORAL, 12);
  for (let i = 0; i < 4; i++) { const x = -5.7 + i * 3.8, h = [28.4, 29.4, 29, 27.6][i]; limb([v(x, h, -1), v(x, h, 5.4), v(x, h - 7.4, 6.6), v(x, h - 8, 3.4)], 1.95); }
  limb([v(7.2, 18.4, 1.5), v(6.4, 19.2, 6.6), v(-1.6, 18.6, 8.6)], 2.1); return s.done();
}
// a sword left standing in a rock, point down
function sword() {
  const s = new Shape(), v = (x, y, z) => new V(x, y, z), D = (y, w, t) => [v(-w, y, 0), v(0, y, t), v(w, y, 0), v(0, y, -t)]; s.loft([[-3, 3.6, 3.2], [2.2, 3, 2.6], [4, 1.7, 1.5]], STONE, 7);
  s.span(D(2.5, 1.15, .32), D(18, 1.7, .5), BLADE); s.span(D(17.7, 3.7, .8), D(19, 4.3, .9), IRON); s.box(0, 17.4, 0, 2.2, 2, 1.5, BLADE); s.loft([[18.9, .55, .55], [25, .5, .5]], RED, 8); s.blob(0, 25.6, 0, 1, 1, BLADE, 8); return s.done();
}
export function markGeos(geos) { geos.l_ropes = ropes(); geos.l_fist = fist(); geos.l_sword = sword(); geos.l_beach = beach(); geos.l_palm = palm(); geos.l_hall = hall(); geos.l_cherry = cherry(); geos.l_stand = stand(); }

// calls put(which of MARKS, foot, up, front, scale, seed) for everything that stands on the sites
export function furnish(sites, put) {
  sites.forEach((s, i) => {
    const at = (m, a, b, fa, fb, k = 1, hue = [.3, .7, .1][i % 3]) => put(m, s.u.clone().multiplyScalar(s.D - LAWN[s.kind][1]).addScaledVector(s.e, a).addScaledVector(s.n, b), s.u, s.e.clone().multiplyScalar(fa).addScaledVector(s.n, fb), k, [.5, hue, .5]);
    if (s.kind === 'isle') { at(3, -2, -20, .12, 1, 1, .7); at(4, -23, -12, -.5, 1, 1.1); at(4, 20, -17, .3, 1, 1.15); at(4, 27, -8, 1, -.4, .7); } else if (s.kind === 'hall') at(0, 0, -25, 0, 1); else if (s.kind === 'cherry') at(1, 0, -21, 0, 1);
    else if (s.kind === 'strike') { at(6, 0, -58, 0, 1, 1.15); for (const [a, b, fa, fb] of [[-39, 39, 0, -1], [39, 39, -1, 0], [39, -39, 0, 1], [-39, -39, 1, 0]]) at(5, a, b, fa, fb); }
    else if (s.kind === 'blade') { at(7, 0, -58, 0, 1, 2.1); for (let k = 0; k < 10; k++) { const t = -Math.PI / 2 + (k - 4.5) * .53, c = Math.cos(t), d = Math.sin(t); at(7, c * 38, d * 38, -c, -d, .8 + (k * 7 % 5) * .07); } } // open to the front
    else if (s.kind === 'tourney') { at(0, 0, -68, 0, 1, 1.1); for (const k of [-1, 1]) for (let j = 0; j < 4; j++) at(2, k * 64, -33 + j * 22, -k, 0); }
  });
}
