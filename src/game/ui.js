// Title menu, pause, settings and results. The game itself only sees G.start / G.paused.
import { FORMS } from '../fighter/model.js';
import { makeRoom, goRoom } from './net.js';
import { TIMES } from '../world/light.js';
import { TECH, SLOTS, goodKit } from './tech.js';
import { setVol, musicSet, pauseAudio, initAudio, sfx } from './audio.js';
const $ = s => document.querySelector(s), B = document.body.classList;
export const MODES = {
  duel: { n: 'ONE ON ONE', d: 'You against one rival.', t: [0, 1] }, pair: { n: 'ONE AGAINST TWO', d: 'Outnumbered. You take less damage to even it out.', t: [0, 1, 1] },
  team: { n: 'TWO ON TWO', d: 'An ally fights beside you.', t: [0, 0, 1, 1] }, ffa: { n: 'FREE-FOR-ALL', d: 'Four fighters, no sides. Last one standing wins.', t: [0, 1, 2, 3] }, sandbox: { n: 'SANDBOX', d: 'A passive opponent, endless energy, every form on 1 - 5.', t: [0, 1] },
};
export const NETMODES = { versus: ['VERSUS', 'Players only, everyone for themselves.'], coop: ['TOGETHER', 'All players on one side against the computer.'], team: ['TWO ON TWO', 'Players split into two teams. The computer fills empty places.'], ffa: ['FREE-FOR-ALL', 'Four fighters, no sides. The computer fills empty places.'] }; const NAME = ['RENN', 'VOLKA', 'MIRU', 'TORREN'];
export const DIFF = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD', brutal: 'MERCILESS' }; const FORM_OF = { easy: 0, normal: 1, hard: 2, brutal: 4 };
const SET = { music: ['Music', 0, 1, .7], sfx: ['Effects', 0, 1, .8], mouse: ['Mouse speed', .3, 2.5, 1], shake: ['Screen shake', 0, 1.4, 1], time: ['Time of day', 0, 3, 0, TIMES], gfx: ['Graphics', 0, 3, 0, ['Automatic', 'High', 'Medium', 'Low']] };
let store = {}; try { store = JSON.parse(localStorage.wb || '{}'); } catch { } const save = () => { try { localStorage.wb = JSON.stringify(store); } catch { } };
export class UI {
  constructor(G) {
    this.G = G; this.kit = goodKit(store.kit); this.slot = 0; G.set = {}; for (const k in SET) G.set[k] = store[k] ?? SET[k][3]; this.mode = MODES[store.mode] ? store.mode : 'duel'; this.diff = DIFF[store.diff] ? store.diff : 'normal';
    $('#modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}">${m.n}</button>`).join(''); $('#nmodes').innerHTML = Object.entries(NETMODES).map(([k, m]) => `<button data-net="${k}">${m[0]}</button>`).join(''); this.nmode = NETMODES[store.nmode] ? store.nmode : 'versus'; $('#code').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') this.joinRoom(); }); $('#diffs').innerHTML = Object.entries(DIFF).map(([k, n]) => `<button data-diff="${k}">${n}</button>`).join('');
    document.querySelectorAll('.sets').forEach(e => { e.innerHTML = Object.entries(SET).map(([k, s]) => s[4] ? `<label>${s[0]}<select data-set="${k}">${s[4].map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select></label>` : `<label>${s[0]}<input type="range" data-set="${k}" min="${s[1]}" max="${s[2]}" step=".05"></label>`).join(''); });
    document.addEventListener('input', e => { const k = e.target.dataset.set; if (k) { G.set[k] = store[k] = +e.target.value; save(); this.apply(); } });
    document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; initAudio(); this.apply(); const D = b.dataset; if (D.mode) this.pick(D.mode, this.diff); else if (D.diff) this.pick(this.mode, D.diff); else if (D.net) { if (G.net?.host) { store.nmode = this.nmode = D.net; save(); this.lobby(); } } else if (D.slot) this.pickSlot(+D.slot); else if (D.tech) this.assign(D.tech); else if (D.do) this[D.do](); sfx('ui'); });
    addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code]; if (k && document.activeElement?.tagName !== 'INPUT' && (B.contains('inmenu') || B.contains('paused') || B.contains('results'))) { const L = [...document.querySelectorAll('button')].filter(b => b.offsetParent), i = L.indexOf(document.activeElement); L[(i + k + L.length) % L.length].focus(); e.preventDefault(); } }); addEventListener('keydown', e => { if (!B.contains('picking') || e.repeat) return; const i = SLOTS.indexOf(e.code); if (i >= 0) this.pickSlot(i); else if (e.code === 'Escape') this.techsBack(); }); addEventListener('keydown', e => { if (e.code !== 'Escape' && e.code !== 'KeyP' || e.repeat) return; if (B.contains('paused')) this.resume(); else if (!document.pointerLockElement) this.pause(); else if (e.code === 'KeyP') document.exitPointerLock(); });
    document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; B.toggle('play', on); if (!on && !G.manual) this.pause(); }); this.apply(); this.pick(this.mode, this.diff);
  }
  apply() { const s = this.G.set; setVol(s.music, s.sfx); this.G.quality?.(s.gfx); document.querySelectorAll('[data-set]').forEach(i => { if (+i.value !== s[i.dataset.set]) i.value = s[i.dataset.set]; }); }
  pick(m, d) { if (this.G.net?.guest) return; store.mode = this.mode = m; store.diff = this.diff = d; save(); $('#mdesc').textContent = MODES[m].d; B.toggle('nodiff', m === 'sandbox' && !this.G.net); for (const b of document.querySelectorAll('#modes button,#diffs button')) { const on = b.dataset.mode === m || b.dataset.diff === d; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } const me = this.G.me; if (this.G.phase === 'menu' && me.tier !== FORM_OF[d]) { me.setTier(FORM_OF[d], true); me.burst = .5; me.model.uni.uFlash.value = 1; } }
  // ---- techniques: four keys, one each
  techs() { this.slot = 0; B.add('picking'); $('#tgo').textContent = this.G.net ? 'DONE' : 'FIGHT'; this.drawKit(); $('#tgo').focus(); }
  drawKit() {
    const mk = (d, on, ...kids) => { const b = document.createElement('button'); Object.assign(b.dataset, d); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.append(...kids.map(([t, x]) => { const e = document.createElement(t); e.textContent = x; return e; })); return b; }, K = this.kit;
    $('#slots').replaceChildren(...K.map((n, i) => mk({ slot: i }, i === this.slot, ['kbd', SLOTS[i][3]], ['span', TECH[n].n]))); $('#techs').replaceChildren(...Object.entries(TECH).map(([n, t]) => { const i = K.indexOf(n), b = mk({ tech: n }, i === this.slot, ['b', t.n], ['i', t.s], ['small', t.d]); if (i >= 0) { const k = document.createElement('kbd'); k.textContent = SLOTS[i][3]; b.append(k); } return b; }));
  }
  pickSlot(i) { this.slot = i; this.drawKit(); $(`[data-slot="${i}"]`).focus(); }
  assign(n) { const K = this.kit, i = K.indexOf(n); if (i >= 0) K[i] = K[this.slot]; K[this.slot] = n; this.slot = (this.slot + 1) % 4; store.kit = K; save(); this.drawKit(); $(`[data-tech="${n}"]`).focus(); } // already on another key: the two swap
  techsBack() { B.remove('picking'); this.G.net?.sendKit(); }
  techsGo() { this.techsBack(); if (!this.G.net) this.fight(); }
  // ---- online rooms
  online() { B.toggle('joining'); if (B.contains('joining')) $('#code').focus(); }
  err(t) { $('#nerr').textContent = t || ''; }
  async hostRoom() { this.err('Opening a room...'); try { goRoom(await makeRoom()); } catch { this.err('Could not open a room. Check your connection.'); } }
  joinRoom() { const c = $('#code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) { this.err('Joining...'); goRoom(c); } else this.err('A room code is five letters.'); }
  link() { const n = this.G.net, u = new URL(n.base || location.href); u.search = '?room=' + n.code + (new URLSearchParams(location.search).has('p2p') ? '&p2p' : ''); return u.href; }
  async copy() { const t = this.link(); try { await navigator.clipboard.writeText(t); } catch { $('#rlink').textContent = t; const r = document.createRange(); r.selectNodeContents($('#rlink')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch { } } $('#rcopy').textContent = 'COPIED'; setTimeout(() => $('#rcopy').textContent = 'COPY LINK', 1400); }
  lobby() {
    const n = this.G.net; if (!n) return; B.add('inroom'); B.toggle('guest', n.guest); $('#rcode').textContent = n.code; $('#rlink').textContent = this.link() + (/^(localhost|127\.)/.test(new URL(this.link()).hostname) ? '  (this computer only: start the game with npm run online to invite others)' : ''); const here = n.players.filter(p => p.on), ok = here.length > 1 && here.every(p => p.ready);
    $('#rwho').replaceChildren(...[0, 1, 2, 3].map(i => { const p = n.players.find(p => p.i === i), e = document.createElement('li'); e.className = 'p' + i + (p?.on ? '' : ' off'); e.textContent = p ? NAME[i] + (i === n.you ? ' (you)' : '') + (!p.on ? '  -  reconnecting' : !p.ready ? '  -  loading' : i ? '' : '  -  host') : 'open place'; return e; }));
    for (const b of document.querySelectorAll('#nmodes button')) { const on = b.dataset.net === this.nmode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = n.guest; } $('#ndesc').textContent = n.guest ? 'The host picks the mode and starts the fight.' : NETMODES[this.nmode][1]; B.toggle('nodiff', this.nmode === 'versus' || n.guest); const g = $('#ngo'); g.disabled = !ok || n.guest; g.textContent = n.guest ? 'WAITING FOR HOST' : ok ? 'START' : here.length < 2 ? 'WAITING FOR PLAYERS' : 'PLAYERS ARE LOADING';
  }
  startNet() { const n = this.G.net; if (n?.host && n.players.filter(p => p.on && p.ready).length > 1) { this.lock(); n.start(this.nmode, this.diff); } }
  netStart(m) { document.activeElement?.blur(); B.remove('inmenu', 'results', 'paused', 'picking', 'cine', 'clash'); this.G.paused = false; pauseAudio(false); this.G.startNet(m); musicSet('battle', 0); if (!document.pointerLockElement) this.lock(); }
  netLost(why) { const u = new URL(location.href); try { sessionStorage.wbWhy = why; } catch { } u.search = ''; if (document.pointerLockElement) document.exitPointerLock(); location.href = u; }
  leave() { this.G.net.leave(); }
  show() { const G = this.G; G.toMenu(); B.remove('paused', 'results', 'play', 'picking'); B.add('inmenu'); G.paused = false; pauseAudio(false); musicSet('menu'); this.pick(this.mode, this.diff); this.lobby(); }
  lock() { try { this.G.renderer.domElement.requestPointerLock()?.catch?.(() => { }); } catch { } }
  play() { if (!B.contains('inmenu')) this.show(); this.techs(); } // every match starts with choosing techniques
  fight() { document.activeElement?.blur(); B.remove('inmenu', 'results', 'paused'); this.G.paused = false; pauseAudio(false); this.G.start(this.mode, this.diff); musicSet('battle', 0); this.lock(); }
  pause() { const G = this.G; if (G.paused || B.contains('paused') || G.phase !== 'fight' && G.phase !== 'ready') return; if (!G.net) G.paused = true; for (const k in G.keys) G.keys[k] = false; for (const k in G.mouse) G.mouse[k] = false; B.add('paused'); if (!G.net) pauseAudio(true); }
  resume() { document.activeElement?.blur(); B.remove('paused'); this.G.paused = false; pauseAudio(false); this.lock(); }
  rematch() { const n = this.G.net; if (n) { if (n.host) { if (n.players.filter(p => p.on && p.ready).length > 1) n.start(this.nmode, this.diff); else this.menu(); } return; } if (this.G.planet.broken || this.G.doom.state) this.fresh(); else this.play(); }
  menu() { const n = this.G.net; if (n) { if (n.guest) return n.leave(); n.toAll({ lobby: 1 }); return this.show(); } if (this.G.planet.health < .6 || this.G.doom.state) { this.reload(''); } else this.show(); }
  fresh() { if (this.G.net) return this.G.net.host && this.G.net.fresh(this.nmode, this.diff); this.reload(this.mode); }
  reload(go) { try { sessionStorage.wbGo = go; sessionStorage.wbSeed = 1 + Math.random() * 2e9 | 0; } catch { } location.reload(); }
  auto(err) { // after a reload for a new planet: straight to choosing techniques for the next fight
    let go = ''; try { err ||= sessionStorage.wbWhy; delete sessionStorage.wbWhy; } catch { } if (err) { B.add('joining'); this.err(err); return this.show(); } try { go = sessionStorage.wbGo || ''; delete sessionStorage.wbGo; } catch { } const q = new URLSearchParams(location.search); if (DIFF[q.get('ai')]) this.pick(this.mode, q.get('ai')); if (q.has('dummy')) go = 'sandbox'; if (MODES[go]) this.pick(go, this.diff); this.show(); if (MODES[go]) this.techs();
  }
  results(portrait) {
    const G = this.G, me = G.me, s = G.st0; if (document.pointerLockElement) document.exitPointerLock(); const win = G.fighters.some(f => f.hp > 0 && f.team === me.team), gu = G.net?.guest; const draw = !G.fighters.some(f => f.hp > 0); $('#rt').textContent = win ? 'VICTORY' : draw ? 'DRAW' : 'DEFEATED'; $('#rt').classList.toggle('lose', !win && !draw); const n = Math.round(G.time - s.t);
    $('#rs').textContent = `${n / 60 | 0}:${String(n % 60).padStart(2, '0')}   -   ${G.cities.lost - s.lost} buildings destroyed   -   ${G.planet.broken ? 'planet destroyed' : 'planet ' + Math.round(G.planet.health * 100) + '%'}`;
    const T = $('#rf'); T.innerHTML = '<tr><th></th><th></th><th>DAMAGE</th><th>BEST COMBO</th><th>FORM</th></tr>'; for (const f of G.fighters) { const r = T.insertRow(); r.className = f.hp > 0 ? '' : 'out'; const c = document.createElement('canvas'); c.width = c.height = 120; r.insertCell().append(c); f.model.expr = ''; f.model.face(f.hp > 0 ? 'fierce' : 'hurt'); portrait(f, c); for (const x of [f === me ? f.name + ' (YOU)' : f.name, Math.round(f.total), f.best, FORMS[f.tier].name]) r.insertCell().textContent = x; }
    $('#again').textContent = G.planet.broken || G.doom.state ? 'FIGHT AGAIN, NEW PLANET' : 'REMATCH ON THIS PLANET'; $('#newp').style.display = G.planet.broken || G.doom.state ? 'none' : ''; B.add('results'); musicSet('menu'); $('#again').disabled = !!gu; if (gu) { $('#again').textContent = 'WAITING FOR HOST'; $('#newp').style.display = 'none'; } $('#again').focus();
  }
}
