// Direct play: the host's browser is the room and every guest connects straight to it (WebRTC, through the PeerJS library).
// PeerJS's public service introduces the browsers, and relays only when a network blocks direct connections.
import { Peer } from 'peerjs';
import { ownRoom, serve, rooms, card, board } from '../../server/rooms.js';
import { Pin } from './hall.js';
const ID = c => 'powerpeakv-v3-' + c, CHUNK = 15000, wait = ms => new Promise(r => setTimeout(r, ms));
const rid = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), x => x.toString(36)).join('');
const open = (id, opt) => new Promise((ok, no) => { const p = id ? new Peer(id, opt) : new Peer(opt), x = setTimeout(() => { p.destroy(); no(Error('timeout')); }, 10000); p.once('open', () => { clearTimeout(x); ok(p); }); p.once('error', e => { clearTimeout(x); p.destroy(); no(Error(e.type === 'unavailable-id' ? 'taken' : 'offline')); }); });
class Pipe { // a connection that behaves like the relay's. Long messages are cut up and rejoined
  constructor(c) { this.c = c; this.buf = []; this.early = []; this.dead = false; c.on('data', t => { if (typeof t !== 'string') return; if (t[0] === '+') { this.buf.push(t.slice(1)); if (this.buf.length > 300) this.end(); return; } const m = this.buf.join('') + t.slice(1); this.buf = []; this.f ? this.f(m) : this.early.push(m); }); c.on('close', () => this.end()); c.on('error', () => this.end()); c.on('iceStateChanged', s => { if (s === 'failed') this.end(); }); }
  get on() { return this.f; } set on(f) { this.f = f; for (const m of this.early.splice(0)) f(m); }
  send(m) { if (typeof m !== 'string') m = JSON.stringify(m); if (!this.c.open) return; if (this.c.bufferSize > 600) return this.end(); while (m.length > CHUNK) { this.c.send('+' + m.slice(0, CHUNK)); m = m.slice(CHUNK); } this.c.send('.' + m); }
  end() { if (this.dead) return; this.dead = true; setTimeout(() => this.c.close(), 250); this.gone?.(); }
}
// what Net talks to instead of a WebSocket
class Sock { constructor() { this.readyState = 1; } close() { this.end?.(); } }
export async function hostRoom(code, token) {
  let keep = null; const key = 'wbHost' + code; try { keep = JSON.parse(sessionStorage[key] || 'null'); } catch { } if (!keep) throw Error('not host');
  let br; for (let i = 0; !br; i++) try { br = await open(ID(code), { token: keep.tok }); } catch (e) { if (i === 7) throw e; await wait(1500); } // after a reload the old name can take a moment to free up
  ownRoom(code, token, keep.room, r => { try { sessionStorage[key] = JSON.stringify({ tok: keep.tok, room: r }); } catch { } });
  const pin = new Pin(code, () => card(rooms.get(code))); board.on = () => pin.put();
  br.on('connection', c => c.on('open', () => { const w = new Pipe(c); serve(w, null); })); br.on('error', e => console.warn('peer:', e.type)); br.on('disconnected', () => setTimeout(() => { if (!br.destroyed && br.disconnected) br.reconnect(); }, 3000)); // only new guests need the service; running fights carry on without it
  const s = new Sock(), me = { send: m => queueMicrotask(() => s.onmessage?.({ data: typeof m === 'string' ? m : JSON.stringify(m) })), end: () => { } }; serve(me, null); s.send = t => me.on(t); s.end = () => { board.on = null; pin.end(); me.gone(); setTimeout(() => br.destroy(), 300); }; addEventListener('pagehide', () => br.destroy()); return s;
}
export async function joinHost(code, patient) { // patient: the host is reloading too, so keep trying
  let br = await open(); const till = Date.now() + (patient ? 45000 : 0); let why; addEventListener('pagehide', () => br.destroy());
  do {
    if (br.destroyed || br.disconnected) { br.destroy(); try { br = await open(); } catch (e) { why = e.message; await wait(1500); continue; } } // the service may drop us between tries
    const c = br.connect(ID(code), { serialization: 'raw', reliable: true }), pipe = new Pipe(c); let bad;
    try { await new Promise((ok, no) => { bad = e => no(Error(e.type === 'peer-unavailable' ? 'nobody' : 'blocked')); br.on('error', bad); c.on('open', ok); c.on('error', () => no(Error('blocked'))); setTimeout(() => no(Error('blocked')), patient ? 9000 : 15000); }); const s = new Sock(); pipe.on = m => s.onmessage?.({ data: m }); pipe.gone = () => { s.readyState = 3; s.onclose?.(); }; s.send = m => pipe.send(m); s.end = () => { pipe.end(); setTimeout(() => br.destroy(), 600); }; br.off('error', bad); br.on('error', () => { }); return s; } catch (e) { why = e.message; br.off('error', bad); c.close(); if (patient) await wait(1500); }
  } while (Date.now() < till);
  br.destroy(); if (why === 'offline' || why === 'timeout') throw Error(why); throw Error(why === 'blocked' ? 'Found the service, but could not connect to the host. One of your networks may block it.' : 'There is no room with that code.');
}
export function newRoom(code, pub) { sessionStorage['wbHost' + code] = JSON.stringify({ tok: rid(), room: { pub } }); }
export const isHost = code => { try { return !!sessionStorage['wbHost' + code]; } catch { return false; } };
export const forget = code => { try { delete sessionStorage['wbHost' + code]; } catch { } };
