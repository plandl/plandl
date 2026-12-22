// node --test modules/renderer-3d/test/roof.test.mjs (after npm run build): the straight-skeleton roof prototype.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { offsetRings, ROOF_BUILD, straightSkeleton, unionOutline } from "@plandl/core/internal";
import { buildRoofs } from "../dist/roof.js";
import { triangles } from "../dist/mesh.js";
import { buildScene, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const R = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const P = (...xy) => xy.reduce((points, value, index) => (index % 2 ? [...points.slice(0, -1), { x: points.at(-1), y: value }] : [...points, value]), []);
const ones = (rings, w = 1) => rings.map((ring) => ring.map(() => w));

function area2d(points) {
  let sum = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  });
  return sum / 2;
}

/** Runs a skeleton and checks what every roof must satisfy, returning the result. */
function roof(rings, weights = ones(rings), options = {}) {
  const result = straightSkeleton(rings, { weights, ...options });
  for (const facet of result.facets) {
    const ring = rings[facet.ring];
    const a = ring[facet.edge];
    const b = ring[(facet.edge + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const w = weights[facet.ring][facet.edge];
    for (const p of facet.points) {
      // On its edge's plane: as far in from the edge's line as the weight times its height.
      const inward = ((p.x - a.x) * -(b.y - a.y) + (p.y - a.y) * (b.x - a.x)) / length;
      assert.ok(Math.abs(inward - w * p.z) < 1e-6, `facet of edge ${facet.ring}:${facet.edge} leaves its plane: ${inward} vs ${w * p.z}`);
      assert.ok(p.z >= -1e-9);
    }
    // Sloping facets face up.
    if (w > 0) assert.ok(area2d(facet.points) > -1e-9, "a sloping facet faces down");
  }
  return result;
}

/** The roof's area seen from above: the footprint's, when the roof covers it once. */
function covered(result) {
  return result.facets.reduce((sum, facet) => sum + area2d(facet.points), 0);
}

const L = P(0, 0, 10, 0, 10, 4, 4, 4, 4, 10, 0, 10);
const U = P(0, 0, 12, 0, 12, 10, 8, 10, 8, 4, 4, 4, 4, 10, 0, 10);
const T = P(0, 0, 12, 0, 12, 4, 8, 4, 8, 10, 4, 10, 4, 4, 0, 4);
const PLUS = P(4, 0, 8, 0, 8, 4, 12, 4, 12, 8, 8, 8, 8, 12, 4, 12, 4, 8, 0, 8, 0, 4, 4, 4);
const BAY = P(0, 0, 10, 0, 10, 4, 8, 7, 0, 7);

test("a rectangle's hipped roof rises half its width, with hip ends at the short sides", () => {
  const result = roof([R(0, 0, 10, 4)]);
  assert.equal(result.height, 2);
  assert.equal(covered(result), 40);
  assert.deepEqual(result.ends, [["ridge", "point", "ridge", "point"]]);
});

test("a square's roof is a pyramid: four faces meet at one point at once", () => {
  const result = roof([R(0, 0, 4, 4)]);
  assert.equal(result.height, 2);
  assert.equal(covered(result), 16);
  const apex = result.facets.flatMap((facet) => facet.points).filter((p) => p.z === 2);
  assert.ok(apex.every((p) => Math.abs(p.x - 2) < 1e-9 && Math.abs(p.y - 2) < 1e-9));
});

test("L, T, U and cross footprints are covered exactly once, each wing ridged at half its width", () => {
  for (const [name, ring, expected] of [["L", L, 64], ["T", T, 72], ["U", U, 96], ["plus", PLUS, 80]]) {
    const result = roof([ring]);
    assert.ok(Math.abs(covered(result) - expected) < 1e-6, `${name}: ${covered(result)}`);
    assert.ok(Math.abs(result.height - 2) < 1e-9, `${name}: ${result.height}`);
  }
});

test("a courtyard is a hole: the roof slopes down to it as well", () => {
  const result = roof([R(0, 0, 12, 12), R(4, 4, 8, 8).reverse()]);
  assert.equal(covered(result), 128);
  assert.equal(result.height, 2);
  // Its edges carry faces of their own.
  assert.ok(result.facets.some((facet) => facet.ring === 1));
});

test("a diagonal wall gets a face of its own, as steep as the rest", () => {
  const result = roof([BAY]);
  assert.ok(Math.abs(covered(result) - 67) < 1e-6);
  assert.ok(result.facets.some((facet) => facet.edge === 3));
});

test("a weight of 0 makes a gable: the face stands upright and the ridge runs to the wall", () => {
  const result = roof([R(0, 0, 10, 4)], [[1, 0, 1, 0]]);
  assert.equal(result.height, 2);
  assert.equal(covered(result), 40);
  const ridge = result.facets.flatMap((facet) => facet.points).filter((p) => p.z === 2);
  assert.deepEqual([Math.min(...ridge.map((p) => p.x)), Math.max(...ridge.map((p) => p.x))], [0, 10]);
});

test("edges of different pitches meet where their planes do", () => {
  // A shallower front (weight 2) and a steeper back (weight 1) on a 6 m deep box: the ridge is 2 m from the back.
  const result = roof([R(0, 0, 20, 6)], [[2, 1, 1, 1]]);
  assert.equal(covered(result), 120);
  assert.ok(Math.abs(result.height - 2) < 1e-9);
});

test("a height limit leaves a flat top", () => {
  const result = roof([R(0, 0, 10, 8)], ones([R(0, 0, 10, 8)]), { maxHeight: 1 });
  assert.equal(result.height, 1);
  assert.equal(result.tops.length, 1);
  assert.equal(area2d(result.tops[0]), 8 * 6);
  assert.equal(covered(result), 80 - 48);
});

test("the same footprint gives the same roof", () => {
  assert.equal(JSON.stringify(straightSkeleton([PLUS], { weights: ones([PLUS]) })), JSON.stringify(straightSkeleton([PLUS], { weights: ones([PLUS]) })));
});

test("offsetting moves each edge by its own distance, and closes a notch narrower than twice it", () => {
  // (Through JSON, so -0 is 0.)
  const plain = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(plain(offsetRings([R(0, 0, 4, 2)], [[1, 1, 1, 1]])), [R(-1, -1, 5, 3)]);
  assert.deepEqual(plain(offsetRings([R(0, 0, 4, 2)], [[0, 1, 0, -0.5]])), [R(0.5, 0, 5, 2)]);
  // A U with a 1 m slot: out by 0.75, its sides have met and it is a rectangle. Its top keeps one straight-through
  // point, where the two top edges it comes from meet.
  const slot = P(0, 0, 11, 0, 11, 6, 6, 6, 6, 2, 5, 2, 5, 6, 0, 6);
  const [ring, ...rest] = offsetRings([slot], ones([slot], 0.75));
  assert.equal(rest.length, 0);
  assert.deepEqual(plain(ring), P(-0.75, -0.75, 11.75, -0.75, 11.75, 6.75, 5.5, 6.75, -0.75, 6.75));
  assert.ok(Math.abs(area2d(ring) - 12.5 * 7.5) < 1e-6);
});

test("cells and half cells join into one outline", () => {
  const outline = unionOutline([R(0, 0, 1, 1), R(1, 0, 2, 1), R(0, 1, 1, 2), [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }]]);
  assert.equal(outline.length, 1);
  assert.equal(outline[0].length, 5);
  assert.equal(area2d(outline[0]), 3.5);
});

function load(path) {
  const parsed = parseAny(readFileSync(path, "utf8"));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), [], String(path));
  return plan;
}

// Every building: the examples, less the plots, and the test houses.
const EXAMPLES = new URL("../../../examples/", import.meta.url);
const isPlot = (url) => /"plot:/.test(readFileSync(url, "utf8"));
const plans = [
  ...readdirSync(EXAMPLES, { recursive: true })
    .filter((name) => name.endsWith(".plandl.json") && !/^(step-by-step|as-read|as-written)\//.test(name))
    .map((name) => new URL(name, EXAMPLES))
    .filter((url) => !isPlot(url)),
  ...readdirSync(new URL("../dev/plans/", import.meta.url)).map((name) => new URL(`../dev/plans/${name}`, import.meta.url))
];

test("every example and test house gets a roof of every type, the same each time", () => {
  for (const url of plans) {
    const plan = load(url);
    for (const type of ["HIP", "GABLE", "SHED", "FLAT"]) {
      const first = buildRoofs(plan, { type });
      assert.deepEqual(first.failures, [], `${url.pathname} ${type}`);
      if (plan.rooms.length > 0) assert.ok(first.surfaces.some((surface) => surface.positions.length > 0), `${url.pathname} ${type}`);
      assert.equal(JSON.stringify(buildRoofs(plan, { type })), JSON.stringify(first));
    }
  }
});

test("a hipped roof's tiles cover the eaves' outline once, seen from above", () => {
  for (const url of plans) {
    const model = buildRoofs(load(url), { type: "HIP" });
    const tiles = model.surfaces.find((surface) => surface.material === "tiles");
    if (!tiles) continue;
    let sum = 0;
    for (let k = 0; k < tiles.positions.length; k += 9) {
      const [ax, ay, , bx, by, , cx, cy] = tiles.positions.slice(k, k + 9);
      sum += ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
    }
    const flat = model.surfaces.find((surface) => surface.material === "flat");
    let flatArea = 0;
    for (let k = 0; flat && k < flat.positions.length; k += 9) {
      const [ax, ay, , bx, by, , cx, cy] = flat.positions.slice(k, k + 9);
      flatArea += ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
    }
    const eaves = model.regions.reduce((total, region) => total + region.eaves.reduce((s, ring) => s + area2d(ring), 0), 0);
    assert.ok(Math.abs(sum + flatArea - eaves) < 1, `${url.pathname}: tiles ${sum} + flat ${flatArea} vs eaves ${eaves}`);
  }
});

test("a single-storey wing leans on the storey above, no higher than its windows' sills", () => {
  const model = buildRoofs(load(new URL("../dev/plans/wing-house.plandl.json", import.meta.url)), { type: "HIP" });
  const ground = model.regions.filter((region) => region.storey === 0);
  assert.equal(ground.length, 2);
  for (const region of ground) {
    assert.ok(region.kinds.flat().includes("abut"));
    assert.ok(region.ridge <= region.base + 750 + 1e-6, `ridge ${region.ridge} over ${region.base}`);
    assert.ok(region.pitch < 35);
  }
});

test("a gable roof puts gables on a rectangle's short ends and the L's wing ends", () => {
  const rect = buildRoofs(load(new URL("../../../examples/three-bedroom-house.plandl.json", import.meta.url)), { type: "GABLE" });
  assert.equal(rect.regions[0].gables.length, 2);
  assert.ok(rect.surfaces.some((surface) => surface.material === "gable" && surface.positions.length > 0));
  const l = buildRoofs(load(new URL("../dev/plans/l-house.plandl.json", import.meta.url)), { type: "GABLE" });
  assert.equal(l.regions[0].gables.length, 2);
});

test("a building standing in a courtyard gets its own roof, and the courtyard stays open round it", () => {
  const source = [
    "VERSION 1.0",
    "GRID LINES_X=[4m,6m,9m,11m,15m] LINES_Y=[4m,6m,9m,11m,15m]",
    "ROOM NAME=Front TYPE=LIVING X=[0,5] Y=[0,1]",
    "ROOM NAME=Back TYPE=LIVING X=[0,5] Y=[4,5]",
    "ROOM NAME=Left TYPE=BEDROOM X=[0,1] Y=[1,4]",
    "ROOM NAME=Right TYPE=BEDROOM X=[4,5] Y=[1,4]",
    "ROOM NAME=Pavilion TYPE=LIVING X=[2,3] Y=[2,3]",
    "DOOR BETWEEN=[OUTSIDE,Front] SIDE=BOTTOM WIDTH=1000mm AT=CENTER"
  ].join("\n") + "\n";
  const parsed = parseAny(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const model = buildRoofs(plan, { type: "HIP" });
  assert.deepEqual(model.failures, []);
  assert.equal(model.regions.length, 2);
  const [ring, pavilion] = [...model.regions].sort((a, b) => b.outline.length - a.outline.length);
  assert.equal(ring.outline.length, 2);
  assert.equal(pavilion.outline.length, 1);
});

// A 12 x 12m square ring of rooms round a 4 x 4m paved court, open to the sky unless a roof is written over it.
const courtHouse = (...roofs) => {
  const parsed = parseAny(["VERSION 1.0", "GRID LINES_X=[4m,8m,12m] LINES_Y=[4m,8m,12m]", ...roofs,
    "ROOM NAME=Front TYPE=LIVING X=[0,3] Y=[0,1]",
    "ROOM NAME=Back TYPE=LIVING X=[0,3] Y=[2,3]",
    "ROOM NAME=Left TYPE=BEDROOM X=[0,1] Y=[1,2]",
    "ROOM NAME=Right TYPE=BEDROOM X=[2,3] Y=[1,2]",
    "TERRACE NAME=Court X=[1,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Front] SIDE=BOTTOM WIDTH=1m"].join("\n"));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
};

/** The triangles of a material's surfaces, each as three points. */
const trianglesOf = (surfaces, material) => surfaces.filter((surface) => surface.material === material).flatMap(({ positions }) =>
  Array.from({ length: positions.length / 9 }, (_, k) => [0, 3, 6].map((at) => ({ x: positions[9 * k + at], y: positions[9 * k + at + 1], z: positions[9 * k + at + 2] }))));

/** How many triangles lie over a point, seen from above. */
const over = (faces, x, y) => faces.filter((face) => {
  const sides = face.map((a, i) => (face[(i + 1) % 3].x - a.x) * (y - a.y) - (face[(i + 1) % 3].y - a.y) * (x - a.x));
  return sides.every((side) => side > 0) || sides.every((side) => side < 0);
}).length;

test("a flat roof leaves a courtyard open to the sky, behind a parapet of its own", () => {
  const model = buildRoofs(courtHouse("ROOF TYPE=FLAT"));
  assert.deepEqual(model.failures, []);
  assert.equal(model.regions.length, 1);
  const [{ walls, base }] = model.regions;
  assert.equal(walls.length, 2);
  const faces = trianglesOf(model.surfaces, "flat");
  assert.equal(over(faces, 6010, 6003), 0, "the middle of the court is open");
  assert.equal(over(faces, 2010, 6003), 1, "the rooms beside it are roofed");
  // The membrane and the parapets' tops together cover what the walls stand round, once, and none of the court.
  const areaAt = (z) => faces.filter((face) => face.every((p) => p.z === z)).reduce((sum, face) => sum + area2d(face), 0);
  const ringed = (rings) => rings.reduce((sum, ring) => sum + area2d(ring), 0);
  const inner = offsetRings(walls, walls.map((ring) => ring.map(() => -ROOF_BUILD.parapetWidth)));
  assert.ok(Math.abs(areaAt(base + 60) - ringed(inner)) < 1);
  assert.ok(Math.abs(areaAt(base + ROOF_BUILD.parapet) - (ringed(walls) - ringed(inner))) < 1);
  // The parapet stands on the court's walls, on both its faces, and nothing of the roof reaches past them.
  const court = walls[1];
  const [x0, x1] = [Math.min(...court.map((p) => p.x)), Math.max(...court.map((p) => p.x))];
  const [y0, y1] = [Math.min(...court.map((p) => p.y)), Math.max(...court.map((p) => p.y))];
  const upright = trianglesOf(model.surfaces, "parapet");
  for (const x of [x0, x0 - ROOF_BUILD.parapetWidth, x1, x1 + ROOF_BUILD.parapetWidth]) {
    assert.equal(upright.filter((face) => face.every((p) => Math.abs(p.x - x) < 1e-6)).length, 2, `a parapet face at x ${x}`);
  }
  const inside = (p) => p.x > x0 + 1e-6 && p.x < x1 - 1e-6 && p.y > y0 + 1e-6 && p.y < y1 - 1e-6;
  assert.ok(![...faces, ...upright].flat().some(inside));
});

test("a flat roof over a courtyard stays when the plan roofs it: the house's own roof, or one on posts", () => {
  const joined = buildRoofs(courtHouse("ROOF TYPE=FLAT COVERS=[Court]"));
  assert.equal(joined.regions[0].walls.length, 1);
  assert.equal(over(trianglesOf(joined.surfaces, "flat"), 6010, 6003), 1);
  // With a roof of its own, lower down, the house's roof is open over it.
  const plan = courtHouse("ROOF TYPE=FLAT", "ROOF OVER=Court TYPE=FLAT");
  assert.equal(over(trianglesOf(buildRoofs(plan).surfaces, "flat"), 6010, 6003), 0);
  const covering = (scene) => scene.solids.filter((solid) => solid.kind === "carport-roof");
  const [cover, ...rest] = covering(buildScene(plan));
  assert.deepEqual(rest, []);
  assert.ok(Math.abs(area2d(cover.footprint)) > 3000 * 3000);
  assert.deepEqual(covering(buildScene(courtHouse("ROOF TYPE=FLAT"))), []);
});

test("the scene puts a roof solid on each region, over its storey, carrying the roof's triangles", () => {
  const plan = load(new URL("../dev/plans/wing-house.plandl.json", import.meta.url));
  const scene = buildScene(plan);
  const roofs = scene.solids.filter((solid) => solid.surfaces);
  const model = buildRoofs(plan);
  assert.equal(roofs.length, model.regions.length);
  assert.deepEqual(roofs.map((solid) => solid.storey).sort(), model.regions.map((region) => region.storey).sort());
  for (const solid of roofs) {
    assert.equal(solid.kind, "roof");
    assert.equal(solid.ceiling, true, "shown and hidden with the roof");
    const zs = solid.surfaces.flatMap((surface) => surface.positions.filter((_, k) => k % 3 === 2));
    assert.equal(solid.top, Math.max(...zs));
    assert.equal(solid.bottom, Math.min(...zs));
    const tiles = solid.surfaces.find((surface) => surface.material === "roof-tile");
    assert.equal(tiles.uvs.length, (tiles.positions.length / 3) * 2, "the tiles run along the eaves");
  }
  // The model's height takes in the ridge.
  assert.equal(scene.bounds.max.z, Math.max(...roofs.map((solid) => solid.top)));
  assert.ok(scene.assumptions.some((entry) => entry.name === "ROOF" && entry.value === "HIP 35°, eaves 400mm"));
  // Without: the flat roofs alone, as before.
  const flat = buildScene(plan, { roof: false });
  assert.equal(flat.solids.filter((solid) => solid.surfaces).length, 0);
  assert.equal(flat.solids.length, scene.solids.length - roofs.length);
  assert.ok(!flat.assumptions.some((entry) => entry.name === "ROOF"));
  const gable = buildScene(plan, { roof: { type: "GABLE", pitch: 40 } });
  assert.ok(gable.assumptions.some((entry) => entry.name === "ROOF" && entry.value === "GABLE 40°, eaves 400mm"));
});

test("a placed plan's roof moves onto the site with it", async () => {
  const { hashOf } = await import("@plandl/cli");
  const { resolveLines } = await import("@plandl/core/internal");
  const house = readFileSync(new URL("../../../examples/two-storey.plandl.json", import.meta.url), "utf8");
  const source = ["VERSION 1.0", "PLOT NAME=Lot POINTS=[(0m,0m),(40m,0m),(40m,40m),(0m,40m)]", `BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m) HASH=${hashOf(house)}`].join("\n") + "\n";
  const site = resolveAny(source, (hash) => (hash === hashOf(house) ? { source: house, origin: "two-storey.plandl" } : { missing: "here" })).plan;
  const { offset } = site.plans[0];
  const alone = buildScene(site.plans[0].plan).solids.find((solid) => solid.surfaces);
  const moved = buildScene(site).solids.find((solid) => solid.id === `House/${alone.id}`);
  assert.ok(moved);
  const shift = (positions) => positions.map((value, k) => (k % 3 === 0 ? value + offset.x : k % 3 === 1 ? value + offset.y : value));
  assert.deepEqual(moved.surfaces.map((surface) => surface.positions), alone.surfaces.map((surface) => shift(surface.positions)));
});

test("nobody stands on the roof: walking, the floor under the attic is the top storey's ceiling at most", () => {
  const plan = load(new URL("../../../examples/three-bedroom-house.plandl.json", import.meta.url));
  const scene = buildScene(plan);
  const roof = scene.solids.find((solid) => solid.surfaces);
  const world = new WalkWorld(scene);
  const xs = roof.footprint.map((point) => point.x);
  const ys = roof.footprint.map((point) => point.y);
  const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  assert.ok(world.floorAt(middle.x, middle.y, roof.top + 1000) < roof.bottom + 1000);
});

test("a surface's triangles keep their texture coordinates, less those too thin to draw", () => {
  const sink = { positions: [], normals: [] };
  const positions = [0, 0, 0, 1000, 0, 0, 0, 1000, 0, /* a sliver */ 0, 0, 0, 1000, 0, 0, 2000, 0, 0, 0, 0, 0, 0, 1000, 0, 0, 0, 1000];
  const uvs = [0, 0, 1, 0, 0, 1, 9, 9, 9, 9, 9, 9, 5, 5, 6, 5, 5, 6];
  assert.deepEqual(triangles(sink, positions, uvs), [0, 0, 1, 0, 0, 1, 5, 5, 6, 5, 5, 6]);
  assert.equal(sink.positions.length, 18);
  assert.deepEqual(sink.normals.slice(0, 3), [0, 0, 1]);
  assert.deepEqual(sink.normals.slice(9, 12), [1, 0, 0]);
});

test("the plan's ROOF lines choose each storey's roof; options override them", () => {
  const plan = load(new URL("../../../examples/two-storey.plandl.json", import.meta.url));
  const model = buildRoofs(plan);
  assert.deepEqual(model.failures, []);
  // The upper storey: TYPE=GABLE PITCH=40 with its left and right walls as gables.
  const [roof] = model.regions;
  assert.equal(model.regions.length, 1);
  assert.equal(roof.pitch, 40);
  assert.equal(roof.gables.length, 2);
  const gables = roof.gables.map(([r, i]) => {
    const ring = roof.eaves[r];
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    return Math.abs(a.x - b.x) < 1 ? (a.x < 5000 ? "LEFT" : "RIGHT") : "LEVEL";
  });
  assert.deepEqual(gables.sort(), ["LEFT", "RIGHT"]);
  assert.ok(model.surfaces.some((surface) => surface.material === "gable" && surface.positions.length > 0));
  // The scene says nothing about the roof: the plan states it.
  const scene = buildScene(plan);
  assert.ok(!scene.assumptions.some((entry) => entry.name === "ROOF"));
  // A type given in the options replaces the plan's roof, gables and all.
  const hip = buildRoofs(plan, { type: "HIP" });
  assert.equal(hip.regions[0].gables.length, 0);
  assert.equal(hip.regions[0].pitch, 35);
});

test("a hip roof with named gable ends, and a flat roof over one storey only", () => {
  const source = (roof) => [
    "VERSION 1.0",
    "GRID LINES_X=[10m] LINES_Y=[6m]",
    "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
    "WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1.2m",
    "DOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
    roof
  ].join("\n") + "\n";
  const parse = (text) => {
    const parsed = parseAny(text);
    const plan = resolvePlan(parsed.document, parsed.diagnostics);
    assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
    return plan;
  };
  const named = buildRoofs(parse(source("ROOF GABLES=[Room_RIGHT]")));
  assert.equal(named.regions[0].gables.length, 1);
  // One gable, on the right: the tiles run out over it to the barge board.
  const tiles = named.surfaces.find((surface) => surface.material === "tiles");
  const xs = tiles.positions.filter((_, k) => k % 3 === 0);
  assert.ok(Math.max(...xs) > 10000, "the tiles reach past the right wall, over the gable's barge");
  const flat = buildRoofs(parse(source("ROOF TYPE=FLAT")));
  assert.deepEqual(flat.surfaces.map((surface) => surface.material).sort(), ["flat", "parapet"]);
  assert.equal(flat.regions[0].ridge, 3000 + 300);
});

// ROOF COVERS: a 12 x 7m house with a 3m deep terrace along its bottom side, at its corner or in a notch; or with a
// room in the terrace's place. Y line 0 may be a bearing line, whose outer wall reaches a different way past it.
const JOINED = { side: [[], "0,3"], corner: [["0,2"], "2,3"], notch: [["0,1", "2,3"], "1,2"] };
const joinedHouse = (where, roofLine, { room = false, bearing = "", more = [] } = {}) => {
  const [bedrooms, deck] = JOINED[where];
  const parsed = parseAny(["VERSION 1.0", `GRID LINES_X=[4m,8m,12m] LINES_Y=[3m,7m,10m]${bearing}`, roofLine,
    "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]",
    ...bedrooms.map((x, i) => `ROOM NAME=Bed${i} TYPE=BEDROOM X=[${x}] Y=[0,1]`),
    `${room ? "ROOM" : "TERRACE"} NAME=Deck${room ? " TYPE=BEDROOM" : ""} X=[${deck}] Y=[0,1]`,
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m", ...more].join("\n"));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
};

test("ROOF COVERS: the roof over a house and its terrace is the one a room in the terrace's place would have", () => {
  for (const where of Object.keys(JOINED)) {
    for (const bearing of ["", "\nBEARING X=[0,3] Y=[0,3]"]) {
      for (const type of ["HIP", "GABLE", "SHED", "FLAT", "GABLE GABLES=[Deck_BOTTOM,Living_TOP]"]) {
        const joined = buildRoofs(joinedHouse(where, `ROOF TYPE=${type} COVERS=[Deck]`, { bearing }));
        assert.deepEqual(joined.failures, []);
        assert.equal(joined.regions.length, 1);
        assert.deepEqual(joined, buildRoofs(joinedHouse(where, `ROOF TYPE=${type}`, { room: true, bearing })), `${where} ${type}${bearing}`);
      }
    }
  }
});

test("ROOF COVERS: the terrace has a ceiling over all its ground, and its posts and columns reach it", () => {
  const areaOf = (solids) => solids.reduce((sum, solid) => sum + Math.abs(area2d(solid.footprint)), 0);
  const ceiling = (scene) => scene.solids.filter((solid) => solid.kind === "roof" && solid.under === "soffit");
  for (const type of ["HIP", "FLAT"]) {
    const scene = buildScene(joinedHouse("side", `ROOF TYPE=${type} COVERS=[Deck]`));
    // The terrace on the grid, and its ground 350mm past it on three sides, up to the outer face of the house wall.
    assert.equal(Math.round(areaOf(ceiling(scene))), 12000 * 3000 + 2 * 350 * 2650 + 12700 * 350);
    assert.ok(ceiling(scene).every((solid) => solid.bottom === 2750 && solid.ceiling === true && solid.storey === 0));
    const posts = scene.solids.filter((solid) => solid.id.startsWith("terrace-roof:"));
    assert.deepEqual(posts.map((solid) => [solid.kind, solid.bottom, solid.top]), Array(4).fill(["post", 0, 2750]));
  }
  const columns = buildScene(joinedHouse("side", "ROOF COVERS=[Deck]", { bearing: "\nBEARING Y=[0]", more: ["COLUMN X=0 Y=0", "COLUMN X=2 Y=0", "COLUMN X=3 Y=0"] })).solids;
  assert.deepEqual(columns.filter((solid) => solid.id.startsWith("column:")).map((solid) => solid.top), [2750, 2750, 2750]);
  assert.ok(!columns.some((solid) => solid.id.startsWith("terrace-roof:")));
  // Without COVERS the terrace is open to the sky.
  assert.deepEqual(ceiling(buildScene(joinedHouse("side", "ROOF TYPE=HIP"))), []);
});

test("ROOF COVERS under a storey above: the roof over the rest leans on it, and the ceiling stops at its walls", () => {
  const parsed = parseAny(`VERSION 1.0
GRID LINES_X=[4m,8m,12m] LINES_Y=[3m,7m,10m]
STOREY NAME=Ground HEIGHT=2.8m
ROOF COVERS=[Deck]
ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]
TERRACE NAME=Deck X=[0,3] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m
STOREY NAME=Upper HEIGHT=2.8m
ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[0,3]
`);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const lower = buildRoofs(plan).regions.find((region) => region.storey === 0);
  assert.deepEqual(lower.kinds.flat().sort(), ["abut", "eave", "eave", "eave"]);
  const scene = buildScene(plan);
  const soffits = scene.solids.filter((solid) => solid.kind === "roof" && solid.under === "soffit");
  assert.ok(soffits.length > 0);
  // Nothing of it reaches into the upper storey's bedroom.
  assert.ok(soffits.every((solid) => solid.footprint.every((p) => p.x >= 8000)));
  const posts = scene.solids.filter((solid) => solid.id.startsWith("terrace-roof:"));
  assert.equal(posts.length, 4);
  assert.ok(posts.every((solid) => solid.top === 2550));
});
