import { z } from "zod";

/** Orangery's days are Bucharest's, wherever the phone is. */
export const DAY_ZONE = "Europe/Bucharest";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const wallClockFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: DAY_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(instant: number): WallClock {
  const clock: WallClock = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of wallClockFormat.formatToParts(instant)) {
    if (part.type in clock) clock[part.type as keyof WallClock] = Number(part.value);
  }
  return clock;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The Bucharest day an instant falls on, as `YYYY-MM-DD`. */
export function dayOf(instant: Date | number): string {
  const { year, month, day } = wallClock(Number(instant));
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Minutes past midnight on Bucharest's wall clock at an instant: 20:00 is 1200 on every day, the clock changes too. */
export function minutesIntoDay(instant: Date | number): number {
  const { hour, minute } = wallClock(Number(instant));
  return hour * 60 + minute;
}

/** Whether a string is a real calendar day written `YYYY-MM-DD`. */
export function isDay(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** The day `count` days after `day` (before it when negative). */
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

/** How far Bucharest's clock is ahead of UTC at an instant, in milliseconds. */
function offsetAt(instant: number): number {
  const clock = wallClock(instant);
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second);
  return asUtc - (instant - (((instant % 1000) + 1000) % 1000));
}

/**
 * The instant a Bucharest day begins. Bucharest moves its clocks at 03:00 and 04:00, never at midnight, so every day
 * has exactly one; the second look settles the offset on the night the clocks move.
 */
export function dayStart(day: string): number {
  const midnightUtc = Date.parse(`${day}T00:00:00Z`);
  const guess = midnightUtc - offsetAt(midnightUtc);
  return midnightUtc - offsetAt(guess);
}

/** A day holds four bottles: the goal and the most it takes. */
export const BOTTLES_PER_DAY = 4;

export const bottlesSchema = z.number().int().min(0).max(BOTTLES_PER_DAY);

/** A full day has four bottles. */
export function isFull(bottles: number): boolean {
  return bottles >= BOTTLES_PER_DAY;
}

/** A day written `YYYY-MM-DD`, checked to be a real one. */
export const daySchema = z.string().refine(isDay, { message: "A day is written YYYY-MM-DD." });
