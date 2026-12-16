import { describe, expect, it } from "vitest";
import { addDays, dayOf, dayStart, daySchema, isDay } from "./day.js";

const at = (iso: string) => Date.parse(iso);
const HOUR = 3_600_000;

describe("dayOf", () => {
  it("turns over at Bucharest's midnight in winter (UTC+2)", () => {
    expect(dayOf(at("2026-12-16T21:59:59.999Z"))).toBe("2026-12-16");
    expect(dayOf(at("2026-12-16T22:00:00Z"))).toBe("2026-12-17");
  });

  it("turns over at Bucharest's midnight in summer (UTC+3)", () => {
    expect(dayOf(at("2027-07-01T20:59:59Z"))).toBe("2027-07-01");
    expect(dayOf(at("2027-07-01T21:00:00Z"))).toBe("2027-07-02");
  });

  it("takes a Date as well as a number", () => {
    expect(dayOf(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
  });

  it("keeps 28 March 2027 one day across the hour the clocks skip", () => {
    expect(dayOf(at("2027-03-27T21:59:59Z"))).toBe("2027-03-27");
    expect(dayOf(at("2027-03-27T22:00:00Z"))).toBe("2027-03-28");
    expect(dayOf(at("2027-03-28T00:59:59Z"))).toBe("2027-03-28");
    expect(dayOf(at("2027-03-28T01:00:00Z"))).toBe("2027-03-28");
    expect(dayOf(at("2027-03-28T20:59:59Z"))).toBe("2027-03-28");
    expect(dayOf(at("2027-03-28T21:00:00Z"))).toBe("2027-03-29");
  });

  it("keeps 31 October 2027 one day across the hour the clocks repeat", () => {
    expect(dayOf(at("2027-10-30T20:59:59Z"))).toBe("2027-10-30");
    expect(dayOf(at("2027-10-30T21:00:00Z"))).toBe("2027-10-31");
    expect(dayOf(at("2027-10-31T00:59:59Z"))).toBe("2027-10-31");
    expect(dayOf(at("2027-10-31T01:00:00Z"))).toBe("2027-10-31");
    expect(dayOf(at("2027-10-31T21:59:59Z"))).toBe("2027-10-31");
    expect(dayOf(at("2027-10-31T22:00:00Z"))).toBe("2027-11-01");
  });
});

describe("dayStart", () => {
  it("is Bucharest's midnight in winter and in summer", () => {
    expect(dayStart("2026-12-17")).toBe(at("2026-12-16T22:00:00Z"));
    expect(dayStart("2027-07-02")).toBe(at("2027-07-01T21:00:00Z"));
  });

  it("makes 28 March 2027 23 hours long and 31 October 2027 25 hours long", () => {
    expect(dayStart("2027-03-28")).toBe(at("2027-03-27T22:00:00Z"));
    expect(dayStart("2027-03-29") - dayStart("2027-03-28")).toBe(23 * HOUR);
    expect(dayStart("2027-10-31")).toBe(at("2027-10-30T21:00:00Z"));
    expect(dayStart("2027-11-01") - dayStart("2027-10-31")).toBe(25 * HOUR);
  });

  it("is the first instant dayOf gives the day for", () => {
    for (const day of ["2027-03-28", "2027-03-29", "2027-10-31", "2027-11-01", "2028-02-29"]) {
      expect(dayOf(dayStart(day))).toBe(day);
      expect(dayOf(dayStart(day) - 1)).toBe(addDays(day, -1));
    }
  });
});

describe("isDay and daySchema", () => {
  it("takes real days written YYYY-MM-DD", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2026-12-16")).toBe(true);
  });

  it("refuses days that don't exist and other spellings", () => {
    for (const value of ["2027-02-29", "2027-13-01", "2027-04-31", "2027-1-01", "16.12.2026", "2026-12-16T00:00", ""]) {
      expect(isDay(value)).toBe(false);
    }
    expect(daySchema.safeParse("2027-02-29").success).toBe(false);
    expect(daySchema.safeParse("2027-02-28").success).toBe(true);
  });
});

describe("addDays", () => {
  it("crosses months, years and the clock changes by calendar days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(addDays("2027-10-30", 2)).toBe("2027-11-01");
    expect(addDays("2027-05-05", 0)).toBe("2027-05-05");
  });
});
