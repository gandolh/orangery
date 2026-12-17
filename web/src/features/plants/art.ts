import type { Mood, PlantId, Stage } from "@orangery/shared";
import { appBase } from "../../lib/base";

/** What a drawn plant is doing: its mood, or the cheer it plays after a full day. */
export type Loop = Mood | "cheer";

/** The plants drawn so far; the rest show the placeholder until their drawings land. */
const DRAWN: ReadonlySet<PlantId> = new Set<PlantId>(["mint", "aloe", "fern", "geranium", "lemon-tree", "orange-tree"]);

export function isDrawn(plant: PlantId): boolean {
  return DRAWN.has(plant);
}

/** A loop's strip: eight frames of 64 by 64 pixels side by side, as design/art/README.md lays out. */
export function spriteUrl(plant: PlantId, stage: Stage, loop: Loop, base: string = appBase()): string {
  return `${base}art/${plant}/${stage}-${loop}.png`;
}

/** The window and sill behind the plant on Today, by day (light) and by night (dark). */
export function sillUrl(time: "day" | "night", base: string = appBase()): string {
  return `${base}art/sill-${time}.png`;
}
