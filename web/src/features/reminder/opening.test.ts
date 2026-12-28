// @vitest-environment jsdom
import "../../testing/dom";
import { dayOf } from "@orangery/shared";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { todayAnswer } from "../../testing/today";

/** Eight in the evening of Wednesday 10 March in Bucharest, when the reminder comes, and half an hour later. */
const EIGHT = Date.parse("2027-03-10T18:00:00Z");
const HALF_PAST = EIGHT + 30 * 60_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const REMINDER = "orangery-reminder";
const ENDPOINT = "https://push.example/this-phone";

/** The server: how it answers about the session, what was drunk on each day, and what it was asked. */
let server: {
  up: boolean;
  pushFails: boolean;
  bottles: Map<string, number>;
  asked: string[];
  saved: unknown[];
  /** The name on each request that saved a device. */
  savedFor: (string | null)[];
  /** Whose the session is. */
  user: string;
  /** What an answer with the key waits for, or null. */
  beforeKey: Promise<void> | null;
};
/** The browser: the tags among its notifications, with what the worker stored in each. */
let notifications: Map<string, unknown>;

function answer(method: string, path: string, body: unknown): Response {
  const today = dayOf(Date.now());
  const readToday = () => todayAnswer(today, "2027-03-01", (day) => server.bottles.get(day) ?? 0);
  if (path === "/auth/session") {
    return Response.json({
      user: { id: server.user, username: server.user, role: "admin", hasPassword: true },
      session: { origin: "local", expiresAt: EIGHT + 30 * DAY },
      ward: { enabled: false, linked: false },
    });
  }
  if (path.startsWith("/api/push/") && server.pushFails) return new Response("", { status: 500 });
  if (path === "/api/push/key") return Response.json({ publicKey: "AQID" });
  if (path === "/api/push/subscriptions" && method === "PUT") {
    server.saved.push(body);
    return new Response(null, { status: 204 });
  }
  if (path.startsWith("/api/days/")) {
    server.bottles.set(path.slice("/api/days/".length), (body as { bottles: number }).bottles);
    return Response.json({ today: readToday(), cheer: null });
  }
  return Response.json(readToday());
}

/** A browser that can take a push. `subscribed` is whether the reminder was turned on in it, and not off again. */
function browser({
  permission = "granted",
  subscribed = true,
}: { permission?: NotificationPermission; subscribed?: boolean } = {}) {
  const subscribe = vi.fn(async () => subscription);
  const subscription = {
    endpoint: ENDPOINT,
    // The bytes of the server's key, "AQID".
    options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: "p", auth: "a" } }),
  };
  const registration = {
    scope: new URL("/", location.href).href,
    pushManager: { getSubscription: async () => (subscribed ? subscription : null), subscribe },
    getNotifications: async ({ tag: wanted }: { tag?: string } = {}) =>
      [...notifications]
        .filter(([tag]) => wanted === undefined || tag === wanted)
        .map(([tag, data]) => ({ tag, data, close: () => void notifications.delete(tag) })),
  };
  vi.stubGlobal("Notification", { permission });
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      getRegistration: async () => registration,
      ready: Promise.resolve(registration),
      addEventListener: () => undefined,
    },
  });
  return { subscribe };
}

// The first import compiles the whole page, which can take longer than a test may.
beforeAll(() => import("../../App"), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: HALF_PAST });
  server = {
    up: true,
    pushFails: false,
    bottles: new Map(),
    asked: [],
    saved: [],
    savedFor: [],
    user: "ana",
    beforeKey: null,
  };
  notifications = new Map();
  vi.stubGlobal("fetch", async (url: string, { method = "GET", body, headers }: RequestInit) => {
    const path = url.replace("/orangery-api", "");
    server.asked.push(`${method} ${path}`);
    if (!server.up) throw new TypeError("offline");
    if (path === "/api/push/key") await server.beforeKey;
    if (path === "/api/push/subscriptions") server.savedFor.push(new Headers(headers).get("x-orangery-owner"));
    return answer(method, path, typeof body === "string" ? JSON.parse(body) : undefined);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "serviceWorker");
  localStorage.clear();
});

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Opens Orangery as a new page would: the session client starts from nothing. */
async function open(): Promise<void> {
  cleanup();
  vi.resetModules();
  const { App } = await import("../../App");
  render(createElement(App));
  await pass(0);
}

async function turn(visibility: DocumentVisibilityState): Promise<void> {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await pass(0);
}

const shows = (count: number) => expect(screen.getByText(new RegExp(`^${count} of 4 bottles`))).toBeDefined();
const tapNextBox = async () => {
  fireEvent.click(screen.getAllByRole("button", { name: /not drunk yet$/ })[0] as HTMLElement);
  await pass(0);
};

describe("the reminder among the notifications", () => {
  beforeEach(() => {
    browser();
    server.bottles.set("2027-03-10", 2);
  });

  it.each([
    ["with the server there", true],
    ["without a network", false],
  ])("stays at three bottles and goes at the fourth, tapped %s", async (_, up) => {
    notifications.set(REMINDER, { url: "/", at: EIGHT });
    await open();
    await tapNextBox();
    shows(3);
    expect([...notifications.keys()]).toEqual([REMINDER]);

    server.up = up;
    await tapNextBox();
    shows(4);
    expect(notifications.size).toBe(0);
  });

  it("goes from an open page within a minute of the day being filled on another device", async () => {
    notifications.set(REMINDER, { url: "/", at: EIGHT });
    await open();
    server.bottles.set("2027-03-10", 4);
    expect(notifications.size).toBe(1);
    await pass(MINUTE);
    expect(notifications.size).toBe(0);
  });

  it.each([
    ["without a network", false],
    ["with the server there", true],
  ])("goes within a minute when it comes to a day filled %s", async (_, up) => {
    await open();
    server.up = up;
    await tapNextBox();
    await tapNextBox();
    shows(4);
    notifications.set(REMINDER, { url: "/", at: Date.now() });
    await pass(MINUTE);
    expect(notifications.size).toBe(0);
  });

  it("goes when a page with a full day that was hidden is shown", async () => {
    await open();
    await tapNextBox();
    await tapNextBox();
    await turn("hidden");
    notifications.set(REMINDER, { url: "/", at: Date.now() });
    await pass(10 * MINUTE);
    expect(notifications.size).toBe(1);
    await turn("visible");
    expect(notifications.size).toBe(0);
  });

  it("is still there ten minutes after it came to a day with three bottles", async () => {
    await open();
    await tapNextBox();
    shows(3);
    notifications.set(REMINDER, { url: "/", at: Date.now() });
    await pass(10 * MINUTE);
    expect([...notifications.keys()]).toEqual([REMINDER]);
  });

  /** Counts how often the page looks: Chromium can drop a reminder that is being shown when it is asked for its list. */
  async function countLooks() {
    const registration = (await navigator.serviceWorker.getRegistration()) as ServiceWorkerRegistration;
    return vi.spyOn(registration, "getNotifications");
  }

  /** Ten minutes, one at a time: `pass` draws the page once however long it takes. */
  async function tenMinutes(): Promise<void> {
    for (let minute = 0; minute < 10; minute += 1) await pass(MINUTE);
  }

  it("is looked for once in ten minutes on a day with three bottles", async () => {
    server.bottles.set("2027-03-10", 3);
    const looks = await countLooks();
    await open();
    shows(3);
    await tenMinutes();
    expect(server.asked.filter((request) => request === "GET /api/today")).toHaveLength(11);
    expect(looks).toHaveBeenCalledTimes(1);
  });

  it("isn't looked for by a tap that leaves the day short, nor by one that takes the fourth bottle back", async () => {
    const looks = await countLooks();
    await open();
    await tapNextBox();
    shows(3);
    expect(looks).toHaveBeenCalledTimes(1);

    await tapNextBox();
    shows(4);
    const whenFull = looks.mock.calls.length;
    expect(whenFull).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole("button", { name: "Bottle 4 of 4, drunk" }));
    await tenMinutes();
    shows(3);
    expect(looks).toHaveBeenCalledTimes(whenFull);
  });

  it("goes the next morning, with nothing drunk yet", async () => {
    notifications.set(REMINDER, { url: "/", at: EIGHT - DAY });
    server.bottles.set("2027-03-10", 0);
    await open();
    shows(0);
    expect(notifications.size).toBe(0);
  });

  it("goes at midnight from a page left open", async () => {
    notifications.set(REMINDER, { url: "/", at: EIGHT });
    await open();
    await pass(3 * HOUR);
    expect(notifications.size).toBe(1);
    await pass(HOUR);
    expect(screen.getByText("Thursday 11 March")).toBeDefined();
    expect(notifications.size).toBe(0);
  });

  it("goes only on a full day when the worker didn't write down when it came", async () => {
    notifications.set(REMINDER, { url: "/" });
    await open();
    await tapNextBox();
    shows(3);
    expect(notifications.size).toBe(1);
    await tapNextBox();
    expect(notifications.size).toBe(0);
  });

  it("goes alone: the test push stays, however old it is", async () => {
    notifications.set("orangery-test", { url: "/", at: EIGHT - DAY });
    notifications.set(REMINDER, { url: "/", at: EIGHT });
    server.bottles.set("2027-03-10", 4);
    await open();
    shows(4);
    expect([...notifications.keys()]).toEqual(["orangery-test"]);
  });
});

describe("this browser's place on the server's list", () => {
  const saved = { endpoint: ENDPOINT, expirationTime: null, keys: { p256dh: "p", auth: "a" } };
  const pushRequests = () => server.asked.filter((request) => request.includes("/api/push/"));

  it("is saved again when the page opens, and when it comes back to the front", async () => {
    browser();
    await open();
    expect(server.saved).toEqual([saved]);
    await turn("hidden");
    expect(server.saved).toHaveLength(1);
    await turn("visible");
    expect(server.saved).toEqual([saved, saved]);
  });

  it("waits until the server has said who is signed in", async () => {
    browser();
    await open();
    server = { ...server, up: false, asked: [], saved: [] };
    await open();
    shows(0);
    await turn("visible");
    expect(pushRequests()).toEqual([]);
    server.up = true;
    await pass(MINUTE);
    expect(server.saved).toEqual([saved]);
  });

  it("is saved for the person whose page asked, though the page is somebody else's by then", async () => {
    browser();
    let keyComes = () => {};
    server.beforeKey = new Promise((resolve) => (keyComes = resolve));
    await open();
    expect(server.saved).toEqual([]);

    // Bogdan has signed in in another tab. His page asks for itself, and is answered first.
    server.beforeKey = null;
    server.user = "bogdan";
    localStorage.setItem("orangery.owner", JSON.stringify("bogdan"));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
    await pass(0);
    expect(server.savedFor).toEqual(["bogdan"]);
    keyComes();
    await pass(0);
    expect(server.savedFor).toEqual(["bogdan", "ana"]);
  });

  it("isn't asked about in a browser that never allowed the reminder", async () => {
    browser({ permission: "default" });
    await open();
    await turn("visible");
    expect(pushRequests()).toEqual([]);
  });

  it("stays empty where the reminder was turned off", async () => {
    const { subscribe } = browser({ subscribed: false });
    await open();
    await turn("visible");
    expect(server.saved).toEqual([]);
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("says nothing when the server fails, and tries again the next time", async () => {
    browser();
    server.pushFails = true;
    await open();
    await pass(10_000);
    expect(pushRequests()).toEqual(["GET /api/push/key"]);
    shows(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen
        .getAllByRole("status")
        .map((status) => status.textContent)
        .join(""),
    ).not.toMatch(/remind/i);
    server.pushFails = false;
    await turn("visible");
    expect(server.saved).toEqual([saved]);
  });
});
