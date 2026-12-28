# Verification Record

Environment: Node v24.22.1 (standard library only), Linux.
Date: 2026-12-28 (Asia/Shanghai).

Summary:

- Verifier vs reference solution: **10 tests, 10 passed**.
- Verifier vs initial workspace: **10 tests, 4 passed / 6 failed** — the
  failures are the performance requirements (no-change refresh re-reads
  everything, refresh cost scales with tree size, no batching, no cache),
  which proves the task is real. Correctness tests pass on both.
- Simulator: reference build reads 9 files in batches of 4; after one
  change + one deletion, refresh re-reads exactly 1 file.

## Full `./run.sh` output

```text
Node v24.22.1
== Simulator: reference solution ==
build: { indexed: 9, read: 9, removed: 0 } io counters: { listCalls: 1, statCalls: 0, readCalls: 9, bytesRead: 206 }
progress batches: 4,4,1
search "invoice": [
  { path: 'docs/invoice-2026.txt', matches: 1 },
  { path: 'docs/notes.txt', matches: 1 },
  { path: 'docs/old.txt', matches: 1 }
]
search "invoice" again: [
  { path: 'docs/invoice-2026.txt', matches: 1 },
  { path: 'docs/notes.txt', matches: 1 },
  { path: 'docs/old.txt', matches: 1 }
]
stats: {
  builds: 1,
  refreshes: 0,
  searches: 2,
  cacheHits: 1,
  filesRead: 9,
  indexed: 9
}
refresh after 1 change + 1 delete: { indexed: 8, read: 1, removed: 1 } io counters: { listCalls: 1, statCalls: 0, readCalls: 1, bytesRead: 31 }
search "invoice" after refresh: [
  { path: 'docs/notes.txt', matches: 3 },
  { path: 'docs/invoice-2026.txt', matches: 1 }
]
stats: {
  builds: 1,
  refreshes: 1,
  searches: 3,
  cacheHits: 1,
  filesRead: 10,
  indexed: 8
}

== Verifier vs reference solution (expected: all pass) ==
✔ search correctness on variant trees (regression: original path preserved) (23.097823ms)
✔ empty and whitespace queries return no results (0.51301ms)
✔ build reads each file exactly once (1.443827ms)
✔ refresh with no changes re-reads nothing (2.878771ms)
✔ refresh re-reads only changed/new files and drops deleted ones (1.207011ms)
✔ size-only change (same mtime) is still detected (0.467812ms)
✔ scanning is batched: progress reports bounded batches (1.104437ms)
✔ repeated search is served from cache (0.698308ms)
✔ cache is invalidated when refresh observes a change (0.840642ms)
✔ large tree: refresh cost stays proportional to changes, not tree size (3.157018ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 170.561753

== Verifier vs initial workspace (expected: failures) ==
✔ search correctness on variant trees (regression: original path preserved) (15.889285ms)
✔ empty and whitespace queries return no results (0.311778ms)
✔ build reads each file exactly once (0.467061ms)
✖ refresh with no changes re-reads nothing (1.565599ms)
✖ refresh re-reads only changed/new files and drops deleted ones (0.780791ms)
✖ size-only change (same mtime) is still detected (0.460651ms)
✖ scanning is batched: progress reports bounded batches (0.547712ms)
✖ repeated search is served from cache (0.480961ms)
✔ cache is invalidated when refresh observes a change (0.417627ms)
✖ large tree: refresh cost stays proportional to changes, not tree size (2.723167ms)
ℹ tests 10
ℹ suites 0
ℹ pass 4
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 147.311812

✖ failing tests:

test at verifier/verifier.test.js:70:1
✖ refresh with no changes re-reads nothing (1.565599ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  80 !== 0
  
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:77:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 80,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at verifier/verifier.test.js:82:1
✖ refresh re-reads only changed/new files and drops deleted ones (0.780791ms)
  AssertionError [ERR_ASSERTION]: only the changed + new file may be read
  
  60 !== 2
  
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:92:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 60,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at verifier/verifier.test.js:100:1
✖ size-only change (same mtime) is still detected (0.460651ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  20 !== 1
  
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:108:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 20,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at verifier/verifier.test.js:112:1
✖ scanning is batched: progress reports bounded batches (0.547712ms)
  AssertionError [ERR_ASSERTION]: expected >=5 progress batches, got 1
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:118:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at verifier/verifier.test.js:123:1
✖ repeated search is served from cache (0.480961ms)
  AssertionError [ERR_ASSERTION]: second identical search must hit the cache
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:130:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at verifier/verifier.test.js:146:1
✖ large tree: refresh cost stays proportional to changes, not tree size (2.723167ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  500 !== 1
  
      at TestContext.<anonymous> (file:///home/hatch/workspace/clawhunt/delivery-21883/verifier/verifier.test.js:154:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 500,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

reference exit=0 (want 0), initial exit=1 (want non-zero)
```
