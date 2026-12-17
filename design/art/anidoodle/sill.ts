// ORANGERY · THE WINDOWSILL, behind the plant. Pixel art on the mint's own grid (one cell is one
// cell of the plant), so the plant stands on it at the same scale. Frame 0 is the day, frame 1 the
// night, for the page's light and dark themes.
//
// IDEA: a quiet window the plant has to itself. Two panes with a mullion between, sky, a far line
// of roofs and trees, and the sill the pot stands on, seen a little from above. Low contrast
// everywhere: the plant and the boxes under it lead, so nothing here is darker than the plant's
// outline or as saturated as its leaves.
// LIGHT: day, from the upper left, flat and soft; night, a thin moon and two lit windows far off.
// ORDER: sky bands (dithered), the far roofs, the frame and the mullion, the sill top and its front
// edge, the shadow under the lip, the small lights last.
export const W = 200, H = 72;
// where the pot's foot meets the sill: the sprite's bottom row sits on this row
export const SILL_TOP = 57, SILL_FRONT = 61;

type Theme = { sky: string[]; far: string; farLit: string; frame: string[]; sill: string[]; wall: string; light: string; star: string };
export const DAY: Theme = {
  sky: ["#cfe1ec", "#d9e8f0", "#e3eef3", "#ecf3f5"],
  far: "#c6d8d4", farLit: "#d4e3dc",
  frame: ["#f4efe5", "#e4dccd", "#cdc1ab"],
  sill: ["#e0cba8", "#c9ad85", "#a88a63", "#8d7253"],
  wall: "#e9e3d6", light: "#fbf6ea", star: "#ffffff",
};
export const NIGHT: Theme = {
  sky: ["#18233a", "#1c2a43", "#22324d", "#283a55"],
  far: "#121a28", farLit: "#d6b16a",
  frame: ["#3a4252", "#30374a", "#262c3b"],
  sill: ["#5b4b3d", "#4b3d31", "#3a2f26", "#2c241d"],
  wall: "#1d212b", light: "#8fa3c2", star: "#c9d6ea",
};

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

/** The backdrop as colours, row by row. */
export function sillCells(t: Theme, night: boolean): string[] {
  const out: string[] = new Array(W * H).fill(t.wall);
  const set = (x: number, y: number, c: string) => { if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = c; };
  const PANE_TOP = 4, PANE_BOT = SILL_TOP - 4, L = 14, R = W - 15, MID = W / 2;
  // sky: four bands, each edge broken by an ordered dither, lightest at the horizon
  for (let y = PANE_TOP; y < PANE_BOT; y++) for (let x = L; x <= R; x++) {
    const v = ((y - PANE_TOP) / (PANE_BOT - PANE_TOP)) * 3.999;
    const band = Math.floor(v), frac = v - band;
    const up = BAYER[y & 3][x & 3] / 16 < frac && band < 3 ? band + 1 : band;
    set(x, y, t.sky[up]);
  }
  // the far line: roofs and two round trees, quiet, along the bottom of the panes
  const roofs: [number, number, number][] = [[L, 30, 7], [40, 22, 11], [62, 28, 6], [118, 26, 9], [150, 34, 5]];
  for (const [x0, w, h] of roofs) for (let x = x0; x < x0 + w; x++) {
    const peak = h - Math.abs(x - (x0 + w / 2)) * 0.35;
    for (let y = Math.round(PANE_BOT - peak); y < PANE_BOT; y++) set(x, y, t.far);
  }
  for (const [cx, r] of [[96, 6], [168, 5]] as [number, number][]) for (let y = PANE_BOT - 2 * r - 2; y < PANE_BOT; y++) for (let x = cx - r; x <= cx + r; x++)
    if ((x - cx) ** 2 + (y - (PANE_BOT - r - 1)) ** 2 <= r * r + r || y >= PANE_BOT - r) set(x, y, t.far);
  if (night) {
    for (const [x, y] of [[48, PANE_BOT - 6], [128, PANE_BOT - 5]]) { set(x, y, t.farLit); set(x + 1, y, t.farLit); set(x, y + 1, t.farLit); set(x + 1, y + 1, t.farLit); }
    for (const [x, y] of [[30, 12], [61, 8], [79, 18], [138, 10], [157, 21], [112, 15], [44, 24]]) set(x, y, t.star);
    // a thin moon, upper right pane
    for (let y = 7; y <= 15; y++) for (let x = 166; x <= 176; x++) {
      const a = (x - 171) ** 2 + (y - 11) ** 2 <= 20, b = (x - 173) ** 2 + (y - 10) ** 2 <= 18;
      if (a && !b) set(x, y, t.light);
    }
  } else {
    // one small cloud, drawn flat
    for (const [x0, y0, w] of [[150, 13, 14], [146, 15, 22], [154, 11, 7]]) for (let x = x0; x < x0 + w; x++) set(x, y0, t.light), set(x, y0 + 1, t.light);
  }
  // the frame: head, jambs, the mullion and the bottom rail, lit on the upper-left faces
  const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  rect(L - 4, 0, R + 4, PANE_TOP - 1, t.frame[1]); rect(L - 4, 0, R + 4, 0, t.frame[0]); rect(L, PANE_TOP - 1, R, PANE_TOP - 1, t.frame[2]);
  rect(L - 4, 0, L - 1, PANE_BOT + 3, t.frame[1]); rect(L - 4, 0, L - 4, PANE_BOT + 3, t.frame[0]);
  rect(R + 1, 0, R + 4, PANE_BOT + 3, t.frame[1]); rect(R + 1, PANE_TOP, R + 1, PANE_BOT, t.frame[2]);
  rect(MID - 2, PANE_TOP, MID + 1, PANE_BOT, t.frame[1]); rect(MID - 2, PANE_TOP, MID - 2, PANE_BOT, t.frame[0]); rect(MID + 1, PANE_TOP, MID + 1, PANE_BOT, t.frame[2]);
  rect(L - 4, PANE_BOT, R + 4, SILL_TOP - 1, t.frame[1]); rect(L, PANE_BOT, R, PANE_BOT, t.frame[2]);
  // the sill: its top seen from a little above, then the front edge, then the shadow under it
  rect(0, SILL_TOP, W - 1, SILL_FRONT - 1, t.sill[0]);
  rect(0, SILL_TOP, W - 1, SILL_TOP, t.sill[1]);
  for (let x = 0; x < W; x += 1) if ((x * 7) % 23 === 0) set(x, SILL_TOP + 2, t.sill[1]);   // the grain, sparse
  rect(0, SILL_FRONT, W - 1, SILL_FRONT + 4, t.sill[1]);
  rect(0, SILL_FRONT, W - 1, SILL_FRONT, t.sill[0]);
  rect(0, SILL_FRONT + 5, W - 1, SILL_FRONT + 5, t.sill[2]);
  rect(0, SILL_FRONT + 6, W - 1, H - 1, t.wall);
  // the pot's shadow on the sill top, where the plant always stands (centred, its foot on row SILL_TOP + 2)
  rect(W / 2 - 10, SILL_TOP + 3, W / 2 + 10, SILL_TOP + 3, t.sill[1]);
  rect(W / 2 - 7, SILL_TOP + 3, W / 2 + 8, SILL_TOP + 3, t.sill[2]);
  return out;
}
