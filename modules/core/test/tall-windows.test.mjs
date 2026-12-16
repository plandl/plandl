// node --test modules/core/test/*.test.mjs (after npm run build) — WINDOW TALL=TRUE: glass down to the floor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { openingHeights, resolvePlan, windowGlass, WINDOW_HEAD } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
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

test("a sofa may stand under a window, but not in front of a tall one", () => {
  const sofa = "SOFA WALL=Living_TOP OFFSET=1m PADDING=100mm WIDTH=2m";
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m", sofa), "CLEARANCE_BLOCKED"), []);
  const [message, ...rest] = found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE", sofa), "CLEARANCE_BLOCKED");
  assert.deepEqual(rest, []);
  assert.match(message, /in the 600mm clearance in front of the tall window on Living_TOP \(OFFSET 1000mm-3000mm\)/);
  assert.match(message, /keep SOFA 600mm away from it, or write CLEARANCE=0 on the window if it is fixed glass/);
  // Fixed glass: CLEARANCE=0 lets the sofa stand against it.
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE CLEARANCE=0", sofa), "CLEARANCE_BLOCKED"), []);
  // 600mm clear of the glass is enough.
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE", "SOFA WALL=Living_TOP OFFSET=1m PADDING=700mm WIDTH=2m"), "CLEARANCE_BLOCKED"), []);
});

test("a tall window counts as a window for daylight", () => {
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE"), "NO_WINDOW"), []);
});

test("the drawing shows a tall window like the others in blue, with doubled glass, a threshold and no sill lines", () => {
  const svg = (window) => renderSvg(resolve(plan(window)));
  const tall = svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE");
  const plain = svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m");
  // No tint: the gap stays white, as every other window's.
  assert.ok(!tall.includes('fill="#bee3f8"'));
  // A plain window draws a sill line on each face (and its glass, thicker); a tall one draws its glass as two thin
  // lines in the same blue and widths, and a thin grey threshold.
  const lines = (text, colour, width) => (text.match(new RegExp(`stroke="${colour}" stroke-width="${width}"`, "g")) ?? []).length;
  assert.equal(lines(plain, "#3182ce", 18), 2);
  assert.equal(lines(plain, "#3182ce", 24), 1);
  assert.equal(lines(tall, "#3182ce", 18), 2);
  assert.equal(lines(tall, "#3182ce", 24), 0);
  assert.equal(lines(tall, "#4a5568", 12), 1);
  assert.equal(lines(plain, "#4a5568", 12), 0);
});
