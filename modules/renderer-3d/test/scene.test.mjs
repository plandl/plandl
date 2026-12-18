// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the 3D model built from a resolved plan.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { DOOR_HEAD, FURNITURE_HEIGHTS, POOL_STEP, POOL_STEP_RISE, POOL_STEPS, POOL_WATER_DROP, resolvePlan, SAUNA_UPPER_BENCH, SLAB_THICKNESS, spaceContains, WINDOW_HEAD, WINDOW_SILL } from "@plandl/core/internal";
import { area, buildScene, clipConvex } from "@plandl/3d";

function load(source) {
  const parsed = parsePlan(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, []);
  return plan;
}

// One 4 x 3m room: a window in its top wall, a door in its bottom wall, a table.
const ROOM = [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm",
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER",
  "TABLE WALL=Room_LEFT OFFSET=800mm PADDING=900mm WIDTH=1400mm"
].join("\n") + "\n";

const xRange = (solid) => [Math.min(...solid.footprint.map((p) => p.x)), Math.max(...solid.footprint.map((p) => p.x))];
const yRange = (solid) => [Math.min(...solid.footprint.map((p) => p.y)), Math.max(...solid.footprint.map((p) => p.y))];
/** No two edges that do not share a corner cross. */
function simple(polygon) {
  const n = polygon.length;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const [a, b, c, d] = [polygon[i], polygon[(i + 1) % n], polygon[j], polygon[(j + 1) % n]];
      if (cross(a, b, c) * cross(a, b, d) < -1e-3 && cross(c, d, a) * cross(c, d, b) < -1e-3) return false;
    }
  }
  return true;
}
const diagonal = (solid) => solid.footprint.every((p, i, all) => {
  const q = all[(i + 1) % all.length];
  return Math.abs(p.x - q.x) > 1 && Math.abs(p.y - q.y) > 1;
});
const totalArea = (solids) => solids.reduce((sum, solid) => sum + area(solid.footprint), 0);
const overlaps = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-6;

test("one storey: walls from the floor to the slab above, a floor slab and a roof", () => {
  const scene = buildScene(load(ROOM));
  assert.deepEqual(scene.storeys, [{ elevation: 0, height: 3000 }]);
  const walls = scene.solids.filter((solid) => solid.kind === "wall");
  assert.ok(walls.length > 0);
  for (const wall of walls) {
    assert.equal(wall.bottom === 0 || wall.bottom === WINDOW_HEAD || wall.bottom === DOOR_HEAD, true, wall.id);
    assert.ok(wall.top === 3000 - SLAB_THICKNESS || wall.top === WINDOW_SILL, wall.id);
  }
  const floor = scene.solids.filter((solid) => solid.kind === "slab" && solid.material === "floor");
  assert.equal(floor.length, 1);
  assert.deepEqual([floor[0].bottom, floor[0].top], [-SLAB_THICKNESS, 0]);
  assert.deepEqual([xRange(floor[0]), yRange(floor[0])], [[0, 4000], [0, 3000]]);
  const roof = scene.solids.filter((solid) => solid.kind === "roof" && solid.material === "roof" && solid.top === 3000);
  assert.ok(roof.length > 0);
  assert.ok(roof.every((solid) => solid.ceiling === true && solid.storey === 0));
  assert.equal(scene.ground, -SLAB_THICKNESS);
});

test("an outer wall is rendered only outdoors: its faces into the room and its openings are painted inside", () => {
  const scene = buildScene(load(ROOM));
  const outer = scene.solids.filter((solid) => solid.kind === "wall" && solid.sides === "outer-wall");
  assert.ok(outer.length > 0);
  const outdoors = (point) => point.x < -1 || point.x > 4001 || point.y < -1 || point.y > 3001;
  for (const wall of outer) {
    assert.equal(wall.inside, "inner-wall", wall.id);
    // Every face it keeps the render on lies beyond the room; every face it paints is on the room's side or across the wall.
    for (const middle of wall.outdoors) assert.ok(outdoors(middle), `${wall.id} ${JSON.stringify(middle)}`);
    const faces = wall.footprint.map((p, k) => {
      const q = wall.footprint[(k + 1) % wall.footprint.length];
      return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    });
    for (const face of faces.filter((middle) => !outdoors(middle))) {
      assert.ok(!wall.outdoors.some((middle) => Math.hypot(middle.x - face.x, middle.y - face.y) < 1), `${wall.id} ${JSON.stringify(face)}`);
    }
    // A wall without an opening, and a corner, keep the render on their outside: one face, or two round the corner.
    assert.equal(wall.outdoors.length, wall.id.includes(":join:") ? 2 : 1, wall.id);
    // The underside of a head over a window or door is plaster, not the dark cut.
    assert.equal(wall.under, wall.bottom > 0 ? "inner-wall" : undefined, wall.id);
  }
});

test("a window is cut through its wall between sill and head, with glass in it", () => {
  const plan = load(ROOM);
  const scene = buildScene(plan);
  const window = plan.openings.find((opening) => opening.type === "WINDOW");
  const span = [Math.min(window.start.x, window.end.x), Math.max(window.start.x, window.end.x)];
  // OFFSET runs along the inner face, which is the outer wall's inner part (half INNER_THICKNESS) in from the grid line.
  assert.deepEqual(span, [1000 + window.faces.inside, 2200 + window.faces.inside]);
  const glass = scene.solids.find((solid) => solid.kind === "window");
  assert.deepEqual([glass.bottom, glass.top], [WINDOW_SILL, WINDOW_HEAD]);
  assert.deepEqual(xRange(glass), span);
  // Nothing of the wall is left in front of the glass.
  const inTopWall = (solid) => solid.kind === "wall" && overlaps(yRange(solid), [2999, 3001]);
  const blocking = scene.solids.filter((solid) => inTopWall(solid) && overlaps(xRange(solid), span) && solid.top > WINDOW_SILL && solid.bottom < WINDOW_HEAD);
  assert.deepEqual(blocking.map((solid) => solid.id), []);
  // Below the sill and above the head the wall goes on.
  const sill = scene.solids.find((solid) => inTopWall(solid) && solid.id.endsWith(":sill"));
  assert.deepEqual([xRange(sill), sill.bottom, sill.top], [span, 0, WINDOW_SILL]);
  assert.ok(scene.solids.some((solid) => inTopWall(solid) && solid.bottom === WINDOW_HEAD && overlaps(xRange(solid), span)));
});

test("a door is cut from the floor to its head and shown closed between its jambs", () => {
  const plan = load(ROOM);
  const scene = buildScene(plan);
  const door = plan.openings.find((opening) => opening.type === "DOOR");
  const span = [Math.min(door.start.x, door.end.x), Math.max(door.start.x, door.end.x)];
  const leaf = scene.solids.find((solid) => solid.kind === "door" && solid.material === "door");
  assert.equal(leaf.bottom, 0);
  assert.ok(leaf.top < DOOR_HEAD);
  assert.deepEqual(xRange(leaf), [span[0] + 50, span[1] - 50]);
  const frame = scene.solids.filter((solid) => solid.kind === "door" && solid.material === "frame");
  assert.deepEqual(frame.map((solid) => solid.id), ["door@5:jamb:0", "door@5:jamb:1", "door@5:head"]);
  // The head of the frame closes the gap over the leaf, the wall's full thickness.
  const lining = frame[2];
  assert.deepEqual([xRange(lining), lining.bottom, lining.top], [[span[0] + 50, span[1] - 50], leaf.top, DOOR_HEAD]);
  assert.deepEqual(yRange(lining), [-door.faces.outside, door.faces.inside].sort((a, b) => a - b));
  const head = scene.solids.find((solid) => solid.kind === "wall" && solid.bottom === DOOR_HEAD);
  assert.deepEqual(xRange(head), span);
  assert.ok(!scene.solids.some((solid) => solid.kind === "wall" && solid.bottom === 0 && overlaps(yRange(solid), [-1, 1]) && overlaps(xRange(solid), span)));
});

test("a door's casing: on both faces of an inner wall, inside only on an outer wall, cut back where a wall is in the way", () => {
  // A door to the outside in Living's bottom wall; a door between the rooms hard against the bottom wall's inner face.
  const plan = load([
    "VERSION 1.0",
    "GRID LINES_X=[4m,7m] LINES_Y=[3m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
    "ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Living] WIDTH=900mm AT=CENTER",
    "DOOR WALL=Living_RIGHT OFFSET=0mm WIDTH=800mm"
  ].join("\n") + "\n");
  const scene = buildScene(plan);
  const casings = (line) => scene.solids.filter((solid) => solid.id.startsWith(`door@${line}:`) && solid.material === "frame")
    .flatMap((solid) => solid.parts.slice(1));
  // The front door: two legs and a head, 70mm wide and 18mm proud of the inner face (y = 50), none outside.
  const front = casings(5);
  assert.equal(front.length, 3);
  for (const part of front) assert.deepEqual(yRange(part), [50, 68]);
  assert.deepEqual(front.slice(0, 2).map(xRange), [[1520, 1590], [2410, 2480]]);
  assert.deepEqual([front[2].bottom, front[2].top], [DOOR_HEAD - 40, DOOR_HEAD + 30]);
  // The inner door: everything on both faces of the wall at x = 4000, whose faces are 50mm either side.
  const inner = casings(6);
  assert.equal(inner.length, 6);
  assert.deepEqual(inner.map((part) => xRange(part)[0] < 4000 ? "Living" : "Bedroom"), ["Living", "Bedroom", "Living", "Bedroom", "Living", "Bedroom"]);
  for (const part of inner) assert.ok(xRange(part)[1] === 3950 || xRange(part)[0] === 4050);
  // Its legs by the bottom wall stop at that wall's face instead of running into it.
  for (const part of inner) assert.ok(yRange(part)[0] >= 50, `${JSON.stringify(yRange(part))} runs into the bottom wall`);
  assert.deepEqual(yRange(inner[0]), [50, 90]);
  assert.deepEqual(yRange(inner[2]), [810, 880]);
});

test("door casings never run into a wall, and the frame alone is what walking meets", async () => {
  for (const name of readdirSync("examples").filter((file) => file.endsWith(".plandl"))) {
    const { planFinder } = await import("@plandl/cli");
    const { placementOptions } = await import("@plandl/core/internal");
    const parsed = parsePlan(readFileSync(`examples/${name}`, "utf8"));
    const finder = await planFinder(`examples/${name}`, parsed.document, { offline: true });
    const scene = buildScene(resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined));
    const walls = scene.solids.filter((solid) => solid.kind === "wall");
    for (const solid of scene.solids.filter((candidate) => candidate.kind === "door" && candidate.material === "frame")) {
      // The first part is the frame member itself, the solid's own block: walking collides with that block only.
      assert.deepEqual([solid.parts[0].footprint, solid.parts[0].bottom, solid.parts[0].top], [solid.footprint, solid.bottom, solid.top], `${name} ${solid.id}`);
      for (const part of solid.parts.slice(1)) {
        for (const wall of walls) {
          if (wall.bottom >= part.top || wall.top <= part.bottom) continue;
          const overlap = clipConvex(part.footprint, wall.footprint);
          assert.ok(overlap.length === 0 || area(overlap) < 1, `${name} ${solid.id}: casing runs ${area(overlap)}mm² into ${wall.id}`);
        }
      }
    }
  }
});

test("furniture is a block at its standard height", () => {
  const plan = load(ROOM);
  const table = buildScene(plan).solids.find((solid) => solid.kind === "furniture");
  assert.equal(table.id, "furniture@6");
  assert.deepEqual([table.bottom, table.top], [0, FURNITURE_HEIGHTS.TABLE]);
  assert.equal(area(table.footprint), 1400 * 900);
});

test("two storeys: stacked at their elevations, the stair climbs one riser a step, the stairwell has no floor", () => {
  const plan = load(readFileSync("examples/two-storey.plandl", "utf8"));
  const scene = buildScene(plan);
  assert.deepEqual(scene.storeys.map((storey) => [storey.name, storey.elevation, storey.height]), [["Ground", 0, 3200], ["Upper", 3200, 2800]]);
  const upperWalls = scene.solids.filter((solid) => solid.kind === "wall" && solid.storey === 1);
  assert.ok(upperWalls.every((wall) => wall.bottom >= 3200 && wall.top <= 6000 - SLAB_THICKNESS));
  const stair = plan.stairs.find((space) => space.stair.part === "BOTTOM");
  const steps = scene.solids.filter((solid) => solid.kind === "stair");
  // A U stair with a flat landing: every riser but the last (the step onto the upper floor) is a step here.
  assert.equal(steps.length, stair.stair.risers - 1);
  const riser = stair.stair.rise / stair.stair.risers;
  steps.forEach((step, index) => assert.ok(Math.abs(step.top - riser * (index + 1)) < 1e-6, step.id));
  assert.ok(Math.abs(steps.at(-1).top + riser - 3200) < 1e-6);
  // No floor over the stair on the upper storey.
  const { minX, maxX, minY, maxY } = stair.bounds;
  const upperFloor = scene.solids.filter((solid) => solid.kind === "slab" && solid.storey === 1 && solid.material === "floor");
  assert.ok(upperFloor.length > 0);
  for (const slab of upperFloor) {
    assert.ok(!(overlaps(xRange(slab), [minX, maxX]) && overlaps(yRange(slab), [minY, maxY])), slab.id);
  }
  // The ground floor's porch is a terrace: paved, no roof over it.
  assert.ok(scene.solids.some((solid) => solid.material === "terrace" && solid.top === 0));
});

test("every example builds: closed, non-empty solids with unique names", async () => {
  const { planFinder } = await import("@plandl/cli");
  const { placementOptions } = await import("@plandl/core/internal");
  for (const file of readdirSync("examples").filter((name) => name.endsWith(".plandl"))) {
    const source = readFileSync(`examples/${file}`, "utf8");
    // A site finds its placed plans in the folder next to it, as plandl check does.
    const parsed = parsePlan(source);
    const finder = await planFinder(`examples/${file}`, parsed.document, { offline: true });
    const plan = finder ? resolvePlan(parsed.document, parsed.diagnostics, placementOptions(finder)) : load(source);
    assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), [], file);
    const scene = buildScene(plan);
    const ids = new Set();
    for (const solid of scene.solids) {
      assert.ok(solid.top > solid.bottom, `${file} ${solid.id}`);
      assert.ok(solid.footprint.length >= 3 && area(solid.footprint) > 0, `${file} ${solid.id}`);
      assert.ok(simple(solid.footprint), `${file} ${solid.id} crosses itself`);
      assert.ok(!ids.has(solid.id), `${file} ${solid.id} twice`);
      ids.add(solid.id);
    }
    // Walls are cut back to the joins where they meet: no two wall tops in one plane, which would shade the junction.
    const walls = scene.solids.filter((solid) => solid.kind === "wall");
    for (const join of walls.filter((solid) => solid.id.includes(":join:"))) {
      for (const wall of walls.filter((solid) => solid.storey === join.storey && !solid.id.includes(":join:"))) {
        const overlap = clipConvex(join.footprint, wall.footprint);
        assert.ok(overlap.length < 3 || area(overlap) <= 1, `${file} ${wall.id} runs into ${join.id}`);
      }
    }
  }
});

test("the same plan gives the same model", () => {
  const plan = load(readFileSync("examples/three-bedroom-house.plandl", "utf8"));
  assert.equal(JSON.stringify(buildScene(plan)), JSON.stringify(buildScene(plan)));
});

test("half rooms: floors and roofs follow the triangles, the outside half has none", () => {
  const plan = load(readFileSync("examples/diagonal-walls.plandl", "utf8"));
  const scene = buildScene(plan);
  // 10.5 x 7m on the grid, less the half of the Bay's 2 x 3.5m rectangle that is outside.
  const floors = scene.solids.filter((solid) => /^slab:0:\d+$/.test(solid.id));
  const roofs = scene.solids.filter((solid) => /^slab:1:\d+$/.test(solid.id));
  assert.ok(floors.every((solid) => solid.material === "floor") && roofs.every((solid) => solid.material === "roof"));
  assert.ok(Math.abs(totalArea(floors) - (10500 * 7000 - 2000 * 3500 / 2)) < 1);
  assert.ok(Math.abs(totalArea(roofs) - totalArea(floors)) < 1);
  const bay = plan.rooms.find((room) => room.name === "Bay");
  for (const solid of [...floors, ...roofs]) {
    for (const point of solid.footprint) {
      if (point.x > bay.bounds.minX + 1 && point.y > bay.bounds.minY + 1) assert.ok(spaceContains(bay, point), `${solid.id} reaches past the diagonal`);
    }
  }
});

test("diagonal walls stand along the diagonal, with their window and door cut into them", () => {
  const scene = buildScene(load(readFileSync("examples/diagonal-walls.plandl", "utf8")));
  const walls = scene.solids.filter((solid) => solid.kind === "wall" && diagonal(solid));
  // The inner diagonal, round its door, and the outer one, round its window: pieces either side and over each.
  assert.ok(walls.length >= 5, `${walls.length} diagonal wall pieces`);
  const glass = scene.solids.find((solid) => solid.id === "window@26");
  assert.ok(diagonal(glass));
  assert.equal(glass.bottom, WINDOW_SILL);
  assert.equal(glass.top, WINDOW_HEAD);
  const sill = walls.find((solid) => solid.id.endsWith(":sill"));
  assert.equal(sill.bottom, 0);
  assert.equal(sill.top, WINDOW_SILL);
  assert.ok(clipConvex(glass.footprint, sill.footprint).length > 0, "the glass stands in the wall");
  const door = scene.solids.find((solid) => solid.id === "door@24");
  assert.ok(diagonal(door));
  const heads = walls.filter((solid) => solid.id.endsWith(":head"));
  assert.ok(heads.some((head) => head.bottom === DOOR_HEAD && clipConvex(door.footprint, head.footprint).length > 0), "a head over the door");
  assert.ok(!walls.some((solid) => solid.bottom < DOOR_HEAD && clipConvex(door.footprint, solid.footprint).length > 0), "nothing in the doorway");
});

test("sauna, pool and garage: bench and heater blocks, the pool's water below the deck, a shut garage door", () => {
  const scene = buildScene(load(readFileSync("examples/sauna-pool-garage.plandl", "utf8")));
  const byLine = (line) => scene.solids.find((solid) => solid.id === `furniture@${line}`);
  // The sauna's bench in two tiers: the solid reaches up to its upper bench.
  assert.equal(byLine(47).top, SAUNA_UPPER_BENCH[2]);
  assert.equal(byLine(48).top, FURNITURE_HEIGHTS.HEATER);
  const water = byLine(59);
  assert.equal(water.material, "water");
  assert.equal(water.top, -POOL_WATER_DROP);
  assert.equal(water.bottom, -SLAB_THICKNESS);
  // The terrace is paved round the pool, not under it: a hole as large as the water.
  const terrace = scene.solids.filter((solid) => /^slab:0:\d+$/.test(solid.id) && solid.material === "terrace");
  assert.ok(terrace.every((solid) => clipConvex(solid.footprint, water.footprint).length === 0));
  // Its 12 by 7m of grid cells, and its ground past them: it reaches 350mm past its open left, right and top edges,
  // flush with the outer walls' faces, 12.7 by 7m from the house wall's outer face (its cells lose 350mm to the wall).
  assert.ok(Math.abs(totalArea(terrace) - (12000 * 7000 + (12700 * 7000 - 12000 * 6650) - area(water.footprint))) < 1);
  // The sectional door: one panel across the whole 2.5m opening, up to the door head, without jambs.
  const door = scene.solids.find((solid) => solid.id === "door@24");
  assert.equal(door.top, DOOR_HEAD);
  assert.deepEqual(xRange(door), [3450, 5950]);
  assert.ok(!scene.solids.some((solid) => solid.id.startsWith("door@24:")));
});

test("a pool on a plot's lawn lies in a hole in it, lined as in a terrace, on grass alone or partly on a terrace", () => {
  const house = (pool, terrace = []) => [
    "VERSION 1.0",
    "GRID LINES_X=[3m,9m,21m] LINES_Y=[3m,9m,11m,17m]",
    "PLOT NAME=Garden X=[0,3] Y=[0,4]",
    "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[1,2]",
    ...terrace,
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=1m",
    pool
  ].join("\n") + "\n";
  const onGrass = house("POOL WALL=Garden_TOP OFFSET=4m PADDING=1.5m WIDTH=8m DEPTH=4m STEPS=START");
  const halfOnTerrace = house("POOL WALL=Garden_TOP OFFSET=10.6m PADDING=4.5m WIDTH=8m DEPTH=4m", ["TERRACE NAME=Terrace X=[1,3] Y=[2,3]", "DOOR BETWEEN=[Terrace,Living] WIDTH=900mm"]);
  for (const source of [onGrass, halfOnTerrace]) {
    const scene = buildScene(load(source));
    const water = scene.solids.find((solid) => solid.material === "water");
    assert.equal(water.top, -POOL_WATER_DROP);
    // Neither the lawn nor a terrace covers the water, which lies below their tops.
    const ground = scene.solids.filter((solid) => solid.kind === "slab" && solid.top === 0 && (solid.material === "lawn" || solid.material === "terrace"));
    assert.ok(ground.length > 0);
    for (const solid of ground) assert.ok(clipConvex(solid.footprint, water.footprint).every((piece) => area(piece) < 1), `${solid.id} covers the water`);
    // The lawn's sides round the hole are lined as a terrace's are, not grass.
    const lawn = ground.filter((solid) => solid.material === "lawn" && solid.lined);
    assert.ok(lawn.length > 0);
    assert.ok(lawn.every((solid) => solid.lining === "outer-wall"));
  }
  // On grass alone: each lined side lies along the water's outline.
  const scene = buildScene(load(onGrass));
  const water = scene.solids.find((solid) => solid.material === "water");
  const lawn = scene.solids.filter((solid) => solid.id.startsWith("plot:Garden:"));
  const cut = lawn.flatMap((solid) => solid.lined ?? []);
  const [x0, x1] = xRange(water);
  const [y0, y1] = yRange(water);
  assert.ok(cut.length >= 4);
  assert.ok(cut.every((m) => Math.abs(m.x - x0) < 1 || Math.abs(m.x - x1) < 1 || Math.abs(m.y - y0) < 1 || Math.abs(m.y - y1) < 1));
});

test("a pool's STEPS are treads down into the water at the named end, on a terrace or on grass; without STEPS none", () => {
  // The treads: stone parts of the pool that stand below the deck, nearest the deck first.
  const treads = (water) => water.parts.filter((part) => part.material === "stone" && part.top < 0).sort((a, b) => b.top - a.top);
  const terrace = buildScene(load(readFileSync("examples/sauna-pool-garage.plandl", "utf8")));
  const grassPool = (steps) => [
    "VERSION 1.0",
    "GRID LINES_X=[3m,9m,21m] LINES_Y=[3m,9m,11m,17m]",
    "PLOT NAME=Garden X=[0,3] Y=[0,4]",
    "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=1m",
    `POOL WALL=Garden_TOP OFFSET=4m PADDING=1.5m WIDTH=8m DEPTH=4m${steps}`
  ].join("\n") + "\n";
  // STEPS=START on a terrace: the water runs x 5850..12850, its START end at x 5850, as the plan draws the steps.
  // STEPS=END on grass: the water runs x 4000..12000, its END end at x 12000.
  for (const [water, start] of [
    [terrace.solids.find((solid) => solid.id === "furniture@59"), 5850],
    [buildScene(load(grassPool(" STEPS=END"))).solids.find((solid) => solid.material === "water"), 12000]
  ]) {
    const steps = treads(water);
    assert.equal(steps.length, POOL_STEPS);
    const [y0, y1] = yRange(water);
    steps.forEach((step, index) => {
      // POOL_STEP wide, across the whole water, each POOL_STEP_RISE below the last, from the slab's underside.
      const far = start + Math.sign(9000 - start) * POOL_STEP * index;
      const near = far + Math.sign(9000 - start) * POOL_STEP;
      assert.deepEqual(xRange(step).map(Math.round), [Math.min(far, near), Math.max(far, near)]);
      assert.deepEqual(yRange(step).map(Math.round), [y0, y1]);
      assert.equal(step.top, -POOL_STEP_RISE * (index + 1));
      assert.equal(step.bottom, -SLAB_THICKNESS);
    });
    // The first two stand out of the water, the last lies under it.
    assert.ok(steps[1].top > -POOL_WATER_DROP && steps[POOL_STEPS - 1].top < -POOL_WATER_DROP);
  }
  // Without STEPS: a ladder, no treads.
  const ladder = buildScene(load(grassPool("")));
  assert.equal(treads(ladder.solids.find((solid) => solid.material === "water")).length, 0);
});

test("garden: a tree is a trunk under a round crown, a bush a round mound, a barbecue a block", () => {
  const plan = load(readFileSync("examples/sauna-pool-garage.plandl", "utf8"));
  const scene = buildScene(plan);
  const lineOf = (type) => plan.furniture.find((item) => item.type === type).location.line;
  const tree = lineOf("TREE");
  const crown = scene.solids.find((solid) => solid.id === `furniture@${tree}`);
  const trunk = scene.solids.find((solid) => solid.id === `furniture@${tree}:trunk`);
  assert.equal(crown.material, "foliage");
  assert.equal(crown.footprint.length, 16);
  assert.equal(crown.top, FURNITURE_HEIGHTS.TREE);
  assert.equal(trunk.top, crown.bottom);
  assert.equal(trunk.bottom, 0);
  assert.ok(Math.abs(area(trunk.footprint) - 400 * 400) < 1);
  // The 4m crown: a 16-gon inscribed in its 4m circle, to its points' rounding.
  const inscribed = 8 * 2000 ** 2 * Math.sin(Math.PI / 8);
  assert.ok(Math.abs(area(crown.footprint) - inscribed) < inscribed * 1e-4);
  const bush = scene.solids.find((solid) => solid.id === `furniture@${lineOf("BUSH")}`);
  assert.equal(bush.material, "foliage");
  assert.equal(bush.bottom, 0);
  assert.equal(bush.top, FURNITURE_HEIGHTS.BUSH);
  const grill = scene.solids.find((solid) => solid.id === `furniture@${lineOf("BARBECUE")}`);
  assert.equal(grill.top, FURNITURE_HEIGHTS.BARBECUE);
});

test("a plot: lawn round the house at its floor's level, walkways paved, a fence on posts with its gates shut", () => {
  const plan = load(readFileSync("examples/sauna-pool-garage.plandl", "utf8"));
  const scene = buildScene(plan);
  const land = scene.solids.filter((solid) => solid.id.startsWith("plot:Garden:"));
  assert.ok(land.every((solid) => solid.kind === "slab" && solid.top === 0 && solid.bottom === -SLAB_THICKNESS));
  // The 18 by 26m plot less the house and its terrace, 12 by 14m, and the terrace's ground past its grid lines (350mm
  // wide on its open left and right sides, 7m long from the house wall's face, and along its open top), the drive and
  // the path 6m long.
  const lawn = land.filter((solid) => solid.material === "lawn");
  const paving = land.filter((solid) => solid.material === "terrace");
  assert.ok(Math.abs(totalArea(land) - (18000 * 26000 - 12000 * 14000 - (2 * 350 * 7000 + 12000 * 350))) < 1);
  assert.ok(Math.abs(totalArea(paving) - (3400 + 2200) * 6000) < 1);
  assert.ok(lawn.length > 0);
  const fence = scene.solids.filter((solid) => /^fence:Garden:\d+$/.test(solid.id));
  const posts = scene.solids.filter((solid) => /^fence:Garden:\d+:post:\d+$/.test(solid.id));
  assert.ok(fence.length >= 3 && posts.length > fence.length);
  assert.ok(posts.every((post) => post.top > Math.max(...fence.map((piece) => piece.top))));
  // The gates stand shut in the fence, as doors walk mode passes through: 3m for the drive, 1m for the path.
  const gates = scene.solids.filter((solid) => solid.id.startsWith("gate@"));
  assert.deepEqual(gates.map((gate) => gate.kind), ["door", "door"]);
  assert.deepEqual(gates.map((gate) => xRange(gate)[1] - xRange(gate)[0]).sort((a, b) => a - b), [1000, 3000]);
  const flowers = plan.furniture.filter((item) => item.type === "FLOWERS").map((item) => scene.solids.find((solid) => solid.id === `furniture@${item.location.line}`));
  assert.equal(flowers.length, 3);
  assert.ok(flowers.every((bed) => bed.material === "foliage" && bed.bottom === 0 && bed.top === FURNITURE_HEIGHTS.FLOWERS));
});

test("an open fence is see-through: a railing panel, which casts no shadow, between metal posts; a solid one is boards", () => {
  // sauna-pool-garage has FENCE_BOTTOM=OPEN: an open street fence, and board fences on the other sides.
  const plan = load(readFileSync("examples/sauna-pool-garage.plandl", "utf8"));
  const scene = buildScene(plan);
  const pieces = plan.plot.fence.map((piece, n) => ({ piece, solid: scene.solids.find((solid) => solid.id === `fence:Garden:${n}`) }));
  const open = pieces.filter(({ piece }) => piece.type === "OPEN");
  const solid = pieces.filter(({ piece }) => piece.type === "SOLID");
  assert.ok(open.length >= 2 && solid.length >= 3);
  assert.ok(open.every(({ piece }) => piece.side === "BOTTOM") && solid.every(({ piece }) => piece.side !== "BOTTOM"));
  const thickness = (solid) => Math.min(xRange(solid)[1] - xRange(solid)[0], yRange(solid)[1] - yRange(solid)[0]);
  for (const { solid: panel } of open) {
    assert.equal(panel.kind, "railing");
    assert.equal(panel.material, "railing");
    assert.ok(thickness(panel) < 40);
  }
  for (const { solid: boards } of solid) assert.equal(boards.material, "wood");
  const postsOf = (n) => scene.solids.filter((candidate) => candidate.id.startsWith(`fence:Garden:${n}:post:`));
  assert.ok(open.every(({ piece }) => postsOf(plan.plot.fence.indexOf(piece)).every((post) => post.material === "post")));
  assert.ok(solid.every(({ piece }) => postsOf(plan.plot.fence.indexOf(piece)).every((post) => post.material === "wood")));
  // The same height either way. (The viewer draws the railing material see-through, and it casts no shadow.)
  assert.ok([...open, ...solid].every(({ solid: piece }) => piece.bottom === 0 && piece.top === 1200));
});

test("a site's placed plans: every storey in 3D, moved onto the site, and their sunlit floors in their own coordinates", async () => {
  const { hashOf } = await import("@plandl/cli");
  const { resolveSource } = await import("@plandl/core/internal");
  const { sunPatches } = await import("@plandl/3d");
  const { renderSvg } = await import("@plandl/svg");
  const house = readFileSync("examples/two-storey.plandl", "utf8");
  const source = ["VERSION 1.0", "GRID LINES_X=[5m,40m] LINES_Y=[5m,40m]", `PLAN NAME=House HASH=${hashOf(house)} X=1 Y=1`].join("\n") + "\n";
  const site = resolveSource(source, (hash) => (hash === hashOf(house) ? { source: house, origin: "two-storey.plandl" } : { missing: "here" })).plan;
  assert.deepEqual(site.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const placement = site.plans[0];
  const alone = buildScene(placement.plan);
  const scene = buildScene(site);
  const moved = scene.solids.filter((solid) => solid.id.startsWith("House/"));
  assert.equal(moved.length, alone.solids.length);
  assert.equal(scene.storeys.length, alone.storeys.length);
  const first = alone.solids[0];
  const same = moved.find((solid) => solid.id === `House/${first.id}`);
  assert.deepEqual(same.footprint, first.footprint.map((point) => ({ x: point.x + placement.offset.x, y: point.y + placement.offset.y })));
  assert.equal(same.top, first.top);
  // Summer noon in London: the house's own patches, named after its PLAN line, drawn inside the house.
  const position = { azimuth: 180, altitude: 60 };
  const patches = sunPatches(site, position);
  const own = sunPatches(placement.plan, position);
  assert.ok(own.length > 0);
  assert.deepEqual(patches.map((patch) => ({ ...patch, plan: undefined })), own.map((patch) => ({ ...patch, plan: undefined })));
  assert.ok(patches.every((patch) => patch.plan === "House"));
  const svg = renderSvg(site, { sunlight: patches });
  const house3d = svg.slice(svg.indexOf('data-plan="House"'));
  assert.ok(house3d.includes('class="plandl-sunlight"><polygon'), "the patches are drawn in the placed plan's group");
});

test("a carport's roof, posts and floor cover its ground, flush with the house's outer faces; a balcony's guard stands at its edge", () => {
  const scene = buildScene(load(readFileSync("examples/carport.plandl", "utf8")));
  const xs = (solid) => solid.footprint.map((point) => point.x);
  const ys = (solid) => solid.footprint.map((point) => point.y);
  // The carport's ground runs from 350mm past its open left, bottom and top grid lines to the house wall's outer face.
  const roof = scene.solids.filter((solid) => solid.kind === "carport-roof");
  assert.equal(Math.round(totalArea(roof)), 3800 * 7200);
  assert.deepEqual([Math.min(...roof.flatMap(xs)), Math.max(...roof.flatMap(xs)), Math.min(...roof.flatMap(ys)), Math.max(...roof.flatMap(ys))], [-350, 3450, -350, 6850]);
  const posts = scene.solids.filter((solid) => /^carport:Carport:post:/.test(solid.id));
  assert.ok(posts.length === 3 && posts.every((post) => Math.min(...xs(post)) === -350));
  // The floor: its grid cells, and its ground past them.
  const floor = scene.solids.filter((solid) => /^slab:0:\d+$/.test(solid.id) && solid.material === "carport");
  assert.equal(Math.min(...floor.flatMap(xs)), -350);
  assert.equal(Math.max(...floor.flatMap(ys)), 6850);

  const balcony = buildScene(load([
    "VERSION 1.0",
    "GRID LINES_X=[4m,6m] LINES_Y=[4m]",
    "STOREY NAME=Ground",
    "ROOM NAME=Hall X=[0,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "STOREY NAME=Upper",
    "ROOM NAME=Bed X=[0,1] Y=[0,1]",
    "TERRACE NAME=Balcony X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[Bed,Balcony] WIDTH=900mm",
    ""
  ].join("\n")));
  const guards = balcony.solids.filter((solid) => solid.id.startsWith("railing:Upper:Balcony:"));
  // On its open right edge, 350mm past the grid line, flush with the outer face of the hall's wall below.
  assert.ok(guards.some((guard) => Math.max(...xs(guard)) === 6350 - 5 && Math.min(...ys(guard)) === -350 && Math.max(...ys(guard)) === 4350));
  assert.ok(guards.every((guard) => Math.min(...xs(guard)) >= 4350));
});

test("a roof over a terrace: a sheet lean-to and a tiled hip, each on posts that reach its underside", () => {
  const plan = load(readFileSync("examples/veranda.plandl", "utf8"));
  const solids = buildScene(plan).solids.filter((solid) => solid.id.startsWith("terrace-roof:"));
  const roofs = solids.filter((solid) => solid.kind === "roof");
  // Their eaves hang 300mm past the posts, down the slope: 2100 - 300 tan 6.8° and 2400 - 300 tan 30°.
  assert.deepEqual(roofs.map((roof) => [roof.id, roof.material, roof.ceiling, roof.bottom]), [
    ["terrace-roof:Veranda:roof:0", "roof", true, 2064.2],
    ["terrace-roof:Pavilion:roof:0", "roof-tile", true, 2226.8]
  ]);
  // The lean-to stays 50mm under the house's eaves, 3000 - 400 tan 35° = 2720mm up.
  assert.ok(roofs[0].top <= 2670 && roofs[0].top > 2660);
  const posts = (name) => solids.filter((solid) => solid.id.startsWith(`terrace-roof:${name}:post:`));
  assert.equal(posts("Veranda").length, 4);
  assert.equal(posts("Pavilion").length, 4);
  // Each post stands on the floor and stops at the roof's underside above its centre, a little over the eaves.
  for (const [name, eaves] of [["Veranda", 2100], ["Pavilion", 2400]]) {
    for (const post of posts(name)) assert.ok(post.bottom === 0 && post.top > eaves && post.top < eaves + 50, `${post.id} ${post.top}`);
  }
  // Without the roofs, a flat slab at the eaves shows what each covers.
  const flat = buildScene(plan, { roof: false }).solids.filter((solid) => /^terrace-roof:\w+:slab:/.test(solid.id));
  assert.deepEqual(flat.map((slab) => [slab.id, slab.bottom]), [["terrace-roof:Veranda:slab:0", 2100], ["terrace-roof:Pavilion:slab:0", 2400]]);
});
