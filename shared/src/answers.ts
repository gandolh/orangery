import { z } from "zod";
import { bottlesSchema } from "./day.js";
import { cheerSchema, gardenSchema } from "./garden.js";
import { todayCountsSchema } from "./today.js";

/** `GET /api/today`: the tracker's counts and the plants' garden. */
export const todaySchema = todayCountsSchema.extend({ garden: gardenSchema });

/** `PUT /api/days/:day`: the count to set, not one to add, so a retried write is harmless. */
export const dayWriteSchema = z.object({ bottles: bottlesSchema });

/** The answer to a write: the new Today, and the cheer the write made, if any. */
export const dayWriteResultSchema = z.object({ today: todaySchema, cheer: cheerSchema.nullable() });

export type Today = z.infer<typeof todaySchema>;
export type DayWrite = z.infer<typeof dayWriteSchema>;
export type DayWriteResult = z.infer<typeof dayWriteResultSchema>;
