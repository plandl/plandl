// How the drawings show what modules/core/test/mirror.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { FURNITURE_HEIGHTS, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/**
 * A 3 x 2.5 m bathroom (2.9 x 2.4 m inside) entered from a hall on its left, a window on its top wall at 1.5-2.3m, its
 * basin on the bottom wall, and a terrace beside the hall.
 */
const bathroom = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[2m,5m] LINES_Y=[2.5m,4.5m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Bathroom TYPE=BATHROOM X=[1,2] Y=[0,1]",
  "TERRACE NAME=Deck X=[0,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "DOOR BETWEEN=[Hall,Bathroom] WIDTH=800mm AT=END",
  "WINDOW WALL=Bathroom_TOP OFFSET=1.5m WIDTH=800mm",
  "SINK WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm DEPTH=450mm",
  "BATHTUB WALL=Bathroom_RIGHT OFFSET=0mm WIDTH=1.7m",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the plan drawing draws a mirror as hatched glass on the wall, dashed over the basin and solid at full length", () => {
  const svg = renderSvg(resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=300mm WIDTH=500mm TALL=TRUE")));
  const group = (from) => svg.slice(from, svg.indexOf("</g>", from));
  const hung = svg.indexOf('data-furniture="MIRROR"');
  const full = svg.indexOf('data-furniture="MIRROR" data-shape="TALL"');
  assert.ok(hung > svg.lastIndexOf('data-furniture="SINK"'), "drawn over the basin");
  assert.ok(full > 0 && full !== hung);
  assert.match(group(hung), /fill="#dcebf6"/);
  assert.match(group(hung), /stroke-dasharray/);
  assert.equal((group(hung).match(/<line /g) ?? []).length, 4, "a hatch stroke about every 150mm");
  assert.doesNotMatch(group(full), /stroke-dasharray/);
});

test("the 3D model hangs a mirror's frame and glass on the wall, and lists its glass for the reflection", () => {
  const scene = buildScene(resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=300mm WIDTH=500mm TALL=TRUE")));
  const [basin, full] = scene.mirrors;
  assert.equal(scene.mirrors.length, 2);
  // The bathroom's bottom wall faces up the drawing: the glass faces +Y, a few mm short of the mirror's 25mm.
  assert.deepEqual(basin.normal, { x: 0, y: 1 });
  assert.ok(basin.start.y - 50 > 0 && basin.start.y - 50 < 25, JSON.stringify(basin));
  assert.ok(basin.bottom >= MIRROR_BOTTOM && basin.top <= FURNITURE_HEIGHTS.MIRROR);
  assert.ok(full.bottom >= MIRROR_TALL_BOTTOM && full.bottom < 400 && full.top <= MIRROR_TALL_TOP && full.top > 1900);
  assert.deepEqual(full.normal, { x: 0, y: -1 });
  const solid = scene.solids.find((entry) => entry.id === basin.mirror);
  assert.equal(solid.kind, "furniture");
  assert.ok(solid.parts.some((part) => part.material === "mirror"));
  assert.ok(solid.bottom >= MIRROR_BOTTOM - 1 && solid.top <= FURNITURE_HEIGHTS.MIRROR + 1);
});
