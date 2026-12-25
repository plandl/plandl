// How the drawings show what modules/core/test/terrace-roof.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { parseAny } from "../../core/test/plans.mjs";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseAny(source, { builtin: true });
  return resolvePlan(parsed.document, parsed.diagnostics);
}

// An 8 x 4m house with a 3m deep terrace along its bottom wall: 8.7 x 3m of ground, the house wall along its top.
const HOUSE = [
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]",
  "TERRACE NAME=Veranda X=[0,2] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[1,2]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m",
  "DOOR BETWEEN=[Veranda,Living] WIDTH=900mm",
  "OPENING BETWEEN=[Living,Kitchen] WIDTH=1.6m",
  "WINDOW WALL=Living_LEFT OFFSET=1m WIDTH=1.5m",
  "WINDOW WALL=Kitchen_BOTTOM OFFSET=1m WIDTH=1.5m"
];

test("the drawing shows a covered terrace as a carport: a darker floor, its open edges dashed, and its posts", () => {
  const open = renderSvg(resolve(plan(...HOUSE)));
  const covered = renderSvg(resolve(plan(...HOUSE, "ROOF OVER=Veranda")));
  const dashed = (svg) => (svg.match(/stroke-dasharray="120 70"/g) ?? []).length;
  assert.equal(dashed(open), 0);
  assert.equal(dashed(covered), 3);
  assert.ok(covered.includes('fill="#e2e8f0"') && !open.includes('fill="#e2e8f0"'));
  // The roof's edge is drawn out past the ground, 300mm unless OVERHANG says otherwise, and the ground's edges are plain.
  const out = (overhang) => renderSvg(resolve(plan(...HOUSE, `ROOF OVER=Veranda OVERHANG=${overhang}`)));
  assert.equal(out("300mm"), covered);
  assert.notEqual(out("500mm"), covered);
  assert.equal(dashed(out("500mm")), 3);
  const plain = 'stroke="#718096" stroke-width="18"';
  assert.ok(covered.includes(plain));
  // With none, the ground's open edges are the roof's.
  assert.equal(dashed(out("0mm")), 3);
  assert.ok(!out("0mm").includes(plain));
  // The same plan draws the same.
  assert.equal(renderSvg(resolve(plan(...HOUSE, "ROOF OVER=Veranda"))), covered);
});
