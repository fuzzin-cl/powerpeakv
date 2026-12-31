// Controllers. Buttons are turned into the same key codes the keyboard uses, so the rest of the game does not care which one you hold.
// Standard layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 VIEW, 9 MENU, 10 L3, 11 R3, 12-15 d-pad up, down, left, right
const $ = s => document.querySelector(s), B = document.body.classList, DEAD = .18;
const HOLD = { 2: 'm0', 3: 'm2', 0: 'Space', 5: 'KeyC', 7: 'ShiftLeft', 6: 'KeyG', 13: 'KeyV' }, TAP = { 1: 'KeyX', 12: 'KeyZ', 14: 'KeyB', 11: 'Tab', 10: 'KeyT', 8: 'Swap' }, TECH = { 2: 'KeyQ', 3: 'KeyE', 1: 'KeyF', 0: 'KeyR' }; // LB + X, Y, B, A
export const PADCAP = ['X', 'Y', 'LB+X', 'LB+Y', 'LB+B', 'LB+A'], PADHELP = [['MOVE'], ['R STICK', 'look / aim'], ['L STICK', 'move'], ['A', 'jump, fly up'], ['RB', 'fly down'], ['RT hold', 'sprint / dash'], ['B', 'vanish'], ['FIGHT'], ['LT hold', 'guard'], ['R3', 'lock on, next opponent. Hold: off'], ['OTHER'], ['D-PAD DOWN hold', 'charge energy'], ['D-PAD UP', 'transform, when the pink bar is full'], ['D-PAD LEFT', 'sense ki: find opponents'], ['L3', 'move techniques: then press two of their buttons'], ['VIEW', 'planet map, or swap sides in split screen'], ['MENU', 'pause']]; // the attacks go in right after FIGHT
const stick = (x = 0, y = 0) => { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (1 - DEAD)) / l; return [x * k, y * k]; };
export class Pad {
  constructor(i) { this.i = i; this.was = []; this.map = {}; this.move = [0, 0]; this.look = [0, 0]; this.code = {}; this.on = false; this.act = 0; this.arm = false; this.at = []; this.last = -1; }
  read(g) { // returns what was pressed just now
    this.on = !!g; if (!g) { this.code = {}; this.map = {}; this.move = [0, 0]; this.look = [0, 0]; this.was = []; return []; }
    const b = i => { const q = g.buttons[i]; return !!q && (q.pressed || q.value > .35); }, hit = []; this.move = stick(g.axes[0], g.axes[1]); this.look = stick(g.axes[2], g.axes[3]); this.g = g;
    for (let i = 0; i < 16; i++) { const d = b(i); if (d && !this.was[i]) { hit.push(i); this.last = i; this.map[i] = b(4) && TECH[i] || HOLD[i]; } else if (!d) this.map[i] = null; if (d) this.at[i] = performance.now(); this.was[i] = d; } // LB decides at the moment of pressing, so a technique stays held after you let go of LB
    if (!this.was.some(Boolean)) this.arm = true; this.code = {}; if (this.arm) for (const i in this.map) if (this.map[i]) this.code[this.map[i]] = 1; if (hit.length || this.move[0] || this.move[1] || this.look[0] || this.look[1]) this.act = performance.now(); return hit;
  }
  tap(i) { return this.was[4] && TECH[i] ? null : TAP[i]; }
  hold() { this.arm = false; } // ignore what is held down right now, so the button that closed a menu does not also attack
  key(c) { const m = this.move; return c === 'KeyW' ? Math.max(0, -m[1]) : c === 'KeyS' ? Math.max(0, m[1]) : c === 'KeyA' ? Math.max(0, -m[0]) : c === 'KeyD' ? Math.max(0, m[0]) : this.code[c] || 0; }
  rumble(k) { const n = performance.now(); if (n - (this.rt || 0) < 90) return; this.rt = n; try { this.g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 160 * k, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * .7) })?.catch?.(() => { }); } catch { } }
}
export const pads = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new Pad(i));
export const live = () => pads.filter(p => p.on);
export function poll(each) { const L = navigator.getGamepads?.() || []; for (const p of pads) { const g = L[p.i], hit = p.read(g?.connected ? g : null); if (p.on) each(p, hit); } }

// Steam's desktop layout (and similar tools) also types and clicks for the controller: B sends Escape, a trigger clicks, and so on. The game already heard the button itself,
// so the copy is dropped before anything else sees it; otherwise B would pause and MENU would pause and resume at once. mouseToo(): false while somebody plays with the real mouse
const COPY = { Escape: [1, 9, 8], Enter: [0], NumpadEnter: [0], Tab: [8, 9], Space: [0, 2], Backspace: [2], ArrowUp: [12], ArrowDown: [13], ArrowLeft: [14], ArrowRight: [15] };
const down = L => { const now = performance.now(), G = navigator.getGamepads?.() || []; return pads.some(p => p.on && L.some(i => now - (p.at[i] ?? -1e9) < 250 || G[p.i]?.buttons[i]?.pressed || G[p.i]?.buttons[i]?.value > .1)); };
const tilt = c => pads.some(p => p.on && (c === 'ArrowUp' ? p.move[1] < 0 : c === 'ArrowDown' ? p.move[1] > 0 : c === 'ArrowLeft' ? p.move[0] < 0 : p.move[0] > 0));
export function noCopies(mouseToo) {
  const drop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('keydown', e => { const L = COPY[e.code]; if (L && !(e.code === 'Space' && !mouseToo()) && (down(L) || e.code.startsWith('Arrow') && tilt(e.code))) drop(e); }, true);
  for (const k of ['mousedown', 'click']) addEventListener(k, e => { if (e.isTrusted && e.detail > 0 && mouseToo() && down([6, 7, 10, 11])) drop(e); }, true); // a click made by our own menu code is not trusted
}
const NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D-PAD UP', 'D-PAD DOWN', 'D-PAD LEFT', 'D-PAD RIGHT'];
export const status = () => live().map((p, i) => `CONTROLLER ${i + 1}: ` + (p.g?.mapping === 'standard' ? p.last < 0 ? 'READY' : 'WORKING, LAST BUTTON ' + NAMES[p.last] : 'UNKNOWN LAYOUT, BUTTONS MAY BE MIXED UP')).join('  /  ') || 'NO CONTROLLER YET: CLICK THE PAGE, THEN PRESS A BUTTON ON IT.\nSTILL NOTHING? EXIT STEAM, THEN CLOSE THE BROWSER COMPLETELY AND OPEN IT AGAIN';

// ---- menus: d-pad or left stick moves to the nearest thing in that direction, A presses it, B goes back
const REP = {}, DIRS = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] };
const items = () => [...document.querySelectorAll('button,select,input[type=range],summary')].filter(e => e.offsetParent && !e.disabled && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length);
export function go(x, y) {
  const L = items(), at = document.activeElement; if (!L.length) return; if (!L.includes(at)) return void (L.find(e => e.matches('.go')) || L[0]).focus();
  if (x && at.matches('input[type=range],select')) { const v = +at.value; if (at.matches('select')) at.selectedIndex = Math.max(0, Math.min(at.options.length - 1, at.selectedIndex + x)); else at.value = v + x * (at.max - at.min) / 20; if (+at.value !== v) at.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const a = at.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2; let best = null, bd = 1e9;
  for (const e of L) { if (e === at) continue; const r = e.getBoundingClientRect(), dx = x ? (x > 0 ? r.left - a.right : a.left - r.right) : Math.max(0, r.left - ax, ax - r.right), dy = y ? (y > 0 ? r.top - a.bottom : a.top - r.bottom) : Math.max(0, r.top - ay, ay - r.bottom); if ((x ? dx : dy) < -6) continue; const d = x ? Math.max(0, dx) + dy * 5 : Math.max(0, dy) + dx * 1.2 + Math.abs(r.left - a.left) * .02; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
export function menu(p, hit, back) {
  const n = performance.now(); let d = hit.find(i => DIRS[i]); const [x, y] = p.move; if (d === undefined && Math.max(Math.abs(x), Math.abs(y)) > .55) d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 15 : 14) : y > 0 ? 13 : 12; else if (d === undefined) for (const i in DIRS) if (p.was[i]) d = i;
  if (d === undefined) REP[p.i] = null; else { const r = REP[p.i]; if (!r || r.d != d) { REP[p.i] = { d, t: n + 380 }; go(...DIRS[d]); } else if (n > r.t) { r.t = n + 110; go(...DIRS[d]); } }
  if (hit.includes(0)) { const e = document.activeElement; if (items().includes(e)) e.matches('select,input') ? go(1, 0) : e.click(); else go(0, 1); } if (hit.includes(1)) back();
}
