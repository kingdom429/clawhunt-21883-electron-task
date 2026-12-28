// Reference solution: incremental index + batched async scan + search cache.
//
// - build(): reads every file once, in batches, yielding to the event loop
//   between batches so the Electron main process stays responsive.
// - refresh(): lists metadata only; re-reads just new/changed files
//   (mtime or size differs), drops deleted files, keeps the rest untouched.
// - search(): results cached per normalised query; the cache is invalidated
//   whenever refresh() observes any change.
export function createIndex(io, options = {}) {
  const batchSize = Math.max(1, options.batchSize ?? 25);
  const onProgress = options.onProgress || null;
  let entries = new Map(); // path -> {path, mtime, size, content}
  let searchCache = new Map();
  const stats = { builds: 0, refreshes: 0, searches: 0, cacheHits: 0, filesRead: 0 };

  const yieldLoop = () => new Promise((resolve) => setImmediate(resolve));

  async function readInBatches(metas, into) {
    let read = 0;
    for (let i = 0; i < metas.length; i += batchSize) {
      const batch = metas.slice(i, i + batchSize);
      for (const meta of batch) {
        const content = io.readFile(meta.path);
        stats.filesRead += 1;
        read += 1;
        into.set(meta.path, { ...meta, content });
      }
      if (onProgress) onProgress({ done: Math.min(i + batch.length, metas.length), total: metas.length, batch: batch.length });
      if (i + batch.length < metas.length) await yieldLoop();
    }
    return read;
  }

  return {
    async build() {
      stats.builds += 1;
      const metas = io.listFiles();
      const next = new Map();
      const read = await readInBatches(metas, next);
      entries = next;
      searchCache = new Map();
      return { indexed: entries.size, read, removed: 0 };
    },

    async refresh() {
      stats.refreshes += 1;
      const metas = io.listFiles();
      const seen = new Set();
      const changed = [];
      for (const meta of metas) {
        seen.add(meta.path);
        const prev = entries.get(meta.path);
        if (!prev || prev.mtime !== meta.mtime || prev.size !== meta.size) changed.push(meta);
      }
      let removed = 0;
      for (const path of [...entries.keys()]) {
        if (!seen.has(path)) { entries.delete(path); removed += 1; }
      }
      const read = await readInBatches(changed, entries);
      if (read > 0 || removed > 0) searchCache = new Map();
      return { indexed: entries.size, read, removed };
    },

    async search(query) {
      stats.searches += 1;
      const q = String(query ?? '').trim().toLowerCase();
      if (!q) return [];
      const cached = searchCache.get(q);
      if (cached) {
        stats.cacheHits += 1;
        return cached.map((r) => ({ ...r }));
      }
      const results = [];
      for (const e of entries.values()) {
        const hay = e.content.toLowerCase();
        let matches = 0, at = hay.indexOf(q);
        while (at !== -1) { matches += 1; at = hay.indexOf(q, at + q.length); }
        if (matches > 0 || e.path.toLowerCase().includes(q)) {
          results.push({ path: e.path, matches });
        }
      }
      results.sort((a, b) => b.matches - a.matches || a.path.localeCompare(b.path));
      searchCache.set(q, results);
      return results.map((r) => ({ ...r }));
    },

    stats() { return { ...stats, indexed: entries.size }; },
  };
}
