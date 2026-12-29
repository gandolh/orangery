# The main user flows

Four charts of what the owner sees and does in Orangery, in the words on the screen. A box is what the page shows, an
arrow is what happens. Each chart was drawn from a small checked model and read from the code at `66f03fa`.

## Drink a bottle and tap a box

```mermaid
---
title: "Drink a bottle and tap a box"
---
stateDiagram-v2
  s0: Loading today#8230;
  s1: A bottle wasn't saved
  s2: The boxes show what the server has
  s3: Orangery can't be reached
  s4: The box changes, its count is on the way
  s5: Sign in, the count stays on the device
  s6: Saved on this device, waiting to sync
  s7: Closed, the count stays on the device
  s8: The boxes this device showed last
  s9: Not saved yet. Keep this page open until it syncs
  [*] --> s0
  s0 --> s2: Today arrives
  s0 --> s3: no network, and you had signed out here
  s0 --> s6: no network, with a count that waits
  s0 --> s8: no network
  s0 --> s1: the server refuses the count
  s1 --> s2: the boxes go back
  s1 --> s4: you tap a box, or take one back
  s2 --> s4: you tap a box, or take one back
  s3 --> s0: the network is back, or you press Try again
  s4 --> s1: the server refuses the count
  s4 --> s2: the server takes the count
  s4 --> s5: your session has ended
  s4 --> s6: no network, or no server
  s4 --> s9: no network, or no server, and no room to store the count
  s5 --> s0: you sign in
  s6 --> s4: the network is back
  s6 --> s7: you close Orangery
  s7 --> s0: you open it again
  s8 --> s2: the network is back
  s8 --> s6: you tap a box, or take one back
  s8 --> s9: the same, with no room to store the count
  s9 --> s4: the network is back
  s9 --> s6: the browser has room again
```

A tap shows at once, and the page sends the count behind it. A count that waits goes up when the network is back, when the
page is shown again, every 30 seconds, and before anything else when Orangery is opened.

When the browser can't store the count, only the open page has it, and closing Orangery loses it. The page tries to store
it again every 30 seconds.

When the server's answer comes whole and this page can't read it, the waiting line says to reload the page instead. The
count waits and is sent again all the same.

Opened without a network, or while the server is down, Orangery shows the boxes this device showed last, moved to today. It
sends nothing until the server has said that the same owner is still signed in. If the session has ended, the sign-in page
opens, and the counts stay on the device.

This is the flow whose code can run in more than one order, so it has a model:
[verify-day-sync](../.claude/skills/verify-day-sync/SKILL.md). It found orders that lose a count. Each has a brief in
[corpus/briefs](../corpus/briefs/).

Leaves out: a second tab or a second device, a tap while an earlier count is on its way, and a session that ended before
Today was loaded.

## Midnight

```mermaid
---
title: "Midnight, for a page opened on Tuesday"
---
stateDiagram-v2
  s0: Tuesday's boxes
  s1: The new day, four empty boxes
  s2: Past midnight, still Tuesday's boxes
  s3: Tuesday's boxes, saved on this device, waiting to sync
  s4: The new day, four empty boxes, Tuesday's count waits
  s5: Past midnight, still Tuesday's boxes, a count waits
  s6: A bottle wasn't saved: the count for Tuesday came too late
  [*] --> s0
  s0 --> s1: midnight
  s0 --> s2: midnight, while the phone sleeps
  s0 --> s3: you tap a box without a network
  s3 --> s0: the network is back, Tuesday's count goes up
  s3 --> s4: midnight
  s3 --> s5: midnight, while the phone sleeps
  s4 --> s1: the network is back, Tuesday's count goes up
  s2 --> s1: you look
  s2 --> s1: you tap before it moves, and that tap counts for nothing
  s4 --> s6: the network is back, after a second midnight
  s5 --> s1: you look, Tuesday's count goes up first
  s5 --> s4: you look, without a network
  s5 --> s6: you look, after a second midnight
```

A page that you look at again shows the new day at once, before the server answers. One that you never left, on a computer
that slept, moves at your first tap or when the server answers. Yesterday stays open for a day, so a count from Tuesday
still goes up on Wednesday. After a second midnight it can't, and the page says so.

Leaves out: counts that wait for two days at once, a tap in the new day, and a phone whose clock is wrong.

## Four bottles, the streak, coins and a new plant

```mermaid
---
title: "Four bottles, the streak, coins and a new plant"
---
stateDiagram-v2
  s0: The plant waits for today's bottles
  s1: All four bottles, the plant is happy
  s2: The plant is thirsty, no streak yet
  s3: Plants, some coins to go
  s4: Plants, enough coins for the fern
  s5: Spend 25 coins on the fern?
  s6: The fern is on the shelf, as a seed
  [*] --> s0
  s0 --> s1: the fourth bottle pays coins
  s0 --> s2: midnight on a short day
  s1 --> s0: you take the fourth bottle back, and its coins go or midnight, the streak goes on
  s1 --> s3: you open Plants
  s2 --> s1: the fourth bottle pays coins
  s3 --> s1: you open Today
  s1 --> s2: you take the fourth bottle back, and its coins go
  s1 --> s4: you open Plants
  s4 --> s1: you open Today
  s4 --> s5: you press Buy the fern for 25 coins
  s5 --> s4: you press Cancel
  s5 --> s6: you press Buy the fern, and 25 coins go
  s6 --> s3: you put it on the sill, or press Not now
  s6 --> s4: you put it on the sill, or press Not now
```

The first full day of a streak pays 1 coin, the second 2, up to 10 a day. The plant on the sill is a sprout after 3 full
days and fully grown after 10. A missed day ends the streak and leaves the plant as it was. After a plant is bought,
taking the fourth bottle back can put the coins below zero; the shop then waits until they are enough again.

Leaves out: Plants opened before the day is full (it opens at any time), the other four plants for sale, the cheer after
the fourth bottle, and a purchase the server refuses or that finds no network.

## The evening reminder

```mermaid
---
title: "The evening reminder"
---
stateDiagram-v2
  s0: Off for this device
  s1: Asking this browser for permission
  s2: Blocked by this browser
  s3: On for this device
  s4: A full day, nothing is sent
  s5: 2 bottles left today, a litre to go before midnight
  s6: The reminder waits for the phone
  s7: Today is open
  [*] --> s0
  s0 --> s1: you turn on Remind me at 20:00
  s1 --> s0: you close the question
  s1 --> s2: you block it
  s1 --> s3: you allow it
  s2 --> s0: you allow notifications in the browser's settings
  s3 --> s0: you turn it off, or sign out
  s3 --> s4: 20:00, four bottles drunk
  s3 --> s5: 20:00, two bottles drunk
  s3 --> s6: 20:00, two bottles drunk, the phone is off
  s4 --> s3: midnight
  s4 --> s5: you take bottles back
  s5 --> s3: midnight
  s5 --> s7: you press it
  s6 --> s3: midnight, and it is never shown
  s6 --> s5: the phone is on again before midnight
  s7 --> s3: midnight
```

At 20:00 in Bucharest the server sends one push, only for a day short of four bottles, with the number of bottles left.
The push service holds it for a phone that is off, until midnight. If the push service is busy or out of reach, the server
tries that device again for a couple of hours at most.

Leaves out: a browser that can't show reminders, an iPhone before Orangery is on its Home Screen, a server without the
reminder's keys, "Send a test", a second device, and drinking the last bottles after 20:00.
