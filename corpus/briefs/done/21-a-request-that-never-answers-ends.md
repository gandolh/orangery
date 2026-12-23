# Task 21: A request that never answers ends

**Depends on:** task 11, which decides what a failed request does to a waiting count. Not the same files.

**Builder:** Sonnet: one limit in two places.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

When the server takes a request and never answers, the page waits for ever and says nothing. The taps are kept on the
phone, but the owner isn't told that they wait, and nothing tries again.

`send` in `web/src/lib/api.ts:97-106` has no time limit, and neither has the session check in the vendored sign-in
library. The day sync sends one request at a time (`sync.ts:183`, `if (running || stopped) return;`), so one hanging
request stops all of them, the `online` event and a page shown again included.

In the walk, 45 seconds after two taps the page still didn't say "Saved on this device, waiting to sync.", and one
request was out. Opened again, the page still said "Loading…" 15 seconds later. A phone that changes from Wi-Fi to
mobile data can leave a request in this state.

## Decisions

All settled. None is open.

- **The limit is 15 seconds.** The proxy holds a request for up to 10 seconds while the server restarts, and that must
  still succeed.
- **A request that runs out of time has the code `network`,** with the same message as without a connection. The limit
  covers reading the body too.
- **Sending a count again is harmless,** because it is set and not added. A purchase that ran out of time isn't sent
  again by itself: `usePlants` already reads the list again after a failure, and the list then shows the truth.
- **The session check gets the same limit** through the `fetch` option of `configureAuth`. The vendored file stays as
  it is.

## Files you OWN

- `web/src/lib/api.ts` and a test beside it, `web/src/features/auth/session.ts`

## Files you must NOT touch

- `web/vendor/ward/`, `web/src/features/today/`, the server

## What to do

1. Write the tests with fake timers: no answer at all, headers without a body, an answer after 11 seconds, and a
   caller's own `signal`, which must still win.
2. Write one helper that adds the limit to a `fetch` call, and use it in both places. Check that Chrome on Android and
   Safari on the iPhone know what it uses.

## Acceptance

- The first two end after 15 seconds with the code `network`. The third succeeds.
- A count that waits is sent again after that, and the page says that it waits.
- A session check without an answer shows "Orangery can't be reached" after 15 seconds instead of "Loading…".
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-23 in the commit ending in "(brief 21)". `fetchInTime` in `web/src/lib/api.ts` is the one helper;
`apiRequest` uses it, and `session.ts` gives the sign-in client a `fetch` built on it, so every one of its calls has the
limit, signing in and out included. It uses `AbortController`, a timer and `arrayBuffer`, which Chrome on Android and
Safari on the iPhone have had for years; `AbortSignal.any` and `AbortSignal.timeout` are not used.

- **A 200 from the sign-in client that isn't JSON is thrown,** which the client takes for no network. Before, its check
  failed without changing the state, so a page on a sign-in portal of a public Wi-Fi stayed on "Loading…".
- **A body cut off on a request of the page** now has the code `network`, not `bad_response`. Both are tried again.
- The session tests are in `AuthGate.test.tsx`.
