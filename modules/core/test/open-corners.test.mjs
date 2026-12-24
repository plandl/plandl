// node --test modules/core/test/open-corners.test.mjs (after npm run build) — corners open from every side: no post, and railings that meet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openCorners, railingOutlines, resolveSource } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

// A void in the corner of an upper storey, with a gallery round its two inner sides: they meet at (3000, 3000).
const plan = ({ right = 2900, top = 2900, bearing, column, space = "void:V", doors } = {}) => {
  const resolved = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [3000, 7000], lines_y: [3000, 6000] },
      ...(bearing ? { bearing } : {}),
      "storey:Ground": { height: 2800, "room:Hall": { x: [0, 2], y: [0, 2] }, "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 } },
      "storey:Upper": {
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
const posts = (resolved) => buildScene(resolved).solids.filter(({ id, footprint }) => /:join:|^column:/.test(id) && footprint.some(({ x }) => x > 2800 && x < 3000) && footprint.some(({ y }) => y > 2800 && y < 3000) && footprint.every(({ x, y }) => x < 3200 && y < 3200));
const upper = (solids) => solids.filter(({ storey }) => storey === 1).length;

test("where the openings of both walls run up to the corner, nothing is left in it", () => {
  const resolved = plan();
  assert.deepEqual(openCorners(resolved).map(({ at, storey, ends }) => [at.x, at.y, storey, ends.length]), [[3000, 3000, "Upper", 2]]);
  assert.equal(upper(posts(resolved)), 0);
  const left = buildScene(resolved).solids.filter(({ kind, storey, footprint }) => kind === "wall" && storey === 1 && footprint.every(({ x, y }) => x > 100 && x < 6900 && y > 100 && y < 5900));
  assert.deepEqual(left, [], "no sliver of wall either");
});

test("the two railings meet at the corner without running into each other", () => {
  const resolved = plan();
  const boxes = resolved.openings.filter(({ type, inferred }) => type === "OPENING" && !inferred).flatMap((opening) => railingOutlines(resolved, opening, openCorners(resolved)))
    .map((outline) => [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x)), Math.min(...outline.map(({ y }) => y)), Math.max(...outline.map(({ y }) => y))].map(Math.round));
  assert.deepEqual(boxes.sort((a, b) => a[0] - b[0]), [[50, 3020, 2980, 3020], [2980, 3020, 50, 2980]]);
});

test("a post stays where a wall is not open up to it, on a bearing line, at a column, and between rooms", () => {
  for (const options of [{ right: 2800 }, { bearing: { x: [1] }, top: 2825 }, { bearing: { x: [1] }, top: 2825, column: true }, { space: "room:V" }, { space: "room:V", doors: "door", right: 900 }]) {
    const resolved = plan(options);
    assert.deepEqual(openCorners(resolved), [], JSON.stringify(options));
    assert.ok(upper(posts(resolved)) > 0, JSON.stringify(options));
  }
});

test("the drawing leaves the corner white", () => {
  const dark = (resolved) => [...renderSvg(resolved, { storey: "Upper" }).matchAll(/<polygon [^>]*fill="#2d3748"[^>]*>/g)].length;
  assert.equal(dark(plan({ right: 2800 })) - dark(plan()), 1);
});
