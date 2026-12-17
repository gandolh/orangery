// ORANGERY · THE MINT. Pixel art: one spearmint in a dip-glazed stoneware pot, at three stages
// (seed, sprout, full) in three moods (content, thirsty, happy), each a loop of eight cels, plus a
// cheer loop per stage.
//
// MEDIUM: cells on a 64 x 64 grid, each one of the sixteen colours below; index 0 is empty (the
// page's window shows through). No anti-aliasing, no alpha, no tweened positions: every pose is
// whole cells, and a sway is a whole-cell teleport from one authored pose to the next.
// SUBJECT + REALISM: spearmint (Mentha spicata), from knowledge of the plant: a square stem, leaves
// in opposite pairs that turn ninety degrees from one node to the next (so in side view a node
// shows either a left and a right leaf, or one leaf toward the viewer over the stem and one behind
// it), ovate leaves with a pointed tip and the widest part a third of the way out, a bushy habit
// of several stems from the same root. Side view, the pot seen slightly from above so the soil
// shows inside the rim. LIGHT from the upper left: lit faces lean left and up.
// MOOD IS POSTURE, NEVER A FACE: content leaves sit level and sway; thirsty leaves hang, the lower
// ones yellow and the tip bends over, the soil pales and cracks; happy leaves lift, the plant
// bounces and a drop of water shines on a leaf. The pot and the framing never move, so a new
// stage reads as growth, not a new picture.
// ORDER: pot (fixed), soil, stems back to front, back leaves, front leaves, the outline swept once
// round the plant, highlights, drops and sparkles last.
import { PixelDraft } from "./pixelArtKit";

export const PALETTE = [
  "#ff00ff", // 0 empty (keyed out when the strips are cut)
  "#2b2522", // 1 outline, warm near-black
  "#9c8263", // 2 stoneware shadow, dry soil
  "#c9b08b", // 3 stoneware
  "#ece0c6", // 4 stoneware lit, seed, sparkle
  "#3d5c78", // 5 glaze shadow
  "#5b84a6", // 6 glaze
  "#a3c8e4", // 7 glaze lit, water drop
  "#3a281d", // 8 soil, deep
  "#5c4232", // 9 soil
  "#2c6236", // 10 leaf shadow, stem shade
  "#4a9445", // 11 leaf
  "#7dbf5c", // 12 leaf lit
  "#bfe48c", // 13 leaf highlight
  "#a09848", // 14 leaf yellowing
  "#cfc274", // 15 leaf yellowing, lit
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
const SOIL_DK = 8, SOIL = 9, LF_DK = 10, LF = 11, LF_LT = 12, LF_HI = 13, DRY = 14, DRY_LT = 15;

// ---------------------------------------------------------------- the pot, the same in every cel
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
// Parts are laid in order, back to front. Each part is a set of cells; laying one draws a contact
// line (leaf shadow) on whatever leaf it covers the edge of, so overlapping leaves separate.
interface Part { cells: Map<number, number>; leaf: boolean; }
const part = (leaf: boolean): Part => ({ cells: new Map(), leaf });
const put = (pt: Part, x: number, y: number, c: number) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < G && y < SOIL_Y) pt.cells.set(y * G + x, c);
};

// A stem: a chain of segments from the soil, each turning a little; `bend` adds to every turn (a
// sway, or the thirsty droop). Returns the points at each node.
function stemPath(base: Pt, lean: number, segs: number[], bend: number, curl = 0): Pt[] {
  const pts: Pt[] = [base];
  let a = -Math.PI / 2 + lean, [x, y] = base;
  segs.forEach((len, i) => {
    a += bend * (0.4 + i * 0.35) + curl * i * i * 0.05;
    x += Math.cos(a) * len; y += Math.sin(a) * len;
    pts.push([x, y]);
  });
  return pts;
}

function stemPart(pts: Pt[], thick: boolean): Part {
  const pt = part(false);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
      put(pt, x, y, LF);
      if (thick && i < pts.length - 2) put(pt, x + 1, y, LF_DK);   // the square stem's shaded face
    }
  }
  return pt;
}

// An ovate leaf from its node at `at`, pointing along angle `a`: a cell of stalk, then the blade,
// widest a third of the way out, tapering to a point. `ramp` is [shadow, mid, lit, highlight]. The
// midrib is a shadow line; the half that faces the light (up-left) is lit, with one highlight run.
function leafPart(at: Pt, a: number, len: number, wid: number, ramp: number[], glint: boolean): Part {
  const pt = part(true);
  const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  const stalk = 1;
  const half = (s: number) => (wid / 2) * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.68)), 0.8);
  const litSide = vx * -0.55 + vy * -0.85 > 0 ? 1 : -1;
  const reach = len + stalk + wid;
  for (let y = Math.floor(at[1] - reach); y <= Math.ceil(at[1] + reach); y++) for (let x = Math.floor(at[0] - reach); x <= Math.ceil(at[0] + reach); x++) {
    const px = x + 0.5 - at[0], py = y + 0.5 - at[1];
    const d = px * ux + py * uy, t = px * vx + py * vy;
    if (d < 0 || d > len + stalk) continue;
    if (d < stalk) { if (Math.abs(t) < 0.5) put(pt, x, y, LF); continue; }
    const s = (d - stalk) / len, h = half(s);
    if (Math.abs(t) > h + 0.15) continue;
    let c = ramp[1];
    if (t * litSide > 0.6 && Math.abs(t) < h - 0.6) c = ramp[2];
    if (t * litSide < -h + 1.1 && h > 1.6) c = ramp[0];
    if (Math.abs(t) < 0.5 && s < 0.78 && len >= 6) c = ramp[0];     // the midrib
    put(pt, x, y, c);
  }
  if (len >= 6) {
    const s = 0.42, hx = at[0] + ux * (stalk + len * s) + vx * litSide * wid * 0.24, hy = at[1] + uy * (stalk + len * s) + vy * litSide * wid * 0.24;
    put(pt, hx, hy, ramp[3]); put(pt, hx + ux, hy + uy, ramp[3]);
    if (glint) { put(pt, hx + ux * 2.5, hy + uy * 2.5, GL_LT); put(pt, hx + ux * 2.5 - 1, hy + uy * 2.5, POT_LT); }
  }
  return pt;
}

const GREEN = [LF_DK, LF, LF_LT, LF_HI];
const BACK = [LF_DK, LF_DK, LF, LF];
const YELLOW = [LF_DK, DRY, DRY_LT, DRY_LT];

interface Pose {
  sway: number;   // radians added to every stem's bend
  lift: number;   // leaf elevation above the horizontal, radians (negative hangs)
  rise: number;   // whole-plant lift in cells (negative is up)
  stretch: number;// extra length on each stem segment, cells
  droop: number;  // the thirsty tip bending over
  glint: boolean;
}

interface StemSpec { base: Pt; lean: number; segs: number[]; leaves: number[]; thick: boolean; phase: number; }

// One stem and its leaves, as parts in draw order (behind the stem, the stem, in front). Nodes
// alternate: a side pair (out left and right), then a crossing pair (one hanging toward the
// viewer over the stem, its partner behind).
function stemParts(spec: StemSpec, p: Pose, mood: Mood): { behind: Part[]; stem: Part; front: Part[] } {
  const pts = stemPath([spec.base[0], spec.base[1] + p.rise], spec.lean, spec.segs.map((s) => s + p.stretch), p.sway + p.droop * 0.6, p.droop);
  const behind: Part[] = [], front: Part[] = [];
  pts.slice(1).forEach((node, i) => {
    const L = spec.leaves[i] ?? 0; if (!L) return;
    const last = i === pts.length - 2, n = i + spec.phase;
    const dir = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);   // up the stem
    const ramp = mood === "thirsty" && i === 0 ? YELLOW : GREEN;
    const tip = mood === "thirsty" && i <= 1 ? YELLOW : ramp;
    if (last) {
      // the growing tip: two small leaves folded upward around the bud
      const up = mood === "thirsty" ? 0.9 : 0.35;
      behind.push(leafPart(node, dir - up, L, L * 0.7, BACK, false));
      front.push(leafPart(node, dir + up, L, L * 0.7, GREEN, false));
      return;
    }
    if (n % 2 === 0) {
      const lift = p.lift + (i > 1 ? 0.15 : 0);
      // a side pair, both in the plane of the picture: out to the right, then the left
      front.push(leafPart(node, -lift + (dir + Math.PI / 2) * 0.25, L, L * 0.62, tip, p.glint && i === 1));
      front.push(leafPart(node, Math.PI + lift + (dir + Math.PI / 2) * 0.25, L, L * 0.62, ramp, p.glint && i === 2 && spec.thick));
    } else {
      const side = n % 4 === 1 ? 1 : -1;
      const hang = mood === "thirsty" ? 1.1 : mood === "happy" ? 0.35 : 0.65;
      behind.push(leafPart(node, -Math.PI / 2 - side * (1.0 - p.lift * 0.6), L * 0.85, L * 0.55, BACK, false));
      front.push(leafPart([node[0] + side * 0.5, node[1]], Math.PI / 2 - side * (Math.PI / 2 - hang) , L * 0.7, L * 0.72, tip, false));
    }
  });
  return { behind, stem: stemPart(pts, spec.thick), front };
}

// the seed: a pale seed half in the soil with a shoot out of it
function seedParts(p: Pose, mood: Mood): Part[] {
  const coat = part(false), sx = 29, sy = SOIL_Y - 4 + (p.rise < 0 ? -1 : 0);
  const SEED = ["..oo..", ".o44o.", "o4443o", "o4332o", ".o22o."];
  SEED.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    put(coat, sx + i, sy + j, ch === "o" ? OUT : ch === "4" ? POT_LT : ch === "3" ? POT : POT_SH);
  }));
  const bx = sx + 3, by = sy;
  const tall = mood === "happy" ? 8 : mood === "thirsty" ? 5 : 6;
  // thirsty, the shoot arcs over to the right and hangs; otherwise it stands
  const pts = mood === "thirsty"
    ? stemPath([bx, by], 0.25, [1.2, 1.2, 1.2, 1.2, 1.2], 0.42 + p.sway)
    : stemPath([bx, by], 0.1, Array(tall).fill(1 + p.stretch * 0.3), p.sway * 1.4);
  const tip = pts[pts.length - 1];
  const shoot = stemPart(pts, false);
  if (mood === "thirsty") {
    // the seed leaves hang and bob a little, out of step with the shoot
    const bob = p.sway * 6;
    return [coat, shoot, leafPart(tip, 1.75 + bob, 4, 3.2, YELLOW, false), leafPart(tip, 0.75 - bob, 4, 3.2, YELLOW, false)];
  }
  // content: the seed leaves spread level; happy: lifted into a V, a size larger, a drop on one
  const open = mood === "happy" ? 0.55 : 1.25, size = mood === "happy" ? 6 : 5;
  return [coat, shoot, leafPart(tip, Math.PI + open - 0.15 - p.sway, size, size * 0.8, GREEN, false), leafPart(tip, -open + 0.15 - p.sway, size, size * 0.8, GREEN, p.glint)];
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

const SPROUT: StemSpec[] = [{ base: [CX, SOIL_Y], lean: 0.03, segs: [5, 5, 4.5, 4], leaves: [8, 7.5, 6, 4], thick: false, phase: 0 }];
const FULL: StemSpec[] = [
  { base: [CX + 3, SOIL_Y], lean: 0.5, segs: [6, 5, 5, 4], leaves: [8.5, 8, 6.5, 4], thick: false, phase: 1 },
  { base: [CX - 3, SOIL_Y], lean: -0.48, segs: [6, 5.5, 5, 4], leaves: [9, 8, 6.5, 4], thick: false, phase: 0 },
  { base: [CX, SOIL_Y], lean: 0.02, segs: [7, 6.5, 6, 5.5, 4.5], leaves: [11, 10, 8.5, 7, 4.5], thick: true, phase: 0 },
];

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

function sparkles(buf: Uint8Array, cel: number, stage: Stage) {
  const r = [0, 0, 0, 1, 2, 3, 0, 0][cel]; if (!r) return;
  const top = stage === "full" ? 12 : stage === "sprout" ? 26 : 36;
  const spots: Pt[] = [[18, top + 6], [46, top + 4], [24, top - 2], [42, top + 14]];
  spots.forEach(([x, y], k) => {
    const set = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < G && Y < G) buf[Y * G + X] = c; };
    const dy = -r - (k % 2);
    // drops of water thrown up, glaze blue so they show on the day window and the night one
    if (r < 3) { set(x, y + dy, GL_LT); set(x - 1, y + dy, GL); set(x + 1, y + dy, GL); set(x, y + dy - 1, GL); set(x, y + dy + 1, GL); }
    else set(x, y + dy, GL);
  });
}

/** One cel of one loop, as palette indices, row by row. */
export function mintCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  const buf = new Uint8Array(G * G);
  const mood: Mood = loop === "cheer" ? "happy" : loop;
  drawPot(buf);
  drawSoil(buf, mood === "thirsty");
  const p = pose(loop, cel);
  let parts: Part[];
  if (stage === "seed") parts = seedParts(p, mood);
  else {
    const built = (stage === "sprout" ? SPROUT : FULL).map((spec) => stemParts(spec, p, mood));
    // all the far leaves, then each stem with its near leaves, back stems first
    parts = [...built.flatMap((b) => b.behind), ...built.flatMap((b) => [b.stem, ...b.front])];
  }
  lay(buf, parts);
  cleanNubs(buf);
  if (loop === "cheer") sparkles(buf, cel, stage);
  return buf;
}
