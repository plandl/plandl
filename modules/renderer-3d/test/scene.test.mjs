// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the 3D model built from a resolved plan.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePlan } from "@plandl/parser";
import { DOOR_HEAD, FURNITURE_HEIGHTS, resolvePlan, SLAB_THICKNESS, WINDOW_HEAD, WINDOW_SILL } from "@plandl/core";
import { area, buildScene } from "@plandl/renderer-3d";

function load(source) {
  const parsed = parsePlan(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, []);
  return plan;
}

// One 4 x 3m room: a window in its top wall, a door in its bottom wall, a table.
const ROOM = [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm",
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER",
  "TABLE WALL=Room_LEFT OFFSET=800mm PADDING=900mm WIDTH=1400mm"
].join("\n") + "\n";

const xRange = (solid) => [Math.min(...solid.footprint.map((p) => p.x)), Math.max(...solid.footprint.map((p) => p.x))];
const yRange = (solid) => [Math.min(...solid.footprint.map((p) => p.y)), Math.max(...solid.footprint.map((p) => p.y))];
const overlaps = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-6;

test("one storey: walls from the floor to the slab above, a floor slab and a roof", () => {
  const scene = buildScene(load(ROOM));
  assert.deepEqual(scene.storeys, [{ elevation: 0, height: 3000 }]);
  const walls = scene.solids.filter((solid) => solid.kind === "wall");
  assert.ok(walls.length > 0);
  for (const wall of walls) {
    assert.equal(wall.bottom === 0 || wall.bottom === WINDOW_HEAD || wall.bottom === DOOR_HEAD, true, wall.id);
    assert.ok(wall.top === 3000 - SLAB_THICKNESS || wall.top === WINDOW_SILL, wall.id);
  }
  const floor = scene.solids.filter((solid) => solid.kind === "slab" && solid.material === "floor");
  assert.equal(floor.length, 1);
  assert.deepEqual([floor[0].bottom, floor[0].top], [-SLAB_THICKNESS, 0]);
  assert.deepEqual([xRange(floor[0]), yRange(floor[0])], [[0, 4000], [0, 3000]]);
  const roof = scene.solids.filter((solid) => solid.kind === "roof" && solid.material === "roof" && solid.top === 3000);
  assert.ok(roof.length > 0);
  assert.ok(roof.every((solid) => solid.ceiling === true && solid.storey === 0));
  assert.equal(scene.ground, -SLAB_THICKNESS);
});

test("a window is cut through its wall between sill and head, with glass in it", () => {
  const plan = load(ROOM);
  const scene = buildScene(plan);
  const window = plan.openings.find((opening) => opening.type === "WINDOW");
  const span = [Math.min(window.start.x, window.end.x), Math.max(window.start.x, window.end.x)];
  // OFFSET runs along the inner face, which is the outer wall's inner part (half INNER_THICKNESS) in from the grid line.
  assert.deepEqual(span, [1000 + window.faces.inside, 2200 + window.faces.inside]);
  const glass = scene.solids.find((solid) => solid.kind === "window");
  assert.deepEqual([glass.bottom, glass.top], [WINDOW_SILL, WINDOW_HEAD]);
  assert.deepEqual(xRange(glass), span);
  // Nothing of the wall is left in front of the glass.
  const inTopWall = (solid) => solid.kind === "wall" && overlaps(yRange(solid), [2999, 3001]);
  const blocking = scene.solids.filter((solid) => inTopWall(solid) && overlaps(xRange(solid), span) && solid.top > WINDOW_SILL && solid.bottom < WINDOW_HEAD);
  assert.deepEqual(blocking.map((solid) => solid.id), []);
  // Below the sill and above the head the wall goes on.
  const sill = scene.solids.find((solid) => inTopWall(solid) && solid.id.endsWith(":sill"));
  assert.deepEqual([xRange(sill), sill.bottom, sill.top], [span, 0, WINDOW_SILL]);
  assert.ok(scene.solids.some((solid) => inTopWall(solid) && solid.bottom === WINDOW_HEAD && overlaps(xRange(solid), span)));
});

test("a door is cut from the floor to its head and shown closed between its jambs", () => {
  const plan = load(ROOM);
  const scene = buildScene(plan);
  const door = plan.openings.find((opening) => opening.type === "DOOR");
  const span = [Math.min(door.start.x, door.end.x), Math.max(door.start.x, door.end.x)];
  const leaf = scene.solids.find((solid) => solid.kind === "door" && solid.material === "door");
  assert.equal(leaf.bottom, 0);
  assert.ok(leaf.top < DOOR_HEAD);
  assert.deepEqual(xRange(leaf), [span[0] + 50, span[1] - 50]);
  const jambs = scene.solids.filter((solid) => solid.kind === "door" && solid.material === "frame");
  assert.equal(jambs.length, 2);
  const head = scene.solids.find((solid) => solid.kind === "wall" && solid.bottom === DOOR_HEAD);
  assert.deepEqual(xRange(head), span);
  assert.ok(!scene.solids.some((solid) => solid.kind === "wall" && solid.bottom === 0 && overlaps(yRange(solid), [-1, 1]) && overlaps(xRange(solid), span)));
});

test("furniture is a block at its standard height", () => {
  const plan = load(ROOM);
  const table = buildScene(plan).solids.find((solid) => solid.kind === "furniture");
  assert.equal(table.id, "furniture@6");
  assert.deepEqual([table.bottom, table.top], [0, FURNITURE_HEIGHTS.TABLE]);
  assert.equal(area(table.footprint), 1400 * 900);
});

test("two storeys: stacked at their elevations, the stair climbs one riser a step, the stairwell has no floor", () => {
  const plan = load(readFileSync("examples/two-storey.plandl", "utf8"));
  const scene = buildScene(plan);
  assert.deepEqual(scene.storeys.map((storey) => [storey.name, storey.elevation, storey.height]), [["Ground", 0, 3200], ["Upper", 3200, 2800]]);
  const upperWalls = scene.solids.filter((solid) => solid.kind === "wall" && solid.storey === 1);
  assert.ok(upperWalls.every((wall) => wall.bottom >= 3200 && wall.top <= 6000 - SLAB_THICKNESS));
  const stair = plan.stairs.find((space) => space.stair.part === "BOTTOM");
  const steps = scene.solids.filter((solid) => solid.kind === "stair");
  // A U stair with a flat landing: every riser but the last (the step onto the upper floor) is a step here.
  assert.equal(steps.length, stair.stair.risers - 1);
  const riser = stair.stair.rise / stair.stair.risers;
  steps.forEach((step, index) => assert.ok(Math.abs(step.top - riser * (index + 1)) < 1e-6, step.id));
  assert.ok(Math.abs(steps.at(-1).top + riser - 3200) < 1e-6);
  // No floor over the stair on the upper storey.
  const { minX, maxX, minY, maxY } = stair.bounds;
  const upperFloor = scene.solids.filter((solid) => solid.kind === "slab" && solid.storey === 1 && solid.material === "floor");
  assert.ok(upperFloor.length > 0);
  for (const slab of upperFloor) {
    assert.ok(!(overlaps(xRange(slab), [minX, maxX]) && overlaps(yRange(slab), [minY, maxY])), slab.id);
  }
  // The ground floor's porch is a terrace: paved, no roof over it.
  assert.ok(scene.solids.some((solid) => solid.material === "terrace" && solid.top === 0));
});

test("every example builds: closed, non-empty solids with unique names", () => {
  for (const file of readdirSync("examples").filter((name) => name.endsWith(".plandl"))) {
    const scene = buildScene(load(readFileSync(`examples/${file}`, "utf8")));
    const ids = new Set();
    for (const solid of scene.solids) {
      assert.ok(solid.top > solid.bottom, `${file} ${solid.id}`);
      assert.ok(solid.footprint.length >= 3 && area(solid.footprint) > 0, `${file} ${solid.id}`);
      assert.ok(!ids.has(solid.id), `${file} ${solid.id} twice`);
      ids.add(solid.id);
    }
  }
});

test("the same plan gives the same model", () => {
  const plan = load(readFileSync("examples/reference-house.plandl", "utf8"));
  assert.equal(JSON.stringify(buildScene(plan)), JSON.stringify(buildScene(plan)));
});
