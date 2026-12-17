---
name: Orangery
description: Four bottles of water a day, and a mint on the windowsill that grows on full days.
colors:
  wall-cream: "#f3efe6"
  night-navy: "#14171f"
  card-light: "#fdfbf6"
  card-dark: "#1d212b"
  outline-ink: "#2b2522"
  ink-dark: "#ece8df"
  muted-light: "#675e53"
  muted-dark: "#a8a398"
  hairline-light: "#ddd5c6"
  hairline-dark: "#323847"
  leaf-green: "#2c6236"
  leaf-green-dark: "#a3d68a"
  on-leaf: "#fbfdf8"
  leaf-tint: "#e0ecd5"
  leaf-tint-dark: "#22331f"
  glaze-water: "#2f5e88"
  glaze-water-dark: "#8dbae2"
  on-water: "#fbfdff"
  water-tint: "#e1eaf2"
  water-tint-dark: "#1d2b3c"
  stoneware-coin: "#6e5939"
  stoneware-coin-dark: "#d8c39f"
  day-sky: "#e4edf1"
  night-sky: "#1c2a43"
  sill-wood: "#c9ad85"
  sill-wood-dark: "#4b3d31"
typography:
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  meta:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.25
  small:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  control: "10px"
  card: "14px"
  container: "18px"
  pill: "999px"
spacing:
  gutter: "16px"
  card-padding: "16px"
  section-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.leaf-green}"
    textColor: "{colors.on-leaf}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-quiet:
    backgroundColor: "{colors.card-light}"
    textColor: "{colors.outline-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  bottle-box-empty:
    backgroundColor: "{colors.water-tint}"
    textColor: "{colors.glaze-water}"
    rounded: "{rounded.card}"
    height: "112px"
  bottle-box-filled:
    backgroundColor: "{colors.glaze-water}"
    textColor: "{colors.on-water}"
    rounded: "{rounded.card}"
    height: "112px"
  card:
    backgroundColor: "{colors.card-light}"
    rounded: "{rounded.card}"
    padding: "16px"
  sill-scene:
    backgroundColor: "{colors.day-sky}"
    height: "216px"
  shelf-tile:
    backgroundColor: "{colors.day-sky}"
    rounded: "{rounded.control}"
    size: "128px"
  tab-bar:
    backgroundColor: "{colors.wall-cream}"
    textColor: "{colors.muted-light}"
    height: "64px"
  tag-on-sill:
    backgroundColor: "{colors.leaf-tint}"
    textColor: "{colors.leaf-green}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
---

# Design System: Orangery

The look as shipped on 2026-12-17 and approved by the owner that day. The tokens live in
`web/src/styles/index.css` (`@theme static`, each colour a `light-dark()` pair); this file describes
them and must change with them. The drawings and how to redraw them are in `design/art/README.md`.

## Overview

**Creative North Star: "The mint on the windowsill"**

Orangery is a small daily tool: open it, tap a box for each half-litre bottle, see the plant. The
page is built around one picture, a pixel-art mint in a stoneware pot on a windowsill, and every
colour on the page is taken from that picture. By day the page is the cream wall around the window;
in dark mode it is the night outside it, and the window itself turns to night.

The art is the only ornament. Everything else is plain: one system sans, cards with hairlines,
conventional navigation (a top bar on wide screens, a tab bar on phones). The plant's mood is shown
by its posture and motion, never by a face or by colour washes on the page.

**Key Characteristics:**

- One picture leads: the window scene on Today, the plant at 3x, drawn pixels kept square.
- Two hues do work: the glaze blue for water and leaf green for actions and selection.
- Everything else is the wall, the night and the stoneware: warm neutrals in light, blue-grey in dark.
- Motion is the plant's own: a sprite loop that says its mood, and a cheer when the day is full.

## Colors

A warm, quiet palette lifted from the drawing: wall, glaze, leaf and clay.

### Primary

- **Glaze Water** (`#2f5e88` light, `#8dbae2` dark): the pot's dip glaze, used for water only: a
  filled bottle box, an empty box's dashed edge and mark, the week strip's bottle bars and a full
  day's count.
- **Leaf Green** (`#2c6236` light, `#a3d68a` dark): the darkest leaf. The one accent beyond water:
  the primary button, the current page in the navigation, the focus ring, links, the "On the sill"
  tag and a cheer's words (as `accent-ink`).

### Neutral

- **Wall Cream** (`#f3efe6`) / **Night Navy** (`#14171f`): the page ground.
- **Card** (`#fdfbf6` / `#1d212b`): cards; the dark one is the drawing's own wall colour.
- **Outline Ink** (`#2b2522` / `#ece8df`): text. The light ink is the drawing's outline colour.
- **Muted** (`#675e53` / `#a8a398`): secondary lines, captions, the next pay.
- **Hairline** (`#ddd5c6` / `#323847`): card edges and dividers.
- **Stoneware Coin** (`#6e5939` / `#d8c39f`): coin counts and the coin icon, from the pot's clay. A
  neutral, not a third accent.
- **Day Sky / Night Sky** (`#e4edf1` / `#1c2a43`): behind a plant on the shelf, and behind the
  sill's drawing while it loads.
- **Sill Wood** (`#c9ad85` / `#4b3d31`): the plank under a plant on the shelf.

### Named Rules

**The Two Hues Rule.** Water is blue and actions are green; nothing else on the page takes a hue.
A new state reuses one of the two, or stays neutral.

**The Picture Decides Rule.** A new colour comes from the drawings' palette (design/art/README.md)
or not at all. Every pair passes `npm run contrast` (text 4.5:1, marks and edges 3:1).

## Typography

**Body Font:** system-ui (with -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial)

**Character:** the phone's own face, so the page reads like a native tool and the drawing carries
the character.

### Hierarchy

- **Title** (700, 30px, 1.25, -0.02em): the page's h1, "Today" and "Plants".
- **Heading** (600, 18px, 1.25): the plant's name, section heads, the bottle count.
- **Body** (400, 15px, 1.45): running text; phones get 16px in fields.
- **Meta** (600, 14px): buttons, navigation links and the coins link.
- **Small** (400, 13px, 1.45): the stage line, the mood line, hints.
- **Label** (600, 12px): tags and the tab bar's labels, sentence case, never tracked capitals.

## Layout

One centred column, 560px at most, with 16px gutters; wide screens grow the margins, not the
column. Sections stack 24px apart. Today, top to bottom: the title and date, the window card, the
bottle card (four equal boxes in a row, 12px apart), the week strip. On phones a 64px tab bar sits at
the bottom; from 768px the pages move into the top bar. Touch targets are 44px on phones.

## Elevation & Depth

Light mode lifts cards a little with a warm shadow (`0 1px 2px` and `0 4px 14px`, both of the outline
ink at 6 to 7%) plus a hairline; dark mode drops the shadow and keeps the hairline. Depth inside the
window scene comes only from the drawing.

## Shapes

Rounded rectangles throughout: 10px on controls and the shelf tiles, 14px on cards and bottle
boxes, pills for tags. The window scene is clipped by its card's corners. Drawn pixels are never
rounded or smoothed: they show at whole multiples (3x on the sill, 2x on the shelf) with
`image-rendering: pixelated`.

## Components

### Buttons

- **Shape:** 10px radius, 40px tall (44px on phones), 16px sides, meta type.
- **Primary:** leaf green with near-white text (`on-accent`); pressed and hovered a deeper green.
- **Quiet:** the card colour with an outline edge; hover fills with the field colour.
- **Focus:** a 2px leaf-green outline, 2px off, shown at once.

### Bottle boxes

Four 112px boxes in a row. Empty: the water tint with a dashed glaze edge; the next one shows a
plus. Filled: solid glaze with a drop. Only the next box and the last filled box respond.

### Cards

Card colour, 14px radius, hairline edge, 16 to 20px inside.

### Navigation

Top bar: the name on the left, the three pages on the right; the current one on the leaf tint.
Tab bar on phones: an icon over a label, the current icon on a leaf-tint pill.

### The window (signature)

Today's first card. The sill drawing (200 x 72) at 3x, centred and cropped by the card on narrow
screens, day or night by `prefers-color-scheme` through `<picture>`. The plant's strip (eight 64 x
64 frames) stands on it at 3x, its foot on the sill's top, stepped with `steps(8)`; content sways in
1.4s, thirsty droops in 1.8s, happy perks in 1s, the cheer plays in 0.8s for five seconds after a
full day. Under reduced motion the first frame holds. Below the picture: the name, the stage line,
the mood line (a cheer's words replace it while it plays), then the coins and the next pay.

### Shelf tile

A plant at 2x in a 128px tile of sky on a 6px plank of sill wood, still; only the plant on the sill
moves.

## Do's and Don'ts

### Do:

- **Do** take every new colour from the drawings and run `npm run contrast`.
- **Do** show drawn pixels at whole-number scales with `pixelated`, and hold the first frame under
  reduced motion.
- **Do** keep a plant's mood in its posture and motion.
- **Do** add a new plant by drawing it (design/art/README.md); the page draws every plant from its own folder.

### Don't:

- **Don't** take anything from Plant Nanny: no plant, face, pot, palette, layout or wording.
- **Don't** give a plant a face, or tint the page by mood.
- **Don't** add a third hue for coins, streaks or celebrations.
- **Don't** animate more than the plant on the sill, or animate width, height, top or left.
- **Don't** join meta with middle dots or set labels in tracked capitals.
