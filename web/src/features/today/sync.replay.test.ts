import {
  addDays,
  cheerFor,
  dayStart,
  fullDaysEndingOn,
  isFull,
  stageOf,
  type Cheer,
  type DayWriteResult,
  type Today,
} from "@orangery/shared";
import { testStorage } from "../../testing/storage";
import { todayAnswer } from "../../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import type { Count, Pending } from "./model";
import {
  createDaySync,
  storedPending,
  type AnswerStore,
  type DaySync,
  type PendingStore,
  type SyncEvents,
  type SyncOptions,
} from "./sync";

// The paths TLC found in the model of the day sync (.claude/skills/verify-day-sync), walked on the real code. Each
// broken rule is an `it.fails`: it turns red on the day its fix lands, and then loses the `.fails`.

const TODAY = "2027-03-10";
const TOMORROW = "2027-03-11";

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
  /** The page gets an error with this status, whatever the server did. */
  failsWith(status: number): Promise<void>;
  /** The page gets the server's own 500, whatever the server did. */
  failsInside(): Promise<void>;
  /** The server refuses it, whatever it is, because the session is somebody else's. */
  isSomebodyElses(): Promise<void>;
  /** The page loses the network before the answer. */
  losesTheNetwork(): Promise<void>;
}

/** Lets the promises that are ready run to their end. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

/**
 * A stand-in for the API that holds each request until the test says what becomes of it. Like the real one, it refuses
 * a count that was set before the one it has, a cheer comes only with the write that filled the day, and the plant grows
 * with the full days.
 */
function heldServer(drunk: Record<string, number> = {}) {
  const counts = new Map(
    Object.entries(drunk).map(([day, bottles]): [string, Count] => [day, { bottles, setAt: dayStart(day) }]),
  );
  const held: HeldRequest[] = [];
  let holding = true;
  let today = TODAY;
  const bottlesOn = (day: string) => counts.get(day)?.bottles ?? 0;
  const sill = () => {
    const fullDays = [...counts.values()].filter(({ bottles }) => isFull(bottles)).length;
    return { fullDays, stage: stageOf(fullDays) };
  };
  const answer = (): Today => ({
    ...todayAnswer(today, "2027-03-01", bottlesOn, fullDaysEndingOn(addDays(today, -2), bottlesOn), { sill: sill() }),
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
        failsWith: (status) => fail(new ApiError(status, "bad_response", "not now")),
        failsInside: () => fail(new ApiError(500, "internal", "Something went wrong on the server.")),
        isSomebodyElses: () => fail(new ApiError(409, "other_account", "Not theirs.")),
        losesTheNetwork: () => fail(new ApiError(0, "network", "offline")),
      });
    });
  }

  return {
    count: () => counts.get(TODAY)?.bottles ?? 0,
    /** Another device's count, which was set at `setAt` and has only now reached the server. */
    hearsOf(bottles: number, setAt: number) {
      counts.set(TODAY, { bottles, setAt });
    },
    /** Midnight passes on the server. */
    turnsToTomorrow() {
      today = TOMORROW;
    },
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
          const before = answer();
          const wasFull = isFull(bottlesOn(day));
          counts.set(day, count);
          const after = answer();
          return { today: after, cheer: cheerFor(before, after, !wasFull && isFull(count.bottles)) };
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
    holdsAlone: () => false,
  };
  return store;
}

const pages: DaySync[] = [];
afterEach(() => {
  for (const page of pages.splice(0)) page.stop();
});

/** Every device's clock, right to the millisecond: each look at it is later than the one before. */
const NINE = dayStart(TODAY) + 9 * 3_600_000;
let clock = NINE;
const now = () => (clock += 1);
afterEach(() => {
  clock = NINE;
});

function openPage(
  server: ReturnType<typeof heldServer>,
  store: PendingStore,
  options?: SyncOptions,
  events?: SyncEvents,
): DaySync {
  const page = createDaySync(server.transport, store, events, { now, ...options });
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

describe("two tabs of a browser that has no room for today's count", () => {
  const YESTERDAY = addDays(TODAY, -1);

  /** Yesterday's count is stored, and the first tab keeps today's, which it couldn't store and couldn't send yet. */
  async function open() {
    const server = heldServer();
    const storage = testStorage({
      waits: JSON.stringify({ [YESTERDAY]: { bottles: 4, setAt: dayStart(YESTERDAY) + 1 } }),
      other: "o".repeat(900),
    });
    storage.fill();
    const refused: string[] = [];
    const tab = () =>
      openPage(server, storedPending("waits", storage), {}, { onRefused: (_, error) => refused.push(error.code) });
    const stored = () => JSON.parse(storage.getItem("waits") ?? "{}") as Pending;

    const first = tab();
    await server.next().losesTheNetwork();
    first.set(TODAY, 1);
    await server.next().losesTheNetwork();
    const second = tab();
    const yesterdays = server.next();
    return { server, first, second, yesterdays, stored, refused };
  }

  it("keeps it out of what the second tab reads", async () => {
    const { yesterdays, stored } = await open();
    expect(yesterdays.what).toBe("PUT 4");
    expect(Object.keys(stored())).toEqual([YESTERDAY]);
  });

  it("sends each count once, when the second tab takes yesterday's off", async () => {
    const { server, first, yesterdays, stored, refused } = await open();
    await yesterdays.isAnswered();
    expect(stored()).toEqual({});
    await server.next().isAnswered();

    first.refresh();
    const todays = server.next();
    expect(todays.what).toBe("PUT 1");
    await todays.isAnswered();
    expect(server.next().what).toBe("GET");
    expect(first.state().answer?.week.find(({ day }) => day === YESTERDAY)?.bottles).toBe(4);
    expect(server.count()).toBe(1);
    expect(refused).toEqual([]);
  });

  it("goes on with today's when the second tab has taken yesterday's off while the first one sent it too", async () => {
    const { server, first, yesterdays, refused } = await open();
    first.refresh();
    const again = server.next();
    expect(again.what).toBe("PUT 4");
    await yesterdays.isAnswered();
    expect(server.next().what).toBe("GET");
    await again.isAnswered();
    const todays = server.next();
    expect(todays.what).toBe("PUT 1");
    await todays.isAnswered();
    expect(server.count()).toBe(1);
    expect(refused).toEqual([]);
  });

  it("drops it for a later one that the second tab sets", async () => {
    const { server, first, second, yesterdays, refused } = await open();
    await yesterdays.isAnswered();
    await server.next().isAnswered();
    second.set(TODAY, 2);
    const later = server.next();
    first.refresh();
    const same = server.next();
    expect([later.what, same.what]).toEqual(["PUT 2", "PUT 2"]);
    await later.isAnswered();
    await same.isAnswered();
    expect(server.next().what).toBe("GET");
    expect(server.count()).toBe(2);
    expect(refused).toEqual([]);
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

describe("the cheer for a count whose answer was lost", () => {
  const FOURTH: Cheer = { kind: "fourth-bottle" };
  const SIX_FULL_DAYS = Object.fromEntries([4, 5, 6, 7, 8, 9].map((day) => [`2027-03-0${day}`, 4]));

  /** A page on a day with some bottles drunk, and the cheers it was told to play. */
  async function pageWith(drunk: Record<string, number>, store = browser()) {
    const server = heldServer(drunk);
    const cheers: Cheer[] = [];
    const onWritten = ({ cheer }: DayWriteResult) => void (cheer !== null && cheers.push(cheer));
    const open = (answers?: AnswerStore) => openPage(server, store, { answers }, { onWritten });
    const page = open();
    await server.next().isAnswered();
    /** Sends what waits again, as the page does by itself after 30 seconds. */
    const again = (from = page) => {
      from.refresh();
      return server.next();
    };
    return { server, page, cheers, open, again };
  }

  /** The three ways in which the server took the count and the page didn't hear of it. */
  const LOST: [string, (request: HeldRequest) => Promise<void>][] = [
    ["was cut off", (request) => request.isCutOff()],
    ["never came", (request) => request.losesTheNetwork()],
    ["was a 502", (request) => request.failsWith(502)],
  ];

  it.each(LOST)("comes once, when the fourth bottle's answer %s", async (_, lose) => {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await lose(first);
    expect(cheers).toEqual([]);

    const second = again();
    expect(second.what).toBe("PUT 4");
    await second.isAnswered();
    expect(cheers).toEqual([FOURTH]);
    await server.next().isAnswered();
    await again().isAnswered();
    expect(cheers).toEqual([FOURTH]);
  });

  it("is the streak's, for the bottle that finishes seven days in a row", async () => {
    const { server, page, cheers, again } = await pageWith({ ...SIX_FULL_DAYS, [TODAY]: 3 });
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await first.isCutOff();
    await again().isAnswered();
    expect(cheers).toEqual([{ kind: "streak", streak: 7 }]);
  });

  it("is the streak's again for a fourth bottle that was taken back and drunk again", async () => {
    const { server, page, cheers, again } = await pageWith({ ...SIX_FULL_DAYS, [TODAY]: 3 });
    for (const bottles of [4, 3]) {
      page.set(TODAY, bottles);
      await server.next().isAnswered();
    }
    page.set(TODAY, 4);
    const second = server.next();
    second.reachesTheServer();
    await second.isCutOff();
    await again().isAnswered();
    expect(cheers).toEqual([
      { kind: "streak", streak: 7 },
      { kind: "streak", streak: 7 },
    ]);
  });

  describe("with the next day's fourth bottle in between", () => {
    const STREAK: Cheer = { kind: "streak", streak: 7 };
    const SPROUT: Cheer = { kind: "new-stage", plant: "mint", stage: "sprout" };
    const { "2027-03-04": _, ...FIVE_FULL_DAYS } = SIX_FULL_DAYS;

    /**
     * The fourth bottle is tapped in the evening. The server stores it and fails, and fails on it again each time until
     * the morning's fourth bottle has gone up.
     */
    async function overMidnight(drunk: Record<string, number>, store = browser()) {
      const opened = await pageWith({ ...drunk, [TODAY]: 3 }, store);
      const { server, page, cheers, again } = opened;
      page.set(TODAY, 4);
      const evening = server.next();
      evening.reachesTheServer();
      await evening.failsInside();

      server.turnsToTomorrow();
      clock += 24 * 3_600_000;
      await again().failsInside();
      await server.next().isAnswered();
      expect(page.state().answer).toMatchObject({ today: TOMORROW, bottles: 0 });
      page.set(TOMORROW, 4);
      await server.next().failsInside();
      expect(cheers).toEqual([]);
      return { ...opened, morning: server.next() };
    }

    it.each([
      ["streak", FIVE_FULL_DAYS, STREAK],
      ["new stage", { "2027-03-07": 4 }, SPROUT],
    ])("is the fourth bottle's once the %s has played", async (_name, drunk, big) => {
      const { server, cheers, again, morning } = await overMidnight(drunk);
      await morning.isAnswered();
      expect(cheers).toEqual([big]);
      await server.next().isAnswered();
      const evening = again();
      expect(evening.what).toBe("PUT 4");
      await evening.isAnswered();
      expect(cheers).toEqual([big, FOURTH]);
    });

    it("is the fourth bottle's for the second of two lost answers", async () => {
      const { server, cheers, again, morning } = await overMidnight(FIVE_FULL_DAYS);
      morning.reachesTheServer();
      await morning.failsInside();
      await server.next().isAnswered();
      await again().isAnswered();
      expect(cheers).toEqual([STREAK]);
      await server.next().isAnswered();
      expect(cheers).toEqual([STREAK, FOURTH]);
    });

    it("is the fourth bottle's when a second tab sends the evening's count", async () => {
      const store = browser();
      const { server, cheers, again, morning } = await overMidnight(FIVE_FULL_DAYS, store);
      await morning.isAnswered();
      await server.next().isAnswered();
      const evening = (openPage(server, store), server.next());
      expect(evening.what).toBe("PUT 4");
      await evening.isAnswered();
      expect(store.waiting).toEqual({});
      await server.next().isAnswered();
      expect(cheers).toEqual([STREAK]);
      await again().isAnswered();
      expect(cheers).toEqual([STREAK, FOURTH]);
    });

    it("is the new stage's when only the morning's fourth bottle has cheered", async () => {
      const { server, cheers, again, morning } = await overMidnight({ "2027-03-07": 4, "2027-03-08": 4 });
      await morning.isAnswered();
      expect(cheers).toEqual([FOURTH]);
      await server.next().isAnswered();
      await again().isAnswered();
      expect(cheers).toEqual([FOURTH, SPROUT]);
    });

    it("is the server's own each time, also when it repeats one that has played", async () => {
      const { server, page, cheers, morning } = await overMidnight(FIVE_FULL_DAYS);
      await morning.isAnswered();
      await server.next().isAnswered();
      for (const bottles of [3, 4]) {
        page.set(TOMORROW, bottles);
        await server.next().failsInside();
        const put = server.next();
        expect(put.what).toBe(`PUT ${bottles}`);
        await put.isAnswered();
        await server.next().isAnswered();
      }
      expect(cheers).toEqual([STREAK, STREAK]);
    });
  });

  it("is the server's own when the first answer came", async () => {
    const { server, page, cheers } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    await server.next().isAnswered();
    expect(cheers).toEqual([FOURTH]);
  });

  it("is the server's own, once, when the count never reached it", async () => {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    await server.next().losesTheNetwork();
    await again().isAnswered();
    expect(cheers).toEqual([FOURTH]);
  });

  it("comes after two lost answers too", async () => {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await first.isCutOff();
    await again().failsWith(429);
    await again().losesTheNetwork();
    await again().isAnswered();
    expect(cheers).toEqual([FOURTH]);
  });

  it("isn't there for the third bottle", async () => {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 2 });
    page.set(TODAY, 3);
    const first = server.next();
    first.reachesTheServer();
    await first.isCutOff();
    await again().isAnswered();
    expect(server.count()).toBe(3);
    expect(cheers).toEqual([]);
  });

  it("isn't there for a fourth bottle whose first answer said so", async () => {
    const { server, page, cheers } = await pageWith({ [TODAY]: 3 });
    server.hearsOf(4, dayStart(TODAY) + 1);
    page.set(TODAY, 4);
    await server.next().isAnswered();
    expect(cheers).toEqual([]);
  });

  /** The fourth bottle is tapped, its request ends without the server having it, and another device's fourth comes first. */
  async function filledElsewhereMeanwhile(end: (request: HeldRequest) => Promise<void>) {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    await end(server.next());
    server.hearsOf(4, dayStart(TODAY) + 1);
    await again().isAnswered();
    return cheers;
  }

  it("comes though another device filled the day in between", async () => {
    expect(await filledElsewhereMeanwhile((request) => request.losesTheNetwork())).toEqual([FOURTH]);
  });

  it.each<[string, (request: HeldRequest) => Promise<void>]>([
    ["a 429", (request) => request.failsWith(429)],
    ["a refusal for a session that is somebody else's", (request) => request.isSomebodyElses()],
  ])("is left to the server after %s, which says that nothing was done", async (_, end) => {
    expect(await filledElsewhereMeanwhile(end)).toEqual([]);
  });

  it("isn't given to a newer count that took the lost one's place", async () => {
    const { server, page, cheers } = await pageWith({ [TODAY]: 3 });
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await first.losesTheNetwork();
    page.set(TODAY, 3);
    const undone = server.next();
    await undone.failsWith(429);
    page.set(TODAY, 4);
    const newer = server.next();
    expect([undone.what, newer.what]).toEqual(["PUT 3", "PUT 4"]);
    await newer.isAnswered();
    expect(cheers).toEqual([]);
  });

  it("isn't given to another tab's count that took the lost one's place", async () => {
    const store = browser();
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 }, store);
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await first.losesTheNetwork();
    store.save({ [TODAY]: { bottles: 4, setAt: now() } });
    await again().isAnswered();
    expect(cheers).toEqual([]);
  });

  it("isn't there after a reload, though the first try of the new page was lost too", async () => {
    const { server, page, cheers, open, again } = await pageWith({ [TODAY]: 3 });
    const kept = page.state().answer as Today;
    page.set(TODAY, 4);
    const first = server.next();
    first.reachesTheServer();
    await first.isCutOff();
    page.stop();

    const reloaded = open({ load: () => ({ askedOn: TODAY, answer: kept }), save: () => undefined });
    await server.next().losesTheNetwork();
    await again(reloaded).losesTheNetwork();
    const last = again(reloaded);
    expect(last.what).toBe("PUT 4");
    await last.isAnswered();
    expect(cheers).toEqual([]);
  });

  it("comes for a tap made while Today was asked for", async () => {
    const { server, page, cheers, again } = await pageWith({ [TODAY]: 3 });
    page.refresh();
    const question = server.next();
    page.set(TODAY, 4);
    await question.isAnswered();
    const first = server.next();
    first.reachesTheServer();
    await first.losesTheNetwork();
    await again().isAnswered();
    expect(cheers).toEqual([FOURTH]);
  });

  describe("with a second tab that sends it", () => {
    /** The page of `pageWith` and another tab on its store, each with its own cheers. */
    async function twoTabs(bottles: number) {
      const store = browser();
      const first = await pageWith({ [TODAY]: bottles }, store);
      const cheersThere: Cheer[] = [];
      const onWritten = ({ cheer }: DayWriteResult) => void (cheer !== null && cheersThere.push(cheer));
      const otherTab = openPage(first.server, store, {}, { onWritten });
      await first.server.next().isAnswered();
      /** The other tab sends what waits, is answered, and asks for Today. */
      const otherTabSends = async () => {
        otherTab.refresh();
        const request = first.server.next();
        await request.isAnswered();
        await first.server.next().isAnswered();
        return request.what;
      };
      /** The page asks for Today, with nothing left to send. */
      const asks = () => {
        const question = first.again();
        expect(question.what).toBe("GET");
        return question;
      };
      return { ...first, store, otherTab, cheersThere, otherTabSends, asks };
    }

    it.each([
      ["the server took it at the first try", true, []],
      ["the first try never reached the server", false, [FOURTH]],
    ])("comes once, though %s", async (_, taken, there) => {
      const { server, page, cheers, cheersThere, otherTabSends, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      const first = server.next();
      if (taken) first.reachesTheServer();
      await first.losesTheNetwork();
      expect(await otherTabSends()).toBe("PUT 4");
      expect(cheersThere).toEqual(there);
      expect(cheers).toEqual([]);

      await asks().isAnswered();
      expect(cheers).toEqual([FOURTH]);
      for (let more = 0; more < 3; more += 1) await asks().isAnswered();
      expect(cheers).toEqual([FOURTH]);
    });

    it("comes when the server's clock is behind, and it stored the count with an earlier time", async () => {
      const { server, page, cheers, otherTabSends, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().losesTheNetwork();
      await otherTabSends();
      server.hearsOf(4, dayStart(TODAY) + 1);
      await asks().isAnswered();
      expect(cheers).toEqual([FOURTH]);
    });

    it("comes with the next answer, when the one on its way is older than the other tab's count", async () => {
      const { server, page, cheers, otherTabSends, again, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().failsInside();
      await again().failsInside();
      const early = server.next();
      expect(early.what).toBe("GET");
      early.reachesTheServer();
      await otherTabSends();
      await early.isAnswered();
      expect(cheers).toEqual([]);
      await asks().isAnswered();
      expect(cheers).toEqual([FOURTH]);
    });

    it("is the other tab's alone after a 429, which says that nothing was done", async () => {
      const { server, page, cheers, cheersThere, otherTabSends, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().failsWith(429);
      await otherTabSends();
      await asks().isAnswered();
      expect(cheersThere).toEqual([FOURTH]);
      expect(cheers).toEqual([]);
    });

    it("isn't there for the third bottle", async () => {
      const { server, page, cheers, otherTabSends, asks } = await twoTabs(2);
      page.set(TODAY, 3);
      await server.next().losesTheNetwork();
      expect(await otherTabSends()).toBe("PUT 3");
      await asks().isAnswered();
      server.hearsOf(4, now());
      await asks().isAnswered();
      expect(cheers).toEqual([]);
    });

    it("isn't there for a fourth bottle that the other tab has taken back", async () => {
      const { server, page, cheers, otherTab, otherTabSends, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().losesTheNetwork();
      await otherTabSends();
      otherTab.set(TODAY, 3);
      await server.next().isAnswered();
      await asks().isAnswered();
      expect(server.count()).toBe(3);
      expect(cheers).toEqual([]);
    });

    it("isn't there while the other tab's newer count waits, nor once it is taken", async () => {
      const { server, page, cheers, otherTab, otherTabSends, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().losesTheNetwork();
      await otherTabSends();
      const question = asks();
      question.reachesTheServer();
      otherTab.set(TODAY, 3);
      const takenBack = server.next();
      await question.isAnswered();
      expect(cheers).toEqual([]);
      await takenBack.isAnswered();
      await server.next().isAnswered();
      expect(server.count()).toBe(3);
      expect(cheers).toEqual([]);
    });

    it("isn't there when another device has a newer count, though that one fills the day too", async () => {
      const { server, page, cheers, otherTab, asks } = await twoTabs(3);
      page.set(TODAY, 4);
      await server.next().losesTheNetwork();
      server.hearsOf(4, now());
      otherTab.refresh();
      await server.next().isAnswered();
      await server.next().isAnswered();
      await asks().isAnswered();
      expect(cheers).toEqual([]);
    });
  });
});
