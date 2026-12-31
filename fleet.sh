#!/bin/bash
npx --no-install esbuild fleet-test.js --bundle --platform=node --outfile=./fleet-test-run.cjs && node ./fleet-test-run.cjs
status=$?
rm -f fleet-test-run.cjs
exit "$status"
