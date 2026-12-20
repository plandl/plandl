// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a basement in the 3D model: its window wells,
// the ground dug away over it, and walking down there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan, SLAB_THICKNESS } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const source = readFileSync(new URL("../../../examples/basement.plandl.json", import.meta.url), "utf8");

function sceneOf(text) {
  const parsed = parseAny(text);
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
}

test("a basement is the first storey, below the ground, and the storey after it is at the ground", () => {
  const scene = sceneOf(source);
  assert.deepEqual(scene.storeys.map((storey) => [storey.name, storey.elevation, storey.basement ?? false]), [["Basement", -2700, true], ["Ground", 0, false]]);
  assert.equal(scene.groundStorey, 1);
  assert.equal(scene.ground, -SLAB_THICKNESS);
  assert.ok(scene.assumptions.some((entry) => entry.name === "BASEMENT_WINDOW_SILL"));
});

test("each basement window has a well: a concrete pit floored at its sill, walled up to a curb above the ground", () => {
  const scene = sceneOf(source);
  const pits = scene.solids.filter((solid) => /^well@\d+$/.test(solid.id));
  assert.equal(pits.length, 3);
  for (const pit of pits) {
    assert.equal(pit.storey, 0);
    assert.equal(pit.top, -2700 + 1100);
    const walls = scene.solids.filter((solid) => solid.id.startsWith(`${pit.id}:wall:`));
    assert.equal(walls.length, 3);
    for (const wall of walls) assert.ok(wall.top > scene.ground && wall.bottom < pit.top);
    // The window's glass starts at the well's floor.
    const glass = scene.solids.find((solid) => solid.id === pit.id.replace("well", "window"));
    assert.equal(glass.bottom, pit.top);
  }
  // The ground is dug away over the basement and over each well.
  assert.equal(scene.groundHoles.length, 4);
});

test("a plan without basements has no ground storey or holes in its model", () => {
  const scene = sceneOf("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[3m]\nROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]\nDOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm\n");
  assert.equal(scene.groundStorey, undefined);
  assert.equal(scene.groundHoles, undefined);
  assert.ok(!scene.assumptions.some((entry) => entry.name === "BASEMENT_WINDOW_SILL"));
});

test("walking starts on the ground storey, and the basement's floor is walked on below the ground", () => {
  const scene = sceneOf(source);
  const world = new WalkWorld(scene);
  assert.equal(world.start().z, 0);
  const down = world.start(0);
  assert.equal(down.z, -2700);
  // Down there, the floor is the basement's, not the ground far above it.
  assert.equal(world.floorAt(down.x, down.y, down.z), -2700);
  // Outside, the ground is walked on, but not over a well: there it is a drop, too deep to step down.
  const outside = world.entrance();
  assert.equal(outside.z, scene.ground);
  const pit = scene.solids.find((solid) => /^well@\d+$/.test(solid.id));
  const middle = { x: pit.footprint.reduce((s, p) => s + p.x, 0) / 4, y: pit.footprint.reduce((s, p) => s + p.y, 0) / 4 };
  assert.equal(world.floorAt(middle.x, middle.y, scene.ground), pit.top);
  assert.equal(world.standAt(middle.x, middle.y), undefined);
});

test("the stair is walked up from the basement's lobby to the entry above, and back down", () => {
  const world = new WalkWorld(sceneOf(source));
  // The stair: X=[1,2] Y=[1,2], 4.4-5.6m by 1.4-5.4m, up towards the bottom of the drawing.
  let walker = { x: 5000, y: 7000, z: -2700, heading: -Math.PI / 2, pitch: 0 };
  for (let step = 0; step < 150; step += 1) walker = world.move(walker, 0, -50);
  assert.equal(walker.z, 0);
  assert.ok(walker.y < 1400);
  for (let step = 0; step < 150; step += 1) walker = world.move(walker, 0, 50);
  assert.equal(walker.z, -2700);
});
