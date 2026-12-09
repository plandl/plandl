// node --test modules/core/test/*.test.mjs (after npm run build) — STAIR_WRONG_END: where a stair is stepped on and off.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

function wrongEnds(source) {
  const parsed = parsePlan(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, [], "the test plan must resolve without errors");
  const stair = plan.stairs.find((space) => space.stair.part === "BOTTOM");
  return { going: stair.stair.going, warnings: plan.diagnostics.filter((diagnostic) => diagnostic.code === "STAIR_WRONG_END") };
}

// A straight stair 4m long (3.9m clear), rising right, with a room below its bottom side on both storeys.
// Its foot is the left end, from the hall; its head is the right end, onto the landing upstairs.
const straight = (ground, upper) => [
  "VERSION 1.0",
  "GRID LINES_X=[3m,7m,10m] LINES_Y=[2m,3.2m]",
  "STOREY NAME=Ground HEIGHT=3m",
  "ROOM NAME=Hall X=[0,1] Y=[0,2]",
  "ROOM NAME=Below X=[1,2] Y=[0,1]",
  "ROOM NAME=East X=[2,3] Y=[0,2]",
  "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=RIGHT",
  ...ground,
  "STOREY NAME=Upper HEIGHT=3m",
  "ROOM NAME=West X=[0,1] Y=[0,2]",
  "ROOM NAME=Above X=[1,2] Y=[0,1]",
  "ROOM NAME=Landing X=[2,3] Y=[0,2]",
  ...upper
].join("\n") + "\n";

const FOOT = "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm";
const HEAD = "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm";

test("a straight stair entered and left through the walls across its ends is clean", () => {
  assert.deepEqual(wrongEnds(straight([FOOT], [HEAD])).warnings, []);
});

test("a straight stair entered through the middle of its side warns, with the tread depth to keep within", () => {
  // The old rule let any opening in the first half through: this one opens onto the steps halfway up the flight.
  const { going, warnings } = wrongEnds(straight(["OPENING BETWEEN=[Below,Stair] WIDTH=900mm AT=CENTER"], [HEAD]));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /^On Ground, Stair \(UP=RIGHT\) is entered only away from its foot/);
  assert.ok(warnings[0].message.includes(`within one tread (${Math.round(going)}mm) of the first step`), warnings[0].message);
});

test("a side opening beside the first tread reaches the foot", () => {
  // Its middle, 150mm from the wall at the foot, is over the first tread.
  assert.deepEqual(wrongEnds(straight(["OPENING WALL=Stair_BOTTOM OFFSET=0mm WIDTH=300mm"], [HEAD])).warnings, []);
});

test("a straight stair left upstairs through the middle of its side warns: that is a drop to the storey below", () => {
  const { warnings } = wrongEnds(straight([FOOT], ["OPENING BETWEEN=[Above,Stair] WIDTH=900mm AT=CENTER"]));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /^On Upper, Stair \(UP=RIGHT\) is left only away from its head/);
  assert.match(warnings[0].message, /of the last step; or change UP\.$/);
});

test("a side opening beside the last tread reaches the head", () => {
  // 3.9m clear: the opening's middle is 150mm short of the far end, over the last tread.
  assert.deepEqual(wrongEnds(straight([FOOT], ["OPENING WALL=Stair_BOTTOM OFFSET=3600mm WIDTH=300mm"])).warnings, []);
});

// A half-turn stair 4m long and 2.2m wide (two 1.05m flights), rising right and turning right, between a room below
// and a room above on both storeys. Foot: the left end of its top half. Head: the left end of its bottom half.
const u = (ground, upper) => [
  "VERSION 1.0",
  "GRID LINES_X=[1.5m,5.5m] LINES_Y=[1m,3.2m,5m]",
  "STOREY NAME=Ground HEIGHT=3m",
  "ROOM NAME=South X=[0,2] Y=[0,1]",
  "ROOM NAME=Hall X=[0,1] Y=[1,2]",
  "ROOM NAME=North X=[0,2] Y=[2,3]",
  "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=RIGHT TURN=RIGHT",
  ...ground,
  "STOREY NAME=Upper HEIGHT=3m",
  "ROOM NAME=UpSouth X=[0,2] Y=[0,1]",
  "ROOM NAME=Landing X=[0,1] Y=[1,2]",
  "ROOM NAME=UpNorth X=[0,2] Y=[2,3]",
  ...upper
].join("\n") + "\n";

const U_FOOT = "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm AT=END";
const U_HEAD = "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=START";

test("a U stair entered at the end of its first flight and left at the end of its second is clean", () => {
  assert.deepEqual(wrongEnds(u([U_FOOT], [U_HEAD])).warnings, []);
});

test("a U stair entered through the side of its first flight, over its first steps, warns", () => {
  // The two-storey example's old opening: 1m wide, 100mm from the wall at the foot, onto steps 1 to 4.
  const { warnings } = wrongEnds(u(["OPENING WALL=Stair_TOP OFFSET=100mm WIDTH=1000mm"], [U_HEAD]));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /^On Ground, Stair \(UP=RIGHT SHAPE=U TURN=RIGHT\) is entered only away from its foot, .* Its foot is at the LEFT end of its TOP half:/);
});

test("a U stair's side openings count only beside the first step, below, and the last step, above", () => {
  assert.deepEqual(wrongEnds(u(["OPENING WALL=Stair_TOP OFFSET=0mm WIDTH=300mm"], [U_HEAD])).warnings, []);
  assert.deepEqual(wrongEnds(u([U_FOOT], ["OPENING WALL=Stair_BOTTOM OFFSET=0mm WIDTH=300mm"])).warnings, []);
  // Upstairs, the middle of the second flight's side is above its steps, and the first flight's side is the stairwell.
  const middle = wrongEnds(u([U_FOOT], ["OPENING BETWEEN=[UpSouth,Stair] WIDTH=900mm AT=CENTER"])).warnings;
  assert.equal(middle.length, 1);
  assert.match(middle[0].message, /^On Upper, Stair .* is left only away from its head, .* Its head is at the LEFT end of its BOTTOM half:/);
  assert.equal(wrongEnds(u([U_FOOT], ["OPENING WALL=Stair_TOP OFFSET=0mm WIDTH=300mm"])).warnings.length, 1);
});
