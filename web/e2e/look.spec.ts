import { expect, test, type Page } from "@playwright/test";
import { clearHistory, layHistory, resetServerClock, setServerClock, signIn, type History } from "./scratch";

const TODAY = "2027-11-10";
const FIRST_DAY = "2027-10-01";

/** `count` days ending on `last`, each with `bottles`. */
function days(last: string, count: number, bottles = 4): History["days"] {
  const end = Date.parse(`${last}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => ({
    day: new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
    bottles,
  }));
}

const YESTERDAY = "2027-11-09";
const BEFORE = "2027-11-08";

/** Full days before the page's day that put the mint at each stage: a seed, a sprout, fully grown. */
const STAGES = [
  { stage: "a seed", strip: "seed", full: 0 },
  { stage: "a sprout", strip: "sprout", full: 4 },
  { stage: "fully grown", strip: "full", full: 12 },
] as const;

/** The history behind each mood: yesterday full, yesterday short, or today full. */
function historyFor(full: number, mood: "content" | "thirsty" | "happy"): History {
  if (mood === "thirsty") return { firstDay: FIRST_DAY, days: [...days(BEFORE, full), { day: YESTERDAY, bottles: 2 }] };
  if (mood === "happy") return { firstDay: FIRST_DAY, days: [...days(YESTERDAY, full), { day: TODAY, bottles: 4 }] };
  return full === 0 ? { firstDay: TODAY, days: [] } : { firstDay: FIRST_DAY, days: days(YESTERDAY, full) };
}

const sill = (page: Page) => page.getByRole("region", { name: "Mint" });

/** The mint's drawing on the sill, with its strip loaded. */
async function expectMint(page: Page, name: string, strip: string): Promise<void> {
  const picture = sill(page).getByRole("img", { name });
  await expect(picture).toBeVisible();
  const image = picture.locator("img");
  await expect(image).toHaveAttribute("src", `/orangery/art/mint/${strip}.png`);
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(512);
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await setServerClock(page, `${TODAY}T08:30:00+02:00`);
});

test.afterEach(async ({ page }) => {
  await clearHistory(page);
  await resetServerClock(page);
});

for (const viewport of [
  { width: 412, height: 915 },
  { width: 1280, height: 800 },
]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the mint at every stage and mood, ${String(viewport.width)} wide, ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      for (const { stage, strip: drawn, full } of STAGES) {
        for (const mood of ["content", "thirsty", "happy"] as const) {
          await layHistory(page, historyFor(full, mood));
          await page.reload();
          const strip = `${drawn}-${mood}`;
          await expectMint(page, `The mint, ${stage}, ${mood}`, strip);
          const backdrop = sill(page).locator("picture img");
          await expect
            .poll(() => backdrop.evaluate((element: HTMLImageElement) => element.currentSrc))
            .toMatch(colorScheme === "dark" ? /sill-night\.png$/ : /sill-day\.png$/);
          await page.screenshot({ path: testInfo.outputPath(`${strip}.png`) });
        }
      }
    });
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the fourth bottle plays the cheer, then the mint stays happy, ${colorScheme}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await layHistory(page, historyFor(12, "content"));
    await page.reload();
    await expectMint(page, "The mint, fully grown, content", "full-content");
    for (const bottle of [1, 2, 3, 4])
      await page.getByRole("button", { name: `Bottle ${String(bottle)} of 4, not drunk yet`, exact: true }).click();

    await expect(sill(page).getByRole("status")).toHaveText("All four bottles. The mint is happy.");
    await expectMint(page, "The mint, fully grown, happy", "full-cheer");
    await expect(sill(page).getByRole("status")).toHaveCSS("opacity", "1");
    await page.screenshot({ path: testInfo.outputPath("cheer.png") });
    await expect(sill(page).getByRole("status")).toHaveText("The mint is happy: all four bottles today.", {
      timeout: 8_000,
    });
    await expectMint(page, "The mint, fully grown, happy", "full-happy");
  });
}

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the mint holds its first frame", async ({ page }) => {
    await layHistory(page, historyFor(4, "thirsty"));
    await page.reload();
    await expectMint(page, "The mint, a sprout, thirsty", "sprout-thirsty");
    const strip = sill(page).getByRole("img", { name: "The mint, a sprout, thirsty" }).locator("img");
    await expect(strip).toHaveCSS("animation-name", "none");
    await expect(strip).toHaveCSS("translate", "none");
  });
});

test("the shelf holds the mint still, loaded once near the screen", async ({ page }, testInfo) => {
  await layHistory(page, historyFor(12, "content"));
  await page.reload();
  await page.getByRole("link", { name: "Plants" }).first().click();
  const shelf = page.getByRole("region", { name: "The shelf" });
  const strip = shelf.getByRole("img", { name: "The mint, fully grown, content" }).locator("img");
  await expect(strip).toHaveAttribute("loading", "lazy");
  await expect(strip).toHaveCSS("animation-name", "none");
  await expect.poll(() => strip.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(512);
  await page.screenshot({ path: testInfo.outputPath("plants.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: testInfo.outputPath("plants-dark.png"), fullPage: true });
});
