// node --test modules/core/test/*.test.mjs (after npm run build) — kitchen WALL_CABINETs and a cooker HOOD on the wall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { FURNITURE_CLEARANCES, FURNITURE_DEPTHS, FURNITURE_HEIGHTS, HOOD_BOTTOM, WALL_CABINET_BOTTOM, resolvePlan, PLANDL_CHECKS, PLANDL_GUIDE, PLANDL_SPEC } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

const CODES = ["FURNITURE_OVERLAP", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_IN_DOOR_SWING", "HANGS_OVER_WINDOW", "HOOD_NOT_OVER_OVEN"];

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

/** The warnings with these codes, as [code, message]; the plan must have no errors. */
function warnings(source) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => CODES.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

const RUN = [
  "WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.05m",
  "HOOD WALL=Kitchen_TOP OFFSET=1.05m WIDTH=900mm",
  "WALL_CABINET WALL=Kitchen_TOP OFFSET=1.95m WIDTH=1.55m"
];

test("WALL_CABINET and HOOD take their standard depths, keep no clearance and are in the spec", () => {
  const resolved = resolve(kitchen(...RUN));
  assert.deepEqual(resolved.furniture.slice(4).map((item) => [item.type, item.depth, item.clearance.length]), [["WALL_CABINET", 350, 0], ["HOOD", 500, 0], ["WALL_CABINET", 350, 0]]);
  assert.equal(FURNITURE_DEPTHS.WALL_CABINET, 350);
  assert.equal(FURNITURE_DEPTHS.HOOD, 500);
  assert.equal(FURNITURE_CLEARANCES.WALL_CABINET.depth, 0);
  assert.equal(FURNITURE_CLEARANCES.HOOD.depth, 0);
  assert.match(PLANDL_SPEC, /^- Furniture kinds: .*\bwall_cabinet\b.*\bhood\b/m);
  assert.match(PLANDL_SPEC, /^- A wall_cabinet is a run of kitchen wall units/m);
  assert.match(PLANDL_GUIDE, /^ {2}wall_cabinet depth {2}350mm/m);
  assert.match(PLANDL_GUIDE, /^ {2}hood {9}depth {2}500mm/m);
  assert.match(PLANDL_GUIDE, /A hood hangs over the whole width of an oven or cooktop on its wall/);
  assert.match(PLANDL_GUIDE, /neither hangs in front of a window on its wall/);
  assert.match(PLANDL_CHECKS, /^ {2}HANGS_OVER_WINDOW /m);
  assert.match(PLANDL_CHECKS, /^ {2}HOOD_NOT_OVER_OVEN /m);
});

test("wall units and a hood hang over the base units and the oven without overlapping or blocking them", () => {
  assert.deepEqual(warnings(kitchen(...RUN)), []);
  // Written before the base units, and hanging out past their front, it is the same.
  assert.deepEqual(warnings(kitchen("WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m DEPTH=700mm")), []);
});

test("a wall unit or hood still overlaps tall furniture under it and another piece on the wall", () => {
  const fridge = warnings(kitchen("FRIDGE WALL=Kitchen_RIGHT OFFSET=1m WIDTH=600mm", "WALL_CABINET WALL=Kitchen_RIGHT OFFSET=900mm WIDTH=600mm"));
  assert.deepEqual(fridge.map(([code]) => code), ["FURNITURE_OVERLAP"]);
  assert.match(fridge[0][1], /^The wall cabinet in Kitchen overlaps the fridge/);

  const two = warnings(kitchen("WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m", "HOOD WALL=Kitchen_TOP OFFSET=1.1m WIDTH=700mm"));
  assert.deepEqual(two.map(([code]) => code), ["FURNITURE_OVERLAP"]);
  assert.match(two[0][1], /^The cooker hood in Kitchen overlaps the wall cabinet/);
});

test("a wall unit in front of a window on its wall warns, beside it does not", () => {
  const over = warnings(kitchen("WALL_CABINET WALL=Kitchen_LEFT OFFSET=300mm WIDTH=1.2m"));
  assert.deepEqual(over.map(([code]) => code), ["HANGS_OVER_WINDOW"]);
  assert.match(over[0][1], /^The wall cabinet in Kitchen hangs in front of the window for 500mm, over its glass/);
  assert.deepEqual(warnings(kitchen("WALL_CABINET WALL=Kitchen_LEFT OFFSET=0mm WIDTH=1m")), []);
  // Low furniture may stand in a window's clearance; so may a wall unit on the wall beside it, and over a tall window too.
  assert.deepEqual(warnings(kitchen("WALL_CABINET WALL=Kitchen_BOTTOM OFFSET=0mm WIDTH=600mm")), []);
  const hood = warnings(kitchen("OVEN WALL=Kitchen_LEFT OFFSET=1.2m WIDTH=600mm CLEARANCE=0", "HOOD WALL=Kitchen_LEFT OFFSET=1.2m WIDTH=600mm"));
  assert.deepEqual(hood.map(([code]) => code), ["HANGS_OVER_WINDOW"]);
  assert.match(hood[0][1], /^The cooker hood in Kitchen hangs in front of the window .*over its glass/);
});

test("a hood belongs over the whole hob of an OVEN", () => {
  const none = warnings(kitchen("HOOD WALL=Kitchen_TOP OFFSET=2.6m WIDTH=600mm"));
  assert.deepEqual(none.map(([code]) => code), ["HOOD_NOT_OVER_OVEN"]);
  assert.match(none[0][1], /does not hang over an oven or a cooktop.* HOOD WALL=Kitchen_TOP OFFSET=1200mm WIDTH=600mm\.$/);

  const off = warnings(kitchen("HOOD WALL=Kitchen_TOP OFFSET=1.4m WIDTH=600mm"));
  assert.deepEqual(off.map(([code]) => code), ["HOOD_NOT_OVER_OVEN"]);
  assert.match(off[0][1], /covers only 400mm of the 600mm width of the oven.*: OFFSET=1200mm WIDTH=600mm\.$/);

  const narrow = warnings(kitchen("HOOD WALL=Kitchen_TOP OFFSET=1.25m WIDTH=500mm"));
  assert.deepEqual(narrow.map(([code]) => code), ["HOOD_NOT_OVER_OVEN"]);
  assert.match(narrow[0][1], /: OFFSET=1200mm WIDTH=600mm\.$/);

  assert.deepEqual(warnings(kitchen("HOOD WALL=Kitchen_TOP OFFSET=1.2m WIDTH=600mm")), []);
});

test("a door's landing and swing are still kept clear of wall units", () => {
  const door = warnings(kitchen("WALL_CABINET WALL=Kitchen_BOTTOM OFFSET=1.4m WIDTH=600mm"));
  assert.ok(door.some(([code, message]) => code === "FURNITURE_IN_DOOR_SWING" && message.startsWith("The wall cabinet in Kitchen is in the way of the door")), JSON.stringify(door));
});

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
