import { PLANT_IDS, PLANTS, stageOf, type PlantId, type Plants } from "@orangery/shared";

/** A plants answer with `coins` to spend: the plants in `owned` on the shelf, the first of them on the sill. */
export function plantsAnswer(
  coins: number,
  owned: readonly string[] = ["mint"],
  fullDays: Partial<Record<PlantId, number>> = {},
): Plants {
  return {
    coins,
    plants: PLANT_IDS.map((plant) => ({
      plant,
      price: PLANTS[plant].price,
      owned: owned.includes(plant),
      onSill: owned[0] === plant,
      stage: stageOf(fullDays[plant] ?? 0),
      fullDays: fullDays[plant] ?? 0,
    })),
  };
}
