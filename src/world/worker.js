import { reseed, R0, HN, VOX, CS, S, CW, ORG, Q, faceDir, heightAt, biomeAt, sampleMap, cell as cut, cellAt } from './heightfield.js';
import { mesh } from './mesh.js';
let H = null, SD = null;
function gen(cx, cy, cz) {
  const d = new Int8Array(S * S * S), ox = ORG + cx * CW - VOX, oy = ORG + cy * CW - VOX, oz = ORG + cz * CW - VOX;
  let i = 0, any = 0, all = 1;
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const px = ox + x * VOX, py = oy + y * VOX, pz = oz + z * VOX, r = Math.sqrt(px * px + py * py + pz * pz);
    let v; if (r < R0 - 75) v = 127; else if (r > R0 + 260) v = -127; else { v = (sampleMap(H, px, py, pz) - (r - R0)) * Q; v = v > 127 ? 127 : v < -127 ? -127 : v | 0; if (v === 0) v = -1; }
    d[i] = v; if (v > 0) any = 1; else all = 0;
  }
  return { d, kind: !any ? 0 : all ? 1 : 2 };
}
// split one chunk along the fracture planes; geometry comes back in planet space, one index list per fragment
function shard(m) {
  const d = m.d || new Int8Array(S * S * S).fill(127), [ox, oy, oz] = m.o; let i = 0, any = 0, all = 1;
  if (m.gap) for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { if (d[i] > -127) { cellAt(ox + (x - 1) * VOX, oy + (y - 1) * VOX, oz + (z - 1) * VOX, SD); let q = (cut.w - m.gap) * Q; q = q > 127 ? 127 : q < -127 ? -127 : q | 0; if (q === 0) q = -1; if (q < d[i]) d[i] = q; } if (d[i] > 0) any = 1; else all = 0; }
  if (m.gap && (!any || all)) return { kind: any ? 1 : 0 };
  const g = mesh(d), parts = []; if (g) { const P = g.pos, own = new Uint8Array(P.length / 3); for (let k = 0; k < own.length; k++) { P[k * 3] += ox; P[k * 3 + 1] += oy; P[k * 3 + 2] += oz; own[k] = cellAt(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], SD); } const L = {}; for (let k = 0; k < g.idx.length; k += 3) (L[own[g.idx[k]]] ||= []).push(g.idx[k], g.idx[k + 1], g.idx[k + 2]); for (const f in L) parts.push({ f: +f, idx: new Uint16Array(L[f]) }); }
  return { kind: 2, d, pos: g?.pos, nor: g?.nor, parts };
}
const send = (m, r) => { const t = [];['d'].forEach(k => r[k] && t.push(r[k].buffer)); if (r.mesh) t.push(r.mesh.pos.buffer, r.mesh.nor.buffer, r.mesh.idx.buffer); postMessage({ id: m.id, ...r }, t); };
onmessage = ({ data: m }) => {
  if (m.t === 'seed') { reseed(m.s); postMessage({ id: m.id }); }
  else if (m.t === 'face') {
    const M = HN + 1, h = new Float32Array(M * M), b = new Float32Array(M * M), o = [0, 0, 0];
    for (let j = 0, i = 0; j < M; j++) for (let k = 0; k < M; k++, i++) { faceDir(m.f, k / HN * 2 - 1, j / HN * 2 - 1, o); h[i] = heightAt(o[0], o[1], o[2], m.cities, m.arena, m.pads); b[i] = biomeAt(o[0], o[1], o[2]); }
    postMessage({ id: m.id, h, b }, [h.buffer, b.buffer]);
  } else if (m.t === 'map') { H = m.H; postMessage({ id: m.id }); }
  else if (m.t === 'seeds') { SD = m.s; postMessage({ id: m.id }); }
  else if (m.t === 'shard') { const r = shard(m), t = []; if (r.d) t.push(r.d.buffer); if (r.pos) t.push(r.pos.buffer, r.nor.buffer); postMessage({ id: m.id, ...r }, t); }
  else if (m.t === 'gen') { const r = gen(m.x, m.y, m.z); send(m, r.kind === 2 ? { kind: 2, mesh: mesh(r.d), d: r.d } : { kind: r.kind }); }
  else send(m, { mesh: mesh(m.d), d: m.d });
};
