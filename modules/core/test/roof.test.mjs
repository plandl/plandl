// node --test modules/core/test/*.test.mjs (after npm run build) — ROOF: parsing, defaults, and the roof checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines } from "@plandl/core/internal";
import { gableEdges, resolvePlan, roofOf, roofOutlines, storeyPlan } from "@plandl/core/internal";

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
  assert.deepEqual(before.map(([code]) => code), ["DEFINITION_BEFORE_STOREY"]);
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
  assert.deepEqual(found, [["ROOF_NOTHING_TO_COVER", "ROOF on STOREY Ground covers nothing: STOREY Upper stands over all of it. Move the ROOF line under STOREY Upper, or remove it."]]);
});

test("orient turns a shed roof's DOWN and the sides of its GABLES with the plan", () => {
  const turned = orientSource(plan(...BOX, "ROOF TYPE=GABLE GABLES=[Room_LEFT,Room_RIGHT] # the short ends"), 1);
  assert.match(turned, /^ROOF TYPE=GABLE GABLES=\[Room_TOP,Room_BOTTOM\] # the short ends$/m);
  assert.deepEqual(problems(turned), []);
  assert.match(orientSource(plan(...BOX, "ROOF TYPE=SHED DOWN=LEFT"), 0, true), /^ROOF TYPE=SHED DOWN=RIGHT$/m);
  assert.match(orientSource(plan(...BOX, "ROOF TYPE=SHED DOWN=LEFT"), 3), /^ROOF TYPE=SHED DOWN=BOTTOM$/m);
});
