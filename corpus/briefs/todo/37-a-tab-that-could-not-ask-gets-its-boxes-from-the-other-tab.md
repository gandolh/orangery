# Task 37: A tab that couldn't ask for Today gets its boxes as soon as another tab has an answer

**Depends on:** 36, which records the same model file.

**Builder:** Opus: a rule of the checked model, then one condition in the page.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

With two tabs open, one of them can show no boxes for up to half a minute although the other has them. The checked
model has a rule against exactly that, but no recorded run looks at two tabs. This brief adds that run, and closes the
gap it shows.

The rule is `OpensWithoutASignal`: a page that can't ask the server has boxes to tap, once this device was given an
answer (`.claude/skills/verify-day-sync/DaySync.tla:489`). Only runs with one page at a time check it.

The path, read in the code while briefs 31 and 32 were built: a new phone opens Orangery in two tabs. Tab 2's question
fails, so it waits 30 seconds, and there is nothing kept to show. Tab 1's question is answered and the answer is kept.
The browser tells tab 2, which looks at that only while it may not ask (`web/src/features/today/useToday.ts`,
`changedElsewhere`: `event.key === TODAY_KEY && !mayAsk.current`). The comment there says why: two tabs that both may
ask would make each other ask without end.

## Decisions

All settled. None is open.

- **The model first.** A new config with two tabs, one day and the rule, in the form of `DaySync.today-tabs.cfg`. It
  has to break on today's code, which is what the todo says.
- **Then the page:** a page that has no answer yet looks as well when the kept answer changes. It ends by itself,
  because after that look it has an answer, so the loop that the comment warns of can't start.
- **The kept answer raises the other tab's event in the model** (`Keep`), under a new constant that is TRUE for the
  code with this brief. The rule leaves out a page whose event is still to come, as `PageShowsTheServersCount` does.
- **One config keeps the old value and breaks the rule,** as for every other fix in that skill.
- **A page with an answer goes on as today.** It asks once a minute and doesn't follow the other tab.
- **Stored data isn't touched:** the page reads the kept answer and writes nothing more than before.

## Files you OWN

- `web/src/features/today/useToday.ts`, `web/src/features/today/useToday.test.tsx`
- `web/src/features/today/sync.replay.test.ts`
- `.claude/skills/verify-day-sync/`
- `corpus/log.md`

## Files you must NOT touch

- `web/src/features/today/sync.ts`, `web/src/features/auth/`, `server/`

## What to do

1. The config on the model as it is. Write its path down. Keep it under about two minutes, as the others are.
2. A replay of that path in the tests, seen to fail: two tabs, the second one's question fails first, then the first
   one gets its answer.
3. The constant, the event, the rule and both configs. Then the condition in `useToday.ts` and its comment.
4. Both commands of the skill, then `sync`. Its `SKILL.md` gets a row for the new config that breaks and a line for
   the one that holds.

## Acceptance

- The replay shows boxes in the second tab at once, with no request of its own.
- A test counts the requests of two tabs over ten minutes: no more than before.
- `check-models.mjs run verify-day-sync` gives every recorded result, the old ones unchanged.
- Seen in a real browser with two tabs and a server on this machine that refuses the second tab's first question.
- `npm run check` exits 0.
