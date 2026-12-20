// node --test modules/viewer/test/*.test.mjs (after npm run build) — the houses and storeys Walk offers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { parseLines, placementOptions } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const { onlyHouse, walkAsks, walkHouses, walkStoreys } = await import("../dist/walk-choices.js");

async function load(file) {
  const parsed = parseAny(readFileSync(file, "utf8"));
  const finder = await planFinder(file, parsed.document, { offline: true });
  return resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined);
}

test("a house with storeys: no houses, its storeys by label, lowest first", async () => {
  const plan = await load("examples/two-storey.plandl.json");
  assert.deepEqual(walkHouses(plan), []);
  assert.equal(onlyHouse(plan), undefined);
  assert.deepEqual(walkStoreys(plan), plan.storeys.map((storey, index) => ({ index, label: storey.label ?? storey.name })));
  assert.equal(walkAsks(plan), true);
});

test("a one-storey house: nothing to choose, so Walk walks in at once", async () => {
  const plan = await load("examples/site-three-houses/carport-house.plandl.json");
  assert.deepEqual(walkHouses(plan), []);
  assert.deepEqual(walkStoreys(plan), []);
  assert.equal(walkAsks(plan), false);
});

test("a plot spec: its buildings by LABEL or NAME, not the carport, and the storeys of the one chosen", async () => {
  const plan = await load("examples/site-three-houses.plandl.json");
  const houses = walkHouses(plan);
  assert.deepEqual(houses, plan.plans.filter((placement) => placement.name !== "Carport").map((placement) => ({ name: placement.name, label: placement.label ?? placement.name })));
  assert.equal(houses.length, 3);
  assert.equal(walkAsks(plan), true);
  // No house named yet: no storeys.
  assert.deepEqual(walkStoreys(plan), []);
  for (const placement of plan.plans) {
    const storeys = walkStoreys(plan, placement.name);
    const own = placement.plan.storeys ?? [];
    assert.deepEqual(storeys.map((storey) => storey.label), own.length > 1 ? own.map((storey) => storey.label ?? storey.name) : []);
  }
  assert.ok(plan.plans.some((placement) => walkStoreys(plan, placement.name).length === 2));
  assert.ok(plan.plans.some((placement) => walkStoreys(plan, placement.name).length === 0));
  assert.deepEqual(walkStoreys(plan, "Nowhere"), []);
});

test("a site with one house: no houses to choose, that house's storeys", async () => {
  const plan = await load("examples/site-three-houses.plandl.json");
  const tall = plan.plans.find((placement) => (placement.plan.storeys ?? []).length > 1);
  const site = { ...plan, plans: [tall] };
  assert.deepEqual(walkHouses(site), []);
  assert.equal(onlyHouse(site), tall.name);
  assert.equal(walkStoreys(site).length, tall.plan.storeys.length);
  assert.equal(walkAsks(site), true);
  const low = plan.plans.find((placement) => !placement.plan.storeys);
  assert.equal(walkAsks({ ...plan, plans: [low] }), false);
});
