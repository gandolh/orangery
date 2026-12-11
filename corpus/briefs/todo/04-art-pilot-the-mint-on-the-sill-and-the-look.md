# Task 04: Art pilot: the mint on the sill, and the look around it

**Builder:** the controller runs the art tools itself (they need its logins); a Sonnet builder may
do steps 4 to 6.

**Before you start:** run `brief-board guide`.

**Depends on:** 03.

## Context

The owner chose the estate's art tools for this app ([decisions.md](../../wiki/decisions.md),
"Plants drawn with sprite-gen and anidoodle"): sprite-gen draws each plant as an animated sprite,
anidoodle the windowsill behind it, and the owner approves the look before the other five plants
are drawn. This brief draws one plant, the free mint, which is the first plant anyone sees, and
designs the screens around it. It ends at a stop for the owner.

What the tools can do here, as of 2026-12-12: sprite-gen's only mode with a login on the
controller's machine is pixel-draw, so the mint is pixel art. If a Codex or Grok login appears
before this brief starts, ask the owner on the board whether to use sprite-gen's image mode
instead. How the tools ran for subcort (setup, gates, touch-ups, bytes) is in presentation-sites'
done brief 24 and its `design/subcort-art/README.md`; follow that shape.

Hard rule: nothing from Plant Nanny. No plant, face, pot, palette, layout or wording of that app is
used or imitated. Cute comes from posture and motion: the mint sways while it waits, perks up when
a bottle lands, droops a little when thirsty.

## Files you OWN

- `design/art/` (new): the prompts and settings for every drawing, the tool versions, the gate
  results, any touch-up script, and a README saying how to redraw everything
- `web/public/art/` (new): the shipped sprites and backdrops
- `web/src/` the drawing component (the placeholder's replacement, for the mint only; other
  plants keep the placeholder), the Today and Plants pages' styling, the stylesheet's tokens, the
  manifest's colours and icons
- `DESIGN.md` (new) and its sidecar, written from what ships
- `corpus/wiki/design.md` (new), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `server/`, `shared/` (the rules don't change here)
- Any sibling repo, including the tools' own folders

## What to do

1. **The mint, nine drawings.** sprite-gen draws the mint at its three stages (seed, sprout, full)
   in its three moods (content, thirsty, happy), each a short loop, plus a cheer loop per stage.
   The pot and the framing stay the same across all of them, so a stage change reads as growth,
   not a new picture. Run sprite-gen's own gate on each; record the results.
2. **The windowsill.** anidoodle draws the sill and the window behind the plant, in a light and a
   dark version for the two themes. Quiet enough that the plant and the boxes lead.
3. **The icon.** The mint's sprout in its pot as the app icon (192, 512 and maskable), replacing
   brief 01's placeholder.
4. **The look.** With the hallmark skill's new-build flow, design the Today page (sill, boxes,
   week strip, streak, coins) and the Plants page around the art. Take the palette from the art
   and keep it restrained: one accent at most beyond the water colour of a filled box. Keep the
   navigation conventional. Light and dark.
5. **Wire it in.** The drawing component picks the mint's sprite by stage and mood and plays the
   cheer loop; with reduced motion it shows the first frame only. Lazy-load what isn't on screen.
6. **The stop.** Capture Today at 412 x 915 in light and dark (a content morning, a thirsty
   morning, a full day mid-cheer), the Plants page once, and a sheet of the nine drawings. Hold
   the ticket on the board with the question "Is this the look for Orangery's plants? Yes, or
   what to change", with the captures shown to the owner. Change what the owner asks and ask
   again. Don't start brief 05 before a yes.
7. **`design.md` and `DESIGN.md`**: the look as shipped, the palette and why, the tools, how a
   new plant is drawn so brief 05 can repeat it.

## Acceptance

- `npm run check` passes, the contrast check included.
- The owner's yes is quoted in the outcome with its date.
- `design/art/README.md` lets someone redraw every shipped file; every shipped file is listed with
  its bytes. The Today page's art adds no more than 300 KB on a first visit.
- A browser walk at 412 x 915 and 1280 x 800, light and dark, shows the mint in every stage and
  mood (seeded history) and one cheer, with reduced motion once.
- Nothing in the repo comes from Plant Nanny.
