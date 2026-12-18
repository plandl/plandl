// node --test modules/core/test/*.test.mjs (after npm run build) — out of doors: paving round a pool, a barbecue
// away from the house, and a way from the carport or garage into the house.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

/** The warnings with the given code, as messages; the plan must have no errors. */
function warnings(code, source) {
  const parsed = parsePlan(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
}

/** A hall on a plot, a terrace behind it, and lawn to the left of both and beyond the terrace. */
const garden = (...lines) => plan(
  "GRID LINES_X=[3m,5m,9m,14m] LINES_Y=[4m,10m,16m,20m]",
  "PLOT NAME=Garden X=[0,4] Y=[0,4]",
  "ROOM NAME=Hall X=[1,3] Y=[1,2]",
  "TERRACE NAME=Terrace X=[1,3] Y=[2,3]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=START",
  "DOOR BETWEEN=[Hall,Terrace] WIDTH=900mm",
  ...lines
);

test("a pool on the lawn has no terrace round it", () => {
  assert.deepEqual(warnings("POOL_NO_SURROUND", garden("POOL WALL=Garden_LEFT OFFSET=5m PADDING=500mm WIDTH=3m DEPTH=2m")), [
    "The pool in the garden stands on the lawn of Garden, with no terrace round it, so people step out of the water onto grass. Put it on a TERRACE that reaches at least 1.2m past it on every side not against a wall."
  ]);
});

test("a pool at the edge of its terrace is told the PADDING that gives it a deck behind", () => {
  assert.deepEqual(warnings("POOL_NO_SURROUND", garden("POOL WALL=Terrace_TOP OFFSET=1.5m WIDTH=3m DEPTH=2m")), [
    "The pool on Terrace has no paving behind it, and a pool needs a 1.2m deck of terrace round it on every side not against a wall, so its edge can be walked round and nobody steps out onto grass. Move it: PADDING=1200mm, or make the terrace larger."
  ]);
  assert.deepEqual(warnings("POOL_NO_SURROUND", garden("POOL WALL=Terrace_TOP OFFSET=1.5m PADDING=1.2m WIDTH=3m DEPTH=2m")), []);
});

test("a pool near the end of its terrace is told the OFFSET, and one against the house needs no deck behind", () => {
  assert.deepEqual(warnings("POOL_NO_SURROUND", garden("POOL WALL=Terrace_TOP OFFSET=500mm PADDING=1.2m WIDTH=3m DEPTH=2m")), [
    "The pool on Terrace has only 500mm of paving at its START end, and a pool needs a 1.2m deck of terrace round it on every side not against a wall, so its edge can be walked round and nobody steps out onto grass. Move it: OFFSET=1200mm, or make the terrace larger."
  ]);
  assert.deepEqual(warnings("POOL_NO_SURROUND", garden("POOL WALL=Terrace_BOTTOM OFFSET=1.5m WIDTH=3m DEPTH=2m")), []);
});

test("an indoor pool needs no terrace", () => {
  assert.deepEqual(warnings("POOL_NO_SURROUND", plan("GRID LINES_X=[12m] LINES_Y=[8m]", "ROOM NAME=Hall X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m",
    "POOL WALL=Hall_TOP OFFSET=2m WIDTH=6m DEPTH=3m")), []);
});

test("a barbecue on the terrace near the house is told where to move it", () => {
  assert.deepEqual(warnings("BARBECUE_NEAR_HOUSE", garden("BARBECUE WALL=Terrace_BOTTOM OFFSET=4m PADDING=600mm WIDTH=1.4m")), [
    "The barbecue on Terrace stands 0.6m from the outer wall of Hall, and 2.77m from the door between Terrace and Hall: its smoke blows in at the windows and doors, and its heat reaches the wall. Move it 3m from the house's walls (fire services ask 10ft): PADDING=3000mm or OFFSET=9570mm."
  ]);
  assert.deepEqual(warnings("BARBECUE_NEAR_HOUSE", garden("BARBECUE WALL=Terrace_BOTTOM OFFSET=4m PADDING=3m WIDTH=1.4m")), []);
});

/** A hall on a plot with a carport or a garage beside it, and a path from the gate to the front door. */
const drive = (...lines) => plan(
  "GRID LINES_X=[3m,5m,9m,14m] LINES_Y=[4m,10m,13m]",
  "PLOT NAME=Garden X=[0,4] Y=[0,3]",
  "ROOM NAME=Hall X=[1,3] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=START",
  "GATE WALL=Garden_BOTTOM OFFSET=3m WIDTH=1m",
  "WALKWAY NAME=Path X=[1,2] Y=[0,1]",
  ...lines
);

test("a carport with no door to the house and no path to its door has no way in", () => {
  assert.deepEqual(warnings("CARPORT_NO_WAY_IN", drive("TERRACE NAME=Port TYPE=CARPORT X=[3,4] Y=[1,2]")), [
    "Port has no way into the house: no door joins it to a room, and no walkway or terrace leads from it to a door of the house, so from the car it is 5.7m over the garden to the door on Hall_BOTTOM. Add DOOR BETWEEN=[Port,Hall] WIDTH=900mm, or a WALKWAY from it to the door on Hall_BOTTOM."
  ]);
  assert.deepEqual(warnings("CARPORT_NO_WAY_IN", drive("TERRACE NAME=Port TYPE=CARPORT X=[3,4] Y=[1,2]", "DOOR BETWEEN=[Port,Hall] WIDTH=900mm")), []);
  assert.deepEqual(warnings("CARPORT_NO_WAY_IN", drive("TERRACE NAME=Port TYPE=CARPORT X=[3,4] Y=[1,2]", "WALKWAY NAME=Drive X=[2,4] Y=[0,1]")), []);
});

test("a garage whose only way out is its garage door has no way into the house", () => {
  const garage = ["ROOM NAME=Garage TYPE=GARAGE X=[3,4] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2.5m TYPE=SECTIONAL"];
  assert.equal(warnings("CARPORT_NO_WAY_IN", drive(...garage)).length, 1);
  assert.deepEqual(warnings("CARPORT_NO_WAY_IN", drive(...garage, "DOOR BETWEEN=[Hall,Garage] WIDTH=900mm")), []);
});
