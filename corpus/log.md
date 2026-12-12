# Log

## [2026-12-12] decision | Grill on the water tracker
The owner wants four half-litre bottles a day, tapped into four boxes that empty at midnight, and
something cute like Plant Nanny. Settled: a plant on a windowsill that grows on full days, pauses
and looks thirsty after a missed one and never dies; coins that grow with the streak buy five more
plants; a 7-day strip and the streak; one 20:00 reminder; one user, synced through a server with
Ward sign-in; plants drawn with sprite-gen and anidoodle after a one-plant pilot. Named Orangery.
See wiki/decisions.md and wiki/garden-rules.md.

## [2026-12-12] maintenance | Repo and corpus started
Empty repo with its GitHub remote. Spine pages (overview, status, decisions, garden rules,
glossary, open questions), routing and lint. Briefs 01-06 in todo; vps-deploy holds the stack
brief.

## [2026-12-12] todo | Brief 01 starts from versions without known faults

The dependency audit of 2026-12-12 found Almanac, whose files brief 01 copies, on a Node two security releases old. Brief 01 now names Node 24.24.0, `better-sqlite3` 13.2.0 and the newest house-style's lint pins.

## [2026-12-12] todo | brief 01 starts on Node 26.15.0

The owner asked to move every repo to Node 26, and npm with it. Nothing is built here, so [brief 01](briefs/todo/01-skeleton-sign-in-and-an-installable-shell.md) starts on 26.15.0 and the npm 11.21.3 that comes with it. If a web test says `localStorage` is undefined, `execArgv: ["--no-experimental-webstorage"]` in the Vitest config is the cure: Node 26 has its own, and it hides happy-dom's.
