# Task 33: A purchase without an answer in time is not called a failure

**Depends on:** 29, which changes the same file.

**Builder:** Sonnet: one condition and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Orangery gives a purchase 15 seconds. When they run out it looks at the shelf, and if the fern isn't there it says
"The fern wasn't bought". But the server may still be at work on the request and do it a moment later. The owner then
has the fern and has read that they don't. This brief makes the page say that it doesn't know.

`change` in `web/src/features/plants/usePlants.ts:72-94` loads the plants after a failure that leaves it open, and
says the failure when the plant isn't there (line 89). The 15 seconds are in `web/src/lib/api.ts:63-64`: the page
drops the request then (line 76), which doesn't call it back from the server. Read in the code by the builder of brief
26, never seen.

**The words are ones the app has for this case:** "Orangery didn't hear back" (`usePlants.ts:91`) with "The fern may
be on the shelf already. Open Plants again in a moment to see." (line 102), and for the sill the sentence at line 113.
The page says them today when the look at the shelf fails too.

## Decisions

All settled. None is open.

- **Show it first.** Step 1 forces it in a test. A builder who can't force it stops, writes why, and repairs nothing
  on a guess.
- **Only when the 15 seconds ran out.** The error then has the limit's own `TimeoutError` as its cause
  (`web/src/lib/api.ts:76` and `:127-129`). After a lost network, a 5xx or an answer that can't be read, a plant that
  isn't there still means "The fern wasn't bought", as brief 26 settled.
- **The page still looks first.** If the plant is there, it worked, as today.
- **No second look by itself.** The page can't know how long to wait, and the sentence says what to do.
- **Nothing is bought a second time by itself,** and the server refuses a plant that is on the shelf.
- **The same for putting a plant on the sill,** which goes through the same function.
- **Stored data stays as it is:** no request is added or sent twice, and the server isn't touched.

## Files you OWN

- `web/src/features/plants/usePlants.ts`, `web/src/features/plants/usePlants.test.tsx`
- `web/src/lib/api.ts` and `web/src/lib/api.test.ts` (a function that says whether the limit ended a request)
- `corpus/`: the log, "A lost answer" in `corpus/wiki/plants.md`, `corpus/wiki/status.md` and
  `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/features/today/`, `web/src/features/plants/PlantsPage.tsx`

## What to do

1. The test first, in the group "whose answer doesn't say how it went" of
   `web/src/features/plants/usePlants.test.tsx`: 15 seconds pass, the look finds nothing, and then the held request
   reaches the server, which does it. Today the page says "The fern wasn't bought" and the fern is on the shelf.
2. The condition.
3. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- The test fails before and passes after, for the purchase and for the sill: the title is "Orangery didn't hear back",
  the sentence is the one for that case, and the focus is on the button that was pressed.
- The tests that are in `web/src/features/plants/usePlants.test.tsx` today pass unchanged, among them "didn't work
  when the network went before the server got it" and "is looked up after 15 seconds without an answer".
- In a browser, on the real server (`npm run test:e2e`): the test holds the purchase for 16 seconds and then lets it
  through. The message says that Orangery didn't hear back, and the fern is on the shelf when Plants is opened again.
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 33)". `ranOutOfTime` in `web/src/lib/api.ts` says whether the page's
own 15 seconds ended a request. When they did and the look finds nothing, `change` in
`web/src/features/plants/usePlants.ts` says "Orangery didn't hear back" with the sentence it already had for a failed look.

- **Six unit tests and the browser test failed on the old code,** where the page said "The fern wasn't bought". Each rule
  was then broken once, and a test failed: a plant that is there still counts as bought, a lost network and a 500 still
  mean that it wasn't, and the page neither looks nor buys a second time by itself.
- **One thing the brief had wrong.** When the time runs out in the middle of an answer, Chromium and Firefox throw an
  `AbortError` of their own, not the limit's `TimeoutError`. `fetchInTime` now throws the limit's reason in both cases, and
  the stand-in for such an answer in `web/src/lib/api.test.ts` fails as the browsers do.
- **In the browser on the real server** (`web/e2e/plants.spec.ts`), the purchase was held while the page's clock ran 16
  seconds. The message was there, the focus was on the button, and the fern was on the shelf when Plants was opened again.
- **`corpus/wiki/status.md` was split:** its days up to 2026-12-22 are in
  [status-to-2026-12-22.md](../../wiki/status-to-2026-12-22.md).
- **A browser test can fail by itself.** In one full run of the browser tests, the reminder test found no notification
  after a push was handed to the worker. The page has no part in that step. The same step passed 25 times of 25 with this
  change and 25 of 25 without it.
