import { coinsEarned } from "@orangery/shared";
import type { CoinStore } from "./store.js";

/**
 * Coins earned minus coins spent, worked out from the days on every read, so a late write to yesterday reprices today
 * and an undo takes its coins back. It goes below zero when an undo follows a purchase.
 */
export function balanceOf(coins: CoinStore, userId: string): number {
  return coinsEarned(coins.fullDays(userId)) - coins.spent(userId);
}
