import { expect, test, type Page, type Worker } from "@playwright/test";
import {
  clearHistory,
  giveSession,
  layHistory,
  NEIGHBOUR,
  resetServerClock,
  setServerClock,
  signIn,
  USERNAME,
} from "./scratch";

/**
 * The evening reminder in desktop Chromium. Playwright's headless shell answers every notification permission
 * with "denied", so this walk runs the full Chromium in its new headless mode. Even that has no push service it
 * can reach here, so the page gets a stand-in subscription with real-shaped keys, the test API keeps what it would
 * send, and the test hands each push to the page's real service worker through the DevTools protocol, as a push
 * service would.
 */
test.use({ channel: "chromium", viewport: { width: 1280, height: 800 }, permissions: ["notifications"] });

interface SentPush {
  endpoint: string;
  payload: { title: string; body: string; url: string; tag: string };
  ttlSeconds: number;
}

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/browser-test-device";

/** Stands in for the browser's push subscription; it keeps the server's key so the card can compare it. */
async function fakePushManager(page: Page): Promise<void> {
  await page.addInitScript((endpoint) => {
    const STORE = "browser-test-push-subscription";
    const p256dh = `B${"Q".repeat(86)}`;
    const auth = "browser-test-auth-0000";
    const fake = (key: number[]) => ({
      endpoint,
      expirationTime: null,
      options: { userVisibleOnly: true, applicationServerKey: new Uint8Array(key).buffer },
      getKey: () => null,
      toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh, auth } }),
      unsubscribe: async () => {
        localStorage.removeItem(STORE);
        return true;
      },
    });
    PushManager.prototype.subscribe = async function subscribe(options?: PushSubscriptionOptionsInit) {
      const source = options?.applicationServerKey;
      const key =
        source instanceof ArrayBuffer ? new Uint8Array(source) : new Uint8Array((source as ArrayBufferView).buffer);
      localStorage.setItem(STORE, JSON.stringify([...key]));
      return fake([...key]);
    };
    PushManager.prototype.getSubscription = async function getSubscription() {
      const kept = localStorage.getItem(STORE);
      return kept === null ? null : fake(JSON.parse(kept) as number[]);
    };
  }, ENDPOINT);
}

async function sentPushes(page: Page): Promise<SentPush[]> {
  const response = await page.request.get(new URL("/orangery-api/testing/pushes", page.url()).href);
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { pushes: SentPush[] }).pushes;
}

function onlyOne(pushes: SentPush[]): SentPush {
  expect(pushes).toHaveLength(1);
  const [push] = pushes;
  if (push === undefined) throw new Error("No push was sent.");
  return push;
}

async function forgetPushes(page: Page): Promise<void> {
  const response = await page.request.delete(new URL("/orangery-api/testing/pushes", page.url()).href);
  expect(response.status()).toBe(204);
}

function workerOf(page: Page): Worker {
  const [worker] = page.context().serviceWorkers();
  if (worker === undefined) throw new Error("No service worker is running.");
  return worker;
}

interface ShowingWorker {
  registration: ServiceWorkerRegistration;
  /** Settles once the worker has shown the next notification. */
  hasShown: Promise<void>;
}

/**
 * Hands a push to the page's service worker, as the push service would, and waits until the worker has shown it.
 * Chromium now and then drops a notification when `getNotifications()` is asked while it is still being shown.
 */
async function deliver(page: Page, payload: SentPush["payload"]): Promise<void> {
  const worker = workerOf(page);
  await worker.evaluate(() => {
    const scope = self as unknown as ShowingWorker;
    const { registration } = scope;
    const show = registration.showNotification;
    scope.hasShown = new Promise((resolve, reject) => {
      registration.showNotification = (...notification) => {
        registration.showNotification = show;
        const showing = show.apply(registration, notification);
        showing.then(resolve, reject);
        return showing;
      };
    });
  });

  const cdp = await page.context().newCDPSession(page);
  const scope = new URL(".", page.url()).href.replace(/[^/]*$/, "");
  const registered = new Promise<string>((resolve) => {
    cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
      const ours = registrations.find((registration) => registration.scopeURL.endsWith("/orangery/"));
      if (ours) resolve(ours.registrationId);
    });
  });
  await cdp.send("ServiceWorker.enable");
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin: new URL(scope).origin,
    registrationId: await registered,
    data: JSON.stringify(payload),
  });
  await cdp.detach();
  await worker.evaluate(() => (self as unknown as ShowingWorker).hasShown);
}

/** The notifications the service worker is showing. */
function shown(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const notifications = await registration.getNotifications();
    return notifications.map(({ title, body, tag, data }) => ({ title, body, tag, data: data as unknown }));
  });
}

/**
 * Runs the worker's own notificationclick handler for the notification shown with `tag`. Only a person's tap is a
 * trusted event, so the browser lets the handler move the open window but not focus it.
 */
async function tap(page: Page, tag: string): Promise<void> {
  await workerOf(page).evaluate(async (wanted) => {
    type Click = new (type: string, init: { notification: Notification }) => Event;
    const scope = self as unknown as { registration: ServiceWorkerRegistration; NotificationEvent: Click };
    const [notification] = await scope.registration.getNotifications({ tag: wanted });
    if (notification === undefined) throw new Error(`No notification with the tag ${wanted}.`);
    self.dispatchEvent(new scope.NotificationEvent("notificationclick", { notification }));
  }, tag);
}

/** Stops the worker's clock at an instant: `setServerClock` moves only the API's, and a page's clock isn't the worker's. */
async function setWorkerClock(page: Page, instant: string): Promise<void> {
  await workerOf(page).evaluate((at) => {
    Date.now = () => at;
  }, Date.parse(instant));
}

/** Asks the API from the page, as the page does, and gives its status and answer. */
function askServer(page: Page, method: string, path: string, body?: unknown) {
  return page.evaluate(
    async (request) => {
      const response = await fetch(`/orangery-api${request.path}`, {
        method: request.method,
        headers: request.body === undefined ? {} : { "content-type": "application/json" },
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
      });
      const text = await response.text();
      return { status: response.status, answer: text === "" ? null : (JSON.parse(text) as unknown) };
    },
    { method, path, body },
  );
}

async function turnOn(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Account" }).click();
  await reminderSwitch(page).click();
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true");
}

const reminderSwitch = (page: Page) => page.getByRole("switch", { name: "Remind me at 20:00" });

test.beforeEach(async ({ page }) => {
  await fakePushManager(page);
  await signIn(page);
  await setServerClock(page, "2027-09-15T10:00:00+03:00");
  await layHistory(page, { firstDay: "2027-09-01", days: [] });
  await forgetPushes(page);
});

test.afterEach(async ({ page }) => {
  await clearHistory(page);
  await resetServerClock(page);
  await forgetPushes(page);
});

test("the reminder turns on, its test shows, and a tap opens Today; at 20:00 a short day gets one push", async ({
  page,
}, testInfo) => {
  await page.getByRole("link", { name: "Account" }).click();
  const card = page.getByRole("region", { name: "Evening reminder" });
  await expect(card.getByText("Off for this device.")).toBeVisible();
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false");

  await reminderSwitch(page).click();
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expect(card.getByText(/^On for this device\./)).toBeVisible();

  await card.getByRole("button", { name: "Send a test" }).click();
  await expect(card.getByRole("status")).toHaveText("Sent. It should show in a moment.");
  const testPush = onlyOne(await sentPushes(page));
  expect(testPush).toMatchObject({
    endpoint: ENDPOINT,
    payload: { title: "The evening reminder is on", url: "/orangery/", tag: "orangery-test" },
  });
  await page.screenshot({ path: testInfo.outputPath("reminder-desktop.png") });

  await setWorkerClock(page, "2027-09-15T10:00:00+03:00");
  await deliver(page, testPush.payload);
  await expect.poll(() => shown(page)).toContainEqual(expect.objectContaining({ title: "The evening reminder is on" }));

  await tap(page, "orangery-test");
  await expect(page).toHaveURL(/\/orangery\/$/);
  await expect(page.getByRole("button", { name: "Bottle 1 of 4, not drunk yet" })).toBeVisible();

  // The evening: two bottles today, and the real tick, twice a second, on the API's clock.
  await forgetPushes(page);
  await layHistory(page, { firstDay: "2027-09-01", days: [{ day: "2027-09-15", bottles: 2 }] });
  await setServerClock(page, "2027-09-15T19:59:00+03:00");
  await page.waitForTimeout(1500);
  expect(await sentPushes(page)).toEqual([]);

  await setServerClock(page, "2027-09-15T20:00:00+03:00");
  await expect.poll(async () => (await sentPushes(page)).length).toBe(1);
  await page.waitForTimeout(1500);
  const reminder = onlyOne(await sentPushes(page));
  expect(reminder.payload).toEqual({
    title: "2 bottles left today",
    body: "A litre to go before midnight.",
    url: "/orangery/",
    tag: "orangery-reminder",
  });
  expect(reminder.ttlSeconds).toBeGreaterThan(4 * 3600 - 60);
  expect(reminder.ttlSeconds).toBeLessThanOrEqual(4 * 3600);

  await setWorkerClock(page, "2027-09-15T20:00:00+03:00");
  await deliver(page, reminder.payload);
  await expect.poll(() => shown(page)).toContainEqual(expect.objectContaining({ title: "2 bottles left today" }));

  // Off again: the server forgets this device.
  await page.getByRole("link", { name: "Account" }).click();
  await reminderSwitch(page).click();
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(card.getByRole("button", { name: "Send a test" })).toHaveCount(0);
});

test("the reminder of 20:00 is gone once two taps fill the day", async ({ page }) => {
  // Each evening is claimed once, so every test here has a day of its own.
  await setServerClock(page, "2027-09-16T10:00:00+03:00");
  await turnOn(page);
  await layHistory(page, { firstDay: "2027-09-01", days: [{ day: "2027-09-16", bottles: 2 }] });
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByText(/^2 of 4 bottles/)).toBeVisible();

  await setServerClock(page, "2027-09-16T20:00:00+03:00");
  await expect.poll(async () => (await sentPushes(page)).length).toBe(1);
  await setWorkerClock(page, "2027-09-16T20:00:00+03:00");
  await deliver(page, onlyOne(await sentPushes(page)).payload);
  await expect.poll(() => shown(page)).toHaveLength(1);

  // The page opens anew with the day still short, and leaves the reminder where it is.
  await page.reload();
  await page.getByRole("button", { name: "Bottle 3 of 4, not drunk yet" }).click();
  await expect(page.getByText(/^3 of 4 bottles/)).toBeVisible();
  expect(await shown(page)).toEqual([
    expect.objectContaining({
      tag: "orangery-reminder",
      data: { url: new URL("/orangery/", page.url()).href, at: Date.parse("2027-09-16T20:00:00+03:00") },
    }),
  ]);

  await page.getByRole("button", { name: "Bottle 4 of 4, not drunk yet" }).click();
  await expect.poll(() => shown(page)).toEqual([]);
});

test("a device the server has forgotten gets the next reminder once Orangery was opened", async ({ page }) => {
  await setServerClock(page, "2027-09-17T10:00:00+03:00");
  await turnOn(page);
  const forgotten = await askServer(page, "DELETE", "/api/push/subscriptions", { endpoint: ENDPOINT });
  expect(forgotten.status).toBeLessThan(300);
  expect(await askServer(page, "POST", "/api/push/test")).toEqual({ status: 200, answer: { sent: 0 } });

  await page.goto("./");
  await expect(page.getByRole("button", { name: "Bottle 1 of 4, not drunk yet" })).toBeVisible();
  await setServerClock(page, "2027-09-17T20:00:00+03:00");
  await expect.poll(async () => (await sentPushes(page)).length).toBe(1);
  expect(onlyOne(await sentPushes(page))).toMatchObject({
    endpoint: ENDPOINT,
    payload: { title: "4 bottles left today", tag: "orangery-reminder" },
  });
});

test.describe("with somebody else signed in after a session that ended by itself", () => {
  test.afterEach(async ({ page }) => {
    await giveSession(page, NEIGHBOUR);
    await clearHistory(page);
    await giveSession(page, USERNAME);
    await page.request.delete(new URL("/orangery-api/api/push/subscriptions", page.url()).href, {
      data: { endpoint: ENDPOINT },
    });
  });

  test("the reminder is off for them, and at 20:00 they get none", async ({ page }, testInfo) => {
    const inTheBrowser = (key: string) => page.evaluate((name) => localStorage.getItem(name), key);
    await setServerClock(page, "2027-09-18T10:00:00+03:00");
    await turnOn(page);
    expect(await inTheBrowser("orangery.reminder")).toBe(JSON.stringify(USERNAME));
    await layHistory(page, { firstDay: "2027-09-01", days: [{ day: "2027-09-18", bottles: 1 }] });

    // The neighbour has the browser's session from here on, and nobody has signed out. Their day is short too.
    await giveSession(page, NEIGHBOUR);
    await layHistory(page, { firstDay: "2027-09-01", days: [] });
    const saved: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "PUT" && request.url().endsWith("/api/push/subscriptions")) saved.push(request.url());
    });
    await page.goto("./");
    await expect(page.getByText(/^0 of 4 bottles/)).toBeVisible();
    await page.getByRole("link", { name: "Account" }).click();
    const card = page.getByRole("region", { name: "Evening reminder" });
    await expect(card.getByText("Off for this device.")).toBeVisible();
    await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false");
    await page.screenshot({ path: testInfo.outputPath("reminder-somebody-else.png") });
    expect(await inTheBrowser("orangery.reminder")).toBeNull();
    expect(await inTheBrowser("browser-test-push-subscription")).toBeNull();
    expect(saved).toEqual([]);
    expect(await askServer(page, "POST", "/api/push/test")).toEqual({ status: 200, answer: { sent: 0 } });

    // The one push is for the gardener's three bottles, to an address that the browser has given up: a push service
    // answers that it is gone. The neighbour's would say four.
    await setServerClock(page, "2027-09-18T20:00:00+03:00");
    await expect.poll(async () => (await sentPushes(page)).length).toBe(1);
    await page.waitForTimeout(1500);
    expect(onlyOne(await sentPushes(page)).payload.title).toBe("3 bottles left today");
    expect(saved).toEqual([]);
  });
});
