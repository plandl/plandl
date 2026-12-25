// How the drawings show what modules/core/test/tall-windows.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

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
