// How the drawings show what modules/core/test/cooktop-worktop.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// A kitchen 4.9 x 4.4m inside, its door at the bottom.
const kitchen = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4.5m]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm AT=END", "WINDOW WALL=Kitchen_LEFT OFFSET=1m WIDTH=1m", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const COUNTER = "CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=3.2m";

test("drawings: one plain worktop, with the sink's bowl and the cooktop's zones drawn over it", () => {
  const svg = renderSvg(resolve(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm", "SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm", COUNTER)), { labels: false });
  const order = [...svg.matchAll(/data-furniture="(\w+)"/g)].map((match) => match[1]);
  assert.deepEqual(order, ["CABINET", "COOKTOP", "SINK"], "whatever order they are written in");
  const body = (type) => svg.match(new RegExp(`<g data-furniture="${type}"[^>]*>(.*?)</g>`))[1];
  assert.equal((body("CABINET").match(/<line/g) ?? []).length, 0, "no doors or diagonal");
  assert.equal((body("COOKTOP").match(/<ellipse/g) ?? []).length, 8, "four zones, each with its inner ring");
  assert.equal((body("COOKTOP").match(/<rect/g) ?? []).length, 1, "the glass alone");
  const alone = renderSvg(resolve(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=800mm")), { labels: false });
  assert.equal((alone.match(/<g data-furniture="COOKTOP".*?<\/g>/)[0].match(/<ellipse/g) ?? []).length, 10, "five zones from 750mm");
});
