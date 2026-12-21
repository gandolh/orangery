# Task 08: The sign-in words, the sign-in form and the origin check come from Ward 1.3.0

**Depends on:** wzd_auth task 15 (ward-auth 1.3.0).

**Builder:** Sonnet: two vendored copies, the messages module rewritten on the library, the sign-in form on its hook and the origin check on Ward's.

**Before you start:** run `brief-board guide`.

Filed 2026-12-21 by my-personal-skills' third look at shared code.

## Context

Ward's library 1.3.0 (wzd_auth task 15; its `CHANGELOG.md` entry is the contract) adds three things that the
apps each copied around it:

- `authMessages(appName)` in `ward-auth-react.js`: the sign-in words every app now shares, with the app's name in
  them. It returns `waitText`, `loginMessage`, `wardSignInMessage`, `sessionReasonMessage` and `accountMessage`. The
  owner chose one set for every app on 2026-12-21.
- `useSignInForm({ pending, login, onSignedIn })` in `ward-auth-react.js`: the sign-in form's state and its submit
  (the name trimmed, the first empty field focused and marked, the password cleared and focused after a refusal).
  It renders nothing.
- `sameOrigin(request, publicOrigin)` in `ward-auth.js`: the origin check behind Ward's own routes.

Moving from 1.1.0 also brings 1.2.0. A sign-in cancelled at Ward now comes back as `cancelled` rather than as
`access_denied`, and the shared words say "Sign-in cancelled." for it.

Orangery's side, as of 2026-12-21:

- `server/vendor/ward/` and `web/vendor/ward/` hold ward-auth 1.1.0.
- `web/src/features/auth/messages.ts` (107 lines) exports `waitText`, `loginMessage`, `wardSignInMessage`, `sessionReasonMessage` and `accountMessage`, imported by `web/src/features/auth/index.ts` and `web/src/features/auth/LoginPage.tsx`.
- `web/src/features/auth/LoginPage.tsx`'s `LoginView` holds the shared submit, calling its `onLogin` prop and doing nothing more after a sign-in.
- `server/src/plugins/auth/guard.ts`'s `crossOriginWrite(request, publicOrigin)` is Ward's origin check written again, for Orangery's own writes; `guard.test.ts` covers it.

## Decisions

All settled. None is open.

- **The copies:** from the wzd_auth checkout, `npm run vendor -- <this repo>/server/vendor/ward`, then the
  same for `web/vendor/ward`. Never edit them; a newer version is vendored over them.
- **`web/src/features/auth/messages.ts`** becomes `export const { waitText, loginMessage, wardSignInMessage, sessionReasonMessage,
  accountMessage } = authMessages("Orangery");`, so no importer changes.
- **The words users read:** the shared set is Orangery's own (it is Almanac's with the name swapped), so two sentences change: `cancelled` gets
  "Sign-in cancelled." (in `wardSignInMessage` and `accountMessage`), and `no_local_password` says "Set your Orangery
  password first" where it said "Set an Orangery password first".
- **The sign-in page:** `LoginView` takes its state from `useSignInForm({ pending, login: onLogin })`, which
  replaces its `username`, `password` and `missing` state, the two refs and `submit`. Its props, its markup and the
  hints shown for an empty field stay.
- **The origin check:** `crossOriginWrite` keeps its name, signature and export and becomes
  `!SAFE_METHODS.has(request.method) && !sameOrigin(request, publicOrigin)`, with `sameOrigin` imported from
  `../../../vendor/ward/ward-auth.js`. The guard's hook, its 403 body and its words stay. `guard.test.ts` passes
  unchanged.
- **Tests:** a test that asserts a sentence that changed gets the new sentence, and nothing else in it changes. Every
  other test, e2e included, passes unchanged. `npm run check` runs no e2e, so grep `e2e/` for each sentence that
  changed as well.
- **Nothing else changes:** routes, payloads, markup, styles and every word outside the sign-in and account messages.

## Files you OWN

- `server/vendor/ward/` and `web/vendor/ward/` (generated)
- `web/src/features/auth/messages.ts`, `web/src/features/auth/LoginPage.tsx`, `server/src/plugins/auth/guard.ts`
- test files, only for a sentence that changed
- `corpus/wiki/` lines that name the Ward version or where the sign-in words live, `corpus/log.md`

## Files you must NOT touch

- the vendored copies by hand, other sign-in or account components, the server's routes, other repos

## Steps

1. Vendor ward-auth 1.3.0 into both folders.
2. Rewrite the messages module, then the sign-in page, then the origin check, as decided.
3. Update only the test sentences that changed; `npm run check`; then `npm run build`.

## Acceptance

- [ ] `npm run check` exits 0, and `git diff --stat` lists no test file other than those asserting a changed sentence.
- [ ] `server/vendor/ward/README.md` and `web/vendor/ward/README.md` name ward-auth 1.3.0.
- [ ] `web/src/features/auth/messages.ts` holds no `switch`: its words come from `authMessages`.
- [ ] `grep -n "sec-fetch-site" server/src/plugins/auth/guard.ts` finds nothing.
- [ ] `npm run build` exits 0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts orangery all` from the vps-deploy checkout: the server's copy and the web client both change.

## Owner decisions

- 2026-12-21, owner: one set of sign-in words for every app, with the app's name in them; a sign-in cancelled
  at Ward reads "Sign-in cancelled.". The form hook and the origin check are task 15's technical calls.

## Outcome

Built in 792136e on 2026-12-21. ward-auth 1.3.0 is vendored into `server/vendor/ward` and `web/vendor/ward`. `messages.ts` is `authMessages("Orangery")`, `LoginView` takes its form from `useSignInForm`, and `crossOriginWrite` uses Ward's `sameOrigin`. No test file changed: no test or e2e spec asserted a changed sentence. `npm run check` and `npm run build` exit 0. Left: the deploy (`node cli.ts orangery all`); the image build and health check are the controller's.
