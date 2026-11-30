#!/usr/bin/env bash
# Build the Brickmaster Android app (APK) with the Android build tools alone, no Gradle:
#   aapt2 (resources + manifest) -> javac -> d8 (dex) -> zipalign -> apksigner.
# Usage: KEYSTORE=path/to/brickmaster.p12 KS_PASS=... ./build.sh
# The signing key must stay the same for every later build, or phones refuse the update.
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-35/android.jar
VERSION_CODE=${VERSION_CODE:-1}
VERSION_NAME=${VERSION_NAME:-3.2}
OUT=build
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets"
cp ../brickmaster/index.html "$OUT/assets/game.html"   # offline copy; the app fetches newer builds itself
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/app.unsigned.apk" -I "$JAR" --manifest AndroidManifest.xml --java "$OUT/gen" -A "$OUT/assets" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" "$OUT/res.zip"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$OUT/classes" $(find src "$OUT/gen" -name '*.java') 2>&1 | grep -v "^warning: \[options\]" || true
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q app.unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/app.unsigned.apk" "$OUT/app.aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out brickmaster.apk "$OUT/app.aligned.apk"
"$BT/apksigner" verify --print-certs brickmaster.apk | head -3
ls -la brickmaster.apk
