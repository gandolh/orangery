# Task 31: A day the server fails on no longer holds up the other days

**Depends on:** 30, which changes the same functions.

**Builder:** Opus: the order in which counts are sent, which a checked model covers, and a mistake can lose a bottle.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Counts that wait are sent one after the other, the oldest day first, and the sync stops at the first failure. If the
server fails on one day every time, the bottles of the other days stay on the device for as long as that lasts, and
the reminder at 20:00 counts them as not drunk. This brief lets the other days go up. No bottle is lost today, and
none may be lost by this.

The loop takes the oldest waiting day (`run`, `web/src/features/today/sync.ts:331-334`). After a failure that may
pass, `sendOne` goes on as without a network and ends the loop (`sync.ts:285-290`), and 30 seconds later it starts
with the same day. The server answers 500 with the code `internal` for a fault of its own
(`server/src/plugins/errors.ts:57`). Read in the code, never seen.

## Decisions

All settled. None is open.

- **Show it first.** Step 1 forces it in a test. A builder who can't force it stops, writes why, and repairs nothing
  on a guess.
- **Only after the server's own 500,** the code `internal`. A lost network, a 502 page from something in front of the
  server, a 429 and an answer the page can't read would meet the next day too, so there the loop stops as today.
- **The count is set aside for this run of the loop,** by its day and its set time. The loop goes on with the next
  waiting day, and then asks for Today if that is wanted, as if the count weren't there. The next run starts with all
  of them again, the oldest first. A newer tap for the same day is another count and is sent at once.
- **At the end of the run a count that was set aside is a failure as today:** the timer of 30 seconds starts and the
  count stays.
- **"Saved on this device, waiting to sync." stays on the page the whole time.** Today every good answer ends the
  waiting and stops the timer (`show` and `cameOnline`, `sync.ts:253-264`). While a count is set aside it does
  neither, or the line would go and come back every 30 seconds.
- **The cheer for another day is the server's word,** also when it doesn't know the failed day's count yet.
- **The model changes with the code,** as "When you change the code" in `.claude/skills/verify-day-sync/SKILL.md`
  says: a constant for this fix, `TRUE` in every `today` config, a server that fails on one day, and a rule in the
  words "a page that stops because the server failed on one day has tried every count that waits". One config of the
  old code still breaks that rule.
- **Stored data stays as it is:** no count leaves `localStorage` that wouldn't leave it today, its form doesn't
  change, and the server isn't touched.

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`,
  `web/src/features/today/sync.replay.test.ts`, `web/e2e/today.spec.ts`
- `.claude/skills/verify-day-sync/` (`model.json` by `sync` only)
- `corpus/`: the log, step 2 and step 3 of "The sync and the offline queue" in `corpus/wiki/tracker.md`,
  `corpus/wiki/status.md` and `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/lib/api.ts`, `web/src/features/today/useToday.ts`,
  `web/src/features/today/TodayPage.tsx`

## What to do

1. The test first, in `web/src/features/today/sync.test.ts`: counts wait for yesterday and today, and the server
   answers every write for yesterday with a 500 `internal`. Today, after three tries, it has been sent nothing for
   today.
2. The model, changed the same way as the code will be, with the config of the old code. Run it: the old code breaks
   the new rule and the new code keeps all of them.
3. The code.
4. Run `node vendor/house-style/bin/check-models.mjs run verify-day-sync` and `npx vitest run
   web/src/features/today/sync.replay.test.ts`, and then the first command with `sync`. A config may run 120 seconds:
   keep the new ones to one page and two days.
5. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- The test of step 1 fails before and passes after: the server has today's count after one run, and yesterday's is
  still stored with the same set time. When the server stops failing, the next try sends it.
- In that test `waiting` is true in every state the page is given during the second and the third run.
- After a lost network, a 502 page, a 429 and an answer that can't be read, the next day isn't tried in the same run.
- `check-models.mjs run verify-day-sync` gives every config its recorded result: the `today` configs hold, and the new
  config of the old code breaks the new rule.
- In a browser, on the real server (`npm run test:e2e`): a bottle waits for yesterday and one for today, and the test
  answers yesterday's write with a 500. The server has today's bottle and the waiting line stays. Then the test steps
  aside, and yesterday's bottle is there after the next try.
- The tests that are in `web/src/features/today/sync.test.ts`, `web/src/features/today/sync.replay.test.ts` and
  `web/src/features/today/useToday.test.tsx` today pass unchanged.
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 31)". When the server answers a write with its own 500 (`internal`),
`sendOne` in `web/src/features/today/sync.ts` notes the count in `aside`, by its day and set time, and the loop goes on.
At the end of the run a count that was set aside and still waits is a failure as before: the 30 seconds start.

- **The fault was forced first.** With a count for yesterday and one for today, and a server that fails on yesterday, the
  old code had tried yesterday three times and sent nothing for today. The browser test fails on the old code too.
- **Each rule was then broken once,** and a test in `sync.test.ts` failed: only the server's own 500 sets a count aside
  (not a 500 page of something else), the waiting stays through the other days' good answers, a newer tap for the same
  day goes in the same run, the timer starts at the end, the next run starts with every count, a count that another tab
  has sent no longer counts as waiting, and a count that was set aside stays stored.
- **Trying to lose a bottle.** 6,000 random orders of steps on the real sync, not kept in the repo: two tabs, taps while
  the loop runs, reloads and closed tabs, a server that fails on either day or both (before or after it stored the count),
  lost and unreadable answers, 15 seconds without one, midnight. After every step each last count was on the device or
  on the server, and once the server was well the open pages had sent all of them by themselves.
- **The model** has a constant for the fix (`SetsAside`), a server that fails on a day (`FailsOn`) and the rule
  `OneDayHoldsUpNoOther`. `today-failing-day` keeps all eight rules in under 5 seconds, with one page and two days, and
  `held-up` is the old code. The shortest path TLC finds there is a newer count of the same day that isn't tried. In a
  copy of the model without the timer at the end, `WhatWaitsIsSent` breaks.
- **One file more than the brief lists.** `sync.ts` was over the 400 lines that `check-structure` warns about, so the
  stored counts moved unchanged to `web/src/features/today/pending.ts`. `sync.ts` passes them on, and `model.json` covers
  the new file.
- **One request more while a day fails:** each try also asks for Today, as after any run. Before, it stopped at the
  failed day.

**Not tried:** a real server that fails on one day, a phone, the image build.
