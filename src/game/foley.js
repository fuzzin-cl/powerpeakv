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

const crackle = (m, g, at, len, n, lo = 2200, hi = 7500, send = .3) => { for (let i = 0; i < n; i++) m.add(filt(fill(.014, u => white() * exp(-u / .0015)), rnd(lo, hi), 3, 1), g * rnd(.3, 1), { at: at + len * random() ** 1.6, pan: rnd(-.9, .9), send }); };
// electricity: a harsh buzz that stutters at random and never holds one pitch
const arc = (s, f, dec) => { const w = drift(60), j = drift(140), gate = drift(45); let p = 0; return filt(drive(fill(s, t => { p += f * (.6 + .9 * w()) / SR; return (2 * (p % 1) - 1 + white() * .7) * (gate() > .45 ? 1 : .08) * j() * env(t, .002, dec); }), 3), f * 9, 1.2, 1); };

export function whoosh() {
  const len = rnd(.3, .4), top = rnd(1500, 2300), m = new Mix(len + .15), pk = rnd(.09, .13), side = random() < .5 ? -1 : 1, arch = t => exp(-(((t - pk) / (t < pk ? .045 : .085)) ** 2));
  m.add(filt(fill(len, t => white() * arch(t)), t => 350 + top * arch(t), 1.8, 1), 1, { pan: side * .25, send: .2 });
  m.add(filt(fill(len, t => white() * arch(t - .012) * (.6 + .4 * sin(TAU * 47 * t))), t => 180 + 420 * arch(t), 1.2, 1), 1.1, { pan: -side * .25, send: .2 }); // sleeve flapping
  m.add(filt(fill(len, t => white() * arch(t) ** 2), 5200, .8, 2), .16, { pan: side * .5 });
  return m.room(.25, .5, .15).out(.7, 1.1);
}

export function vanish() { // sucked in, gone, a slap of air where the body was
  const m = new Mix(.7), v = rnd(.88, 1.15), at = .045;
  m.add(filt(fill(at, t => white() * (t / at) ** 3), t => 900 + 6000 * (t / at) ** 2, 1.5, 1), .8);
  for (let i = 0; i < 3; i++) { let p = 0; const f = (2600 - i * 500) * v; m.add(fill(.09, t => { p += (f * exp(-t * 34) + 240) / SR; return sin(TAU * p + 1.6 * sin(TAU * p * 2.01)) * env(t, .001, .022); }), .55 * .6 ** i, { at: at + i * .026, pan: [0, -.8, .8][i], send: .6 }); }
  m.add(filt(fill(.03, t => white() * exp(-t / .003)), 2800, .8, 2), .7, { at, send: .5 }); m.add(thump(.16, 210 * v, 70, .012, .03, 2), .55, { at });
  m.wide(() => jet(filt(fill(.25, t => white() * env(t, .002, .05)), 4800, .9, 2), .0003, .003, .8), .35, { at, send: .5 });
  return m.room(.45, .35, .3, .012, .8).out(.75, 1.2);
}

export function blast() { // small bolt off the palm
  const m = new Mix(.5), v = rnd(.86, 1.18);
  for (const s of [-1, 1]) { let p = 0; m.add(filt(drive(fill(.26, t => { p += ((1500 * exp(-t * 30) + 190) * v * (1 + s * .008)) / SR; return sin(TAU * p + (3.4 * exp(-t * 22) + .5) * sin(TAU * p * 1.41)) * env(t, .001, .05); }), 2), t => 1200 + 5000 * exp(-t * 20), 1.1), .6, { pan: s * .45, send: .3 }); }
  m.add(thump(.2, 230 * v, 62, .016, .04, 2), .5); m.add(filt(fill(.02, t => white() * exp(-t / .0018)), 3200, .8, 2), .5);
  m.wide(() => jet(filt(fill(.3, t => white() * env(t, .004, .06)), t => 1500 + 3500 * exp(-t * 14), 1.4, 1), .0003, .004, .7), .5, { send: .3 });
  return m.room(.3, .5, .18).out(.8, 1.3);
}

export function slice() { // energy edge going through something hard
  const m = new Mix(.95), f = rnd(1050, 1350);
  m.add(filt(fill(.02, t => white() * exp(-t / .0015)), 4200, .8, 2), .7, { send: .4 });
  m.wide(() => { const c = rnd(.9, 1.1); return filt(fill(.34, t => white() * env(t, .008, .06)), t => (2400 + 7000 * min(1, t * 9)) * c, 3, 1); }, .9, { send: .5 });
  for (const s of [-1, 1]) m.add(bell(.8, f * (1 + s * .005), [[1, .3, .08], [1.71, .4, .16], [2.63, .45, .2], [3.94, .35, .14], [5.3, .22, .1], [7.1, .15, .07]], .14), .34, { pan: s * .7, send: .5 });
  m.add(drive(filt(fill(.12, t => white() * env(t, .002, .025)), 480, 1.2, 1), 3), .5, { at: .01, send: .3 }); crackle(m, .3, .02, .25, 8, 3500, 9000);
  return m.room(.7, .25, .28, .008, .7).out(.75, 1.2);
}

export function ray() { // finger beam: thin, instant, a long way off before you hear it
  const m = new Mix(1.6), v = rnd(.94, 1.07);
  m.add(filt(fill(.03, t => white() * exp(-t / .002)), 3000, .8, 2), 1, { send: .8 }); m.add(thump(.35, 330 * v, 48, .016, .08, 3), .5);
  for (const s of [-1, 1]) { let p = 0; m.add(filt(drive(fill(.8, t => { const f = (3400 * exp(-t * 11) + 620 * exp(-t * 2.2)) * v * (1 + s * .004); p += f / SR; return sin(TAU * p + (4 * exp(-t * 16) + .7) * sin(TAU * p * .502)) * env(t, .0007, .13); }), 1.6), 6500, .8), .45, { pan: s * .6, send: .8 }); }
  m.wide(() => jet(filt(fill(.8, t => white() * env(t, .003, .14)), t => 2600 + 5000 * exp(-t * 9), 2, 1), .0002, .0035, .85), .5, { send: .7 });
  return m.room(1.3, .25, .35, .03, 1.3).out(.85, 1.4);
}

export function chime() { // fully charged: a glint, not an alarm
  const m = new Mix(1.1), f = 1174.66; for (const [i, r] of [1, 1.5, 2].entries()) for (const s of [-1, 1]) m.add(bell(.8, f * r * (1 + s * .003), [[1, .5, .16], [2.76, .25, .09], [5.4, .12, .05]]), .4, { at: i * .038, pan: s * .6, send: .6 });
  m.wide(() => filt(fill(.2, t => white() * (t / .2) ** 2 * (t > .19 ? (.2 - t) * 100 : 1)), t => 3000 + 25000 * t, 2, 1), .2, { send: .5 }); return m.room(1, .2, .35, .01, .7).out(.6, 1);
}

export function clash() { // two powers meeting and neither giving way
  const m = new Mix(2.4), v = rnd(.94, 1.06);
  m.add(drive(filt(fill(.06, t => white() * exp(-t / .006)), 5500, .7), 4), .8, { send: .6 }); m.add(thump(1.1, 190 * v, 36, .06, .22, 3), .6);
  for (const s of [-1, 1]) { // left and right pull against each other
    let a = 0; const w = drift(24), x = fill(1.5, t => { a += (s > 0 ? 146.8 : 155.6) * v * (1 + 1.6 * exp(-t * 9) + .05 * w()) / SR; return sin(TAU * a + (4.5 * exp(-t * 2) + 1) * sin(TAU * a * 1.503)) * env(t, .003, .33); });
    m.add(filt(drive(x, 2.5), t => 800 + 5000 * exp(-t * 3), 1.3), .6, { pan: s * .8, send: .5 }); m.add(arc(1.2, 190 + s * 40, .3), .9, { at: .02, pan: s * .8, send: .4 });
    m.add(bell(1.2, 620 * (1 + s * .02), [[1, .4, .2], [1.47, .5, .26], [2.09, .4, .2], [3.4, .3, .15], [5.6, .2, .1]], .05), .35, { pan: -s * .5, send: .5 });
  }
  m.wide(() => jet(filt(fill(1.4, t => white() * env(t, .004, .26)), t => 700 + 5200 * exp(-t * 4), 1.1, 1), .0005, .008, .75), .8, { send: .5 }); crackle(m, .5, .02, 1.2, 45);
  return m.room(1.5, .35, .3, .015, 1.2).out(.95, 1.8);
}

export function quake() { // ground tearing: rumble, slipping rock, stones
  const len = 4.4, m = new Mix(len), swell = t => min(1, t / .25) * exp(-max(0, t - .6) / 1.3);
  m.wide(() => { const w = drift(13), e = drift(4); return drive(filt(fill(4, t => white() * swell(t) * w() * (.4 + e())), t => 120 + 380 * swell(t), 1), 4); }, 1);
  m.add(fill(4, t => { const w = 38 + 5 * sin(TAU * .7 * t); return tanh(3 * sin(TAU * w * t)) * swell(t) * (.7 + .3 * sin(TAU * 9 * t)); }), .32);
  for (let i = 0; i < 9; i++) { // rock catches, then slips: a slow irregular train of knocks through the stone's own resonance
    const s = rnd(.35, .9), f = rnd(130, 420), w = drift(8), r0 = rnd(24, 60); let p = 0; const x = fill(s, t => { p += r0 * (.5 + 1.3 * w()) / SR; if (p >= 1) { p -= 1; return rnd(.5, 1) * sin(PI * t / s); } return 0; });
    const y = filt(x, f, 9, 1), z = filt(x, f * 2.37, 7, 1); for (let j = 0; j < y.length; j++) y[j] = tanh((y[j] + z[j] * .8) * 26); m.add(y, rnd(.35, .7), { at: rnd(.02, 2.4), pan: rnd(-.8, .8), send: .5 });
  }
  m.add(drive(filt(fill(.3, t => white() * env(t, .002, .05)), 1500, .8), 4), .8, { send: .5 }); rubble(m, .6, .15, 3.4, 170, 140, 1500, .35);
  return m.room(2, .3, .28, .03, 1.6).out(.95, 1.9);
}

export function rise() { // power building, cut off at the moment it goes
  const T = 1.25, m = new Mix(1.7), v = rnd(.97, 1.03), up = t => min(1, t / T), gate = t => min(1, max(0, (T - t) / .012));
  for (const s of [-1, 1]) { let a = 0, b = 0; m.add(filt(drive(fill(T, t => { const k = up(t), f = 55 * 2 ** (2 * k * k) * v * (1 + s * .006); a += f / SR; b += (7 + 26 * k * k) / SR; return sin(TAU * a + (1 + 4.5 * k) * sin(TAU * a * 1.5)) * (.1 + .9 * k ** 1.6) * (.6 + .4 * sin(TAU * b)) * gate(t); }), 2.2), t => 350 + 5200 * up(t) ** 2.2, 1.6), .7, { pan: s * .6, send: .3 }); }
  m.wide(() => { let b = random(); return jet(filt(fill(T, t => { const k = up(t); b += (9 + 30 * k * k) / SR; return white() * k ** 1.8 * (.55 + .45 * sin(TAU * b)) * gate(t); }), t => 300 + 6000 * up(t) ** 2, 1.4, 1), .007, .0005, .75); }, 1.1, { send: .3 });
  for (let i = 0; i < 34; i++) { const t = T * (1 - random() ** 1.9) - .02; if (t > 0) crackle(m, .5 * t, t, .01, 1); } rubble(m, .22, .1, 1.1, 40, 300, 2200, .3);
  return m.room(.9, .35, .22, .01, 1).out(.9, 1.5);
}

export function form() { // the eruption itself, over an open fifth on D so it sits with the score
  const m = new Mix(3.4), v = rnd(.92, 1.08);
  m.add(drive(filt(fill(.08, t => white() * exp(-t / .009)), 5000, .7), 4), .7, { send: .5 }); m.add(thump(2, 175 * v, 29, .1, .45, 3), .6);
  for (const [i, f] of [73.42, 110, 146.83, 220].entries()) for (const s of [-1, 1]) { let a = 0; m.add(filt(drive(fill(2.7, t => { a += f * (1 + s * .005) * (1 - .35 * exp(-t * 16)) / SR; return sin(TAU * a + (3.2 * exp(-t * 2.2) + .4) * sin(TAU * a * 2.001)) * env(t, .02, .62); }), 1.6), t => 500 + 5000 * exp(-t * 2.4), 1), .2, { pan: s * (.3 + i * .18), send: .5 }); }
  m.wide(() => { const w = drift(30), e = drift(11); return jet(filt(fill(2.8, t => white() * env(t, .01, .55) * (.3 + w() * .9) * (.6 + e() * .6)), t => 500 + 4800 * exp(-t * 2.2), .9, 1), .0005, .01, .74); }, 1.15, { send: .5 });
  for (const s of [-1, 1]) m.add(arc(1.8, 170 + s * 30, .5), .6, { at: .08, pan: s * .8, send: .4 }); crackle(m, .45, .05, 1.8, 40); rubble(m, .3, .15, 1.8, 60, 200, 1900, .3);
  return m.room(2.2, .3, .3, .02, 1.4).out(.96, 1.8);
}

export function impact() { // one drawn frame: hard, black, short
  const m = new Mix(1.1), v = rnd(.92, 1.08);
  m.add(drive(filt(fill(.03, t => white() * exp(-t / .003)), 6500, .7), 5), .9, { send: .5 }); m.add(thump(.6, 260 * v, 34, .022, .13, 4), .75);
  m.wide(() => drive(filt(fill(.2, t => white() * env(t, .001, .035)), t => 260 + 4000 * exp(-t * 30), 1.2), 4), .7, { send: .5 });
  m.add(bell(.9, 98 * v, [[1, .6, .22], [1.59, .45, .18], [2.31, .4, .13], [3.77, .25, .08]]), .4, { send: .3 }); return m.room(.9, .5, .3, .01, 1.1).out(.95, 1.9);
}

export function ko() { // the last blow, then the world slowing down around it
  const m = new Mix(4), v = rnd(.95, 1.05);
  m.add(drive(filt(fill(.05, t => white() * exp(-t / .005)), 5500, .7), 5), .8, { send: .7 }); m.add(thump(2.4, 200 * v, 26, .09, .5, 3), .65);
  for (let i = 0; i < 12; i++) m.add(filt(fill(.04, u => white() * env(u, .0002, .004)), rnd(900, 3800), 3, 1), rnd(.6, 1.3), { at: rnd(0, .07), pan: rnd(-.6, .6), send: .6 });
  for (const s of [-1, 1]) { let a = 0; m.add(filt(drive(fill(3, t => { a += (46 + 400 * exp(-t * 1.9)) * v * (1 + s * .007) / SR; return sin(TAU * a + 2.4 * exp(-t) * sin(TAU * a * 1.335)) * env(t, .03, .75); }), 1.8), t => 300 + 3200 * exp(-t * 1.8), 1.2), .4, { pan: s * .7, send: .6 }); }
  m.wide(() => { const w = drift(12); return filt(fill(3.2, t => white() * env(t, .02, .6) * (.4 + .8 * w())), t => 120 + 3800 * exp(-t * 2), 1); }, 1.1, { send: .5 });
  m.add(bell(3, 73.4, [[1, .5, .9], [2.03, .4, .7], [2.98, .35, .5], [4.6, .2, .3]], .1), .35, { at: .02, send: .5 }); return m.room(3, .25, .32, .03, 1.7).out(.97, 1.8);
}

export function burst() { // everything out at once: a pressure front that passes you
  const m = new Mix(3.4), v = rnd(.94, 1.06);
  m.add(drive(filt(fill(.08, t => white() * exp(-t / .01)), 6000, .7), 4), .7, { send: .6 }); m.add(thump(2.2, 240 * v, 27, .13, .5, 3), .6);
  for (const s of [-1, 1]) { let a = 0; m.add(filt(drive(fill(2.2, t => { a += (60 + 1100 * exp(-t * 5)) * v * (1 + s * .009) / SR; return sin(TAU * a + (5 * exp(-t * 3) + .6) * sin(TAU * a * .751)) * env(t, .004, .4); }), 2.2), t => 500 + 6000 * exp(-t * 2.8), 1.2), .55, { pan: s * .7, send: .5 }); }
  m.wide(() => { const w = drift(28); return jet(drive(filt(fill(2.8, t => white() * (env(t, .006, .3) + .8 * exp(-(((t - .34) / .13) ** 2))) * (.4 + .8 * w())), t => 250 + 5600 * exp(-t * 2.3), .9), 2), .0004, .013, .7); }, 1, { send: .5 });
  crackle(m, .45, .03, 1.6, 45); rubble(m, .4, .3, 2.2, 90, 180, 1700, .3); return m.room(2.4, .28, .3, .025, 1.6).out(.97, 1.9);
}

export function split() { // the planet comes apart
  const len = 9, m = new Mix(len);
  m.add(drive(filt(fill(.2, t => white() * exp(-t / .03)), 7000, .7), 5), .8, { send: .6 }); m.add(thump(5, 150, 24, .5, 1.5, 4), .6); m.add(thump(3, 110, 27, .3, .8, 3), .45, { at: .9 });
  for (const [at, g, s] of [[0, 1.2, .7], [.16, .8, .5], [.42, .9, .6], [.95, 1, .9], [1.7, .7, .8], [2.6, .5, .8]]) m.wide(() => { const w = drift(14), e = drift(5); return drive(filt(fill(min(s * 5, len - at), t => white() * env(t, .008, s) * (.4 + .8 * w() * (.4 + e()))), t => 80 + 5000 * exp(-t / (s * .45)), .8), 3.2); }, g, { at, pan: rnd(-.3, .3), send: .4 });
  for (const s of [-1, 1]) { let a = 0; const w = drift(6); m.add(filt(drive(fill(6, t => { a += (34 + 620 * exp(-t * .9)) * (1 + s * .012 + .04 * w()) / SR; return sin(TAU * a + 3.5 * exp(-t * .5) * sin(TAU * a * 1.414)) * env(t, .05, 1.3); }), 2.4), t => 250 + 4200 * exp(-t * .9), 1.3), .42, { pan: s * .8, send: .6 }); }
  for (let i = 0; i < 7; i++) { const f = rnd(48, 120); m.add(drive(bell(1.8, f, [[1, .6, .35], [1.63, .5, .3], [2.4, .4, .22], [3.9, .3, .12]], -.1), 3), rnd(.3, .55), { at: rnd(.3, 4), pan: rnd(-.8, .8), send: .7 }); } // plates letting go
  m.wide(() => { const w = drift(7), e = drift(2); return filt(fill(len - .2, t => white() * env(t, .8, 2) * w() * (.5 + e())), t => 75 + 380 * exp(-t * .4), 1.1); }, 3); rubble(m, .7, .3, 6.5, 420, 110, 1600, .4);
  return m.room(4.2, .2, .32, .04, 1.9).out(.98, 2.2);
}

// seamless loops: see beam
const cycle = T => { const n = N(T); return { n, c: f => Math.round(f * T) / T, hiss: () => { const f = N(.5), x = new Float32Array(n + f).map(white), y = x.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f; y[i] = x[i] * k ** .5 + x[n + i] * (1 - k) ** .5; } return y; }, run: (x, f, q, o) => { const y = new Float32Array(n * 2); y.set(x); y.set(x, n); return filt(y, typeof f === 'function' ? t => f(t % T) : f, q, o).slice(n); }, end: (m, d, g) => { const o = [m.L, m.R]; let e = 0; for (const x of o) for (const v of x) e = max(e, v < 0 ? -v : v); for (const x of o) for (let i = 0; i < n; i++) x[i] = tanh(x[i] / e * d) * g; return o; } }; };
export function charge() { // aura burning
  const T = 4, { c, hiss, run, end } = cycle(T), m = new Mix(T, true), lf = (f, p) => t => .5 + .5 * sin(TAU * (c(f) * t + p));
  for (const s of [-1, 1]) {
    const a = lf(13, random()), b = lf(7.75, random()), d = lf(3.25, random()), e = lf(.5, random()), f = c(73.5 + s * .5), h = hiss();
    m.add(run(h.map((v, i) => { const t = i / SR; return v * (.15 + .85 * a(t) * b(t) + .35 * d(t)); }), t => 380 + 900 * a(t) * d(t) + 300 * e(t), 1.1, 1), 1.5, { pan: s * .8 });
    m.add(run(hiss().map((v, i) => v * b(i / SR) * a(i / SR)), 3600, 1, 1), .35, { pan: -s * .8 });
    m.add(run(fill(T, t => tanh(2.4 * sin(TAU * f * t + (1.2 + 1.4 * e(t)) * sin(TAU * c(110.25) * t))) * (.55 + .45 * a(t))), 900, 1), .3, { pan: s * .4 });
  }
  for (let i = 0; i < 34; i++) m.add(filt(fill(.012, u => white() * exp(-u / .0013)), rnd(2500, 7000), 3, 1), rnd(.15, .5), { at: rnd(0, T - .02), pan: rnd(-.9, .9) }); return end(m, 1.5, .9);
}
export function wind() { // air past the ears: gusts, and a thin whistle that comes and goes
  const T = 6, { c, hiss, run, end } = cycle(T), m = new Mix(T, true), lf = (f, p) => t => .5 + .5 * sin(TAU * (c(f) * t + p));
  for (const s of [-1, 1]) { const a = lf(.5, random()), b = lf(1.17, random()), d = lf(.34, random()), g = t => .35 + .4 * a(t) + .25 * b(t);
    m.add(run(hiss().map((v, i) => v * g(i / SR)), t => 330 + 520 * g(t), .9, 1), 1.3, { pan: s * .85 }); m.add(run(hiss().map((v, i) => v * g(i / SR)), 160, .8), .9, { pan: s * .4 }); m.add(run(hiss().map((v, i) => v * d(i / SR) ** 2), t => 1500 + 700 * a(t), 14, 1), .5, { pan: -s * .7 }); }
  return end(m, 1.2, .9);
}

// what the game asks for, soonest needed first: [name, takes, maker]
export const BOOK = [['jab', 6, () => hit(0)], ['whoosh', 6, whoosh], ['blast', 6, blast], ['guard', 4, guard], ['vanish', 5, vanish], ['wind', 1, wind], ['smash', 4, () => hit(1)], ['thud', 4, () => boom(0)], ['blow', 4, () => boom(.5)], ['charge', 1, charge], ['fire', 3, fire], ['beam', 1, beam], ['slice', 5, slice], ['ray', 3, ray], ['ready', 1, chime], ['clash', 3, clash], ['rise', 2, rise], ['form', 3, form], ['cata', 3, () => boom(1)], ['impact', 3, impact], ['ko', 2, ko], ['burst', 2, burst], ['quake', 3, quake], ['split', 1, split]];
