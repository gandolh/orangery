import {
  addDays,
  dayWriteResultSchema,
  errorBodySchema,
  plantsSchema,
  todaySchema,
  type DayWriteResult,
  type PlantId,
  type Plants,
  type Today,
} from "@orangery/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startSignedInApp, type SignedInTestApp } from "../../testing/testApp.js";

const FIRST_DAY = "2027-03-10";

let clock: Date;
let t: SignedInTestApp;

beforeEach(async () => {
  clock = new Date(`${FIRST_DAY}T09:00:00+02:00`);
  t = await startSignedInApp({}, { now: () => clock });
});

afterEach(async () => {
  await t.close();
});

/** Moves the server's clock to nine in the morning, Bucharest winter time, of `day`. */
function goTo(day: string): void {
  clock = new Date(`${day}T09:00:00+02:00`);
}

async function getToday(): Promise<Today> {
  const res = await t.inject({ method: "GET", url: "/api/today" });
  expect(res.statusCode, res.body).toBe(200);
  return todaySchema.parse(res.json());
}

async function write(day: string, bottles: number): Promise<DayWriteResult> {
  const res = await t.inject({ method: "PUT", url: `/api/days/${day}`, payload: { bottles } });
  expect(res.statusCode, res.body).toBe(200);
  return dayWriteResultSchema.parse(res.json());
}

/** Fills `count` days in a row from the clock's day on, leaving the clock on the last of them. */
async function fillDays(count: number): Promise<DayWriteResult> {
  let last: DayWriteResult | undefined;
  for (let index = 0; index < count; index += 1) {
    if (index > 0) goTo(addDays((await getToday()).today, 1));
    last = await write((await getToday()).today, 4);
  }
  if (last === undefined) throw new Error("fillDays needs at least one day.");
  return last;
}

async function getPlants(): Promise<Plants> {
  const res = await t.inject({ method: "GET", url: "/api/plants" });
  expect(res.statusCode, res.body).toBe(200);
  return plantsSchema.parse(res.json());
}

function buy(plant: PlantId) {
  return t.inject({ method: "POST", url: "/api/plants", payload: { plant } });
}

function putOnSill(plant: PlantId) {
  return t.inject({ method: "PUT", url: "/api/sill", payload: { plant } });
}

function errorCode(res: { json(): unknown }): string {
  return errorBodySchema.parse(res.json()).error.code;
}

describe("the garden in the Today answer", () => {
  it("starts with the mint on the sill, a seed, content and no coins", async () => {
    expect((await getToday()).garden).toEqual({
      sill: { plant: "mint", stage: "seed", mood: "content", fullDays: 0 },
      coins: 0,
      nextPay: 1,
    });
  });

  it("pays day n of a streak n coins: 1, 2, then at most 10", async () => {
    const coinsAfter: number[] = [];
    await getToday();
    for (let day = 1; day <= 11; day += 1) {
      if (day > 1) goTo(addDays(FIRST_DAY, day - 1));
      coinsAfter.push((await write(addDays(FIRST_DAY, day - 1), 4)).today.garden.coins);
    }
    expect(coinsAfter).toEqual([1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 65]);
    expect((await getToday()).garden.nextPay).toBe(10);
  });

  it("starts a broken streak again at 1", async () => {
    await fillDays(3);
    goTo("2027-03-14");
    await write("2027-03-14", 2);
    goTo("2027-03-15");
    const answer = (await write("2027-03-15", 4)).today;
    expect(answer.streak).toBe(1);
    expect(answer.garden.coins).toBe(1 + 2 + 3 + 1);
    expect(answer.garden.nextPay).toBe(2);
  });

  it("takes the coins and the credit back when the fourth bottle is undone", async () => {
    await fillDays(3);
    const full = await getToday();
    expect(full.garden).toMatchObject({ coins: 6, sill: { stage: "sprout", fullDays: 3 } });

    const undone = (await write(full.today, 3)).today;
    expect(undone.garden).toMatchObject({ coins: 3, sill: { stage: "seed", fullDays: 2 } });
    expect((await getPlants()).plants.find((entry) => entry.plant === "mint")?.fullDays).toBe(2);
  });

  it("reprices today when yesterday fills late", async () => {
    await fillDays(2);
    goTo("2027-03-12");
    await write("2027-03-12", 3);
    goTo("2027-03-13");
    expect((await write("2027-03-13", 4)).today.garden.coins).toBe(1 + 2 + 1);

    const late = (await write("2027-03-12", 4)).today;
    expect(late.streak).toBe(4);
    expect(late.garden.coins).toBe(1 + 2 + 3 + 4);
  });

  it("grows only the plant a day was credited to, a sprout at 3 and full at 10", async () => {
    const stages: string[] = [];
    await getToday();
    for (let day = 1; day <= 10; day += 1) {
      if (day > 1) goTo(addDays(FIRST_DAY, day - 1));
      stages.push((await write(addDays(FIRST_DAY, day - 1), 4)).today.garden.sill.stage);
    }
    expect(stages).toEqual(["seed", "seed", "sprout", ...Array<string>(6).fill("sprout"), "full"]);

    expect((await buy("fern")).statusCode).toBe(201);
    expect((await putOnSill("fern")).statusCode).toBe(200);
    goTo(addDays(FIRST_DAY, 10));
    expect((await getToday()).garden.sill).toMatchObject({ plant: "fern", stage: "seed", fullDays: 0 });
    expect((await write(addDays(FIRST_DAY, 10), 4)).today.garden.sill.fullDays).toBe(1);

    const plants = await getPlants();
    expect(plants.plants.filter((entry) => entry.owned).map(({ plant, fullDays }) => ({ plant, fullDays }))).toEqual([
      { plant: "mint", fullDays: 10 },
      { plant: "fern", fullDays: 1 },
    ]);
  });

  it("keeps a day's credit with its plant when the sill changes after it filled", async () => {
    await fillDays(7);
    expect((await buy("fern")).statusCode).toBe(201);
    await putOnSill("fern");
    const today = await getToday();
    expect((await write(today.today, 4)).today.garden.sill).toMatchObject({ plant: "fern", fullDays: 0 });
    expect((await getPlants()).plants.find((entry) => entry.plant === "mint")?.fullDays).toBe(7);

    await write(today.today, 3);
    const refilled = (await write(today.today, 4)).today;
    expect(refilled.garden.sill).toMatchObject({ plant: "fern", fullDays: 1 });
    expect((await getPlants()).plants.find((entry) => entry.plant === "mint")?.fullDays).toBe(6);
  });

  it("is thirsty after a missed day and keeps the stage", async () => {
    await fillDays(3);
    goTo("2027-03-14");
    await write("2027-03-14", 1);
    goTo("2027-03-15");
    const answer = await getToday();
    expect(answer.garden.sill).toMatchObject({ stage: "sprout", mood: "thirsty", fullDays: 3 });
    expect((await write("2027-03-15", 4)).today.garden.sill.mood).toBe("happy");
  });

  it("is thirsty after a day with no bottles at all, but content on the first day", async () => {
    expect((await getToday()).garden.sill.mood).toBe("content");
    goTo("2027-03-11");
    expect((await getToday()).garden.sill.mood).toBe("thirsty");
  });
});

describe("cheers", () => {
  it("cheers the fourth bottle and nothing before it", async () => {
    await getToday();
    expect((await write(FIRST_DAY, 3)).cheer).toBeNull();
    expect((await write(FIRST_DAY, 4)).cheer).toEqual({ kind: "fourth-bottle" });
    expect((await write(FIRST_DAY, 4)).cheer).toBeNull();
  });

  it("cheers a new stage, then a streak of 7 over it", async () => {
    expect((await fillDays(3)).cheer).toEqual({ kind: "new-stage", plant: "mint", stage: "sprout" });
    goTo("2027-03-13");
    expect((await fillDays(4)).cheer).toEqual({ kind: "streak", streak: 7 });
  });
});

describe("the seed shop", () => {
  it("needs a session", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/plants" })).statusCode).toBe(401);
    expect((await t.app.inject({ method: "POST", url: "/api/plants", payload: { plant: "fern" } })).statusCode).toBe(
      401,
    );
  });

  it("lists the six plants, the mint owned and on the sill", async () => {
    const plants = await getPlants();
    expect(plants.coins).toBe(0);
    expect(plants.plants.map(({ plant, price, owned, onSill }) => [plant, price, owned, onSill])).toEqual([
      ["mint", 0, true, true],
      ["fern", 25, false, false],
      ["aloe", 50, false, false],
      ["geranium", 75, false, false],
      ["lemon-tree", 100, false, false],
      ["orange-tree", 150, false, false],
    ]);
  });

  it("refuses a purchase the balance can't cover", async () => {
    await fillDays(6);
    const res = await buy("fern");
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("not_enough_coins");
    expect((await getPlants()).coins).toBe(21);
  });

  it("sells a plant once, and the mint never", async () => {
    await fillDays(7);
    const res = await buy("fern");
    expect(res.statusCode).toBe(201);
    const after = plantsSchema.parse(res.json());
    expect(after.coins).toBe(28 - 25);
    expect(after.plants.find((entry) => entry.plant === "fern")).toMatchObject({ owned: true, onSill: false });

    for (const plant of ["fern", "mint"] as const) {
      const again = await buy(plant);
      expect(again.statusCode).toBe(409);
      expect(errorCode(again)).toBe("already_owned");
    }
    expect((await getPlants()).coins).toBe(3);
  });

  it("goes below zero when an undo follows a purchase, and the shop waits", async () => {
    await fillDays(7);
    await buy("fern");
    const today = await getToday();
    expect((await write(today.today, 3)).today.garden.coins).toBe(21 - 25);

    goTo(addDays(today.today, 1));
    await write(addDays(today.today, 1), 4);
    const plants = await getPlants();
    expect(plants.coins).toBe(-4 + 1);
    const res = await buy("aloe");
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("not_enough_coins");
  });

  it("refuses a plant name it doesn't sell", async () => {
    const res = await t.inject({ method: "POST", url: "/api/plants", payload: { plant: "cactus" } });
    expect(res.statusCode).toBe(400);
  });
});

describe("PUT /api/sill", () => {
  it("puts an owned plant on the sill", async () => {
    await fillDays(7);
    await buy("fern");
    const res = await putOnSill("fern");
    expect(res.statusCode).toBe(200);
    const plants = plantsSchema.parse(res.json());
    expect(plants.plants.filter((entry) => entry.onSill).map((entry) => entry.plant)).toEqual(["fern"]);
    expect((await getToday()).garden.sill.plant).toBe("fern");

    expect((await putOnSill("mint")).statusCode).toBe(200);
    expect((await getToday()).garden.sill.plant).toBe("mint");
  });

  it("refuses a plant not on the shelf", async () => {
    const res = await putOnSill("aloe");
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("not_owned");
    expect((await getToday()).garden.sill.plant).toBe("mint");
  });

  it("keeps one owner's plants from another", async () => {
    await fillDays(7);
    await buy("fern");
    const other = await t.signInAs("guest");
    const res = await other.inject({ method: "GET", url: "/api/plants" });
    const plants = plantsSchema.parse(res.json());
    expect(plants.coins).toBe(0);
    expect(plants.plants.filter((entry) => entry.owned).map((entry) => entry.plant)).toEqual(["mint"]);
  });
});
