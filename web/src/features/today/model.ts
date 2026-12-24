import {
  BOTTLES_PER_DAY,
  addDays,
  buildCounts,
  cheerFor,
  isFull,
  moodOf,
  payFor,
  type Cheer,
  type Today,
  type TodayCounts,
} from "@orangery/shared";

/** A day's count as it was set on this device. */
export interface Count {
  bottles: number;
  /** When it was set, in milliseconds since 1970. It tells two counts for one day apart, and which is newer. */
  setAt: number;
}

/** Counts set on this device that the server hasn't confirmed yet, one per day. */
export type Pending = Readonly<Record<string, Count>>;

function lookupIn(answer: Today, pending: Pending): (day: string) => number {
  const known = new Map(answer.week.map((entry) => [entry.day, entry.bottles]));
  return (day) => pending[day]?.bottles ?? known.get(day) ?? 0;
}

/**
 * The server's answer with other counts: the mood and the next pay follow the counts at once, while the coins and the
 * plant's full days wait for the server, which owns the credits.
 */
function withCounts(answer: Today, counts: TodayCounts): Today {
  const { garden } = answer;
  return {
    ...answer,
    ...counts,
    garden: { ...garden, sill: { ...garden.sill, mood: moodOf(counts) }, nextPay: payFor(counts.streak + 1) },
  };
}

/** What the page shows: the server's answer with the writes still waiting laid over it. */
export function withPending(answer: Today, pending: Pending): Today {
  return withCounts(answer, buildCounts(answer.today, answer.firstDay, lookupIn(answer, pending), answer.streakBefore));
}

/** How many days after `from` the day `to` is, both written YYYY-MM-DD. */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

/**
 * Moves an answer to a later day without the server, for a page whose day has ended before a new answer is here: the new
 * days are empty, and the streak before them is worked out from the days the answer knows.
 */
export function moveToDay(answer: Today, pending: Pending, day: string): Today {
  if (day <= answer.today) return answer;
  const lookup = lookupIn(answer, pending);
  const known = addDays(answer.today, -2);
  let streakBefore = 0;
  let at = addDays(day, -2);
  for (; at > known && isFull(lookup(at)); at = addDays(at, -1)) streakBefore += 1;
  if (at <= known) streakBefore += answer.streakBefore;
  const stored = new Map(answer.week.map((entry) => [entry.day, entry.bottles]));
  return withCounts(
    answer,
    buildCounts(day, answer.firstDay, (each) => stored.get(each) ?? 0, streakBefore),
  );
}

/**
 * The cheer for a count of `day` whose first answer was lost, worked out as the server does it: from the answer before
 * the count was sent and the one after it.
 */
export function missedCheer(before: Today, after: Today, day: string): Cheer | null {
  const wasFull = isFull(lookupIn(before, {})(day));
  return cheerFor(before, after, !wasFull && isFull(lookupIn(after, {})(day)));
}

/** What a tap on box `index` (from 0) sets today's count to, or null when that box does nothing. */
export function tapResult(bottles: number, index: number): number | null {
  if (index >= bottles) return Math.min(bottles + 1, BOTTLES_PER_DAY);
  if (index === bottles - 1) return bottles - 1;
  return null;
}

export function boxLabel(index: number, bottles: number): string {
  return `Bottle ${index + 1} of ${BOTTLES_PER_DAY}, ${index < bottles ? "drunk" : "not drunk yet"}`;
}

export function streakText(streak: number): string {
  if (streak === 0) return "No streak yet";
  return streak === 1 ? "1 full day in a row" : `${streak} full days in a row`;
}

const LONG_DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const SHORT_WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** "Wednesday 16 December" for a day written YYYY-MM-DD. */
export function longDay(day: string): string {
  return LONG_DAY.format(asDate(day)).replace(",", "");
}

/** "Wed" for a day written YYYY-MM-DD. */
export function shortWeekday(day: string): string {
  return SHORT_WEEKDAY.format(asDate(day));
}

/** What the week strip says about one day to a screen reader. */
export function weekDayLabel(day: string, bottles: number, counted: boolean, isToday: boolean): string {
  const name = isToday ? "Today" : longDay(day);
  if (!counted) return `${name}: before your first day`;
  return `${name}: ${bottles} of ${BOTTLES_PER_DAY} bottles`;
}
