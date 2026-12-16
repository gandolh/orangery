import type { Db } from "../../db/open.js";

export interface DayStore {
  /** The owner's first day, recorded as `today` the first time it is asked for. */
  firstDay(userId: string, today: string, at: string): string;
  /** Every day the owner has a count for. */
  counts(userId: string): Map<string, number>;
  /** Sets a day's count; the owner must already have a first day. */
  set(userId: string, day: string, bottles: number, at: string): void;
}

export function createDayStore(db: Db): DayStore {
  const insertOwner = db.prepare<[string, string, string]>(
    "INSERT INTO owners (user_id, first_day, created_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
  );
  const selectFirstDay = db.prepare<[string], { first_day: string }>("SELECT first_day FROM owners WHERE user_id = ?");
  const selectCounts = db.prepare<[string], { day: string; bottles: number }>(
    "SELECT day, bottles FROM days WHERE user_id = ? ORDER BY day",
  );
  const upsertDay = db.prepare<[string, string, number, string]>(`
    INSERT INTO days (user_id, day, bottles, changed_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, day) DO UPDATE SET bottles = excluded.bottles, changed_at = excluded.changed_at`);

  return {
    firstDay(userId, today, at) {
      insertOwner.run(userId, today, at);
      const row = selectFirstDay.get(userId);
      if (row === undefined) throw new Error("The owner's row vanished after it was written.");
      return row.first_day;
    },
    counts(userId) {
      return new Map(selectCounts.all(userId).map((row) => [row.day, row.bottles]));
    },
    set(userId, day, bottles, at) {
      upsertDay.run(userId, day, bottles, at);
    },
  };
}
