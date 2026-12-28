// Synthetic in-memory filesystem mock (shared shape for workspace/reference).
// Counts every list/stat/read so performance is measured with deterministic
// counters instead of wall-clock time.
export function createMockFs(files) {
  const store = new Map();
  for (const f of files) store.set(f.path, { ...f });
  const counters = { listCalls: 0, statCalls: 0, readCalls: 0, bytesRead: 0 };
  return {
    counters,
    listFiles() {
      counters.listCalls += 1;
      return [...store.values()].map(({ path, mtime, size }) => ({ path, mtime, size }));
    },
    stat(path) {
      counters.statCalls += 1;
      const f = store.get(path);
      return f ? { path: f.path, mtime: f.mtime, size: f.size } : null;
    },
    readFile(path) {
      counters.readCalls += 1;
      const f = store.get(path);
      if (!f) throw new Error(`ENOENT: ${path}`);
      counters.bytesRead += f.content.length;
      return f.content;
    },
    // Test/simulator helpers (not used by the indexer itself).
    upsert(file) { store.set(file.path, { ...file }); },
    remove(path) { store.delete(path); },
    resetCounters() { counters.listCalls = 0; counters.statCalls = 0; counters.readCalls = 0; counters.bytesRead = 0; },
  };
}
export function makeFile(path, content, mtime = 1000) {
  return { path, content, mtime, size: content.length };
}
