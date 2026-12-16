import { FULL_AT, PLANTS, SPROUT_AT, type Cheer, type Mood, type PlantId, type Stage } from "@orangery/shared";

/** "mint", "lemon tree": the plant's name as it sits in a sentence. */
export function plantName(plant: PlantId): string {
  return PLANTS[plant].name;
}

/** "Mint", "Lemon tree": the name on its own. */
export function plantTitle(plant: PlantId): string {
  const name = plantName(plant);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function coinsText(coins: number): string {
  return Math.abs(coins) === 1 ? `${String(coins)} coin` : `${String(coins)} coins`;
}

function daysText(days: number): string {
  return days === 1 ? "1 full day" : `${String(days)} full days`;
}

const STAGE_NAMES: Record<Stage, string> = { seed: "a seed", sprout: "a sprout", full: "fully grown" };

/** "A sprout · 6 full days to grow full": where the plant stands and what it needs next. */
export function stageLine(stage: Stage, fullDays: number): string {
  if (stage === "seed") return `A seed · ${daysText(SPROUT_AT - fullDays)} to sprout`;
  if (stage === "sprout") return `A sprout · ${daysText(FULL_AT - fullDays)} to grow full`;
  return `Fully grown · ${daysText(fullDays)}`;
}

const MOOD_LINES: Record<Mood, string> = {
  happy: "is happy: all four bottles today.",
  thirsty: "is thirsty: yesterday ended short.",
  content: "is waiting for today's bottles.",
};

export function moodLine(plant: PlantId, mood: Mood): string {
  return `The ${plantName(plant)} ${MOOD_LINES[mood]}`;
}

/** What the drawing says to a screen reader: "The mint, a sprout, thirsty". */
export function pictureLabel(plant: PlantId, stage: Stage, mood: Mood): string {
  return `The ${plantName(plant)}, ${STAGE_NAMES[stage]}, ${mood}`;
}

/** The words a cheer shows and announces. */
export function cheerText(cheer: Cheer, sill: PlantId): string {
  switch (cheer.kind) {
    case "fourth-bottle":
      return `All four bottles. The ${plantName(sill)} is happy.`;
    case "new-stage":
      return cheer.stage === "full"
        ? `The ${plantName(cheer.plant)} is fully grown.`
        : `The ${plantName(cheer.plant)} is ${STAGE_NAMES[cheer.stage]} now.`;
    case "streak":
      return `${String(cheer.streak)} full days in a row.`;
  }
}
