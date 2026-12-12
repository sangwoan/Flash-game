#!/usr/bin/env bash
# Fetch what build.sh needs besides a JDK, each file checked against a fixed hash:
#   - Android platform 36 and build-tools 36.1.0 (Linux) into $ANDROID_HOME (default /opt/android-sdk)
#   - bundletool 1.18.3 and its libraries into tools/bundletool/ (only for FLAVOR=play, the .aab)
# From Google's own hosts: dl.google.com (SDK, Google Maven) and Google's mirror of Maven Central.
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
get() { # url file hash-tool hash
  curl -fsSL -o "$TMP/$2" "$1"
  echo "$4  $TMP/$2" | $3 -c --quiet - || { echo "hash mismatch: $1" >&2; exit 1; }
}
if [ ! -f "$SDK/platforms/android-36/android.jar" ]; then
  get https://dl.google.com/android/repository/platform-36_r02.zip p.zip sha1sum 2c1a80dd4d9f7d0e6dd336ec603d9b5c55a6f576
  mkdir -p "$SDK/platforms" && unzip -q "$TMP/p.zip" -d "$TMP/p" && mv "$TMP/p/"* "$SDK/platforms/android-36"
fi
if [ ! -x "$SDK/build-tools/36.1.0/aapt2" ]; then
  get https://dl.google.com/android/repository/build-tools_r36.1_linux.zip bt.zip sha1sum 936a0d6bd5ae3e2118a7567dddbc95ff67ed46e9
  mkdir -p "$SDK/build-tools" && unzip -q "$TMP/bt.zip" -d "$TMP/bt" && mv "$TMP/bt/"* "$SDK/build-tools/36.1.0"
fi
G=https://dl.google.com/dl/android/maven2
C=https://maven-central.storage-download.googleapis.com/maven2
mkdir -p bundletool
while read -r url sum; do
  f=$(basename "$url")
  [ -f "bundletool/$f" ] && echo "$sum  bundletool/$f" | sha256sum -c --quiet - 2>/dev/null && continue
  get "$url" "$f" sha256sum "$sum" && mv "$TMP/$f" bundletool/
done <<LIST
$G/com/android/tools/build/bundletool/1.18.3/bundletool-1.18.3.jar ccad18514fd97db010856b2bbed40f481f8ba9349368c97ae54d72e3567d0171
$G/com/android/tools/build/aapt2-proto/7.3.0-alpha07-8248216/aapt2-proto-7.3.0-alpha07-8248216.jar 6e45503a965ec00acd7c3b15df3c0fdad2a25d87d00b4ae380030c3ce6b526f4
$C/com/google/auto/value/auto-value-annotations/1.6.2/auto-value-annotations-1.6.2.jar b48b04ddba40e8ac33bf036f06fc43995fc5084bd94bdaace807ce27d3bea3fb
$C/com/google/dagger/dagger/2.28.3/dagger-2.28.3.jar f1dd23f8ae34a8e91366723991ead0d6499d1a3e9163ce550c200b02d76a872b
$C/com/google/errorprone/error_prone_annotations/2.3.1/error_prone_annotations-2.3.1.jar 10a5949aa0f95c8de4fd47edfe20534d2acefd8c224f8afea1f607e112816120
$C/com/google/guava/failureaccess/1.0.1/failureaccess-1.0.1.jar a171ee4c734dd2da837e4b16be9df4661afab72a41adaf31eb84dfdaf936ca26
$C/com/google/code/gson/gson/2.8.9/gson-2.8.9.jar d3999291855de495c94c743761b8ab5176cfeabe281a5ab0d8e8d45326fd703e
$C/com/google/guava/guava/32.0.1-jre/guava-32.0.1-jre.jar bd7fa227591fb8509677d0d1122cf95158f3b8a9f45653f58281d879f6dc48c5
$C/javax/inject/javax.inject/1/javax.inject-1.jar 91c77044a50c481636c32d916fd89c9118a72195390452c81065080f957de7ff
$C/org/bitbucket/b_c/jose4j/0.9.5/jose4j-0.9.5.jar 808fb3166f3e67dad9811c331029ab1681242fd52b735bc3f33f281167fcc72e
$C/com/google/protobuf/protobuf-java/3.22.3/protobuf-java-3.22.3.jar 59d388ea6a2d2d76ae8efff7fd4d0c60c6f0f464c3d3ab9be8e5add092975708
$C/com/google/protobuf/protobuf-java-util/3.22.3/protobuf-java-util-3.22.3.jar c615f76879dc5c303e4df5b94a6afa39534058c7545db2d483fd95d9f63c8bfe
$C/org/slf4j/slf4j-api/1.7.30/slf4j-api-1.7.30.jar cdba07964d1bb40a0761485c6b1e8c2f8fd9eb1d19c53928ac0d7f9510105c57
LIST
echo "tools ready: $SDK (platform 36, build-tools 36.1.0), tools/bundletool/ ($(ls bundletool | wc -l) jars)"
