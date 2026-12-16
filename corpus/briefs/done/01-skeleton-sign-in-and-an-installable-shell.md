# Task 01: The skeleton, Ward sign-in and an installable shell

**Builder:** Opus: the estate's stack laid down from a sibling app, except that the UI parts come from ui-sdk, a beta
no sibling uses yet, with its agent bridge.

**Before you start:** run `brief-board guide`.

## Context

Orangery has no code. This brief lays down the estate's stack the way Almanac has it today, so
every later brief only adds. Almanac is the newest app with the same shape (three workspaces,
Fastify 5 with SQLite, Ward sign-in, the house-style harness, push notifications later): read its
root `package.json`, `tsconfig.base.json`, `eslint.config.js`, `knip.config.js`,
`vitest.config.ts`, `scripts/`, `infrastructure/`, `server/src/{config,app,server,seed}.ts`,
`server/src/plugins/auth/`, `server/src/db/`, `web/vite.config.ts` and `web/src/{base,router,api,
main,App}.ts*`, and its `corpus/wiki/architecture.md`. Copy the patterns, not Almanac's features
or names. Follow the skills `house-style` and `code-structure`, and `base-ui` with the changes in "ui-sdk in place of
Base UI" below: Almanac's wrappers are Base UI's, so copy their look and their props, not their imports.

What the app is and its words: [overview.md](../../wiki/overview.md),
[glossary.md](../../wiki/glossary.md), [decisions.md](../../wiki/decisions.md).

Ports, checked free on 2026-12-12: the API on **8816**, Vite on **5183**. The page lives at
`/orangery/` and the API at `/orangery-api`, which Caddy strips in production and the server
strips too, so one build runs both ways.

## ui-sdk in place of Base UI (a trial)

On 2026-12-12 the owner asked to try Vercel's ui-sdk (ui-sdk.dev) in three apps, Lectern, Oriel and Orangery, to
learn whether it helps before anything changes elsewhere, with its agent bridge in all three
([decisions.md](../../wiki/decisions.md)). Lectern and Oriel move their Base UI wrappers. Orangery has no code, so it
starts on ui-sdk: it is the trial's new build, and briefs 02 to 06 are where ui-sdk's extras (toasts, confirms, phone
sheets) get used.

What ui-sdk is:

- Unstyled React parts on one core (`@ui-sdk/react`, `@ui-sdk/core`, Apache-2.0), styled the way Base UI is:
  `data-*` state attributes, `data-starting-style` and `data-ending-style`, a `render` prop. Popups open in the
  browser's top layer, so there is no `Portal`.
- `OverlayHost`, mounted once, gives `toast()` and `confirm()` (`@ui-sdk/react/overlays`, `/toast`, `/alert-dialog`).
- An agent bridge. `createAgent()` lists every ui-sdk control with its state and actions, `act()` runs steps behind
  an `allow` policy, and `registerTools()` offers both to a browser's own agent through WebMCP
  (`document.modelContext`). In a browser without WebMCP, `registerTools` does nothing.
- Still a beta: `0.1.0-beta.25`, published 2026-12-10, about one beta a week since 2026-12-03. Its docs ship inside
  the package: `node_modules/@ui-sdk/react/docs/` (a page per component under `components/`,
  `styling-and-animation.md`, `agents.md`) and an agent skill at `node_modules/@ui-sdk/core/skills/ui-sdk/`. Check a
  prop or an attribute there, never from memory.

Measured on 2026-12-12, in copies of Lectern and Oriel:

- Both packages install beside React 19 and typecheck with `skipLibCheck` off. knip and dependency-cruiser stay
  clean, and knip doesn't call `@ui-sdk/core` unused.
- `check-base-ui` knows only `@base-ui/react`, so it can't see a ui-sdk import outside `web/src/components/ui/`. The lint
  block in step 7 catches one.
- `FieldControl` has no `onValueChange` and the bridge can't see it: a text field is `Field` + `FieldLabel` +
  `Input` (`@ui-sdk/react/input`), and a password is `PasswordInput`, which the bridge treats as secret.
- A jsdom test with the estate's Vitest ran `createAgent`: it listed a button, an input and a radio group by name,
  ran an allowed step and refused one the policy left out.
- ui-sdk adds CSS to the page when a part mounts. Under a CSP without `'unsafe-inline'` in `style-src` that is
  blocked, unless the `<head>` has `<meta property="csp-nonce">` with no `nonce` attribute: then it uses
  constructed style sheets, which no policy blocks (tried in Chromium). Orangery adds the tag now, so a CSP added
  later doesn't break it.
- For the same parts, ui-sdk's JS is about twice Base UI's gzipped, beyond React's 59 KB (Lectern's six: 71 KB
  against 34; Oriel's three: 28 against 14), and the bridge adds about 21 KB more.

The base-ui skill still applies, except where a rule names Base UI's own API:

| Rule | Here |
| --- | --- |
| 1, pin exactly | Pin `@ui-sdk/react` and `@ui-sdk/core` exactly at `0.1.0-beta.25`. `@ui-sdk/react` asks for `@ui-sdk/core` with a caret on a prerelease, which would float to the next beta. No bump during the trial; a needed bump is one brief for all three apps. |
| 2 and 3, a part's subpath, only in `web/src/components/ui/` | The same for `@ui-sdk/react/<part>`, held by the lint block. Feature code calls `toast()` and `confirm()` through small wrappers there too. |
| 4 to 7, Tailwind, one stylesheet, tokens, motion | The same. The stylesheet starts with `@import "@ui-sdk/core/layer.css";` above `@import "tailwindcss"`, so ui-sdk's own layer comes first and every utility wins. |
| 8, Portal and the z scale | Not needed: ui-sdk popups open in the top layer. |
| 9, `render` | The same prop. |
| 11 to 17 | The same. Rule 14's theme stays as this brief has it (light and dark from the system). |

`check-base-ui` stays in `check:conventions`: rules 5, 6, 11 and 14 still apply, and rules 1, 2, 3, 9 and 10 have
nothing to find.

**The agent policy.** The bridge's `allow` refuses every step unless the policy lists its component, action and
label, so a control a later brief adds stays refused until that brief lists it. For a step on a `data-agent-confirm`
control the bridge's `allow` asks the owner with ui-sdk's `confirm()` (never the browser's, rule 11) and returns the
answer. `registerTools(agent, { allow: () => true })` runs in `main.tsx`, once: the bridge's own `allow` already holds
the policy and does the asking, and a second `allow` that refused confirm steps would make every purchase fail, while
one that asked again would ask twice. What this brief puts on the page is all refused: signing in, "Sign
in with Ward", "Link Ward" and "Sign out" need a person, and the password is a `PasswordInput`. The controller's calls
for the controls the later briefs add, written on the trial page now so their builders follow them:

| Control | Agent |
| --- | --- |
| Filling today's next box, undoing the last one | Allowed: what an assistant does when told "I drank a bottle". Only today changes anyway. |
| Moving a plant between the shelf and the sill | Allowed: nothing is spent and it moves back. |
| Buying a plant in the seed shop | Asks the owner: `data-agent-confirm` with the price ("Spends 25 coins on the fern"), and the bridge's `allow` asks with `confirm()`. |
| The evening reminder's switch, sign-in, sign-out, linking Ward | Refused: a browser permission or an account needs the person. |

## Files you OWN

- Root: `package.json` (name `orangery`, workspaces `shared`, `server`, `web`, Node 26 or later,
  Almanac's scripts, `better-sqlite3` 13.2.0 and the newest house-style's lint pins), `package-lock.json`, `.npmrc`, `.nvmrc`, `tsconfig.base.json`, `tsconfig.json`,
  `eslint.config.js`, `prettier.config.js`, `knip.config.js`, `vitest.config.ts`, `.gitignore`,
  `.env.example`, `README.md`, `scripts/`, `vendor/house-style/` (synced, not hand-written)
- `shared/` (`@orangery/shared`), `server/` (`@orangery/server`), `web/` (`@orangery/web`), its wrappers in
  `web/src/components/ui/` on ui-sdk and the bridge in `web/src/agent/` included
- `server/vendor/ward/` and `web/vendor/ward/`: ward-auth, copied as it is from the newest vendored
  copy in a sibling app (Almanac's), byte for byte
- `infrastructure/Dockerfile` (on `node:26.15.0-alpine`, with `.nvmrc` on the same version; Almanac's 24.22.1
  misses two security releases), `infrastructure/docker-compose.yml` (loopback-only port, as Almanac's)
- The root `CLAUDE.md`'s Commands section, and one line under Hard rules for the ui-sdk trial (step 7)
- `corpus/wiki/architecture.md` (new), `corpus/wiki/ui-sdk-trial.md` (new), `corpus/wiki/status.md`, `corpus/.planned-roots`,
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
   The parts are ui-sdk's, through wrappers in `web/src/components/ui/` (step 7).
6. **Installable.** A web app manifest (name and short name Orangery, `start_url` and `scope`
   `/orangery/`, standalone, a theme colour from the stylesheet's tokens) and a placeholder icon
   at 192 and 512 px plus a maskable one, drawn simply in code for now (the art brief replaces
   it). A hand-written service worker, no plugin, scoped to `/orangery/`, that caches the built
   shell so the page opens without a signal and serves the API from the network only. It stays
   small; the evening reminder adds its push handler later.
7. **ui-sdk.** Install `@ui-sdk/react` and `@ui-sdk/core` with `--save-exact`; no `@base-ui/react`. The stylesheet's
   first line is the `layer.css` import, and `index.html` has the `csp-nonce` meta tag. Write only the wrappers this
   brief's screens use (a button, a text field, a password field), in Almanac's look and with its props, plus
   `OverlayHost` in the app's root and `toast()` / `confirm()` wrappers for the later briefs. Phones get ui-sdk's
   default presentation, where menus, selects and popovers open as sheets; the later briefs keep it. Add this block to
   `eslint.config.js`, after `...houseStyle(...)`:

   ```js
   {
     name: "orangery/ui-sdk-only-in-wrappers",
     files: ["web/src/**/*.{ts,tsx}"],
     ignores: ["web/src/components/ui/**", "web/src/agent/**"],
     rules: {
       "no-restricted-imports": [
         "error",
         { patterns: [{ group: ["@ui-sdk/*"], message: "Import ui-sdk only in a wrapper under web/src/components/ui." }] },
       ],
     },
   },
   ```

   The root `CLAUDE.md` gets one hard rule: the web's parts are ui-sdk's, a trial on `0.1.0-beta.25`, imported only in
   `web/src/components/ui/`; a brief that adds a control lists it in the agent policy; and a brief that touches the
   web adds what ui-sdk made easier or harder to `corpus/wiki/ui-sdk-trial.md`.
8. **The agent bridge.** `web/src/agent/` holds `createAgent` with the policy above, `registerTools` runs once in
   `main.tsx`, and an agent test (jsdom, with ui-sdk's stubs from its testing docs if a part needs them) renders the
   sign-in gate and the account page: every control in the snapshot has a name, the password's value can't be read,
   and pressing "Sign out" is refused. A step on a control marked `data-agent-confirm` (a stand-in button in the
   test) waits for the owner's answer and runs only on yes. A Playwright test defines `document.modelContext` with a `registerTool` that
   keeps what it's given (`page.addInitScript`, before the page loads), then calls `snapshot` through the kept tool
   and sees the account page's controls.
9. **The trial page.** `corpus/wiki/ui-sdk-trial.md`, with the headings the three apps share: *Before and after*
   (here, the shell's gzipped JS, main entry and total, with the bridge and in one build without its import, so its
   cost stays apart, and the lines in `web/src/components/ui/`; there is no before), *What the checks no longer see*, *What was easier*, *What was harder or broke* (each ui-sdk bug with a
   short reproduction and the version), *The agent policy* (the table above, and the controls built so far),
   *Verdict* (left for the owner, after the three apps and briefs 02 to 06).
10. **Ward's local seed** gets Orangery's entry (Files you OWN). Run it if the local Ward
   container is up, so `.env` gets the `WARD_OIDC_*` lines; never print them.
11. **`README.md`** by the readme-docs standard, short: what Orangery is, how to run it, the
   corpus. No screenshots yet.
12. **`architecture.md`**: the three workspaces, the request path in dev and in production, the
   ports, where the data lives, the service worker's caching rule, and ui-sdk with its bridge.

## Acceptance

- `npm run check` passes. Tests cover the settings (defaults, an empty value, a bad port named),
  health with and without the prefix, a 401 on a guarded route in the contract's shape, a local
  sign-in, a refused cross-site write, and the seed run twice against a scratch database.
- `npm run dev` serves the page at `http://localhost:5183/orangery/`; a browser walk at 412 x 915
  signs in locally and out. If `.env` has the `WARD_OIDC_*` lines, "Sign in with Ward" is walked
  against the local Ward too; otherwise the outcome says so.
- Chrome's installability check passes on the built page (the manifest is valid and the service
  worker controls the page); the built page opens offline after one visit.
- `web/package.json` has `"@ui-sdk/react": "0.1.0-beta.25"` and `"@ui-sdk/core": "0.1.0-beta.25"`, and nothing
  imports `@base-ui/react`.
- The lint block refuses an `@ui-sdk/*` import outside `web/src/components/ui/` and `web/src/agent/`: tried once,
  then removed.
- The agent test and the WebMCP test pass; the agent test fails if the policy allows "Sign out".
- `corpus/wiki/ui-sdk-trial.md` has every heading but *Verdict* filled; the root `CLAUDE.md` has the trial's rule.
- The Ward repo's only change is the seed entry, in its own commit.
- No key, password, machine path, domain or username in either repo.

## Outcome (2026-12-16)

Built in 961dba1. Three workspaces on Node 26.15.0 with house-style 1.9.0 (synced from the library's newest commit;
its `house-style-v1.9.0` tag was not on the remote). The API answers on 8816 with and without `/orangery-api`;
sign-in is the vendored ward-auth 1.1.0, byte-identical to Almanac's copy. The web is on ui-sdk `0.1.0-beta.25`
behind five wrappers, with the agent bridge and an empty policy (nothing on these pages is an agent's to press).
Root `overrides` pin `react` and `react-dom` at 19.2.8: without them npm installed a second React at the root
for ui-sdk's peer and every jsdom test failed (`corpus/wiki/ui-sdk-trial.md`). Placeholder icons are drawn by
`scripts/draw-icons.mjs`.

**Tests:** 88 in 11 files (server 77, web 11: the agent test and the router; shared has none yet), and 4 Playwright. The e2e tests start their
own API and Vite (8817, 5184) on a scratch database with a throwaway password. Brief 01's list is covered:
settings (defaults, an empty value, a bad port), health with and without the prefix, the 401 shape, a local
sign-in, a refused cross-site write, the seed twice.

**Checks run:** `npm run check` (exit 0), `npm audit` (0), the e2e suite. The agent test fails with "Sign out"
in the policy (tried, then restored). The lint block refused an `@ui-sdk/react/button` import in
`features/today` (tried, then removed). `npm run dev` served the page at `http://localhost:5183/orangery/` and
the API through Vite's proxy. A walk at 412 x 915, light and dark, signed in and out. On the built page under
`vite preview`, Chrome's `Page.getInstallabilityErrors` and the manifest's errors were empty, the service worker
controlled the page, and a reload offline and a new tab offline both opened the shell; offline, the gate says
"Orangery can't be reached" since it can't check the session.

**Checks skipped:** "Sign in with Ward": no `.env` and no local Ward here, so the page offered the password alone,
as it should. The image build: the base image pulled, but `apk add` inside the build could not reach Alpine's
mirror from this sandbox. **Owner steps:** the Ward repo's seed entry was not committed (this session could read
the Ward repo but not push to it). Add it after the last entry (`gatehouse`) in `infrastructure/local/seed.mjs`, in its
own commit, then rerun the seed:
`{ slug: "orangery", name: "Orangery", repo: "orangery", envFiles: [".env"], dev: "http://localhost:5183/orangery/", api: "/orangery-api" }`.
Build the image once where Docker Hub and Alpine's mirror are reachable. brief-board was not installed here, so
progress was not posted to it.
