// node --test modules/renderer-3d/test/stacked-stairs.test.mjs (after npm run build) — a stair over a stair, and a terrace over its first steps, in the 3D model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";

const sceneOf = (json) => {
  const { plan } = resolveSource(typeof json === "string" ? json : JSON.stringify(json));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error").map(({ message }) => message), []);
  return buildScene(plan);
};
const middle = ({ footprint }) => ({ x: footprint.reduce((sum, { x }) => sum + x, 0) / footprint.length, y: footprint.reduce((sum, { y }) => sum + y, 0) / footprint.length });
const holds = ({ footprint }, { x, y }) => {
  const turns = footprint.map((p, k) => {
    const q = footprint[(k + 1) % footprint.length];
    return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
  });
  return turns.every((turn) => turn > 0) || turns.every((turn) => turn < 0);
};
const stepsOf = (scene, storey) => scene.solids.filter((solid) => solid.kind === "stair" && solid.storey === storey).sort((a, b) => a.top - b.top);
const tower = (stair, grid = [2300, 3500]) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [grid[0], 6000], lines_y: [1500, 1500 + grid[1]] },
    ...Object.fromEntries(["Ground", "First", "Second"].map((name, level) => [`storey:${name}`, {
      height: 3000,
      [`room:Hall${level}`]: { type: "circulation", x: [0, 2], y: [0, 1] },
      [`room:Room${level}`]: { x: [1, 2], y: [1, 2] },
      ...(level < 2 ? { [`stair:S${level}`]: { x: [0, 1], y: [1, 2], ...stair }, [`opening:foot${level}`]: { between: [`Hall${level}`, `S${level}`], width: 900, at: "end" } } : {}),
      ...(level > 0 ? { [`opening:head${level}`]: { between: [`Hall${level}`, `S${level - 1}`], width: 900, at: "start" } } : {})
    }]))
  }
});
const walked = (scene, walking) => {
  const world = new WalkWorld(scene);
  world.walking = walking;
  for (const storey of [0, 1]) {
    const steps = stepsOf(scene, storey);
    let walker = { ...middle(steps[0]), z: steps[0].top, heading: 0, pitch: 0 };
    for (const step of [...steps.slice(1), ...steps.slice(0, -1).reverse()]) {
      const to = middle(step);
      walker = world.move(walker, to.x - walker.x, to.y - walker.y);
      assert.ok(Math.abs(walker.z - step.top) < 1, `${step.id}: at ${walker.z}, not ${step.top}`);
    }
  }
};
const U = { up: "top", shape: "u", turn: "left" };

for (const [name, json] of [["U", tower(U)], ["U with winders", tower({ ...U, winders: true })], ["townhouse", readFileSync(new URL("../../../examples/townhouse.plandl.json", import.meta.url), "utf8")]]) {
  test(`${name}: up and down both flights, with 2 m over every step of the lower one`, () => {
    const scene = sceneOf(json);
    for (const walking of ["solid", "free"]) walked(scene, walking);
    const upper = stepsOf(scene, 1);
    for (const step of stepsOf(scene, 0)) {
      const at = middle(step);
      const over = upper.filter((other) => holds(other, at));
      assert.ok(over.length > 0 && over.every(({ bottom }) => bottom - step.top >= 1990), `${step.id} ${over.map(({ bottom }) => bottom - step.top)}`);
    }
  });
}

test("the well is open through the storeys, and closed by no floor", () => {
  const scene = sceneOf(tower(U));
  const floors = scene.solids.filter(({ kind, storey, ceiling }) => kind === "slab" && storey > 0 && !ceiling);
  for (const storey of [0, 1]) for (const step of stepsOf(scene, storey)) assert.deepEqual(floors.filter((slab) => slab.storey === storey + 1 && holds(slab, middle(step))).map(({ id }) => id), []);
});

test("a terrace's floor and the house's wall go on over the upper stair's first steps", () => {
  const scene = sceneOf(readFileSync(new URL("../../../examples/townhouse.plandl.json", import.meta.url), "utf8"));
  const over = scene.solids.filter((solid) => holds(solid, { x: 500, y: 2500 }) && solid.storey === 2 && solid.kind === "slab");
  assert.deepEqual(over.map(({ material, top }) => [material, top]), [["terrace", 6000]]);
  // The wall at its edge stands on that storey, over the stair.
  assert.ok(scene.solids.some((solid) => solid.id.startsWith("wall:Second") && holds(solid, { x: 500, y: 3000 })));
});
