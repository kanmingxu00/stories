#!/usr/bin/env bash
# Squint test: downscale a screenshot to ~6% and scale it back up, so only the
# heaviest blobs survive. Uses macOS sips (python PIL is not installed here).
# Usage: .claude/skills/audit-visual-clarity/squint.sh <in.png> <out-dir> [percent, default 6]
# Writes <out-dir>/<name>-squint.png and prints its path. Read-only on <in.png>.
set -euo pipefail
in="$1"; out="${2:?out dir (use the session scratchpad)}"
mkdir -p "$out"
name=$(basename "$in" .png)
w=$(sips -g pixelWidth "$in" | awk '/pixelWidth/{print $2}')
h=$(sips -g pixelHeight "$in" | awk '/pixelHeight/{print $2}')
pct=${3:-6}
# Resample both axes explicitly so the output keeps the input's exact size and
# PNG regions (x1,y1,x2,y2) mean the same pixels in both images.
sips -z $(( h * pct / 100 )) $(( w * pct / 100 )) "$in" --out "$out/$name-small.png" >/dev/null
sips -z "$h" "$w" "$out/$name-small.png" --out "$out/$name-squint.png" >/dev/null
rm -f "$out/$name-small.png"
echo "$out/$name-squint.png"
