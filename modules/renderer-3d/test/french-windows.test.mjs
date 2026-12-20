// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a French window's leaves in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan, WINDOW_HEAD } from "@plandl/core/internal";
import { buildScene, doorGroup, doorKey, opensForWalkers, WalkWorld } from "@plandl/3d";

function sceneOf(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return buildScene(plan);
}

/** One 4 x 3m room with a door out of its bottom wall and a tall window in its top wall, 1050-2250mm along. */
const room = (window) => sceneOf([
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  `WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm TALL=TRUE ${window}`,
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER"
].join("\n") + "\n");

const turn = (point, pivot, angle) => ({
  x: pivot.x + (point.x - pivot.x) * Math.cos(angle) - (point.y - pivot.y) * Math.sin(angle),
  y: pivot.y + (point.x - pivot.x) * Math.sin(angle) + (point.y - pivot.y) * Math.cos(angle)
});
const leavesOf = (scene) => scene.solids.filter((solid) => solid.id.startsWith("window@") && solid.id.includes(":leaf:"));

test("a French window's leaves are doors of their own, glazed, that turn a quarter turn about their hinges", () => {
  const scene = room("OPENING=INWARD");
  const leaves = leavesOf(scene);
  assert.equal(leaves.length, 2);
  for (const leaf of leaves) {
    assert.equal(leaf.kind, "door");
    assert.equal(leaf.material, "door");
    assert.ok(leaf.parts.some((part) => part.material === "pane"), "glass in the leaf");
    assert.ok(leaf.parts.some((part) => part.material === "metal"), "a handle");
    assert.ok(Math.abs(Math.abs(leaf.hinge.angle) - Math.PI / 2) < 1e-9);
    assert.ok(leaf.top <= WINDOW_HEAD && leaf.top > WINDOW_HEAD - 100);
    leaf.parts.forEach((part, index) => part.footprint.forEach((point, k) => {
      const turned = turn(point, leaf.hinge.pivot, leaf.hinge.angle);
      assert.ok(Math.hypot(turned.x - leaf.open[index].footprint[k].x, turned.y - leaf.open[index].footprint[k].y) < 0.01);
    }));
  }
  // Hung on the two jambs, meeting in the middle, they open into the room (down, to lower y).
  const xs = leaves.map((leaf) => leaf.hinge.pivot.x).sort((a, b) => a - b);
  assert.deepEqual(xs, [1100, 2200]);
  for (const leaf of leaves) {
    const open = leaf.open.flatMap((part) => part.footprint);
    assert.ok(Math.min(...open.map((point) => point.y)) < 3000 - 400, "swung into the room");
  }
  // A click on either leaf opens the pair; they are told apart by where they stand.
  assert.equal(doorGroup(leaves[0]), doorGroup(leaves[1]));
  assert.notEqual(doorKey(leaves[0]), doorKey(leaves[1]));
  assert.ok(leaves.every(opensForWalkers));
  // The fixed frame stays: two jambs, a head and a threshold, none across the way through.
  const frame = scene.solids.filter((solid) => solid.kind === "window");
  assert.equal(frame.length, 4);
  assert.ok(frame.every((solid) => solid.top - solid.bottom <= 60 || solid.footprint.every((point) => point.x <= 1100 || point.x >= 2200)));
});

test("one leaf hangs on its HINGE and opens outward", () => {
  const [leaf] = leavesOf(room("OPENING=OUTWARD LEAVES=1 HINGE=RIGHT"));
  // Seen from inside, the right of the top wall is the high-x end.
  assert.equal(leaf.hinge.pivot.x, 2200);
  assert.ok(Math.max(...leaf.open.flatMap((part) => part.footprint).map((point) => point.y)) > 3300 + 700, "swung outside");
});

test("shut, a French window stops you; open, you walk out through it", () => {
  const scene = room("OPENING=INWARD");
  const leaves = leavesOf(scene);
  const from = { x: 1650, y: 1500, z: 0, heading: Math.PI / 2, pitch: 0 };
  const open = new WalkWorld(scene);
  assert.ok(open.move(from, 0, 4000).y > 3600, "out through the open window");
  const shut = new WalkWorld(scene, (solid) => leaves.includes(solid));
  assert.ok(shut.move(from, 0, 4000).y < 3100, "stopped by the leaves");
  // A window with no OPENING is glass that stays shut.
  assert.equal(leavesOf(room("")).length, 0);
});
