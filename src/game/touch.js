// Touch screens. A stick appears under the left thumb, a drag anywhere else turns the view, and the buttons send the same key codes as the keyboard.
// Pushing the stick well past its edge sprints or dashes. A drag that starts on a button turns the view too, so you can aim a beam while holding it.
const B = document.body.classList, $ = s => document.querySelector(s), R = 52, FAR = 1.45; // stick radius in px, and how far past it a dash starts
export const TOUCHCAP = ['ATTACK', 'HEAVY', '1', '2', '3', '4'], TOUCHHELP = [['MOVE'], ['DRAG', 'look / aim, also while holding a button'], ['LEFT THUMB', 'move'], ['UP / DOWN', 'jump, or fly up and down'], ['PUSH FAR', 'sprint / dash: slide the left thumb well past the ring'], ['VANISH', 'vanish'], ['FIGHT'], ['GUARD hold', 'guard'], ['LOCK', 'lock on, next opponent. Hold: off'], ['OTHER'], ['CHARGE hold', 'charge energy'], ['TRANSFORM', 'shows when the pink bar is full'], ['SENSE KI', 'find opponents'], ['SWAP', 'move techniques: then tap two of their buttons'], ['MINIMAP', 'tap for the planet map']];
export const touch = {
  move: [0, 0], look: [0, 0], dash: false, code: {}, hits: [], ptr: new Map(),
  key(c) { const m = this.move; return c === 'KeyW' ? Math.max(0, -m[1]) : c === 'KeyS' ? Math.max(0, m[1]) : c === 'KeyA' ? Math.max(0, -m[0]) : c === 'KeyD' ? Math.max(0, m[0]) : c === 'ShiftLeft' && this.dash || this.code[c] ? 1 : 0; },
  clear() { this.move = [0, 0]; this.look = [0, 0]; this.dash = false; this.code = {}; this.hits = []; this.ptr.clear(); document.querySelectorAll('.held').forEach(e => e.dataset.k && e.classList.remove('held')); const s = $('#stick'); if (s) s.className = ''; },
  // full screen, sideways, where the browser allows it. It has to be called from a tap
  full() { const d = document.documentElement; if (document.fullscreenElement || !d.requestFullscreen || !matchMedia('(pointer:coarse)').matches) return; d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); }
};
const TAP = { Tab: 1, KeyZ: 1, KeyX: 1, KeyB: 1, KeyT: 1, Pause: 1, Map: 1 };
// may(): touch can be used at all right now; busy(): a fight is on, so touches play the game; change(): somebody switched to or from touch
export function initTouch({ may, busy, change, pause }) {
  const set = on => { if (B.contains('touch') === on || on && !may()) return; B.toggle('touch', on); if (on) B.remove('pad'); touch.clear(); change(); };
  const stick = (p, x, y) => { let dx = x - p.x, dy = y - p.y; const l = Math.hypot(dx, dy), k = l < 7 ? 0 : Math.min(1, l / R) / l; touch.move = [dx * k, dy * k]; touch.dash = l > R * (touch.dash ? FAR - .2 : FAR); const s = $('#stick'); s.className = touch.dash ? 'on far' : 'on'; const q = l > R * FAR ? R * FAR / l : 1; s.firstChild.style.transform = `translate(${dx * q}px,${dy * q}px)`; };
  if (matchMedia('(pointer:coarse)').matches) set(true);
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; set(true); if (!B.contains('touch') || !busy()) return; e.preventDefault(); const b = e.target.closest?.('[data-k]'), id = e.pointerId; try { e.target.releasePointerCapture?.(id); } catch { }
    touch.hits.push('Mash'); const p = { t: performance.now(), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY };
    if (b) { p.b = b; p.k = b.dataset.k; b.classList.add('held'); if (TAP[p.k]) touch.hits.push(p.k); else touch.code[p.k] = (touch.code[p.k] || 0) + 1; }
    else if (e.clientX < innerWidth * .42 && ![...touch.ptr.values()].some(q => q.stick)) { p.stick = true; const s = $('#stick'); s.style.left = p.x + 'px'; s.style.top = p.y + 'px'; stick(p, p.x, p.y); }
    touch.ptr.set(id, p);
  });
  addEventListener('pointermove', e => { const p = touch.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && e.isTrusted && (e.movementX || e.movementY) && !touch.ptr.size) set(false); return; } if (p.stick) return stick(p, e.clientX, e.clientY); touch.look[0] += e.clientX - p.lx; touch.look[1] += e.clientY - p.ly; p.lx = e.clientX; p.ly = e.clientY; });
  const up = e => { const p = touch.ptr.get(e.pointerId); if (!p) return; touch.ptr.delete(e.pointerId); if (p.stick) { touch.move = [0, 0]; touch.dash = false; $('#stick').className = ''; } if (p.k) { if (![...touch.ptr.values()].some(q => q.b === p.b)) p.b.classList.remove('held'); const off = () => { if (touch.code[p.k]) touch.code[p.k]--; }, n = performance.now() - p.t; n < 70 ? setTimeout(off, 70 - n) : off(); } }; // a very quick tap still lasts a frame or two
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('touchstart', e => { if (B.contains('touch') && busy() && e.cancelable) e.preventDefault(); }, { passive: false }); // no zooming, scrolling or made-up mouse clicks in a fight
  addEventListener('keydown', e => { if (e.isTrusted && !e.target.matches?.('input')) set(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && B.contains('touch')) { touch.clear(); pause(); } }); addEventListener('blur', () => touch.clear());
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && B.contains('touch') && busy()) pause(); }); // the back gesture
}
