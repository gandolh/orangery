---
summary: How Orangery counts bottles, as built on 2026-12-16. The Bucharest day helper in shared (Intl, so the daylight-saving Sundays are a day each); the owners and days tables; GET /api/today (today, its count, the week strip with days before the first marked uncounted, the streak) and PUT /api/days/:day, which sets a count for today or yesterday only and refuses other days with day_closed; the page's sync loop, which keeps offline taps on the device (one count per day) and sends them in order; the midnight move; and what the checked model of the sync found (five orders of steps that lose or replace a count, a brief each). The Today answer also carries the garden (plants.md). Read before touching the boxes, the week strip, the streak or the sync.
updated: 2026-12-22
---

# The tracker

The rules come from [garden-rules.md](garden-rules.md) and the words from
[glossary.md](glossary.md). This page says how the code carries them out.

## The day

`shared/src/day.ts` turns an instant into the Bucharest day, `YYYY-MM-DD`, with `Intl` and the
Europe/Bucharest zone, so the server and the page agree whatever zone the phone is in.

- `dayOf(instant)`: the day an instant falls on.
- `dayStart(day)`: the instant a day begins. Bucharest moves its clocks at 03:00 and 04:00, never
  at midnight, so every day has exactly one start; 28 March 2027 is 23 hours long and 31 October
  2027 is 25 (both tested).
- `addDays(day, n)`: calendar arithmetic on the string, never on hours.

**The server decides today.** Its clock is the `now` in `FeatureContext`; the page uses the helper
only while it can't reach the server, and to time the midnight move.

## Storage

Migration 1 (`server/src/db/migrations.ts`):

- **`owners`**: one row per account, holding its **first day**, the day of its first Today
  request. Days before it are never missed.
- **`days`**: the account, the day, the bottles (0 to 4, checked by the database too) and when
  it last changed. A day without a row has 0 bottles. Migration 2 adds the plant a full day was
  credited to ([plants.md](plants.md)).

The streak and the week are worked out from the rows on every read; nothing derived is stored.

## The routes

Both sit behind the sign-in guard (`server/src/features/days/`).

- **`GET /api/today`** answers `today`, `bottles`, `firstDay`, `week` (seven days, today last,
  each with its bottles and `counted: false` before the first day), `streak`, and `streakBefore`:
  full days in a row ending the day before yesterday. With `streakBefore`, a page can work out the
  streak itself while a write to today or yesterday is still waiting (`buildCounts` in
  `shared/src/today.ts` does it for both sides). The answer also carries `garden`, the plants'
  half ([plants.md](plants.md)).
- **`PUT /api/days/:day`** with `{ "bottles": n }` sets that day's count and answers
  `{ "today": ..., "cheer": ... }`, the cheer being null unless the write made the day full
  ([plants.md](plants.md)). It sets rather than adds, so a retried write is harmless. Only **today and
  yesterday** are open, so a tap queued before midnight still lands. Any other day, or a day before
  the first day, answers 409 `day_closed` in the contract's error shape. A count outside 0 to 4,
  or a day that doesn't exist, answers 400 `validation`.

## The boxes

`web/src/features/today/Boxes.tsx`: four ui-sdk buttons, 112 px tall. A tap on any empty box
fills the next one, a tap on the last filled box empties it, and the boxes before it are disabled
but stay focusable (`focusableWhenDisabled`), so focus never drops out of the row. Each is named
"Bottle 2 of 4, drunk" or "Bottle 3 of 4, not drunk yet". The tap shows at once; the sync sends it
behind. The agent policy allows the boxes (see [ui-sdk-trial.md](ui-sdk-trial.md)).

## The sync and the offline queue

`web/src/features/today/sync.ts`. One loop does every request, one at a time, so a late answer
never overwrites a newer one:

1. Each tap sets the day's count in the **pending** map (one count per day), kept in
   `localStorage` under `orangery.pending.<username>` so it outlives a closed page.
2. The loop sends the waiting counts, oldest day first. On success the count leaves the map
   (unless a newer tap changed it meanwhile; then that one goes next) and the answer replaces the
   page's Today.
3. Without a network, or when the server is down or busy (status 500 and up, or 429) or its
   answer can't be read, the loop stops, the page says "Saved on this device, waiting to sync", and
   it tries again on the `online` event, when the page is shown again, every 30 seconds, and the
   next time the page opens.
4. A refused write (say, a count queued two days ago, now `day_closed`) leaves the map, a toast
   says so, and the loop asks for Today again, which puts the boxes back.

The page shows the server's answer with the pending counts laid over it (`withPending`).

## What the model says about the sync

The skill `.claude/skills/verify-day-sync/` holds a model of the sync that TLC runs in every order (2026-12-22), and
`npm run check` fails when the code changes under it. One page that stays open keeps every
rule: no count is lost, no older count wins, and the page ends on the server's count. These orders break one, each
replayed in `sync.replay.test.ts`:

- A count set without a network and sent hours later replaces what another device set in between
  ([brief 16](../briefs/todo/16-an-older-count-never-replaces-a-newer-one.md)). This one costs the most.
- A refusal drops a newer tap for the same day
  ([brief 13](../briefs/todo/13-a-refused-count-leaves-a-newer-one-waiting.md)).
- A page left for Plants writes over the next page's waiting counts when its answer comes
  ([brief 14](../briefs/todo/14-a-page-that-was-left-stops-writing.md)).
- A refused `GET` ends the loop with nothing to start it again
  ([brief 15](../briefs/todo/15-a-page-that-could-not-read-today-asks-again.md)).
- Two tabs overwrite each other's waiting counts
  ([brief 17](../briefs/todo/17-two-tabs-share-what-waits.md)).

## The midnight move

The sync sets a timer for the next Bucharest midnight (`dayStart` of tomorrow, re-armed hourly
when further off, so a sleeping phone's drift doesn't matter). At midnight it asks the server for
Today, which empties the boxes and shifts the week strip without a reload. If the server's day
hasn't turned yet, it asks again five seconds later. If there is no network, the page moves to
the new day itself (`moveToDay`) and catches up when the network is back.

## The browser tests

`web/e2e/today.spec.ts` walks the boxes, a reload, offline and back, and midnight. The API they run
against is `server/src/testing/browserServer.ts`: the real app on a scratch database with two extra
routes: `PUT /testing/clock`, which sets the server's clock so it crosses midnight with the page's
fake clock, and `PUT /testing/history`, which starts the signed-in owner again from a given first
day with given days. The production entry, `server/src/server.ts`, has neither.
