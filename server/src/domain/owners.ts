import type { Db } from "../db/open.js";

/** The owner's row, which the days and the plants hang from. */
export interface OwnerStore {
  /**
   * The owner's first day. The first call records `today` as it, and the database gives a new owner the mint, on the
   * sill.
   */
  firstDay(userId: string, today: string, at: string): string;
}

export function createOwnerStore(db: Db): OwnerStore {
  const insertOwner = db.prepare<[string, string, string]>(
    "INSERT INTO owners (user_id, first_day, created_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
  );
  const selectFirstDay = db.prepare<[string], { first_day: string }>("SELECT first_day FROM owners WHERE user_id = ?");

  return {
    firstDay(userId, today, at) {
      insertOwner.run(userId, today, at);
      const row = selectFirstDay.get(userId);
      if (row === undefined) throw new Error("The owner's row vanished after it was written.");
      return row.first_day;
    },
  };
}
