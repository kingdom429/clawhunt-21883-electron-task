# Task: Electron Desktop — Local File Index Performance Optimisation

## Background

A desktop app (Electron main process) indexes a user folder tree so files
can be searched by name and content. On large trees the current version
freezes the app on startup and on every refresh.

## Initial behaviour (workspace/)

`createIndex(io, options)` with `build()`, `refresh()`, `search(query)`,
`stats()`. The initial implementation:

- `build()` / `refresh()`: lists the tree and **reads every file's full
  content, every time**, in one synchronous pass.
- `search(query)`: rescans all indexed content on every call; no cache.
- Results are correct — only the cost is wrong.

## Optimisation requirements

Keep the exact same interface and search semantics, and make the cost
proportional to change, not tree size:

1. **Incremental refresh** — `refresh()` lists metadata only and re-reads
   just new or changed files (a file is changed when `mtime` **or** `size`
   differs). Deleted files leave the index. A no-change refresh reads
   **zero** file contents.
2. **Batched asynchronous scanning** — scanning proceeds in batches of at
   most `options.batchSize` files, yielding to the event loop between
   batches (so the Electron main process stays responsive), reporting
   progress via `options.onProgress({done, total, batch})` per batch.
3. **Search-result cache** — repeated searches with the same normalised
   query are served from cache (`stats().cacheHits` increases); any change
   observed by `refresh()` invalidates the cache so results never go stale.
4. **No regressions** — search results (paths, match counts, ordering) are
   identical to the initial version for every tree and query, including
   filename-only matches, case-insensitivity and empty queries.

## Interface contract

```js
import { createIndex } from './indexer.js';
const index = createIndex(io, { batchSize, onProgress });
await index.build();    // -> { indexed, read, removed }
await index.refresh();  // -> { indexed, read, removed }
await index.search(q);  // -> [{ path, matches }] sorted by matches desc, path asc
index.stats();          // -> { builds, refreshes, searches, cacheHits, filesRead, indexed }
```

`io` is the filesystem seam (real `fs` in the app, `mock-fs.js` here):

- `io.listFiles()` -> `[{ path, mtime, size }]` metadata for the whole tree
- `io.readFile(path)` -> file content string
- `io.stat(path)` -> metadata or `null`

Search semantics: query is trimmed and lower-cased; empty query returns
`[]`. A file matches when its path or content contains the query
(case-insensitive). `matches` counts non-overlapping content occurrences
(filename-only matches report `matches: 0`).

## Acceptance criteria

1. Complete task package: task description, initial workspace, reference
   solution and verifier.
2. Environment starts independently and reproduces stably (Node standard
   library only, `./run.sh`).
3. Verifier independently designed, covering function and regression plus
   correctness and performance checks (deterministic counters).
4. Incomplete implementations and test evasion fail; different correct
   implementations pass (behavioural assertions only).
5. Source and licence statement included (`SOURCE-LICENSE.md`).
