#!/usr/bin/env node
// Numerical WCAG 2.x contrast check for every text token against every surface
// it can sit on, including the brightest point of the pointer glow.
// Reads tokens from app/globals.css so the check cannot drift from the CSS.
// Usage: node scripts/contrast.mjs   (exit code 1 if any required pair < its minimum)

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));

export function parseColor(s) {
  s = s.trim();
  let m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: 1 };
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`unparseable colour ${s}`);
}

/** Source-over composite of `top` (with alpha) onto opaque `bottom`. */
export function over(top, bottom) {
  const a = top.a;
  return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), a: 1 };
}

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export function readTokens(cssPath = path.join(here, "..", "app", "globals.css")) {
  const css = readFileSync(cssPath, "utf8");
  const root = css.match(/:root\s*{([^}]*)}/);
  if (!root) throw new Error(":root block not found");
  const t = {};
  for (const m of root[1].matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    try { t[m[1]] = parseColor(m[2]); } catch { /* not a colour */ }
  }
  return t;
}

export function surfaces(t) {
  const bg = t.bg;
  // Pointer glow (ParticleField): radial rgba(255,170,90,0.085) at its centre.
  const glow = over({ r: 255, g: 170, b: 90, a: 0.085 }, bg);
  // Lit particles: point sprites of up to 85% alpha in a warm colour. A text pixel can sit on
  // one, so per-pixel worst case is not meaningful for 1–5px dots; we check the coverage-weighted
  // average at peak density (≈6500 sprites, mean sprite coverage ≈20px² × 0.3 falloff over
  // ≈185px² per sprite ≈ 3%) under the glow. The .halo text-shadow is the per-pixel mitigation.
  const litField = over({ r: 255, g: 204, b: 140, a: 0.03 * 0.85 }, glow);
  return {
    "bg": bg,
    "bg-raise": t["bg-raise"],
    "tint on bg": over(t.tint, bg),
    "tint-2 on bg": over(t["tint-2"], bg),
    "glow peak": glow,
    "glow peak + tint-2": over(t["tint-2"], glow),
    "glow + lit particle field (avg)": litField,
  };
}

// minimum ratio per token: body text must meet 4.5:1 everywhere.
export const TEXT_TOKENS = ["ink", "ink-2", "ink-3", "ember", "ember-hi", "severe", "cool"];

export function check(t = readTokens()) {
  const rows = [];
  const surf = surfaces(t);
  for (const tok of TEXT_TOKENS) {
    for (const [name, s] of Object.entries(surf)) rows.push({ text: tok, surface: name, ratio: contrast(t[tok], s), min: 4.5 });
  }
  // dark text on the primary (ember) button
  rows.push({ text: "#1a0f07", surface: "ember (primary button)", ratio: contrast(parseColor("#1a0f07"), t.ember), min: 4.5 });
  rows.push({ text: "#1a0f07", surface: "ember-hi (primary hover)", ratio: contrast(parseColor("#1a0f07"), t["ember-hi"]), min: 4.5 });
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rows = check();
  let fail = 0;
  for (const r of rows) {
    const ok = r.ratio >= r.min;
    if (!ok) fail++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${r.ratio.toFixed(2).padStart(5)}:1  ${r.text.padEnd(9)} on ${r.surface}`);
  }
  const worst = rows.reduce((a, b) => (b.ratio < a.ratio ? b : a));
  console.log(`\n${rows.length} pairs, ${fail} below minimum. Lowest: ${worst.text} on ${worst.surface} at ${worst.ratio.toFixed(2)}:1`);
  process.exit(fail ? 1 : 0);
}
