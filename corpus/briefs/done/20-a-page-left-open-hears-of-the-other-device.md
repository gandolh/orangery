# Task 20: A page left open hears of the other device's bottles

**Depends on:** task 17 and 18. They change the same files.

**Builder:** Sonnet: one timer, one listener and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A laptop with Orangery open doesn't notice bottles tapped on the phone. A tap on the laptop then counts from the old
number and takes the phone's bottles back.

The page asks for Today when it opens, when it is shown again, on `online`, at midnight and after a tap
(`useToday.ts:63-68`). A page that stays on screen asks for nothing else: from 10:00 to 23:00 it sent one request. In
the browser walk the phone set 3, the laptop still showed 0 of 4 five seconds later, and one tap on the laptop left 1
on the server.

Task 16 doesn't catch this. The laptop's tap really is the newer one, so its count is taken. The verify-day-sync skill
names the gap in its last section ("a page that stays open doesn't hear of a tap made elsewhere") and says that no
rule covers it.

## Decisions

All settled. None is open.

- **A visible page asks for Today every 60 seconds, and when its window gets the focus.** A hidden page asks for
  nothing. The focus helps most: the owner clicks into the laptop's window before the tap.
- **Counts are still set, not added.** Task 16 settled that. A tap within the minute, in a window that already has the
  focus, can still count from an old number.
- **No server events and no socket.** One small request a minute is enough for one person.

## Files you OWN

- `web/src/features/today/useToday.ts`, `sync.ts` and their tests
- `.claude/skills/verify-day-sync/` (the last section and the recorded files), `corpus/wiki/tracker.md`

## Files you must NOT touch

- The server

## What to do

1. Write the tests with fake timers: a visible page, a hidden page, a page that is left for Plants, and a focus right
   after a wake, which must not ask twice at once.
2. Add the timer and the listener where the other listeners are, and remove them in the same place.
3. Follow the verify-day-sync skill.

## Acceptance

- A visible page shows a count set elsewhere within 60 seconds, and at once after a focus.
- A hidden page and a page that was left send nothing.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-23 in the commit ending in "(brief 20)". `useToday.ts` has the minute timer and the focus listener
beside the others; the sync has two new calls for them, `poll()` and `focus()`, which start nothing while a request is
out. The focus moves the page to a new day first, as every action of the owner does; the minute only asks, as the
midnight timer does.

- **"A hidden page asks for nothing"** holds for the minute and the focus. The midnight timer and the 30-second retry of
  a page that is waiting run while hidden, as they did before.
- **A wake with the focus asks once** in the order browsers send them, the page shown and then the focus. The other order
  would ask twice, one after the other, never at once.
- One count in `AuthGate.test.tsx` went from 2 timers to 3: the minute is the third.

**Known, and left as it is:** a tap on remembered boxes with no network counts from the number the page had. If another
device drank more meanwhile, that tap takes those bottles back when it goes up, since it is the newer count and counts are
set, not added. Saying so on the page would need the waiting count to carry the number it was tapped on.

The model has no new step: its `PageWakes` may come at any time.
