// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a corner bath in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";

test("a corner bath stands on its outline, its bowl open above its floor", () => {
  for (const shape of ["QUADRANT", "PENTAGON"]) {
    for (const [end, offset] of [["START", 0], ["END", 1600]]) {
      const parsed = parseLines(`VERSION 1.0\nGRID LINES_X=[3.1m] LINES_Y=[3m]\nROOM NAME=B X=[0,1] Y=[0,1]\nBATHTUB WALL=B_TOP OFFSET=${offset}mm WIDTH=1.4m ${shape}=${end}`);
      const plan = resolvePlan(parsed.document, parsed.diagnostics);
      const bath = buildScene(plan).solids.find((solid) => solid.id === "furniture@4");
      const tenths = (points) => points.map((point) => [Math.round(point.x * 10), Math.round(point.y * 10)]);
      assert.deepEqual(tenths(bath.footprint), tenths(plan.furniture[0].outline));
      const near = (x, y) => plan.furniture[0].outline.some((point) => Math.hypot(point.x - x, point.y - y) < 1);
      // A panel along each side of the outline, from the floor to the rim, and the bowl's floor 170mm up.
      const panels = bath.parts.filter((part) => part.material === "sanitary" && part.top > 500);
      assert.equal(panels.length, bath.footprint.length);
      for (const panel of panels) assert.equal(panel.footprint.filter((point) => near(point.x, point.y)).length, 2, `${shape}=${end}`);
      assert.equal(bath.parts.filter((part) => part.material === "sanitary" && part.top === bath.bottom + 170).length, 1);
    }
  }
});
