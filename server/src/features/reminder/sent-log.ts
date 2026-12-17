import type { Db } from "../../db/open.js";

/** The days an owner's evening reminder was claimed for. */
export interface SentLog {
  /** Claims a day's reminder: true for the first claim, false when it was already claimed. */
  claim(userId: string, day: string, at: string): boolean;
  /** Drops the claims for days before `day`. */
  prune(day: string): void;
}

export function createSentLog(db: Db): SentLog {
  const insert = db.prepare<[string, string, string]>(
    "INSERT OR IGNORE INTO reminders_sent (user_id, day, claimed_at) VALUES (?, ?, ?)",
  );
  const prune = db.prepare<[string]>("DELETE FROM reminders_sent WHERE day < ?");
  return {
    claim: (userId, day, at) => insert.run(userId, day, at).changes === 1,
    prune(day) {
      prune.run(day);
    },
  };
}
