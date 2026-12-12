# Task 01: The skeleton, Ward sign-in and an installable shell

**Builder:** Sonnet: the estate's stack laid down from a sibling app, nothing new.

**Before you start:** run `brief-board guide`.

## Context

Orangery has no code. This brief lays down the estate's stack the way Almanac has it today, so
every later brief only adds. Almanac is the newest app with the same shape (three workspaces,
Fastify 5 with SQLite, Ward sign-in, the house-style harness, push notifications later): read its
root `package.json`, `tsconfig.base.json`, `eslint.config.js`, `knip.config.js`,
`vitest.config.ts`, `scripts/`, `infrastructure/`, `server/src/{config,app,server,seed}.ts`,
`server/src/plugins/auth/`, `server/src/db/`, `web/vite.config.ts` and `web/src/{base,router,api,
main,App}.ts*`, and its `corpus/wiki/architecture.md`. Copy the patterns, not Almanac's features
or names. Follow the skills `house-style`, `code-structure` and `base-ui`.

What the app is and its words: [overview.md](../../wiki/overview.md),
[glossary.md](../../wiki/glossary.md), [decisions.md](../../wiki/decisions.md).

Ports, checked free on 2026-12-12: the API on **8816**, Vite on **5183**. The page lives at
`/orangery/` and the API at `/orangery-api`, which Caddy strips in production and the server
strips too, so one build runs both ways.

## Files you OWN

- Root: `package.json` (name `orangery`, workspaces `shared`, `server`, `web`, Node 26 or later,
  Almanac's scripts, `better-sqlite3` 13.2.0 and the newest house-style's lint pins), `package-lock.json`, `.npmrc`, `.nvmrc`, `tsconfig.base.json`, `tsconfig.json`,
  `eslint.config.js`, `prettier.config.js`, `knip.config.js`, `vitest.config.ts`, `.gitignore`,
  `.env.example`, `README.md`, `scripts/`, `vendor/house-style/` (synced, not hand-written)
- `shared/` (`@orangery/shared`), `server/` (`@orangery/server`), `web/` (`@orangery/web`)
- `server/vendor/ward/` and `web/vendor/ward/`: ward-auth, copied as it is from the newest vendored
  copy in a sibling app (Almanac's), byte for byte
- `infrastructure/Dockerfile` (on `node:26.15.0-alpine`, with `.nvmrc` on the same version; Almanac's 24.22.1
  misses two security releases), `infrastructure/docker-compose.yml` (loopback-only port, as Almanac's)
- The root `CLAUDE.md`'s Commands section
- `corpus/wiki/architecture.md` (new), `corpus/wiki/status.md`, `corpus/.planned-roots`,
  `corpus/log.md`
- In the Ward repo, `infrastructure/local/seed.mjs` only: one `orangery` entry beside Almanac's
  (dev `http://localhost:5183/orangery/`, API `/orangery-api`, env file `.env`), committed there
  on its own with a plain message

## Files you must NOT touch

- Any other file in the Ward repo or in any other sibling repo
- `.env` (read it only through the server's own loader; never print a value)

## What to do

1. **Workspaces and the harness.** Almanac's pinned versions and scripts: `dev`, `build`,
   `start`, `test`, `typecheck`, `lint`, `format`, `check`, `check:fast`. Sync house-style
   rather than copying its files.
2. **Settings.** Almanac's reader with Orangery's names: `HOST`, `PORT` (8816), `DATA_DIR`
   (empty means `data/` under the repo root), `PUBLIC_ORIGIN` (default the dev page),
   `ORANGERY_BASE` (`/orangery/`), the five `WARD_OIDC_*` read by ward-auth's own reader (empty
   issuer means local accounts only, the redirect URI must end in
   `/orangery-api/auth/ward/callback`), `AUTH_TRUSTED_PROXIES`. A bad value stops the start
   naming the variable, never echoing it.
3. **The database.** One SQLite file, WAL, foreign keys, migrations under `PRAGMA user_version`;
   the accounts table only.
4. **Sign-in.** As Almanac: the guard on every API route but health, the Origin check on writes,
   a local account from the seed command, "Sign in with Ward" when Ward is set, no sign-up page.
   One person uses this app; the seed makes the owner's account.
5. **The page.** Vite on 5183 (`strictPort`), base `/orangery/`, the dev proxy for
   `/orangery-api` stripping the prefix. A sign-in gate, an account page (who is signed in, Link
   Ward, Sign out) and one placeholder Today page that says the four boxes and the plant come
   next. No top-level navigation yet beyond Today and the account. Light and dark from the system.
6. **Installable.** A web app manifest (name and short name Orangery, `start_url` and `scope`
   `/orangery/`, standalone, a theme colour from the stylesheet's tokens) and a placeholder icon
   at 192 and 512 px plus a maskable one, drawn simply in code for now (the art brief replaces
   it). A hand-written service worker, no plugin, scoped to `/orangery/`, that caches the built
   shell so the page opens without a signal and serves the API from the network only. It stays
   small; the evening reminder adds its push handler later.
7. **Ward's local seed** gets Orangery's entry (Files you OWN). Run it if the local Ward
   container is up, so `.env` gets the `WARD_OIDC_*` lines; never print them.
8. **`README.md`** by the readme-docs standard, short: what Orangery is, how to run it, the
   corpus. No screenshots yet.
9. **`architecture.md`**: the three workspaces, the request path in dev and in production, the
   ports, where the data lives, the service worker's caching rule.

## Acceptance

- `npm run check` passes. Tests cover the settings (defaults, an empty value, a bad port named),
  health with and without the prefix, a 401 on a guarded route in the contract's shape, a local
  sign-in, a refused cross-site write, and the seed run twice against a scratch database.
- `npm run dev` serves the page at `http://localhost:5183/orangery/`; a browser walk at 412 x 915
  signs in locally and out. If `.env` has the `WARD_OIDC_*` lines, "Sign in with Ward" is walked
  against the local Ward too; otherwise the outcome says so.
- Chrome's installability check passes on the built page (the manifest is valid and the service
  worker controls the page); the built page opens offline after one visit.
- The Ward repo's only change is the seed entry, in its own commit.
- No key, password, machine path, domain or username in either repo.
