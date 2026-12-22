# Task 11: A bottle waits when the server is restarting

**Depends on:** none. Task 10 has modelled this file since: after the change follow
`.claude/skills/verify-day-sync/SKILL.md`, or `npm run check` fails. `AnswerGoesBad` in the model then stands only for
an answer cut off on its way.

**Builder:** Sonnet: one condition and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

A tap on a bottle is kept on the phone until the server has it. That holds with no network, but not when something
answers for a server that is down.

`web/src/features/today/sync.ts:151-163` keeps the count only for the code `network`. While the app restarts, the
proxy answers 502 with a page, so `fetch` succeeds and the code is `bad_response`. The count is deleted from the
phone, "A bottle wasn't saved" shows, and the bottle is gone. A 500 from the app does the same. Satchel already treats
status 500 and up as "try again" (`isRetryable`).

## Decisions

All settled. None is open.

- **A status of 500 or more, or 429, is handled like `network`:** the count stays, the retry timer starts and nothing
  is reported as refused.
- **Other refusals still drop the count and say so**, `day_closed` among them.
- **`fetchOne` gets the same rule**, so the offline line shows while the server is down.

## Files you OWN

- `web/src/features/today/sync.ts`, `web/src/features/today/sync.test.ts`

## Files you must NOT touch

- `web/src/lib/api.ts`, the server

## What to do

1. Write tests with a 502, a 500, a 429 and a `day_closed`.
2. Add one helper that both functions use.

## Acceptance

- After the first three the count is still stored and is sent on the next try. After `day_closed` it is dropped with
  the message.
- `npm run check` exits 0. Deploy step: web only, the owner's.
