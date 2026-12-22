# Task 12: push 1.1.0, and a sign-out that ends the reminder

**Depends on:** my-personal-skills' task 82 (push 1.1.0).

**Builder:** Sonnet: a swap onto library functions.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

The evening reminder's on and off switch moves to the shared push library, and signing out turns the reminder off in
that browser.

`web/src/features/reminder/EveningReminder.tsx:124-282` holds this app's copy of a flow that Satchel and Almanac also
have. And `signOut` in `web/src/features/account/actions.ts:19-23` leaves the browser's subscription alive, so a
signed-out phone keeps getting "N bottles left".

## Decisions

All settled. None is open.

- **Vendor push 1.1.0** with the libraries repo's script, web and server copies both.
- **`EveningReminder.tsx` keeps its look and words.** Only the reading, turning on and turning off go to the library.
- **`signOut` calls the library's `forgetPush` before `logout()`.** It gives up after two seconds, so signing out
  works offline and with the reminder off.

## Files you OWN

- `server/vendor/push/`, `web/vendor/push/`, `web/src/features/reminder/`, `web/src/features/account/actions.ts` and
  their tests

## Files you must NOT touch

- The server's push routes and store

## What to do

1. Vendor the library and read its changelog entry.
2. Swap the three functions, delete the local copies.
3. Test the sign-out with a subscription, without one, and with a server that never answers.

## Acceptance

- `EveningReminder.tsx` calls no `pushManager` itself.
- Signing out unsubscribes, and still finishes in about two seconds when the server doesn't answer.
- `npm run check` exits 0. Deploy step: web only, the owner's.
