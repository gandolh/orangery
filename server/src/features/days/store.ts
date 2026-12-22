import { plantIdSchema, type PlantId } from "@orangery/shared";
import type { Db } from "../../db/open.js";

export interface DayRecord {
  bottles: number;
  /** The plant on the sill when the day became full; null while it is short. */
  creditedTo: PlantId | null;
  /** When the count was set, in milliseconds since 1970. */
  setAt: number;
}

export interface DayStore {
  /** Every day the owner has a count for. */
  counts(userId: string): Map<string, number>;
  record(userId: string, day: string): DayRecord | undefined;
  /** Sets a day's record; the owner must already have a first day. */
  set(userId: string, day: string, record: DayRecord): void;
}

export function createDayStore(db: Db): DayStore {
  const selectCounts = db.prepare<[string], { day: string; bottles: number }>(
    "SELECT day, bottles FROM days WHERE user_id = ? ORDER BY day",
  );
  const selectRecord = db.prepare<
    [string, string],
    { bottles: number; credited_to: string | null; changed_at: string }
  >("SELECT bottles, credited_to, changed_at FROM days WHERE user_id = ? AND day = ?");
  const upsertDay = db.prepare<[string, string, number, PlantId | null, string]>(`
    INSERT INTO days (user_id, day, bottles, credited_to, changed_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, day) DO UPDATE SET
      bottles = excluded.bottles, credited_to = excluded.credited_to, changed_at = excluded.changed_at`);

  return {
    counts(userId) {
      return new Map(selectCounts.all(userId).map((row) => [row.day, row.bottles]));
    },
    record(userId, day) {
      const row = selectRecord.get(userId, day);
      if (row === undefined) return undefined;
      return {
        bottles: row.bottles,
        creditedTo: row.credited_to === null ? null : plantIdSchema.parse(row.credited_to),
        setAt: Date.parse(row.changed_at),
      };
    },
    set(userId, day, { bottles, creditedTo, setAt }) {
      upsertDay.run(userId, day, bottles, creditedTo, new Date(setAt).toISOString());
    },
  };
}
