# Index

The front door to Orangery's wiki and work tracker. Rules: [CLAUDE.md](CLAUDE.md).
Routing: [routing.md](routing.md). History: [log.md](log.md). Triage on the summary lines below and
open at most two or three pages.

## Wiki

<!-- BEGIN CATALOG -->

- [wiki/decisions.md](wiki/decisions.md) - Locked calls for Orangery, all settled 2026-12-12, each with what was rejected and why. One user, synced through a server with Ward sign-in rather than kept on the phone; the day is Bucharest's wherever the phone is; a missed day pauses the plant, which never wilts or dies; Plant Nanny is a reference for the feel and nothing is copied from it; the plants are drawn with sprite-gen and anidoodle after a one-plant pilot; the web's parts come from ui-sdk, not Base UI, as a trial with its agent bridge (revisited the same day). Read before proposing local-only data, other users, a punishing plant, borrowed art, hand-drawn plants or a move back to Base UI.
- [wiki/garden-rules.md](wiki/garden-rules.md) - The rules Orangery's code follows, settled 2026-12-12 in the owner's grill and the controller's calls the same night. Bottles and boxes (four a day, undo on the last one, only today changes), the Bucharest day, full days and the streak, coins (day n of a streak pays n, at most 10, taken back on undo, a balance that can dip below zero), growth (the plant on the sill when the fourth bottle lands gets the day; sprout after 3 full days, full after 7 more), the three moods, when the plant cheers, the six plants and their prices, and the evening reminder. Read before touching the tracker, the coins or the plants.
- [wiki/glossary.md](wiki/glossary.md) - Orangery's vocabulary, settled 2026-12-12 in the owner's grill. Bottle, box, day, full day, streak, week strip, plant, sill, shelf, stage (seed, sprout, full), mood (content, thirsty, happy), cheer, coins, seed shop and the evening reminder, each with the words it replaces. Code and copy use these words.
- [wiki/open-questions.md](wiki/open-questions.md) - Questions still open for Orangery as of 2026-12-12. Nothing waits on the owner before brief 04's look stop. Watched after the first weeks of use - whether a forgotten bottle (only today can change) breaks streaks often enough to keep yesterday open for a while, and whether the coin pace (every plant in about 45 perfect days) feels right. Asked at brief 04 - pixel art or sprite-gen's image mode, if a Codex or Grok login exists by then.
- [wiki/overview.md](wiki/overview.md) - What Orangery is, as settled with the owner on 2026-12-12. A water tracker for one person - four boxes a day, one per half-litre bottle, tapped as each bottle is drunk, starting again at midnight in Bucharest - with a potted plant on a windowsill that grows on days with all four bottles, coins from the streak that buy other plants, a 7-day strip and the streak under the boxes, and one push at 20:00 when the day is short. Signed in with Ward and synced through a small server, installable on the Android phone. What it leaves out and why.
- [wiki/status.md](wiki/status.md) - Where Orangery stands, as of 2026-12-12. The repo and its corpus were started that day after the owner's grill, with a GitHub remote; no code yet. Briefs 01-06 are in todo (the skeleton with Ward sign-in and an installable shell, the four boxes with the Bucharest day and the week strip, coins with the seed shop and growing plants, the mint art pilot with the look and a stop for the owner, the other five plants, the 20:00 reminder), and vps-deploy holds the stack brief. The order to build them in. Brief 01 was amended the same day: the web starts on ui-sdk with its agent bridge, a trial the owner asked for in three apps.

<!-- END CATALOG -->

## Work

- Where the work stands, and the roadmap: [wiki/status.md](wiki/status.md).
- Briefs: `briefs/todo/`, `briefs/done/`. Waiting on a condition: `briefs/blocked/`, `todos/blocked/`.
