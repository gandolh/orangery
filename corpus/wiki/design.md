---
summary: Orangery's look as shipped on 2026-12-17 and approved by the owner the same day. All six plants are pixel art drawn in code with anidoodle (sprite-gen wasn't reachable), the mint first and the other five in brief 05, in one pot and framing - three stages in three moods plus a cheer, each a strip of eight 64 x 64 frames; the windowsill comes by day and by night; the icon is the mint's sprout. The page's colours come from the drawing - the wall's cream and the night's navy, the pot's glaze for water, one leaf green for actions, stoneware for coins - and only the plant on the sill moves. How the strips play, why the palette is what it is, each plant's bytes, and how another plant is drawn. Read before changing the look, a colour or a drawing.
updated: 2026-12-17
---

# The look

Built in corpus brief 04 and approved by the owner on 2026-12-17 ("looks good"). The machine-readable
system is `DESIGN.md` at the repo root, with its sidecar `.impeccable/design.json`; the drawings,
their tools and how to redraw them are in `design/art/README.md`. This page says why.

## The drawings

Six plants, each in the same dip-glazed stoneware pot and framing, so a new stage reads as growth and
a new plant as a new plant on the same sill. The mint came first (brief 04), and the rest followed it
on 2026-12-17 (brief 05). The page shows each plant's own drawing on the sill, on the shelf and in
the seed shop, where a plant shows as the seed it is sold as.

One mint (spearmint) in a dip-glazed stoneware pot, drawn as pixel art on a 64 x 64 grid with
sixteen colours, at three stages (seed, sprout, full) in three moods (content, thirsty, happy),
plus a cheer for each stage: twelve loops of eight frames. Mood is posture and motion, never a face:
content sways, thirsty droops with its lower leaves yellowing and the soil cracked, happy lifts and
bounces with a glint on two leaves, and the cheer squashes, stretches and throws drops of water. The
pot and the framing never move, so a new stage reads as growth.

The windowsill is 200 x 72 cells: two panes and a mullion, a dithered sky over far roofs and trees,
and a wooden sill. The night version adds a moon, stars and two lit windows. The icon is the
sprout's first content frame on a rounded square of the day sky (192 and 512) and full bleed for
the maskable 512.

The other five, each told apart at a glance and each with its own six colours over the mint's first
ten (`design/art/README.md` has the palettes):

- **the aloe**: a rosette of thick, toothed, flecked leaves that dry brown when thirsty;
- **the fern**: a fountain of arching fronds with combed edges and coiled fiddleheads;
- **the geranium**: a mound of round, zoned leaves under round heads of red flowers, a red bud from
  the seed stage on;
- **the lemon tree** and **the orange tree**: a woody trunk and a glossy crown, the lemon tree
  upright and yellow-green with oval lemons, the orange tree lower, rounder and darker with round
  oranges. Their fruit hangs on the grown tree only, so in the shop they differ by their seedlings'
  height, leaves and green. One citrus drawing serves both.

Mood stays posture for all six. The geranium and the trees dry their thirsty leaves to the pot's own
stoneware, which leaves their six colours free for flowers and fruit. No plant rises above row 6 of
its frame in any pose: on the sill, the rows above lie over the window's frame.

Nothing comes from Plant Nanny: the plants, the pot, the palettes, the window and the layout are
Orangery's own, and no character has a face.

### The tools

The decision of 2026-12-12 named sprite-gen for the plants and anidoodle for the sill. On
2026-12-17 neither of sprite-gen's ways was open to the controller: the estate's sprite-gen wasn't
reachable from the cloud session, and spritegen.io's generator needs an account and paid credits
(its free mode is a hand pixel editor). So anidoodle drew everything, with its pixel-art kit and its
film contract, and its gate passed both films 14 of 14. The owner saw this at the stop and approved
the look; brief 05 drew the other five the same way, and their films pass the same gate 14 of 14.
See [decisions.md](decisions.md), "Plants drawn with sprite-gen and anidoodle".

## How the page plays them

- `web/src/features/plants/art.ts` builds each strip's URL, `art/<plant>/<stage>-<loop>.png` under
  the app's base.
- `PlantPicture` returns `PlantSprite` for every plant; brief 05 removed the placeholder drawing. The
  sprite is a square box holding the 512 x 64 strip at eight times the box's width, stepped across
  with a CSS animation, `steps(8)`; each loop has its own pace (content 1.4 s, thirsty 1.8 s, happy
  1 s, cheer 0.8 s).
- During a cheer (five seconds after a full day, a new stage or a streak) the cheer strip plays. It
  is preloaded at low priority with the page, and a new strip replaces the old one only once it has
  loaded, so the plant never blanks.
- Under `prefers-reduced-motion` the strip holds its first frame, the loop's resting pose. The shelf
  and the shop always hold still: only the plant on the sill moves.
- Drawn pixels stay square: 3x (192 px) on the sill, 2x (128 px) on the shelf, `image-rendering:
  pixelated`.
- Today's window is a `<picture>`: the night backdrop when the system is dark, the day one otherwise,
  at 3x (600 x 216), centred and cropped by its card. The plant stands three drawn pixels above the
  window's top so its pot's foot meets the sill.

The browser walk `web/e2e/look.spec.ts` lays down a history for every stage and mood and checks the
right strip loads, at 412 x 915 and 1280 x 800 in light and dark, then one cheer in each theme,
reduced motion and the still shelf. It walks the mint only, because the test API credits every full
day to the mint; brief 05's walk of all six plants wrote the scratch database itself and stayed out
of the repo (its outcome says how).

## The palette

Every colour on the page is taken from the drawing, light and dark, so the window and the page read
as one place. The tokens are `light-dark()` pairs in `web/src/styles/index.css`; `npm run contrast`
checks 39 pairs (text 4.5:1, marks and edges 3:1).

| Role | Light | Dark | From |
| --- | --- | --- | --- |
| Page ground | `#f3efe6` | `#14171f` | the wall around the window; the night |
| Cards | `#fdfbf6` | `#1d212b` | the window's light; the night wall |
| Text | `#2b2522` | `#ece8df` | the drawing's outline |
| Water (filled boxes) | `#2f5e88` | `#8dbae2` | the pot's glaze |
| Accent | `#2c6236` | `#a3d68a` | the darkest and a light leaf |
| Coins | `#6e5939` | `#d8c39f` | the stoneware |
| Behind a plant | `#e4edf1` | `#1c2a43` | the day and night sky |
| The shelf's plank | `#c9ad85` | `#4b3d31` | the sill's wood |

The brief allowed one accent beyond water. Leaf green takes actions, the current page, focus, links
and a cheer's words; the coins moved from gold to the pot's clay, a neutral, so nothing else on the
page takes a hue. The glaze blue ties the filled boxes to the pot the water goes into.

## The pages around it

The navigation stays as brief 03 left it: a top bar on wide screens, a tab bar on phones. Today is
the title and date, then the window card (the scene, the plant's name, its stage line, its mood line
or a cheer's words, then the coins and the next pay under a hairline), the four boxes and the week
strip. Plants keeps its rows, with each plant in a tile of sky on a plank of the sill's wood. The
stage line and the bottle count lost their middle dots ("A sprout, 6 full days to grow full",
"3 of 4 bottles, 1.5 l"). The look was built with the hallmark skill as an app screen; its stamp is
the first lines of the stylesheet.

## Cost

The 72 strips are 575 to 3,600 bytes each. The two backdrops are 660 and 721, and the
icons and `icon.svg` 34,809 together: 146,244 bytes for every served file. A first visit to Today
fetches one backdrop, the current strip, the cheer strip and the tab icon, and nothing for the
plants off the sill (brief 05's walk checked this for all 54 states). At most, against the 300 KB a
plant may add on the sill:

| Plant | Its twelve strips | At most on Today |
| --- | --- | --- |
| Mint | 18,548 | 21,176 |
| Aloe | 15,855 | 20,040 |
| Fern | 20,501 | 22,432 |
| Geranium | 19,572 | 21,964 |
| Lemon tree | 17,559 | 21,700 |
| Orange tree | 18,019 | 22,160 |

The shelf's and the shop's strips are lazy: the browser fetches them as their rows near the screen.
Every file with its bytes is in `design/art/README.md`.

## Drawing another plant

Repeat the mint: a `<plant>.ts` film beside `mint.ts` keeping the pot, the first ten palette colours,
the framing and the headroom (row 6); its sheet and host page; the film added to `redraw.sh` and to
`cut-strips.py`. The page draws every plant in `PLANT_IDS` from its folder. One list is added to: the
plant's id goes into `PLANTS` in `web/public/sw.js`, so its drawings are kept for a device without a
network (a test compares that list with the folder). `cut-strips.py` also writes `design/art/sheet.png`, every plant's nine drawings on one
sheet. The steps are in `design/art/README.md`.
