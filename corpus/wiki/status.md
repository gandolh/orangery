---
summary: Where Orangery stands, as of 2026-12-12. The repo and its corpus were started that day after the owner's grill, with a GitHub remote; no code yet. Briefs 01-06 are in todo (the skeleton with Ward sign-in and an installable shell, the four boxes with the Bucharest day and the week strip, coins with the seed shop and growing plants, the mint art pilot with the look and a stop for the owner, the other five plants, the 20:00 reminder), and vps-deploy holds the stack brief. The order to build them in. Brief 01 was amended the same day: the web starts on ui-sdk with its agent bridge, a trial the owner asked for in three apps.
updated: 2026-12-12
---

# Status

## 2026-12-12: started

The owner asked for a water tracker in the spirit of Plant Nanny and was grilled on it the same
night (nine questions, one at a time). The answers are in [decisions.md](decisions.md),
[garden-rules.md](garden-rules.md) and [glossary.md](glossary.md). The repo has its GitHub remote
and no code.

## Roadmap

Build in this order; each brief names what it depends on.

| Brief | What | Waits on |
|---|---|---|
| 01 | the skeleton, Ward sign-in, an installable shell, on ui-sdk with its agent bridge (a trial) | nothing |
| 02 | four boxes, the Bucharest day, sync, the week strip and the streak | 01 |
| 03 | coins, the seed shop, plants that grow (placeholder drawings) | 02 |
| 06 | the 20:00 evening reminder | 02 |
| 04 | the mint drawn with sprite-gen and anidoodle, the look, a stop for the owner | 03 |
| 05 | the other five plants | 04 and the owner's yes |

The web is built on ui-sdk rather than Base UI, a trial the owner started on 2026-12-12 in Orangery, Lectern and
Oriel ([decisions.md](decisions.md)); every brief that touches the web adds to the trial page brief 01 writes.

The deploy is vps-deploy's `orangery` stack brief, filed the same day; it can go out after 03 so
the owner uses the tracker while the art is drawn. The site's front page gets an Orangery card in
the same rollout.
