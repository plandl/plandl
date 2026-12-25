// node --test modules/core/test/*.test.mjs (after npm run build) — the cars a plot's carport parks: one, or two side by
// side where it is wide enough, and its posts clear of them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core";
import { resolvePlan } from "@plandl/core/internal";

const SIDES = ["bottom", "top", "left", "right"];
const POST = 120;

/** A plot with one carport, `across` its way in and `deep` from it, a gate and a drive 3m wide. */
const parked = (across, deep, entrance = "bottom", roof) => {
  const upright = entrance === "bottom" || entrance === "top";
  const { document, diagnostics } = parsePlan(JSON.stringify({ version: "1.0", "plot:Lot": {
    points: [[0, 0], [50000, 0], [50000, 50000], [0, 50000]],
    "gate:Gate": { edge: 1, width: 3000 },
    "path:Drive": { from: "Gate", to: "Cars", width: 3000 },
    "carport:Cars": { width: upright ? across : deep, depth: upright ? deep : across, at: [15000, 15000], entrance, ...(roof ? { roof } : {}) }
  } }));
  const resolved = resolvePlan(document, diagnostics);
  const { plan } = resolved.plans[0];
  const { minX, minY, maxX, maxY } = plan.terraces[0].outline.pieces.flat().reduce((box, { x, y }) => ({ minX: Math.min(box.minX, x), minY: Math.min(box.minY, y), maxX: Math.max(box.maxX, x), maxY: Math.max(box.maxY, y) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
  // Each point as it is seen from the way in: how far along it, from the left as a plan is read, and how far in.
  const seen = ({ x, y }) => ({ along: upright ? x - minX : y - minY, in: { bottom: y - minY, top: maxY - y, left: x - minX, right: maxX - x }[entrance] });
  const box = (points) => {
    const from = points.map(seen);
    return { along: [Math.min(...from.map((p) => p.along)), Math.max(...from.map((p) => p.along))].map(Math.round), in: [Math.min(...from.map((p) => p.in)), Math.max(...from.map((p) => p.in))].map(Math.round) };
  };
  return {
    found: resolved.diagnostics.map(({ code, message }) => `${code} ${message}`),
    cars: plan.furniture.filter(({ type }) => type === "CAR").map((car) => ({ ...box(car.footprint), width: car.width, length: car.depth, clear: car.clearance.map(({ area }) => box(area)) })),
    posts: plan.terraces[0].carport.posts.map(box),
    roofPosts: plan.terraces[0].roof.posts.map(box)
  };
};

test("a carport parks two cars from 5.5m across its way in, whichever side that is, and one below", () => {
  for (const side of SIDES) {
    const cars = (across, deep = 6000) => parked(across, deep, side).cars.map(({ along, width }) => [...along, width]);
    assert.deepEqual(cars(3500), [[750, 2750, 2000]], side);
    assert.equal(cars(5490).length, 1, side);
    assert.deepEqual(cars(5400), [[1700, 3700, 2000]], side);
    // 600mm outside each and 700mm between; then family cars with 700mm all round; then SUVs, at 6.1m and over.
    assert.deepEqual(cars(5500), [[600, 2400, 1800], [3100, 4900, 1800]], side);
    assert.deepEqual(cars(5700), [[700, 2500, 1800], [3200, 5000, 1800]], side);
    assert.deepEqual(cars(6100), [[700, 2700, 2000], [3400, 5400, 2000]], side);
    // What is left over is shared between and beside them. There are never three.
    assert.deepEqual(cars(7000), [[1000, 3000, 2000], [4000, 6000, 2000]], side);
    assert.deepEqual(cars(10000), [[2000, 4000, 2000], [6000, 8000, 2000]], side);
    // It is the width across the way in that counts, in a carport as deep as a car asks.
    assert.equal(cars(3500, 6500).length, 1, side);
    assert.equal(cars(6000, 5500).length, 2, side);
    assert.equal(cars(6000, 5400).length, 1, side);
  }
});

test("a carport's posts keep clear of its cars, their doors and their ways, and it checks without warnings at any size", () => {
  for (const side of SIDES) {
    for (const deep of [5500, 6000, 6500, 8000, 13000]) {
      for (const across of [3000, 3400, 3700, 5450, 5500, 6000, 6050, 6100, 6500, 7000, 9000, 12000, 12100, 15600]) {
        const { found, cars, posts, roofPosts } = parked(across, deep, side);
        const at = `${across} x ${deep} from the ${side}`;
        assert.deepEqual(found, [], at);
        assert.deepEqual(roofPosts, posts, at);
        const meets = (a, b) => a.along[0] < b.along[1] && b.along[0] < a.along[1] && a.in[0] < b.in[1] && b.in[0] < a.in[1];
        for (const { along, in: [tail, nose], clear } of cars) {
          // Its own ground, the way it drives in, and the floor its doors and its nose need.
          for (const kept of [{ along, in: [0, nose] }, ...clear]) assert.ok(!posts.some((post) => meets(post, kept)), `${at}: a post at ${JSON.stringify(kept)}, tail at ${tail}`);
        }
        // No span is over 6m, along any edge.
        const spans = (line) => line.sort((a, b) => a - b).slice(1).map((place, index) => place - line[index]);
        const edge = (inside, key) => posts.filter(inside).map((post) => post[key][0]);
        for (const line of [edge((post) => post.in[0] === 0, "along"), edge((post) => post.in[1] === deep, "along"), edge((post) => post.along[0] === 0, "in"), edge((post) => post.along[1] === across, "in")]) {
          assert.ok(line.length >= 2 && Math.max(...spans(line)) <= 6000 + POST, `${at}: posts at ${line}`);
        }
      }
    }
  }
});

test("the cars and the posts are the same under every roof", () => {
  for (const across of [3500, 5500, 6500]) {
    const { cars, posts } = parked(across, 6000);
    for (const type of ["flat", "shed", "hip", "gable"]) {
      const roofed = parked(across, 6000, "bottom", { type });
      assert.deepEqual([roofed.found, roofed.cars, roofed.posts], [[], cars, posts], `${type}, ${across}`);
    }
  }
  // Four posts up to 6m across; over that one more stands between the two cars, at the way in and at the back.
  assert.equal(parked(6000, 6000).posts.length, 4);
  assert.deepEqual(parked(6500, 6000).posts.filter(({ along }) => along[0] > 0 && along[1] < 6500).map(({ along }) => along), [[3190, 3310], [3190, 3310]]);
});
