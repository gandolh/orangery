# Task 03: Coins, the seed shop and plants that grow, with placeholder drawings

**Builder:** Opus: the coins and growth are derived from history, and late writes must reprice
them correctly.

**Before you start:** run `brief-board guide`.

**Depends on:** 02.

## Context

The cute part, without its art yet. Read [garden-rules.md](../../wiki/garden-rules.md) whole and
[glossary.md](../../wiki/glossary.md): every rule here comes from there, and the owner settled most
of them. The drawings are plain placeholders in this brief; briefs 04 and 05 replace them with
the real art without changing anything else, so keep the code that picks a drawing (plant, stage,
mood) separate from the drawing itself.

The owner prefers conventional navigation: a bottom tab bar on the phone and a top bar on wide
screens, with Today, Plants and Account.

## Files you OWN

- `shared/src/` (the six plants and their prices, stages, moods, the cheer kinds; the derivations
  if both sides need them)
- `server/src/` new feature folders for plants and coins, their migration and tests; the days
  feature only where a full day credits the plant on the sill
- `web/src/` the sill on the Today page, the Plants page (shelf and seed shop), the tab bar, the
  placeholder drawings, their tests
- `web/e2e/`
- `corpus/wiki/plants.md` (new), `corpus/wiki/tracker.md`, `corpus/wiki/architecture.md`,
  `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `server/vendor/`, `web/vendor/`, `vendor/house-style/`

## What to do

1. **Storage.** Owned plants (the plant, when it was bought or given), purchases (plant, price,
   when), which plant is on the sill, and on each day the plant it was credited to. The account's
   first day gives it the mint, on the sill.
2. **Derive, don't store, the numbers.** Coins earned, the balance, each plant's count of full
   days, its stage and the mood are worked out from the days and the purchases on every read.
   That way a late write to yesterday (brief 02's window) reprices today's coins and nothing
   drifts. Only the credit is stored: when a day becomes full it records the plant on the sill at
   that moment; when it stops being full the credit is cleared.
3. **The API**, behind the guard: the Today answer grows the sill (plant, stage, mood), the
   balance and the streak's next pay; a write that makes a cheer returns which one (fourth bottle,
   new stage, streak milestone). `GET /api/plants` lists the six with owned, price, stage and full
   days. `POST /api/plants` buys one: refused if owned or the balance is short. `PUT /api/sill`
   puts an owned plant on the sill.
4. **The Today page.** The sill above the boxes: the plant on the sill at its stage and mood, its
   name, and the coins as a small count that links to the Plants page. A cheer plays a short
   animation and announces itself to screen readers; it respects reduced motion.
5. **The Plants page.** The shelf (owned plants, each at its stage, one marked as on the sill, a
   tap to put another there) and the seed shop (the plants not owned, with prices; a buy confirms
   inline, then offers to put the seed on the sill). A short line says how coins are earned.
6. **Placeholder drawings.** One small SVG component that draws a pot and a plant shape by stage
   and tints or tilts it by mood, labelled with the plant's name. Plain on purpose: the art
   briefs replace it.
7. **`plants.md`**: the storage, what is derived and why, the credit rule, the routes, the cheer
   kinds, where the drawing is picked.

## Acceptance

- `npm run check` passes. Unit tests cover: pay by streak day (1, 2, 10, 11) and a broken streak
  starting at 1; undoing the fourth bottle takes back the coins and the credit; a late write to
  yesterday reprices today; growth only for the plant credited, stages at 3 and 10 full days; a
  missed day leaves the stage and makes the mood thirsty; the first day is content, not thirsty;
  a purchase refused when short or owned; a balance below zero after an undo, with the shop
  waiting.
- A browser walk at 412 x 915 against a scratch database with seeded history (a 12-day streak):
  the coins, a purchase, a switch of the sill, a cheer on the fourth bottle; then a seeded missed
  day shows the thirsty mood. Desktop at 1280 x 800 once.
- No drawing, name or text in the repo is taken from Plant Nanny.

## Outcome (2026-12-16)

Built in f3a7c69. Migration 2 stores the owned plants (a trigger gives each new owner the mint, on
the sill), the purchases, the plant on the sill and each full day's credit; coins, each plant's
full days, its stage, the mood and the next pay are derived on every read from rules in
`shared/src/garden.ts`. The Today answer carries the garden and a write answers with its cheer
(fourth bottle, new stage, streak). `GET /api/plants`, `POST /api/plants` (refused with
`already_owned` or `not_enough_coins`) and `PUT /api/sill` (`not_owned`). On the web: the sill card
with the coins linking to Plants and a cheer that wobbles the plant (not with reduced motion) and
announces itself; the Plants page with the shelf and the seed shop, whose purchase confirms in the
row and then offers the sill; a tab bar on the phone and the top bar from 768 px; one placeholder
SVG picked through `PlantPicture`. The purchase button carries `data-agent-confirm`; the agent
policy allows the shop, the sill and Cancel. Details: `corpus/wiki/plants.md`.

**Tests:** 183 in 21 files (server 110, shared 29, web 44) and 10 Playwright. The brief's list is
covered: pay at streak days 1, 2, 10 and 11 and a broken streak at 1; undoing the fourth bottle takes
back the coins and the credit; a late write to yesterday reprices today; growth only for the
credited plant, stages at 3 and 10; a missed day keeps the stage and makes the mood thirsty; the
first day content; purchases refused when short or owned; a balance below zero after an undo, with
the shop waiting.

**Checks run:** `npm run check` (exit 0). The walk at 412 x 915 against a scratch database, as
`web/e2e/plants.spec.ts`, with history laid through a test-only route (`PUT /testing/history`): a
12-day streak shows 75 coins; four taps cheer "All four bottles. The mint is happy." and make 85;
the fern bought for 25 leaves 60, goes on the sill, and Today shows it as a seed; a seeded missed
day shows the mint thirsty. Desktop at 1280 x 800 once. The screenshots stayed out of git.

**Not done:** none of the brief. The cheer is a placeholder wobble until the art brings its loops.
brief-board was not installed here.
