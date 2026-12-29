---
summary: Where Orangery stands, as of 2026-12-30. Briefs 01 to 10 are built - three workspaces on Node 26.15.0, the API with ward-auth sign-in, the page on ui-sdk with its agent bridge, installable and opening offline; then the four boxes on the Bucharest day, an offline queue, the midnight move, the week strip and the streak; then coins, the seed shop and plants that grow, with a tab bar; then the 20:00 evening reminder by web push; then the mint in pixel art on a windowsill, the icon and a palette taken from the drawing, approved by the owner on 2026-12-17; then the other five plants drawn the same way, the placeholder gone and the shop showing seeds; then the push helpers from the vendored push library - with Ward's seed entry, the image build and a first real push on the Android phone left for the owner. A checked model of the day sync found five faults on 2026-12-22, briefs 13 to 17; 11 and 13 to 19 are built (the count waits while the server is down, a refusal leaves a newer tap, a page that was left stops writing, an older count never replaces a newer one, two tabs share what waits, a page whose Today was refused asks again, a tap in the morning no longer counts for yesterday, and Orangery opens on today's boxes without a signal), 12 and 23 are built (signing out ends the reminder in that browser, and a push that fails for a passing reason is tried again), and 20 to 22 and 24 too (a page left on the screen hears of the other device within a minute, a request without an answer ends after 15 seconds, the service worker keeps a whole page and opens it when the host fails, and Plants takes a thumb and a keyboard), 25 (a reminder that is no longer true leaves the notifications when Orangery opens, and the device is saved on the server again), 26 (a purchase whose answer was lost is looked up before the page says that it failed, and the fourth bottle gets its cheer after a lost answer), 27 (the page kept for opening without a signal is replaced by one update at a time, and only by a page of Orangery), 28 to 30 (a browser test that no longer hangs, one rule for what a failed request leaves open, and a page that can't read the server's answers says to reload it), 33 and 34 (a purchase whose time ran out is unknown, not failed, and a reminder that comes to a full day goes within a minute), 31 (a day the server fails on no longer holds up the bottles of the other days) and 32 (the plant cheers for a fourth bottle that another tab had to send again). On 2026-12-27 came 35 (an answer for Today no longer drops a reminder that is being shown), 36 (a streak or a new stage cheers once) and 37 (a tab that couldn't ask gets its boxes from the other tab). On 2026-12-29 came 38 (a purchase nobody answered says so) and 39 (the plant has all its drawings without a network). Since 2026-12-25 a request also says whose page it comes from. vps-deploy holds the stack brief. The order to build them in. The web is a ui-sdk trial the owner asked for in three apps.
updated: 2026-12-30
---

# Status

The days up to 2026-12-22 (briefs 01 to 07, 10 to 19 and 23) are in
[status-to-2026-12-22.md](status-to-2026-12-22.md).

## 2026-12-24: brief 25 built

The reminder leaves the notifications when the day is full or over, once Orangery is open, and a device the server has
forgotten gets its reminder back by opening Orangery. How: [reminder.md](reminder.md), "When Orangery opens". Left for
the owner: the web deploy.

## 2026-12-24: brief 26 built

A purchase or a move to the sill whose answer was lost is looked up before Orangery says how it went, and the plant cheers
for a fourth bottle that had to be sent again. How: [plants.md](plants.md). Left for the owner: the web deploy.

## 2026-12-24: brief 27 built

What opens without a signal is one version of Orangery, whole, also when an old and a new page arrive together right after
a deploy, and a hotel's sign-in page no longer takes its place. How: [architecture.md](architecture.md), "The service
worker". Left for the owner: the web deploy.

## 2026-12-24: brief 28 built

A browser test that hung on a busy machine now waits for the sign-in page to load before it closes it. Only the test
changed, so nothing is deployed.

## 2026-12-25: brief 29 built

The day sync and the Plants page judge a failed request by one rule, in the API module. Nothing a person sees changed.
Left for the owner: the web deploy.

## 2026-12-25: brief 30 built

A page from before a deploy that can't read the server's answers says to reload it, in place of "waiting to sync". How:
[tracker.md](tracker.md). Left for the owner: the web deploy. It helps from the first deploy after that one.

## 2026-12-25: brief 33 built

A purchase or a move to the sill that gets no answer within 15 seconds is no longer called a failure when the plant isn't
there yet: Orangery says that it didn't hear back, for the server may still do it. How: [plants.md](plants.md). Left for
the owner: the web deploy.

## 2026-12-25: brief 34 built

A reminder that comes while Today already shows a full day goes within a minute, or as soon as Orangery is in front. How:
[reminder.md](reminder.md). Left for the owner: the web deploy.

## 2026-12-25: brief 31 built

A day the server fails on no longer holds up the bottles of the other days: they go up in the same try, and the failed
one waits for the next. How: [tracker.md](tracker.md), "The sync and the offline queue". Left for the owner: the web
deploy.

## 2026-12-25: brief 32 built

The plant cheers on the page where the fourth bottle was tapped, also when its answer was lost and another tab has sent it
again. How: [plants.md](plants.md). Left for the owner: the web deploy.

## 2026-12-25: a request says whose page it comes from

Each request names the person its page is drawn for, and the server answers it only when that person is signed in. A count
waits for its owner otherwise, and the page asks who is signed in. Plants reads its list again once the session is
checked. How: [architecture.md](architecture.md), "Sign-in", and [tracker.md](tracker.md).

## 2026-12-27: brief 35 built

With Orangery open at 20:00 on a short day, an answer for Today no longer drops the reminder that the browser is just
showing. How: [reminder.md](reminder.md), "When Orangery opens". Left for the owner: the web deploy.

## 2026-12-27: brief 36 built

A streak or a plant's new stage no longer cheers twice when an earlier day's fourth bottle had to be sent again. How:
[plants.md](plants.md). Left for the owner: the web deploy.

## 2026-12-27: brief 37 built

With two tabs open, one that couldn't reach the server shows its boxes as soon as the other has an answer. How:
[tracker.md](tracker.md), "Opening without a signal". Left for the owner: the web deploy.

## 2026-12-29: brief 38 built

When the answer to a purchase is lost and the look at the plants is refused as somebody else's, Orangery says that it
didn't hear back once the page turns out to be the right person's. How: [plants.md](plants.md). Left for the owner: the
web deploy.

## 2026-12-29: brief 39 built

The service worker keeps every drawing when it installs, so the plant no longer vanishes from the windowsill when its mood
changes without a network. How: [architecture.md](architecture.md), "The service worker". Left for the owner: the web
deploy. A device that has Orangery now gets the drawings with the new worker, at its next visit with a network.

## 2026-12-30: brief 40 built

When the browser can't store a bottle, Today says "Not saved yet. Keep this page open until it syncs." in place of "Saved
on this device, waiting to sync.", and tries to store it again every 30 seconds. How: [tracker.md](tracker.md), "The sync
and the offline queue". Left for the owner: the web deploy.

## Roadmap

Build in this order; each brief names what it depends on.

| Brief | What | Waits on |
|---|---|---|
| 01 | the skeleton, Ward sign-in, an installable shell, on ui-sdk with its agent bridge (a trial) | done 2026-12-16 |
| 02 | four boxes, the Bucharest day, sync, the week strip and the streak | done 2026-12-16 |
| 03 | coins, the seed shop, plants that grow (placeholder drawings) | done 2026-12-16 |
| 06 | the 20:00 evening reminder | done 2026-12-16 |
| 04 | the mint drawn in pixel art (anidoodle), the look, a stop for the owner | done 2026-12-17 |
| 05 | the other five plants | done 2026-12-17 |
| 07 | the push helpers from the vendored push library | done 2026-12-20 |
| 10 | a checked model of the day sync, and charts of the main flows | done 2026-12-22 |
| 11 | a bottle waits when the server is restarting | done 2026-12-22 |
| 13 | a refused count leaves a newer one waiting | done 2026-12-22 |
| 14 | a page that was left stops writing | done 2026-12-22 |
| 15 | a page that could not read Today asks again | done 2026-12-22 |
| 16 | an older count never replaces a newer one | done 2026-12-22 |
| 17 | two tabs share what waits | done 2026-12-22 |
| 18 | a tap counts for the day it is made on | done 2026-12-22 |
| 12 | push 1.1.0, and a sign-out that ends the reminder | done 2026-12-22 |
| 23 | the reminder is tried again when the push service fails | done 2026-12-22 |
| 19 | Orangery opens without a signal | done 2026-12-22 |
| 25 | Orangery looks after its reminder when it opens | done 2026-12-24 |
| 26 | Orangery looks before it says that something failed | done 2026-12-24 |
| 27 | the kept page is replaced one at a time, and only by Orangery | done 2026-12-24 |
| 28 | the sign-out browser test waits for the sign-in page | done 2026-12-24 |
| 29 | what a failed request leaves open is judged in one place | done 2026-12-25 |
| 30 | a page that can't read the server's answers says to reload it | done 2026-12-25 |
| 33 | a purchase without an answer in time is not called a failure | done 2026-12-25 |
| 34 | a reminder that comes to a full day goes too | done 2026-12-25 |
| 31 | a day the server fails on holds up no other day | done 2026-12-25 |
| 32 | the plant cheers when another tab has sent the lost count | done 2026-12-25 |
| 35 | an answer for Today can't drop a reminder that is being shown | done 2026-12-27 |
| 36 | a streak or a new stage cheers once | done 2026-12-27 |
| 37 | a tab that couldn't ask gets its boxes from the other tab | done 2026-12-27 |
| 38 | a purchase nobody answered says so when the page was right | done 2026-12-29 |
| 39 | the plant has all its drawings without a network | done 2026-12-29 |
| 40 | Today says when a bottle isn't saved yet | done 2026-12-30 |

The web is built on ui-sdk rather than Base UI, a trial the owner started on 2026-12-12 in Orangery, Lectern and
Oriel ([decisions.md](decisions.md)); every brief that touches the web adds to the trial page brief 01 writes.

The deploy is vps-deploy's `orangery` stack brief, filed the same day; it can go out after 03 so
the owner uses the tracker while the art is drawn. The site's front page gets an Orangery card in
the same rollout.
