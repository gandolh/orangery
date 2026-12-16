# Task 02: Four boxes, the Bucharest day, sync, the week strip and the streak

**Builder:** Opus: day boundaries across daylight-saving changes and an offline queue are easy to
get subtly wrong.

**Before you start:** run `brief-board guide`.

**Depends on:** 01.

## Context

The heart of the app: today's four boxes. Read [garden-rules.md](../../wiki/garden-rules.md)
("Bottles and boxes", "The day", "Full days and the streak") and
[glossary.md](../../wiki/glossary.md) first; the code uses those words. Brief 03 adds coins and the
plant on top of what this brief stores, so keep the day row and the Today answer easy to extend.
The plant's place on the screen stays a plain placeholder here.

## Files you OWN

- `shared/src/` (the day, the Today answer and the write as zod schemas; the Bucharest day helper)
- `server/src/` new feature folder for days, its migration and tests
- `web/src/` the Today page, the boxes, the week strip, the offline queue, their tests
- `web/e2e/` (new if 01 didn't make it) for the walk below
- `corpus/wiki/tracker.md` (new), `corpus/wiki/architecture.md`, `corpus/wiki/status.md`,
  `corpus/log.md`

## Files you must NOT touch

- `server/vendor/`, `web/vendor/`, `vendor/house-style/`
- The sign-in code beyond wiring the new routes behind the guard

## What to do

1. **The day.** One helper in `shared` turns an instant into the Bucharest day (`YYYY-MM-DD`)
   with `Intl` and the Europe/Bucharest zone, used by the server and the page alike. The server
   decides today; the page uses the helper only while offline.
2. **Storage.** A `days` table: the account, the day, the bottle count (0 to 4, checked by the
   database too), when it last changed. The account gets the day it started (its first Today
   request); earlier days don't count as missed.
3. **The API**, behind the guard:
   - `GET /api/today`: today, its count, the last seven days (today last; days before the start
     marked as not counted) and the streak.
   - `PUT /api/days/:day` with `{ bottles }`: sets the count. It takes today and yesterday only,
     so a tap queued offline before midnight still lands; any other day is refused in the
     contract's error shape. Setting a count, not adding one, makes a retried write harmless.
4. **The boxes.** Four large buttons in a row, at least 48 px tall on the phone. A tap on an empty
   box fills the next one; a tap on the last filled box empties it; other filled boxes do nothing.
   Each says what it is to a screen reader ("Bottle 2 of 4, drunk"). The change shows at once and
   is sent in the background; a refused write puts the boxes back and says so.
5. **Offline.** Taps made without a signal are kept on the device (one pending count per day) and
   sent when the page is back online or next opens. The page says, quietly, when it is waiting to
   sync.
6. **Midnight.** A page left open moves to the new day by itself, with empty boxes, without a
   reload.
7. **The week strip and the streak** under the boxes: seven small days, today last, each showing
   its count out of four; then the streak in words ("5 full days in a row", "No streak yet").
8. **`tracker.md`**: the day helper, the table, the two routes and their window, the offline
   queue, the midnight move.

## Acceptance

- `npm run check` passes. Unit tests cover: the day helper on both sides of midnight and on the
  two daylight-saving Sundays of 2027 (28 March and 31 October); the streak (today full, today
  under way, a gap, the start day); the write window (today and yesterday taken, the day before
  and tomorrow refused, a count of 5 refused); the offline queue (a tap offline, then online, sent
  once).
- A browser walk at 412 x 915 against a scratch database: tap four boxes, take the last one back,
  reload and see three; go offline, tap, see the waiting note, go online and see it sync; with a
  fake clock at 23:59:50 Bucharest time, watch the boxes empty at midnight. Desktop at 1280 x 800
  once.
- Screenshots of the walk stay out of git.

## Outcome (2026-12-16)

Built in 987f488. `shared/src/day.ts` has `dayOf`, `dayStart` and `addDays` on `Intl` with
Europe/Bucharest; `shared/src/today.ts` has the Today answer and `buildToday`, which the server and
the page's offline view both use. Migration 1 adds `owners` (the first day) and `days`. The answer
also carries `streakBefore` (full days in a row ending the day before yesterday), so the page can
work out the streak while a write waits. A closed day answers 409 with a new error code,
`day_closed`. The boxes are allowed in the agent policy, and the boxes that do nothing are disabled
but focusable. The sill is a dashed placeholder. Details: `corpus/wiki/tracker.md`.

**Tests:** 135 in 18 files (server 89, shared 18, web 28) and 7 Playwright. The brief's list is
covered: the day helper both sides of midnight and on 28 March and 31 October 2027 (23 and 25
hours long); the streak (today full, under way, a gap, the start day); the write window (today and
yesterday taken, the day before and tomorrow refused, 5 refused); the queue (a tap offline, then
online, sent once).

**Checks run:** `npm run check` (exit 0). The walk at 412 x 915 against a scratch database, as
`web/e2e/today.spec.ts`: four taps, the last taken back, a reload showing three; offline, a tap, the
waiting note, online and synced; a fake clock at 23:59:50 Bucharest time and the boxes empty at
midnight (the test fails with the midnight timer switched off, tried once). The browser tests'
API is a test-only entry, `server/src/testing/browserServer.ts`, whose clock they set, so the
server crosses midnight with the page. Desktop at 1280 x 800 once, light and dark at 412 x 915;
the screenshots stayed out of git.

**Not done:** none of the brief. The page still can't open offline past the sign-in gate (it
can't check the session); offline taps on an open page work, and waiting counts go up on the next
open. brief-board was not installed here.
