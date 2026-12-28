# Local File Index — Performance Optimisation Task Package (#21883)

Electron desktop app whose main process indexes a local folder tree for
search. The initial version full-scans and re-reads every file on startup
and on every refresh, blocking the main process. The task: incremental
indexing, batched asynchronous scanning and a search-result cache, without
changing search results. See `TASK.md` for the full specification.

## Requirements

- Node.js 18+ (developed and verified on Node v24.22.1)
- Standard library only — no packages to install, no Electron binary needed:
  the main-process core logic runs against a synthetic filesystem mock

## Layout

```
TASK.md               task specification and interface contract
SOURCE-LICENSE.md     originality and licence statement
VERIFICATION.md       recorded verification commands and output
run.sh                one-command demo + verification
workspace/            initial implementation (full synchronous scan)
  indexer.js  mock-fs.js  simulator.js
  data/sample-tree.json   synthetic example tree
reference/            optimised reference solution, same interface
verifier/
  verifier.test.js    independent behavioural verifier (node:test)
```

## One command

```bash
./run.sh
```

Runs the simulator with the reference solution, then the verifier against
the reference solution (expected: all pass) and against the initial
workspace (expected: performance failures, proving the task is real).

## Manual commands

```bash
cd workspace
node simulator.js                  # initial version
node simulator.js --impl ../reference
cd ..
IMPL_DIR=$PWD/reference node --test verifier/verifier.test.js
IMPL_DIR=$PWD/workspace node --test verifier/verifier.test.js
```

Performance is asserted with deterministic counters (mock-IO read counts,
progress batch sizes, cache hits), never wall-clock time, so results are
stable on any machine.
