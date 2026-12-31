#!/bin/bash
npx --no-install esbuild workflow.js --bundle --platform=node --outfile=./workflow-run.cjs && node ./workflow-run.cjs
status=$?
rm -f workflow-run.cjs
exit "$status"
