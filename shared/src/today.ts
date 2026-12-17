import { z } from "zod";
import { addDays, bottlesSchema, daySchema, isFull } from "./day.js";

/** Days the week strip shows, today last. */
export const WEEK_LENGTH = 7;

export const weekDaySchema = z.object({
  day: daySchema,
  bottles: bottlesSchema,
  /** False for days before the owner's first day: they were never missed. */
  counted: z.boolean(),
});

/** The tracker's half of the Today answer: the day, its bottles, the week strip and the streak. */
export const todayCountsSchema = z.object({
  /** The Bucharest day the server says it is. */
  today: daySchema,
  bottles: bottlesSchema,
  /** The owner's first day: days before it don't count. */
  firstDay: daySchema,
  /** The last seven days, today last. */
  week: z.array(weekDaySchema).length(WEEK_LENGTH),
  streak: z.number().int().min(0),
  /** Full days in a row ending the day before yesterday, so a page can work out the streak while a write waits. */
  streakBefore: z.number().int().min(0),
});

export type WeekDay = z.infer<typeof weekDaySchema>;
export type TodayCounts = z.infer<typeof todayCountsSchema>;

/** Full days in a row ending on `day`, reading each day's bottles from `bottlesOn`. */
export function fullDaysEndingOn(day: string, bottlesOn: (day: string) => number): number {
  let count = 0;
  for (let at = day; isFull(bottlesOn(at)); at = addDays(at, -1)) count += 1;
  return count;
}

/**
 * The tracker's half of Today from the day, the first day, the bottles of the last seven days and the streak that
 * ended the day before yesterday. The server builds it from its rows; a page rebuilds it with the writes still waiting.
 */
export function buildCounts(
  today: string,
  firstDay: string,
  bottlesOn: (day: string) => number,
  streakBefore: number,
): TodayCounts {
  const week = Array.from({ length: WEEK_LENGTH }, (_, index): WeekDay => {
    const day = addDays(today, index - (WEEK_LENGTH - 1));
    const counted = day >= firstDay;
    return { day, bottles: counted ? bottlesOn(day) : 0, counted };
  });
  const yesterday = addDays(today, -1);
  const lookup = (day: string) => (day === today || day === yesterday ? bottlesOn(day) : 0);
  const throughYesterday = isFull(lookup(yesterday)) ? streakBefore + 1 : 0;
  const streak = isFull(lookup(today)) ? throughYesterday + 1 : throughYesterday;
  return { today, bottles: bottlesOn(today), firstDay, week, streak, streakBefore };
}
