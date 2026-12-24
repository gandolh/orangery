---
title: The sign-out browser test can hang
created: 2026-12-24
status: done
---

"A sign-out leaves nothing to open without a network" in `web/e2e/offline.spec.ts` sometimes ends in a 30-second timeout
in `openOffline`. The test closes the page as soon as the address says `/login`. The address changes a moment before the
sign-in page is loaded, and Chromium can drop a close that arrives during that load, so `page.close()` never ends.

Seen on 2026-12-24 while brief 27 was built, in 10 of 92 runs on a busy machine. It is the test's own fault, not the
page's: a small page with no service worker loses closes the same way.

**What to change:** start `page.waitForEvent("load")` before the press on "Sign out", and wait for it before the page is
closed. Tried that way, it passed 25 times out of 25.

**Done on 2026-12-24** by [brief 28](../briefs/done/28-the-sign-out-browser-test-waits-for-the-sign-in-page.md). The test
now waits for the `load` event. 60 runs of it, on a busy machine: 8 hung before the change, none after.
