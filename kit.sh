#!/bin/bash
npx --no-install esbuild kit-test.js --bundle --platform=node --outfile=./kit-test-run.cjs && node ./kit-test-run.cjs
status=$?
rm -f kit-test-run.cjs
exit "$status"
