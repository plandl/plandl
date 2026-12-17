// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — columns in 3D, and walking up to one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { WalkWorld } from "../dist/walk.js";

function scene(...lines) {
  const parsed = parsePlan(["VERSION 1.0", "GRID LINES_X=[4m,8m] LINES_Y=[4m,8m]", ...lines].join("\n"));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((entry) => entry.severity === "error"), []);
  return buildScene(plan);
}
const columns = (model) => model.solids.filter((solid) => solid.id.startsWith("column:"));

test("a column stands from the floor to the walls' tops, and the lamp hangs beside it", () => {
  const model = scene("BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[0,2]", "COLUMN X=1 Y=1");
  const [column] = columns(model);
  assert.equal(column.kind, "post");
  assert.deepEqual([column.bottom, column.top], [0, model.solids.find((solid) => solid.kind === "wall").top]);
  const [lamp] = model.lamps;
  assert.ok(Math.max(Math.abs(lamp.x - 4000), Math.abs(lamp.y - 4000)) > 125);
});

test("only what stands clear of the walls is drawn", () => {
  // Flush in a bearing wall, or no thicker than the outer wall it stands in: nothing. Thicker than the outer wall: the pier in
  // the room, its outer face being the wall's.
  assert.equal(columns(scene("BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,2]", "ROOM NAME=B X=[1,2] Y=[0,2]", "COLUMN X=1 Y=1")).length, 0);
  const outer = (width) => columns(scene("BEARING Y=[1]", "ROOM NAME=A X=[0,2] Y=[0,2]", `COLUMN X=0 Y=1 WIDTH=${width}mm DEPTH=300mm`));
  assert.equal(outer(400).length, 0);
  const [pier, ...rest] = outer(550);
  assert.equal(rest.length, 0);
  const xs = pier.footprint.map((point) => point.x);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [50, 200]);
});

test("under a covered terrace's roof it stops at the roof", () => {
  const model = scene("BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=T X=[0,2] Y=[0,1]", "ROOF OVER=T TYPE=FLAT", "COLUMN X=1 Y=0");
  const roof = model.solids.find((solid) => solid.kind === "carport-roof");
  assert.equal(columns(model)[0].top, roof.bottom);
});

test("under a sloping roof a corner column stands flush with the terrace's edge and reaches the roof", () => {
  const model = scene("BEARING Y=[0]", "ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=T X=[0,2] Y=[0,1]", "ROOF OVER=T", "COLUMN X=0 Y=0 WIDTH=400mm", "COLUMN X=2 Y=0 WIDTH=400mm");
  const [left, right] = columns(model);
  const low = (solid, axis) => Math.min(...solid.footprint.map((point) => point[axis]));
  const high = (solid, axis) => Math.max(...solid.footprint.map((point) => point[axis]));
  assert.deepEqual([low(left, "x"), low(left, "y"), high(right, "x"), low(right, "y")], [-350, -275, 8350, -275]);
  // The lean-to falls towards the open side, 10 degrees: the posts of the same terrace without columns end at the same eaves.
  const posts = scene("ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=T X=[0,2] Y=[0,1]", "ROOF OVER=T", "BEARING Y=[0]").solids.filter((solid) => solid.kind === "post");
  assert.equal(left.top, right.top);
  assert.ok(posts.length > 0 && Math.abs(left.top - Math.min(...posts.map((post) => post.top))) < 30, `${left.top} ${posts.map((post) => post.top)}`);
});

test("walking stops at a column in Solid mode and passes it in Free", () => {
  const model = scene("BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[0,2]", "COLUMN X=1 Y=1 SHAPE=ROUND WIDTH=400mm");
  const walk = (walking) => {
    const world = new WalkWorld(model);
    world.walking = walking;
    let at = { x: 2000, y: 4000, z: 0 };
    for (let step = 0; step < 80; step += 1) at = world.move(at, 50, 0);
    return at.x;
  };
  assert.ok(walk("solid") < 3800);
  assert.ok(walk("free") > 5900);
});
