// @vitest-environment jsdom
import "../../testing/dom";
import { PLANTS, type PlantId } from "@orangery/shared";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { plantsAnswer } from "../../testing/plants";

const NINE = Date.parse("2027-03-10T07:00:00Z");
const UNREACHABLE = "Orangery can't be reached. Check your connection and try again.";
const NOT_ANSWERING = "Orangery isn't answering right now. Try again in a moment.";

/** A request on its way. The test says what becomes of it, one step at a time. */
interface HeldRequest {
  /** "GET /api/plants", say. */
  what: string;
  /** Whose page it says it comes from. */
  named: string | null;
  /** The server does the work; the answer is still on its way. */
  reachesTheServer(): void;
  /** The page gets the server's answer. */
  isAnswered(): Promise<void>;
  /** The page gets this answer instead, from the server or from something in front of it. */
  isAnsweredWith(response: Response): Promise<void>;
  /** The network goes before the answer comes. */
  isLost(): Promise<void>;
}

/** What the server has: the plants on the shelf, the one on the sill first, and the coins. */
let garden: { owned: PlantId[]; coins: number };
let held: HeldRequest[];
let holding: boolean;
let sessionEnds: boolean;
/** Whose the session is, when it hasn't ended. */
let whose: string;
/** What an answer about the session waits for, or null. */
let beforeSession: Promise<void> | null;

async function pass(ms: number): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

const refusal = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** The plants' routes, as the server has them. */
function serve(what: string, plant?: PlantId): Response {
  if (what === "POST /api/plants" && plant !== undefined) {
    if (garden.owned.includes(plant)) return refusal(409, "already_owned", "The fern is already on the shelf.");
    if (garden.coins < PLANTS[plant].price) {
      return refusal(409, "not_enough_coins", "The fern costs 25 coins, and there are 10.");
    }
    garden = { owned: [...garden.owned, plant], coins: garden.coins - PLANTS[plant].price };
  }
  if (what === "PUT /api/sill" && plant !== undefined) {
    garden.owned = [plant, ...garden.owned.filter((other) => other !== plant)];
  }
  return Response.json(plantsAnswer(garden.coins, garden.owned));
}

function hold(what: string, plant: PlantId | undefined, { signal, headers }: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const named = new Headers(headers).get("x-orangery-owner");
    let answer: Response | undefined;
    const reachesTheServer = () => {
      answer ??= named === whose ? serve(what, plant) : refusal(409, "other_account", "Not theirs.");
    };
    signal?.addEventListener("abort", () => reject(signal.reason as Error));
    held.push({
      what,
      named,
      reachesTheServer,
      isAnswered() {
        reachesTheServer();
        if (answer !== undefined) resolve(answer);
        return pass(0);
      },
      isAnsweredWith(response) {
        resolve(response);
        return pass(0);
      },
      isLost() {
        reject(new TypeError("offline"));
        return pass(0);
      },
    });
  });
}

/** The oldest request the test hasn't taken yet. */
function next(what: string): HeldRequest {
  const request = held.shift();
  expect(request?.what).toBe(what);
  return request as HeldRequest;
}

// The first import compiles the whole page, which can take longer than a test may.
beforeAll(() => import("../../App"), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: NINE });
  garden = { owned: ["mint"], coins: 90 };
  held = [];
  holding = false;
  sessionEnds = false;
  whose = "ana";
  beforeSession = null;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const { method = "GET", body } = init;
    const what = `${method} ${url.replace("/orangery-api", "")}`;
    if (what === "GET /auth/session") {
      await beforeSession;
      const user = sessionEnds ? null : { id: whose, username: whose, role: "admin", hasPassword: true };
      const session = sessionEnds ? null : { origin: "local", expiresAt: NINE + 86_400_000 };
      return Response.json({ user, session, ward: { enabled: false, linked: false } });
    }
    const plant = typeof body === "string" ? (JSON.parse(body) as { plant: PlantId }).plant : undefined;
    return holding ? hold(what, plant, init) : serve(what, plant);
  });
});

afterEach(async () => {
  // The messages outlive the page they were on, so they get the time to go.
  await pass(60_000);
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

const press = async (name: string) => {
  const button = screen.getByRole("button", { name });
  button.focus(); // As a real press does.
  fireEvent.click(button);
  await pass(0);
};
/** Everything a message on this page can say, title and reason, letter for letter. */
const WORDS = [
  "The fern wasn't bought",
  "The fern stayed on the shelf",
  "Orangery didn't hear back",
  UNREACHABLE,
  NOT_ANSWERING,
  "Too many requests.",
  "The fern costs 25 coins, and there are 10.",
  "The fern may be on the shelf already. Open Plants again in a moment to see.",
  "The fern may be on the sill already. Open Plants again in a moment to see.",
];
const messages = () => WORDS.filter((words) => screen.queryAllByText(words).length > 0);

/** What the page says: the messages, the sentence for a screen reader, and what has the focus. */
const outcome = () => ({
  messages: messages(),
  said: within(screen.getByRole("main")).getByRole("status").textContent,
  focused: document.activeElement?.textContent,
});
const shelf = () => within(screen.getByRole("region", { name: "The shelf" }));

/** Opens Plants with 90 coins, and from here on holds every request. */
async function openPlants(): Promise<void> {
  vi.resetModules();
  window.history.replaceState(null, "", "/plants");
  const { App } = await import("../../App");
  render(<App />);
  await pass(0);
  holding = true;
}

interface Change {
  /** Does it on the page; gives the request that went out. */
  start(): Promise<HeldRequest>;
  /** The title of the message when it didn't work. */
  failed: string;
  /** What the message says when nobody knows. */
  unknown: string;
  /** What a screen reader is told when it worked, and what has the focus then. */
  said: string;
  focused: string;
  /** What has the focus when it didn't work, or nobody knows. */
  button: string;
}

const buying: Change = {
  async start() {
    await openPlants();
    await press("Buy the fern for 25 coins");
    await press("Buy the fern");
    return next("POST /api/plants");
  },
  failed: "The fern wasn't bought",
  unknown: "The fern may be on the shelf already. Open Plants again in a moment to see.",
  said: "Bought the fern.",
  focused: "The fern is on the shelf, as a seed. It grows on the sill.",
  button: "Buy the fern for 25 coins",
};

const puttingOnTheSill: Change = {
  async start() {
    garden = { owned: ["mint", "fern"], coins: 90 };
    await openPlants();
    await press("Put the fern on the sill");
    return next("PUT /api/sill");
  },
  failed: "The fern stayed on the shelf",
  unknown: "The fern may be on the sill already. Open Plants again in a moment to see.",
  said: "The fern is on the sill.",
  focused: "Fern",
  button: "Put the fern on the sill",
};

describe.each([
  ["a purchase", buying],
  ["putting a plant on the sill", puttingOnTheSill],
])("%s whose answer doesn't say how it went", (_, change) => {
  const worked = { messages: [], said: change.said, focused: change.focused };
  const failedFor = (why: string) => ({ messages: [change.failed, why], said: "", focused: change.button });

  it("worked when the answer was lost after the server did it, and nothing is said before the page has looked", async () => {
    const request = await change.start();
    request.reachesTheServer();
    await request.isLost();
    const look = next("GET /api/plants");
    expect(outcome()).toMatchObject({ messages: [], said: "" });
    await look.isAnswered();
    expect(outcome()).toEqual(worked);
    expect(held).toEqual([]);
  });

  it("didn't work when the network went before the server got it", async () => {
    await (await change.start()).isLost();
    await next("GET /api/plants").isAnswered();
    expect(outcome()).toEqual(failedFor(UNREACHABLE));
  });

  it("is unknown when the look is lost too", async () => {
    const request = await change.start();
    request.reachesTheServer();
    await request.isLost();
    await next("GET /api/plants").isLost();
    expect(outcome()).toEqual({
      messages: ["Orangery didn't hear back", change.unknown],
      said: "",
      focused: change.button,
    });
  });

  it("is looked up after 15 seconds without an answer", async () => {
    const request = await change.start();
    request.reachesTheServer();
    await pass(14_999);
    expect(held).toEqual([]);
    await pass(1);
    await next("GET /api/plants").isAnswered();
    expect(outcome()).toEqual(worked);
  });

  it("is unknown after 15 seconds when the look finds nothing, for the server may do it a moment later", async () => {
    const request = await change.start();
    await pass(15_000);
    await next("GET /api/plants").isAnswered();
    const before = garden.owned;
    request.reachesTheServer();
    expect(garden.owned).not.toEqual(before);
    expect(outcome()).toEqual({
      messages: ["Orangery didn't hear back", change.unknown],
      said: "",
      focused: change.button,
    });
    await pass(10 * 60_000);
    expect(held).toEqual([]);
  });

  it.each([
    ["a 500 before it was done", 500, false],
    ["a 502 after it was done", 502, true],
    ["a 200 the page can't read", 200, true],
  ])("is looked up after %s", async (__, status, done) => {
    const request = await change.start();
    if (done) request.reachesTheServer();
    await request.isAnsweredWith(new Response("<html>", { status }));
    await next("GET /api/plants").isAnswered();
    expect(outcome()).toEqual(done ? worked : failedFor(NOT_ANSWERING));
  });

  it("is a failure at once on a 429, which says that nothing was done", async () => {
    await (await change.start()).isAnsweredWith(refusal(429, "rate_limited", "Too many requests."));
    expect(outcome()).toEqual(failedFor("Too many requests."));
  });

  it("says nothing on a session that ended before the look", async () => {
    await (await change.start()).isLost();
    sessionEnds = true;
    await next("GET /api/plants").isAnsweredWith(new Response("", { status: 401 }));
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(messages()).toEqual([]);
  });

  it.each([
    ["at once", async (request: HeldRequest) => request],
    [
      "at the look",
      async (request: HeldRequest) => {
        await request.isLost();
        return next("GET /api/plants");
      },
    ],
  ])("says nothing when the session is found %s to be somebody else's, whose plants come next", async (__, until) => {
    const request = await until(await change.start());
    whose = "bogdan";
    const before = garden;
    await request.isAnsweredWith(refusal(409, "other_account", "Not theirs."));
    expect(messages()).toEqual([]);
    expect(screen.queryByText("Not theirs.")).toBeNull();
    expect(garden).toBe(before);
    garden = { owned: ["mint"], coins: 7 };
    await next("GET /api/plants").isAnswered();
    expect(screen.getByText("7 coins")).toBeDefined();
    expect(held).toEqual([]);
  });
});

describe.each([
  ["a purchase", buying],
  ["putting a plant on the sill", puttingOnTheSill],
])("%s that the server took for somebody else's", (_, change) => {
  /** The server refuses the name on the request, and the page's question about the session is held until the test asks. */
  async function refused(): Promise<() => Promise<void>> {
    const request = await change.start();
    let answer = () => {};
    beforeSession = new Promise((resolve) => (answer = resolve));
    await request.isAnsweredWith(refusal(409, "other_account", "Somebody else is signed in in this browser."));
    expect(messages()).toEqual([]);
    return async () => {
      beforeSession = null;
      answer();
      await pass(0);
    };
  }
  const reason = () => screen.queryByText("Somebody else is signed in in this browser.");
  /** The message itself; its title is in the page a second time, for a screen reader. */
  const shown = () =>
    screen.queryAllByText(change.failed).filter((title) => title.closest("[aria-hidden=true]") === null);

  it("wasn't done, and the page says so once when the session is its owner's after all", async () => {
    const sessionIsAnswered = await refused();
    const before = garden;
    await sessionIsAnswered();
    expect(messages()).toEqual([change.failed]);
    expect(shown()).toHaveLength(1);
    expect(reason()).toBeNull();
    await next("GET /api/plants").isAnswered();
    expect(garden).toBe(before);
    expect(screen.getByRole("button", { name: change.button })).toBeDefined();
    expect(held).toEqual([]);

    // Later the session is in doubt again and turns out to be the owner's. The message was for the press alone.
    await pass(60_000);
    expect(messages()).toEqual([]);
    localStorage.removeItem("orangery.owner");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
    await pass(0);
    await next("GET /api/plants").isAnswered();
    expect(messages()).toEqual([]);
  });

  it("says nothing when the session is somebody else's", async () => {
    const sessionIsAnswered = await refused();
    whose = "bogdan";
    garden = { owned: ["mint"], coins: 7 };
    await sessionIsAnswered();
    await next("GET /api/plants").isAnswered();
    expect(screen.getByText("7 coins")).toBeDefined();
    expect(messages()).toEqual([]);
    expect(reason()).toBeNull();
  });

  it("says nothing when nobody is signed in", async () => {
    const sessionIsAnswered = await refused();
    sessionEnds = true;
    await sessionIsAnswered();
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(messages()).toEqual([]);
    expect(reason()).toBeNull();
  });

  it("says nothing of it once a second press worked before the session was answered", async () => {
    const sessionIsAnswered = await refused();
    if (change === buying) await press("Buy the fern for 25 coins");
    await press(change === buying ? "Buy the fern" : change.button);
    await held.shift()?.isAnswered();
    await sessionIsAnswered();
    await next("GET /api/plants").isAnswered();
    expect(outcome()).toMatchObject({ messages: [], said: change.said });
  });
});

describe.each<[string, string, Change, (request: HeldRequest) => Promise<void>]>([
  ["a purchase", "was lost", buying, (request) => request.isLost()],
  ["a purchase", "ran out of time", buying, () => pass(15_000)],
  ["putting a plant on the sill", "was lost", puttingOnTheSill, (request) => request.isLost()],
  ["putting a plant on the sill", "ran out of time", puttingOnTheSill, () => pass(15_000)],
])("%s whose answer %s, and whose look is taken for somebody else's", (_, __, change, answerGoes) => {
  /** The look is refused, and the page's question about the session is held until the test calls what this gives. */
  async function lookIsRefused(): Promise<() => Promise<void>> {
    await answerGoes(await change.start());
    const look = next("GET /api/plants");
    let answer = () => {};
    beforeSession = new Promise((resolve) => (answer = resolve));
    await look.isAnsweredWith(refusal(409, "other_account", "Not theirs."));
    expect(messages()).toEqual([]);
    return async () => {
      beforeSession = null;
      answer();
      await pass(0);
    };
  }

  it("is unknown, and the page says so once when the session is its owner's after all", async () => {
    const sessionIsAnswered = await lookIsRefused();
    await sessionIsAnswered();
    expect(messages()).toEqual(["Orangery didn't hear back", change.unknown]);
    // The title is in the page a second time, for a screen reader.
    const titles = screen.getAllByText("Orangery didn't hear back");
    expect(titles.filter((title) => title.closest("[aria-hidden=true]") === null)).toHaveLength(1);
    await next("GET /api/plants").isAnswered();
    expect(held).toEqual([]);

    // A minute later the session is in doubt again and turns out to be the owner's. The message was for the press alone.
    await pass(60_000);
    expect(messages()).toEqual([]);
    localStorage.removeItem("orangery.owner");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
    await pass(0);
    await next("GET /api/plants").isAnswered();
    expect(messages()).toEqual([]);
    expect(held).toEqual([]);
  });

  it("says nothing when the session is somebody else's", async () => {
    const sessionIsAnswered = await lookIsRefused();
    whose = "bogdan";
    garden = { owned: ["mint"], coins: 7 };
    await sessionIsAnswered();
    await next("GET /api/plants").isAnswered();
    expect(screen.getByText("7 coins")).toBeDefined();
    expect(messages()).toEqual([]);
    expect(held).toEqual([]);
  });

  it("says nothing when nobody is signed in", async () => {
    const sessionIsAnswered = await lookIsRefused();
    sessionEnds = true;
    await sessionIsAnswered();
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(messages()).toEqual([]);
    expect(held).toEqual([]);
  });

  it("says nothing of it once a second press worked before the session was answered", async () => {
    const sessionIsAnswered = await lookIsRefused();
    if (change === buying) await press("Buy the fern for 25 coins");
    await press(change === buying ? "Buy the fern" : change.button);
    await held.shift()?.isAnswered();
    await sessionIsAnswered();
    await next("GET /api/plants").isAnswered();
    expect(outcome()).toMatchObject({ messages: [], said: change.said });
    expect(held).toEqual([]);
  });
});

it.each([
  ["a purchase", buying],
  ["putting a plant on the sill", puttingOnTheSill],
])("looks up what became of %s for the person who pressed, whoever's page it is by then", async (_, change) => {
  const request = await change.start();
  expect(request.named).toBe("ana");
  // Bogdan signs in in another tab, and has the page before the answer to Ana's press is lost.
  whose = "bogdan";
  localStorage.setItem("orangery.owner", JSON.stringify("bogdan"));
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "orangery.owner" })));
  await pass(0);
  const theirs = next("GET /api/plants");
  expect(theirs.named).toBe("bogdan");
  await theirs.isAnswered();
  await request.isLost();
  const look = next("GET /api/plants");
  expect(look.named).toBe("ana");
  await look.isAnswered();
  expect(messages()).toEqual([]);
  expect(held).toEqual([]);
});

it("offers the sill for a fern whose purchase was only heard of by looking, with the coins it left", async () => {
  const request = await buying.start();
  request.reachesTheServer();
  await request.isLost();
  await next("GET /api/plants").isAnswered();
  expect(screen.getByText("65 coins")).toBeDefined();
  expect(shelf().getByRole("heading", { name: "Fern" })).toBeDefined();
  expect(screen.getByText(buying.focused)).toBeDefined();
  expect(screen.getByRole("button", { name: "Not now" })).toBeDefined();
});

it("says at once that the coins were too few, before the list is loaded anew", async () => {
  const request = await buying.start();
  garden.coins = 10;
  await request.isAnswered();
  const tooFew = ["The fern wasn't bought", "The fern costs 25 coins, and there are 10."];
  expect(messages()).toEqual(tooFew);
  await next("GET /api/plants").isAnswered();
  expect(screen.getByText("10 coins")).toBeDefined();
  expect(messages()).toEqual(tooFew);
});

it("buys nothing a second time by itself", async () => {
  const request = await buying.start();
  await request.isLost();
  await next("GET /api/plants").isAnswered();
  await pass(10 * 60_000);
  expect(held).toEqual([]);
  expect(garden).toEqual({ owned: ["mint"], coins: 90 });
});
