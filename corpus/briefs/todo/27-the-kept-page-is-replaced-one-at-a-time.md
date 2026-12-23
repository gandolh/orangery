# Task 27: The kept page is replaced one at a time, and only by Orangery

**Depends on:** task 25 (both change `web/public/sw.js`).

**Builder:** Opus: two updates at once are a race.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from a review of task 22, which made the worker keep a whole page. Line numbers are from that day.

## Context

Orangery opens without a signal from a page the service worker keeps, with its script and its style. Two things can still
put something else in its place.

- **Two updates at once.** `keepShell` (`web/public/sw.js:51-68`) stores the files a page names, then the page, then
  deletes the files that page doesn't name. Right after a new version is live, two tabs can each bring a page, one old and
  one new, or a new worker can install while the old one renews. The one that ends first can lose its files to the other,
  and the page that is kept then names files that aren't.
- **A page that isn't Orangery.** `renewShell` (`sw.js:78-81`) keeps any HTML with a good status. A hotel's sign-in page
  or a host's "back soon" page would then be what opens without a signal.

## Decisions

All settled. None is open.

- **`keepShell` runs under a Web Lock named `orangery-shell`,** one after the other, in the order the pages arrived whole.
  The lock belongs to the site, so it also holds between an old and a new worker.
- **Where there are no Web Locks it runs as today.** Without that the install would fail there, and with it the page
  without a signal and the reminder.
- **The page's text is read before the lock, and each file gets 15 seconds inside it.** A host that never answers would
  otherwise hold the lock and stop every later update. 15 seconds is what a request of the page gets
  (`LIMIT_MS`, `web/src/lib/api.ts:64`). A file that takes longer counts as one that can't be had: the page kept before
  stays, whole. The limit is a race with `self.setTimeout`, as `forPage` has, which the tests' worker knows.
- **A page is kept only when it names a file under `/assets/`.** Every build of Orangery does, and a page from somewhere
  else doesn't. Anything else is shown as it came and changes nothing that is kept.
- **The same rule at the install:** the worker installs all the same and keeps no page. The next visit brings one.
- **The cache keeps its name.** What it holds has the same form as before.

## Files you OWN

- `web/public/sw.js` (`keepShell`, `install`, `renewShell`), `web/src/lib/sw.test.ts`, `web/e2e/offline.spec.ts`
- `corpus/`

## Files you must NOT touch

- `web/src/lib/worker.ts`, `forPage`, `forFile`, `forDrawing` and the push handlers in `sw.js`, `server/`

## What to do

1. Give the test's worker a `navigator.locks` that queues, and write the test with two updates: the old page's files come
   slowly, the new page's at once. See it fail.
2. Take the lock and the time limit, then the rule about the page.
3. Bring "The service worker" in `corpus/wiki/architecture.md` up to date.

## Acceptance

- Test: with an old and a new page renewed at once, in both orders and with either one's files slow, what opens without a
  signal is one version, whole: the page, its script and its style.
- Test: a file that never comes ends after 15 seconds, the page kept before still opens whole, and the next update goes
  through.
- Test: after an answer of 200 with HTML that names no file under `/assets/`, the page kept before opens without a signal.
- The tests under "the kept shell" and "with no page kept yet" in `sw.test.ts` pass unchanged, with a worker that has no
  Web Locks.
- In a browser on the built page (`npm run test:e2e`): the two tests in `offline.spec.ts` pass unchanged, and a new one
  opens two tabs at once, closes them, and opens Orangery without a network with its boxes there.
- `npm run check` exits 0. Deploy step: `orangery deploy`, web only, the owner's.
