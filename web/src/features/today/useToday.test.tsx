// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Overlays } from "../../components/ui/Overlays";
import { todayAnswer } from "../../testing/today";
import { AuthGate, forgetRemembered } from "../auth";
import { TodayPage } from "./TodayPage";
import { useToday } from "./useToday";

const TODAY = "2027-03-10";
const NINE = Date.parse("2027-03-10T09:00:00Z");

// The gate remembers the owner before it draws a page; a page with no name stored sends nothing.
beforeEach(() => {
  localStorage.setItem("orangery.owner", JSON.stringify("owner"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // The tests share one page's memory, and each starts as a page of its own.
  forgetRemembered();
  localStorage.clear();
});

function Bottles() {
  const { today } = useToday({ username: "owner", checked: true });
  return <p>{today === null ? "Loading" : `${today.bottles} bottles`}</p>;
}

it("sends a waiting count with its set time, and says when another device has a newer one", async () => {
  localStorage.setItem("orangery.pending.owner", JSON.stringify({ [TODAY]: { bottles: 1, setAt: NINE } }));
  const written: unknown[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "PUT") {
      written.push(JSON.parse(init.body as string));
      return Response.json({ error: { code: "older_count", message: "older" } }, { status: 409 });
    }
    return Response.json({ ...todayAnswer(TODAY, "2027-03-01", () => 2), setAt: { [TODAY]: NINE + 1 } });
  });

  render(
    <>
      <Bottles />
      <Overlays />
    </>,
  );
  expect(await screen.findByText("Another device has a newer count for Wednesday 10 March.")).toBeDefined();
  expect(await screen.findByText("2 bottles")).toBeDefined();
  expect(written).toEqual([{ bottles: 1, setAt: NINE }]);
  expect(localStorage.getItem("orangery.pending.owner")).toBeNull();
});

function Tab({ name }: { name: string }) {
  const { today, setBottles } = useToday({ username: "owner", checked: true });
  return (
    <section aria-label={name}>
      <button onClick={() => setBottles(TODAY, 1)}>Drink one</button>
      {today === null ? "Loading" : `${today.bottles} bottles`}
    </section>
  );
}

it("draws a tap made in another tab while the count waits", async () => {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "PUT") throw new TypeError("offline");
    return Response.json(todayAnswer(TODAY, "2027-03-01", () => 0));
  });
  render(
    <>
      <Tab name="first" />
      <Tab name="second" />
    </>,
  );
  const first = within(screen.getByRole("region", { name: "first" }));
  const second = within(screen.getByRole("region", { name: "second" }));
  await first.findByText("0 bottles");
  await second.findByText("0 bottles");

  await userEvent.click(first.getByRole("button", { name: "Drink one" }));
  expect(second.getByText("0 bottles")).toBeDefined();
  // A browser sends this to the other tabs; here both pages share one window.
  window.dispatchEvent(new StorageEvent("storage", { key: "orangery.pending.owner" }));
  expect(await second.findByText("1 bottles")).toBeDefined();
});

it("asks for Today again when the page is shown again", async () => {
  let bottles = 0;
  vi.stubGlobal("fetch", async () => Response.json(todayAnswer(TODAY, "2027-03-01", () => bottles)));
  render(<Bottles />);
  await screen.findByText("0 bottles");

  bottles = 3;
  document.dispatchEvent(new Event("visibilitychange"));
  expect(await screen.findByText("3 bottles")).toBeDefined();
});

it("doesn't ask again because another tab was given an answer", async () => {
  let asked = 0;
  vi.stubGlobal("fetch", async () => {
    asked += 1;
    return Response.json(todayAnswer(TODAY, "2027-03-01", () => 0));
  });
  render(<Bottles />);
  await screen.findByText("0 bottles");
  window.dispatchEvent(new StorageEvent("storage", { key: "orangery.today" }));
  await new Promise((resolve) => setTimeout(resolve));
  expect(asked).toBe(1);
});

describe("two tabs that open together", () => {
  const MINUTE = 60_000;
  /** What was drunk, how often the tabs have asked together, and what becomes of each question before it is answered. */
  let server: { bottles: number; asked: number; before: (question: number) => Promise<void> };

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const shows = (name: string, text: string) =>
    expect(within(screen.getByRole("region", { name })).getByText(text)).toBeDefined();

  beforeEach(() => {
    vi.useFakeTimers({ now: NINE });
    server = { bottles: 2, asked: 0, before: async () => undefined };
    vi.stubGlobal("fetch", async () => {
      server.asked += 1;
      await server.before(server.asked);
      return Response.json(todayAnswer(TODAY, "2027-03-01", () => server.bottles));
    });
    // A browser tells the other tabs of each change, a moment later. Here both share one window, so the tab that made it
    // hears of it too.
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      const changed = this.getItem(key) !== value;
      setItem.call(this, key, value);
      if (changed) setTimeout(() => window.dispatchEvent(new StorageEvent("storage", { key })), 1);
    });
  });

  /** The path the model found: the second tab's question fails, and then the first tab's is answered. */
  async function openWithTheSecondFailing() {
    server.before = async (question) => {
      if (question === 1) throw new TypeError("offline");
    };
    render(<Tab name="second" />);
    await pass(0);
    render(<Tab name="first" />);
    await pass(0);
    shows("first", "2 bottles");
    shows("second", "Loading");
  }

  it("gives the one that couldn't ask its boxes at once, without another question", async () => {
    await openWithTheSecondFailing();
    await pass(1);
    shows("second", "2 bottles");
    expect(server.asked).toBe(2);
  });

  it("lets that one ask again after its 30 seconds", async () => {
    await openWithTheSecondFailing();
    server.bottles = 3;
    await pass(29_000);
    shows("second", "2 bottles");
    await pass(1000);
    shows("second", "3 bottles");
    expect(server.asked).toBe(3);
  });

  it("asks 23 times in ten minutes: once a minute each, both at the start, and once after the failure", async () => {
    await openWithTheSecondFailing();
    await pass(10 * MINUTE);
    expect(server.asked).toBe(23);
  });

  it("asks 22 times in ten minutes when the first answer finds the other question on its way", async () => {
    const answers: (() => void)[] = [];
    server.before = (question) => (question > 2 ? Promise.resolve() : new Promise((resolve) => answers.push(resolve)));
    render(
      <>
        <Tab name="first" />
        <Tab name="second" />
      </>,
    );
    await pass(0);
    answers[0]?.();
    await pass(1);
    shows("first", "2 bottles");
    shows("second", "Loading");
    answers[1]?.();
    await pass(10 * MINUTE);
    shows("second", "2 bottles");
    expect(server.asked).toBe(22);
  });
});

describe("a page left on the screen", () => {
  const MINUTE = 60_000;
  /** What another device has drunk, and how often this page has asked. */
  let server: { bottles: number; asked: number };

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  async function open() {
    const page = render(<Bottles />);
    await pass(0);
    expect(screen.getByText("0 bottles")).toBeDefined();
    return page;
  }

  function turn(visibility: DocumentVisibilityState): void {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NINE });
    server = { bottles: 0, asked: 0 };
    vi.stubGlobal("fetch", async () => {
      server.asked += 1;
      return Response.json(todayAnswer(TODAY, "2027-03-01", () => server.bottles));
    });
  });

  it("shows a count set elsewhere within a minute", async () => {
    await open();
    server.bottles = 3;
    await pass(MINUTE);
    expect(screen.getByText("3 bottles")).toBeDefined();
    server.bottles = 4;
    await pass(MINUTE);
    expect(screen.getByText("4 bottles")).toBeDefined();
  });

  it("shows it at once when the window gets the focus", async () => {
    await open();
    server.bottles = 3;
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(0);
    expect(screen.getByText("3 bottles")).toBeDefined();
  });

  it("asks once when a wake brings the focus with it", async () => {
    await open();
    server.asked = 0;
    turn("visible");
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(0);
    expect(server.asked).toBe(1);
  });

  it("asks for nothing while it is hidden, and every minute again once it is shown", async () => {
    await open();
    turn("hidden");
    server.asked = 0;
    await pass(10 * MINUTE);
    expect(server.asked).toBe(0);
    turn("visible");
    await pass(0);
    expect(server.asked).toBe(1);
    await pass(MINUTE);
    expect(server.asked).toBe(2);
  });

  it("asks for nothing once it was left for another page", async () => {
    const page = await open();
    page.unmount();
    server.asked = 0;
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(10 * MINUTE);
    expect(server.asked).toBe(0);
  });
});

describe("the line under the boxes for a count the server's answer doesn't settle", () => {
  const WAITS = "Saved on this device, waiting to sync.";
  const RELOAD = "Orangery sent an answer this page doesn't understand. Reload it.";
  const cutOff = () => new Response(new ReadableStream({ start: (body) => body.error(new Error("connection lost")) }));
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const lines = () => [WAITS, RELOAD].filter((words) => screen.queryByText(words) !== null);

  /** Opens Today behind the sign-in gate, with a server that answers everything but the session this way. */
  async function open(answer: (sent: unknown) => Promise<Response>): Promise<void> {
    vi.stubGlobal("fetch", async (url: string, { body }: RequestInit) => {
      if (!url.endsWith("/auth/session")) return answer(typeof body === "string" ? JSON.parse(body) : undefined);
      return Response.json({
        user: { id: "owner", username: "owner", role: "admin", hasPassword: true },
        session: { origin: "local", expiresAt: NINE + 86_400_000 },
        ward: { enabled: false, linked: false },
      });
    });
    render(
      <AuthGate>
        <TodayPage />
      </AuthGate>,
    );
    await pass(0);
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NINE });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
  });

  it.each([
    ["JSON that lacks a field", async () => Response.json({ cheer: null }), RELOAD],
    ["a 200 that isn't JSON", async () => new Response("<html>"), WAITS],
    ["a 200 cut off", async () => cutOff(), WAITS],
    ["a 502", async () => new Response("<html>", { status: 502 }), WAITS],
    ["no network", async () => Promise.reject(new TypeError("offline")), WAITS],
  ])("after %s", async (_, answer, line) => {
    const sent: unknown[] = [];
    await open(async (count) => {
      if (count === undefined) return Response.json(todayAnswer(TODAY, "2027-03-01", () => 0));
      sent.push(count);
      return answer();
    });
    expect(lines()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Bottle 1 of 4, not drunk yet" }));
    await pass(0);
    expect(lines()).toEqual([line]);

    const count = { bottles: 1, setAt: NINE };
    await pass(30_000);
    expect(sent).toEqual([count, count]);
    expect(lines()).toEqual([line]);
    expect(JSON.parse(localStorage.getItem("orangery.pending.owner") ?? "{}")).toEqual({ [TODAY]: count });
  });

  it("isn't there while nothing waits, though Today can't be read any more", async () => {
    let asked = 0;
    await open(async () => {
      asked += 1;
      return Response.json(asked === 1 ? todayAnswer(TODAY, "2027-03-01", () => 2) : { week: [] });
    });
    await pass(60_000);
    expect(asked).toBeGreaterThan(1);
    expect(screen.getByText(/^2 of 4 bottles/)).toBeDefined();
    expect(lines()).toEqual([]);
  });
});

describe("a bottle in a browser that can't store it", () => {
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  /** The network, the counts the server was sent, and the last of them. */
  let server: { online: boolean; sent: number[]; bottles: number };

  const drink = (bottle: number) =>
    fireEvent.click(screen.getByRole("button", { name: `Bottle ${bottle} of 4, not drunk yet` }));
  const shows = (bottles: number) => expect(screen.getByText(new RegExp(`^${bottles} of 4 bottles`))).toBeDefined();

  async function open(username: string) {
    vi.stubGlobal("fetch", async (url: string, { body }: RequestInit) => {
      if (!server.online) throw new TypeError("offline");
      if (url.endsWith("/auth/session")) {
        return Response.json({
          user: { id: username, username, role: "admin", hasPassword: true },
          session: { origin: "local", expiresAt: NINE + 86_400_000 },
          ward: { enabled: false, linked: false },
        });
      }
      const today = () => todayAnswer(TODAY, "2027-03-01", (day) => (day === TODAY ? server.bottles : 0));
      if (typeof body !== "string") return Response.json(today());
      server.bottles = (JSON.parse(body) as { bottles: number }).bottles;
      server.sent.push(server.bottles);
      return Response.json({ today: today(), cheer: null });
    });
    const page = render(
      <AuthGate>
        <TodayPage />
      </AuthGate>,
    );
    await pass(0);
    return page;
  }

  /** The browser has no room for any count that waits, not even without the last answer. */
  function refuseCounts() {
    const setItem = Storage.prototype.setItem;
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (key.startsWith("orangery.pending.")) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, key, value);
    });
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NINE });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    server = { online: true, sent: [], bottles: 0 };
  });

  it("fills its box and goes up when the storage is blocked", async () => {
    const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("Access is denied", "SecurityError");
      },
    });
    try {
      await open("cleo");
      for (const bottle of [1, 2, 3]) {
        drink(bottle);
        await pass(0);
        shows(bottle);
      }
      expect(server.sent).toEqual([1, 2, 3]);
    } finally {
      cleanup();
      if (storage !== undefined) Object.defineProperty(globalThis, "localStorage", storage);
    }
  });

  it("takes the place of the last answer when that makes room", async () => {
    await open("dana");
    expect(localStorage.getItem("orangery.today")).not.toBeNull();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (this.getItem("orangery.today") !== null) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, key, value);
    });
    server.online = false;
    drink(1);
    await pass(0);
    shows(1);
    expect(localStorage.getItem("orangery.today")).toBeNull();
    expect(JSON.parse(localStorage.getItem("orangery.pending.dana") ?? "{}")).toEqual({
      [TODAY]: { bottles: 1, setAt: NINE },
    });
  });

  it("goes up by itself when the network is back", async () => {
    await open("emil");
    refuseCounts();
    server.online = false;
    drink(1);
    await pass(0);
    shows(1);
    server.online = true;
    await pass(30_000);
    expect(server.sent).toEqual([1]);
    shows(1);
  });

  it("is still there when Today was left for another page and opened again", async () => {
    const page = await open("flora");
    refuseCounts();
    server.online = false;
    drink(1);
    await pass(0);
    page.unmount();

    server.online = true;
    await open("flora");
    expect(server.sent).toEqual([1]);
    shows(1);
  });

  describe("has a line that says so while it waits", () => {
    const NOT_SAVED = "Not saved yet. Keep this page open until it syncs.";
    const SAVED = "Saved on this device, waiting to sync.";
    /** The line under the boxes: the last of the page's two, after what the plant says. */
    const line = () => within(screen.getByRole("region", { name: "Today" })).getAllByRole("status")[1]?.textContent;

    /** Today without a network, and a first bottle that the browser refused. */
    async function drinkRefused(username: string) {
      await open(username);
      const refusing = refuseCounts();
      server.online = false;
      drink(1);
      await pass(0);
      expect(line()).toBe(NOT_SAVED);
      return { allow: () => refusing.mockRestore() };
    }

    it("until a tap finds room", async () => {
      const { allow } = await drinkRefused("gina");
      drink(2);
      await pass(0);
      expect(line()).toBe(NOT_SAVED);

      allow();
      drink(3);
      await pass(0);
      expect(line()).toBe(SAVED);
    });

    it("until the page's own retry finds room, 30 seconds later", async () => {
      const { allow } = await drinkRefused("hugo");
      allow();
      await pass(29_999);
      expect(line()).toBe(NOT_SAVED);
      await pass(1);
      expect(line()).toBe(SAVED);
      expect(JSON.parse(localStorage.getItem("orangery.pending.hugo") ?? "{}")).toEqual({
        [TODAY]: { bottles: 1, setAt: NINE },
      });
    });

    it("until the network is back and it goes up", async () => {
      await drinkRefused("ida");
      server.online = true;
      await pass(30_000);
      expect(server.sent).toEqual([1]);
      expect(line()).toBe("");
    });

    it("unless the page can't read the server's answer, which has a line of its own", async () => {
      await open("jan");
      refuseCounts();
      vi.stubGlobal("fetch", async () => Response.json({ cheer: null }));
      drink(1);
      await pass(0);
      expect(line()).toBe("Orangery sent an answer this page doesn't understand. Reload it.");
    });
  });
});
