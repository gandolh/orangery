# Task 36: A streak or a new stage cheers once, also when an earlier count is sent again

**Depends on:** none.

**Builder:** Opus: the order of three answers in the day sync, which has a checked model.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The short animation for a streak or for a plant's new stage can play twice for one event. It takes a server that
stores a count and then fails, and another day's fourth bottle in between. The counts are right either way.

The path, read in the code and not run:

1. Yesterday's fourth bottle is sent. The server stores it and answers 500 `internal`. `sendOne`
   (`web/src/features/today/sync.ts:246-281`) keeps the answer from before in the tap (`tap.before ??= before`) and
   sets the count aside.
2. Today's fourth bottle goes up. The server's answer has the cheer for a streak of seven days, and it plays.
3. Yesterday's count is sent again. The server says that nothing changed, so the page works the cheer out itself:
   `missedCheer(tap.before, …)` (`web/src/features/today/model.ts:75-78`) compares the answer from before step 1 with
   today's, finds the same streak of seven, and it plays again. A new stage of the plant goes the same way
   (`cheerFor`, `shared/src/garden.ts`).

## Decisions

All settled. None is open.

- **A tap that keeps the answer from before also keeps the cheers played since.** A missed cheer that equals one of
  them (the same streak, or the same plant and stage) becomes the fourth bottle's cheer. That is what would have
  played for this count if the server hadn't failed.
- **It sits in `web/src/features/today/lostCheers.ts`,** which has the taps already. `sync.ts` has 396 lines, and the
  structure check warns at 400.
- **The server's own cheers are never held back.** Only one that the page works out itself is compared.
- **A cheer that another tab played isn't known here.** That stays as it is.
- **Stored data stays as it is:** what a tap keeps lives on the page and is gone with it. Nothing new is written
  anywhere.

## Files you OWN

- `web/src/features/today/lostCheers.ts`, `web/src/features/today/sync.ts` (its two calls)
- `web/src/features/today/sync.replay.test.ts`
- `.claude/skills/verify-day-sync/model.json`, written by the script that the skill names
- `corpus/wiki/plants.md` ("A cheer whose answer was lost"), `corpus/log.md`

## Files you must NOT touch

- `shared/src/garden.ts`, `server/`, `web/src/features/today/model.ts`

## What to do

1. The path above as a test in the group "the cheer for a count whose answer was lost" of
   `web/src/features/today/sync.replay.test.ts`, which has a server that fails inside and six full days. Once with the
   streak, once with a new stage. See each cheer twice. If that can't be made to happen, stop and write why.
2. The change.
3. The model has no cheers. Run it all the same, because `sync.ts` changed, then record it, as the skill's "When you
   change the code" says: `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, the replay test, then
   the same script with `sync`.

## Acceptance

- In both tests the big cheer plays once and the other count gets the fourth bottle's.
- Every test in `web/src/features/today/sync.replay.test.ts` and `web/src/features/today/sync.test.ts` that is there
  today passes unchanged.
- On a throwaway database with invented counts, the rows after the path are the same on the old and the new page.
- `check-models.mjs run verify-day-sync` gives every recorded result.
- `npm run check` exits 0.
