// node --test modules/core/test/*.test.mjs (after npm run build) — BATHTUB QUADRANT and PENTAGON: corner baths.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inferSource, orientSource, parseLines, resolvePlan } from "@plandl/core/internal";

// A bathroom 3 x 2.9m inside, its corner at (50, 50).
const bathroom = (...lines) => ["VERSION 1.0", "GRID LINES_X=[3.1m] LINES_Y=[3m]", "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Bath] SIDE=BOTTOM WIDTH=900mm AT=END", "SINK WALL=Bath_LEFT OFFSET=0 WIDTH=600mm DEPTH=450mm", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const messages = (source, severity) => resolve(source).diagnostics.filter((entry) => entry.severity === severity).map((entry) => entry.message);
const bath = (source) => resolve(source).furniture.find((item) => item.type === "BATHTUB");
const rounded = (points) => points.map(({ x, y }) => [Math.round(x), Math.round(y)]);

test("a corner bath is as deep as it is wide, and stands on its outline alone", () => {
  const source = bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m SHAPE=QUADRANT CORNER=START");
  assert.deepEqual(messages(source, "warning"), []);
  const item = bath(source);
  assert.deepEqual(item.corner, { shape: "QUADRANT", at: "START" });
  assert.equal(item.depth, 1400);
  const points = rounded(item.outline);
  // The corner, then the ends: the front leaves each wall after 30% of 1400 = 420mm.
  assert.deepEqual(points.slice(0, 3), [[50, 2950], [1450, 2950], [1450, 2530]]);
  assert.deepEqual(points.slice(-2), [[470, 1550], [50, 1550]]);
  const parsed = parseLines(source);
  assert.match(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)), /SHAPE=QUADRANT CORNER=START INFER DEPTH=1400mm/);
  // A plain bath is as it was.
  const plain = bath(bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m"));
  assert.equal(plain.depth, 800);
  assert.equal("corner" in plain || "outline" in plain, false);
});

test("PENTAGON is cut straight across, and DEPTH makes an offset bath", () => {
  const item = bath(bathroom("BATHTUB WALL=Bath_TOP OFFSET=1.5m WIDTH=1.5m DEPTH=1m SHAPE=PENTAGON CORNER=END"));
  // Its corner is at the top right; the front leaves each wall after 45% of 1000mm.
  assert.deepEqual(rounded(item.outline), [[3050, 2950], [1550, 2950], [1550, 2500], [2600, 1950], [3050, 1950]]);
});

test("the activity space is a 700mm square in front of the middle of the front, turned to face it", () => {
  const [space] = bath(bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m SHAPE=PENTAGON CORNER=START")).clearance;
  assert.equal(space.depth, 700);
  const side = (a, b) => Math.round(Math.hypot(space.area[a].x - space.area[b].x, space.area[a].y - space.area[b].y));
  assert.deepEqual([side(0, 1), side(1, 2), side(2, 3), side(3, 0)], [700, 700, 700, 700]);
  // The front's middle: 630 + 770 / 2 = 1015mm out along both walls.
  assert.deepEqual([Math.round((space.area[0].x + space.area[1].x) / 2), Math.round((space.area[0].y + space.area[1].y) / 2)], [50 + 1015, 2950 - 1015]);
  assert.equal(bath(bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m SHAPE=PENTAGON CORNER=START CLEARANCE=0")).clearance.length, 0);
  // A washer may stand inside the rectangle round the bath, past its cut front, but not on the bath itself.
  const washer = (padding, offset) => resolve(bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m SHAPE=PENTAGON CORNER=START CLEARANCE=0", `WASHER WALL=Bath_LEFT OFFSET=${offset}mm PADDING=${padding}mm WIDTH=400mm DEPTH=400mm CLEARANCE=0`)).diagnostics.filter((entry) => /overlap/i.test(entry.message));
  assert.deepEqual(washer(1100, 1400), []);
  assert.equal(washer(700, 1700).length, 1);
});

test("BATH_NOT_IN_CORNER gives the OFFSET that puts it in its corner", () => {
  const [off] = messages(bathroom("BATHTUB WALL=Bath_TOP OFFSET=1.2m WIDTH=1.4m SHAPE=QUADRANT CORNER=END"), "warning");
  assert.match(off, /The corner bathtub in Bath does not stand in a corner.*right end stops 400mm short of the wall beside it; use OFFSET=1600mm/);
  assert.deepEqual(messages(bathroom("BATHTUB WALL=Bath_TOP OFFSET=1.6m WIDTH=1.4m SHAPE=QUADRANT CORNER=END"), "warning"), []);
  const [padded] = messages(bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 PADDING=100mm WIDTH=1.4m SHAPE=QUADRANT CORNER=START"), "warning");
  assert.match(padded, /it stands 100mm off its wall; remove PADDING/);
});

test("errors: a shape with a corner needs it, and a corner needs its shape", () => {
  const error = (fields) => messages(bathroom(`BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m ${fields}`), "error")[0];
  assert.match(error("SHAPE=QUADRANT"), /requires CORNER, the end in the room's corner: write CORNER=START or CORNER=END/);
  assert.match(error("SHAPE=QUADRANT CORNER=LEFT"), /CORNER must be START or END/);
  assert.match(error("SHAPE=ROUND"), /SHAPE must be RECTANGLE, QUADRANT or PENTAGON/);
  assert.match(error("CORNER=START"), /CORNER goes with a SHAPE that has one: write SHAPE=QUADRANT CORNER=START/);
});

test("turned and mirrored, it stays in the same corner of the room", () => {
  const source = bathroom("BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.5m DEPTH=1m SHAPE=QUADRANT CORNER=START");
  const corner = (text) => rounded(bath(text).outline)[0];
  const before = corner(source);
  assert.deepEqual(before, [50, 2950]);
  // The grid is 3.1 x 3m. Mirrored, x becomes 3100 - x; turned clockwise, (x, y) becomes (y, 3100 - x).
  assert.deepEqual(corner(orientSource(source, 0, true)), [3050, 2950]);
  assert.deepEqual(corner(orientSource(source, 1)), [2950, 3050]);
  for (const [turns, mirror] of [[0, true], [1, false], [2, false], [3, true]]) assert.deepEqual(messages(orientSource(source, turns, mirror), "warning"), [], `${turns} ${mirror}`);
});
