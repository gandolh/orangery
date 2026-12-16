import { addDays, dayStart, type PushPayload } from "@orangery/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "../../db/open.js";
import type { PushService } from "../push/index.js";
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
    return Promise.resolve({ sent: 1 });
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
