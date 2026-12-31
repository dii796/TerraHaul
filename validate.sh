#!/bin/bash
set -e
node build.cjs
for suite in vehicle load kit recovery stream check verify workflow fleet special perf; do
 bash "$suite.sh" >"$suite.log" 2>&1 || { tail -25 "$suite.log"; exit 1; }
 echo "$suite passed"
done
npx --no-install esbuild fill-test.js --bundle --platform=node --outfile=fill-run.cjs
node fill-run.cjs >fill.log
rm fill-run.cjs
echo 'fill passed'
