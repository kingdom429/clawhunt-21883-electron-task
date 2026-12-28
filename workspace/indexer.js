// Initial implementation: full synchronous scan on every build/refresh,
// reads every file's content every time, search rescans everything.
// Correct results, poor performance — this is the code to optimise.
export function createIndex(io, options = {}) {
  const onProgress = options.onProgress || null;
  let entries = new Map(); // path -> {path, mtime, size, content}
  const stats = { builds: 0, refreshes: 0, searches: 0, cacheHits: 0, filesRead: 0 };

  function scanAll() {
    const metas = io.listFiles();
    const next = new Map();
    for (const meta of metas) {
      const content = io.readFile(meta.path);
      stats.filesRead += 1;
      next.set(meta.path, { ...meta, content });
    }
    entries = next;
    if (onProgress) onProgress({ done: metas.length, total: metas.length, batch: metas.length });
    return { indexed: entries.size, read: metas.length, removed: 0 };
  }

  return {
    async build() { stats.builds += 1; return scanAll(); },
    async refresh() { stats.refreshes += 1; return scanAll(); },
    async search(query) {
      stats.searches += 1;
      const q = String(query ?? '').trim().toLowerCase();
      if (!q) return [];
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
      return results;
    },
    stats() { return { ...stats, indexed: entries.size }; },
  };
}
