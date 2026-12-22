# Task 19: Orangery opens without a signal

**Depends on:** tasks 12 and 17, and 18. All of them touch the sync or the sign-out.

**Builder:** Opus: it changes what the page trusts while it can't ask the server.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Opened without a network, Orangery shows only "Orangery can't be reached. Check your connection and try again." There
are no boxes to tap, so a bottle drunk in a place without a signal can't be counted. The README promises that it
"opens without a signal", and so does the wiki's status page.

The service worker does keep the page. But `AuthGate.tsx:14-15` draws the "can't be reached" screen for every session
status `error`, and the status is `error` whenever `/auth/session` can't be asked. The last Today answer isn't kept on
the device either. Task 2's closing note named the gap, and no brief took it.

That screen also stays when the network is back. In the walk it was still there eight seconds after an `online` event,
because only the button asks again.

## Decisions

All settled. None is open.

- **The device remembers two things after a good answer:** the signed-in username, and the last Today answer with the
  day this device had when it asked. Both live in `localStorage` beside the waiting counts.
- **When the session can't be checked, the remembered owner's page opens.** That means no network, no answer in time,
  or a status of 500 and up. The boxes come from the remembered answer, moved to today with `moveToDay`, with the
  waiting counts on top.
- **This opens no door.** The page shows only what this browser already showed, and every write still needs the
  session cookie.
- **A clear "signed out" always wins.** On a 401, on `signed_out` and on a sign-out both entries are deleted. The
  waiting counts stay, as they do today.
- **With nothing remembered, the "can't be reached" screen stays.** Both screens check the session again by
  themselves: on `online`, when the page is shown again, and every 30 seconds.
- **Plants and Account keep their own "can't be reached" message.** Coins are the server's to count.

## Files you OWN

- `web/src/features/auth/`, `web/src/features/today/`, `web/src/features/account/`, and new tests beside them
- `.claude/skills/verify-day-sync/`
- `README.md` (the Status paragraph and the line about the signal), `corpus/wiki/tracker.md`,
  `corpus/wiki/architecture.md`

## Files you must NOT touch

- `web/vendor/ward/`, the server, `web/public/sw.js`

## What to do

1. Write a small module that keeps, reads and forgets the two entries. Read them through the zod schema, so an entry
   from an older version is ignored.
2. Give the pages the owner from the gate, so that `TodayPage.tsx:97` no longer needs the status `signed_in`.
3. Let `createDaySync` start from the remembered answer. Follow the verify-day-sync skill.
4. Correct the README. Its Status still says "Early build" and that the boxes, the plant and the reminder are being
   built, and tasks 1 to 10 are done.

## Acceptance

- Unit tests: a network error and a 502 open the remembered boxes, a 401 opens the sign-in page and leaves nothing
  remembered, an entry from yesterday shows four empty boxes for today, and a broken entry is ignored.
- A browser test on the built page with the network off: it opens on today's boxes, a tap shows "Saved on this device,
  waiting to sync.", and the count is on the server a moment after the network is back, without a press.
- `npm run check` exits 0. Deploy step: web only, the owner's.
