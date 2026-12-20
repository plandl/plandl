import assert from "node:assert/strict";
import test from "node:test";
import { countWarnings, numberWarnings, resolvePlan } from "../dist/index.js";
import { parseLines } from "../dist/internal.js";
import { placedErrors, roomTable } from "../dist/internal.js";

const resolve = (source) => {
  const { document, diagnostics } = parseLines(source);
  return resolvePlan(document, diagnostics);
};
const found = (source, code) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.code === code).map(({ message }) => message);
const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n");

// --- a hall that runs on past its last door ---

// A hall 1.2m wide and 6m long between two bedrooms, its front door at the bottom.
const hall = (...lines) => plan(
  "GRID LINES_X=[4m,5.2m,9.2m] LINES_Y=[6m]",
  "ROOM NAME=Bed1 TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "ROOM NAME=Bed2 TYPE=BEDROOM X=[2,3] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "WINDOW WALL=Bed1_LEFT OFFSET=2m WIDTH=1.2m",
  "WINDOW WALL=Bed2_RIGHT OFFSET=2m WIDTH=1.2m",
  ...lines
);
const near = ["DOOR BETWEEN=[Hall,Bed1] WIDTH=800mm AT=START", "DOOR BETWEEN=[Hall,Bed2] WIDTH=800mm AT=START"];

test("DEAD_END_CORRIDOR: a hall that runs on past its last door says how far, and what to do", () => {
  const [message, ...more] = found(hall(...near), "DEAD_END_CORRIDOR");
  assert.equal(more.length, 0);
  assert.match(message, /^Hall runs \d+mm past its last door, to an end that leads nowhere\. Make it shorter and give that floor to a room beside it, or give the end a use: a door, a window or a cupboard\.$/);
  const warning = resolve(hall(...near)).diagnostics.find(({ code }) => code === "DEAD_END_CORRIDOR");
  assert.equal(warning.place.areas.length, 1);
});

test("DEAD_END_CORRIDOR: not when the doors reach the end, or the end has a window, a door or a piece", () => {
  assert.deepEqual(found(hall("DOOR BETWEEN=[Hall,Bed1] WIDTH=800mm AT=START", "DOOR BETWEEN=[Hall,Bed2] WIDTH=800mm AT=END"), "DEAD_END_CORRIDOR"), []);
  assert.deepEqual(found(hall(...near, "WINDOW WALL=Hall_TOP OFFSET=200mm WIDTH=800mm"), "DEAD_END_CORRIDOR"), []);
  assert.deepEqual(found(hall(...near, "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=TOP WIDTH=900mm"), "DEAD_END_CORRIDOR"), []);
  assert.deepEqual(found(hall(...near, "HOOKS WALL=Hall_LEFT OFFSET=4m WIDTH=1m"), "DEAD_END_CORRIDOR"), []);
});

test("DEAD_END_CORRIDOR: not for a lobby, whose end is no longer than it is wide, nor for a room that is not long", () => {
  // 1.6m wide: 1.1m beside the front door is a place to stand.
  const lobby = plan("GRID LINES_X=[3.2m] LINES_Y=[1.6m,4.4m]", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]", "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER", "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END");
  assert.deepEqual(found(lobby, "DEAD_END_CORRIDOR"), []);
  const square = plan("GRID LINES_X=[3m] LINES_Y=[3m]", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=START");
  assert.deepEqual(found(square, "DEAD_END_CORRIDOR"), []);
});

// --- one problem said once ---

const at = (line, areas) => ({ severity: "warning", code: "TEST", message: `line ${line}`, location: { line, column: 1 }, ...(areas ? { place: { areas } } : {}) });
const square = (x, y, size = 1000) => [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }];

test("numberWarnings: in line order, numbered as the drawing numbers them, one problem for one line or one spot", () => {
  const warnings = [at(12, [square(500, 0)]), at(5), at(20), at(9, [square(0, 0)]), at(5)];
  const numbered = numberWarnings(warnings);
  assert.deepEqual(numbered.map(({ location }) => location.line), [5, 5, 9, 12, 20]);
  assert.deepEqual(numbered.map(({ number }) => number), [1, 2, 3, 4, 5]);
  assert.deepEqual(numbered.map(({ problem }) => problem), [1, 1, 2, 2, 3]);
  assert.equal(countWarnings(warnings), "5 warnings in 3 places");
  // Places that only touch are two problems; with every warning on its own, the count says nothing of places.
  assert.deepEqual(numberWarnings([at(1, [square(0, 0)]), at(2, [square(1000, 0)])]).map(({ problem }) => problem), [1, 2]);
  assert.equal(countWarnings([at(1), at(2)]), "2 warnings");
});

// --- the room table ---

test("the room table shows a part of a MERGE as part of its room, not as a room with no way in", () => {
  const table = roomTable(resolve(plan(
    "GRID LINES_X=[4m,6m] LINES_Y=[4m]",
    "ROOM NAME=Nook X=[1,2] Y=[0,1]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1] MERGE=[Nook]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "WINDOW WALL=Living_TOP OFFSET=1m WIDTH=1.2m"
  )), "metric");
  assert.match(table, /^Nook .* part of Living +0$/m);
  assert.match(table, /^Living .* OUTSIDE +1$/m);
});

// --- a room with no way in ---

test("UNREACHABLE_ROOM gives the door to add, from the neighbour that suits it", () => {
  const source = plan(
    "GRID LINES_X=[4m,5.2m,8m] LINES_Y=[4m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
    "ROOM NAME=Bedroom TYPE=BEDROOM X=[2,3] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[Hall,Living] WIDTH=800mm"
  );
  const [message] = found(source, "UNREACHABLE_ROOM");
  assert.match(message, /DOOR BETWEEN=\[Hall,Bedroom\] WIDTH=800mm/);
});

// --- a galley's aisle ---

const galley = (left) => plan(
  "GRID LINES_X=[1.9m,5.6m] LINES_Y=[4.2m]",
  "ROOM NAME=Galley LABEL=\"Galley kitchen\" TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "ROOM NAME=Dining TYPE=LIVING X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Dining] SIDE=BOTTOM WIDTH=900mm AT=END",
  "OPENING BETWEEN=[Dining,Galley] WIDTH=900mm AT=START",
  "WINDOW WALL=Galley_TOP OFFSET=500mm WIDTH=900mm",
  "WINDOW WALL=Dining_TOP OFFSET=1.2m WIDTH=1.5m",
  ...left,
  "OVEN WALL=Galley_RIGHT OFFSET=1.4m WIDTH=600mm",
  "CABINET WALL=Galley_RIGHT OFFSET=2m WIDTH=600mm",
  "FRIDGE WALL=Galley_RIGHT OFFSET=2.6m WIDTH=700mm"
);

test("a galley with too narrow an aisle is one warning, by the room's label, with the grid line to move", () => {
  const messages = found(galley(["CABINET WALL=Galley_LEFT OFFSET=0mm WIDTH=1.2m", "SINK WALL=Galley_LEFT OFFSET=1.2m WIDTH=800mm", "CABINET WALL=Galley_LEFT OFFSET=2m WIDTH=1.4m"]), "CLEARANCE_BLOCKED");
  assert.deepEqual(messages, ["The aisle between the two runs of units in Galley kitchen is 600mm wide. Keep 1000mm free between them to open them and work there. Widen it by 400mm: move X line 1 from 1.9m to 2.3m, or keep units on one side only."]);
  assert.deepEqual(found(galley([]), "CLEARANCE_BLOCKED"), []);
});

// --- an invalid plan, marked ---

test("placedErrors places an error at the piece its line defines, so a drawing can mark it", () => {
  const source = plan(
    "GRID LINES_X=[4m] LINES_Y=[3m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "WINDOW WALL=Living_TOP OFFSET=1m WIDTH=1.2m",
    "SOFA WALL=Living_LEFT OFFSET=500mm WIDTH=2m PADDING=3.5m"
  );
  const errors = placedErrors(resolve(source));
  assert.deepEqual(errors.map(({ code }) => code), ["FURNITURE_OUTSIDE_ROOM"]);
  assert.ok(errors[0].place?.outlines?.length > 0 || errors[0].place?.areas?.length > 0);
});
