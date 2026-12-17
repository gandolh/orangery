import { z } from "zod";
import { addDays, isFull } from "./day.js";
import type { TodayCounts } from "./today.js";

/** The six plants, cheapest first. The mint is free and on the sill from the first day. */
export const PLANT_IDS = ["mint", "fern", "aloe", "geranium", "lemon-tree", "orange-tree"] as const;

export const plantIdSchema = z.enum(PLANT_IDS);
export type PlantId = z.infer<typeof plantIdSchema>;

export const STARTER_PLANT: PlantId = "mint";

export const PLANTS: Readonly<Record<PlantId, { name: string; price: number }>> = {
  mint: { name: "mint", price: 0 },
  fern: { name: "fern", price: 25 },
  aloe: { name: "aloe", price: 50 },
  geranium: { name: "geranium", price: 75 },
  "lemon-tree": { name: "lemon tree", price: 100 },
  "orange-tree": { name: "orange tree", price: 150 },
};

export const STAGES = ["seed", "sprout", "full"] as const;
export const stageSchema = z.enum(STAGES);
export type Stage = z.infer<typeof stageSchema>;

export const MOODS = ["content", "thirsty", "happy"] as const;
export const moodSchema = z.enum(MOODS);
export type Mood = z.infer<typeof moodSchema>;

/** Full days a plant needs to sprout, then to be full (3, then 7 more). */
export const SPROUT_AT = 3;
export const FULL_AT = 10;

/** The most one full day pays. */
export const MAX_PAY = 10;

export function stageOf(fullDays: number): Stage {
  if (fullDays >= FULL_AT) return "full";
  return fullDays >= SPROUT_AT ? "sprout" : "seed";
}

/** What day `n` of a streak pays: n, at most 10. */
export function payFor(streakDay: number): number {
  return Math.min(streakDay, MAX_PAY);
}

/**
 * Everything the full days have paid. Each pays by its place in its streak, so the coins are worked out from the days
 * on every read: a late write to yesterday reprices today, and an undo takes its coins back.
 */
export function coinsEarned(fullDays: Iterable<string>): number {
  let total = 0;
  let streakDay = 0;
  let last: string | undefined;
  for (const day of [...fullDays].sort()) {
    streakDay = last !== undefined && addDays(day, -1) === last ? streakDay + 1 : 1;
    total += payFor(streakDay);
    last = day;
  }
  return total;
}

/** How the plant looks today: happy when today is full, thirsty after a counted day that ended short. */
export function moodOf(counts: Pick<TodayCounts, "bottles" | "week">): Mood {
  if (isFull(counts.bottles)) return "happy";
  const yesterday = counts.week.at(-2);
  return yesterday !== undefined && yesterday.counted && !isFull(yesterday.bottles) ? "thirsty" : "content";
}

/** Streaks worth a cheer: 7, 30, 100 and every further 100. */
export function isStreakMilestone(streak: number): boolean {
  return streak === 7 || streak === 30 || (streak >= 100 && streak % 100 === 0);
}

export const sillSchema = z.object({
  plant: plantIdSchema,
  stage: stageSchema,
  mood: moodSchema,
  /** Full days credited to this plant. */
  fullDays: z.number().int().min(0),
});

/** The plants' half of the Today answer. */
export const gardenSchema = z.object({
  sill: sillSchema,
  /** Coins earned minus coins spent; an undo after spending can take it below zero. */
  coins: z.number().int(),
  /** What the next full day pays. */
  nextPay: z.number().int().min(1).max(MAX_PAY),
});

export type Sill = z.infer<typeof sillSchema>;
export type Garden = z.infer<typeof gardenSchema>;

/** A short animation the write that made it asks for; a write makes at most one, the biggest. */
export const cheerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fourth-bottle") }),
  z.object({ kind: z.literal("new-stage"), plant: plantIdSchema, stage: stageSchema }),
  z.object({ kind: z.literal("streak"), streak: z.number().int().min(1) }),
]);

export type Cheer = z.infer<typeof cheerSchema>;

/**
 * The cheer a write makes, from the answers before and after it. Only a write that made a day full cheers; a streak
 * milestone beats a new stage, which beats the fourth bottle.
 */
export function cheerFor(
  before: { streak: number; garden: Garden },
  after: { streak: number; garden: Garden },
  madeFull: boolean,
): Cheer | null {
  if (!madeFull) return null;
  if (after.streak > before.streak && isStreakMilestone(after.streak)) return { kind: "streak", streak: after.streak };
  const sill = after.garden.sill;
  if (sill.plant === before.garden.sill.plant && sill.stage !== before.garden.sill.stage) {
    return { kind: "new-stage", plant: sill.plant, stage: sill.stage };
  }
  return { kind: "fourth-bottle" };
}

/** `POST /api/plants` and `PUT /api/sill`: the plant to buy or to put on the sill. */
export const plantChoiceSchema = z.object({ plant: plantIdSchema });

export const plantEntrySchema = z.object({
  plant: plantIdSchema,
  price: z.number().int().min(0),
  owned: z.boolean(),
  onSill: z.boolean(),
  stage: stageSchema,
  fullDays: z.number().int().min(0),
});

/** `GET /api/plants`: the six plants, cheapest first, and the coins to spend. */
export const plantsSchema = z.object({
  plants: z.array(plantEntrySchema).length(PLANT_IDS.length),
  coins: z.number().int(),
});

export type PlantChoice = z.infer<typeof plantChoiceSchema>;
export type PlantEntry = z.infer<typeof plantEntrySchema>;
export type Plants = z.infer<typeof plantsSchema>;
