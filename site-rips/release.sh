#!/bin/sh
# Builds site.zip and PRINTS the command that creates the release of this dump. It does not run it:
# creating the release publishes the copy (the workflow deploys it to Pages), so it is up to you.
#   sh site-rips/release.sh
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
REPO=${PB_REPO:-gabrielspisso/pilas-bloques-app}

sh "$ROOT/site-rips/build.sh"
node "$ROOT/site-rips/check-site.js" "$ROOT/site" "$ROOT/site.zip"

TAG="dump-$(date +%F)"
COMMIT=$(git -C "$ROOT" rev-parse --short HEAD)
CHALLENGES=$(node -e "console.log(require('$ROOT/public/dump/meta.json').challenges)")
NOTES="Read-only copy of Pilas Bloques made on $(date +%F) from commit $COMMIT, with $CHALLENGES community challenges and no personal data."

echo
echo "Ready. To publish it (the branch has to be pushed first, the tag is created on its last commit):"
echo
echo "  git -C \"$ROOT\" push origin site-rips"
echo "  gh release create $TAG \"$ROOT/site.zip\" -R $REPO --target site-rips --title \"Dump $(date +%F)\" --notes \"$NOTES\""
