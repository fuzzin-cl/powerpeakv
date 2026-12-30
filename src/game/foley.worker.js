import { BOOK } from './foley.js';
const half = +self.name; // two of these share the work
for (const [n, c, make] of BOOK.filter((_, i) => i % 2 === half)) for (let i = 0; i < c; i++) { const b = make(); postMessage([n, b], b.map(x => x.buffer)); }
