import { expect, test, type Page } from "@playwright/test";
import { BUILT_PORT, clearHistory, layHistory, resetServerClock, setServerClock, signIn } from "./scratch";

test.use({ baseURL: `http://localhost:${BUILT_PORT}/orangery/` });

const WAITS = "Saved on this device, waiting to sync.";
const box = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const count = (page: Page) => page.getByText(/^\d of 4 bottles/);

/** What the server holds for today, read past the page. */
async function serverBottles(page: Page): Promise<number> {
  const response = await page.request.get(new URL("/orangery-api/api/today", page.url()).href);
  return ((await response.json()) as { bottles: number }).bottles;
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await setServerClock(page, "2027-03-17T10:00:00+02:00");
  await clearHistory(page);
  await page.reload();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
});

test.afterEach(async ({ page, context }) => {
  await context.setOffline(false);
  await resetServerClock(page);
});

/** Closes Orangery and opens it again without a network. */
async function openOffline(page: Page): Promise<Page> {
  await page.close();
  await page.context().setOffline(true);
  const opened = await page.context().newPage();
  await opened.goto("");
  return opened;
}

test("opens on today's boxes without a network, and a tap goes up by itself when the network is back", async ({
  page,
  context,
}) => {
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await expect.poll(() => serverBottles(page)).toBe(1);

  const opened = await openOffline(page);
  await expect(count(opened)).toHaveText("1 of 4 bottles, 0.5 l");
  await expect(opened.getByText(WAITS)).toBeHidden();

  await box(opened, "Bottle 2 of 4, not drunk yet").click();
  await expect(count(opened)).toHaveText("2 of 4 bottles, 1 l");
  await expect(opened.getByText(WAITS)).toBeVisible();

  await context.setOffline(false);
  await expect(opened.getByText(WAITS)).toBeHidden();
  await expect(count(opened)).toHaveText("2 of 4 bottles, 1 l");
  expect(await serverBottles(opened)).toBe(2);
});

test("a sign-out leaves nothing to open without a network", async ({ page, context }) => {
  await page.getByRole("link", { name: "Account" }).click();
  // The address says /login before that page has loaded, and Chromium can drop a close that arrives during the load.
  const loaded = page.waitForEvent("load");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await loaded;

  const opened = await openOffline(page);
  await expect(opened.getByRole("alert")).toHaveText("Orangery can't be reached. Check your connection and try again.");
  await expect(count(opened)).toHaveCount(0);

  await context.setOffline(false);
  await expect(opened.getByLabel("Username")).toBeVisible();
  // Setting the server's clock back takes a session.
  await signIn(opened);
});

test("two tabs opened at once keep a page that opens without a network", async ({ page, context }) => {
  // Nothing is kept, so the page that opens below is one that the two tabs brought.
  await page.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name);
  });
  const tabs = [await context.newPage(), await context.newPage()];
  await Promise.all(tabs.map((tab) => tab.goto("")));
  await Promise.all(tabs.map((tab) => expect(count(tab)).toHaveText("0 of 4 bottles, 0 l")));
  const isKept = () =>
    page.evaluate(async () => (await caches.match(window.location.href, { ignoreVary: true })) !== undefined);
  await expect.poll(isKept).toBe(true);
  await Promise.all(tabs.map((tab) => tab.close()));

  const opened = await openOffline(page);
  await expect(count(opened)).toHaveText("0 of 4 bottles, 0 l");
  await expect(opened.getByRole("button", { name: /^Bottle \d of 4, not drunk yet$/ })).toHaveCount(4);
});

test("the plant has a drawing for each bottle without a network, after a first visit", async ({ page, browser }) => {
  await layHistory(page, { firstDay: "2027-03-17", days: [] });
  // A browser of its own, with nothing kept: Orangery has been open twice in the other one.
  const context = await browser.newContext();
  const first = await context.newPage();
  await signIn(first);
  await expect(count(first)).toHaveText("0 of 4 bottles, 0 l");
  await first.evaluate(async () => {
    const { serviceWorker } = navigator;
    await serviceWorker.ready;
    if (serviceWorker.controller !== null) return;
    await new Promise((resolve) => serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
  });
  await context.setOffline(true);

  const drawing = first.getByRole("img", { name: /^The mint, a seed/ }).locator("img");
  for (const [bottle, mood] of ["content", "content", "content", "happy"].entries()) {
    await box(first, `Bottle ${String(bottle + 1)} of 4, not drunk yet`).click();
    await expect(first.getByText(WAITS)).toBeVisible();
    await expect(drawing).toHaveAttribute("src", new RegExp(`/art/mint/seed-${mood}\\.png$`));
    // An image that failed to load is complete too, and 0 wide.
    await expect.poll(() => drawing.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
  await context.close();
});
