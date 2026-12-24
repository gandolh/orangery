# Task 26: Orangery looks before it says that something failed

**Depends on:** none.

**Builder:** Opus: both parts are about an answer that was lost, and one is in the day sync, which a checked model covers.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from a review of the tasks built the day before. Line numbers are from that day.

## Context

You buy the fern on a train, and the answer gets lost. Orangery looks at your shelf, finds the fern there and shows it as
bought. You tap the fourth bottle, the answer gets lost too, and when Orangery has sent it again the plant cheers.

Today a request that ends without an answer counts as a failure. For a purchase the page says "The fern wasn't bought"
and then loads the shelf, where the fern may be (`web/src/features/plants/usePlants.ts:48-52`). For the fourth bottle
the server makes the cheer only for the write that filled the day (`server/src/features/days/today.ts:67-72`), so the
same count sent a second time gets none.

## Decisions

All settled. None is open.

**A purchase, and putting a plant on the sill:**

- **When the answer leaves it open, the page asks for the plants before it says anything.** It is open when the server
  wasn't reached or was too slow, when it answered with a status of 500 or more, and when the page can't read a good
  answer. That is the rule `isRetryable` has for a count (`web/src/features/today/sync.ts:144`), without the 429, which
  says that nothing was done.
- **If the plant is on the shelf, or on the sill, it worked,** and the page goes on as after a purchase: the offer to put
  the plant on the sill, the focus, the sentence for a screen reader.
- **If it isn't, the page says what it says today:** "The fern wasn't bought" and why.
- **If the plants can't be loaded either, it says that it doesn't know,** with the words below.
- **An answer that is clear stays as it is:** not enough coins, or on the shelf already.
- **Nothing is bought a second time by itself.** The owner decides that, and the server refuses a plant that is on the
  shelf.

**The cheer:**

- **The page works out the cheer itself when it sends a count again** and the answer has none. It has the last answer from
  before the tap (`state.answer` in `sync.ts`), and `cheerFor` is in the shared folder
  (`shared/src/garden.ts:108`). The server would have to remember what a write changed.
- **Only for a count it sent before without hearing back.** The first time, the server's word counts, also when it is
  "none".
- **If another device filled the day in between, this one cheers too.** It is the owner's own fourth tap here.
- **After a reload in between there is no cheer.** The page then has no answer from before the tap.

## The words, letter for letter

The message when nobody knows, with the fern as the example:

- title: "Orangery didn't hear back"
- after a purchase: "The fern may be on the shelf already. Open Plants again in a moment to see."
- after putting it on the sill: "The fern may be on the sill already. Open Plants again in a moment to see."

## Files you OWN

- `web/src/features/plants/usePlants.ts`, `web/src/features/plants/usePlants.test.tsx` (new)
- `web/src/features/today/sync.ts`, `web/src/features/today/model.ts`, `web/src/features/today/sync.replay.test.ts`,
  `web/src/features/today/model.test.ts`
- `web/e2e/plants.spec.ts`, `web/e2e/today.spec.ts`
- `.claude/skills/verify-day-sync/model.json` (by `sync` only), `corpus/`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/features/plants/PlantsPage.tsx`, `web/src/lib/api.ts`,
  `web/src/features/today/useToday.ts`

## What to do

1. `change` in `usePlants.ts` gets a second question: how to see in the list of plants that it worked. Load the list with
   its own request and put it on the page before the answer goes back to the caller.
2. In `sync.ts` remember the count that got no answer (its day and `setAt`), take the answer from before the write
   before the new one replaces it, and hand `onWritten` the result with the cheer in it. The rule itself goes into
   `model.ts` as a function of the two answers and the day.
3. The order of the sync's steps doesn't change. Run
   `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, and then the same command with `sync`.
4. Add a line to "Coins" and one to "Moods" in `corpus/wiki/garden-rules.md`.

## Acceptance

- Tests for the purchase: an answer lost after the server did it gives the offer and no message; lost before the server
  got it gives "The fern wasn't bought"; both requests lost give the new words; "not enough coins" makes no second
  look. The same first three for the sill.
- Tests for the cheer in `sync.replay.test.ts`, on the server there that can cut an answer off: the fourth bottle, sent
  again after its answer was cut off, gives one cheer. So does the one that finishes seven days in a row, as a streak.
  The third bottle gives none, and a fourth bottle whose first answer said "no cheer" gives none.
- In a browser, on the real server (`npm run test:e2e`): the test lets the purchase through to the server and drops the
  answer, and the fern is on the shelf with the offer. The same for the fourth bottle, and the sill's line reads "All
  four bottles. The mint is happy." after the second try.
- `check-models.mjs run verify-day-sync` gives every config its recorded result, and the tests in `sync.test.ts` and
  `useToday.test.tsx` pass unchanged.
- `npm run check` exits 0. Deploy step: `orangery deploy`, web only, the owner's.

## Outcome

Built on 2026-12-24 in the commit ending in "(brief 26)". `usePlants.test.tsx` holds each request until the test says what
becomes of it, and so does the server in `sync.replay.test.ts`, which now gives cheers as the real one does. Both browser
tests failed on the code from before, and each rule was broken once and a test failed.

- **The answer from before the write is taken when the count is first sent without hearing back,** and only for a count
  tapped on that page. A page opened anew can have an answer from before the tap too (the kept one), and it gives no cheer.
- **After a 429 the server's word counts,** for the cheer as for a purchase: nothing was done.
- **After a clear refusal the page still loads the list anew,** as before, but only once the message is there.
- **With two tabs open** the other one may send the lost count again first. The page that lost the answer then finds
  nothing left to send, and no plant cheers.
- **A request that ends after 15 seconds and still reaches the server later** would be done after the page has looked. The
  page then says that the fern wasn't bought, and shows it on the next look.
- The order of the sync's steps is the same; the checked model gave every config its recorded result.
