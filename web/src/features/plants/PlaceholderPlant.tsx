import type { Mood, Stage } from "@orangery/shared";
import { cn } from "../../lib/cn";

export interface PlaceholderPlantProps {
  stage: Stage;
  mood: Mood;
  label: string;
  className?: string;
}

/** A leaf from the stem at (x, y), pointing `side` (-1 left, 1 right), lifted by `lift` degrees. */
function Leaf({
  x,
  y,
  size,
  side,
  lift,
  dry,
}: {
  x: number;
  y: number;
  size: number;
  side: number;
  lift: number;
  dry: boolean;
}) {
  return (
    <ellipse
      cx={x + side * size}
      cy={y}
      rx={size}
      ry={size * 0.45}
      transform={`rotate(${String(-side * lift)} ${String(x)} ${String(y)})`}
      className={dry ? "fill-leaf-dry" : "fill-leaf"}
    />
  );
}

/** Pairs of leaves up the stem, lowest first: [height on the stem, leaf size]. */
const FULL_LEAVES: readonly (readonly [number, number])[] = [
  [56, 11],
  [45, 10],
  [34, 8.5],
  [25, 7],
];

/**
 * A plain stand-in drawing: a pot, and a seed, a sprout or a grown plant in it. Thirsty droops and yellows, happy lifts
 * its leaves. Every plant looks the same here; the name beside it says which.
 */
export function PlaceholderPlant({ stage, mood, label, className }: PlaceholderPlantProps) {
  const dry = mood === "thirsty";
  const lift = mood === "happy" ? 34 : dry ? -18 : 18;
  const tilt = dry ? -12 : 0;
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className={cn("block", className)}>
      <g transform={`rotate(${String(tilt)} 50 66)`}>
        {stage === "seed" && (
          <>
            <ellipse cx={50} cy={61.5} rx={7.5} ry={5} className="fill-seed" />
            <path d="M50 57 q1.5 -4 4.5 -5" strokeWidth={2} strokeLinecap="round" className="fill-none stroke-stem" />
          </>
        )}
        {stage === "sprout" && (
          <>
            <path d="M50 66 V46" strokeWidth={2.4} strokeLinecap="round" className="fill-none stroke-stem" />
            <Leaf x={50} y={47} size={8} side={-1} lift={lift} dry={dry} />
            <Leaf x={50} y={47} size={8} side={1} lift={lift} dry={dry} />
          </>
        )}
        {stage === "full" && (
          <>
            <path d="M50 66 V18" strokeWidth={2.8} strokeLinecap="round" className="fill-none stroke-stem" />
            {FULL_LEAVES.map(([y, size]) => (
              <g key={y}>
                <Leaf x={50} y={y} size={size} side={-1} lift={lift} dry={dry} />
                <Leaf x={50} y={y} size={size} side={1} lift={lift} dry={dry} />
              </g>
            ))}
            <ellipse cx={50} cy={16} rx={4.5} ry={7} className={dry ? "fill-leaf-dry" : "fill-leaf"} />
          </>
        )}
      </g>
      <ellipse cx={50} cy={66} rx={20} ry={3.2} className="fill-soil" />
      <path d="M31 70 H69 L64.5 95 H35.5 Z" className="fill-pot" />
      <rect x={27} y={64} width={46} height={8} rx={2} className="fill-pot-rim" />
    </svg>
  );
}
