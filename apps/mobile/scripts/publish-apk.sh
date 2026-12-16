#!/usr/bin/env bash
# Publishes a finished EAS preview build as the newest GitHub release, which is
# where the website's "Download for Android" button gets the APK from
# (apps/web/lib/android-app.ts). Until the app is on Google Play.
#
# Usage, from anywhere in the repo, signed in to both eas and gh:
#   apps/mobile/scripts/publish-apk.sh <EAS build id>
#
# The asset is always called wardrobe-whimsy.apk: GitHub's
# /releases/latest/download/wardrobe-whimsy.apk link depends on that name.
set -euo pipefail

build_id="${1:?Usage: publish-apk.sh <EAS build id>}"
cd "$(dirname "$0")/.."

echo "Looking up build $build_id..."
read -r status platform apk_url < <(
  npx eas-cli@latest build:view "$build_id" --json |
    node -e "
      let d = ''
      process.stdin.on('data', (c) => (d += c)).on('end', () => {
        const b = JSON.parse(d)
        console.log(b.status, b.platform, (b.artifacts && b.artifacts.applicationArchiveUrl) || '-')
      })"
)

if [ "$status" != "FINISHED" ] || [ "$platform" != "ANDROID" ] || [[ "$apk_url" != *.apk ]]; then
  echo "Build $build_id isn't a finished Android APK (status $status, platform $platform)." >&2
  exit 1
fi

version="$(node -p "require('./app.json').expo.version")"
tag="android-$(date -u +%Y%m%d-%H%M)"
title="Android app $version ($(date -u +'%-d %b %Y'))"

download_dir="$(mktemp -d)"
trap 'rm -rf "$download_dir"' EXIT

echo "Downloading the APK..."
curl --fail --location --silent --show-error "$apk_url" -o "$download_dir/wardrobe-whimsy.apk"

echo "Publishing $tag..."
gh release create "$tag" "$download_dir/wardrobe-whimsy.apk" \
  --title "$title" \
  --notes "The Android app, built by EAS (build $build_id). Install steps: https://wardrobe-whimsy-web.vercel.app/android" \
  --latest

echo "Done. The website's download button now gets this build."
