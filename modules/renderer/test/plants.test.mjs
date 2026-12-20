// node --test modules/renderer/test/*.test.mjs (after npm run build) — trees and bushes drawn by their TYPE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

/** A plot with a tree of each TYPE along the back fence, and a bush of each along the front. */
const GARDEN = [
  "VERSION 1.0",
  "PLOT NAME=Garden POINTS=[(0m,0m),(24m,0m),(24m,14m),(0m,14m)]",
  "BUILDING NAME=Shed SIZE=[4m,4m] AT=(4m,4m)",
  "GATE NAME=Gate EDGE=1",
  "PATH FROM=Gate TO=Shed",
  "TREE AT=(11m,11.5m) WIDTH=4m",
  "TREE AT=(15m,11.8m) WIDTH=3m TYPE=CONIFER",
  "TREE AT=(18.5m,11.8m) WIDTH=3m TYPE=BIRCH",
  "TREE AT=(22m,11.8m) WIDTH=3m TYPE=FRUIT",
  "TREE AT=(22m,3m) WIDTH=4m TYPE=PALM",
  "BUSH AT=(10.6m,1.6m) WIDTH=1.2m",
  "BUSH AT=(12.6m,1.6m) WIDTH=1.2m TYPE=EVERGREEN",
  "BUSH AT=(14.6m,1.6m) WIDTH=1.2m TYPE=FLOWERING",
  ""
].join("\n");

function svgOf(text) {
  const parsed = parseLines(text);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return renderSvg(plan);
}

/** Each plant's group: its type (DECIDUOUS when it has none) and its markup. */
function plants(svg) {
  return [...svg.matchAll(/<g data-furniture="(TREE|BUSH)"(?: data-type="([A-Z]+)")? transform="[^"]*">(.*?)<\/g>/g)]
    .map((match) => ({ furniture: match[1], type: match[2] ?? "DECIDUOUS", body: match[3] }));
}

test("each TREE and BUSH TYPE has a symbol of its own", () => {
  const drawn = plants(svgOf(GARDEN));
  assert.deepEqual(drawn.map((plant) => `${plant.furniture} ${plant.type}`).sort(), [
    "BUSH DECIDUOUS", "BUSH EVERGREEN", "BUSH FLOWERING",
    "TREE BIRCH", "TREE CONIFER", "TREE DECIDUOUS", "TREE FRUIT", "TREE PALM"
  ]);
  // No two kinds look alike.
  const bodies = drawn.map((plant) => plant.body);
  assert.equal(new Set(bodies).size, bodies.length);
  const of = (furniture, type) => drawn.find((plant) => plant.furniture === furniture && plant.type === type).body;
  // A conifer's needles in a star, a birch's bark marks, a fruit tree's fruit, a palm's fronds, a flowering bush's blossom.
  assert.match(of("TREE", "CONIFER"), /<path[^>]*fill="#68d391" fill-opacity="0.55" stroke="#276749"/);
  assert.match(of("TREE", "BIRCH"), /fill="none" stroke="#2d3748" stroke-width="22"/);
  assert.match(of("TREE", "FRUIT"), /fill="#fc8181"/);
  assert.match(of("TREE", "PALM"), /<path[^>]*fill="#c6f6d5"/);
  assert.match(of("BUSH", "FLOWERING"), /fill="#fbb6ce"/);
  assert.match(of("BUSH", "EVERGREEN"), /fill="#68d391"/);
  // The default kind draws as it always has, with no data-type.
  assert.doesNotMatch(of("TREE", "DECIDUOUS"), /#fc8181|#fbb6ce|stroke-width="22"/);
});

test("the same plan draws the same plants", () => {
  assert.equal(svgOf(GARDEN), svgOf(GARDEN));
});
