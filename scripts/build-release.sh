#!/usr/bin/env bash
# Builds a store-ready (release, non-debuggable) LiveSync AI APK signed with your own release key.
#
# The key lives OUTSIDE the project (default ~/livesync-release/) so it is never committed.
# Keep a copy of that file and its password somewhere safe: every future update must be signed
# with the same key, and a lost key means the store app can never be updated again.
#
# The password is typed by you at the prompt; it is never written to disk or shown.
set -euo pipefail
cd "$(dirname "$0")/.."

KEY_DIR="${LIVESYNC_KEY_DIR:-$HOME/livesync-release}"
KEYSTORE="$KEY_DIR/livesync-release.jks"
ALIAS="livesync"
BT="$(ls -d "$HOME"/Library/Android/sdk/build-tools/* 2>/dev/null | sort -V | tail -1)"
VERSION="$(sed -n 's/.*versionName "\(.*\)".*/\1/p' android/app/build.gradle | head -1)"
OUT="LiveSync-AI-v${VERSION}-release.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "No release key found. Creating one at: $KEYSTORE"
  echo "You'll be asked for a password (at least 6 characters) and your name/organisation details."
  mkdir -p "$KEY_DIR"
  keytool -genkeypair -v -storetype PKCS12 -keystore "$KEYSTORE" -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000
  echo
  echo "Key created. BACK IT UP NOW: copy $KEYSTORE and its password to a safe place (not this project)."
  echo
fi

if [ -t 0 ] || ! command -v osascript >/dev/null 2>&1; then
  read -r -s -p "Release key password: " PW; echo
else
  # No terminal to type in (e.g. started from an app): ask with a normal Mac password box instead.
  PW="$(osascript -e 'text returned of (display dialog "Type the LiveSync release key password to build the APK." default answer "" with hidden answer with title "LiveSync release build" buttons {"Cancel", "Build"} default button "Build")' 2>/dev/null)" || { echo "Cancelled. Nothing was built."; exit 1; }
fi
export LIVESYNC_KEYSTORE="$KEYSTORE" LIVESYNC_KEY_ALIAS="$ALIAS" LIVESYNC_KEYSTORE_PASSWORD="$PW" LIVESYNC_KEY_PASSWORD="$PW"
unset PW

echo "Building the web app…"; npm run build >/dev/null
echo "Syncing to Android…"; npx cap sync android >/dev/null
echo "Building the release APK…"
( cd android && ./gradlew assembleRelease --console=plain -q )
cp android/app/build/outputs/apk/release/app-release.apk "$OUT"

echo
"$BT/apksigner" verify --print-certs "$OUT" | grep -E "certificate DN|SHA-256 digest" | head -2
if "$BT/aapt2" dump badging "$OUT" 2>/dev/null | grep -q "application-debuggable"; then
  echo "WARNING: this APK is still debuggable."; exit 1
fi
echo "Done: $OUT (release, not debuggable, version $VERSION). Upload this file to the store."
