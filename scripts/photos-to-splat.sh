#!/usr/bin/env bash
# Photos → Gaussian splat (.ply) — by Alessio Lavigna (https://alessiolavigna.com) — MIT
#
# 1. COLMAP finds the camera positions (structure from motion).
# 2. OpenSplat trains the Gaussian splat from those cameras.
#
# Usage: scripts/photos-to-splat.sh <folder-with-photos> <scene-name> [iterations]
# Needs: colmap (brew install colmap) and opensplat (https://github.com/pierotofy/OpenSplat).
set -euo pipefail

PHOTOS="${1:?Folder with the photos}"
NAME="${2:?Name of the scene, e.g. kitchen}"
STEPS="${3:-7000}"
WORK="work/$NAME"

command -v colmap >/dev/null || { echo "COLMAP is missing: brew install colmap"; exit 1; }
command -v opensplat >/dev/null || { echo "OpenSplat is missing: see README, 'Tools'"; exit 1; }

mkdir -p "$WORK/images"
# Copy the photos and shrink them to 1600 px on the long side (faster, usually enough).
find "$PHOTOS" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.heic' \) | while read -r f; do
  out="$WORK/images/$(basename "${f%.*}").jpg"
  if command -v sips >/dev/null; then sips -s format jpeg -Z 1600 "$f" --out "$out" >/dev/null
  else cp "$f" "$out"; fi
done
echo "Photos: $(ls "$WORK/images" | wc -l | tr -d ' ')"

# Structure from motion
colmap automatic_reconstructor --workspace_path "$WORK" --image_path "$WORK/images" --quality high

# Training
opensplat "$WORK" -n "$STEPS" -o "$WORK/$NAME.ply"
echo "Done: $WORK/$NAME.ply — now run scripts/optimize.sh $WORK/$NAME.ply $NAME"
