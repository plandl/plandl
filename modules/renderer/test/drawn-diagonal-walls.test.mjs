// How the drawings show what modules/core/test/diagonal-walls.test.mjs checks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { orientSource } from "@plandl/core/internal";
import { resolvePlan, summarizePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { parseAny } from "../../core/test/plans.mjs";
const diagonals = (plan) => plan.walls.filter((wall) => wall.start.x !== wall.end.x && wall.start.y !== wall.end.y);

test("the example plan checks clean, keeps its numbers when turned, and draws its triangles and diagonals", () => {
  const source = readFileSync(new URL("../../../examples/diagonal-walls.plandl.json", import.meta.url), "utf8");
  const parsed = parseAny(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics, []);
  const area = summarizePlan(plan).netArea;
  for (const [turns, mirror] of [[1, false], [2, false], [3, false], [0, true], [1, true], [2, true], [3, true]]) {
    const turned = parseAny(orientSource(source, turns, mirror));
    const again = resolvePlan(turned.document, turned.diagnostics);
    assert.deepEqual(again.diagnostics, [], `turned ${turns} ${mirror}`);
    assert.ok(Math.abs(summarizePlan(again).netArea - area) < 1);
  }
  const svg = renderSvg(plan);
  // The bay's triangle floor and both diagonals are drawn.
  assert.match(svg, /<polygon points="(?:[\d.-]+,[\d.-]+ ){2}[\d.-]+,[\d.-]+" fill="#f7fafc"/);
  assert.equal(diagonals(plan).length, 2);
});
