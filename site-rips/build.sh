#!/bin/sh
# Builds the read-only copy of the site into site/ and packs it as site.zip.
# Run it from anywhere. Needs Docker, the image of the dev app and its node_modules volume (nothing is downloaded).
#   1. node site-rips/dump.js        (writes public/dump/ from the local backend)
#   2. sh site-rips/build.sh
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
IMAGE=${PB_IMAGE:-pb-dev-app}
VOLUME=${PB_NODE_MODULES_VOLUME:-pb-dev_app-node-modules}
COMMIT=$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)

[ -f "$ROOT/public/dump/meta.json" ] || { echo "public/dump/ does not exist: run 'node site-rips/dump.js' first." >&2; exit 1; }
[ -f "$ROOT/public/libs/pilasweb.js" ] || { echo "public/libs/ is missing (it is generated, not versioned): copy it from the dev checkout." >&2; exit 1; }
[ -f "$ROOT/public/assets/mulang.js" ] || { echo "public/assets/mulang.js is missing (it is generated, not versioned)." >&2; exit 1; }

rm -rf "$ROOT/site" "$ROOT/site.zip"

# The old Ember app (public/emberPB) is not part of the copy; the screens that used it show a notice.
docker run --rm --pull=never -v "$ROOT":/app -v "$VOLUME":/app/node_modules -w /app --memory 2g \
  -e CI=1 -e VITE_STATIC_DUMP=1 -e VITE_API_URL=https://no-server.invalid -e VITE_PB_APP_URL= \
  -e PB_COMMIT_HASH="$COMMIT" \
  "$IMAGE" npx vite build --outDir site --emptyOutDir

if [ -e "$ROOT/site/emberPB" ]; then echo "site/emberPB must not be part of the copy." >&2; exit 1; fi

(cd "$ROOT/site" && zip -qr ../site.zip .)
echo "Built site/ ($(du -sh "$ROOT/site" | cut -f1)) and site.zip ($(du -sh "$ROOT/site.zip" | cut -f1))."
