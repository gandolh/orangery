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
