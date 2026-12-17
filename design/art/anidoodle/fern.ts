// ORANGERY · THE FERN. Pixel art: one Boston fern (Nephrolepis exaltata) in the mint's dip-glazed
// stoneware pot, at three stages (seed, sprout, full) in three moods (content, thirsty, happy), each a
// loop of eight cels, plus a cheer loop per stage.
//
// MEDIUM: as the mint (mint.ts): cells on a 64 x 64 grid, each one of the sixteen colours below;
// index 0 is empty. The first ten colours, the pot, the soil and the framing are the mint's, cell for
// cell, so the six plants stand in one pot on one sill. Every pose is whole cells.
// SUBJECT + REALISM: the Boston fern, from knowledge of the plant: no stem, a crown of long fronds
// that rise and arch outward in a fountain, each a dark midrib (the rachis) with small leaflets (the
// pinnae) close together up both sides, shortest at the base and the tip; new fronds come up as
// fiddleheads, coiled tight. The young plant is a fiddlehead and one small frond; the sprout four
// fronds round a fiddlehead; the grown plant a fountain of ten, the outer ones arching out past the
// rim. Side view, light from the upper left: the side of each frond that faces it is lit.
// MOOD IS POSTURE, NEVER A FACE: content fronds sway; thirsty fronds sag and narrow, the outer pair
// and every tip dry to brown, the soil pales and cracks; happy fronds lift and spread, their tips pale
// with new growth, a drop of water on the nearest two; the cheer squashes, stretches and throws drops.
// The pot never moves.
// ORDER: pot (fixed), soil, far fronds, outer fronds, near fronds, fiddleheads, the outline swept once
// round the plant, drops last.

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
  "#21492f", // 10 frond shadow, the rachis
  "#367f3b", // 11 frond
  "#62b245", // 12 frond lit
  "#b2dd6a", // 13 new growth, fiddleheads
  "#8a6234", // 14 frond drying, brown
  "#c19a57", // 15 frond drying, lit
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
const SOIL_Y = 47;         // where the fronds leave the soil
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
// Parts are laid in order, back to front, as the mint's are: laying a frond draws a contact line
// (frond shadow) on the edge of any earlier frond it covers, so overlapping fronds separate.
interface Part { cells: Map<number, number>; leaf: boolean; }
const part = (leaf: boolean): Part => ({ cells: new Map(), leaf });
const put = (pt: Part, x: number, y: number, c: number) => {
  x = Math.floor(x); y = Math.floor(y);
  if (x >= 0 && y >= 0 && x < G && y < SOIL_Y) pt.cells.set(y * G + x, c);
};

const GREEN = [LF_DK, LF, LF_LT, LF_HI];
const FAR = [LF_DK, LF, LF, LF];
const DRIED = [DRY, DRY, DRY_LT, DRY_LT];
const LIGHT: Pt = [-0.55, -0.85];   // toward the light, up and to the left

interface Frond {
  base: Pt;    // where it leaves the crown
  a: number;   // its lean from straight up at the base, radians; negative leans left
  len: number; // along the rachis, cells
  wid: number; // the pinnae's widest span, side to side, cells
  curl: number;// how far it turns outward by the tip, radians: the arch
}

// A frond: the rachis is a curve that starts at `a` and turns outward by `curl`, most of it near the
// tip, so the frond rises and arches over. Every cell near the curve is placed by its distance along
// it (d) and across it (t): the rachis down the middle, then the pinnae, slanting toward the tip in a
// herringbone, with the gap between two pinnae shaded near the rachis and open at the edge, so the
// outline sweep gives the frond its comb. The side facing the light is lit. `dryFrom` browns
// everything past that fraction of the length; `tip` paints the last of it as pale new growth.
function frondPart(f: Frond, ramp: number[], opts: { dryFrom: number; tip: boolean; glint: boolean }): Part {
  const pt = part(true);
  const out = f.a >= 0 ? 1 : -1;
  const n = Math.max(16, Math.ceil(f.len * 3));
  const P: Pt[] = [], T: Pt[] = [];
  let x = f.base[0], y = f.base[1];
  for (let i = 0; i <= n; i++) {
    const th = f.a + out * f.curl * Math.pow(i / n, 1.6);
    P.push([x, y]); T.push([Math.sin(th), -Math.cos(th)]);
    x += (Math.sin(th) * f.len) / n; y -= (Math.cos(th) * f.len) / n;
  }
  const pitch = f.len >= 14 ? 2.1 : 1.8;
  const half = (s: number) => (f.wid / 2) * Math.pow(Math.sin(Math.PI * (0.14 + 0.86 * s)), 0.7);
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), m = f.wid / 2 + 1;
  for (let Y = Math.floor(Math.min(...ys) - m); Y <= Math.ceil(Math.max(...ys) + m); Y++) for (let X = Math.floor(Math.min(...xs) - m); X <= Math.ceil(Math.max(...xs) + m); X++) {
    const cx = X + 0.5, cy = Y + 0.5;
    let best = 0, bd = Infinity;
    for (let i = 0; i <= n; i++) { const dd = (cx - P[i][0]) ** 2 + (cy - P[i][1]) ** 2; if (dd < bd) { bd = dd; best = i; } }
    const [tx, ty] = T[best], nx = -ty, ny = tx;
    const vx = cx - P[best][0], vy = cy - P[best][1];
    const d = (best / n) * f.len + vx * tx + vy * ty, t = vx * nx + vy * ny, s = d / f.len;
    if (s < 0 || s > 1) continue;
    const h = half(s), at = Math.abs(t);
    if (at > h + 0.3) continue;
    const lit = t * (nx * LIGHT[0] + ny * LIGHT[1]) > 0;
    const ph = (d - at * 0.9) / pitch, gap = ph - Math.floor(ph) < 0.42;
    let c: number;
    if (at < 0.55) c = ramp[0];
    else if (gap) { if (at > Math.max(1.05, h * 0.38)) continue; c = ramp[0]; }
    else c = lit ? ramp[2] : ramp[1];
    if (s >= opts.dryFrom) c = c === ramp[0] ? DRY : lit ? DRY_LT : DRY;
    else if (opts.tip && s > 0.84 && c !== ramp[0]) c = LF_HI;
    put(pt, X, Y, c);
  }
  if (opts.glint) {
    const i = Math.round(n * 0.42), [tx, ty] = T[i], side = -ty * LIGHT[0] + tx * LIGHT[1] > 0 ? 1 : -1;
    const gx = P[i][0] - ty * side * half(0.42) * 0.5, gy = P[i][1] + tx * side * half(0.42) * 0.5;
    put(pt, gx, gy, GL_LT); put(pt, gx + 1, gy, POT_LT);
  }
  return pt;
}

// A fiddlehead: a stalk up from `base`, leaning `lean`, that coils over toward `side` (1 right,
// -1 left) and in on itself, tighter toward the centre. Pale new growth, lit on the side facing up.
function fiddlehead(base: Pt, tall: number, r: number, lean: number, side: number, dry: boolean): Part {
  const pt = part(true);
  const [mid, lit] = dry ? [DRY, DRY_LT] : [LF_LT, LF_HI];
  let x = base[0], y = base[1], th = lean, turned = 0, rad = r;
  const step = 0.2, coil = Math.PI * 1.75;
  const stamp = () => {
    put(pt, x, y, mid);
    // the lit half: one cell toward the light from the path
    const nx = Math.cos(th), ny = Math.sin(th), k = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? 1 : -1;
    put(pt, x + nx * k * 0.8, y + ny * k * 0.8, turned > coil * 0.6 ? mid : lit);
  };
  for (let d = 0; d < tall; d += step) { stamp(); x += Math.sin(th) * step; y -= Math.cos(th) * step; }
  while (turned < coil) {
    stamp();
    th += (side * step) / rad; turned += step / rad;
    rad = r * (1 - (0.6 * turned) / coil);
    x += Math.sin(th) * step; y -= Math.cos(th) * step;
  }
  return pt;
}

interface Pose {
  sway: number;   // radians added to every frond's lean
  lift: number;   // fronds rise toward upright (positive) or sag (negative)
  rise: number;   // whole-plant lift in cells (negative is up)
  stretch: number;// longer and thinner (positive) or squashed (negative)
  droop: number;  // the thirsty arch, outward and down
  glint: boolean;
}

// A frond as drawn in the content pose; `far` fronds stand behind and take the shade ramp; `old` is the
// outer pair, the first to dry.
interface FrondSpec extends Frond { far?: boolean; old?: boolean; }

function shaped(spec: FrondSpec, p: Pose, mood: Mood, longest: number): Frond {
  const reach = spec.len / longest;                               // long fronds move most
  const a = Math.max(-1.3, Math.min(1.3, spec.a * (1 - 0.22 * p.lift) + p.sway * (0.4 + 0.6 * reach)));
  const plump = mood === "thirsty" ? 0.8 : mood === "happy" ? 1.06 : 1;
  return {
    base: [spec.base[0], spec.base[1] + p.rise],
    a,
    len: spec.len * (1 + p.stretch * 0.12),
    wid: spec.wid * plump * (1 - p.stretch * 0.15),
    curl: Math.max(0.1, spec.curl * (1 - 0.4 * p.lift) + p.droop * 2.4 * reach),
  };
}

function frondParts(specs: FrondSpec[], p: Pose, mood: Mood): Part[] {
  const longest = Math.max(...specs.map((s) => s.len));
  const glinting = specs.filter((s) => !s.far && s.len >= 9).slice(-2);  // the two nearest fronds
  return specs.map((spec) => {
    const dry = mood === "thirsty";
    const ramp = spec.far ? FAR : GREEN;
    return frondPart(shaped(spec, p, mood, longest), dry && spec.old ? DRIED : ramp, {
      dryFrom: dry ? (spec.old ? 0 : 0.74) : 2,
      tip: mood === "happy" && !spec.far,
      glint: p.glint && glinting.includes(spec),
    });
  });
}

// the young plant: the mint's pale seed half in the soil, a fiddlehead and one small frond out of it
function seedParts(p: Pose, mood: Mood): Part[] {
  const coat = part(false), sx = 29, sy = SOIL_Y - 4 + (p.rise < 0 ? -1 : 0);
  const SEED = ["..oo..", ".o44o.", "o4443o", "o4332o", ".o22o."];
  SEED.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    put(coat, sx + i, sy + j, ch === "o" ? OUT : ch === "4" ? POT_LT : ch === "3" ? POT : POT_SH);
  }));
  const frond: FrondSpec = { base: [sx + 4, sy + 1], a: 0.42, len: 11, wid: 5, curl: 0.75 };
  const thirsty = mood === "thirsty", happy = mood === "happy";
  const tall = happy ? 4.5 : thirsty ? 2.5 : 3.5;
  const lean = (thirsty ? 0.55 : -0.12) + p.sway * 1.5;
  return [coat, ...frondParts([frond], { ...p, rise: 0 }, mood), fiddlehead([sx + 2, sy + 1], tall, 2.1, lean, -1, thirsty)];
}

const SPROUT: FrondSpec[] = [
  { base: [CX - 0.5, SOIL_Y], a: -0.12, len: 16, wid: 5.6, curl: 0.5, far: true },
  { base: [CX - 1, SOIL_Y], a: -0.62, len: 15, wid: 5.6, curl: 1, old: true },
  { base: [CX + 1.5, SOIL_Y], a: 0.66, len: 14, wid: 5.6, curl: 1, old: true },
  { base: [CX + 0.5, SOIL_Y], a: 0.24, len: 13, wid: 5.4, curl: 0.6 },
];
const FULL: FrondSpec[] = [
  { base: [CX - 1, SOIL_Y], a: -0.2, len: 29, wid: 6, curl: 0.55, far: true },
  { base: [CX + 2, SOIL_Y], a: 0.24, len: 30, wid: 6, curl: 0.6, far: true },
  { base: [CX - 2, SOIL_Y], a: -0.92, len: 27, wid: 6.2, curl: 1.4, old: true },
  { base: [CX + 3, SOIL_Y], a: 0.96, len: 26, wid: 6.2, curl: 1.4, old: true },
  { base: [CX - 1.5, SOIL_Y], a: -0.52, len: 25, wid: 6.4, curl: 1.05 },
  { base: [CX + 2.5, SOIL_Y], a: 0.56, len: 24, wid: 6.4, curl: 1.05 },
  { base: [CX + 0.5, SOIL_Y], a: 0.04, len: 18, wid: 5.8, curl: 0.45 },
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
    // the contact line: an earlier frond's cell just outside this frond's edge darkens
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
  const top = stage === "full" ? 18 : stage === "sprout" ? 30 : 36;
  const spots: Pt[] = [[14, top + 6], [50, top + 4], [24, top - 2], [42, top + 10]];
  spots.forEach(([x, y], k) => {
    const set = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < G && Y < G) buf[Y * G + X] = c; };
    const dy = -r - (k % 2);
    // drops of water thrown up, glaze blue so they show on the day window and the night one
    if (r < 3) { set(x, y + dy, GL_LT); set(x - 1, y + dy, GL); set(x + 1, y + dy, GL); set(x, y + dy - 1, GL); set(x, y + dy + 1, GL); }
    else set(x, y + dy, GL);
  });
}

/** One cel of one loop, as palette indices, row by row. */
export function fernCel(stage: Stage, loop: Loop, cel: number): Uint8Array {
  const buf = new Uint8Array(G * G);
  const mood: Mood = loop === "cheer" ? "happy" : loop;
  drawPot(buf);
  drawSoil(buf, mood === "thirsty");
  const p = pose(loop, cel);
  const parts = stage === "seed" ? seedParts(p, mood) : [...frondParts(stage === "sprout" ? SPROUT : FULL, p, mood), ...(stage === "sprout"
    ? [fiddlehead([CX - 2, SOIL_Y + p.rise], mood === "thirsty" ? 3 : 5, 2, (mood === "thirsty" ? 0.5 : -0.1) + p.sway, -1, mood === "thirsty")]
    : [fiddlehead([CX + 3, SOIL_Y + p.rise], mood === "thirsty" ? 4 : 7, 2.3, (mood === "thirsty" ? 0.6 : 0.08) + p.sway, 1, mood === "thirsty")])];
  lay(buf, parts);
  cleanNubs(buf);
  if (loop === "cheer") sparkles(buf, cel, stage);
  return buf;
}
