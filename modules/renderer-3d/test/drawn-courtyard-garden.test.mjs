// How the drawings show what modules/core/test/courtyard-garden.test.mjs checks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { enclosedCourtyards, resolveSource } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json)).plan;

test("the courtyard house: its way in is the front door, its roof is open over the courtyard", () => {
  const plan = resolve(readFileSync("examples/courtyard-house.plandl.json", "utf8"));
  assert.deepEqual(plan.diagnostics, []);
  assert.deepEqual([...enclosedCourtyards(plan).keys()].sort(), ["Garden", "Patio"]);
  const scene = buildScene(plan);
  assert.deepEqual(scene.entrances.map(({ y }) => y < 500), [true]);
  assert.equal(scene.solids.filter((solid) => solid.kind === "roof" && solid.holes?.length === 1).length, 1);
});
