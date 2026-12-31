#!/bin/bash
npx --no-install esbuild upgrade-test.js --bundle --platform=node --outfile=./upgrade-bundle.cjs && node ./upgrade-bundle.cjs
status=$?
rm -f upgrade-bundle.cjs
exit "$status"
