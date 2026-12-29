import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core";
import { atticProfile, roofShapes, spiralGeometry, stairDrawing } from "@plandl/core/geometry";

function studio() {
  return {
    grid: { lines_x: [1900, 4100, 6000], lines_y: [7600, 9200, 11400] },
    "storey:Ground": {
      level: 0, "room:Studio": { x: [0, 3], y: [0, 1] },
      "door:outside-Studio": { between: ["outside", "Studio"], side: "bottom", width: 1000 },
      "stair:Steps": { x: [1, 2], y: [2, 3], up: "top", shape: "spiral", turn: "left", outside: true }
    },
    "storey:Attic": {
      level: 1, roof: { type: "gable", pitch: 38, knee_wall: 1100 },
      "room:Office": { x: [0, 3], y: [0, 1] },
      "terrace:Landing": { x: [1, 2], y: [1, 2] },
      "door:Office-Landing": { between: ["Office","Landing"], width: 900 }
    }
  };
}
function compile(plan) {
  return resolveSource(JSON.stringify({ version: "1.0", "plan:Studio": plan }, null, 2)).plan;
}

test("the landing joins the flight without a doorway or a strip of floor across it", () => {
  const plan = compile(studio());
  assert.deepEqual(plan.diagnostics.filter(d => d.severity !== "advice"), []);
  assert.equal(plan.totalArea, 88_500_000);
  assert.equal(plan.terraces[0].outline.bounds.maxY, 9200);
  assert.deepEqual(plan.connections.filter(c => c.rooms.includes("Steps")).map(c => c.rooms[1]), ["OUTSIDE", "Landing"]);
  assert.ok(plan.walls.filter(w => w.rooms.includes("Steps")).every(w => !w.thickness));
  const roofs = roofShapes(plan);
  assert.equal(roofs.length, 1);
  assert.equal(roofs[0].shape.base, plan.storeys[1].elevation + 1100);
  const { lines } = atticProfile(plan);
  assert.equal(lines.length, 2);
  for (const [a,b] of lines) assert.ok(Math.abs(a.x - b.x) < 0.001);
});

test("the same radial treads turn left or right in either drawing", () => {
  const p = studio();
  const [left] = compile(p).stairs;
  p["storey:Ground"]["stair:Steps"].turn = "right";
  const [right] = compile(p).stairs;
  const l = spiralGeometry(left, 50), r = spiralGeometry(right, 50);
  assert.equal(l.steps.length, left.stair.risers - 1);
  assert.deepEqual(stairDrawing(left, 50), l.drawing);
  l.drawing.path.forEach(({x, y}, i) => {
    assert.ok(Math.abs(x + r.drawing.path[i].x - 6000) < 0.001);
    assert.equal(y, r.drawing.path[i].y);
  });
});

test("reject an unsquare spiral, a contradictory shape and an attic on the wrong storey", () => {
  for (const change of [
    p => p.grid.lines_x[1] += 100,
    p => p["storey:Ground"]["stair:Steps"].winders = true,
    p => delete p["storey:Ground"]["stair:Steps"].turn,
    p => p["storey:Ground"].roof = { knee_wall: 900 },
    p => p["storey:Attic"].roof = { type: "flat", knee_wall: 900 },
    p => p["storey:Attic"].roof.knee_wall = 3200
  ]) {
    const p = studio();
    change(p);
    assert.ok(compile(p).diagnostics.some(d => d.severity === "error"), String(change));
  }
});

test("a gable window follows one slope or crosses the ridge, even below the usual head", () => {
  for (const [offset, width, sides] of [[1850, 2200, 5], [600, 800, 4]]) {
    const p = studio();
    p["storey:Attic"]["room:Office"].window = { wall: "bottom", offset, width };
    const plan = compile(p);
    const window = plan.openings.find(o => o.type === "WINDOW");
    const head = atticProfile(plan).windowHead(window, 900);
    assert.equal(head.length+2, sides);
    assert.ok(!plan.diagnostics.some(d => d.code === "ATTIC_HEADROOM"));
  }
});

test("an eave window needs room under the pitch", () => {
  const p = studio();
  p["storey:Attic"]["room:Office"].window = { wall: "left", offset: 1300, width: 1000 };
  assert.ok(compile(p).diagnostics.some(d => d.code === "ATTIC_HEADROOM"));
  delete p["storey:Attic"].roof.knee_wall;
  assert.equal(atticProfile(compile(p)), undefined);
  assert.ok(!compile(p).diagnostics.some(d => d.code === "ATTIC_HEADROOM"));
});
