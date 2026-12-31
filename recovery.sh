#!/bin/bash
npx --no-install esbuild recovery-test.js --bundle --platform=node --outfile=./recovery-test-run.cjs && node ./recovery-test-run.cjs
status=$?
rm -f recovery-test-run.cjs
exit "$status"
