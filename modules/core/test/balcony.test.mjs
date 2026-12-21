// node --test modules/core/test/*.test.mjs (after npm run build) — BALCONY_UNSUPPORTED: a balcony held by the house
// alone reaches at most 1.5m out from it; further out it stands on columns or rooms below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

// A two-storey house 6m wide, 5m deep, with a balcony along its front over a porch. DEEP is how far the balcony
// and the porch reach out: Y line 1 is the house's front wall.
const plan = (deep, { ground = [], upper = [], bearing = [] } = {}) => ["VERSION 1.0",
  `GRID LINES_X=[3m,6m] LINES_Y=[${deep},${parseFloat(deep) + 5}m]`, ...bearing,
  "STOREY NAME=Ground HEIGHT=3m", "TERRACE NAME=Porch X=[0,2] Y=[0,1]", "ROOM NAME=Living X=[0,1] Y=[1,2]", "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=TOP",
  "DOOR BETWEEN=[Porch,Living] WIDTH=900mm AT=CENTER", "OPENING BETWEEN=[Living,Stair] WIDTH=900mm", ...ground,
  "STOREY NAME=Upper HEIGHT=3m", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "TERRACE NAME=Balcony X=[0,2] Y=[0,1]",
  "OPENING BETWEEN=[Bedroom,Stair] WIDTH=900mm AT=END", "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm AT=CENTER GLASS=TRUE", ...upper].join("\n") + "\n";

function found(source) {
  const parsed = parseLines(source);
  const result = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(result.diagnostics.filter((entry) => entry.severity === "error"), []);
  return result.diagnostics.filter((entry) => entry.code === "BALCONY_UNSUPPORTED").map((entry) => entry.message);
}

test("a balcony 1.5m deep is held by the house; one 2m deep with nothing under it is BALCONY_UNSUPPORTED", () => {
  assert.deepEqual(found(plan("1.5m")), []);
  const [message, ...rest] = found(plan("2m"));
  assert.deepEqual(rest, []);
  assert.match(message, /^Balcony on Upper reaches \d+mm out from the house with nothing under its outer edge, and a balcony held by the house alone reaches at most 1500mm\. Under its outer corners on Ground, write COLUMN X=0 Y=0 and COLUMN X=2 Y=0, with BEARING Y=\[0\]; or put a room under it, or make it at most 1500mm deep\.$/);
});

test("columns at its outer corners, as the message writes them, carry it", () => {
  const columns = { ground: ["COLUMN X=0 Y=0", "COLUMN X=2 Y=0"], bearing: ["BEARING Y=[0]"] };
  assert.deepEqual(found(plan("2m", columns)), []);
  // Columns against the house wall hold nothing up at the outer edge.
  assert.equal(found(plan("2m", { ground: ["COLUMN X=0 Y=1", "COLUMN X=2 Y=1"], bearing: ["BEARING Y=[1]"] })).length, 1);
});

test("a roof terrace over rooms of the storey below needs no columns", () => {
  const roofTerrace = plan("2m").replace("TERRACE NAME=Porch X=[0,2] Y=[0,1]", "ROOM NAME=Study X=[0,2] Y=[0,1]").replace("DOOR BETWEEN=[Porch,Living]", "DOOR BETWEEN=[OUTSIDE,Study] SIDE=BOTTOM WIDTH=900mm AT=CENTER\nDOOR BETWEEN=[Study,Living]");
  assert.deepEqual(found(roofTerrace), []);
});
