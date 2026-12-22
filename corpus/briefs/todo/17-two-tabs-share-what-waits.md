# Task 17: Two tabs share what waits

**Depends on:** tasks 14 and 16. Without 16 an old request can still win on the server (`DaySync.half-tabs-order.cfg`).

**Builder:** Opus: it changes where the sync keeps its state.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. TLC found the paths and tests replay them on the real code.

## Context

Each page reads `localStorage` once, when it opens (`createDaySync` in `web/src/features/today/sync.ts`). After that it
keeps the map in memory and writes all of it back on every change. A second tab does the same with its own copy.

**The paths:**

- `DaySync.today-tabs.cfg`: the first tab sends 1. A second tab opens, reads the 1 and sends it too. The first tab
  sets 2 and is closed. The second tab gets its answer and saves its empty map over the 2.
- `DaySync.today-tabs-order.cfg`: a tab that was asleep wakes with a 1 it had set without a network. Another tab has
  sent that 1 and then a 2. The first tab sends its 1 again, and the server has 1.

**What it costs:** a bottle is gone without a message. It takes Orangery open twice in one browser, as in a Chrome tab
beside the installed app.

## Decisions

All settled. None is open.

- **`localStorage` is the one copy.** A page reads it before it sends, and before each change. It changes only the day
  it means to, and only if the entry is still the one it knows (`setAt`, from task 16).
- **A `storage` event for the key calls `refresh()`,** so the other tab shows the same boxes and asks for Today once the
  count is sent. Both tabs may send the same count, which is harmless.
- **No lock.** Two tabs would have to be tapped within the same millisecond.
- **One case stays** (`DaySync.left-over.cfg`): both tabs send a count, one can't read its answer, the other gets
  through. The first shows the old number until it is shown again. Nothing is lost.

## Files you OWN

- `web/src/features/today/sync.ts`, `useToday.ts`, `sync.test.ts`
- `web/src/features/today/sync.replay.test.ts`: the `.fails` of "keeps a closed tab's count"
- `.claude/skills/verify-day-sync/`, `corpus/wiki/tracker.md`

## Files you must NOT touch

- The server, the key's name

## What to do

1. Make the change in the code.
2. In `web/src/features/today/sync.replay.test.ts`, take the `.fails` off the tests named below. Change nothing else
   there unless a step here says so.
3. In every `today` config of `.claude/skills/verify-day-sync/`, set `ReadsStoreFirst` to `TRUE`, and follow that
   skill's "When you change the code": `DaySync.today-tabs.cfg` now holds. Keep the old code as a config that breaks
   `NoCountIsLost`.
4. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- The replay passes without `.fails`. A new test shows a second page over the same store drawing the first one's tap.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.
