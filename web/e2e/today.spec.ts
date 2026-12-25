import { expect, test, type Page } from "@playwright/test";
import { resetServerClock, setServerClock, signIn } from "./scratch";

const box = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const count = (page: Page) => page.getByText(/^\d of 4 bottles/);

/** What the server holds for today, or for another day of the week strip, read past the page. */
async function serverBottles(page: Page, day?: string): Promise<number | undefined> {
  const response = await page.request.get(new URL("/orangery-api/api/today", page.url()).href);
  const { bottles, week } = (await response.json()) as { bottles: number; week: { day: string; bottles: number }[] };
  return day === undefined ? bottles : week.find((entry) => entry.day === day)?.bottles;
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test.afterEach(async ({ page }) => {
  await page.context().setOffline(false);
  await resetServerClock(page);
});

test("four taps fill the day, the last is taken back, and a reload keeps three", async ({ page }) => {
  await setServerClock(page, "2027-03-10T10:00:00+02:00");
  await page.reload();
  await expect(page.getByText("Wednesday 10 March")).toBeVisible();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");

  for (const bottle of [1, 2, 3, 4]) await box(page, `Bottle ${bottle} of 4, not drunk yet`).click();
  await expect(count(page)).toHaveText("4 of 4 bottles, 2 l");
  await expect(page.getByText("1 full day in a row")).toBeVisible();
  await expect(box(page, "Bottle 4 of 4, drunk")).toBeEnabled();

  await box(page, "Bottle 4 of 4, drunk").click();
  await expect(count(page)).toHaveText("3 of 4 bottles, 1.5 l");
  await expect(page.getByText("No streak yet")).toBeVisible();
  await expect.poll(() => serverBottles(page)).toBe(3);

  await page.reload();
  await expect(count(page)).toHaveText("3 of 4 bottles, 1.5 l");
  await expect(box(page, "Bottle 3 of 4, drunk")).toBeVisible();
});

test("a tap without a signal waits on the device and syncs when the signal is back", async ({ page }) => {
  await setServerClock(page, "2027-03-12T10:00:00+02:00");
  await page.reload();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");

  await page.context().setOffline(true);
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
  await expect(page.getByText("Saved on this device, waiting to sync.")).toBeVisible();

  await page.context().setOffline(false);
  await expect(page.getByText("Saved on this device, waiting to sync.")).toBeHidden();
  await expect.poll(() => serverBottles(page)).toBe(1);
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
});

test("the plant cheers for a fourth bottle whose answer was lost, once it was sent again", async ({ page }) => {
  const morning = "2027-03-17T10:00:00+02:00";
  await setServerClock(page, morning);
  await page.clock.install({ time: new Date(morning) });
  await page.reload();
  for (const bottle of [1, 2, 3]) await box(page, `Bottle ${bottle} of 4, not drunk yet`).click();
  await expect.poll(() => serverBottles(page)).toBe(3);

  const answered: number[] = [];
  await page.route("**/api/days/*", async (route) => {
    const response = await route.fetch();
    answered.push(response.status());
    return answered.length === 1 ? route.abort("connectionreset") : route.fulfill({ response });
  });
  await box(page, "Bottle 4 of 4, not drunk yet").click();
  await expect(page.getByText("Saved on this device, waiting to sync.")).toBeVisible();
  expect(await serverBottles(page)).toBe(4);
  const line = page.getByRole("region", { name: "Mint" }).getByRole("status");
  await expect(line).toHaveText("The mint is happy: all four bottles today.");

  // The page tries again by itself after 30 seconds.
  await page.clock.runFor(30_000);
  await expect(line).toHaveText("All four bottles. The mint is happy.");
  await expect(page.getByText("Saved on this device, waiting to sync.")).toBeHidden();
  expect(answered).toEqual([200, 200]);
});

test("the plant cheers for a fourth bottle whose answer was lost, when another tab sends it", async ({ page }) => {
  const morning = "2027-03-25T10:00:00+02:00";
  await setServerClock(page, morning);
  await page.context().clock.install({ time: new Date(morning) });
  await page.reload();
  for (const bottle of [1, 2, 3]) await box(page, `Bottle ${bottle} of 4, not drunk yet`).click();
  await expect.poll(() => serverBottles(page)).toBe(3);

  // The first try reaches the server and its answer is lost. This tab's later tries go nowhere.
  let tries = 0;
  await page.route("**/api/days/*", async (route) => {
    tries += 1;
    if (tries === 1) await route.fetch();
    await route.abort("connectionreset");
  });
  await box(page, "Bottle 4 of 4, not drunk yet").click();
  const waits = page.getByText("Saved on this device, waiting to sync.");
  await expect(waits).toBeVisible();
  const line = page.getByRole("region", { name: "Mint" }).getByRole("status");
  await expect(line).toHaveText("The mint is happy: all four bottles today.");

  const otherTab = await page.context().newPage();
  const sent = otherTab.waitForResponse((response) => response.request().method() === "PUT");
  await otherTab.goto("./");
  expect((await sent).status()).toBe(200);
  await expect(line).toHaveText("All four bottles. The mint is happy.");
  await expect(waits).toBeHidden();
  await otherTab.close();
});

test("a page that can't read the server's answers says to reload it, and a reload has the bottle", async ({ page }) => {
  await setServerClock(page, "2027-03-19T10:00:00+02:00");
  await page.reload();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");
  const reload = page.getByText("Orangery sent an answer this page doesn't understand. Reload it.");
  const waits = page.getByText("Saved on this device, waiting to sync.");

  // The server of the next version: it takes the count, and its answer has no `today`.
  await page.route("**/api/days/*", async (route) => {
    const response = await route.fetch();
    const { today: _, ...rest } = (await response.json()) as { today: unknown };
    await route.fulfill({ response, json: rest });
  });
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await expect(reload).toBeVisible();
  await expect(waits).toBeHidden();
  expect(await serverBottles(page)).toBe(1);

  await page.unroute("**/api/days/*");
  await page.reload();
  await expect(box(page, "Bottle 1 of 4, drunk")).toBeVisible();
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
  await expect(reload).toBeHidden();
  await expect(waits).toBeHidden();
  expect(await serverBottles(page)).toBe(1);
});

test("a day the server fails on holds up no other day, and its bottle goes up later", async ({ page }) => {
  const evening = "2027-03-22T23:50:00+02:00";
  await setServerClock(page, evening);
  await page.clock.install({ time: new Date(evening) });
  await page.reload();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");

  // One bottle before midnight and two in the morning, all without a signal.
  await page.context().setOffline(true);
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
  await page.clock.fastForward("08:00:00");
  await expect(page.getByText("Tuesday 23 March")).toBeVisible();
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await box(page, "Bottle 2 of 4, not drunk yet").click();
  await setServerClock(page, "2027-03-23T07:50:00+02:00");

  const tried: string[] = [];
  await page.route("**/api/days/2027-03-22", (route) => {
    tried.push("yesterday");
    return route.fulfill({
      status: 500,
      json: { error: { code: "internal", message: "Something went wrong on the server." } },
    });
  });
  const waits = page.getByText("Saved on this device, waiting to sync.");
  await page.context().setOffline(false);
  await expect.poll(() => serverBottles(page)).toBe(2);
  await expect(waits).toBeVisible();
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  expect(await serverBottles(page, "2027-03-22")).toBe(0);
  expect(tried.length).toBeGreaterThan(0);

  await page.unroute("**/api/days/2027-03-22");
  await expect(waits).toBeVisible();
  await page.clock.runFor(30_000);
  await expect.poll(() => serverBottles(page, "2027-03-22")).toBe(1);
  await expect(waits).toBeHidden();
  expect(await serverBottles(page)).toBe(2);
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
});

test("a page left open empties its boxes at midnight", async ({ page }) => {
  const beforeMidnight = "2027-03-14T23:59:50+02:00";
  await setServerClock(page, beforeMidnight);
  await page.clock.install({ time: new Date(beforeMidnight) });
  await page.reload();
  await expect(page.getByText("Sunday 14 March")).toBeVisible();
  await box(page, "Bottle 1 of 4, not drunk yet").click();
  await expect.poll(() => serverBottles(page)).toBe(1);

  await setServerClock(page, "2027-03-15T00:00:01+02:00");
  await page.clock.runFor(15_000);
  await expect(page.getByText("Monday 15 March")).toBeVisible();
  await expect(count(page)).toHaveText("0 of 4 bottles, 0 l");
  await expect(page.getByRole("listitem").filter({ hasText: "Sunday 14 March: 1 of 4 bottles" })).toBeVisible();
});
