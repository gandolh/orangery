---
summary: What Orangery is, as settled with the owner on 2026-12-12. A water tracker for one person - four boxes a day, one per half-litre bottle, tapped as each bottle is drunk, starting again at midnight in Bucharest - with a potted plant on a windowsill that grows on days with all four bottles, coins from the streak that buy other plants, a 7-day strip and the streak under the boxes, and one push at 20:00 when the day is short. Signed in with Ward and synced through a small server, installable on the Android phone. What it leaves out and why.
updated: 2026-12-12
---

# Overview

Orangery is the owner's water tracker. The owner drinks from half-litre bottles and wants four a
day, two litres. The page shows four boxes; tapping one colours it in, and the next morning they
are empty again. Above the boxes a plant sits on a windowsill. It grows on days with all four
bottles, waits (and looks thirsty) after a day without, and never dies. The streak of full days
pays coins, and coins buy seeds for other plants.

The feel was asked for by name: something cute, like the Plant Nanny water tracker. That app is a
reference for the feel only. Orangery's plants, names, drawings and screens are its own
([decisions.md](decisions.md)).

## Who uses it

The owner alone, on the Android phone first and a desktop browser second. Nobody else gets an
account. The data lives on the owner's server so the phone and a desktop see the same day.

## What it does

- **Today.** Four boxes, one per 0.5 l bottle. A tap colours the next empty box; tapping the last
  coloured box takes it back. Four is the most a day holds.
- **The day.** A day runs from midnight to midnight in Bucharest, wherever the phone is.
- **The week.** A strip of the last seven days under the boxes, each day filled by how many bottles
  it had, and the streak: how many full days in a row.
- **The plant.** One plant sits on the windowsill and grows through three stages (seed, sprout,
  full) on full days. A missed day pauses it and it looks thirsty until the next full day.
- **Coins and the shop.** Each full day pays coins, more the longer the streak. The seed shop sells
  five more plants; any owned plant can go on the sill at any time.
- **The evening reminder.** At 20:00, if today has fewer than four bottles, one push notification.
- **On the phone.** Installable from Chrome on Android; a tap works without a signal and syncs
  later.

The rules for coins, growth and moods are in [garden-rules.md](garden-rules.md), and the words in
[glossary.md](glossary.md).

## What it leaves out

- **Other drinks, other sizes, millilitre counts.** The unit is the bottle the owner drinks from.
- **More than four a day.** The goal is the cap; the boxes don't overflow.
- **Accounts for anyone else, friends, sharing.** It is a personal app.
- **Plants that die or wilt back.** The owner chose a plant that waits over one that punishes.
- **Hourly nudges.** One evening reminder only.
- **A month calendar or charts.** Seven days and the streak are the history.

## Where it stands

See [status.md](status.md).
