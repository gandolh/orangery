import { z } from "zod";
import { bottlesSchema, daySchema } from "./day.js";
import { cheerSchema, gardenSchema } from "./garden.js";
import { todayCountsSchema } from "./today.js";

/** When a count was set, in milliseconds since 1970. */
const setAtSchema = z.number().int().min(0);

/** `GET /api/today`: the tracker's counts and the plants' garden. */
export const todaySchema = todayCountsSchema.extend({
  garden: gardenSchema,
  /**
   * When the stored counts of today and yesterday were set, for the days that have one. A page sets its next count
   * after that time, even when its own clock runs behind. A server from before the set times sends none.
   */
  setAt: z.record(daySchema, setAtSchema).default({}),
});

/** `PUT /api/days/:day`: the count to set, not one to add, so a retried write is harmless. */
export const dayWriteSchema = z.object({
  bottles: bottlesSchema,
  /** When the owner set it, by the device's clock. Without one the count was set on arrival. */
  setAt: setAtSchema.optional(),
});

/** The answer to a write: the new Today, and the cheer the write made, if any. */
export const dayWriteResultSchema = z.object({ today: todaySchema, cheer: cheerSchema.nullable() });

export type Today = z.infer<typeof todaySchema>;
export type DayWrite = z.infer<typeof dayWriteSchema>;
export type DayWriteResult = z.infer<typeof dayWriteResultSchema>;
