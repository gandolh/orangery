# Task 29: What a failed request leaves open is judged in one place

**Depends on:** none.

**Builder:** Sonnet: two functions move to the API module, and no test changes.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

When a request fails, Orangery asks itself whether the server may have done the work all the same. The day sync and
the Plants page each have their own copy of that rule. This brief gives the rule one home, so that the next change to
it can't reach one page and miss the other. Nothing behaves differently.

`isRetryable` in `web/src/features/today/sync.ts:147-150` and `leavesItOpen` in
`web/src/features/plants/usePlants.ts:26-29` say the same but for a 429: no network, a status of 500 or more, or a 2xx
the page can't read. `asApiError` is there twice too, letter for letter (`sync.ts:138-141`, `usePlants.ts:17-20`). The
builder of brief 26 saw the first pair and left it, because the API module was not that brief's.

## Decisions

All settled. None is open.

- **The home is `web/src/lib/api.ts`,** where `ApiError` is. Rejected: importing it from the Today feature, which
  makes a cycle, since a feature is reached through its index and Today shows a plant.
- **The shared rule is the one without the 429:** "the server may have done what was asked". `isRetryable` stays in
  `sync.ts` as that rule or a 429, with its comment, because a 429 says that nothing was done.
- **`asApiError` moves with it,** with its sentence unchanged.
- **No word, no request and no stored count changes.**

## Files you OWN

- `web/src/lib/api.ts`, `web/src/lib/api.test.ts`
- `web/src/features/today/sync.ts`, `web/src/features/plants/usePlants.ts`
- `.claude/skills/verify-day-sync/model.json` (by `sync` only)
- `corpus/`: the log, `corpus/wiki/status.md` and `corpus/wiki/ui-sdk-trial.md`

## Files you must NOT touch

- `server/`, `shared/`, `web/src/features/today/useToday.ts`, `web/src/features/plants/PlantsPage.tsx`, every test
  file but `web/src/lib/api.test.ts`

## What to do

1. Move the rule and `asApiError`, and test the rule in `web/src/lib/api.test.ts` with each kind of failure: no
   network, a 500, a 502 page, a 2xx that can't be read, a 429, a 409 and a 401.
2. Use them in both features and take the copies out.
3. The order of the sync's steps doesn't change. Run `node vendor/house-style/bin/check-models.mjs run
   verify-day-sync`, and then the same command with `sync`.
4. `corpus/wiki/ui-sdk-trial.md` has 200 body lines, which is the lint's limit. The brief's number goes into the line
   of briefs that touched no ui-sdk part.

## Acceptance

- The tests in `web/src/features/today/sync.test.ts`, `web/src/features/today/sync.replay.test.ts`,
  `web/src/features/today/useToday.test.tsx` and `web/src/features/plants/usePlants.test.tsx` pass unchanged.
- `check-models.mjs run verify-day-sync` gives every config its recorded result.
- `npm run test:e2e` passes with no change to a browser test.
- `npm run check` exits 0.

## Outcome

Built on 2026-12-25 in the commit ending in "(brief 29)". `mayBeDone` and `asApiError` are in `web/src/lib/api.ts`; the
day sync's `isRetryable` is that rule or a 429, and the Plants page uses it as it is. The two copies are gone.

- **The rule was tested with ten failures** in `web/src/lib/api.test.ts`: the seven this brief names, JSON that doesn't
  fit, a 403 page from something in front of the server, and a fault of the page's own. Each part of the rule was broken
  once, and a test failed.
- **The model's 33 configs** gave their recorded results, and `sync` wrote down the new contents of `sync.ts`.
- No test outside `web/src/lib/api.test.ts` changed.
