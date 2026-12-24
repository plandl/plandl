// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a basement in the 3D model: its window wells,
// the ground dug away over it, and walking down there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan, SLAB_THICKNESS } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const source = readFileSync(new URL("../../../examples/basement.plandl.json", import.meta.url), "utf8");

function sceneOf(text) {
  const parsed = parseAny(text);
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
}

test("a basement is the first storey, below the ground, and the storey after it is at the ground", () => {
  const scene = sceneOf(source);
  assert.deepEqual(scene.storeys.map((storey) => [storey.name, storey.elevation, storey.basement ?? false]), [["Basement", -2700, true], ["Ground", 0, false]]);
  assert.equal(scene.groundStorey, 1);
  assert.equal(scene.ground, -SLAB_THICKNESS);
  assert.ok(scene.assumptions.some((entry) => entry.name === "BASEMENT_WINDOW_SILL"));
});

test("each basement window has a well: a concrete pit floored at its sill, walled up to a curb above the ground", () => {
  const scene = sceneOf(source);
  const pits = scene.solids.filter((solid) => /^well@\d+$/.test(solid.id));
  assert.equal(pits.length, 3);
  for (const pit of pits) {
    assert.equal(pit.storey, 0);
    assert.equal(pit.top, -2700 + 1100);
    const walls = scene.solids.filter((solid) => solid.id.startsWith(`${pit.id}:wall:`));
    assert.equal(walls.length, 3);
    for (const wall of walls) assert.ok(wall.top > scene.ground && wall.bottom < pit.top);
    // The window's glass starts at the well's floor.
    const glass = scene.solids.find((solid) => solid.id === pit.id.replace("well", "window"));
    assert.equal(glass.bottom, pit.top);
  }
  // The ground is dug away over the basement and over each well.
  assert.equal(scene.groundHoles.length, 4);
});

/** The basement house on a plot, at (5m, 6m), with paving all round it. */
function onPlot() {
  const json = JSON.parse(source);
  json["plot:Land"] = {
    points: [[0, 0], [22000, 0], [22000, 22000], [0, 22000]],
    "building:House": { plan: "House", at: [5000, 6000], surround: 600 }
  };
  return sceneOf(JSON.stringify(json));
}

const middleOf = (ring) => ({ x: ring.reduce((sum, p) => sum + p.x, 0) / ring.length, y: ring.reduce((sum, p) => sum + p.y, 0) / ring.length });
const holds = (ring, point) => ring.every((a, k) => {
  const b = ring[(k + 1) % ring.length];
  return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0;
});

test("on a plot each well is open through the lawn and the paving, its walls up to a curb above them", () => {
  const scene = onPlot();
  const land = scene.solids.filter((solid) => /^(plot|path):/.test(solid.id));
  assert.ok(land.some((solid) => solid.id.startsWith("path:")) && land.every((solid) => solid.top === 0));
  const pits = scene.solids.filter((solid) => /^House\/well@\d+$/.test(solid.id));
  assert.equal(pits.length, 3);
  for (const pit of pits) {
    const walls = scene.solids.filter((solid) => solid.id.startsWith(`${pit.id}:wall:`));
    assert.equal(walls.length, 3);
    for (const wall of walls) assert.equal(wall.top, 100);
    // No land over the pit or its walls, corner to corner, and land right past them.
    for (const { footprint } of [pit, ...walls]) {
      const middle = middleOf(footprint);
      for (const point of [middle, ...footprint.map((corner) => ({ x: corner.x + Math.sign(middle.x - corner.x), y: corner.y + Math.sign(middle.y - corner.y) }))]) {
        assert.ok(!land.some((solid) => holds(solid.footprint, point)));
        assert.ok(scene.groundHoles.some((ring) => holds(ring, middle)));
      }
    }
    const far = middleOf(walls[2].footprint);
    const out = Math.sign(far.x - middleOf(pit.footprint).x);
    assert.ok(land.some((solid) => holds(solid.footprint, { x: far.x + out * 60, y: far.y + 7 })));
  }
  // Round the house alone the curb is above the open ground, which is lower.
  for (const wall of sceneOf(source).solids.filter((solid) => /^well@\d+:wall:/.test(solid.id))) assert.equal(wall.top, scene.ground + 100);
});

test("a plan without basements has no ground storey or holes in its model", () => {
  const scene = sceneOf("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[3m]\nROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]\nDOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm\n");
  assert.equal(scene.groundStorey, undefined);
  assert.equal(scene.groundHoles, undefined);
  assert.ok(!scene.assumptions.some((entry) => entry.name === "BASEMENT_WINDOW_SILL"));
});

test("walking starts on the ground storey, and the basement's floor is walked on below the ground", () => {
  const scene = sceneOf(source);
  const world = new WalkWorld(scene);
  assert.equal(world.start().z, 0);
  const down = world.start(0);
  assert.equal(down.z, -2700);
  // Down there, the floor is the basement's, not the ground far above it.
  assert.equal(world.floorAt(down.x, down.y, down.z), -2700);
  // Outside, the ground is walked on, but not over a well: there it is a drop, too deep to step down.
  const outside = world.entrance();
  assert.equal(outside.z, scene.ground);
  const pit = scene.solids.find((solid) => /^well@\d+$/.test(solid.id));
  const middle = { x: pit.footprint.reduce((s, p) => s + p.x, 0) / 4, y: pit.footprint.reduce((s, p) => s + p.y, 0) / 4 };
  assert.equal(world.floorAt(middle.x, middle.y, scene.ground), pit.top);
  assert.equal(world.standAt(middle.x, middle.y), undefined);
});

test("on a plot a well is a drop in the lawn too, never walked into", () => {
  const scene = onPlot();
  const world = new WalkWorld(scene);
  for (const pit of scene.solids.filter((solid) => /^House\/well@\d+$/.test(solid.id))) {
    const middle = middleOf(pit.footprint);
    assert.equal(world.floorAt(middle.x, middle.y, 0), pit.top);
    assert.equal(world.standAt(middle.x, middle.y), undefined);
    // From the lawn, straight at the house over the well: over the curb at most, not down into the pit.
    const out = middle.x < 11000 ? -1 : 1;
    let walker = { x: middle.x + out * 2000, y: middle.y, z: 0, heading: 0, pitch: 0 };
    assert.equal(world.standAt(walker.x, walker.y), 0);
    for (let step = 0; step < 60; step += 1) walker = world.move(walker, -out * 50, 0);
    assert.ok(walker.z >= 0 && Math.abs(walker.x - middle.x) >= 500);
  }
});

test("the stair is walked up from the basement's lobby to the entry above, and back down", () => {
  const world = new WalkWorld(sceneOf(source));
  // The stair: X=[1,2] Y=[1,2], 4.4-5.6m by 1.4-5.4m, up towards the bottom of the drawing.
  let walker = { x: 5000, y: 7000, z: -2700, heading: -Math.PI / 2, pitch: 0 };
  for (let step = 0; step < 150; step += 1) walker = world.move(walker, 0, -50);
  assert.equal(walker.z, 0);
  assert.ok(walker.y < 1400);
  for (let step = 0; step < 150; step += 1) walker = world.move(walker, 0, 50);
  assert.equal(walker.z, -2700);
});

const shelter = readFileSync(new URL("../../../examples/shelter.plandl.json", import.meta.url), "utf8");
const within = ({ x, y }, ring) => ring.every((a, k) => { const b = ring[(k + 1) % ring.length]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0; }) || ring.every((a, k) => { const b = ring[(k + 1) % ring.length]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) <= 0; });

test("where a basement reaches past the house the ground lies over it, with no hole and no wall showing", () => {
  const scene = sceneOf(shelter);
  const over = scene.solids.filter((solid) => solid.id.startsWith("ground:over:"));
  assert.ok(over.length > 0);
  for (const solid of over) {
    assert.equal(solid.material, "lawn");
    assert.equal(solid.storey, scene.groundStorey);
    assert.ok(solid.top < 0 && solid.top > -10);
    // Its underside is the ceiling of the rooms below.
    assert.ok(solid.under);
  }
  // Every point over the basement is under the ground or under the cabin, whose stairwell is open.
  const well = [{ x: 5000, y: 5900 }, { x: 7450, y: 5900 }, { x: 7450, y: 9500 }, { x: 5000, y: 9500 }];
  const cabin = scene.solids.filter((solid) => /^slab:3:/.test(solid.id));
  for (let x = -250; x <= 15100; x += 487) for (let y = -250; y <= 9700; y += 393) assert.ok(within({ x, y }, well) || [...over, ...cabin].some((solid) => within({ x, y }, solid.footprint)), `${x},${y}`);
  // Nothing of the basements comes up to the ground's surface but the vents.
  for (const solid of scene.solids) if (solid.storey < scene.groundStorey) assert.ok(solid.top <= -50 || /^stair|stairs|rail|handrail/.test(`${solid.id} ${solid.kind}`), solid.id);
  // No flat or pitched roof on a basement.
  assert.ok(!scene.solids.some((solid) => solid.kind === "roof" && solid.storey < scene.groundStorey && !/:over:/.test(solid.id)));
});

test("vents under open ground stand on the ground storey, roof or no roof, and one under the cabin leaves by its roof", () => {
  const scene = sceneOf(shelter);
  const caps = scene.solids.filter((solid) => solid.id.endsWith(":cap"));
  assert.equal(caps.length, 5);
  const low = caps.filter((cap) => cap.top === 500);
  assert.equal(low.length, 4);
  for (const cap of low) assert.deepEqual([cap.storey, cap.ceiling], [scene.groundStorey, undefined]);
  const high = caps.find((cap) => cap.top !== 500);
  assert.ok(high.top > 2600 && high.ceiling);
});

test("cut to a deeper basement, the ground is taken away down to its ceiling", () => {
  assert.deepEqual(sceneOf(shelter).groundCuts.map((cut) => cut.level), [-6250, -3250]);
  assert.equal(sceneOf(source).groundCuts, undefined);
});

test("walking out of the cabin goes over the ground above the basement and down its bank", () => {
  const scene = sceneOf(shelter);
  const world = new WalkWorld(scene);
  const over = scene.solids.find((solid) => solid.id === "ground:over:0");
  assert.equal(world.floorAt(2000, 2000, 0), over.top);
  // On the bank, and past it, the walker stands on the land round it, not in the air.
  assert.equal(world.floorAt(-1500, 2000, scene.ground), scene.ground);
  // Below, each storey is walked on its own floor.
  for (const [storey, floor] of [[0, -9000], [1, -6000], [2, -3000]]) assert.equal(world.start(storey).z, floor);
});

test("a garden or terrace on the ground storey over a basement has no balcony's guard", () => {
  const wide = JSON.parse(source);
  const ground = wide["plan:House"]["storey:Ground"];
  wide["plan:House"].grid.lines_x.push(14000);
  ground["terrace:Patio"] = { x: [4, 5], y: [0, 3] };
  const guards = (scene) => scene.solids.filter((solid) => solid.kind === "railing" && solid.storey === scene.groundStorey && solid.footprint.every(({ x }) => x > 11300));
  const scene = sceneOf(JSON.stringify(wide));
  assert.ok(scene.solids.some((solid) => solid.material === "terrace"));
  assert.deepEqual(guards(scene).map(({ id }) => id), []);
});

const garage = new URL("../../../examples/basement-garage.plandl.json", import.meta.url);

test("a basement garage's ramp slopes from its floor to the land, in a cutting with walls and a drain", () => {
  const alone = sceneOf(buildingOf(garage));
  const plot = buildScene(resolveAny(readFileSync(garage, "utf8")).plan);
  for (const [scene, land] of [[alone, alone.ground], [plot, 0]]) {
    const ramp = scene.solids.find((solid) => solid.slope);
    assert.equal(ramp.slope.heights[0][1], -2700);
    assert.equal(ramp.slope.heights.at(-1)[1], land);
    const parts = scene.solids.filter((solid) => solid.id.startsWith(`${ramp.id}:`)).map((solid) => solid.id.slice(ramp.id.length + 1));
    assert.deepEqual(parts.sort(), ["drain", "guard:0", "guard:1", "wall:0", "wall:1"]);
    // The land is dug away over it: the lawn on a plot, the ground round a house alone.
    const middle = { x: ramp.slope.from.x + ramp.slope.out.x * 8000, y: ramp.slope.from.y + ramp.slope.out.y * 8000 };
    const within = (ring) => {
      const xs = ring.map((point) => point.x);
      const ys = ring.map((point) => point.y);
      return middle.x > Math.min(...xs) && middle.x < Math.max(...xs) && middle.y > Math.min(...ys) && middle.y < Math.max(...ys);
    };
    assert.ok(scene.groundHoles.some(within));
  }
});

test("the ramp is walked down from the gate into the garage, and back up", () => {
  const scene = buildScene(resolveAny(readFileSync(garage, "utf8")).plan);
  const world = new WalkWorld(scene);
  const { from } = scene.solids.find((solid) => solid.slope).slope;
  let walker = { x: 800, y: from.y, z: 0, heading: 0, pitch: 0 };
  for (let step = 0; step < 160; step += 1) walker = world.move(walker, 50, 0);
  // Halfway down, on the slope.
  assert.ok(walker.z < -500 && walker.z > -2000);
  for (let step = 0; step < 300; step += 1) walker = world.move(walker, 50, 0);
  assert.equal(walker.z, -2700);
  assert.ok(walker.x > from.x + 350);
  for (let step = 0; step < 370; step += 1) walker = world.move(walker, -50, 0);
  assert.equal(walker.z, 0);
  // The railing keeps a walker on the lawn from falling in.
  let beside = { x: 16000, y: from.y - 3000, z: 0, heading: 0, pitch: 0 };
  for (let step = 0; step < 100; step += 1) beside = world.move(beside, 0, 50);
  assert.equal(beside.z, 0);
});

test("a garage in the part of a basement past the house has its ramp dug beside the ground over it", () => {
  const plan = JSON.parse(source);
  const house = plan["plan:House"];
  const below = house["storey:Basement"];
  house.grid.lines_x.push(15200);
  for (const room of ["Hobby", "Utility"]) delete below[`room:${room}`].window;
  below["room:Garage"] = { type: "garage", x: [4, 5], y: [0, 3] };
  below["door:Hobby-Garage"] = { between: ["Hobby", "Garage"], width: 800 };
  below["door:outside-Garage"] = { between: ["outside", "Garage"], side: "bottom", width: 2500, at: "center", type: "sectional" };
  const scene = sceneOf(JSON.stringify(plan));
  assert.ok(scene.solids.some((solid) => solid.id.startsWith("ground:over:")));
  const ramp = scene.solids.find((solid) => solid.slope);
  const banks = scene.solids.filter((solid) => solid.id.startsWith("ground:bank:"));
  assert.ok(banks.length > 0);
  // The bank stops at the ramp's wall of the house: none of it lies over the ramp, all the way up.
  const { from, out } = ramp.slope;
  for (let d = 50; d < 14000; d += 250) assert.ok(!banks.some((bank) => within({ x: from.x + out.x * d, y: from.y + out.y * d }, bank.footprint)), `${d}`);
  // On a plot, level with the house's floor, there is no bank.
  plan["plot:Land"] = { points: [[0, 0], [30000, 0], [30000, 40000], [0, 40000]], beyond: "neighbour", "building:House": { plan: "House", at: [4000, 24000] } };
  const { plan: resolved } = resolveAny(JSON.stringify(plan));
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  const land = buildScene(resolved);
  assert.ok(land.solids.some((solid) => solid.id.includes("ground:over:")));
  assert.ok(!land.solids.some((solid) => solid.id.includes("ground:bank:")));
});
