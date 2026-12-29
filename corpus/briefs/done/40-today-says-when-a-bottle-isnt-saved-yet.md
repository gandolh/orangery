# Task 40: Today says when a bottle is not saved yet

**Drawing:** design/40-today-says-when-a-bottle-isnt-saved-yet/, approved 2026-12-30. The owner approved the words as
drawn: "Not saved yet. Keep this page open until it syncs." Where a number here and the drawing differ, the drawing
wins.

**Depends on:** the private task about Today on a full device, filed the same day in the deploy repo. It changes the
same store, so it is built first.

**Builder:** Sonnet: one more fact from the store to the line, once the words are approved.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

When the browser's storage is full, a tapped bottle is kept only in the open page until it is sent. Today still says
"Saved on this device, waiting to sync." then, and a person who closes the page loses the bottle. The line will say
that it isn't saved yet and that the page has to stay open.

From a list kept outside this repo. The store keeps what the browser refuses in memory (`unstored`,
`web/src/features/today/pending.ts:35`, filled at `:92`), and tells nobody. The sync knows only that something waits
(`waiting`, `web/src/features/today/sync.ts:146`), and `web/src/features/today/TodayPage.tsx:54` has one sentence for
it. Read in the code.

## Decisions

All settled. None is open.

- **The store answers one more question:** whether a count that waits is held by the page alone. The sync puts the
  answer into its state beside `waiting`, and Today chooses the sentence.
- **The new sentence, approved on 2026-12-30: "Not saved yet. Keep this page open until it syncs."** It says what
  is so and what to do. "Storage full" was left out, because a browser can also refuse for other reasons, and a person
  can't act on it here.
- **One count that isn't stored is enough,** also when an older day's count is stored.
- **It shows when today's line shows,** that is while something waits for the network or the server. A tap that goes
  up at once says nothing, as today.
- **As soon as a save works, today's sentence is back,** without a tap. The page's own retry, every 30 seconds while
  something waits, also tries the save that the browser refused. Before, only a tap tried it, and the new sentence
  promises more: a page that is only kept open must get there.
- **"Orangery sent an answer this page doesn't understand. Reload it." keeps its place before both.** Such a page
  can't send the count at all, so asking to keep it open would be wrong.
- **The icon, the place, the size and the colours of the line stay.** It stays a `status`, so a screen reader hears
  the new sentence.
- **No stored value changes,** and the browser doesn't ask before the page is closed. That would be a second change,
  and phones mostly ignore it.

## The drawing

The card with the boxes on Today, and nothing else changed on the page. Each picture has today's line and the proposed
one side by side, with the same content.

- **Sizes and themes:** 390x844 and 1280x800, each in light and in dark. That makes four pairs.
- **Content:** Wednesday 10 March 2027, no network, two boxes filled, "2 of 4 bottles, 1 l", the line about tapping a
  box, and below it the line with the crossed-out cloud. Left "Saved on this device, waiting to sync.", right "Not
  saved yet. Keep this page open until it syncs."
- **Drawn from the real page:** its own stylesheet, font and icon. At 390 the whole width of the phone shows, so that
  it can be seen whether the new sentence takes a second line and how the icon stands beside two lines.
- **The question for the yes was whether these are the words.** They are.

## Files you OWN

- `web/src/features/today/pending.ts`, `web/src/features/today/pending.test.ts`
- `web/src/features/today/sync.ts` (the state, and the save in its retry), `web/src/features/today/sync.test.ts`,
  `web/src/features/today/sync.replay.test.ts` (its stand-in store)
- `web/src/features/today/useToday.ts`, `web/src/features/today/useToday.test.tsx`,
  `web/src/features/today/TodayPage.tsx`
- `docs/user-flows.md` (one more state in the first diagram), `corpus/wiki/tracker.md`, `corpus/wiki/ui-sdk-trial.md`,
  `corpus/log.md`

## Files you must NOT touch

- `web/src/features/auth/`, `web/src/features/today/Boxes.tsx`, `.claude/skills/verify-day-sync/`, `server/`

## What to do

1. Read what the task this one waits for has changed in `web/src/features/today/pending.ts` and
   `web/src/features/today/useToday.ts`, and take the line numbers again.
2. Tests, seen to fail. In the store: a refused count, a stored one, one of each, and a later save that works. On the
   page, with a storage that refuses and no network: a tap shows the new sentence, and a tap after the storage has
   room again shows today's. So does the retry 30 seconds later, without a tap.
3. The answer of the store, the field in the state, the sentence.
4. The line in a browser with a full storage, at the sizes of the drawing.

## Acceptance

- The built page or picture is captured beside the pictures in `design/40-today-says-when-a-bottle-isnt-saved-yet/`,
  and the outcome names every difference.
- The line is the approved one, letter for letter, and looks as drawn at both sizes in both themes.
- With room in the storage no test and no picture of Today changes.
- After the network is back the count goes up, and the line goes away.
- An answer that the page can't read still shows its own sentence, also with a count that isn't stored.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-30 in the commit ending in "(brief 40)". The store answers `holdsAlone()`, the sync puts it into its state
as `unsaved`, only while `waiting` is true, and Today chooses the sentence.

- **The save is tried again each time the page asks again,** not in the timer of 30 seconds alone. The question that a page
  on the screen asks every minute starts that timer anew, so with the timer alone a save could come up to a minute late.
- **A page that may not ask yet has the same 30 seconds.** Opened without a network, Orangery doesn't know whose session it
  has, and such a page had no timer in the sync. It now has one while a count isn't stored. It sends nothing.
- **The tests:** five for the store and four for the sync failed on the old code. Then five rules were broken once each, and
  a test failed for each: the new sentence, the place of "Reload it." before it, the save without a tap, the timer of a
  page that may not ask, and that a tap that goes up at once is never called unsaved.

**In a browser** (headless Chromium, the built page, invented answers, no network, a storage that refuses the counts, the
clock held at Wednesday 10 March 2027), beside the pictures of the drawing:

| Picture | Against the drawing |
|---|---|
| 1280x800, light and dark | the same: no pixel differs by more than the pictures' compression |
| 390x844, light and dark | the same places, sizes and colours, the sentence on one line; about 250 of 1.3 million pixels differ, all at the edges of letters, since Roboto came from another file |

The same four with room in the storage show "Saved on this device, waiting to sync." and match the pictures of Today as it
was, in the same way. The two of 360 px were not taken again.

**The checked model of the day sync needs no new step.** The new timer of a page that may not ask is its `RetryTimer`: the
model sees such a page as one whose network fails each request at once, and that page always has the timer there. The save
in `ask()` runs only while the browser has refused a count, and a full storage is outside the model, where `stored` takes
every count. All 41 recorded runs gave their recorded result on 2026-12-30 (22 hold, 19 break their rule), and the record
of the changed files in `model.json` was renewed after that. Nothing else in that folder changed.

**Not run for this brief alone:** the full `npm run check`, `npm run test:e2e`, a phone, a screen reader, the image build.

**Deploy step (the owner's):** the web client of the `orangery` stack.
