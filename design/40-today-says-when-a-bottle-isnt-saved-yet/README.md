# Task 40: today says when a bottle is not saved yet

The drawing for task 40, approved by the owner on 2026-12-30 with one choice, below. This folder is the record of what
was approved. Nobody edits it later.

The owner approved the words as drawn: "Not saved yet. Keep this page open until it syncs."

The pictures were taken from the real page with a sketch of the change, `sketch.patch`: Wednesday 10 March 2027 by a
held clock, no network, and a storage that refuses. The account and the numbers are invented.

| File | What it shows |
| --- | --- |
| `today-390-light.webp` | Today on a phone as it was, with no network and a storage that refuses: "Saved on this device, waiting to sync." |
| `proposed-390-light.webp` | The same as approved: "Not saved yet. Keep this page open until it syncs.", on one line |
| `today-390-dark.webp` | The phone as it was, dark |
| `proposed-390-dark.webp` | The phone as approved, dark |
| `today-1280-light.webp` | A wide window as it was |
| `proposed-1280-light.webp` | A wide window as approved |
| `today-1280-dark.webp` | A wide window as it was, dark |
| `proposed-1280-dark.webp` | A wide window as approved, dark |
| `proposed-360-light.webp` | At 360 px the approved sentence takes two lines |
| `proposed-360-dark.webp` | The same, dark |
| `sketch.patch` | The sketch the proposed pictures were taken from |

## What is new

When the browser can't store a bottle and there is no network, the line under the boxes says "Not saved yet. Keep this
page open until it syncs." Before, it said "Saved on this device, waiting to sync.", which isn't true then. It is one
line at 390 and 1280 px and two lines at 360 px and narrower.

## What stays as it is

The icon, the place, the size and the colours of the line, and everything else on Today. As before, the line is under
the bottom bar when Today opens on a phone, and shows after a scroll. To keep the sentence true, the page's own retry
every 30 seconds also tries the save. Before, only a tap did.
