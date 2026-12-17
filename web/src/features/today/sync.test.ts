import { dayStart, type Today } from "@orangery/shared";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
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
});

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
