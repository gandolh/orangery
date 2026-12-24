# Task 28: The sign-out browser test waits for the sign-in page

**Depends on:** none.

**Builder:** Sonnet: one browser test, a few lines.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from the todo that task 27's builder left
([the todo](../../todos/the-sign-out-browser-test-can-hang.md)). Line numbers are from that day.

## Context

`npm run test:e2e` sometimes ends red on a busy machine, on a test that has nothing wrong to report: "a sign-out leaves
nothing to open without a network" in `web/e2e/offline.spec.ts:62`. It ends in a 30-second timeout inside `openOffline`
(`offline.spec.ts:33`), at `page.close()`.

The test presses "Sign out", waits until the address says `/login`, and closes the page. The address changes a moment
before the sign-in page has loaded, and Chromium can drop a close that arrives during that load, so the close never
ends. Task 27's builder measured it: 10 of 92 runs hung with the new worker and 0 of 44 with the old one, and a small
page with no service worker at all lost closes the same way (66 of 144). So the fault is the test's, and a change in
the worker only moves it by a few milliseconds.

## Decisions

All settled. None is open.

- **The test waits for the sign-in page's `load` event before it closes the page.** It starts
  `page.waitForEvent("load")` before the press on "Sign out" and awaits it after the address check. Tried that way in a
  scratch copy, it passed 25 times out of 25.
- **Only this test changes.** `openOffline` stays as it is: the other test that uses it closes a page that has long
  finished loading.
- **No longer time limit and no retry.** Either would hide the next real hang.
- **The page and the worker don't change.** Nothing a person sees changes.

## Files you OWN

- `web/e2e/offline.spec.ts`: the sign-out test only.
- `corpus/todos/the-sign-out-browser-test-can-hang.md`: close it, with the numbers you measured.

## Files you must NOT touch

- `web/public/sw.js`, `web/src/`, `server/`.

## What to do

1. From a scratch copy, run the sign-out test alone 60 times on today's code (`--repeat-each`), with something else
   loading the machine, and write down how many runs hang. If none does, say so and go on: the builder before you saw it
   only under load.
2. Make the change, and run the same 60 again.
3. Run the whole `npm run test:e2e` once.

## Acceptance

- The sign-out test waits for the `load` event of the page it is about to close.
- 60 runs of that test in a row pass, from a scratch copy, on the same machine and load where the count before the
  change was taken. Both counts are in the outcome.
- `npm run test:e2e` passes, and the other tests in `offline.spec.ts` are unchanged.
- `npm run check` exits 0. No deploy step: only a test changed.

## Outcome

Built on 2026-12-24 in the commit ending in "(brief 28)". The sign-out test starts waiting for the `load` event before
the press on "Sign out" and awaits it after the address check.

Both counts are of that test alone with `--repeat-each=60`, from one scratch copy, on a machine busy with other work:

| | hung | passed | load average, start and end (16 cores) |
|---|---|---|---|
| before | 8, each at `page.close()` | 52 | 6.1 and 9.9 |
| after | 0 | 60 | 13 to 19 while it ran |

The load was not the same: it was higher for the runs after the change.
