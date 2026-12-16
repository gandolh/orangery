# Task 06: The evening reminder at 20:00

**Builder:** Sonnet: Almanac built the same push pipeline; this copies it with one fixed time.

**Before you start:** run `brief-board guide`.

**Depends on:** 02 (it reads today's count), and 01's service worker.

## Context

The owner asked for one reminder a day: at 20:00 Bucharest time, only if today has fewer than four
bottles ([garden-rules.md](../../wiki/garden-rules.md), "The evening reminder"). Almanac sends web
push today: read its `corpus/wiki/notifications.md`, `server/src/vapid-keys.ts`, its push routes and
tick, and `web/src/push/`. Copy the pipeline: VAPID keys in `.env` from a key script, subscriptions
stored per device, claim-before-send so a restart never sends twice, high urgency, a push-only
handler in the service worker, and the permission card's states. Orangery needs none of Almanac's
reminder fields or notification centre.

The server must be up at 20:00 for this to work; the deploy brief keeps it from sleeping.

## Files you OWN

- `server/src/` a push feature folder (keys, subscriptions, the 20:00 tick), the key script, its
  migration and tests; `server/package.json` (`web-push` at Almanac's pinned version)
- `web/src/` the push subscription code, the reminder card on the Account page, the service
  worker's push and click handlers
- `.env.example` (the three VAPID names, empty)
- `corpus/wiki/reminder.md` (new), `corpus/wiki/architecture.md`, `corpus/wiki/status.md`,
  `corpus/log.md`

## Files you must NOT touch

- `.env` beyond what the key script writes into it; never print a key
- `server/vendor/`, `web/vendor/`, `vendor/house-style/`

## What to do

1. **Keys.** A `vapid-keys` script as Almanac's: it writes the three lines into `.env` when they
   are missing, refuses to replace them, and has a `--print` mode for the deploy's secrets file.
   All three set or all three empty; empty means no reminder and the card says so.
2. **Subscriptions.** Routes to save and remove a device's subscription, behind the guard. A
   subscription the push service says is gone is deleted.
3. **The tick.** Once a minute the server checks whether it is 20:00 or later in Bucharest and
   today's reminder hasn't gone out. If today has fewer than four bottles it claims the day, then
   sends one push to each subscribed device: "2 bottles left today" (the count in words that read
   well for 1, 2, 3 and 4). A start after 20:00 still sends that day's reminder if it is short,
   until midnight. The time-to-live runs to midnight, so a phone that comes online the next day
   gets nothing stale.
4. **The page.** An "Evening reminder" card on the Account page: off, asking, on, blocked by the
   browser, not available (no keys or no support), with a test button that sends one push now. A
   tap on the reminder opens Today.
5. **`reminder.md`**: the keys, the routes, the tick and its claim, the message, the card's states,
   what was tried on which browser.

## Acceptance

- `npm run check` passes. Tests cover: the tick at 19:59, 20:00 and 23:59 Bucharest time, with
  today short and full; one send per day across a restart (the claim); a gone subscription
  deleted; the keys all-or-none; the message for 1 to 4 bottles left.
- A walk in desktop Chromium: turn the reminder on, send the test push, see it, tap it and land on
  Today. With a fake clock at 20:00 and two bottles, the real tick sends one push.
- The owner's step in the outcome: turn the reminder on from the Android phone after the deploy
  and confirm the first 20:00 push arrives.

## Outcome (2026-12-16)

Built in 480a03f, from Almanac's pipeline with one fixed time. `npm run vapid-keys -w
@orangery/server` writes the three VAPID lines into `.env` (0600), refuses to replace them, and
prints them with `-- --print`. `config.ts` takes all three or none. Migration 3 adds
`push_subscriptions` and `reminders_sent`. The `push` feature serves `GET /api/push/key`, `PUT` and
`DELETE /api/push/subscriptions` and `POST /api/push/test`, all behind the guard, and deletes a
subscription the push service answers 404 or 410. The `reminder` feature's tick runs once a minute:
from 20:00 Bucharest time it claims a short day, then sends one high-urgency push per device, "2
bottles left today" / "A litre to go before midnight.", with a TTL to midnight. On the web: an
"Evening reminder" card on Account, on ui-sdk's Switch, with the states off, asking, on, blocked,
not available (no keys, no support, old iOS), the iPhone's Home Screen note, a failed check, and
"Send a test". The service worker shows the push and opens Today on a tap. The switch and the test
are left out of the agent policy, so an agent is refused. Details: `corpus/wiki/reminder.md`.

**Tests:** 251 in 31 files (server 147, shared 33, web 71) and 11 Playwright. The brief's list is
covered: the tick at 19:59, 20:00 and 23:59 with today short and full; one send per day across a
restart; a gone subscription deleted; the keys all or none; the message for 1 to 4 bottles left.
The worker's push and tap handlers have their own tests in a Node `vm`.

**Checks run:** `npm run check` (exit 0). The walk in desktop Chromium at 1280 x 800, as
`web/e2e/reminder.spec.ts`: turn on, send the test push, see it among the worker's notifications,
tap it and land on Today; then the API's clock at 19:59 (nothing) and 20:00 with two bottles, where
the real tick sends exactly one push. No headless Chromium here reaches a push service, so the walk
uses three stand-ins, all named in the spec and in `reminder.md`:
- The full Chromium in new headless mode, because Playwright's headless shell always reports
  notifications as denied.
- A stand-in `PushManager` subscription, with the test API keeping the pushes it would send.
- Each push handed to the real service worker over the DevTools protocol, and the worker's own
  `notificationclick` dispatched from inside it.

The browser tests now run one spec at a time (`--workers=2` dropped): the specs share the test
API's clock, and two at once made the Today spec read the wrong day.

**Not done:** none of the brief. Untried: a real push service, Chrome on Android and Safari on an
iPhone.

**The owner's step:** after the deploy, set the three VAPID settings in the server's secrets file
(with a real contact as `VAPID_SUBJECT`), turn the reminder on from the Android phone, and confirm
the first 20:00 push arrives.

brief-board was not installed here.
