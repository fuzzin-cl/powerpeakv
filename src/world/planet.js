// Voxel planet: storage, carving, queries, async meshing.
import * as THREE from 'three';
import { reseed, R0, HN, VOX, CS, S, CW, NC, ORG, Q, CORE_R, LAVA_R, CITY_R, CITY_N, rawHeight, sampleMap, faceDir, dirFace, ss, cell, cellAt, heightAt, padDist, ARENA, PAD, TILED } from './heightfield.js';
import { mesh } from './mesh.js';
import { BIG, K } from './size.js';
import { PLACES, LAWN } from './landmarks.js';
import { moon, MOON_R } from './gravity.js';
const S2 = S * S, HALF = S * VOX * .8661, mod = (a, n) => ((a % n) + n) % n;
export const DRY_N = BIG ? 176 : 128;
const _dv = new THREE.Vector3(), _dq = new THREE.Quaternion();

class Pool {
  constructor(n) { this.cb = new Map(); this.id = 0; this.w = [...Array(n)].map(() => { const w = BIG ? new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: 'big' }) : new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = e => { w.load--; const f = this.cb.get(e.data.id); this.cb.delete(e.data.id); f(e.data); }; return w; }); }
  run(msg, tr = [], w) { w ||= this.w.reduce((a, b) => b.load < a.load ? b : a); w.load++; return new Promise(r => { msg.id = ++this.id; this.cb.set(msg.id, r); w.postMessage(msg, tr); }); }
  get busy() { return this.cb.size; }
}

export class Planet {
  constructor() {
    this.group = new THREE.Group(); this.chunks = new Array(NC ** 3).fill(null); this.queue = []; this.qh = 0; this.dirty = new Set();
    this.removed = 0; this.boiled = 0; this.volume = 4 / 3 * Math.PI * R0 ** 3; this.pool = new Pool(Math.min(8, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)));
  }
  pickCities() {  // start city sits on a coast, the rest spread out
    const cand = []; const N = 1500;
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)], h = rawHeight(...d); if (h < 2 || h > 60 || Math.abs(y) > .75) continue;
      let sea = 0, mt = 0; const e = new THREE.Vector3(...d), t = new THREE.Vector3(0, 1, 0).cross(e).normalize(), b = e.clone().cross(t);
      for (let k = 0; k < 16; k++) { const q = e.clone().addScaledVector(t, Math.cos(k * .3927) * (.36 + (k % 2) * .16) / K).addScaledVector(b, Math.sin(k * .3927) * (.36 + (k % 2) * .16) / K).normalize(), g = rawHeight(q.x, q.y, q.z); if (g < -8) sea++; if (g > 60) mt++; }
      cand.push({ d, s: -Math.abs(sea - 5) - Math.abs(mt - 5) * .8 - h * .02 });
    }
    cand.sort((a, b) => b.s - a.s); const out = [];
    for (const c of cand) { if (out.every(o => o[0] * c.d[0] + o[1] * c.d[1] + o[2] * c.d[2] < (BIG ? .72 : .55))) out.push(c.d); if (out.length === CITY_N) break; }
    return out;
  }
  pickArena() { // beside the first city, on the driest and flattest side
    const V = THREE.Vector3, c = new V(...this.cities[0]), t = new V(0, 1, 0).cross(c).normalize(), b = c.clone().cross(t), ang = 690 / R0; let best = 1e9;
    for (let k = 0; k < 32; k++) {
      const a = k * Math.PI / 16, w = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), u = c.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang)).normalize(), e = c.clone().addScaledVector(u, -c.dot(u)).normalize(), n = u.clone().cross(e); let s = 0; for (const o of this.cities) if (u.x * o[0] + u.y * o[1] + u.z * o[2] > Math.cos(680 / R0)) s += 5000; // clear of every other city too
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = u.clone().addScaledVector(e, i * .17 / K).addScaledVector(n, j * .17 / K).normalize(), h = rawHeight(q.x, q.y, q.z); s += h < 2 ? 40 : Math.abs(h - 12); }
      if (s < best) { best = s; this.arena = { u, e, n }; }
    }
    const { u, e, n } = this.arena; this.arenaA = [u, e, n].flatMap(v => v.toArray());
  }
  pickPads() { // places for the trainers of the battle royale (landmarks.js), as far apart as dry land allows, clear of the cities and the big arena
    const V = THREE.Vector3, cand = [], N = BIG ? 4800 : 2400, near = (d, o, r) => d.x * o[0] + d.y * o[1] + d.z * o[2] > Math.cos(r / R0), kinds = PLACES.flatMap(([k, n]) => Array(BIG ? n * 2 : n).fill(k)), S = this.sites = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963, u = new V(r * Math.cos(a), y, r * Math.sin(a)); if (Math.abs(y) > .96 || this.cities.some(c => near(u, c, CITY_R + PAD * 1.5 + 60)) || near(u, this.arenaA, ARENA * 1.42 + PAD * 1.5 + 90)) continue;
      const e = new V(0, 1, 0).cross(u).normalize(), n = u.clone().cross(e); let lo = 1e9, hi = -1e9, sum = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const q = u.clone().addScaledVector(e, j * .08 / K).addScaledVector(n, k * .08 / K).normalize(), h = heightAt(q.x, q.y, q.z, this.cities, this.arenaA); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h / 9; }
      cand.push({ u, e, n, h: sum, bad: (hi - lo) * .012 + Math.max(0, 2 - lo) * .03 });
    }
    for (const kind of kinds) { let best = null, bs = -1e9; if (kind === 'isle') for (const c of cand) { // out in the water, with no coast near enough to grow together with
      if (c.h > -5) continue; let d = .4, hi = -99; for (const p of S) d = Math.min(d, c.u.angleTo(p.u)); for (let k = 0; k < 16; k++) { const r = (k & 1 ? 95 : 170) / R0, q = c.u.clone().addScaledVector(c.e, Math.cos(k * .3927) * r).addScaledVector(c.n, Math.sin(k * .3927) * r).normalize(); hi = Math.max(hi, heightAt(q.x, q.y, q.z, this.cities, this.arenaA)); } const s = d - Math.max(0, hi + 4) * .05; if (s > bs) { bs = s; best = c; }
    } if (!best) for (const c of cand) { let d = 1.6; for (const p of S) d = Math.min(d, c.u.angleTo(p.u)); const s = d - c.bad - Math.max(0, 235 / R0 - d) * 20; /* never so close that one spoils the ground of the next */ if (s > bs) { bs = s; best = c; } } const D = R0 + Math.max(7, Math.min(40, best.h)); S.push({ ...best, kind, D, spot: kind === 'tourney' ? best.u.clone().multiplyScalar(D).addScaledVector(best.n, 62).normalize() : best.u }); } // at the tournament grounds the trainer waits outside, on the open side
    this.pads = S.filter(p => p.kind === 'arena');
    this.padsA = S.map(p => [...[p.u, p.e, p.n].flatMap(v => v.toArray()), p.D, ...LAWN[p.kind], +(p.kind === 'isle')]);
  }
  padGap(x, y, z, floor) { let d = 1e9; for (let i = floor ? TILED : this.padsA.length; i--;) { const p = this.padsA[i]; d = Math.min(d, padDist(x, y, z, p) - (floor ? 0 : p[10] - 8)); } return d - PAD; } // how far outside the nearest of them. floor: only the tiled ones, without the lawn around them
  async init(progress, seed = 1337) {
    for (let i = 0; i < 40; i++, seed = seed * 16807 % 2147483647) { reseed(seed); this.cities = this.pickCities(); if (this.cities.length === CITY_N) break; } this.seed = seed; this.pickArena(); this.pickPads(); await Promise.all(this.pool.w.map(w => this.pool.run({ t: 'seed', s: seed }, [], w))); const M = HN + 1, F = M * M;
    this.H = new Float32Array(6 * F); this.B = new Float32Array(6 * F); let done = 0;
    await Promise.all([0, 1, 2, 3, 4, 5].map(f => this.pool.run({ t: 'face', f, cities: this.cities, arena: this.arenaA, pads: this.padsA }).then(r => { this.H.set(r.h, f * F); this.B.set(r.b, f * F); progress(++done / 6 * .4); })));
    const imgs = []; for (let f = 0; f < 6; f++) {
      const a = new Uint16Array(HN * HN * 2), o = f * F, hf = THREE.DataUtils.toHalfFloat;
      for (let j = 0, i = 0; j < HN; j++) for (let k = 0; k < HN; k++, i += 2) { const q = o + j * M + k; a[i] = hf((this.H[q] + this.H[q + 1] + this.H[q + M] + this.H[q + M + 1]) / 4); a[i + 1] = hf(this.B[q]); }
      imgs.push(new THREE.DataTexture(a, HN, HN, THREE.RGFormat, THREE.HalfFloatType));
    }
    this.heightTex = this.cube(imgs, THREE.RGFormat, THREE.HalfFloatType);
    this.dry = [...Array(6)].map(() => new Uint8Array(DRY_N * DRY_N * 2));   // r: sea boiled, g: lava blown away
    this.dryTex = this.cube(this.dry.map(a => new THREE.DataTexture(a, DRY_N, DRY_N, THREE.RGFormat, THREE.UnsignedByteType)), THREE.RGFormat, THREE.UnsignedByteType);
    await Promise.all(this.pool.w.map(w => this.pool.run({ t: 'map', H: this.H }, [], w)));
    const jobs = []; done = 0; let total = 0;
    for (let z = 0; z < NC; z++) for (let y = 0; y < NC; y++) for (let x = 0; x < NC; x++) {
      const c = { x, y, z, i: x + y * NC + z * NC * NC, kind: 0, d: null, mesh: null, ver: 0, fly: false }; c.o = new THREE.Vector3(ORG + x * CW, ORG + y * CW, ORG + z * CW); c.c = c.o.clone().addScalar(CW / 2);
      this.chunks[c.i] = c; const r = c.c.length();
      if (r + 112 < R0 - 66) c.kind = 1; else if (r - 112 < R0 + 230) { total++; jobs.push(this.pool.run({ t: 'gen', x, y, z }).then(r => { c.kind = r.kind; c.d = r.d || null; if (r.mesh) this.setMesh(c, r.mesh); progress(.4 + .6 * ++done / total); })); }
    }
    await Promise.all(jobs);
  }
  // the moon is one more chunk, far out, with its own place in space
  async makeMoon(material) {
    const c = this.moon = { moon: true, i: -1, kind: 2, d: new Int8Array(S * S * S), mesh: null, ver: 0, fly: false, mat: material, lost: 0 }; c.o = moon.c.clone().addScalar(-CW / 2); c.c = moon.c.clone();
    for (let z = 0, i = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const v = (MOON_R - Math.hypot((x - 1) * VOX - CW / 2, (y - 1) * VOX - CW / 2, (z - 1) * VOX - CW / 2)) * Q; c.d[i] = v > 127 ? 127 : v < -127 ? -127 : v | 0 || -1; if (v > 0) c.lost--; }
    c.all = -c.lost; c.lost = 0; this.setMesh(c, (await this.pool.run({ t: 'mesh', d: c.d.slice() })).mesh);
  }
  get moonHealth() { return this.moon ? Math.max(0, 1 - this.moon.lost / this.moon.all) : 1; }
  onMoon(x, y, z) { // the ground, plus the solid things standing on it. null: not near it
    const c = this.moon; if (!c) return null; const a = x - c.o.x, b = y - c.o.y, e = z - c.o.z; if (!(a >= 0 && b >= 0 && e >= 0 && a < CW && b < CW && e < CW)) return null;
    let v = this.tri(c.d, a / VOX + 1, b / VOX + 1, e / VOX + 1); for (const q of moon.props) if (q.alive && q.r) { const w = q.r - Math.hypot(x - q.p.x, y - q.p.y, z - q.p.z); if (w > v) v = Math.min(8, w); } return v;
  }
  cube(imgs, fmt, type) { const t = new THREE.CubeTexture(imgs); t.format = fmt; t.type = type; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  setMesh(c, m) {
    if (!m) { if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; } return; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CW / 2, CW / 2, CW / 2), HALF);
    if (c.mesh) { c.mesh.geometry.dispose(); c.mesh.geometry = g; }
    else { c.mesh = new THREE.Mesh(g, c.mat || this.material); c.mesh.position.copy(c.o); c.mesh.matrixAutoUpdate = false; c.mesh.updateMatrix(); c.mesh.updateMatrixWorld(true); c.mesh.castShadow = c.mesh.receiveShadow = true; this.group.add(c.mesh); }
  }
  // ---- break-up
  setParts(c, r) {
    if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; } for (const m of c.parts || []) { m.parent.remove(m); m.geometry.dispose(); } c.parts = []; if (!r.pos) return;
    const P = new THREE.BufferAttribute(r.pos, 3), N = new THREE.BufferAttribute(r.nor, 4, true); for (const q of r.parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setIndex(new THREE.BufferAttribute(q.idx, 1)); g.boundingSphere = new THREE.Sphere(c.c.clone(), HALF); const m = new THREE.Mesh(g, this.shardMat); m.castShadow = m.receiveShadow = true; this.frags[q.f].g.add(m); c.parts.push(m); }
  }
  async crack(focus) { let sd = this.seed % 2147483646 + 1; const rnd = this.rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, dir = () => new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); // the same planet always breaks the same way
    // cut every remaining chunk along the fracture planes, nearest first
    this.locked = true; const S = this.seeds = []; for (let i = 0; i < 10; i++) { const y = 1 - 2 * (i + .5) / 10, r = Math.sqrt(1 - y * y), a = i * 2.399963 + .4; S.push(new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)).add(dir().multiplyScalar(.12)).setLength(660 * K)); } S.push(new THREE.Vector3(1, 2, 1));
    const s = this.sf = new Float32Array(S.flatMap(v => [v.x, v.y, v.z])); this.frags = S.map((s, i) => { const g = new THREE.Group(); this.group.add(g); return { i, s, g, off: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), c: s.clone(), v: new THREE.Vector3(), ax: dir(), w: 0, R: (i === 10 ? 460 : 780) * K }; });
    while (this.qh < this.queue.length || this.dirty.size || this.pool.busy) await new Promise(r => setTimeout(r, 30));
    await Promise.all(this.pool.w.map(w => this.pool.run({ t: 'seeds', s }, [], w))); const L = this.chunks.filter(c => { if (c.kind === 0) return false; if (c.kind === 2) return true; cellAt(c.c.x, c.c.y, c.c.z, s); return cell.w < HALF * 1.35 + 40; }).sort((a, b) => a.c.distanceToSquared(focus) - b.c.distanceToSquared(focus)); let i = 0;
    const lane = async () => { while (i < L.length) { const c = L[i++], d = c.kind === 2 ? c.d.slice() : null, r = await this.pool.run({ t: 'shard', d, o: c.o.toArray(), gap: 7 }, d ? [d.buffer] : []); c.kind = r.kind; c.d = r.d || null; this.setParts(c, r); } }; await Promise.all(Array.from({ length: this.pool.w.length * 2 }, lane));
  }
  split() { this.broken = true; this.locked = false; this.age = 0; for (const f of this.frags) { f.w = f.i === 10 ? .05 : .02 + this.rnd() * .05; f.v.copy(f.s).normalize().multiplyScalar(f.i === 10 ? 0 : (270 + this.rnd() * 90) * K); } }
  drift(dt) { this.age += dt; for (const f of this.frags) { const k = Math.exp(-dt * .5), sp = f.v.length(); if (sp > 2) f.v.multiplyScalar(k); f.off.addScaledVector(f.v, dt); f.q.premultiply(_dq.setFromAxisAngle(f.ax, f.w * dt * (.25 + Math.exp(-this.age * .3)))); f.qi.copy(f.q).invert(); f.c.copy(f.s).add(f.off); f.g.quaternion.copy(f.q); f.g.position.copy(f.c).sub(_dv.copy(f.s).applyQuaternion(f.q)); } }
  sample(x, y, z) {
    const m = this.onMoon(x, y, z); if (m !== null) return m;
    if (!this.broken) return this.raw(x, y, z); let b = -8; for (const f of this.frags) { _dv.set(x - f.c.x, y - f.c.y, z - f.c.z); if (_dv.lengthSq() > f.R * f.R) continue; _dv.applyQuaternion(f.qi).add(f.s); const v = this.raw(_dv.x, _dv.y, _dv.z); if (v > b && cellAt(_dv.x, _dv.y, _dv.z, this.sf) === f.i) { b = v; if (v > 7) break; } } return b;
  }
  cull(cam) { // hide chunks beyond the horizon
    if (this.broken) return;
    const L = cam.length(), a = Math.acos(Math.min(1, (R0 - 70) / Math.max(L, R0 - 69))), ux = cam.x / L, uy = cam.y / L, uz = cam.z / L;
    for (const c of this.chunks) if (c.mesh) { const r = c.c.length(); if (r < R0 - 140 || this.health < .5) { c.mesh.visible = true; continue; } const b = Math.acos(Math.min(1, (R0 - 70) / Math.max(R0 - 69, r + 112))); c.mesh.visible = (c.c.x * ux + c.c.y * uy + c.c.z * uz) / r > Math.cos(Math.min(3.1, a + b + .12)); }
  }
  // ---- queries. returns approx signed distance in units, + = solid, clamped to about +-8
  raw(x, y, z) {
    const gx = (x - ORG) / CW, gy = (y - ORG) / CW, gz = (z - ORG) / CW, cx = Math.floor(gx), cy = Math.floor(gy), cz = Math.floor(gz);
    if (cx < 0 || cy < 0 || cz < 0 || cx >= NC || cy >= NC || cz >= NC) return -8;
    const c = this.chunks[cx + cy * NC + cz * NC * NC]; if (c.kind === 0) return -8; if (c.kind === 1) return 8;
    return this.tri(c.d, (gx - cx) * CS + 1, (gy - cy) * CS + 1, (gz - cz) * CS + 1);
  }
  tri(d, a, b, e) {
    const i = a | 0, j = b | 0, k = e | 0, s = a - i, t = b - j, w = e - k, o = i + j * S + k * S2;
    const f = (o) => (d[o] * (1 - s) + d[o + 1] * s) * (1 - t) + (d[o + S] * (1 - s) + d[o + S + 1] * s) * t;
    return (f(o) * (1 - w) + f(o + S2) * w) / Q;
  }
  solid(p) { return this.sample(p.x, p.y, p.z); }
  normal(p, out) {
    const e = 2.5; out.set(this.sample(p.x - e, p.y, p.z) - this.sample(p.x + e, p.y, p.z), this.sample(p.x, p.y - e, p.z) - this.sample(p.x, p.y + e, p.z), this.sample(p.x, p.y, p.z - e) - this.sample(p.x, p.y, p.z + e));
    if (out.lengthSq() < 1e-6) out.copy(p); return out.normalize();
  }
  raycast(o, d, max, step = 3) {
    let t = 0; if (this.sample(o.x, o.y, o.z) > 0) return 0;
    while (t < max) {
      const v = this.sample(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
      if (v > 0) { let a = t - step, b = t; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (this.sample(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m) > 0) b = m; else a = m; } return b; }
      t += v < -7.5 ? 6 : step;
    }
    return -1;
  }
  h0(x, y, z) { return sampleMap(this.H, x, y, z); }
  biome(x, y, z) { return sampleMap(this.B, x, y, z); }
  dryAt(p, ch = 0) { dirFace(p.x, p.y, p.z); return 0, this.dryRead(p, ch); }
  dryRead(p, ch) { const f = dirFace(p.x, p.y, p.z), i = Math.min(DRY_N - 1, (f[1] * .5 + .5) * DRY_N | 0), j = Math.min(DRY_N - 1, (f[2] * .5 + .5) * DRY_N | 0); return this.dry[f[0]][(j * DRY_N + i) * 2 + ch] / 255; }
  seaLevel(p) { // radius of water under/over p, or 0 where there is none
    if (this.broken) return 0; const l = p.length(), h = this.h0(p.x / l, p.y / l, p.z / l); return h > 3 || this.dryRead(p, 0) > .3 ? 0 : R0 - this.boiled;
  }
  get health() { return Math.max(0, 1 - this.removed * VOX ** 3 / (this.volume * .11 / K)); } // goes with the surface, so with the number of fighters, not with the volume

  // ---- carving
  carve(op) {
    const m = this.moon; if (m) { const s = op.sd(m.c.x, m.c.y, m.c.z); if (s < MOON_R * 1.8 + op.R * .5) { this.queue.push(m, op, s); if (!op.b) return; } }
    if (this.locked) return; if (this.broken) { // same cut, expressed in each fragment's own frame
      for (const f of this.frags) { const m = op.b ? op.a.clone().add(op.b).multiplyScalar(.5) : op.a, ex = op.b ? op.a.distanceTo(op.b) / 2 : 0; if (m.distanceTo(f.c) > f.R + op.R + ex) continue; const lc = p => p.clone().sub(f.c).applyQuaternion(f.qi).add(f.s), e = new THREE.Matrix4().compose(f.c, f.q, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-f.s.x, -f.s.y, -f.s.z)).elements; this.dig({ ...op, a: lc(op.a), b: op.b && lc(op.b), rim: 0, sd: (x, y, z) => op.sd(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]), own: f.i }); if (f.i < 10 && op.R > 20) f.v.addScaledVector(_dv.copy(f.c).sub(m).normalize(), op.R * .06); } return;
    }
    this.onCarve?.(op); this.dig(op); this.boil(op);
  }
  dig(op) {
    const rad = op.R; let a = op.a, b = op.b || op.a; const L = [];
    const lo = k => Math.max(0, Math.floor((Math.min(a[k], b[k]) - rad * 1.5 - VOX * 2 - ORG) / CW)), hi = k => Math.min(NC - 1, Math.floor((Math.max(a[k], b[k]) + rad * 1.5 + VOX * 2 - ORG) / CW));
    for (let z = lo('z'); z <= hi('z'); z++) for (let y = lo('y'); y <= hi('y'); y++) for (let x = lo('x'); x <= hi('x'); x++) {
      const c = this.chunks[x + y * NC + z * NC * NC]; if (c.kind === 0) continue;
      const s = op.sd(c.c.x, c.c.y, c.c.z); if (s > HALF + rad * .5 + 8) continue; L.push([s, c]);
    }
    L.sort((p, q) => p[0] - q[0]); for (const [s, c] of L) this.queue.push(c, op, s);
  }
  sphere(p, r, rim = 1) {
    if (r > 20) r *= 1 + .45 * (1 - this.health); // a wounded planet comes apart more easily
    if (!this.mirror) this.ball(p, r, rim); // online guests get the exact ball from the host
  }
  ball(p, r, rim) {
    const { x, y, z } = p, am = r * .1, f = 5.5 / r; // slightly lumpy bowl
    this.carve({ a: p.clone(), R: r, rim: rim * Math.min(6, r * .16), sd: (X, Y, Z) => { X -= x; Y -= y; Z -= z; return Math.sqrt(X * X + Y * Y + Z * Z) - r + am * (Math.sin(X * f + 1) * Math.sin(Y * f + 2) + Math.sin(Z * f + X * f * .6)); } });
  }
  capsule(p, q, r) {
    const a = p.clone(), b = q.clone(), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy + dz * dz || 1;
    this.carve({ a, b, R: r, rim: 0, sd: (X, Y, Z) => { X -= a.x; Y -= a.y; Z -= a.z; let t = (X * dx + Y * dy + Z * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; X -= dx * t; Y -= dy * t; Z -= dz * t; return Math.sqrt(X * X + Y * Y + Z * Z) - r; } });
  }
  // a flat slot swept from p to e, r to each side. Its walls must stay further apart than a cell is wide corner to corner (th over VOX * .87), or they pinch together into a row of diamonds
  slab(p, n, r, th, e = p) {
    const a = p.clone(), b = e.clone(), m = n.clone(), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy + dz * dz || 1;
    this.carve({ a, b, R: r, rim: 0, thin: true, sd: (X, Y, Z) => { X -= a.x; Y -= a.y; Z -= a.z; let t = (X * dx + Y * dy + Z * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; X -= dx * t; Y -= dy * t; Z -= dz * t; const h = X * m.x + Y * m.y + Z * m.z, q = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - h * h)); return Math.max(Math.abs(h) - th, q - r); } });
  }
  boil(op) {
    for (let ch = 0; ch < 2; ch++) {
      const RR = ch ? LAVA_R : R0, m = op.b ? op.a.clone().add(op.b).multiplyScalar(.5) : op.a; const pts = op.b ? [op.a, m, op.b] : [op.a]; let ch_ = false;
      if (op.thin) continue;
      for (const p of pts) {
        const l = p.length(), off = Math.abs(l - RR); if (off > op.R || l < 10) continue;
        const rr = Math.sqrt(op.R * op.R - off * off) * (ch ? 1.0 : 1.25); if (rr < 7) continue;
        const cx = p.x / l, cy = p.y / l, cz = p.z / l, o = [0, 0, 0], cosm = Math.cos(Math.min(3.1, rr * 1.35 / RR));
        for (let f = 0; f < 6; f++) for (let j = 0; j < DRY_N; j++) { // coarse reject by row
          for (let i = 0; i < DRY_N; i++) {
            if (!(i & 7)) { faceDir(f, (i + 4) / DRY_N * 2 - 1, (j + .5) / DRY_N * 2 - 1, o); if (o[0] * cx + o[1] * cy + o[2] * cz < cosm - .09) { i += 7; continue; } }
            faceDir(f, (i + .5) / DRY_N * 2 - 1, (j + .5) / DRY_N * 2 - 1, o); const c = o[0] * cx + o[1] * cy + o[2] * cz; if (c < cosm) continue;
            const d = Math.acos(Math.min(1, c)) * RR, v = 255 * ss(rr * 1.3, rr * .85, d), k = (j * DRY_N + i) * 2 + ch, w = this.dry[f][k];
            if (v > w) { if (!ch && this.h0(o[0], o[1], o[2]) < 0) this.boiled += (v - w) / 255 * .0009 * (128 / DRY_N) ** 2; this.dry[f][k] = v; ch_ = true; }
          }
        }
      }
      if (ch_) this.dryTex.needsUpdate = true;
    }
  }
  apply(c, op, s0) {
    const deep = c.c.length() < CORE_R + 230;
    if (!deep && !c.moon && op.own === undefined && s0 < -HALF - op.R * .22) { if (c.kind) { this.count(c); c.cut = true; c.kind = 0; c.d = null; this.dirty.add(c); } return; }
    if (c.kind === 0) return;
    if (c.kind === 1) { c.d = new Int8Array(S * S * S).fill(127); c.kind = 2; }
    const d = c.d, ox = c.o.x - VOX, oy = c.o.y - VOX, oz = c.o.z - VOX, sd = op.sd, rim = op.rim, R = op.R; let rem = 0, hit = false;
    for (let z = 0, i = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const v = d[i]; if (v === -127 && !rim) continue;
      const X = ox + x * VOX, Y = oy + y * VOX, Z = oz + z * VOX; let q = sd(X, Y, Z);
      if (q > 8) { // crater rim
        if (rim && q < R * .45 && v < 100 && v > -127) { const t = q / (R * .45); const n = v + rim * Q * .8 * (1 - t) * (1 - t); d[i] = n > 127 ? 127 : n; hit = true; }
        continue;
      }
      if (deep) { const r = Math.sqrt(X * X + Y * Y + Z * Z); if (r < CORE_R + 25) q += R * (r < CORE_R ? .62 : .62 * (1 - (r - CORE_R) / 25)); }
      if (op.own !== undefined && !c.moon && cellAt(X, Y, Z, this.sf) !== op.own) continue; let n = q * Q; n = n > 127 ? 127 : n < -127 ? -127 : n | 0; if (n === 0) n = -1;
      if (n < v) { d[i] = n; hit = true; if (v > 0 && n <= 0 && x > 0 && y > 0 && z > 0 && x <= CS && y <= CS && z <= CS) rem++; }
    }
    if (c.moon) c.lost += rem; else this.removed += rem; if (hit) { c.cut = true; c.ver++; this.dirty.add(c); }
  }
  count(c) { if (c.kind === 1) { this.removed += CS ** 3; return; } let n = 0; for (let z = 1; z <= CS; z++) for (let y = 1; y <= CS; y++) for (let x = 1; x <= CS; x++) if (c.d[x + y * S + z * S2] > 0) n++; this.removed += n; }
  drain() { for (; this.qh < this.queue.length; this.qh += 3) this.apply(this.queue[this.qh], this.queue[this.qh + 1], this.queue[this.qh + 2]); this.queue.length = 0; this.qh = 0; } // everything that is waiting, now
  update(focus) {
    const t0 = performance.now(), left = (this.queue.length - this.qh) / 3, budget = left > 400 ? 9 : 5;
    while (this.qh < this.queue.length && performance.now() - t0 < budget) { this.apply(this.queue[this.qh], this.queue[this.qh + 1], this.queue[this.qh + 2]); this.qh += 3; }
    if (this.qh >= this.queue.length) { this.queue.length = 0; this.qh = 0; }
    if (!this.dirty.size || this.batch) return;
    const lst = [...this.dirty]; if (lst.length > 24) lst.sort((a, b) => a.c.distanceToSquared(focus) - b.c.distanceToSquared(focus));
    let room = this.pool.w.length * 2 - this.pool.busy; const todo = []; // what goes out together comes on screen together: chunks out of step with each other leave gaps to look through
    for (const c of lst) {
      if (c.kind === 2 && this.broken && !c.moon) { if (room <= 0) break; if (c.fly) continue; room--; c.fly = true; this.dirty.delete(c); const cp = c.d.slice(); this.pool.run({ t: 'shard', d: cp, o: c.o.toArray(), gap: 0 }, [cp.buffer]).then(r => { c.fly = false; this.setParts(c, r); }); continue; }
      if (c.fly) continue; if (c.kind === 2 && room-- <= 0) break; this.dirty.delete(c); c.fly = true; const job = c.job = (c.job || 0) + 1, cp = c.kind === 2 && c.d.slice();
      todo.push((cp ? this.pool.run({ t: 'mesh', d: cp }, [cp.buffer]) : Promise.resolve({})).then(r => () => { if (c.job !== job) return; c.fly = false; c.seen = r.d; this.setMesh(c, c.kind === 2 ? r.mesh : null); }));
    }
    if (todo.length) this.batch = Promise.all(todo).then(L => { this.batch = null; for (const f of L) f(); });
  }
  // A camera in a hole that was only just dug can still be inside the old mesh, and would look right through it. Then everything around it is brought up to date at once
  fresh(p, r = 1.4) {
    if (this.broken || this.locked || !this.dirty.size && !this.batch) return; const old = (x, y, z) => {
      const a = (x - ORG) / CW, b = (y - ORG) / CW, e = (z - ORG) / CW, i = Math.floor(a), j = Math.floor(b), k = Math.floor(e); if (i < 0 || j < 0 || k < 0 || i >= NC || j >= NC || k >= NC) return false;
      const c = this.chunks[i + j * NC + k * NC * NC]; return (c.fly || this.dirty.has(c)) && (!c.seen || this.tri(c.seen, (a - i) * CS + 1, (b - j) * CS + 1, (e - k) * CS + 1) > 0);
    };
    if (!(old(p.x, p.y, p.z) || old(p.x - r, p.y, p.z) || old(p.x + r, p.y, p.z) || old(p.x, p.y - r, p.z) || old(p.x, p.y + r, p.z) || old(p.x, p.y, p.z - r) || old(p.x, p.y, p.z + r))) return;
    for (const c of this.chunks) if ((c.fly || this.dirty.has(c)) && Math.max(Math.abs(c.c.x - p.x), Math.abs(c.c.y - p.y), Math.abs(c.c.z - p.z)) < CW / 2 + 60) { c.job = (c.job || 0) + 1; c.fly = false; this.dirty.delete(c); c.seen = c.kind === 2 ? c.d.slice() : null; this.setMesh(c, c.kind === 2 ? mesh(c.d) : null); }
  }
}
