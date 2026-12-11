# orangery

Orangery: the owner's water tracker. Four boxes a day, one per half-litre bottle, coloured in as
each bottle is drunk; the day starts again at midnight. A potted plant on a windowsill grows on
days with all four, coins from the streak buy other plants, and one evening push reminds the owner
when the day is short. Started on 2026-12-12 from an empty repo. Read
[corpus/index.md](corpus/index.md) first.

## Commands

None yet: brief 01 lays down the workspaces, and this section gets them then.

## Hard rules

- **No secrets.** Never write a key, token or password into the corpus or the repo. The VAPID keys
  and the Ward settings live in `.env`, which git ignores.
- **Nothing personal.** No machine paths, account names or domains in anything committed.
- **Original art only.** Plant Nanny is a reference for the feel and nothing else: no plant,
  character, name, drawing or screen of it is copied (corpus/wiki/decisions.md).
- **No CI.** Don't add GitHub Actions, runners or other GitHub-specific automation.
- **Builders commit locally.** Pushing is the controller's job, after a secret scan.
- **English** in everything written into the repo.

## brief-board

Brief progress goes on brief-board. Run `brief-board guide` before you
start or resume a brief, and follow it.
