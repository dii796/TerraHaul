#!/bin/bash
npx --no-install esbuild check.js --bundle --platform=node --outfile=./terrain-test.cjs && node ./terrain-test.cjs
status=$?
rm -f terrain-test.cjs
exit "$status"
