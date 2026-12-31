// Serves the built game and the online rooms. `npm run online` builds first, then starts this.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { attach, lanAddress } from './relay.js';
const ROOT = fileURLToPath(new URL('../dist', import.meta.url)), PORT = +process.env.PORT || 5180, TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const cache = new Map(), load = async f => { if (!cache.has(f)) { const b = await readFile(f); cache.set(f, { b, z: gzipSync(b) }); } return cache.get(f); }; // the build does not change while this runs
const s = createServer(async (q, r) => {
  try { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(ROOT, u.endsWith('/') ? u + 'index.html' : u)); if (!f.startsWith(ROOT + sep)) throw 0; const { b, z } = await load(f), part = extname(f) === '.mp3' && /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); if (part && +part[1] < b.length) { const from = +part[1], to = Math.min(b.length - 1, part[2] ? +part[2] : Infinity); r.writeHead(206, { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${b.length}`, 'content-length': Math.max(0, to - from + 1), 'cache-control': 'no-cache' }); return r.end(b.subarray(from, to + 1)); } // songs are picked up in the middle
    const gz = extname(f) !== '.mp3' && /\bgzip\b/.test(q.headers['accept-encoding'] || ''); r.writeHead(200, { ...(gz && { 'content-encoding': 'gzip' }), vary: 'accept-encoding', 'x-content-type-options': 'nosniff', 'content-type': TYPE[extname(f)] || 'application/octet-stream', 'cache-control': u.includes('/assets/') ? 'max-age=31536000' : 'no-cache' }); r.end(gz ? z : b); } catch { r.writeHead(404); r.end('Not found'); }
});
attach(s); s.listen(PORT, () => console.log(`\n  PowerPeakV is running.\n\n  On this computer:   http://localhost:${PORT}\n  On your network:    http://${lanAddress() || '(no network found)'}:${PORT}\n\n  Keep this window open while you play. Ctrl+C stops it.\n`));
