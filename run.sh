#!/usr/bin/env bash
set -u
cd "$(dirname "$0")"
echo "Node $(node -v)"
echo "== Simulator: reference solution =="
(cd workspace && node simulator.js --impl ../reference)
echo
echo "== Verifier vs reference solution (expected: all pass) =="
IMPL_DIR="$PWD/reference" node --test verifier/verifier.test.js
ref_exit=$?
echo
echo "== Verifier vs initial workspace (expected: failures) =="
IMPL_DIR="$PWD/workspace" node --test verifier/verifier.test.js
init_exit=$?
echo
echo "reference exit=$ref_exit (want 0), initial exit=$init_exit (want non-zero)"
[ "$ref_exit" -eq 0 ] && [ "$init_exit" -ne 0 ]
