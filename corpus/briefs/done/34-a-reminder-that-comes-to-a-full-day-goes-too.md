# Task 34: A reminder that comes to a full day goes too

**Depends on:** none.

**Builder:** Sonnet: when one effect runs, and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The evening reminder leaves the notifications when the day is full. But when it comes while Today already shows a full
day, it stays there. That needs a fourth bottle tapped without a signal just before 20:00: the server doesn't know of
it and sends "1 bottle left today". This brief makes that reminder go as well.

Today looks for the reminder when the page opens and when the day or "full" changes
(`web/src/features/today/TodayPage.tsx:69-73`). A reminder that comes later on a full day changes neither. Seen in the
code by the builder of brief 25, not tried.

## Decisions

All settled. None is open.

- **Show it first.** Step 1 forces it in a test. A builder who can't force it stops, writes why, and repairs nothing
  on a guess.
- **Today looks each time the sync has something new,** which gives the page a new `today`. An open page asks every
  minute and a page that comes back to the front asks at once, with or without a network. So the reminder goes within
  a minute, or as soon as Orangery is in front.
- **What brief 25 settled stays:** the reminder goes when the day is full, with the taps that wait counted in, or when
  it is from an earlier day. On a short day it stays. The test push stays until it is pressed. Nothing is said.
- **Not by a message from the worker.** It doesn't know the counts, and a page that isn't open couldn't answer it.
- **No request is added:** the look asks the browser, not the server.
- **Stored data stays as it is:** nothing is stored by this.

## Files you OWN

- `web/src/features/today/TodayPage.tsx` (the effect), `web/src/features/reminder/opening.test.ts`
- `corpus/`: the log, "Today takes the reminder away" in `corpus/wiki/reminder.md`, `corpus/wiki/status.md` and
  `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `web/public/sw.js`, `web/src/features/reminder/opening.ts`, `web/src/features/today/useToday.ts`,
  `web/src/features/today/sync.ts` (a checked model covers the last two), `server/`

## What to do

1. The test first, in the group "the reminder among the notifications" of `web/src/features/reminder/opening.test.ts`:
   without a network two taps fill the day, then the reminder comes. A minute later it is still there today. Then the
   same with the server there, and with a page that was hidden and is shown.
2. The effect.
3. A test that a reminder which comes to a day with three bottles is still there ten minutes later.
4. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- The three tests of step 1 fail before and pass after, and the one of step 3 passes.
- The tests that are in `web/src/features/reminder/opening.test.ts` today pass unchanged.
- In `web/e2e/reminder.spec.ts` the test "the reminder of 20:00 is gone once two taps fill the day" passes unchanged,
  in the real browser with the real worker (`npm run test:e2e`).
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 34)". The effect in `web/src/features/today/TodayPage.tsx` runs with
every new `today` the sync gives the page, where it ran only when the day or "full" changed.

- **Three tests failed on the old code:** a reminder that comes to a day filled without a network, to one filled with the
  server there, and to a hidden page that is shown later. The fourth, a day with three bottles where the reminder is
  still there ten minutes later, passed before and after.
- **Each rule was then broken once,** and a test failed: it looks with every answer, a short day keeps the reminder, and a
  reminder from an earlier day goes on a short day too.
- **In the real browser with the real worker,** "the reminder of 20:00 is gone once two taps fill the day" passes
  unchanged. A reminder that comes to a day filled without a network was tried there once by hand: the sync's next try,
  which failed as the first had, took it away. On the old code the same failed try left it.
