// Sound design without samples: every effect is rendered sample by sample, in several takes, by foley.worker.js. Pure maths, so it also runs in node.
export const SR = 44100;
const TAU = Math.PI * 2, { sin, exp, tanh, min, max, random, PI, tan, floor } = Math;
const rnd = (a, b) => a + (b - a) * random(), N = s => floor(s * SR), geo = (a, b, k) => a * (b / a) ** k;
const buf = s => new Float32Array(N(s));
const fill = (s, fn) => { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = fn(i / SR, i); return b; };
const white = () => random() * 2 - 1;
const env = (t, atk, dec) => (t < atk ? t / atk : 1) * exp(-max(0, t - atk) / dec);

// state variable filter; f may be a function of time. out: 0 low, 1 band, 2 high
function filt(x, f, q, out = 0) {
  const y = new Float32Array(x.length), fn = typeof f === 'function', k = 1 / q; let a = 0, b = 0, g = 0, h = 0;
  for (let i = 0; i < x.length; i++) {
    if (!(i & 15) && (fn || !i)) { g = tan(PI * min(.45, max(10, fn ? f(i / SR) : f) / SR)); h = 1 / (1 + g * (g + k)); }
    const v3 = x[i] - b, v1 = h * a + g * h * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
    y[i] = out === 0 ? v2 : out === 1 ? v1 * k : x[i] - k * v1 - v2;
  } return y;
}
const drive = (x, d) => { const n = tanh(d); for (let i = 0; i < x.length; i++) x[i] = tanh(x[i] * d) / n; return x; };
// sine whose pitch falls from f0 to f1; driven so small speakers still get the harmonics
const thump = (s, f0, f1, fall, dec, d = 1.5) => { let p = 0; return drive(fill(s, t => { p += (f1 + (f0 - f1) * exp(-t / fall)) / SR; return sin(TAU * p) * env(t, .0012, dec); }), d); };
// comb whose delay glides: the jet / flanger sweep that makes noise sound like energy
function jet(x, d0, d1, fb) { const y = new Float32Array(x.length), n = x.length; for (let i = 0; i < n; i++) { const d = geo(d0, d1, i / n) * SR, j = i - d, k = floor(j); y[i] = x[i] + (k > 0 ? (y[k] + (y[k + 1] - y[k]) * (j - k)) * fb : 0); } return y; }
// bank of ringing partials [ratio, gain, decay]
const bell = (s, f, parts, bend = 0) => { const P = parts.map(p => [...p, random()]); return fill(s, t => { let v = 0; for (const [r, g, d, ph] of P) v += sin(TAU * (f * r * (t + bend * (1 - exp(-t * 18)) / 18) + ph)) * g * exp(-t / d); return v * min(1, t / .0006); }); };
// slowly wandering 0..1 curve: turbulence
const drift = rate => { let a = random(), b = random(), k = 0; return () => { k += rate / SR; if (k >= 1) { k -= 1; a = b; b = random(); } const e = k * k * (3 - 2 * k); return a + (b - a) * e; }; };

class Mix {
  constructor(s, ring = false) { this.ring = ring; this.L = buf(s); this.R = buf(s); this.S = buf(s); }
  add(x, g, { at = 0, pan = 0, send = 0 } = {}) { const o = N(at), l = g * min(1, 1 - pan), r = g * min(1, 1 + pan), n = min(x.length, this.L.length - o), f = this.ring ? 0 : min(n * .3, N(.12)); for (let i = 0; i < n; i++) { const v = i > n - f ? x[i] * (n - i) / f : x[i]; // layers never end on a click
      this.L[o + i] += v * l; this.R[o + i] += v * r; this.S[o + i] += v * g * send; } return this; }
  wide(make, g, o = {}) { return this.add(make(), g * .75, { ...o, pan: -.7 }).add(make(), g * .75, { ...o, pan: .7 }); } // two different takes, left and right
  room(time, damp, g, pre = .01, size = 1) { // 8 line feedback delay network
    const D = [.0297, .0371, .0411, .0437, .0533, .0617, .0683, .0791].map(d => N(d * size)), B = D.map(d => new Float32Array(d)), lp = new Float64Array(8), G = D.map(d => 10 ** (-3 * d / SR / time)), v = new Float64Array(8), p = N(pre), S = filt(this.S, 140, .7, 2);
    for (let i = 0; i < S.length; i++) {
      let sum = 0; for (let j = 0; j < 8; j++) { lp[j] += (B[j][i % D[j]] - lp[j]) * damp; v[j] = lp[j] * G[j]; sum += v[j]; }
      const x = i >= p ? S[i - p] : 0; sum *= .25; for (let j = 0; j < 8; j++) B[j][i % D[j]] = x + v[j] - sum;
      this.L[i] += (v[0] - v[2] + v[4] - v[6]) * g; this.R[i] += (v[1] - v[3] + v[5] - v[7]) * g;
    } return this;
  }
  out(peak, d = 1) { // rumble filter, glue, level, fade
    const r = [this.L, this.R].map(x => filt(x, 28, .7, 2)); let m = 0; for (const x of r) for (const v of x) m = max(m, v < 0 ? -v : v);
    const n = this.L.length, f = N(.06), k = d / m, c = peak / tanh(d); for (const x of r) for (let i = 0; i < n; i++) x[i] = tanh(x[i] * k) * c * min(1, (n - 1 - i) / f); return r;
  }
}
// falling rubble: hundreds of small knocks, dense at first, big stones low and few
function rubble(m, g, at, len, count, lo, hi, send) {
  for (let i = 0; i < count; i++) {
    const t = at + len * random() ** 1.9, big = random() ** 2, f = geo(hi, lo, big) * rnd(.8, 1.25), d = .006 + big * .035, nz = filt(fill(d * 5, u => white() * env(u, .0004, d * .6)), f * 1.6, 1.4, 1);
    const kn = bell(d * 5, f, [[1, 1, d], [1.83, .6, d * .6], [2.71, .35, d * .4]]); for (let j = 0; j < kn.length; j++) kn[j] = kn[j] * .5 + nz[j] * 1.3;
    m.add(kn, g * (.25 + big) * rnd(.4, 1) * (1 - .75 * (t - at) / len), { at: t, pan: rnd(-.85, .85), send });
  }
}

// k: 0 jab, 1 finisher
export function hit(k) {
  const m = new Mix(.55 + k * .75), v = rnd(.9, 1.12);
  m.add(filt(fill(.012, t => white() * exp(-t / .0016)), 2600, .8, 2), .55);
  m.add(thump(.4 + k * .3, (230 + k * 40) * v, (62 - k * 18) * v, .018 + k * .012, .04 + k * .06, 2 + k), .5 + k * .12, { send: .15 });
  // skin and cloth: a few slaps landing milliseconds apart
  for (let i = 0, t = 0; i < 4 + k * 2; i++, t += rnd(.0025, .0075)) { const f = rnd(850, 2100) * v * (1 - i * .08); m.add(filt(fill(.09, u => white() * env(u, .0005, .009 + k * .007)), f, 1.1, 1), 1.5 * .82 ** i, { at: t, pan: rnd(-.5, .5), send: .7 }); }
  m.add(drive(filt(fill(.16, t => white() * env(t, .002, .028 + k * .02)), t => 700 * v * exp(-t * 14) + 160, 1.6), 3), .6, { send: .4 }); // meat
  if (k > .5) { // finisher: bone crack, then the air tearing open
    for (let i = 0; i < 9; i++) m.add(filt(fill(.03, u => white() * env(u, .0002, .003)), rnd(1400, 4200), 3, 1), rnd(.5, 1.2), { at: rnd(.004, .05), pan: rnd(-.6, .6), send: .4 });
    m.wide(() => jet(filt(fill(.6, t => white() * env(t, .012, .13)), t => 5200 * exp(-t * 6) + 500, 1.3, 1), .0006, .0065, .72), .8, { at: .012, send: .5 });
  }
  return m.room(.22 + k * .5, .55, .22 + k * .1, .006, .5 + k * .3).out(.95, 1.5 + k * .3);
}

export function guard() {
  const m = new Mix(1.1), f = rnd(430, 520), bend = rnd(.05, .12);
  m.add(thump(.25, 260, 85, .014, .05, 2), .6); m.add(filt(fill(.01, t => white() * exp(-t / .0012)), 3500, .8, 2), .5);
  // energy shield: glassy partials, each side tuned slightly apart so they shimmer, wobbling as the field settles
  for (const p of [-1, 1]) { const x = bell(1, f * (1 + p * .004), [[1, .5, .16], [1.52, .45, .13], [2.74, .5, .2], [4.13, .3, .15], [5.43, .28, .11], [7.9, .16, .07], [10.8, .1, .04]], bend); const r = rnd(34, 46); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= 1 - .55 * exp(-t * 5) * (.5 + .5 * sin(TAU * (r * t + 60 * t * exp(-t * 9) / 9))); } m.add(x, .5, { pan: p * .65, send: .5 }); }
  m.wide(() => jet(filt(fill(.4, t => white() * env(t, .001, .05)), t => 1500 + 5200 * exp(-t * 16), 2.4, 1), .0004, .0022, .8), .28, { send: .5 });
  for (let i = 0; i < 12; i++) m.add(filt(fill(.012, u => white() * exp(-u / .0014)), rnd(3500, 8000), 3, 1), rnd(.1, .3), { at: .02 + .28 * random() ** 1.7, pan: rnd(-.9, .9), send: .3 }); // sparks
  return m.room(.8, .6, .3, .008, .7).out(.8, 1.2);
}

// k: 0 thud, .5 blast, 1 mountain gone
export function boom(k) {
  const len = 1.3 + k * 3.6, m = new Mix(len), v = rnd(.92, 1.1);
  m.add(drive(filt(fill(.05, t => white() * exp(-t / (.003 + k * .006))), 1800 + 2500 * k, .7), 4), .7, { send: .5 });
  m.add(thump(min(len, .5 + k * 2.6), (120 + 40 * k) * v, (44 - k * 17) * v, .05 + k * .1, .11 + k * .42, 2.2 + k), .55);
  const blast = (at, g, s) => m.wide(() => { const w = drift(26 - k * 12), e = drift(7); return drive(filt(fill(s * 5, t => white() * env(t, .003 + k * .004, s) * (.45 + .8 * w() * (.4 + e()))), t => (90 + (3400 + k * 1800) * exp(-t / (s * .42))) * v, .8), 3.2); }, g, { at, send: .4 });
  blast(0, 1.15, .11 + k * .42); if (k > .3) blast(rnd(.06, .1), .7, .1 + k * .25); if (k > .7) { blast(rnd(.17, .24), .9, .5); m.add(thump(1.6, 95, 25, .12, .4, 3), .35, { at: rnd(.18, .23) }); }
  if (k > .3) m.wide(() => { const w = drift(9), e = drift(3); return filt(fill(len - .1, t => white() * env(t, .22, .35 + k * .75) * w() * (.5 + e())), t => 420 * exp(-t * .9) + 75, 1.1); }, 2.6 * k, { at: .08, send: .3 }); // rolling away
  rubble(m, .32 + k * .3, .05 + k * .12, .55 + k * 2.9, floor(22 + k * 210), 170, 1900, .3);
  return m.room(.5 + k * 2.4, .4 - k * .15, .2 + k * .12, .012 + k * .03, .8 + k * .9).out(.97, 1.6 + k * .7);
}

export function fire() { // beam leaving the hands
  const m = new Mix(2.6), v = rnd(.95, 1.06);
  m.add(drive(filt(fill(.06, t => white() * exp(-t / .006)), 5200, .7), 4), .6, { send: .5 });
  m.add(thump(1.5, 210 * v, 31, .09, .3, 3), .5);
  for (const s of [-1, 1]) { // the scream: two hot FM voices diving together
    let a = 0, b = 0, c = 0; const w = drift(19), x = fill(1.7, t => { const f = (88 + 620 * exp(-t * 7.5)) * v * (1 + s * .006) * (1 + .03 * (w() - .5)); a += f / SR; b += f * 1.502 / SR; c += f * .5 / SR; const i = 5.5 * exp(-t * 2.6) + .8; return sin(TAU * a + i * sin(TAU * b) + 1.2 * sin(TAU * c)) * env(t, .006, .4); });
    m.add(filt(drive(x, 2.6), t => 700 + 5200 * exp(-t * 3.2), 1.5), .6, { pan: s * .75, send: .6 });
  }
  m.wide(() => { const w = drift(38); return jet(filt(fill(2, t => white() * env(t, .012, .42) * (.5 + .7 * w())), t => 700 + 4600 * exp(-t * 2.4), 1, 1), .0004, .009, .78); }, .85, { send: .6 });
  for (let i = 0; i < 40; i++) m.add(filt(fill(.014, u => white() * exp(-u / .0016)), rnd(2200, 7500), 3, 1), rnd(.1, .4), { at: 1.3 * random() ** 1.6, pan: rnd(-.9, .9), send: .3 });
  return m.room(1.7, .4, .28, .02, 1.3).out(.95, 1.9);
}

export function beam() { // seamless 4 s loop: whole numbers of cycles everywhere, filters warmed up on a first pass
  const T = 4, n = N(T), cyc = f => Math.round(f * T) / T, twice = x => { const y = new Float32Array(n * 2); y.set(x); y.set(x, n); return y; }, tail = y => y.slice(n);
  const hiss = () => { const f = N(.5), x = new Float32Array(n + f).map(white), y = x.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f; y[i] = x[i] * k ** .5 + x[n + i] * (1 - k) ** .5; } return y; };
  const m = new Mix(T, true), lfo = (f, p) => t => .5 + .5 * sin(TAU * (cyc(f) * t + p));
  for (const s of [-1, 1]) {
    const f = cyc(82 + s * .5), f2 = cyc(123.5 - s * .75), g = cyc(41), a = lfo(27, random()), b = lfo(.75, random()), c = lfo(11.25, random());
    const core = tail(filt(twice(drive(fill(T, t => sin(TAU * f * t + (2.2 + 1.6 * b(t)) * sin(TAU * f2 * t) + 1.1 * sin(TAU * g * t)) * (.62 + .38 * a(t))), 2.4)), 2300, 1.1));
    m.add(core, .5, { pan: s * .5 });
    const h = hiss(), roar = tail(filt(twice(h.map((v, i) => { const t = i / SR; return v * (.35 + .4 * a(t) + .35 * c(t)); })), t => 900 + 1500 * lfo(.5, 0)(t) + 500 * lfo(3.25, .3)(t), 1.5, 1)); m.add(roar, .85, { pan: s * .85 });
    m.add(tail(filt(twice(hiss().map((v, i) => v * c(i / SR))), 5200, 1.2, 1)), .28, { pan: -s * .8 });
  }
  m.add(fill(T, t => tanh(2 * sin(TAU * cyc(41) * t)) * (.8 + .2 * sin(TAU * cyc(5.5) * t))), .3);
  for (let i = 0; i < 90; i++) m.add(filt(fill(.012, u => white() * exp(-u / .0013)), rnd(2500, 8000), 3, 1), rnd(.15, .6), { at: rnd(0, T - .02), pan: rnd(-.9, .9) });
  const out = [m.L, m.R]; let e = 0; for (const x of out) for (const v of x) e = max(e, Math.abs(v)); for (const x of out) for (let i = 0; i < n; i++) x[i] = tanh(x[i] / e * 1.6) * .9; return out;
}

// what the game asks for: [name, takes, maker]
export const BOOK = [['jab', 6, () => hit(0)], ['smash', 4, () => hit(1)], ['guard', 4, guard], ['thud', 4, () => boom(0)], ['blow', 4, () => boom(.5)], ['fire', 3, fire], ['beam', 1, beam], ['cata', 3, () => boom(1)]];
