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
