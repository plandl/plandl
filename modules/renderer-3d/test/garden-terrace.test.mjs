// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a planted courtyard in 3D: grass to walk on, plants
// that grow from it, snow that falls into it, and a start outside at the real front door.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource, TREE_FORMS } from "@plandl/core/internal";
import { buildScene, coverGrid, underCover, WalkWorld } from "@plandl/3d";

const EXAMPLE = JSON.parse(readFileSync("examples/courtyard-house.plandl.json", "utf8"));
const sceneOf = (json) => buildScene(resolveSource(JSON.stringify(json)).plan);
const scene = sceneOf(EXAMPLE);
/** The house on a plot, its lower left outer corner at (3000, 4000). */
const onPlot = (building = {}) => sceneOf({
  version: "1.0",
  "plot:Land": {
    points: [[0, 0], [24000, 0], [24000, 24000], [0, 24000]],
    "fence:1": { edge: 1, beyond: "road" },
    "gate:Front": { edge: 1 },
    "building:House": { plan: "House", at: [3000, 4000], ...building },
    "path:Walk": { from: "Front", to: "House" }
  },
  "plan:House": EXAMPLE["plan:House"]
});
const covers = (model) => coverGrid(model.solids.filter(({ kind }) => ["roof", "carport-roof", "slab"].includes(kind)), model.bounds);

test("a garden terrace's ground is lawn at the paving's height, green to its edges", () => {
  const slabs = scene.solids.filter((solid) => solid.kind === "slab");
  const lawn = slabs.filter((solid) => solid.material === "lawn"), paving = slabs.filter((solid) => solid.material === "terrace");
  assert.ok(lawn.length > 0 && paving.length > 0);
  assert.ok(lawn.every((solid) => solid.top === paving[0].top && solid.sides === undefined));
});

test("the plants grow from the courtyard's ground at their kinds' heights", () => {
  const crown = scene.solids.find((solid) => solid.id.startsWith("furniture@") && solid.top === TREE_FORMS.FRUIT.height);
  assert.ok(crown, "a fruit tree, its height above the ground");
  assert.equal(scene.solids.find((solid) => solid.id === `${crown.id}:trunk`).bottom, 0);
});

test("you walk into the courtyard, but start outside at the front door", () => {
  const world = new WalkWorld(scene);
  assert.equal(world.standAt(7500, 5900, 0), 0);
  assert.equal(world.standAt(6600, 7600, 0), 0);
  assert.deepEqual(scene.entrances.map(({ x, y }) => [x, y]), [[4200, 0]]);
  // From the grass onto the paving.
  const spot = { storey: 0, x: 7500, y: 5900, z: 0, heading: Math.PI / 2 };
  assert.ok(world.move(spot, 0, 2000).y > 6800);
});

test("snow falls into the courtyard and not into the rooms round it", () => {
  const grid = covers(scene);
  assert.equal(underCover(grid, 7.1, 5.9, 0), false);
  assert.equal(underCover(grid, 7.1, 7.6, 0), false);
  assert.equal(underCover(grid, 2, 7, 0), true);
  assert.equal(underCover(grid, 9, 11, 0), true);
});

test("on a plot the courtyard keeps its grass, its open sky and its plants, turned or not", () => {
  for (const building of [{}, { rotate: 90 }, { rotate: 180, mirror: true }]) {
    const model = onPlot(building);
    const lawn = model.solids.filter((solid) => solid.id.startsWith("House/slab:") && solid.material === "lawn");
    assert.ok(lawn.length > 0);
    const points = lawn.flatMap((solid) => solid.footprint);
    const middle = { x: (Math.min(...points.map((p) => p.x)) + Math.max(...points.map((p) => p.x))) / 2, y: (Math.min(...points.map((p) => p.y)) + Math.max(...points.map((p) => p.y))) / 2 };
    assert.equal(underCover(covers(model), middle.x / 1000, middle.y / 1000, 0), false, JSON.stringify(building));
    assert.ok(model.solids.some((solid) => solid.id.startsWith("House/furniture@") && solid.top === TREE_FORMS.FRUIT.height));
  }
});
