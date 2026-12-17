import { describe, expect, it } from "vitest";
import { addDays } from "./day.js";
import {
  cheerFor,
  coinsEarned,
  isStreakMilestone,
  moodOf,
  payFor,
  stageOf,
  type Garden,
  type PlantId,
  type Stage,
} from "./garden.js";

/** `count` days in a row ending on `last`. */
function run(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(last, index - count + 1));
}

describe("pay", () => {
  it("pays day n of a streak n coins, at most 10", () => {
    expect([1, 2, 10, 11, 40].map(payFor)).toEqual([1, 2, 10, 10, 10]);
  });

  it("adds up a streak by each day's place in it", () => {
    expect(coinsEarned(run("2027-03-01", 1))).toBe(1);
    expect(coinsEarned(run("2027-03-02", 2))).toBe(3);
    expect(coinsEarned(run("2027-03-10", 10))).toBe(55);
    expect(coinsEarned(run("2027-03-11", 11))).toBe(65);
    expect(coinsEarned(run("2027-03-12", 12))).toBe(75);
  });

  it("starts a broken streak again at 1", () => {
    const days = [...run("2027-03-03", 3), ...run("2027-03-07", 2)];
    expect(coinsEarned(days)).toBe(1 + 2 + 3 + 1 + 2);
  });

  it("takes the days in any order, across a month", () => {
    expect(coinsEarned(["2027-03-01", "2027-02-27", "2027-02-28"])).toBe(6);
  });
});

describe("stages", () => {
  it("is a seed to 2 full days, a sprout from 3 and full from 10", () => {
    expect([0, 2, 3, 9, 10, 40].map(stageOf)).toEqual(["seed", "seed", "sprout", "sprout", "full", "full"]);
  });
});

describe("moodOf", () => {
  const week = (yesterday: number, counted = true) =>
    [0, 0, 0, 0, 0, yesterday, 0].map((bottles, index) => ({
      day: addDays("2027-03-04", index),
      bottles,
      counted: index === 6 || counted,
    }));

  it("is happy when today is full", () => {
    expect(moodOf({ bottles: 4, week: week(1) })).toBe("happy");
  });

  it("is thirsty after a counted day that ended short", () => {
    expect(moodOf({ bottles: 2, week: week(3) })).toBe("thirsty");
    expect(moodOf({ bottles: 0, week: week(0) })).toBe("thirsty");
  });

  it("is content after a full day, and on the very first day", () => {
    expect(moodOf({ bottles: 1, week: week(4) })).toBe("content");
    expect(moodOf({ bottles: 0, week: week(0, false) })).toBe("content");
  });
});

describe("cheers", () => {
  function state(streak: number, plant: PlantId, stage: Stage): { streak: number; garden: Garden } {
    return { streak, garden: { sill: { plant, stage, mood: "content", fullDays: 0 }, coins: 0, nextPay: 1 } };
  }

  it("marks 7, 30, 100 and every further 100", () => {
    expect([6, 7, 8, 30, 99, 100, 150, 200, 300].map(isStreakMilestone)).toEqual([
      false,
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      true,
    ]);
  });

  it("cheers only a write that made a day full", () => {
    expect(cheerFor(state(3, "mint", "seed"), state(3, "mint", "seed"), false)).toBeNull();
    expect(cheerFor(state(2, "mint", "seed"), state(3, "mint", "seed"), true)).toEqual({ kind: "fourth-bottle" });
  });

  it("prefers a streak milestone to a new stage, and a new stage to the fourth bottle", () => {
    expect(cheerFor(state(2, "mint", "seed"), state(3, "mint", "sprout"), true)).toEqual({
      kind: "new-stage",
      plant: "mint",
      stage: "sprout",
    });
    expect(cheerFor(state(6, "mint", "seed"), state(7, "mint", "sprout"), true)).toEqual({ kind: "streak", streak: 7 });
  });
});
