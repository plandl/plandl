// How the drawings show what modules/core/test/roof-covers.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source, { builtin: true });
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** A plan that must have no errors. */
function load(...lines) {
  const resolved = resolve(plan(...lines));
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved;
}

const GRID = "GRID LINES_X=[4m,8m,12m] LINES_Y=[3m,7m,10m]";
const DOOR = "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m";
// A 12 x 7m house with a 3m deep terrace along its whole bottom side.
const SIDE = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "TERRACE NAME=Deck X=[0,3] Y=[0,1]", DOOR];

test("The drawing shades the covered ground, dashes its open edges and shows the posts, as for a ROOF OVER", () => {
  const over = renderSvg(load(...SIDE, "ROOF OVER=Deck OVERHANG=0mm"));
  assert.equal(renderSvg(load(...SIDE, "ROOF COVERS=[Deck]")), over);
  assert.notEqual(renderSvg(load(...SIDE)), over);
  // The house's eaves are not drawn, however far they reach.
  assert.equal(renderSvg(load(...SIDE, "ROOF OVERHANG=800mm COVERS=[Deck]")), over);
  // A ROOF line without COVERS draws nothing.
  assert.equal(renderSvg(load(...SIDE, "ROOF TYPE=GABLE")), renderSvg(load(...SIDE)));
});
