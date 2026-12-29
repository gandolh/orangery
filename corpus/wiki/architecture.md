---
summary: How Orangery is put together, as built on 2026-12-16. Three npm workspaces (shared, server, web), the server's features (health, days, plants, coins, push, reminder) and the web's pages (Today, Plants, Account) behind a tab bar; the page at /orangery/ and the API at /orangery-api, the prefix stripped by Caddy in production and by the server itself, so one build runs both ways; the API on 8816 and Vite on 5183; one SQLite file in DATA_DIR; a hand-written service worker that keeps the built shell, never touches the API and shows the evening reminder; sign-in through the vendored ward-auth library, with a gate that opens the remembered owner's page while the server can't be asked; the web's parts from ui-sdk behind wrappers, with an agent bridge that refuses whatever its policy leaves out. Read before adding a route, a table, a page or a control.
updated: 2026-12-29
---

# Architecture

## The three workspaces

- **`shared/`**: what both sides read. The error codes and the error body's schema, the
  Bucharest day helpers, the Today answer with the function that builds its counts, so the server
  and the page's offline view can't disagree ([tracker.md](tracker.md)), and the plants, their
  prices and the rules for coins, stages, moods and cheers ([plants.md](plants.md)). Built to `shared/dist` with
  `tsc -b`, which `npm run dev`, `npm test` and the e2e tests run first.
- **`server/`**: Fastify 5 with zod schemas (`@fastify/type-provider-zod`) and better-sqlite3. The
  entry is `server/src/server.ts`; `app.ts` builds the app from the settings and registers each
  feature from `server/src/features/<name>/` (`health`, `days`, `plants`, with `coins` used by
  both; `push` and `reminder` for the evening reminder, [reminder.md](reminder.md)), each with the
  clock in its context, so tests set the time. The owner's row, which every
  feature hangs from, is in `server/src/domain/owners.ts`. Settings come from the environment through
  `config.ts`, which reads `.env` at the repo root when it exists and names a bad value without
  echoing it.
- **`web/`**: React 19 with Vite 8 and Tailwind 4. Pages live in `web/src/features/<name>/`
  (Today, Plants, Account, and the sign-in gate), the ui-sdk wrappers in `web/src/components/ui/`,
  the agent bridge in `web/src/agent/`. A small router in `web/src/router.ts` maps paths under the
  base to pages; `web/src/layout/AppShell.tsx` puts them in a tab bar on a phone and in the top
  bar from 768 px.

The house-style harness (`vendor/house-style/`, synced from the skills library) supplies the lint,
format, dependency-cruiser and structure rules; `npm run check` runs them all.

## The request path

The page lives at `/orangery/` and the API at `/orangery-api`.

- **In development**, Vite serves the page on port 5183 and forwards `/orangery-api` to the API
  on 127.0.0.1:8816, stripping the prefix and setting `Origin` to `PUBLIC_ORIGIN` for same-origin
  requests.
- **In production**, Caddy serves the built page from `web/dist` under `/orangery/` and forwards
  `/orangery-api` to the API container, which publishes 8816 on loopback only
  (`infrastructure/docker-compose.yml`). Caddy strips the prefix.
- **The server strips it too** (Fastify's `rewriteUrl`), so a request that arrives with the
  prefix and one that arrives without it reach the same route. One build runs both ways.

Routes are written without the prefix (`GET /api/health`). Every route needs a signed-in session
except those in `PUBLIC_ROUTES` (`server/src/plugins/auth/index.ts`); a request without one gets a
401 with `{ "error": { "code": "unauthorized", ... } }`. Writes from another origin are refused
before they reach a route.

## Sign-in

Accounts and sessions come from the vendored **ward-auth** library (`server/vendor/ward` and
`web/vendor/ward`, byte-identical to the copies in Almanac). It gives a local username and
password, a session cookie (`orangery_session`, path `/orangery-api`), a login lockout, and
"Sign in with Ward" over OpenID Connect when the five `WARD_OIDC_*` settings are present. With
them absent the page offers the password alone. The first account comes from
`npm run seed -w @orangery/server`.

The page's sign-in gate (`web/src/features/auth/AuthGate.tsx`) asks the server who is signed in and hands the pages that
owner (`useOwner`). When the server can't be asked, it hands them the owner this browser remembers, marked as not checked,
and asks again by itself. What such a page may show and send: [tracker.md](tracker.md), "Opening without a signal".

**A request says whose page it comes from** (2026-12-25). `apiRequest` puts the name the gate has drawn the page for into
the header `X-Orangery-Owner`, percent-encoded. An action with more than one request takes the name when it starts and
hands it to each of them (`owner`), whoever's page it is by the last one. When the session is somebody else's, the page
guard (`server/src/plugins/auth/guard.ts`) answers 409 `other_account` before a route reads or writes anything. A request
without the header goes by the session alone, and the auth routes don't look at it: they are how the page finds out who
is signed in. The service worker neither adds nor drops it, since it leaves requests for the API to the browser.

## Where the data lives

One SQLite file, `orangery.db`, in `DATA_DIR` (`./data` by default, `/data` in the container,
both ignored by git). WAL mode and foreign keys are on. The accounts tables come from ward-auth's
own migration; Orangery's tables come from `server/src/db/migrations.ts`, numbered by
`PRAGMA user_version`; the pending ones run together in one transaction.

## The service worker

`web/public/sw.js`, hand-written, scoped to `/orangery/`, cache `orangery-shell-v<n>`.

- **Install** keeps the manifest and the icons, then the page with the `/assets/` files it names, then every drawing in
  `/art/` (since 2026-12-29: 74 files, 111 KB). The drawings are asked for at once, each has 15 seconds, and one that
  can't be had doesn't fail the install. One that is kept already isn't asked for again.
- **Only a page that names a file under `/assets/` is kept** (2026-12-24), as every build of Orangery does. A hotel's
  sign-in page or a host's "back soon" page is shown as it came and changes nothing that is kept. At the install the
  worker then keeps no page, and the next visit brings one.
- **The page is stored last** (2026-12-23), after every script and style it names is stored. If one
  can't be had, or comes as HTML (the static host answers a missing file with the page and a 200),
  the page kept before stays with its files. Old assets are deleted only after the new page is
  stored.
- **One update of the kept page at a time** (2026-12-24), in the order the pages arrived whole, under the Web Lock
  `orangery-shell`. The lock is the site's, so an old worker and a new one share it. Without it, two tabs that
  brought an old and a new page right after a deploy could delete each other's files. A browser with no Web Locks runs the
  updates as they come.
- **A file has 15 seconds to come,** its body included, and then counts as one that can't be had: a host that never
  answers would otherwise hold the lock. The page's text is read before the lock is asked for, for the same reason.
- **Navigation** is network first. The kept page opens instead when the fetch fails, when the status
  is 500 or more, and when there is no answer after 4 seconds; a late answer still renews it. With
  no kept page the browser's own answer is passed on, without the 4 seconds.
- **Assets** are cache first; their names carry a content hash, so a kept one is never stale.
- **The drawings** (`/art/`) are kept at the install, so the plant has a drawing for a mood it has not been in before,
  also without a network. One that couldn't be had then is kept when first shown. Their names carry no hash, so the kept
  one answers and is renewed behind it. The worker goes through no build and builds the names itself, from the plants,
  the stages and the loops: a new plant goes into its list too, and `web/src/lib/sw.test.ts` fails until it does.
- **Kept files are matched with `ignoreVary`,** so a host that sends `Vary` doesn't hide them.
- **The API is never handled**: anything under `/orangery-api`, or outside the scope, goes to the
  network untouched. Offline writes are the page's job, not the worker's.
- **A push** shows the evening reminder; **a tap** on it focuses or opens Orangery at Today
  ([reminder.md](reminder.md)).

A production build registers it on load. The dev server's page registers it only when the
reminder is turned on, since push needs it. The page listens to it in both: a window the worker
can't move gets an `orangery:open` message and moves itself. Bump the cache name when the form of what
it holds changes.

## ui-sdk and the agent bridge

The web's parts (buttons, fields, dialogs, toasts) are ui-sdk's `0.1.0-beta.25`, a trial
([ui-sdk-trial.md](ui-sdk-trial.md)). Only `web/src/components/ui/` and `web/src/agent/` may import
`@ui-sdk/*`; a lint block in `eslint.config.js` refuses it anywhere else. `OverlayHost` sits in
the app's root with a styled toast and a styled confirm dialog; pages call `notify()` and `ask()`.

ui-sdk lists every part on the page for an agent. `web/src/agent/` builds that bridge with
Orangery's policy (`policy.ts`): a step runs only if the policy lists its control, and a step on a
control marked `data-agent-confirm` runs only after the owner says yes in a dialog. `main.tsx`
offers the bridge to the browser's own agent through WebMCP (`document.modelContext`) where the
browser has it. Signing in and out, linking Ward, the password and the evening reminder are never
listed.

## Ports

| What                     | Port |
| ------------------------ | ---- |
| The API                  | 8816 |
| Vite in development      | 5183 |
| `vite preview`           | 4183 |
| e2e: Vite, the built page, then the API | 5184, 5185, 8817 |

The browser tests (`npm run test:e2e`) start their own Vite, a build of the page behind `vite preview` (only a
built page has the service worker) and their own API on a scratch database with a throwaway password, and run
one spec at a time, since the specs share the API's clock. Their API is `server/src/testing/browserServer.ts`,
the real app with throwaway VAPID keys, plus a route that sets its clock, one that lays down a history and one
that reads the pushes it kept instead of sending; the production entry is `server/src/server.ts`.
