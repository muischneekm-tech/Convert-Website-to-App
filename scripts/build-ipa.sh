#!/usr/bin/env bash
# Build the Perchance Generator iOS app and export a signed IPA.
#
# Run this on macOS with Xcode installed and an Apple Developer account.
#
# Usage:
#   TEAM_ID=ABCDE12345 ./scripts/build-ipa.sh
#
# Optional:
#   BUNDLE_ID=com.example.perchancegenerator   (must be a bundle ID your team can sign)
#   METHOD=development                         (default; use app-store-connect for the App Store)
#   METHOD=ad-hoc                              (install on registered devices)

set -euo pipefail

cd "$(dirname "$0")/.."

: "${TEAM_ID:?Set TEAM_ID to your Apple Developer Team ID (Apple Developer site > Membership details).}"
BUNDLE_ID="${BUNDLE_ID:-app.freebuff.perchancegenerator}"
METHOD="${METHOD:-development}"

if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "xcodebuild was not found. Run this script on a Mac with Xcode installed." >&2
  exit 1
fi

npm ci
npm run build
npx cap sync ios

BUILD_DIR="$PWD/ios/build"
ARCHIVE="$BUILD_DIR/PerchanceGenerator.xcarchive"
EXPORT_DIR="$BUILD_DIR/ipa"
EXPORT_OPTIONS="$BUILD_DIR/ExportOptions.plist"

rm -rf "$ARCHIVE" "$EXPORT_DIR"
mkdir -p "$BUILD_DIR"

cat > "$EXPORT_OPTIONS" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>${METHOD}</string>
  <key>teamID</key>
  <string>${TEAM_ID}</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>stripSwiftSymbols</key>
  <true/>
  <key>compileBitcode</key>
  <false/>
</dict>
</plist>
EOF

xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM_ID" \
  PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" \
  CODE_SIGN_STYLE=Automatic \
  archive

xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportOptionsPlist "$EXPORT_OPTIONS" \
  -exportPath "$EXPORT_DIR" \
  -allowProvisioningUpdates

IPA_PATH="$(find "$EXPORT_DIR" -maxdepth 1 -name '*.ipa' | head -n 1)"
if [ -z "$IPA_PATH" ]; then
  echo "The Xcode export finished, but no .ipa file was found in $EXPORT_DIR." >&2
  exit 1
fi

echo "IPA ready: $IPA_PATH"
