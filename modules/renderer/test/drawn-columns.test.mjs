// How the drawings show what modules/core/test/columns.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// An open room 8 x 8m over a bearing line at X = 4m, and two rooms beside it whose wall is on Y = 4m.
const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,8m,12m] LINES_Y=[4m,8m]", "BEARING X=[1] Y=[1]", "ROOM NAME=Open X=[0,2] Y=[0,2]",
  "ROOM NAME=Low X=[2,3] Y=[0,1]", "ROOM NAME=High X=[2,3] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Open] SIDE=BOTTOM WIDTH=1m",
  "DOOR BETWEEN=[Open,Low] WIDTH=800mm AT=CENTER", "DOOR BETWEEN=[Open,High] WIDTH=800mm AT=CENTER", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("drawn filled like the walls' joins, and a room's label moves off one under it", () => {
  const svg = renderSvg(resolve(plan("COLUMN X=1 Y=1")));
  assert.equal(svg.match(/<polygon points="[^"]*" fill="#2d3748" stroke="none"\/>/g).length, renderSvg(resolve(plan())).match(/<polygon points="[^"]*" fill="#2d3748" stroke="none"\/>/g).length + 1);
  const at = (text) => /x="([\d.]+)" y="([\d.]+)"[^>]*>Open</.exec(text).slice(1).map(Number);
  const [from, to] = [at(renderSvg(resolve(plan()))), at(svg)];
  // Its name and area reach about 450mm down from the name's line and 200mm up, and the column 125mm from its middle.
  assert.ok(Math.hypot(to[0] - from[0], to[1] - from[1]) >= 300, `${from} ${to}`);
});
