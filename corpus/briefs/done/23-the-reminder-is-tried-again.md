# Task 23: The reminder is tried again when the push service fails

**Depends on:** task 12, which vendors a newer push library on the server.

**Builder:** Sonnet: a short list of times and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

The evening reminder gets one try. If the push service is busy or the server's connection is down in that minute,
there is no reminder that evening.

`evening.ts:54-58` claims the day and then sends. `push/service.ts:36-39` only logs a failure. With a push service
that answers 429, 503 or not at all at 20:00 and is well again from 20:01, there was one attempt each time and nothing
more until midnight.

The claim is right: it makes sure that a restart never sends twice. The wiki page `reminder.md` describes the single
try as it was built. Task 6 didn't ask for it. The rule in `garden-rules.md`, one push an evening, stays.

## Decisions

All settled. None is open.

- **A device whose push failed for a passing reason is tried again** after 1, 5, 15, 30 and 60 minutes, as long as it
  is before midnight and the day is still short. Passing reasons are no answer, 429 and a status of 500 and up.
- **Any other failure isn't tried again.** A 404 or 410 still deletes the subscription.
- **Only the failed device gets the new try.** A second device that got its push stays quiet.
- **The text and the lifetime are worked out again each time,** so a bottle drunk at 20:03 shows in the number.
- **The list lives in memory.** A restart after a failure loses that evening's reminder, as a crash between the claim
  and the send does today.
- **A push that did arrive but whose answer was lost may come twice.** Both have the same tag, so the second replaces
  the first.

## Files you OWN

- `server/src/features/reminder/`, `server/src/features/push/service.ts` and its tests, `corpus/wiki/reminder.md`,
  `corpus/wiki/garden-rules.md` ("The evening reminder")

## Files you must NOT touch

- `server/vendor/push/`, the routes, the subscriptions' table, the claims' table

## What to do

1. Let the push service answer which devices failed for a passing reason, and let it send to one device.
2. Keep the waiting devices and their next time in the evening reminder, and drop them at midnight.
3. Correct the comment above `createEveningReminder` and the wiki page.

## Acceptance

- Tests: 429, 503 and no answer at 20:00 lead to one push at 20:01. A 400 and a 410 lead to none. A day filled at
  20:00:30 gets none. Two devices, one failing: only that one gets the second try. A service that is down all evening
  gets six tries.
- `npm run check` exits 0. Deploy step: the server, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 23)". The service answers which endpoints failed for a passing
reason (`retry`) and has `sendToDevice`; the waiting tries are in `evening.ts`. The test push's answer is unchanged.

- **The waits are counted from the try before:** with a service that stays down the tries are at 20:00, 20:01, 20:06,
  20:21, 20:51 and 21:51. They are counted in whole minutes, the tick's step.
- **At 23:59** a first try still goes out, with 60 seconds to live, as before. If it fails, its next try would fall on
  the next day and is dropped; the next push is the next evening's own.
- **A subscription removed between two tries** (turned off, signed out, or called gone) is not found when the try is
  due: nothing is sent and it isn't asked about again.
- **A day that is full** when a try is due ends the tries for that device, even if a bottle is taken back later.
- A failure with no status that isn't the network's, such as keys `web-push` can't encrypt with, counts as no answer,
  so it gets the same five new tries.
