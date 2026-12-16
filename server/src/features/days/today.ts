import {
  addDays,
  buildCounts,
  cheerFor,
  dayOf,
  fullDaysEndingOn,
  isFull,
  type DayWriteResult,
  type PlantId,
  type Today,
} from "@orangery/shared";
import type { OwnerStore } from "../../domain/owners.js";
import { ApiError } from "../../lib/api-error.js";
import { gardenFor, type GardenStores } from "../plants/index.js";
import type { DayStore } from "./store.js";

export interface TodayStores extends GardenStores {
  owners: OwnerStore;
  days: DayStore;
}

/** The Today answer for an owner at an instant; the first call records the owner's first day. */
export function todayFor(stores: TodayStores, userId: string, now: Date): Today {
  const today = dayOf(now);
  const firstDay = stores.owners.firstDay(userId, today, now.toISOString());
  const counts = stores.days.counts(userId);
  const bottlesOn = (day: string) => counts.get(day) ?? 0;
  const tracker = buildCounts(today, firstDay, bottlesOn, fullDaysEndingOn(addDays(today, -2), bottlesOn));
  return { ...tracker, garden: gardenFor(stores, userId, tracker) };
}

/**
 * Sets a day's bottles and answers with the new Today and the cheer the write made. Today and yesterday are open, so
 * a tap queued before midnight still lands; any other day, and a day before the owner's first, is closed. A day that
 * becomes full is credited to the plant on the sill at that moment, keeps that credit while it stays full, and loses it
 * when it stops being full.
 */
export function writeDay(stores: TodayStores, userId: string, day: string, bottles: number, now: Date): DayWriteResult {
  const before = todayFor(stores, userId, now);
  if ((day !== before.today && day !== addDays(before.today, -1)) || day < before.firstDay) {
    throw new ApiError("day_closed", `Only today and yesterday can change, and ${day} is neither.`);
  }
  const previous = stores.days.record(userId, day);
  const wasFull = previous !== undefined && isFull(previous.bottles);
  let creditedTo: PlantId | null = null;
  if (isFull(bottles)) creditedTo = (wasFull ? previous.creditedTo : null) ?? stores.plants.sillPlant(userId);
  stores.days.set(userId, day, { bottles, creditedTo }, now.toISOString());
  const after = todayFor(stores, userId, now);
  return { today: after, cheer: cheerFor(before, after, !wasFull && isFull(bottles)) };
}
