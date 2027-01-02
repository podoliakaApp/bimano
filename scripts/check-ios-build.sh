#!/bin/bash
# Builds the iOS app without signing and checks what got into it. Runs on a Mac with Xcode, after
# `npm run fetch-model && npm run build && npx cap sync ios`. Used by Codemagic (codemagic.yaml).
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="/tmp/ios-check"
LOG="$OUT/build.log"
mkdir -p "$OUT"

xcodebuild -version
if ! xcodebuild build -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath "$OUT/dd" CODE_SIGNING_ALLOWED=NO > "$LOG" 2>&1; then
  tail -60 "$LOG"
  echo; echo "===== ERRORS ====="
  { grep -E 'error:' "$LOG" || true; } | sort -u | head -9
  exit 1
fi

APP="$OUT/dd/Build/Products/Release-iphoneos/App.app"
for f in PrivacyInfo.xcprivacy public/index.html public/mediapipe/hand_landmarker.task ru.lproj/InfoPlist.strings; do
  test -e "$APP/$f" || { echo "ERROR: missing in the app: $f"; exit 1; }
done
echo "iOS BUILD OK, app size $(du -sh "$APP" | cut -f1), $(xcodebuild -version | head -1)"
