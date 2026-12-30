import { reseed, R0, HN, VOX, CS, S, CW, ORG, Q, faceDir, heightAt, biomeAt, sampleMap, cell as cut, cellAt } from './heightfield.js';
let H = null, SD = null;
const C = S - 1, cell = new Int32Array(C * C * C);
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
// naive surface nets on a 34^3 sample block (1 sample of overlap each side)
function mesh(d) {
  const pos = [], nor = [], idx = []; let n = 0; const S2 = S * S;
  for (let z = 0, ci = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++, ci++) {
    const o = x + y * S + z * S2;
    const a = d[o], b = d[o + 1], c = d[o + S], e = d[o + S + 1], f = d[o + S2], g = d[o + S2 + 1], h = d[o + S2 + S], k = d[o + S2 + S + 1];
    const m = (a > 0) + (b > 0) + (c > 0) + (e > 0) + (f > 0) + (g > 0) + (h > 0) + (k > 0);
    if (m === 0 || m === 8) { cell[ci] = -1; continue; }
    let sx = 0, sy = 0, sz = 0, q = 0, t;
    const E = (p, r) => { if ((p > 0) !== (r > 0)) { t = p / (p - r); q++; return 1; } return 0; };
    if (E(a, b)) { sx += t; } if (E(c, e)) { sx += t; sy++; } if (E(f, g)) { sx += t; sz++; } if (E(h, k)) { sx += t; sy++; sz++; }
    if (E(a, c)) { sy += t; } if (E(b, e)) { sy += t; sx++; } if (E(f, h)) { sy += t; sz++; } if (E(g, k)) { sy += t; sx++; sz++; }
    if (E(a, f)) { sz += t; } if (E(b, g)) { sz += t; sx++; } if (E(c, h)) { sz += t; sy++; } if (E(e, k)) { sz += t; sx++; sy++; }
    pos.push((x - 1 + sx / q) * VOX, (y - 1 + sy / q) * VOX, (z - 1 + sz / q) * VOX);
    let nx = a + c + f + h - b - e - g - k, ny = a + b + f + g - c - e - h - k, nz = a + b + c + e - f - g - h - k; const l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    nor.push(nx * l, ny * l, nz * l, 0); cell[ci] = n++;
  }
  if (!n) return null;
  const st = [1, C, C * C], ss = [1, S, S2];
  for (let z = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const o = x + y * S + z * S2, c = x + y * C + z * C * C, s = d[o] > 0, p = [x, y, z];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, e = (a + 2) % 3;
      if (p[a] < 1 || p[a] > CS || p[b] < 1 || p[e] < 1 || p[b] > CS || p[e] > CS) continue;
      if (s === (d[o + ss[a]] > 0)) continue;
      const A = cell[c - st[b] - st[e]], B = cell[c - st[e]], D = cell[c], F = cell[c - st[b]];
      if (s) idx.push(A, B, D, A, D, F); else idx.push(A, D, B, A, F, D);
    }
  }
  if (!idx.length) return null;
  return { pos: new Float32Array(pos), nor: new Int8Array(nor), idx: new Uint16Array(idx) };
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
  else send(m, { mesh: mesh(m.d) });
};
