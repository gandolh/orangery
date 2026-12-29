---
summary: How Orangery's evening reminder works, as built on 2026-12-16. VAPID keys in .env from a key script (all three or none), a device's subscription saved per owner, a tick once a minute that from 20:00 Bucharest time claims a short day and then sends one high-urgency push per device, living until midnight, tried again for a while when the push service fails, the message for 1 to 4 bottles left, the Account page's card and its states, what signing out does, what the page does with the reminder when Orangery opens (it takes away one that is no longer true and saves the device again), the service worker's push and tap handlers, and what was tried on which browser (desktop Chromium with a stand-in push service; the Android phone is the owner's step). Read before changing the reminder, its time or its words.
updated: 2026-12-29
---

# The evening reminder

One push a day, at 20:00 Bucharest time, only when today has fewer than four bottles
([garden-rules.md](garden-rules.md), "The evening reminder"). The pipeline is Almanac's, with one
fixed time and none of Almanac's reminder fields. The server must be up at 20:00; the deploy
keeps it from sleeping.

## The keys

`npm run vapid-keys -w @orangery/server` makes a VAPID key pair and writes `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` into the repo's `.env` (mode 0600). It fills the empty
lines copied from `.env.example`, refuses to replace a pair it finds, and prints no key.
`--print` prints the three lines instead, for the deploy's secrets file. The subject it writes is
a placeholder `mailto:` address: replace it in `.env` with a contact the push services can reach.
Nothing with a key in it is committed.

`config.ts` takes all three or none. With none the reminder is off: the routes answer
`not_found` ("The evening reminder isn't set up on this server."), the tick doesn't start, and the
card says so. One or two set, or a key of the wrong shape, stops the server with a message that
names the setting and never its value.

## The routes

All behind the sign-in guard; writes from another origin are refused
(`server/src/features/push/routes.ts`).

| Route | What |
|---|---|
| `GET /api/push/key` | The public key, for the browser's subscription |
| `PUT /api/push/subscriptions` | Saves this device's subscription; an owner keeps 5, the oldest dropped |
| `DELETE /api/push/subscriptions` | Forgets one, by endpoint; works with the keys gone too |
| `POST /api/push/test` | Sends "The evening reminder is on" to each of the owner's devices; answers `{ sent }` |

An endpoint must be a push service's https URL (`isPushEndpoint` in shared), so a subscription
can't point the server at a host of the owner's network. Subscriptions live in
`push_subscriptions` (migration 3), one row per endpoint, gone with the account.

## The tick and its claim

`server/src/features/reminder/evening.ts`, started with the app when the keys are set.

- **Once a minute** it reads the clock. Before 20:00 on Bucharest's wall clock it does nothing.
- **From 20:00 to midnight**, for each owner with a device, it reads today's bottles. A short day
  is **claimed first** (`INSERT OR IGNORE` into `reminders_sent`, keyed by owner and day), then
  sent. A day already claimed is skipped, so a restart, a slow tick or a second process never
  sends twice. A crash between the claim and the send loses that evening's reminder instead.
- **A passing failure is tried again** (no answer, 429, or a status of 500 and up): 1, 5, 15, 30
  and 60 minutes after the try before it, so a service that stays down gets six tries, the last
  111 minutes after the first. Only the device that failed is tried, with the number and the
  lifetime worked out again. A try is dropped when the day is full, when the device is no longer
  subscribed, or at midnight, so a failure at 23:59 is the last one. The waiting tries are held in
  memory: a restart loses that evening's reminder for those devices. A push that arrived but whose
  answer was lost may come twice; the second replaces the first, since the tag is the same.
- **A server that starts after 20:00** still sends that day's reminder, if it is short, until
  midnight. A day filled before 20:00 gets nothing; a day undone after 20:00 gets one.
- **The push lives until midnight** (its TTL is the seconds to the next Bucharest midnight, 23
  or 25 hours on the nights the clocks change included), so a phone that comes online the next
  day gets nothing stale. It goes at **high urgency**, so a phone saving battery doesn't hold it,
  with a 10-second timeout.
- **A gone device**: a 404 or 410 from the push service deletes that subscription. Any other
  failure that isn't a passing one is logged and not tried again.
- **The helpers are the vendored `push` library's** (`server/vendor/push/`, `web/vendor/push/`):
  the sender, the delivery's outcome and, in the browser, the flow that reads the state and turns
  push on and off. `sender.ts`, `service.ts` and `push.ts` keep Orangery's TTL, urgency, log lines,
  worker URL and three calls to the server.
- Claims older than 30 days are pruned.

## The message

`reminderText` in `shared/src/push.ts`; the title counts bottles, the body litres.

| Left | Title | Body |
|---|---|---|
| 1 | 1 bottle left today | Half a litre to go before midnight. |
| 2 | 2 bottles left today | A litre to go before midnight. |
| 3 | 3 bottles left today | One and a half litres to go before midnight. |
| 4 | 4 bottles left today | Two litres to go before midnight. |

Every reminder has the tag `orangery-reminder`, so a second one would replace the first, and
opens Today (`/orangery/`). The test push has the tag `orangery-test`.

## The card

"Evening reminder" on the Account page (`web/src/features/reminder/`), one switch, "Remind me at
20:00", with its state under it. Permission is asked on the switch, never when the page loads.

| State | What it shows |
|---|---|
| Checking | "Checking this browser…" |
| Off | The switch off, "Off for this device." |
| Asking | "Asking this browser for permission…", the switch busy |
| On | The switch on, what it does, and "Send a test" |
| Blocked | The switch disabled, "Blocked by this browser.", and where to allow it (Android, computer or iPhone) |
| Not available | No keys on the server, a browser without push, or an iOS older than 16.4 |
| iPhone in Safari | Add Orangery to the Home Screen and turn it on there |
| Check failed | "Couldn't check the reminder." and Try again |

Turning on asks for permission, subscribes with the server's key, then saves; a save that fails
unsubscribes again. Turning off unsubscribes the browser and deletes on the server, and a server that
can't be reached doesn't stop it: the push service then answers 404 or 410 to the next message and
the server forgets the device. A device the server forgot is saved again when the card loads; if
that save fails the switch still says on, and the next check saves again. Since 2026-12-24 every page does the same,
not only the card ("When Orangery opens"). An agent can see the switch
but neither turn it nor send a test ([ui-sdk-trial.md](ui-sdk-trial.md)).

**The reminder belongs to the one who turned it on** (since 2026-12-29). The browser keeps that name in `localStorage`
under `orangery.reminder` (`holder.ts`). The switch writes it for the person who pressed. It goes when the switch is turned
off and when a sign-out has ended the reminder; a name that can't be written leaves no older one behind. Turning off asks
the server first whose the session is, as a sign-out does (`isSomebodyElses` in `push.ts`): when it is somebody else's,
nothing is unsubscribed, nothing is said, and the page asks who is signed in.

## When Orangery opens

Two calls in `web/src/features/reminder/opening.ts`. Neither says anything, whether it worked or not.

- **Today takes the reminder away** (`closeReminder`) when the day it shows is full, with the taps that wait to be sent
  counted in, or when the reminder is from an earlier day. On a full day it looks each time the sync has something new:
  at the fourth tap and within a minute of a day filled on another device. An open page asks every minute, with or without
  a network, so a reminder that comes to a day that is full already (the fourth bottle not sent yet) goes within a minute,
  or as soon as Orangery is in front. On a short day it looks when it opens and when its day changes, and no more (see
  below). The look asks the browser, not the server. The day of the reminder is `dayOf` the `at` its worker wrote down.
  One without `at`, from a worker before 2026-12-24, goes only on a full day. The test push stays until it is pressed.
- **Why a short day is looked at once** (since 2026-12-27): Chromium can drop a reminder from its list when the page asks
  for the list while the reminder is being shown. Measured in desktop Chromium with three bottles and Orangery open: when
  the page asked for Today in the moment of the push, 10 of 240 reminders were gone, and 2 of 240 when it asked 1 to 12
  ms later. The page had closed none of them. With one look a day it was 0 of 240 both times. A page that opens in the
  very moment the push comes can still lose it.
- **The shell saves the device again** (`renewReminder`, through the library's `readPushState`), for a device the server has
  forgotten: the oldest one when a sixth turned the reminder on, or one lost with the server's data. It runs once the
  server has said who is signed in, and each time the page comes back to the front. Without the permission it asks the
  server nothing. A browser without a subscription is left alone, since that is what turning the reminder off leaves.
- **A reminder that somebody else turned on is ended, not saved** (since 2026-12-29). The shell and the card both read it
  through `readReminder` in `push.ts`. When `orangery.reminder` has another name than the page's, it asks for the push key
  under the page's own name, and only an answer to that lets it unsubscribe the browser (`disablePush`) and drop the name.
  A page left behind is refused there, and one without a network hears nothing, so neither ends anything. When the browser
  can't unsubscribe, nothing is saved and the name stays for the next try; the card says "Couldn't check the reminder." The
  device's row on the server stays until the next push to it, which the push service answers with 404 or 410.
- **A browser without that name** (its reminder was turned on before the name was kept, or there was no room for it) is
  saved for whoever is signed in, and has that person's name from then on. Only the switch replaces a name.

## Signing out

Sign out asks the server first whether the session is still that of the person whose page it is on: `GET /api/push/key`,
which names that person as every request does and whose answer isn't used. On `other_account` it ends nothing, neither
the reminder nor the session, and the page goes to whoever is signed in, on Today. Any other answer, or none within two
seconds, lets the sign-out go on, so it works while the server is in trouble.

Then it ends this browser's reminder (`forgetPush`), while the session can still delete the
device, and waits at most two seconds for it. It also runs when the server can't be reached: the
browser is unsubscribed even if the sign-out itself then fails. Logging out has no time limit of its
own, so a server that takes the request and never answers still holds the page there. The name in
`orangery.reminder` goes once the browser has no subscription, and stays when it couldn't unsubscribe. A session that
ends any other way (it ran out, or was ended elsewhere) leaves both in place: the reminder goes on for the same person, and
the page of anybody else ends it.

## The service worker

`web/public/sw.js` shows a push's title and body with the 192 px icon, and a push that isn't one
of Orangery's as plain "Orangery" (a push that shows nothing counts against the site). It writes the
time it showed each one into the notification's `data` (`at`), for the page to read. A tap
focuses an Orangery window already on the push's page, else moves the focused one there, else
opens one. A window the worker can't move gets an `orangery:open` message and moves itself
(`web/src/lib/worker.ts`). Any URL outside Orangery becomes Today. A production build registers
the worker on load; the dev server's page registers it when the reminder is turned on.

## What was tried, on which browser

- **Unit tests** (2026-12-16): the tick at 19:59, 20:00 and 23:59 with today short and full, one
  send across a restart, a gone subscription deleted, the keys all or none, the message for 1 to
  4 left, the routes, and the worker's push and tap handlers run in a Node `vm`.
- **Desktop Chromium, 1280×800** (`web/e2e/reminder.spec.ts`): turn on, send the test, see the
  notification, tap it and land on Today; then the API's clock at 19:59 and 20:00 with two
  bottles, and the real tick sends exactly one "2 bottles left today". Three stand-ins, since no
  headless Chromium here can reach a push service:
  - Playwright's headless shell answers every notification permission with "denied", so the spec
    runs the full Chromium (`channel: "chromium"`) in its new headless mode, where a granted
    permission holds.
  - A subscription fails even there: an ordinary context refuses it ("permission denied") and a
    real profile can't reach Google's push servers. The page gets a stand-in `PushManager` with
    real-shaped keys, and the test API keeps what it would send (`GET /testing/pushes`).
  - The test hands each kept push to the page's real service worker through the DevTools
    protocol (`ServiceWorker.deliverPushMessage`) and reads `getNotifications()`. The tap
    dispatches the worker's own `notificationclick` from inside it; an untrusted event can move
    the window but not focus it, which is enough to land on Today.
- **The same spec, since 2026-12-24**: the reminder of 20:00 is delivered and gone after the two taps that fill the day,
  and a device deleted on the server gets the next reminder once Today was loaded anew. The worker's clock is set from
  inside it, since the API's clock and the page's don't move it.
- **Since 2026-12-29, with two people**: one turns the reminder on, the session becomes the other's without a sign-out, and
  the other sees it off, has no device on the server and gets nothing at 20:00.
- **Not yet tried**: a real push service, Chrome on Android and Safari on an iPhone. The first is
  the owner's step after the deploy: turn the reminder on from the Android phone and confirm the
  first 20:00 push arrives.
