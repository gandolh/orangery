# Orangery's art

Everything the page draws with pixels comes from here: the mint (three stages, three moods and a
cheer, each a loop of eight frames), the windowsill behind it on Today (by day and by night) and the
app icon. It is drawn in code with [anidoodle](https://github.com/alexgreensh/anidoodle)'s pixel-art
kit, rendered and gated by anidoodle's own tools, then cut into the files `web/public/` serves.

## What is here

| File | What it is |
| --- | --- |
| `anidoodle/mint.ts` | The mint: its palette, the pot, the stems and leaves, and the pose of every frame |
| `anidoodle/mintSheet.ts` | The mint as one film: 96 frames, 12 loops of 8, in the order the strips are cut |
| `anidoodle/sill.ts` | The window and the sill, 200 x 72 cells, a day and a night palette |
| `anidoodle/sillSheet.ts` | The sill as a film of two frames: 0 is the day, 1 the night |
| `anidoodle/page-*.ts` | The host page anidoodle's player loads for each film |
| `cut-strips.py` | Checks every frame against the palette, then writes the strips, the backdrops and the icons |
| `redraw.sh` | Every step below, in order |

The films are anidoodle's code, not the app's: they import anidoodle's engine and build only inside
an anidoodle project, so lint, Prettier and knip skip `anidoodle/`.

## Tools and settings

- anidoodle v0.10.2, commit `4c782c8`, Apache-2.0. The films use its `canvas-core/pixelArtKit.ts`
  and keep its film contract: each frame is a pure function of its number, and any randomness is
  `rng(seed)`.
- The project scaffold: `--film mintSheet --size 64x64 --fps 8 --duration 12`; the sill film keeps
  the same project and draws at 200 x 72.
- Node 26, ffmpeg 6.1 (anidoodle's render), Python 3.13 with Pillow 13 (the cutting).
- sprite-gen was not used. The estate's sprite-gen was not reachable from the machine that drew this,
  and spritegen.io's generator needs an account and paid credits; its free mode is a hand pixel
  editor, which is what anidoodle's kit already is. The owner is asked about this at the look's stop
  (corpus brief 04).

The mint's sixteen colours, by index (0 is empty and turns transparent):

| Index | Colour | Use |
| --- | --- | --- |
| 0 | `#ff00ff` | empty |
| 1 | `#2b2522` | outline (also the page's ink) |
| 2, 3, 4 | `#9c8263` `#c9b08b` `#ece0c6` | the stoneware pot, shadow to light |
| 5, 6, 7 | `#3d5c78` `#5b84a6` `#a3c8e4` | the glaze, shadow to light (and the cheer's drops) |
| 8, 9 | `#3a281d` `#5c4232` | the soil |
| 10 to 13 | `#2c6236` `#4a9445` `#7dbf5c` `#bfe48c` | the leaves, shadow to highlight |
| 14, 15 | `#a09848` `#cfc274` | a thirsty leaf, yellowing |

Mood is posture, never a face: content sways, thirsty droops (the lower leaves yellow and the soil
cracks), happy lifts and bounces with a glint on two leaves, and the cheer squashes, stretches and
throws drops of water. The pot and the framing never move, so a new stage reads as growth.

## Gate results

`node tools/gate.mjs <film>` in the studio, last run on 2026-12-17:

- `mintSheet`: PASS, 14 of 14. 12 sampled frames hash-identical drawn forward and backward; no
  clock, network or unseeded randomness in the art core; 96 of 96 frames in the MP4; no unexplained
  identical consecutive frames and no 4-frame window under 0.5% changed (median change 5.55%,
  minimum 0.33%); the player is one self-contained 31 KB HTML file with nothing loaded.
- `sillSheet`: PASS, 14 of 14, on the same checks (2 frames, the player 27 KB).
- The pixel gate in `cut-strips.py`: every pixel of all 96 mint frames is one of the sixteen colours.

## Redraw everything

```bash
git clone https://github.com/alexgreensh/anidoodle && git -C anidoodle checkout 4c782c8
bash design/art/redraw.sh anidoodle
```

`redraw.sh` scaffolds a scratch anidoodle project (a temporary folder, or the second argument),
copies the films in, installs it, renders and gates both films, writes the mint's 96 frames and the
sill's two as stills, and runs `cut-strips.py`, which writes into `web/public/` and prints every
file with its bytes. A rerun with no change to the films writes the same bytes.

What `cut-strips.py` writes:

- `web/public/art/mint/<stage>-<loop>.png`: a strip of the loop's eight 64 x 64 frames side by
  side (512 x 64), palette-indexed with colour 0 transparent. The page shows it at 3x on the sill
  and 2x on the shelf, with `image-rendering: pixelated`, and steps through it with CSS.
- `web/public/art/sill-day.png` and `sill-night.png`: the backdrop, shown at 3x behind the mint; the
  page picks one by the system's colour scheme. The mint stands at (68, -3) on it, so its pot's foot
  (row 62) meets the sill's top.
- The icons, from the sprout's first content frame: `icons/icon-192.png` (3x) and `icon-512.png`
  (9x) on a rounded square of the day sky, `icons/maskable-512.png` (7x) full bleed, and `icon.svg`
  as one rectangle per cell.

## Drawing another plant

1. Copy `mint.ts` to `<plant>.ts`. Keep the pot, the palette's first ten colours and the framing
   (`CX`, `RIM_Y`, `SOIL_Y`, `BASE_Y`); draw the plant's own stems and leaves and set its poses.
   Change the leaf colours only if the plant needs them, within the sixteen.
2. Copy `mintSheet.ts` and `page-mintSheet.ts` for it, and add the film to `redraw.sh`.
3. Teach `cut-strips.py` the plant's name, so it cuts `web/public/art/<plant>/`.
4. Add the plant's id to `DRAWN` in `web/src/features/plants/art.ts`; the page then shows its
   drawing everywhere the placeholder was.

## Every shipped file

| File (under `web/public/`) | Bytes |
| --- | --- |
| `art/mint/seed-content.png` | 691 |
| `art/mint/seed-thirsty.png` | 575 |
| `art/mint/seed-happy.png` | 759 |
| `art/mint/seed-cheer.png` | 1,014 |
| `art/mint/sprout-content.png` | 1,318 |
| `art/mint/sprout-thirsty.png` | 1,114 |
| `art/mint/sprout-happy.png` | 1,247 |
| `art/mint/sprout-cheer.png` | 1,490 |
| `art/mint/full-content.png` | 2,697 |
| `art/mint/full-thirsty.png` | 2,091 |
| `art/mint/full-happy.png` | 2,580 |
| `art/mint/full-cheer.png` | 2,972 |
| `art/sill-day.png` | 660 |
| `art/sill-night.png` | 721 |
| `icons/icon-192.png` | 4,710 |
| `icons/icon-512.png` | 12,736 |
| `icons/maskable-512.png` | 2,852 |
| `icon.svg` | 14,511 |
| Total | 54,738 |

A first visit to Today fetches one backdrop, the mint's current strip, its cheer strip (early, at
low priority) and the tab icon: at most 721 + 2,972 + 2,972 + 14,511 = 21,176 bytes, against the
300 KB the brief allows. The shelf's strips load only as they near the screen.
