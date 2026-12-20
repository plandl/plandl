// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — columns in 3D, and walking up to one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { WalkWorld } from "../dist/walk.js";

function scene(...lines) {
  const parsed = parseLines(["VERSION 1.0", "GRID LINES_X=[4m,8m] LINES_Y=[4m,8m]", ...lines].join("\n"));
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

const heads = (model) => model.solids.filter((solid) => solid.id.startsWith("column-head:"));
const corners = (positions) => Array.from({ length: positions.length / 3 }, (_, k) => positions.slice(3 * k, 3 * k + 3));
const planArea = (positions) => Array.from({ length: positions.length / 9 }, (_, k) => positions.slice(9 * k, 9 * k + 9))
  .reduce((sum, [ax, ay, , bx, by, , cx, cy]) => sum + ((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2, 0);
/** The height of a roof solid's underside over a point. */
const underside = (roof, x, y) => {
  const p = roof.surfaces.find((surface) => surface.material === "soffit").positions;
  for (let k = 0; k < p.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(k, k + 9);
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(det) < 1) continue;
    const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det;
    const v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det;
    if (Math.min(u, v, 1 - u - v) > -1e-3) return az + u * (bz - az) + v * (cz - az);
  }
  return undefined;
};

test("under a sloping roof a column's head is cut to the slope: no gap is left over any of it", () => {
  for (const roof of ["TYPE=SHED", "TYPE=GABLE PITCH=25", "TYPE=HIP"]) for (const shape of ["WIDTH=400mm", "WIDTH=400mm SHAPE=ROUND"]) {
    const model = scene("BEARING Y=[0]", "ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=T X=[0,2] Y=[0,1]", `ROOF OVER=T ${roof}`, ...[0, 1, 2].map((x) => `COLUMN X=${x} Y=0 ${shape}`));
    const over = model.solids.find((solid) => solid.id === "terrace-roof:T:roof:0");
    const found = heads(model);
    assert.equal(found.length, 3, `${roof} ${shape}`);
    found.forEach((head, index) => {
      const block = columns(model)[index];
      assert.equal(head.bottom, block.top);
      const [sides, top] = head.surfaces;
      // The cut face covers the whole column, facing up, and every corner of it is on the roof's underside.
      assert.ok(Math.abs(planArea(top.positions) - Math.abs(block.footprint.reduce((sum, p, k) => { const q = block.footprint[(k + 1) % block.footprint.length]; return sum + (p.x * q.y - q.x * p.y) / 2; }, 0))) < 200, `${roof} ${shape}`);
      for (const [x, y, z] of corners(top.positions)) assert.ok(Math.abs(underside(over, x, y) - z) < 1, `${roof} ${shape} ${x} ${y} ${z} ${underside(over, x, y)}`);
      assert.ok(corners(sides.positions).every(([, , z]) => z >= head.bottom - 0.1 && z <= head.top + 0.1));
    });
  }
});

test("under a flat roof, and under the house's own, a column needs no head", () => {
  const terrace = ["BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=T X=[0,2] Y=[0,1]", "COLUMN X=1 Y=0"];
  for (const roof of [["ROOF OVER=T TYPE=FLAT"], ["ROOF COVERS=[T]"], []]) {
    assert.equal(columns(scene(...terrace, ...roof)).length, 1);
    assert.equal(heads(scene(...terrace, ...roof)).length, 0, roof[0]);
  }
});

test("between two roofs a column's head reaches the lower one and stands through neither", () => {
  for (const overhang of ["", " OVERHANG=300mm"]) {
    const model = scene("BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[1,2]", "TERRACE NAME=W X=[0,1] Y=[0,1]", "TERRACE NAME=E X=[1,2] Y=[0,1]", `ROOF OVER=W TYPE=SHED${overhang}`, `ROOF OVER=E TYPE=GABLE${overhang}`, "COLUMN X=1 Y=0 WIDTH=400mm");
    const roofs = model.solids.filter((solid) => /^terrace-roof:.*:roof:/.test(solid.id));
    assert.equal(roofs.length, 2);
    assert.equal(columns(model).length, 1);
    const triangles = heads(model).flatMap((head) => { const at = corners(head.surfaces[1].positions); return Array.from({ length: at.length / 3 }, (_, k) => at.slice(3 * k, 3 * k + 3)); });
    // All 400 x 400mm of it.
    assert.ok(Math.abs(heads(model).reduce((sum, head) => sum + planArea(head.surfaces[1].positions), 0) - 160000) < 200, overhang);
    for (const triangle of triangles) {
      const [x, y, z] = [0, 1, 2].map((axis) => triangle.reduce((sum, point) => sum + point[axis], 0) / 3);
      const over = Math.min(...roofs.map((roof) => underside(roof, x, y) ?? Infinity));
      assert.ok(Math.abs(over - z) < 1, `${overhang} ${x} ${y} ${z} ${over}`);
    }
  }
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
