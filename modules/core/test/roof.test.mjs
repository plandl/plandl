// node --test modules/core/test/*.test.mjs (after npm run build) — ROOF: parsing, defaults, and the roof checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines } from "@plandl/core/internal";
import { gableEdges, resolvePlan, roofOf, roofOutlines, storeyPlan } from "@plandl/core/internal";
import { roofShapes } from "@plandl/core/geometry";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** Every error and every ROOF diagnostic, as [code, message] pairs. */
function problems(source) {
  return resolve(source).diagnostics
    .filter((diagnostic) => diagnostic.severity === "error" || diagnostic.code.startsWith("ROOF"))
    .map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

// One 8 x 5m room.
const BOX = [
  "GRID LINES_X=[8m] LINES_Y=[5m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1.2m",
  "DOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=900mm AT=CENTER"
];

// A two-storey block (X 0-6m) with a single-storey wing (X 6-11m): the wing's roof leans on the upper storey. (It has
// no stair, so check warns that the upper storey cannot be reached; only errors and ROOF codes are compared here.)
const WING = [
  "GRID LINES_X=[6m,11m] LINES_Y=[5m]",
  "STOREY NAME=Ground",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]"
];

test("ROOF reads its type, pitch, overhang, side and gables, and fills in the defaults", () => {
  assert.deepEqual(resolve(plan(...BOX)).roofs, undefined);
  assert.deepEqual(roofOf(resolve(plan(...BOX))), { type: "HIP", pitch: 35, overhang: 400, gables: [], location: { line: 0, column: 0 } });
  const strip = ({ location, ...roof }) => roof;
  assert.deepEqual(resolve(plan(...BOX, "ROOF")).roofs.map(strip), [{ type: "HIP", pitch: 35, overhang: 400, gables: [] }]);
  assert.deepEqual(resolve(plan(...BOX, "ROOF TYPE=SHED DOWN=LEFT")).roofs.map(strip), [{ type: "SHED", pitch: 10, overhang: 400, down: "LEFT", gables: [] }]);
  assert.deepEqual(resolve(plan(...BOX, "ROOF TYPE=SHED")).roofs.map(strip), [{ type: "SHED", pitch: 10, overhang: 400, down: "BOTTOM", gables: [] }]);
  assert.deepEqual(resolve(plan(...BOX, "ROOF TYPE=FLAT")).roofs.map(strip), [{ type: "FLAT", pitch: 0, overhang: 0, gables: [] }]);
  assert.deepEqual(resolve(plan(...BOX, "ROOF TYPE=GABLE PITCH=42.5 OVERHANG=0.6m GABLES=[Room_LEFT,Room_RIGHT]")).roofs.map(strip), [{
    type: "GABLE",
    pitch: 42.5,
    overhang: 600,
    gables: [{ wall: "Room_LEFT", room: "Room", side: "LEFT" }, { wall: "Room_RIGHT", room: "Room", side: "RIGHT" }]
  }]);
  assert.deepEqual(problems(plan(...BOX, "ROOF TYPE=GABLE GABLES=[Room_LEFT,Room_RIGHT]")), []);
});

test("a ROOF belongs to the storey it is written under, one per storey", () => {
  const source = plan(...WING, "ROOF TYPE=SHED PITCH=8", "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]", "ROOF TYPE=GABLE");
  const resolved = resolve(source);
  assert.deepEqual(resolved.roofs.map((roof) => [roof.storey, roof.type]), [["Ground", "SHED"], ["Upper", "GABLE"]]);
  assert.deepEqual(storeyPlan(resolved, "Upper").roofs.map((roof) => roof.type), ["GABLE"]);
  assert.equal(roofOf(resolved, "Upper").type, "GABLE");
  const twice = problems(plan(...BOX, "ROOF", "ROOF TYPE=FLAT"));
  assert.deepEqual(twice.map(([code]) => code), ["DUPLICATE_ROOF"]);
  assert.match(twice[0][1], /The plan already has a ROOF on line 6/);
  const before = problems(plan("GRID LINES_X=[6m] LINES_Y=[5m]", "ROOF", "STOREY NAME=Ground", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]"));
  assert.deepEqual(before.map(([code]) => code), ["PART_OUTSIDE_STOREY"]);
});

test("parameters that do not fit the type, and values out of range, are errors that say what to write", () => {
  const codes = (line) => problems(plan(...BOX, line));
  assert.deepEqual(codes("ROOF TYPE=FLAT PITCH=5 GABLES=[Room_LEFT]"), [["CONFLICTING_PARAMETERS", "ROOF TYPE=FLAT takes no PITCH or GABLES: a flat roof stops at its parapet, with no slope or eaves. Remove PITCH and GABLES."]]);
  assert.deepEqual(codes("ROOF TYPE=SHED GABLES=[Room_LEFT]"), [["CONFLICTING_PARAMETERS", "ROOF TYPE=SHED takes no GABLES: a shed roof's sides are gables already. Remove GABLES."]]);
  assert.deepEqual(codes("ROOF DOWN=LEFT"), [["CONFLICTING_PARAMETERS", "ROOF TYPE=HIP takes no DOWN: DOWN is the side a SHED roof falls towards. Remove DOWN, or write TYPE=SHED."]]);
  assert.deepEqual(codes("ROOF TYPE=MANSARD").map(([code]) => code), ["INVALID_PARAMETER"]);
  assert.deepEqual(codes("ROOF PITCH=30mm").map(([code]) => code), ["INVALID_PARAMETER"]);
  assert.deepEqual(codes("ROOF PITCH=75"), [["ROOF_PITCH_RANGE", "ROOF PITCH=75 is outside 5 to 60 degrees. Write PITCH=60."]]);
  assert.deepEqual(codes("ROOF PITCH=2"), [["ROOF_PITCH_RANGE", "ROOF PITCH=2 is outside 5 to 60 degrees. Write PITCH=5, or TYPE=FLAT for a flat roof."]]);
  assert.deepEqual(codes("ROOF OVERHANG=1.5m").map(([code]) => code), ["ROOF_OVERHANG_RANGE"]);
  assert.deepEqual(codes("ROOF OVERHANG=0mm"), []);
  assert.deepEqual(codes("ROOF GABLES=[Rom_LEFT]"), [["UNKNOWN_ROOF_WALL", "ROOF GABLES names Rom_LEFT, but there is no Rom here. Did you mean Room_LEFT?"]]);
  assert.deepEqual(codes("ROOF GABLES=[Room_NORTH]").map(([code]) => code), ["INVALID_WALL_REFERENCE"]);
});

test("the roof's outline: eaves to the open air, abutting the storey above", () => {
  const resolved = resolve(plan(...WING, "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]"));
  const outlines = roofOutlines(resolved);
  assert.deepEqual(outlines.map((outline) => [outline.storey, outline.top, outline.rings.length]), [[0, 3000, 1], [1, 6000, 1]]);
  // The wing: its left edge is against the upper storey, the rest is eaves.
  assert.deepEqual([...outlines[0].kinds[0]].sort(), ["abut", "eave", "eave", "eave"]);
  assert.deepEqual(gableEdges(outlines[0], { wall: "Kitchen_RIGHT", room: "Kitchen", side: "RIGHT" }, storeyPlan(resolved, "Ground")).touches, ["eave"]);
  assert.deepEqual(gableEdges(outlines[0], { wall: "Kitchen_LEFT", room: "Kitchen", side: "LEFT" }, storeyPlan(resolved, "Ground")), { eaves: [], touches: ["abut"] });
});

test("a gable stands over an eave, never against the storey above or inside the roof", () => {
  const upper = ["STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]"];
  assert.deepEqual(problems(plan(...WING, "ROOF TYPE=GABLE GABLES=[Kitchen_RIGHT]", ...upper)), []);
  const abut = problems(plan(...WING, "ROOF GABLES=[Kitchen_LEFT]", ...upper));
  assert.deepEqual(abut, [["ROOF_GABLE_NOT_EAVE", "ROOF GABLES names Kitchen_LEFT, but a gable stands over an eave, an outer wall with open air above it, and the storey above stands on it, so the roof leans against that storey's wall there. Name one of the walls along the eaves: Kitchen_BOTTOM, Kitchen_RIGHT, Kitchen_TOP."]]);
  const covered = problems(plan(...WING, "ROOF GABLES=[Living_LEFT]", ...upper));
  assert.deepEqual(covered.map(([code]) => code), ["ROOF_GABLE_NOT_EAVE"]);
  assert.match(covered[0][1], /it is not on the edge of the roof/);
  // A wall on the other storey: say where to write it.
  assert.deepEqual(problems(plan(...WING, "ROOF GABLES=[Bedroom_LEFT]", ...upper)).map(([code]) => code), ["WRONG_STOREY"]);
});

test("two gables may not meet at a corner", () => {
  const found = problems(plan(...BOX, "ROOF TYPE=GABLE GABLES=[Room_LEFT,Room_TOP]"));
  assert.deepEqual(found, [["ROOF_GABLES_ADJACENT", "ROOF GABLES Room_TOP and Room_LEFT meet at the corner at (0m, 5m), and two gables side by side leave that corner of the roof standing up to its full height. Remove one of them from GABLES, so its eave slopes as a hip."]]);
});

test("a ROOF on a storey the storey above covers is a warning that says where to move it", () => {
  const found = problems(plan("GRID LINES_X=[6m] LINES_Y=[5m]", "STOREY NAME=Ground", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "ROOF TYPE=FLAT", "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]"));
  assert.deepEqual(found, [["ROOF_NOTHING_TO_COVER", "ROOF on STOREY Ground covers nothing: storey Upper stands over all of it. Move the ROOF into STOREY NAME=Upper, or remove it."]]);
});

test("orient turns a shed roof's DOWN and the sides of its GABLES with the plan", () => {
  const turned = orientSource(plan(...BOX, "ROOF TYPE=GABLE GABLES=[Room_LEFT,Room_RIGHT] # the short ends"), 1);
  assert.match(turned, /^ROOF TYPE=GABLE GABLES=\[Room_TOP,Room_BOTTOM\] # the short ends$/m);
  assert.deepEqual(problems(turned), []);
  assert.match(orientSource(plan(...BOX, "ROOF TYPE=SHED DOWN=LEFT"), 0, true), /^ROOF TYPE=SHED DOWN=RIGHT$/m);
  assert.match(orientSource(plan(...BOX, "ROOF TYPE=SHED DOWN=LEFT"), 3), /^ROOF TYPE=SHED DOWN=BOTTOM$/m);
});

// A two-storey house with a corner cut off on the slant, the upper storey's cut 50mm longer than the ground storey's: the
// two slanted walls run 13mm apart after 1.5m. The Study (X 1.5-4m, Y 0-2.5m) stands out under it, with a roof of its own.
const SLANTED = [
  "GRID LINES_X=[1500mm,4000mm,4050mm,9000mm] LINES_Y=[2500mm,4000mm,8000mm]",
  "STOREY NAME=Ground",
  "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[0,2] MERGE=[Nook]",
  "ROOM NAME=Nook X=[0,1] Y=[1,2] HALF=TOP_RIGHT",
  "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[2,3]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,4] Y=[0,3]",
  "STOREY NAME=Upper",
  "ROOM NAME=Corner X=[0,3] Y=[0,2] HALF=TOP_RIGHT",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,3] Y=[2,3] MERGE=[Corner]",
  "ROOM NAME=Guest TYPE=BEDROOM X=[3,4] Y=[0,3]"
];
const onGround = (source) => roofOutlines(resolve(source)).filter(({ storey }) => storey === 0).map(({ rings, kinds }) => rings[0].map((p, i) => [Math.round(p.x), Math.round(p.y), kinds[0][i]]));
/** How far the eaves reach past the outline they stand out from, at the furthest, mm. */
const reachOf = (source) => Math.max(...roofShapes(resolve(source)).map(({ shape }) => {
  const box = (points) => ["x", "y"].flatMap((axis) => [-Math.min(...points.map((p) => p[axis])), Math.max(...points.map((p) => p[axis]))]);
  const [outline, eaves] = [box(shape.outline.flat()), box(shape.eaveRings.flatMap((ring) => ring.points))];
  return Math.max(...eaves.map((value, k) => value - outline[k]));
}));

test("the wedge between two slanted walls almost in line gets no roof, and the roof beside it closes where it was", () => {
  const source = plan(...SLANTED);
  // Only the Study's triangle is left, its left wall run on 19mm to the wall it leans on.
  assert.deepEqual(onGround(source), [[[1500, 2519, "eave"], [1500, 0, "eave"], [4050, 0, "abut"]]]);
  // No corner stands out further than a square corner's eaves do: 400mm past walls 350mm out. It was 50m.
  for (const turns of [0, 1, 2, 3]) for (const mirror of [false, true]) {
    assert.ok(reachOf(orientSource(source, turns, mirror)) < 751, `${turns} ${mirror}: ${reachOf(orientSource(source, turns, mirror))}`);
  }
});

test("a roof that is all wedge is no roof", () => {
  // Without the Study only the wedge is left, X 0-1.5m.
  const source = plan(...SLANTED, "ROOF").replace(/^ROOM NAME=Study.*$/m, "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[1,2] MERGE=[Nook]").replace("X=[2,4] Y=[0,3]", "X=[2,4] Y=[1,3]");
  assert.deepEqual(resolve(source).diagnostics.filter(({ severity }) => severity === "error"), []);
  assert.deepEqual(onGround(source), []);
});

test("a slanted wall that leaves a roof wide enough keeps its shape, with a short end where it would run to a needle", () => {
  // The upper storey's cut 300mm longer: 2 degrees between the walls, and 77mm of roof after 1.5m.
  const wider = plan(...SLANTED).replace("4050mm", "4300mm");
  const [outline] = onGround(wider);
  assert.equal(outline.length, 5);
  assert.ok(outline.every(([x]) => x > 900));
  // The eaves of that end stand out as a square corner's do, seen on the slant: 750mm x 1.41. It was 9.8m.
  assert.ok(reachOf(wider) < 1061);
  // 22 degrees is a corner like any other.
  const wide = plan(...SLANTED).replace("4050mm", "7000mm");
  assert.ok(onGround(wide)[0].some(([x, y]) => x === 0 && y === 4000));
});
