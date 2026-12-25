# Orangery

A water tracker for one person. You drink from half-litre bottles, you tap a box for each one, and a pixel-art plant on
a windowsill grows on the days you finish all four.

<p align="center">
  <img src="docs/images/today.webp" width="32%" alt="The Today page on a phone by day: a full-grown mint on a windowsill, two of four boxes coloured in, and a strip of the last seven days with five full days in a row">
  <img src="docs/images/today-night.webp" width="32%" alt="The same page in the dark theme: the windowsill at night, with lit windows in the distance">
  <img src="docs/images/plants.webp" width="32%" alt="The Plants page: 90 coins, the mint on the shelf, and seeds of a fern, an aloe and a geranium for sale">
</p>

**Status:** Personal project for one user. Everything on this page is built. The
[status page](corpus/wiki/status.md) says what came when and what is still open.

## What it does

- Four boxes, one per bottle. Tap the next one to colour it in, tap the last one again to take it back.
- The boxes empty at midnight in Bucharest, wherever the phone is.
- Four bottles make a full day. Full days in a row pay coins, 1 for the first and up to 10 a day, and coins buy seeds.
- Six plants, each drawn as a seed, a sprout and a grown plant. Only the one on the sill grows.
- One push notification at 20:00, and only when the day is still short.
- It opens without a signal. Taps wait on the phone and go up when the network is back.

A day you miss pauses the plant. It looks thirsty and waits for you, and it never wilts or dies. There are no
millilitres, no other drinks, no charts and nobody to share with. The feel comes from the Plant Nanny app, but the
plants, names and drawings here are its own.

## How it works

```mermaid
flowchart LR
  phone["Phone or desktop browser<br/>installed page, /orangery/"] -->|"/orangery-api"| api["Fastify API<br/>Node 26"]
  api --> db[("SQLite<br/>one file")]
  phone -.->|"optional sign-in"| ward["Ward<br/>OpenID Connect"]
  api -.->|"20:00, if the day is short"| push["the browser's push service"]
```

The server stores only the bottles of each day, the plants you bought and the one on the sill. Coins, streaks, growth
and mood are worked out from those on every read, so taking a bottle back also takes back what it paid. The page keeps
unsent taps on the device as one count per day and sends them in order. That sync has a
[checked model](.claude/skills/verify-day-sync/SKILL.md) in TLA+, which found five faults in it. All five are fixed.

[docs/user-flows.md](docs/user-flows.md) has the four main flows as charts, and the
[architecture page](corpus/wiki/architecture.md) goes further.

## Run it locally

You need Node 26.15.0 (`.nvmrc`) and npm 11.21.3 or newer.

```bash
npm ci
cp .env.example .env
npm run seed -w @orangery/server
npm run dev
```

The seed asks for a username and a password on the terminal, or reads `SEED_USERNAME` and `SEED_PASSWORD` from `.env`.
Open <http://localhost:5183/orangery/> and sign in with them. The page is on port 5183 and forwards `/orangery-api` to
the API on 8816.

`npm run check` is the whole gate: types, lint, format, conventions and unit tests. `npm run test:e2e` runs the browser
tests on a scratch database.

## Project layout

| Path | What lives there |
|---|---|
| `shared/` | Schemas and error codes both sides use, and the Bucharest day |
| `server/` | The Fastify API, its migrations and the seed command |
| `web/` | The React page, its service worker and the browser tests |
| `design/art/` | Where the plants were drawn, and how to draw another |
| `infrastructure/` | The API's Dockerfile and compose file |
| `corpus/` | The project's wiki and the numbered briefs the work follows |

## Docs

- [docs/](docs/README.md): the flow charts, and how the images here were made
- [DESIGN.md](DESIGN.md): the look, its colours and its rules
- [corpus/](corpus/index.md): what was decided and why, and where the work stands

## License

No license yet; all rights reserved.
