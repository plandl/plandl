import assert from "node:assert/strict";
import test from "node:test";
import { resolvePlan } from "../dist/index.js";
import { parseLines } from "../dist/internal.js";

const resolve = (source) => {
  const { document, diagnostics } = parseLines(source);
  return resolvePlan(document, diagnostics);
};
const found = (source, ...codes) => resolve(source).diagnostics
  .filter(({ code, severity }) => severity === "error" || codes.includes(code)).map(({ message }) => message);
const CLEAR = ["CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_OVERLAP", "FURNITURE_IN_DOOR_SWING"];
const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n");
const room = (type, x, y, ...lines) => plan(`GRID LINES_X=[${x}m] LINES_Y=[${y}m]`, `ROOM NAME=Room TYPE=${type} X=[0,1] Y=[0,1]`, ...lines);

// --- a door into a passage ---

const passage = (...doors) => plan(
  "GRID LINES_X=[4m,6m,9m] LINES_Y=[4m]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
  "ROOM NAME=Passage TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[2,3] Y=[0,1]",
  ...doors
);

test("DOOR_INTO_CORRIDOR: not for the passage a door leads into, only for one people already walk through", () => {
  const between = "DOOR BETWEEN=[Living,Passage] WIDTH=900mm AT=CENTER";
  assert.deepEqual(found(passage("DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm", between), "DOOR_INTO_CORRIDOR"), []);
  // The same door in a hall the entrance is in, with the advice for a BETWEEN door.
  const hall = passage("DOOR BETWEEN=[OUTSIDE,Passage] SIDE=BOTTOM WIDTH=900mm", between);
  assert.deepEqual(found(hall, "DOOR_INTO_CORRIDOR"), [
    "The door between Living and Passage opens into Passage, where it gets in the way of people walking past. Make it open into Living: write BETWEEN=[Passage,Living]."
  ]);
  assert.deepEqual(found(hall.replace("BETWEEN=[Living,Passage]", "BETWEEN=[Passage,Living]"), "DOOR_INTO_CORRIDOR"), []);
  // And for one on a WALL, where BETWEEN beside it would be an error.
  const wall = passage("DOOR BETWEEN=[OUTSIDE,Passage] SIDE=BOTTOM WIDTH=900mm", "DOOR WALL=Living_RIGHT OFFSET=1.5m WIDTH=900mm OPENING=OUTWARD");
  const [message] = found(wall, "DOOR_INTO_CORRIDOR");
  const opening = message.match(/write (OPENING=\w+)\.$/)[1];
  assert.deepEqual(found(wall.replace("OPENING=OUTWARD", opening), "DOOR_INTO_CORRIDOR"), []);
});

// --- a corner bath ---

test("a corner bath needs room to step out at its front or its open end, not only straight from its middle", () => {
  const bath = (deep, wide = 3) => found(room("BATHROOM", wide, deep, "BATHTUB WALL=Room_TOP OFFSET=0mm WIDTH=1.4m DEPTH=1.4m SHAPE=QUADRANT CORNER=START"), "CLEARANCE_INTO_WALL");
  assert.deepEqual(bath(2.3), []);
  // Too shallow in front, but the end is open; then neither.
  assert.deepEqual(bath(1.7), []);
  assert.equal(bath(1.7, 1.9).length, 1);
  assert.match(bath(1.7, 1.9)[0], /^The corner bathtub in Room /);
});

// --- a single bed ---

test("a single bed is got into from whichever side is free, along 800mm of it", () => {
  const bed = (...lines) => found(room("BEDROOM", 4, 4, "BED WALL=Room_TOP OFFSET=1.2m WIDTH=900mm", ...lines), ...CLEAR).filter((message) => message.includes("of the bed"));
  const left = "CABINET WALL=Room_LEFT OFFSET=1.9m WIDTH=2m DEPTH=1.1m CLEARANCE=0";
  const right = (width) => `CABINET WALL=Room_RIGHT OFFSET=${3900 - width}mm WIDTH=${width}mm DEPTH=1.7m CLEARANCE=0`;
  assert.deepEqual(bed(), []);
  assert.deepEqual(bed(left), []);
  assert.deepEqual(bed(right(2000)), []);
  assert.deepEqual(bed(left, right(1200)), []);
  assert.equal(bed(left, right(1250)).length, 1);
});

// --- what only pokes into a clearance ---

test("a narrow thing 700mm or more away is walked round: 300mm wide is not a warning, 350mm is", () => {
  const wardrobe = (width, gap) => found(room("BEDROOM", 5, 4,
    "WARDROBE WALL=Room_TOP OFFSET=0mm WIDTH=2.4m DEPTH=700mm CLEARANCE=900mm",
    `CABINET WALL=Room_TOP OFFSET=1m PADDING=${700 + gap}mm WIDTH=${width}mm DEPTH=600mm CLEARANCE=0`), "CLEARANCE_BLOCKED");
  assert.deepEqual(wardrobe(300, 700), []);
  assert.equal(wardrobe(350, 700).length, 1);
  assert.match(wardrobe(300, 650)[0], /^The cabinet in Room is 650mm from the front of the wardrobe\. Keep 900mm free there to open it and dress\. Move the cabinet: PADDING=1600mm or OFFSET=2400mm\. Or move the wardrobe: OFFSET=1300mm\.$/);
});

// --- past a corner ---

/** Each warning that gives a distance asks for more than it: "is 690mm from the corner of the bed. Keep 600mm" does not. */
const asksForMore = (message) => {
  const [, is, keep] = message.match(/(\d+)mm from .*?[Kk]eep (\d+)mm/) ?? [];
  assert.ok(is === undefined || Number(is) < Number(keep), message);
};

test("past a corner, what stands as far away as the clearance is deep is clear, though it is in the square between the sides", () => {
  // A double bed, 1m to 2.6m along and 2m deep, and a cabinet past the corner of its foot.
  const bed = (x, y) => found(room("BEDROOM", 6, 5, "BED WALL=Room_TOP OFFSET=1m WIDTH=1.6m DEPTH=2m",
    `CABINET WALL=Room_TOP OFFSET=${2600 + x}mm PADDING=${2000 + y}mm WIDTH=1m DEPTH=500mm CLEARANCE=0`), ...CLEAR);
  assert.deepEqual(bed(450, 450), []);
  assert.deepEqual(bed(400, 400), ["The cabinet in Room is 566mm from the corner of the bed. Keep 600mm free there to walk round it. Move the cabinet: OFFSET=3200mm or PADDING=2600mm. Or move the bed: OFFSET=800mm."]);
  for (let x = 0; x <= 600; x += 50) for (let y = 0; y <= 600; y += 50) {
    const messages = bed(x, y);
    messages.forEach(asksForMore);
    if (Math.hypot(x, y) >= 600) assert.deepEqual(messages, [], `${x}, ${y}`);
  }
});

test("past a corner, a wall and a column are measured the same way", () => {
  // An L-shaped room, whose inner corner comes toward the corner of the bed's foot.
  const walled = (padding, offset) => found(plan("GRID LINES_X=[3m,6m] LINES_Y=[3m,6m]",
    "ROOM NAME=Room TYPE=BEDROOM X=[0,2] Y=[0,1] MERGE=[Nook]", "ROOM NAME=Nook X=[0,1] Y=[1,2]", "ROOM NAME=Other TYPE=OFFICE X=[1,2] Y=[1,2]",
    `BED WALL=Room_BOTTOM OFFSET=${offset}mm PADDING=${padding}mm WIDTH=1.6m DEPTH=2m`), ...CLEAR);
  const past = [];
  for (let padding = 0; padding <= 1300; padding += 50) for (let offset = 600; offset <= 1300; offset += 50) past.push(...walled(padding, offset));
  past.forEach(asksForMore);
  assert.ok(past.some((message) => message.includes("the wall past its corner")), past[0]);
  const column = (offset, padding) => found(plan("GRID LINES_X=[4m,8m] LINES_Y=[4m,8m]", "ROOM NAME=Room TYPE=BEDROOM X=[0,2] Y=[0,2]", "BEARING X=[1]", "COLUMN X=1 Y=1 WIDTH=400mm DEPTH=400mm",
    `BED WALL=Room_TOP OFFSET=${offset}mm PADDING=${padding}mm WIDTH=1.6m DEPTH=2m`), ...CLEAR);
  const columns = [];
  for (let offset = 1200; offset <= 2000; offset += 50) for (let padding = 900; padding <= 1600; padding += 50) columns.push(...column(offset, padding));
  columns.forEach(asksForMore);
  assert.ok(columns.some((message) => message.includes("the corner of the bed")), columns[0]);
});

// --- behind the chairs of a table ---

test("750mm from a table's chairs to a wall is enough to pull one out, 900mm to a piece people edge past; less is told how far to move", () => {
  const table = (padding, deep = 4) => found(room("DINING", 5, deep, `TABLE WALL=Room_TOP OFFSET=1.5m PADDING=${padding}mm WIDTH=1.6m DEPTH=900mm CHAIRS=[FRONT,BACK]`), ...CLEAR);
  // The room is 3.9m deep inside.
  assert.deepEqual(table(2100), []);
  assert.deepEqual(table(2250), []);
  assert.deepEqual(table(2300).length, 1);
  const [message] = table(2300);
  assert.match(message, /^The table in Room is 700mm from the wall in front of it\. Keep 1100mm free there to pull out a chair and walk past behind it \(750mm is the least to a wall\)\. Move it 400mm away from that wall: PADDING=1900mm\./);
  assert.deepEqual(table(1900), []);
  const before = (gap) => found(room("DINING", 5, 5, "TABLE WALL=Room_TOP OFFSET=1.5m PADDING=1.2m WIDTH=1.6m DEPTH=900mm CHAIRS=[FRONT,BACK]", `CABINET WALL=Room_TOP OFFSET=1.5m PADDING=${2100 + gap}mm WIDTH=1.6m DEPTH=400mm CLEARANCE=0`), ...CLEAR);
  assert.deepEqual(before(900), []);
  assert.match(before(850)[0], /\(900mm is the least\)/);
  // No room to move it: only the seats are left to change.
  const [tight] = table(900, 2.6);
  assert.doesNotMatch(tight, /Move it/);
  assert.match(tight, /If nobody sits on that side, write CHAIRS=\[BACK\]/);
});

// --- advice that works ---

test("a move past a column is offered only where the piece fits", () => {
  const columns = (offset) => plan("GRID LINES_X=[4m,8m] LINES_Y=[4m]", "ROOM NAME=Room TYPE=LIVING X=[0,2] Y=[0,1]", "BEARING X=[1]", "COLUMN X=1 Y=1 WIDTH=300mm DEPTH=500mm",
    `SOFA WALL=Room_TOP OFFSET=${offset}mm PADDING=1m WIDTH=2m`, `CABINET WALL=Room_TOP OFFSET=${offset}mm WIDTH=2m DEPTH=400mm CLEARANCE=0`);
  const onColumn = (source) => found(source, "FURNITURE_OVERLAP").filter((message) => message.includes("column"));
  const [message] = onColumn(columns(3000));
  const offsets = [...message.matchAll(/OFFSET=(\d+)mm/g)].map(([, value]) => Number(value));
  assert.ok(offsets.length > 0, message);
  for (const offset of offsets) assert.deepEqual(onColumn(columns(offset)), []);
  // In a room with no free wall on either side, no OFFSET is made up.
  const narrow = plan("GRID LINES_X=[1.2m,2.4m] LINES_Y=[4m]", "ROOM NAME=Room TYPE=LIVING X=[0,2] Y=[0,1]", "BEARING X=[1]", "COLUMN X=1 Y=1 WIDTH=300mm DEPTH=500mm", "CABINET WALL=Room_TOP OFFSET=100mm WIDTH=2m DEPTH=400mm CLEARANCE=0");
  assert.match(onColumn(narrow)[0], /Move it clear of the column\.$/);
});

// --- names ---

test("a warning names things in words: the room once, a label with its NAME, and the line of one of several alike", () => {
  const beds = (label = "") => room("BEDROOM", 5, 4, "WARDROBE WALL=Room_BOTTOM OFFSET=0mm WIDTH=2m", "CABINET WALL=Room_BOTTOM OFFSET=0mm PADDING=900mm WIDTH=1m DEPTH=500mm CLEARANCE=0", "CABINET WALL=Room_BOTTOM OFFSET=1m PADDING=900mm WIDTH=1m DEPTH=500mm CLEARANCE=0")
    .replace("NAME=Room", `NAME=Room${label}`);
  assert.deepEqual(found(beds(), "CLEARANCE_BLOCKED"), [
    "The cabinet in Room (line 5) is 200mm from the front of the wardrobe. Keep 700mm free there to open it and dress. Move the cabinet (line 5): PADDING=1400mm or OFFSET=2000mm. Or move the wardrobe: OFFSET=1000mm.",
    "The cabinet in Room (line 6) is 200mm from the front of the wardrobe. Keep 700mm free there to open it and dress. Move the cabinet (line 6): PADDING=1400mm or OFFSET=2000mm. Or move the wardrobe: OFFSET=2000mm."
  ]);
  assert.match(found(beds(' LABEL="Main bedroom"'), "CLEARANCE_BLOCKED")[0], /^The cabinet in Main bedroom \(Room\) \(line 5\) is/);
  // Nothing a reader has to look up: no keyword, wall name or overlap area before the fix.
  for (const message of found(beds(), "CLEARANCE_BLOCKED", "MISSING_FIXTURE", "NO_WINDOW", "NO_ENTRANCE")) {
    assert.doesNotMatch(message.split(". ")[0], /[A-Z]{3,}|_(TOP|BOTTOM|LEFT|RIGHT)|m²/);
  }
});
