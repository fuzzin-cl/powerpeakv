// Voxels to triangles. Runs in the workers, and on the main thread for the few chunks that cannot wait (planet.js, fresh)
import { VOX, CS, S } from './heightfield.js';
const C = S - 1, cell = new Int32Array(C * C * C);
// naive surface nets on a 34^3 sample block (1 sample of overlap each side)
export function mesh(d) {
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
