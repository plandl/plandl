// How the drawings show what modules/core/test/hooks-shoe-bench.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { FURNITURE_HEIGHTS, HOOKS_HEM, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A 2.4 x 2 m hall entered from the left, with these furniture lines. */
const hall = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[2.4m] LINES_Y=[2m]",
  "ROOM NAME=Hall X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm AT=CENTER",
  "WINDOW WALL=Hall_BOTTOM OFFSET=1.3m WIDTH=800mm",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the plan drawing draws hooks over the bench under them, and the 3D model hangs them on the wall", () => {
  const resolved = resolve(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "SHOE_BENCH WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m"));
  const svg = renderSvg(resolved);
  assert.ok(svg.indexOf('data-furniture="SHOE_BENCH"') < svg.indexOf('data-furniture="HOOKS"'), "hooks drawn after the bench");

  const solids = buildScene(resolved).solids.filter((solid) => solid.kind === "furniture");
  const [hooks, bench] = [solids.find((solid) => solid.id === "furniture@6"), solids.find((solid) => solid.id === "furniture@7")];
  assert.equal(hooks.bottom, HOOKS_HEM);
  assert.equal(hooks.top, FURNITURE_HEIGHTS.HOOKS);
  assert.ok(hooks.bottom > bench.top, "the bench fits under the coats");
  assert.equal(bench.bottom, 0);
  assert.equal(bench.top, FURNITURE_HEIGHTS.SHOE_BENCH);
  for (const part of [...hooks.parts, ...bench.parts]) assert.ok(part.top > part.bottom);
  assert.ok(hooks.parts.filter((part) => part.material === "metal").length >= 2 * 8, "a hook about every 150mm");
});
