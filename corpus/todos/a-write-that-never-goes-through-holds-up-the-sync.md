---
title: A write that never goes through holds up the sync without a word
created: 2026-12-22
status: promoted
---

# A write that never goes through holds up the sync without a word

Promoted on 2026-12-24 to [task 30](../briefs/done/30-a-page-that-cant-read-the-answers-says-reload-it.md) and [task
31](../briefs/done/31-a-day-that-fails-no-longer-holds-up-the-other-days.md).

context: brief 11 ([done](../briefs/done/11-a-bottle-waits-when-the-server-is-restarting.md)) made one rule for "keep
the count and try again": `isRetryable` in `web/src/features/today/sync.ts`. It is right for a restart that ends. Two
cases don't end by themselves:

- **A 2xx answer the page can't read.** An old page that stayed open over a deploy can get an answer its schema
  refuses. The server has the count, but the page sends it again every 30 seconds for as long as it is open. It says
  "Saved on this device, waiting to sync." Before brief 11 it said "Reload it", which is what helps.
- **A day that always gets a 500.** The loop sends the oldest day first and stops at the first failure, so the counts
  of the other days wait behind it for as long as that day fails.

No bottle is lost in either: the counts stay on the device. No deploy so far causes the first one. The set times of
brief 16 were added so that an old page can read the new answer and a new page the old one.

To decide: when the page says "Reload it" again (after a number of tries, or at once when the answer came whole but
doesn't fit), and whether the loop goes on to the next day after a 5xx. Both change the modelled sync, so the
verify-day-sync skill's "When you change the code" applies.
