# Log

## [2026-12-12] decision | Grill on the water tracker
The owner wants four half-litre bottles a day, tapped into four boxes that empty at midnight, and
something cute like Plant Nanny. Settled: a plant on a windowsill that grows on full days, pauses
and looks thirsty after a missed one and never dies; coins that grow with the streak buy five more
plants; a 7-day strip and the streak; one 20:00 reminder; one user, synced through a server with
Ward sign-in; plants drawn with sprite-gen and anidoodle after a one-plant pilot. Named Orangery.
See wiki/decisions.md and wiki/garden-rules.md.

## [2026-12-12] maintenance | Repo and corpus started
Empty repo with its GitHub remote. Spine pages (overview, status, decisions, garden rules,
glossary, open questions), routing and lint. Briefs 01-06 in todo; vps-deploy holds the stack
brief.

## [2026-12-12] todo | Brief 01 starts from versions without known faults

The dependency audit of 2026-12-12 found Almanac, whose files brief 01 copies, on a Node two security releases old. Brief 01 now names Node 24.24.0, `better-sqlite3` 13.2.0 and the newest house-style's lint pins.

## [2026-12-12] todo | brief 01 starts on Node 26.15.0

The owner asked to move every repo to Node 26, and npm with it. Nothing is built here, so [brief 01](briefs/done/01-skeleton-sign-in-and-an-installable-shell.md) starts on 26.15.0 and the npm 11.21.3 that comes with it. If a web test says `localStorage` is undefined, `execArgv: ["--no-experimental-webstorage"]` in the Vitest config is the cure: Node 26 has its own, and it hides happy-dom's.

## [2026-12-12] decision | The web starts on ui-sdk, a trial with its agent bridge

The owner asked to try Vercel's ui-sdk in Lectern, Oriel and Orangery, and to include its agent bridge in all three. This revisits the stack in decisions.md's first entry: Orangery has no code, so [brief 01](briefs/done/01-skeleton-sign-in-and-an-installable-shell.md) now lays the web down on ui-sdk `0.1.0-beta.25` (pinned exactly, a lint rule keeping its imports in the wrappers, the `csp-nonce` meta tag) with the bridge and its policy, and writes the trial page the later briefs add to. Its builder is now Opus. Measured first in copies of Lectern and Oriel: the parts typecheck and pass the checks, the bridge runs in jsdom, and the JS is about twice Base UI's for the same parts.

## [2026-12-16] done | Brief 01: the skeleton, sign-in and an installable shell

[Brief 01](briefs/done/01-skeleton-sign-in-and-an-installable-shell.md) is built in 961dba1: three workspaces on Node 26.15.0, the API on 8816 with the prefix stripped, sign-in through ward-auth, the page on ui-sdk `0.1.0-beta.25` with its agent bridge (an empty policy so far), a manifest, placeholder icons and a service worker that opens the shell offline. New pages: [architecture.md](wiki/architecture.md) and [ui-sdk-trial.md](wiki/ui-sdk-trial.md). Left for the owner: Ward's seed entry (no push access to that repo from here) and the image build.

## [2026-12-16] done | Brief 02: four boxes, the Bucharest day, sync and the week strip

[Brief 02](briefs/done/02-four-boxes-the-day-and-the-week-strip.md) is built in 987f488: the Bucharest day helper in shared, the `owners` and `days` tables, `GET /api/today` and `PUT /api/days/:day` (today and yesterday only), the four boxes, an offline queue that sends one count per day in order, the midnight move, the week strip and the streak. New page: [tracker.md](wiki/tracker.md). The browser tests now run against a test-only API entry with a settable clock.

## [2026-12-16] done | Brief 03: coins, the seed shop and plants that grow

[Brief 03](briefs/done/03-coins-the-seed-shop-and-plants-that-grow.md) is built in f3a7c69: migration 2 (owned plants, purchases, the sill, each full day's credit), coins and growth derived on every read so a late write reprices and an undo takes back, `GET`/`POST /api/plants` and `PUT /api/sill`, cheers on a write, the sill card, the Plants page with a purchase that asks the owner through the agent bridge, a tab bar, and one placeholder drawing behind `PlantPicture`. New page: [plants.md](wiki/plants.md).

## [2026-12-16] done | Brief 06: the evening reminder at 20:00

[Brief 06](briefs/done/06-the-evening-reminder.md) is built in 480a03f: the VAPID key script, migration 3 (push subscriptions and the day's claim), the push routes, a tick that from 20:00 Bucharest time claims a short day and sends one high-urgency push per device until midnight, the "Evening reminder" card on Account with a ui-sdk Switch, and the service worker's push and tap handlers. New page: [reminder.md](wiki/reminder.md). The desktop Chromium walk stands in for the push service, since none is reachable from a headless browser here. The browser tests now run one at a time. Left for the owner: turn it on from the Android phone after the deploy and confirm the first 20:00 push.

## [2026-12-17] done | Brief 04: the mint on the sill, and the look around it

[Brief 04](briefs/done/04-art-pilot-the-mint-on-the-sill-and-the-look.md) is built in 53a982f and approved by the owner on 2026-12-17 ("looks good"). The mint is pixel art drawn with anidoodle at three stages in three moods plus a cheer, as strips of eight frames, on a windowsill that follows the phone's light or dark theme. The sprout is the new icon. Today and Plants take every colour from the drawing, with leaf green as the one accent beyond the glaze-blue water. sprite-gen wasn't reachable and spritegen.io's generator needs paid credits, so anidoodle drew the plant too; [decisions.md](wiki/decisions.md) keeps a dated note under the art decision. New: [design.md](wiki/design.md), `DESIGN.md` with its sidecar, and `design/art/`. A new browser walk checks every stage and mood at both sizes in both themes.

## [2026-12-17] done | Brief 05: the other five plants

[Brief 05](briefs/done/05-the-other-five-plants.md) is built in 1551d5a to e7948eb. The aloe, the fern, the geranium, the lemon tree and the orange tree are drawn the mint's way with anidoodle, in its pot, each at three stages in three moods plus a cheer. Every film passes the gate 14 of 14, and the two trees share one citrus drawing. The placeholder drawing and its test are gone, and the seed shop shows each plant as its seed. `design/art/sheet.png` holds all 54 drawings, and `cut-strips.py` writes it. On Today only the sill plant's strips load, at most about 22 KB for any plant. The walk wrote the scratch database itself, because the test API credits every full day to the mint. [design.md](wiki/design.md) has each plant's bytes. Left: the deploy with the stack's first one. Also left: the owner's answer on the top bar, which the plant tiles paint over when Plants scrolls.

## [2026-12-20] done | Brief 07: the push helpers come from the vendored push library

[Brief 07](briefs/done/07-the-push-helpers-come-from-the-vendored-push-library.md) is built in f7d7d86. `push` 1.0.0 is vendored into the server and the page; `push.ts`, `sender.ts` and `deliver` run on it with Orangery's TTL, urgency, log lines and worker URL. The library gained a `deliverPush` overload for a send that needs its TTL, so `sender.ts` re-exports that type as `SendPush` and every importer keeps its type. 262 tests and the reminder spec pass, with no test file changed. Left: the deploy, with the stack's first one. See [reminder.md](wiki/reminder.md).

## [2026-12-21] done | Brief 08: the sign-in words, the sign-in form and the origin check come from Ward 1.3.0

[Brief 08](briefs/done/08-the-sign-in-words-the-sign-in-form-and-the-origin-check-come-from-ward-1-3-0.md) is built in 792136e. ward-auth 1.3.0 is vendored into the server and the page; the words come from `authMessages("Orangery")` (a cancelled sign-in reads "Sign-in cancelled."), `LoginView` runs on `useSignInForm`, and `crossOriginWrite` calls Ward's `sameOrigin`. No test file changed. Left: the deploy with `node cli.ts orangery all`.

## [2026-12-21] done | Brief 09: house-style 1.10.0, the vendored check and fast check

[Brief 09](briefs/done/09-house-style-1-10-0-the-vendored-check-and-fast-check.md) is built in 619b3f7. house-style 1.10.0 is synced, and `npm run check` and `check:fast` call the vendored scripts; the repo's own two copies are gone. Nothing deploys.

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. `npm run check` and the build pass.

## [2026-12-22] todo | Task 10 filed: a checked model of the day sync, and charts of the main flows

My-personal-skills read this repo for code whose steps can happen in more than one order. What qualifies: the day sync. The reading left three suspicions, none run yet. The brief also asks for `docs/user-flows.md` and takes house-style 1.11.0. See [the brief](briefs/done/10-a-checked-model-of-the-day-sync.md).

## [2026-12-22] todo | Tasks 11 to 12 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 11](briefs/done/11-a-bottle-waits-when-the-server-is-restarting.md), A bottle waits when the server is
  restarting: a 502 during a deploy no longer throws a queued bottle away.
- [Task 12](briefs/done/12-push-1-1-0-and-a-sign-out-that-ends-the-reminder.md), push 1.1.0, and a sign-out that ends
  the reminder: the on/off flow moves to the shared library, and signing out removes the subscription.

## [2026-12-22] done | Brief 10: a checked model of the day sync, and charts of the main flows

[Brief 10](briefs/done/10-a-checked-model-of-the-day-sync.md) is built in the commit ending in "(brief 10)", after d8714be for house-style 1.11.0. The skill `verify-day-sync` runs the day sync in every order and found five faults: the three suspicions, the third as two faults, and a page that stops asking after an unreadable answer. Each has a replay in `sync.replay.test.ts` and a brief: [13](briefs/done/13-a-refused-count-leaves-a-newer-one-waiting.md), [14](briefs/done/14-a-page-that-was-left-stops-writing.md), [15](briefs/done/15-a-page-that-could-not-read-today-asks-again.md), [16](briefs/done/16-an-older-count-never-replaces-a-newer-one.md) and [17](briefs/done/17-two-tabs-share-what-waits.md). The one to fix first is 16, with 13 before it. `docs/user-flows.md` has the four main flows. No product code changed. See [tracker.md](wiki/tracker.md).

## [2026-12-22] todo | Tasks 18 to 24 filed: a deeper improvements sweep

An agent read this repo and ran it on made-up data, and each finding was checked again in the code before it became a
brief. Nothing was built.

- [Task 18](briefs/done/18-a-tap-counts-for-the-day-it-is-made-on.md), A tap counts for the day it is made on: a page
  from last night moves to the new day before it takes a tap, so a morning tap no longer empties yesterday.
- [Task 19](briefs/done/19-orangery-opens-without-a-signal.md), Orangery opens without a signal: the installed app
  opens on today's boxes without a network, takes taps, and catches up by itself.
- [Task 20](briefs/done/20-a-page-left-open-hears-of-the-other-device.md), A page left open hears of the other
  device's bottles: an open page asks for Today once a minute, so a tap on it no longer counts from an old number.
- [Task 21](briefs/done/21-a-request-that-never-answers-ends.md), A request that never answers ends: a request without
  an answer ends after 15 seconds and counts as no network.
- [Task 22](briefs/done/22-the-worker-keeps-a-whole-page.md), The worker keeps a whole page and opens it when the host
  fails: a cut-off update no longer leaves a blank page, and the kept page opens when the host is down or silent.
- [Task 23](briefs/done/23-the-reminder-is-tried-again.md), The reminder is tried again when the push service fails:
  one failed push at 20:00 no longer costs the evening's reminder.
- [Task 24](briefs/done/24-the-plants-page-under-a-thumb-and-a-keyboard.md), The Plants page under a thumb and a
  keyboard: 44 px buttons on the phone, messages above the tab bar, and a focus that stays where the owner is.

Tasks 11 and 16 were extended the same day: an answer cut off halfway keeps the count, and a device whose clock runs
behind isn't refused for it.

## [2026-12-22] done | Brief 11: a bottle waits when the server is restarting

A 5xx, a 429 and a 2xx answer that can't be read are handled like a lost network, for a write and for `GET /api/today`.
The model of the day sync follows (`KeepsUnread`), and four replays of the old paths now pass as plain tests.

## [2026-12-22] done | Brief 13: a refused count leaves a newer one waiting

A refused write drops only the count that was sent; while a newer one waits, nothing is said. The `today` configs of the
day sync model have `RefusalKeepsNewer`.

## [2026-12-22] done | Brief 16: an older count never replaces a newer one

A count is sent with the time it was set, `days.changed_at` holds that time, and the server answers an older one with
409 `older_count`. No migration: the column keeps its format. Of the model's findings, `today` and `today-tabs-order`
now hold, and their two replays pass as plain tests. Filed with it:
[a write the page can never finish holds up the sync](todos/a-write-that-never-goes-through-holds-up-the-sync.md).

## [2026-12-22] done | Brief 14: a page that was left stops writing

A stopped sync returns as soon as its request is answered: it writes nothing and says nothing, and the next page sends
the count again. `today-left` and `today-left-lost` hold, and their two replays pass as plain tests. Only two tabs still
break a rule (brief 17). [Brief 15](briefs/done/15-a-page-that-could-not-read-today-asks-again.md) was corrected: brief
11 had closed both of its paths, and what is left is a Today the server refuses.

## [2026-12-22] done | Brief 17: two tabs share what waits

`localStorage` is the one copy of the counts that wait, and a `storage` event tells the other tabs. `today-tabs` holds,
so no `today` config breaks a rule any more. A second replay changed with it: a tab that wakes after the other has sent
its count asks for Today. After the deploy every open tab needs a reload; the outcome note has the one case that loses a
count until then.

## [2026-12-22] done | Brief 15: a page that could not read Today asks again

Every `GET` of Today that fails is tried again after 30 seconds, except when the session has ended. The model has the
refusal as a step of its own, and `refused-get` keeps the old code. All five faults the model found are fixed.

## [2026-12-22] done | Brief 18: a tap counts for the day it is made on

A page whose day is over moves to the new day before it asks the server, counted on the device's own clock, and the tap
that finds it there counts nothing. The question to a server that is behind goes from every 5 seconds to once an hour.
The day sync model has a sixth rule, `TapCountsForItsDay`; `yesterdays-boxes` keeps the old code.

## [2026-12-22] done | Brief 12: signing out ends the reminder

The Account page's card reads, turns on and turns off push through the vendored `push` 1.1.0 library. Sign out ends
this browser's subscription first and waits at most two seconds for it. Logging out itself still has no time limit.

## [2026-12-22] done | Brief 23: the reminder is tried again

A push that fails with no answer, 429 or a 5xx is tried again after 1, 5, 15, 30 and 60 minutes, for that device
alone, while the day lasts and is short. The waiting tries are in memory only.

## [2026-12-22] done | Brief 19: Orangery opens without a signal

The browser remembers who was signed in and the last Today answer. While the server can't be asked, Today opens from them,
moved to today, and sends nothing until the session is checked, which the page does by itself. A sign-out, a 401 and a
"signed out" delete both entries. The day sync model has a seventh rule, `OpensWithoutASignal`; `no-boxes` keeps the old
code. `offline.spec.ts` is the first browser test on the built page. The README's Status no longer says "Early build".

## [2026-12-23] done | A tab left signed in sends nothing under another session

From a review of brief 19. A tab reads the stored owner before each request of the day sync and sends nothing once
another tab has signed someone else in, or signed out; it asks who is signed in instead. Plants, opened offline, reads
its list again once the session is checked. A storage write that fails removes the older entry.

## [2026-12-23] done | Brief 20: a page left open hears of the other device's bottles

A page on the screen asks for Today every 60 seconds and when its window gets the focus. Counts are still set, not added.

## [2026-12-23] done | Brief 21: a request that never answers ends

Every request of the page and of the sign-in client ends after 15 seconds and counts as no network. A session check that
answers 200 with something that isn't JSON does the same.

## [2026-12-23] done | Brief 22: the worker keeps a whole page and opens it when the host fails

The service worker stores a new page only after its files, opens the kept one on a 500 or after 4 seconds of silence, and
keeps each drawing once shown.

## [2026-12-23] done | Brief 24: the Plants page under a thumb and a keyboard

The small buttons are 44 px high on phones, a message sits above the tab bar, and the focus goes to what took a button's
place after a purchase, a Cancel or a move to the sill.

## [2026-12-23] todo | Tasks 25 to 27 from the owner's answers and a review

25: Orangery takes its reminder away once the day is full or over, and renews the device's registration when it opens.
26: it looks before it says that a purchase failed, and the cheer comes after a lost answer too. 27: the kept page is
replaced one at a time. All web only; 27 comes after 25.

## [2026-12-24] done | Brief 25: Orangery looks after its reminder when it opens

Today closes the evening reminder when the day is full or the reminder is from an earlier day; the worker writes down when
it showed it. Each page saves the browser's subscription on the server again when it opens and when it comes back to the
front.

## [2026-12-24] done | Brief 26: Orangery looks before it says that something failed

After a lost answer the Plants page loads the plants before it says anything: the plant is there, or it wasn't bought, or
Orangery didn't hear back. A fourth bottle that is sent again after a lost answer gets its cheer, worked out on the page.

## [2026-12-24] todo | What the reminder and lost-answer briefs left

Five things the builder of briefs 25 and 26 saw and did not change, and what those briefs did not try.
[Todo](todos/what-the-reminder-and-lost-answer-briefs-left.md).

## [2026-12-24] done | Brief 27: the kept page is replaced one at a time, and only by Orangery

The service worker's updates of the kept page run one after the other under a Web Lock, with 15 seconds for each file, so
an old and a new page that arrive together no longer delete each other's files. An answer that names no file under
`/assets/` is shown and not kept. The sign-out browser test can hang on a busy machine, which is
[a todo](todos/the-sign-out-browser-test-can-hang.md).

## [2026-12-24] filed | Brief 28: the sign-out browser test waits for the sign-in page

From the todo that brief 27 left: the test closes the page while the sign-in page still loads, and Chromium can drop that
close. It waits for the `load` event first. Only the test changes.
[The brief](briefs/done/28-the-sign-out-browser-test-waits-for-the-sign-in-page.md).

## [2026-12-24] done | Brief 28: the sign-out browser test waits for the sign-in page

The test waits for the sign-in page's `load` event before it closes the page. Of 60 runs on a busy machine, 8 hung
before and none after. The todo "The sign-out browser test can hang" is done.

## [2026-12-24] todo | Tasks 29 to 34 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 29](briefs/done/29-what-a-failed-request-leaves-open-is-judged-in-one-place.md), What a failed request leaves
  open is judged in one place: one rule in the API module says whether a failed request may have worked, for a count
  and for a purchase
- [Task 30](briefs/done/30-a-page-that-cant-read-the-answers-says-reload-it.md), A page that can't read the server's
  answers says to reload it: a page from before a deploy that can't read the server's answers says to reload it
  instead of waiting to sync
- [Task 31](briefs/done/31-a-day-that-fails-no-longer-holds-up-the-other-days.md), A day the server fails on no longer
  holds up the other days: a count the server fails on is set aside for that try, and the counts of the other days go
  up
- [Task 32](briefs/done/32-the-plant-cheers-when-another-tab-sent-the-lost-count.md), The plant cheers when another
  tab has sent the lost count: the plant cheers for a fourth bottle whose answer was lost, also when another tab sent
  it again
- [Task 33](briefs/done/33-a-purchase-without-an-answer-in-time-is-not-called-a-failure.md), A purchase without an
  answer in time is not called a failure: a purchase whose 15 seconds ran out is unknown, not failed, when the plant
  isn't on the shelf yet
- [Task 34](briefs/done/34-a-reminder-that-comes-to-a-full-day-goes-too.md), A reminder that comes to a full day goes
  too: Today looks for a reminder that is no longer true with every answer, so one that comes to a full day goes
  within a minute

## [2026-12-25] done | Brief 29: what a failed request leaves open is judged in one place

`mayBeDone` in `web/src/lib/api.ts` says whether the server may have done what a failed request asked. The day sync and
the Plants page both use it, and `asApiError` moved there too. Nothing behaves differently.

## [2026-12-25] done | Brief 30: a page that can't read the server's answers says to reload it

An answer that is JSON and doesn't fit the page's schema has a code of its own, `unknown_answer`. While a count waits for
that reason, Today says "Orangery sent an answer this page doesn't understand. Reload it." where the waiting line stands.
The count stays on the device and is sent again as before.

## [2026-12-25] done | Brief 33: a purchase without an answer in time is not called a failure

When the page's 15 seconds run out and the plant isn't on the shelf yet, Orangery says that it didn't hear back, for the
server may still do it. The same goes for the sill. `wiki/status.md` was full, so its days up to 2026-12-22 moved to
[a page of their own](wiki/status-to-2026-12-22.md).

## [2026-12-25] done | Brief 34: a reminder that comes to a full day goes too

Today looks for a reminder that is no longer true each time the sync has something new, not only when the day or "full"
changes. One that comes while the fourth bottle is still unsent goes within a minute.

## [2026-12-25] done | Brief 31: a day the server fails on no longer holds up the other days

A count that the server answers with its own 500 is set aside for that try, and the counts of the other days go up. It
stays on the device with its set time, the waiting line stays, and the next try starts with it again. The checked model
has the new rule. The stored counts have a file of their own, `web/src/features/today/pending.ts`.

## [2026-12-25] done | Brief 32: the plant cheers when another tab has sent the lost count

The answer to a question for Today is now looked at for a missed cheer too. When another tab has sent the fourth bottle
whose answer was lost, the page it was tapped on cheers once, with its next answer. A third bottle, a fourth that was
taken back and a later count bring none.

## [2026-12-25] todo | What briefs 31 and 32 left

Three small things about reminders, cheers and the model. See [the todo](todos/what-briefs-31-and-32-left.md).

## [2026-12-25] done | A request says whose page it comes from

Each request of the page names the person it is drawn for, in the header `X-Orangery-Owner`. The server answers
`other_account` when somebody else is signed in, and does nothing. The page then asks who that is. A waiting count stays
for its owner, and goes up when they sign in again. A request without the header goes by the session alone.
Plants reads its list again when the session has been checked, and not when it is in doubt. The checked model of the day sync
has two people in one browser now, and `web/e2e/two-people.spec.ts` walks them.

## [2026-12-25] maintenance | ward-auth 1.4.0

`server/vendor/ward/` and `web/vendor/ward/` hold ward-auth 1.4.0, byte for byte the libraries repository's copy. No
code of Orangery changed: its one public route is named by its pattern. It deploys with the next change.

## [2026-12-27] todo | Tasks 35 to 37 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-27 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 35](briefs/done/35-an-answer-for-today-no-longer-drops-a-reminder-being-shown.md), An answer for Today can't
  drop the evening reminder while it is being shown: on a short day the page looks among the notifications only when
  it opens and when its day changes.
- [Task 36](briefs/done/36-a-streak-or-a-new-stage-cheers-once.md), A streak or a new stage cheers once, also when an
  earlier count is sent again: a cheer for a count whose answer was lost no longer repeats one that has played since.
- [Task 37](briefs/done/37-a-tab-that-could-not-ask-gets-its-boxes-from-the-other-tab.md), A tab that couldn't ask for
  Today gets its boxes as soon as another tab has an answer: a tab with no answer yet takes the one another tab was
  given, and the model has a config with two tabs for it.

## [2026-12-27] done | Brief 35: an answer for Today can't drop a reminder that is being shown

On a day that isn't full, Today looks among the notifications when it opens and when its day changes, no longer with every
answer. In desktop Chromium 10 of 240 reminders were lost when the page asked in the moment of the push, and none with the
change. A full day is looked at with every answer, as before.

## [2026-12-27] done | Brief 36: a streak or a new stage cheers once

When the server stores a fourth bottle and then fails, the page works its cheer out once the count was sent again. It
could then repeat a streak or a new stage that the next day's fourth bottle had cheered for meanwhile. Now that count
gets the fourth bottle's cheer.

## [2026-12-27] done | Brief 37: a tab that couldn't ask gets its boxes from the other tab

A tab whose first question for Today failed shows the answer that another tab was given, as soon as the browser tells it,
and asks nothing for that. Before, it had nothing to tap for up to half a minute. The checked model of the day sync has two
more runs, with two tabs: `today-tabs-boxes` holds, and `no-boxes-tabs` keeps the old code and breaks.

## [2026-12-28] done | Sign out asks first whose session it is

"Sign out" ends the session and this browser's reminder of the person whose page it is on. It asks the server first, with a
request that names that person. When somebody else is signed in, nothing is ended and the page opens that person's Today.
Without an answer within two seconds the sign-out goes on. `web/e2e/two-people.spec.ts` walks it.

## [2026-12-28] done | An action keeps the name it started with

Turning the reminder on or off, its test, its renewal, a sign-out and a purchase take the name of the page's owner when
they start, and every request they send names that person. `apiRequest` has an option for it, and `pushFor` gives the push
library an app for one owner. When the server refuses the name, the action ends without a message, since the page is
another person's by then.

## [2026-12-28] done | A refused purchase says so when the page was right

When the server takes a purchase or a move to the sill for somebody else's, the page asks who is signed in. When that is
its own person after all, it says "The fern wasn't bought" or "The fern stayed on the shelf", once and without a reason.
When it is somebody else, or nobody, it says nothing.

## [2026-12-28] done | The sign-in page hears of a sign-in in another tab

A tab on the sign-in page asks who is signed in when another tab writes a name, and each time it is shown again. It opens
the pages of whoever that is, without a reload. It has no timer. While it asks, and when the answer is "nobody" or doesn't
come, the page and what was typed in it stay as they are.

## [2026-12-28] done | A tap counts also when the browser can't store it

When the browser refuses to store a count, the remembered Today answer goes to make room for it, and nothing else does. A
count that is refused even then stays in the page's memory, beside what is stored, and goes up like any other. The first
save that works puts everything back into the browser's storage. A count that is only in memory is lost when the page is
closed before it went up. The checked model of the day sync leaves that memory out, and its skill says so.

## [2026-12-28] done | A username stays as it is

The server has no route that changes a username: `allowRename` of the session library is off. A browser keeps the counts
that wait under the person's name, and each request names its person, so a page for a new name would have to move those
counts first.

## [2026-12-29] todo | Tasks 38 to 40 filed: the open todos, sorted

Every open todo was read against today's code. What was already repaired is closed, what waits on something outside
stays, and the rest became these briefs. Nothing was built.

- [Task 38](briefs/done/38-a-purchase-nobody-answered-says-so.md), A purchase nobody answered says so when the page
  was right: a purchase whose answer was lost and whose second look was refused is no longer passed over in silence.
- [Task 39](briefs/done/39-the-plant-has-all-its-drawings-offline.md), The plant has all its drawings without a
  network: the service worker keeps every drawing at its install, so the plant doesn't vanish when a mood is new and
  there is no network.
- [Task 40](briefs/done/40-today-says-when-a-bottle-isnt-saved-yet.md), waits for its drawing, Today says when a
  bottle is not saved yet: a count that only the open page holds has a line of its own in place of "Saved on this
  device".

## [2026-12-29] done | Brief 38: a purchase nobody answered says so when the page was right

When the answer to a purchase or a move to the sill is lost, the page looks at the plants. When that look is refused as
somebody else's and the page's owner is signed in after all, the page now says "Orangery didn't hear back", once, as it
does when the look fails in any other way. Before, it said nothing.

## [2026-12-29] done | Brief 39: the plant has all its drawings without a network

The service worker keeps all 74 drawings when it installs, after the page and its files. Before, it kept a drawing once it
had been shown, so the plant vanished without a network when its mood was new to the device, with the fourth bottle of the
first day for example. A drawing that can't be had doesn't stop the install.

## [2026-12-29] done | Today stays open after a tap on a full device without a server

A page keeps the last Today answer in its memory beside the stored one. When a count that waits takes the place of that
entry, the boxes stay on the screen without a server, and are there again after a visit to Plants. The memory counts only
while the browser has its owner's name, goes when the entries are forgotten, and ends with the page.

## [2026-12-29] done | The evening reminder belongs to the one who turned it on

The browser keeps the name of the person who turned the reminder on (`orangery.reminder`). It goes on for that person, also
after a session that ran out. When somebody else is signed in, their page ends it in this browser and their card says "Off
for this device."; a browser without a name gets the present person's. Turning the switch off asks first whose the session
is.

## [2026-12-30] unblocked | Task 40: the owner's yes to the drawing

[Task 40](briefs/done/40-today-says-when-a-bottle-isnt-saved-yet.md) is free to build. The owner approved the words as
drawn: "Not saved yet. Keep this page open until it syncs." The pictures, their README and the sketch are in
`design/40-today-says-when-a-bottle-isnt-saved-yet/`. Moved from `blocked/` to `todo/`.

## [2026-12-30] done | Brief 40: Today says when a bottle is not saved yet

When the browser refuses to store a count that waits, the line under the boxes says "Not saved yet. Keep this page open until
it syncs." in place of "Saved on this device, waiting to sync." The page tries to store it again each time it asks, so every
30 seconds, and the old sentence is back once that works. A page that doesn't know yet whose session it has does the same.

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
