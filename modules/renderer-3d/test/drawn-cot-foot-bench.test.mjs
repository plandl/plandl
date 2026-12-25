// How the drawings show what modules/core/test/cot-foot-bench.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FOOT_BENCH_HEIGHT, FURNITURE_HEIGHTS, parsePlan, resolvePlan } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A bedroom `w` x `h` mm between grid lines, with a door at the low end of its left wall and a window in its bottom one. */
const bedroom = (pieces, w = 4600, h = 4700) => ({
  version: "1.0",
  "plan:Home": {
    grid: { lines_x: [w], lines_y: [h] },
    "room:Main": { type: "bedroom", x: [0, 1], y: [0, 1], window: { wall: "bottom", offset: 1500, width: 1200 }, ...pieces },
    "door:outside-Main": { between: ["outside", "Main"], side: "left", width: 900, at: "start" }
  }
});
const resolve = (json) => {
  const parsed = parsePlan(typeof json === "string" ? json : JSON.stringify(json));
  return resolvePlan(parsed.document, parsed.diagnostics);
};

const bed = { wall: "top", offset: 1000, width: 1600, nightstands: "both", foot_bench: true };

test("both are drawn in 2D and stand in the 3D scene, solid to a walker", () => {
  const plan = resolve(bedroom({ bed, cot: { wall: "right", offset: 1500, width: 1250 } }));
  assert.deepEqual(plan.diagnostics, []);
  const svg = renderSvg(plan);
  assert.equal(svg, renderSvg(plan));
  assert.match(svg, /data-furniture="COT"/);
  const scene = buildScene(plan);
  const solids = scene.solids.filter(({ kind }) => kind === "furniture");
  const bench = solids.find(({ id }) => /:bench:/.test(id));
  assert.equal(bench.top - bench.bottom, FOOT_BENCH_HEIGHT);
  assert.ok(bench.parts.length > 0);
  assert.equal(solids.filter(({ id }) => /:nightstand:/.test(id)).length, 2);
  const cot = solids.find((solid) => solid.footprint.every(({ x }) => x > 3800) && solid.top - solid.bottom === FURNITURE_HEIGHTS.COT);
  assert.ok(cot.parts.length > 10);
  // The bench runs y 2250-2650 across the bed's foot, the cot x 3850-4550 along the right wall.
  const world = new WalkWorld(scene);
  assert.ok(world.blocked(1850, 2450, 0));
  assert.ok(world.blocked(4200, 2200, 0));
  assert.ok(!world.blocked(1850, 1900, 0));
  assert.ok(!world.blocked(3500, 2200, 0));
});
