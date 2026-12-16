import { plantIdSchema, type PlantId } from "@orangery/shared";
import type { Db } from "../../db/open.js";

export interface PlantStore {
  owned(userId: string): Set<PlantId>;
  give(userId: string, plant: PlantId, at: string): void;
  sillPlant(userId: string): PlantId;
  putOnSill(userId: string, plant: PlantId): void;
  /** Each plant's full days: the days credited to it. */
  credits(userId: string): Map<PlantId, number>;
}

export function createPlantStore(db: Db): PlantStore {
  const selectOwned = db.prepare<[string], { plant: string }>("SELECT plant FROM owned_plants WHERE user_id = ?");
  const insertOwned = db.prepare<[string, PlantId, string]>(
    "INSERT INTO owned_plants (user_id, plant, owned_at) VALUES (?, ?, ?)",
  );
  const selectSill = db.prepare<[string], { sill_plant: string }>("SELECT sill_plant FROM owners WHERE user_id = ?");
  const updateSill = db.prepare<[PlantId, string]>("UPDATE owners SET sill_plant = ? WHERE user_id = ?");
  const selectCredits = db.prepare<[string], { plant: string; days: number }>(`
    SELECT credited_to AS plant, COUNT(*) AS days FROM days
    WHERE user_id = ? AND credited_to IS NOT NULL GROUP BY credited_to`);

  return {
    owned(userId) {
      return new Set(selectOwned.all(userId).map((row) => plantIdSchema.parse(row.plant)));
    },
    give(userId, plant, at) {
      insertOwned.run(userId, plant, at);
    },
    sillPlant(userId) {
      const row = selectSill.get(userId);
      if (row === undefined) throw new Error("The sill was read before the owner's row was written.");
      return plantIdSchema.parse(row.sill_plant);
    },
    putOnSill(userId, plant) {
      updateSill.run(plant, userId);
    },
    credits(userId) {
      return new Map(selectCredits.all(userId).map((row) => [plantIdSchema.parse(row.plant), row.days]));
    },
  };
}
