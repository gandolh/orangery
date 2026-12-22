import { dayStart, type DayWriteResult, type Today } from "@orangery/shared";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import type { Count, Pending } from "./model";
import { createDaySync, type DaySync, type PendingStore, type SyncOptions } from "./sync";

// The paths TLC found in the model of the day sync (.claude/skills/verify-day-sync), walked on the real code. Each
// broken rule is an `it.fails`: it turns red on the day its fix lands, and then loses the `.fails`.

const TODAY = "2027-03-10";

/** How long a test waits for a retry that the page starts by itself. */
const soon = { timeout: 200, interval: 10 };

interface HeldRequest {
  /** "GET" or "PUT 2". */
  what: string;
  /** The server does the work; the answer is still on its way. */
  reachesTheServer(): void;
  /** The answer reaches the page, and the page does what it does with it. */
  isAnswered(): Promise<void>;
  /** The answer is cut off on its way: apiRequest can't read it, whatever the server did. */
  isCutOff(): Promise<void>;
  /** The page loses the network before the answer. */
  losesTheNetwork(): Promise<void>;
}

/** Lets the promises that are ready run to their end. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

/**
 * A stand-in for the API that holds each request until the test says what becomes of it. Like the real one, it refuses
 * a count that was set before the one it has.
 */
function heldServer() {
  const counts = new Map<string, Count>();
  const held: HeldRequest[] = [];
  let holding = true;
  const answer = (): Today => ({
    ...todayAnswer(TODAY, "2027-03-01", (day) => counts.get(day)?.bottles ?? 0),
    setAt: Object.fromEntries([...counts].map(([day, { setAt }]) => [day, setAt])),
  });

  function hold<T>(what: string, work: () => T): Promise<T> {
    if (!holding) return new Promise((resolve) => resolve(work()));
    return new Promise<T>((resolve, reject) => {
      let sendAnswer: (() => void) | undefined;
      const reachesTheServer = () => {
        if (sendAnswer !== undefined) return;
        try {
          const result = work();
          sendAnswer = () => resolve(result);
        } catch (refusal) {
          sendAnswer = () => reject(refusal);
        }
      };
      const fail = (error: ApiError) => {
        reject(error);
        return settle();
      };
      held.push({
        what,
        reachesTheServer,
        isAnswered() {
          reachesTheServer();
          sendAnswer?.();
          return settle();
        },
        isCutOff: () => fail(new ApiError(200, "bad_response", "cut off")),
        losesTheNetwork: () => fail(new ApiError(0, "network", "offline")),
      });
    });
  }

  return {
    count: () => counts.get(TODAY)?.bottles ?? 0,
    /** The oldest request the test hasn't taken yet. */
    next(): HeldRequest {
      const request = held.shift();
      if (request === undefined) throw new Error("no page has asked for anything");
      return request;
    },
    /** From here on every request is answered at once. */
    answersAtOnce() {
      holding = false;
    },
    transport: {
      fetchToday: () => hold("GET", answer),
      sendDay: (day: string, count: Count): Promise<DayWriteResult> =>
        hold(`PUT ${count.bottles}`, () => {
          if (count.setAt < (counts.get(day)?.setAt ?? 0)) throw new ApiError(409, "older_count", "older");
          counts.set(day, count);
          return { today: answer(), cheer: null };
        }),
    },
  };
}

/** One browser's localStorage: two pages over one of these are two tabs, or a page and the one that replaced it. */
function browser(): PendingStore & { waiting: Pending } {
  const store = {
    waiting: {} as Pending,
    load: () => store.waiting,
    save: (pending: Pending) => {
      store.waiting = pending;
    },
  };
  return store;
}

const pages: DaySync[] = [];
afterEach(() => {
  for (const page of pages.splice(0)) page.stop();
});

/** Every device's clock, right to the millisecond: each look at it is later than the one before. */
let clock = dayStart(TODAY) + 9 * 3_600_000;
const now = () => (clock += 1);

function openPage(server: ReturnType<typeof heldServer>, store: PendingStore, options?: SyncOptions): DaySync {
  const page = createDaySync(server.transport, store, {}, { now, ...options });
  pages.push(page);
  page.refresh();
  return page;
}

describe("two devices: a count from the morning, sent in the evening", () => {
  async function walk() {
    const server = heldServer();
    const phone = openPage(server, browser());
    await server.next().isAnswered();
    phone.set(TODAY, 1);
    await server.next().losesTheNetwork();

    const laptop = openPage(server, browser());
    await server.next().isAnswered();
    laptop.set(TODAY, 1);
    await server.next().isAnswered();
    laptop.set(TODAY, 2);
    await server.next().isAnswered();
    const atNoon = server.count();

    phone.refresh();
    const evening = server.next();
    await evening.isAnswered();
    return { atNoon, sentInTheEvening: evening.what, atNight: server.count() };
  }

  it("sends the morning's count after the laptop's two", async () => {
    expect(await walk()).toMatchObject({ atNoon: 2, sentInTheEvening: "PUT 1" });
  });

  it("keeps the newer count", async () => {
    expect((await walk()).atNight).toBe(2);
  });
});

describe("a count set while an earlier one is on its way", () => {
  async function walk() {
    const server = heldServer();
    const store = browser();
    const page = openPage(server, store, { retryMs: 5 });
    await server.next().isAnswered();
    page.set(TODAY, 1);
    page.set(TODAY, 2);
    const first = server.next();
    const waited = store.waiting;
    first.reachesTheServer();
    server.answersAtOnce();
    await first.isCutOff();
    return { server, cutOff: first.what, waited };
  }

  it("waits when the first one's answer can't be read", async () => {
    expect(await walk()).toMatchObject({ cutOff: "PUT 1", waited: { [TODAY]: { bottles: 2 } } });
  });

  it("is still sent", async () => {
    const { server } = await walk();
    await vi.waitFor(() => expect(server.count()).toBe(2), soon);
  });
});

describe("a page left for Plants while its count is on the way", () => {
  async function walk() {
    const server = heldServer();
    const store = browser();
    const first = openPage(server, store);
    await server.next().isAnswered();
    first.set(TODAY, 1);
    const late = server.next();
    first.stop();

    const second = openPage(server, store);
    second.set(TODAY, 2);
    const waited = store.waiting;
    await late.isAnswered();
    const waitsAfter = store.waiting;
    second.stop();

    server.answersAtOnce();
    openPage(server, store);
    await settle();
    return { late: late.what, waited, waitsAfter, atTheEnd: server.count() };
  }

  it("gets its answer after the next page has set a newer count", async () => {
    expect(await walk()).toMatchObject({ late: "PUT 1", waited: { [TODAY]: { bottles: 2 } } });
  });

  it("leaves the waiting counts alone", async () => {
    expect((await walk()).waitsAfter).toEqual({ [TODAY]: { bottles: 2, setAt: expect.any(Number) } });
  });

  it("loses no count when the next page closes too", async () => {
    expect((await walk()).atTheEnd).toBe(2);
  });
});

describe("two tabs of one browser", () => {
  async function closedTab() {
    const server = heldServer();
    const store = browser();
    const tab = openPage(server, store);
    await server.next().isAnswered();
    tab.set(TODAY, 1);
    server.next();
    openPage(server, store);
    const other = server.next();
    tab.set(TODAY, 2);
    const waited = store.waiting;
    tab.stop();
    await other.isAnswered();

    server.answersAtOnce();
    openPage(server, store);
    await settle();
    return { other: other.what, waited, atTheEnd: server.count() };
  }

  it("has one tab answered for the old count while the other's newer one waits", async () => {
    expect(await closedTab()).toMatchObject({ other: "PUT 1", waited: { [TODAY]: { bottles: 2 } } });
  });

  it("keeps a closed tab's count", async () => {
    expect((await closedTab()).atTheEnd).toBe(2);
  });

  async function sleepingTab() {
    const server = heldServer();
    const store = browser();
    const asleep = openPage(server, store);
    await server.next().isAnswered();
    asleep.set(TODAY, 1);
    await server.next().losesTheNetwork();

    const awake = openPage(server, store);
    await server.next().isAnswered();
    await server.next().isAnswered();
    awake.set(TODAY, 2);
    await server.next().isAnswered();
    const before = server.count();

    asleep.refresh();
    const old = server.next();
    await old.isAnswered();
    return { before, old: old.what, atTheEnd: server.count() };
  }

  it("has a tab wake up and ask for Today, since the other tab has sent its count", async () => {
    expect(await sleepingTab()).toMatchObject({ before: 2, old: "GET" });
  });

  it("brings no old count back", async () => {
    expect((await sleepingTab()).atTheEnd).toBe(2);
  });
});

describe("Today with an answer the page can't read", () => {
  async function tapDuringTheGet() {
    const server = heldServer();
    const store = browser();
    const page = openPage(server, store, { retryMs: 5 });
    await server.next().isAnswered();
    page.refresh();
    const get = server.next();
    page.set(TODAY, 1);
    await get.isCutOff();
    const waits = store.waiting;
    server.answersAtOnce();
    return { server, failed: get.what, waits };
  }

  it("leaves a count waiting that was set meanwhile", async () => {
    expect(await tapDuringTheGet()).toMatchObject({ failed: "GET", waits: { [TODAY]: { bottles: 1 } } });
  });

  it("sends that count without another tap", async () => {
    const { server } = await tapDuringTheGet();
    await vi.waitFor(() => expect(server.count()).toBe(1), soon);
  });

  async function answersLostTwice() {
    const server = heldServer();
    const page = openPage(server, browser(), { retryMs: 5 });
    await server.next().isAnswered();
    page.set(TODAY, 1);
    const put = server.next();
    put.reachesTheServer();
    await put.isCutOff();
    const again = await vi.waitFor(() => server.next(), soon);
    await again.isCutOff();
    server.answersAtOnce();
    return { server, page, failed: [put.what, again.what] };
  }

  it("fails twice after the server took the count", async () => {
    const { server, failed } = await answersLostTwice();
    expect(failed).toEqual(["PUT 1", "PUT 1"]);
    expect(server.count()).toBe(1);
  });

  it("shows the server's count in the end", async () => {
    const { page } = await answersLostTwice();
    await vi.waitFor(() => expect(page.state().answer?.bottles).toBe(1), soon);
  });
});
