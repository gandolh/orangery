# Task 10: a checked model of the day sync, and charts of the main flows

**Depends on:** my-personal-skills task 79 (house-style 1.11.0 and plugin 0.98.0).

**Builder:** Opus: it reads code where the order of steps matters, writes a model of it and judges what a broken rule
costs.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by my-personal-skills after reading this repo's code (its wiki page `state-machines-2026-12-22.md`).
Nothing was run here.

## Context

A tap on a box sets the day's count on the phone and sends it when there is a network. The count waits in
`localStorage`, so it outlives a closed page. The server takes the last count it gets for a day. The streak, the coins
and the plants all come from those counts.

The tests run this code in one order. A model runs it in every order: `create-formal-verification-skill` describes the
steps in TLA+, a small language for this, and its checker, TLC, tries each order and prints the shortest path that
breaks a rule. `statechart` draws a user flow as a checked Mermaid chart. Both come with the personal-skills plugin.
The rules for using them are one page, the house-style skill's `references/state-machines.md`. Read it first.

## Decisions

All settled. None is open.

- **Two devices are in scope.** The app is for one person, and its first decision is a day kept on a server instead of
  on one phone (`corpus/wiki/decisions.md`).
- **One skill per subsystem:** `verify-day-sync`, in `.claude/skills/`.
- **"Suspected" means read, not run.** It is a bug once TLC finds the path and a test replays it on the real code. One
  that doesn't happen is written down too, with the reason.
- **A rule that holds is a result.** The model stays, with a second config that breaks the rule, so that a later
  change to the code is checked against it.
- **No product code changes.** Each bug gets its own brief with the path, the harm and a fix the model has already
  passed. Its replay is a test that is expected to fail, so `npm run check` stays green until the fix is in.
- **TLC stays out of `npm run check`,** because it needs Java. `check-models.mjs` goes in: it fails when code changes
  under a model.

## `verify-day-sync`: the day sync

**What can happen at the same time.** Two devices, or two tabs of one browser that share one `localStorage` key. A tap
while an earlier count is being sent. A phone that comes back online hours later. Midnight in Bucharest between the
tap and the send.

**The rules it must keep**

1. A count set on a device reaches the server, or the page says it was refused.
2. An older count never replaces a newer one for the same day.
3. Once nothing waits, the page shows the server's count.
4. A page that was closed or replaced never writes to the waiting counts again.

**Read first**

- `web/src/features/today/sync.ts`: `createDaySync` (`set`, `sendOne`, `fetchOne`, `run`, `stop`), `storedPending`
- `web/src/features/today/useToday.ts`: when a sync starts and stops
- `server/src/features/days/routes.ts` and `store.ts`: `PUT` of a day, and which days it takes

**Suspected**

1. A count set offline in the morning and sent in the evening replaces the count another device set at noon. Nothing
   in the request says when it was set.
2. When the server refuses a count, `delete pending[day]` also removes a newer count that was set while the refused
   one was on its way. The path for an accepted count checks for this, the refused one doesn't.
3. Each tab keeps the whole map in memory and writes all of it back. A second tab, or a stopped sync whose request
   ends late, can bring an old count back or remove a new one.

Sending one count twice is harmless, because a count is set and not added.

**Where a replay gets in.** `web/src/features/today/sync.test.ts` has a stand-in for the server and for the store. Two
`createDaySync` over one store are two tabs.

## The user flows

`docs/user-flows.md`, one chart for each, 20 arrows or fewer, in the words on the screen. Under each chart: what it
leaves out, and the commit it was read from.

| Flow | Chart these too |
|---|---|
| Drink a bottle and tap a box | Offline, undo, a count the server refused |
| Midnight | A page left open, a count that still waits for yesterday |
| Four bottles, the streak, coins and a new plant | A missed day, an undo that takes coins back |
| The evening reminder | A full day, a phone that is off |

## Files you OWN

- `.claude/skills/verify-day-sync/`
- The replay: `web/src/features/today/sync.replay.test.ts`
- `docs/user-flows.md` (the repo has no `docs/` yet) and one line in `README.md` that links to it
- `vendor/house-style/` (the sync writes it) and `check:conventions` in `package.json`
- `corpus/`

## Files you must NOT touch

- Product code, and the tests that are there already
- Anything personal in a test or a chart: use made-up counts and days

## What to do

1. `npm run house-style:sync -- house-style-v1.11.0`, then `npm run check:conventions`. A new finding sits on a line
   with an apostrophe in its text and was always there: fix it in a commit of its own, the one change to product code
   this brief allows. If the tag doesn't exist, stop and tell the owner.
2. Read the files above, then write the skill by `create-formal-verification-skill`. Each step of the model has the
   name of its function. `<Model>.today.cfg` is the code as it is.
3. Write `model.json`: the files the model covers, and for each config `holds` or the rule it breaks. For a rule that
   holds today, add a config that breaks it. `node vendor/house-style/bin/check-models.mjs run` tells whether TLC
   agrees.
4. Replay each path on the real code, in the file named above.
5. For each bug: put the fix in the model, run it again, and file a brief in `corpus/briefs/todo/`.
6. `node vendor/house-style/bin/check-models.mjs sync <skill>`, then add
   `&& node vendor/house-style/bin/check-models.mjs` to the end of `check:conventions`.
7. Draw the flows by the `statechart` skill's `SKILL.md`.
8. In the wiki: a line in `status.md`, and in the page that describes this code what the model says about it.

## Acceptance

- `npm run check` passes.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config, and at least one
  config breaks a rule.
- Every suspicion above has an answer: a replay and a brief, or the reason it can't happen.
- With one line changed in a covered file, `check-models.mjs` fails. Undo the line.
- `git diff` shows no change to product code outside step 1.
- Every chart in `docs/user-flows.md` shows on GitHub.

## Owner steps

- Before: merge my-personal-skills' branch, push the tag `house-style-v1.11.0`, update the plugin to 0.98.0.
- Before: Java 11 or later on the machine that builds this (`java -version`). TLC downloads itself.
- After: read what broke, if anything did, and say which fix goes first.

## Outcome

Built on 2026-12-22 in d8714be (house-style 1.11.0, no new finding) and the commit ending in "(brief 10)". No product
code changed. `verify-day-sync` has one model, `DaySync.tla`, with 22 configs. `npm run check` exits 0 with 269 tests
passing and 8 expected to fail (262 before).

**The suspicions.** All three happen, and the model found one more fault:

| Suspicion | Answer | Brief |
|---|---|---|
| 1. An offline count replaces another device's newer one | Yes, replayed | [16](../todo/16-an-older-count-never-replaces-a-newer-one.md) |
| 2. A refusal also removes a newer count | Yes, replayed. A closed day is harmless, because the newer count would be refused too. An unreadable answer is not | [13](../todo/13-a-refused-count-leaves-a-newer-one-waiting.md) |
| 3. A stopped sync, or a second tab, brings an old count back or removes a new one | Yes, both replayed | [14](../todo/14-a-page-that-was-left-stops-writing.md), [17](../todo/17-two-tabs-share-what-waits.md) |
| Not suspected: a `GET` with an unreadable answer ends the loop, and a count waits unsent or an old one stays on the page | Replayed | [15](../todo/15-a-page-that-could-not-read-today-asks-again.md) |

One page that stays open and gets readable answers keeps every rule, midnight included.

**The fixes.** Those of 13, 14 and 15 hold alone in the model, and a scratch edit of the real code turned their five
replays green. 16 loses counts without 13, and 17 needs 14 and 16. The fixes of 16 and 17 were only run in the model.

**Deviations.** `model.json` also covers `useToday.ts` and `today.ts`, where `writeDay` is. Task 11 was to be built
first and isn't; its brief now says what to do with the model. The charts were rendered with Mermaid 11.17.2 and 13.0.0,
not on GitHub, because the commit isn't pushed.
