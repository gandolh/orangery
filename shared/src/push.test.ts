import { describe, expect, it } from "vitest";
import { minutesIntoDay } from "./day.js";
import { isPushEndpoint, reminderText } from "./push.js";

describe("reminderText", () => {
  it("reads well for each count left", () => {
    expect([1, 2, 3, 4].map(reminderText)).toEqual([
      { title: "1 bottle left today", body: "Half a litre to go before midnight." },
      { title: "2 bottles left today", body: "A litre to go before midnight." },
      { title: "3 bottles left today", body: "One and a half litres to go before midnight." },
      { title: "4 bottles left today", body: "Two litres to go before midnight." },
    ]);
  });

  it("has nothing to say for a full day or a count that can't be", () => {
    for (const left of [0, 5, 1.5, -1]) expect(() => reminderText(left)).toThrow(RangeError);
  });
});

describe("isPushEndpoint", () => {
  it("takes a push service's https URL and nothing local", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    for (const endpoint of [
      "http://fcm.googleapis.com/x",
      "https://10.0.0.5/push",
      "https://localhost/push",
      "https://printer.local/push",
      "https://user:pass@push.example.com/x",
      "not a url",
    ]) {
      expect(isPushEndpoint(endpoint), endpoint).toBe(false);
    }
  });
});

describe("minutesIntoDay", () => {
  it("reads Bucharest's wall clock, the days the clocks change included", () => {
    expect(minutesIntoDay(new Date("2027-03-10T19:59:00+02:00"))).toBe(19 * 60 + 59);
    expect(minutesIntoDay(new Date("2027-03-28T20:00:00+03:00"))).toBe(20 * 60);
    expect(minutesIntoDay(new Date("2027-10-31T20:00:00+02:00"))).toBe(20 * 60);
    expect(minutesIntoDay(new Date("2027-03-10T00:00:00+02:00"))).toBe(0);
  });
});
