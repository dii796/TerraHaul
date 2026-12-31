#!/bin/bash
npx --no-install esbuild vehicle-test.js --bundle --platform=node --outfile=./vehicle-test-run.cjs && node ./vehicle-test-run.cjs
status=$?
rm -f vehicle-test-run.cjs
exit "$status"
