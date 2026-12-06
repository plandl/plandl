// node --test modules/core/test/*.test.mjs (after npm run build) — trees, bushes and barbecues.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/parser";
import { resolvePlan } from "@plandl/core";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** The diagnostics with these codes, as [code, message] pairs; the plan must have no errors. */
function diagnostics(source, ...codes) {
  const resolved = resolve(source);
  const errors = resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, []);
  return resolved.diagnostics.filter((diagnostic) => codes.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

const CODES = ["FURNITURE_OVERLAP", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "MISPLACED_FIXTURE", "FURNITURE_OUTSIDE_ROOM"];

/** A house with a garden behind it: Garden_BOTTOM is the house wall, the other edges are open. */
const garden = (...items) => plan(
  "GRID LINES_X=[6m] LINES_Y=[4m,12m]",
  "ROOM NAME=House X=[0,1] Y=[0,1]",
  "TERRACE NAME=Garden X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
  "DOOR BETWEEN=[House,Garden] WIDTH=900mm AT=END",
  ...items
);

test("a tree, a bush and a barbecue in a garden pass, and a lounger may stand under the tree's crown", () => {
  const source = garden(
    "TREE WALL=Garden_TOP OFFSET=0mm WIDTH=4m",
    "LOUNGER WALL=Garden_TOP OFFSET=500mm WIDTH=700mm",
    "BUSH WALL=Garden_RIGHT OFFSET=6m WIDTH=1m",
    "BARBECUE WALL=Garden_RIGHT OFFSET=2m WIDTH=600mm"
  );
  assert.deepEqual(diagnostics(source, ...CODES), []);
  assert.deepEqual(resolve(source).furniture.map((item) => [item.type, item.width, item.depth]), [
    ["TREE", 4000, 4000], ["LOUNGER", 700, 1900], ["BUSH", 1000, 1000], ["BARBECUE", 600, 600]
  ]);
});

test("a tree's trunk stands on the ground", () => {
  assert.deepEqual(diagnostics(garden("TREE WALL=Garden_TOP OFFSET=0mm WIDTH=4m", "LOUNGER WALL=Garden_TOP OFFSET=1.5m WIDTH=700mm"), ...CODES), [[
    "FURNITURE_OVERLAP",
    "LOUNGER on Garden_TOP (OFFSET 1500mm, WIDTH 700mm) overlaps TREE on Garden_TOP (OFFSET 0mm, WIDTH 4000mm) by 0.04 m²."
  ]]);
});

test("a barbecue keeps 600mm from the house wall: PADDING counts the wall's outer part", () => {
  const message = [[
    "CLEARANCE_INTO_WALL",
    "BARBECUE on Garden_BOTTOM (OFFSET 1000mm, WIDTH 1400mm) needs 600mm clear behind it, toward its wall, but a wall is 0mm away. A barbecue keeps 600mm from anything that burns, the house wall included: make PADDING at least 950mm."
  ]];
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Garden_BOTTOM OFFSET=1m WIDTH=1.4m"), ...CODES), message);
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Garden_BOTTOM OFFSET=1m PADDING=300mm WIDTH=1.4m"), ...CODES), message);
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Garden_BOTTOM OFFSET=1m PADDING=950mm WIDTH=1.4m"), ...CODES), []);
});

test("nothing that burns stands by a barbecue: a bush, or a tree's crown overhead", () => {
  assert.deepEqual(diagnostics(garden(
    "TREE WALL=Garden_TOP OFFSET=0mm WIDTH=4m",
    "BARBECUE WALL=Garden_TOP OFFSET=4.2m WIDTH=600mm",
    "BUSH WALL=Garden_RIGHT OFFSET=7m WIDTH=1m"
  ), ...CODES), [
    ["CLEARANCE_BLOCKED", "TREE on Garden_TOP (OFFSET 0mm, WIDTH 4000mm) stands by 0.48 m² in the 600mm clearance beside the low-OFFSET end of BARBECUE on Garden_TOP (OFFSET 4200mm, WIDTH 600mm)."],
    ["CLEARANCE_BLOCKED", "BUSH on Garden_RIGHT (OFFSET 7000mm, WIDTH 1000mm) stands by 0.4 m² in the 600mm clearance beside the high-OFFSET end of BARBECUE on Garden_TOP (OFFSET 4200mm, WIDTH 600mm)."]
  ]);
});

test("plants and barbecues belong outdoors: not in a room or under a carport's roof", () => {
  const source = plan(
    "GRID LINES_X=[6m] LINES_Y=[4m,10m]",
    "ROOM NAME=House X=[0,1] Y=[0,1]",
    "TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
    "TREE WALL=House_TOP OFFSET=1m PADDING=200mm WIDTH=2m",
    "BUSH WALL=Carport_TOP OFFSET=1m WIDTH=1m",
    "BARBECUE WALL=Carport_RIGHT OFFSET=1m WIDTH=600mm"
  );
  assert.deepEqual(diagnostics(source, "MISPLACED_FIXTURE"), [
    ["MISPLACED_FIXTURE", "TREE on House_TOP stands in House, indoors. A TREE grows outdoors: put it on an open TERRACE."],
    ["MISPLACED_FIXTURE", "BUSH on Carport_TOP stands in Carport, under the carport's roof. A BUSH grows outdoors: put it on an open TERRACE."],
    ["MISPLACED_FIXTURE", "BARBECUE on Carport_RIGHT stands in Carport, under the carport's roof. A barbecue's smoke and carbon monoxide need the open air: put it on an open TERRACE, away from the house wall."]
  ]);
});

test("a tree or a bush is round, WIDTH across, and takes no DEPTH", () => {
  const parsed = parsePlan(garden("TREE WALL=Garden_TOP OFFSET=0mm WIDTH=4m DEPTH=3m", "BUSH WALL=Garden_TOP OFFSET=5m WIDTH=1m DEPTH=1m"));
  assert.deepEqual(parsed.diagnostics.map((diagnostic) => [diagnostic.code, diagnostic.message]), [
    ["UNKNOWN_PARAMETER", "A TREE is round, WIDTH across, so it takes no DEPTH. Remove DEPTH and give the crown's width as WIDTH."],
    ["UNKNOWN_PARAMETER", "A BUSH is round, WIDTH across, so it takes no DEPTH. Remove DEPTH."]
  ]);
});
