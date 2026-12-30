// Everything is synthesised, no samples. foley.js renders them in several takes; S plays simple live versions for the first seconds, until those are ready.
import { Music } from './music.js';
import { SR, BOOK } from './foley.js';
let ac, out, near, far, mus, music, nb, vol = [.7, .8], want = ['menu', 0]; const last = {};
export function initAudio() { if (ac) { ac.resume(); return; } ac = new AudioContext(); render(); const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; near = out = ac.createGain(); near.connect(c); far = ac.createGain(); far.gain.value = .22; far.connect(near); mus = ac.createGain(); mus.connect(c); c.connect(ac.destination); music = new Music(ac, mus); music.set(...want); setVol(...vol); setInterval(() => ac.state === 'running' && music.run(), 60); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
function noise(t, l, f0, f1, g, type = 'lowpass', q = 1) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + l); const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(f).connect(a).connect(out); s.start(t, Math.random()); s.stop(t + l); }
function tone(t, l, f0, f1, g, type = 'sine') { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + l); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(a).connect(out); o.start(t); o.stop(t + l); }
const S = {
  boom: (t, k) => { noise(t, .5 + k * 2, 1800, 60, .5 + k * .5); tone(t, .4 + k * 1.6, 130, 26, .7 + k * .4); if (k > .4) noise(t + .05, 2.5, 300, 40, .6); }, blast: t => { tone(t, .18, 1100, 180, .22, 'square'); noise(t, .14, 5000, 900, .2, 'bandpass'); },
  hit: (t, k) => { noise(t, .12, 3500, 400, .5); tone(t, .16, 220, 50, .7); }, rise: t => { tone(t, 1.3, 50, 240, .5, 'sawtooth'); noise(t, 1.35, 150, 3000, .35, 'bandpass', 2); }, clash: t => { tone(t, .6, 500, 60, .6, 'square'); noise(t, .7, 6000, 200, .7); }, quake: t => { tone(t, 2.6, 48, 24, 1); noise(t, 3, 220, 50, .9); }, nova: t => { tone(t, 4.5, 120, 20, 1); noise(t, 5, 5000, 40, 1); tone(t, 3, 900, 60, .25, 'sawtooth'); }, whoosh: t => noise(t, .28, 500, 2600, .25, 'bandpass', 2), vanish: t => { noise(t, .12, 6000, 1200, .25, 'highpass'); tone(t, .1, 1800, 500, .12); },
  guard: t => { tone(t, .14, 900, 420, .3, 'triangle'); noise(t, .08, 5000, 2000, .25, 'bandpass', 3); }, ko: t => { tone(t, 2.2, 160, 28, 1); noise(t, 2.4, 3000, 50, .7); }, slice: t => { noise(t, .3, 7000, 2500, .3, 'bandpass', 5); tone(t, .3, 2600, 900, .1, 'sawtooth'); }, fire: t => { noise(t, 1.1, 600, 4000, .5); tone(t, .8, 300, 70, .5, 'sawtooth'); }, form: t => { tone(t, 1.4, 90, 700, .35, 'sawtooth'); noise(t, 1.5, 200, 6000, .4); tone(t + .1, 1.6, 60, 30, .8); }, impact: t => { tone(t, .5, 70, 24, 1); noise(t, .06, 8000, 3000, .5, 'highpass'); },
};
Object.assign(S, { ui: S.guard, ready: S.guard, ray: S.blast, burst: S.nova });
// rendered takes: never the same one twice running, slightly repitched and placed, oldest voice fades when too many overlap
const bank = {}, voices = {}, MAX = { cata: 2, burst: 2, quake: 2, form: 2, ko: 1, rise: 2, split: 1, fire: 3, clash: 3, blow: 4, blast: 6 };
export const ready = () => BOOK.every(([n, c]) => bank[n]?.length === c);
function render() { const W = [new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module', name: '0' }), new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module', name: '1' })]; for (const w of W) w.onmessage = ({ data: [n, ch] }) => { const b = ac.createBuffer(2, ch[0].length, SR); ch.forEach((d, i) => b.copyToChannel(d, i)); (bank[n] ||= []).push(b); if (loops[n]) { const l = loops[n]; delete loops[n]; l.a.gain.setTargetAtTime(0, ac.currentTime, .05); l.s.stop(ac.currentTime + .4); l.o.stop(ac.currentTime + .4); } if (ready()) W.forEach(x => x.terminate()); }; }
function take(n, t, g, bend = .05) {
  const B = bank[n]; if (!B) return false; let i = Math.random() * B.length | 0; if (B.length > 1 && i === B.last) i = (i + 1) % B.length; B.last = i;
  const s = ac.createBufferSource(), a = ac.createGain(), p = ac.createStereoPanner(), v = voices[n] ||= []; s.buffer = B[i]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * bend; a.gain.value = g; p.pan.value = Math.random() * .3 - .15; s.connect(a).connect(p).connect(out); s.start(t);
  const me = { s, a }; v.push(me); s.onended = () => { const j = v.indexOf(me); if (j >= 0) v.splice(j, 1); }; if (v.length > (MAX[n] || 5)) { const o = v.shift(); o.a.gain.setTargetAtTime(0, t, .04); o.s.stop(t + .3); } return true;
}
const T = {
  hit: (t, k) => take(k > .5 ? 'smash' : 'jab', t, k > .5 ? 1 : .8, .07), guard: t => take('guard', t, .65), fire: t => take('fire', t, 1),
  whoosh: t => take('whoosh', t, .32, .1), blast: t => take('blast', t, .5, .08), vanish: t => take('vanish', t, .65, .08), slice: t => take('slice', t, .48, .06), ray: t => take('ray', t, .8), ready: t => take('ready', t, .5, 0),
  clash: t => take('clash', t, 1), rise: t => take('rise', t, .75, 0), form: t => take('form', t, 1), impact: t => take('impact', t, 1), ko: t => take('ko', t, 1.1, .03), quake: t => take('quake', t, 1.1),
  nova: (t, k) => k ? take('split', t, 1.3, 0) : take('burst', t, 1.4),
  boom: (t, k) => k < .28 ? take('thud', t, .6 + k) : k < .65 ? take('blow', t, .7 + k * .7) : take('cata', t, 1 + k * .4),
};
export const hook = {}; // online play listens in here
export function sfx(n, k = 0) { hook.sfx?.(n, k); if (!ac) return; const t = ac.currentTime; if (t - (last[n] || -1) < .045) return; last[n] = t; k = Math.min(1, k); if (!T[n]?.(t, k)) S[n](t, k); }
// continuous voices: wind, charge, beam
const loops = {}; const DEF = { wind: ['bandpass', 500, .8], charge: ['bandpass', 240, 3], beam: ['lowpass', 1500, 4] };
export function loop(n, g, pitch = 1) { if (!ac) return; let l = loops[n]; if (!l && bank[n]) { const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = bank[n][0]; s.loop = true; a.gain.value = 0; s.connect(a).connect(out); s.start(); l = loops[n] = { a, s, made: true }; } if (!l) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = DEF[n][0]; f.Q.value = DEF[n][2]; const a = ac.createGain(); a.gain.value = 0; s.connect(f).connect(a).connect(out); const o = ac.createOscillator(), oa = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = n === 'beam' ? 82 : 55; oa.gain.value = n === 'wind' ? 0 : .25; o.connect(oa).connect(a); o.start(); s.start(); l = loops[n] = { f, a, o, s }; } const t = ac.currentTime; l.a.gain.setTargetAtTime(g, t, .06); if (l.made) { if (n === 'charge') l.a.gain.setTargetAtTime(g * .7, t, .06); l.s.playbackRate.setTargetAtTime(Math.min(2, pitch), t, .1); return; } l.f.frequency.setTargetAtTime(DEF[n][1] * pitch, t, .08); l.o.frequency.setTargetAtTime((n === 'beam' ? 82 : 55) * pitch, t, .1); }

export function setVol(m, s) { vol = [m, s]; if (!ac) return; mus.gain.setTargetAtTime(m * m * .9, ac.currentTime, .05); near.gain.setTargetAtTime(s * s * .8, ac.currentTime, .05); }
export function musicSet(mode, level = 0) { want = [mode, level]; music?.set(mode, level); }
export function pauseAudio(on) { if (!ac) return; music.duck(on); for (const k in loops) loops[k].a.gain.setTargetAtTime(0, ac.currentTime, .05); }
export function setFar(on) { if (ac) out = on ? far : near; } // fights across the city are heard, but softly
