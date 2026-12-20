// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — what the Storey select and the Roof switch show.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { parseLines, placementOptions } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { buildScene, cutStorey, solidShown, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

async function sceneOf(file) {
  const parsed = parseAny(readFileSync(file, "utf8"));
  const finder = await planFinder(file, parsed.document, { offline: true });
  const plan = resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), [], file);
  return { plan, scene: buildScene(plan) };
}

const shown = (scene, cut, roof) => scene.solids.filter((solid) => solidShown(solid, cut, roof));

test("the cut: the storey chosen, else the highest; walking, every storey", () => {
  assert.equal(cutStorey(2, undefined), 1);
  assert.equal(cutStorey(2, 0), 0);
  assert.equal(cutStorey(2, 5), 1);
  assert.equal(cutStorey(2, 0, true), 1);
  assert.equal(cutStorey(1, undefined), 0);
});

test("Roof off takes every roof off the storeys shown, a one-storey part's too; on, it puts them all back", async () => {
  const { scene } = await sceneOf("examples/site-three-houses/two-storey-house.plandl.json");
  const ceilings = scene.solids.filter((solid) => solid.ceiling);
  // The house has a roof over its upper storey and one over the part of its ground floor with nothing above it.
  assert.ok(ceilings.some((solid) => solid.storey === 0));
  assert.ok(ceilings.some((solid) => solid.storey === 1));
  // All storeys, roof off: no roof or ceiling at all, and everything else.
  assert.deepEqual(shown(scene, 1, false), scene.solids.filter((solid) => !solid.ceiling));
  // Roof on: the whole house.
  assert.deepEqual(shown(scene, 1, true), scene.solids);
  // Cut at the ground floor: nothing of the upper storey, and its roofs only with the roof on.
  assert.ok(shown(scene, 0, true).every((solid) => solid.storey === 0));
  assert.ok(shown(scene, 0, true).some((solid) => solid.ceiling));
  assert.ok(shown(scene, 0, false).every((solid) => solid.storey === 0 && !solid.ceiling));
});

test("a site: a level for each storey of its tallest house, every house unroofed at once, and Walk upstairs", async () => {
  const { plan, scene } = await sceneOf("examples/site-three-houses.plandl.json");
  // The porch house has two storeys; the site's levels run as high and take its upper storey.
  assert.equal(scene.storeys.length, 2);
  assert.equal(scene.storeys[1].label, "First floor");
  const house = (solid) => solid.id.split("/")[0];
  const roofed = new Set(scene.solids.filter((solid) => solid.ceiling).map(house));
  // The plot's carport is roofed too, as a plan core builds of its own.
  assert.deepEqual([...roofed].sort(), ["Carport", "CarportHouse", "CornerHouse", "TwoStorey"]);
  // Roof off at every level: not one roof on any house. Roof on: every roof.
  assert.ok(!shown(scene, 1, false).some((solid) => solid.ceiling));
  assert.equal(shown(scene, 1, true).length, scene.solids.length);
  // Cut at the ground floor, the one-storey houses keep their roofs with the roof on, the porch house loses its upper storey.
  const ground = shown(scene, 0, true);
  assert.ok(ground.some((solid) => house(solid) === "CarportHouse" && solid.ceiling));
  assert.ok(!ground.some((solid) => solid.storey === 1));
  // Walk on the first floor: upstairs in the porch house, on its own floor.
  const start = new WalkWorld(scene).start(1);
  const bounds = plan.plans.find((placement) => placement.name === "TwoStorey").bounds;
  assert.ok(start && start.z === 3200, `z ${start?.z}`);
  assert.ok(start.x > bounds.minX && start.x < bounds.maxX && start.y > bounds.minY && start.y < bounds.maxY);
});
