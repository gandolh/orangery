# Task 32: The plant cheers when another tab has sent the lost count

**Depends on:** 31, which changes the same functions.

**Builder:** Opus: a race between two tabs in the day sync, which a checked model covers.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

You tap the fourth bottle and the answer gets lost. Orangery sends the bottle again and the plant cheers. With a
second tab open, that tab may send it first. The page you tapped on then finds nothing left to send, and no plant
cheers. This brief gives that page its cheer.

The page works out a missed cheer only for a count it sends again itself (`sendOne`,
`web/src/features/today/sync.ts:276-281`), from the answer it kept when the first try got lost (`tapped`,
`sync.ts:175-179`). When the other tab has taken the count off, the page only asks for Today (`fetchOne`,
`sync.ts:302-309`), and nothing looks at the kept answer there. Read in the code by the builder of brief 26, never
seen.

## Decisions

All settled. None is open.

- **Show it first.** Step 1 forces it in a test. A builder who can't force it stops, writes why, and repairs nothing
  on a guess.
- **The answer to the question for Today is looked at too.** The page cheers when it has a kept answer for a count
  tapped on it, that count no longer waits, and the answer's count for that day was set no later than the tap. The
  server caps a set time at its own clock (`server/src/features/days/today.ts:63`), so it may store an earlier one. A
  later one is another count, and there is no cheer.
- **The cheer is `missedCheer` as it is** (`web/src/features/today/model.ts:75-78`), handed over with `onWritten`, so
  the page plays it as it plays every cheer.
- **Once for each count.** The kept answer goes as soon as the count is settled, whichever request settled it. It
  stays in `tapped` today, and the question for Today is asked every minute.
- **What brief 26 settled stays:** after a 429 the server's word counts, and a page that was opened anew gives no
  cheer.
- **The other tab may cheer as well,** when the count reached the server through it for the first time. It does today.
- **The order of the sync's steps doesn't change,** and no request is added.
- **Stored data stays as it is:** the kept answer is in the page's memory, and what waits is neither read nor written
  differently.

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.replay.test.ts`, `web/e2e/today.spec.ts`
- `.claude/skills/verify-day-sync/model.json` (by `sync` only)
- `corpus/`: the log, "A cheer whose answer was lost" in `corpus/wiki/plants.md`, the last sentence of "Moods" in
  `corpus/wiki/garden-rules.md`, `corpus/wiki/status.md` and `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/features/today/model.ts`, `web/src/features/today/useToday.ts`,
  `web/src/features/today/Sill.tsx`

## What to do

1. The test first, in the group "the cheer for a count whose answer was lost" of
   `web/src/features/today/sync.replay.test.ts`, with two pages on one store: the first taps the fourth bottle, the
   server takes it, the answer is lost. The second page sends the count and is answered. The first asks for Today.
   Today nobody cheers. Then the same with a first try that never reached the server.
2. The rule, and the kept answer dropped once it has served.
3. Tests for no cheer: the third bottle, and a fourth that the second tab has taken back meanwhile.
4. Run `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, and then the same command with `sync`.
5. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- The tests of step 1 fail before and pass after, with one cheer on the first page. Three more questions for Today
  bring no second one.
- The tests that are in `web/src/features/today/sync.replay.test.ts`, `web/src/features/today/sync.test.ts` and
  `web/src/features/today/useToday.test.tsx` today pass unchanged.
- `check-models.mjs run verify-day-sync` gives every config its recorded result.
- In a browser, on the real server (`npm run test:e2e`), with two tabs: the first one's answer to the fourth bottle is
  lost and its next tries are held back, and the second tab sends the bottle. The line under the first tab's sill
  reads "All four bottles. The mint is happy."
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 32)". With each answer for Today the page looks at the counts tapped on
it that no longer wait (`cheersSentElsewhere` in `web/src/features/today/lostCheers.ts`), and hands a missed cheer over
with `onWritten`. A count the server has answered leaves `tapped`, whichever request settled it.

- **The fault was forced first.** With two pages on one store, four tests failed on the old code: the count taken at the
  first try, the count that never arrived, a server whose clock is behind, and an answer older than the other tab's count.
  The browser test with two tabs fails on the old code too.
- **Each rule was then broken once,** and a test in `sync.replay.test.ts` failed: the kept answer serves once, a later set
  time or a newer count that waits is another count, an earlier stored time is still this one, a count that waits is left
  for the next answer, and a 429 is no lost answer.
- **One rule the brief doesn't name.** A count that still waited when the page asked for Today isn't judged by that answer,
  which may be older than the other tab's try. Since brief 31 a page can ask with a count set aside, so this can happen,
  and the cheer would be lost for good. It comes with the next answer.
- **A newer count of that day that still waits means no cheer,** for the boxes on the page already show that one.
- **No cheer** for a third bottle, a fourth that the other tab took back, or a day another device filled with a later count.
- **One file more than the brief lists,** `lostCheers.ts`: `sync.ts` would have passed the 400 lines that
  `check-structure` warns about.
- **The model didn't change:** it doesn't speak of cheers. Its run gives every config the recorded result.

**Not tried:** a phone, two real windows side by side, the image build.
