import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { clearHistory, giveSession, layHistory, NEIGHBOUR, setServerClock, signIn, USERNAME } from "./scratch";

const TODAY = "2027-04-14";
const WAITS = "Saved on this device, waiting to sync.";
const box = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const count = (page: Page) => page.getByText(/^\d of 4 bottles/);
const FOUR_DAYS = ["2027-04-10", "2027-04-11", "2027-04-12", "2027-04-13"].map((day) => ({ day, bottles: 4 }));

/** What the server has for whoever the browser's session is, read past the page. */
async function onTheServer(page: Page): Promise<{ bottles: number; coins: number; plants: string[]; sill: string }> {
  const read = async (path: string): Promise<unknown> =>
    (await page.request.get(new URL(`/orangery-api/api/${path}`, page.url()).href)).json();
  const { bottles } = (await read("today")) as { bottles: number };
  const { coins, plants } = (await read("plants")) as {
    coins: number;
    plants: { plant: string; owned: boolean; onSill: boolean }[];
  };
  const owned = plants.filter((entry) => entry.owned).map((entry) => entry.plant);
  return { bottles, coins, plants: owned, sill: plants.find((entry) => entry.onSill)?.plant ?? "" };
}

const stored = (page: Page, key: string): Promise<unknown> =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null") as unknown, key);
const waitsFor = (page: Page, username: string) => stored(page, `orangery.pending.${username}`);

/** Keeps the page's questions about the session on their way until `release`, each with the answer it got when it was asked. */
async function holdSession(page: Page): Promise<{ asked: () => number; release: () => Promise<void> }> {
  const answers: { route: Route; response: Awaited<ReturnType<Route["fetch"]>> }[] = [];
  let holding = true;
  await page.route("**/auth/session", async (route) => {
    const response = await route.fetch();
    if (holding) answers.push({ route, response });
    else await route.fulfill({ response });
  });
  return {
    asked: () => answers.length,
    async release() {
      holding = false;
      for (const { route, response } of answers.splice(0)) await route.fulfill({ response });
    },
  };
}

const DEVICE = "https://fcm.googleapis.com/fcm/send/shared-browser";
const SUBSCRIBED = "browser-test-subscribed";

/** Gives the browser a push subscription without a push service: it is there until something unsubscribes it. */
async function subscribeBrowser(page: Page): Promise<void> {
  await page.addInitScript(
    ({ endpoint, kept }) => {
      const subscription = {
        endpoint,
        unsubscribe: async () => {
          localStorage.removeItem(kept);
          return true;
        },
      };
      PushManager.prototype.getSubscription = async () =>
        localStorage.getItem(kept) === null ? null : (subscription as unknown as PushSubscription);
    },
    { endpoint: DEVICE, kept: SUBSCRIBED },
  );
  await page.reload();
  await page.evaluate(async (kept) => {
    localStorage.setItem(kept, "true");
    await navigator.serviceWorker.register("/orangery/sw.js");
    await navigator.serviceWorker.ready;
  }, SUBSCRIBED);
}

/** The devices the server sends to for whoever the browser's session is. */
async function devicesOnTheServer(page: Page): Promise<string[]> {
  const url = (path: string) => new URL(`/orangery-api/${path}`, page.url()).href;
  await page.request.delete(url("testing/pushes"));
  await page.request.post(url("api/push/test"));
  const { pushes } = (await (await page.request.get(url("testing/pushes"))).json()) as {
    pushes: { endpoint: string }[];
  };
  await page.request.delete(url("testing/pushes"));
  return pushes.map(({ endpoint }) => endpoint);
}

/** The neighbour takes the browser over in a tab of their own: a sign-out, and then a sign-in. */
async function neighbourTakesOver(context: BrowserContext): Promise<Page> {
  const tab = await context.newPage();
  await tab.goto("account");
  // The address says /login before that page has loaded, and the next one can't be opened until it has.
  const loaded = tab.waitForEvent("load");
  await tab.getByRole("button", { name: "Sign out" }).click();
  await expect(tab).toHaveURL(/\/login/);
  await loaded;
  await signIn(tab, NEIGHBOUR);
  return tab;
}

test.beforeEach(async ({ page }) => {
  // The neighbour has two bottles today and enough coins for a fern; the gardener has one bottle and the same coins.
  await page.goto("login");
  for (const [username, bottles] of [
    [NEIGHBOUR, 2],
    [USERNAME, 1],
  ] as const) {
    await giveSession(page, username);
    await setServerClock(page, `${TODAY}T10:00:00+03:00`);
    const history = username === USERNAME ? FOUR_DAYS : [...FOUR_DAYS, { day: "2027-04-09", bottles: 4 }];
    await layHistory(page, { firstDay: "2027-04-01", days: [...history, { day: TODAY, bottles }] });
  }
  await page.goto("./");
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
});

test.afterEach(async ({ page, context }) => {
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.setOffline(false);
  for (const username of [NEIGHBOUR, USERNAME]) {
    await giveSession(page, username);
    await clearHistory(page);
  }
  await setServerClock(page, new Date().toISOString());
});

test("a count waits for its owner when the session has become somebody else's", async ({ page }) => {
  const session = await holdSession(page);
  await giveSession(page, NEIGHBOUR);
  await box(page, "Bottle 2 of 4, not drunk yet").click();

  // The page asks who is signed in. Until it hears, it shows its owner's boxes, and another tap waits too.
  await expect.poll(session.asked).toBe(1);
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  await expect(page.getByText(WAITS)).toBeVisible();
  await box(page, "Bottle 3 of 4, not drunk yet").click();
  await expect(count(page)).toHaveText("3 of 4 bottles, 1.5 l");
  expect(await waitsFor(page, USERNAME)).toMatchObject({ [TODAY]: { bottles: 3 } });

  await session.release();
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  await expect(page.getByText(WAITS)).toBeHidden();
  expect(await onTheServer(page)).toMatchObject({ bottles: 2 });
  expect(await stored(page, "orangery.owner")).toBe(NEIGHBOUR);

  // A reload in the middle keeps it, and it goes up once its owner is back.
  await page.reload();
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  expect(await waitsFor(page, USERNAME)).toMatchObject({ [TODAY]: { bottles: 3 } });
  await giveSession(page, USERNAME);
  await page.reload();
  await expect(count(page)).toHaveText("3 of 4 bottles, 1.5 l");
  await expect.poll(async () => (await onTheServer(page)).bottles).toBe(3);
  await expect.poll(() => waitsFor(page, USERNAME)).toBeNull();
});

test("a late answer about the session sends nobody's count to somebody else", async ({ page, context }) => {
  await context.setOffline(true);
  await box(page, "Bottle 2 of 4, not drunk yet").click();
  await expect(page.getByText(WAITS)).toBeVisible();
  await page.close();
  await context.setOffline(false);

  // The gardener's page asks who is signed in, and the answer takes until the neighbour has signed in.
  const late = await context.newPage();
  const session = await holdSession(late);
  await late.goto("./");
  await expect.poll(session.asked).toBeGreaterThan(0);
  const neighbour = await neighbourTakesOver(context);
  await expect(count(neighbour)).toHaveText("2 of 4 bottles, 1 l");

  const seen: number[] = [];
  late.on("response", (response) => {
    if (response.url().includes("/api/days/")) seen.push(response.status());
  });
  await session.release();
  await expect(count(late)).toHaveText("2 of 4 bottles, 1 l");
  await expect(late.getByText(WAITS)).toBeHidden();
  expect(seen).not.toContain(200);
  expect(await onTheServer(late)).toMatchObject({ bottles: 2 });
  expect(await waitsFor(late, USERNAME)).toMatchObject({ [TODAY]: { bottles: 2 } });
  await expect.poll(() => stored(late, "orangery.owner")).toBe(NEIGHBOUR);
  await expect(count(neighbour)).toHaveText("2 of 4 bottles, 1 l");
});

test("a page whose browser has no room for a name keeps its count too", async ({ page, context }) => {
  await context.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "orangery.owner" || key === "orangery.today") throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
  await neighbourTakesOver(context);

  const session = await holdSession(page);
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(session.asked).toBe(1);
  await expect(count(page)).toHaveText("1 of 4 bottles, 0.5 l");
  await box(page, "Bottle 2 of 4, not drunk yet").click();
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  await box(page, "Bottle 3 of 4, not drunk yet").click();
  await expect(count(page)).toHaveText("3 of 4 bottles, 1.5 l");

  await session.release();
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  expect(await onTheServer(page)).toMatchObject({ bottles: 2 });
  expect(await waitsFor(page, USERNAME)).toMatchObject({ [TODAY]: { bottles: 3 } });
});

test("Plants reads nothing of somebody else's", async ({ page, context }) => {
  const mine = await onTheServer(page);
  const coins = (of: { coins: number }) => page.getByText(`${of.coins} coins`, { exact: true });
  await page.getByRole("link", { name: /coins$/ }).click();
  await expect(coins(mine)).toBeVisible();
  const session = await holdSession(page);
  const read: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/plants")) read.push(request.method());
  });

  await giveSession(page, NEIGHBOUR);
  const neighbour = await context.newPage();
  await neighbour.goto("./");
  await expect.poll(session.asked).toBe(1);
  const theirs = await onTheServer(neighbour);
  expect(theirs.coins).not.toBe(mine.coins);
  await expect(coins(mine)).toBeVisible();
  expect(read).toEqual([]);

  await session.release();
  await expect(coins(theirs)).toBeVisible();
});

test("nothing is bought or put on the sill for somebody else", async ({ page }) => {
  await page.getByRole("link", { name: /coins$/ }).click();
  await layHistory(page, {
    firstDay: "2027-02-01",
    days: Array.from({ length: 10 }, (_, index) => ({
      day: `2027-03-${String(index + 10)}`,
      bottles: 4,
    })),
  });
  await page.reload();
  const shop = page.getByRole("region", { name: "The seed shop" });
  const buy = shop.getByRole("button", { name: "Buy the fern for 25 coins" });
  await expect(buy).toBeVisible();

  await giveSession(page, NEIGHBOUR);
  await layHistory(page, {
    firstDay: "2027-02-01",
    days: Array.from({ length: 12 }, (_, index) => ({
      day: `2027-03-${String(index + 10)}`,
      bottles: 4,
    })),
  });
  const before = await onTheServer(page);
  expect(before.coins).toBeGreaterThan(25);
  await buy.click();
  await shop.getByRole("button", { name: "Buy the fern", exact: true }).click();

  await expect(page.getByText(`${before.coins} coins`, { exact: true })).toBeVisible();
  expect(await onTheServer(page)).toEqual(before);
  await expect(page.getByText(/wasn't bought|didn't hear back/)).toHaveCount(0);
});

test("signing out on a page left behind goes to whoever is signed in, and ends nothing of theirs", async ({
  page,
  context,
}) => {
  await subscribeBrowser(page);
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByText(USERNAME, { exact: true })).toBeVisible();

  // The neighbour signs in and has the reminder in this browser. The page has asked who it is and hasn't heard.
  const session = await holdSession(page);
  await giveSession(page, NEIGHBOUR);
  const device = new URL("/orangery-api/api/push/subscriptions", page.url()).href;
  const keys = { p256dh: `B${"Q".repeat(86)}`, auth: "browser-test-auth-0000" };
  await page.request.put(device, { data: { endpoint: DEVICE, expirationTime: null, keys } });
  expect(await devicesOnTheServer(page)).toEqual([DEVICE]);
  const neighbour = await context.newPage();
  await neighbour.goto("./");
  await expect(count(neighbour)).toHaveText("2 of 4 bottles, 1 l");
  await expect.poll(session.asked).toBe(1);

  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/orangery-api/")) asked.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await session.release();

  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  await expect(page).toHaveURL(/\/orangery\/$/);
  expect(asked.filter((request) => /logout|DELETE/.test(request))).toEqual([]);
  expect(await devicesOnTheServer(page)).toEqual([DEVICE]);
  expect(await stored(page, SUBSCRIBED)).toBe(true);
  expect(await stored(page, "orangery.owner")).toBe(NEIGHBOUR);
  await neighbour.reload();
  await expect(count(neighbour)).toHaveText("2 of 4 bottles, 1 l");
  await page.request.delete(device, { data: { endpoint: DEVICE } });
});

test("a tab on the sign-in page opens for whoever signs in in another tab, also when its own answer came late", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto("account");
  const loaded = other.waitForEvent("load");
  await other.getByRole("button", { name: "Sign out" }).click();
  await loaded;
  await expect(page.getByLabel("Username")).toBeVisible();
  await page.getByLabel("Username").fill("some");

  // This tab's question gets the answer that nobody is signed in, which takes until the neighbour is.
  const late = await context.newPage();
  await late.addInitScript(() => {
    const times: { named?: number; opened?: number } = {};
    Object.assign(window, { times });
    window.addEventListener("storage", ({ key, newValue }) => {
      if (key === "orangery.owner" && newValue !== null) times.named = performance.now();
    });
    new MutationObserver(() => {
      if (/\d of 4 bottles/.test(document.body.textContent ?? "")) times.opened ??= performance.now();
    }).observe(document, { childList: true, subtree: true });
  });
  const session = await holdSession(late);
  await late.goto("./");
  await expect.poll(session.asked).toBeGreaterThan(0);

  await signIn(other, NEIGHBOUR);
  await expect(count(page)).toHaveText("2 of 4 bottles, 1 l");
  await session.release();
  await expect(count(late)).toHaveText("2 of 4 bottles, 1 l");
  const { named = NaN, opened = NaN } = await late.evaluate(
    () => (window as unknown as { times: { named?: number; opened?: number } }).times,
  );
  expect(opened - named).toBeLessThan(1000);
  await expect.poll(() => stored(late, "orangery.owner")).toBe(NEIGHBOUR);
  await expect(count(other)).toHaveText("2 of 4 bottles, 1 l");
});
