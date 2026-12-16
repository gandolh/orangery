import {
  moodOf,
  payFor,
  PLANT_IDS,
  PLANTS,
  stageOf,
  type Garden,
  type PlantId,
  type Plants,
  type TodayCounts,
} from "@orangery/shared";
import { ApiError } from "../../lib/api-error.js";
import { balanceOf, type CoinStore } from "../coins/index.js";
import type { PlantStore } from "./store.js";

export interface GardenStores {
  plants: PlantStore;
  coins: CoinStore;
}

/** The plants' half of the Today answer: the sill plant at its stage and mood, the balance and the next day's pay. */
export function gardenFor({ plants, coins }: GardenStores, userId: string, counts: TodayCounts): Garden {
  const plant = plants.sillPlant(userId);
  const fullDays = plants.credits(userId).get(plant) ?? 0;
  return {
    sill: { plant, stage: stageOf(fullDays), mood: moodOf(counts), fullDays },
    coins: balanceOf(coins, userId),
    nextPay: payFor(counts.streak + 1),
  };
}

/** The six plants, cheapest first, with what the owner has and the coins to spend. */
export function plantsFor({ plants, coins }: GardenStores, userId: string): Plants {
  const owned = plants.owned(userId);
  const sill = plants.sillPlant(userId);
  const credits = plants.credits(userId);
  return {
    plants: PLANT_IDS.map((plant) => {
      const fullDays = credits.get(plant) ?? 0;
      return {
        plant,
        price: PLANTS[plant].price,
        owned: owned.has(plant),
        onSill: plant === sill,
        stage: stageOf(fullDays),
        fullDays,
      };
    }),
    coins: balanceOf(coins, userId),
  };
}

/** Buys a plant onto the shelf; the shop waits while the balance is short, below zero included. */
export function buyPlant({ plants, coins }: GardenStores, userId: string, plant: PlantId, at: string): void {
  const { name, price } = PLANTS[plant];
  if (plants.owned(userId).has(plant)) throw new ApiError("already_owned", `The ${name} is already on the shelf.`);
  const balance = balanceOf(coins, userId);
  if (price > balance) {
    throw new ApiError("not_enough_coins", `The ${name} costs ${price} coins, and there are ${balance}.`);
  }
  coins.record(userId, plant, price, at);
  plants.give(userId, plant, at);
}

/** Puts an owned plant on the sill. Days already credited stay with the plant they grew. */
export function putOnSill(plants: PlantStore, userId: string, plant: PlantId): void {
  if (!plants.owned(userId).has(plant)) {
    throw new ApiError("not_owned", `The ${PLANTS[plant].name} isn't on the shelf yet.`);
  }
  plants.putOnSill(userId, plant);
}
