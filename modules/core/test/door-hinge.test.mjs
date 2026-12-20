// node --test modules/core/test/*.test.mjs (after npm run build) — a door beside a corner hangs from the corner's side:
// without HINGE it is hung so, and a HINGE written the other way is DOOR_HINGE_SIDE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

// A bedroom over a living room, its ensuite to the right; the bedroom's door is on its BOTTOM wall, 3.9m long inside.
const plan = (door, ...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,6.2m] LINES_Y=[3m,6.6m]",
  "ROOM NAME=Living X=[0,2] Y=[0,1]", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "ROOM NAME=Ensuite X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=LEFT WIDTH=900mm AT=CENTER", "DOOR WALL=Ensuite_BOTTOM OFFSET=1m WIDTH=800mm", door, ...lines].join("\n") + "\n";
const near = { START: "OFFSET=100mm", END: "OFFSET=2900mm", MIDDLE: "OFFSET=1500mm" };
const door = (at, hinge) => `DOOR WALL=Bedroom_BOTTOM ${near[at]} WIDTH=900mm${hinge ? ` HINGE=${hinge}` : ""}`;

function resolved(source) {
  const parsed = parseLines(source);
  const result = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(result.diagnostics.filter((entry) => entry.severity === "error"), []);
  return {
    hinge: result.openings.find((opening) => opening.wall === "Bedroom_BOTTOM").hinge,
    warnings: result.diagnostics.filter((entry) => entry.code === "DOOR_HINGE_SIDE").map((entry) => entry.message)
  };
}
const other = (hinge) => (hinge === "LEFT" ? "RIGHT" : "LEFT");

test("a door beside a corner with no HINGE is hung from the corner's side, at either end of its wall", () => {
  const start = resolved(plan(door("START")));
  const end = resolved(plan(door("END")));
  // LEFT was the default everywhere; now the hinge goes to whichever end has the corner.
  assert.notEqual(start.hinge, end.hinge);
  assert.deepEqual([...start.warnings, ...end.warnings], []);
  assert.deepEqual(resolved(plan(door("START", start.hinge))), start);
  assert.deepEqual(resolved(plan(door("END", end.hinge))), end);
  // In the middle of its wall it keeps the default.
  assert.deepEqual(resolved(plan(door("MIDDLE"))), { hinge: "LEFT", warnings: [] });
});

test("DOOR_HINGE_SIDE: a HINGE written on the side away from the corner, and the HINGE that folds it back", () => {
  for (const at of ["START", "END"]) {
    const right = resolved(plan(door(at))).hinge;
    const { hinge, warnings } = resolved(plan(door(at, other(right))));
    assert.equal(hinge, other(right), at);
    assert.equal(warnings.length, 1, at);
    assert.match(warnings[0], new RegExp(`^The door between Bedroom and Living has its handle \\d+mm from the wall beside it, so when it stands open its leaf sticks out into Bedroom, with a pocket behind it that nobody can use\\. Write HINGE=${right} to hang it from the side by that wall, where it folds back flat against it\\.$`), at);
  }
});

test("a door whose leaf could not fold back by the corner keeps its hinge, with no warning", () => {
  // A wardrobe in the corner, where the leaf would stand open.
  const wardrobe = "WARDROBE WALL=Bedroom_LEFT OFFSET=0mm WIDTH=1m";
  const free = resolved(plan(door("START"))).hinge;
  assert.notEqual(free, "LEFT");
  assert.deepEqual(resolved(plan(door("START"), wardrobe)), { hinge: "LEFT", warnings: [] });
  assert.deepEqual(resolved(plan(door("START", "LEFT"), wardrobe)).warnings, []);
});
