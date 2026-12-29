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

/** What a request waits for on its way back, or null when nothing holds it. */
let onItsWay: Promise<void> | null;

// The first import compiles the whole page, which can take longer than a test may.
beforeAll(() => import("../../App"), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: NINE });
  server = { session: noNetwork, today: noNetwork, write: noNetwork, asked: [] };
  onItsWay = null;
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

  it("opens the remembered boxes when a page of the Wi-Fi answers for the server", async () => {
    await visitedWith(2);
    server.session = () => new Response("<html>Sign in to the Wi-Fi</html>");
    await open();
    expect(screen.getByText(/^2 of 4 bottles/)).toBeDefined();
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

describe("a tap on a device whose storage is full", () => {
  /** From now on the browser takes nothing while it has the last answer. */
  const fillStorage = () => {
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (this.getItem("orangery.today") !== null) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, key, value);
    });
  };
  const follow = async (link: string) => {
    fireEvent.click(screen.getAllByRole("link", { name: link })[0] as HTMLElement);
    await pass(0);
  };

  /** The remembered page after a tap whose count took the place of the last answer. */
  async function tappedWhenFull(): Promise<void> {
    await visitedWith(2);
    await open();
    fillStorage();
    await tapNextBox();
    shows(3);
    expect(remembers()).toEqual(["orangery.owner"]);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
    server.asked = [];
  }

  it("leaves the boxes on the screen for as long as the server can't be asked", async () => {
    await tappedWhenFull();
    await pass(30_000);
    shows(3);
    await pass(9.5 * 60_000);
    shows(3);
    expect(screen.getByText(WAITS)).toBeDefined();
    expect(server.asked).toEqual(Array.from({ length: 20 }, () => "GET /auth/session"));
  });

  it("leaves them there for a visit to Plants and back", async () => {
    await tappedWhenFull();
    await follow("Plants");
    expect(screen.getByText(UNREACHABLE)).toBeDefined();
    await pass(30_000);
    await follow("Today");
    shows(3);
    expect(screen.getByText(WAITS)).toBeDefined();
  });

  it("goes up when the server is back, and the page asks every minute again", async () => {
    await tappedWhenFull();
    const written = () => Response.json({ today: todayAnswer(TODAY, "2027-03-01", () => 3), cheer: null });
    Object.assign(server, { session: signedIn("ana"), today: bottles(3), write: written });
    await pass(30_000);
    expect(server.asked).toEqual(["GET /auth/session", `PUT /api/days/${TODAY}`, "GET /api/today"]);
    shows(3);
    expect(screen.queryByText(WAITS)).toBeNull();
    expect(waiting("ana")).toEqual({});
    server.asked = [];
    await pass(60_000);
    expect(server.asked).toEqual(["GET /api/today"]);
  });

  it("closes the page when its owner signs out in another tab", async () => {
    await tappedWhenFull();
    localStorage.removeItem("orangery.owner");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
    await pass(0);
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
    await pass(30_000);
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it("isn't enough to open a new page without the server", async () => {
    await tappedWhenFull();
    await open();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
  });

  it.each([
    ["a 401", status(401)],
    [
      "a refusal for another person",
      () => Response.json({ error: { code: "other_account", message: "Not theirs." } }, { status: 409 }),
    ],
  ])("shows nothing of its owner after %s when the server can't be asked again", async (_, answer) => {
    Object.assign(server, { session: signedIn("ana"), today: bottles(2) });
    await open();
    fillStorage();
    await pass(60_000);
    shows(2);
    expect(remembers()).toEqual(["orangery.owner"]);
    Object.assign(server, { session: noNetwork, write: answer });
    await tapNextBox();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
    expect(remembers()).toEqual([]);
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

describe("the sign-in page", () => {
  const checks = () => server.asked.filter((request) => request === "GET /auth/session").length;
  const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
  const type = (label: string, value: string) => fireEvent.input(field(label), { target: { value } });

  /** Another tab has changed an entry, and the browser tells this one. */
  async function writtenElsewhere(key: string, newValue: string | null): Promise<void> {
    if (newValue === null) localStorage.removeItem(key);
    else localStorage.setItem(key, newValue);
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key, newValue })));
    await pass(0);
  }

  /** Holds the answers about the session, each as it was when the page asked; what comes back lets them through. */
  function holdSession(): () => Promise<void> {
    const answer = server.session;
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    server.session = async (init) => {
      const response = await answer(init);
      await held;
      return response;
    };
    return async () => {
      letGo();
      await pass(0);
    };
  }

  async function openSignedOut(): Promise<void> {
    server.session = signedOut;
    await open();
    expect(field("Username")).toBeDefined();
    server.asked = [];
  }

  it("opens the boxes of whoever signed in in another tab while its own question was on its way", async () => {
    server.session = signedOut;
    const arrives = holdSession();
    await open();
    Object.assign(server, { session: signedIn("bogdan"), today: bottles(2) });
    await arrives();
    expect(field("Username")).toBeDefined();
    await writtenElsewhere("orangery.owner", JSON.stringify("bogdan"));
    shows(2);
    expect(window.location.pathname).toBe("/");
    expect(server.asked).toEqual(["GET /auth/session", "GET /auth/session", "GET /api/today"]);
  });

  it("asks once when another tab has written a name, and once each time it is shown again", async () => {
    await openSignedOut();
    await writtenElsewhere("orangery.pending.ana", "{}");
    await writtenElsewhere("orangery.today", "{}");
    await writtenElsewhere("orangery.owner", null);
    expect(checks()).toBe(0);
    await writtenElsewhere("orangery.owner", JSON.stringify("ana"));
    expect(checks()).toBe(1);

    await turn("hidden");
    expect(checks()).toBe(1);
    await turn("visible");
    expect(checks()).toBe(2);
    await turn("hidden");
    await turn("visible");
    expect(checks()).toBe(3);
    expect(server.asked).toHaveLength(3);
  });

  it("asks nothing in ten minutes, on the screen or hidden", async () => {
    await openSignedOut();
    await pass(10 * 60_000);
    await turn("hidden");
    await pass(10 * 60_000);
    expect(server.asked).toEqual([]);
  });

  it.each([
    ["the answer is nobody again", signedOut],
    ["there is no network", noNetwork],
    ["the server answers 502", status(502)],
  ])("stays as it is, with what was typed, while it asks and when %s", async (_, answer) => {
    server.session = () =>
      Response.json({
        user: null,
        session: null,
        reason: "ward_session_ended",
        ward: { enabled: true, linked: false },
      });
    await open();
    type("Username", "ana");
    type("Password", "half a passw");
    const page = document.body.innerHTML;
    server.session = answer;
    const arrives = holdSession();
    server.asked = [];
    await turn("visible");
    expect(document.body.innerHTML).toBe(page);
    await arrives();
    expect(document.body.innerHTML).toBe(page);
    expect(field("Username").value).toBe("ana");
    expect(field("Password").value).toBe("half a passw");
    expect(screen.getByRole("button", { name: "Sign in with Ward" })).toBeDefined();

    await pass(10 * 60_000);
    expect(server.asked).toEqual(["GET /auth/session"]);
  });

  it("asks again when somebody signed in on it before its question was answered", async () => {
    await openSignedOut();
    const arrives = holdSession();
    await turn("visible");
    Object.assign(server, {
      session: signedIn("ana"),
      today: (init: RequestInit) => (init.method === "POST" ? signedIn("ana")(init) : bottles(2)(init)),
    });
    type("Username", "ana");
    type("Password", "a whole password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await pass(0);
    shows(2);
    await arrives();
    shows(2);
    expect(checks()).toBe(2);
    expect(localStorage.getItem("orangery.owner")).toBe(JSON.stringify("ana"));
  });
});

describe("a session that is somebody else's", () => {
  /** Who has the browser's session, and the bottles each of them has. */
  let session: string;
  let drunk: Record<string, number>;
  const ofToday = (who: string) => todayAnswer(TODAY, "2027-03-01", (day) => (day === TODAY ? (drunk[who] ?? 0) : 4));

  /** The API's rule for the name on a request, and its answers for whoever has the session when the request arrives. */
  const forSession =
    (answer: (who: string, init: RequestInit) => Response): Answer =>
    async (init) => {
      const who = session;
      const named = new Headers(init.headers).get("x-orangery-owner");
      const refused = named !== null && decodeURIComponent(named) !== who;
      const response = refused
        ? Response.json({ error: { code: "other_account", message: "Not theirs." } }, { status: 409 })
        : answer(who, init);
      await onItsWay;
      return response;
    };

  /** Holds every answer that is asked for from now on; what comes back lets them through. */
  function hold(): () => Promise<void> {
    let letGo = () => {};
    onItsWay = new Promise((resolve) => (letGo = resolve));
    return async () => {
      onItsWay = null;
      letGo();
      await pass(0);
    };
  }

  /** Ana's page with one bottle, and the session Bogdan's from then on. He has two. */
  async function takenOver(): Promise<void> {
    session = "ana";
    drunk = { ana: 1, bogdan: 2 };
    server.session = (init) => signedIn(session)(init);
    server.today = forSession((who) => Response.json(ofToday(who)));
    server.write = forSession((who, { body }) => {
      drunk[who] = (JSON.parse(body as string) as { bottles: number }).bottles;
      return Response.json({ today: ofToday(who), cheer: null });
    });
    await open();
    shows(1);
    session = "bogdan";
    server.asked = [];
  }

  it("gets no count of this page's, which becomes that person's and keeps the count for its owner", async () => {
    await takenOver();
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.session = async (init) => {
      await held;
      return signedIn(session)(init);
    };
    await tapNextBox();
    expect(server.asked).toEqual([`PUT /api/days/${TODAY}`, "GET /auth/session"]);
    shows(2);
    expect(screen.getByText(WAITS)).toBeDefined();
    expect(screen.queryByText("A bottle wasn't saved")).toBeNull();

    // A minute later nobody has answered yet: the page asks for nothing, and a tap waits with the first.
    await tapNextBox();
    await pass(10_000);
    shows(3);
    expect(server.asked).toEqual([`PUT /api/days/${TODAY}`, "GET /auth/session"]);

    drunk.bogdan = 1;
    answer();
    await pass(0);
    shows(1);
    expect(screen.queryByText(WAITS)).toBeNull();
    expect(drunk).toEqual({ ana: 1, bogdan: 1 });
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });

    session = "ana";
    await open();
    shows(3);
    expect(drunk).toEqual({ ana: 3, bogdan: 1 });
    expect(waiting("ana")).toEqual({});
  });

  it("keeps a tap made while the refusal is on its way", async () => {
    await takenOver();
    const arrives = hold();
    await tapNextBox();
    await tapNextBox();
    shows(3);
    await arrives();
    shows(2);
    expect(drunk).toEqual({ ana: 1, bogdan: 2 });
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
  });

  it("is asked for again, and the count goes up at once when it is the owner's after all", async () => {
    await takenOver();
    const arrives = hold();
    await tapNextBox();
    const box = screen.getByRole("button", { name: "Bottle 3 of 4, not drunk yet" });
    // The owner has signed in again by the time the refusal is here.
    session = "ana";
    await arrives();
    await pass(0);
    shows(2);
    expect(screen.getByRole("button", { name: "Bottle 3 of 4, not drunk yet" })).toBe(box);
    expect(screen.queryByText(WAITS)).toBeNull();
    expect(drunk).toEqual({ ana: 2, bogdan: 2 });
    expect(waiting("ana")).toEqual({});
  });

  it("leaves nothing on the screen but the counts that wait when it can't be asked again", async () => {
    await takenOver();
    server.session = noNetwork;
    await tapNextBox();
    expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
    expect(remembers()).toEqual([]);
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 2 } });

    session = "ana";
    server.session = signedIn("ana");
    await pass(30_000);
    shows(2);
    expect(waiting("ana")).toEqual({});
  });

  it("keeps what another tab remembers of that person", async () => {
    await takenOver();
    const arrives = hold();
    await tapNextBox();
    localStorage.setItem("orangery.owner", JSON.stringify("bogdan"));
    server.session = noNetwork;
    await arrives();
    expect(localStorage.getItem("orangery.owner")).toBe(JSON.stringify("bogdan"));
  });

  const noRoomForNames = () => {
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "orangery.owner") throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    });
  };

  it("is found out in a browser that has no room for a name", async () => {
    noRoomForNames();
    await takenOver();
    await tapNextBox();
    shows(2);
    expect(drunk).toEqual({ ana: 1, bogdan: 2 });
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 2 } });
    // This is his page now, and a tap on it is his.
    await tapNextBox();
    expect(drunk).toEqual({ ana: 1, bogdan: 3 });
  });

  it("is found out by a page whose own answer about the session came late", async () => {
    await takenOver();
    localStorage.setItem("orangery.pending.ana", JSON.stringify({ [TODAY]: { bottles: 3, setAt: NINE } }));
    let asked = 0;
    server.session = (init) => signedIn((asked += 1) === 1 ? "ana" : session)(init);
    await open();
    shows(2);
    expect(asked).toBe(2);
    expect(drunk).toEqual({ ana: 1, bogdan: 2 });
    expect(waiting("ana")).toMatchObject({ [TODAY]: { bottles: 3 } });
    expect(localStorage.getItem("orangery.owner")).toBe(JSON.stringify("bogdan"));
  });

  it("is asked for at once by a remembered page that the server refuses", async () => {
    await takenOver();
    server.session = noNetwork;
    await open();
    shows(1);
    server.session = signedIn("bogdan");
    server.today = forSession((who) => Response.json(plantsAnswer(who === "ana" ? 17 : 40)));
    server.asked = [];
    fireEvent.click(screen.getAllByRole("link", { name: "Plants" })[0] as HTMLElement);
    await pass(0);
    expect(server.asked).toEqual(["GET /api/plants", "GET /auth/session", "GET /api/plants"]);
    expect(screen.getByText("40 coins")).toBeDefined();
  });

  it("shows none of that person's plants on this page, which reads them again once it knows whose it is", async () => {
    await takenOver();
    session = "ana";
    window.history.replaceState(null, "", "/plants");
    server.today = forSession((who) => Response.json(plantsAnswer(who === "ana" ? 17 : 40)));
    await open();
    expect(screen.getByText("17 coins")).toBeDefined();

    // Bogdan has signed in in another tab.
    session = "bogdan";
    server.asked = [];
    const arrives = hold();
    server.session = async (init) => {
      await onItsWay;
      return signedIn(session)(init);
    };
    localStorage.setItem("orangery.owner", JSON.stringify("bogdan"));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
    await pass(0);
    expect(server.asked).toEqual(["GET /auth/session"]);
    expect(screen.getByText("17 coins")).toBeDefined();
    await arrives();
    expect(screen.getByText("40 coins")).toBeDefined();
  });

  it.each([
    ["it is the owner's again", () => undefined],
    ["it is the owner's again in a browser that has no room for a name", noRoomForNames],
  ])("holds the plants up only until %s", async (_, before) => {
    before();
    await takenOver();
    server.today = forSession((who) => Response.json(plantsAnswer(who === "ana" ? 17 : 40)));
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.session = async (init) => {
      await held;
      return signedIn(session)(init);
    };
    fireEvent.click(screen.getAllByRole("link", { name: "Plants" })[0] as HTMLElement);
    await pass(0);
    expect(server.asked).toEqual(["GET /api/plants", "GET /auth/session"]);
    expect(screen.getByText("Loading the plants…")).toBeDefined();
    session = "ana";
    answer();
    await pass(0);
    expect(screen.getByText("17 coins")).toBeDefined();
  });
});
