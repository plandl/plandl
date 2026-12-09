// node --test modules/core/test/*.test.mjs (after npm run build) — bar stools at a kitchen ISLAND.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { ISLAND_SEATING_CLEARANCE, islandStools, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

/**
 * A 6 x 5m kitchen: counters on its left wall, and an island 1.8m long whose front faces right, 1.7m out from the
 * left wall, so its back keeps the 1m work aisle to the counters (the fridge, 700mm deep).
 */
const kitchen = (island, ...more) => [
  "VERSION 1.0",
  "GRID LINES_X=[6m] LINES_Y=[5m]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm AT=END",
  "WINDOW WALL=Kitchen_TOP OFFSET=2m WIDTH=1.2m",
  "SINK WALL=Kitchen_LEFT OFFSET=1.2m WIDTH=800mm",
  "OVEN WALL=Kitchen_LEFT OFFSET=2m WIDTH=600mm",
  "FRIDGE WALL=Kitchen_LEFT OFFSET=2.6m WIDTH=600mm",
  `ISLAND WALL=Kitchen_LEFT OFFSET=1.2m PADDING=1.7m WIDTH=1.8m ${island}`,
  ...more
].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** The warnings and errors with these codes, as [code, message]; any other error fails the test. */
function diagnostics(source, ...codes) {
  const resolved = resolve(source);
  const errors = resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error" && !codes.includes(diagnostic.code));
  assert.deepEqual(errors, []);
  return resolved.diagnostics.filter((diagnostic) => codes.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

const CODES = ["ISLAND_TOO_MANY_STOOLS", "ISLAND_TOO_SHALLOW", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_OVERLAP", "INVALID_PARAMETER", "MISSING_PARAMETER", "UNKNOWN_PARAMETER"];

test("an island without stools is as before: 1m on both long sides, no stools", () => {
  const island = resolve(kitchen("")).furniture.find((item) => item.type === "ISLAND");
  assert.equal(island.stools, undefined);
  assert.deepEqual(island.clearance.map((clearance) => [clearance.where, clearance.depth]), [["FRONT", 1000], ["BACK", 1000]]);
});

test("STOOLS=FRONT seats one per 600mm on the front, which keeps 1100mm clear; the plan passes", () => {
  const source = kitchen("STOOLS=FRONT");
  assert.deepEqual(diagnostics(source, ...CODES), []);
  const island = resolve(source).furniture.find((item) => item.type === "ISLAND");
  assert.deepEqual(island.stools, { side: "FRONT", count: 3 });
  assert.deepEqual(island.clearance.map((clearance) => [clearance.where, clearance.depth]), [["FRONT", ISLAND_SEATING_CLEARANCE], ["BACK", 1000]]);
});

test("the stools stand beyond the worktop on their side, and the base stops 300mm short of it", () => {
  const front = islandStools(1800, 900, { side: "FRONT", count: 3 });
  assert.deepEqual(front.stools.map((stool) => stool.a), [300, 900, 1500]);
  assert.ok(front.stools.every((stool) => stool.d > 900 && stool.d - 200 < 900), "each stool tucks a little under the worktop");
  assert.deepEqual(front.base, { d0: 0, d1: 600 });
  const back = islandStools(1800, 900, { side: "BACK", count: 2 });
  assert.ok(back.stools.every((stool) => stool.d < 0));
  assert.deepEqual(back.base, { d0: 300, d1: 900 });
});

test("SEATS sets the count; more than fit is a warning with the SEATS and WIDTH that would", () => {
  assert.deepEqual(resolve(kitchen("STOOLS=FRONT SEATS=2")).furniture.find((item) => item.type === "ISLAND").stools, { side: "FRONT", count: 2 });
  assert.deepEqual(diagnostics(kitchen("STOOLS=FRONT SEATS=4"), ...CODES), [[
    "ISLAND_TOO_MANY_STOOLS",
    "ISLAND on Kitchen_LEFT (OFFSET 1200mm, WIDTH 1800mm) has SEATS=4, but each stool needs 600mm of counter, so it seats 3: write SEATS=3, or make WIDTH at least 2400mm."
  ]]);
});

test("an island too shallow for its overhang and a base", () => {
  assert.deepEqual(diagnostics(kitchen("DEPTH=500mm STOOLS=FRONT"), "ISLAND_TOO_SHALLOW"), [[
    "ISLAND_TOO_SHALLOW",
    "ISLAND on Kitchen_LEFT (OFFSET 1200mm, WIDTH 1800mm) is 500mm deep, too shallow for stools at its FRONT: the worktop overhangs 300mm there for knees, over a base at least 300mm deep. Make DEPTH at least 600mm; 900mm is usual."
  ]]);
});

test("a wall too near the stools' side: how far to move, or seat the other side", () => {
  // The room is 5.9m wide inside: pushed out to PADDING 4.1m, the island's front is 900mm from the right wall.
  const source = kitchen("STOOLS=FRONT").replace("PADDING=1.7m", "PADDING=4.1m");
  const found = diagnostics(source, "CLEARANCE_INTO_WALL").filter(([, message]) => message.startsWith("ISLAND"));
  assert.equal(found.length, 1);
  assert.match(found[0][1], /needs 1100mm clear in front of it, but a wall is 900mm away\. Its stools stand there, and people walk past behind them: move it 200mm further from that wall, or seat them on the other side with STOOLS=BACK\./);
  // Seated toward its own wall: the PADDING that leaves room behind the stools.
  const toWall = diagnostics(kitchen("STOOLS=BACK").replace(/SINK.*\n|OVEN.*\n|FRIDGE.*\n/g, "").replace("PADDING=1.7m", "PADDING=800mm"), "CLEARANCE_INTO_WALL");
  assert.deepEqual(toWall.map(([, message]) => message), [
    "ISLAND with its stools on Kitchen_LEFT (OFFSET 1200mm, WIDTH 1800mm) needs 1100mm clear behind it, toward its wall, but a wall is 800mm away. Its stools stand there, and people walk past behind them: make PADDING at least 1100mm, or seat them on the other side with STOOLS=FRONT."
  ]);
  // Seated at the back, toward the counters, the stools stand in the work aisle and that side needs 1100mm.
  const back = diagnostics(kitchen("STOOLS=BACK"), "CLEARANCE_BLOCKED").map(([, message]) => message);
  assert.ok(back.some((message) => message.startsWith("ISLAND with its stools on Kitchen_LEFT") && message.includes("clearance in front of SINK")), back.join("\n"));
});

test("furniture in the stools' clearance is told to move clear or to seat the other side", () => {
  const source = kitchen("STOOLS=FRONT", "TABLE WALL=Kitchen_LEFT OFFSET=1.2m PADDING=3.3m WIDTH=1.2m DEPTH=800mm CHAIRS=[]");
  const found = diagnostics(source, "CLEARANCE_BLOCKED").map(([, message]) => message).filter((message) => message.includes("in front of ISLAND with its stools"));
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0], /The island's stools stand there, with room to walk past behind them: move TABLE 1100mm clear of the worktop's edge, or seat them on the other side with STOOLS=BACK\./);
});

test("STOOLS and SEATS are checked as they are read", () => {
  const messages = (island) => diagnostics(kitchen(island), ...CODES).map(([code, message]) => `${code} ${message}`);
  assert.deepEqual(messages("STOOLS=START"), ["INVALID_PARAMETER ISLAND STOOLS must be FRONT or BACK, the long side of the island the stools stand at: FRONT away from its wall, BACK toward it."]);
  assert.deepEqual(messages("STOOLS=FRONT SEATS=2.5"), ["INVALID_PARAMETER ISLAND SEATS must be a whole number of stools, at least 1, such as SEATS=3."]);
  assert.deepEqual(messages("STOOLS=FRONT SEATS=600mm"), ["INVALID_PARAMETER ISLAND SEATS must be a whole number of stools, at least 1, such as SEATS=3."]);
  assert.deepEqual(messages("SEATS=2"), ["MISSING_PARAMETER ISLAND SEATS is how many stools stand at it: write STOOLS=FRONT or STOOLS=BACK too, the side they stand at."]);
  assert.deepEqual(messages("CHAIRS=[FRONT]"), ["UNKNOWN_PARAMETER Unknown ISLAND parameter CHAIRS."]);
});

test("the drawing shows a round stool for each seat, beside the island", () => {
  const svg = renderSvg(resolve(kitchen("STOOLS=FRONT SEATS=2")));
  const island = svg.match(/<g data-furniture="ISLAND"[^>]*>(.*?)<\/g>/)[1];
  // Each stool is a seat and a ring inside it.
  assert.equal((island.match(/<ellipse /g) ?? []).length, 4);
  const plain = renderSvg(resolve(kitchen(""))).match(/<g data-furniture="ISLAND"[^>]*>(.*?)<\/g>/)[1];
  assert.equal((plain.match(/<ellipse /g) ?? []).length, 0);
});
