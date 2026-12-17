import { useEffect, useState } from "react";
import { cn } from "../../lib/cn";
import type { Loop } from "./art";

/** How long one pass of a loop's eight frames takes: a slow sway, a slower droop, a quick perk, a quicker cheer. */
const LOOP_TIME: Record<Loop, string> = {
  content: "[--sprite-loop:1.4s]",
  thirsty: "[--sprite-loop:1.8s]",
  happy: "[--sprite-loop:1s]",
  cheer: "[--sprite-loop:0.8s]",
};

/**
 * The strip on screen: the one asked for once it has loaded, and until then the one before it, so a change of mood or
 * a cheer never blanks the plant while its strip arrives.
 */
function useLoadedSource(source: string): string {
  const [shown, setShown] = useState(source);
  useEffect(() => {
    if (shown === source) return;
    let live = true;
    const image = new Image();
    const show = () => {
      if (live) setShown(source);
    };
    image.addEventListener("load", show);
    image.addEventListener("error", show);
    image.src = source;
    return () => {
      live = false;
    };
  }, [source, shown]);
  return shown;
}

export interface PlantSpriteProps {
  /** The loop's strip: eight square frames side by side. */
  source: string;
  loop: Loop;
  label: string;
  /** Load the strip with the page (the plant on the sill) or once it nears the screen (the shelf and the shop). */
  eager?: boolean;
  /** Hold the first frame, as on the shelf, where only the plant on the sill moves. */
  still?: boolean;
  /** The box's size; a whole multiple of 64 pixels keeps every drawn pixel square. */
  className?: string;
}

/**
 * A drawn plant: the strip in a square window, stepped a frame at a time. With reduced motion, or when asked to keep
 * still, it holds the first frame, which is the loop's resting pose.
 */
export function PlantSprite({ source, loop, label, eager = false, still = false, className }: PlantSpriteProps) {
  const shown = useLoadedSource(source);
  return (
    <span role="img" aria-label={label} className={cn("relative block overflow-hidden", className)}>
      <img
        src={shown}
        alt=""
        width={512}
        height={64}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        className={cn(
          "absolute inset-y-0 left-0 h-full w-[800%] max-w-none select-none pixelated",
          !still && ["motion-safe:animate-sprite", LOOP_TIME[loop]],
        )}
      />
    </span>
  );
}
