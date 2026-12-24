// node --test modules/core/test/*.test.mjs (after npm run build) — BALCONY_UNSUPPORTED: a balcony held by the house
// alone reaches at most 1.5m out from it; further out it stands on columns or rooms below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

// A two-storey house 6m wide, 5m deep, with a balcony along its front over a porch. DEEP is how far the balcony
// and the porch reach out: Y line 1 is the house's front wall.
const plan = (deep, { ground = [], upper = [], bearing = [] } = {}) => ["VERSION 1.0",
  `GRID LINES_X=[3m,6m] LINES_Y=[${deep},${parseFloat(deep) + 5}m]`, ...bearing,
  "STOREY NAME=Ground HEIGHT=3m", "TERRACE NAME=Porch X=[0,2] Y=[0,1]", "ROOM NAME=Living X=[0,1] Y=[1,2]", "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=TOP",
  "DOOR BETWEEN=[Porch,Living] WIDTH=900mm AT=CENTER", "OPENING BETWEEN=[Living,Stair] WIDTH=900mm", ...ground,
  "STOREY NAME=Upper HEIGHT=3m", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "TERRACE NAME=Balcony X=[0,2] Y=[0,1]",
  "OPENING BETWEEN=[Bedroom,Stair] WIDTH=900mm AT=END", "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm AT=CENTER GLASS=TRUE", ...upper].join("\n") + "\n";

function found(source) {
  const parsed = parseLines(source);
  const result = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(result.diagnostics.filter((entry) => entry.severity === "error"), []);
  return result.diagnostics.filter((entry) => entry.code === "BALCONY_UNSUPPORTED").map((entry) => entry.message);
}

test("a balcony 1.5m deep is held by the house; one 2m deep with nothing under it is BALCONY_UNSUPPORTED", () => {
  assert.deepEqual(found(plan("1.5m")), []);
  const [message, ...rest] = found(plan("2m"));
  assert.deepEqual(rest, []);
  assert.match(message, /^Balcony on Upper reaches \d+mm out from the house with nothing under its outer edge, and a balcony held by the house alone reaches at most 1500mm\. Under its outer corners on Ground, write COLUMN X=0 Y=0 and COLUMN X=2 Y=0, with BEARING Y=\[0\]; or put a room under it, or make it at most 1500mm deep\.$/);
});

test("columns at its outer corners, as the message writes them, carry it", () => {
  const columns = { ground: ["COLUMN X=0 Y=0", "COLUMN X=2 Y=0"], bearing: ["BEARING Y=[0]"] };
  assert.deepEqual(found(plan("2m", columns)), []);
  // Columns against the house wall hold nothing up at the outer edge.
  assert.equal(found(plan("2m", { ground: ["COLUMN X=0 Y=1", "COLUMN X=2 Y=1"], bearing: ["BEARING Y=[1]"] })).length, 1);
});

test("a roof terrace over rooms of the storey below needs no columns", () => {
  const roofTerrace = plan("2m").replace("TERRACE NAME=Porch X=[0,2] Y=[0,1]", "ROOM NAME=Study X=[0,2] Y=[0,1]").replace("DOOR BETWEEN=[Porch,Living]", "DOOR BETWEEN=[OUTSIDE,Study] SIDE=BOTTOM WIDTH=900mm AT=CENTER\nDOOR BETWEEN=[Study,Living]");
  assert.deepEqual(found(roofTerrace), []);
});

// A two-storey house whose middle, MIDDLE wide between sides SIDE wide, projects from its back rooms as a bay. UPPER is the balcony, and what else
// stands before the back rooms upstairs; PORCH, under it, is open ground.
const bay = (upper, { side = 2, middle = 2, lines = [], ground = [] } = {}) => ["VERSION 1.0", `GRID LINES_X=[${side}m,${side + middle}m,${2 * side + middle}m] LINES_Y=[2m,4m,9m]`, ...lines,
  "STOREY NAME=Ground HEIGHT=3m", "TERRACE NAME=Porch X=[0,3] Y=[0,1]", "ROOM NAME=Hall X=[1,2] Y=[1,2] MERGE=[Living]", "ROOM NAME=Living X=[0,2] Y=[2,3]",
  "STAIR NAME=Stair X=[2,3] Y=[2,3] UP=TOP", "TERRACE NAME=PorchLeft X=[0,1] Y=[1,2]", "TERRACE NAME=PorchRight X=[2,3] Y=[1,2]",
  "DOOR BETWEEN=[Porch,Hall] WIDTH=900mm AT=CENTER", "OPENING BETWEEN=[Living,Stair] WIDTH=900mm", ...ground,
  "STOREY NAME=Upper HEIGHT=3m", "ROOM NAME=Landing X=[0,2] Y=[2,3] MERGE=[Bay]", "ROOM NAME=Bay X=[1,2] Y=[1,2]", "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=END",
  ...upper, "DOOR BETWEEN=[Bay,Balcony] WIDTH=900mm AT=CENTER GLASS=TRUE"].join("\n") + "\n";

/** The lines a message says to write: the plan's own, and the columns of the storey below. */
const advised = (message) => ({ lines: message.match(/(?:GRIDLINE NAME=\w+ [XY]=-?\d+mm|BEARING [XY]=\[[^\]]*\])/g) ?? [], ground: message.match(/COLUMN X=\w+ Y=\w+/g) ?? [] });

// Along the front of the bay and back along both its sides: the bay's part is its first, and its corners are not the
// furthest out.
const ROUND_THE_BAY = ["TERRACE NAME=Balcony X=[1,2] Y=[0,1] MERGE=[Left,Right]", "TERRACE NAME=Left X=[0,1] Y=[0,2]", "TERRACE NAME=Right X=[2,3] Y=[0,2]"];
// In front of the bay with a room on both sides of it: its outer corners touch them, and its outer edge is furthest
// out in the middle, where no grid line runs.
const BETWEEN_ROOMS = ["TERRACE NAME=Balcony X=[1,2] Y=[0,1]", "ROOM NAME=West X=[0,1] Y=[0,2]", "ROOM NAME=East X=[2,3] Y=[0,2]"];

test("a balcony round a projecting bay gets columns at the outer corners of its parts", () => {
  const [message, ...rest] = found(bay(ROUND_THE_BAY));
  assert.deepEqual(rest, []);
  assert.match(message, /Under its outer corners on Ground, write COLUMN X=0 Y=0 and COLUMN X=3 Y=0, with BEARING Y=\[0\]; or/);
  assert.deepEqual(found(bay(ROUND_THE_BAY, advised(message))), []);
  // Before a wider bay the outer corners leave the middle of its outer edge too far from a column.
  const [wide] = found(bay(ROUND_THE_BAY, { side: 3, middle: 4 }));
  assert.match(wide, /Under its outer edge on Ground, write COLUMN X=0 Y=0, COLUMN X=1 Y=0, COLUMN X=2 Y=0 and COLUMN X=3 Y=0, with BEARING Y=\[0\]; or/);
  assert.deepEqual(found(bay(ROUND_THE_BAY, { side: 3, middle: 4, ...advised(wide) })), []);
});

test("a balcony between two rooms, with no grid line at its deepest point, gets one there and a column on it", () => {
  const [message, ...rest] = found(bay(BETWEEN_ROOMS, { side: 3, middle: 4 }));
  assert.deepEqual(rest, []);
  assert.match(message, /^Balcony on Upper reaches 2000mm out .* Add GRIDLINE NAME=Column X=5000mm to the plan, and under its outer edge on Ground, write COLUMN X=Column Y=0, with BEARING Y=\[0\]; or/);
  assert.deepEqual(found(bay(BETWEEN_ROOMS, { side: 3, middle: 4, ...advised(message) })), []);
  // A grid line that is there is used, and a name that is taken is not.
  const [named] = found(bay(BETWEEN_ROOMS, { side: 3, middle: 4, lines: ["GRIDLINE NAME=Mid X=4.8m"] }));
  assert.match(named, /Under its outer edge on Ground, write COLUMN X=Mid Y=0, with BEARING Y=\[0\]; or/);
  assert.match(found(bay(BETWEEN_ROOMS, { side: 3, middle: 4, lines: ["GRIDLINE NAME=Column X=8m"] }))[0], /Add GRIDLINE NAME=Column2 X=5000mm/);
});

test("a column that stands under one outer corner is not asked for again", () => {
  const [message] = found(bay(ROUND_THE_BAY, { lines: ["BEARING Y=[0]"], ground: ["COLUMN X=0 Y=0"] }));
  assert.match(message, /Under its outer corner on Ground, write COLUMN X=3 Y=0, with BEARING Y=\[0\]; or/);
  assert.deepEqual(found(bay(ROUND_THE_BAY, { lines: ["BEARING Y=[0]"], ground: ["COLUMN X=0 Y=0", "COLUMN X=3 Y=0"] })), []);
});

test("a balcony of several parts gets columns under all of them, not only its first part's corners", () => {
  // The same balcony written from its left part: that part's corner is the furthest out, and carries nothing at the right.
  const fromLeft = ["TERRACE NAME=Balcony X=[0,2] Y=[0,1] MERGE=[Left,Right]", "TERRACE NAME=Left X=[0,1] Y=[1,2]", "TERRACE NAME=Right X=[2,3] Y=[0,2]"];
  const [message, ...rest] = found(bay(fromLeft, { side: 3 }));
  assert.deepEqual(rest, []);
  const { ground } = advised(message);
  assert.ok(ground.includes("COLUMN X=0 Y=0") && ground.includes("COLUMN X=3 Y=0"), message);
  assert.deepEqual(found(bay(fromLeft, { side: 3, ...advised(message) })), []);
});

test("a plain balcony with a column under one of its outer corners is told only of the other", () => {
  const wide = (options) => plan("2m", options).replace("LINES_X=[3m,6m]", "LINES_X=[6m,12m]");
  const [message] = found(wide({ ground: ["COLUMN X=0 Y=0"], bearing: ["BEARING Y=[0]"] }));
  assert.match(message, /Under its outer corner on Ground, write COLUMN X=2 Y=0, with BEARING Y=\[0\]; or/);
});
