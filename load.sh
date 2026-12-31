#!/bin/bash
npx --no-install esbuild load-test.js --bundle --platform=node --outfile=./load-test-run.cjs && node ./load-test-run.cjs
status=$?
rm -f load-test-run.cjs
exit "$status"
