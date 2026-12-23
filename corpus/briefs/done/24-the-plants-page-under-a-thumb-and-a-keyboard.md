# Task 24: The Plants page under a thumb and a keyboard

**Depends on:** none.

**Builder:** Sonnet: sizes and focus, no new look.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

On the phone the buttons that spend coins are small, and a message covers the page tabs. With a keyboard the focus is
lost after every purchase.

- **Small buttons.** "Buy the fern" and "Cancel" are 28 px high and 8 px apart on a phone 412 px wide, and so is "Put
  the fern on the sill". `DESIGN.md` asks for 44 px on phones. The size `compact` in
  `web/src/components/ui/Button.tsx:30` sets `min-h-0` and has no rule for phones.
- **A covered tab bar.** The message region in `web/src/components/ui/Overlays.tsx:42-43` sits at the bottom of the
  screen, over the 64 px tab bar. For about 7 seconds a tap on a tab lands on the message.
- **A lost focus.** After Cancel, after a purchase and after "Put the fern on the sill" the button that had the focus
  is gone, and the focus falls to the page's body. The next Tab starts at the top again. `PlantsPage.tsx:58-60`
  handles only the way into the question.

## Decisions

All settled. None is open.

- **`compact` is 44 px high on phones** and stays as it is from 768 px on. The sign-in page's one compact button gets
  the same.
- **On phones a message sits above the tab bar.** From 768 px on, where there is no tab bar, nothing changes.
- **Where the focus goes:** after Cancel or a purchase that failed, to the same plant's Buy button. After a purchase,
  to the sentence that says the plant is on the shelf, so that a second Enter does nothing. After a plant goes on the
  sill, and after "Not now", to that plant's name on the shelf.

## Files you OWN

- `web/src/components/ui/Button.tsx`, `web/src/components/ui/Overlays.tsx`, `web/src/features/plants/PlantsPage.tsx`
  and its tests, `web/e2e/plants.spec.ts`

## Files you must NOT touch

- The colours, the texts, `web/src/features/today/`

## What to do

1. Write the focus tests.
2. Make the changes, and look at both pages at 390 and 1280 px, in light and dark.

## Acceptance

- No button in `main` on Plants is lower than 44 px at 390 and 412 px, the question "Spend 25 coins?" included.
- While a message shows, a tap on each tab opens its page.
- After each of the steps above the focus is on the element named there, never on the body.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome

Built on 2026-12-23 in the commit ending in "(brief 24)". `plants.spec.ts` checks the button heights at 390 and 412 px,
the question included, taps each tab while a message shows, and both checks failed with the old `Button` and the old
toast region. The focus tests are in `PlantsPage.test.tsx`. Both pages were looked at at 390 and 1280 px, light and dark.

- **The focus goes to an element marked `data-focus`** once it is drawn. The plant's name and the sentence about the shelf
  take a focus but are not tab stops, and show the focus ring.
- **A message on a phone sits above the tab bar on every page,** the sign-in page too, which has no tab bar.
- A plant that could not be put on the sill keeps the focus on its button, which needed nothing.
