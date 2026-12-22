import { addDays, dayStart, type PushPayload } from "@orangery/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "../../db/open.js";
import { createPushService, createPushSubscriptionStore, type PushService } from "../push/index.js";
import { createEveningReminder, reminderPayload, type EveningReminder } from "./evening.js";
import { createSentLog } from "./sent-log.js";

const DAY = "2027-03-10";

let db: Db;
let clock: Date;
let bottles: Map<string, number>;
let sends: { userId: string; payload: PushPayload; ttlSeconds: number | undefined }[];
let subscribed: string[];

const push: PushService = {
  publicKey: "stand-in",
  sendToUser(userId, payload, ttlSeconds) {
    sends.push({ userId, payload, ttlSeconds });
    return Promise.resolve({ sent: 1, retry: [] });
  },
  sendToDevice() {
    throw new Error("Nothing fails here, so nothing is tried again.");
  },
};

function addUser(id: string): void {
  db.prepare(
    `INSERT INTO auth_users (id, username, username_folded, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, NULL, 'user', 0, 0)`,
  ).run(id, id, id);
}

/** A reminder on the shared database, as one server process would make it. */
function process(): EveningReminder {
  return createEveningReminder({
    push,
    subscriptions: { userIds: () => subscribed },
    bottlesOn: (userId, day) => bottles.get(`${userId}/${day}`) ?? 0,
    sentLog: createSentLog(db),
    webBase: "/orangery/",
    now: () => clock,
  });
}

/** Bucharest winter time (UTC+2) on the test day. */
function at(time: string, day = DAY): void {
  clock = new Date(`${day}T${time}+02:00`);
}

beforeEach(() => {
  db = openDb(":memory:");
  bottles = new Map();
  sends = [];
  subscribed = ["owner"];
  addUser("owner");
});

afterEach(() => {
  db.close();
});

describe("the evening reminder", () => {
  it("waits until 20:00, then reminds a short day once", async () => {
    bottles.set(`owner/${DAY}`, 2);
    const reminder = process();
    at("19:59:59");
    expect(await reminder.tick()).toEqual({ sent: 0 });
    at("20:00:00");
    expect(await reminder.tick()).toEqual({ sent: 1 });
    at("20:01:00");
    expect(await reminder.tick()).toEqual({ sent: 0 });
    expect(sends.map((send) => send.payload)).toEqual([
      {
        title: "2 bottles left today",
        body: "A litre to go before midnight.",
        url: "/orangery/",
        tag: "orangery-reminder",
      },
    ]);
  });

  it("says nothing on a full day, at 19:59, 20:00 or 23:59", async () => {
    bottles.set(`owner/${DAY}`, 4);
    const reminder = process();
    for (const time of ["19:59:00", "20:00:00", "23:59:00"]) {
      at(time);
      expect(await reminder.tick()).toEqual({ sent: 0 });
    }
    expect(sends).toEqual([]);
  });

  it("still reminds a short day when the server starts at 23:59, and lets the push live to midnight", async () => {
    at("23:59:00");
    expect(await process().tick()).toEqual({ sent: 1 });
    expect(sends[0]?.payload.title).toBe("4 bottles left today");
    expect(sends[0]?.ttlSeconds).toBe(60);
  });

  it("lives until midnight from 20:00, the night the clocks go back included", async () => {
    at("20:00:00");
    await process().tick();
    expect(sends[0]?.ttlSeconds).toBe(4 * 3600);

    sends = [];
    clock = new Date("2027-10-30T20:00:00+03:00");
    await process().tick();
    expect(sends[0]?.ttlSeconds).toBe((dayStart("2027-10-31") - clock.getTime()) / 1000);
  });

  it("sends once a day across a restart, and again the next evening", async () => {
    bottles.set(`owner/${DAY}`, 3);
    at("20:00:00");
    expect(await process().tick()).toEqual({ sent: 1 });
    at("20:05:00");
    expect(await process().tick()).toEqual({ sent: 0 });
    at("20:00:00", addDays(DAY, 1));
    expect(await process().tick()).toEqual({ sent: 1 });
    expect(sends.map((send) => send.payload.title)).toEqual(["1 bottle left today", "4 bottles left today"]);
  });

  it("reminds a day undone after 20:00", async () => {
    bottles.set(`owner/${DAY}`, 4);
    const reminder = process();
    at("20:00:00");
    await reminder.tick();
    bottles.set(`owner/${DAY}`, 3);
    at("21:30:00");
    expect(await reminder.tick()).toEqual({ sent: 1 });
  });

  it("reminds only owners with a device, each about their own day", async () => {
    addUser("guest");
    addUser("quiet");
    subscribed = ["owner", "guest"];
    bottles.set(`owner/${DAY}`, 1);
    bottles.set(`guest/${DAY}`, 4);
    at("20:00:00");
    expect(await process().tick()).toEqual({ sent: 1 });
    expect(sends.map(({ userId, payload }) => [userId, payload.title])).toEqual([["owner", "3 bottles left today"]]);
  });
});

describe("a push that fails", () => {
  const PHONE = "https://fcm.googleapis.com/fcm/send/phone";
  const LAPTOP = "https://fcm.googleapis.com/fcm/send/laptop";

  /** A status the push service answers, "silence" for no answer, or "ok". */
  type Answer = number | "silence" | "ok";

  let tries: { time: string; endpoint: string; title: string; ttlSeconds: number | undefined }[];

  /** The real push service and subscriptions, over a sender that answers as `answer` says. */
  function setUp(answer: (endpoint: string, time: string) => Answer, devices = [PHONE]) {
    tries = [];
    const subscriptions = createPushSubscriptionStore(db);
    for (const endpoint of devices) subscriptions.save("owner", { endpoint, p256dh: "p", auth: "a" });
    const service = createPushService({
      vapid: { publicKey: "stand-in", privateKey: "stand-in", subject: "mailto:stand-in@example.com" },
      subscriptions,
      log: { info: () => undefined, warn: () => undefined },
      send: (target, payload, ttlSeconds) => {
        const time = new Date(clock.getTime() + 2 * 3600_000).toISOString().slice(11, 16);
        const { title } = JSON.parse(payload) as PushPayload;
        tries.push({ time, endpoint: target.endpoint, title, ttlSeconds });
        const says = answer(target.endpoint, time);
        if (says === "ok") return Promise.resolve();
        return Promise.reject(Object.assign(new Error("failed"), says === "silence" ? {} : { statusCode: says }));
      },
    });
    const reminder = createEveningReminder({
      push: service,
      subscriptions,
      bottlesOn: (userId, day) => bottles.get(`${userId}/${day}`) ?? 0,
      sentLog: createSentLog(db),
      webBase: "/orangery/",
      now: () => clock,
    });
    return { reminder, subscriptions };
  }

  /** Ticks once a minute, both ends included. */
  async function run(reminder: EveningReminder, from: string, to: string): Promise<void> {
    at(from);
    const end = new Date(`${DAY}T${to}+02:00`).getTime();
    for (; clock.getTime() <= end; clock = new Date(clock.getTime() + 60_000)) await reminder.tick();
  }

  it.each([429, 503, "silence"] as const)("is tried again a minute later after %s, and then left", async (says) => {
    const { reminder } = setUp((_endpoint, time) => (time === "20:00" ? says : "ok"));
    await run(reminder, "20:00:00", "23:59:00");
    expect(tries.map((t) => t.time)).toEqual(["20:00", "20:01"]);
  });

  it.each([400, 410])("isn't tried again after %s", async (status) => {
    const { reminder, subscriptions } = setUp(() => status);
    await run(reminder, "20:00:00", "23:59:00");
    expect(tries.map((t) => t.time)).toEqual(["20:00"]);
    expect(subscriptions.list("owner")).toHaveLength(status === 410 ? 0 : 1);
  });

  it("gets six tries from a service that is down all evening", async () => {
    const { reminder } = setUp(() => 503);
    await run(reminder, "20:00:00", "23:59:00");
    expect(tries.map((t) => t.time)).toEqual(["20:00", "20:01", "20:06", "20:21", "20:51", "21:51"]);
  });

  it("says the number and lifetime of the moment it is tried again", async () => {
    const { reminder } = setUp((_endpoint, time) => (time < "20:06" ? 503 : "ok"));
    await run(reminder, "20:00:00", "20:02:00");
    bottles.set(`owner/${DAY}`, 3);
    await run(reminder, "20:03:00", "20:10:00");
    expect(tries.at(-1)).toMatchObject({ time: "20:06", title: "1 bottle left today", ttlSeconds: 4 * 3600 - 360 });
  });

  it("is dropped once the day is full", async () => {
    const { reminder } = setUp(() => 503);
    at("20:00:00");
    await reminder.tick();
    at("20:00:30");
    bottles.set(`owner/${DAY}`, 4);
    await run(reminder, "20:01:00", "23:59:00");
    expect(tries).toHaveLength(1);
  });

  it("is tried again for that device alone", async () => {
    const { reminder } = setUp(
      (endpoint, time) => (endpoint === PHONE && time === "20:00" ? 503 : "ok"),
      [PHONE, LAPTOP],
    );
    await run(reminder, "20:00:00", "23:59:00");
    expect(tries.map((t) => [t.time, t.endpoint])).toEqual([
      ["20:00", PHONE],
      ["20:00", LAPTOP],
      ["20:01", PHONE],
    ]);
  });

  it("isn't tried again for a device removed in between", async () => {
    const { reminder, subscriptions } = setUp(() => 503);
    at("20:00:00");
    await reminder.tick();
    subscriptions.remove("owner", PHONE);
    await run(reminder, "20:01:00", "23:59:00");
    expect(tries).toHaveLength(1);
  });

  it("isn't carried past midnight", async () => {
    const { reminder } = setUp(() => 503);
    at("23:59:00");
    await reminder.tick();
    at("00:00:00", addDays(DAY, 1));
    await reminder.tick();
    expect(tries).toHaveLength(1);
    at("20:00:00", addDays(DAY, 1));
    await reminder.tick();
    expect(tries.map((t) => t.time)).toEqual(["23:59", "20:00"]);
  });
});

describe("reminderPayload", () => {
  it("opens Today", () => {
    expect(reminderPayload(1, "/orangery/")).toEqual({
      title: "1 bottle left today",
      body: "Half a litre to go before midnight.",
      url: "/orangery/",
      tag: "orangery-reminder",
    });
  });
});
