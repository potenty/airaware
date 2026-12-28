import { test } from "node:test";
import assert from "node:assert/strict";
import { interval, isNum, num, ordinal, pct, people, peopleParts, score, valueWithUnit } from "../lib/format.ts";

test("missing values render as an explicit dash, never as zero", () => {
  for (const f of [pct, people, num, score, (x: number | null) => valueWithUnit(x, "%")]) {
    assert.equal(f(null), "—");
    assert.equal(f(undefined as unknown as null), "—");
    assert.equal(f(NaN), "—");
  }
  assert.equal(interval(null, 4), null);
  assert.deepEqual(peopleParts(null), ["—", ""]);
  assert.equal(isNum(0), true);
  assert.equal(isNum(NaN), false);
});

test("true zero is shown as zero", () => {
  assert.equal(pct(0), "0%");
  assert.equal(score(0), "0.00");
});

test("percent guards avoid false 0% / 100%", () => {
  assert.equal(pct(0.4), "<1%");
  assert.equal(pct(99.6), ">99%");
  assert.equal(pct(100), "100%");
  assert.equal(pct(37.6), "38%");
});

test("people counts use limited precision", () => {
  assert.equal(people(2_043_000_000), "2.04 billion");
  assert.equal(people(38_400_000, { short: true }), "38 m");
  assert.equal(people(4_560_000), "4.6 million");
  assert.equal(people(12_345), "12 thousand");
  assert.deepEqual(peopleParts(38_400_000), ["38", "million"]);
});

test("intervals and units", () => {
  assert.equal(interval(49.6, 82.4), "50–82%");
  assert.equal(valueWithUnit(0.4567, "index (0–1)"), "0.46");
  assert.equal(valueWithUnit(54.2, "percentage points"), "54 pts");
  assert.equal(valueWithUnit(1.5, "million people"), "1.5 million");
});

test("ordinals", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st"]);
});
