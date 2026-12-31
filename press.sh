set -eu
npx --no-install esbuild press-test.js --bundle --platform=node --outfile=press-run.cjs
node press-run.cjs
rm press-run.cjs
