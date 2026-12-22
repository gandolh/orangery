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

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 19)". The two entries are `orangery.owner` and `orangery.today`, in
`web/src/features/auth/remembered.ts`. The browser test is `web/e2e/offline.spec.ts`, on a build of the page that the
Playwright config now serves.

**Until the session is checked, Today sends nothing.** The brief left this open. The page would otherwise send the counts
with whatever cookie the browser has, before anyone knows whose it is. The check runs first, and the counts follow at once.

**Why the page can't show more than this browser showed before.** An owner is remembered only for a session answer
(`web/src/features/auth/session.ts:31`). An answer is kept only when a page was given it, and only while that page's owner
is the remembered one (`remembered.ts:53`). The page opens only when both entries name the same person
(`remembered.ts:70`). A sign-out deletes both before its first request and again after the answer, whatever that was
(`web/src/features/account/actions.ts:23` and `:28`). Two things follow from the decision: the remembered page has no time
limit, and a session that ended elsewhere is only heard of when the server answers.

What happens in the cases that were thought through:

- **Someone else signs in while the first person's bottles wait.** The bottles stay on the device under the first
  person's name, aren't sent, and go up when that person signs in again, if their day is still open. A remembered page
  that is open then becomes the other person's.
- **The answer is "signed out" just after a tap.** The sign-in page opens, both entries are gone, and the tap waits.
- **The day changes while the page is offline.** The boxes empty. The count for yesterday still waits and goes up until
  the second midnight; after that the page says that it wasn't saved.
- **Two tabs, and only one got its answer.** The other shows the new boxes at once, from what both share, and still sends
  nothing. Its own check follows within 30 seconds.
- **A server that answers 502 for an hour and then 401.** The boxes stay and take taps, with a question every 30 seconds
  while the page is on the screen. Then the sign-in page opens, and the taps wait.

**One step was built differently.** The sync starts from the remembered answer only when the server can't be asked. A page
that can ask shows "Loading today…" as before. With the old answer on the screen first, a tap in that moment would count
from an old number and could take back a bottle from another device.

What else changed, or stays as it is:

- "No answer in time" has no limit yet: that is task 21's. When its limit ends a request, the remembered page opens. Until
  then a server that never answers shows "Loading…".
- The plant and the windowsill are missing on a page opened offline. The service worker doesn't keep the drawings; task 22
  has that.
- A sign-out without a connection says that it couldn't sign out, as before. The browser has then forgotten the
  owner, so Orangery doesn't open offline until the server has been asked once more.
- A count that waits, with nothing remembered and no network, showed "Loading today…" until the network was back. It now
  says that Orangery can't be reached.
- `vite preview`, which serves the page for the browser test, no longer sends `Vary: Origin`. With that header the service
  worker doesn't find the scripts it kept: about one offline start in twelve was blank in the test. A host that sends it
  would have the same fault.
