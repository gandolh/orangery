# Orangery's art

Everything the page draws with pixels comes from here: the plants (each at three stages in three
moods plus a cheer, each a loop of eight frames: the mint, the aloe, the fern, the geranium, the lemon tree and the orange tree), the windowsill behind
them on Today (by day and by night) and the app icon. It is drawn in code with [anidoodle](https://github.com/alexgreensh/anidoodle)'s pixel-art
kit, rendered and gated by anidoodle's own tools, then cut into the files `web/public/` serves.

## What is here

| File | What it is |
| --- | --- |
| `anidoodle/mint.ts` | The mint: its palette, the pot, the stems and leaves, and the pose of every frame |
| `anidoodle/mintSheet.ts` | The mint as one film: 96 frames, 12 loops of 8, in the order the strips are cut |
| `anidoodle/aloe.ts`, `aloeSheet.ts` | The aloe and its film, the same way: the mint's pot and framing, its own leaves |
| `anidoodle/fern.ts`, `fernSheet.ts` | The fern and its film, the same way |
| `anidoodle/geranium.ts`, `geraniumSheet.ts` | The geranium and its film, the same way |
| `anidoodle/lemonTree.ts`, `lemonTreeSheet.ts` | The lemon tree and its film; its citrus drawing is shared |
| `anidoodle/orangeTree.ts`, `orangeTreeSheet.ts` | The orange tree and its film, drawn with the lemon tree's citrus code |
| `anidoodle/sill.ts` | The window and the sill, 200 x 72 cells, a day and a night palette |
| `anidoodle/sillSheet.ts` | The sill as a film of two frames: 0 is the day, 1 the night |
| `anidoodle/page-*.ts` | The host page anidoodle's player loads for each film |
| `cut-strips.py` | Checks every frame against its plant's palette and the mint's pot, then writes the strips, the backdrops and the icons |
| `redraw.sh` | Every step below, in order |
| `sheet.png` | All 54 drawings on one sheet, written by `cut-strips.py`: a row per plant, a column per stage and mood |

The films are anidoodle's code, not the app's: they import anidoodle's engine and build only inside
an anidoodle project, so lint, Prettier and knip skip `anidoodle/`.

## Tools and settings

- anidoodle v0.10.2, commit `4c782c8`, Apache-2.0. The films use its `canvas-core/pixelArtKit.ts`
  and keep its film contract: each frame is a pure function of its number, and any randomness is
  `rng(seed)`.
- The project scaffold: `--film mintSheet --size 64x64 --fps 8 --duration 12`; the sill film keeps
  the same project and draws at 200 x 72.
- Node 26, ffmpeg 6.1 (anidoodle's render), Python 3.13 with Pillow 13 (the cutting). The aloe was
  drawn with ffmpeg 4.4 and Python 3.10 with Pillow 12.2, and those wrote the mint's files byte for
  byte the same.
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

## The aloe

Aloe vera: no stem, a rosette of thick leaves straight out of the soil, each widest at its base and
tapering to a point, with pale flecks and a row of teeth (points of outline) up both edges. The seed
stage is a fan of three fat spikes out of the mint's seed; the sprout a fan of five; the grown plant a
fountain of nine, the far four in the shade ramp. The leaves take their own six colours:

| Index | Colour | Use |
| --- | --- | --- |
| 10 to 13 | `#2f5a4c` `#4f8a6c` `#80b391` `#c7e2c5` | the leaves, glaucous, shadow to flecks |
| 14, 15 | `#9a6e42` `#c99d62` | a thirsty leaf, drying brown |

Content sways as one; thirsty leaves thin and splay, the outer pair and every tip dry brown over the
mint's cracked soil; happy leaves plump up and lift, with a drop on the two nearest; the cheer is the
mint's squash, stretch and drops.

## The fern

A Boston fern: no stem, a crown of long fronds that rise and arch outward in a fountain. Each frond is
a dark midrib with small leaflets close together up both sides, slanting toward the tip, shortest at
the base and the tip; the gaps between them open at the edge, so the outline gives every frond its
comb. New fronds come up as fiddleheads, coiled tight. The seed stage is a fiddlehead and one small
frond out of the mint's seed; the sprout four fronds round a fiddlehead; the grown plant a fountain of
seven, the outer pair arching out past the rim and the far two in the shade ramp. The fronds take
their own six colours:

| Index | Colour | Use |
| --- | --- | --- |
| 10 to 13 | `#21492f` `#367f3b` `#62b245` `#b2dd6a` | the fronds, midrib to new growth and fiddleheads |
| 14, 15 | `#8a6234` `#c19a57` | a thirsty frond, drying brown |

Content fronds sway; thirsty fronds sag and narrow, the outer pair and every tip dry brown over the
cracked soil, and the fiddlehead flops over; happy fronds lift and spread, their tips pale with new
growth and a drop on the two nearest; the cheer is the mint's squash, stretch and drops.

## The geranium

A zonal geranium: a low mound of round leaves, each on its own stalk, with a scalloped edge and a dark
band (the zone) round the middle, open toward the stalk; above them, on long bare stalks, round heads
of small red flowers, lit up and to the left, the florets a scatter of lit and shaded cells. The seed
stage is two round seed leaves and one red bud out of the mint's seed, so the shop shows a geranium
before it has grown; the sprout five leaves and one small head; the grown plant ten leaves under three
heads, the far three in the shade ramp. It has three greens and three reds, and its thirsty leaves dry
to the pot's own stoneware (colours 2 and 3), so it needs no dry pair of its own:

| Index | Colour | Use |
| --- | --- | --- |
| 10 to 12 | `#2c5527` `#4c873a` `#80b65a` | the leaves and stalks, shadow and the zone to lit |
| 13 to 15 | `#7a1a28` `#cc2f3a` `#f27a6a` | the flower heads, shadow to lit; a faded head is 13 and 14 |

Content leaves and heads sway; thirsty leaves sag and tip edge-on, the two lowest dry to stoneware,
and the heads nod outward on bent stalks, darken and drop petals on the cracked soil; happy leaves
lift and the heads stand up full and bright, with a drop on the two nearest leaves; the cheer is the
mint's squash, stretch and drops.

## The lemon tree

A dwarf lemon tree: one woody trunk in the soil's own browns (colours 8 and 9), forking under a crown
of glossy elliptic leaves pointed at both ends, each with a shine on its lit half. The crown is two
layers of leaves laid out on a spiral with a fixed scatter: the far layer in the shade ramp, the near
one from the top down so each leaf lies over the one above. The fruit hangs at the crown's edge, and
only on the grown tree: five oval lemons with a point at the tip, each ringed in outline so it stands
clear of the leaves, with a shine of the seed's cream (colour 4). The seed stage is a green shoot with
three leaves out of the mint's seed; the sprout a thin brown stem with leaves up it and a tuft at the
top. Its thirsty leaves dry to the pot's stoneware, like the geranium's:

| Index | Colour | Use |
| --- | --- | --- |
| 10 to 13 | `#24502b` `#3f8636` `#74b445` `#c2e07c` | the leaves, shadow to shine, a fresh yellow-green |
| 14, 15 | `#d6a21c` `#f5d93f` | a lemon, shadow and lit |

Content leaves sway with the crown; thirsty leaves swing down toward hanging, the crown sinks and its
lower outer leaves dry to stoneware; happy leaves turn up toward the light, with a drop on two; the
cheer is the mint's squash, stretch and drops. The lemons stay on the grown tree in every mood.

## The orange tree

Drawn with the lemon tree's citrus code (`orangeTree.ts` imports it from `lemonTree.ts` and gives it
its own palette and shape), so the two trees move alike. Beside the lemon tree it is lower and rounder:
a dense globe of darker leaves on a stouter trunk, and seven round oranges with the calyx on top, on
the grown tree only. The seed stage is a short shoot with four leaves, and the sprout a short brown
stem with a round tuft at the top, so the two trees differ in the shop before either bears fruit:

| Index | Colour | Use |
| --- | --- | --- |
| 10 to 13 | `#1a4128` `#2d6b35` `#549a45` `#a3cf76` | the leaves, shadow to shine, a deep green; 10 is also the calyx |
| 14, 15 | `#cf5f17` `#f5952b` | an orange, shadow and lit |

Its moods and its cheer are the lemon tree's.

## Gate results

`node tools/gate.mjs <film>` in the studio, last run on 2026-12-17:

- `mintSheet`: PASS, 14 of 14. 12 sampled frames hash-identical drawn forward and backward; no
  clock, network or unseeded randomness in the art core; 96 of 96 frames in the MP4; no unexplained
  identical consecutive frames and no 4-frame window under 0.5% changed (median change 5.55%,
  minimum 0.33%); the player is one self-contained 31 KB HTML file with nothing loaded.
- `aloeSheet`: PASS, 14 of 14, on the same checks (median change 5.62%, minimum 0.30%; the player
  31 KB).
- `fernSheet`: PASS, 14 of 14, on the same checks (median change 6.15%, minimum 0.58%; the player
  31 KB).
- `geraniumSheet`: PASS, 14 of 14, on the same checks (median change 6.25%, minimum 0.50%; the
  player 32 KB).
- `lemonTreeSheet`: PASS, 14 of 14, on the same checks (median change 4.41%, minimum 0.16%; the
  player 32 KB).
- `orangeTreeSheet`: PASS, 14 of 14, on the same checks (median change 3.78%, minimum 0.68%; the
  player 33 KB).
- `sillSheet`: PASS, 14 of 14, on the same checks (2 frames, the player 27 KB).
- The pixel gate in `cut-strips.py`: every pixel of each plant's 96 frames is one of that plant's
  sixteen colours, and its first ten colours are the mint's. The same script checks the pot: rows 48
  to 63 are the mint's cell for cell in every frame but a cheer's (a cheer's drops may fly past it).

## Redraw everything

```bash
git clone https://github.com/alexgreensh/anidoodle && git -C anidoodle checkout 4c782c8
bash design/art/redraw.sh anidoodle
```

`redraw.sh` scaffolds a scratch anidoodle project (a temporary folder, or the second argument),
copies the films in, installs it, renders and gates every film, writes each plant's 96 frames and
the sill's two as stills, and runs `cut-strips.py`, which writes into `web/public/` (and the sheet
here) and prints every served file with its bytes. A rerun with no change to the films writes the
same bytes.

What `cut-strips.py` writes:

- `web/public/art/<plant>/<stage>-<loop>.png`: a strip of the loop's eight 64 x 64 frames side by
  side (512 x 64), palette-indexed with colour 0 transparent. The page shows it at 3x on the sill
  and 2x on the shelf, with `image-rendering: pixelated`, and steps through it with CSS.
- `web/public/art/sill-day.png` and `sill-night.png`: the backdrop, shown at 3x behind the mint; the
  page picks one by the system's colour scheme. The mint stands at (68, -3) on it, so its pot's foot
  (row 62) meets the sill's top.
- `design/art/sheet.png`, for looking at and never served: every plant's nine drawings (the first cel
  of each mood at each stage, at 2x on the day sky), a row per plant in `PLANTS` order and the columns
  seed content, thirsty, happy, then the sprout's three and the grown plant's three.
- The icons, from the sprout's first content frame: `icons/icon-192.png` (3x) and `icon-512.png`
  (9x) on a rounded square of the day sky, `icons/maskable-512.png` (7x) full bleed, and `icon.svg`
  as one rectangle per cell.

## Drawing another plant

1. Copy `mint.ts` to `<name>.ts` (`aloe.ts`, `fern.ts` and `geranium.ts` are more examples; a tree can
   share `lemonTree.ts`'s citrus drawing, as `orangeTree.ts` does). Keep the pot, the palette's first
   ten colours and the framing (`CX`, `RIM_Y`, `SOIL_Y`, `BASE_Y`); draw the plant's own stems and
   leaves and set its poses. Keep the plant's top at row 6 or below in every pose, the cheer's
   included: on the sill the rows above it lie over the window's frame. Change the leaf colours only if the plant needs them, within the
   sixteen, written out as sixteen literals (the cutter reads them from the file).
2. Copy `mintSheet.ts` and `page-mintSheet.ts` for it as `<name>Sheet.ts` and `page-<name>Sheet.ts`,
   and add `<name>` to `plants` in `redraw.sh`. A film name can't hold a dash, so the lemon tree's
   is `lemonTree`.
3. Add the plant to `PLANTS` in `cut-strips.py` (its id, the folder under `web/public/art/`, then its
   film and source), so it cuts `web/public/art/<plant>/`.
4. The page draws every plant in `PLANT_IDS` (in `shared/`) from its folder under `web/public/art/`.
5. Add the plant's id to `PLANTS` in `web/public/sw.js`, so the service worker keeps its drawings for
   a device without a network. `web/src/lib/sw.test.ts` fails until the list matches the folder.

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
| `art/aloe/seed-content.png` | 647 |
| `art/aloe/seed-thirsty.png` | 631 |
| `art/aloe/seed-happy.png` | 671 |
| `art/aloe/seed-cheer.png` | 820 |
| `art/aloe/sprout-content.png` | 1,101 |
| `art/aloe/sprout-thirsty.png` | 962 |
| `art/aloe/sprout-happy.png` | 1,121 |
| `art/aloe/sprout-cheer.png` | 1,312 |
| `art/aloe/full-content.png` | 2,229 |
| `art/aloe/full-thirsty.png` | 1,816 |
| `art/aloe/full-happy.png` | 2,141 |
| `art/aloe/full-cheer.png` | 2,404 |
| `art/fern/seed-content.png` | 792 |
| `art/fern/seed-thirsty.png` | 681 |
| `art/fern/seed-happy.png` | 830 |
| `art/fern/seed-cheer.png` | 984 |
| `art/fern/sprout-content.png` | 1,355 |
| `art/fern/sprout-thirsty.png` | 936 |
| `art/fern/sprout-happy.png` | 1,323 |
| `art/fern/sprout-cheer.png` | 1,598 |
| `art/fern/full-content.png` | 3,216 |
| `art/fern/full-thirsty.png` | 2,028 |
| `art/fern/full-happy.png` | 3,158 |
| `art/fern/full-cheer.png` | 3,600 |
| `art/geranium/seed-content.png` | 689 |
| `art/geranium/seed-thirsty.png` | 631 |
| `art/geranium/seed-happy.png` | 791 |
| `art/geranium/seed-cheer.png` | 990 |
| `art/geranium/sprout-content.png` | 1,285 |
| `art/geranium/sprout-thirsty.png` | 1,017 |
| `art/geranium/sprout-happy.png` | 1,377 |
| `art/geranium/sprout-cheer.png` | 1,702 |
| `art/geranium/full-content.png` | 2,955 |
| `art/geranium/full-thirsty.png` | 1,914 |
| `art/geranium/full-happy.png` | 2,855 |
| `art/geranium/full-cheer.png` | 3,366 |
| `art/lemon-tree/seed-content.png` | 662 |
| `art/lemon-tree/seed-thirsty.png` | 597 |
| `art/lemon-tree/seed-happy.png` | 718 |
| `art/lemon-tree/seed-cheer.png` | 884 |
| `art/lemon-tree/sprout-content.png` | 1,066 |
| `art/lemon-tree/sprout-thirsty.png` | 830 |
| `art/lemon-tree/sprout-happy.png` | 1,064 |
| `art/lemon-tree/sprout-cheer.png` | 1,332 |
| `art/lemon-tree/full-content.png` | 2,815 |
| `art/lemon-tree/full-thirsty.png` | 1,826 |
| `art/lemon-tree/full-happy.png` | 2,531 |
| `art/lemon-tree/full-cheer.png` | 3,234 |
| `art/orange-tree/seed-content.png` | 691 |
| `art/orange-tree/seed-thirsty.png` | 592 |
| `art/orange-tree/seed-happy.png` | 731 |
| `art/orange-tree/seed-cheer.png` | 891 |
| `art/orange-tree/sprout-content.png` | 981 |
| `art/orange-tree/sprout-thirsty.png` | 781 |
| `art/orange-tree/sprout-happy.png` | 962 |
| `art/orange-tree/sprout-cheer.png` | 1,225 |
| `art/orange-tree/full-content.png` | 2,985 |
| `art/orange-tree/full-thirsty.png` | 1,950 |
| `art/orange-tree/full-happy.png` | 2,766 |
| `art/orange-tree/full-cheer.png` | 3,464 |
| `art/sill-day.png` | 660 |
| `art/sill-night.png` | 721 |
| `icons/icon-192.png` | 4,710 |
| `icons/icon-512.png` | 12,736 |
| `icons/maskable-512.png` | 2,852 |
| `icon.svg` | 14,511 |
| Total | 146,244 |

A first visit to Today fetches one backdrop, the current plant's current strip, its cheer strip
(early, at low priority) and the tab icon, and nothing for the plants off the sill. The shelf's and the
shop's strips load only as they near the screen. Each plant's twelve strips, and the most a first visit
to Today fetches with it on the sill (the larger backdrop, its full-cheer strip twice and `icon.svg`),
against the 300 KB the brief allows:

| Plant | Its twelve strips | At most, on the sill |
| --- | --- | --- |
| Mint | 18,548 | 721 + 2,972 + 2,972 + 14,511 = 21,176 |
| Aloe | 15,855 | 721 + 2,404 + 2,404 + 14,511 = 20,040 |
| Fern | 20,501 | 721 + 3,600 + 3,600 + 14,511 = 22,432 |
| Geranium | 19,572 | 721 + 3,366 + 3,366 + 14,511 = 21,964 |
| Lemon tree | 17,559 | 721 + 3,234 + 3,234 + 14,511 = 21,700 |
| Orange tree | 18,019 | 721 + 3,464 + 3,464 + 14,511 = 22,160 |
