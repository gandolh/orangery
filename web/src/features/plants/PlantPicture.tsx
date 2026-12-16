import type { Mood, PlantId, Stage } from "@orangery/shared";
import { PlaceholderPlant } from "./PlaceholderPlant";
import { pictureLabel } from "./words";

export interface PlantPictureProps {
  plant: PlantId;
  stage: Stage;
  mood: Mood;
  className?: string;
}

/**
 * Picks the drawing for a plant at a stage and mood. The pages ask for a plant only through here, so the art can
 * replace the placeholder without touching them.
 */
export function PlantPicture({ plant, stage, mood, className }: PlantPictureProps) {
  return <PlaceholderPlant stage={stage} mood={mood} label={pictureLabel(plant, stage, mood)} className={className} />;
}
