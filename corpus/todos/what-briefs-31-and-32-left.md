---
title: What briefs 31 and 32 left
created: 2026-12-25
status: promoted
tags: [web]
---

# What briefs 31 and 32 left

Promoted on 2026-12-27 to [task 35](../briefs/done/35-an-answer-for-today-no-longer-drops-a-reminder-being-shown.md),
[task 36](../briefs/done/36-a-streak-or-a-new-stage-cheers-once.md) and [task
37](../briefs/todo/37-a-tab-that-could-not-ask-gets-its-boxes-from-the-other-tab.md).

Read in the code or measured in a test, none of them seen in the app.

1. **A reminder could be dropped while it is being shown.** In the browser test, asking Chromium for `getNotifications()` right after
   a push lost 14 of 240 reminders, and none when the question came after the worker had shown it. The app asks the same question
   with every answer (`web/src/features/reminder/opening.ts:22`), so an answer that arrives in those milliseconds could do it too.
   Try it first, with the page open and a push at the same moment.
2. **A streak's cheer could play twice** (`web/src/features/today/sync.ts`): the server stores a count and then answers 500, and
   another day's bottle cheers meanwhile.
3. **The day-sync model:** `OpensWithoutASignal` doesn't hold with two tabs when one of them failed before the other got its first
   answer. No recorded config looks at that.
