#!/bin/bash
npx --no-install esbuild performance.js --bundle --platform=node --outfile=./perf-bundle.cjs && node ./perf-bundle.cjs
status=$?
rm -f perf-bundle.cjs
exit "$status"
