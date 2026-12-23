# Task 22: The worker keeps a whole page and opens it when the host fails

**Depends on:** none. 19 gains from it, in either order.

**Builder:** Sonnet: one file and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

The service worker keeps the page so that it opens without a signal. Three things break that: an update that is cut
off halfway leaves a blank page, and a host that answers with an error or not at all hides the kept page.

- **The cut-off update.** `keepShell` in `web/public/sw.js:35-50` stores the new page first and then fetches the
  scripts it names. When the connection drops in between, the kept page names scripts that aren't there. Opened
  offline after that, the page was blank 5 times out of 5.
- **The host answers 502.** `forPage` (`sw.js:59-69`) uses the kept page only when `fetch` throws. The owner sees the
  raw "502 Bad Gateway".
- **The host never answers.** Nothing showed within 10 seconds, 5 times out of 5, and nothing within 25 seconds in a
  longer try, with the page kept all the time.

`sw.js:43` also keeps any answer with status 200 as a script. The static server answers a missing file with the page
itself and status 200, so a script's place can hold HTML.

No test covers this part. With the kept page or the clean-up of old files taken out of the worker, all its tests still
pass.

## Decisions

All settled. None is open.

- **The page is stored last,** after every script and style it names is stored. If one is missing or is HTML, the old
  page and its files stay as they were. Old files are deleted only after the new page is stored.
- **The kept page opens in three cases:** `fetch` throws, the status is 500 or more, or there is no answer after 4
  seconds. A late answer still renews the kept page for the next time.
- **With no kept page, the browser's answer is passed on as it is,** without the 4 seconds.
- **The drawings are kept too:** each file under `/art/` is stored when it is first shown, answered from the store and
  renewed behind it, because its name carries no hash. All 74 together are 324 KB.

## Files you OWN

- `web/public/sw.js`, `web/src/lib/sw.test.ts`, `corpus/wiki/architecture.md` ("The service worker")

## Files you must NOT touch

- The push and tap handlers in the same file, `web/src/lib/worker.ts`

## What to do

1. Give the test's stand-in worker a `caches` and a `fetch`, and write the tests: install, a normal update, an update
   cut off at each file, HTML in a script's place, a 502, no answer, an old file that is dropped.
2. Change `keepShell`, `forPage` and `forFile`.

## Acceptance

- After an update cut off at any file, the old page opens with all of its files.
- A 502 and a silent host show the kept page, the second within about 4 seconds.
- Taking the kept page or the clean-up out of the worker makes a test fail.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-23 in the commit ending in "(brief 22)". `sw.test.ts` has a stand-in host and cache store; taking the kept
page or the clean-up of old files out of the worker now fails it.

- **The page is returned before its files are kept.** Before, a navigation waited for every new script. The keeping now
  runs behind it (`event.waitUntil`).
- **Only an HTML answer is kept as the page,** so opening the icon or another file in the address bar no longer stores it
  as the page.
- **The cache's name stays `orangery-shell-v1`,** so an update that fails leaves the kept page. An HTML answer that the
  old worker stored in a script's place is not used any more and is fetched again.
- **What is left:** a page shown from the store after 4 seconds, whose late answer then drops its old files, would not
  find a file it had not asked for yet. The page loads all of its files at once, so this has no known case.
- A new drawing shows on the second visit after a deploy.
