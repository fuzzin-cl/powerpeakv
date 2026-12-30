// Everything is synthesised, no samples. foley.js renders them in several takes; S plays simple live versions for the first seconds, until those are ready.
import { Music } from './music.js';
import { SR, BOOK } from './foley.js';
let ac, out, flat, near, amb, rev, cave, open, mus, music, nb, vol = [.7, .8], want = ['menu', 0]; const last = {};
export function initAudio() { if (ac) { ac.resume(); return; } ac = new AudioContext(); render(); const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; out = flat = ac.createGain(); flat.connect(c); near = ac.createGain(); amb = ac.createBiquadFilter(); amb.frequency.value = 18000; amb.Q.value = .4; near.connect(amb).connect(c); rooms(); mus = ac.createGain(); mus.connect(c); c.connect(ac.destination); music = new Music(ac, mus); music.set(...want); setVol(...vol); setInterval(() => ac.state === 'running' && music.run(), 60); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
function noise(t, l, f0, f1, g, type = 'lowpass', q = 1) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + l); const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(f).connect(a).connect(out); s.start(t, Math.random()); s.stop(t + l); }
function tone(t, l, f0, f1, g, type = 'sine') { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + l); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(a).connect(out); o.start(t); o.stop(t + l); }
const S = {
  boom: (t, k) => { noise(t, .5 + k * 2, 1800, 60, .5 + k * .5); tone(t, .4 + k * 1.6, 130, 26, .7 + k * .4); if (k > .4) noise(t + .05, 2.5, 300, 40, .6); }, blast: t => { tone(t, .18, 1100, 180, .22, 'square'); noise(t, .14, 5000, 900, .2, 'bandpass'); },
  hit: (t, k) => { noise(t, .12, 3500, 400, .5); tone(t, .16, 220, 50, .7); }, rise: t => { tone(t, 1.3, 50, 240, .5, 'sawtooth'); noise(t, 1.35, 150, 3000, .35, 'bandpass', 2); }, clash: t => { tone(t, .6, 500, 60, .6, 'square'); noise(t, .7, 6000, 200, .7); }, quake: t => { tone(t, 2.6, 48, 24, 1); noise(t, 3, 220, 50, .9); }, nova: t => { tone(t, 4.5, 120, 20, 1); noise(t, 5, 5000, 40, 1); tone(t, 3, 900, 60, .25, 'sawtooth'); }, whoosh: t => noise(t, .28, 500, 2600, .25, 'bandpass', 2), vanish: t => { noise(t, .12, 6000, 1200, .25, 'highpass'); tone(t, .1, 1800, 500, .12); },
  zap: (t, k) => { noise(t, .1 + k * .16, 9000, 2200, .3 + k * .12, 'highpass'); tone(t, .12 + k * .2, 1700 + Math.random() * 700, 240, .13, 'square'); if (k) tone(t, .3, 180, 45, .5); }, ward: t => { tone(t, .5, 420, 1250, .22, 'triangle'); tone(t + .04, .5, 630, 1880, .14); noise(t, .3, 2500, 7000, .12, 'bandpass', 4); }, veil: t => { tone(t, .7, 1300, 210, .16); noise(t, .8, 5000, 300, .22, 'bandpass', 2); }, drain: t => { tone(t, .42, 190, 330, .2, 'triangle'); noise(t, .4, 500, 1400, .14, 'bandpass', 5); }, web: (t, k) => { noise(t, .25 + k * .3, 1200, 5200, .28, 'bandpass', 3); tone(t, .3, 760, 190 + k * 90, .16, 'triangle'); }, ghost: t => { tone(t, .9, 520, 250, .2); tone(t + .08, .9, 655, 300, .14); noise(t, .8, 900, 350, .16, 'bandpass', 6); }, pop: t => { tone(t, .16, 900, 180, .22, 'triangle'); noise(t, .12, 3000, 800, .2, 'bandpass', 2); }, stone: t => { noise(t, .45, 420, 90, .6); tone(t, .3, 95, 48, .4); },
  guard: t => { tone(t, .14, 900, 420, .3, 'triangle'); noise(t, .08, 5000, 2000, .25, 'bandpass', 3); }, ko: t => { tone(t, 2.2, 160, 28, 1); noise(t, 2.4, 3000, 50, .7); }, slice: t => { noise(t, .3, 7000, 2500, .3, 'bandpass', 5); tone(t, .3, 2600, 900, .1, 'sawtooth'); }, fire: t => { noise(t, 1.1, 600, 4000, .5); tone(t, .8, 300, 70, .5, 'sawtooth'); }, form: t => { tone(t, 1.4, 90, 700, .35, 'sawtooth'); noise(t, 1.5, 200, 6000, .4); tone(t + .1, 1.6, 60, 30, .8); }, impact: t => { tone(t, .5, 70, 24, 1); noise(t, .06, 8000, 3000, .5, 'highpass'); },
};
S.sense = (t, k) => { for (const [d, f, g] of [[0, 1, .3], [.02, 1.5, .14], [.45, 1, .16]]) { tone(t + d, 1.3, (300 - k * 170) * f, (290 - k * 170) * f, g); } noise(t, .9, 300, 900, .08, 'bandpass', 4); };
Object.assign(S, { ui: S.guard, ready: S.guard, ray: S.blast, burst: S.nova });
// ---- where things are. Sounds in the world get a side, a distance, whatever stands in between, and the echo of the place you are in.
// main.js calls listen() once a frame with the camera, and fills in `space`: block(p, skip) = metres of rock between, cave / city = how closed in, water, thin = no air left
export const space = { block: null, cave: 0, city: 0, water: 0, thin: 0 };
let ears = []; const ear = { on: false }, REACH = { quake: 900, nova: 900, ko: 400, form: 240, fire: 200, clash: 240, impact: 200, rise: 110, ray: 110, beam: 80, charge: 45, wind: 40, sense: 400 }, clamp = (x, a, b) => Math.min(b, Math.max(a, x)); // metres a sound carries before it starts to fade
function rooms() { const rate = ac.sampleRate; // an echo has to match the rate of the sound card. Two made-up rooms: a long dark one for tunnels and craters, a short one with hard slaps for streets
  const make = (len, fall, dark, taps) => { const n = len * rate | 0, b = ac.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * dark; d[i] = y * Math.exp(-i / rate * fall) * Math.min(1, i / rate / .012); } for (const [t, g] of taps) { const o = (t + c * .011) * rate | 0; for (let i = 0; i < 500; i++) d[o + i] += (Math.random() * 2 - 1) * g * dark * Math.exp(-i / 120); } } const v = ac.createConvolver(), a = ac.createGain(); v.buffer = b; a.gain.value = 0; rev.connect(v).connect(a).connect(near); return a; };
  rev = ac.createGain(); cave = make(2.8, 2.1, .16, [[.05, .5], [.09, .4]]); open = make(1.1, 6, .4, [[.07, 1], [.13, .8], [.21, .55], [.34, .3]]);
}
function locate(at, n, k = 0) { // null = no place: plays flat, straight to both ears
  if (!at || !ear.on) return null; const far = e => Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z), two = ears.length > 1, who = two && far(ears[1]) < far(ears[0]) ? 1 : 0, e = ears[who]; // split screen: whoever is nearer hears it
  const x = at.x - e.x, y = at.y - e.y, z = at.z - e.z, d = Math.hypot(x, y, z), i = 1 / (d || 1), side = (x * e.r.x + y * e.r.y + z * e.r.z) * i * (two ? .4 : 1), front = (x * e.f.x + y * e.f.y + z * e.f.z) * i;
  const reach = n === 'boom' ? 50 + k * 500 : REACH[n] || 45, wall = d > 8 && space.block ? space.block(at, n === 'boom' ? 4 + k * 90 : 4, who) : 0;
  let cut = 18000 * Math.exp(-d / 650) * (1 - .55 * Math.max(0, -front) * Math.min(1, d / 40)); if (wall > 0) cut = Math.min(cut, 2600 / (1 + wall / 14));
  return { d, g: (d < reach ? 1 : reach / d) / (1 + wall / 70), cut: clamp(cut, 130, 18000), pan: side * Math.min(1, d / 14) * .85, late: d > 60 ? Math.min(1.1, (d - 60) / 700) : 0, wet: .1 + .5 * Math.min(1, d / 300) };
}
function chain(w) { // a way into the mix for one voice
  const i = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(), e = ac.createGain(); f.frequency.value = w.cut; f.Q.value = .3; p.pan.value = w.pan; e.gain.value = w.wet; i.gain.value = w.g; i.connect(f).connect(p).connect(near); p.connect(e).connect(rev); return { i, f, p, e };
}
let src = null, line = [], frame = 0;
export function from(p) { src = p || null; } // until the next call, sounds without a place of their own come from here
export function listen(...L0) { // [place, right, forward] for every camera
  if (!ac) return; ear.on = true; ears = L0.map(([p, r, f]) => ({ x: p.x, y: p.y, z: p.z, r: { x: r.x, y: r.y, z: r.z }, f: { x: f.x, y: f.y, z: f.z } })); const t = ac.currentTime, air = 1 - space.thin, set = (a, v, s = .15) => a.setTargetAtTime(v, t, s);
  set(cave.gain, space.cave * .9 * air); set(open.gain, (.12 + space.city * .5) * (1 - space.cave) * air); set(amb.frequency, space.water > .5 ? 650 : 18000 - 13000 * space.thin, .08);
  const L = line; line = []; for (const [n, k, at] of L) play(n, k, locate(at, n, k)); frame++; for (const k in loops) { const l = loops[k]; if (l.frame < frame - 1 && l.g) { l.g = 0; l.off = t; l.a.gain.setTargetAtTime(0, t, .06); } if (l.id && !l.g && t - l.off > 1) drop(k); }
}
// rendered takes: never the same one twice running, slightly repitched, the faintest voice fades when too many overlap
const bank = {}, voices = {}, MAX = { cata: 2, burst: 2, quake: 2, form: 2, ko: 1, rise: 2, split: 1, fire: 3, clash: 3, blow: 4, blast: 6 };
export const ready = () => BOOK.every(([n, c]) => bank[n]?.length === c);
function render() { const W = [new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module', name: '0' }), new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module', name: '1' })]; for (const w of W) w.onmessage = ({ data: [n, ch] }) => { const b = ac.createBuffer(2, ch[0].length, SR); ch.forEach((d, i) => b.copyToChannel(d, i)); (bank[n] ||= []).push(b); for (const k in loops) if (loops[k].n === n) drop(k); if (ready()) W.forEach(x => x.terminate()); }; }
let loud = 1; // how loud the voice being started arrives here
function take(n, t, g, bend = .05) {
  const B = bank[n]; if (!B) return false; let i = Math.random() * B.length | 0; if (B.length > 1 && i === B.last) i = (i + 1) % B.length; B.last = i;
  const s = ac.createBufferSource(), a = ac.createGain(), p = ac.createStereoPanner(), v = voices[n] ||= []; s.buffer = B[i]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * bend; a.gain.value = g; p.pan.value = Math.random() * .3 - .15; s.connect(a).connect(p).connect(out); s.start(t);
  const me = { s, a, g: g * loud }; v.push(me); s.onended = () => { const j = v.indexOf(me); if (j >= 0) v.splice(j, 1); }; if (v.length > (MAX[n] || 5)) { const o = v.splice(v.reduce((m, x, i) => x.g < v[m].g ? i : m, 0), 1)[0], q = ac.currentTime; o.a.gain.setTargetAtTime(0, q, .04); o.s.stop(q + .3); } return true;
}
const T = {
  hit: (t, k) => take(k > .5 ? 'smash' : 'jab', t, k > .5 ? 1 : .8, .07), guard: t => take('guard', t, .65), fire: t => take('fire', t, 1),
  whoosh: t => take('whoosh', t, .32, .1), blast: t => take('blast', t, .5, .08), vanish: t => take('vanish', t, .65, .08), slice: t => take('slice', t, .48, .06), ray: t => take('ray', t, .8), ready: t => take('ready', t, .5, 0),
  clash: t => take('clash', t, 1), rise: t => take('rise', t, .75, 0), form: t => take('form', t, 1), impact: t => take('impact', t, 1), ko: t => take('ko', t, 1.1, .03), quake: t => take('quake', t, 1.1),
  nova: (t, k) => k ? take('split', t, 1.3, 0) : take('burst', t, 1.4),
  boom: (t, k) => k < .28 ? take('thud', t, .6 + k) : k < .65 ? take('blow', t, .7 + k * .7) : take('cata', t, 1 + k * .4),
};
export const hook = {}; // online play listens in here
export function sfx(n, k = 0, at = src) { // at: where it happens. null = nowhere, for menus and big moments
  k = Math.min(1, k); if (n !== 'sense' && n !== 'ui') hook.sfx?.(n, k, at); if (!ac) return; if (at && ear.on) { if (line.length < 60) line.push([n, k, { x: at.x, y: at.y, z: at.z }]); } else play(n, k, null); // placed at the end of the frame, once the camera has moved
}
function play(n, k, w) {
  const g = w ? w.g : 1, now = ac.currentTime, l = last[n]; if (g < .012 || l && now - l.t < .045 && g < l.g * 1.5) return; last[n] = { t: now, g }; const t = now + (w ? w.late : 0); out = w ? chain(w).i : flat; loud = g; if (!T[n]?.(t, k)) S[n](t, k); out = flat; loud = 1;
}
// continuous voices: wind, charge, beam. With an id and a place they belong to somebody else: they move, and change pitch as they pass
const loops = {}; const DEF = { wind: ['bandpass', 500, .8], charge: ['bandpass', 240, 3], beam: ['lowpass', 1500, 4] };
function drop(k) { const l = loops[k], t = ac.currentTime; delete loops[k]; l.a.gain.setTargetAtTime(0, t, .05); l.s.stop(t + .4); l.o?.stop(t + .4); }
export function loop(n, g, pitch = 1, id = '', at = null) {
  if (!ac) return; const key = n + id, t = ac.currentTime, w = g ? locate(at, n) : null; let l = loops[key]; if (w) g *= w.g; if (g < .004) g = 0; if (!l) {
    if (!g) return; const c = chain(w || { g: 1, cut: 18000, pan: 0, wet: n === 'wind' ? 0 : .12 }), s = ac.createBufferSource(), a = ac.createGain(); c.i.gain.value = 1; s.loop = true; a.gain.value = 0; a.connect(c.i); l = loops[key] = { n, id, c, s, a, d: w?.d, t, dop: 1 };
    if (bank[n]) { s.buffer = bank[n][0]; s.connect(a); l.made = true; } else { s.buffer = nb; const f = l.f = ac.createBiquadFilter(), o = l.o = ac.createOscillator(), oa = ac.createGain(); f.type = DEF[n][0]; f.Q.value = DEF[n][2]; s.connect(f).connect(a); o.type = 'sawtooth'; o.frequency.value = n === 'beam' ? 82 : 55; oa.gain.value = n === 'wind' ? 0 : .25; o.connect(oa).connect(a); o.start(); } s.start(0, id ? Math.random() * 2 : 0);
  }
  if (!g && l.g) l.off = t; l.g = g; l.frame = frame; if (w) { l.c.f.frequency.setTargetAtTime(w.cut, t, .06); l.c.p.pan.setTargetAtTime(w.pan, t, .04); l.c.e.gain.setTargetAtTime(w.wet, t, .1); if (t - l.t > .03) { const v = (l.d - w.d) / (t - l.t); if (Math.abs(v) < 1500) l.dop += (clamp(1 + v / 1300, .72, 1.4) - l.dop) * .4; l.d = w.d; l.t = t; } pitch *= l.dop; }
  l.a.gain.setTargetAtTime(l.made && n === 'charge' ? g * .7 : g, t, .06); if (l.made) return void l.s.playbackRate.setTargetAtTime(Math.min(2, pitch), t, .1); l.f.frequency.setTargetAtTime(DEF[n][1] * pitch, t, .08); l.o.frequency.setTargetAtTime((n === 'beam' ? 82 : 55) * pitch, t, .1);
}

export function setVol(m, s) { vol = [m, s]; if (!ac) return; mus.gain.setTargetAtTime(m * m * .9, ac.currentTime, .05); for (const b of [near, flat]) b.gain.setTargetAtTime(s * s * .8, ac.currentTime, .05); }
export function musicSet(mode, level = 0) { want = [mode, level]; music?.set(mode, level); }
export function pauseAudio(on) { if (!ac) return; music.duck(on); for (const k in loops) loops[k].a.gain.setTargetAtTime(0, ac.currentTime, .05); }
if (import.meta.env?.DEV) window.$ears = () => ({ space, ear, loops, voices, locate, ctx: ac, out: amb });
