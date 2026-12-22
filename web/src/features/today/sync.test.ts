import { dayStart, todaySchema, type Today } from "@orangery/shared";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "../../lib/api";
import type { Pending } from "./model";
import { createDaySync, storedPending, type DaySync, type PendingStore } from "./sync";

const TODAY = "2027-03-10";

/** A stand-in for the API: it keeps counts by day, refuses closed days, and can drop off the network. */
function fakeServer(today = TODAY) {
  const counts = new Map<string, number>();
  const server = {
    online: true,
    writes: [] as [string, number][],
    answer(): Today {
      return todayAnswer(today, "2027-03-01", (day) => counts.get(day) ?? 0);
    },
    transport: {
      fetchToday: () => {
        if (!server.online) return Promise.reject(new ApiError(0, "network", "offline"));
        return Promise.resolve(server.answer());
      },
      sendDay: (day: string, bottles: number) => {
        if (!server.online) return Promise.reject(new ApiError(0, "network", "offline"));
        if (day < "2027-03-09") return Promise.reject(new ApiError(409, "day_closed", "closed"));
        server.writes.push([day, bottles]);
        counts.set(day, bottles);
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
    expect(store.saved).toEqual({ [TODAY]: 1 });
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
    const sync = start(server.transport, memoryStore({ "2027-03-09": 4, [TODAY]: 2 }));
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
    const sync = start(server.transport, memoryStore({ "2027-03-07": 3 }), {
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
    expect(store.saved).toEqual({ [TODAY]: 1 });
    await vi.waitFor(() => expect(server.writes).toEqual([[TODAY, 1]]));
    expect(sync.state().pending).toEqual({});
    expect(refused).toEqual([]);
  });

  it.each(SERVER_TROUBLE)("sends a tap made while Today was answered with %s", async (_, response) => {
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
    storedPending("k", storage).save({ [TODAY]: 2 });
    expect(storedPending("k", storage).load()).toEqual({ [TODAY]: 2 });
    storedPending("k", storage).save({});
    expect(storage.getItem("k")).toBeNull();
  });

  it("reads a broken entry as nothing waiting", () => {
    const storage = fakeStorage();
    storage.setItem("k", "not json");
    expect(storedPending("k", storage).load()).toEqual({});
    storage.setItem("k", JSON.stringify({ [TODAY]: "two", "2027-03-09": 3 }));
    expect(storedPending("k", storage).load()).toEqual({ "2027-03-09": 3 });
  });
});
