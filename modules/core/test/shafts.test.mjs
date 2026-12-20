// node --test modules/core/test/*.test.mjs (after npm run build) — FIREPLACE, CHIMNEY and VENT: parsing, the shafts
// rising through the storeys above, and their stacks over the roof.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan, shaftStacks, storeyPlan } from "@plandl/core/internal";
import { buildingOf, parseAny, resolveAny } from "./plans.mjs";

function resolve(source) {
  const parsed = parseAny(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => diagnostic.message), []);
  return plan;
}

const house = resolve(readFileSync(new URL("../../../examples/three-storey-house.plandl.json", import.meta.url), "utf8"));

test("a chimney or vent channel rises from its storey through every storey above that stands over it", () => {
  const rises = house.shafts.map((shaft) => [shaft.type, shaft.storey, shaft.storeys]);
  assert.deepEqual(rises, [
    ["CHIMNEY", "Ground", ["Ground", "Upper", "Top"]],
    ["VENT", "Ground", ["Ground", "Upper", "Top"]],
    ["VENT", "Upper", ["Upper", "Top"]],
    ["VENT", "Top", ["Top"]]
  ]);
  // Each storey's own plan carries the shafts that pass it, so it draws them and checks its rooms against them.
  const passing = (name) => storeyPlan(house, name).shafts.map((shaft) => `${shaft.type}@${shaft.location.line}`);
  assert.equal(passing("Ground").length, 2);
  assert.equal(passing("Upper").length, 3);
  assert.equal(passing("Top").length, 4);
});

test("a chimney's footprint runs through its wall and DEPTH out of it", () => {
  const chimney = house.shafts.find((shaft) => shaft.type === "CHIMNEY");
  assert.equal(chimney.width, 1400);
  assert.equal(chimney.depth, 200);
  const xs = chimney.footprint.map((point) => point.x);
  assert.equal(Math.max(...xs) - Math.min(...xs), chimney.wallThickness + chimney.depth);
});

test("a stack stands 900mm over where it leaves the roof and 600mm over the roof within 3m; a vent's 500mm", () => {
  const stacks = shaftStacks(house);
  assert.equal(stacks.length, 4);
  for (const stack of stacks) {
    assert.ok(stack.exit > stack.bottom);
    if (stack.shaft.type === "CHIMNEY") {
      assert.ok(stack.top >= stack.exit + 900 && stack.top >= stack.near + 600, JSON.stringify(stack));
    } else assert.equal(stack.top, stack.exit + 500);
  }
  // With no roof, every stack leaves the top of the last storey it passes.
  const flat = shaftStacks(house, false);
  const top = house.storeys.at(-1);
  for (const stack of flat) assert.equal(stack.exit, top.elevation + top.height);
});

test("a fireplace is against a wall, in a corner or a free-standing stove", () => {
  const plan = resolve(readFileSync(new URL("../../../examples/fireplaces.plandl.json", import.meta.url), "utf8"));
  const kinds = plan.furniture.filter((item) => item.type === "FIREPLACE").map((item) => item.fireplace?.type ?? "WALL");
  assert.equal(kinds.length, 3);
  assert.equal(new Set(kinds).size, 3);
});
