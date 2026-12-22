// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — furniture turned by "rotate", in the 3D
// model, underfoot, and in the 2D drawing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildScene, WalkWorld } from "@plandl/3d";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (rotate, furniture = {}) => resolveSource(JSON.stringify({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [6000], lines_y: [5000] },
    "room:Living": { x: [0, 1], y: [0, 1], armchair: { wall: "left", offset: 2000, padding: 1000, width: 850, rotate }, ...furniture },
    "door:Entry": { wall: "Living.right", offset: 300, width: 900 }
  }
})).plan;
const solid = (scene) => scene.solids.find((entry) => entry.id.startsWith("furniture"));
const middle = { x: 50 + 1000 + 425, y: 50 + 2000 + 425 };

test("every part of a turned piece is the square one's, turned about its middle", () => {
  const square = solid(buildScene(plan(0)));
  const turned = solid(buildScene(plan(45)));
  assert.equal(turned.parts.length, square.parts.length);
  const turn = ({ x, y }) => {
    const [dx, dy] = [x - middle.x, y - middle.y];
    return { x: middle.x + (dx + dy) * Math.SQRT1_2, y: middle.y + (dy - dx) * Math.SQRT1_2 };
  };
  for (const [at, part] of square.parts.entries()) {
    const other = turned.parts[at];
    assert.deepEqual([other.material, other.bottom, other.top], [part.material, part.bottom, part.top]);
    for (const [corner, point] of part.footprint.entries()) {
      const expected = turn(point);
      assert.ok(Math.hypot(other.footprint[corner].x - expected.x, other.footprint[corner].y - expected.y) < 0.2);
    }
  }
});

test("walking goes round the turned piece, not the box round it", () => {
  const world = (rotate) => new WalkWorld(buildScene(plan(rotate)));
  const [square, turned] = [world(0), world(45)];
  const floor = 0;
  // Near a corner of the square armchair, clear once it is turned; past the middle of a side, the other way round.
  const corner = { x: middle.x + 420, y: middle.y + 420 };
  const side = { x: middle.x + 590, y: middle.y };
  assert.ok(square.blocked(corner.x, corner.y, floor) && turned.blocked(side.x, side.y, floor));
  assert.ok(turned.blocked(middle.x, middle.y, floor));
  const far = { x: middle.x + 450, y: middle.y + 450 };
  assert.ok(square.blocked(far.x, far.y, floor) && !turned.blocked(far.x, far.y, floor));
});

test("the 2D symbol is drawn in the turned frame, the same symbol as square", () => {
  const symbol = (rotate) => /<g data-furniture="ARMCHAIR" transform="matrix\(([^)]*)\)">(.*?)<\/g>/.exec(renderSvg(plan(rotate)));
  const [square, turned] = [symbol(0), symbol(45)];
  assert.equal(turned[2], square[2]);
  const [a, b, c, d] = turned[1].split(" ").map(Number);
  // Along its wall on the left was up the sheet; clockwise by 45 that is up and to the right, and its front down and right.
  for (const [value, expected] of [[a, 1], [b, -1], [c, 1], [d, 1]]) assert.equal(Math.sign(value), expected);
  assert.ok(Math.abs(Math.abs(a) - Math.abs(b)) < 1e-3 * Math.abs(a));
});

test("a turned bed takes its foot bench with it, and a cot turns, in the model and the drawing", () => {
  const made = (rotate) => resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [7000], lines_y: [6000] },
      "room:Bed": {
        type: "bedroom", x: [0, 1], y: [0, 1],
        bed: { wall: "top", offset: 1500, padding: 900, width: 1600, foot_bench: true, rotate },
        cot: { wall: "bottom", offset: 5000, padding: 500, width: 1250, rotate }
      },
      "door:Entry": { wall: "Bed.right", offset: 300, width: 900 }
    }
  })).plan;
  const [square, turned] = [made(0), made(30)];
  for (const [at, item] of square.furniture.entries()) {
    const about = { x: (item.footprint[0].x + item.footprint[2].x) / 2, y: (item.footprint[0].y + item.footprint[2].y) / 2 };
    // The piece's own solid, and the bench's beside the bed's.
    const parts = (made) => {
      const solids = buildScene(made).solids.filter((entry) => entry.id.startsWith("furniture"));
      return (at === 0 ? solids.slice(0, -1) : solids.slice(-1)).flatMap((entry) => entry.parts);
    };
    const [before, after] = [parts(square), parts(turned)];
    assert.equal(after.length, before.length);
    const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    for (const [index, part] of before.entries()) for (const [corner, { x, y }] of part.footprint.entries()) {
      const expected = { x: about.x + (x - about.x) * cos + (y - about.y) * sin, y: about.y - (x - about.x) * sin + (y - about.y) * cos };
      const other = after[index].footprint[corner];
      assert.ok(Math.hypot(other.x - expected.x, other.y - expected.y) < 0.2, `${item.type} part ${index}`);
    }
  }
  assert.notEqual(renderSvg(square), renderSvg(turned));
});
