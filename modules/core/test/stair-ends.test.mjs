// node --test modules/core/test/*.test.mjs (after npm run build) — STAIR_WRONG_END: where a stair is stepped on and off.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolveSource } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

function wrongEnds(source) {
  const parsed = parseLines(source);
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
  assert.match(warnings[0].message, /^On Ground, the way onto Stair \(UP=RIGHT\) is not at its foot/);
  assert.ok(warnings[0].message.includes(`within one tread (${Math.round(going)}mm) of the first step`), warnings[0].message);
});

test("a side opening beside the first tread reaches the foot", () => {
  // Its middle, 150mm from the wall at the foot, is over the first tread.
  assert.deepEqual(wrongEnds(straight(["OPENING WALL=Stair_BOTTOM OFFSET=0mm WIDTH=300mm"], [HEAD])).warnings, []);
});

test("a straight stair left upstairs through the middle of its side warns: that is a drop to the storey below", () => {
  const { warnings } = wrongEnds(straight([FOOT], ["OPENING BETWEEN=[Above,Stair] WIDTH=900mm AT=CENTER"]));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /^On Upper, the way off Stair \(UP=RIGHT\) is not at its head/);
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
  assert.match(warnings[0].message, /^On Ground, the way onto Stair \(UP=RIGHT SHAPE=U TURN=RIGHT\) is not at its foot .* Its foot is at the LEFT end of its TOP half:/);
});

test("a U stair's side openings count only beside the first step, below, and the last step, above", () => {
  assert.deepEqual(wrongEnds(u(["OPENING WALL=Stair_TOP OFFSET=0mm WIDTH=300mm"], [U_HEAD])).warnings, []);
  assert.deepEqual(wrongEnds(u([U_FOOT], ["OPENING WALL=Stair_BOTTOM OFFSET=0mm WIDTH=300mm"])).warnings, []);
  // Upstairs, the middle of the second flight's side is above its steps, and the first flight's side is the stairwell.
  const middle = wrongEnds(u([U_FOOT], ["OPENING BETWEEN=[UpSouth,Stair] WIDTH=900mm AT=CENTER"])).warnings;
  assert.equal(middle.length, 1);
  assert.match(middle[0].message, /^On Upper, the way off Stair .* is not at its head .* Its head is at the LEFT end of its BOTTOM half:/);
  assert.equal(wrongEnds(u([U_FOOT], ["OPENING WALL=Stair_TOP OFFSET=0mm WIDTH=300mm"])).warnings.length, 1);
});

// STAIR_ENDS_AT_WALL: a foot or head with a solid wall across it. A stair in the middle of a 3 x 3 grid of rooms, so that
// each of its four sides borders one room. The stair is `length` along x and `across` along y, before its walls.
const SIDES = { left: "West", right: "East", top: "North", bottom: "South" };
const around = (stair, below, above, { length = 3300, across = 2300 } = {}) => {
  const rooms = (up) => ({
    [`room:West${up}`]: { x: [0, 1], y: [0, 3] }, [`room:East${up}`]: { x: [2, 3], y: [0, 3] },
    [`room:South${up}`]: { x: [1, 2], y: [0, 1] }, [`room:North${up}`]: { x: [1, 2], y: [2, 3] }
  });
  const openings = (up, given) => Object.fromEntries(given.map(({ side, ...rest }) => [`opening:${SIDES[side]}${up}-Stair`, rest.offset === undefined ? { between: [`${SIDES[side]}${up}`, "Stair"], ...rest } : { wall: `Stair.${side}`, ...rest }]));
  // What is on a side of the stair is written in it, on its own storey.
  const between = below.filter(({ offset }) => offset === undefined);
  const inStair = Object.fromEntries(below.filter(({ offset }) => offset !== undefined).map(({ side, ...rest }) => [`opening:${side}`, { wall: side, ...rest }]));
  const source = { version: "1.0", "plan:House": {
    grid: { lines_x: [3000, 3000 + length, 6000 + length], lines_y: [3000, 3000 + across, 6000 + across] },
    "storey:Ground": { level: 0, height: 3000, ...rooms(""), "stair:Stair": { x: [1, 2], y: [1, 2], ...stair, ...inStair }, ...openings("", between) },
    "storey:Upper": { level: 1, height: 3000, ...rooms("Up"), ...openings("Up", above) }
  } };
  const { plan } = resolveSource(JSON.stringify(source));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan.diagnostics.filter(({ code }) => code === "STAIR_ENDS_AT_WALL" || code === "STAIR_WRONG_END").map(({ code, message }) => `${code} ${message}`);
};
const L = { up: "left", shape: "l", turn: "left" };
const C = { up: "left", shape: "c", turn: "left", width: 800 };
const at = (side, where, width = 900) => ({ side, width, at: where });

test("an L whose head is at a solid wall warns, though the opening is on the floor inside it", () => {
  // The foot faces the opening in the right wall; the head is at the bottom end of the left side.
  const [message, ...more] = around({ ...L, width: 925 }, [at("right", "center", 2100)], [at("right", "center", 2100)]);
  assert.deepEqual(more, []);
  assert.match(message, /^STAIR_ENDS_AT_WALL On Upper, Stair \("up":"left","shape":"l","turn":"left"\) ends at a wall\. Its head is at the bottom end of the flight along its left side, and the wall across it is solid/);
  assert.match(message, /at least 400 mm of the flight's 925 mm free, or make the stair 925 mm or more shorter there/);
});

test("an L with an opening across each end is clean, and one whose foot is at a wall warns", () => {
  const head = at("bottom", "start", 800);
  assert.deepEqual(around(L, [at("right", "end")], [head]), []);
  const [message, ...more] = around(L, [at("right", "start")], [head]);
  assert.deepEqual(more, []);
  assert.match(message, /^STAIR_ENDS_AT_WALL On Ground, .* starts at a wall\. Its foot is at the right end of the flight along its top side, .* so you step onto the first tread/);
});

test("an L is judged the same whichever way it is turned", () => {
  const sides = ["left", "top", "right", "bottom"];
  for (const up of sides) {
    for (const turn of ["left", "right"]) {
      const start = sides[(sides.indexOf(up) + 2) % 4];
      // Turning right goes clockwise, which is the order of the sides.
      const across = sides[(sides.indexOf(up) + (turn === "right" ? 1 : 3)) % 4];
      const whole = (side) => [at(side, "center", 3100)];
      const stair = { up, shape: "l", turn };
      const size = { length: 3300, across: 3300 };
      assert.deepEqual(around(stair, whole(start), whole(across), size), [], `${up} ${turn}`);
      const swapped = around(stair, whole(across), whole(start), size);
      assert.deepEqual(swapped.map((message) => message.slice(0, 28)), ["STAIR_ENDS_AT_WALL On Ground", "STAIR_ENDS_AT_WALL On Upper,"], `${up} ${turn}`);
    }
  }
});

test("a C is free with its foot and head at the end it starts from, and warns with openings only between them", () => {
  const size = { across: 3300 };
  assert.deepEqual(around(C, [at("right", "end", 800)], [at("right", "start", 800)], size), []);
  const messages = around(C, [at("right", "center", 700)], [at("right", "center", 700)], size);
  assert.equal(messages.length, 2);
  assert.match(messages[0], /^STAIR_ENDS_AT_WALL On Ground, .* Its foot is at the right end of the flight along its top side,/);
  assert.match(messages[1], /^STAIR_ENDS_AT_WALL On Upper, .* Its head is at the right end of the flight along its bottom side,/);
});

test("one opening in the middle of a U's end serves both flights", () => {
  assert.deepEqual(around({ up: "left", turn: "left" }, [at("right", "center")], [at("right", "center")]), []);
});

test("an opening that leaves less than 400mm of the flight free warns, with what it leaves", () => {
  // The first flight takes the top 900mm of the right wall, 2200mm long between the faces of the walls.
  const opening = (free) => [{ side: "right", offset: 1300 - 900 + free, width: 900 }];
  const head = [at("bottom", "start", 800)];
  assert.deepEqual(around(L, opening(400), head), []);
  const [message] = around(L, opening(390), head);
  assert.match(message, /^STAIR_ENDS_AT_WALL .* the wall across it leaves only 390 mm of the flight's 900 mm open/);
});

test("an opening made beside the first or last tread, in the flight's side, is a way on or off", () => {
  const start = { side: "top", width: 300 };
  // An L climbing left along the top: beside its first tread, at the right end of its top side, and beside its last, at the bottom end of its left side.
  assert.deepEqual(around(L, [{ ...start, at: "end" }], [{ side: "left", width: 300, at: "start" }]), []);
  assert.deepEqual(around({ up: "left" }, [{ ...start, at: "end" }], [{ ...start, at: "start" }], { length: 4300, across: 1200 }), []);
  assert.deepEqual(around({ up: "left", turn: "left" }, [{ ...start, at: "end" }], [{ ...start, side: "bottom", at: "end" }]), []);
});

test("a stair entered and left away from its ends gets STAIR_WRONG_END alone", () => {
  const messages = around({ up: "left" }, [at("top", "center")], [at("top", "center")], { length: 4300, across: 1200 });
  assert.deepEqual(messages.map((message) => message.split(" ")[0]), ["STAIR_WRONG_END", "STAIR_WRONG_END"]);
});
