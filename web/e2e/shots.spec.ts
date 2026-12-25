import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { clearHistory, layHistory, resetServerClock, setServerClock, signIn } from "./scratch";

const DIR = process.env.SHOTS_DIR ?? "";
const TODAY = "2027-11-10";

test.skip(DIR === "", "set SHOTS_DIR to take the README's images");
test.use({ deviceScaleFactor: 2, viewport: { width: 412, height: 1130 } });

function daysBeforeToday(count: number): { day: string; bottles: number }[] {
  const today = Date.parse(`${TODAY}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => ({
    day: new Date(today - (count - index) * 86_400_000).toISOString().slice(0, 10),
    bottles: index === 12 ? 3 : 4,
  }));
}

async function shoot(page: Page, name: string): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => [...document.images].every((image) => image.complete && image.naturalWidth > 0)))
    .toBe(true);
  await page.waitForTimeout(600);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: join(DIR, `${name}.png`) });
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await setServerClock(page, `${TODAY}T15:20:00+02:00`);
  await layHistory(page, { firstDay: "2027-10-01", days: [...daysBeforeToday(18), { day: TODAY, bottles: 2 }] });
  await page.reload();
});

test.afterEach(async ({ page }) => {
  await clearHistory(page);
  await resetServerClock(page);
});

test("today by day and by night", async ({ page }) => {
  await shoot(page, "today");
  await page.emulateMedia({ colorScheme: "dark" });
  await shoot(page, "today-night");
});

test("the shelf and the seed shop", async ({ page }) => {
  await page.getByRole("link", { name: "Plants" }).first().click();
  await expect(page.getByRole("region", { name: "The shelf" })).toBeVisible();
  await shoot(page, "plants");
});
