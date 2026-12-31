# TerraHaul 11.1

Open TerraHaul-11.1.html in a WebGL 2 browser or install the test-signed APK on Android. The files work offline. Keep your existing app data. Removing the app can remove saved progress. Browser storage can be separate for different file URLs.

See Environment-Report.md for controls, testing and limitations. The previous folder holds the legacy V7 regression source.

## Rebuild

The ready-to-play files require no development tools. To rebuild the browser bundle use npm ci and node build.cjs with Node 22 or 24. The build generates assets.json and bank.json from local files. All material maps and music tracks are already in assets. The optional surfaces.py generator uses NumPy and Pillow. Track durations are 38.4, 40 and 48 seconds. synth.py regenerates the legacy effects bank.

Set TOOLS to an Android build tools 35.0.0 directory, PLATFORM to android.jar and optionally ECJ to the Eclipse compiler JAR. Run bash android/verify.sh with a JDK and zip installed. The wrapper makes a local debug key by default. The original private signing key is excluded. A replacement key will not update an installed build signed with the original key.

## Checks

Run bash validate.sh, bash press.sh, bash checks.sh and bash extra.sh. For browser tests install Playwright and point CHROME at a Chromium executable. Run node audio-test.cjs, node mix-test.cjs, node mobile.cjs, node idb.cjs, node render-test.cjs and node capture.cjs Gameplay. Use software WebGL only for functional checks.

Run bash environment.sh for interaction tests and node breaker-browser.cjs for the Chromium attachment and reload test. Use node capture.cjs Breaker to reproduce the landscape preview.

## Automated Android builds

Push code to main or run Android APK manually in Actions. Open the successful run and download TerraHaul-11.1-Android under Artifacts within seven days. Extract the ZIP on Android.

Without KEYSTORE_B64 the workflow builds a separate preview application with a temporary signing key. Successive previews may require removing the old preview and losing its data. Keep the original game installed. For compatible updates, configure the existing test signing keystore as a base64 GitHub Actions secret named KEYSTORE_B64. The build script expects the original test keystore password. Never commit a signing key. Verify the certificate matches the installed build before relying on in-place updates.

Run npm ci and bash ci-test.sh with Node 22 for the offline bundle and simulation tests. See PROGRESS.md for the current scope. Environment-Report.md describes the older 8.1 milestone.
