import { addDays, dayStart, todaySchema, type Today } from "@orangery/shared";
import { testStorage } from "../../testing/storage";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "../../lib/api";
import type { Count, Pending } from "./model";
import {
  createDaySync,
  storedPending,
  type AnswerStore,
  type DaySync,
  type PendingStore,
  type SyncState,
} from "./sync";

const TODAY = "2027-03-10";

/** 9 in the morning on TODAY, and a count set then. */
const NINE = dayStart(TODAY) + 9 * 3_600_000;
const atNine = (bottles: number): Count => ({ bottles, setAt: NINE });

/**
 * A stand-in for the API: it keeps counts by day, takes them for its today and yesterday, refuses older ones, and can
 * drop off the network.
 */
function fakeServer() {
  const counts = new Map<string, Count>();
  const server = {
    today: TODAY,
    online: true,
    writes: [] as [string, number][],
    counts,
    answer(): Today {
      return {
        ...todayAnswer(server.today, "2027-03-01", (day) => counts.get(day)?.bottles ?? 0),
        setAt: Object.fromEntries([...counts].map(([day, { setAt }]) => [day, setAt])),
      };
    },
    transport: {
      fetchToday: () => {
        if (!server.online) return Promise.reject(new ApiError(0, "network", "offline"));
        return Promise.resolve(server.answer());
      },
      sendDay: (day: string, count: Count) => {
        if (!server.online) return Promise.reject(new ApiError(0, "network", "offline"));
        if (day !== server.today && day !== addDays(server.today, -1))
          return Promise.reject(new ApiError(409, "day_closed", "closed"));
        if (count.setAt < (counts.get(day)?.setAt ?? 0)) {
          return Promise.reject(new ApiError(409, "older_count", "older"));
        }
        server.writes.push([day, count.bottles]);
        counts.set(day, count);
        return Promise.resolve({ today: server.answer(), cheer: null });
      },
    },
  };
  return server;
}

function memoryStore(initial: Pending = {}): PendingStore & { saved: Pending } {
  const store = {
    saved: initial,
    load: () => store.saved,
    save: (pending: Pending) => {
      store.saved = pending;
    },
    holdsAlone: () => false,
  };
  return store;
}

const syncs: DaySync[] = [];
afterEach(() => {
  for (const sync of syncs.splice(0)) sync.stop();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** The error the real apiRequest throws when fetch brings back this response. */
function answeredWith(response: () => Response): () => Promise<never> {
  return async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(response()));
    await apiRequest("/api/today", { schema: todaySchema });
    throw new Error("the response was read");
  };
}

const errorBody = (status: number, code: string) => () =>
  new Response(JSON.stringify({ error: { code, message: "not now" } }), { status });

const cutOff = () =>
  new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"today":'));
        controller.error(new Error("connection lost"));
      },
    }),
    { status: 200 },
  );

const lacksAField = () => Response.json({ ...todayAnswer(TODAY, "2027-03-01", () => 1), today: undefined });

const SERVER_TROUBLE: [string, () => Response][] = [
  ["a 502 page while the server restarts", () => new Response("<html>Bad gateway</html>", { status: 502 })],
  ["a 500", errorBody(500, "internal")],
  ["a 429", errorBody(429, "rate_limited")],
  ["a 200 whose body stops halfway", cutOff],
];

const TODAY_TROUBLE: typeof SERVER_TROUBLE = [
  ...SERVER_TROUBLE,
  ["a 403 from something in front of the server", () => new Response("<html>Forbidden</html>", { status: 403 })],
  ["a 404", errorBody(404, "not_found")],
];

function start(...args: Parameters<typeof createDaySync>): DaySync {
  const sync = createDaySync(...args);
  syncs.push(sync);
  sync.refresh();
  return sync;
}

describe("createDaySync", () => {
  it("keeps a tap made offline, says it is waiting, and sends it once when back online", async () => {
    const server = fakeServer();
    const store = memoryStore();
    const sync = start(server.transport, store);
    await vi.waitFor(() => expect(sync.state().answer?.today).toBe(TODAY));

    server.online = false;
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(store.saved).toEqual({ [TODAY]: { bottles: 1, setAt: expect.any(Number) } });
    expect(server.writes).toEqual([]);

    server.online = true;
    sync.refresh();
    await vi.waitFor(() => expect(sync.state().waiting).toBe(false));
    expect(server.writes).toEqual([[TODAY, 1]]);
    expect(sync.state().pending).toEqual({});
    expect(store.saved).toEqual({});
    expect(sync.state().answer?.bottles).toBe(1);
  });

  it("sends no further count once it may not, though one was on its way", async () => {
    const server = fakeServer();
    let allowed = true;
    const transport = {
      ...server.transport,
      sendDay: (day: string, count: Count) => {
        const answer = server.transport.sendDay(day, count);
        allowed = false; // Someone else signs in while the first count is out.
        return answer;
      },
    };
    const store = memoryStore({ [addDays(TODAY, -1)]: atNine(4), [TODAY]: atNine(1) });
    const sync = start(transport, store, {}, { mayAsk: () => allowed });
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(server.writes).toEqual([[addDays(TODAY, -1), 4]]);
    expect(store.saved).toEqual({ [TODAY]: atNine(1) });
  });

  it("sends the latest count when taps come faster than the network", async () => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore());
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());

    sync.set(TODAY, 1);
    sync.set(TODAY, 2);
    sync.set(TODAY, 3);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes.at(-1)).toEqual([TODAY, 3]);
    expect(sync.state().answer?.bottles).toBe(3);
  });

  it("sends counts kept by a closed page before asking for Today", async () => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore({ "2027-03-09": atNine(4), [TODAY]: atNine(2) }));
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes).toEqual([
      ["2027-03-09", 4],
      [TODAY, 2],
    ]);
    expect(sync.state().answer?.streak).toBe(1);
  });

  it("drops a refused count, says so, and asks the server again", async () => {
    const server = fakeServer();
    const refused: string[] = [];
    const sync = start(server.transport, memoryStore({ "2027-03-07": atNine(3) }), {
      onRefused: (day, error) => refused.push(`${day} ${error.code}`),
    });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    expect(refused).toEqual(["2027-03-07 day_closed"]);
    expect(sync.state().pending).toEqual({});
    expect(server.writes).toEqual([]);
  });

  it("says nothing of a refused count while a newer one waits, sends that one and asks for Today", async () => {
    const server = fakeServer();
    const refused: string[] = [];
    const sync = start(server.transport, memoryStore(), { onRefused: (day) => refused.push(day) });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    const { sendDay, fetchToday } = server.transport;
    let refuse = () => {};
    server.transport.sendDay = () => {
      server.transport.sendDay = sendDay;
      return new Promise((_, reject) => {
        refuse = () => reject(new ApiError(400, "validation", "not that one"));
      });
    };
    let asked = 0;
    server.transport.fetchToday = () => {
      asked += 1;
      return fetchToday();
    };

    sync.set(TODAY, 1);
    sync.set(TODAY, 2);
    refuse();
    await vi.waitFor(() => expect(asked).toBe(1));
    expect(server.writes).toEqual([[TODAY, 2]]);
    expect(sync.state().pending).toEqual({});
    expect(refused).toEqual([]);
  });

  it("drops a count another device has replaced, says so, and shows the newer one", async () => {
    const server = fakeServer();
    const store = memoryStore();
    const refused: string[] = [];
    const onRefused = (day: string, error: ApiError) => refused.push(`${day} ${error.code}`);
    const sync = start(server.transport, store, { onRefused }, { now: () => NINE });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    server.online = false;
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));

    server.counts.set(TODAY, { bottles: 2, setAt: NINE + 3_600_000 });
    server.online = true;
    sync.refresh();
    await vi.waitFor(() => expect(sync.state().answer?.bottles).toBe(2));
    expect(refused).toEqual([`${TODAY} older_count`]);
    expect(store.saved).toEqual({});
    expect(server.writes).toEqual([]);
  });

  it("leaves a count refused after the page was left for the next page to send and say", async () => {
    const server = fakeServer();
    const store = memoryStore();
    const said: string[] = [];
    const events = (page: string) => ({
      onRefused: () => said.push(`${page} refused`),
      onWritten: () => said.push(`${page} written`),
    });
    let refuse = () => {};
    server.transport.sendDay = () =>
      new Promise((_, reject) => {
        refuse = () => reject(new ApiError(400, "validation", "not that one"));
      });
    const left = start(server.transport, store, events("the page that was left"));
    await vi.waitFor(() => expect(left.state().answer).not.toBeNull());
    left.set(TODAY, 1);
    left.stop();
    refuse();
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.saved).toEqual({ [TODAY]: { bottles: 1, setAt: expect.any(Number) } });
    expect(said).toEqual([]);

    start(server.transport, store, events("the next page"));
    refuse();
    await vi.waitFor(() => expect(said).toEqual(["the next page refused"]));
    expect(store.saved).toEqual({});
  });

  it("sets a tap after the counts it knows when this device's clock runs an hour behind", async () => {
    const server = fakeServer();
    server.counts.set(TODAY, atNine(2));
    const refused: string[] = [];
    const onRefused = (day: string) => refused.push(day);
    const sync = start(server.transport, memoryStore(), { onRefused }, { now: () => NINE - 3_600_000 });
    await vi.waitFor(() => expect(sync.state().answer?.bottles).toBe(2));

    sync.set(TODAY, 3);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.counts.get(TODAY)).toEqual({ bottles: 3, setAt: NINE + 1 });
    expect(refused).toEqual([]);
  });

  it("keeps the second of two taps in one millisecond when the first is answered", async () => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore(), {}, { now: () => NINE });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    sync.set(TODAY, 1);
    sync.set(TODAY, 2);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes).toEqual([
      [TODAY, 1],
      [TODAY, 2],
    ]);
  });

  it("taps after a count another tab has set since this page looked, and keeps that tab's other days", async () => {
    const server = fakeServer();
    const store = memoryStore();
    const sync = start(server.transport, store, {}, { now: () => NINE - 3_600_000 });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    server.online = false;
    store.save({ "2027-03-09": atNine(4), [TODAY]: atNine(1) });

    sync.set(TODAY, 2);
    expect(store.saved).toEqual({ "2027-03-09": atNine(4), [TODAY]: { bottles: 2, setAt: NINE + 1 } });
  });

  it("says once that a count two tabs have sent was refused", async () => {
    const server = fakeServer();
    const store = memoryStore({ "2027-03-07": atNine(3) });
    const said: string[] = [];
    const tabs = ["one tab", "the other"].map((tab) =>
      start(server.transport, store, { onRefused: () => said.push(tab) }),
    );
    for (const tab of tabs) await vi.waitFor(() => expect(tab.state().answer).not.toBeNull());
    expect(said).toEqual(["one tab"]);
    expect(tabs.map((tab) => tab.state().pending)).toEqual([{}, {}]);
  });

  it("sends a retried count with the time it was set at", async () => {
    const server = fakeServer();
    let clock = NINE;
    const sync = start(server.transport, memoryStore(), {}, { now: () => clock });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    server.online = false;
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));

    clock += 3_600_000;
    server.online = true;
    sync.refresh();
    await vi.waitFor(() => expect(server.counts.get(TODAY)).toEqual(atNine(1)));
  });

  it.each(SERVER_TROUBLE)("keeps a count the server answered with %s and sends it again", async (_, response) => {
    const server = fakeServer();
    const store = memoryStore();
    const refused: string[] = [];
    const sync = start(server.transport, store, { onRefused: (day) => refused.push(day) }, { retryMs: 200 });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    const { sendDay } = server.transport;
    const failing = answeredWith(response);
    server.transport.sendDay = () => {
      server.transport.sendDay = sendDay;
      return failing();
    };

    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(store.saved).toEqual({ [TODAY]: { bottles: 1, setAt: expect.any(Number) } });
    await vi.waitFor(() => expect(server.writes).toEqual([[TODAY, 1]]));
    expect(sync.state().pending).toEqual({});
    expect(refused).toEqual([]);
  });

  it.each([
    ["JSON that lacks a field", lacksAField, "Orangery sent an answer this page doesn't understand. Reload it."],
    ["a page of HTML", () => new Response("<html>Sign in to the hotel</html>"), undefined],
    ["a body cut off", cutOff, undefined],
    ["a body that ends too early", () => new Response('{"today":'), undefined],
  ])("keeps a count the server answered 200 with %s, and knows what helps", async (_, response, helps) => {
    const server = fakeServer();
    const store = memoryStore();
    const sync = start(server.transport, store);
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    server.transport.sendDay = answeredWith(response);

    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(sync.state().unreadable?.message).toBe(helps);
    expect(store.saved).toEqual({ [TODAY]: { bottles: 1, setAt: expect.any(Number) } });
  });

  it("only waits again once the next try finds no network, and forgets both with an answer it can read", async () => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore());
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    const { sendDay } = server.transport;
    server.transport.sendDay = answeredWith(lacksAField);
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().unreadable).not.toBeNull());

    server.transport.sendDay = sendDay;
    server.online = false;
    sync.refresh();
    await vi.waitFor(() => expect(sync.state()).toMatchObject({ waiting: true, unreadable: null }));

    server.transport.sendDay = answeredWith(lacksAField);
    sync.refresh();
    await vi.waitFor(() => expect(sync.state().unreadable).not.toBeNull());

    server.transport.sendDay = sendDay;
    server.online = true;
    sync.refresh();
    await vi.waitFor(() => expect(sync.state()).toMatchObject({ waiting: false, unreadable: null, pending: {} }));
    expect(server.writes).toEqual([[TODAY, 1]]);
  });

  it("knows what helps a tap made while Today was answered with JSON that lacks a field", async () => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore());
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    server.transport.fetchToday = answeredWith(lacksAField);
    sync.refresh();
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(sync.state().unreadable?.message).toMatch(/Reload it/);
  });

  it.each(TODAY_TROUBLE)("sends a tap made while Today was answered with %s", async (_, response) => {
    const server = fakeServer();
    const sync = start(server.transport, memoryStore(), {}, { retryMs: 200 });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    const { fetchToday } = server.transport;
    const failing = answeredWith(response);
    server.transport.fetchToday = () => {
      server.transport.fetchToday = fetchToday;
      return failing();
    };

    sync.refresh();
    sync.set(TODAY, 1);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));
    expect(server.writes).toEqual([]);
    await vi.waitFor(() => expect(server.writes).toEqual([[TODAY, 1]]));
  });

  describe("while the session is somebody else's", () => {
    const refused = answeredWith(errorBody(409, "other_account"));

    it("keeps the count and tries again later, without a word about it", async () => {
      vi.useFakeTimers({ now: NINE });
      const server = fakeServer();
      const { sendDay } = server.transport;
      const store = memoryStore();
      const said: string[] = [];
      const sync = createDaySync(server.transport, store, { onRefused: (day) => said.push(day) });
      syncs.push(sync);
      sync.refresh();
      await vi.advanceTimersByTimeAsync(0);
      server.transport.sendDay = refused;
      sync.set(TODAY, 1);
      await vi.advanceTimersByTimeAsync(0);
      expect(sync.state()).toMatchObject({ waiting: true, pending: { [TODAY]: { bottles: 1 } } });
      expect(store.saved).toEqual({ [TODAY]: atNine(1) });

      server.transport.sendDay = sendDay;
      await vi.advanceTimersByTimeAsync(29_999);
      expect(server.writes).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(server.writes).toEqual([[TODAY, 1]]);
      expect(sync.state().waiting).toBe(false);
      expect(said).toEqual([]);
    });

    it("has nothing to say on a page that has no boxes yet", async () => {
      vi.useFakeTimers({ now: NINE });
      const server = fakeServer();
      const { fetchToday } = server.transport;
      server.transport.fetchToday = refused;
      const sync = start(server.transport, memoryStore());
      await vi.advanceTimersByTimeAsync(0);
      expect(sync.state()).toMatchObject({ answer: null, loadError: null });
      server.transport.fetchToday = fetchToday;
      await vi.advanceTimersByTimeAsync(30_000);
      expect(sync.state().answer?.today).toBe(TODAY);
    });
  });

  it("doesn't ask for Today again once the session has ended", async () => {
    let asked = 0;
    const fetchToday = () => {
      asked += 1;
      return Promise.reject(new ApiError(401, "signed_out", "Sign in again."));
    };
    start({ ...fakeServer().transport, fetchToday }, memoryStore(), {}, { retryMs: 5 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(asked).toBe(1);
  });

  it("moves to the new day by itself when midnight passes offline", async () => {
    const server = fakeServer();
    let clock = dayStart(TODAY) + 10 * 3_600_000;
    const sync = start(server.transport, memoryStore(), {}, { now: () => clock });
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());
    sync.set(TODAY, 4);
    await vi.waitFor(() => expect(sync.state().answer?.bottles).toBe(4));

    server.online = false;
    clock = dayStart("2027-03-11") + 1_000;
    sync.refresh();
    await vi.waitFor(() => expect(sync.state().answer?.today).toBe("2027-03-11"));
    expect(sync.state().answer).toMatchObject({ bottles: 0, streak: 1 });
    expect(sync.state().answer?.week.at(-2)).toMatchObject({ day: TODAY, bottles: 4 });
  });

  it("reports a first answer that can't be loaded", async () => {
    const server = fakeServer();
    server.online = false;
    const sync = start(server.transport, memoryStore());
    await vi.waitFor(() => expect(sync.state().loadError?.code).toBe("network"));
    expect(sync.state().answer).toBeNull();
  });
});

describe("a day the server fails on", () => {
  const YESTERDAY = addDays(TODAY, -1);
  const lastNight: Count = { bottles: 4, setAt: dayStart(TODAY) - 3_600_000 };
  const failsInside = () => Promise.reject(new ApiError(500, "internal", "Something went wrong on the server."));
  const RETRY_MS = 30_000;

  /**
   * A page opened at nine with these counts waiting, on a server that fails on every write of `failingDay` until it is
   * `well`. `tried` has the day of every write, and `states` what the page was given.
   */
  function pageOnFailingServer(failingDay: string, waiting: Pending, fail: () => Promise<never> = failsInside) {
    vi.useFakeTimers({ now: NINE });
    const server = { ...fakeServer(), well: false };
    const store = memoryStore(waiting);
    const tried: string[] = [];
    const states: SyncState[] = [];
    const { sendDay } = server.transport;
    server.transport.sendDay = (day, count) => {
      tried.push(day);
      return day === failingDay && !server.well ? fail() : sendDay(day, count);
    };
    const sync = start(server.transport, store, {}, { retryMs: RETRY_MS });
    sync.subscribe(() => states.push(sync.state()));
    return { server, store, sync, tried, states };
  }

  it("holds up no other day, and its count goes up once the server is well", async () => {
    const { server, store, sync, tried, states } = pageOnFailingServer(YESTERDAY, {
      [YESTERDAY]: lastNight,
      [TODAY]: atNine(2),
    });
    const afterEachTry: unknown[] = [];
    const look = () => afterEachTry.push({ tries: tried.length, sent: server.counts.get(TODAY), waits: store.saved });
    await vi.advanceTimersByTimeAsync(0);
    look();
    states.length = 0;
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    look();
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    look();
    const waits = { [YESTERDAY]: lastNight };
    expect(afterEachTry).toEqual([
      { tries: 2, sent: atNine(2), waits },
      { tries: 3, sent: atNine(2), waits },
      { tries: 4, sent: atNine(2), waits },
    ]);
    expect(tried).toEqual([YESTERDAY, TODAY, YESTERDAY, YESTERDAY]);
    expect(states.length).toBeGreaterThan(0);
    expect(states.filter(({ waiting }) => !waiting)).toEqual([]);
    expect(sync.state()).toMatchObject({ answer: { today: TODAY, bottles: 2 }, pending: waits, loadError: null });

    server.well = true;
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(server.counts.get(YESTERDAY)).toEqual(lastNight);
    expect(store.saved).toEqual({});
    expect(sync.state()).toMatchObject({ waiting: false, pending: {} });
  });

  it.each([
    ["no network", () => Promise.reject(new ApiError(0, "network", "offline"))],
    ["a 502 page", answeredWith(() => new Response("<html>Bad gateway</html>", { status: 502 }))],
    ["a 500 page that isn't the server's", answeredWith(() => new Response("<html>Error</html>", { status: 500 }))],
    ["a 429", answeredWith(errorBody(429, "rate_limited"))],
    ["an answer cut off", answeredWith(cutOff)],
    ["an answer that lacks a field", answeredWith(lacksAField)],
  ])("is the only one tried after %s", async (_, fail) => {
    const { store, sync, tried } = pageOnFailingServer(YESTERDAY, { [YESTERDAY]: lastNight, [TODAY]: atNine(2) }, fail);
    await vi.advanceTimersByTimeAsync(RETRY_MS - 1);
    expect(sync.state().waiting).toBe(true);
    expect(tried).toEqual([YESTERDAY]);
    expect(store.saved).toEqual({ [YESTERDAY]: lastNight, [TODAY]: atNine(2) });
  });

  it("gets a newer tap at once, in the same run", async () => {
    const { server, store, sync, tried } = pageOnFailingServer(TODAY, { [TODAY]: atNine(1) });
    const { fetchToday } = server.transport;
    server.transport.fetchToday = async () => {
      server.transport.fetchToday = fetchToday;
      const answer = await fetchToday();
      server.well = true;
      sync.set(TODAY, 2);
      return answer;
    };
    await vi.advanceTimersByTimeAsync(0);
    expect(tried).toEqual([TODAY, TODAY]);
    expect(server.writes).toEqual([[TODAY, 2]]);
    expect(store.saved).toEqual({});
    expect(sync.state()).toMatchObject({ waiting: false, pending: {} });
  });

  it("no longer counts as waiting once another tab has sent its count", async () => {
    const { server, store, sync, tried } = pageOnFailingServer(YESTERDAY, { [YESTERDAY]: lastNight });
    const { fetchToday } = server.transport;
    server.transport.fetchToday = () => {
      store.save({});
      return fetchToday();
    };
    await vi.advanceTimersByTimeAsync(0);
    expect(sync.state()).toMatchObject({ pending: {}, answer: { today: TODAY } });
    await vi.advanceTimersByTimeAsync(2 * RETRY_MS);
    expect(tried).toEqual([YESTERDAY]);
    sync.set(TODAY, 1);
    expect(sync.state()).toMatchObject({ waiting: false, pending: { [TODAY]: { bottles: 1 } } });
  });
});

describe("a count that the browser doesn't store", () => {
  const YESTERDAY = addDays(TODAY, -1);
  const lastNight: Count = { bottles: 4, setAt: dayStart(TODAY) - 3_600_000 };
  const RETRY_MS = 30_000;

  /**
   * A page opened at nine in a browser with no room, where last night's count is stored. `makeRoom` gives the browser
   * room again, `stored` is what it has of the counts, and `states` what the page was given.
   */
  async function pageWithoutRoom(server: ReturnType<typeof fakeServer>, mayAsk = true) {
    vi.useFakeTimers({ now: NINE });
    const storage = testStorage({ waits: JSON.stringify({ [YESTERDAY]: lastNight }), other: "o".repeat(900) });
    storage.fill();
    const kept = { askedOn: TODAY, answer: server.answer() };
    const states: SyncState[] = [];
    const sync = start(
      server.transport,
      storedPending("waits", storage),
      {},
      {
        retryMs: RETRY_MS,
        answers: { load: () => kept, save: () => undefined },
        mayAsk: () => mayAsk,
      },
    );
    sync.subscribe(() => states.push(sync.state()));
    await vi.advanceTimersByTimeAsync(0);
    return {
      sync,
      states,
      makeRoom: () => storage.removeItem("other"),
      fillAgain: () => storage.fill(),
      stored: () => JSON.parse(storage.getItem("waits") ?? "{}") as Pending,
    };
  }

  it("isn't saved while it waits, though an older day's is stored", async () => {
    const server = fakeServer();
    server.online = false;
    const { sync, stored } = await pageWithoutRoom(server);
    expect(sync.state()).toMatchObject({ waiting: true, unsaved: false });
    sync.set(TODAY, 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(sync.state()).toMatchObject({ waiting: true, unsaved: true });
    expect(stored()).toEqual({ [YESTERDAY]: lastNight });
  });

  it("is never called unsaved when it goes up at once", async () => {
    const server = fakeServer();
    const { sync, states, fillAgain, stored } = await pageWithoutRoom(server);
    fillAgain(); // Last night's count went up, which left room for today's.
    sync.set(TODAY, 1);
    expect(stored()).toEqual({});
    await vi.advanceTimersByTimeAsync(0);
    expect(server.writes).toEqual([
      [YESTERDAY, 4],
      [TODAY, 1],
    ]);
    expect(states.length).toBeGreaterThan(0);
    expect(states.filter(({ unsaved }) => unsaved)).toEqual([]);
  });

  it.each([
    ["can't reach the server", true],
    ["doesn't know yet whose session it has", false],
  ])("is saved by the first retry that finds room, on a page that %s", async (_, mayAsk) => {
    const server = fakeServer();
    server.online = false;
    const { sync, makeRoom, stored } = await pageWithoutRoom(server, mayAsk);
    sync.set(TODAY, 1);
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(sync.state().unsaved).toBe(true);

    makeRoom();
    await vi.advanceTimersByTimeAsync(RETRY_MS - 1);
    expect(sync.state().unsaved).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(sync.state()).toMatchObject({ waiting: true, unsaved: false });
    expect(stored()).toEqual({ [YESTERDAY]: lastNight, [TODAY]: atNine(1) });
    expect(server.writes).toEqual([]);
  });

  it("is saved within 30 seconds, also when the page has asked for Today in between", async () => {
    const server = fakeServer();
    server.online = false;
    const { sync, makeRoom } = await pageWithoutRoom(server);
    sync.set(TODAY, 1);
    await vi.advanceTimersByTimeAsync(0);
    makeRoom();
    await vi.advanceTimersByTimeAsync(20_000);
    sync.poll();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(sync.state()).toMatchObject({ waiting: true, unsaved: false });
  });
});

describe("a page still open when its day is over", () => {
  const TOMORROW = "2027-03-11";
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;

  /** A page that has shown TODAY, with four bottles, since nine in the evening; its clock is `clockIsOff` from the server's. */
  async function fromLastNight(clockIsOff = 0) {
    const server = fakeServer();
    server.counts.set(TODAY, { bottles: 4, setAt: dayStart(TODAY) });
    const store = memoryStore();
    let clock = dayStart(TODAY) + 21 * HOUR + clockIsOff;
    const sync = start(server.transport, store, {}, { now: () => clock });
    await vi.waitFor(() => expect(sync.state().answer).toMatchObject({ today: TODAY, bottles: 4, streak: 1 }));
    /** Half past seven in the morning, `days` days later. */
    const morning = (days = 1) => {
      server.today = addDays(TODAY, days);
      clock = dayStart(server.today) + 7.5 * HOUR + clockIsOff;
    };
    return { server, store, sync, morning };
  }

  it("shows the new day as soon as it is woken, and a tap on yesterday's boxes takes nothing back", async () => {
    const { server, store, sync, morning } = await fromLastNight();
    morning();
    sync.refresh();
    expect(sync.state().answer).toMatchObject({ today: TOMORROW, bottles: 0, streak: 1 });
    sync.set(TODAY, 3);
    expect(store.saved).toEqual({});
    await vi.waitFor(() => expect(sync.state().answer?.setAt).toHaveProperty(TODAY));
    expect(server.writes).toEqual([]);
    expect(server.counts.get(TODAY)?.bottles).toBe(4);

    sync.set(TOMORROW, 1);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes).toEqual([[TOMORROW, 1]]);
    expect(sync.state().answer).toMatchObject({ today: TOMORROW, bottles: 1, streak: 1 });
  });

  it.each([
    ["moves first when its window gets the focus", "focus", addDays(TODAY, 1)],
    ["only asks when its minute comes round", "poll", TODAY],
  ] as const)("%s", async (_, how, day) => {
    const server = fakeServer();
    const clock = { now: NINE };
    const sync = start(server.transport, memoryStore(), {}, { now: () => clock.now });
    await vi.waitFor(() => expect(sync.state().answer?.today).toBe(TODAY));
    clock.now += 24 * 3_600_000;
    sync[how]();
    // Before the server has answered.
    expect(sync.state().answer?.today).toBe(day);
  });

  it("moves at a tap when it was never hidden, counts nothing and asks for the new day", async () => {
    const { server, store, sync, morning } = await fromLastNight();
    morning();
    server.counts.set(TOMORROW, { bottles: 2, setAt: dayStart(TOMORROW) + 7 * HOUR });
    sync.set(TODAY, 3);
    expect(sync.state().answer).toMatchObject({ today: TOMORROW, bottles: 0 });
    expect(store.saved).toEqual({});
    await vi.waitFor(() => expect(sync.state().answer?.bottles).toBe(2));
    expect(server.writes).toEqual([]);
  });

  it.each([
    ["a day ahead", DAY],
    ["a day behind", -DAY],
    ["right", 0],
  ])("takes a tap for the server's day, tonight and in the morning, when its clock is %s", async (_, clockIsOff) => {
    const { server, sync, morning } = await fromLastNight(clockIsOff);
    sync.set(TODAY, 3);
    await vi.waitFor(() => expect(server.writes).toEqual([[TODAY, 3]]));

    morning();
    sync.set(TODAY, 2);
    expect(sync.state().answer).toMatchObject({ today: TOMORROW, bottles: 0 });
    sync.set(TOMORROW, 1);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes).toEqual([
      [TODAY, 3],
      [TOMORROW, 1],
    ]);
  });

  it("moves a page that is two days old by two days", async () => {
    const { server, sync, morning } = await fromLastNight();
    morning(2);
    server.online = false;
    sync.refresh();
    const { answer } = sync.state();
    expect(answer).toMatchObject({ today: "2027-03-12", bottles: 0, streak: 0 });
    expect(answer?.week.slice(-3)).toMatchObject([{ bottles: 4 }, { bottles: 0 }, { bottles: 0 }]);
    sync.set(TODAY, 3);
    expect(sync.state().pending).toEqual({});
  });

  it("still sends the count that waited for yesterday", async () => {
    const { server, sync, morning } = await fromLastNight();
    server.online = false;
    sync.set(TODAY, 3);
    await vi.waitFor(() => expect(sync.state().waiting).toBe(true));

    morning();
    server.online = true;
    sync.refresh();
    expect(sync.state().answer?.today).toBe(TOMORROW);
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    expect(server.writes).toEqual([[TODAY, 3]]);
  });

  it("leaves today's count of another tab alone and shows it", async () => {
    const { server, store, sync, morning } = await fromLastNight();
    morning();
    server.online = false;
    const today = { [TOMORROW]: { bottles: 1, setAt: dayStart(TOMORROW) + 7 * HOUR } };
    store.save(today);
    sync.set(TODAY, 3);
    expect(store.saved).toEqual(today);
    expect(sync.state()).toMatchObject({ answer: { today: TOMORROW }, pending: today });
  });

  it.each([
    ["just before its own midnight answered just after the server's", -5, TOMORROW],
    ["just after its own midnight answered just before the server's", 5, TODAY],
  ])("isn't a day out in the morning when it last asked %s", async (_, afterMidnight, serverDay) => {
    const server = fakeServer();
    server.today = serverDay;
    let clock = dayStart(TOMORROW) + afterMidnight;
    const sync = start(server.transport, memoryStore(), {}, { now: () => clock });
    await vi.waitFor(() => expect(sync.state().answer?.today).toBe(serverDay));

    server.today = TOMORROW;
    server.online = false;
    clock = dayStart(TOMORROW) + 7.5 * HOUR;
    sync.refresh();
    expect(sync.state().answer?.today).toBe(TOMORROW);
  });

  it("asks less and less often while its clock is ahead, and soon again once the day has turned", async () => {
    vi.useFakeTimers({ now: dayStart(TOMORROW) + 9 * HOUR });
    const server = fakeServer();
    const { fetchToday } = server.transport;
    let asked = 0;
    server.transport.fetchToday = () => {
      asked += 1;
      return fetchToday();
    };
    const sync = start(server.transport, memoryStore());
    await vi.advanceTimersByTimeAsync(600_000);
    expect(asked).toBeGreaterThan(1);
    expect(asked).toBeLessThan(10);
    sync.set(TODAY, 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(server.writes).toEqual([[TODAY, 1]]);

    await vi.advanceTimersByTimeAsync(13 * HOUR);
    asked = 0;
    await vi.advanceTimersByTimeAsync(2 * HOUR);
    expect(asked).toBe(2);

    server.today = TOMORROW;
    await vi.advanceTimersToNextTimerAsync();
    expect(sync.state().answer?.today).toBe(TOMORROW);
    asked = 0;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked).toBe(1);
  });

  it("waits at midnight for the server's day to turn when its own clock is three seconds ahead", async () => {
    vi.useFakeTimers({ now: dayStart(TOMORROW) - 10_000 });
    const server = fakeServer();
    const sync = start(server.transport, memoryStore());
    const shown = new Set();
    sync.subscribe(() => shown.add(sync.state().answer?.today));
    await vi.advanceTimersByTimeAsync(12_000);
    expect([...shown]).toEqual([TODAY]);

    server.today = TOMORROW;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sync.state().answer?.today).toBe(TOMORROW);
  });
});

describe("the answer kept for a page that opens without the server", () => {
  const DAY = 86_400_000;

  /** A server with two bottles for TODAY, and the store that a page kept its answer in by a clock `clockIsOff` from it. */
  async function visited(clockIsOff = 0) {
    const server = fakeServer();
    server.counts.set(TODAY, atNine(2));
    const answers: AnswerStore & { kept: ReturnType<AnswerStore["load"]> } = {
      kept: null,
      load: () => answers.kept,
      save: (kept) => {
        answers.kept = kept;
      },
    };
    const clock = { now: NINE + clockIsOff };
    const open = (pending: Pending = {}) =>
      start(server.transport, memoryStore(pending), {}, { now: () => clock.now, answers });
    const first = open();
    await vi.waitFor(() => expect(first.state().answer?.bottles).toBe(2));
    first.stop();
    return { server, answers, clock, open };
  }

  it("isn't shown while the server is being asked, so no tap counts from an old number", async () => {
    const { server, open } = await visited();
    server.counts.set(TODAY, { bottles: 3, setAt: NINE + 1 });
    const page = open();
    expect(page.state().answer).toBeNull();
    await vi.waitFor(() => expect(page.state().answer?.bottles).toBe(3));
  });

  it("is what the page starts from when the count it sends first finds no network", async () => {
    const { server, open } = await visited();
    server.online = false;
    const page = open({ [TODAY]: { bottles: 3, setAt: NINE + 1 } });
    await vi.waitFor(() => expect(page.state()).toMatchObject({ waiting: true, answer: { bottles: 2 } }));
    expect(page.state().loadError).toBeNull();

    server.online = true;
    page.refresh();
    await vi.waitFor(() => expect(page.state()).toMatchObject({ waiting: false, answer: { bottles: 3 } }));
  });

  it("says that the server can't be reached when a count waits and no answer was kept", async () => {
    const server = fakeServer();
    server.online = false;
    const page = start(server.transport, memoryStore({ [TODAY]: atNine(1) }));
    await vi.waitFor(() => expect(page.state().loadError?.code).toBe("network"));
  });

  it.each([
    ["a day ahead", DAY],
    ["a day behind", -DAY],
    ["right", 0],
  ])("moves by the days since it was asked for when the clock is %s", async (_, clockIsOff) => {
    const { server, clock, open } = await visited(clockIsOff);
    server.online = false;
    const sameDay = open();
    await vi.waitFor(() => expect(sameDay.state().answer).toMatchObject({ today: TODAY, bottles: 2 }));
    clock.now += 2 * DAY;
    const later = open();
    await vi.waitFor(() => expect(later.state().answer).toMatchObject({ today: "2027-03-12", bottles: 0 }));
    expect(later.state().answer?.week.at(-3)).toMatchObject({ day: TODAY, bottles: 2 });
  });

  it("isn't replaced by an answer that reaches a page that was left", async () => {
    const { server, answers, open } = await visited();
    server.counts.set(TODAY, { bottles: 3, setAt: NINE + 1 });
    open().stop();
    await new Promise((resolve) => setTimeout(resolve));
    expect(answers.kept?.answer.bottles).toBe(2);
  });
});

describe("storedPending", () => {
  function fakeStorage(): Storage {
    const items = new Map<string, string>();
    return {
      get length() {
        return items.size;
      },
      clear: () => items.clear(),
      getItem: (key) => items.get(key) ?? null,
      key: (index) => [...items.keys()][index] ?? null,
      removeItem: (key) => items.delete(key),
      setItem: (key, value) => items.set(key, value),
    };
  }

  it("keeps counts between pages and forgets the key when nothing waits", () => {
    const storage = fakeStorage();
    storedPending("k", storage).save({ [TODAY]: atNine(2) });
    expect(storedPending("k", storage).load()).toEqual({ [TODAY]: atNine(2) });
    storedPending("k", storage).save({});
    expect(storage.getItem("k")).toBeNull();
  });

  it("reads a broken entry as nothing waiting", () => {
    const storage = fakeStorage();
    storage.setItem("k", "not json");
    expect(storedPending("k", storage).load()).toEqual({});
    storage.setItem("k", JSON.stringify({ [TODAY]: "two", someday: 2, "2027-03-09": atNine(3) }));
    expect(storedPending("k", storage).load()).toEqual({ "2027-03-09": atNine(3) });
  });

  it("sends a plain number from before the set times as a count from the start of its day", async () => {
    const storage = fakeStorage();
    storage.setItem("k", JSON.stringify({ [TODAY]: 3 }));
    const server = fakeServer();
    const sync = start(server.transport, storedPending("k", storage));
    await vi.waitFor(() => expect(sync.state().pending).toEqual({}));
    // Midnight in Bucharest, two hours ahead of UTC in winter.
    expect(server.counts.get(TODAY)).toEqual({ bottles: 3, setAt: Date.parse("2027-03-09T22:00:00Z") });
    expect(storage.getItem("k")).toBeNull();
  });

  it("sends a plain number that a tab from before the set times writes while this page is open", async () => {
    const storage = fakeStorage();
    const server = fakeServer();
    const sync = start(server.transport, storedPending("k", storage));
    await vi.waitFor(() => expect(sync.state().answer).not.toBeNull());

    storage.setItem("k", JSON.stringify({ [TODAY]: 3 }));
    sync.refresh();
    expect(sync.state().pending[TODAY]?.bottles).toBe(3);
    await vi.waitFor(() => expect(sync.state().answer?.bottles).toBe(3));
    expect(storage.getItem("k")).toBeNull();
  });
});
