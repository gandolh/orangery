---
title: What the reminder and lost-answer briefs left
created: 2026-12-24
status: promoted
---

Promoted on 2026-12-24 to [task 29](../briefs/done/29-what-a-failed-request-leaves-open-is-judged-in-one-place.md),
[task 32](../briefs/todo/32-the-plant-cheers-when-another-tab-sent-the-lost-count.md), [task
33](../briefs/todo/33-a-purchase-without-an-answer-in-time-is-not-called-a-failure.md) and [task
34](../briefs/todo/34-a-reminder-that-comes-to-a-full-day-goes-too.md).

Seen by the builder of briefs 25 and 26. None of it was changed. The last three come from reading the code and were not
tried.

1. **A reminder that arrives while Today already shows a full day stays.** It goes only when the day or "full" changes
   again. It needs a fourth bottle that is tapped and still unsent at 20:00.
2. **On Account the device is saved twice,** once by the card and once by the shell that renews the reminder at
   opening. It does no harm.
3. **With two tabs open the other tab may send the lost count first,** and then no plant cheers for the fourth bottle.
4. **A purchase that reaches the server after the page's 15 seconds** may still be reported as not bought.
5. **`leavesItOpen` in `web/src/features/plants/usePlants.ts` repeats most of `isRetryable`.** Importing it from the
   Today feature would make a cycle. A shared home for the two needs the API module, which brief 26 could not touch.

**Not tried by briefs 25 and 26:** a real push service, an Android phone or an iPhone, a real bad network, the image
build.
