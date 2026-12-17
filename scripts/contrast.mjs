import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../web/src/styles/index.css"), "utf8");
const theme = /@theme static \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";

/** @type {Map<string, { light: string, dark: string }>} */
const tokens = new Map();
for (const [, name, value] of theme.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
  const pair = /^light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/i.exec(value.trim());
  if (pair) tokens.set(name, { light: pair[1], dark: pair[2] });
}
for (const [, name, of] of theme.matchAll(/--color-([a-z0-9-]+):\s*var\(--color-([a-z0-9-]+)\);/g)) {
  const target = tokens.get(of);
  if (target) tokens.set(name, target);
}

const PAIRS = [
  ["ink", "ground", 4.5, "text on the page"],
  ["ink", "surface", 4.5, "text on a card"],
  ["ink", "input", 4.5, "text in a field"],
  ["ink", "control", 4.5, "text on a control"],
  ["ink-2", "surface", 4.5, "secondary text on a card"],
  ["ink-2", "ground", 4.5, "secondary text on the page"],
  ["muted", "ground", 4.5, "labels on the page"],
  ["muted", "surface", 4.5, "labels on a card"],
  ["muted", "input", 4.5, "a field's placeholder"],
  ["accent", "surface", 4.5, "links and the chosen tab on a card"],
  ["accent", "ground", 4.5, "links on the page"],
  ["accent-ink", "accent-tint", 4.5, "text on the accent tint"],
  ["on-accent", "accent", 4.5, "a primary button"],
  ["on-accent", "accent-press", 4.5, "a primary button pressed"],
  ["on-water", "water", 4.5, "a filled box's mark"],
  ["on-water", "water-press", 4.5, "a filled box pressed"],
  ["ink", "water-tint", 4.5, "text on the water tint"],
  ["coin", "surface", 4.5, "the coin count on a card"],
  ["coin", "ground", 4.5, "the coin count on the page"],
  ["accent-ink", "surface", 4.5, "a cheer's words on a card"],
  ["leaf", "window", 3, "a leaf against the window"],
  ["leaf-dry", "window", 3, "a thirsty leaf against the window"],
  ["pot", "window", 3, "the pot against the window"],
  ["leaf", "surface", 3, "a leaf on a card"],
  ["pot", "surface", 3, "the pot on a card"],
  ["danger", "surface", 4.5, "errors on a card"],
  ["danger", "ground", 4.5, "errors on the page"],
  ["toast-ink", "toast-surface", 4.5, "a toast's words"],
  ["toast-action", "toast-surface", 4.5, "a toast's action"],
  ["outline", "surface", 3, "an empty box's and a field's edge"],
  ["outline", "ground", 3, "an edge on the page"],
  ["input-edge", "input", 3, "a field's edge on its fill"],
  ["water", "surface", 3, "a filled box on a card"],
  ["water", "ground", 3, "a filled box on the page"],
  ["water", "water-tint", 3, "an empty box's edge and mark"],
  ["accent", "accent-tint", 3, "the chosen plant's ring"],
  ["focus-ring", "ground", 3, "the focus ring on the page"],
  ["focus-ring", "surface", 3, "the focus ring on a card"],
  ["hairline", "surface", 1.3, "a card's own edge"],
];

/** @param {string} hex */
function luminance(hex) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** @param {string} a @param {string} b */
function ratio(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
}

let failed = 0;
/** @type {Record<string, { text: number, mark: number }>} */
const lowest = { light: { text: Infinity, mark: Infinity }, dark: { text: Infinity, mark: Infinity } };
for (const [foreground, background, minimum, what] of PAIRS) {
  const fg = tokens.get(String(foreground));
  const bg = tokens.get(String(background));
  if (!fg || !bg) {
    console.log(`MISSING  ${foreground} on ${background}`);
    failed += 1;
    continue;
  }
  const row = [];
  for (const mode of /** @type {const} */ (["light", "dark"])) {
    const value = ratio(fg[mode], bg[mode]);
    const ok = value >= Number(minimum);
    if (!ok) failed += 1;
    if (Number(minimum) === 4.5) lowest[mode].text = Math.min(lowest[mode].text, value);
    if (Number(minimum) === 3) lowest[mode].mark = Math.min(lowest[mode].mark, value);
    row.push(`${mode} ${value.toFixed(2)}${ok ? "" : " FAIL"}`);
  }
  console.log(
    `${String(minimum).padEnd(4)} ${String(foreground)} on ${String(background)} (${what}): ${row.join(", ")}`,
  );
}
console.log(`\n${PAIRS.length} pairs, ${failed} failing.`);
for (const mode of ["light", "dark"]) {
  console.log(
    `${mode}: text minimum ${lowest[mode]?.text.toFixed(2)}:1, icons and marks minimum ${lowest[mode]?.mark.toFixed(2)}:1`,
  );
}
process.exit(failed === 0 ? 0 : 1);
