// How the drawings show what modules/core/test/sliding-doors.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// A 4m room over another: the wall between them has 3.9m clear, OFFSET 0 at x = 50mm.
const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m,6m]", "ROOM NAME=Low X=[0,1] Y=[0,1]", "ROOM NAME=High X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Low] SIDE=BOTTOM WIDTH=900mm AT=CENTER", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("drawings: two leaves and two arcs, a leaf along the wall with its shut place dashed, a leaf in a white slot", () => {
  const svg = (...lines) => renderSvg(resolve(plan(...lines)), { labels: false });
  const plain = svg();
  const added = (...lines) => svg(...lines);
  const arcs = (text) => (text.match(/ A /g) ?? []).length;
  // Each inner door is drawn from both its rooms.
  assert.equal(arcs(added("DOOR BETWEEN=[Low,High] WIDTH=1.5m LEAVES=2")) - arcs(plain), 4);
  const sliding = added("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING");
  assert.equal(arcs(sliding), arcs(plain), "no swing");
  assert.match(sliding, /fill="none" stroke="#2f855a" stroke-width="10" stroke-dasharray="40 30"/);
  const pocket = added("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=POCKET");
  assert.equal(arcs(pocket), arcs(plain));
  assert.doesNotMatch(pocket, /fill="none" stroke="#2f855a" stroke-width="10" stroke-dasharray/);
});
