---
summary: How Orangery counts bottles, as built on 2026-12-16. The Bucharest day helper in shared (Intl, so the daylight-saving Sundays are a day each); the owners and days tables; GET /api/today (today, its count, the week strip with days before the first marked uncounted, the streak) and PUT /api/days/:day, which sets a count for today or yesterday only, refuses other days with day_closed and refuses a count set before the stored one with older_count; the page's sync loop, which keeps offline taps on the device (one count per day) and sends them in order; the midnight move, by the server's answer or by the page itself when it wakes or is tapped on a day that is over; the page that opens without a signal on the last answer this browser was given, sends nothing until the session is checked and forgets everything but the waiting counts on a sign-out; and what the checked model of the sync found (five orders of steps that lost or replaced a count or left it unsent, all fixed). The Today answer also carries the garden (plants.md). Read before touching the boxes, the week strip, the streak or the sync.
updated: 2026-12-30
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
to time the midnight move, and to move by itself when it is behind (see below).

## Storage

Migration 1 (`server/src/db/migrations.ts`):

- **`owners`**: one row per account, holding its **first day**, the day of its first Today
  request. Days before it are never missed.
- **`days`**: the account, the day, the bottles (0 to 4, checked by the database too) and
  `changed_at`, when that count was set. A row from a server without the set times holds when the
  count arrived, in the same format. A day without a row has 0 bottles. Migration 2 adds the plant a full day was
  credited to ([plants.md](plants.md)).

The streak and the week are worked out from the rows on every read; nothing derived is stored.

## The routes

Both sit behind the sign-in guard (`server/src/features/days/`).

- **`GET /api/today`** answers `today`, `bottles`, `firstDay`, `week` (seven days, today last,
  each with its bottles and `counted: false` before the first day), `streak`, and `streakBefore`:
  full days in a row ending the day before yesterday. With `streakBefore`, a page can work out the
  streak itself while a write to today or yesterday is still waiting (`buildCounts` in
  `shared/src/today.ts` does it for both sides). The answer also carries `garden`, the plants'
  half ([plants.md](plants.md)), and `setAt`: when the stored counts of today and yesterday were
  set, by day, for the days that have one.
- **`PUT /api/days/:day`** with `{ "bottles": n, "setAt": ms }` sets that day's count and answers
  `{ "today": ..., "cheer": ... }`, the cheer being null unless the write made the day full
  ([plants.md](plants.md)). It sets rather than adds, so a retried write is harmless. Only **today and
  yesterday** are open, so a tap queued before midnight still lands. Any other day, or a day before
  the first day, answers 409 `day_closed` in the contract's error shape. A count outside 0 to 4,
  or a day that doesn't exist, answers 400 `validation`.

**The count that was set last wins, not the one that arrives last.** `setAt` is the device's clock at
the tap, in milliseconds. A count set before the stored one answers 409 `older_count` and changes
nothing. The same time again is taken: it is a retry. The server caps `setAt` at its own clock, so a
device that runs ahead can't lock a day. A count without `setAt`, from a page that is older than this
rule, is taken as set on arrival.

## The boxes

`web/src/features/today/Boxes.tsx`: four ui-sdk buttons, 112 px tall. A tap on any empty box
fills the next one, a tap on the last filled box empties it, and the boxes before it are disabled
but stay focusable (`focusableWhenDisabled`), so focus never drops out of the row. Each is named
"Bottle 2 of 4, drunk" or "Bottle 3 of 4, not drunk yet". The tap shows at once; the sync sends it
behind. The agent policy allows the boxes (see [ui-sdk-trial.md](ui-sdk-trial.md)).

## The sync and the offline queue

`web/src/features/today/sync.ts`. One loop does every request, one at a time, so a late answer
never overwrites a newer one:

1. Each tap sets the day's count in the **pending** map (one count per day, as `{ bottles, setAt }`),
   kept in `localStorage` under `orangery.pending.<username>` so it outlives a closed page. The set
   time is the device's clock, but always at least a millisecond after the counts the page knows for
   that day, so a device that runs behind isn't refused. A retry sends the same set time. A plain
   number, stored by a page from before the set times, counts as set when its day began.
   `localStorage` is the one copy: a page reads it again before it sends and before each change, and
   a change touches only its own day. Two tabs of one browser therefore share what waits. A tap in
   one raises a `storage` event in the others, which draw it, send it too (harmless) and ask for Today.
   When the browser refuses to store a count, the remembered answer (`orangery.today`, below) goes to make room. A count
   refused even then stays in the page's memory until it went up or a later save works; closing the page loses it. The
   page tries that save again each time it asks, or would ask, so every 30 seconds while something waits.
2. The loop sends the waiting counts, oldest day first. On success the count leaves the map (unless a newer tap changed
   it meanwhile; then that one goes next) and the answer replaces the page's Today.
   A count the server itself fails on (a 500 with the code `internal`) is set aside for this run of the loop, by its day
   and set time (since 2026-12-25), so one day that fails holds up no other. It stays stored. The run goes on with the
   next day and then asks for Today if that is wanted, and a newer tap for the same day goes at once. The next run
   starts with every count again.
3. Every request ends after 15 seconds, reading its answer included (`fetchInTime` in `web/src/lib/api.ts`), and one
   that runs out counts as no network. The session check has the same limit, and a 200 from it that isn't JSON counts the
   same way.
   Without a network, or when the server is down or busy (any other status from 500 up, or 429) or its answer can't be
   read, the next day would fail too: the loop stops, the page says "Saved on this device, waiting to sync." (or "Not
   saved yet. Keep this page open until it syncs." when a count isn't stored), and it tries again on the `online` event,
   when the page is shown again, every 30 seconds, and the next time the page opens. A `GET` that is refused, by
   something in front of the server, is tried again in the same way; only a session that ended (401) stops the asking.
   A run that leaves a count aside ends the same way, 30 seconds included, and the waiting line stays through the good
   answers of the other days.
   An answer that came whole and doesn't fit the page's schema (`unknown_answer`) is a newer server's, which this page
   never learns to read. The count stays and is sent again as before, and `unreadable` in the sync's state puts
   "Orangery sent an answer this page doesn't understand. Reload it." in the waiting line's place. The last failure
   decides: without a network it is the waiting line again. A page with nothing waiting says nothing.
4. A refused write (a count queued two days ago, now `day_closed`, or one another device has
   replaced, `older_count`) leaves the map, a toast says so, and the loop asks for Today again, which puts the boxes back. If a newer tap changed
   the day's count meanwhile, nothing leaves and nothing is said; that count goes next.
   A 409 `other_account` (since 2026-12-25) is no refusal of the count: the session is somebody else's. The count stays
   for its owner, nothing is said, and the page asks who is signed in ("Opening without a signal", below).
5. Opening Plants or Account stops the loop but not the request on its way. The stopped page does
   nothing with the answer: what waits stays stored, and the next Today page sends it again and says
   what became of it.

The page shows the server's answer with the pending counts laid over it (`withPending`).

**A page that stays on the screen hears of the other device** (2026-12-23): it asks for Today every 60 seconds, and when
its window gets the focus. A hidden page's minute timer is off. Neither starts a request while one is out, and the minute
doesn't move the page to a new day, for the same reason as the midnight timer. Counts are still set, not added: a tap
made within that minute, in a window that already had the focus, can count from an old number. So can a tap on remembered
boxes with no signal, which may then take back bottles another device has counted since.

## Opening without a signal

The service worker opens the page; since 2026-12-22 the page also has something to show. `localStorage` holds two more
entries, read and written only by `web/src/features/auth/remembered.ts`:

- `orangery.owner`: who was signed in, by the session's last answer.
- `orangery.today`: the last Today answer, with that owner's name and `askedOn`, the day it was on this device when the
  page asked. An entry the schema refuses, from an older version say, counts as none. An open page also has it in memory
  (since 2026-12-29), for when the entry has to make room for a count or a newer answer finds none: the boxes then stay,
  also after a visit to Plants, while `orangery.owner` has that person's name. What forgets the entries empties the
  memory too, and a page that is loaded again needs both entries.

**When the session can't be checked** (no network, or a status of 500 and up), the sign-in gate gives the pages the
remembered owner. Today starts from the remembered answer, moved to today by the same rule as at midnight (below), with
the waiting counts on top. A page whose session is fine but whose first request fails starts from it too, or from the one
another tab is given later (since 2026-12-27); it asks again after its 30 seconds. A page that can ask waits for the
server's answer instead of showing the old one first, so a tap right after opening doesn't count from an old number.

**Until the session is checked, Today sends nothing** (`mayAsk` in `sync.ts`). The counts wait, and go up when the check
says that the same owner is still signed in. If it is someone else, the page becomes that person's, and the first one's
counts stay under their own name. Plants and Account say that Orangery can't be reached; Plants reads its list again as
soon as the session is checked.

**A clear "signed out" wins.** Both entries go on a sign-out (before the first request, and again after the answer,
whatever it was), on a 401 and on an answer that nobody is signed in. The waiting counts stay.

**Another tab of the same browser** that was open under that name reads `orangery.owner` before each request of the day
sync. When the name there is another one, or gone, it sends nothing more and asks who is signed in. The sign-in gate asks
as soon as the `storage` event reaches it. A name that couldn't be written (storage full or blocked) doesn't count as
gone, and a write that fails removes the older entry.

**The server has the last word on whose a request is** (2026-12-25): each one names the person its page is drawn for
([architecture.md](architecture.md), "Sign-in"). On `other_account` the page forgets that name (`disown`) and asks who is
signed in: it becomes that person's, or goes on at once when it is its owner's after all.

**The check comes again by itself**: when the network is back, when the page is shown again, and every 30 seconds while it
is on the screen. A hidden page has no timer for it. The sign-in page asks when another tab writes a name and when it is shown.

**The remembered page can show only what this browser showed before.** `rememberOwner` is called in one place, for a
session answer (`session.ts`). `rememberToday` writes only an answer that a page was given, and only while the owner of
that page is still the remembered one. `rememberedOwner` opens the page only for the stored name and that person's answer.

## What the model says about the sync

The skill `.claude/skills/verify-day-sync/` holds a model of the sync that TLC runs in every order (2026-12-22), and
`npm run check` fails when the code changes under it. One page that stays open keeps every rule: no count is lost, no
older count wins, a tap counts for the day it is made on, and the page ends on the server's count. The orders that broke
one are replayed in `sync.replay.test.ts` (a refused `GET` and a tap on yesterday's boxes in `sync.test.ts`), and all are
fixed.

## The midnight move

The sync sets a timer for the next Bucharest midnight (`dayStart` of tomorrow, re-armed hourly
when further off, so a sleeping phone's drift doesn't matter). At midnight it asks the server for
Today, which empties the boxes and shifts the week strip without a reload. If the server's day
hasn't turned yet, it asks again five seconds later, then after ten, twenty and so on, up to an
hour; when the day on screen changes, it starts at five seconds again. A phone whose clock is a day
ahead would otherwise ask every five seconds for as long as the page is open.

A phone that sleeps through midnight still has last night's boxes when it wakes. So the page moves
to the new day by itself (`moveOn`, with `moveToDay`) before it asks the server: when it is shown
again, when it comes online, at every tap, and when a request fails without a network. The tap that
finds the day changed counts nothing, since its box belonged to the old day; the owner sees four
empty boxes and taps again. A count that already waits for yesterday still goes up.

**How far it moves is counted on the device's own clock**: the days since it asked for the answer on
screen. The server's day isn't compared with it, so a phone whose clock is a day off can still tap,
and the server's next answer always wins. Within a minute of midnight two good clocks can be on two
days, so an answer from that minute counts as asked on the server's day (`dayAskedOn`). At midnight
itself the page waits for the server, or the boxes of a phone that runs a second ahead would empty,
fill and empty again. What stays: a phone whose clock is a day behind and that last asked within that
minute can still count its first tap in the morning for yesterday.

## The browser tests

`web/e2e/today.spec.ts` walks the boxes, a reload, offline and back, and midnight. `offline.spec.ts` opens the
built page without a network, taps, and finds the count on the server once the network is back. `two-people.spec.ts` has
two people take turns in one browser, in two tabs. The API they run
against is `server/src/testing/browserServer.ts`: the real app on a scratch database with two extra
routes: `PUT /testing/clock`, which sets the server's clock so it crosses midnight with the page's
fake clock, and `PUT /testing/history`, which starts the signed-in owner again from a given first
day with given days. The production entry, `server/src/server.ts`, has neither.
