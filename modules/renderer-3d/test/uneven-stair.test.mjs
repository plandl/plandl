// node --test modules/renderer-3d/test/uneven-stair.test.mjs (after npm run build) — a U stair with a short first flight in 3D.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";

const source = readFileSync(new URL("../../../examples/uneven-stair.plandl.json", import.meta.url), "utf8");
const { plan } = resolveSource(source);
const scene = buildScene(plan);
const boundsOf = ({ footprint }) => ({ minX: Math.min(...footprint.map(({ x }) => x)), maxX: Math.max(...footprint.map(({ x }) => x)), minY: Math.min(...footprint.map(({ y }) => y)), maxY: Math.max(...footprint.map(({ y }) => y)) });

test("the short flight's steps start where the floor in front of it ends, and the long flight's at the hall", () => {
  const steps = scene.solids.filter(({ kind }) => kind === "stair").map((step) => ({ ...boundsOf(step), top: step.top }));
  const right = steps.filter(({ minX }) => minX > 1100);
  const left = steps.filter(({ maxX }) => maxX < 1200);
  assert.ok(Math.min(...right.map(({ minY }) => minY)) > 3100, "nothing in front of the short flight");
  assert.ok(Math.min(...left.map(({ minY }) => minY)) < 1700);
  const tops = [...new Set(steps.map(({ top }) => Math.round(top)))].sort((a, b) => a - b);
  assert.equal(tops.length, 15);
  tops.reduce((below, top) => {
    assert.ok(top - below > 150 && top - below < 200, `${below} to ${top}`);
    return top;
  }, 0);
});

test("upstairs a floor lies over the one in front of the short flight", () => {
  const [floor, ...more] = scene.solids.filter(({ id }) => id.startsWith("stair:Stair:floor"));
  assert.deepEqual(more, []);
  const { minX, maxX, minY, maxY } = boundsOf(floor);
  assert.equal(floor.top, 2800);
  assert.ok(minX > 1000 && maxX > 2200 && minY < 1700 && maxY > 3100, JSON.stringify({ minX, maxX, minY, maxY }));
});

test("you walk from the hall across the floor to the foot, up, and round to the landing", () => {
  const world = new WalkWorld(scene);
  world.walking = "solid";
  let walker = world.move({ x: 1700, y: 900, z: 0, heading: 0, pitch: 0 }, 0, 1500);
  assert.equal(walker.z, 0);
  walker = world.move(walker, 0, 2400);
  assert.ok(walker.z > 700 && walker.z < 1000, `on the landing, ${walker.z} up at ${walker.y}`);
  walker = world.move(walker, -1150, 0);
  walker = world.move(walker, 0, -4000);
  assert.equal(walker.z, 2800);
  // And across the upper floor in front of the short flight.
  walker = world.move(walker, 1150, 0);
  walker = world.move(walker, 0, 1500);
  assert.equal(walker.z, 2800, `at ${walker.x}, ${walker.y}`);
  assert.ok(walker.y > 2000);
});

test("a room under a short last flight has the upper floor as its ceiling in front of it, and full walls there", () => {
  const under = { version: "1.0", "plan:House": {
    grid: { lines_x: [1150, 2300, 6000], lines_y: [1600, 5400] },
    "storey:Ground": {
      height: 2800, "room:Hall": { x: [0, 3], y: [0, 1] }, "room:Side": { x: [2, 3], y: [1, 2] },
      "stair:Stair": { x: [0, 2], y: [1, 2], up: "top", shape: "u", turn: "right", last: 1100 }, "room:Store": { type: "storage", x: [1, 2], y: [1, 2] },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, at: "start" }, "door:Hall-Store": { between: ["Hall", "Store"], width: 750 }
    },
    "storey:Upper": { height: 2700, "room:Landing": { x: [0, 3], y: [0, 1] }, "room:Up": { x: [2, 3], y: [1, 2] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 2200 } }
  } };
  const { plan: resolved } = resolveSource(JSON.stringify(under));
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  const { solids } = buildScene(resolved);
  const over = (kind) => solids.filter((solid) => solid.kind === kind).filter((solid) => {
    const { minX, maxX, minY, maxY } = boundsOf(solid);
    return minX < 1700 && maxX > 1700 && minY < 2400 && maxY > 2400;
  });
  assert.deepEqual(over("stair"), [], "no step hangs over the free floor");
  assert.ok(over("slab").some(({ top }) => top === 2800), "the upper floor does");
  // The wall to the first flight, beside that floor.
  const beside = solids.filter((solid) => solid.kind === "wall" && boundsOf(solid).minX > 1050 && boundsOf(solid).maxX < 1250 && boundsOf(solid).minY < 2400 && boundsOf(solid).maxY > 2400 && solid.bottom === 0);
  assert.ok(beside.length > 0 && beside.every(({ top }) => top >= 2500), JSON.stringify(beside.map(({ top }) => top)));
});
