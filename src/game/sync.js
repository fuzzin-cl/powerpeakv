// Joining a fight that is already going: the host packs up everything that differs from a freshly built planet and match, the newcomer unpacks it.
// Falling debris, smoke and the like are left out. After this the ordinary snapshots and events carry on (net.js)
import * as THREE from 'three';
import { S, CS } from '../world/heightfield.js';
import { add } from './loot.js';
const S3 = S ** 3, V = THREE.Vector3;
const lists = G => [G.cities.items, ...G.trees.map(t => t.items), G.moon.items];
const pipe = async (b, T) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(T)).arrayBuffer());
export const settled = G => !G.planet.queue.length;
export function pack(G, match, fi, seat, team) { // returns a promise, but everything is copied before it returns
  const P = G.planet, F = G.fighters, T = G.trainers, cut = P.chunks.filter(c => c.cut), full = cut.filter(c => c.kind === 2), moon = P.moon.cut, L = lists(G), parts = [];
  const head = { match: { ...match, cast: F.map((f, i) => ({ i: f.slot, p: i === fi ? seat : f.seat, team: i === fi ? team : f.team, ai: i !== fi && f.seat < 0, kit: f.kit })) }, t: G.time, st0: G.st0, removed: P.removed, boiled: P.boiled, lost: G.cities.lost, spires: G.cities.spires, chunks: cut.map(c => [c.i, c.kind]), moon: moon ? P.moon.lost : -1, n: L.map(l => l.length),
    f: F.map(f => [f.kit, f.rar, f.kills, f.beat, f.place, f.back, f.hp, f.total, f.best]), bounty: F.indexOf(G.bounty), base: T.base || 0, on: T.L.map(t => t.on ? 1 : 0), more: T.L.slice(T.base || 0).map(t => [t.kind, t.tech, t.lv, t.u.toArray(), t.tall, t.fall]) };
  for (const c of full) parts.push(c.d.slice()); if (moon) parts.push(P.moon.d.slice()); parts.push(...P.dry.map(a => a.slice()), ...G.chart.scar.map(a => a.slice()), ...L.map(l => Uint8Array.from(l, o => o.alive ? 1 : 0)));
  const j = new TextEncoder().encode(JSON.stringify(head)), n = new Uint32Array([j.length]); return pipe(new Blob([n, j, ...parts]), new CompressionStream('gzip'));
}
export const toText = b => { let s = ''; for (let i = 0; i < b.length; i += 8190) s += btoa(String.fromCharCode(...b.subarray(i, i + 8190))); return s; }; // a multiple of three each, so the pieces join up
export async function unpack(text) { const s = atob(text), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); const r = await pipe(b, new DecompressionStream('gzip')), n = new DataView(r.buffer).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(r.subarray(4, 4 + n))), body: r.subarray(4 + n) }; }
// begin() sets the match up the usual way, in the middle: it looks at the ground, and what it knocks over is put right afterwards
export function apply(G, { head: h, body }, begin) {
  const P = G.planet; let at = 0; const take = n => body.subarray(at, at += n); if (h.n.join() !== lists(G).map(l => l.length).join()) throw Error('The host is running another version of the game.'); P.queue.length = 0; P.qh = 0;
  for (const [i, kind] of h.chunks) { const c = P.chunks[i]; c.kind = kind; c.d = kind === 2 ? new Int8Array(take(S3)) : null; c.cut = true; c.ver++; P.dirty.add(c); }
  if (h.moon >= 0) { const m = P.moon; m.d = new Int8Array(take(S3)); m.lost = h.moon; m.cut = true; m.ver++; P.dirty.add(m); }
  for (const a of P.dry) a.set(take(a.length)); P.dryTex.needsUpdate = true; for (const a of G.chart.scar) a.set(take(a.length)); G.chart.scarred = true; P.removed = h.removed; P.boiled = h.boiled; G.setTime(h.t);
  begin(h.match); for (const l of lists(G)) { const a = take(l.length); l.forEach((o, i) => { o.alive = !!a[i]; if (o.m?.isObject3D) o.m.visible = o.alive; }); } G.cities.lost = h.lost; G.cities.spires = h.spires; G.st0 = h.st0;
  h.f.forEach(([kit, rar, kills, beat, place, back, hp, total, best], i) => { const f = G.fighters[i]; Object.assign(f, { rar, kills, beat, place, back, hp, hpS: hp, total, best }); f.kit = kit; }); G.bounty = G.fighters[h.bounty] || null;
  const T = G.trainers; for (const [kind, tech, lv, u, tall, fall] of h.more) add(T, kind, tech, lv, new V(...u), tall).fall = fall; T.L.forEach((t, i) => { if (!h.on[i]) t.on = false; });
}
