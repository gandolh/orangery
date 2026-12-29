---
summary: Orangery's notes for the ui-sdk trial (0.1.0-beta.25, in place of Base UI, with its agent bridge), the trial the owner asked for on 2026-12-12 in three apps. Begun 2026-12-16 with the shell, sign-in and account page, then the boxes and the week strip, then the seed shop with a purchase that asks the owner, then the evening reminder's switch, then the art and the look (no new part; the palette went through the tokens alone), then the other five plants (no new part or rule). The cost (ui-sdk is the largest chunk, about 80 KB gzipped, and the bridge adds about 21 KB), what house-style's check-base-ui no longer sees, what was easier (a password field the agent can't read, a promise-returning confirm, a policy in one file), what was harder (React installed twice through the peer, an unstyled hosted confirm), the agent policy and the controls built so far. The verdict waits for the owner.
updated: 2026-12-29
---

# The ui-sdk trial

On 2026-12-12 the owner asked to try ui-sdk in three apps (Lectern, Oriel and Orangery) in place
of Base UI, with its agent bridge, before anything changes elsewhere. The decision and what was
rejected are in [decisions.md](decisions.md). This page keeps Orangery's half of the evidence;
each brief that touches the web adds to it.

## Before and after

Orangery started on ui-sdk, so there is no before. Measured on 2026-12-16 with the shell, the
sign-in gate, the account page and the bridge (`vite build`, gzipped):

| Build                                   | Gzipped JS |
| --------------------------------------- | ---------- |
| As shipped, split: main entry           | 17.98 KB   |
| As shipped, split: ui-sdk chunk         | 79.86 KB   |
| As shipped, split: React chunk          | 59.59 KB   |
| As shipped, split: zod chunk            | 22.64 KB   |
| As shipped, split: total                | 180.49 KB  |
| One chunk, with the bridge              | 180.39 KB  |
| One chunk, without the bridge's import  | 159.31 KB  |

So the bridge (`@ui-sdk/react/agent` and its WebMCP registration) costs about 21.1 KB gzipped, and
ui-sdk as a whole is larger than React. The build keeps ui-sdk in a chunk of its own on purpose,
so every later build shows its cost. In one chunk with the bridge the bundle is 555 KB minified
and Vite warns about the 500 KB limit; without the bridge it is 494 KB and the warning goes.

The wrappers in `web/src/components/ui/` are 313 lines in five files (Button, TextField,
PasswordField, Overlays, icons); the bridge in `web/src/agent/` is 80 lines.

After the boxes, the week strip and the sync (brief 02, 2026-12-16): the main entry is 21.83 KB
gzipped and the ui-sdk chunk is unchanged at 79.86 KB, since the boxes are Buttons. The wrappers
are 341 lines (three icons more); the bridge is 87 (the boxes' rule).

After the plants, the shop and the tab bar (brief 03, 2026-12-16): the main entry is 25.79 KB
gzipped and the ui-sdk chunk is again unchanged at 79.86 KB, since the shop and the shelf are
Buttons too; the CSS is 6.78 KB. The wrappers are 379 lines (four icons more); the bridge is 116
(four rules more).

After the evening reminder (brief 06, 2026-12-16): the main entry is 28.76 KB gzipped and the
ui-sdk chunk 81.80 KB, 1.94 KB more for the first part that isn't a Button or a field: `Switch`,
with `FieldDescription`. The CSS is 6.93 KB. The wrappers are 430 lines (the Switch wrapper is 51);
the bridge is 117 (no rule more: the reminder stays refused).

After the art and the look (brief 04, 2026-12-17): the main entry is 29.36 KB gzipped and the
ui-sdk chunk unchanged at 81.80 KB, since the drawings are plain images and no control was added.
The CSS is 7.19 KB. The wrappers stay at 430 lines and the bridge at 117.

After the other five plants (brief 05, 2026-12-17): no ui-sdk part, wrapper or agent rule changed.
The plants are plain images like the mint, the placeholder's SVG component left the bundle, and the
shop's rows show a seed instead of a grown plant with the same controls. The bundle wasn't measured
this time: nothing on ui-sdk's side moved.

## What the checks no longer see

house-style's `check-base-ui` still runs and still checks the one stylesheet, arbitrary colours,
native dialogs and the focus ring. Its other rules look for `@base-ui/react` only, so with ui-sdk
they pass without looking:

- **Rule 1, the exact pin.** Nothing checks that `@ui-sdk/react` and `@ui-sdk/core` stay at
  `0.1.0-beta.25`; `.npmrc`'s `save-exact` and review hold it. `@ui-sdk/react` asks for
  `@ui-sdk/core` with a caret on a prerelease, so a loose pin would float to the next beta.
- **Rules 2 and 3, subpaths and the ui folder.** Replaced by the `ui-sdk-only-in-wrappers`
  block in `eslint.config.js`, which refuses any `@ui-sdk/*` import outside
  `web/src/components/ui/` and `web/src/agent/` (tried once on 2026-12-16: refused). It does not
  ask for subpaths; ui-sdk has no root entry to import by mistake.
- **Rule 9, `render`.** The check that a trigger's `render` doesn't nest a button in a button
  reads Base UI's parts only. ui-sdk takes the same prop, unchecked.
- **Rule 10, a select with items.** Unchecked; Orangery has no select yet.

Nothing checks that a new control is in the agent policy either. The agent test renders the pages
it names; a control on a page it doesn't render is refused by default, which is safe but silent.

## What was easier

- **The password field.** `PasswordInput` with its show/hide toggle is one part, and the agent
  snapshot reads its value as `"[redacted]"` without any mark.
- **Asking the owner.** `confirm()` returns a promise, so the agent's "may I?" and a page's
  "are you sure?" are the same call. `data-agent-confirm` puts the sentence on the control
  itself, and the bridge's `allow` hands it to that dialog.
- **The policy.** One list in `web/src/agent/policy.ts`; whatever it leaves out is refused, so a
  control a later brief adds is refused until listed. The test that proves "Sign out" is refused
  fails when the policy lists it (checked on 2026-12-16).
- **WebMCP.** `registerTools(agent, { allow })` is one call in `main.tsx`; a browser without
  `document.modelContext` gets nothing and nothing breaks. The Playwright test stands one in and
  reads the account page through `snapshot`.
- **Fields.** `Field`, `FieldLabel` and `FieldError` with `match` tie messages to the browser's own
  validation without a form library.
- **Boxes that do nothing stay in reach.** `focusableWhenDisabled` keeps a filled box that a tap
  wouldn't change focusable (with `aria-disabled`), so focus never drops out of the row when a tap
  turns the last box into a middle one. (Brief 02.)
- **The agent sees only what works.** A disabled box has no `press` in the snapshot, so the policy's
  one rule for the boxes covers what a tap can do, and the agent names a box by the same
  `aria-label` a screen reader reads ("Bottle 2 of 4, drunk"). (Brief 02.)

- **The purchase asks the owner with no extra code.** The real "Buy the fern" button carries
  `data-agent-confirm="Spends 25 coins on the fern"`; the agent test presses it on the real Plants
  page, the bridge asks, and the purchase runs only on yes. (Brief 03.)
- **What the balance can't cover isn't offered.** A purchase too dear is disabled but focusable,
  and the snapshot gives it no `press`, so the agent can't try it. (Brief 03.)
- **A pending button for a request.** "Buy the fern" and "Put the fern on the sill" return their
  request's promise, so ui-sdk keeps them pending and ignores a second press: no double purchase,
  with nothing written for it. The same behaviour the boxes had to avoid is the one these want.
  (Brief 03.)
- **The wrapper passes `ref` through**, so the shop's confirm takes focus when it opens. (Brief 03.)
- **A switch that saves first.** `onCheckedChange(next, details)` with `details.cancel()` keeps the
  switch where it was while the browser asks for permission and the server saves the device; the
  card turns it once both said yes. `Field`, `FieldLabel` and `FieldDescription` give the switch its
  name and its state line with no ids written by hand, and `data-checked` and `data-disabled`
  style it. (Brief 06.)
- **A new kind of control is refused by itself.** The switch shows in the snapshot as a `switch`
  with `setChecked` and its `checked` state, under its label's words. No rule names that kind, so
  the agent can't turn the reminder on or off, and the agent test proves it. (Brief 06.)
- **A new palette went through the tokens alone.** Every ui-sdk part takes its colours from the
  wrappers' Tailwind classes, which read the stylesheet's tokens, so moving the whole page to the
  drawing's palette touched no wrapper; the agent bridge saw no change either. (Brief 04.)

## What was harder or broke

- **React installed twice** (`0.1.0-beta.25`, npm 11.21.3 workspaces). Reproduction: `web` pins
  `react@19.2.8`; npm hoists `@ui-sdk/react` and the root's test libraries to the root and
  installs the newest React there to meet their peer range (19.3.1 on 2026-12-16). A jsdom test
  that renders any ui-sdk part then fails with "Cannot read properties of null (reading
  'useState')". Fixed with root `overrides` for `react` and `react-dom` at 19.2.8, then a clean
  install. Not ui-sdk's bug alone, but its peer is what pulled the second copy in.
- **The hosted confirm is unstyled.** `OverlayHost` renders `confirm()` with a bare dialog. A
  styled `AlertDialog` attached to `confirm.controller` takes over (`Overlays.tsx`); the docs say
  so, but the default looks broken until then.
- **A wrapper's children.** ui-sdk's `Button` types `children` as a node or a render function, so
  a wrapper that spreads its props and takes plain `ReactNode` children has to omit theirs first.
- **jsdom needs stubs.** `showPopover`, `hidePopover`, `getAnimations` and a
  `[popover] { display: block }` rule, from ui-sdk's testing docs (`web/src/testing/dom.ts`).
- **Links are invisible to the agent.** The snapshot lists ui-sdk parts only, so the top bar's
  plain links (Today, Account) can't be followed by an agent. The docs suggest rendering a link
  the agent should follow through `Button`; not done, since no listed control needs it yet.
- **The Button wrapper is shaped for text buttons.** The boxes reuse it and override several of its
  classes (padding, radius, colours, the disabled fade, hover and active), which `tailwind-merge`
  sorts out but a reader has to follow. A shape-free variant would be cleaner if more custom
  buttons come. (Brief 02.)
- **The policy matches labels, not places.** A rule names a control by its words, so allowing
  the shop's "Cancel" allows every "Cancel" (the Link Ward form's too, harmless there). A rule
  can't say "only in the seed shop". The plant rules are built from the plant names in shared, so
  a renamed button falls out of the policy and is refused, which the agent test catches only on the
  pages it renders. (Brief 03.)
- **The tab bar and the coins are plain links**, so an agent still can't open the Plants page by
  itself; it acts on the page the owner has open. (Brief 03.)
- **A busy switch isn't a state of its own.** ui-sdk's Switch has no pending state like Button's,
  so the wrapper passes `aria-busy` through and the card ignores a press while it works. (Brief 06.)
- **A press that returns a promise stays pending.** ui-sdk keeps a Button pending until its
  `onClick` promise settles, which a box must never do: its change shows at once and the sync runs
  outside the handler. Easy once read in the docs, easy to miss. (Brief 02.)

## The agent policy

From brief 01, settled 2026-12-12:

| Control                                                        | Agent |
| -------------------------------------------------------------- | ----- |
| Filling today's next box, undoing the last one                 | Allowed: what an assistant does when told "I drank a bottle". Only today changes anyway. |
| Moving a plant between the shelf and the sill                  | Allowed: nothing is spent and it moves back. |
| Buying a plant in the seed shop                                | Asks the owner: `data-agent-confirm` with the price ("Spends 25 coins on the fern"), and the bridge's `allow` asks with `confirm()`. |
| The evening reminder's switch, sign-in, sign-out, linking Ward | Refused: a browser permission or an account needs the person. |

Controls built so far, and what the policy says:

| Page    | Control                                      | Agent   |
| ------- | -------------------------------------------- | ------- |
| Sign-in | Username, Password, Sign in, Sign in with Ward | Refused |
| Account | Link Ward, Current password, Continue to Ward, Sign out | Refused |
| Account | Cancel (closes the Link Ward form; the shop's Cancel rule covers it) | Allowed |
| Account | Remind me at 20:00 (a switch), Send a test, Try again | Refused, not listed |
| Account | Try again (when the session couldn't be checked) | Refused, not listed |
| Today   | Bottle 1 to 4 of 4 (the next empty box and the last filled one) | Allowed |
| Today   | Try again (when Today couldn't load)          | Refused, not listed |
| Plants  | Put the (plant) on the sill, on the shelf and in the offer after a purchase | Allowed |
| Plants  | Buy the (plant) for N coins (opens the confirm) | Allowed |
| Plants  | Buy the (plant) (the confirm, `data-agent-confirm`) | Asks the owner |
| Plants  | Cancel, Not now                               | Allowed |
| Plants  | Try again (when Plants couldn't load)          | Refused, not listed |
| All     | The tab bar, the top bar and the coins link (plain links) | Not seen |

Brief 07 (2026-12-20, the push helpers from the vendored `push` library) touched no ui-sdk part:
the reminder's switch and card are unchanged.

Brief 11 (2026-12-22, the sync keeps a count while the server is down) touched no ui-sdk part.
Brief 16 (2026-12-22, an older count never replaces a newer one) added one line to a toast. Easier:
the toast's words can be tested in jsdom with the app's own `Overlays` and no mock.
Briefs 13, 14, 15, 17, 18 (2026-12-22), 20 to 22 (2026-12-23), 25 (2026-12-24) 29 to 34 (2026-12-25), 35 to 37 (2026-12-27), 38 and 39 (2026-12-29), 40 (2026-12-30) touched no ui-sdk part.
Brief 26 (2026-12-24) added one message. A toast outlives an unmounted page in jsdom, so a test lets it run out.
Brief 12 (2026-12-22, signing out ends the reminder) changed what the reminder's card is given, and no ui-sdk part.
Brief 19 (2026-12-22, Orangery opens without a signal) used the same Try again button once more, on Account, and no new
part.
Brief 24 (2026-12-23, Plants under a thumb and a keyboard): the toast region moved above the tab bar through the class the
`OverlayHost` takes, and `Button` passes a data attribute through, which the focus is found by. A toast's title is in the
page twice, once in the toast and once in its live region, so a browser test picks the first.

## Verdict

Left for the owner, after the three apps and briefs 02 to 06.
