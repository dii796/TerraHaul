set -eu
npx --no-install esbuild environment-test.js --bundle --platform=node --outfile=environment-run.cjs
node environment-run.cjs
rm environment-run.cjs
