# Task 16: An older count never replaces a newer one

**Depends on:** task 13. Without it this change loses counts (`DaySync.half-devices.cfg`).

**Builder:** Opus: a request both sides read, and counts that are already stored on phones.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. TLC found the path and a test replays it on the real code.

## Context

`PUT /api/days/:day` carries a day and a count, and the server keeps the last one to arrive. Nothing says when it was
set.

**The path** (`DaySync.today.cfg`): in the morning the phone sets 1 without a network, and Orangery is closed. At noon
the laptop sets 1 and then 2. In the evening the phone is opened and sends its 1. The server has 1.

**What it costs:** the day loses bottles that were counted, and no message says so. If the laptop had filled the day,
it is short again: its coins go, the plant loses the day and the streak ends. When the phone is opened the next
morning this happens to yesterday, which the page can't set right any more. It takes two devices and one tap without a
network. Of the five faults task 10 found, this one costs the most.

## Decisions

All settled. None is open.

- **A count carries when it was set.** The body becomes `{ bottles, setAt }`, with `setAt` in milliseconds from the
  device's clock at the tap. A retry sends the same `setAt`.
- **`setAt` is optional.** A page from before this change doesn't send it, and its count then counts as set on arrival.
- **`days.changed_at` holds the set time, and there is no migration.** Nothing reads that column today. The server caps
  `setAt` at its own clock, so a phone that runs ahead can't lock a day.
- **A device whose clock runs behind isn't refused for that.** Today and the write's answer carry the stored `setAt` of
  the two open days. A tap takes the later of the device's clock and that time plus one millisecond. A count set without
  a network keeps the time it got then, so it is still the older one.
- **The server refuses a count set before the stored one,** with 409 and the new code `older_count`. The same time is
  taken: it is the same count sent again.
- **The page says it.** `sayRefused` in `useToday.ts` gets a line for `older_count`: "Another device has a newer count
  for Wednesday 10 March." The page then shows the server's count.
- **What waits becomes `{ bottles, setAt }` for each day.** A plain number in `localStorage`, from before this change,
  counts as set at the start of its day (`dayStart`). The checks in `sendOne` compare `setAt`, not the bottles.
- **Counts are still set, not added.** The morning's bottle is not added to the laptop's two. The owner sees the message
  and taps once more.

## Files you OWN

- `shared/src/` (the write's schema, the error code), `server/src/features/days/`, `server/src/lib/api-error.ts`
- `web/src/features/today/`, `web/src/lib/api.ts` (the code's name only)
- `web/src/features/today/sync.replay.test.ts`: its stand-in server compares `setAt` too, and "keeps the newer count"
  and "brings no old count back" lose their `.fails`
- `.claude/skills/verify-day-sync/`, `corpus/wiki/tracker.md`

## Files you must NOT touch

- `server/src/db/migrations.ts`, the coins, the plants

## What to do

1. Make the change in the code.
2. In `web/src/features/today/sync.replay.test.ts`, take the `.fails` off the tests named below. Change nothing else
   there unless a step here says so.
3. In every `today` config of `.claude/skills/verify-day-sync/`, set `SetTimes` to `TRUE`, and follow that skill's
   "When you change the code": `DaySync.today.cfg` and `DaySync.today-tabs-order.cfg` now hold. Keep the old code as a
   config that breaks `NewestCountStays`.
4. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- Server tests: an older `setAt` is refused and changes nothing, the coins included; the same `setAt` again is taken;
  one from the future is stored as now; a body without `setAt` is taken.
- With the device's clock an hour behind, a tap after a count from another device is taken.
- Page tests: a stored plain number is read and sent; `older_count` drops the count, says so and asks for Today.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: server and web, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 16)". `days.changed_at` keeps its format, so there is no migration;
a test lays down rows as the server before this wrote them, and every day is kept.

Three choices the brief left open:

- **Today's new field is `setAt`, a map from day to milliseconds** for the open days that have a count. It may be
  missing, so a page from this brief also works against a server from before it.
- **The server's cap is its own clock or the stored time, whichever is later.** Without that, a server clock set back by
  a second would refuse the next tap as older. A count without `setAt` is always taken.
- **A tap is also set after the count that already waits on the page.** Two taps within one millisecond would
  otherwise look like one, and the answer to the first would drop the second.

What pages and servers of different ages do together: a page from before this sends no `setAt` and drops the new field,
so its counts win on arrival, as before. A new page against an old server sends a `setAt` that is ignored. An old page
that reads `localStorage` written by a new one finds nothing waiting, and its next tap writes over what waits; that
takes both open in one browser, or going back to an older page.

What stays: a device whose clock runs ahead can still replace a newer count with one it set without a network. And a
count stored as a plain number by an old page counts as set at midnight, so if that device had already sent a count
the same day, the waiting one is refused once, with the message.

The model keeps the old code as `arrival-order` and `arrival-tabs`, which break `NewestCountStays`.
