# Orangery

A water tracker for one person: four boxes a day, one per half-litre bottle, coloured in as each bottle is drunk, and
a potted plant on a windowsill that grows on days with all four.

```mermaid
flowchart LR
  phone["Phone or desktop browser<br/>(installable page, /orangery/)"] -->|"/orangery-api"| api["Fastify API<br/>(Node 26)"]
  api --> db[("SQLite<br/>one file in DATA_DIR")]
  phone -.->|"Sign in with Ward"| ward["Ward<br/>(OpenID Connect)"]
```

**Status:** Built. Sign-in (a local password, or Ward), the four boxes, the week and the streak, the coins, the seed shop
with its six drawn plants, the evening reminder and the agent bridge all work. What came when, and what is still open:
[status](corpus/wiki/status.md).

## What it does

- Four boxes for today; a tap colours the next one, and a tap on the last coloured box takes it back.
- The day runs midnight to midnight in Bucharest, and the boxes empty on their own at midnight.
- Full days in a row make a streak; the streak pays coins, and coins buy other plants.
- Installs from Chrome on Android. After a first visit it opens without a signal, on today's boxes: a tap waits on the
  phone and goes up by itself when the signal is back.

It is built for its owner alone: one account, no sharing, no goals other than four bottles. The plants and drawings
are its own; Plant Nanny was a reference for the feel only ([decisions](corpus/wiki/decisions.md)).

## How it works

Three npm workspaces: `shared` (schemas both sides use), `server` (the API and its SQLite file) and `web` (React on
ui-sdk, served as an installable page with a service worker). In development Vite serves the page on port 5183 and
forwards `/orangery-api` to the API on port 8816. More in [architecture](corpus/wiki/architecture.md).

## Run it locally

Requires Node 26.15.0 (`.nvmrc`) and npm 11.21.3 or newer.

```bash
npm ci
cp .env.example .env
npm run seed -w @orangery/server
npm run dev
```

The seed asks for a username and password on the terminal (or reads `SEED_USERNAME` and `SEED_PASSWORD` from `.env`).
Then open http://localhost:5183/orangery/. `npm run check` runs the type checks, lint, format check, conventions and
unit tests; `npm run test:e2e` runs the browser tests against a scratch database.

## Project layout

| Path              | What lives there                                           |
| ----------------- | ---------------------------------------------------------- |
| `shared/`         | Schemas and error codes the server and the web app share   |
| `server/`         | The Fastify API, its migrations and the seed command       |
| `web/`            | The page, its service worker and the browser tests         |
| `infrastructure/` | The API's Dockerfile and compose file                      |
| `scripts/`        | The contrast check                                         |
| `design/art/`     | The drawings' sources and how to redraw them               |
| `corpus/`         | The wiki and the numbered briefs the work follows          |

## Docs

- [corpus/](corpus/index.md): what was decided and why, where the work stands, and the briefs.
- [docs/user-flows.md](docs/user-flows.md): the four main flows as charts.
- [DESIGN.md](DESIGN.md): the look, its tokens and its rules; [design/art/](design/art/README.md): the drawings.

## License

No license yet; all rights reserved.
