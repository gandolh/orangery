// ORANGERY · THE ORANGE TREE. Pixel art: one dwarf orange tree (Citrus x sinensis) in the mint's
// dip-glazed stoneware pot, at three stages (seed, sprout, full) in three moods (content, thirsty,
// happy), each a loop of eight cels, plus a cheer loop per stage.
//
// MEDIUM: as the mint (mint.ts), drawn with the lemon tree's citrus code (lemonTree.ts): the same pot,
// trunk, leaves, moods and cheer, in the sixteen colours below, whose first ten are the mint's.
// SUBJECT + REALISM: a potted orange tree, from knowledge of the plant: beside the lemon tree it is
// lower and rounder, a dense globe of darker, glossier leaves on a stouter trunk, and its fruit are
// round oranges with the calyx on top, seven of them on the grown tree only. The young plant is a short
// shoot with four leaves; the sprout a short brown stem with a round tuft at the top. Side view, light
// from the upper left.
// MOOD IS POSTURE, NEVER A FACE: as the lemon tree's. The pot never moves.
import { CELS, citrusCel, G, LOOPS, STAGES, type Citrus, type Loop, type Stage } from "./lemonTree";

export { CELS, G, LOOPS, STAGES };

export const PALETTE = [
  "#ff00ff", // 0 empty (keyed out when the strips are cut)
  "#2b2522", // 1 outline, warm near-black
  "#9c8263", // 2 stoneware shadow, dry soil, a dry leaf's shade
  "#c9b08b", // 3 stoneware, a dry leaf
  "#ece0c6", // 4 stoneware lit, seed, sparkle, the fruit's shine
  "#3d5c78", // 5 glaze shadow
  "#5b84a6", // 6 glaze
  "#a3c8e4", // 7 glaze lit, water drop
  "#3a281d", // 8 soil, deep, the bark's shade
  "#5c4232", // 9 soil, the bark
  "#1a4128", // 10 leaf shadow, the calyx
  "#2d6b35", // 11 leaf
  "#549a45", // 12 leaf lit
  "#a3cf76", // 13 leaf shine
  "#cf5f17", // 14 orange shadow
  "#f5952b", // 15 orange
];

/** The orange tree: low and round, a dense dark crown, seven round oranges. */
const ORANGE: Citrus = {
  fruit: "orange",
  seed: { tall: 5.5, bob: 24, leaves: [[0.45, -2.9, 4], [0.6, 0, 4.2], [1, -2, 4.4], [1, -1.1, 4.4]] },
  sprout: { tall: 17, lean: -0.03, leaves: [[0.4, -3, 5], [0.55, -0.1, 5.2], [0.72, -2.7, 5.4], [0.85, -0.4, 5.4], [1, -2.4, 5.2], [1, -0.7, 5.2], [1, -1.55, 5], [0.92, -2, 4.8], [0.92, -1.1, 4.8]] },
  crown: { cx: 31.5, cy: 28, rx: 15.5, ry: 11, far: 34, near: 42, len: 4.9, wid: 2.8 },
  trunk: { top: 36, w: 3, fork: 0.7 },
  fruitAt: [[20.5, 30.5, 2.4], [37, 25, 2.4], [27, 34.5, 2.3], [42.5, 31.5, 2.4], [30, 27, 2.3], [45.5, 25.5, 2.2], [24, 23.5, 2.2]],
};

/** One cel of one loop of the orange tree, as palette indices, row by row. */
export function orangeTreeCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  return citrusCel(ORANGE, stage, loop, cel);
}
