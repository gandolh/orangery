# Task 05: The other five plants

**Builder:** the controller runs the art tools itself; a Sonnet builder may do the wiring.

**Before you start:** run `brief-board guide`.

**Depends on:** 04, and the owner's yes to its look.

## Context

Brief 04 drew the mint, designed the screens around it, and got the owner's yes. This brief draws
the fern, the aloe, the geranium, the lemon tree and the orange tree the same way, from
`design/art/README.md` and `corpus/wiki/design.md` (both written by brief 04), and retires the
placeholder drawing. The plants are listed in [garden-rules.md](../../wiki/garden-rules.md).

Nothing from Plant Nanny (see brief 04's hard rule). Each plant should read as its species at a
glance: the aloe's thick spiky leaves, the geranium's red flower heads, the lemon and orange trees'
fruit appearing only at the full stage.

## Files you OWN

- `design/art/` (the five plants' prompts, gate results, touch-ups)
- `web/public/art/` (their sprites)
- `web/src/` the drawing component (all six plants; the placeholder removed with its tests)
- `corpus/wiki/design.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `server/`, `shared/`, the look's tokens and layout from brief 04 (a plant that doesn't fit the
  look changes, not the look)

## What to do

1. **Draw in batches**, one plant at a time, cheapest first: nine drawings and the cheer loops per
   plant, same pot, framing and sizes as the mint, each through sprite-gen's gate.
2. **A check after the first of the five.** Show the owner its nine drawings beside the mint's on
   the board, as a quick look rather than a full stop: if the owner asks for changes, apply them to
   the rest; if no answer by the time the second plant is done, carry on.
3. **Wire each plant in** as it lands; remove the placeholder once all five are in.
4. **The Plants page** shows each plant's own drawing on the shelf and in the shop (the shop at the
   seed stage).
5. **`design.md`**: the six plants' bytes and any touch-ups.

## Acceptance

- `npm run check` passes.
- A browser walk at 412 x 915 with seeded history shows each of the six plants in every stage and
  mood; the shop and the shelf show the right drawings. A sheet of all 54 drawings is attached to
  the outcome.
- Every plant's art adds no more than 300 KB when it's on the sill; nothing loads for plants not on
  screen.
- The placeholder drawing and its tests are gone.
- Nothing in the repo comes from Plant Nanny.

## Outcome (2026-12-17)

Built in 1551d5a (the aloe), a492906 (the fern), 3b45c2d (the geranium), fd9cc6b (the lemon tree),
f166f33 (the orange tree), 83cdf74 (the placeholder goes, the shop sells seeds), 0f604ba (the sheet),
6279e50 (three plants lowered to fit the window) and e7948eb (`DESIGN.md`).

**The drawings.** The five plants were drawn the mint's way: anidoodle v0.10.2 at `4c782c8` with its
pixel-art kit, in the mint's pot, framing and first ten colours. Each has three stages in three moods
plus a cheer per stage, as twelve strips of eight 64 x 64 frames. sprite-gen was again out of reach,
and nothing comes from Plant Nanny.
- The aloe is a rosette of toothed, flecked leaves.
- The fern is a fountain of combed fronds with fiddleheads.
- The geranium is a mound of round, zoned leaves under heads of red flowers, with a red bud from the
  seed stage on.
- The lemon tree and the orange tree share one citrus drawing (`lemonTree.ts`). The lemon tree is
  upright with oval lemons, the orange tree lower and darker with round oranges, and both bear fruit
  on the grown tree only.

The browser walk showed the geranium's heads and the trees' crowns reaching the window's frame on the
sill, so those three were lowered until, like the mint, no plant rises above row 6. Every film passes
anidoodle's gate 14 of 14. `cut-strips.py` checks each plant's palette and the shared pot. A rerun of
`redraw.sh` writes every file byte for byte the same. The palettes, the gate figures and every file's
bytes are in `design/art/README.md`.

**The sheet of all 54 drawings** is `design/art/sheet.png` (18,956 bytes, so it is in the repo). It
has a row per plant and a column per stage and mood. `cut-strips.py` writes it, and it is never
served.

**The page.** `PlantPicture` draws every plant from its own strips. The placeholder drawing, its cheer
branch, the `DRAWN` list and the placeholder's test are gone. That test checked a feature this brief
removes. The seed shop shows each plant at its seed stage, with a new test. Each new plant got a test
that it loads its own strip.

**The owner's quick look on the aloe** (step 2): no answer came by the time the second plant was done,
or by the closeout, so nothing changed for it.

**Checks run:**
- `npm run check`: exit 0, once after the last code change. 262 unit tests: 257 before part one, 258
  after the aloe, then 5 added and 1 removed. 39 contrast pairs.
- `redraw.sh`: exit 0. Seven films PASS 14 of 14, and the pixel and pot gates passed.
- A browser walk at 412 x 915: exit 0. It covered all six plants in every stage and mood, the seed
  shop and the shelf.
  - The test API credits every full day to the mint, and `server/` was off limits. So the walk laid
    each history through that API and then wrote the scratch database itself: it moved the full days
    to the plant under test, owned it and put it on the sill.
  - It was a temporary spec, run with the repo's Playwright config and then deleted. Its captures
    stayed out of git.
  - Every capture was looked at.
- On Today only the sill plant's strips and the backdrop loaded, in all 54 states. Each plant adds at
  most about 22 KB (backdrop, two strips and the tab icon), against the 300 KB allowed.
- `plants.spec.ts` and `look.spec.ts`: exit 0.

**Not done or left:**
- The image build and its health check are the controller's step. The deploy rides with the stack's
  first one.
- The placeholder's colour tokens (`--color-leaf`, `-leaf-dry`, `-stem`, `-pot`, `-pot-rim`, `-soil`,
  `-seed`), its `cheer` animation and their five contrast pairs stay in place, unused. The brief keeps
  the look's tokens off limits.
- The walk found that the plant tiles on the Plants page paint over the sticky top bar when the page
  scrolls. The header in `web/src/layout/AppShell.tsx` has no z-index. The mint's row did it since
  brief 04, and now every row does. The owner is asked on the board.
