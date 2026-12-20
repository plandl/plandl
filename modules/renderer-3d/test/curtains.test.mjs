// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — WINDOW CURTAINS=TRUE in 3D and in the drawing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { CURTAIN_DEPTH, CURTAIN_STACK, openingHeights, resolvePlan, SLAB_THICKNESS, WINDOW_HEAD } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { BODY_RADIUS, buildScene, WalkWorld } from "@plandl/3d";

function load(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
}

/** One 4 x 3m room with a door out of its bottom wall and a window in its top wall. */
const room = (window, { offset = "1000mm", height } = {}) => [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  ...(height ? [`STOREY NAME=Ground HEIGHT=${height}`] : []),
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  `WINDOW WALL=Room_TOP OFFSET=${offset} WIDTH=1200mm ${window}`,
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER"
].join("\n") + "\n";

const curtains = (scene) => scene.solids.filter((solid) => solid.kind === "curtain");
const xs = (points) => points.map((point) => point.x);
const ys = (points) => points.map((point) => point.y);
const span = (values) => [Math.min(...values), Math.max(...values)];

test("a window with curtains gets a rod and a stack of fabric at each side; one without gets none", () => {
  assert.deepEqual(curtains(buildScene(load(room("")))), []);
  const plan = load(room("CURTAINS=TRUE"));
  const scene = buildScene(plan);
  const found = curtains(scene);
  assert.deepEqual(found.map((solid) => solid.id).sort(), ["curtains@4:end", "curtains@4:rod", "curtains@4:start"]);
  // Every piece keeps to the floor the plan gives the curtains, CURTAIN_DEPTH out from the inside face.
  const [window] = plan.openings.filter((opening) => opening.type === "WINDOW");
  const [minX, maxX] = span(xs(window.curtains));
  const [minY, maxY] = span(ys(window.curtains));
  assert.equal(maxY - minY, CURTAIN_DEPTH);
  for (const solid of found) {
    for (const point of solid.footprint) assert.ok(point.x >= minX - 0.01 && point.x <= maxX + 0.01 && point.y >= minY - 0.01 && point.y <= maxY + 0.01, `${solid.id} at ${point.x},${point.y}`);
    for (const part of solid.parts) {
      const [px0, px1] = span(xs(part.footprint));
      const [py0, py1] = span(ys(part.footprint));
      const [sx0, sx1] = span(xs(solid.footprint));
      const [sy0, sy1] = span(ys(solid.footprint));
      assert.ok(px0 >= sx0 - 0.01 && px1 <= sx1 + 0.01 && py0 >= sy0 - 0.01 && py1 <= sy1 + 0.01, `${solid.id} part out of its footprint`);
      assert.ok(part.bottom >= solid.bottom - 0.01 && part.top <= solid.top + 0.01, `${solid.id} part out of its heights`);
    }
  }
  // The rod runs from one end of the curtains to the other, over the window's head and under the ceiling.
  const rod = found.find((solid) => solid.id.endsWith(":rod"));
  assert.deepEqual(span(xs(rod.footprint)), [minX, maxX]);
  assert.ok(rod.bottom > WINDOW_HEAD && rod.top < 3000 - SLAB_THICKNESS);
  assert.ok(rod.parts.every((part) => part.material === "dark"));
});

test("the stacks hang open beside the glass, from the rod to just above the floor, in folds", () => {
  const plan = load(room("CURTAINS=TRUE"));
  const [window] = plan.openings.filter((opening) => opening.type === "WINDOW");
  const glass = span(xs([window.start, window.end]));
  const found = curtains(buildScene(plan));
  const rod = found.find((solid) => solid.id.endsWith(":rod"));
  const start = found.find((solid) => solid.id.endsWith(":start"));
  const end = found.find((solid) => solid.id.endsWith(":end"));
  // CURTAIN_STACK of wall at each side, lapping 60mm over the window's frame.
  assert.deepEqual(span(xs(start.footprint)), [glass[0] - CURTAIN_STACK, glass[0] + 60]);
  assert.deepEqual(span(xs(end.footprint)), [glass[1] - 60, glass[1] + CURTAIN_STACK]);
  for (const stack of [start, end]) {
    assert.ok(stack.bottom > 0 && stack.bottom <= 20, `hem at ${stack.bottom}`);
    assert.ok(stack.top < rod.bottom + 20 && stack.top > rod.bottom - 40);
    const [fabric] = stack.parts;
    assert.equal(fabric.material, "linen");
    assert.equal(fabric.form.shape, "round");
    // A wave, not a box: many points, and folds deeper than the cloth is thick.
    assert.ok(fabric.footprint.length > 16);
    const [y0, y1] = span(ys(fabric.footprint));
    assert.ok(y1 - y0 > 60 && y1 - y0 < CURTAIN_DEPTH, `folds ${y1 - y0}mm deep`);
  }
});

test("a tall window's curtains reach the floor too, and the rod stays under a low ceiling", () => {
  const tall = curtains(buildScene(load(room("TALL=TRUE CURTAINS=TRUE"))));
  assert.ok(tall.filter((solid) => solid.material === "linen").every((solid) => solid.bottom <= 20));
  const low = buildScene(load(room("CURTAINS=TRUE", { height: "2350mm" })));
  const ceiling = 2350 - SLAB_THICKNESS;
  const rod = curtains(low).find((solid) => solid.id.endsWith(":rod"));
  assert.ok(rod.top <= ceiling, `rod top ${rod.top}, ceiling ${ceiling}`);
  // Here the head is at the ceiling, so the rod runs just under the ceiling, over the top of the glass.
  assert.equal(openingHeights(2350).head, ceiling);
  assert.ok(rod.bottom >= ceiling - 100);
});

test("where the wall stops short of a side, that stack reaches onto the glass", () => {
  // The window starts 50mm from the room's left inside face: only 50mm of wall for the left stack.
  const plan = load(room("CURTAINS=TRUE", { offset: "50mm" }));
  const [window] = plan.openings.filter((opening) => opening.type === "WINDOW");
  const glassStart = Math.min(window.start.x, window.end.x);
  const start = curtains(buildScene(plan)).find((solid) => solid.id.endsWith(":start"));
  const [x0, x1] = span(xs(start.footprint));
  assert.ok(x0 < glassStart && x1 > glassStart, `stack ${x0}..${x1}, glass from ${glassStart}`);
  assert.ok(x1 - x0 >= 119);
});

test("walking up to a curtained window, the open curtains leave the glass free", () => {
  const plain = buildScene(load(room("")));
  const scene = buildScene(load(room("CURTAINS=TRUE")));
  const reach = (model) => {
    const world = new WalkWorld(model);
    return world.move({ ...world.start(), x: 1600 }, 0, 5000).y;
  };
  // In front of the middle of the glass you get as close as without curtains; at a stack, the fabric stops you.
  assert.ok(Math.abs(reach(scene) - reach(plain)) < 1);
  const stack = curtains(scene).find((solid) => solid.id.endsWith(":start"));
  const front = Math.min(...ys(stack.footprint));
  const world = new WalkWorld(scene);
  const atStack = world.move({ ...world.start(), x: Math.min(...xs(stack.footprint)) + 60 }, 0, 5000).y;
  assert.ok(atStack <= front - BODY_RADIUS + 1, `stopped at ${atStack}, fabric from ${front}`);
});

test("the drawing shows the track across the window and a zigzag stack at each side", () => {
  const svg = renderSvg(load(room("CURTAINS=TRUE")));
  const group = svg.match(/<g class="plandl-curtains">(.*?)<\/g>/)?.[1];
  assert.ok(group, "no curtains group");
  assert.equal((group.match(/<line /g) ?? []).length, 1);
  assert.equal((group.match(/<polyline /g) ?? []).length, 2);
  assert.equal((group.match(/<polygon /g) ?? []).length, 2);
  assert.ok(!renderSvg(load(room(""))).includes("plandl-curtains"));
});
