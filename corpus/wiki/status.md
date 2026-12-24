---
summary: Where Orangery stands, as of 2026-12-25. Briefs 01 to 10 are built - three workspaces on Node 26.15.0, the API with ward-auth sign-in, the page on ui-sdk with its agent bridge, installable and opening offline; then the four boxes on the Bucharest day, an offline queue, the midnight move, the week strip and the streak; then coins, the seed shop and plants that grow, with a tab bar; then the 20:00 evening reminder by web push; then the mint in pixel art on a windowsill, the icon and a palette taken from the drawing, approved by the owner on 2026-12-17; then the other five plants drawn the same way, the placeholder gone and the shop showing seeds; then the push helpers from the vendored push library - with Ward's seed entry, the image build and a first real push on the Android phone left for the owner. A checked model of the day sync found five faults on 2026-12-22, briefs 13 to 17; 11 and 13 to 19 are built (the count waits while the server is down, a refusal leaves a newer tap, a page that was left stops writing, an older count never replaces a newer one, two tabs share what waits, a page whose Today was refused asks again, a tap in the morning no longer counts for yesterday, and Orangery opens on today's boxes without a signal), 12 and 23 are built (signing out ends the reminder in that browser, and a push that fails for a passing reason is tried again), and 20 to 22 and 24 too (a page left on the screen hears of the other device within a minute, a request without an answer ends after 15 seconds, the service worker keeps a whole page and opens it when the host fails, and Plants takes a thumb and a keyboard), 25 (a reminder that is no longer true leaves the notifications when Orangery opens, and the device is saved on the server again), 26 (a purchase whose answer was lost is looked up before the page says that it failed, and the fourth bottle gets its cheer after a lost answer), 27 (the page kept for opening without a signal is replaced by one update at a time, and only by a page of Orangery), and 28 to 30 (a browser test that no longer hangs, one rule for what a failed request leaves open, and a page that can't read the server's answers says to reload it). vps-deploy holds the stack brief. The order to build them in. The web is a ui-sdk trial the owner asked for in three apps.
updated: 2026-12-25
---

# Status

## 2026-12-12: started

The owner asked for a water tracker in the spirit of Plant Nanny and was grilled on it the same
night (nine questions, one at a time). The answers are in [decisions.md](decisions.md),
[garden-rules.md](garden-rules.md) and [glossary.md](glossary.md). The repo has its GitHub remote
and no code.

## 2026-12-16: brief 01 built

The skeleton is in: three workspaces, the API on 8816 (with and without `/orangery-api`), a password
sign-in and "Sign in with Ward" through the vendored ward-auth, and the page at `/orangery/` on
ui-sdk with a sign-in gate, a placeholder Today and the account page. It installs from Chrome and
opens offline after one visit. How it fits together: [architecture.md](architecture.md); the
trial's evidence so far: [ui-sdk-trial.md](ui-sdk-trial.md).

Left for the owner: Ward's local seed entry (the brief's outcome has the exact line) and a first
image build where Docker Hub and Alpine's mirror are reachable.

## 2026-12-16: brief 02 built

Today works: four boxes for the Bucharest day, the count, the week strip and the streak. Taps
made offline wait on the device and go up when the signal is back; a page left open empties its
boxes at midnight. How: [tracker.md](tracker.md).

## 2026-12-16: brief 03 built

The plants work, with plain placeholder drawings: full days pay coins by their place in the
streak, the coins buy the five other plants in the seed shop, and only the plant on the sill grows,
a seed, then a sprout at 3 full days and full at 10. It looks happy on a full day and thirsty after
a short one. A tab bar on the phone holds Today, Plants and Account. How:
[plants.md](plants.md).

## 2026-12-16: brief 06 built

The evening reminder works: on a day short of four bottles, each device the owner turned it on
for gets one push at 20:00 Bucharest time, "2 bottles left today", and a tap opens Today. The
switch is on the Account page. How: [reminder.md](reminder.md). Left for the owner: the VAPID
settings in the deploy's secrets, then turning it on from the Android phone and seeing the first
20:00 push arrive.

## 2026-12-17: brief 04 built

The mint is drawn: pixel art at three stages in three moods with a cheer, standing on a windowsill
that is day or night as the phone's theme is, and the sprout in its pot is the icon. Today and Plants
take their colours from the drawing. The owner approved the look the same day ("looks good"). How:
[design.md](design.md); the system: `DESIGN.md`; the drawings: `design/art/README.md`.

## 2026-12-17: brief 05 built

All six plants are drawn. The aloe, the fern, the geranium, the lemon tree and the orange tree join
the mint, in its pot, each at three stages in three moods with a cheer. The placeholder drawing is
gone, and the seed shop shows each plant as its seed. A first visit to Today fetches at most about
22 KB of art with any plant on the sill. How: [design.md](design.md). Left for the owner: the deploy,
with the stack's first one.

## 2026-12-20: brief 07 built

The push helpers come from the vendored `push` 1.0.0 library, in the server and the page, with no
change anyone sees: the same reminder at the same time, in the same words. How:
[reminder.md](reminder.md). Left for the owner: the deploy, with the stack's first one.

## 2026-12-22: brief 10 built

A TLA+ model runs the day sync in every order, and `npm run check` fails when that code changes under it. It found five
faults, each with a test that replays it and a brief: 13 to 17. The one that costs the most is 16, where an old count
from one device replaces a newer one from another; it needs 13 first. No product code changed. The four main flows are
charts in `docs/user-flows.md`. How: [tracker.md](tracker.md).

## 2026-12-22: brief 11 built

A count stays on the phone and is sent again when the server is down or busy, or when its answer can't be read; before,
a restart of the app could cost a bottle. How: [tracker.md](tracker.md). Left for the owner: the web deploy.

## 2026-12-22: brief 13 built

A refused count no longer takes a newer tap for the same day with it. Left for the owner: the web deploy.

## 2026-12-22: brief 16 built

A count carries when it was set, and the server refuses one that is older than what it has. A bottle set on the phone
without a network in the morning no longer replaces the laptop's count from noon; the page says so and shows the newer
one. How: [tracker.md](tracker.md). Left for the owner: the deploy, server and web together.

## 2026-12-22: brief 14 built

A page that was left for Plants or Account does nothing with an answer that comes late, so it can't write over a count
set after it. Left for the owner: the web deploy, which brief 16's covers.

## 2026-12-22: brief 17 built

Two tabs of one browser share the counts that wait, so one can't wipe or send again what the other has changed, and a
tap in one shows in the other. How: [tracker.md](tracker.md). Left for the owner: the web deploy, which brief 16's
covers, and then a reload of every open Orangery tab.

## 2026-12-22: brief 15 built

A page whose request for Today was refused asks again after 30 seconds, so a tap made meanwhile goes up by itself. With
it all five faults the model found are fixed. Left for the owner: the web deploy, which brief 16's covers.

## 2026-12-22: brief 18 built

A page still open from last night moves to the new day before it asks the server, so a tap in the morning can't take a
bottle back from yesterday. The first tap on last night's boxes only moves the page. How: [tracker.md](tracker.md). Left
for the owner: the web deploy, which brief 16's covers.

## 2026-12-22: brief 12 built

Signing out turns the evening reminder off in that browser, and the Account page's card uses the push library's
own flow (`push` 1.1.0). Turning the reminder off now works when the server can't be reached. How:
[reminder.md](reminder.md). Left for the owner: the web deploy.

## 2026-12-22: brief 23 built

A reminder that the push service didn't take, because it was busy or out of reach, is tried again that evening for that
device alone. How: [reminder.md](reminder.md). Left for the owner: the server's deploy.

## 2026-12-22: brief 19 built

Orangery opens on today's boxes without a signal, or while the server is down, from the last answer this browser was
given, and takes taps. It checks the session again by itself, and only then sends what waits. A sign-out leaves nothing
to open. How: [tracker.md](tracker.md), "Opening without a signal". The plant and the windowsill are missing on that page
until brief 22 keeps the drawings. Left for the owner: the web deploy, which brief 16's covers.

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

The web is built on ui-sdk rather than Base UI, a trial the owner started on 2026-12-12 in Orangery, Lectern and
Oriel ([decisions.md](decisions.md)); every brief that touches the web adds to the trial page brief 01 writes.

The deploy is vps-deploy's `orangery` stack brief, filed the same day; it can go out after 03 so
the owner uses the tracker while the art is drawn. The site's front page gets an Orangery card in
the same rollout.
