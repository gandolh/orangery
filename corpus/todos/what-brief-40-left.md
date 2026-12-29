---
title: What brief 40 left
created: 2026-12-30
status: open
---

# What brief 40 left

Brief 40 made Today say when a bottle is not saved yet. Its builder noticed these and left them, because the brief
didn't name them.

- **A count that the browser couldn't store is forgotten when Today is left for Plants.**
  `web/src/features/today/useToday.ts`, the effect's cleanup: with an unstored count, nothing tries the save again or
  sends it once Today is left, and no line says so until Today is opened again. Read, not run. This is the one to take
  first, because the line of brief 40 is only on Today.
- **`corpus/wiki/tracker.md` is at the lint's 200 body lines.** The next addition needs a split first.
- **The lint passes while the catalog in `corpus/index.md` is older than a page's summary.** It was so for `status.md`
  before brief 40, which regenerated it. A check that compares the two would catch it.

## What to do then

Read each again in the code, then file briefs for the ones that hold.
