import { attach } from './server/relay.js';
import { rmSync } from 'node:fs';
export default { base: './', worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 2000 }, plugins: [{ name: 'rooms', configureServer(s) { s.httpServer && attach(s.httpServer, false); } }, { name: 'no-dbg', apply: 'build', closeBundle() { rmSync('dist/dbg.js', { force: true }); } }] };
