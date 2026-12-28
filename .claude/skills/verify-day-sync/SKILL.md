---
name: verify-day-sync
description: Model-checks the day sync, which carries a bottle count from a tap to the server without losing it or putting an older one in its place. Use before and after a change to web/src/features/today/sync.ts, useToday.ts, server/src/features/days/ or the page guard in server/src/plugins/auth/guard.ts, and when check-models.mjs says verify-day-sync failed.
---

# Verify the day sync

A tap sets the day's count on the page. The count waits in `localStorage`, one loop per page sends it, and the server
keeps the count that was set last for a day. `DaySync.tla` describes those steps, and TLC tries them in every order: two
tabs, two devices, a page that is left or closed, a lost network, an answer the page can't read, a server that is down,
midnight.

| Rule | In words | The harm when it breaks |
|---|---|---|
| `NoCountIsLost` | A count set on a device reaches the server, or the page says it was not saved | A bottle is gone |
| `WhatWaitsIsSent` | While a page is open, it sends what waits or will try again by itself | A bottle sits on the phone unseen, and the 20:00 reminder counts it as not drunk |
| `NewestCountStays` | An older count never replaces a newer one for the same day | A full day becomes a short one, and its coins and the streak go with it |
| `PageShowsTheServersCount` | Once nothing waits, the page shows what the server has | The boxes are wrong until the page is shown again |
| `StoppedPageIsSilent` | A page that was closed or replaced never writes to the waiting counts again | A newer count is wiped from the device |
| `TapCountsForItsDay` | A tap counts for the day it is made on | A tap in the morning takes a bottle back from yesterday, and the streak and coins go with it |
| `OpensWithoutASignal` | A page that can't ask the server has boxes to tap, once this device was given an answer | A bottle drunk without a signal can't be counted |
| `OneDayHoldsUpNoOther` | A page that stops because the server failed on one day has tried every count that waits | Today's bottles stay on the phone behind a day that never goes through, and the 20:00 reminder counts them as not drunk |

## What it found

One page that stays open keeps the first seven rules, over three days and with the network
going at any moment (`today-one-page`), and all eight over two days with a server that fails on either
(`today-failing-day`). `no-check` takes out the check that `sendOne` makes before it drops an accepted
count, and breaks the first rule, so the model can see it.

**Two people in one browser** (`TwoPeople`): the session of a device can become somebody else's at any step, and its
owner's again, so any request can find it so (`ArrivesAsTheirs`). A request names the person its page is drawn for
(`NamesOwner`). The server refuses it when the session is somebody else's, and the count waits for its owner.
`today-two-people` holds with a page that is left, closed and opened again, and `today-two-people-tabs` with two tabs,
for the first five rules. `no-name` and `no-name-boxes` test the model itself: they set `NamesOwner` to `FALSE`, and a
rule has to break.

The code broke each of the first seven rules in some order. Each path is a test in
`web/src/features/today/sync.replay.test.ts`, which was marked `it.fails` until its brief was built. None is left. The
path of `no-boxes-tabs` is in `useToday.test.tsx`, because its fix is in `useToday.ts`.

### Fixed

A 5xx, a 429 or a 2xx that can't be read (cut off on its way, say) is now handled as a lost network, on a send and on a
`GET`: the count stays and the page tries again (`KeepsUnread`, [brief 11](../../../corpus/briefs/done/11-a-bottle-waits-when-the-server-is-restarting.md)).
The model lets `NetworkFails` stand for such an answer. Three paths of the old code are gone, each kept as a config that
still breaks its rule (`unread-refused` has the old refusal path too):

| Config | What happened |
|---|---|
| `unread-refused` | A tap set 2 while 1 was on its way. The answer for 1 couldn't be read, so the page dropped the 2 |
| `unread-unsent`, `unread-old-count` | A `GET` answer couldn't be read. The loop ended and nothing started it again, with a new tap still waiting, or with an old count on the page |

A refusal the server means drops only the count that was sent, and says nothing while a newer one waits
(`RefusalKeepsNewer`, [brief 13](../../../corpus/briefs/done/13-a-refused-count-leaves-a-newer-one-waiting.md)).

A count carries when it was set, and the server refuses one that is older than what it has
(`SetTimes`, [brief 16](../../../corpus/briefs/done/16-an-older-count-never-replaces-a-newer-one.md)). `today` and
`today-tabs-order` hold. The old code stays as two configs that break `NewestCountStays`:

| Config | What happened |
|---|---|
| `arrival-order` | The phone set 1 without a network. The laptop set 2. The phone came back and sent its 1, and the server had 1 |
| `arrival-tabs` | A tab that was asleep sent a count again that another tab had replaced long ago |

A page that was left does nothing with the answer it was waiting for
(`StopIsFinal`, [brief 14](../../../corpus/briefs/done/14-a-page-that-was-left-stops-writing.md)). `today-left` and
`today-left-lost` hold. The old code stays as two configs:

| Config | What happened |
|---|---|
| `late-answer` | The owner opened Plants while 1 was on its way, came back and set 2. The answer for 1 reached the page they left, which wrote its own empty map over the waiting 2 (`StoppedPageIsSilent`) |
| `late-answer-lost` | The next page was closed too before it had sent the 2, which was then gone (`NoCountIsLost`) |

`localStorage` is the one copy of what waits: a page reads it before it sends and before each change, and a `storage`
event tells the other tabs (`ReadsStoreFirst`, [brief 17](../../../corpus/briefs/done/17-two-tabs-share-what-waits.md)).
`today-tabs` holds. The old code stays as a config that breaks `NoCountIsLost`:

| Config | What happened |
|---|---|
| `own-copies` | Each tab wrote back the whole map it had in memory, so one tab wiped the count another had set |

A `GET` that is refused is tried again after 30 seconds, like any other `GET` that failed
(`AsksAgain`, [brief 15](../../../corpus/briefs/done/15-a-page-that-could-not-read-today-asks-again.md)). `GetRefused` is
that step, and `today-unsent` holds with it. The old code stays as a config that breaks `WhatWaitsIsSent`:

| Config | What happened |
|---|---|
| `refused-get` | A tap set 1 while a `GET` was on its way. Something in front of the server refused the `GET`, the loop ended, and nothing sent the 1 |

A page moves to the phone's day when it is shown again, comes online or is tapped, before it asks. A tap on boxes whose
day is over counts nothing
(`MovesFirst`, [brief 18](../../../corpus/briefs/done/18-a-tap-counts-for-the-day-it-is-made-on.md)). `today-one-page`
holds with it. This one was found in a browser, not by TLC; its rule came with the fix, and its tests are in
`sync.test.ts`. The old code stays as a config that breaks `TapCountsForItsDay`:

| Config | What happened |
|---|---|
| `yesterdays-boxes` | Midnight passed while the page still had Tuesday's boxes. The first tap on Wednesday counted for Tuesday |

A page that has no answer yet and can't ask starts from the last one a page of this device was given, moved to today
(`Remembers`, [brief 19](../../../corpus/briefs/done/19-orangery-opens-without-a-signal.md)). `today-one-page` holds with
it, and `kept` in the model is that answer. No order of steps was at fault here: the old code never had boxes to show.
It stays as a config that breaks `OpensWithoutASignal`:

| Config | What happened |
|---|---|
| `no-boxes` | Orangery was opened again without a network, and there was nothing to tap |

A page whose question failed before it had an answer takes the one another tab is given, as soon as the browser tells it
(`HearsKept`, [brief 37](../../../corpus/briefs/done/37-a-tab-that-could-not-ask-gets-its-boxes-from-the-other-tab.md)).
It asks nothing for that. `today-tabs-boxes` holds: two tabs and the same rule. The rule leaves out a page whose event is
still to come, and one with a request out, which is asking and has boxes whichever way that ends. The old code stays as a
config that breaks it:

| Config | What happened |
|---|---|
| `no-boxes-tabs` | Two tabs were opened. The question of one lost the network, and the other's was answered. The first had nothing to tap until its next try, half a minute later |

A count the server itself failed on (a 500 with the code `internal`) is set aside for this run of the loop, and the other
days go up (`SetsAside`, [brief 31](../../../corpus/briefs/done/31-a-day-that-fails-no-longer-holds-up-the-other-days.md)).
`FailsOn` has the days whose writes the server may fail on, before or after it stored the count. `today-failing-day` holds.
The old code stays as a config that breaks `OneDayHoldsUpNoOther`, and its tests are in `sync.test.ts`:

| Config | What happened |
|---|---|
| `held-up` | A count was set while an older one was on its way. The server failed on the older one, and the loop stopped without trying the other |

What the runs of the fixes said:

- Fixes 13, 14 and 15 each hold alone (`fix-refused`, `fix-left`, `fix-asks`).
- Fix 16 needs 13 first. The server then refuses older counts, and a refusal today also drops a newer one
  (`half-devices`). Together they hold (`fix-devices`).
- Fix 17 needs 14 and 16. Without reading `localStorage` first, a tab still wipes a count (`half-tabs`). With that and
  without the time a count was set, an old request still wins on the server (`half-tabs-order`).
- All five together hold in the four `fixed` layouts, and in `left-over`: two tabs send the same count and one can't
  read its answer. It gave up before brief 11 and showed the old number; now it tries again.

## Run it

```sh
node vendor/house-style/bin/check-models.mjs run verify-day-sync
npx vitest run web/src/features/today/sync.replay.test.ts
```

The first needs Java 11 or later and takes one to three minutes. It downloads TLC once. The second needs nothing.

## When you change the code

1. Change `DaySync.tla` the same way. Each action's comment names its function. One action is what runs between two
   `await`s on the page, or one transaction on the server.
2. Run both commands. Read a broken rule's path with `/statechart`, then find each of its steps in the code. If a step
   can't happen there, the model is wrong. If every step can, it is a bug: add its replay.
3. When a finding is fixed, give the fix a constant and set it to `TRUE` in every `today` config. All the constants of
   the fixes so far are `TRUE` there. A finding that is gone now `holds` in `model.json`. Keep one
   config of the old code that still breaks the rule, under a name without `today`, and take the `.fails` off its replay.
   Move the finding in this file to what was fixed, and point its link at `done/`.
4. `node vendor/house-style/bin/check-models.mjs sync verify-day-sync` records the files' contents, once every run gives
   its recorded result. Run it only after steps 1 and 2.

## What it covers, and what it doesn't

- One page, two tabs of one browser, or two devices; not two tabs and a second device at once. Three taps in all, two
  in `fixed-devices`, `today-tabs`, `today-tabs-boxes`, `today-two-people-tabs`, `today-tabs-order` and `own-copies`. Days have one or two
  boxes instead of four, and
  there is one day or three. Two tabs with two boxes and three taps hold too, but take over a minute, so a busy machine
  passes the 120 seconds a config may run.
- A server that fails on a day has one page, over two days. That the page says "waiting to sync" for as long as a count is
  set aside is left out; `sync.test.ts` has it.
- Two tabs over midnight aren't among the configs, since two days take them past the 120 seconds. They held too, with two
  taps, in a run without the limit. `sync.test.ts` has a tab with yesterday's boxes next to a count for today.
- The device's day is the server's day, and midnight comes to both at once. The model tells the day on the page from that
  day, but not a device whose clock is days off, or seconds off at midnight. `sync.test.ts` has those: a day ahead, a day
  behind, and a request that crosses midnight. How long the page waits between two questions is left out too.
- The set time is the true order of the taps: every device's clock is right. `sync.test.ts` has a clock that runs an
  hour behind and `routes.test.ts` one that runs ahead. A count set without a network on a device that runs ahead can
  still replace a newer one.
- Whether the session is checked is left out, also after a refusal for a session that is somebody else's: the page then
  asks who it is, and becomes that person's (`ClosePage`) or goes on (`PageWakes`). A page that doesn't know yet whose session it has, or finds another name
  than its own (or none) stored as the owner, sends nothing (`mayAsk`, read before each request), which the model sees as a network that fails each request at once, and the check that lets it go on is
  `PageWakes`. Such a page also reads the kept answer again each time, so it follows another tab; in the model only a page
  without an answer reads it. The tests are in `web/src/features/auth/AuthGate.test.tsx`.
- Counts stored before the set times (a plain number, taken as set when its day began) are left out, and so is a page
  from before them, whose counts are set on arrival.
- Every tab runs the same page. A tab that stayed open over the deploy of brief 17 still writes its own map back, and can
  wipe a count that a newer tab set without a network. Reloading it ends that.
- A page reads and writes `localStorage` in one step. Browsers don't promise that between two tabs, but one person would
  have to tap in both within the same millisecond.
- "Until another device changes it": a page on the screen asks again every minute and when its window gets the focus,
  and until then a tap on it counts from an old number; so does a tap on remembered boxes with no network. No rule here
  speaks of that. In the model those two askings are `PageWakes`, which may come at any step. The minute doesn't move the
  page to a new day first (`MidnightTimer` is the step that asks without moving); `sync.test.ts` has that difference.
- With two people the model has the pages and the counts of one of them. `AuthGate.test.tsx` has the page of one that
  becomes the other's, and `web/e2e/two-people.spec.ts` has both in one browser, against the real server.
- A `localStorage` that is full or blocked is left out: here `stored` is the one copy, and it takes every count. In the
  code a count that the browser refuses stays in the memory of its page (`pending.ts`), which sends it like any other.
  No other tab sees it, and it is gone when the page is closed before it went up. `pending.test.ts` has that store, and
  `sync.replay.test.ts` two tabs of which one keeps such a count.
- Left out: a session that ends (the count stays, the page asks no more, and the next page sends it), a day before the
  first day, and what the server works out from the counts.
