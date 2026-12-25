// How the drawings show what modules/core/test/wall-cabinets-hood.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { FURNITURE_HEIGHTS, HOOD_BOTTOM, WALL_CABINET_BOTTOM, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A 3.6 x 3 m kitchen (3.5 x 2.9 m inside) entered from below, a window on its left wall, its base units along the top. */
const BASE = [
  "CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m",
  "OVEN WALL=Kitchen_TOP OFFSET=1.2m WIDTH=600mm",
  "SINK WALL=Kitchen_TOP OFFSET=1.8m WIDTH=800mm",
  "CABINET WALL=Kitchen_TOP OFFSET=2.6m WIDTH=900mm"
];
const kitchen = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[3.6m] LINES_Y=[3m]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "WINDOW WALL=Kitchen_LEFT OFFSET=1m WIDTH=1m",
  ...BASE,
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const RUN = [
  "WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.05m",
  "HOOD WALL=Kitchen_TOP OFFSET=1.05m WIDTH=900mm",
  "WALL_CABINET WALL=Kitchen_TOP OFFSET=1.95m WIDTH=1.55m"
];

test("the plan drawing draws wall units and the hood dashed, over the units below, and the 3D model hangs them", () => {
  const resolved = resolve(kitchen(...RUN));
  const svg = renderSvg(resolved);
  const lastBase = svg.lastIndexOf('data-furniture="CABINET"');
  const hood = svg.indexOf('data-furniture="HOOD"');
  assert.ok(lastBase < svg.indexOf('data-furniture="WALL_CABINET"') && lastBase < hood, "hung pieces drawn after the base units");
  const hoodGroup = svg.slice(hood, svg.indexOf("</g>", hood));
  assert.match(hoodGroup, /stroke-dasharray/);

  const scene = buildScene(resolved);
  const solids = scene.solids.filter((solid) => solid.kind === "furniture");
  const at = (line) => solids.find((solid) => solid.id === `furniture@${line}`);
  const [oven, cabinet, hung] = [at(7), at(10), at(11)];
  assert.equal(cabinet.bottom, WALL_CABINET_BOTTOM);
  assert.equal(cabinet.top, FURNITURE_HEIGHTS.WALL_CABINET);
  assert.ok(cabinet.bottom - FURNITURE_HEIGHTS.CABINET >= 500, "500-600mm over the worktop");
  assert.equal(hung.bottom, HOOD_BOTTOM);
  assert.ok(hung.bottom - oven.top >= 650, "650mm over the hob");
  // Its chimney reaches the ceiling: a 3m storey less the 250mm slab.
  assert.equal(hung.top, 2750);
  assert.equal(Math.max(...hung.parts.map((part) => part.top)), 2750);
  for (const part of [...cabinet.parts, ...hung.parts]) assert.ok(part.top > part.bottom && part.bottom >= WALL_CABINET_BOTTOM - 10);
});
