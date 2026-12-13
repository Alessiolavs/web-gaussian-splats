#!/usr/bin/env bash
# Gaussian splat .ply → compressed .sog for the web — by Alessio Lavigna (https://alessiolavigna.com) — MIT
#
# Removes broken gaussians, reduces the scene to a size that loads fast,
# and writes a desktop and a mobile version.
#
# Usage: scripts/optimize.sh <scene.ply> <scene-name> [desktop-count] [mobile-count]
# Needs: Node.js 18+ (uses npx @playcanvas/splat-transform)
set -euo pipefail

IN="${1:?Input .ply}"
NAME="${2:?Name of the scene}"
DESKTOP="${3:-360000}"
MOBILE="${4:-120000}"
OUT="demo/scenes"
ST="npx -y @playcanvas/splat-transform@3.13.1"
mkdir -p "$OUT" work

# -g cpu works on every machine; remove it to use the GPU if you have one.
$ST -w -g cpu "$IN" -N --decimate "$DESKTOP" "work/$NAME-desktop.ply"
$ST -w -g cpu "work/$NAME-desktop.ply" --sog-version 2 "$OUT/$NAME.sog"
$ST -w -g cpu "$IN" -N --decimate "$MOBILE" "work/$NAME-mobile.ply"
$ST -w -g cpu "work/$NAME-mobile.ply" --sog-version 2 "$OUT/$NAME-mobile.sog"

ls -lh "$OUT/$NAME.sog" "$OUT/$NAME-mobile.sog"
