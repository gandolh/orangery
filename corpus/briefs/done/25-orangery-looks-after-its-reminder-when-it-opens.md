# Task 25: Orangery looks after its reminder when it opens

**Depends on:** none. Task 12, which brought the push library's newer version, is built.

**Builder:** Sonnet: two small calls when the page opens, both with a pattern to follow.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the questions the improvements sweep left for the owner. The owner's answers, 2026-12-23: yes, a
reminder that is still among the notifications goes away when the day is full or over, when Orangery opens; and yes,
Orangery renews a lost reminder registration each time it opens. Line numbers are from that day.

## Context

It is 20:00 and the phone says "2 bottles left today". You open Orangery from its icon, tap the two boxes, and the
reminder is gone from the notifications. If you didn't, it is gone when you open Orangery the next morning. Today it
stays until you press it or wipe it away: only a tap on it closes it (`web/public/sw.js:225`).

The second part is a device the server has forgotten: the oldest one when the reminder is turned on on a sixth, or one
the server lost with its data. Its reminder comes back when you open Orangery. Today that happens only on the
Account page, because only the card there looks (`web/src/features/reminder/EveningReminder.tsx:115-118`).

Satchel does both for its own notifications: `web/src/push/shown.ts` closes the ones that are no longer true, and its
sign-in gate saves the device again.

## Decisions

All settled. None is open.

- **Today decides what "full" and "over" mean.** The Today page closes the reminder when the day it shows is full, with
  the taps that still wait to be sent counted in, and when the reminder is from an earlier day than the one it shows.
  It looks when it opens and each time the day or "full" changes, so a page left open overnight does it at midnight or
  when it wakes, and a day filled on the laptop does it on an open phone within a minute.
- **The worker writes down when it showed the notification** (`at`, in the `data` it shows, `sw.js:192`). The page works
  out the day from it with `dayOf`. The push has no day in it, and adding one there would need the server.
- **A reminder without `at`,** shown by the worker from before, goes only when the day is full.
- **Only the tag `orangery-reminder`.** The test push stays until you press it.
- **To renew means to save the browser's subscription on the server again,** with the library's `readPushState`, which the
  card uses. It runs once the server has said who is signed in (`checked` from `useOwner`), and again when the page
  comes back to the front, because an installed app on a phone is seldom loaded anew.
- **Only with the permission granted,** so a device that never had the reminder asks the server nothing.
- **A device whose browser has no subscription is left alone.** After "Remind me at 20:00" was turned off the browser is in
  the same state, and Orangery must not turn on again what a person turned off. The card says "Off for this device."
- **It says nothing,** whether it worked or not. The next opening tries again.

## Files you OWN

- `web/src/features/reminder/opening.ts`, `web/src/features/reminder/opening.test.ts` (both new),
  `web/src/features/reminder/index.ts`, `web/src/features/today/TodayPage.tsx`, `web/src/layout/AppShell.tsx`
- `web/public/sw.js` (`show`), `web/src/lib/sw.test.ts`, `web/e2e/reminder.spec.ts`
- `corpus/`

## Files you must NOT touch

- `web/vendor/`, `server/`, `shared/`, `web/src/features/today/useToday.ts` and `sync.ts` (a checked model covers them),
  `web/src/features/reminder/EveningReminder.tsx`

## What to do

1. `opening.ts` gets two functions: one that closes the reminder for a given day and "full", written like `closeWhere` in
   Satchel's `shown.ts` (no worker, no permission or no list means nothing happens), and one that renews.
2. Call the first from the Today page and the second from the shell, which is behind the sign-in gate.
3. Add `at` to both notifications the worker shows. The three tests in `sw.test.ts` that compare `data` whole get it
   too.
4. Bring `corpus/wiki/reminder.md` up to date: "The card" and "The service worker".

## Acceptance

- Tests: a reminder shown today stays at three bottles and goes at the fourth, also when the fourth is tapped without a
  network. One from yesterday goes at 0 bottles. One without `at` goes only when the day is full. The test push stays.
- Tests: with the permission granted and a subscription, one save goes out when the page opens and one when it comes back
  to the front. Without the permission, or without a subscription, none does. A server that fails shows nothing.
- In `reminder.spec.ts`, in the real browser with the real worker: the reminder of 20:00 is delivered, two taps fill the
  day, and `getNotifications()` is empty.
- In the same spec: the test deletes the device on the server (`DELETE /api/push/subscriptions`), loads Today anew, and
  the next reminder is sent to that device.
- `npm run check` exits 0, and `npm run test:e2e` passes. Deploy step: `orangery deploy`, web only, the owner's.

## Outcome

Built on 2026-12-24 in the commit ending in "(brief 25)". `opening.test.ts` runs the whole page in jsdom, and
`reminder.spec.ts` does both parts in the real browser with the real worker. Each rule was broken once, and a test failed.

- **On the Account page the device is saved twice:** once by the card, once by the shell. The second changes nothing.
- **A browser with the permission and no subscription asks for the server's public key** each time and stops there, since
  the library asks for the key before it looks at the subscription.
- **A reminder that arrives while Today already shows a full day stays** until the day or "full" changes: the page looks at
  those moments only. The server sends none for a day it knows is full, so this needs a fourth tap that still waited to
  be sent at 20:00.
- **In the browser test each evening is a day of its own,** because the server claims an evening once.
