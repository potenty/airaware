import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_LAYERS, findLayer } from "../lib/layers.ts";

test("layer ids are unique", () => {
  assert.equal(new Set(ALL_LAYERS.map((l) => l.id)).size, ALL_LAYERS.length);
});

test("unavailable layers carry a reason and the default layer is available", () => {
  for (const l of ALL_LAYERS.filter((x) => x.unavailable)) assert.ok(l.unavailable!.length > 40, l.id);
  assert.equal(findLayer("deficit_total")?.unavailable, undefined);
  assert.ok(findLayer("intervention_coverage")?.unavailable);
});
