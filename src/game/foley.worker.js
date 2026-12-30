import { BOOK } from './foley.js';
for (const [n, c, make] of BOOK) for (let i = 0; i < c; i++) { const b = make(); postMessage([n, b], b.map(x => x.buffer)); }
