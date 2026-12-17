---
summary: Where Orangery stands, as of 2026-12-17. Briefs 01, 02, 03, 06 and 04 are built - three workspaces on Node 26.15.0, the API with ward-auth sign-in, the page on ui-sdk with its agent bridge, installable and opening offline; then the four boxes on the Bucharest day, an offline queue, the midnight move, the week strip and the streak; then coins, the seed shop and plants that grow, with a tab bar; then the 20:00 evening reminder by web push; then the mint in pixel art on a windowsill, the icon and a palette taken from the drawing, approved by the owner on 2026-12-17 - with Ward's seed entry, the image build and a first real push on the Android phone left for the owner. Brief 05 (the other five plants) is next in todo, and vps-deploy holds the stack brief. The order to build them in. The web is a ui-sdk trial the owner asked for in three apps.
updated: 2026-12-17
---

# Status

## 2026-12-12: started

The owner asked for a water tracker in the spirit of Plant Nanny and was grilled on it the same
night (nine questions, one at a time). The answers are in [decisions.md](decisions.md),
[garden-rules.md](garden-rules.md) and [glossary.md](glossary.md). The repo has its GitHub remote
and no code.

## 2026-12-16: brief 01 built

The skeleton is in: three workspaces, the API on 8816 (with and without `/orangery-api`), a password
sign-in and "Sign in with Ward" through the vendored ward-auth, and the page at `/orangery/` on
ui-sdk with a sign-in gate, a placeholder Today and the account page. It installs from Chrome and
opens offline after one visit. How it fits together: [architecture.md](architecture.md); the
trial's evidence so far: [ui-sdk-trial.md](ui-sdk-trial.md).

Left for the owner: Ward's local seed entry (the brief's outcome has the exact line) and a first
image build where Docker Hub and Alpine's mirror are reachable.

## 2026-12-16: brief 02 built

Today works: four boxes for the Bucharest day, the count, the week strip and the streak. Taps
made offline wait on the device and go up when the signal is back; a page left open empties its
boxes at midnight. How: [tracker.md](tracker.md).

## 2026-12-16: brief 03 built

The plants work, with plain placeholder drawings: full days pay coins by their place in the
streak, the coins buy the five other plants in the seed shop, and only the plant on the sill grows,
a seed, then a sprout at 3 full days and full at 10. It looks happy on a full day and thirsty after
a short one. A tab bar on the phone holds Today, Plants and Account. How:
[plants.md](plants.md).

## 2026-12-16: brief 06 built

The evening reminder works: on a day short of four bottles, each device the owner turned it on
for gets one push at 20:00 Bucharest time, "2 bottles left today", and a tap opens Today. The
switch is on the Account page. How: [reminder.md](reminder.md). Left for the owner: the VAPID
settings in the deploy's secrets, then turning it on from the Android phone and seeing the first
20:00 push arrive.

## 2026-12-17: brief 04 built

The mint is drawn: pixel art at three stages in three moods with a cheer, standing on a windowsill
that is day or night as the phone's theme is, and the sprout in its pot is the icon. Today and Plants
take their colours from the drawing. The owner approved the look the same day ("looks good"). The
other five plants still show the placeholder. How: [design.md](design.md); the system:
`DESIGN.md`; the drawings: `design/art/README.md`.

## Roadmap

Build in this order; each brief names what it depends on.

| Brief | What | Waits on |
|---|---|---|
| 01 | the skeleton, Ward sign-in, an installable shell, on ui-sdk with its agent bridge (a trial) | done 2026-12-16 |
| 02 | four boxes, the Bucharest day, sync, the week strip and the streak | done 2026-12-16 |
| 03 | coins, the seed shop, plants that grow (placeholder drawings) | done 2026-12-16 |
| 06 | the 20:00 evening reminder | done 2026-12-16 |
| 04 | the mint drawn in pixel art (anidoodle), the look, a stop for the owner | done 2026-12-17 |
| 05 | the other five plants | ready: the owner said yes on 2026-12-17 |

The web is built on ui-sdk rather than Base UI, a trial the owner started on 2026-12-12 in Orangery, Lectern and
Oriel ([decisions.md](decisions.md)); every brief that touches the web adds to the trial page brief 01 writes.

The deploy is vps-deploy's `orangery` stack brief, filed the same day; it can go out after 03 so
the owner uses the tracker while the art is drawn. The site's front page gets an Orangery card in
the same rollout.
