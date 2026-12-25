// How the drawings show what modules/core/test/island-stools.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

/**
 * A 6 x 5m kitchen: counters on its left wall, and an island 1.8m long whose front faces right, 1.7m out from the
 * left wall, so its back keeps the 1m work aisle to the counters (600mm deep).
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
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the drawing shows a round stool for each seat, beside the island", () => {
  const svg = renderSvg(resolve(kitchen("STOOLS=FRONT SEATS=2")));
  const island = svg.match(/<g data-furniture="ISLAND"[^>]*>(.*?)<\/g>/)[1];
  // Each stool is a seat and a ring inside it.
  assert.equal((island.match(/<ellipse /g) ?? []).length, 4);
  const plain = renderSvg(resolve(kitchen(""))).match(/<g data-furniture="ISLAND"[^>]*>(.*?)<\/g>/)[1];
  assert.equal((plain.match(/<ellipse /g) ?? []).length, 0);
});
