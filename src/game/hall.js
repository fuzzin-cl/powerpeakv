// The public lobby: which open games there are right now. A room its host keeps private never gets here.
// Opened from our own server, the server knows. On a plain web page there is no server, so hosts pin a small card to two free public message
// boards (MQTT over a WebSocket) and everyone else reads them there. A card vanishes by itself when its host does ("last will").
// Anybody can write on those boards, so nothing read from them is trusted: tidy() lets through only well-formed cards, and only numbers and known words
const BOARDS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], TOPIC = 'powerpeakv/lobby/2/', BEAT = 25000, STALE = 70000;
const TXT = new TextEncoder(), STR = new TextDecoder(), str = s => { const b = TXT.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const MODES = ['versus', 'coop', 'team', 'ffa', 'royale', 'royale2', 'royaleX', 'royale2X'], DIFFS = ['easy', 'normal', 'hard', 'brutal'], int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
// { c: code, n: players in it, x: places, run: fighting now, mode, diff, cast: [[character 0-15, player's place or -1, team, still standing, free to take over]] }
export function tidy(m) {
  if (!m || typeof m !== 'object' || !/^[A-Z]{5}$/.test(m.c) || !int(m.n, 1, 16) || !int(m.x, 1, 16)) return null; const i = m.i && typeof m.i === 'object' ? m.i : {}, L = Array.isArray(i.cast) ? i.cast.slice(0, 16) : [];
  if (L.some(c => !Array.isArray(c) || !int(c[0], 0, 15) || !int(c[1], -1, 15) || !int(c[2], 0, 15))) return null; return { c: m.c, n: m.n, x: m.x, run: !!i.run && L.length > 1, mode: MODES.includes(i.mode) ? i.mode : 'versus', diff: DIFFS.includes(i.diff) ? i.diff : 'normal', cast: L.map(c => [c[0], c[1], c[2], c[3] ? 1 : 0, c[4] ? 1 : 0]) };
}
class Board { // the few parts of MQTT 3.1.1 this needs
  constructor(url, { will, ready, got }) { Object.assign(this, { url, will, ready, got, wait: 2000 }); this.open(); }
  open() {
    if (this.off) return; let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer'; this.on = false; let buf = new Uint8Array(0);
    w.onopen = () => this.pack(0x10, [...str('MQTT'), 4, this.will ? 0x26 : 2, 0, 40, ...str('ppv' + Array.from(crypto.getRandomValues(new Uint32Array(3)), x => x.toString(36)).join('').slice(0, 18)), ...(this.will ? [...str(this.will), 0, 0] : [])]); // clean session; the will is an empty card that stays
    w.onmessage = e => { const b = new Uint8Array(e.data), j = new Uint8Array(buf.length + b.length); j.set(buf); j.set(b, buf.length); buf = j; if (buf.length > 262144) return w.close(); for (;;) { let n = 0, k = 1, m = 1; for (; ; k++, m *= 128) { if (k >= buf.length) return; if (k > 4) return w.close(); n += (buf[k] & 127) * m; if (!(buf[k] & 128)) break; } if (buf.length < k + 1 + n) return; const p = buf.slice(k + 1, k + 1 + n), h = buf[0]; buf = buf.slice(k + 1 + n); this.read(h, p); } };
    w.onclose = () => { clearInterval(this.beat); this.on = false; if (this.off) return; setTimeout(() => this.open(), this.wait); this.wait = Math.min(60000, this.wait * 2); }; w.onerror = () => { };
  }
  read(h, p) { if (h >> 4 === 2) { if (p[1]) return this.end(); this.on = true; this.wait = 2000; this.beat = setInterval(() => this.pack(0xC0, []), 30000); this.ready(this); } else if (h >> 4 === 3) { const n = p[0] << 8 | p[1]; this.got?.(STR.decode(p.slice(2, 2 + n)), STR.decode(p.slice(2 + n + (h & 6 ? 2 : 0))), !!(h & 1)); } }
  pack(h, b) { if (this.w?.readyState !== 1) return; const L = []; let n = b.length; do { L.push(n % 128 | (n > 127 ? 128 : 0)); n = n / 128 | 0; } while (n); this.w.send(new Uint8Array([h, ...L, ...b])); }
  pin(topic, text) { if (this.on) this.pack(0x31, [...str(topic), ...TXT.encode(text)]); }
  watch(topic) { this.pack(0x82, [0, 1, ...str(topic), 0]); }
  end() { this.off = true; clearInterval(this.beat); this.pack(0xE0, []); try { this.w?.close(); } catch { } }
}
// ---- a host's side: card() returns what to show, or null while the room is private
export class Pin {
  constructor(code, card) { this.t = TOPIC + code; this.card = card; this.L = []; this.last = ''; this.x = setInterval(() => this.put(true), BEAT); addEventListener('pagehide', this.bye = () => this.end()); this.put(); }
  put(again) {
    const c = this.card(), s = c ? JSON.stringify(c) : ''; if (!c && !this.L.length) return; if (c && !this.L.length) this.L = BOARDS.map(u => new Board(u, { will: this.t, ready: b => { const n = this.card(); if (n) b.pin(this.t, JSON.stringify({ ...n, at: Date.now() })); } })); // a private room never even connects
    if (s === this.last && !again) return; this.last = s; for (const b of this.L) b.pin(this.t, c ? JSON.stringify({ ...c, at: Date.now() }) : ''); if (!c) { for (const b of this.L) b.end(); this.L = []; }
  }
  end() { clearInterval(this.x); removeEventListener('pagehide', this.bye); for (const b of this.L) { b.pin(this.t, ''); b.end(); } this.L = []; }
}
// ---- everybody else's side: calls show(list) whenever something changes
export function watchBoards(show) {
  const all = new Map(), tell = () => { const now = Date.now(), by = new Map(); for (const [k, g] of all) { if (now - g.seen > STALE) { all.delete(k); continue; } const o = by.get(g.c); if (!o || g.at > o.at) by.set(g.c, g); } show([...by.values()].slice(0, 60)); };
  const L = BOARDS.map((u, i) => new Board(u, { ready: b => b.watch(TOPIC + '+'), got: (t, m, old) => {
    const c = t.slice(TOPIC.length), k = i + c; if (!/^[A-Z]{5}$/.test(c)) return; if (!m) { if (all.delete(k)) tell(); return; } if (m.length > 2000 || all.size > 400 && !all.has(k)) return; let j; try { j = JSON.parse(m); } catch { return; }
    const g = tidy(j); if (!g || g.c !== c) return; g.at = Number.isFinite(j.at) ? j.at : 0; if (old && Math.abs(Date.now() - g.at) > STALE) return; g.seen = Date.now(); all.set(k, g); tell(); // a card left behind by a host long gone is ignored until it is pinned again
  } })), x = setInterval(tell, 10000); return () => { clearInterval(x); L.forEach(b => b.end()); };
}
