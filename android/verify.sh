#!/bin/bash
set -eu
bash android/build.sh
unzip -p TerraHaul-11.1.apk assets/index.html | cmp - TerraHaul-11.1.html
echo 'Matched embedded HTML'
for f in "${PREVIOUS:-}" TerraHaul-11.1.apk; do
 if [ -f "$f" ]; then "$TOOLS/apksigner" verify --print-certs "$f"|grep 'certificate SHA-256';fi
done
