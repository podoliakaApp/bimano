#!/bin/bash
# Builds the iOS app without signing and checks what got into it. Runs on a Mac with Xcode, after
# `npm run fetch-model && npm run build && npx cap sync ios`. Used by GitHub Actions and Codemagic.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${RUNNER_TEMP:-/tmp}/ios-check"
LOG="$OUT/build.log"
mkdir -p "$OUT"

xcodebuild -version
if ! xcodebuild build -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath "$OUT/dd" CODE_SIGNING_ALLOWED=NO > "$LOG" 2>&1; then
  tail -60 "$LOG"
  echo; echo "===== ERRORS ====="
  # the ::error:: form also shows on the GitHub run's page
  { grep -E 'error:' "$LOG" || true; } | sort -u | head -9 | sed 's/^/::error::/'
  exit 1
fi

APP="$OUT/dd/Build/Products/Release-iphoneos/App.app"
for f in PrivacyInfo.xcprivacy public/index.html public/mediapipe/hand_landmarker.task ru.lproj/InfoPlist.strings; do
  test -e "$APP/$f" || { echo "::error::missing in the app: $f"; exit 1; }
done
echo "::notice::iOS BUILD OK, app size $(du -sh "$APP" | cut -f1), $(xcodebuild -version | head -1)"
