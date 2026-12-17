// ORANGERY · THE GERANIUM. Pixel art: one zonal geranium (Pelargonium x hortorum) in the mint's
// dip-glazed stoneware pot, at three stages (seed, sprout, full) in three moods (content, thirsty,
// happy), each a loop of eight cels, plus a cheer loop per stage.
//
// MEDIUM: as the mint (mint.ts): cells on a 64 x 64 grid, each one of the sixteen colours below;
// index 0 is empty. The first ten colours, the pot, the soil and the framing are the mint's, cell for
// cell, so the six plants stand in one pot on one sill. Every pose is whole cells.
// SUBJECT + REALISM: the zonal geranium, from knowledge of the plant: a low mound of round leaves with
// scalloped edges, each on its own stalk, with a dark horseshoe band (the zone) across the blade; above
// them, on long bare stalks, round heads of many small red flowers, lit on the side facing the light.
// The young plant is two round seed leaves and one red bud; the sprout a few leaves and one small
// head; the grown plant a mound of ten leaves under three heads. Side view, light from the upper left.
// MOOD IS POSTURE, NEVER A FACE: content leaves and heads sway; thirsty leaves sag and tip edge-on, the
// lower ones dry to the colour of the clay, the heads nod and darken and drop petals on the cracked
// soil; happy leaves lift, the heads stand up full and bright, a drop of water on two leaves; the
// cheer squashes, stretches and throws drops. The pot never moves.
// ORDER: pot (fixed), soil, far leaves, the flower stalks and heads, the outer leaves, the near leaves,
// the outline swept once round the plant, petals on the soil, drops last.

export const PALETTE = [
  "#ff00ff", // 0 empty (keyed out when the strips are cut)
  "#2b2522", // 1 outline, warm near-black
  "#9c8263", // 2 stoneware shadow, dry soil, a dry leaf's shade
  "#c9b08b", // 3 stoneware, a dry leaf
  "#ece0c6", // 4 stoneware lit, seed, sparkle
  "#3d5c78", // 5 glaze shadow
  "#5b84a6", // 6 glaze
  "#a3c8e4", // 7 glaze lit, water drop
  "#3a281d", // 8 soil, deep
  "#5c4232", // 9 soil
  "#2c5527", // 10 leaf shadow, the zone, stalks
  "#4c873a", // 11 leaf
  "#80b65a", // 12 leaf lit
  "#7a1a28", // 13 flower shadow, a bud
  "#cc2f3a", // 14 flower, geranium red
  "#f27a6a", // 15 flower lit
];

export const G = 64;
export type Stage = "seed" | "sprout" | "full";
export type Mood = "content" | "thirsty" | "happy";
export type Loop = Mood | "cheer";
export const STAGES: Stage[] = ["seed", "sprout", "full"];
export const LOOPS: Loop[] = ["content", "thirsty", "happy", "cheer"];
export const CELS = 8;

type Pt = [number, number];
const TAU = Math.PI * 2;
const EMPTY = 0, OUT = 1, POT_SH = 2, POT = 3, POT_LT = 4, GL_DK = 5, GL = 6, GL_LT = 7;
const SOIL_DK = 8, SOIL = 9, LF_DK = 10, LF = 11, LF_LT = 12, FL_DK = 13, FL = 14, FL_LT = 15;

// ---------------------------------------------------------------- the pot, the mint's, in every cel
const CX = 31.5;          // the pot's centre line
const RIM_Y = 45;          // the rim's top row
const SOIL_Y = 47;         // where the stems leave the soil
const BASE_Y = 62;         // the pot's last row

const potHalf = (y: number) => {
  if (y < RIM_Y) return -1;
  if (y <= RIM_Y + 3) return 13;                                   // the rolled rim
  return 11.5 - ((y - (RIM_Y + 4)) / (BASE_Y - (RIM_Y + 4))) * 2.5; // the body tapers to the foot
};
// where the glaze stops on each column: a dipped line with three drips
const glazeEnd = (x: number) => {
  const drips = [[24, 4], [35, 6], [40, 3]];
  let y = RIM_Y + 9;
  for (const [dx, len] of drips) if (Math.abs(x - dx) <= 1) y += Math.abs(x - dx) === 0 ? len : Math.ceil(len / 2);
  return y;
};

function drawPot(buf: Uint8Array) {
  const set = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < G && y < G) buf[y * G + x] = c; };
  const inside = (x: number, y: number) => { const h = potHalf(y); return h > 0 && y <= BASE_Y && Math.abs(x + 0.5 - CX - 0.5) <= h; };
  for (let y = RIM_Y; y <= BASE_Y; y++) for (let x = 0; x < G; x++) {
    if (!inside(x, y)) continue;
    const h = potHalf(y), u = (x + 0.5 - (CX + 0.5)) / h;          // -1 left edge .. 1 right edge
    const rim = y <= RIM_Y + 3, glazed = y < glazeEnd(x);
    let c: number;
    if (rim || glazed) c = u < -0.55 ? GL_LT : u > 0.45 ? GL_DK : GL;
    else c = u < -0.5 ? POT_LT : u > 0.4 ? POT_SH : POT;
    if (rim && y === RIM_Y && Math.abs(u) < 0.85) c = GL_LT;        // the back lip, lit from above
    if (rim && y === RIM_Y + 3 && Math.abs(u) < 0.8) c = u < -0.2 ? GL_LT : GL; // the front lip
    if (y === RIM_Y + 4) c = GL_DK;                                  // the lip's shadow on the body
    set(x, y, c);
  }
  // stoneware speckle, fixed cells, only where the clay is bare
  for (const [x, y] of [[23, 57], [27, 60], [30, 55], [36, 58], [39, 56], [33, 61], [25, 54]] as Pt[])
    if (buf[y * G + x] === POT || buf[y * G + x] === POT_LT) set(x, y, POT_SH);
  // the opening: soil inside the rim, seen from a little above
  for (let x = 0; x < G; x++) {
    const d = Math.abs(x + 0.5 - (CX + 0.5));
    if (d <= 10.5) set(x, RIM_Y + 1, SOIL_DK);
    if (d <= 11.5) set(x, RIM_Y + 2, SOIL);
  }
  // the outline, swept once round the pot
  const pot = buf.slice();
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (pot[y * G + x] !== EMPTY) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < G && Y < G && pot[Y * G + X] !== EMPTY; });
    if (n && y >= RIM_Y - 1) set(x, y, OUT);
  }
}

function drawSoil(buf: Uint8Array, dry: boolean) {
  if (!dry) return;
  for (let x = 0; x < G; x++) {
    const d = Math.abs(x + 0.5 - (CX + 0.5));
    if (d <= 10.5) buf[(RIM_Y + 1) * G + x] = SOIL;
    if (d <= 11.5) buf[(RIM_Y + 2) * G + x] = POT_SH;
  }
  for (const x of [24, 29, 35, 38]) buf[(RIM_Y + 2) * G + x] = SOIL_DK;   // cracks in the dry crust
}

// ---------------------------------------------------------------- the plant
// Parts are laid in order, back to front, as the mint's are: laying a leaf draws a contact line
// (leaf shadow) on the edge of any earlier leaf it covers, so overlapping leaves separate.
interface Part { cells: Map<number, number>; leaf: boolean; }
const part = (leaf: boolean): Part => ({ cells: new Map(), leaf });
const put = (pt: Part, x: number, y: number, c: number) => {
  x = Math.floor(x); y = Math.floor(y);
  if (x >= 0 && y >= 0 && x < G && y < SOIL_Y) pt.cells.set(y * G + x, c);
};
const LIGHT: Pt = [-0.55, -0.85];   // toward the light, up and to the left

const GREEN = [LF_DK, LF, LF_LT];
const FAR = [LF_DK, LF_DK, LF];
const DRIED = [POT_SH, POT_SH, POT];

// A stalk: a line of stem cells from `a` to `b`, bowed sideways by `bow` cells at its middle, one cell
// wide, or two with a shaded face when `thick`.
function stalkPart(a: Pt, b: Pt, bow: number, thick: boolean): Part {
  const pt = part(false);
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2.5));
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  for (let k = 0; k <= n; k++) {
    const s = k / n, off = bow * 4 * s * (1 - s);
    const x = a[0] + (b[0] - a[0]) * s + nx * off, y = a[1] + (b[1] - a[1]) * s + ny * off;
    put(pt, x, y, LF);
    if (thick) put(pt, x + 1, y, LF_DK);
  }
  return pt;
}

// A round leaf, centred at `c`, of radius `r`, tipped toward the eye by `flat` (1 faces us, smaller is
// seen more edge-on). Its edge is scalloped, the half facing the light is lit and the far half shaded,
// and a leaf of any size carries the zone: a dark band round the middle, open at the stalk.
function leafPart(c: Pt, r: number, ramp: number[], opts: { flat: number; zone: boolean; glint: boolean; turn: number }): Part {
  const pt = part(true);
  const ry = r * opts.flat;
  for (let Y = Math.floor(c[1] - ry - 1); Y <= Math.ceil(c[1] + ry + 1); Y++) for (let X = Math.floor(c[0] - r - 1); X <= Math.ceil(c[0] + r + 1); X++) {
    const u = (X + 0.5 - c[0]) / r, v = (Y + 0.5 - c[1]) / ry, d = Math.hypot(u, v);
    if (d > 1) continue;
    const phi = Math.atan2(v, u);
    if (r >= 3 && d > 1 - 1.1 / r && Math.cos(7 * phi + opts.turn) > 0.72) continue;   // the scallops
    const l = u * LIGHT[0] + v * LIGHT[1];
    let col = l > 0.3 ? ramp[2] : l < -0.45 ? ramp[0] : ramp[1];
    if (opts.zone && r >= 3.4 && d > 0.42 && d < 0.66 && v < 0.55) col = ramp[0];
    put(pt, X, Y, col);
  }
  if (opts.glint) { put(pt, c[0] - r * 0.35, c[1] - ry * 0.3, GL_LT); put(pt, c[0] - r * 0.35 + 1, c[1] - ry * 0.3, POT_LT); }
  return pt;
}

// A flower head: a ball of small florets, its edge bumpy with them, lit up and to the left; the florets
// show as a scatter of lit and shaded cells. A faded head is darker all through.
function headPart(c: Pt, r: number, faded: boolean): Part {
  const pt = part(true);
  const [dk, mid, lt] = faded ? [FL_DK, FL_DK, FL] : [FL_DK, FL, FL_LT];
  for (let Y = Math.floor(c[1] - r - 1); Y <= Math.ceil(c[1] + r + 1); Y++) for (let X = Math.floor(c[0] - r - 1); X <= Math.ceil(c[0] + r + 1); X++) {
    const dx = X + 0.5 - c[0], dy = Y + 0.5 - c[1], phi = Math.atan2(dy, dx);
    const rr = r * (0.86 + 0.14 * Math.cos(6 * phi + 0.7));
    const d = Math.hypot(dx, dy * 1.08) / rr;
    if (d > 1) continue;
    const l = (dx * LIGHT[0] + dy * LIGHT[1]) / r, floret = (X * 2 + Y * 3) % 5 === 0;
    let col = l > 0.25 ? (floret ? mid : lt) : l < -0.3 ? (floret ? mid : dk) : floret ? lt : mid;
    if (faded && floret) col = dk;
    put(pt, X, Y, col);
  }
  return pt;
}

interface Pose {
  sway: number;   // radians the plant turns about its base
  lift: number;   // leaves and heads rise toward upright (positive) or sag (negative)
  rise: number;   // whole-plant lift in cells (negative is up)
  stretch: number;// taller (positive) or squashed (negative)
  droop: number;  // the thirsty sag
  glint: boolean;
}

// Where a point of the content pose goes in this pose: the plant turns about its base by the sway (the
// tall parts most), narrows and rises when it lifts, spreads and sinks when it sags.
function place(at: Pt, p: Pose): Pt {
  const dx = at[0] - CX, dy = at[1] - SOIL_Y, reach = Math.min(1, -dy / 34);
  let x = dx * (1 - 0.12 * p.lift), y = dy * (1 + 0.08 * p.lift) * (1 + 0.06 * p.stretch);
  const a = p.sway * (0.5 + 0.5 * reach);
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  return [CX + x, SOIL_Y + y + p.rise];
}

// A leaf as drawn in the content pose, on a stalk from `from`; `far` leaves stand behind and take the
// shade ramp; `old` are the lower ones, the first to dry.
interface LeafSpec { at: Pt; r: number; from: Pt; far?: boolean; old?: boolean; }
// A flower head on a long stalk from `from`.
interface HeadSpec { at: Pt; r: number; from: Pt; }

function leafParts(specs: LeafSpec[], p: Pose, mood: Mood): { stalks: Part[]; leaves: Part[] } {
  const near = specs.filter((s) => !s.far && !s.old).slice(-2);
  const thirsty = mood === "thirsty";
  const stalks: Part[] = [], leaves: Part[] = [];
  specs.forEach((spec, k) => {
    const c = place(spec.at, p), from = place(spec.from, p);
    if (thirsty) { c[0] += Math.sign(c[0] - CX) * 1.2; c[1] += 1; }
    stalks.push(stalkPart(from, c, 0, false));
    const ramp = spec.far ? FAR : thirsty && spec.old ? DRIED : GREEN;
    leaves.push(leafPart(c, spec.r * (thirsty ? (spec.old ? 0.82 : 0.92) : mood === "happy" ? 1.05 : 1), ramp, {
      flat: thirsty ? 0.64 : mood === "happy" ? 0.88 : 0.78,
      zone: !spec.far && !(thirsty && spec.old),
      glint: p.glint && near.includes(spec),
      turn: k * 1.3,
    }));
  });
  return { stalks, leaves };
}

function headParts(specs: HeadSpec[], p: Pose, mood: Mood): Part[] {
  const parts: Part[] = [];
  for (const spec of specs) {
    const from = place(spec.from, p);
    let at = place(spec.at, p);
    let bow = 0;
    if (mood === "thirsty") {
      // the head nods over, outward and down, on a bent stalk
      const out = spec.at[0] >= CX ? 1 : -1, a = out * (0.3 + p.droop * 1.5), vx = at[0] - from[0], vy = at[1] - from[1];
      at = [from[0] + (vx * Math.cos(a) - vy * Math.sin(a)) * 0.9, from[1] + (vx * Math.sin(a) + vy * Math.cos(a)) * 0.9];
      bow = -out * 1.5;
    }
    parts.push(stalkPart(from, at, bow, false));
    parts.push(headPart(at, spec.r * (mood === "thirsty" ? 0.8 : mood === "happy" ? 1.08 : 1), mood === "thirsty"));
  }
  return parts;
}

// the young plant: the mint's pale seed half in the soil, two round seed leaves and one red bud
function seedParts(p: Pose, mood: Mood): Part[] {
  const coat = part(false), sx = 29, sy = SOIL_Y - 4 + (p.rise < 0 ? -1 : 0);
  const SEED = ["..oo..", ".o44o.", "o4443o", "o4332o", ".o22o."];
  SEED.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    put(coat, sx + i, sy + j, ch === "o" ? OUT : ch === "4" ? POT_LT : ch === "3" ? POT : POT_SH);
  }));
  const q = { ...p, rise: 0 };
  const { stalks, leaves } = leafParts([
    { at: [28.5, 39.5], r: 2.9, from: [32, 43] },
    { at: [35.5, 39], r: 2.9, from: [32, 43] },
  ], q, mood);
  const bud: HeadSpec = { at: [32.5, 34.5], r: 1.9, from: [32, 43] };
  return [coat, ...stalks, ...headParts([bud], q, mood), ...leaves];
}

const SPROUT = {
  leaves: [
    { at: [35, 36], r: 3.6, from: [32, 46], far: true },
    { at: [24.5, 41], r: 4, from: [31, 46], old: true },
    { at: [39.5, 41], r: 4, from: [33, 46], old: true },
    { at: [28.5, 37], r: 4.2, from: [31, 46] },
    { at: [32.5, 42], r: 3.6, from: [32, 46] },
  ] as LeafSpec[],
  heads: [{ at: [33, 25], r: 3.6, from: [32, 40] }] as HeadSpec[],
};
const FULL = {
  leaves: [
    { at: [23.5, 33], r: 4.4, from: [31, 46], far: true },
    { at: [40.5, 32], r: 4.6, from: [33, 46], far: true },
    { at: [32, 29], r: 4.2, from: [32, 46], far: true },
    { at: [15.5, 41], r: 4.6, from: [30, 46], old: true },
    { at: [47.5, 40.5], r: 4.8, from: [34, 46], old: true },
    { at: [22, 38], r: 5.2, from: [31, 46] },
    { at: [42, 37.5], r: 5, from: [33, 46] },
    { at: [31.5, 35], r: 5.4, from: [32, 46] },
    { at: [26.5, 42], r: 4.6, from: [31, 46] },
    { at: [37.5, 42.5], r: 4.4, from: [33, 46] },
  ] as LeafSpec[],
  heads: [
    { at: [33.5, 24.5], r: 4.2, from: [32, 37] },
    { at: [22.5, 19], r: 5, from: [30, 37] },
    { at: [41.5, 17.5], r: 5.2, from: [34, 36] },
  ] as HeadSpec[],
};

// petals dropped on the cracked soil by a thirsty head
function petals(buf: Uint8Array, stage: Stage) {
  const at: Pt[] = stage === "full" ? [[24, 46], [27, 46], [39, 46], [41, 46]] : stage === "sprout" ? [[37, 46], [39, 46]] : [];
  for (const [x, y] of at) if (buf[y * G + x] === SOIL || buf[y * G + x] === SOIL_DK) buf[y * G + x] = FL_DK;
}

function pose(loop: Loop, cel: number): Pose {
  const w = Math.sin((TAU * cel) / CELS);
  switch (loop) {
    case "content": return { sway: 0.07 * w, lift: 0.06 + 0.06 * Math.sin((TAU * (cel + 2)) / CELS), rise: 0, stretch: 0, droop: 0, glint: false };
    case "thirsty": return { sway: 0.035 * w, lift: -0.62 - 0.06 * Math.max(0, w), rise: 0, stretch: -0.2, droop: 0.16 + 0.025 * w, glint: false };
    case "happy": return { sway: 0.06 * Math.sin((TAU * cel * 2) / CELS), lift: 0.5 + 0.07 * w, rise: cel % 4 === 1 || cel % 4 === 2 ? -1 : 0, stretch: 0.35, droop: 0, glint: cel % 4 < 2 };
    case "cheer": {
      const rise = [0, 1, -2, -3, -2, -1, 0, 0][cel], stretch = [0, -0.25, 0.35, 0.45, 0.3, 0.1, 0, 0][cel];
      return { sway: 0.05 * Math.sin((TAU * cel) / CELS), lift: [0.3, 0.1, 0.75, 0.85, 0.7, 0.5, 0.35, 0.3][cel], rise, stretch, droop: 0, glint: cel === 3 || cel === 4 };
    }
  }
}

// ---------------------------------------------------------------- composite, outline, the whole cel
function lay(buf: Uint8Array, parts: Part[]) {
  const owner = new Int16Array(G * G).fill(-1), isLeaf: boolean[] = [];
  parts.forEach((pt, k) => {
    isLeaf.push(pt.leaf);
    for (const [i, c] of pt.cells) { buf[i] = c; owner[i] = k; }
    if (!pt.leaf) return;
    // the contact line: an earlier leaf's cell just outside this leaf's edge darkens
    for (const i of pt.cells.keys()) for (const j of [i - 1, i + 1, i - G, i + G]) {
      if (j < 0 || j >= G * G || pt.cells.has(j)) continue;
      const o = owner[j];
      if (o >= 0 && o < k && isLeaf[o]) buf[j] = LF_DK;
    }
  });
  // the outline: every empty or pot cell above the soil that touches the plant
  const plant = (i: number) => owner[i] >= 0;
  for (let y = 0; y < RIM_Y + 1; y++) for (let x = 0; x < G; x++) {
    const i = y * G + x; if (plant(i)) continue;
    const touch = (x > 0 && plant(i - 1)) || (x < G - 1 && plant(i + 1)) || (y > 0 && plant(i - G)) || (y < G - 1 && plant(i + G));
    if (touch) buf[i] = OUT;
  }
}

const cleanNubs = (buf: Uint8Array) => {
  // the pixel artist's sweep: an outline cell that touches at most one filled cell goes
  for (let y = 1; y < RIM_Y; y++) for (let x = 1; x < G - 1; x++) {
    const i = y * G + x; if (buf[i] !== OUT) continue;
    const n = [buf[i - 1], buf[i + 1], buf[i - G], buf[i + G]].filter((c) => c !== EMPTY).length;
    if (n <= 1) buf[i] = EMPTY;
  }
};

function sparkles(buf: Uint8Array, cel: number, stage: Stage) {
  const r = [0, 0, 0, 1, 2, 3, 0, 0][cel]; if (!r) return;
  const top = stage === "full" ? 18 : stage === "sprout" ? 26 : 34;
  const spots: Pt[] = [[13, top + 8], [52, top + 6], [30, top - 6], [46, top + 18]];
  spots.forEach(([x, y], k) => {
    const set = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < G && Y < G) buf[Y * G + X] = c; };
    const dy = -r - (k % 2);
    // drops of water thrown up, glaze blue so they show on the day window and the night one
    if (r < 3) { set(x, y + dy, GL_LT); set(x - 1, y + dy, GL); set(x + 1, y + dy, GL); set(x, y + dy - 1, GL); set(x, y + dy + 1, GL); }
    else set(x, y + dy, GL);
  });
}

/** One cel of one loop, as palette indices, row by row. */
export function geraniumCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  const buf = new Uint8Array(G * G);
  const mood: Mood = loop === "cheer" ? "happy" : loop;
  drawPot(buf);
  drawSoil(buf, mood === "thirsty");
  const p = pose(loop, cel);
  let parts: Part[];
  if (stage === "seed") parts = seedParts(p, mood);
  else {
    const spec = stage === "sprout" ? SPROUT : FULL;
    const { stalks, leaves } = leafParts(spec.leaves, p, mood);
    // the leaf stalks, the far leaves, the flower stalks and heads, then the rest of the leaves
    const far = leaves.filter((_, k) => spec.leaves[k].far), rest = leaves.filter((_, k) => !spec.leaves[k].far);
    parts = [...stalks, ...far, ...headParts(spec.heads, p, mood), ...rest];
  }
  lay(buf, parts);
  cleanNubs(buf);
  if (mood === "thirsty") petals(buf, stage);
  if (loop === "cheer") sparkles(buf, cel, stage);
  return buf;
}
