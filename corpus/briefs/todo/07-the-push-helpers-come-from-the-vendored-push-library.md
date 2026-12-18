# Task 07: The push helpers come from the vendored push library

**Builder:** Sonnet: two vendored copies, two modules that re-export them, one function rewritten on them.

**Before you start:** run `brief-board guide`.

**Depends on:** my-personal-skills task 74 (the `push` library, 1.0.0, in the `libraries` repository).

Filed 2026-12-18 by my-personal-skills' second look at shared code.

## Context

Orangery copied Almanac's Web Push code for the evening reminder (task 06), and Satchel carries the same. The
`libraries` repository now holds it as one library, `push` 1.0.0 (its README there is the contract):

- `push.js`, the browser bundle: `PushSupport`, `PushEnvironment`, `isIos`, `pushSupport`, `readEnvironment`,
  `base64UrlToBytes`, `sameKey`, `subscriptionBody`, `subscribeWith`, and `pushRegistration(scope, options?)`, which
  waits for the active worker of `scope`, and when `options.registerUrl` is given and nothing is registered,
  registers that worker first.
- `push-server.js`, the server bundle: `webPushSender(vapid, { sendNotification, ttlSeconds, urgency })`, which
  calls `web-push`'s `sendNotification` with `{ vapidDetails, TTL, urgency, timeout }`, the send's own TTL winning
  over the option's; `deliverPush(send, target, payload, ttlSeconds?)`, which never throws and resolves
  `{ kind: "sent" }`, `{ kind: "gone", statusCode }` (404 or 410) or `{ kind: "failed", statusCode, reason }`;
  `pushServiceOf(endpoint)`; `PUSH_TIMEOUT_MS` (10000); the types `PushTarget`, `SendPush` and `SendNotification`.
  The library imports nothing; the app passes `sendNotification` in.

Orangery's copies, as of 2026-12-18:

- `web/src/features/reminder/push.ts` (103 lines): the library's browser functions word for word;
  `pushRegistration()` on `appBase()`, registering `<base>sw.js` when nothing is registered (the dev server's page
  doesn't register it on load); `currentRegistration()` is Orangery's own.
- `server/src/features/push/sender.ts` (35 lines): `PUSH_TTL_SECONDS` (one hour, the default), `PUSH_TIMEOUT_MS`,
  `PushTarget`, `SendPush` (with a TTL per send), and `webPushSender(vapid, sendNotification =
  webpush.sendNotification)` with urgency `high`.
- `server/src/features/push/service.ts`: `deliver` sends with the send's TTL, forgets the device on 404 or 410, logs
  everything else, with its own `GONE`, `statusOf` and `pushServiceOf`.

## Decisions

All settled. None of them is open.

- **The copies:** `npm run vendor -- push orangery/web` and `npm run vendor -- push orangery/server`, run from the
  libraries checkout, write `web/vendor/push/` and `server/vendor/push/`. Never edit them. The image already copies
  `server/vendor`.
- **`web/src/features/reminder/push.ts`** re-exports from `../../../vendor/push/push.js` every name it exports today
  that the library holds, so `EveningReminder.tsx` and the tests keep their imports. `export function
  pushRegistration()` stays without arguments and returns the library's `pushRegistration(base, { registerUrl:
  `${base}sw.js` })` with `base = appBase()`, which is today's behaviour. `currentRegistration` stays as it is;
  `WORKER_WAIT_MS` goes.
- **`server/src/features/push/sender.ts`** keeps `PUSH_TTL_SECONDS = 60 * 60` and re-exports `PUSH_TIMEOUT_MS` and
  the types other files import (`SendPush`) from `../../../vendor/push/push-server.js`. Its
  `webPushSender(vapid, sendNotification = webpush.sendNotification)` keeps that signature and returns the library's
  `webPushSender(vapid, { sendNotification, ttlSeconds: PUSH_TTL_SECONDS, urgency: "high" })`. The default is read
  from the app's own `web-push` import, so `routes.test.ts`'s `vi.mock("web-push")` still reaches it.
- **`deliver` in `service.ts`** calls `deliverPush(send, target, payload, ttl)` and acts on its outcome: `gone`
  forgets the device and logs `info` `{ userId, pushService, statusCode }` "push subscription expired; deleted";
  `failed` logs `warn` `{ userId, pushService, statusCode, reason }` "push not delivered"; `sent` marks it
  delivered. The log keys and words are today's; `pushService` comes from the library's `pushServiceOf`. `GONE`,
  `statusOf` and the local `pushServiceOf` go. `sendToUser` keeps its `ttlSeconds = PUSH_TTL_SECONDS` default.
- **The tests stay as they are and must pass without edits**: `web/src/features/reminder/push.test.ts`,
  `server/src/features/push/routes.test.ts`, `store.test.ts` and the reminder's tests. The library carries its own
  tests of the moved code.
- **Nothing else changes**: the API, the payloads, `web/public/sw.js`, the reminder card and its words, the 20:00
  tick. `isPushEndpoint` stays in `shared/src/push.ts`. `web-push` stays in `server/package.json` at its pin. Knip
  stays clean: an export nothing imports goes rather than being re-exported.

## Files you OWN

- `web/vendor/push/` and `server/vendor/push/` (generated), `web/src/features/reminder/push.ts`,
  `server/src/features/push/sender.ts`, `server/src/features/push/service.ts`
- `corpus/wiki/reminder.md` (one line saying the helpers come from the vendored library), `corpus/wiki/status.md`,
  `corpus/log.md`, and `corpus/wiki/ui-sdk-trial.md` for one line saying this change touched no ui-sdk part

## Files you must NOT touch

- Every test file, `web/src/features/reminder/EveningReminder.tsx`, `web/src/features/reminder/api.ts`,
  `web/public/sw.js`, `shared/src/push.ts`, the push store and routes, `server/src/features/reminder/`, the vendored
  copies, other repos.

## What to do

1. Vendor the library into both folders.
2. Rewrite the three modules as decided.
3. `npm run check`; then `npm run build`.
4. Run `web/e2e/reminder.spec.ts` the way the repo runs its e2e specs (`npm run e2e -w @orangery/web --
   reminder.spec.ts`).

## Acceptance

- [ ] `npm run check` exits 0, with every push test above passing unchanged (`git diff --stat` lists no test file).
- [ ] `web/e2e/reminder.spec.ts` passes unchanged.
- [ ] `web/vendor/push/README.md` and `server/vendor/push/README.md` name `push 1.0.0`, the `libraries` repository
      and folder `packages/push/`.
- [ ] `grep -rn "GONE\|function statusOf\|function base64UrlToBytes" server/src/features/push web/src/features/reminder`
      finds nothing outside tests (`plugins/errors.ts` keeps its own `statusOf`).
- [ ] `npm run build` exits 0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts orangery all` from the vps-deploy checkout: the server image and the web client both change.

## Owner decisions

- Asked 2026-12-18 (owner): more of the estate's shared code as vendored libraries. The library and this switch are
  my-personal-skills task 74's calls; no user sees a change.
