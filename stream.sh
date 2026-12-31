#!/bin/bash
npx --no-install esbuild stream-test.js --bundle --platform=node --outfile=./stream-test-run.cjs && node ./stream-test-run.cjs
status=$?
rm -f stream-test-run.cjs
exit "$status"
