import { expect, test, type Page } from "@playwright/test";
import { clearHistory, layHistory, resetServerClock, setServerClock, signIn } from "./scratch";

/** `count` days ending on `last`, each with `bottles`. */
function days(last: string, count: number, bottles = 4): { day: string; bottles: number }[] {
  const end = Date.parse(`${last}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => ({
    day: new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
    bottles,
  }));
}

const box = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sill = (page: Page) => page.getByRole("region", { name: /^(Mint|Fern)$/ });

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test.afterEach(async ({ page }) => {
  await clearHistory(page);
  await resetServerClock(page);
});

test("a 12-day streak pays for a fern, which goes on the sill", async ({ page }, testInfo) => {
  await setServerClock(page, "2027-06-12T10:00:00+03:00");
  await layHistory(page, { firstDay: "2027-05-01", days: days("2027-06-11", 12) });
  await page.reload();

  await expect(sill(page).getByRole("img", { name: "The mint, fully grown, content" })).toBeVisible();
  await expect(sill(page).getByText("Fully grown, 12 full days")).toBeVisible();
  await expect(page.getByRole("link", { name: "75 coins" })).toBeVisible();
  await expect(page.getByText("Four bottles today pay 10.")).toBeVisible();

  for (const bottle of [1, 2, 3, 4]) await box(page, `Bottle ${bottle} of 4, not drunk yet`).click();
  await expect(page.getByRole("status").filter({ hasText: "All four bottles" })).toHaveText(
    "All four bottles. The mint is happy.",
  );
  await expect(page.getByRole("link", { name: "85 coins" })).toBeVisible();
  await expect(sill(page).getByRole("img", { name: "The mint, fully grown, happy" })).toBeVisible();

  await page.getByRole("link", { name: "85 coins" }).click();
  await expect(page.getByRole("heading", { name: "Plants", level: 1 })).toBeVisible();
  const shop = page.getByRole("region", { name: "The seed shop" });
  await shop.getByRole("button", { name: "Buy the fern for 25 coins" }).click();
  await expect(shop.getByText("Spend 25 coins of your 85 coins on the fern?")).toBeVisible();
  await shop.getByRole("button", { name: "Buy the fern", exact: true }).click();
  await expect(page.getByText("60 coins", { exact: true })).toBeVisible();
  await expect(shop.getByRole("button", { name: "Buy the geranium for 75 coins" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  await shop.getByRole("button", { name: "Put the fern on the sill" }).click();
  const shelf = page.getByRole("region", { name: "The shelf" });
  await expect(shelf.getByRole("listitem").filter({ hasText: "Fern" })).toContainText("On the sill");
  await expect(shelf.getByRole("button", { name: "Put the mint on the sill" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("plants-phone.png"), fullPage: true });

  await page.getByRole("link", { name: "Today" }).click();
  await expect(sill(page).getByRole("heading", { name: "Fern" })).toBeVisible();
  await expect(sill(page).getByRole("img", { name: "The fern, a seed, happy" })).toBeVisible();
  await expect(sill(page).getByText("A seed, 3 full days to sprout")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("today-phone.png"), fullPage: true });
});

test("a fern whose purchase was done but never answered is on the shelf, with the offer", async ({ page }) => {
  await setServerClock(page, "2027-06-12T10:00:00+03:00");
  await layHistory(page, { firstDay: "2027-05-01", days: days("2027-06-11", 12) });
  await page.getByRole("link", { name: "Plants" }).click();
  const answered: number[] = [];
  await page.route("**/api/plants", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    answered.push((await route.fetch()).status());
    return route.abort("connectionreset");
  });

  const shop = page.getByRole("region", { name: "The seed shop" });
  await shop.getByRole("button", { name: "Buy the fern for 25 coins" }).click();
  await shop.getByRole("button", { name: "Buy the fern", exact: true }).click();
  const offer = shop.getByText("The fern is on the shelf, as a seed. It grows on the sill.");
  await expect(offer).toBeFocused();
  await expect(page.getByRole("main").locator("hgroup")).toContainText("50 coins");
  await expect(
    page.getByRole("region", { name: "The shelf" }).getByRole("listitem").filter({ hasText: "Fern" }),
  ).toBeVisible();
  await expect(page.getByText("The fern wasn't bought")).toHaveCount(0);
  await expect(page.getByText("Orangery didn't hear back")).toHaveCount(0);
  expect(answered).toEqual([201]);
});

test("a purchase the server does after the page stopped waiting is not called a failure", async ({ page }) => {
  await setServerClock(page, "2027-06-12T10:00:00+03:00");
  await layHistory(page, { firstDay: "2027-05-01", days: days("2027-06-11", 12) });
  await page.clock.install({ time: new Date("2027-06-12T10:00:00+03:00") });
  await page.getByRole("link", { name: "Plants" }).click();
  let letThrough = () => {};
  const held = new Promise<void>((resolve) => (letThrough = resolve));
  const answered: number[] = [];
  await page.route("**/api/plants", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    answered.push((await route.fetch()).status());
  });

  const buy = page.getByRole("button", { name: "Buy the fern for 25 coins" });
  await buy.click();
  await page.getByRole("button", { name: "Buy the fern", exact: true }).click();
  await page.clock.runFor(16_000);
  await expect(page.getByText("Orangery didn't hear back").first()).toBeVisible();
  await expect(
    page.getByText("The fern may be on the shelf already. Open Plants again in a moment to see.").first(),
  ).toBeVisible();
  await expect(page.getByText("The fern wasn't bought")).toHaveCount(0);
  await expect(buy).toBeFocused();

  letThrough();
  await expect.poll(() => answered).toEqual([201]);
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await page.getByRole("link", { name: "Plants", exact: true }).click();
  const shelf = page.getByRole("region", { name: "The shelf" });
  await expect(shelf.getByRole("listitem").filter({ hasText: "Fern" })).toBeVisible();
});

test("a missed day leaves the plant thirsty, at its stage", async ({ page }, testInfo) => {
  await setServerClock(page, "2027-06-12T10:00:00+03:00");
  await layHistory(page, {
    firstDay: "2027-05-01",
    days: [...days("2027-06-10", 5), { day: "2027-06-11", bottles: 2 }],
  });
  await page.reload();

  await expect(sill(page).getByRole("img", { name: "The mint, a sprout, thirsty" })).toBeVisible();
  await expect(sill(page).getByText("The mint is thirsty: yesterday ended short.")).toBeVisible();
  await expect(sill(page).getByText("A sprout, 5 full days to grow full")).toBeVisible();
  await expect(page.getByRole("link", { name: "15 coins" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("thirsty-phone.png") });
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the pages sit in the top bar, and the tab bar is gone", async ({ page }, testInfo) => {
    await setServerClock(page, "2027-06-12T10:00:00+03:00");
    await layHistory(page, { firstDay: "2027-05-01", days: days("2027-06-11", 12) });
    await page.reload();
    await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(1);
    await page.screenshot({ path: testInfo.outputPath("today-desktop.png") });
    await page.getByRole("link", { name: "Plants" }).click();
    await expect(page.getByRole("heading", { name: "Plants", level: 1 })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("plants-desktop.png"), fullPage: true });
  });
});

for (const width of [390, 412]) {
  test(`on a phone ${width}px wide the buttons take a thumb and a message leaves the tabs free`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await setServerClock(page, "2027-06-12T10:00:00+03:00");
    await layHistory(page, { firstDay: "2027-05-01", days: days("2027-06-11", 12) });
    await page.getByRole("link", { name: "Plants" }).click();

    const shop = page.getByRole("region", { name: "The seed shop" });
    const buttons = page.getByRole("main").getByRole("button");
    const tallEnough = async () => {
      for (const button of await buttons.all()) {
        expect((await button.boundingBox())?.height, await button.textContent().then(String)).toBeGreaterThanOrEqual(
          44,
        );
      }
    };
    const ask = shop.getByRole("button", { name: "Buy the fern for 25 coins" });
    await expect(ask).toBeVisible();
    await tallEnough();
    await ask.click();
    await expect(shop.getByRole("button", { name: "Cancel" })).toBeVisible();
    await tallEnough();
    await shop.getByRole("button", { name: "Cancel" }).press("Enter");
    await expect(ask).toBeFocused();

    await page.route("**/api/plants", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 500, body: "" }) : route.fallback(),
    );
    await ask.click();
    await shop.getByRole("button", { name: "Buy the fern", exact: true }).click();
    const message = page.getByText("The fern wasn't bought").first();
    await expect(message).toBeVisible();
    await expect(ask).toBeFocused();
    for (const tab of ["Today", "Account", "Plants"]) {
      await page.getByRole("link", { name: tab, exact: true }).click({ timeout: 1_500 });
      await expect(page).toHaveTitle(`${tab} · Orangery`);
    }
    await expect(message).toBeVisible();
  });
}
