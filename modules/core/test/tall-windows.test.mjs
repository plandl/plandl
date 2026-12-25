// node --test modules/core/test/*.test.mjs (after npm run build) — WINDOW TALL=TRUE: glass down to the floor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { openingHeights, resolvePlan, windowGlass, WINDOW_HEAD } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

function found(source, code) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
}

test("TALL=TRUE marks the window; FALSE and no TALL leave it out", () => {
  const tall = resolve(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE"));
  assert.equal(tall.openings.find((opening) => opening.type === "WINDOW").tall, true);
  for (const written of ["TALL=FALSE", ""]) {
    const plain = resolve(plan(`WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m ${written}`));
    assert.equal("tall" in plain.openings.find((opening) => opening.type === "WINDOW"), false);
  }
});

test("TALL takes TRUE or FALSE, and only on a WINDOW", () => {
  const bad = resolve(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=YES"));
  assert.ok(bad.diagnostics.some((diagnostic) => diagnostic.severity === "error" && diagnostic.message.includes("TALL") && diagnostic.message.includes("TRUE, CEILING or FALSE")));
  const door = resolve(plan("DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=900mm TALL=TRUE"));
  assert.ok(door.diagnostics.some((diagnostic) => diagnostic.severity === "error" && diagnostic.message.includes("TALL")));
});

test("a tall window's glass reaches the floor and keeps the window head", () => {
  const heights = openingHeights(3000);
  assert.deepEqual(windowGlass({ tall: true }, heights), { sill: 0, head: WINDOW_HEAD });
  assert.deepEqual(windowGlass({}, heights), { sill: heights.sill, head: heights.head });
});

test("a sofa may stand under a window and before a tall one, but a wardrobe before neither", () => {
  const sofa = "SOFA WALL=Living_TOP OFFSET=1m PADDING=100mm WIDTH=2m";
  const wardrobe = (padding) => `WARDROBE WALL=Living_TOP OFFSET=1m PADDING=${padding}mm WIDTH=2m DEPTH=600mm CLEARANCE=0`;
  for (const tall of ["", " TALL=TRUE", " TALL=CEILING"]) {
    const window = `WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m${tall}`;
    assert.deepEqual(found(plan(window, sofa), "CLEARANCE_BLOCKED"), []);
    const [message, ...rest] = found(plan(window, wardrobe(100)), "CLEARANCE_BLOCKED");
    assert.deepEqual(rest, []);
    assert.match(message, /^The wardrobe in Living stands 100mm in front of the (tall )?window\. Tall furniture there blocks the light and the reach to open it: keep it 600mm away\./);
    assert.deepEqual(found(plan(`${window} CLEARANCE=0`, wardrobe(100)), "CLEARANCE_BLOCKED"), []);
    assert.deepEqual(found(plan(window, wardrobe(700)), "CLEARANCE_BLOCKED"), []);
  }
});

test("a tall window counts as a window for daylight", () => {
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE"), "NO_WINDOW"), []);
});
