# Task 39: The plant has all its drawings without a network

**Depends on:** none

**Builder:** Sonnet: one step in the worker's install, with its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

Without a network the plant can vanish from the windowsill. It happens when its mood changes to one that this device
has not shown before, for example with the fourth bottle of the first day. The service worker will keep all the
drawings when it installs.

From a list kept outside this repo, seen in one picture of a browser walk. The worker keeps a drawing only once it has
been shown through it (`web/public/sw.js:125-137`), and the files it takes at the install name no drawing (`:15-22`,
`:98-103`). A first visit loads its drawings before the worker takes over, so not even those are kept. When a drawing
can't be loaded the page shows it all the same, as an empty picture (`web/src/features/plants/PlantSprite.tsx:27`).
The cause was read in the code.

There are 74 files in `web/public/art/`: six plants with three stages and four loops each, and the sill by day and by
night. Together they are 111 KB.

## Decisions

All settled. None is open.

- **All 74 are kept,** not only those of the plant on the sill. The worker doesn't know which plant that is, a
  purchase changes it, and 111 KB once is little beside the scripts of a first visit, about 180 KB packed.
- **The names are built in the worker** from the plants, the stages and the loops, plus the two sills.
  `web/public/sw.js` is written by hand and goes through no build. A test compares the list with the folder, so a new
  plant can't be forgotten.
- **It happens in the install, after the page and its files are kept.** In the activation it would hold up the page's
  own requests.
- **A drawing that can't be had never fails the install.** Each has the 15 seconds of any other file (`inFileTime`),
  and all are asked for at once. One that didn't come is kept when it is first shown, as today.
- **One that is kept already isn't asked for again** (`keepFile`). It is renewed behind the one that is shown, as
  today.
- **The cache keeps its name,** because the form of what it holds doesn't change. A device that has Orangery now takes
  the new worker, whose install brings the drawings.
- **What the page draws when a picture fails stays as it is.**

## Files you OWN

- `web/public/sw.js`, `web/src/lib/sw.test.ts`, `web/e2e/offline.spec.ts`
- `corpus/wiki/architecture.md` (the items on the install and on the drawings), `corpus/wiki/ui-sdk-trial.md` (this
  task's number on the line for tasks that touched no part of the trial), `corpus/log.md`

## Files you must NOT touch

- `web/public/art/`, `web/src/features/plants/`, `web/vite.config.ts`

## What to do

1. Tests in `web/src/lib/sw.test.ts`, seen to fail:
   - After an install and with no host, every file that is in `web/public/art/` answers. The test reads the folder.
   - One drawing is missing on the host, one comes as the page's HTML, and one never comes: the install ends, the
     shell opens whole, and the other drawings answer.
   - A drawing that is kept already isn't asked for at the next install.
2. The list and the step in `install()`, and the comment at the top of the file, which says today that a drawing is
   kept once it has been shown.
3. A browser test in `web/e2e/offline.spec.ts`: the first visit with an empty cache, then no network, then four taps.
   The picture on the sill has loaded (`naturalWidth` above 0) after each tap.

## Acceptance

- The three tests pass. The other tests of the worker pass unchanged.
- The browser test fails with today's worker and passes with the new one, and the outcome has both results.
- `npm run check` and `npm run test:e2e` exit 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-29 in the commit ending in "(brief 39)". `install()` in `web/public/sw.js` ends with `keepDrawings`, which
asks for all 74 drawings at once after the page and its files are kept. The names are built from the plants, the stages
and the loops, and the cache keeps its name.

- **Three tests in `web/src/lib/sw.test.ts` failed on the old worker,** which asked for no drawing at its install. The
  first compares what the worker asks for with the folder, both ways: a drawing that is missing in the list fails it, and
  so does a name without a file.
- **The second has a 404, the page's HTML and a drawing that never comes.** The install ends after 15 seconds, the shell
  opens whole and the other 71 answer. The third drops one drawing at the first install: the next one asks for that one
  alone.
- **In Chromium on a built page** (`web/e2e/offline.spec.ts`, a throwaway database), a first visit, then no network and
  four taps:

| Worker | After the fourth bottle |
|---|---|
| Old | "The mint is happy: all four bottles today." and an empty windowsill: the picture is 0 wide, and the new test fails |
| New | the same words and the happy mint on the sill; the new test passes |

The three other tests of that file pass with both workers.

**Not run for this brief alone:** the full `npm run check`, the rest of `npm run test:e2e`, a phone, the image build.

**Deploy step (the owner's):** the web client of the `orangery` stack.
