import { describe, expect, it } from "vitest";
import { addDays } from "./day.js";
import { buildCounts, fullDaysEndingOn, todayCountsSchema } from "./today.js";

const TODAY = "2027-03-29";

/** A lookup from days counted back from TODAY: `history[0]` is today, `history[1]` yesterday, and so on. */
function counts(history: readonly number[]): (day: string) => number {
  const byDay = new Map(history.map((bottles, back) => [addDays(TODAY, -back), bottles]));
  return (day) => byDay.get(day) ?? 0;
}

function today(history: readonly number[], firstDay = "2027-01-01") {
  const bottlesOn = counts(history);
  return buildCounts(TODAY, firstDay, bottlesOn, fullDaysEndingOn(addDays(TODAY, -2), bottlesOn));
}

describe("the streak", () => {
  it("ends today when today is full", () => {
    expect(today([4, 4, 4, 4, 2]).streak).toBe(4);
  });

  it("ends yesterday while today is under way, and today never breaks it", () => {
    expect(today([2, 4, 4, 4, 1]).streak).toBe(3);
    expect(today([0, 4, 4]).streak).toBe(2);
  });

  it("starts again after a day that ended short", () => {
    expect(today([3, 3, 4, 4, 4]).streak).toBe(0);
    expect(today([4, 3, 4, 4, 4]).streak).toBe(1);
    expect(today([4, 4, 0, 4, 4, 4]).streak).toBe(2);
  });

  it("counts from the first day, the days before it never missed", () => {
    const first = today([0], TODAY);
    expect(first.streak).toBe(0);
    expect(first.week.map((day) => day.counted)).toEqual([false, false, false, false, false, false, true]);
    expect(today([4], TODAY).streak).toBe(1);
    expect(today([4, 4], addDays(TODAY, -1)).streak).toBe(2);
  });

  it("goes past the week strip", () => {
    expect(today(Array.from({ length: 12 }, () => 4)).streak).toBe(12);
  });
});

describe("buildCounts", () => {
  it("lists the last seven days, today last, and today's count", () => {
    const answer = today([3, 4, 1, 0, 2, 4, 4, 4]);
    expect(answer.today).toBe(TODAY);
    expect(answer.bottles).toBe(3);
    expect(answer.week.map((day) => day.day)).toEqual([
      "2027-03-23",
      "2027-03-24",
      "2027-03-25",
      "2027-03-26",
      "2027-03-27",
      "2027-03-28",
      "2027-03-29",
    ]);
    expect(answer.week.map((day) => day.bottles)).toEqual([4, 4, 2, 0, 1, 4, 3]);
    expect(todayCountsSchema.parse(answer)).toEqual(answer);
  });

  it("agrees with the full history when only today and yesterday change", () => {
    const before = [2, 3, 4, 4, 4];
    const after = [4, 4, 4, 4, 4];
    const stored = counts(before);
    const changed = counts(after);
    const rebuilt = buildCounts(TODAY, "2027-01-01", changed, fullDaysEndingOn(addDays(TODAY, -2), stored));
    expect(rebuilt).toEqual(today(after));
    expect(rebuilt.streak).toBe(5);
  });
});
