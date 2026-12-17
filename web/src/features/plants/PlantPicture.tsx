import type { Mood, PlantId, Stage } from "@orangery/shared";
import { preload } from "react-dom";
import { spriteUrl } from "./art";
import { PlantSprite } from "./PlantSprite";
import { pictureLabel } from "./words";

export interface PlantPictureProps {
  plant: PlantId;
  stage: Stage;
  mood: Mood;
  /** The cheer playing now, by its id, or nothing. A new id plays it again. */
  cheer?: number | null;
  /** On screen from the start (the sill), so loaded with the page; the shelf's and the shop's wait until near. */
  eager?: boolean;
  /** Hold the first frame: only the plant on the sill moves. */
  still?: boolean;
  className?: string;
}

/** Picks a plant's drawing for its stage and mood, or its cheer while one plays. The pages ask for a plant only here. */
export function PlantPicture({
  plant,
  stage,
  mood,
  cheer = null,
  eager = false,
  still = false,
  className,
}: PlantPictureProps) {
  // The cheer's strip is fetched early and quietly, so the cheer starts the moment the fourth bottle lands.
  if (eager) preload(spriteUrl(plant, stage, "cheer"), { as: "image", fetchPriority: "low" });
  const loop = cheer === null ? mood : "cheer";
  return (
    <PlantSprite
      source={spriteUrl(plant, stage, loop)}
      loop={loop}
      label={pictureLabel(plant, stage, mood)}
      eager={eager}
      still={still}
      className={className}
    />
  );
}
