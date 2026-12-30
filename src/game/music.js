// Original score, sequenced live. battle: 8 bars in D minor that thicken with the fighters' forms. menu: the same harmony, slow.
const CH = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]]; // Dm Bb F C Dm Bb Gm A
const LEAD = [ // one entry per 8th, 0 = hold / rest
  74, 0, 0, 77, 0, 76, 74, 0, 70, 0, 74, 0, 77, 0, 0, 0, 81, 0, 0, 79, 0, 77, 76, 77, 79, 0, 76, 0, 72, 0, 0, 0,
  74, 0, 0, 77, 0, 81, 82, 0, 82, 0, 81, 0, 77, 0, 74, 0, 79, 0, 0, 82, 0, 81, 79, 0, 81, 0, 0, 0, 85, 0, 0, 0];
const hz = n => 440 * 2 ** ((n - 69) / 12);
export class Music {
  constructor(ctx, out) { this.c = ctx; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; this.lp.connect(out); this.out = this.lp; this.nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.mode = 'menu'; this.level = 0; this.i = 0; this.t = 0; }
  osc(t, l, n, g, type, cut = 0, atk = .005, det = 0) { const c = this.c, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = hz(n); o.detune.value = det; a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.setTargetAtTime(.0001, t + l * .55, l * .22); let q = o; if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * .35), t + l); q.connect(f); q = f; } q.connect(a).connect(this.out); o.start(t); o.stop(t + l * 1.8); return o; }
  hit(t, l, f, g, type) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(b).connect(a).connect(this.out); s.start(t, Math.random() * .5); s.stop(t + l); }
  kick(t, g = .55) { const c = this.c, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(a).connect(this.out); o.start(t); o.stop(t + .25); }
  get step() { return this.mode === 'menu' ? 60 / 88 / 4 : 60 / (150 + this.level * 4) / 4; }
  play(t) { // one 16th
    const i = this.i++ % 128, bar = i >> 4, s = i & 15, ch = CH[bar], S = this.step, L = this.level;
    if (this.mode === 'menu') {
      if (s === 0) { for (const n of ch) { this.osc(t, S * 15, n + 12, .05, 'sawtooth', 900, .5, -6); this.osc(t, S * 15, n + 12, .05, 'sawtooth', 900, .5, 7); } this.osc(t, S * 14, ch[0] - 12, .16, 'triangle', 0, .05); }
      if (s % 2 === 0) { const k = [0, 1, 2, 3, 4, 3, 2, 1][s / 2]; this.osc(t, S * 3, ch[k % 3] + 24 + (k > 2 ? 12 : 0), .05, 'triangle'); } const m = LEAD[(bar * 8 + (s >> 1)) % 64]; if (s % 2 === 0 && m && bar > 3) this.osc(t, S * 6, m, .055, 'sine', 0, .03); return;
    }
    const brk = bar === 7 && s > 7; // fill
    if (s % 4 === 0 && !brk || s === 10 && L > 1 || s === 14 && bar & 1) this.kick(t); if (s === 4 || s === 12 || brk && s % 2 === 0) { this.hit(t, .17, 1800, .30, 'bandpass'); this.hit(t, .10, 5000, .13, 'highpass'); }
    if (s % 2 === 0 || L > 1) this.hit(t, s % 4 === 2 ? .10 : .04, 8000, s % 4 === 2 ? .11 : .06, 'highpass'); if (i === 0) this.hit(t, 1.4, 6000, .16, 'highpass');
    const bass = [0, 0, 12, 0, 0, 12, 0, 10, 0, 0, 12, 0, 7, 0, 12, 10][s]; if (s % 2 === 0 || L > 0 && s % 4 === 3) this.osc(t, S * 1.6, ch[0] - 12 + bass, .20, 'sawtooth', 700 + L * 180);
    if (s === 0 || s === 6 || s === 11) for (const n of ch) this.osc(t, S * 2.6, n + 12, .045, 'sawtooth', 2200, .005, (n % 2) * 9 - 4);
    if (L > 1 || bar > 3) { const k = [0, 1, 2, 1][s & 3]; this.osc(t, S * .9, ch[k] + 24 + (s & 4 ? 12 : 0), .028 + L * .004, 'square', 3200); }
    const m = LEAD[bar * 8 + (s >> 1)]; if (s % 2 === 0 && m && (L > 0 || this.i > 128)) { let h = 1; while (h < 6 && !LEAD[(bar * 8 + (s >> 1) + h) % 64]) h++; const o = this.osc(t, S * 2 * h * .95, m, .075, 'sawtooth', 3600, .01, -5), p = this.osc(t, S * 2 * h * .95, m, .05, 'square', 2800, .01, 6); if (h > 2) for (const q of [o, p]) { const v = this.c.createOscillator(), g = this.c.createGain(); v.frequency.value = 5.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(16, t + S * 5); v.connect(g).connect(q.detune); v.start(t); v.stop(t + S * 2 * h * 1.6); } if (L > 2) this.osc(t, S * 2 * h * .9, m + (bar % 4 === 3 ? 4 : 3) , .03, 'sawtooth', 3000, .01); }
  }
  run() { const n = this.c.currentTime; if (this.t < n) this.t = n + .05; while (this.t < n + .3) { this.play(this.t); this.t += this.step; } }
  set(mode, level = 0) { if (mode !== this.mode) { this.mode = mode; this.i = 0; } this.level = level; }
  duck(on) { this.lp.frequency.setTargetAtTime(on ? 480 : 16000, this.c.currentTime, .12); }
}
