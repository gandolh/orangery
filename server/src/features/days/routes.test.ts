import { dayWriteResultSchema, errorBodySchema, todaySchema, type Today } from "@orangery/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startSignedInApp, type SignedInTestApp } from "../../testing/testApp.js";

let clock: Date;
let t: SignedInTestApp;

beforeEach(async () => {
  clock = new Date("2027-03-10T10:00:00Z");
  t = await startSignedInApp({}, { now: () => clock });
});

afterEach(async () => {
  await t.close();
});

/** Moves the server's clock to an instant written in Bucharest's winter time (UTC+2). */
function setBucharestTime(local: string): void {
  clock = new Date(`${local}+02:00`);
}

async function getToday(): Promise<Today> {
  const res = await t.inject({ method: "GET", url: "/api/today" });
  expect(res.statusCode).toBe(200);
  return todaySchema.parse(res.json());
}

function put(day: string, bottles: unknown) {
  return t.inject({ method: "PUT", url: `/api/days/${day}`, payload: { bottles } });
}

async function putOk(day: string, bottles: number): Promise<Today> {
  const res = await put(day, bottles);
  expect(res.statusCode, res.body).toBe(200);
  return dayWriteResultSchema.parse(res.json()).today;
}

describe("GET /api/today", () => {
  it("needs a session", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/today" });
    expect(res.statusCode).toBe(401);
  });

  it("records the first day and counts nothing before it", async () => {
    const today = await getToday();
    expect(today).toMatchObject({ today: "2027-03-10", bottles: 0, firstDay: "2027-03-10", streak: 0 });
    expect(today.week.filter((day) => day.counted).map((day) => day.day)).toEqual(["2027-03-10"]);

    setBucharestTime("2027-03-12T08:00:00");
    const later = await getToday();
    expect(later.firstDay).toBe("2027-03-10");
    expect(later.week.filter((day) => day.counted).map((day) => day.day)).toEqual([
      "2027-03-10",
      "2027-03-11",
      "2027-03-12",
    ]);
  });

  it("answers by the Bucharest day, which the server decides", async () => {
    setBucharestTime("2027-03-10T23:59:59");
    expect((await getToday()).today).toBe("2027-03-10");
    setBucharestTime("2027-03-11T00:00:00");
    expect((await getToday()).today).toBe("2027-03-11");
  });

  it("keeps one owner's days from another", async () => {
    await putOk("2027-03-10", 3);
    const other = await t.signInAs("guest");
    const res = await other.inject({ method: "GET", url: "/api/today" });
    expect(todaySchema.parse(res.json()).bottles).toBe(0);
  });
});

describe("PUT /api/days/:day", () => {
  it("sets today's count and answers with the new Today", async () => {
    const today = await putOk("2027-03-10", 3);
    expect(today.bottles).toBe(3);
    expect(today.week.at(-1)).toEqual({ day: "2027-03-10", bottles: 3, counted: true });
    expect((await getToday()).bottles).toBe(3);
  });

  it("sets rather than adds, so a retried write is harmless", async () => {
    await putOk("2027-03-10", 2);
    expect((await putOk("2027-03-10", 2)).bottles).toBe(2);
    expect((await putOk("2027-03-10", 1)).bottles).toBe(1);
  });

  it("takes today and yesterday, so a tap queued before midnight still lands", async () => {
    await getToday();
    setBucharestTime("2027-03-11T00:00:05");
    const answer = await putOk("2027-03-10", 4);
    expect(answer.today).toBe("2027-03-11");
    expect(answer.week.at(-2)).toEqual({ day: "2027-03-10", bottles: 4, counted: true });
    expect(answer.streak).toBe(1);
    expect((await putOk("2027-03-11", 1)).bottles).toBe(1);
  });

  it("refuses the day before yesterday and tomorrow in the contract's shape", async () => {
    await getToday();
    setBucharestTime("2027-03-12T09:00:00");
    for (const day of ["2027-03-10", "2027-03-13"]) {
      const res = await put(day, 1);
      expect(res.statusCode).toBe(409);
      expect(errorBodySchema.parse(res.json()).error.code).toBe("day_closed");
    }
  });

  it("refuses yesterday when it came before the first day", async () => {
    await getToday();
    const res = await put("2027-03-09", 1);
    expect(res.statusCode).toBe(409);
    expect(errorBodySchema.parse(res.json()).error.code).toBe("day_closed");
  });

  it("refuses a count of 5, a negative or broken count, and a day that doesn't exist", async () => {
    for (const bottles of [5, -1, 2.5, "3", null]) {
      const res = await put("2027-03-10", bottles);
      expect(res.statusCode, String(bottles)).toBe(400);
      expect(errorBodySchema.parse(res.json()).error.code).toBe("validation");
    }
    expect((await put("2027-02-30", 1)).statusCode).toBe(400);
    expect((await getToday()).bottles).toBe(0);
  });

  it("counts the streak over the days and starts again after a short one", async () => {
    await putOk("2027-03-10", 4);
    setBucharestTime("2027-03-11T09:00:00");
    expect((await putOk("2027-03-11", 4)).streak).toBe(2);
    setBucharestTime("2027-03-12T09:00:00");
    expect((await putOk("2027-03-12", 2)).streak).toBe(2);
    setBucharestTime("2027-03-13T09:00:00");
    const broken = await putOk("2027-03-13", 4);
    expect(broken.streak).toBe(1);
    expect(broken.streakBefore).toBe(2);
  });

  it("refuses a write from another site", async () => {
    const res = await t.inject({
      method: "PUT",
      url: "/api/days/2027-03-10",
      headers: { origin: "https://elsewhere.example" },
      payload: { bottles: 1 },
    });
    expect(res.statusCode).toBe(403);
  });
});
