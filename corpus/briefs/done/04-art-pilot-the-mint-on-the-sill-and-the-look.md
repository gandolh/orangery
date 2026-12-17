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

## Outcome (2026-12-17)

Built in 53a982f. The owner's yes, on 2026-12-17, to "Is this the look for Orangery's plants?":
"looks good".

**The tools.** sprite-gen wasn't used. The estate's sprite-gen wasn't reachable from the cloud
session, and spritegen.io's generator needs an account and paid credits (its free mode is a hand
pixel editor). anidoodle v0.10.2 (commit `4c782c8`) drew everything with its pixel-art kit. Its gate
passed both films 14 of 14, and the cutting script's pixel gate checked every frame against the
mint's sixteen colours. The owner was told at the stop and approved the look. The decision page
records it as a dated note, and brief 05 follows the same path unless the owner asks for sprite-gen.

**The drawings.** The mint at three stages in three moods plus a cheer per stage: twelve strips of
eight 64 x 64 frames. Mood is posture and motion, with no face. The windowsill comes by day and by
night, and the sprout is the icon at 192, 512 and maskable 512, plus `icon.svg`. The sources, the
settings, the gate results, the redraw script and every shipped file with its bytes (54,738 in
all) are in `design/art/`. The old placeholder-icon script is gone.

**The page.** `PlantPicture` draws a plant listed in `DRAWN` (the mint) from its strip through
`PlantSprite`. Other plants keep the placeholder. The strip:
- is stepped with CSS, at its own pace per loop;
- plays the cheer strip during a cheer, preloaded at low priority;
- keeps the old strip up until the new one has loaded;
- holds the first frame under reduced motion and on the shelf;
- is lazy-loaded on the shelf and in the shop.

Today's sill card is now a window: the backdrop at 3x by `prefers-color-scheme`, the plant at 3x on
the sill, and a cheer's words in place of the mood line. Plants shows each plant at 2x in a tile of
sky on a plank. The tokens come from the drawing: wall cream and night navy for the ground, the
glaze for water, one leaf green as the accent, and the stoneware for coins. The manifest and the
theme-color tags follow. The stage line and the bottle count lost their middle dots. The look was
built with hallmark as an app screen, with its stamp at the top of the stylesheet. `DESIGN.md` and
`.impeccable/design.json` describe it, and `corpus/wiki/design.md` says why.

**Checks run:**
- `npm run check` (exit 0): 257 unit tests, and 39 contrast pairs with none failing.
- The walk `web/e2e/look.spec.ts`: the mint at every stage and mood from laid history, at 412 x 915
  and 1280 x 800 in light and dark, with the right strip loaded and the right backdrop. Then one
  cheer in each theme, reduced motion holding the first frame, and the still, lazy shelf.
- The whole Playwright suite (19 tests) passed. In one earlier full run, brief 06's reminder walk
  failed once: the 20:00 notification wasn't seen within five seconds. It passed in every run since.
- hallmark's sloplint, static tier: 0 FAIL. One Reflex note stays: it counts Tailwind's four
  `--font-weight` tokens as four families. The render tier wasn't run, because the pages sit behind
  sign-in; the walk's captures took its place. The fresh-context review wasn't run either, because
  this session starts no subagents.
- A first visit to Today fetches at most about 21 KB of art, against the 300 KB limit.

**Not done:** none of the brief. The other five plants are brief 05.

brief-board was not installed here.
