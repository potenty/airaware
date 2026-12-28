import { test } from "node:test";
import assert from "node:assert/strict";
import { quantileBreaks, stepColor } from "../lib/scale.ts";
import { COOL_RAMP, EMBER_RAMP, FUEL_COLOR, PILLAR_ORDER, STRATEGY_COLOR, STRATEGY_ORDER } from "../lib/palette.ts";

test("stepColor maps missing to null, never a ramp colour", () => {
  const f = stepColor([5, 20, 40], EMBER_RAMP);
  assert.equal(f(null), null);
  assert.equal(f(NaN), null);
  assert.equal(f(0), EMBER_RAMP[3]);
  assert.equal(f(5), EMBER_RAMP[4]);
  assert.equal(f(100), EMBER_RAMP[6]);
});

test("quantileBreaks are strictly increasing and need enough data", () => {
  assert.deepEqual(quantileBreaks([1, 2, 3]), []);
  const b = quantileBreaks(Array.from({ length: 100 }, (_, i) => i));
  assert.ok(b.length >= 3);
  for (let i = 1; i < b.length; i++) assert.ok(b[i] > b[i - 1]);
  // ties collapse instead of producing duplicate classes
  assert.ok(quantileBreaks([...Array(50).fill(0), ...Array(50).fill(100)]).length <= 2);
});

test("palette: every strategy has a distinct colour, ramps are 7 steps", () => {
  assert.equal(new Set(STRATEGY_ORDER.map((s) => STRATEGY_COLOR[s])).size, STRATEGY_ORDER.length);
  assert.equal(EMBER_RAMP.length, 7);
  assert.equal(COOL_RAMP.length, 7);
  assert.equal(PILLAR_ORDER.length, 5);
  assert.ok(FUEL_COLOR.biomass && FUEL_COLOR.gas);
});
