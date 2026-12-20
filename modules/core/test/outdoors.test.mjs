// node --test modules/core/test/*.test.mjs (after npm run build) — out of doors in a building plan: a barbecue on a
// terrace away from the house.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

/** The warnings with the given code, as messages; the plan must have no errors. */
function warnings(code, source) {
  const parsed = parseLines(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
}

/** A hall, and a terrace behind it. */
const garden = (...lines) => plan(
  "GRID LINES_X=[2m,6m] LINES_Y=[6m,12m]",
  "ROOM NAME=Hall X=[0,2] Y=[0,1]",
  "TERRACE NAME=Terrace X=[0,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=START",
  "DOOR BETWEEN=[Hall,Terrace] WIDTH=900mm",
  ...lines
);

test("a barbecue on the terrace near the house is told where to move it", () => {
  assert.deepEqual(warnings("BARBECUE_NEAR_HOUSE", garden("BARBECUE WALL=Terrace_BOTTOM OFFSET=4m PADDING=600mm WIDTH=1.4m")), [
    "The barbecue on Terrace stands 0.6m from the outer wall of Hall, and 2.77m from the door between Terrace and Hall: its smoke blows in at the windows and doors, and its heat reaches the wall. Move it 3m from the house's walls (fire services ask 10ft): PADDING=3000mm or OFFSET=9570mm."
  ]);
  assert.deepEqual(warnings("BARBECUE_NEAR_HOUSE", garden("BARBECUE WALL=Terrace_BOTTOM OFFSET=4m PADDING=3m WIDTH=1.4m")), []);
});
