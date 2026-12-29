# Task 38: A purchase nobody answered says so when the page was right

**Depends on:** none

**Builder:** Sonnet: one more entry in a list the hook already keeps, with its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

When the answer to a purchase is lost, Orangery looks at the plants to find out what happened. If that look is refused
as somebody else's, and the page turns out to be the right person's after all, nothing is said today. The page will
say "Orangery didn't hear back", as it does when the look fails in any other way.

From a list kept outside this repo. `change` in `web/src/features/plants/usePlants.ts:98-107` looks after a lost
answer. When the look fails with `other_account` it says nothing (`:106`), because the page may be about to become
another person's. For a purchase that is refused with that code itself, the page keeps the title, asks who is signed
in, and says it once the answer is "the same person" (`:67-74`, `:88-91`). For the look it keeps nothing. So a person
who pressed "Buy the fern" sees the button again and no word. The same goes for a move to the sill. Read in the code,
not seen in a browser.

## Decisions

All settled. None is open.

- **The open question is kept like a refused change is,** in the same list. An entry becomes the message to say, a
  title with or without a description, under the title it has today as its key.
- **The message is the one that is there:** "Orangery didn't hear back" with the change's own `unknown` text. No new
  word, so there is nothing to draw.
- **It is said when the session has answered, once,** and not after the new list has come. That is what a refused
  change does, and "may be on the shelf already" is true either way.
- **It stays silent when the page becomes somebody else's, or when nobody is signed in,** as today.
- **A new press of the same change takes the entry away,** as today, since that press says how it went.
- **Nothing is bought or moved a second time by the page.**

## Files you OWN

- `web/src/features/plants/usePlants.ts`, `web/src/features/plants/usePlants.test.tsx`
- `corpus/wiki/plants.md` (the item on a purchase the server took for somebody else's), `corpus/wiki/ui-sdk-trial.md`
  (this task's number on the line for tasks that touched no part of the trial, since the page is at the lint's limit),
  `corpus/log.md`

## Files you must NOT touch

- `web/src/lib/api.ts`, `web/src/features/auth/`, `web/src/features/plants/PlantsPage.tsx`, `server/`

## What to do

1. Tests in `web/src/features/plants/usePlants.test.tsx`, for a purchase and for a move to the sill, seen to fail. The
   answer is lost, the look gets a 409 `other_account`, and the question about the session is held as in `refused()`.
   - The session is the owner's: the title and the `unknown` text show once, and not again when the session is in
     doubt a second time a minute later.
   - The session is somebody else's: nothing is said.
   - Nobody is signed in: nothing is said.
   - A second press works before the session has answered: nothing is said.
2. The same with an answer that ran out of time instead of a lost one.
3. The entry in `usePlants.ts` and the comment above the list.

## Acceptance

- In each case the messages are the ones named above, letter for letter, and one press gives one message.
- The requests of each test are the lost one, the look and the new list. No second `POST` or `PUT` goes out by itself.
- The tests that are there pass unchanged.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-29 in the commit ending in "(brief 38)". The list in `web/src/features/plants/usePlants.ts` now holds the
message to say, under the change's title for a failure. A look that is refused with `other_account` puts "Orangery didn't
hear back" there, with the change's own `unknown` text, and it is said when the session has answered that the page's owner
is signed in.

- **Four tests failed on the old code,** where the page said nothing: a purchase and a move to the sill, each with a lost
  answer and with one that ran out of time. Each sees one message, no second one a minute later, and no request but the
  lost one, the look and the new lists.
- **Twelve more tests hold the silence,** and passed on the old code too: the session is somebody else's, nobody is signed
  in, or a second press worked first.
- **The tests that were there pass unchanged.** The list is called `unsaid` now, since it no longer holds refused changes
  alone.

**Not run for this brief alone:** the full `npm run check`, a browser, the image build.

**Deploy step (the owner's):** the web client of the `orangery` stack.
