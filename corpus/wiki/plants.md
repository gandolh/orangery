---
summary: How Orangery's plants and coins work in code, as built on 2026-12-16. Migration 2 stores only what can't be worked out later (the owned plants, the purchases, the plant on the sill, and on each full day the plant it was credited to); coins, each plant's full days, its stage and the mood are derived on every read, so a late write to yesterday reprices today and an undo takes coins and growth back. The Today answer's garden, GET and POST /api/plants, PUT /api/sill, the three cheer kinds, and PlantPicture as the one place a drawing is picked (every plant's own pixel-art strips since 2026-12-17). Read before touching coins, growth, the shop, the sill or the plant drawings.
updated: 2026-12-29
---

# Plants and coins

The rules come from [garden-rules.md](garden-rules.md) and the words from
[glossary.md](glossary.md). This page says how the code carries them out. The counting of bottles
is in [tracker.md](tracker.md).

## Storage

Migration 2 (`server/src/db/migrations.ts`) adds:

- **`owners.sill_plant`**: the plant on the sill, `mint` by default.
- **`days.credited_to`**: the plant a full day grew, or NULL while the day is short.
- **`owned_plants`**: the owner, the plant and when it was bought or given.
- **`purchases`**: the owner, the plant, the price paid and when.

A trigger on `owners` gives every new owner the mint, on the sill, the moment the first day is
recorded. The migration gives existing owners the mint too and credits their full days to it,
since it was the only plant.

## Derived, never stored

Worked out from the rows on every read (`shared/src/garden.ts` holds the rules, both sides import
them):

- **Coins earned**: every full day, walked in order, pays its place in its streak, at most 10
  (`coinsEarned`). A gap starts the count again at 1.
- **The balance**: coins earned minus the purchases. It can go below zero when a fourth bottle is
  undone after its coins were spent; the shop then waits.
- **Each plant's full days**: the days credited to it. Its **stage** follows: a seed to 2, a
  sprout from 3, full from 10 (`stageOf`).
- **The mood**: happy when today is full, thirsty when today isn't and yesterday was a counted day
  that ended short, content otherwise, the first day included (`moodOf`).
- **The next pay**: what the next full day pays, `min(streak + 1, 10)`.

Because nothing derived is stored, a write to yesterday that brief 02's window allows reprices
today's coins, and nothing drifts.

## The credit

Only the credit is stored, because the sill can change after a day filled. When a write makes a
day full, the day is credited to the plant on the sill at that moment; while it stays full it
keeps that credit, even if the sill changes; when it stops being full the credit is cleared, and
filling it again credits whatever is on the sill then (`writeDay` in
`server/src/features/days/today.ts`).

## The routes

All behind the sign-in guard.

- **`GET /api/today`** adds `garden`: the sill (`plant`, `stage`, `mood`, `fullDays`), `coins`
  and `nextPay`.
- **`PUT /api/days/:day`** answers `{ today, cheer }`, where `cheer` is null or one of:
  `fourth-bottle`; `new-stage` with the plant and its new stage; `streak` with the streak (7, 30,
  100 and every further 100). Only a write that made a day full cheers, and it makes one cheer,
  the biggest: a streak beats a new stage, which beats the fourth bottle.
- **`GET /api/plants`** lists the six plants, cheapest first, each with its price, whether it is
  owned and on the sill, its stage and full days, and the balance.
- **`POST /api/plants`** `{ "plant": "fern" }` buys one and answers 201 with the list. Refused
  with 409 `already_owned` (the mint included) or `not_enough_coins`.
- **`PUT /api/sill`** `{ "plant": "fern" }` puts an owned plant on the sill and answers with the
  list. Refused with 409 `not_owned`.

Each write runs in one transaction. The server code is split by what it owns:
`server/src/domain/owners.ts` (the owner's row, shared by every feature),
`server/src/features/coins/` (the full days and the purchases, and the balance),
`server/src/features/plants/` (the shelf, the sill, the credits, the garden and the routes) and
`server/src/features/days/` (the writes and the credit). Days use plants, plants use coins, and
nothing points back.

## The pages

- **Today's sill** (`web/src/features/today/Sill.tsx`): the plant at its stage and mood, its name,
  its stage and what it needs next, the mood in words, the coins as a link to Plants, and the next
  pay. While a write waits offline the mood and the next pay follow the boxes at once; the coins and
  the full days wait for the server, which owns the credit.
- **A cheer** plays a short wobble on the plant and shows its words in a live region for five
  seconds ("All four bottles. The mint is happy."). With reduced motion the words stay and the
  wobble doesn't play.
- **Plants** (`web/src/features/plants/`): the balance and a line on how coins are earned; the
  shelf, each plant at its stage, one marked "On the sill" and the others with "Put the fern on the
  sill"; the seed shop, each plant with its price. "Buy the fern for 25 coins" opens a confirm in
  the row ("Spend 25 coins of your 85 coins on the fern?"); "Buy the fern" buys it and offers to
  put it on the sill. A purchase the balance can't cover stays disabled, with how many coins to go.
- **A lost answer** (no network, 15 seconds of silence, a 5xx, a 2xx the page can't read) says nothing about a purchase or
  a move to the sill, so `usePlants.ts` loads the plants first. The plant is there: it goes on as after any purchase. It
  isn't: "The fern wasn't bought". The list can't be loaded either: "Orangery didn't hear back". It says that too when the
  15 seconds ran out (`ranOutOfTime` in `web/src/lib/api.ts`) and the plant isn't there, since the server may still be at
  work on the request and do it a moment later. The page doesn't look a second time by itself, and never buys again.
- **A purchase the server took for somebody else's** (`other_account`) wasn't made. Once the session has answered that the
  page's owner is signed in after all, the page says "The fern wasn't bought", without a reason. The same goes for a move
  to the sill, "The fern stayed on the shelf". When it was the look after a lost answer that the server took for somebody
  else's, the change may have been made: the page then says "Orangery didn't hear back", with the same words as for a look
  that failed (since 2026-12-29). When the page becomes another person's, or nobody is signed in, it says nothing.
- **A cheer whose answer was lost** is worked out on the page when the count is sent again (`missedCheer` in the today
  feature's `model.ts`), from the answer that was there before the first try. A 429 says that nothing was done, so after
  it the server's word counts. Another tab may have sent the count first: then the page works the cheer out from its next
  answer for Today (`cheersSentElsewhere` in `lostCheers.ts`, since 2026-12-25), unless a later count has come for that
  day. The other tab cheers as well when the count reaches the server through it for the first time. Each count cheers
  once at most on a page. A streak or a new stage that has played since the count was first sent, for the next day's
  fourth bottle say, doesn't play again: this count then gets the fourth bottle's cheer (since 2026-12-27). Only a cheer
  that the page works out itself is compared, never the server's own, and one that another tab played isn't known.
- **Navigation**: a tab bar at the bottom on a phone and the same three pages in the top bar from
  768 px (Today, Plants, Account).

## Where the drawing is picked

`PlantPicture` (`web/src/features/plants/PlantPicture.tsx`) takes the plant, the stage, the mood
and a playing cheer, and returns the drawing; the pages never draw a plant themselves. Every plant
gets its own pixel-art strip through `PlantSprite` (since 2026-12-17; the plain placeholder SVG that
stood in before is gone), labelled like "The mint, a sprout, thirsty". The seed shop shows each
plant at its seed stage. How the strips play and
how a plant is added: [design.md](design.md). No drawing, name or text here comes from Plant Nanny.

## The tests

- Rules: `shared/src/garden.test.ts` (pay by streak day, a broken streak, stages, moods, cheers).
- The API: `server/src/features/plants/routes.test.ts` (pay at 1, 2, 10 and 11; an undo takes the
  coins and the credit back; a late write reprices; growth only for the credited plant; thirsty
  after a missed day with the stage kept; the first day content; purchases refused when short or
  owned; a balance below zero with the shop waiting; the cheers). The migration's backfill:
  `server/src/db/migrations.test.ts`.
- The browser: `web/e2e/plants.spec.ts` lays a 12-day streak through `PUT /testing/history` (a
  route only the test API has), fills the day, buys the fern, puts it on the sill, and then shows a
  missed day's thirsty mood; once at 1280 x 800.
