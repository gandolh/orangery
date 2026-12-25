---
summary: The rules Orangery's code follows, settled 2026-12-12 in the owner's grill and the controller's calls the same night. Bottles and boxes (four a day, undo on the last one, only today changes), the Bucharest day, full days and the streak, coins (day n of a streak pays n, at most 10, taken back on undo, a balance that can dip below zero), growth (the plant on the sill when the fourth bottle lands gets the day; sprout after 3 full days, full after 7 more), the three moods, when the plant cheers, the six plants and their prices, and the evening reminder. Read before touching the tracker, the coins or the plants.
updated: 2026-12-25
---

# Garden rules

Settled with the owner on 2026-12-12. Lines marked _(call)_ are the controller's, made by
convention and reported to the owner the same night; anything else is the owner's answer. The
words are defined in [glossary.md](glossary.md).

## Bottles and boxes

- A bottle is 0.5 l. A day has four boxes; four bottles is the goal and the most a day holds.
- A tap on an empty box adds a bottle, and the boxes fill from the first. A tap on the last filled
  box takes that bottle back _(call)_. A tap on any other filled box does nothing.
- Only today changes _(call)_. Past days are read-only, so a forgotten bottle is lost. If that
  breaks streaks in practice, a later brief can keep yesterday open for a while
  ([open-questions.md](open-questions.md)).

## The day

- A day runs from midnight to midnight in the Europe/Bucharest zone, on the phone, the desktop
  and the server alike, wherever the phone happens to be _(call)_.
- The server decides which day "today" is. A page left open over midnight moves to the new day by
  itself.
- The first day is the day the owner first signs in. Days before it don't count as missed.

## Full days and the streak

- A full day has four bottles.
- The streak counts full days in a row, ending today if today is full, else ending yesterday.
  Today under way never breaks it; a day that ends short does.
- The week strip shows the last seven days, today last, each marked by its bottle count (0 to 4).

## Coins

- When a day becomes full it pays coins: day n of the streak pays n, at most 10. A streak's first
  day pays 1, its tenth and every later day 10. A broken streak starts again at 1.
- The coins land the moment the fourth bottle does. Taking that bottle back takes them back.
- The balance is everything earned minus everything spent. An undo after spending can push it
  below zero; the shop then waits until it climbs back _(call)_.
- A purchase whose answer was lost is looked up on the shelf before Orangery says how it went, and is never sent a second
  time by itself. Putting a plant on the sill goes the same way.

## Growth

- Only the plant on the sill grows. A full day goes to the plant that was on the sill when its
  fourth bottle landed, and switching later doesn't move it. Taking the fourth bottle back takes
  the day away from that plant.
- Stages by full days given: seed 0 to 2, sprout from 3, full from 10 (3, then 7 more) _(call)_.
  A full plant stays full; later full days still count for it.
- A missed day takes nothing away: growth pauses and the plant looks thirsty. It never wilts back
  and never dies.
- Each plant keeps its own count. Any owned plant can go on the sill at any time.

## Moods

| Mood | When |
|---|---|
| happy | today is full |
| thirsty | today isn't full, and the day before was a counted day that ended short |
| content | otherwise: today under way after a full day, or the very first day |

The plant also cheers (a short animation, not a fourth mood) when the fourth bottle lands, when it
reaches a new stage, and when the streak reaches 7, 30, 100 and every further 100 _(call)_. It cheers too when the answer
to that fourth bottle was lost and the page or another tab has sent it again, but not when the page was opened anew in
between.

## The plants

Six original plants, picked by the controller _(call)_: plain species, each drawn for Orangery.

| Plant | Price |
|---|---|
| mint | free, on the sill from the first day |
| fern | 25 |
| aloe | 50 |
| geranium | 75 |
| lemon tree | 100 |
| orange tree | 150, the plant the app is named for |

A bought plant starts as a seed on the shelf; the shop offers to put it on the sill at once. Each
plant has nine drawings: three stages times three moods. A perfect run from nothing buys every
plant in about 45 days.

## The evening reminder

One push at 20:00 Bucharest time, only if today has fewer than four bottles, saying how many are
left. Nothing else is ever sent. A push that didn't get through is tried again that evening; a
device still gets one reminder.
