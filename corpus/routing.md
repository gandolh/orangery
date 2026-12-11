# Routing profile: Orangery

Read by the `orchestrate` skill at the start of a work request.

## Skill choices

| Purpose | Skill |
|---|---|
| Implement | `plan-split-dispatch` |
| Capture | `corpus-flow` |
| Query knowledge | `corpus-flow` §5 |
| Settle a design before briefs | `grill-me`, one question at a time |
| Code style | `house-style` |
| Server layout | `code-structure` |
| Web components | `base-ui` |
| The look | `hallmark` (new-build flow), then `impeccable` for fixes |
| Browser checks | `ui-test-plans` once the page exists |
| Review | inline (no project reviewer yet) |
| Pre-PR | none (work lands on main) |

## Intent table

| The user says | Route to |
|---|---|
| "add a todo", "note this for later" | `corpus-flow` §1 |
| "write the briefs", "promote X" | `corpus-flow` §2 |
| "let's build brief NN" | `corpus-flow` §3, then `plan-split-dispatch` |
| "what does the wiki say about X" | `corpus-flow` §5 |
| "grill me", "stress-test this design" | `grill-me` |
| "change the coins", "how does growth work" | [wiki/garden-rules.md](wiki/garden-rules.md) |

## READ / SKIP / SKILLS

| Always READ | Always SKIP | Load SKILL |
|---|---|---|
| [index.md](index.md) | `node_modules/`, `dist/`, `data/` | `corpus-flow` for any capture or completion |
| [wiki/status.md](wiki/status.md) | `vendor/` (generated or copied) | `plan-split-dispatch` for 3 or more independent chunks |
| [wiki/decisions.md](wiki/decisions.md) | `briefs/` and `todos/` wholesale | `grill-me` before a new feature |
| [wiki/glossary.md](wiki/glossary.md) | | `base-ui` for any page component |

## Knowledge routing

| Question shape | Layer | Why |
|---|---|---|
| "Why is it built this way?" | `wiki/` | The corpus is the why. |
| "What happens when a day is missed?" | [wiki/garden-rules.md](wiki/garden-rules.md) | The rules live in one page. |
| "Where does feature Y live?" | `grep` | Structural. Never ask the wiki. |
| "Did I get every usage?" | `grep -rnw` | Completeness needs exhaustive search. |
| "Does it do what the brief says?" | the tests | Behaviour is verified, not remembered. |

**Code graph:** not installed; there is no code yet. Revisit once the code passes a few thousand lines.
