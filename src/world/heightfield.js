// Planet shape, shared by the main thread and the workers.
import { BIG, K } from './size.js';
export const R0 = Math.round(1000 * K), HN = BIG ? 704 : 512, VOX = 4, CS = 32, S = 34, CW = CS * VOX, NC = BIG ? 28 : 20, ORG = -NC * CW / 2, Q = 16;
export const LAVA_R = Math.round(640 * K), CORE_R = Math.round(330 * K), CITY_N = BIG ? 8 : 5, CITY_R = 235, BLOCK = 52, STREET = 11, CITY_H = 7;
export const ARENA = 240, ARENA_D = R0 + 10, APRON = 22, APRON_H = 3; // the starting arena: a truly flat square slab. Half its width, and how far its plane lies from the planet's centre. A lower stone step runs all the way round it: its width, and how far it lies below the floor
export const PAD = 44, PAD_OUT = 90, TILED = BIG ? 24 : 12; // the places of the trainers (landmarks.js): half the width of the flat square, how far its edge blends into the land, and how many have a tiled floor

const P = new Uint8Array(512);
export function reseed(s) { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1);[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
reseed(1337);
const G = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 1, 1, 0, -1, 1, 0, 0, -1, 1, 0, -1, -1];
const gr = (h, x, y, z) => { h = (h & 15) * 3; return G[h] * x + G[h + 1] * y + G[h + 2] * z; };
export function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); x -= xi; y -= yi; z -= zi;
  const X = xi & 255, Y = yi & 255, Z = zi & 255, u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(gr(P[AA], x, y, z), gr(P[BA], x - 1, y, z), u), l(gr(P[AB], x, y - 1, z), gr(P[BB], x - 1, y - 1, z), u), v),
    l(l(gr(P[AA + 1], x, y, z - 1), gr(P[BA + 1], x - 1, y, z - 1), u), l(gr(P[AB + 1], x, y - 1, z - 1), gr(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export const fbm = (x, y, z, o) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= .5; } return s; };
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export function rawHeight(x, y, z) {
  const wx = fbm(x * 1.7 + 9, y * 1.7, z * 1.7, 3) * .55, wy = fbm(x * 1.7, y * 1.7 + 5, z * 1.7, 3) * .55;
  const c = fbm(x * 1.35 + wx + 2.2, y * 1.35 + wy, z * 1.35 + 4.4, 5) * 2 + .06;
  if (c < 0) return -4 * ss(0, -.03, c) - 62 * ss(-.02, -.32, c);
  let h = 1 + 7 * ss(0, .05, c) + 12 * ss(.03, .4, c);
  h += (fbm(x * 9, y * 9, z * 9, 3) + .25) * 26 * ss(.05, .22, c);
  const mm = ss(-.02, .22, fbm(x * 2.1 + 20, y * 2.1, z * 2.1, 3)) * ss(.06, .24, c);
  if (mm > 0) { let a = .5, r = 0, f = 5.5; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(noise(x * f + i * 9, y * f, z * f)) * 1.9; r += a * n * n; a *= .48; f *= 2.05; } h += mm * Math.max(0, r - .22) * 260; }
  return h;
}
export const biomeAt = (x, y, z) => Math.min(1, Math.max(0, .5 + fbm(x * 2.6 + 50, y * 2.6, z * 2.6, 4) * 1.3));
// how far (x, y, z) is from the middle of the arena, square-wise. A: its up, east, north as nine numbers
export function arenaDist(x, y, z, A) { const q = x * A[0] + y * A[1] + z * A[2]; return q < .8 ? 1e9 : Math.max(Math.abs(x * A[3] + y * A[4] + z * A[5]), Math.abs(x * A[6] + y * A[7] + z * A[8])) * ARENA_D / q; }
// the small arenas: up, east, north and the distance of the floor from the planet's centre, then how far the level ground goes on past the floor and how far below it that lies, as twelve numbers. Returns the square-wise distance to the middle of this one. A thirteenth number marks an island, which is round with an uneven shore
export function padDist(x, y, z, A) { const q = x * A[0] + y * A[1] + z * A[2]; if (A[12] && q >= .97) { const a = x * A[3] + y * A[4] + z * A[5], b = x * A[6] + y * A[7] + z * A[8], t = Math.atan2(b, a); return Math.hypot(a, b) * A[9] / q * (1 + .08 * Math.sin(t * 3 + 1) + .05 * Math.sin(t * 5)); } return q < .97 ? 1e9 : Math.max(Math.abs(x * A[3] + y * A[4] + z * A[5]), Math.abs(x * A[6] + y * A[7] + z * A[8])) * A[9] / q; }
export function heightAt(x, y, z, cities, A, pads = []) {
  let h = rawHeight(x, y, z);
  for (const c of cities) {
    const d = x * c[0] + y * c[1] + z * c[2]; if (d < .8) continue;
    const a = Math.acos(Math.min(1, d)) * R0;
    if (a < CITY_R * 1.75) h += (CITY_H - h) * ss(CITY_R * 1.75, CITY_R * 1.06, a);
  }
  if (A) { const m = arenaDist(x, y, z, A), top = ARENA_D / (x * A[0] + y * A[1] + z * A[2]) - R0; if (m <= ARENA) return top; if (m <= ARENA + APRON) return top - APRON_H * Math.min(1, (m - ARENA) / 5); const low = APRON_H + 3 * Math.min(1, (m - ARENA - APRON) / 5); /* sloped, as the ground is too coarse for a clean upright edge */ if (m < ARENA + 170) h = top - low + (h - top + low) * ss(ARENA + APRON + 12, ARENA + 170, m); } // down over the step to the grass
  for (const p of pads) { const m = padDist(x, y, z, p); const out = PAD_OUT + p[10]; if (m > PAD + out) continue; const top = p[9] / (x * p[0] + y * p[1] + z * p[2]) - R0; if (p[12]) { if (m < 34) return top; const sand = top - (top + 1.5) * ss(34, 72, m); h = sand + (h - sand) * ss(64, PAD + out, m); continue; } if (m <= PAD) return top; const low = top - p[11] * Math.min(1, (m - PAD) / 5); h = low + (h - low) * ss(PAD + p[10], PAD + out, m); }
  return h;
}
export function faceDir(f, u, v, o) {
  let x, y, z;
  if (f === 0) { x = 1; y = -v; z = -u; } else if (f === 1) { x = -1; y = -v; z = u; } else if (f === 2) { x = u; y = 1; z = v; }
  else if (f === 3) { x = u; y = -1; z = -v; } else if (f === 4) { x = u; y = -v; z = 1; } else { x = -u; y = -v; z = -1; }
  const l = 1 / Math.sqrt(x * x + y * y + z * z); o[0] = x * l; o[1] = y * l; o[2] = z * l; return o;
}
export const fuv = [0, 0, 0];
export function dirFace(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) { if (x > 0) { fuv[0] = 0; fuv[1] = -z / ax; } else { fuv[0] = 1; fuv[1] = z / ax; } fuv[2] = -y / ax; }
  else if (ay >= az) { if (y > 0) { fuv[0] = 2; fuv[2] = z / ay; } else { fuv[0] = 3; fuv[2] = -z / ay; } fuv[1] = x / ay; }
  else { if (z > 0) { fuv[0] = 4; fuv[1] = x / az; } else { fuv[0] = 5; fuv[1] = -x / az; } fuv[2] = -y / az; }
  return fuv;
}
// fracture cells for the break-up: nearest seed + distance to the wall between the two nearest
export const cell = { i: 0, w: 0 };
export function cellAt(x, y, z, s) { // s: flat xyz seeds
  x += 16 * Math.sin(y * .021 + 1) + 7 * Math.sin(z * .06); y += 16 * Math.sin(z * .019 + 2) + 7 * Math.sin(x * .055); z += 16 * Math.sin(x * .023) + 7 * Math.sin(y * .058); let a = 1e12, b = 1e12, ia = 0, ib = 0;
  for (let i = 0, k = 0; i < s.length; i += 3, k++) { const p = x - s[i], q = y - s[i + 1], r = z - s[i + 2], d = p * p + q * q + r * r; if (d < a) { b = a; ib = ia; a = d; ia = k; } else if (d < b) { b = d; ib = k; } }
  const p = ia * 3, q = ib * 3; cell.i = ia; cell.w = (b - a) / (2 * Math.hypot(s[p] - s[q], s[p + 1] - s[q + 1], s[p + 2] - s[q + 2])); return ia;
}
const M = HN + 1;
export function sampleMap(map, x, y, z) {
  dirFace(x, y, z); const a = (fuv[1] * .5 + .5) * HN, b = (fuv[2] * .5 + .5) * HN;
  const i = Math.min(HN - 1, a | 0), j = Math.min(HN - 1, b | 0), s = a - i, t = b - j, o = fuv[0] * M * M + j * M + i;
  return (map[o] * (1 - s) + map[o + 1] * s) * (1 - t) + (map[o + M] * (1 - s) + map[o + M + 1] * s) * t;
}
