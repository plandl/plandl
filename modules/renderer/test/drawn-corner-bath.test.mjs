// How the drawings show what modules/core/test/corner-bath.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// A bathroom 3 x 2.9m inside, its corner at (50, 50).
const bathroom = (...lines) => ["VERSION 1.0", "GRID LINES_X=[3.1m] LINES_Y=[3m]", "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Bath] SIDE=BOTTOM WIDTH=900mm AT=END", "SINK WALL=Bath_LEFT OFFSET=0 WIDTH=600mm DEPTH=450mm", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the drawing curves or cuts the front", () => {
  const svg = (shape) => renderSvg(resolve(bathroom(`BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m ${shape}`)), { labels: false }).match(/<g data-furniture="BATHTUB".*?<\/g>/)[0];
  assert.match(svg("QUADRANT=START"), /data-shape="QUADRANT".*M 0 0 H 1400 V 420 A 980 980 0 0 1 420 1400 H 0 Z/);
  assert.match(svg("PENTAGON=START"), /data-shape="PENTAGON".*M 0 0 H 1400 V 630 L 630 1400 H 0 Z/);
  assert.match(svg("PENTAGON=END"), /matrix\(-1 0 0 1 1400 0\)/);
});
