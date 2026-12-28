// Independent behavioural verifier. IMPL_DIR selects the implementation.
// Asserts external behaviour and deterministic counters (mock IO read counts,
// progress batch sizes, cache hits) — never wall-clock time, never internals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const implDir = process.env.IMPL_DIR || path.resolve(here, '..', 'reference');
const { createIndex } = await import(path.join(implDir, 'indexer.js'));
const { createMockFs, makeFile } = await import(path.join(implDir, 'mock-fs.js'));

// Deterministic variant tree generator (seeded, unseen by the implementation).
function variantTree(seed, n) {
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo'];
  const files = [];
  for (let i = 0; i < n; i++) {
    const w = words[Math.floor(rnd() * words.length)];
    const reps = 1 + Math.floor(rnd() * 3);
    files.push(makeFile(`dir${i % 7}/file-${seed}-${i}.txt`, Array(reps).fill(w).join(' ') + ` tail${i}`, 1000 + i));
  }
  return files;
}
function expectedSearch(files, q) {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const out = [];
  for (const f of files) {
    const hay = f.content.toLowerCase();
    let matches = 0, at = hay.indexOf(query);
    while (at !== -1) { matches += 1; at = hay.indexOf(query, at + query.length); }
    if (matches > 0 || f.path.toLowerCase().includes(query)) out.push({ path: f.path, matches });
  }
  out.sort((a, b) => b.matches - a.matches || a.path.localeCompare(b.path));
  return out;
}

test('search correctness on variant trees (regression: original path preserved)', async () => {
  for (const seed of [11, 42, 777]) {
    const files = variantTree(seed, 60);
    const io = createMockFs(files);
    const index = createIndex(io, { batchSize: 10 });
    await index.build();
    for (const q of ['alpha', 'DELTA', 'file-' + seed + '-3', 'nonexistent-word', '  echo  ']) {
      assert.deepEqual(await index.search(q), expectedSearch(files, q), `seed=${seed} q=${q}`);
    }
  }
});

test('empty and whitespace queries return no results', async () => {
  const io = createMockFs(variantTree(5, 10));
  const index = createIndex(io);
  await index.build();
  assert.deepEqual(await index.search(''), []);
  assert.deepEqual(await index.search('   '), []);
});

test('build reads each file exactly once', async () => {
  const files = variantTree(9, 80);
  const io = createMockFs(files);
  const index = createIndex(io, { batchSize: 16 });
  const r = await index.build();
  assert.equal(r.indexed, 80);
  assert.equal(io.counters.readCalls, 80);
});

test('refresh with no changes re-reads nothing', async () => {
  const files = variantTree(13, 80);
  const io = createMockFs(files);
  const index = createIndex(io, { batchSize: 16 });
  await index.build();
  io.resetCounters();
  const r = await index.refresh();
  assert.equal(r.read, 0);
  assert.equal(io.counters.readCalls, 0, 'unchanged files must not be re-read');
  assert.equal(r.indexed, 80);
});

test('refresh re-reads only changed/new files and drops deleted ones', async () => {
  const files = variantTree(21, 60);
  const io = createMockFs(files);
  const index = createIndex(io, { batchSize: 10 });
  await index.build();
  const changed = { ...files[3], content: 'zebra zebra', mtime: 9999, size: 11 };
  const added = makeFile('dir0/brand-new.txt', 'zebra', 9999);
  io.upsert(changed); io.upsert(added); io.remove(files[4].path);
  io.resetCounters();
  const r = await index.refresh();
  assert.equal(io.counters.readCalls, 2, 'only the changed + new file may be read');
  assert.equal(r.removed, 1);
  assert.equal(r.indexed, 60);
  const after = files.filter((f) => f.path !== files[4].path && f.path !== files[3].path).concat([changed, added]);
  assert.deepEqual(await index.search('zebra'), expectedSearch(after, 'zebra'));
  assert.deepEqual(await index.search('alpha'), expectedSearch(after, 'alpha'));
});

test('size-only change (same mtime) is still detected', async () => {
  const files = variantTree(31, 20);
  const io = createMockFs(files);
  const index = createIndex(io);
  await index.build();
  io.upsert({ ...files[0], content: files[0].content + ' yak', size: files[0].size + 4 });
  io.resetCounters();
  await index.refresh();
  assert.equal(io.counters.readCalls, 1);
  assert.deepEqual((await index.search('yak')).map((r) => r.path), [files[0].path]);
});

test('scanning is batched: progress reports bounded batches', async () => {
  const files = variantTree(41, 55);
  const io = createMockFs(files);
  const batches = [];
  const index = createIndex(io, { batchSize: 10, onProgress: (p) => batches.push(p) });
  await index.build();
  assert.ok(batches.length >= 5, `expected >=5 progress batches, got ${batches.length}`);
  assert.ok(batches.every((p) => p.batch <= 10), 'no batch may exceed batchSize');
  assert.equal(batches[batches.length - 1].done, 55);
});

test('repeated search is served from cache', async () => {
  const io = createMockFs(variantTree(51, 40));
  const index = createIndex(io);
  await index.build();
  const first = await index.search('bravo');
  const second = await index.search('BRAVO');
  assert.deepEqual(second, first);
  assert.ok(index.stats().cacheHits >= 1, 'second identical search must hit the cache');
});

test('cache is invalidated when refresh observes a change', async () => {
  const files = variantTree(61, 30);
  const io = createMockFs(files);
  const index = createIndex(io);
  await index.build();
  const before = await index.search('quokka');
  assert.deepEqual(before, []);
  io.upsert(makeFile('dir1/quokka.txt', 'quokka quokka', 5000));
  await index.refresh();
  const after = await index.search('quokka');
  assert.deepEqual(after, [{ path: 'dir1/quokka.txt', matches: 2 }]);
});

test('large tree: refresh cost stays proportional to changes, not tree size', async () => {
  const files = variantTree(71, 500);
  const io = createMockFs(files);
  const index = createIndex(io, { batchSize: 50 });
  await index.build();
  io.upsert({ ...files[123], content: 'changed once', mtime: 8888, size: 12 });
  io.resetCounters();
  const r = await index.refresh();
  assert.equal(io.counters.readCalls, 1);
  assert.equal(r.indexed, 500);
  assert.deepEqual(await index.search('alpha'), expectedSearch(
    files.map((f) => (f.path === files[123].path ? { ...f, content: 'changed once' } : f)), 'alpha'));
});
