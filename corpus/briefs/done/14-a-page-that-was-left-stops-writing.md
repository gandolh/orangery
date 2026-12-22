# Task 14: A page that was left stops writing

**Depends on:** none.

**Builder:** Sonnet: one early return in two places, and the model's constants.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. TLC found the path and a test replays it on the real code.

## Context

Opening Plants or Account stops Today's sync, and coming back makes a new one over the same `localStorage`. `stop()` in
`web/src/features/today/sync.ts` ends the loop, but not the request on its way. When its answer comes, `sendOne` still
writes the old page's map over what the new page has saved.

**The path** (`DaySync.today-left.cfg`, `DaySync.today-left-lost.cfg`): a tap sets 1 and it is sent. The owner opens
Plants, comes back and sets 2. The answer for the 1 reaches the page they left, which saves an empty map. Only the new
page's memory has the 2 now.

**What it costs:** if the new page closes or is left before it has sent the 2, that bottle is gone and nothing says
so. It takes a slow connection and quick hands, all in one tab.

## Decisions

All settled. None is open.

- **`sendOne` returns right after its `await` when the sync has stopped,** on an answer and on an error. It writes
  nothing and reports nothing.
- **The count stays stored, and the next page sends it again.** Sending a count twice is harmless. A refusal is then
  said by the page the owner is looking at.
- **The request is not aborted.** An abort can't tell whether the server got the count.

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`
- `web/src/features/today/sync.replay.test.ts`: the `.fails` of "leaves the waiting counts alone" and "loses no count
  when the next page closes too"
- `.claude/skills/verify-day-sync/`

## Files you must NOT touch

- `web/src/features/today/useToday.ts`, the server

## What to do

1. Make the change in the code.
2. In `web/src/features/today/sync.replay.test.ts`, take the `.fails` off the tests named below. Change nothing else
   there unless a step here says so.
3. In every `today` config of `.claude/skills/verify-day-sync/`, set `StopIsFinal` to `TRUE`, and follow that skill's
   "When you change the code": `DaySync.today-left.cfg` and `DaySync.today-left-lost.cfg` now hold. Keep the old code
   as a config that breaks `StoppedPageIsSilent`.
4. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- Both replays pass without `.fails`.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 14)", as written. `sendOne` returns when the sync has stopped, on an
answer and on an error. Both replays pass as plain tests. A new test in `sync.test.ts` covers what they don't: a refusal
that reaches a page that was left is said by the next page, not lost.

The model keeps the old code as `late-answer`, which breaks `StoppedPageIsSilent`, and `late-answer-lost`, which breaks
`NoCountIsLost`. The same commit corrects brief 15, whose two paths brief 11 had closed.
