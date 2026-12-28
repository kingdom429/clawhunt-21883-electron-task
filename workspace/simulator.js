// Local simulator: builds an index over the synthetic sample tree,
// searches, applies a file change, refreshes and searches again.
// Usage: node simulator.js [--impl ../reference]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const implArg = process.argv.includes('--impl')
  ? process.argv[process.argv.indexOf('--impl') + 1] : '.';
const { createIndex } = await import(path.resolve(here, implArg, 'indexer.js'));
const { createMockFs, makeFile } = await import(path.resolve(here, implArg, 'mock-fs.js'));

const tree = JSON.parse(readFileSync(path.join(here, 'data', 'sample-tree.json'), 'utf8'));
const io = createMockFs(tree);
const progress = [];
const index = createIndex(io, { batchSize: 4, onProgress: (p) => progress.push(p) });

console.log('build:', await index.build(), 'io counters:', io.counters);
console.log('progress batches:', progress.map((p) => p.batch).join(','));
console.log('search "invoice":', await index.search('invoice'));
console.log('search "invoice" again:', await index.search('invoice'));
console.log('stats:', index.stats());

io.resetCounters();
io.upsert(makeFile('docs/notes.txt', 'invoice invoice invoice updated', 2000));
io.remove('docs/old.txt');
console.log('refresh after 1 change + 1 delete:', await index.refresh(), 'io counters:', io.counters);
console.log('search "invoice" after refresh:', await index.search('invoice'));
console.log('stats:', index.stats());
