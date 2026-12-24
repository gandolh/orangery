import { fullDaysEndingOn } from "@orangery/shared";
import { todayAnswer } from "../../testing/today";
import { describe, expect, it } from "vitest";
import {
  boxLabel,
  longDay,
  missedCheer,
  moveToDay,
  streakText,
  tapResult,
  weekDayLabel,
  withPending,
  type Count,
} from "./model";

const TODAY = "2027-03-10";

/** A count waiting on this device; when it was set doesn't change what the page shows. */
const waiting = (bottles: number): Count => ({ bottles, setAt: 1 });

function answer(byDay: Record<string, number>, firstDay = "2027-02-01") {
  const bottlesOn = (day: string) => byDay[day] ?? 0;
  return todayAnswer(TODAY, firstDay, bottlesOn, fullDaysEndingOn("2027-03-08", bottlesOn));
}

describe("tapResult", () => {
  it("fills the next box from any empty one, takes back the last, and ignores the others", () => {
    expect(tapResult(0, 0)).toBe(1);
    expect(tapResult(1, 3)).toBe(2);
    expect(tapResult(3, 2)).toBe(2);
    expect(tapResult(3, 0)).toBeNull();
    expect(tapResult(3, 1)).toBeNull();
    expect(tapResult(4, 3)).toBe(3);
  });
});

describe("words", () => {
  it("names each box for a screen reader", () => {
    expect(boxLabel(1, 3)).toBe("Bottle 2 of 4, drunk");
    expect(boxLabel(3, 3)).toBe("Bottle 4 of 4, not drunk yet");
  });

  it("says the streak", () => {
    expect(streakText(0)).toBe("No streak yet");
    expect(streakText(1)).toBe("1 full day in a row");
    expect(streakText(5)).toBe("5 full days in a row");
  });

  it("says the day", () => {
    expect(longDay("2027-03-28")).toBe("Sunday 28 March");
    expect(weekDayLabel("2027-03-09", 3, true, false)).toBe("Tuesday 9 March: 3 of 4 bottles");
    expect(weekDayLabel("2027-03-10", 0, true, true)).toBe("Today: 0 of 4 bottles");
    expect(weekDayLabel("2027-03-04", 0, false, false)).toBe("Thursday 4 March: before your first day");
  });
});

describe("withPending", () => {
  it("lays waiting counts over the server's answer, the streak with them", () => {
    const server = answer({ "2027-03-07": 4, "2027-03-08": 4, "2027-03-09": 3, [TODAY]: 1 });
    expect(server.streak).toBe(0);
    const shown = withPending(server, { "2027-03-09": waiting(4), [TODAY]: waiting(4) });
    expect(shown.bottles).toBe(4);
    expect(shown.week.at(-2)?.bottles).toBe(4);
    expect(shown.streak).toBe(4);
  });
});

describe("moveToDay", () => {
  it("empties the new day and carries the streak across midnight", () => {
    const server = answer({ "2027-03-08": 4, "2027-03-09": 4, [TODAY]: 3 });
    const moved = moveToDay(server, { [TODAY]: waiting(4) }, "2027-03-11");
    expect(moved.today).toBe("2027-03-11");
    expect(moved.bottles).toBe(0);
    expect(moved.week.at(-2)).toEqual({ day: TODAY, bottles: 3, counted: true });
    expect(withPending(moved, { [TODAY]: waiting(4) }).streak).toBe(3);
  });

  it("starts the streak again after a short day, and leaves an earlier day alone", () => {
    const server = answer({ "2027-03-08": 4, "2027-03-09": 4, [TODAY]: 2 });
    const moved = moveToDay(server, {}, "2027-03-12");
    expect(moved.streak).toBe(0);
    expect(moved.streakBefore).toBe(0);
    expect(moveToDay(server, {}, "2027-03-09")).toBe(server);
  });
});

describe("the garden while writes wait", () => {
  it("turns the mood with the counts, and leaves the coins for the server", () => {
    const base = todayAnswer(TODAY, "2027-02-01", (day) => (day === "2027-03-09" ? 2 : 0), 0, { coins: 40 });
    expect(base.garden.sill.mood).toBe("thirsty");

    const full = withPending(base, { [TODAY]: waiting(4) });
    expect(full.garden.sill.mood).toBe("happy");
    expect(full.garden.coins).toBe(40);
    expect(full.garden.nextPay).toBe(2);
  });
});

describe("missedCheer", () => {
  const FULL_WEEK = Object.fromEntries([4, 5, 6, 7, 8, 9].map((day) => [`2027-03-0${day}`, 4]));

  it("is there only when the write made its day full", () => {
    const three = answer({ [TODAY]: 3 });
    const four = answer({ [TODAY]: 4 });
    expect(missedCheer(three, four, TODAY)).toEqual({ kind: "fourth-bottle" });
    expect(missedCheer(answer({ [TODAY]: 2 }), three, TODAY)).toBeNull();
    expect(missedCheer(four, four, TODAY)).toBeNull();
    expect(missedCheer(four, three, TODAY)).toBeNull();
    expect(missedCheer(three, four, "2027-03-09")).toBeNull();
  });

  it("is for yesterday when its last bottle was heard of after midnight", () => {
    const evening = answer({ ...FULL_WEEK, [TODAY]: 3 });
    const bottlesOn = (day: string) => ({ ...FULL_WEEK, [TODAY]: 4 })[day] ?? 0;
    const morning = todayAnswer("2027-03-11", "2027-02-01", bottlesOn, fullDaysEndingOn("2027-03-09", bottlesOn));
    expect(evening.streak).toBe(6);
    expect(morning.streak).toBe(7);
    expect(missedCheer(evening, morning, TODAY)).toEqual({ kind: "streak", streak: 7 });
    expect(missedCheer(evening, morning, "2027-03-11")).toBeNull();
  });

  it("is the plant's new stage when the day made it grow", () => {
    const sprouting = (bottles: number, stage: "seed" | "sprout", fullDays: number) =>
      todayAnswer(TODAY, "2027-03-01", (day) => (day === TODAY ? bottles : 0), 0, { sill: { stage, fullDays } });
    expect(missedCheer(sprouting(3, "seed", 2), sprouting(4, "sprout", 3), TODAY)).toEqual({
      kind: "new-stage",
      plant: "mint",
      stage: "sprout",
    });
  });
});
