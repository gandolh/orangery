// The orange tree's twelve loops as one film, in the mint's order (mintSheet.ts): frame f is loop
// floor(f / 8), cel f % 8; seed, sprout, full, and within each content, thirsty, happy, cheer. The
// strips for the page are cut from its frames by design/art/cut-strips.py.
import type { Ctx, Env } from "./core";
import type { Film } from "./film";
import { blit } from "./pixelArtKit";
import { orangeTreeCel, CELS, G, LOOPS, PALETTE, STAGES } from "./orangeTree";

const FPS = 8, DURATION = STAGES.length * LOOPS.length * CELS;

const draw = (ctx: Ctx, local: number, env: Env) => {
  const loop = Math.floor(local / CELS), cel = local % CELS;
  const stage = STAGES[Math.floor(loop / LOOPS.length)], kind = LOOPS[loop % LOOPS.length];
  blit(ctx, orangeTreeCel(stage, kind, cel), G, G, PALETTE, env.W * env.scale, env.H * env.scale, PALETTE[0]);
};

export const orangeTreeSheet: Film = {
  meta: { title: "orangeTreeSheet", W: G, H: G, fps: FPS, bpm: 60, durationFrames: DURATION },
  assets: { images: {} },
  shots: [{ id: "orangeTree", start: 0, end: DURATION, draw }],
};
