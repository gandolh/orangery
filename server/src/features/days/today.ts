import { addDays, buildToday, dayOf, fullDaysEndingOn, type Today } from "@orangery/shared";
import { ApiError } from "../../lib/api-error.js";
import type { DayStore } from "./store.js";

/** The Today answer for an owner at an instant; the first call records the owner's first day. */
export function todayFor(days: DayStore, userId: string, now: Date): Today {
  const today = dayOf(now);
  const firstDay = days.firstDay(userId, today, now.toISOString());
  const counts = days.counts(userId);
  const bottlesOn = (day: string) => counts.get(day) ?? 0;
  return buildToday(today, firstDay, bottlesOn, fullDaysEndingOn(addDays(today, -2), bottlesOn));
}

/**
 * Sets a day's bottles. Today and yesterday are open, so a tap queued before midnight still lands; any other day, and
 * a day before the owner's first, is closed.
 */
export function setBottles(days: DayStore, userId: string, day: string, bottles: number, now: Date): void {
  const today = dayOf(now);
  const firstDay = days.firstDay(userId, today, now.toISOString());
  if ((day !== today && day !== addDays(today, -1)) || day < firstDay) {
    throw new ApiError("day_closed", `Only today and yesterday can change, and ${day} is neither.`);
  }
  days.set(userId, day, bottles, now.toISOString());
}
