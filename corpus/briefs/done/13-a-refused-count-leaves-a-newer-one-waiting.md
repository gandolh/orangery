# Task 13: A refused count leaves a newer one waiting

**Depends on:** task 11 if it is not built yet (both change `sendOne`; either order works, one at a time).

**Builder:** Sonnet: one condition, its tests and the model's constants.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. TLC found the path and a test replays it on the real code.

## Context

When a count is refused, `sendOne` in `web/src/features/today/sync.ts` deletes what waits for that day
(`delete pending[day]`). It doesn't look whether that is still the count it sent. The path for an accepted count does.

**The path** (`DaySync.today-refused.cfg`): a tap sets 1 and it is sent. A second tap sets 2 while the 1 is on its way.
The answer for the 1 is cut off, so the page can't read it. The page deletes the 2.

**What it costs:** the last tap is gone. The page says "A bottle wasn't saved" once and goes back to an older count. It
happens on a weak signal, or today during a server restart (task 11 takes the restart away). Task 16 makes refusals more
common, so it needs this one first.

## Decisions

All settled. None is open.

- **The refused path makes the same check as the accepted one.** It drops the count only when `pending[day]` is still
  the count that was sent.
- **When a newer count waits, nothing is said.** That count goes next and gets its own answer.
- **The page still asks for Today again** (`refreshWanted = true`) in both cases.

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`
- `web/src/features/today/sync.replay.test.ts`: the `.fails` of "is still sent"
- `.claude/skills/verify-day-sync/`

## Files you must NOT touch

- The server, `web/src/lib/api.ts`

## What to do

1. Make the change in the code.
2. In `web/src/features/today/sync.replay.test.ts`, take the `.fails` off the tests named below. Change nothing else
   there unless a step here says so.
3. In every `today` config of `.claude/skills/verify-day-sync/`, set `RefusalKeepsNewer` to `TRUE`, and follow that
   skill's "When you change the code": `DaySync.today-refused.cfg` now `holds`. Keep the old code as a config that
   breaks `NoCountIsLost`.
4. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- "is still sent" passes without `.fails`. A new test in `sync.test.ts` shows that no refusal is said while a newer
  count waits.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 13)". Brief 11, built just before, had already closed the path this
brief describes: a cut-off answer is no longer a refusal. What was left, and is now fixed, is the same loss after a
refusal the server means (a 4xx). A new test in `sync.test.ts` shows it.

"is still sent" lost its `.fails` with brief 11, and `DaySync.today-refused.cfg` held from then. The old code stays as
`DaySync.unread-refused.cfg` and `DaySync.half-devices.cfg`, which break `NoCountIsLost`.
