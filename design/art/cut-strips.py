"""Cuts Orangery's art out of the anidoodle films, checks it and writes the files the page serves.

    python3 design/art/cut-strips.py <studio>

<studio> is the anidoodle project the films were rendered in (design/art/redraw.sh makes it): each
plant's 96 frames in <studio>/out/frames/ and the sill's two in <studio>/out/sill/. Writes:

- web/public/art/<plant>/<stage>-<loop>.png: twelve strips of eight 64 x 64 cels side by side per
  plant, palette indexed, colour 0 transparent
- web/public/art/sill-day.png and sill-night.png: the windowsill, 200 x 72 cells
- web/public/icons/icon-192.png, icon-512.png, maskable-512.png and web/public/icon.svg: the mint's
  sprout in its pot
- design/art/sheet.png: every plant's nine drawings (the first cel of each mood at each stage) at 2x on
  the day sky, for looking at, never served

The checks are anidoodle's pixel gate and the shared pot: every pixel of every plant's frames is one
of the sixteen colours in that plant's design/art/anidoodle/<source>, whose first ten are the mint's,
and the pot (rows 48 to 63) is the mint's cell for cell in every frame but a cheer's, or the run
stops. Then it prints every file with its bytes.
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "web" / "public"
# plant id (the folder under web/public/art) -> its film and the film's source in design/art/anidoodle
PLANTS = {
    "mint": ("mintSheet", "mint.ts"),
    "aloe": ("aloeSheet", "aloe.ts"),
    "fern": ("fernSheet", "fern.ts"),
    "geranium": ("geraniumSheet", "geranium.ts"),
    "lemon-tree": ("lemonTreeSheet", "lemonTree.ts"),
    "orange-tree": ("orangeTreeSheet", "orangeTree.ts"),
}
STAGES = ["seed", "sprout", "full"]
LOOPS = ["content", "thirsty", "happy", "cheer"]
CELS, G = 8, 64
ICON_GROUND = (217, 232, 240)  # the day sky's second band, behind the icon's sprout
ICON_FRAME = 32                # the mint's sprout, content, first cel
POT_ROWS = range(48, G)        # the pot below the soil, the same in every plant's every frame
SKY = (228, 237, 241)          # the page's day sky behind a plant, under the sheet's drawings
SHEET_SCALE, SHEET_GAP = 2, 4


def palette(name: str) -> list[tuple[int, int, int]]:
    source = (Path(__file__).parent / "anidoodle" / name).read_text()
    block = source[source.index("export const PALETTE") :]
    block = block[: block.index("];")]
    colours = re.findall(r'"#([0-9a-fA-F]{6})"', block)
    if len(colours) != 16:
        sys.exit(f"cut-strips: {name}'s PALETTE has {len(colours)} colours, not 16")
    return [tuple(int(c[i : i + 2], 16) for i in (0, 2, 4)) for c in colours]


def indexed(frame: Path, colours: list[tuple[int, int, int]]) -> list[int]:
    image = Image.open(frame).convert("RGB")
    if image.size != (G, G):
        sys.exit(f"cut-strips: {frame.name} is {image.size}, not {G} x {G}: render at --scale 1")
    lookup = {c: i for i, c in enumerate(colours)}
    cells = []
    for pixel in getattr(image, "get_flattened_data", image.getdata)():
        if pixel not in lookup:
            sys.exit(f"cut-strips: {frame.name} has a pixel off the palette, {pixel}")
        cells.append(lookup[pixel])
    return cells


def strip(frames: list[list[int]], colours: list[tuple[int, int, int]]) -> Image.Image:
    image = Image.new("P", (G * len(frames), G))
    image.putpalette([v for c in colours for v in c])
    for k, cells in enumerate(frames):
        cel = Image.new("P", (G, G))
        cel.putdata(cells)
        image.paste(cel, (k * G, 0))
    image.info["transparency"] = 0
    return image


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True, **({"transparency": 0} if image.mode == "P" else {}))


def sprout(cells: list[int]) -> tuple[list[list[int]], int, int]:
    rows = [cells[y * G : (y + 1) * G] for y in range(G)]
    ys = [y for y in range(G) if any(rows[y])]
    xs = [x for x in range(G) if any(rows[y][x] for y in range(G))]
    crop = [row[xs[0] : xs[-1] + 1] for row in rows[ys[0] : ys[-1] + 1]]
    return crop, len(crop[0]), len(crop)


def icon(crop: list[list[int]], colours, size: int, scale: int, rounded: bool) -> Image.Image:
    w, h = len(crop[0]), len(crop)
    big = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    draw = ImageDraw.Draw(big)
    if rounded:
        draw.rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=size * 4 * 0.22, fill=ICON_GROUND + (255,))
    else:
        draw.rectangle((0, 0, size * 4, size * 4), fill=ICON_GROUND + (255,))
    image = big.resize((size, size), Image.LANCZOS)
    sprite = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sprite.putdata([colours[c] + (255,) if c else (0, 0, 0, 0) for row in crop for c in row])
    sprite = sprite.resize((w * scale, h * scale), Image.NEAREST)
    image.alpha_composite(sprite, ((size - w * scale) // 2, (size - h * scale) // 2 + scale))
    return image


def svg(crop: list[list[int]], colours) -> str:
    w, h = len(crop[0]), len(crop)
    side = max(w, h) + 8
    ox, oy = (side - w) // 2, (side - h) // 2 + 1
    hexes = ["#%02x%02x%02x" % c for c in colours]
    rects = []
    for y, row in enumerate(crop):
        x = 0
        while x < w:
            c, e = row[x], x + 1
            while e < w and row[e] == c:
                e += 1
            if c:
                rects.append(f'<rect x="{x + ox}" y="{y + oy}" width="{e - x}" height="1" fill="{hexes[c]}"/>')
            x = e
    ground = "#%02x%02x%02x" % ICON_GROUND
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side} {side}" shape-rendering="crispEdges">'
        f'<rect width="{side}" height="{side}" rx="{side * 0.22:.1f}" fill="{ground}"/>' + "".join(rects) + "</svg>\n"
    )


def sheet(firsts: list[list[tuple[list[int], list[tuple[int, int, int]]]]]) -> Image.Image:
    """One row per plant, one column per stage and mood (seed content, thirsty, happy, then sprout, then full)."""
    side = G * SHEET_SCALE
    width = len(firsts[0]) * (side + SHEET_GAP) + SHEET_GAP
    image = Image.new("RGB", (width, len(firsts) * (side + SHEET_GAP) + SHEET_GAP), (255, 255, 255))
    for r, row in enumerate(firsts):
        for c, (cells, colours) in enumerate(row):
            cel = Image.new("RGB", (G, G))
            cel.putdata([colours[i] if i else SKY for i in cells])
            at = (SHEET_GAP + c * (side + SHEET_GAP), SHEET_GAP + r * (side + SHEET_GAP))
            image.paste(cel.resize((side, side), Image.NEAREST), at)
    return image.quantize(colors=256, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("usage: python3 design/art/cut-strips.py <studio>")
    studio = Path(sys.argv[1])
    mint_colours = palette(PLANTS["mint"][1])
    written: list[Path] = []
    pot: list[int] | None = None
    mint_frames: list[list[int]] = []
    firsts: list[list[tuple[list[int], list[tuple[int, int, int]]]]] = []
    for plant, (film, source) in PLANTS.items():
        colours = palette(source)
        if colours[:10] != mint_colours[:10]:
            sys.exit(f"cut-strips: {source}'s first ten colours aren't the mint's")
        frames = [indexed(studio / "out" / "frames" / f"{film}-{f}.png", colours) for f in range(len(STAGES) * len(LOOPS) * CELS)]
        for f, cells in enumerate(frames):
            if LOOPS[f // CELS % len(LOOPS)] == "cheer":
                continue  # a cheer's drops may fly past the pot
            rows = cells[POT_ROWS.start * G :]
            pot = pot if pot is not None else rows
            if rows != pot:
                sys.exit(f"cut-strips: {film}-{f}.png's pot isn't the mint's")
        if plant == "mint":
            mint_frames = frames
        moods = range(len(LOOPS) - 1)  # every loop but the cheer
        firsts.append([(frames[(s * len(LOOPS) + l) * CELS], colours) for s in range(len(STAGES)) for l in moods])
        for s, stage in enumerate(STAGES):
            for l, loop in enumerate(LOOPS):
                k = (s * len(LOOPS) + l) * CELS
                path = PUBLIC / "art" / plant / f"{stage}-{loop}.png"
                save_png(strip(frames[k : k + CELS], colours), path)
                written.append(path)
    for k, name in enumerate(["sill-day", "sill-night"]):
        image = Image.open(studio / "out" / "sill" / f"sillSheet-{k}.png").convert("RGB")
        path = PUBLIC / "art" / f"{name}.png"
        save_png(image.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE), path)
        written.append(path)
    colours = mint_colours
    crop, w, h = sprout(mint_frames[ICON_FRAME])
    for name, size, scale, rounded in [("icon-192", 192, 3, True), ("icon-512", 512, 9, True), ("maskable-512", 512, 7, False)]:
        path = PUBLIC / "icons" / f"{name}.png"
        save_png(icon(crop, colours, size, scale, rounded), path)
        written.append(path)
    path = PUBLIC / "icon.svg"
    path.write_text(svg(crop, colours))
    written.append(path)
    path = Path(__file__).parent / "sheet.png"
    save_png(sheet(firsts), path)
    total = 0
    for path in written:
        size = path.stat().st_size
        total += size
        print(f"| `{path.relative_to(ROOT)}` | {size} |")
    print(f"| total | {total} |")


if __name__ == "__main__":
    main()
