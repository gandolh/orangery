// ORANGERY · THE LEMON TREE. Pixel art: one dwarf lemon tree (Citrus x limon) in the mint's
// dip-glazed stoneware pot, at three stages (seed, sprout, full) in three moods (content, thirsty,
// happy), each a loop of eight cels, plus a cheer loop per stage. The citrus drawing below is shared:
// orangeTree.ts draws the orange tree with it, in its own colours and shape.
//
// MEDIUM: as the mint (mint.ts): cells on a 64 x 64 grid, each one of the sixteen colours below;
// index 0 is empty. The first ten colours, the pot, the soil and the framing are the mint's, cell for
// cell, so the six plants stand in one pot on one sill. Every pose is whole cells.
// SUBJECT + REALISM: a potted citrus, from knowledge of the plant: one woody trunk in the soil's own
// browns, forking under a crown of glossy elliptic leaves, pointed at both ends, each with a shine on
// its lit half; the fruit hangs at the crown's edge and only on the grown tree. The lemon tree is
// upright and open, its leaves a fresh yellow-green, its lemons oval with a point at the tip. The young
// plant is a green shoot with three leaves; the sprout a thin brown stem with leaves up it and a tuft
// at the top; the grown plant a full crown on a forked trunk with five lemons. Side view, light from
// the upper left.
// MOOD IS POSTURE, NEVER A FACE: content leaves sway with the crown; thirsty leaves hang and the outer
// ones dry to the colour of the clay, the crown sinks and the soil pales and cracks; happy leaves lift,
// the crown rises and a drop of water shines on two leaves; the cheer squashes, stretches and throws
// drops. The fruit stays on the grown tree in every mood. The pot never moves.
// ORDER: pot (fixed), soil, trunk, the far leaves, the near leaves from the top down, the fruit, the
// outline swept once round the plant, drops last.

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
  "#24502b", // 10 leaf shadow
  "#3f8636", // 11 leaf
  "#74b445", // 12 leaf lit
  "#c2e07c", // 13 leaf shine
  "#d6a21c", // 14 lemon shadow
  "#f5d93f", // 15 lemon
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
const SOIL_DK = 8, SOIL = 9, LF_DK = 10, LF = 11, LF_LT = 12, LF_HI = 13, FR_DK = 14, FR = 15;

// ---------------------------------------------------------------- the pot, the mint's, in every cel
const CX = 31.5;          // the pot's centre line
const RIM_Y = 45;          // the rim's top row
const SOIL_Y = 47;         // where the trunk leaves the soil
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
// a fixed scatter in [0, 1) for the k-th leaf, so the crown is irregular and the same in every cel
const jit = (k: number) => { const s = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

const GREEN = [LF_DK, LF, LF_LT, LF_HI];
const FAR = [LF_DK, LF_DK, LF, LF];
const DRIED = [POT_SH, POT_SH, POT, POT];

// A citrus leaf from its base at `at`, pointing along angle `a` (screen angle: 0 right, PI/2 down):
// elliptic, pointed at both ends, widest at the middle. The half facing the light is lit, the other
// edge shaded, and long leaves get the midrib and a shine on the lit half.
function leafPart(at: Pt, a: number, len: number, wid: number, ramp: number[], glint: boolean): Part {
  const pt = part(true);
  const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  const litSide = vx * LIGHT[0] + vy * LIGHT[1] > 0 ? 1 : -1;
  const half = (s: number) => (wid / 2) * Math.pow(Math.sin(Math.PI * s), 0.75);
  const reach = len + wid;
  for (let Y = Math.floor(at[1] - reach); Y <= Math.ceil(at[1] + reach); Y++) for (let X = Math.floor(at[0] - reach); X <= Math.ceil(at[0] + reach); X++) {
    const px = X + 0.5 - at[0], py = Y + 0.5 - at[1];
    const d = px * ux + py * uy, t = px * vx + py * vy;
    if (d < 0 || d > len) continue;
    const s = d / len, h = half(s);
    if (Math.abs(t) > h + 0.2) continue;
    let c = ramp[1];
    if (t * litSide > 0.3) c = ramp[2];
    if (t * litSide < -h + 0.8 && h > 1.1) c = ramp[0];
    if (Math.abs(t) < 0.45 && len >= 6 && s > 0.1 && s < 0.8) c = ramp[0];
    put(pt, X, Y, c);
  }
  if (len >= 4.5) {
    const hx = at[0] + ux * len * 0.42 + vx * litSide * wid * 0.22, hy = at[1] + uy * len * 0.42 + vy * litSide * wid * 0.22;
    put(pt, hx, hy, ramp[3]);
    if (glint) { put(pt, hx + ux * 1.5, hy + uy * 1.5 - 1, GL_LT); put(pt, hx + ux * 1.5 + 1, hy + uy * 1.5 - 1, POT_LT); }
  }
  return pt;
}

// A woody stem from `a` to `b`, `w` cells wide: the bark's lit face on the left, its shade on the right.
function barkPart(a: Pt, b: Pt, w: number): Part {
  const pt = part(false);
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3));
  for (let k = 0; k <= n; k++) {
    const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n;
    for (let i = 0; i < w; i++) put(pt, x + i - (w - 1) / 2, y, i === 0 ? SOIL : SOIL_DK);
  }
  return pt;
}

// A green shoot, one cell wide, from `a` to `b`.
function shootPart(a: Pt, b: Pt): Part {
  const pt = part(false);
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3));
  for (let k = 0; k <= n; k++) put(pt, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, LF);
  return pt;
}

// A fruit centred at `c`: a lemon is an oval, longer than wide, with a point at its tip; an orange a
// ball with the calyx on top. Lit up and to the left with a shine, shaded down and to the right, and
// ringed with the outline, which it carries itself so it stands clear of the leaves round it.
function fruitPart(c: Pt, shape: "lemon" | "orange", r: number): Part {
  const pt = part(false);
  const rx = shape === "lemon" ? r * 0.86 : r, ry = shape === "lemon" ? r * 1.12 : r;
  const inside = (X: number, Y: number) => {
    const u = (X + 0.5 - c[0]) / rx, v = (Y + 0.5 - c[1]) / ry;
    return u * u + v * v <= 1 || (shape === "lemon" && Math.abs(X + 0.5 - c[0]) < 0.6 && Y + 0.5 - c[1] > 0 && Y + 0.5 - c[1] < ry + 1);
  };
  const box = Math.ceil(Math.max(rx, ry)) + 2;
  for (let Y = Math.floor(c[1] - box); Y <= Math.ceil(c[1] + box); Y++) for (let X = Math.floor(c[0] - box); X <= Math.ceil(c[0] + box); X++) {
    if (inside(X, Y)) {
      const u = (X + 0.5 - c[0]) / rx, v = (Y + 0.5 - c[1]) / ry, l = u * LIGHT[0] + v * LIGHT[1];
      put(pt, X, Y, l < -0.35 ? FR_DK : FR);
    } else if (inside(X - 1, Y) || inside(X + 1, Y) || inside(X, Y - 1) || inside(X, Y + 1)) put(pt, X, Y, OUT);
  }
  put(pt, c[0] - rx * 0.45, c[1] - ry * 0.45, POT_LT);
  if (shape === "orange") put(pt, c[0], c[1] - ry + 0.3, LF_DK);
  return pt;
}

interface Pose {
  sway: number;   // radians the tree turns about its base
  lift: number;   // leaves rise toward upright (positive) or hang (negative)
  rise: number;   // whole-plant lift in cells (negative is up)
  stretch: number;// taller (positive) or squashed (negative)
  droop: number;  // the thirsty sag
  glint: boolean;
}

// Where a point of the content pose goes in this pose: the tree turns about its base by the sway (the
// top most), rises when it lifts and sinks when it sags.
function place(at: Pt, p: Pose): Pt {
  const dx = at[0] - CX, dy = at[1] - SOIL_Y, reach = Math.min(1, -dy / 40);
  let x = dx * (1 + 0.05 * Math.max(0, -p.lift)), y = dy * (1 + 0.05 * p.lift) * (1 + 0.06 * p.stretch);
  const a = p.sway * (0.4 + 0.6 * reach);
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  return [CX + x, SOIL_Y + y + p.rise];
}

// a leaf's angle in this mood: content leaves point the way they were drawn, thirsty ones swing down
// toward hanging, happy ones up toward the light
function moodAngle(a: number, p: Pose, mood: Mood): number {
  const toward = (b: number, k: number) => Math.atan2((1 - k) * Math.sin(a) + k * Math.sin(b), (1 - k) * Math.cos(a) + k * Math.cos(b));
  const swung = a + p.sway;
  if (mood === "thirsty") return toward(Math.PI / 2, 0.42 + p.droop) + p.sway;
  if (mood === "happy") return toward(-Math.PI / 2, 0.22 + 0.1 * p.lift) + p.sway;
  return swung;
}

/** What makes one citrus tree itself: its colours come from its own palette, its shape from here. */
export interface Citrus {
  fruit: "lemon" | "orange";
  seed: { tall: number; bob: number; leaves: [number, number, number][] };  // bob: how far the tip sways; [fraction up the shoot, angle, length]
  sprout: { tall: number; lean: number; leaves: [number, number, number][] };
  crown: { cx: number; cy: number; rx: number; ry: number; far: number; near: number; len: number; wid: number };
  trunk: { top: number; w: number; fork: number };
  fruitAt: [number, number, number][];                             // [x, y, radius]
}

/** The lemon tree: upright and open, a fresh green crown, five oval lemons. */
export const LEMON: Citrus = {
  fruit: "lemon",
  seed: { tall: 7, bob: 10, leaves: [[0.55, 0.15, 4], [1, -2.15, 4.6], [1, -0.95, 4.6]] },
  sprout: { tall: 20, lean: 0.04, leaves: [[0.35, 0.1, 5.2], [0.5, -2.9, 5.4], [0.65, -0.3, 5.6], [0.78, -2.6, 5.6], [0.9, -0.6, 5.4], [1, -2.2, 5.2], [1, -1.0, 5.2], [1, -1.6, 4.8]] },
  crown: { cx: 31.5, cy: 27.5, rx: 13, ry: 11.5, far: 28, near: 34, len: 5.2, wid: 2.6 },
  trunk: { top: 36, w: 2, fork: 0.55 },
  fruitAt: [[22.5, 32.5, 2.3], [39.5, 28.5, 2.3], [27.5, 37, 2.2], [40.5, 34.5, 2.2], [31, 22.5, 2.1]],
};

function crownLeaves(spec: Citrus, p: Pose, mood: Mood): Part[] {
  const { cx, cy, rx, ry, far, near, len, wid } = spec.crown;
  const thirsty = mood === "thirsty";
  const sink = thirsty ? 1.5 : mood === "happy" ? -0.5 : 0;
  const layer = (count: number, scale: number, offset: number, ramp: number[], front: boolean) => {
    const leaves: { y: number; part: () => Part }[] = [];
    for (let i = 0; i < count; i++) {
      const k = i + offset * 1000, r = Math.sqrt((i + 0.5) / count) * scale, phi = i * 2.39996 + offset;
      const home: Pt = [cx + Math.cos(phi) * rx * r + (jit(k) - 0.5) * 1.5, cy + Math.sin(phi) * ry * r + (jit(k + 7) - 0.5) * 1.5 + sink];
      const at = place(home, p);
      const out = Math.atan2(Math.sin(phi) * ry, Math.cos(phi) * rx) + (jit(k + 3) - 0.5) * 0.8;
      const a = moodAngle(r < 0.25 ? -Math.PI / 2 + (jit(k + 5) - 0.5) * 2 : out, p, mood);
      const l = len * (0.85 + 0.3 * jit(k + 11)) * (thirsty ? 0.88 : 1);
      const dry = thirsty && front && r > 0.72 && Math.sin(phi) > 0.1;
      const glint = p.glint && front && (i === 3 || i === 8);
      const base: Pt = [at[0] - Math.cos(a) * l * 0.3, at[1] - Math.sin(a) * l * 0.3];
      leaves.push({ y: at[1], part: () => leafPart(base, a, l, wid, dry ? DRIED : ramp, glint) });
    }
    if (front) leaves.sort((A, B) => A.y - B.y);   // the top first, so lower leaves lie over the ones above
    return leaves.map((leaf) => leaf.part());
  };
  return [...layer(far, 1.08, 1, FAR, false), ...layer(near, 0.94, 2, GREEN, true)];
}

function treeParts(spec: Citrus, p: Pose, mood: Mood): Part[] {
  const { top, w, fork } = spec.trunk;
  const base = place([CX, SOIL_Y], p), crotch = place([CX + 0.3, top + 5], p);
  const sink = mood === "thirsty" ? 1.5 : 0;
  const limbs = [-fork, fork * 0.8].map((a) => barkPart(crotch, place([CX + Math.sin(a) * 9, top + sink - Math.cos(a) * 4], p), w - 1 || 1));
  const fruit = spec.fruitAt.map(([x, y, r]) => fruitPart(place([x, y + sink], p), spec.fruit, r * (mood === "happy" ? 1.05 : 1)));
  return [barkPart([base[0], base[1] + 1], crotch, w), ...limbs, ...crownLeaves(spec, p, mood), ...fruit];
}

function sproutParts(spec: Citrus, p: Pose, mood: Mood): Part[] {
  const { tall, lean, leaves } = spec.sprout;
  const base = place([CX, SOIL_Y], p), tip = place([CX + Math.sin(lean) * tall, SOIL_Y - tall * (mood === "thirsty" ? 0.94 : 1)], p);
  const at = (f: number): Pt => [base[0] + (tip[0] - base[0]) * f, base[1] + (tip[1] - base[1]) * f];
  const thirsty = mood === "thirsty";
  const parts = [barkPart([base[0], base[1] + 1], tip, 1)];
  leaves.forEach(([f, a, len], k) => {
    const dry = thirsty && k < 2;
    parts.push(leafPart(at(f), moodAngle(a, p, mood), len * (thirsty ? 0.9 : 1), len * 0.5, dry ? DRIED : GREEN, p.glint && (k === 4 || k === 6)));
  });
  return parts;
}

// the young plant: the mint's pale seed half in the soil and a green shoot with three leaves
function seedParts(spec: Citrus, p: Pose, mood: Mood): Part[] {
  const coat = part(false), sx = 29, sy = SOIL_Y - 4 + (p.rise < 0 ? -1 : 0);
  const SEED = ["..oo..", ".o44o.", "o4443o", "o4332o", ".o22o."];
  SEED.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    put(coat, sx + i, sy + j, ch === "o" ? OUT : ch === "4" ? POT_LT : ch === "3" ? POT : POT_SH);
  }));
  const q = { ...p, rise: 0 }, thirsty = mood === "thirsty";
  const tall = spec.seed.tall * (thirsty ? 0.8 : mood === "happy" ? 1.15 : 1);
  const base: Pt = [sx + 3, sy + 1], tip: Pt = [base[0] + (thirsty ? 1.5 : 0) + p.sway * spec.seed.bob, base[1] - tall];
  const parts = [coat, shootPart(base, tip)];
  spec.seed.leaves.forEach(([f, a, len], k) => {
    const at: Pt = [base[0] + (tip[0] - base[0]) * f, base[1] + (tip[1] - base[1]) * f];
    parts.push(leafPart(at, moodAngle(a, q, mood), len, len * 0.55, thirsty && k === 0 ? DRIED : GREEN, p.glint && k === 2));
  });
  return parts;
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
  const top = stage === "full" ? 14 : stage === "sprout" ? 26 : 34;
  const spots: Pt[] = [[13, top + 8], [51, top + 6], [24, top - 4], [46, top + 16]];
  spots.forEach(([x, y], k) => {
    const set = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < G && Y < G) buf[Y * G + X] = c; };
    const dy = -r - (k % 2);
    // drops of water thrown up, glaze blue so they show on the day window and the night one
    if (r < 3) { set(x, y + dy, GL_LT); set(x - 1, y + dy, GL); set(x + 1, y + dy, GL); set(x, y + dy - 1, GL); set(x, y + dy + 1, GL); }
    else set(x, y + dy, GL);
  });
}

/** One cel of one loop of a citrus tree, as palette indices (its own palette's), row by row. */
export function citrusCel(spec: Citrus, stage: Stage, loop: Loop, cel: number): Uint8Array {
  const buf = new Uint8Array(G * G);
  const mood: Mood = loop === "cheer" ? "happy" : loop;
  drawPot(buf);
  drawSoil(buf, mood === "thirsty");
  const p = pose(loop, cel);
  const parts = stage === "seed" ? seedParts(spec, p, mood) : stage === "sprout" ? sproutParts(spec, p, mood) : treeParts(spec, p, mood);
  lay(buf, parts);
  cleanNubs(buf);
  if (loop === "cheer") sparkles(buf, cel, stage);
  return buf;
}

/** One cel of one loop of the lemon tree. */
export function lemonTreeCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  return citrusCel(LEMON, stage, loop, cel);
}
