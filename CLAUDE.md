# orangery

Orangery: the owner's water tracker. Four boxes a day, one per half-litre bottle, coloured in as
each bottle is drunk; the day starts again at midnight. A potted plant on a windowsill grows on
days with all four, coins from the streak buy other plants, and one evening push reminds the owner
when the day is short. Started on 2026-12-12 from an empty repo. Read
[corpus/index.md](corpus/index.md) first.

## Commands

- `npm run dev`: the API on 8816 and Vite on 5183; the page is at `http://localhost:5183/orangery/`.
- `npm run seed -w @orangery/server`: creates the first account from `SEED_USERNAME` and `SEED_PASSWORD`, or asks.
- `npm run check`: type checks, lint, format check, conventions (knip, dependency-cruiser, house-style's
  check-base-ui and check-structure, the contrast check) and the unit tests.
- `npm run check:fast`: the type checks, then lint on the changed files only.
- `npm run test:e2e`: the Playwright tests, against their own API and a scratch database.
- `npm run format`: Prettier. `npm run contrast`: every colour pair the stylesheet uses, with its ratio.
- `npm run house-style:sync`: refreshes `vendor/house-style/` from the library; never edit it by hand.

## Places that mislead

- The server caps a count's set time at its own clock: compare it with "not
  later than", never with "the same".
- `corpus/wiki/ui-sdk-trial.md` is at the corpus lint's 200 lines: a brief that
  touched no part of the trial adds its number to that line, not a new line.
- A change to `sync.ts`, `pending.ts` or `useToday.ts` in `web/src/features/today/` makes `check-models` fail until
  the record of `verify-day-sync` is renewed, after the skill's runs hold: a brief that owns those files allows
  `.claude/skills/verify-day-sync/model.json`.
- Today has two `role="status"` lines, and the plant's mood is the first: a test takes the second.
- In a test with a full storage, sending an older count frees room: fill the storage again before the tap, or the
  count is stored and the test proves nothing.

## Hard rules

- **No secrets.** Never write a key, token or password into the corpus or the repo. The VAPID keys
  and the Ward settings live in `.env`, which git ignores.
- **Nothing personal.** No machine paths, account names or domains in anything committed.
- **Original art only.** Plant Nanny is a reference for the feel and nothing else: no plant,
  character, name, drawing or screen of it is copied (corpus/wiki/decisions.md).
- **No CI.** Don't add GitHub Actions, runners or other GitHub-specific automation.
- **Builders commit locally.** Pushing is the controller's job, after a secret scan.
- **English** in everything written into the repo.
- **ui-sdk is a trial.** The web's parts are ui-sdk's, pinned at `0.1.0-beta.25` and imported only in
  `web/src/components/ui/` (and the agent bridge in `web/src/agent/`). A brief that adds a control lists it in the
  agent policy (`web/src/agent/policy.ts`), and a brief that touches the web adds what ui-sdk made easier or harder to
  `corpus/wiki/ui-sdk-trial.md`.

## brief-board

Brief progress goes on brief-board. Run `brief-board guide` before you
start or resume a brief, and follow it.
