// ORANGERY · THE ALOE. Pixel art: one aloe (Aloe vera) in the mint's dip-glazed stoneware pot, at
// three stages (seed, sprout, full) in three moods (content, thirsty, happy), each a loop of eight
// cels, plus a cheer loop per stage.
//
// MEDIUM: as the mint (mint.ts): cells on a 64 x 64 grid, each one of the sixteen colours below;
// index 0 is empty. The first ten colours, the pot, the soil and the framing are the mint's, cell for
// cell, so the six plants stand in one pot on one sill. Every pose is whole cells.
// SUBJECT + REALISM: Aloe vera, from knowledge of the plant: no stem, a rosette of thick fleshy
// leaves straight out of the soil, each widest at its base and tapering to a sharp point, glaucous
// grey-green with pale flecks, and a row of small teeth along both edges. The young plant is a fan
// of three fat spikes; the sprout a fan of five; the grown plant a fountain of nine, the outer ones
// arching out over the rim. Side view, light from the upper left: the lit half of each leaf leans up.
// MOOD IS POSTURE, NEVER A FACE: content leaves sit and sway as one; thirsty leaves thin, splay and
// sag, the outer pair and every tip dry to brown, the soil pales and cracks; happy leaves plump up and
// lift, the plant bounces and a drop of water shines on a leaf; the cheer squashes, stretches and
// throws drops. The pot never moves.
// ORDER: pot (fixed), soil, far leaves, side leaves, near leaves, the outline swept once round the
// plant, the teeth on the outline, highlights, drops last.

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
  "#2f5a4c", // 10 leaf shadow, blue-green
  "#4f8a6c", // 11 leaf, glaucous
  "#80b391", // 12 leaf lit
  "#c7e2c5", // 13 flecks and highlight
  "#9a6e42", // 14 leaf drying, brown
  "#c99d62", // 15 leaf drying, lit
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

// ---------------------------------------------------------------- the pot, the mint's, in every cel
const CX = 31.5;          // the pot's centre line
const RIM_Y = 45;          // the rim's top row
const SOIL_Y = 47;         // where the leaves leave the soil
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
interface Part { cells: Map<number, number>; leaf: boolean; teeth: number[]; }
const part = (leaf: boolean): Part => ({ cells: new Map(), leaf, teeth: [] });
const put = (pt: Part, x: number, y: number, c: number) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < G && y < SOIL_Y) pt.cells.set(y * G + x, c);
};
const cellAt = (x: number, y: number) => {
  x = Math.round(x); y = Math.round(y);
  return x >= 0 && y >= 0 && x < G && y < SOIL_Y ? y * G + x : -1;
};

const GREEN = [LF_DK, LF, LF_LT, LF_HI];
const FAR = [LF_DK, LF_DK, LF, LF];
const DRIED = [LF_DK, DRY, DRY_LT, DRY_LT];

interface Blade {
  base: Pt;      // where the leaf leaves the soil
  a: number;     // its lean from straight up, radians; negative leans left
  len: number;   // base to tip, cells
  wid: number;   // across the base, cells
  bend: number;  // how far the tip arches outward and down, cells
}

// A fleshy aloe leaf: a blade widest at its base tapering to a point, arching outward by `bend`
// (a shear across the blade, growing with the square of the distance out). The half that faces the
// light (up-left) is lit and the other half shaded; long leaves get a highlight, pale flecks, a drop
// of water when `glint`, and teeth along both edges (laid on the outline later). A thirsty leaf's tip
// is dry.
function bladePart(b: Blade, ramp: number[], opts: { dryTip: boolean; marks: boolean; glint: boolean }): Part {
  const pt = part(true);
  const th = b.a - Math.PI / 2, ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
  const out = b.a >= 0 ? 1 : -1;
  const litSide = vx * -0.55 + vy * -0.85 > 0 ? 1 : -1;
  const half = (s: number) => (b.wid / 2) * Math.pow(1 - s, 0.65);
  const off = (s: number) => out * b.bend * s * s;
  const at = (s: number, t: number): Pt => {
    const d = s * b.len, w = t + off(s);
    return [b.base[0] - 0.5 + ux * d + vx * w, b.base[1] - 0.5 + uy * d + vy * w];
  };
  const reach = b.len + b.wid + Math.abs(b.bend) + 1;
  for (let y = Math.floor(b.base[1] - reach); y <= Math.ceil(b.base[1] + reach); y++) for (let x = Math.floor(b.base[0] - reach); x <= Math.ceil(b.base[0] + reach); x++) {
    const px = x + 0.5 - b.base[0], py = y + 0.5 - b.base[1];
    const d = px * ux + py * uy;
    if (d < 0 || d > b.len) continue;
    const s = d / b.len, h = half(s), t = px * vx + py * vy - off(s);
    if (Math.abs(t) > h + 0.3) continue;
    const u = (t * litSide) / Math.max(h, 0.5);                    // -1 shaded edge .. 1 lit edge
    let c = u > 0.15 ? ramp[2] : u < -0.45 ? ramp[0] : ramp[1];
    if (opts.dryTip && s > 0.68) c = u > 0.15 ? DRY_LT : DRY;
    put(pt, x, y, c);
  }
  if (!opts.marks) return pt;
  // the highlight: a short run down the lit half
  for (const s of [0.26, 0.34]) { const [x, y] = at(s, litSide * half(s) * 0.45); if (pt.cells.has(cellAt(x, y))) put(pt, x, y, ramp[3]); }
  // pale flecks, a few, staggered across the blade
  if (b.len >= 10 && ramp === GREEN) for (const [s, f] of [[0.17, -0.25], [0.44, 0.1], [0.55, -0.35]] as Pt[]) {
    const [x, y] = at(s, litSide * half(s) * f);
    if (pt.cells.get(cellAt(x, y)) === LF || pt.cells.get(cellAt(x, y)) === LF_DK) put(pt, x, y, LF_HI);
  }
  if (opts.glint) { const [x, y] = at(0.4, litSide * half(0.4) * 0.3); put(pt, x, y, GL_LT); put(pt, x + 1, y, POT_LT); }
  // teeth: a cell just beyond the outline, every few cells up both edges
  if (b.len >= 9) for (let d = 3; d < b.len * 0.8; d += 3) {
    const s = d / b.len;
    for (const side of [-1, 1]) { const [x, y] = at(s, side * (half(s) + 1.6)); const i = cellAt(x, y); if (i >= 0) pt.teeth.push(i); }
  }
  return pt;
}

interface Pose {
  sway: number;   // radians added to every leaf's lean
  lift: number;   // leaves lift toward upright (positive) or splay (negative)
  rise: number;   // whole-plant lift in cells (negative is up)
  stretch: number;// longer and thinner (positive) or squashed (negative)
  droop: number;  // the thirsty arch, outward and down
  glint: boolean;
}

// A leaf as drawn in the content pose; `far` leaves stand behind and take the shade ramp; `old` is
// the outer pair, the first to dry.
interface LeafSpec extends Blade { far?: boolean; old?: boolean; }

function shaped(spec: LeafSpec, p: Pose, mood: Mood, longest: number): Blade {
  const reach = spec.len / longest;                               // long leaves move most
  const a = Math.max(-1.18, Math.min(1.18, spec.a * (1 - 0.3 * p.lift) + p.sway * (0.4 + 0.6 * reach)));
  const plump = mood === "thirsty" ? 0.8 : mood === "happy" ? 1.1 : 1;
  return {
    base: [spec.base[0], spec.base[1] + p.rise],
    a,
    len: spec.len * (1 + p.stretch * 0.15),
    wid: spec.wid * plump * (1 - p.stretch * 0.2),
    bend: (spec.bend + p.droop * spec.len * 0.5) * (mood === "happy" ? 0.5 : 1),
  };
}

function leafParts(specs: LeafSpec[], p: Pose, mood: Mood): Part[] {
  const longest = Math.max(...specs.map((s) => s.len));
  const glinting = specs.filter((s) => !s.far && s.len >= 9).slice(-2);  // the two nearest leaves
  return specs.map((spec) => {
    const dry = mood === "thirsty";
    const ramp = spec.far ? FAR : dry && spec.old ? DRIED : GREEN;
    return bladePart(shaped(spec, p, mood, longest), ramp, { dryTip: dry, marks: !spec.far, glint: p.glint && glinting.includes(spec) });
  });
}

// the young plant: the mint's pale seed half in the soil, and a fan of three fat spikes out of it
function seedParts(p: Pose, mood: Mood): Part[] {
  const coat = part(false), sx = 29, sy = SOIL_Y - 4 + (p.rise < 0 ? -1 : 0);
  const SEED = ["..oo..", ".o44o.", "o4443o", "o4332o", ".o22o."];
  SEED.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    put(coat, sx + i, sy + j, ch === "o" ? OUT : ch === "4" ? POT_LT : ch === "3" ? POT : POT_SH);
  }));
  const at: Pt = [sx + 3, sy + 1];
  const spikes: LeafSpec[] = [
    { base: at, a: -0.58, len: 7, wid: 3.2, bend: 0.6 },
    { base: at, a: 0.62, len: 7, wid: 3.2, bend: 0.6 },
    { base: at, a: 0.04, len: 9, wid: 3.6, bend: 0 },
  ];
  return [coat, ...leafParts(spikes, { ...p, rise: 0 }, mood)];
}

const SPROUT: LeafSpec[] = [
  { base: [CX - 0.5, SOIL_Y], a: -0.22, len: 17, wid: 5, bend: 0, far: true },
  { base: [CX + 1.5, SOIL_Y], a: 0.26, len: 16, wid: 5, bend: 0, far: true },
  { base: [CX - 1, SOIL_Y], a: -0.8, len: 13, wid: 4.8, bend: 2, old: true },
  { base: [CX + 2, SOIL_Y], a: 0.84, len: 12, wid: 4.8, bend: 2, old: true },
  { base: [CX + 0.5, SOIL_Y], a: 0.04, len: 12, wid: 5.4, bend: 0 },
];
const FULL: LeafSpec[] = [
  { base: [CX - 1, SOIL_Y], a: -0.2, len: 31, wid: 6.4, bend: 0, far: true },
  { base: [CX + 2, SOIL_Y], a: 0.18, len: 30, wid: 6.4, bend: 0, far: true },
  { base: [CX - 2, SOIL_Y], a: -0.56, len: 26, wid: 6, bend: 2, far: true },
  { base: [CX + 3, SOIL_Y], a: 0.6, len: 25, wid: 6, bend: 2, far: true },
  { base: [CX - 2, SOIL_Y], a: -0.92, len: 22, wid: 6, bend: 4, old: true },
  { base: [CX + 3, SOIL_Y], a: 0.96, len: 21, wid: 6, bend: 4, old: true },
  { base: [CX - 1, SOIL_Y], a: -0.36, len: 21, wid: 6.6, bend: 1 },
  { base: [CX + 2, SOIL_Y], a: 0.4, len: 20, wid: 6.6, bend: 1 },
  { base: [CX + 0.5, SOIL_Y], a: 0.03, len: 15, wid: 7, bend: 0 },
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

// the teeth: a point of outline standing off the outline wherever the sky shows beside it
function teeth(buf: Uint8Array, parts: Part[]) {
  for (const pt of parts) for (const i of pt.teeth) {
    if (buf[i] !== EMPTY || i % G === 0 || i % G === G - 1) continue;
    if ([buf[i - 1], buf[i + 1], buf[i - G], buf[i + G]].includes(OUT)) buf[i] = OUT;
  }
}

function sparkles(buf: Uint8Array, cel: number, stage: Stage) {
  const r = [0, 0, 0, 1, 2, 3, 0, 0][cel]; if (!r) return;
  const top = stage === "full" ? 16 : stage === "sprout" ? 28 : 36;
  const spots: Pt[] = [[16, top + 6], [48, top + 4], [24, top - 2], [42, top + 12]];
  spots.forEach(([x, y], k) => {
    const set = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < G && Y < G) buf[Y * G + X] = c; };
    const dy = -r - (k % 2);
    // drops of water thrown up, glaze blue so they show on the day window and the night one
    if (r < 3) { set(x, y + dy, GL_LT); set(x - 1, y + dy, GL); set(x + 1, y + dy, GL); set(x, y + dy - 1, GL); set(x, y + dy + 1, GL); }
    else set(x, y + dy, GL);
  });
}

/** One cel of one loop, as palette indices, row by row. */
export function aloeCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  const buf = new Uint8Array(G * G);
  const mood: Mood = loop === "cheer" ? "happy" : loop;
  drawPot(buf);
  drawSoil(buf, mood === "thirsty");
  const p = pose(loop, cel);
  const parts = stage === "seed" ? seedParts(p, mood) : leafParts(stage === "sprout" ? SPROUT : FULL, p, mood);
  lay(buf, parts);
  cleanNubs(buf);
  teeth(buf, parts);
  if (loop === "cheer") sparkles(buf, cel, stage);
  return buf;
}
