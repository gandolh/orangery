// Draws Orangery's placeholder icons in code: an orange with a leaf on the page colour. The art brief replaces them.
// Run with `node scripts/draw-icons.mjs`; it writes web/public/icon.svg and web/public/icons/*.png.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), "../web/public");

const GROUND = [0xf3, 0xf5, 0xef];
const ORANGE = [0xe8, 0x86, 0x1a];
const ORANGE_DARK = [0xc4, 0x6a, 0x0c];
const LEAF = [0x2d, 0x6a, 0x2a];
const STEM = [0x5a, 0x3e, 0x1e];

/** The mark in a unit square, as signed distances (negative inside), painted in order. */
const SHAPES = [
  { colour: ORANGE_DARK, distance: (x, y) => Math.hypot(x - 0.5, y - 0.585) - 0.305 },
  { colour: ORANGE, distance: (x, y) => Math.hypot(x - 0.49, y - 0.57) - 0.29 },
  { colour: STEM, distance: (x, y) => box(x - 0.5, y - 0.255, 0.018, 0.05) },
  { colour: LEAF, distance: (x, y) => leaf(x, y) },
];

function box(x, y, halfWidth, halfHeight) {
  const dx = Math.abs(x) - halfWidth;
  const dy = Math.abs(y) - halfHeight;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}

function leaf(x, y) {
  // An ellipse tipped up and to the right of the stem.
  const angle = 0.6;
  const cx = 0.6;
  const cy = 0.215;
  const u = (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle);
  const v = (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle);
  return (Math.hypot(u / 0.11, v / 0.05) - 1) * 0.05;
}

/** RGBA pixels: the background over the whole square, the mark scaled into `inset` of it. */
function draw(size, inset) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      let colour = GROUND;
      for (const shape of SHAPES) {
        const x = ((col + 0.5) / size - 0.5) / inset + 0.5;
        const y = ((row + 0.5) / size - 0.5) / inset + 0.5;
        const cover = Math.min(1, Math.max(0, 0.5 - shape.distance(x, y) * size * inset));
        colour = colour.map((channel, i) => channel + (shape.colour[i] - channel) * cover);
      }
      const at = (row * size + col) * 4;
      pixels[at] = Math.round(colour[0]);
      pixels[at + 1] = Math.round(colour[1]);
      pixels[at + 2] = Math.round(colour[2]);
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let row = 0; row < size; row++)
    pixels.copy(rows, row * (size * 4 + 1) + 1, row * size * 4, (row + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const hex = (rgb) => `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="${hex(GROUND)}"/>
  <circle cx="50" cy="58.5" r="30.5" fill="${hex(ORANGE_DARK)}"/>
  <circle cx="49" cy="57" r="29" fill="${hex(ORANGE)}"/>
  <rect x="48.2" y="20.5" width="3.6" height="10" fill="${hex(STEM)}"/>
  <ellipse cx="60" cy="21.5" rx="11" ry="5" transform="rotate(-34.4 60 21.5)" fill="${hex(LEAF)}"/>
</svg>
`;

mkdirSync(resolve(PUBLIC, "icons"), { recursive: true });
writeFileSync(resolve(PUBLIC, "icon.svg"), svg);
// "any" icons fill most of the square; the maskable one keeps the mark inside the middle 80 % safe zone.
for (const [name, size, inset] of [
  ["icon-192.png", 192, 0.92],
  ["icon-512.png", 512, 0.92],
  ["maskable-512.png", 512, 0.68],
]) {
  writeFileSync(resolve(PUBLIC, "icons", name), png(size, draw(size, inset)));
}
console.log("wrote web/public/icon.svg and web/public/icons/{icon-192,icon-512,maskable-512}.png");
