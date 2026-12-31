#!/bin/bash
set -euo pipefail
for t in validate press checks extra environment; do
  bash "$t.sh"
done
for t in collision truck; do
  npx --no-install esbuild "$t-test.js" --bundle --platform=node --outfile="$t-run.cjs"
  node "$t-run.cjs"
  rm "$t-run.cjs"
done
