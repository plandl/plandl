// node --test modules/core/test/*.test.mjs (after npm run build) — BED_HEAD_AT_WINDOW: a bed's head against a window.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADVICE, parseLines, resolvePlan } from "@plandl/core/internal";

/** A 4m square bedroom with a door at the bottom left, and these lines. */
const bedroom = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[4m]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "DOOR WALL=Bed_BOTTOM OFFSET=200mm WIDTH=900mm", ...lines].join("\n") + "\n";

/** The BED_HEAD_AT_WINDOW diagnostics, as [severity, message]; the plan must have no errors. */
function atWindow(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan.diagnostics.filter(({ code }) => code === "BED_HEAD_AT_WINDOW").map(({ severity, message }) => [severity, message]);
}

const WHY = "A head under a window lies in the cold and the draught off the glass, and the window is hard to reach to open, shut or curtain.";

test("a bed whose head is against a window is given advice, with walls that have none", () => {
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=1.4m WIDTH=1.2m", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m NIGHTSTANDS=BOTH")), [[
    "advice",
    `The bed in Bed has its head against the window in Bed: along Bed_TOP the window runs 1400mm-2600mm, and the bed 1200mm-2800mm. ${WHY} Stand it against a wall with no window or door: WALL=Bed_LEFT or WALL=Bed_RIGHT.`
  ]]);
});

test("the message gives the least OFFSET that clears the window; moved there, it is clear", () => {
  const advice = atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=300mm WIDTH=900mm", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1.6m"));
  assert.equal(advice.length, 1);
  const [, offset] = advice[0][1].match(/Move it along the wall: OFFSET=(\d+)mm/);
  assert.equal(offset, "1150");
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=300mm WIDTH=900mm", `BED WALL=Bed_TOP OFFSET=${offset}mm WIDTH=1.6m`)), []);
});

test("with several windows on the wall, the move clears every one", () => {
  const source = bedroom("WINDOW WALL=Bed_TOP OFFSET=300mm WIDTH=600mm", "WINDOW WALL=Bed_TOP OFFSET=1.5m WIDTH=600mm", "BED WALL=Bed_TOP OFFSET=700mm WIDTH=900mm");
  const [[, message]] = atWindow(source);
  const offsets = [...message.matchAll(/OFFSET=(\d+)mm/g)].map(([, value]) => value);
  assert.ok(offsets.length > 0, message);
  for (const offset of offsets) assert.deepEqual(atWindow(source.replace("OFFSET=700mm WIDTH=900mm", `OFFSET=${offset}mm WIDTH=900mm`)), [], offset);
});

test("a window on another wall, behind a nightstand only, by a frame's width, or a bed pulled out from the wall is not", () => {
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_RIGHT OFFSET=1.4m WIDTH=1.2m", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m")), []);
  // A narrow window over the nightstand beside the bed's head.
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=700mm WIDTH=400mm", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m NIGHTSTANDS=BOTH")), []);
  // 50mm of overlap is the window's frame at the bed's edge; 60mm is its glass.
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=400mm WIDTH=850mm", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m")), []);
  assert.equal(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=400mm WIDTH=860mm", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m")).length, 1);
  assert.deepEqual(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=1.4m WIDTH=1.2m", "BED WALL=Bed_TOP OFFSET=1.2m PADDING=400mm WIDTH=1.6m")), []);
  assert.equal(atWindow(bedroom("WINDOW WALL=Bed_TOP OFFSET=1.4m WIDTH=1.2m", "BED WALL=Bed_TOP OFFSET=1.2m PADDING=300mm WIDTH=1.6m")).length, 1);
});

test("it is advice, so check --strict passes it", () => {
  assert.ok(ADVICE.has("BED_HEAD_AT_WINDOW"));
});
