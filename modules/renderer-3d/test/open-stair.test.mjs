// node --test modules/renderer-3d/test/open-stair.test.mjs (after npm run build) — a stair as a flight with an open underside.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource, STAIR_DEPTH, stairFrame, stairUnderside, undersideAt } from "@plandl/core/internal";
import { BODY_HEIGHT, BODY_RADIUS, buildScene, WalkWorld } from "@plandl/3d";

const load = (file) => {
  const { plan } = resolveSource(readFileSync(new URL(`../../../examples/${file}.plandl.json`, import.meta.url), "utf8"));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, scene: buildScene(plan) };
};
const files = new Map(["storeys", "two-storey", "stair-shapes"].map((file) => [file, load(file)]));
const area = (ring) => ring.reduce((sum, p, k) => sum + p.x * ring[(k + 1) % ring.length].y - ring[(k + 1) % ring.length].x * p.y, 0) / 2;
const centre = ({ footprint }) => ({ x: footprint.reduce((sum, { x }) => sum + x, 0) / footprint.length, y: footprint.reduce((sum, { y }) => sum + y, 0) / footprint.length });
const inside = ({ footprint }, x, y) => footprint.reduce((within, p, k) => {
  const q = footprint[(k + 1) % footprint.length];
  return (p.y > y) !== (q.y > y) && x < p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y) ? !within : within;
}, false);
const triangles = (surfaces) => surfaces.flatMap(({ material, positions }) => Array.from({ length: positions.length / 9 }, (_, t) => ({ material, points: [0, 1, 2].map((k) => positions.slice(t * 9 + k * 3, t * 9 + k * 3 + 3)) })));
const soffit = (step) => triangles(step.surfaces).filter(({ material }) => material === "ceiling").flatMap(({ points }) => points);

// Each shape there is, with flat landings and with winders: [file, stair, shape, winders].
const STAIRS = [
  ["storeys", "Stair", "STRAIGHT", 0],
  ["stair-shapes", "LLanding", "L", 0],
  ["stair-shapes", "LWinders", "L", 3],
  ["two-storey", "Stair", "U", 0],
  ["stair-shapes", "UWinders", "U", 6],
  ["stair-shapes", "CLanding", "C", 0],
  ["stair-shapes", "CWinders", "C", 6]
];

for (const [file, name, shape, winders] of STAIRS) {
  const { plan, scene } = files.get(file);
  const stair = plan.stairs.find((space) => space.name === name && space.stair.part === "BOTTOM");
  const steps = scene.solids.filter((solid) => solid.kind === "stair" && solid.id.startsWith(`stair:${name}:`));
  const riser = stair.stair.rise / stair.stair.risers;
  const title = `${shape}${winders ? " with winders" : ""}`;

  test(`${title}: every step is a thin piece of the flight, its underside ${STAIR_DEPTH}mm below the nosings`, () => {
    assert.deepEqual([stair.stair.shape, stair.stair.winders], [shape, winders]);
    assert.equal(steps.length, stair.stair.risers - 1);
    const parts = stairUnderside(stair);
    steps.forEach((step, k) => {
      assert.ok(Math.abs(step.top - riser * (k + 1)) < 1e-6, step.id);
      const under = soffit(step);
      const heights = under.map(([, , z]) => z);
      const [low, high] = [Math.min(...heights), Math.max(...heights)];
      assert.ok(Math.abs(step.bottom - Math.max(0, low)) < 0.1, `${step.id} ${step.bottom}`);
      const { x, y } = centre(step);
      const part = parts.find(({ box }) => x > box.minX && x < box.maxX && y > box.minY && y < box.maxY);
      if (part.part === "FLIGHT") {
        // From this tread's nosing to the next one's.
        assert.ok(Math.abs(low - (riser * (k + 1) - STAIR_DEPTH)) < 0.1, `${step.id} ${low}`);
        assert.ok(Math.abs(high - (riser * (k + 2) - STAIR_DEPTH)) < 0.1, `${step.id} ${high}`);
        // The higher end is the one toward the next step.
        const next = steps[k + 1] ? centre(steps[k + 1]) : undefined;
        const sign = { RIGHT: [1, 0], LEFT: [-1, 0], TOP: [0, 1], BOTTOM: [0, -1] }[part.toward];
        const along = (point) => point[0] * sign[0] + point[1] * sign[1];
        const middle = along([x, y]);
        for (const point of under) assert.equal(point[2] > (low + high) / 2, along(point) > middle, step.id);
        if (next && steps[k + 2]) assert.ok(along([next.x, next.y]) > middle - 1, step.id);
      } else assert.ok(high - low < 1e-6 && Math.abs(low - part.low) < 0.1, `${step.id} is level at ${part.low}, not ${low}`);
      // As the checks have it, for all but a first flight, whose foot they take as level with the floor.
      if (part.low > 0) for (const [px, py, z] of under) assert.ok(Math.abs(z - undersideAt(part, { x: px, y: py })) < 1, `${step.id} ${z}`);
    });
  });

  test(`${title}: each step is a closed shape seen from outside, wood on top and at its riser, plaster elsewhere`, () => {
    steps.forEach((step, k) => {
      const all = triangles(step.surfaces);
      const volume = all.reduce((sum, { points: [a, b, c] }) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
      const under = soffit(step).map(([, , z]) => z);
      const size = area(step.footprint);
      assert.ok(size > 0, `${step.id} runs anticlockwise`);
      const expected = size * (step.top - (Math.min(...under) + Math.max(...under)) / 2);
      assert.ok(Math.abs(volume - expected) < expected * 1e-3, `${step.id} ${volume} for ${expected}`);
      // The upright wood is exactly where the step before it ends, or at the foot of the stair.
      const upright = all.filter(({ material, points }) => material === "stair" && new Set(points.map((point) => point[2])).size > 1);
      const wide = new Set(upright.flatMap(({ points }) => points.map(([x, y]) => `${x},${y}`)));
      assert.equal(wide.size, 2, `${step.id} has one riser`);
      const [a, b] = [...wide].map((key) => key.split(",").map(Number));
      const at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const behind = [[20, 0], [-20, 0], [0, 20], [0, -20], [14, 14], [-14, 14], [14, -14], [-14, -14]].map(([dx, dy]) => [at[0] + dx, at[1] + dy]);
      if (k > 0) assert.ok(behind.some(([x, y]) => inside(steps[k - 1], x, y)), step.id);
      else assert.ok(behind.some(([x, y]) => !inside(step, x, y) && !inside(steps[1], x, y)), step.id);
    });
  });

  test(`${title}: the floor runs on under the whole flight, and nothing stands on it there`, () => {
    for (const step of steps) {
      const { x, y } = centre(step);
      const here = scene.solids.filter((solid) => solid.storey === 0 && !solid.ceiling && inside(solid, x, y));
      assert.deepEqual(here.filter(({ kind }) => kind === "slab").map(({ material, top }) => [material, top]), [["floor", 0]], step.id);
      assert.deepEqual(here.filter(({ kind }) => kind !== "slab").map(({ id }) => id), [step.id]);
    }
  });

  for (const walking of ["solid", "free"]) test(`${title}: up it step by step, and under it only where there is room to stand, walking ${walking}`, () => {
    const world = new WalkWorld(scene);
    world.walking = walking;
    let walker = { ...centre(steps[0]), z: 0, heading: 0, pitch: 0 };
    walker.z = world.floorAt(walker.x, walker.y, 0);
    for (const step of steps) {
      const target = centre(step);
      walker = world.move(walker, target.x - walker.x, target.y - walker.y);
      assert.equal(walker.z, step.top, step.id);
    }
    // On the floor: never inside the flight, and nowhere within a body's reach of a part less than a person high.
    const { minX, maxX, minY, maxY } = stair.bounds;
    let under = 0;
    for (let x = minX + 60; x < maxX - 50; x += 50) for (let y = minY + 60; y < maxY - 50; y += 50) {
      if (world.floorAt(x, y, 0) !== 0 || !world.clear(x, y, 0)) continue;
      const over = steps.find((step) => inside(step, x, y));
      if (!over) continue;
      under += 1;
      assert.ok(over.bottom >= BODY_HEIGHT, `${over.id} at ${x},${y}`);
      for (const step of steps.filter(({ bottom }) => bottom > 300 && bottom < BODY_HEIGHT)) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(!inside(step, x + dx * (BODY_RADIUS - 1), y + dy * (BODY_RADIUS - 1)), `${step.id} at ${x},${y}`);
      }
    }
    assert.ok(under > 0, "there is room under its high end");
  });
}

test("walking on the floor from under the head of a straight stair, you stop where it comes down to your head", () => {
  const { plan, scene } = files.get("storeys");
  const stair = plan.stairs.find((space) => space.stair.part === "BOTTOM");
  const { length, across, local, world: at } = stairFrame(stair, 50);
  const world = new WalkWorld(scene);
  const from = at(length - 200, across / 2);
  const to = at(0, across / 2);
  const walked = world.move({ ...from, z: 0, heading: 0, pitch: 0 }, to.x - from.x, to.y - from.y);
  assert.equal(walked.z, 0);
  const low = scene.solids.filter((solid) => solid.kind === "stair" && solid.bottom < BODY_HEIGHT).at(-1);
  const edge = Math.max(...low.footprint.map((point) => local(point).a));
  const { a } = local(walked);
  assert.ok(a >= edge + BODY_RADIUS && a < edge + BODY_RADIUS + 30, `stopped at ${a}, the low part ends at ${edge}`);
});

test("the same plan gives the same flights", () => {
  for (const [file, { scene }] of files) assert.deepEqual(load(file).scene, scene, file);
});
