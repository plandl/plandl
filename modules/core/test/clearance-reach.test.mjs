// node --test modules/core/test/*.test.mjs (after npm run build) — what counts as standing in a clearance, and the parts of one room.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const resolve = (source) => {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`), []);
  return plan;
};
const found = (source, ...codes) => resolve(source).diagnostics
  .filter(({ code }) => codes.includes(code)).map(({ code, message }) => `${code} ${message}`);
const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n");

// --- a clearance ends at a wall ---

const twoRooms = (...lines) => plan(
  "GRID LINES_X=[4m,8m] LINES_Y=[4m]",
  "ROOM NAME=West X=[0,1] Y=[0,1]",
  "ROOM NAME=East X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,West] SIDE=BOTTOM WIDTH=900mm AT=START",
  ...lines
);
const BED = "BED WALL=West_TOP OFFSET=2.1m WIDTH=1.6m";
const CABINET = "CABINET WALL=East_LEFT OFFSET=2m WIDTH=1.5m DEPTH=400mm";

test("what stands behind a wall is not in a clearance", () => {
  // The bed keeps 600mm beside it and has 150mm to the wall: the wall is in its way, the cabinet behind the wall is not.
  const source = twoRooms("DOOR BETWEEN=[West,East] WIDTH=800mm AT=START", BED, CABINET);
  assert.deepEqual(found(source, "CLEARANCE_BLOCKED"), []);
  assert.equal(found(source, "CLEARANCE_INTO_WALL").filter((message) => message.includes("The bed")).length, 1);
  // In the same room it is, and so is one on a terrace before a door that opens onto it.
  assert.match(found(twoRooms(BED, "CABINET WALL=West_LEFT OFFSET=2.1m WIDTH=1.5m DEPTH=1.8m CLEARANCE=0"), "CLEARANCE_BLOCKED")[0], /The cabinet in West is \d+mm from the left side of the bed\./);
  const terrace = (offset) => found(plan("GRID LINES_X=[4m] LINES_Y=[3m,6m]", "ROOM NAME=Room X=[0,1] Y=[0,1]", "TERRACE NAME=Deck X=[0,1] Y=[1,2]", "DOOR WALL=Room_TOP OFFSET=500mm WIDTH=900mm", `LOUNGER WALL=Deck_BOTTOM OFFSET=${offset}mm WIDTH=700mm`), "CLEARANCE_BLOCKED");
  assert.match(terrace(800)[0], /The sun lounger on Deck stands in front of the door between Room and Deck/);
  assert.deepEqual(terrace(2500), []);
});

test("a clearance runs on straight through a doorless opening, and no further to its sides", () => {
  const table = "TABLE WALL=West_RIGHT OFFSET=1.2m WIDTH=1.4m DEPTH=800mm PADDING=300mm CHAIRS=[BACK,FRONT]";
  const island = (offset) => `CABINET WALL=East_BOTTOM OFFSET=100mm PADDING=${offset}mm WIDTH=500mm DEPTH=600mm CLEARANCE=0`;
  const open = "OPENING WALL=West_RIGHT OFFSET=1.2m WIDTH=1.4m";
  const blocked = (...lines) => found(twoRooms(...lines), "CLEARANCE_BLOCKED").filter((message) => message.includes("of the table"));
  assert.equal(blocked(open, table, island(1500)).length, 1);
  assert.equal(blocked("DOOR WALL=West_RIGHT OFFSET=100mm WIDTH=800mm", table, island(1500)).length, 0);
  assert.equal(blocked("OPENING WALL=West_RIGHT OFFSET=2.7m WIDTH=900mm", table, island(1500)).length, 0);
});

test("a column beyond the wall is not in a clearance, one on this side of it is", () => {
  const columns = (x) => `VERSION 1.0\nGRID LINES_X=[4m,4.3m,8m] LINES_Y=[2.8m,4m]\nBEARING X=[${x}]\nROOM NAME=West X=[0,1] Y=[0,2]\nROOM NAME=East X=[1,3] Y=[0,2]\nDOOR BETWEEN=[OUTSIDE,West] SIDE=BOTTOM WIDTH=900mm AT=START\nDOOR BETWEEN=[West,East] WIDTH=800mm AT=START\n${BED}\nCOLUMN X=${x} Y=1 WIDTH=200mm`;
  assert.deepEqual(found(columns(2), "CLEARANCE_BLOCKED"), []);
  assert.equal(found(columns(1), "CLEARANCE_BLOCKED").length, 1);
});

// --- a bay is part of its room ---

const bath = (bay, ...lines) => plan(
  "GRID LINES_X=[2.5m,3.1m] LINES_Y=[1.2m,3m]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,2] MERGE=[Bay]",
  bay,
  "DOOR BETWEEN=[OUTSIDE,Bath] SIDE=BOTTOM WIDTH=800mm AT=START",
  ...lines
);
const FIXTURES = ["SHOWER WALL=Bath_TOP OFFSET=0mm WIDTH=900mm", "SINK WALL=Bath_TOP OFFSET=1.2m WIDTH=600mm"];

test("a bay of its parent's TYPE shares its fixtures and its area", () => {
  const bay = "ROOM NAME=Bay TYPE=BATHROOM X=[1,2] Y=[0,2]";
  assert.deepEqual(found(bath(bay, ...FIXTURES), "MISSING_FIXTURE", "ROOM_TOO_SMALL"), []);
  // Once for the room, not again for its bay, and a fixture in the bay counts.
  const bare = found(bath(bay), "MISSING_FIXTURE");
  assert.equal(bare.length, 1);
  assert.match(bare[0], /Bath has no sink and no shower or bathtub\./);
  assert.deepEqual(found(bath(bay, FIXTURES[0], "SINK WALL=Bay_RIGHT OFFSET=1m WIDTH=600mm DEPTH=450mm"), "MISSING_FIXTURE"), []);
});

test("a room that is too small with its bays still warns, once", () => {
  const small = found(plan(
    "GRID LINES_X=[1.6m,2.1m] LINES_Y=[1.3m]",
    "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1] MERGE=[Bay]",
    "ROOM NAME=Bay TYPE=BATHROOM X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Bath] SIDE=BOTTOM WIDTH=800mm"
  ), "ROOM_TOO_SMALL");
  assert.equal(small.length, 1);
  assert.match(small[0], /Bath is too small for a bathroom: it has .* \(at least 2\.5 m²\)/);
});

test("a bay of another TYPE is a room of its own", () => {
  const kitchen = found(bath("ROOM NAME=Bay TYPE=KITCHEN X=[1,2] Y=[0,2]", ...FIXTURES), "MISSING_FIXTURE", "ROOM_TOO_SMALL");
  assert.deepEqual(kitchen.map((message) => message.split(" ")[0]), ["MISSING_FIXTURE", "ROOM_TOO_SMALL"]);
  // Two parts of one open kitchen in a living room are one kitchen: its fixtures and its area are asked once.
  const living = (units) => plan(
    "GRID LINES_X=[4m,6m,8m] LINES_Y=[2m,4m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,2] MERGE=[KitchenA,KitchenB]",
    "ROOM NAME=KitchenA TYPE=KITCHEN X=[1,2] Y=[0,1]",
    "ROOM NAME=KitchenB TYPE=KITCHEN X=[1,3] Y=[1,2]",
    units
  );
  const missing = found(living("SINK WALL=KitchenB_TOP OFFSET=1m WIDTH=600mm"), "MISSING_FIXTURE");
  assert.equal(missing.length, 1);
  assert.match(missing[0], /KitchenA has no oven or cooktop and no fridge\./);
  assert.deepEqual(found(living(""), "ROOM_TOO_SMALL"), []);
});

test("a kitchen's fixtures may stand anywhere in its merge", () => {
  const open = (...lines) => found(plan(
    "GRID LINES_X=[4m,7m,8m] LINES_Y=[4m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1] MERGE=[Kitchen,Niche]",
    "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]",
    "ROOM NAME=Niche X=[2,3] Y=[0,1]",
    "SINK WALL=Kitchen_TOP OFFSET=200mm WIDTH=600mm",
    "COOKTOP WALL=Kitchen_TOP OFFSET=1.5m WIDTH=600mm",
    ...lines
  ), "MISSING_FIXTURE");
  assert.deepEqual(open("FRIDGE WALL=Living_TOP OFFSET=3m WIDTH=600mm"), []);
  assert.deepEqual(open("FRIDGE WALL=Niche_RIGHT OFFSET=1m WIDTH=600mm"), []);
  assert.deepEqual(open().map((message) => message.replace(/\. Add.*/, "")), ["MISSING_FIXTURE Kitchen has no fridge"]);
  // The basin of a bathroom in the same merge is the bathroom's, not the kitchen's sink.
  const kitchen = found(bath("ROOM NAME=Bay TYPE=KITCHEN X=[1,2] Y=[0,2]", ...FIXTURES), "MISSING_FIXTURE");
  assert.match(kitchen[0], /Bay has no sink, no oven or cooktop and no fridge\./);
});

test("a strip open along its long side is as wide as what it widens, a leg joined at its end is not", () => {
  const hall = (...lines) => found(plan("GRID LINES_X=[1.2m,1.8m,4.8m] LINES_Y=[700mm,4m]", ...lines), "ROOM_TOO_SMALL");
  assert.deepEqual(hall("ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,2] MERGE=[Strip]", "ROOM NAME=Strip TYPE=CIRCULATION X=[1,2] Y=[0,2]"), []);
  const leg = hall("ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,2] MERGE=[Leg]", "ROOM NAME=Leg TYPE=CIRCULATION X=[1,3] Y=[0,1]");
  assert.equal(leg.length, 1);
  assert.match(leg[0], /Leg is too small for a hall: it is 0\.\d+m wide/);
  // Open along only part of its long side, it is still a narrow strip beyond that.
  assert.equal(hall("ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1] MERGE=[Strip]", "ROOM NAME=Strip TYPE=CIRCULATION X=[1,2] Y=[0,2]").length, 1);
});

// --- coffee tables, and tables pushed together ---

const living = (...lines) => plan(
  "GRID LINES_X=[8m] LINES_Y=[6m]",
  "ROOM NAME=Living X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=RIGHT WIDTH=900mm AT=END",
  ...lines
);

test("a coffee table stands between the sofa and the TV", () => {
  // The sofa's front is 900mm from its wall; the TV stands on the wall across.
  const room = (padding, chairs = "CHAIRS=[]") => found(living(
    "SOFA WALL=Living_BOTTOM OFFSET=2m WIDTH=2.2m DEPTH=900mm",
    `TABLE WALL=Living_BOTTOM OFFSET=2.5m PADDING=${padding}mm WIDTH=1.2m DEPTH=600mm ${chairs}`,
    "TV_STAND WALL=Living_TOP OFFSET=2m WIDTH=2m PADDING=2.2m DEPTH=400mm"
  ), "CLEARANCE_BLOCKED", "COFFEE_TABLE_CLOSE");
  assert.deepEqual(room(1300), []);
  assert.deepEqual(room(1200), []);
  const close = room(1100);
  assert.equal(close.length, 1);
  assert.match(close[0], /The coffee table in Living is 200mm from the front of the sofa\. Leave at least 300mm between a coffee table and the seat\.$/);
  // Right before the screen, where nobody gets past, it still warns.
  assert.match(found(living("TABLE WALL=Living_TOP OFFSET=2.4m PADDING=800mm WIDTH=1.2m DEPTH=600mm CHAIRS=[]", "TV_STAND WALL=Living_TOP OFFSET=2m WIDTH=2m DEPTH=400mm"), "CLEARANCE_BLOCKED")[0], /^CLEARANCE_BLOCKED The (TV stand|coffee table) in Living .* the (coffee table|TV stand)\./);
  // A dining table there is still in the way of both.
  assert.ok(room(1300, "CHAIRS=[FRONT,BACK]").length >= 2);
});

test("a table's side without chairs may be pushed against another piece", () => {
  const room = (gap, chairs) => found(living(
    "ISLAND WALL=Living_BOTTOM OFFSET=500mm PADDING=2.2m WIDTH=1.8m DEPTH=900mm",
    `TABLE WALL=Living_BOTTOM OFFSET=${2300 + gap}mm PADDING=2.2m WIDTH=1.8m DEPTH=900mm CHAIRS=${chairs} CLEARANCE=700mm`
  ), "CLEARANCE_BLOCKED");
  assert.deepEqual(room(0, "[FRONT,BACK]"), []);
  // Chairs at the end that reach the island overlap it: said once, as an overlap, not again as a clearance.
  assert.deepEqual(room(0, "[FRONT,BACK,START]"), []);
  assert.equal(found(living(
    "ISLAND WALL=Living_BOTTOM OFFSET=500mm PADDING=2.2m WIDTH=1.8m DEPTH=900mm",
    "TABLE WALL=Living_BOTTOM OFFSET=2300mm PADDING=2.2m WIDTH=1.8m DEPTH=900mm CHAIRS=[FRONT,BACK,START] CLEARANCE=700mm"
  ), "FURNITURE_OVERLAP").length, 1);
  assert.equal(room(300, "[FRONT,BACK]").length, 1);
});

// --- a straight shower or bath ---

test("700mm of a straight shower's or bath's front is enough to step out, or of an open end", () => {
  // Units right against both ends, so only the front is left.
  const closed = (width, type, long) => [`${type} WALL=Living_TOP OFFSET=2m WIDTH=${long}mm DEPTH=750mm`,
    "CABINET WALL=Living_TOP OFFSET=1.4m WIDTH=600mm DEPTH=750mm CLEARANCE=0", `CABINET WALL=Living_TOP OFFSET=${2000 + long}mm WIDTH=600mm DEPTH=750mm CLEARANCE=0`,
    `CABINET WALL=Living_TOP OFFSET=2m PADDING=1m WIDTH=${width}mm DEPTH=400mm CLEARANCE=0`];
  const room = (width, type = "BATHTUB", long = 1700) => found(living(...closed(width, type, long)), "CLEARANCE_BLOCKED");
  assert.deepEqual(room(1000), []);
  const blocked = room(1100);
  assert.equal(blocked.length, 1);
  assert.match(blocked[0], /Keep 700mm free there to step out, over a width of at least 700mm \(now 600mm\)\. Move it: /);
  assert.equal(room(600, "SHOWER", 900).length, 1);
  // Two pieces that leave 1000mm between them in two halves leave too little.
  const halves = [...closed(0, "BATHTUB", 1700).slice(0, 3), "CABINET WALL=Living_TOP OFFSET=2.5m PADDING=1m WIDTH=700mm DEPTH=400mm CLEARANCE=0"];
  assert.equal(found(living(...halves), "CLEARANCE_BLOCKED").length, 1);
  // With one end open it is stepped out of there.
  for (const end of [1, 2]) assert.deepEqual(found(living(...halves.filter((_, at) => at !== end)), "CLEARANCE_BLOCKED"), []);
});

// --- double beds from 1300mm ---

test("a bed under 1300mm is a single: its side may stand against a wall", () => {
  const bed = (width) => found(living(`BED WALL=Living_TOP OFFSET=0mm WIDTH=${width}mm`), "CLEARANCE_INTO_WALL");
  assert.deepEqual(bed(1200), []);
  assert.deepEqual(bed(1299), []);
  assert.equal(bed(1300).length, 1);
  // The single still needs its open side, and the double both.
  const beside = (width, depth) => found(living(`BED WALL=Living_TOP OFFSET=0mm WIDTH=${width}mm`, `CABINET WALL=Living_TOP OFFSET=${width + 300}mm WIDTH=1m DEPTH=${depth}mm CLEARANCE=0`), "CLEARANCE_BLOCKED");
  assert.deepEqual([beside(1200, 1400).length, beside(1300, 1400).length], [1, 1]);
  assert.match(beside(1200, 1400)[0], /The cabinet in Living is 300mm from the right side of the bed\. .* over a length of at least 800mm \(now 600mm\)\. Move the cabinet: OFFSET=1800mm or PADDING=2000mm\. Or move the bed: PADDING=1400mm\.$/);
  // 800mm of the single's 2m side is enough to get in and out: a desk may stand beside the rest. A double is made from both sides, and needs 1200mm of each.
  assert.deepEqual([beside(1200, 1200).length, beside(1300, 1200).length], [0, 1]);
  assert.deepEqual(found(living("BED WALL=Living_TOP OFFSET=1m WIDTH=1.6m", "CABINET WALL=Living_TOP OFFSET=2.9m WIDTH=1m DEPTH=800mm CLEARANCE=0"), "CLEARANCE_BLOCKED"), []);
});

// --- a door's landing is as wide as its leaf ---

test("a hinged door's landing lies between its jambs, an opening's or a sliding door's is the whole width", () => {
  const widths = (line) => resolve(twoRooms(line)).openings.find((opening) => opening.wall === "West_RIGHT" || opening.wall === "East_LEFT").clearance
    .map(({ area: [a, b] }) => Math.round(Math.hypot(b.x - a.x, b.y - a.y)));
  assert.deepEqual(widths("DOOR WALL=West_RIGHT OFFSET=1.5m WIDTH=900mm"), [800, 800]);
  assert.deepEqual(widths("DOOR WALL=West_RIGHT OFFSET=1.5m WIDTH=1.6m LEAVES=2"), [1500, 1500]);
  assert.deepEqual(widths("DOOR WALL=West_RIGHT OFFSET=1.5m WIDTH=900mm TYPE=SLIDING"), [900, 900]);
  assert.deepEqual(widths("OPENING WALL=West_RIGHT OFFSET=1.5m WIDTH=900mm"), [900, 900]);
  // A way 600mm wide through the landing is enough: the leaf's is 800mm.
  const beside = (depth) => found(twoRooms("DOOR WALL=West_RIGHT OFFSET=600mm WIDTH=900mm OPENING=OUTWARD", `CABINET WALL=West_BOTTOM OFFSET=3m WIDTH=700mm DEPTH=${depth}mm CLEARANCE=0`), "CLEARANCE_BLOCKED");
  assert.deepEqual(beside(845), []);
  assert.equal(beside(900).length, 1);
});
