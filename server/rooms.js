// Room rules: who is in, which planet, who hosts. Used by the server (relay.js) and by a hosting browser (src/game/p2p.js).
// A connection is anything with send(message), end(), and `on` / `gone` callbacks to fill in.
const SEATS = 8, MOST = 16, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', GRACE = 45000; export const rooms = new Map();
const rint = n => crypto.getRandomValues(new Uint32Array(1))[0] % n, seed = () => 1 + rint(2e9 - 1); export const mkCode = () => { let c; do c = Array.from({ length: 5 }, () => ABC[rint(ABC.length)]).join(''); while (rooms.has(c)); return c; };
// a hosting browser rebuilds its own room after a reload. keep: what save() gave it before
export function ownRoom(code, token, keep, save) { const r = { code, pub: !!keep?.pub, big: !!keep?.big, info: keep?.mode ? { mode: keep.mode } : null, seed: keep?.seed || seed(), pend: keep?.pend || null, players: [...Array(MOST).keys()].map(i => { const t = i ? keep?.tokens?.[i] : token; return t ? { i, token: t, ws: null, ready: false, cid: 0 } : null; }), save }; rooms.set(code, r); for (const p of r.players) if (p?.i) p.x = setTimeout(() => { if (!p.ws && r.players[p.i] === p) { r.players[p.i] = null; tell(r); } }, GRACE); store(r); return r; }
const cap = r => /X$/.test(r.info?.mode || r.pend?.mode) ? MOST : SEATS, slot = i => i.toString(MOST + 1); // places: more while the host has a mode for sixteen picked. slot: a seat as one character
const store = r => r.save?.({ pub: r.pub, big: r.big, mode: r.info?.mode, seed: r.seed, pend: r.pend, tokens: r.players.map(p => p?.token) });
const tell = r => { store(r); post(); const m = { t: 'room', code: r.code, pub: r.pub, info: r.info, x: cap(r), seed: r.seed, pend: r.pend, players: r.players.filter(Boolean).map(p => ({ i: p.i, on: !!p.ws, ready: p.ready, cid: p.cid })) }; for (const p of r.players) p?.ws?.send(m); };
const close = (r, why) => { rooms.delete(r.code); post(); for (const p of r.players) { if (p?.ws) { p.ws.send({ t: 'closed', why }); p.ws.end(); } clearTimeout(p?.x); } };
// the public lobby: a card for every open room whose host is there. eyes: connections that asked to be kept up to date
const eyes = new Set(); let due = null; export const board = { on: null };
export const card = r => r?.pub && r.players[0]?.ws ? { c: r.code, n: r.players.filter(p => p?.ws).length, x: cap(r), i: r.info } : null;
const list = () => ({ t: 'list', l: [...rooms.values()].map(card).filter(Boolean).slice(0, 60) }), post = () => { board.on?.(); if (eyes.size) due ||= setTimeout(() => { due = null; const m = JSON.stringify(list()); for (const w of eyes) w.send(m); }, 250); };
let cid = 0;
export function serve(ws, local, base) {
  let r = null, me = null; const wait = setTimeout(() => !me && ws.end(), 15000);
  ws.gone = () => { clearTimeout(wait); eyes.delete(ws); if (!me || me.ws !== ws) return; me.ws = null; me.ready = false; tell(r); const p = me; p.x = setTimeout(() => { if (p.ws || rooms.get(r.code) !== r) return; if (p.i === 0) return close(r, 'The host left.'); r.players[p.i] = null; tell(r); }, p.i && !r.pend ? 8000 : GRACE); };
  ws.on = t => {
    if (t[0] === 'a') { if (me?.i === 0) for (const p of r.players) if (p && p.i && p.ws && p.ready) p.ws.send(t); return; }
    if (t[0] === 'o') { const p = me?.i === 0 && r.players[parseInt(t[1], MOST + 1)]; if (p && p.i && p.ws) p.ws.send('a' + t.slice(2)); return; } // to one guest only
    if (t[0] === 'h') { if (me?.i) r.players[0]?.ws?.send('g' + slot(me.i) + t.slice(1)); return; }
    let m; try { m = JSON.parse(t); } catch { return; } const tok = typeof m.token === 'string' ? m.token.slice(0, 64) : '';
    if (m.t === 'watch' && !me) { clearTimeout(wait); eyes.add(ws); ws.send(list()); } else if (m.t === 'make' && !me && tok) { if (rooms.size > 500) return ws.send({ t: 'closed', why: 'The server is full.' }); const code = mkCode(); r = { code, pub: !!m.pub, big: false, info: null, seed: seed(), players: [{ i: 0, token: tok, ws: null, ready: false, cid: 0 }, ...Array(MOST - 1).fill(null)], pend: null }; rooms.set(code, r); const p = r.players[0], q = r; p.x = setTimeout(() => { if (!p.ws) close(q, ''); }, GRACE); ws.send({ t: 'made', code }); r = null; }
    else if (m.t === 'join' && !me && tok) {
      r = rooms.get(String(m.code).toUpperCase()); if (!r) return ws.send({ t: 'closed', why: 'There is no room with that code.' }); let p = r.players.find(p => p?.token === tok); if (!p) { const i = r.players.indexOf(null); if (i < 0 || r.players.filter(Boolean).length >= cap(r)) return ws.send({ t: 'closed', why: 'That room is full.' }); p = r.players[i] = { i, token: tok, ws: null, ready: false }; }
      clearTimeout(p.x); const old = p.ws; me = p; p.ws = ws; p.ready = false; p.cid = ++cid; if (old) { old.send({ t: 'closed', why: 'This room was opened in another tab.' }); old.end(); } ws.send({ t: 'hello', you: p.i, code: r.code, seed: r.seed, big: r.big, base: base || local || null }); tell(r);
    } else if (!me) return; else if (m.t === 'ready') { me.ready = true; tell(r); } else if (m.t === 'leave') { me.ws = null; if (me.i === 0) close(r, 'The host closed the room.'); else { r.players[me.i] = null; tell(r); } ws.end(); }
    else if (me.i === 0 && m.t === 'reseed') { r.seed = seed(); r.pend = m.pend ?? null; r.big = !!m.big; for (const p of r.players) if (p) p.ready = false; store(r); for (const p of r.players) p?.ws?.send({ t: 'reload', big: r.big }); } else if (me.i === 0 && m.t === 'open') { r.pub = !!m.pub; tell(r); } else if (me.i === 0 && m.t === 'info') { if (JSON.stringify(m.i ?? null).length < 1500) { r.info = m.i ?? null; tell(r); } } else if (me.i === 0 && m.t === 'began') { r.pend = null; tell(r); }
  };
}
