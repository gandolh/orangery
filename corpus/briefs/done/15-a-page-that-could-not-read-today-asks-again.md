# Task 15: A page that could not read Today asks again

**Depends on:** nothing. Task 11 is built.

**Builder:** Sonnet: one condition, a test, and one new step in the model.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 10. Corrected the same day, with task 14: task 11 closed both paths this brief was filed for.

## Context

`fetchOne` in `web/src/features/today/sync.ts` sets the 30-second timer only when `isRetryable` says so: no network, a
status of 500 and up, a 429, or a 2xx answer that can't be read. After any other failure the loop ends, and only a tap,
the `online` event, midnight or showing the page again starts it.

**Already done by task 11:** an answer to `GET /api/today` that can't be read is tried again. The two replays this brief
named, "sends that count without another tap" and "shows the server's count in the end", pass as plain tests, and
`DaySync.today-unsent.cfg` and `DaySync.today-old-count.cfg` hold.

**What is left:** a `GET` that is refused with a 4xx other than 429, and that isn't `signed_out` (401): a 403 or a 404 in
front of the server, say. If a tap sets a count while that `GET` is on its way, the count waits in `localStorage`, the
page doesn't say so, and nothing sends it before the next tap or wake. No model run and no test shows this yet.

**What it costs:** no bottle is lost for good. The count goes up late, so the laptop and the 20:00 reminder may miss it.
The server's own code answers this `GET` with no such status today, so it takes something in front of it.

## Decisions

All settled. None is open.

- **Every failed `GET` is tried again after 30 seconds,** as one without a network is, except `signed_out`. The page
  then also says "Saved on this device, waiting to sync." when a count waits.
- **A refused write stays as it is:** `isRetryable` still decides that, so the change is in `fetchOne` alone.
- **`loadError` stays:** a first load that fails still shows its message and "Try again".

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`
- `.claude/skills/verify-day-sync/`, `corpus/wiki/tracker.md`

## Files you must NOT touch

- `web/src/lib/api.ts`, the server, `web/src/features/today/sync.replay.test.ts` (its `.fails` belongs to task 17)

## What to do

1. Write the test first, in `sync.test.ts`: a tap made while a `GET` is on its way, which is then refused with a 403.
   The count is sent without another tap. See it fail.
2. Make the change in `fetchOne`.
3. The model has no refused `GET`. With `KeepsUnread`, `AnswerGoesBad` never happens, so nothing reaches `FetchFailed`,
   and `AsksAgain` changes nothing in the `today` configs. Add the server's refusal of a `GET` to `DaySync.tla`, apart
   from `AnswerGoesBad`, and see `WhatWaitsIsSent` break with `AsksAgain` at `FALSE`. Keep that as a config without
   `today` in its name.
4. Set `AsksAgain` to `TRUE` in every `today` config, and follow the skill's "When you change the code".
5. `node vendor/house-style/bin/check-models.mjs run verify-day-sync`, then `sync`.

## Acceptance

- The new test passes. A `signed_out` answer still sets no timer.
- `check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-22 in the commit ending in "(brief 15)", as written. `fetchOne` sets the 30-second timer after every
failure except `signed_out`; `isRetryable` now speaks of writes alone. Two rows added to an existing test, a 403 and a
404 while a tap waits, failed before the change and pass with it. A new test shows that a session that ended isn't asked
about again.

**The model:** `GetRefused` is the refusal, a step of its own next to `AnswerGoesBad`. It needed no new constant: it is
on where `BadAnswers` is. With it `today-unsent` broke `WhatWaitsIsSent` while `AsksAgain` was `FALSE`, and holds now.
`refused-get` keeps the old code. Every constant of a fix is now `TRUE` in the `today` configs.
