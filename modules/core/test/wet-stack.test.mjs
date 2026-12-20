// node --test modules/core/test/*.test.mjs (after npm run build) — an upstairs bathroom over, or beside, a wet room below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function stacking(source) {
  const parsed = parseLines(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === "WET_ROOM_NOT_STACKED").map((diagnostic) => diagnostic.message);
}

/** A kitchen and a living room on the ground storey, and a bathroom upstairs at the given cells. */
const house = (bath, ...upper) => plan(
  "GRID LINES_X=[3m,6m,9m,12m] LINES_Y=[4m]",
  "STOREY NAME=Ground",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[1,4] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
  "OPENING BETWEEN=[Kitchen,Living] WIDTH=900mm",
  "STOREY NAME=Upper",
  `ROOM NAME=Bath TYPE=BATHROOM ${bath}`,
  ...upper
);

test("a bathroom over the living room, far from the kitchen, drains across a dry ceiling", () => {
  assert.deepEqual(stacking(house("X=[3,4] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,3] Y=[0,1]")), [
    "Bath on Upper stands over Living on Ground, with no wet room under it or within 1m of it, so its soil pipe runs across the ceiling of a dry room to reach a stack. The nearest wet room below is Kitchen, 6.1m away: move Bath over it or beside it, or put a bathroom, WC or utility room under it."
  ]);
});

test("a bathroom over the kitchen, or beside it with a stack in the wall between, is stacked", () => {
  assert.deepEqual(stacking(house("X=[0,1] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[1,4] Y=[0,1]")), []);
  assert.deepEqual(stacking(house("X=[1,2] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[2,4] Y=[0,1]", "ROOM NAME=Study TYPE=OFFICE X=[0,1] Y=[0,1]")), []);
});

test("a sink below makes a room wet, and a one-storey plan has nothing to stack", () => {
  assert.deepEqual(stacking(house("X=[3,4] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,3] Y=[0,1]").replace("STOREY NAME=Upper", "SINK WALL=Living_RIGHT OFFSET=1m WIDTH=600mm\nSTOREY NAME=Upper")), []);
  assert.deepEqual(stacking(plan("GRID LINES_X=[3m] LINES_Y=[3m]", "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Bath] SIDE=BOTTOM WIDTH=800mm")), []);
});
