import type { PlantId } from "@orangery/shared";
import type { Db } from "../../db/open.js";

export interface CoinStore {
  /** Every day that ended with all four bottles. */
  fullDays(userId: string): string[];
  /** Everything spent in the seed shop. */
  spent(userId: string): number;
  record(userId: string, plant: PlantId, price: number, at: string): void;
}

export function createCoinStore(db: Db): CoinStore {
  const selectFullDays = db.prepare<[string], { day: string }>(
    "SELECT day FROM days WHERE user_id = ? AND bottles = 4 ORDER BY day",
  );
  const selectSpent = db.prepare<[string], { spent: number }>(
    "SELECT COALESCE(SUM(price), 0) AS spent FROM purchases WHERE user_id = ?",
  );
  const insertPurchase = db.prepare<[string, PlantId, number, string]>(
    "INSERT INTO purchases (user_id, plant, price, bought_at) VALUES (?, ?, ?, ?)",
  );

  return {
    fullDays(userId) {
      return selectFullDays.all(userId).map((row) => row.day);
    },
    spent(userId) {
      return selectSpent.get(userId)?.spent ?? 0;
    },
    record(userId, plant, price, at) {
      insertPurchase.run(userId, plant, price, at);
    },
  };
}
