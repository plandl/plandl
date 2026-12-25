// How the drawings show what modules/core/test/glass-doors.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const ENTRANCE = "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END";
const bare = (...lines) => ["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", ...lines].join("\n") + "\n";
const plan = (...lines) => bare(ENTRANCE, ...lines);

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the drawing shows glass leaves in the window blue and a window only beside its door", () => {
  const svg = (...lines) => renderSvg(resolve(plan(...lines)));
  const blue = /fill="#3182ce" stroke="none"/g;
  const solid = svg("DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m");
  const glass = svg("DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE");
  assert.equal((solid.match(blue) ?? []).length, 0);
  assert.equal((glass.match(blue) ?? []).length, 1);
  assert.equal((glass.match(/stroke="#3182ce"[^>]*stroke-dasharray="40 30"/g) ?? []).length, 1, "its swing");
  // Jamb for jamb and leaf for leaf, only the colour differs.
  assert.equal(glass.replaceAll("#3182ce", "#2f855a"), solid.replaceAll("#3182ce", "#2f855a"));
  // The doubled glass of a tall window, two lines for each stretch.
  const panes = (text) => (text.match(/stroke="#3182ce" stroke-width="18"/g) ?? []).length;
  const whole = panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE"));
  assert.ok(whole > 0);
  assert.equal(panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=2m WIDTH=1m")), 2 * whole);
  assert.equal(panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m")), whole);
});
