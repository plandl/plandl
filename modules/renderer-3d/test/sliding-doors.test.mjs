// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — double, sliding and pocket doors in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene, doorGroup, opensForWalkers, WalkWorld } from "@plandl/3d";

const sceneOf = (door) => {
  const parsed = parseLines(["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m,6m]", "ROOM NAME=Low X=[0,1] Y=[0,1]", "ROOM NAME=High X=[0,1] Y=[1,2]", `DOOR ${door}`].join("\n"));
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
};
const leavesOf = (scene) => scene.solids.filter((solid) => solid.kind === "door" && solid.material === "door");
const span = (points, axis) => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];

test("a sliding leaf moves along its wall by its slide, and leaves 40mm in the doorway to pull it shut by", () => {
  const scene = sceneOf("WALL=High_BOTTOM OFFSET=1m WIDTH=900mm TYPE=SLIDING SLIDE=END");
  const [leaf] = leavesOf(scene);
  assert.equal(leaf.id, "door@5");
  assert.equal(leaf.hinge, undefined);
  // Shut it covers the opening, x 1050-1950, 20mm off the wall's face at y 3050.
  assert.deepEqual(span(leaf.footprint, "x"), [1050, 1950]);
  assert.deepEqual(span(leaf.footprint, "y"), [3070, 3110]);
  assert.deepEqual(leaf.slide, { x: 810, y: 0 });
  leaf.parts.forEach((part, index) => part.footprint.forEach((point, k) => {
    assert.ok(Math.abs(point.x + leaf.slide.x - leaf.open[index].footprint[k].x) < 0.01 && Math.abs(point.y + leaf.slide.y - leaf.open[index].footprint[k].y) < 0.01);
  }));
  // The clear opening starts 50mm in, at the jamb.
  assert.equal(1950 - 50 - span(leaf.open[0].footprint, "x")[0], 40);
  const rail = scene.solids.find((solid) => solid.id === "door@5:rail");
  assert.deepEqual(span(rail.footprint, "x"), [1050, 2850], "the rail is twice the door's width");
  assert.ok(rail.bottom >= leaf.top);
});

test("a pocket leaf runs inside its wall, with no rail", () => {
  const scene = sceneOf("WALL=High_BOTTOM OFFSET=1m WIDTH=900mm TYPE=POCKET SLIDE=START");
  const [leaf] = leavesOf(scene);
  assert.deepEqual(span(leaf.footprint, "y"), [2980, 3020]);
  assert.equal(Math.round(leaf.slide.x), -810);
  assert.equal(scene.solids.some((solid) => solid.id.endsWith(":rail")), false);
});

test("a pair of leaves opens together, hinged or sliding, and stands open for walkers", () => {
  for (const fields of ["LEAVES=2", "TYPE=SLIDING LEAVES=2", "TYPE=POCKET LEAVES=2"]) {
    const leaves = leavesOf(sceneOf(`WALL=High_BOTTOM OFFSET=1.2m WIDTH=1.5m ${fields}`));
    assert.deepEqual(leaves.map((leaf) => leaf.id), ["door@5:leaf:0", "door@5:leaf:1"], fields);
    assert.deepEqual(leaves.map(doorGroup), ["door@5", "door@5"]);
    assert.ok(leaves.every((leaf) => leaf.open && leaf.grip && opensForWalkers(leaf)));
    if (fields === "LEAVES=2") assert.equal(leaves[0].hinge.angle, -leaves[1].hinge.angle);
    else assert.equal(Math.round(leaves[0].slide.x), -Math.round(leaves[1].slide.x));
  }
});

test("walking solid, a shut sliding or double door stops you and an open one does not", () => {
  for (const fields of ["LEAVES=2", "TYPE=SLIDING LEAVES=2", "TYPE=POCKET LEAVES=2"]) {
    const scene = sceneOf(`WALL=High_BOTTOM OFFSET=1.2m WIDTH=1.5m ${fields}`);
    const through = (shut) => {
      const world = new WalkWorld(scene, shut);
      let at = { x: 2000, y: 2000, z: 0 };
      for (let step = 0; step < 40; step += 1) at = { ...at, ...world.move(at, 0, 50) };
      return at.y;
    };
    assert.ok(through(() => false) > 3500, `${fields}: open`);
    assert.ok(through(() => true) < 3000, `${fields}: shut`);
  }
});
