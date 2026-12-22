# Task 15: A page that could not read Today asks again

**Depends on:** task 11 (it changes the same lines of `fetchOne`).

**Builder:** Sonnet: one condition, its tests and the model's constants.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. TLC found both paths and tests replay them on the real code.

## Context

`fetchOne` in `web/src/features/today/sync.ts` sets the 30-second timer only when there was no network. After any
other failure the loop ends, and only a tap, the `online` event, midnight or showing the page again starts it. Task 11
adds the answers with status 500 and up. An answer that is cut off on its way (status 200, code `bad_response`) stays
as it is.

**The paths:**

- `DaySync.today-unsent.cfg`: the page asks for Today, and a tap sets 1 meanwhile. The answer can't be read. The 1 waits
  in `localStorage`, the page doesn't say so, and nothing sends it.
- `DaySync.today-old-count.cfg`: the server takes a 1, but its answer is cut off, so the page says "A bottle wasn't
  saved" and asks for Today. That answer is cut off too. The page keeps showing 0, and the server has 1.

**What it costs:** no bottle is lost for good. The count goes up late, so the laptop and the 20:00 reminder may miss it,
or the boxes are wrong until the page is shown again.

## Decisions

All settled. None is open.

- **Every failed `GET` is tried again after 30 seconds,** as one without a network is, except `signed_out`. The page
  then also says "Saved on this device, waiting to sync." when a count waits.
- **`loadError` stays:** a first load that fails still shows its message and "Try again".

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`
- `web/src/features/today/sync.replay.test.ts`: the `.fails` of "sends that count without another tap" and "shows the
  server's count in the end"
- `.claude/skills/verify-day-sync/`

## Files you must NOT touch

- `web/src/lib/api.ts`, the server

## What to do

1. Make the change in the code.
2. In `web/src/features/today/sync.replay.test.ts`, take the `.fails` off the tests named below. Change nothing else
   there unless a step here says so.
3. In every `today` config of `.claude/skills/verify-day-sync/`, set `AsksAgain` to `TRUE`, and follow that skill's
   "When you change the code": `DaySync.today-unsent.cfg` and `DaySync.today-old-count.cfg` now hold. Keep the old
   code as a config that breaks `WhatWaitsIsSent`.
4. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- Both replays pass without `.fails`. A `signed_out` answer still sets no timer.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.
