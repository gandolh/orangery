// The windowsill as a film of two frames: 0 the day, 1 the night. Cut to web/public/art by
// design/art/cut-strips.py.
import type { Ctx, Env } from "./core";
import type { Film } from "./film";
import { DAY, H, NIGHT, sillCells, W } from "./sill";

const draw = (ctx: Ctx, local: number, env: Env) => {
  const cells = sillCells(local === 0 ? DAY : NIGHT, local !== 0), cell = env.scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) { const c = cells[y * W + x]; let e = x + 1; while (e < W && cells[y * W + e] === c) e++; ctx.fillStyle = c; ctx.fillRect(x * cell, y * cell, (e - x) * cell, cell); x = e; }
  }
};

export const sillSheet: Film = {
  meta: { title: "sillSheet", W, H, fps: 1, bpm: 60, durationFrames: 2 },
  assets: { images: {} },
  shots: [{ id: "sill", start: 0, end: 2, draw }],
};
