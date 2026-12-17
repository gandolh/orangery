import type { Mood, PlantId, Stage } from "@orangery/shared";
import { preload } from "react-dom";
import { cn } from "../../lib/cn";
import { isDrawn, spriteUrl } from "./art";
import { PlaceholderPlant } from "./PlaceholderPlant";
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
  /** Hold a drawn plant's first frame: only the plant on the sill moves. */
  still?: boolean;
  className?: string;
}

/**
 * Picks the drawing for a plant at a stage and mood. The pages ask for a plant only through here, so a plant's drawing
 * replaces its placeholder without touching them.
 */
export function PlantPicture({
  plant,
  stage,
  mood,
  cheer = null,
  eager = false,
  still = false,
  className,
}: PlantPictureProps) {
  const label = pictureLabel(plant, stage, mood);
  if (isDrawn(plant)) {
    // The cheer's strip is fetched early and quietly, so the cheer starts the moment the fourth bottle lands.
    if (eager) preload(spriteUrl(plant, stage, "cheer"), { as: "image", fetchPriority: "low" });
    const loop = cheer === null ? mood : "cheer";
    return (
      <PlantSprite
        source={spriteUrl(plant, stage, loop)}
        loop={loop}
        label={label}
        eager={eager}
        still={still}
        className={className}
      />
    );
  }
  return (
    <PlaceholderPlant
      key={cheer ?? 0}
      stage={stage}
      mood={mood}
      label={label}
      className={cn(className, cheer !== null && "motion-safe:animate-cheer")}
    />
  );
}
