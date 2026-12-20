// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — sinks and cooktops set into a worktop in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";

const sceneOf = (...lines) => {
  const parsed = parseLines(["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4.5m]", "ROOM NAME=K X=[0,1] Y=[0,1]", ...lines].join("\n"));
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
};
const box = (points) => [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))].map(Math.round);
const at = (scene, line) => scene.solids.find((solid) => solid.id === `furniture@${line}`);
const covers = (part, x, y) => { const [a, b, c, d] = box(part.footprint); return x > a && x < b && y > c && y < d; };

test("the worktop has a hole where the sink's bowl is, and is whole under the cooktop", () => {
  const scene = sceneOf("CABINET WALL=K_BOTTOM OFFSET=0mm WIDTH=3m", "SINK WALL=K_BOTTOM OFFSET=300mm WIDTH=800mm", "COOKTOP WALL=K_BOTTOM OFFSET=1.8m WIDTH=600mm");
  const stone = at(scene, 4).parts.filter((part) => part.material === "stone");
  // The cabinet starts at (50, 50): the bowl's middle is at 50 + 700, the cooktop's at 50 + 2100.
  assert.equal(stone.some((part) => covers(part, 750, 400)), false);
  assert.equal(stone.some((part) => covers(part, 2150, 350)), true);
  // One top: its pieces make up the worktop less the bowl.
  const area = (part) => { const [a, b, c, d] = box(part.footprint); return (b - a) * (d - c); };
  assert.equal(stone.reduce((sum, part) => sum + area(part), 0), 3000 * 600 - 512 * 324);
  // Neither brings a unit of its own.
  for (const line of [5, 6]) assert.equal(at(scene, line).parts.some((part) => part.material === "lacquer" || part.material === "stone"), false);
  assert.ok(at(scene, 6).bottom > 800, "a cooktop is a slab in the top, not a block on the floor");
});

test("in an island used from the back, the tap stands on the stools' side", () => {
  const scene = sceneOf("ISLAND WALL=K_BOTTOM OFFSET=1m PADDING=1.5m WIDTH=2m STOOLS=FRONT", "SINK WALL=K_BOTTOM OFFSET=1.5m PADDING=1.5m WIDTH=600mm");
  const tap = at(scene, 5).parts.find((part) => part.top > 1100 && part.form?.shape === "round");
  const [, , low] = box(tap.footprint);
  assert.ok(low > 50 + 1500 + 300, "past the sink's middle, seen from its wall");
  assert.equal(at(scene, 4).parts.filter((part) => part.material === "stone").some((part) => covers(part, 1850, 50 + 1500 + 260)), false, "the hole is turned with it");
});

test("an OVEN in a space with a COOKTOP has no rings on top", () => {
  const rings = (scene, line) => at(scene, line).parts.filter((part) => part.material === "metal" && part.form?.shape === "round").length;
  assert.equal(rings(sceneOf("OVEN WALL=K_TOP OFFSET=0mm WIDTH=600mm"), 4), 4);
  assert.equal(rings(sceneOf("OVEN WALL=K_TOP OFFSET=0mm WIDTH=600mm", "COOKTOP WALL=K_TOP OFFSET=1m WIDTH=600mm"), 4), 0);
});
