#!/usr/bin/env bash
# Redraws Orangery's art from design/art/anidoodle with anidoodle's own engine, gates it, and cuts
# the files the page serves (design/art/README.md says what each step is).
#
#   bash design/art/redraw.sh <anidoodle checkout> [<studio dir>]
#
# <anidoodle checkout> is a clone of github.com/alexgreensh/anidoodle at the commit README.md pins.
# <studio dir> is where the scratch project goes (default: a new temporary folder); nothing is
# written in the repo except web/public/art/, the icons and icon.svg.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
skill="${1:?usage: bash design/art/redraw.sh <anidoodle checkout> [<studio dir>]}/skills/anidoodle"
studio="${2:-$(mktemp -d)/orangery-art}"
[ -f "$skill/engine/tools/scaffold.mjs" ] || { echo "redraw: no anidoodle engine under $skill" >&2; exit 1; }

node "$skill/engine/tools/scaffold.mjs" "$studio" --film mintSheet --size 64x64 --fps 8 --duration 12
cp "$here"/anidoodle/{mint,mintSheet,sill,sillSheet}.ts "$studio/src/canvas-core/"
cp "$here"/anidoodle/page-{mintSheet,sillSheet}.ts "$studio/src/hosts/"
cd "$studio"
npm install --omit=optional --no-audit --no-fund
# esbuild's binary is an optional dependency; bring the one for this machine back explicitly
npm install --no-save --no-audit --no-fund "@esbuild/$(node -p 'process.platform + "-" + process.arch')@0.25.12"
for film in mintSheet sillSheet; do
  node tools/render.mjs "$film"
  node tools/gate.mjs "$film"
done
node tools/still.mjs mintSheet --frames 0-95:1 --out out/frames/
node tools/still.mjs sillSheet --frames 0,1 --out out/sill/
cd - >/dev/null
python3 "$here/cut-strips.py" "$studio"
