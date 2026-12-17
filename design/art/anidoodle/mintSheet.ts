// The mint's twelve loops as one film: frame f is loop floor(f / 8), cel f % 8, in the order
// seed, sprout, full, and within each content, thirsty, happy, cheer. The strips for the page are
// cut from its frames by design/art/cut-strips.py.
import type { Ctx, Env } from "./core";
import type { Film } from "./film";
import { blit } from "./pixelArtKit";
import { CELS, G, LOOPS, mintCel, PALETTE, STAGES } from "./mint";

const FPS = 8, DURATION = STAGES.length * LOOPS.length * CELS;

const draw = (ctx: Ctx, local: number, env: Env) => {
  const loop = Math.floor(local / CELS), cel = local % CELS;
  const stage = STAGES[Math.floor(loop / LOOPS.length)], kind = LOOPS[loop % LOOPS.length];
  blit(ctx, mintCel(stage, kind, cel), G, G, PALETTE, env.W * env.scale, env.H * env.scale, PALETTE[0]);
};

export const mintSheet: Film = {
  meta: { title: "mintSheet", W: G, H: G, fps: FPS, bpm: 60, durationFrames: DURATION },
  assets: { images: {} },
  shots: [{ id: "mint", start: 0, end: DURATION, draw }],
};
