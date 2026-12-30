// Rooms for online play. No dependencies: a small WebSocket server that passes messages between the host and the guests.
import { createHash } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { serve } from './rooms.js';
const PATH = '/wb-ws', MAXMSG = 512 * 1024;
export const lanAddress = () => { const L = Object.values(networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address); return L.find(a => a.startsWith('192.168.')) || L.find(a => a.startsWith('10.')) || L[0]; };

class Sock { // one browser connection
  constructor(s) {
    this.s = s; this.buf = Buffer.alloc(0); this.parts = []; this.size = 0; this.on = () => { }; this.gone = () => { }; this.dead = false; s.setNoDelay(true); s.setTimeout(0);
    s.on('data', d => { this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; try { while (this.frame()); } catch { this.end(); } }); s.on('error', () => this.end()); s.on('close', () => this.end());
  }
  end() { if (this.dead) return; this.dead = true; this.s.destroy(); this.gone(); }
  frame() {
    const b = this.buf; if (b.length < 2) return false; const op = b[0] & 15, fin = b[0] & 128; let n = b[1] & 127, o = 2; if (!(b[1] & 128)) throw 0; if (n === 126) { if (b.length < 4) return false; n = b.readUInt16BE(2); o = 4; } else if (n === 127) { if (b.length < 10) return false; n = Number(b.readBigUInt64BE(2)); o = 10; }
    if (n + this.size > MAXMSG) throw 0; if (b.length < o + 4 + n) return false; const k = b.subarray(o, o + 4), p = Buffer.from(b.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; this.buf = b.subarray(o + 4 + n);
    if (op === 8) { this.end(); return false; } if (op === 9) { this.raw(10, p); return true; } if (op === 10) { this.alive = true; return true; } this.parts.push(p); this.size += n; if (fin) { const t = Buffer.concat(this.parts).toString(); this.parts = []; this.size = 0; this.on(t); } return !this.dead;
  }
  raw(op, p) { if (this.dead) return; const n = p.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10); if (n >= 65536) { h[0] = 128 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); } this.s.write(Buffer.concat([h, p])); }
  send(m) { if (this.s.writableLength > 8e6) return this.end(); this.raw(1, Buffer.from(typeof m === 'string' ? m : JSON.stringify(m))); }
}
export function attach(server, lan = true) {
  const all = new Set(); setInterval(() => { for (const w of all) { if (w.dead) { all.delete(w); continue; } if (w.alive === false) { w.end(); continue; } w.alive = false; w.raw(9, Buffer.alloc(0)); } }, 20000).unref();
  server.on('upgrade', (q, s) => {
    if (!q.url.startsWith(PATH)) return; const key = q.headers['sec-websocket-key']; if (!key || all.size > 600) return s.destroy(); s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const w = new Sock(s); all.add(w); const h = q.headers.host || '', ip = lanAddress(); serve(w, lan && ip && /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(h) ? 'http://' + ip + (h.match(/:\d+$/)?.[0] || '') : '', process.env.PUBLIC_URL); // a link made on this computer has to work on the others
  });
}
