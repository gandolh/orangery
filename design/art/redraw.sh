#!/usr/bin/env bash
# Redraws Orangery's art from design/art/anidoodle with anidoodle's own engine, gates it, and cuts
# the files the page serves (design/art/README.md says what each step is).
#
#   bash design/art/redraw.sh <anidoodle checkout> [<studio dir>]
#
# <anidoodle checkout> is a clone of github.com/alexgreensh/anidoodle at the commit README.md pins.
# <studio dir> is where the scratch project goes (default: a new temporary folder); nothing is
# written in the repo except web/public/art/, the icons, icon.svg and design/art/sheet.png.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
skill="${1:?usage: bash design/art/redraw.sh <anidoodle checkout> [<studio dir>]}/skills/anidoodle"
studio="${2:-$(mktemp -d)/orangery-art}"
[ -f "$skill/engine/tools/scaffold.mjs" ] || { echo "redraw: no anidoodle engine under $skill" >&2; exit 1; }

# the plants, in cut-strips.py's PLANTS order, by their film sources: <name>.ts drawn by <name>Sheet.ts
plants=(mint aloe fern geranium lemonTree orangeTree)
node "$skill/engine/tools/scaffold.mjs" "$studio" --film mintSheet --size 64x64 --fps 8 --duration 12
for plant in "${plants[@]}" sill; do
  cp "$here/anidoodle/$plant.ts" "$here/anidoodle/${plant}Sheet.ts" "$studio/src/canvas-core/"
  cp "$here/anidoodle/page-${plant}Sheet.ts" "$studio/src/hosts/"
done
cd "$studio"
npm install --omit=optional --no-audit --no-fund
# esbuild's binary is an optional dependency; bring the one for this machine back explicitly
npm install --no-save --no-audit --no-fund "@esbuild/$(node -p 'process.platform + "-" + process.arch')@0.25.12"
for plant in "${plants[@]}" sill; do
  node tools/render.mjs "${plant}Sheet"
  node tools/gate.mjs "${plant}Sheet"
done
for plant in "${plants[@]}"; do
  node tools/still.mjs "${plant}Sheet" --frames 0-95:1 --out out/frames/
done
node tools/still.mjs sillSheet --frames 0,1 --out out/sill/
cd - >/dev/null
python3 "$here/cut-strips.py" "$studio"
