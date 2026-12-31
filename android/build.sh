#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
: "${TOOLS:?Set TOOLS to Android build tools 35.0.0 directory}"
: "${PLATFORM:?Set PLATFORM to android.jar}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/assets" "$work/classes"
cp TerraHaul-11.1.html "$work/assets/index.html"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/game.apk"
if [ -n "${ECJ:-}" ];then
 java -jar "$ECJ" -proc:none -1.8 -cp "$PLATFORM" -d "$work/classes" android/Game.java
else
 javac -source 8 -target 8 -cp "$PLATFORM" -d "$work/classes" android/Game.java
fi
"$TOOLS/d8" --min-api 26 --lib "$PLATFORM" --output "$work" "$work"/classes/in/terrahaul/pinecut4/*.class
(cd "$work";zip -q game.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$work/game.apk" "$work/aligned.apk"
key=${KEYSTORE:-"$HOME/.android/terrahaul-test.jks"}
mkdir -p "$(dirname "$key")"
if [ ! -f "$key" ];then
 keytool -genkeypair -alias preview -keystore "$key" -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=TerraHaul Local Preview"
fi
"$TOOLS/apksigner" sign --ks "$key" --ks-pass pass:android --out TerraHaul-11.1.apk "$work/aligned.apk"
"$TOOLS/apksigner" verify --verbose TerraHaul-11.1.apk
"$TOOLS/aapt" dump badging TerraHaul-11.1.apk|head -15
