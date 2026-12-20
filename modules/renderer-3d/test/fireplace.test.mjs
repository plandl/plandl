// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — fireplaces, their fires, and the chimneys' and
// vent channels' stacks in the 3D model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan, shaftStacks } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

function example(name) {
  const parsed = parseAny(readFileSync(new URL(`../../../examples/${name}.plandl.json`, import.meta.url), "utf8"));
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("every fireplace has a fire, unlit, with its flames over the hearth and its light among them", () => {
  const scene = buildScene(example("fireplaces"));
  const fires = scene.solids.filter((solid) => solid.fire);
  assert.equal(fires.length, 3);
  for (const solid of fires) {
    assert.ok(solid.fire.flames.length > 0);
    assert.ok(solid.fire.flames.every((part) => part.material === "flame"));
    const { light } = solid.fire;
    assert.ok(light.z > solid.bottom && light.z < solid.top, `light at ${light.z} outside ${solid.bottom}..${solid.top}`);
  }
});

test("each chimney and vent channel comes out of the roof as a brick stack under a cap, a chimney with a pot", () => {
  const plan = example("three-storey-house");
  const scene = buildScene(plan);
  const stacks = shaftStacks(plan);
  for (const { shaft, top, exit } of stacks) {
    const id = `${shaft.type.toLowerCase()}@${shaft.location.line}`;
    const stack = scene.solids.find((solid) => solid.id === `${id}:stack`);
    const cap = scene.solids.find((solid) => solid.id === `${id}:cap`);
    assert.ok(stack && cap, `${id} has no stack or cap`);
    assert.equal(stack.material, "brick");
    assert.ok(stack.top > exit, `${id}'s stack stops at ${stack.top}, under the roof at ${exit}`);
    assert.equal(cap.top, top);
    assert.equal(Boolean(scene.solids.find((solid) => solid.id === `${id}:pot`)), shaft.type === "CHIMNEY");
  }
  // Down through the storeys, the shaft stands in each one it passes.
  const chimney = stacks.find((stack) => stack.shaft.type === "CHIMNEY").shaft;
  const storeys = new Set(scene.solids.filter((solid) => solid.id.startsWith(`chimney@${chimney.location.line}`) && !/:(stack|cap|pot)$/.test(solid.id)).map((solid) => solid.storey));
  assert.equal(storeys.size, 3);
});
