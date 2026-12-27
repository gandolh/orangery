# Task 35: An answer for Today can't drop the evening reminder while it is being shown

**Depends on:** none.

**Builder:** Opus: a race inside the browser that has to be shown first, then one condition.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The evening reminder may get lost when Orangery is open at the moment it comes. The page looks through the
notifications with every answer for Today, and Chromium dropped some that were being shown at that moment in a test.
This brief tries it in the app's own way first, and then lets the page look only when it has a reason to.

`closeReminder` (`web/src/features/reminder/opening.ts:18-29`) asks the browser with `getNotifications` at line 22.
The effect in `web/src/features/today/TodayPage.tsx` that calls it runs for each new `today`, so also on a day that
isn't full, once a minute and after each tap. On such a day it closes only a reminder from an earlier day.

It was measured in the browser alone while briefs 31 and 32 were built: 14 of 240 reminders were gone when the
question came right after a push, and none when it came after the worker had shown it. In the app it was not seen.

## Decisions

All settled. None is open.

- **On a day that isn't full the page looks twice at most:** when it gets its first answer, and when its day changes.
  That is all it needs there, since a reminder from an earlier day can't appear in between.
- **On a full day it looks with every new answer,** as brief 34 decided. A reminder that is lost there is one that
  should go anyway.
- **The day filling up counts as a reason,** so the look comes with the tap that fills it, as today.
- **No message from the worker.** It would make the page wait for a worker that may be an older one.
- **What stays:** a page that opens in the very moment the push comes. That is one look and not one a minute.
- **Stored data isn't touched,** and a person sees no new word.

## Files you OWN

- `web/src/features/today/TodayPage.tsx` (the effect), `web/src/features/reminder/opening.ts`
- `web/src/features/reminder/opening.test.ts`, `web/e2e/reminder.spec.ts`
- `corpus/wiki/reminder.md` ("When Orangery opens"), `corpus/log.md`

## Files you must NOT touch

- The worker's code, `web/vendor/`, `web/src/features/today/sync.ts`, `web/src/features/today/useToday.ts`

## What to do

1. Show it in the real Chromium of `web/e2e/reminder.spec.ts`: a day with three bottles, the page open, and a push
   delivered as that file does it, without waiting for it, while the page gets an answer for Today in the same moment
   (a `focus` event asks for one). 240 rounds. Count the reminders that never appear.
2. If none is lost in 240 rounds and in 240 more with the answer a few milliseconds later, stop. Write the numbers
   into the outcome and the wiki page, and change nothing.
3. If some are lost: the condition, and a unit test that counts the calls of `getNotifications` on a day with three
   bottles over ten minutes. It is one.
4. The same 240 rounds again, with the change. The long run isn't committed; a short one is, if it fails reliably
   without the change.

## Acceptance

- Both numbers of lost reminders, before and after, are in the outcome. After is 0.
- Every test that is in `web/src/features/reminder/opening.test.ts` and `web/e2e/reminder.spec.ts` today passes
  unchanged: a reminder still goes at midnight, the next morning, and within a minute of the day being filled on
  another device.
- `npm run test:e2e` passes, and `npm run check` exits 0.
