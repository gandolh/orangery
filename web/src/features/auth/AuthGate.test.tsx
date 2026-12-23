// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { plantsAnswer } from "../../testing/plants";
import { todayAnswer } from "../../testing/today";

const TODAY = "2027-03-10";
/** Nine in the morning in Bucharest. */
const NINE = Date.parse("2027-03-10T07:00:00Z");
const HOUR = 3_600_000;
const WAITS = "Saved on this device, waiting to sync.";
const UNREACHABLE = "Orangery can't be reached. Check your connection and try again.";

type Answer = (init: RequestInit) => Response | Promise<Response>;

/** A server that takes the request and never answers. */
const silence: Answer = ({ signal }) =>
  new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason as Error)));

const noNetwork: Answer = () => {
  throw new TypeError("offline");
};
const status = (code: number): Answer => {
  return () => new Response("<html>An answer from in front of the server</html>", { status: code });
};
const signedIn = (username: string): Answer => {
  return () =>
    Response.json({
      user: { id: username, username, role: "admin", hasPassword: true },
      session: { origin: "local", expiresAt: NINE + 24 * HOUR },
      ward: { enabled: false, linked: false },
    });
};
const signedOut: Answer = () => Response.json({ user: null, session: null, ward: { enabled: false, linked: false } });
const bottles = (count: number): Answer => {
  return () => Response.json(todayAnswer(TODAY, "2027-03-01", (day) => (day === TODAY ? count : 4)));
};

/** What the server answers to each request, and the requests it was sent. */
let server: { session: Answer; today: Answer; write: Answer; asked: string[] };

// The first import compiles the whole page, which can take longer than a test may.
beforeAll(() => import("../../App"), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: NINE });
  server = { session: noNetwork, today: noNetwork, write: noNetwork, asked: [] };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const { method = "GET" } = init;
    server.asked.push(`${method} ${url.replace("/orangery-api", "")}`);
    if (url.endsWith("/auth/session")) return server.session(init);
    return method === "PUT" ? server.write(init) : server.today(init);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

/** Lets the time pass, and with it every answer that is ready. */
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Opens Orangery as a new page would: the session client starts from nothing. */
async function open(): Promise<void> {
  cleanup();
  vi.resetModules();
  const { App } = await import("../../App");
  render(<App />);
  await pass(0);
}

/** An earlier visit of Ana's, with the server there and `count` bottles drunk; then the page is closed. */
async function visitedWith(count: number): Promise<void> {
  Object.assign(server, { session: signedIn("ana"), today: bottles(count) });
  await open();
  expect(screen.getByText(new RegExp(`^${count} of 4 bottles`))).toBeDefined();
  cleanup();
  Object.assign(server, { session: noNetwork, today: noNetwork, write: noNetwork, asked: [] });
}

const shows = (count: number) => expect(screen.getByText(new RegExp(`^${count} of 4 bottles`))).toBeDefined();
const tapNextBox = async () => {
  fireEvent.click(screen.getAllByRole("button", { name: /not drunk yet$/ })[0] as HTMLElement);
  await pass(0);
};
const waiting = (username: string): unknown => JSON.parse(localStorage.getItem(`orangery.pending.${username}`) ?? "{}");
const remembers = () => Object.keys(localStorage).filter((key) => !key.startsWith("orangery.pending."));

/** Hides the page or shows it again, as another app on the phone does. */
async function turn(visibility: DocumentVisibilityState): Promise<void> {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await pass(0);
}

describe("opened while the session can't be checked", () => {
  it.each([
    ["there is no network", noNetwork],
    ["the server answers 502", status(502)],
  ])("shows the remembered boxes with the counts that wait when %s, and asks for nothing else", async (_, trouble) => {
    await visitedWith(2);
    Object.assign(server, { session: trouble, today: trouble, write: trouble });
    await open();
    shows(2);
    expect(screen.queryByText(WAITS)).toBeNull();

    await tapNextBox();
    shows(3);
    expect(screen.getByText(WAITS)).toBeDefined();
    await open();
    shows(3);
    expect(screen.getByText(WAITS)).toBeDefined();
    expect(new Set(server.asked)).toEqual(new Set(["GET /auth/session"]));
  });

  it.each([
    ["a 401", status(401)],
    ["an answer that nobody is signed in", signedOut],
  ])("opens the sign-in page on %s and leaves nothing remembered but the counts that wait", async (_, answer) => {
    await visitedWith(2);
    await open();
    await tapNextBox();
    server.session = answer;
    await open();
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(remembers()).toEqual([]);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });

    server.session = noNetwork;
    await open();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it("shows nothing remembered after a 401 for the boxes, though the session can't be checked after it", async () => {
    await visitedWith(2);
    const once = () => {
      server.session = noNetwork;
      return signedIn("ana")({});
    };
    Object.assign(server, { session: once, today: status(401) });
    await open();
    expect(server.asked).toEqual(["GET /auth/session", "GET /api/today", "GET /auth/session"]);
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
    expect(remembers()).toEqual([]);
  });

  it("shows four empty boxes for today when the remembered answer is from yesterday", async () => {
    await visitedWith(4);
    vi.setSystemTime(NINE + 24 * HOUR);
    await open();
    shows(0);
    expect(screen.getByText("Thursday 11 March")).toBeDefined();
    expect(screen.getByText("2 full days in a row")).toBeDefined();
  });

  it.each([
    ["cut off", (entry: string) => entry.slice(0, -10)],
    ["from a version without the garden", (entry: string) => entry.replace('"garden"', '"plant"')],
    ["without the day it was asked for", (entry: string) => entry.replace('"askedOn"', '"asked"')],
  ])("ignores an answer that is %s", async (_, broken) => {
    await visitedWith(2);
    localStorage.setItem("orangery.today", broken(localStorage.getItem("orangery.today") ?? ""));
    await open();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it("doesn't take a refusal for a server in trouble", async () => {
    await visitedWith(2);
    server.session = status(403);
    await open();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it("has no boxes and no name for the Account page to show", async () => {
    await visitedWith(2);
    window.history.replaceState(null, "", "/account");
    await open();
    expect(screen.getByText(UNREACHABLE)).toBeDefined();
    expect(screen.queryByText("ana")).toBeNull();
    server.session = signedIn("ana");
    await pass(30_000);
    expect(screen.getByText("ana")).toBeDefined();
  });
});

describe("a request the server never answers", () => {
  it.each([
    ["no answer", silence],
    ["an answer that isn't JSON", () => new Response("<html>Sign in to the Wi-Fi</html>")],
    ["an answer that stops halfway", () => new Response('{"user":{"id":')],
  ])("ends the check of the session on %s", async (_, answer) => {
    server.session = answer;
    await open();
    await pass(15_000);
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it("opens the remembered boxes when the check runs out of time", async () => {
    await visitedWith(2);
    server.session = silence;
    await open();
    await pass(14_999);
    expect(screen.queryByText(/of 4 bottles/)).toBeNull();
    await pass(1);
    shows(2);
  });

  it("says that a count waits, and sends it again", async () => {
    Object.assign(server, { session: signedIn("ana"), today: bottles(2), write: silence });
    await open();
    await tapNextBox();
    server.asked = [];
    await pass(14_999);
    expect(screen.queryByText(WAITS)).toBeNull();
    await pass(1);
    expect(screen.getByText(WAITS)).toBeDefined();
    server.write = () => Response.json({ today: todayAnswer(TODAY, "2027-03-01", () => 3), cheer: null });
    await pass(30_000);
    expect(server.asked).toContain(`PUT /api/days/${TODAY}`);
    expect(waiting("ana")).toEqual({});
  });
});

describe("the session is checked again", () => {
  const checks = () => server.asked.filter((request) => request === "GET /auth/session").length;

  it.each([
    ["the remembered page", () => visitedWith(2)],
    ["the page with nothing to show", async () => undefined],
  ])("by %s: every 30 seconds on the screen, never while hidden, on online and when shown", async (_, before) => {
    await before();
    await open();
    server.asked = [];
    await pass(90_000);
    expect(checks()).toBe(3);

    await turn("hidden");
    await pass(HOUR);
    expect(checks()).toBe(3);
    await turn("visible");
    expect(checks()).toBe(4);
    await pass(30_000);
    expect(checks()).toBe(5);

    window.dispatchEvent(new Event("online"));
    await pass(0);
    expect(checks()).toBe(6);
  });

  it("stops once the answer is here", async () => {
    await visitedWith(2);
    await open();
    Object.assign(server, { session: signedIn("ana"), today: bottles(2) });
    await pass(30_000);
    server.asked = [];
    await pass(HOUR);
    expect(checks()).toBe(0);
  });

  it("leaves a hidden page without a single timer but midnight's", async () => {
    await visitedWith(2);
    await open();
    await tapNextBox();
    // The check again, Today's minute and midnight.
    expect(vi.getTimerCount()).toBe(3);
    await turn("hidden");
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe("what becomes of a tap on the remembered page", () => {
  const tapped = async () => {
    await visitedWith(2);
    await open();
    await tapNextBox();
    server.asked = [];
  };

  it("goes up as soon as the owner is known again, and the boxes stay where they are", async () => {
    await tapped();
    const box = screen.getByRole("button", { name: "Bottle 4 of 4, not drunk yet" });
    const written = () => Response.json({ today: todayAnswer(TODAY, "2027-03-01", () => 3), cheer: null });
    Object.assign(server, { session: signedIn("ana"), today: bottles(3), write: written });
    window.dispatchEvent(new Event("online"));
    await pass(0);
    expect(server.asked).toEqual(["GET /auth/session", `PUT /api/days/${TODAY}`, "GET /api/today"]);
    expect(waiting("ana")).toEqual({});
    expect(screen.queryByText(WAITS)).toBeNull();
    expect(screen.getByRole("button", { name: "Bottle 4 of 4, not drunk yet" })).toBe(box);
  });

  it("waits for the owner when someone else has signed in, whose page this becomes", async () => {
    await tapped();
    Object.assign(server, { session: signedIn("bogdan"), today: bottles(0) });
    await pass(30_000);
    shows(0);
    expect(screen.queryByText(WAITS)).toBeNull();
    expect(server.asked).toEqual(["GET /auth/session", "GET /api/today"]);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });

    Object.assign(server, { session: noNetwork, today: noNetwork });
    await open();
    shows(0);
  });

  it("leaves none of its owner's plants on the screen for someone else", async () => {
    await visitedWith(2);
    window.history.replaceState(null, "", "/plants");
    server.today = () => Response.json(plantsAnswer(17));
    await open();
    expect(screen.getByText("17 coins")).toBeDefined();
    Object.assign(server, { session: signedIn("bogdan"), today: noNetwork });
    await pass(30_000);
    expect(screen.queryByText("17 coins")).toBeNull();
  });

  it("stays on the device when the server says 502 for an hour and then that nobody is signed in", async () => {
    await tapped();
    server.session = status(502);
    await pass(HOUR);
    shows(3);
    expect(server.asked).toHaveLength(120);

    server.session = signedOut;
    await pass(30_000);
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(remembers()).toEqual([]);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
  });

  it("moves with the day, and still waits for the day it was made on", async () => {
    await tapped();
    await pass(16 * HOUR);
    shows(0);
    expect(screen.getByText("Thursday 11 March")).toBeDefined();
    expect(screen.getByText(WAITS)).toBeDefined();
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
  });
});

describe("Plants, opened while the session can't be checked", () => {
  it("reads the list once the server is back", async () => {
    await visitedWith(2);
    window.history.replaceState(null, "", "/plants");
    await open();
    expect(screen.getByText(UNREACHABLE)).toBeDefined();
    Object.assign(server, { session: signedIn("ana"), today: () => Response.json(plantsAnswer(17)) });
    await pass(30_000);
    expect(screen.getByText("17 coins")).toBeDefined();
  });
});

describe("another tab of this browser", () => {
  /** Another tab has changed localStorage; the browser tells this one. */
  const changedElsewhere = async (key: string) => {
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key })));
    await pass(0);
  };

  it("takes the remembered page away by signing out", async () => {
    await visitedWith(2);
    await open();
    shows(2);
    localStorage.removeItem("orangery.owner");
    localStorage.removeItem("orangery.today");
    await changedElsewhere("orangery.owner");
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  const written = () => Response.json({ today: todayAnswer(TODAY, "2027-03-01", () => 3), cheer: null });
  const owner = (username: string) => localStorage.setItem("orangery.owner", JSON.stringify(username));

  /** Ana's page with the server there and a tap whose count waits, as after a request that failed. */
  async function waitingPage(): Promise<void> {
    Object.assign(server, { session: signedIn("ana"), today: bottles(2), write: noNetwork });
    await open();
    await tapNextBox();
    Object.assign(server, { write: written, asked: [] });
  }

  it("never sends this page's counts once someone else signed in, not even before the session answers", async () => {
    await waitingPage();
    // A tab the browser had frozen gets no storage event: it wakes and tries to send first.
    owner("bogdan");
    Object.assign(server, { session: signedIn("bogdan"), today: bottles(0) });
    window.dispatchEvent(new Event("online"));
    await pass(0);
    expect(server.asked).toEqual(["GET /auth/session", "GET /api/today"]);
    shows(0);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
  });

  it("becomes the other person's page as soon as this one hears of the sign-in", async () => {
    await waitingPage();
    owner("bogdan");
    Object.assign(server, { session: signedIn("bogdan"), today: bottles(0) });
    await changedElsewhere("orangery.owner");
    shows(0);
    expect(server.asked).toEqual(["GET /auth/session", "GET /api/today"]);
  });

  it("sends nothing after a sign-out there, and opens the sign-in page", async () => {
    await waitingPage();
    localStorage.removeItem("orangery.owner");
    server.session = signedOut;
    window.dispatchEvent(new Event("online"));
    await pass(0);
    expect(server.asked).toEqual(["GET /auth/session"]);
    expect(screen.getByLabelText("Username")).toBeDefined();
  });

  it("sends what waits once the session says that the owner is still signed in", async () => {
    await waitingPage();
    // As after a sign-out that couldn't reach the server: the name is gone and the session is not.
    localStorage.removeItem("orangery.owner");
    window.dispatchEvent(new Event("online"));
    await pass(0);
    expect(server.asked).toEqual(["GET /auth/session", `PUT /api/days/${TODAY}`, "GET /api/today"]);
    expect(waiting("ana")).toEqual({});
  });

  it("shows its bottles here when it reached the server and this page hasn't yet", async () => {
    await visitedWith(2);
    await open();
    await tapNextBox();
    // Its count left what waits before it kept the answer, and this page can hear of the first alone.
    localStorage.removeItem("orangery.pending.ana");
    await changedElsewhere("orangery.pending.ana");
    const entry = JSON.parse(localStorage.getItem("orangery.today") ?? "") as object;
    const answer = todayAnswer(TODAY, "2027-03-01", () => 3);
    localStorage.setItem("orangery.today", JSON.stringify({ ...entry, answer }));
    await changedElsewhere("orangery.today");
    shows(3);
    expect(screen.queryByText(WAITS)).toBeNull();
  });
});
