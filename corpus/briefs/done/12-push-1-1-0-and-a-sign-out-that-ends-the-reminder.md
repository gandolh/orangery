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

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 12)". `push` 1.1.0 is vendored in both folders; in the server only
the version lines and the unused browser bundle changed. The sign-out tests are in `web/src/features/account/`.

**One line of the acceptance is only partly met.** Signing out waits at most two seconds for the server's delete, and
the browser is unsubscribed at once. The logout request that follows has no time limit, as before, so a server that
never answers anything still holds the page there. The limit on the session's requests is brief 21's.

What a person can notice, besides signing out:

- Turning the reminder off works when the server can't be reached. Before, it showed an error and stayed on.
- A browser that can't unsubscribe shows "Couldn't turn the reminder off. Try again." and stays on.
- Without a connection, Sign out ends the reminder and then says it couldn't sign out.
- The first check of the card now waits for the save of a subscription it finds, four seconds at most.

`push.test.ts` imports the helpers from the vendored bundle, since `push.ts` no longer re-exports them.
