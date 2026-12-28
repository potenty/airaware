import { test } from "node:test";
import assert from "node:assert/strict";
import { check, contrast, parseColor } from "../scripts/contrast.mjs";

test("contrast math matches WCAG reference values", () => {
  assert.equal(contrast(parseColor("#000000"), parseColor("#ffffff")).toFixed(2), "21.00");
  assert.equal(contrast(parseColor("#777777"), parseColor("#ffffff")).toFixed(2), "4.48");
});

test("every text token meets 4.5:1 on every surface, including the glow peak", () => {
  const bad = check().filter((r) => r.ratio < r.min);
  assert.deepEqual(bad.map((r) => `${r.text} on ${r.surface}: ${r.ratio.toFixed(2)}`), []);
});
