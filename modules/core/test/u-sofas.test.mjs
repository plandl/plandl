// U-shaped sofas: "corner" or "chaise" at both ends, "return" one length or one a side, the floor inside and the way in.
import assert from "node:assert/strict";
import test from "node:test";
import { attachedParts } from "../dist/geometry.js";
import { orientPlan, resolveSource } from "../dist/internal.js";

const U = { wall: "top", offset: 800, width: 3400, corner: "both" };
const source = (sofa, more = {}, [x, y] = [5000, 4500]) => JSON.stringify({
  version: "1.0",
  "plan:Home": {
    grid: { lines_x: [x + 100], lines_y: [y + 100] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], door: { wall: "right", offset: 200, width: 900, opening: "outward" }, window: { wall: "left", offset: 500, width: 1500 }, sofa, ...more }
  }
});
const planOf = (...given) => resolveSource(source(...given)).plan;
const sofaOf = (plan) => plan.furniture.find((item) => item.type === "SOFA");
const issues = (plan) => plan.diagnostics.map(({ code, message }) => `${code} ${message}`);
const coffee = (offset, padding, width) => ({ table: { wall: "top", offset, padding, width, depth: 500, type: "coffee" } });

test("a side at both ends makes a U, each with its default length", () => {
  const plan = planOf(U);
  assert.deepEqual(issues(plan), []);
  const sofa = sofaOf(plan);
  assert.deepEqual(sofa.wing, { shape: "CORNER", at: "START", reach: 1700 });
  assert.deepEqual(sofa.otherWing, { shape: "CORNER", at: "END", reach: 1700 });
  assert.equal(attachedParts(sofa).length, 2);
  const chaise = sofaOf(planOf({ ...U, corner: undefined, chaise: "both" }));
  assert.deepEqual([chaise.wing.shape, chaise.otherWing.shape, chaise.wing.reach, chaise.otherWing.reach], ["CHAISE", "CHAISE", 1600, 1600]);
});

test("a corner at one end and a chaise at the other, either way round, each as long as written", () => {
  const sofa = sofaOf(planOf({ ...U, corner: "start", chaise: "end", return: [2200, 1500] }));
  assert.deepEqual([sofa.wing, sofa.otherWing], [{ shape: "CORNER", at: "START", reach: 2200 }, { shape: "CHAISE", at: "END", reach: 1500 }]);
  const other = sofaOf(planOf({ ...U, corner: "end", chaise: "start" }));
  assert.deepEqual([other.wing, other.otherWing], [{ shape: "CHAISE", at: "START", reach: 1600 }, { shape: "CORNER", at: "END", reach: 1700 }]);
  const one = sofaOf(planOf({ ...U, return: 1500 }));
  assert.deepEqual([one.wing.reach, one.otherWing.reach], [1500, 1500]);
});

test("a sofa with one side is as it was", () => {
  const sofa = sofaOf(planOf({ ...U, corner: "end" }));
  assert.deepEqual(sofa.wing, { shape: "CORNER", at: "END", reach: 1700 });
  assert.equal("otherWing" in sofa, false);
  assert.deepEqual(sofa.clearance.map(({ where }) => where), ["FRONT"]);
});

test("what a U cannot be is refused with what to write", () => {
  const refused = (sofa, code, pattern) => {
    const found = issues(planOf(sofa));
    assert.ok(found.some((issue) => issue.startsWith(code) && pattern.test(issue)), found.join("\n"));
  };
  refused({ ...U, width: 2300 }, "INVALID_PARAMETER", /leaves 500 mm between the sides, and legs need 600 mm\. Make "width" at least 2400 mm/);
  refused({ ...U, chaise: "end" }, "CONFLICTING_PARAMETERS", /both name the sofa's end/);
  refused({ ...U, corner: "start", return: [1500, 1500] }, "INVALID_PARAMETER", /a side at its start only/);
  refused({ ...U, return: [1500, 1500, 1500] }, "INVALID_PARAMETER", /two, \[start,end\]/);
  refused({ ...U, return: [1700, 800] }, "INVALID_PARAMETER", /800 mm must be deeper than the sofa's "depth" 900 mm/);
  refused({ ...U, return: [1500, 4600] }, "FURNITURE_OUTSIDE_ROOM", /Make "return" at most 4500 mm/);
});

test("a coffee table stands inside, 300 mm from the seats on all three sides", () => {
  assert.deepEqual(issues(planOf(U, coffee(2000, 1250, 1000))), []);
  const wide = issues(planOf(U, coffee(1850, 1250, 1300)));
  assert.equal(wide.length, 1);
  assert.match(wide[0], /^(?:CLEARANCE_BLOCKED|COFFEE_TABLE_CLOSE) The coffee table in Living is 150 mm from the seats inside the U-shaped sofa\. .*1600 mm wide between its sides: a table at most 1000 mm across/);
});

test("a coffee table does not stop the view from the middle seat to the screen, and other furniture does", () => {
  const screen = { tv_stand: { wall: "bottom", offset: 1700, width: 1600 } };
  assert.deepEqual(issues(planOf(U, { ...coffee(2000, 1250, 1000), ...screen })), []);
  assert.ok(issues(planOf(U, { ...screen, table: { wall: "bottom", offset: 2000, padding: 800, width: 900, depth: 600, chairs: [] } })).some((issue) => /tv/i.test(issue)));
});

test("its open side keeps a way in, from the end of its shorter side", () => {
  const sofa = sofaOf(planOf({ ...U, return: [2200, 1500] }));
  const mouth = sofa.clearance.find(({ where }) => where === "MOUTH");
  assert.equal(mouth.depth, 600);
  const blocked = issues(planOf(U, { armchair: { wall: "top", offset: 2100, padding: 1750, width: 800 } }));
  assert.equal(blocked.length, 1);
  assert.match(blocked[0], /50 mm from the open side of the U-shaped sofa\. Keep 600 mm free there to get in to its seats, over a width of at least 600 mm \(now 400 mm\)/);
  const inside = issues(planOf(U, { armchair: { wall: "top", offset: 2100, padding: 1000, width: 800 } }));
  assert.ok(inside.some((issue) => issue.startsWith("CLEARANCE_BLOCKED")), inside.join("\n"));
});

test("before a wall it says how short its sides may be, and that clears it", () => {
  const room = [5000, 2900];
  const long = { ...U, return: 2500 };
  const found = issues(planOf(long, {}, room)).filter((issue) => issue.startsWith("CLEARANCE_INTO_WALL"));
  assert.equal(found.length, 1);
  assert.match(found[0], /400 mm from the wall at its open side\..*"return":2300\./);
  assert.deepEqual(issues(planOf({ ...long, return: 2300 }, {}, room)).filter((issue) => issue.startsWith("CLEARANCE")), []);
});

test("mirrored, its sides and their lengths change ends", () => {
  const text = source({ ...U, corner: "start", chaise: "end", return: [2200, 1500] });
  const sofa = JSON.parse(orientPlan(text, 0, true))["plan:Home"]["room:Living"].sofa;
  assert.deepEqual([sofa.corner, sofa.chaise, sofa.return], ["end", "start", [1500, 2200]]);
  const back = orientPlan(orientPlan(text, 0, true), 0, true);
  assert.deepEqual(sofaOf(resolveSource(back).plan).footprint, sofaOf(resolveSource(text).plan).footprint);
});
