# Task 30: A page that can't read the server's answers says to reload it

**Depends on:** 29, which changes the same files.

**Builder:** Sonnet: one more field in the sync's state and a sentence the app has already.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A page that stays open over a deploy can get answers it doesn't understand. The server has the bottle, but the page
says "Saved on this device, waiting to sync." and sends it again every 30 seconds for as long as it is open. Waiting
doesn't help there, and reloading does. This brief makes the page say so.

`apiRequest` throws the code `bad_response` when the schema refuses an answer (`web/src/lib/api.ts:110-118`). For the
sync that is a passing failure (`isRetryable`, `web/src/features/today/sync.ts:147-150`), so `sendOne` keeps the count
and goes on as without a network (`sync.ts:285-290`), and `web/src/features/today/TodayPage.tsx:47-54` shows the
waiting line. Read in the code, not run. No deploy so far has caused it, because the answers have stayed readable for
older pages. It helps from the first deploy after the one that brings it.

**The sentence is one the app has for this case:** "Orangery sent an answer this page doesn't understand. Reload it."
(`web/src/lib/api.ts:116`). Today shows it already when its first answer can't be read (`TodayPage.tsx:83-87`).

## Decisions

All settled. None is open.

- **At once, not after a number of tries.** A page can't learn to read an answer, so the second try says nothing new.
- **Only for an answer that came whole:** a 2xx whose body is JSON and doesn't fit the schema. `apiRequest` gives that
  case a code of its own, with the same message, and the shared rule about failed requests counts it as it counts
  `bad_response` today. A body that isn't JSON (a hotel's sign-in page, an answer cut short) keeps `bad_response` and
  the waiting line, because it passes.
- **The sync's state carries the error, as `loadError` does,** and the page shows its message. `waiting` keeps its
  meaning and stays true.
- **The sentence takes the place of the waiting line,** in the same place, with the same icon and look, and only while
  a count waits. A page with nothing waiting says nothing, as today.
- **The last failure decides.** When the next try finds no network, the line is the waiting line again. An answer the
  page can read takes both away.
- **The count stays on the device and is sent again every 30 seconds, as today.** Rejected: dropping it, as before
  brief
  11. The page can't know what the server did, and the page that is loaded next sends the count again and reads the
      answer.
- **Stored data stays as it is:** what waits in `localStorage` is neither rewritten nor removed.

## Files you OWN

- `web/src/lib/api.ts`, `web/src/lib/api.test.ts`
- `web/src/features/today/sync.ts`, `web/src/features/today/useToday.ts`, `web/src/features/today/TodayPage.tsx`
- `web/src/features/today/sync.test.ts`, `web/src/features/today/useToday.test.tsx`, `web/e2e/today.spec.ts`
- `.claude/skills/verify-day-sync/model.json` (by `sync` only)
- `corpus/`: the log, step 3 of "The sync and the offline queue" in `corpus/wiki/tracker.md`, `corpus/wiki/status.md`
  and `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/features/plants/`, `web/src/features/auth/`

## What to do

1. The tests first, in `web/src/features/today/sync.test.ts` with `answeredWith`: a write answered 200 with JSON that
   lacks a field, the same as a page of HTML, and a body cut off. The first sets the new field, the other two don't,
   and all three keep the count.
2. The code in `apiRequest`, the field, and the line on the page.
3. The order of the sync's steps doesn't change. Run `node vendor/house-style/bin/check-models.mjs run
   verify-day-sync`, and then the same command with `sync`.
4. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- After a write whose answer doesn't fit, the page shows the sentence and not the waiting line, and the count is still
  in `localStorage` with the same set time.
- After an answer that isn't JSON, a cut-off one, a 502 and no network, the page shows the waiting line, as today.
- In a browser, on the real server (`npm run test:e2e`): the test lets the write through and gives the page an answer
  without `today`. The sentence is there. Then the test steps aside and the page is reloaded: the server has the
  bottle, the box is filled and neither line is there.
- A picture of the line at 390x844 in light and in dark, which you look at: the sentence is whole and inside the card.
- The tests that are in `web/src/features/today/sync.test.ts`, `web/src/features/today/sync.replay.test.ts`,
  `web/src/features/auth/AuthGate.test.tsx`, `web/e2e/today.spec.ts` and `web/e2e/offline.spec.ts` today pass
  unchanged.
- `check-models.mjs run verify-day-sync` gives every config its recorded result.
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 30)". `apiRequest` throws `unknown_answer` for a 2xx whose body is
JSON and doesn't fit; `bad_response` stays for a body that isn't JSON. The sync's state has `unreadable`, the last failure
when it was such an answer, and Today shows its message where the waiting line stands. What waits in `localStorage` is
neither rewritten nor removed.

- **Six unit tests and the browser test failed on the old code.** Each rule was then broken once, and a test failed: only
  for an answer that came whole, only while a count waits, the last failure decides, a readable answer takes both away,
  and the count stays.
- **An unreadable answer to the question for Today counts too.** A bottle tapped while that is the last failure shows the
  sentence at once.
- **The page's test stands behind the real sign-in gate,** since the Today feature may not reach into the auth feature.
- **In the browser on the real server** (`web/e2e/today.spec.ts`), the page said it after a write whose answer had no
  `today`, and a reload had the bottle and neither line.
- **At 390 x 844, light and dark,** the sentence takes two lines and is whole inside the card.
- **The model's 33 configs** gave their recorded results; no step of the sync changed.
