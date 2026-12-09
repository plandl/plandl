// node --test modules/renderer/test/*.test.mjs (after npm run build) — trees and bushes drawn by their TYPE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

/** A garden with a tree of each TYPE along the back fence, and a bush of each along the front. */
const GARDEN = [
  "VERSION 1.0",
  "GRID LINES_X=[4m,+4m,+16m] LINES_Y=[4m,+4m,+6m]",
  "PLOT NAME=Garden X=[0,3] Y=[0,3]",
  "ROOM NAME=Shed X=[1,2] Y=[1,2]",
  "DOOR WALL=Shed_BOTTOM OFFSET=1m WIDTH=900mm",
  "WALKWAY NAME=Path X=[1,2] Y=[0,1]",
  "GATE WALL=Garden_BOTTOM OFFSET=4.5m WIDTH=1m",
  "TREE WALL=Garden_TOP OFFSET=9m PADDING=500mm WIDTH=4m",
  "TREE WALL=Garden_TOP OFFSET=13.5m PADDING=700mm WIDTH=3m TYPE=CONIFER",
  "TREE WALL=Garden_TOP OFFSET=17m PADDING=700mm WIDTH=3m TYPE=BIRCH",
  "TREE WALL=Garden_TOP OFFSET=20.5m PADDING=700mm WIDTH=3m TYPE=FRUIT",
  "TREE WALL=Garden_BOTTOM OFFSET=20m PADDING=1m WIDTH=4m TYPE=PALM",
  "BUSH WALL=Garden_BOTTOM OFFSET=10m PADDING=1m WIDTH=1.2m",
  "BUSH WALL=Garden_BOTTOM OFFSET=12m PADDING=1m WIDTH=1.2m TYPE=EVERGREEN",
  "BUSH WALL=Garden_BOTTOM OFFSET=14m PADDING=1m WIDTH=1.2m TYPE=FLOWERING",
  ""
].join("\n");

function svgOf(text) {
  const parsed = parsePlan(text);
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
