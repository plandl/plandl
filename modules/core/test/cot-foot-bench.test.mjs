// node --test modules/core/test/*.test.mjs (after npm run build) — a baby's COT, and FOOT_BENCH, the bench at the foot of a BED.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADVICE, attachedParts, FOOT_BENCH_HEIGHT, FURNITURE_HEIGHTS, orientPlan, parsePlan, PLANDL_CORE, PLANDL_MAIN, resolvePlan } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A bedroom `w` x `h` mm between grid lines, with a door at the low end of its left wall and a window in its bottom one. */
const bedroom = (pieces, w = 4600, h = 4700) => ({
  version: "1.0",
  "plan:Home": {
    grid: { lines_x: [w], lines_y: [h] },
    "room:Main": { type: "bedroom", x: [0, 1], y: [0, 1], window: { wall: "bottom", offset: 1500, width: 1200 }, ...pieces },
    "door:outside-Main": { between: ["outside", "Main"], side: "left", width: 900, at: "start" }
  }
});
const resolve = (json) => {
  const parsed = parsePlan(typeof json === "string" ? json : JSON.stringify(json));
  return resolvePlan(parsed.document, parsed.diagnostics);
};
/** Its warnings, advice and errors, as [code, message]. */
const found = (...given) => resolve(bedroom(...given)).diagnostics.map(({ code, message }) => [code, message]);
const piece = (plan, type) => plan.furniture.find((item) => item.type === type);
const xs = (ring) => [Math.min(...ring.map(({ x }) => x)), Math.max(...ring.map(({ x }) => x))];
const ys = (ring) => [Math.min(...ring.map(({ y }) => y)), Math.max(...ring.map(({ y }) => y))];
const near = (got, want) => got.forEach((value, index) => assert.ok(Math.abs(value - want[index]) < 0.01, `${got} is not ${want}`));

const bed = { wall: "top", offset: 1000, width: 1600, nightstands: "both", foot_bench: true };

test("a foot bench is centred on its bed, whatever the bed's width and place, and gives no warning", () => {
  for (const [offset, width] of [[1000, 1600], [1200, 1400], [900, 1800]]) {
    assert.deepEqual(found({ bed: { ...bed, offset, width } }), []);
    const item = piece(resolve(bedroom({ bed: { ...bed, offset, width } })), "BED");
    const bench = attachedParts(item).at(-1);
    assert.deepEqual(item.footBench, { width: width - 200, depth: 400 });
    near(xs(bench), [50 + offset + 100, 50 + offset + width - 100]);
    near(ys(bench), [4650 - 2400, 4650 - 2000]);
  }
  assert.equal(piece(resolve(bedroom({ bed: { ...bed, foot_bench: false } })), "BED").footBench, undefined);
});

test("the bed's clear floor starts from the bench, and \"clearance\" sets it", () => {
  const front = (pieces) => piece(resolve(bedroom(pieces)), "BED").clearance.find(({ where }) => where === "FRONT");
  near(ys(front({ bed }).area), [4650 - 3000, 4650 - 2400]);
  near(ys(front({ bed: { ...bed, clearance: 900 } }).area), [4650 - 3300, 4650 - 2400]);
});

test("a room too short for the bench says to leave it out", () => {
  assert.match(found({ bed }, 4600, 3000).find(([code]) => code === "CLEARANCE_INTO_WALL")[1], /^The bench at the foot of the bed in Main is 500 mm from the wall\. Keep 600 mm free .* Leave out "foot_bench":true\.$/);
  assert.match(found({ bed }, 4600, 2300).find(([code]) => code === "FURNITURE_OUTSIDE_ROOM")[1], /is 2400 mm deep with the bench at its foot, but Main has only 2200 mm of floor in front of it\. Leave out "foot_bench":true, or/);
});

test("a piece that runs into the bench overlaps the bed", () => {
  const [code, message] = found({ bed, table: { wall: "bottom", offset: 1300, padding: 1500, width: 900, depth: 900, type: "coffee" } })[0];
  assert.equal(code, "FURNITURE_OVERLAP");
  assert.match(message, /bed/);
});

test("a cot takes its standard depth, keeps one long side clear, and makes a bedroom of a nursery", () => {
  assert.deepEqual(found({ cot: { wall: "right", offset: 2000, width: 1250 } }), []);
  const along = piece(resolve(bedroom({ cot: { wall: "right", offset: 2000, width: 1250 } })), "COT");
  assert.equal(along.depth, 700);
  assert.deepEqual(along.clearance.map(({ where, depth }) => [where, depth]), [["FRONT", 600]]);
  // End-on in the corner, the side by the wall cannot be used: the other is kept clear.
  const endOn = resolve(bedroom({ cot: { wall: "top", offset: 0, width: 700, depth: 1250 } }));
  assert.deepEqual(piece(endOn, "COT").clearance.map(({ where }) => where), ["END"]);
  assert.deepEqual(endOn.diagnostics, []);
  assert.match(found({}).find(([code]) => code === "MISSING_FIXTURE")[1], /no bed or cot/);
});

test("the freer side of a cot end-on to its wall is kept clear", () => {
  // Midway along the wall with a wardrobe at one side, it is used from the other.
  const plan = resolve(bedroom({ cot: { wall: "top", offset: 1500, width: 700, depth: 1250 }, wardrobe: { wall: "top", offset: 2200, width: 1500 } }));
  assert.deepEqual(piece(plan, "COT").clearance.map(({ where }) => where), ["START"]);
  assert.deepEqual(plan.diagnostics, []);
});

test("a cot right against the bed's side is a bedside cot; nearer than 600mm otherwise it is in the way", () => {
  const double = { ...bed, nightstands: "start" };
  const cot = (offset, more = {}) => ({ wall: "top", offset, width: 700, depth: 1250, ...more });
  const beside = resolve(bedroom({ bed: double, cot: cot(2600) }));
  assert.deepEqual(beside.diagnostics, []);
  assert.deepEqual(piece(beside, "COT").clearance, []);
  assert.deepEqual(found({ bed, cot: cot(2600, { padding: 400 }) }), [], "past a nightstand");
  assert.deepEqual(found({ bed: { ...double, offset: 2200 }, cot: { wall: "right", offset: 2800, width: 1250 } }), [], "between the bed and the wall it stands along");
  const [[code, message]] = found({ bed: double, cot: cot(2800) });
  assert.equal(code, "CLEARANCE_BLOCKED");
  assert.match(message, /^The cot in Main is 200 mm from the right side of the bed\..* Or stand the cot right against the bed, 200 mm nearer: a bedside cot is reached from the bed\.$/);
  // Its head against the bed is not its side.
  assert.ok(found({ bed: double, cot: { wall: "top", offset: 2600, padding: 600, width: 1250 } }).some(([its]) => its === "CLEARANCE_BLOCKED"));
});

test("COT_AT_WINDOW is advice, within 300mm of a window, and its fix clears it", () => {
  assert.ok(ADVICE.has("COT_AT_WINDOW"));
  const at = (offset) => found({ cot: { wall: "bottom", offset, width: 1250 } });
  assert.match(at(1500)[0][1], /^The cot in Main stands right against the window\. .* Move it along the wall: "offset":3000\.$/);
  assert.match(at(2900)[0][1], /200 mm from the window/);
  assert.deepEqual(at(3000), []);
});

test("both are drawn in 2D and stand in the 3D scene, solid to a walker", () => {
  const plan = resolve(bedroom({ bed, cot: { wall: "right", offset: 1500, width: 1250 } }));
  assert.deepEqual(plan.diagnostics, []);
  const svg = renderSvg(plan);
  assert.equal(svg, renderSvg(plan));
  assert.match(svg, /data-furniture="COT"/);
  const scene = buildScene(plan);
  const solids = scene.solids.filter(({ kind }) => kind === "furniture");
  const bench = solids.find(({ id }) => /:bench:/.test(id));
  assert.equal(bench.top - bench.bottom, FOOT_BENCH_HEIGHT);
  assert.ok(bench.parts.length > 0);
  assert.equal(solids.filter(({ id }) => /:nightstand:/.test(id)).length, 2);
  const cot = solids.find((solid) => solid.footprint.every(({ x }) => x > 3800) && solid.top - solid.bottom === FURNITURE_HEIGHTS.COT);
  assert.ok(cot.parts.length > 10);
  // The bench runs y 2250-2650 across the bed's foot, the cot x 3850-4550 along the right wall.
  const world = new WalkWorld(scene);
  assert.ok(world.blocked(1850, 2450, 0));
  assert.ok(world.blocked(4200, 2200, 0));
  assert.ok(!world.blocked(1850, 1900, 0));
  assert.ok(!world.blocked(3500, 2200, 0));
});

test("turned and mirrored, the bench and an end-on cot stay valid", () => {
  const text = JSON.stringify(bedroom({ bed: { ...bed, nightstands: "start" }, cot: { wall: "top", offset: 2600, width: 700, depth: 1250 } }));
  for (const [turns, mirror] of [[1, false], [2, true], [3, false]]) {
    const turned = orientPlan(text, turns, mirror);
    assert.match(turned, /"foot_bench": ?true/);
    assert.deepEqual(resolve(turned).diagnostics, []);
  }
});

test("the core and the main specification have both", () => {
  assert.match(PLANDL_CORE, /"foot_bench"\?:true/);
  assert.match(PLANDL_CORE, /\bcot 700\b/);
  assert.match(PLANDL_MAIN, /"width":700,"depth":1250/);
  assert.match(PLANDL_MAIN, /bedroom .*needs \(bed or cot\)/);
});
