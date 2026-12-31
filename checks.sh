set -eu
for t in comparison braking; do
 npx --no-install esbuild "$t-test.js" --bundle --platform=node --outfile="$t-run.cjs"
 node "$t-run.cjs" >"$t.log"
 rm "$t-run.cjs"
done
