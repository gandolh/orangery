# Task 18: A tap counts for the day it is made on

**Depends on:** task 17. Tasks 11 and 13 to 17 change the same file, one after the other.

**Builder:** Opus: it changes the modelled day sync.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A phone that wakes in the morning still shows last night's four full boxes until the server answers. A tap in that
moment takes a bottle back from yesterday. The streak goes to 0 and coins are lost, and the page has no way to set
yesterday right again.

`TodayPage.tsx:83` sends a tap with the day of the answer on screen (`setBottles(today.today, bottles)`). When the
page is shown again, `useToday.ts:63-65` only asks the server. The page moves to the new day by itself in one place,
`wentOffline` in `sync.ts:124-132`, so only without a network.

Measured in Chromium with a streak of 20 full days, on 1 January at 07:30, with answers that take 0.4 seconds: one tap
on the fourth box after 0.15 seconds set 31 December to 3. The streak went from 20 to 0 and the coins from 155 to 145.
That happened 5 times out of 5. With two bottles the evening before, the tap filled yesterday's third box and today
stayed at 0.

`docs/user-flows.md` draws this path ("you tap before the page moves, and it counts for Tuesday"). The brief ends it.

The same function has a second fault. When this device's clock is a day ahead of the server's, `scheduleMidnight` asks
for Today every 5 seconds for as long as the page is open: 121 requests in ten minutes.

## Decisions

All settled. None is open.

- **The page moves first, then asks.** When it is shown again, when it comes online and at every tap, the sync
  compares this device's Bucharest day with the day it had when it asked for the answer on screen. If the device has
  moved on, `moveToDay` moves the page by that many days before anything else.
- **The comparison is device clock with device clock.** `answer.today` is the server's day, and a phone with a wrong
  clock must still be able to tap. The server's answer always wins when it comes.
- **A tap that finds the day changed moves the page and counts nothing.** Its box belonged to the old day. The owner
  sees four empty boxes and taps again.
- **A count that already waits for yesterday still goes up.** Yesterday stays open on the server for that.
- **The five-second question backs off:** it doubles each time up to one hour, and starts at five seconds again when
  the day on screen changes.

## Files you OWN

- `web/src/features/today/` (the sync, `useToday.ts`, `TodayPage.tsx` and their tests)
- `.claude/skills/verify-day-sync/`, `docs/user-flows.md` (the Midnight chart), `corpus/wiki/tracker.md`

## Files you must NOT touch

- The server, `web/src/lib/api.ts`

## What to do

1. Write the tests first, with the fake clock: a page from last night that is woken and tapped before the answer, a
   tap on a page that was never hidden (a computer that slept), a device whose clock is one day ahead and one day
   behind, and a page that is two days old.
2. Make the change in `sync.ts`. `setBottles` can stay as it is if the sync itself refuses a day that is over.
3. Follow the verify-day-sync skill's "When you change the code". If the model can't tell the page's day from the
   server's, say that in its last section.
4. Add one test for `useToday.ts`: a page that is shown again asks for Today. Today no unit test fails when that
   listener is removed.

## Acceptance

- In the first test yesterday keeps its 4 and nothing is sent for it.
- With a clock one day ahead a tap still lands on the server's day, and ten minutes give fewer than ten requests.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 18)". The new tests are in `sync.test.ts`, and ten of
them failed on the old code; 121 requests in ten minutes became 7. A tap on the old day's boxes also asks for Today, as a page that is shown again
does. `today.spec.ts`, with a page left open over midnight in Chromium, passes.

**One addition to the decision on the clocks.** Two good clocks turn at midnight some milliseconds apart, and the
midnight timer asks at just that moment. If the page asks a moment before its own midnight and the server answers with
the new day, then the days counted from the ask put the page one day too far in the morning. So an answer from within a
minute of midnight counts as asked on the server's day (`dayAskedOn`). What it leaves: a phone whose clock is a day
behind, and that last asked in that minute, can still count its first tap in the morning for yesterday.

Three choices the brief left open:

- **The midnight timer still only asks.** Moving first there would empty, fill and empty the boxes on a phone that runs a
  second ahead of the server.
- **A page without a network moves by the same count.** Before, it went to the device's own day, so a phone a day ahead
  showed tomorrow.
- **A tap on any day but the one on screen counts nothing**, so a tap made just before the page is drawn again doesn't
  count for the old day either.

**The model:** it can tell the page's day from the server's, but every clock in it is right; the wrong clocks are in
`sync.test.ts`, and the skill's last section says so. The rule is `TapCountsForItsDay`, `today-one-page` holds with it,
and `yesterdays-boxes` keeps the old code and breaks it. Two tabs over midnight held too, in a run without the
120-second limit; that size is no config.
