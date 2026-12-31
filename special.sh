#!/bin/bash
npx --no-install esbuild special.js --bundle --platform=node --outfile=./special-run.cjs && node ./special-run.cjs
status=$?
rm -f special-run.cjs
exit "$status"
