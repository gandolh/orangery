import { dayStart, todaySchema, type Today } from "@orangery/shared";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "../../lib/api";
import type { Count, Pending } from "./model";
import { createDaySync, storedPending, type DaySync, type PendingStore } from "./sync";

const TODAY = "2027-03-10";

/** 9 in the morning on TODAY, and a count set then. */
const NINE = dayStart(TODAY) + 9 * 3_600_000;
const atNine = (bottles: number): Count => ({ bottles, setAt: NINE });

/** A stand-in for the API: it keeps counts by day, refuses closed days and older counts, and can drop off the network. */
function fakeServer(today = TODAY) {
  const counts = new Map<string, Count>();
  const server = {
    online: true,
    writes: [] as [string, number][],
    counts,
    answer(): Today {
      return {
        ...todayAnswer(today, "2027-03-01", (day) => counts.get(day)?.bottles ?? 0),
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
        if (day < "2027-03-09") return Promise.reject(new ApiError(409, "day_closed", "closed"));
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
  };
  return store;
}

const syncs: DaySync[] = [];
afterEach(() => {
  for (const sync of syncs.splice(0)) sync.stop();
  vi.unstubAllGlobals();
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
