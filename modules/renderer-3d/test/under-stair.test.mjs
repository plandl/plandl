// node --test modules/renderer-3d/test/under-stair.test.mjs (after npm run build) — rooms under a stair in the 3D model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyPatch, resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";

const source = readFileSync(new URL("../../../examples/wc-under-stairs.plandl.json", import.meta.url), "utf8");
const sceneOf = (text) => {
  const { plan } = resolveSource(text);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return buildScene(plan);
};
const inside = ({ footprint }, x, y) => {
  let within = false;
  footprint.forEach((p, k) => {
    const q = footprint[(k + 1) % footprint.length];
    if ((p.y > y) !== (q.y > y) && x < p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y)) within = !within;
  });
  return within;
};
const scene = sceneOf(source);
const steps = scene.solids.filter(({ kind }) => kind === "stair");
const WC = { x: 1725, y: 2400 };

test("over the WC the steps are a thin flight with a sloping underside; the first flight is open underneath too", () => {
  const over = steps.filter((step) => inside(step, WC.x, 2400) || inside(step, WC.x, 3500));
  assert.equal(over.length, 2);
  for (const step of over) {
    assert.ok(step.top - step.bottom <= 301 && step.bottom > 1400, `${step.id} ${step.bottom}–${step.top}`);
    const soffit = step.surfaces.find(({ material }) => material === "ceiling");
    const heights = new Set(soffit.positions.filter((_, k) => k % 3 === 2));
    assert.equal(heights.size, 2, "it slopes");
  }
  for (const step of steps.filter((step) => inside(step, 500, 3000))) assert.ok(step.top - step.bottom <= 301 && step.surfaces, `${step.id} ${step.bottom}–${step.top}`);
  // Every step still climbs one riser, whole or in two pieces.
  const tops = [...new Set(steps.map(({ top }) => Math.round(top)))].sort((a, b) => a - b);
  tops.reduce((below, top) => {
    assert.ok(top - below > 150 && top - below < 200);
    return top;
  }, 0);
});

test("walls under the flight end inside it, and nothing of them crosses the stairwell", () => {
  // The wall between the first flight and the WC, on x line 1.
  const between = scene.solids.filter((solid) => solid.kind === "wall" && inside(solid, 1160, 3000));
  assert.equal(between.length, 1);
  const step = steps.find((solid) => inside(solid, 1160, 3000));
  assert.ok(between[0].top < step.top && between[0].top > step.bottom, `${between[0].top} in ${step.bottom}–${step.top}`);
  assert.deepEqual(scene.solids.filter((solid) => solid.id.startsWith("slab:1") && inside(solid, 1160, 3000)), []);
  // The wall between the WC and the utility room under the landing too.
  for (const wall of scene.solids.filter((solid) => solid.kind === "wall" && inside(solid, 1725, 4100))) assert.ok(wall.top < 1800);
});

test("where a room runs on under the landing, a wall closes the stair off above it", () => {
  const wall = scene.solids.filter((solid) => solid.id.startsWith("stair:Stair:wall:") && inside(solid, 1725, 5500));
  const [above] = wall.filter((solid) => !solid.surfaces);
  assert.equal(above.top, 2750);
  const [edge] = wall.filter((solid) => solid.surfaces);
  assert.equal(edge.bottom, 1200);
  assert.equal(edge.top, above.bottom);
});

test("you walk into the WC, up to where it is too low; and up the stair to the storey above", () => {
  const world = new WalkWorld(scene);
  world.walking = "solid";
  const start = { x: 1550, y: 1300, z: 0, heading: 0, pitch: 0 };
  const inWc = world.move(start, 0, 1100);
  assert.ok(inWc.y > 2350 && inWc.z === 0, `in the WC at ${inWc.y}`);
  const far = world.move({ ...inWc, x: 1980 }, 0, 3000);
  // The underside is 1800mm up, a person's height, at about 3.5m.
  assert.ok(far.y > 3000 && far.y < 3900, `stopped at ${far.y}`);
  let walker = world.move({ ...start, x: 600 }, 0, 3700);
  assert.ok(walker.z > 1400, `on the landing, ${walker.z} up at ${walker.y}`);
  walker = world.move(walker, 1150, 0);
  assert.ok(walker.x > 1700, `across the landing, at ${walker.x}`);
  walker = world.move(walker, 0, -3700);
  assert.equal(walker.z, 3000);
});

test("a low store's door is made to fit, and a wardrobe under the flight is cut down to it", () => {
  const { source: text } = applyPatch(source, JSON.stringify({ "plan:House": { "storey:Ground": {
    "room:Utility": { merge: null, cabinet: null, sink: null }, "room:LowStore": { type: "storage", washer: null, wardrobe: { wall: "left", offset: 0, width: 1000 } },
    "door:Utility-LowStore": { between: ["LowStore", "Utility"], width: 700, at: "center", opening: "outward" }
  } } }));
  const low = sceneOf(text);
  const leaves = low.solids.filter((solid) => solid.kind === "door" && inside(solid, 1725, 5500));
  assert.ok(leaves.length > 0 && leaves.every(({ top }) => top <= 1150), JSON.stringify(leaves.map(({ id, top }) => [id, top])));
  const wardrobe = low.solids.filter((solid) => solid.kind === "furniture" && inside(solid, 1300, 4500));
  assert.ok(wardrobe.length > 0);
  // Under the landing, from 4400mm, no part of it is over 1200mm; the end nearer the WC slopes up with the flight.
  for (const part of wardrobe.flatMap(({ parts }) => parts)) {
    assert.ok(part.top <= (Math.max(...part.footprint.map(({ y }) => y)) > 4405 ? 1200 : 1500), `${part.material} ${part.top}`);
  }
  assert.ok(wardrobe.concat(low.solids.filter(({ id }) => id.startsWith("furniture"))).some(({ parts }) => parts?.some(({ form }) => form?.shape === "loft")));
});

test("a wardrobe under a flight is built to the slope: every leaf opens from its higher edge, and nothing hangs above it", () => {
  // As an L the stair is lower there: 1.1m over the wardrobe's low end.
  const json = JSON.parse(readFileSync(new URL("../../../examples/wardrobe-under-stairs.plandl.json", import.meta.url), "utf8"));
  Object.assign(json["plan:House"]["storey:Ground"]["stair:Stair"], { up: "top", shape: "l", turn: "right" });
  const { solids } = sceneOf(JSON.stringify(json));
  const pieces = solids.filter(({ id, storey }) => storey === 0 && id.startsWith("furniture"));
  const leaves = pieces.filter(({ id }) => id.includes(":door:"));
  assert.equal(leaves.length, 5);
  for (const { hinge, footprint, parts, grip } of leaves) {
    assert.ok(Math.abs(hinge.angle) > 1.5, "it opens square");
    // The stair climbs to the right, so the higher edge is the right one.
    assert.ok(Math.abs(hinge.pivot.x - Math.max(...footprint.map(({ x }) => x))) < 1);
    const handle = parts.find(({ material }) => material === "metal");
    assert.ok(handle.top - handle.bottom > 290 && handle.top < grip.top, "its handle is whole");
  }
  const body = pieces.find(({ id }) => leaves[0].id.startsWith(`${id}:`));
  const clothes = body.parts.filter(({ form, material }) => form?.shape === "loft" && material !== "lacquer");
  assert.ok(clothes.length > 5, `${clothes.length} clothes`);
  assert.ok(clothes.every(({ footprint }) => Math.min(...footprint.map(({ x }) => x)) > 2150), "shelves, not a rail, at the low end");
});
