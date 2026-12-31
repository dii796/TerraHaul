set -eu
for suite in migration conservation slope;do
 npx --no-install esbuild "$suite.js" --bundle --platform=node --outfile="$suite-run.cjs"
 node "$suite-run.cjs" >"$suite.log"
 rm "$suite-run.cjs"
done
