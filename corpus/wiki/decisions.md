---
summary: Locked calls for Orangery, all settled 2026-12-12, each with what was rejected and why. One user, synced through a server with Ward sign-in rather than kept on the phone; the day is Bucharest's wherever the phone is; a missed day pauses the plant, which never wilts or dies; Plant Nanny is a reference for the feel and nothing is copied from it; the plants are drawn with sprite-gen and anidoodle after a one-plant pilot (the pilot, approved 2026-12-17, drew the mint with anidoodle alone); the web's parts come from ui-sdk, not Base UI, as a trial with its agent bridge (revisited the same day). Read before proposing local-only data, other users, a punishing plant, borrowed art, hand-drawn plants or a move back to Base UI.
updated: 2026-12-17
---

# Decisions

Each entry is hard to reverse, surprising without context, and a real trade-off. Changing one
needs an explicit revisit and a [log.md](../log.md) entry. The everyday rules are in
[garden-rules.md](garden-rules.md).

## One user, synced through a server with Ward sign-in

_2026-12-12, owner._ The bottles, coins and plants live in SQLite on the owner's server behind
Ward sign-in, so the phone and a desktop see the same day, and the stack is the estate's usual
one (Fastify 5, React and Tailwind 4 with ui-sdk's parts as a trial, see below, the house-style
harness, deployed with vps-deploy). Only the owner has an account. Rejected: keeping everything on the phone, which
needs no server but loses the history with the phone and can't send the evening push without one
anyway; accounts for anyone, which brings sign-up, privacy and abuse work a personal tracker
doesn't need.

## The day is Bucharest's, wherever the phone is

_2026-12-12, controller's call, reported to the owner._ Days start at midnight in the
Europe/Bucharest zone on every device and on the server, which decides the day. One fixed zone
keeps the history, the streak and the 20:00 reminder simple and impossible to game by changing
the phone's clock. Rejected: each device's own zone, under which a trip abroad would split or
merge days and the server and the phone could disagree about which day a bottle belongs to. The
cost: on a trip in another zone the day turns over at a strange hour.

## A missed day pauses the plant; it never wilts or dies

_2026-12-12, owner._ A day that ends short gives the plant nothing and makes it look thirsty,
but it never loses a stage and never dies. Rejected: wilting back a stage, and dying after three
dry days. Both make the app a source of guilt for a person who is new to the habit; a plant that
waits keeps the owner coming back after a bad day.

## Plant Nanny is a reference for the feel only

_2026-12-12, owner and controller._ The owner named Plant Nanny as the kind of cute they want.
Its mechanic (a plant that thrives when you drink) is a common idea and is kept. Its plants,
characters, names, drawings, sounds and screens are not used or imitated: Orangery's six plants
are plain species drawn for this app ([garden-rules.md](garden-rules.md)), and its look comes
from its own design pass. Rejected: drawing plants "in the style of" that app, which would make
Orangery a clone.

## Plants drawn with sprite-gen and anidoodle, after a one-plant pilot

_2026-12-12, owner._ The owner chose the estate's art tools for this app: sprite-gen draws each
plant as an animated sprite (three stages, three moods, so about 54 drawings for six plants) and
anidoodle draws the windowsill behind it. The controller runs the tools; the owner approves the
look. One plant comes first with a stop for the owner, then the other five. On 2026-12-12
sprite-gen's only mode with a login on the controller's machine is pixel-draw, so the pilot is
pixel art unless a Codex or Grok login appears first. Rejected: plants drawn as SVG in code,
which needs no tools but isn't what the owner asked for. This is the only app where the owner
let these tools run on 2026-12-11; the art briefs for other sites wait for a better model.

_2026-12-17, the pilot._ sprite-gen wasn't reachable from the cloud session that ran brief 04, and
spritegen.io's generator needs an account and paid credits, so anidoodle drew the mint as well as
the sill, in pixel art with its kit and its gate. The owner saw that at the look stop and approved
the look the same day. Brief 05 draws the other five plants the same way unless the owner asks for
sprite-gen. [design.md](design.md) has the details.

## The web's parts come from ui-sdk, as a trial

_2026-12-12, owner; a revisit of the stack in the first entry, the same day._ The owner asked to try Vercel's ui-sdk
in three apps, Lectern, Oriel and Orangery, before deciding anything for the rest, and chose to include its agent
bridge in all three. Orangery has no code, so it starts on ui-sdk `0.1.0-beta.25` instead of moving later: it is the
trial's new build, while Lectern and Oriel measure a move. What an agent may press is the controller's call, on the
trial page, for the owner to change: it may fill today's boxes, and buying a plant asks the owner first. Rejected: Base UI 1.9.0 like every other app, which stays the way
back if the trial says no (a brief moves the wrappers over); trying ui-sdk only after Orangery is built, which would
measure a second move and no new build. The cost: a beta that has shipped about once a week, about twice Base UI's
JS for the same parts, and checks that no longer see the UI imports, so a lint rule in the repo holds them instead.
Brief 01 writes the trial page, `ui-sdk-trial.md`, beside this one.
