// node --test modules/core/test/*.test.mjs (after npm run build) — plots, fences, gates, walkways, plants and barbecues.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parsePlan } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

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

function errors(source) {
  return resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

/** Every warning, as [code, message] pairs. */
const warnings = (source) => diagnostics(source, ...new Set(resolve(source).diagnostics.map((diagnostic) => diagnostic.code)));

/**
 * A 12 x 20m plot with a house at X 3-9m, Y 6-10m and a patio behind it at Y 10-13m: a front garden 6m deep, a side
 * strip 3m wide on each side and a back garden 7m deep.
 */
const HOUSE = [
  "GRID LINES_X=[3m,9m,12m] LINES_Y=[6m,10m,13m,20m]",
  "PLOT NAME=Garden X=[0,3] Y=[0,4]",
  "ROOM NAME=House X=[1,2] Y=[1,2]",
  "TERRACE NAME=Patio X=[1,2] Y=[2,3]",
  "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
  "DOOR BETWEEN=[House,Patio] WIDTH=900mm"
];
const PATH = ["WALKWAY NAME=Path X=[1,2] Y=[0,1]", "GATE WALL=Garden_BOTTOM OFFSET=5m WIDTH=1m"];
const garden = (...items) => plan(...HOUSE, ...PATH, ...items);

// ---------- the plot, its fence and gates ----------

test("a plot with a gate, a path to the door, plants and a barbecue passes", () => {
  const source = garden(
    "TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m",
    "LOUNGER WALL=Garden_TOP OFFSET=1.2m PADDING=1m WIDTH=700mm",
    "BUSH WALL=Garden_RIGHT OFFSET=15m PADDING=300mm WIDTH=1m",
    "FLOWERS WALL=Garden_TOP OFFSET=6m PADDING=300mm WIDTH=4m DEPTH=1m",
    "BARBECUE WALL=Garden_TOP OFFSET=10m PADDING=2m WIDTH=600mm"
  );
  assert.deepEqual(warnings(source), []);
  const resolved = resolve(source);
  assert.deepEqual(resolved.furniture.map((item) => [item.type, item.width, item.depth]), [
    ["TREE", 4000, 4000], ["LOUNGER", 700, 1900], ["BUSH", 1000, 1000], ["FLOWERS", 4000, 1000], ["BARBECUE", 600, 600]
  ]);
  // 240 m² of plot, less the house (24), the patio (18) and the path (36). The grid's outer size is the house's, without the patio.
  assert.equal(resolved.plot.area, 240e6);
  assert.equal(resolved.plot.gardenArea, 162e6);
  assert.deepEqual(resolved.grid.outerDimensions, [6700, 4700]);
  assert.deepEqual(resolved.plot.gates.map((gate) => [gate.start, gate.end]), [[{ x: 5000, y: 0 }, { x: 6000, y: 0 }]]);
  // The bottom fence is broken by the gate: two pieces there, one on each other side.
  assert.equal(resolved.plot.fence.length, 5);
});

test("the house stands inside the plot", () => {
  assert.deepEqual(errors(plan("GRID LINES_X=[3m,9m,12m] LINES_Y=[6m,10m]", "PLOT NAME=Garden X=[0,2] Y=[0,2]", "ROOM NAME=House X=[1,3] Y=[1,2]")), [[
    "OUTSIDE_PLOT",
    "House X=[1,3] Y=[1,2] reaches outside PLOT Garden X=[0,2] Y=[0,2], but the house and its terraces stand on the plot. Make the plot X=[0,3] Y=[0,2], or move House."
  ]]);
});

test("a walkway stays off the house, and a gate stands in the fence", () => {
  assert.deepEqual(errors(plan(...HOUSE, "WALKWAY X=[1,2] Y=[0,2]", "GATE WALL=Garden_BOTTOM OFFSET=11.5m WIDTH=1m", "GATE WALL=House_BOTTOM OFFSET=1m WIDTH=1m")), [
    ["WALKWAY_OVERLAP", "WALKWAY X=[1,2] Y=[0,2] overlaps House X=[1,2] Y=[1,2]. A walkway runs over the open land of the plot, round the house and its terraces: keep it off House's cells."],
    ["GATE_OUTSIDE_FENCE", "GATE on Garden_BOTTOM runs past the end of the fence: OFFSET 11500mm + WIDTH 1000mm is 12500mm, but Garden_BOTTOM is 12000mm long. Make OFFSET at most 11000mm."],
    ["UNKNOWN_GATE_WALL", "GATE WALL=House_BOTTOM: a gate stands in the fence round PLOT Garden, so its WALL is a side of the plot, such as Garden_BOTTOM."]
  ]);
});

test("a house built on the plot's edge is the boundary there: no fence, and no gate in its wall", () => {
  const source = plan(
    "GRID LINES_X=[9m,12m] LINES_Y=[6m,20m]",
    "PLOT NAME=Garden X=[0,2] Y=[0,2]",
    "ROOM NAME=House X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm"
  );
  // The house's walls stand on the bottom and left edges, from 0 to 9m and 0 to 6m.
  assert.deepEqual(resolve(source).plot.fence.map((piece) => [piece.start, piece.end]), [
    [{ x: 9000, y: 0 }, { x: 12000, y: 0 }],
    [{ x: 12000, y: 0 }, { x: 12000, y: 20000 }],
    [{ x: 0, y: 20000 }, { x: 12000, y: 20000 }],
    [{ x: 0, y: 6000 }, { x: 0, y: 20000 }]
  ]);
  assert.deepEqual(errors(source.replace(/\n$/, "\nGATE WALL=Garden_BOTTOM OFFSET=1m WIDTH=1m\n")), [[
    "GATE_IN_WALL",
    "GATE on Garden_BOTTOM (OFFSET 1000mm-2000mm) stands where a wall of the house is on the plot's edge, OFFSET 0mm-9000mm. Move it along the fence, clear of the wall."
  ]]);
});

test("a fence with no gate, and no walkway from a gate to a door: both say what to add", () => {
  assert.deepEqual(warnings(plan(...HOUSE, "WALKWAY NAME=Path X=[1,2] Y=[0,1]")), [[
    "PLOT_NO_GATE",
    "The fence round Garden has no gate, so nobody can come in from the street. Add a GATE, for example GATE WALL=Garden_BOTTOM OFFSET=7900mm WIDTH=1000mm, in line with the door on House_BOTTOM."
  ]]);
  assert.deepEqual(warnings(plan(...HOUSE, "GATE WALL=Garden_BOTTOM OFFSET=5m WIDTH=1m")), [[
    "PLOT_NO_WALKWAY",
    "No path leads from a gate of Garden to a door of the house, so visitors walk over the garden. Add WALKWAY X=[1,2] Y=[0,1] from the door on House_BOTTOM to the fence, with a gate where it meets the fence."
  ]]);
});

test("FENCE=OPEN makes the fence see-through; FENCE_BOTTOM and the like set one side over it", () => {
  const types = (source) => resolve(source).plot.fence.map((piece) => [piece.side, piece.type]);
  // SOLID by default, on every side.
  assert.deepEqual(resolve(plan(...HOUSE)).plot.fenceTypes, { TOP: "SOLID", BOTTOM: "SOLID", LEFT: "SOLID", RIGHT: "SOLID" });
  const open = plan(...HOUSE).replace("Y=[0,4]", "Y=[0,4] FENCE=OPEN");
  assert.deepEqual(types(open), [["BOTTOM", "OPEN"], ["RIGHT", "OPEN"], ["TOP", "OPEN"], ["LEFT", "OPEN"]]);
  // An open street fence and a solid one round the back garden; the gate splits the bottom side in two open pieces.
  const street = plan(...HOUSE, "GATE WALL=Garden_BOTTOM OFFSET=5m WIDTH=1m").replace("Y=[0,4]", "Y=[0,4] FENCE_BOTTOM=OPEN");
  assert.deepEqual(types(street), [["BOTTOM", "OPEN"], ["BOTTOM", "OPEN"], ["RIGHT", "SOLID"], ["TOP", "SOLID"], ["LEFT", "SOLID"]]);
  const back = plan(...HOUSE).replace("Y=[0,4]", "Y=[0,4] FENCE=OPEN FENCE_TOP=SOLID");
  assert.deepEqual(resolve(back).plot.fenceTypes, { TOP: "SOLID", BOTTOM: "OPEN", LEFT: "OPEN", RIGHT: "OPEN" });
});

test("a FENCE other than SOLID or OPEN is an error that gives the values", () => {
  const expected = (field) => `PLOT ${field} must be SOLID or OPEN: SOLID is a close-boarded fence (the default), OPEN a see-through one of rails, pickets or mesh, such as ${field}=OPEN.`;
  assert.deepEqual(errors(plan(...HOUSE).replace("Y=[0,4]", "Y=[0,4] FENCE=GLASS FENCE_LEFT=open")), [
    ["INVALID_PARAMETER", expected("FENCE")],
    ["INVALID_PARAMETER", expected("FENCE_LEFT")]
  ]);
  assert.deepEqual(errors(plan(...HOUSE, "WALKWAY X=[1,2] Y=[0,1] FENCE=OPEN")).map(([code]) => code), ["UNKNOWN_PARAMETER"]);
});

test("a walkway may reach the house over a terrace", () => {
  // From a gate in the back fence, a path to the patio, and through it to the door into the house.
  assert.deepEqual(warnings(plan(...HOUSE, "WALKWAY X=[1,2] Y=[3,4]", "GATE WALL=Garden_TOP OFFSET=5m WIDTH=1m")), []);
});

test("a walkway is at least 900mm wide and kept clear", () => {
  const source = plan(
    "GRID LINES_X=[3m,9m,9.6m,12m] LINES_Y=[6m,10m,13m,20m]",
    "PLOT NAME=Garden X=[0,4] Y=[0,4]",
    "ROOM NAME=House X=[1,2] Y=[1,2]",
    "TERRACE NAME=Patio X=[1,2] Y=[2,3]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
    "DOOR BETWEEN=[House,Patio] WIDTH=900mm",
    "WALKWAY X=[1,2] Y=[0,1]",
    "WALKWAY X=[2,3] Y=[0,4]",
    "GATE WALL=Garden_BOTTOM OFFSET=5m WIDTH=1m",
    "BUSH WALL=Garden_BOTTOM OFFSET=4m PADDING=2m WIDTH=1m"
  );
  assert.deepEqual(warnings(source), [
    ["WALKWAY_TOO_NARROW", "The walkway (X=[2,3] Y=[0,4]) is only 600mm wide, and a path needs at least 900mm: move a grid line to widen it by 300mm."],
    ["WALKWAY_BLOCKED", "The bush in the garden stands on the walkway (X=[1,2] Y=[0,1]). Move it off the path."]
  ]);
});

/** A garage beside the house, its sectional door to the front garden; gates as given. */
const garage = (...gates) => plan(
  "GRID LINES_X=[3m,6.4m,12m,15m] LINES_Y=[6m,13m,20m]",
  "PLOT NAME=Garden X=[0,4] Y=[0,3]",
  "ROOM NAME=Garage TYPE=GARAGE X=[1,2] Y=[1,2]",
  "ROOM NAME=House X=[2,3] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
  "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL",
  "DOOR BETWEEN=[House,Garage] WIDTH=900mm",
  "CAR WALL=Garage_TOP OFFSET=800mm PADDING=700mm WIDTH=1800mm",
  "WALKWAY X=[1,3] Y=[0,1]",
  "GATE WALL=Garden_BOTTOM OFFSET=10m WIDTH=1m",
  ...gates
);

test("a car drives in through a gate at least 3m wide in line with the garage door", () => {
  assert.deepEqual(warnings(garage()), [[
    "PLOT_NO_DRIVEWAY",
    "The garage door from Garage to the outside has no gate in the fence in line with it, so no car can drive in. Add GATE WALL=Garden_BOTTOM OFFSET=3200mm WIDTH=3000mm."
  ]]);
  assert.deepEqual(warnings(garage("GATE WALL=Garden_BOTTOM OFFSET=3.2m WIDTH=2.4m")), [[
    "PLOT_NO_DRIVEWAY",
    "The gate in line with the garage door from Garage to the outside is 2400mm wide, and a car needs 3000mm: make its WIDTH at least 3000mm."
  ]]);
  assert.deepEqual(warnings(garage("GATE WALL=Garden_BOTTOM OFFSET=3.2m WIDTH=3m")), []);
});

test("a carport needs a gate in line with one of its open edges, on the street side", () => {
  const source = plan(
    "GRID LINES_X=[3m,6.4m,12m,15m] LINES_Y=[6m,13m,20m]",
    "PLOT NAME=Garden X=[0,4] Y=[0,3]",
    "TERRACE NAME=Carport TYPE=CARPORT X=[1,2] Y=[1,2]",
    "ROOM NAME=House X=[2,3] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
    "DOOR BETWEEN=[House,Carport] WIDTH=900mm",
    "WALKWAY X=[2,3] Y=[0,1]",
    "GATE WALL=Garden_BOTTOM OFFSET=10m WIDTH=1m"
  );
  assert.deepEqual(diagnostics(source, "PLOT_NO_DRIVEWAY"), [[
    "PLOT_NO_DRIVEWAY",
    "The open bottom edge of Carport has no gate in the fence in line with it, so no car can drive in. Add GATE WALL=Garden_BOTTOM OFFSET=3200mm WIDTH=3000mm."
  ]]);
  assert.deepEqual(diagnostics(source.replace(/\n$/, "\nGATE WALL=Garden_BOTTOM OFFSET=3.2m WIDTH=3m\n"), "PLOT_NO_DRIVEWAY"), []);
});

test("PLOT, GATE and WALKWAY turn with the plan", () => {
  const turned = orientSource(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m"), 1);
  assert.match(turned, /^PLOT NAME=Garden X=\[0,4\] Y=\[0,3\]$/m);
  assert.match(turned, /^WALKWAY NAME=Path X=\[0,1\] Y=\[1,2\]$/m);
  assert.match(turned, /^GATE WALL=Garden_LEFT OFFSET=6000mm WIDTH=1m$/m);
  assert.match(turned, /^TREE WALL=Garden_RIGHT OFFSET=7000mm PADDING=1m WIDTH=4m$/m);
  assert.deepEqual(warnings(turned), []);
  // A side's own fence turns with it: the street fence on the bottom goes to the left, and a mirror swaps left and right.
  const fenced = garden().replace("Y=[0,4]", "Y=[0,4] FENCE=SOLID FENCE_BOTTOM=OPEN FENCE_LEFT=OPEN");
  assert.match(orientSource(fenced, 1), /^PLOT NAME=Garden X=\[0,4\] Y=\[0,3\] FENCE=SOLID FENCE_LEFT=OPEN FENCE_TOP=OPEN$/m);
  assert.match(orientSource(fenced, 0, true), /^PLOT NAME=Garden X=\[0,3\] Y=\[0,4\] FENCE=SOLID FENCE_BOTTOM=OPEN FENCE_RIGHT=OPEN$/m);
});

// ---------- plants ----------

test("plants are placed from the fence and stay off the house: the fix gives PADDING", () => {
  assert.deepEqual(errors(garden("TREE WALL=Garden_BOTTOM OFFSET=5m PADDING=4m WIDTH=4m", "FLOWERS WALL=Garden_LEFT OFFSET=7m PADDING=2m WIDTH=2m DEPTH=1.5m")), [
    ["FURNITURE_OUTSIDE_ROOM", "TREE on Garden_BOTTOM (OFFSET 5m, WIDTH 4m) stands on House, part of the house (its trunk). Furniture on PLOT Garden stands on its land, round the house. Make PADDING at most 3450mm, or move it along the fence."],
    ["FURNITURE_OUTSIDE_ROOM", "FLOWERS on Garden_LEFT (OFFSET 7m, WIDTH 2m) stands on House, part of the house. Furniture on PLOT Garden stands on its land, round the house. Make PADDING at most 1150mm, or move it along the fence."]
  ]);
});

test("a tree's trunk stands on the ground; furniture may stand under its crown", () => {
  assert.deepEqual(warnings(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m", "LOUNGER WALL=Garden_TOP OFFSET=2.7m PADDING=1m WIDTH=700mm")), [[
    "FURNITURE_OVERLAP",
    "The sun lounger in the garden overlaps the tree by 400 x 100mm. Move it: PADDING=900mm."
  ]]);
});

test("plants grow on the plot; only outdoor furniture stands there", () => {
  assert.deepEqual(warnings(garden(
    "TREE WALL=Patio_TOP OFFSET=1m WIDTH=2m",
    "BUSH WALL=House_TOP OFFSET=1m WIDTH=1m",
    "BED WALL=Garden_TOP OFFSET=1m WIDTH=1.4m",
    "CAR WALL=Garden_RIGHT OFFSET=14m PADDING=300mm WIDTH=1.8m"
  )), [
    ["MISPLACED_FIXTURE", "A tree stands on Patio, a terrace. A tree grows in the ground: place it on the plot from its fence, for example WALL=Garden_TOP, clear of the house and its terraces."],
    ["MISPLACED_FIXTURE", "A bush stands in House, indoors. A bush grows in the ground: place it on the plot from its fence, for example WALL=Garden_TOP, clear of the house and its terraces."],
    ["MISPLACED_FIXTURE", "The bed in the garden stands out in the open. Only plants and outdoor furniture belong in the garden (TREE, BUSH, FLOWERS, BARBECUE, LOUNGER, POOL, TABLE, BENCH): put the bed in a room."],
    ["MISPLACED_FIXTURE", "The car in the garden stands out in the open. A car parks in a carport or a GARAGE: park it there."]
  ]);
});

test("without a plot, plants say to add one", () => {
  assert.deepEqual(diagnostics(plan(
    "GRID LINES_X=[6m] LINES_Y=[4m,8m]",
    "ROOM NAME=House X=[0,1] Y=[0,1]",
    "TERRACE NAME=Patio X=[0,1] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm",
    "FLOWERS WALL=Patio_TOP OFFSET=1m WIDTH=2m"
  ), "MISPLACED_FIXTURE"), [[
    "MISPLACED_FIXTURE",
    "A flower bed stands on Patio, a terrace. Flowers grow in the ground: add a PLOT round the house, NAME=Garden X=[..] Y=[..], and place it from its fence, WALL=Garden_TOP."
  ]]);
});

test("a tree or a bush is round, WIDTH across, and takes no DEPTH", () => {
  const parsed = parsePlan(garden("TREE WALL=Garden_TOP OFFSET=0mm WIDTH=4m DEPTH=3m", "BUSH WALL=Garden_TOP OFFSET=5m WIDTH=1m DEPTH=1m"));
  assert.deepEqual(parsed.diagnostics.map((diagnostic) => [diagnostic.code, diagnostic.message]), [
    ["UNKNOWN_PARAMETER", "A TREE is round, WIDTH across, so it takes no DEPTH. Remove DEPTH and give the crown's width as WIDTH."],
    ["UNKNOWN_PARAMETER", "A BUSH is round, WIDTH across, so it takes no DEPTH. Remove DEPTH."]
  ]);
});

// ---------- barbecues ----------

test("a barbecue keeps 600mm from the house wall: PADDING counts from the wall's outer face, the patio's edge", () => {
  // Nearer than 3m it is BARBECUE_NEAR_HOUSE too. The patio's ground reaches 350mm past its grid line on its open left side, so OFFSET counts from there.
  const message = [[
    "CLEARANCE_INTO_WALL",
    "The barbecue on Patio stands right against the wall behind it. Keep 600mm free there so nothing near it can catch fire. The house wall counts too: make PADDING at least 600mm."
  ]];
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Patio_BOTTOM OFFSET=1.4m WIDTH=1.4m"), "CLEARANCE_INTO_WALL"), message);
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Patio_BOTTOM OFFSET=1.4m PADDING=300mm WIDTH=1.4m"), "CLEARANCE_INTO_WALL"), [[
    "CLEARANCE_INTO_WALL",
    "The barbecue on Patio is 300mm from the wall behind it. Keep 600mm free there so nothing near it can catch fire. The house wall counts too: make PADDING at least 600mm."
  ]]);
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Patio_BOTTOM OFFSET=1.4m PADDING=600mm WIDTH=1.4m"), "CLEARANCE_INTO_WALL"), []);
  assert.deepEqual(diagnostics(garden("BARBECUE WALL=Patio_BOTTOM OFFSET=1.4m PADDING=600mm WIDTH=1.4m"), "BARBECUE_NEAR_HOUSE"), [[
    "BARBECUE_NEAR_HOUSE",
    "The barbecue on Patio stands 0.6m from the outer wall of House, and 0.95m from the door between Patio and House: its smoke blows in at the windows and doors, and its heat reaches the wall. Move it 2.4m further from the house, 3m from its walls (fire services ask 10ft)."
  ]]);
});

test("nothing that burns stands by a barbecue: a bush, or a tree's crown overhead", () => {
  assert.deepEqual(warnings(garden(
    "TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m",
    "BARBECUE WALL=Garden_TOP OFFSET=5.2m PADDING=1m WIDTH=600mm",
    "BUSH WALL=Garden_TOP OFFSET=6m PADDING=1m WIDTH=1m"
  )), [
    ["CLEARANCE_BLOCKED", "The tree in the garden is 200mm from the left side of the barbecue. Keep 600mm free there so nothing near it can catch fire."],
    ["CLEARANCE_BLOCKED", "The bush in the garden is 200mm from the right side of the barbecue. Keep 600mm free there so nothing near it can catch fire. Move the barbecue: OFFSET=4800mm."]
  ]);
});

test("a barbecue is not indoors or under a carport's roof", () => {
  assert.deepEqual(diagnostics(plan(
    "GRID LINES_X=[6m] LINES_Y=[4m,10m]",
    "ROOM NAME=House X=[0,1] Y=[0,1]",
    "TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END",
    "BARBECUE WALL=House_TOP OFFSET=1m PADDING=200mm WIDTH=600mm",
    "BARBECUE WALL=Carport_RIGHT OFFSET=1m WIDTH=600mm"
  ), "MISPLACED_FIXTURE"), [
    ["MISPLACED_FIXTURE", "The barbecue stands in House, indoors. Its smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot, away from the house wall."],
    ["MISPLACED_FIXTURE", "The barbecue stands in Carport, under the carport's roof. Its smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot, away from the house wall."]
  ]);
});

test("PLOT, GATE and WALKWAY belong on the first storey", () => {
  const source = plan(
    "GRID LINES_X=[3m,9m,12m] LINES_Y=[6m,10m,20m]",
    "STOREY NAME=Ground",
    "ROOM NAME=House X=[1,2] Y=[1,2]",
    "STOREY NAME=Upper",
    "PLOT NAME=Garden X=[0,3] Y=[0,3]"
  );
  assert.deepEqual(errors(source).filter(([code]) => code === "PLOT_NOT_ON_FIRST_STOREY"), [[
    "PLOT_NOT_ON_FIRST_STOREY",
    "PLOT is on storey Upper, but the plot is the ground the house stands on. Move this line under STOREY NAME=Ground."
  ]]);
});

// ---------- tree and bush types ----------

test("TREE TYPE and BUSH TYPE say what kind of plant; DECIDUOUS is the default and is not kept", () => {
  const source = garden(
    "TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m",
    "TREE WALL=Garden_TOP OFFSET=6m PADDING=1m WIDTH=3m TYPE=CONIFER",
    "TREE WALL=Garden_LEFT OFFSET=14m PADDING=300mm WIDTH=2.5m TYPE=FRUIT",
    "TREE WALL=Garden_RIGHT OFFSET=14m PADDING=300mm WIDTH=2.5m TYPE=BIRCH",
    "TREE WALL=Garden_BOTTOM OFFSET=0 PADDING=0 WIDTH=3m TYPE=PALM",
    "BUSH WALL=Garden_LEFT OFFSET=8m PADDING=300mm WIDTH=1.2m TYPE=EVERGREEN",
    "BUSH WALL=Garden_RIGHT OFFSET=8m PADDING=300mm WIDTH=1.2m TYPE=FLOWERING",
    "BUSH WALL=Garden_RIGHT OFFSET=10m PADDING=300mm WIDTH=1.2m TYPE=DECIDUOUS"
  );
  assert.deepEqual(warnings(source), []);
  const types = resolve(source).furniture.map((item) => [item.type, item.plantType]);
  assert.deepEqual(types, [["TREE", undefined], ["TREE", "CONIFER"], ["TREE", "FRUIT"], ["TREE", "BIRCH"], ["TREE", "PALM"], ["BUSH", "EVERGREEN"], ["BUSH", "FLOWERING"], ["BUSH", undefined]]);
});

test("an unknown TYPE lists the types, suggests the closest, and turns a tree's common name into its TYPE", () => {
  assert.deepEqual(errors(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m TYPE=CONIFR")), [[
    "INVALID_PARAMETER", "TREE TYPE must be DECIDUOUS, CONIFER, BIRCH, FRUIT or PALM; DECIDUOUS is the default. Did you mean CONIFER?"
  ]]);
  assert.deepEqual(errors(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m TYPE=PINE")), [[
    "INVALID_PARAMETER", "TREE TYPE must be DECIDUOUS, CONIFER, BIRCH, FRUIT or PALM; DECIDUOUS is the default. Write TYPE=CONIFER for a pine."
  ]]);
  assert.deepEqual(errors(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m TYPE=APPLE")), [[
    "INVALID_PARAMETER", "TREE TYPE must be DECIDUOUS, CONIFER, BIRCH, FRUIT or PALM; DECIDUOUS is the default. Write TYPE=FRUIT for an apple."
  ]]);
  assert.deepEqual(errors(garden("BUSH WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=1m TYPE=LILAC")), [[
    "INVALID_PARAMETER", "BUSH TYPE must be DECIDUOUS, EVERGREEN or FLOWERING; DECIDUOUS is the default. Write TYPE=FLOWERING for a lilac."
  ]]);
  // A bush is not a tree: a tree's TYPE on a bush is wrong, and the other way round.
  assert.equal(errors(garden("BUSH WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=1m TYPE=CONIFER"))[0][0], "INVALID_PARAMETER");
  assert.equal(errors(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m TYPE=EVERGREEN"))[0][1].endsWith("Write TYPE=CONIFER for an evergreen."), true);
  // Other furniture takes no TYPE.
  assert.equal(errors(garden("BARBECUE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=600mm TYPE=GAS"))[0][0], "UNKNOWN_PARAMETER");
});

test("a tree's TYPE turns with the plan", () => {
  const turned = orientSource(garden("TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m TYPE=CONIFER"), 1);
  assert.match(turned, /^TREE WALL=Garden_RIGHT OFFSET=7000mm PADDING=1m WIDTH=4m TYPE=CONIFER$/m);
});
