// node --test modules/core/test/open-corners.test.mjs (after npm run build) — corners open from every side: no post, and railings that meet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openCorners, railingOutlines, resolveSource } from "@plandl/core/internal";

// A void in the corner of an upper storey, with a gallery round its two inner sides: they meet at (3000, 3000).
const plan = ({ right = 2900, top = 2900, bearing, column, space = "void:V", doors } = {}) => {
  const resolved = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [3000, 7000], lines_y: [3000, 6000] },
      ...(bearing ? { bearing } : {}),
      "storey:Ground": { level: 0, height: 2800, "room:Hall": { x: [0, 2], y: [0, 2] }, "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 } },
      "storey:Upper": { level: 1,
        height: 2700,
        [space]: { x: [0, 1], y: [0, 1] },
        "room:Gallery": { x: [1, 2], y: [0, 2], merge: ["North"] },
        "room:North": { x: [0, 1], y: [1, 2] },
        [`${doors ?? "opening"}:Right`]: { between: ["Gallery", space.split(":")[1]], side: "right", width: right },
        "opening:Top": { between: ["Gallery", space.split(":")[1]], side: "top", width: top },
        ...(column ? { "column:Post": { x: 1, y: 1 } } : {})
      }
    }
  })).plan;
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  return resolved;
};

test("the two railings meet at the corner without running into each other", () => {
  const resolved = plan();
  const boxes = resolved.openings.filter(({ type, inferred }) => type === "OPENING" && !inferred).flatMap((opening) => railingOutlines(resolved, opening, openCorners(resolved)))
    .map((outline) => [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x)), Math.min(...outline.map(({ y }) => y)), Math.max(...outline.map(({ y }) => y))].map(Math.round));
  assert.deepEqual(boxes.sort((a, b) => a[0] - b[0]), [[50, 3020, 2980, 3020], [2980, 3020, 50, 2980]]);
});
