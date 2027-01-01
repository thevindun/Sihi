#!/bin/sh
# Builds the file to upload to the Chrome Web Store.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('./extension/manifest.json').version")
mkdir -p dist
rm -f "dist/breakwater-$version.zip"
cd extension
zip -qr "../dist/breakwater-$version.zip" . -x 'icons/icon.svg'
echo "dist/breakwater-$version.zip"
