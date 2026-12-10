// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — walking through the 3D model.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { parsePlan, placementOptions } from "@plandl/core/internal";
import { resolvePlan, SLAB_THICKNESS } from "@plandl/core/internal";
import { BODY_RADIUS, buildScene, ENTRANCE_FAR, EYE_ROOM, parseWalking, passable, WalkWorld, YARD_EASE, YARD_MARGIN } from "@plandl/3d";

function sceneOf(source) {
  const parsed = parsePlan(source);
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
}

const centre = (solid) => ({
  x: solid.footprint.reduce((sum, point) => sum + point.x, 0) / solid.footprint.length,
  y: solid.footprint.reduce((sum, point) => sum + point.y, 0) / solid.footprint.length
});

// One 4 x 3m room: a window in its top wall, a 900mm door to the outside in the middle of its bottom wall.
const ROOM = [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm",
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER"
].join("\n") + "\n";

test("you start on the floor of the biggest room, and walls stop you", () => {
  const world = new WalkWorld(sceneOf(ROOM));
  const start = world.start();
  assert.ok(start);
  assert.equal(start.z, 0);
  // Walk right into the right wall: you stop with your body against its inner face (4m less 50mm, half the inner part).
  const right = world.move(start, 5000, 0);
  assert.ok(right.x < 4000 - 50 - BODY_RADIUS + 1 && right.x > 4000 - 50 - BODY_RADIUS - 30, `stopped at ${right.x}`);
  // The window's wall is solid below the sill: no way out through it.
  const up = world.move({ ...start, x: 1600 }, 0, 5000);
  assert.ok(up.y < 3000 - 50 - BODY_RADIUS + 1, `stopped at ${up.y}`);
});

test("you walk out through an open door, stepping down onto the ground", () => {
  const scene = sceneOf(ROOM);
  const world = new WalkWorld(scene);
  const start = world.start();
  const out = world.move({ ...start, x: 2000, y: 1500 }, 0, -3000);
  assert.ok(out.y < -500, `stopped at ${out.y}`);
  assert.equal(out.z, scene.ground);
  assert.equal(scene.ground, -SLAB_THICKNESS);
  // Beside the door the wall is in the way.
  const beside = world.move({ ...start, x: 800, y: 1500 }, 0, -3000);
  assert.ok(beside.y > 0);
});

for (const walking of ["solid", "free"]) test(`up the half-turn stair to the floor above, step by step, walking ${walking}`, () => {
  const scene = sceneOf(readFileSync("examples/two-storey.plandl", "utf8"));
  const world = new WalkWorld(scene);
  world.walking = walking;
  const steps = scene.solids.filter((solid) => solid.kind === "stair").sort((a, b) => a.top - b.top);
  // From the end of the hall, straight through the opening at the foot onto the first step.
  const first = centre(steps[0]);
  let walker = { x: 5000, y: first.y, z: 0, heading: 0, pitch: 0 };
  assert.ok(!world.blocked(walker.x, walker.y, 0));
  walker = world.move(walker, first.x - walker.x, 0);
  assert.equal(walker.z, steps[0].top);
  for (const step of steps.slice(1)) {
    const target = centre(step);
    walker = world.move(walker, target.x - walker.x, target.y - walker.y);
    assert.equal(walker.z, step.top, step.id);
  }
  // On along the last flight, onto the landing upstairs.
  const [a, b] = [centre(steps.at(-2)), centre(steps.at(-1))];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  walker = world.move(walker, ((b.x - a.x) / length) * 800, ((b.y - a.y) / length) * 800);
  assert.equal(walker.z, scene.storeys[1].elevation);
  // Back over the lower flight the stairwell is a drop, not a step: you stop at its edge, still upstairs.
  const back = world.move(walker, (a.x - b.x) / length * 600 + 0, 1050);
  assert.ok(back.z >= steps.at(-1).top, `fell to ${back.z}`);
});

test("you walk round a pool, not into it", () => {
  const scene = sceneOf(readFileSync("examples/sauna-pool-garage.plandl", "utf8"));
  const world = new WalkWorld(scene);
  const water = scene.solids.find((solid) => solid.material === "water");
  const ys = water.footprint.map((point) => point.y);
  const middle = centre(water);
  // From the deck below the pool, straight up toward its middle.
  const deck = { x: middle.x, y: Math.min(...ys) - 800, z: 0, heading: 0, pitch: 0 };
  assert.ok(!world.blocked(deck.x, deck.y, 0));
  const walked = world.move(deck, 0, 2000);
  assert.ok(walked.y <= Math.min(...ys) - BODY_RADIUS + 1, `stopped at ${walked.y}`);
  assert.equal(walked.z, 0);
});

test("you bump into an island's stools, not just the island", () => {
  // The island's front faces +x at x = 50 + 1.2m + 900mm = 2150mm; its stools reach 350mm past it, to 2500mm.
  const scene = sceneOf(ROOM.replace("WINDOW", "ISLAND WALL=Room_LEFT OFFSET=600mm PADDING=1.2m WIDTH=1.8m STOOLS=FRONT\nWINDOW"));
  const world = new WalkWorld(scene);
  const stools = scene.solids.filter((solid) => solid.id.includes(":chair:"));
  assert.equal(stools.length, 3);
  const stool = centre(stools[1]);
  // Walk left toward the middle stool from the right of the room: you stop before it, short of the island.
  const walked = world.move({ x: 3400, y: stool.y, z: 0, heading: 0, pitch: 0 }, -2000, 0);
  assert.ok(walked.x > 2500 && walked.x <= 2500 + BODY_RADIUS + 1, `stopped at ${walked.x}`);
});

async function siteScene(file) {
  const parsed = parsePlan(readFileSync(file, "utf8"));
  const finder = await planFinder(file, parsed.document, { offline: true });
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined));
}

test("on a site you start in the house chosen, on its ground floor or upstairs", async () => {
  const scene = await siteScene("examples/site-three-houses.plandl");
  const world = new WalkWorld(scene);
  const houses = ["CarportHouse", "TwoStorey", "CornerHouse"];
  const starts = houses.map((house) => {
    const start = world.start(0, house);
    assert.ok(start, house);
    assert.equal(start.z, 0, house);
    assert.ok(!world.blocked(start.x, start.y, start.z), house);
    // The spot is on that house's own floor, so it is in that house.
    assert.equal(world.planAt(start.x, start.y), house);
    return start;
  });
  // Without a choice, still the most open spot among them all: one of the three.
  const any = world.start(0);
  assert.ok(starts.some((start) => start.x === any.x && start.y === any.y));
  // Upstairs only the house with a first floor has anywhere to start; the site's shared garden is in no house.
  const upstairs = world.start(1, "TwoStorey");
  assert.ok(upstairs);
  assert.equal(upstairs.z, scene.storeys[1].elevation);
  assert.equal(world.planAt(upstairs.x, upstairs.y), "TwoStorey");
  assert.equal(world.start(1, "CarportHouse"), undefined);
  assert.equal(world.start(0, "NoSuchHouse"), undefined);
  // The site's own terraces, the shared path and the garden, are in no house.
  const shared = scene.solids.filter((solid) => solid.kind === "slab" && !solid.id.includes("/"));
  assert.equal(shared.length, 2);
  for (const terrace of shared) assert.equal(world.planAt(centre(terrace).x, centre(terrace).y), undefined, terrace.id);
});

test("a plan that places none starts as before, whatever house is named", () => {
  const world = new WalkWorld(sceneOf(ROOM));
  assert.equal(world.planAt(2000, 1500), undefined);
  assert.ok(world.start(0));
  assert.equal(world.start(0, "House"), undefined);
});

test("every example has somewhere free to start on each storey", async () => {
  for (const file of readdirSync("examples").filter((name) => name.endsWith(".plandl"))) {
    // A site finds its placed plans in the folder next to it, as plandl check does.
    const parsed = parsePlan(readFileSync(`examples/${file}`, "utf8"));
    const finder = await planFinder(`examples/${file}`, parsed.document, { offline: true });
    const scene = buildScene(resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined));
    const world = new WalkWorld(scene);
    scene.storeys.forEach((storey, index) => {
      const start = world.start(index);
      assert.ok(start, `${file} storey ${index}`);
      assert.equal(start.z, storey.elevation, `${file} storey ${index}`);
      assert.ok(!world.blocked(start.x, start.y, start.z));
    });
  }
});

test("put down on a floor you stand on it; on a wall, outside or off the storey there is nowhere to stand", () => {
  const world = new WalkWorld(sceneOf(ROOM));
  assert.equal(world.standAt(2000, 1500, 0), 0);
  // The right wall, and a storey the plan does not have.
  assert.equal(world.standAt(3990, 1500, 0), undefined);
  assert.equal(world.standAt(2000, 1500, 1), undefined);
  // From the middle of the room the clearest view is out through the open door, down the drawing.
  const heading = world.viewFrom(2000, 1500, 0);
  assert.ok(Math.sin(heading) < -0.9, `looks along ${heading}`);
});

test("a plot's open ground is a floor; past the plot and on the furniture there is none", async () => {
  const scene = await siteScene("examples/three-bedroom-house.plandl");
  const world = new WalkWorld(scene);
  const lawn = scene.solids.find((solid) => solid.id.startsWith("plot:") && solid.material === "lawn");
  assert.ok(lawn);
  const free = lawn.footprint.map((corner) => ({ x: (corner.x + centre(lawn).x) / 2, y: (corner.y + centre(lawn).y) / 2 }))
    .find((point) => !world.blocked(point.x, point.y, 0));
  assert.ok(free);
  assert.equal(world.standAt(free.x, free.y, 0), 0);
  const xs = scene.solids.flatMap((solid) => solid.footprint.map((point) => point.x));
  assert.equal(world.standAt(Math.min(...xs) - 2000, free.y, 0), undefined);
  const parsed = parsePlan(readFileSync("examples/three-bedroom-house.plandl", "utf8"));
  const bed = resolvePlan(parsed.document, parsed.diagnostics).furniture.find((item) => item.type === "BED");
  assert.ok(bed, "a bed");
  assert.equal(world.standAt(centre({ footprint: bed.footprint }).x, centre({ footprint: bed.footprint }).y, 0), undefined);
});

test("upstairs you stand on that storey's floor, at its height, and not on the air beside the house", async () => {
  const scene = await siteScene("examples/two-storey.plandl");
  const world = new WalkWorld(scene);
  const start = world.start(1);
  assert.equal(world.standAt(start.x, start.y, 1), scene.storeys[1].elevation);
  assert.notEqual(world.standAt(start.x, start.y, 0), scene.storeys[1].elevation);
  const xs = scene.solids.flatMap((solid) => solid.footprint.map((point) => point.x));
  assert.equal(world.standAt(Math.max(...xs) + 1000, start.y, 1), undefined);
});

test("on a site the shared garden is a floor too, and in no house", async () => {
  const scene = await siteScene("examples/site-three-houses.plandl");
  const world = new WalkWorld(scene);
  const shared = scene.solids.filter((solid) => solid.kind === "slab" && !solid.id.includes("/"));
  const spot = shared.flatMap((solid) => solid.footprint.map((corner) => ({ x: (corner.x * 3 + centre(solid).x) / 4, y: (corner.y * 3 + centre(solid).y) / 4 })))
    .find((point) => world.standAt(point.x, point.y, 0) !== undefined);
  assert.ok(spot, "somewhere free in the garden or on the path");
  assert.equal(world.planAt(spot.x, spot.y), undefined);
  // The site's own grass between the houses has no slab: it is a floor only where the site's ground is given.
  const xs = scene.solids.filter((solid) => solid.id.includes("/")).flatMap((solid) => solid.footprint.map((point) => point.x));
  const ys = scene.solids.filter((solid) => solid.id.includes("/")).flatMap((solid) => solid.footprint.map((point) => point.y));
  const grass = { x: Math.min(...xs) - 400, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const ground = [{ x: 0, y: 0 }, { x: 1e6, y: 0 }, { x: 1e6, y: 1e6 }, { x: 0, y: 1e6 }];
  assert.equal(world.standAt(grass.x, grass.y, 0), undefined);
  assert.equal(world.standAt(grass.x, grass.y, 0, ground), scene.ground);
  assert.equal(world.standAt(-1000, grass.y, 0, ground), undefined);
  assert.equal(world.standAt(grass.x, grass.y, 1, ground), undefined);
  const inside = world.start(0, "CornerHouse");
  assert.equal(world.standAt(inside.x, inside.y, 0), inside.z);
  assert.equal(world.planAt(inside.x, inside.y), "CornerHouse");
});

// Two rooms side by side, 3m and 3m: an inner wall between them at x = 3m with an open door in its middle, a door out of
// the left one through its left outer wall, a window in the right one's top wall, a sofa against the left one's bottom
// wall (x 450-2450mm, y 50-950mm, 850mm high), and a wardrobe against the right one's right wall (x 5350-5950mm, y
// 550-1750mm, 2100mm high).
const TWO_ROOMS = [
  "VERSION 1.0",
  "GRID LINES_X=[3m,6m] LINES_Y=[3m]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
  "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[Living,Study] WIDTH=800mm AT=CENTER",
  "DOOR WALL=Living_LEFT OFFSET=1000mm WIDTH=900mm",
  "WINDOW WALL=Study_TOP OFFSET=1000mm WIDTH=1200mm",
  "SOFA WALL=Living_BOTTOM OFFSET=0.4m WIDTH=2m",
  "WARDROBE WALL=Study_RIGHT OFFSET=0.5m WIDTH=1.2m DEPTH=600mm"
].join("\n") + "\n";

const at = (x, y) => ({ x, y, z: 0, heading: 0, pitch: 0 });

function walkingWorld(walking, shut) {
  const world = new WalkWorld(sceneOf(TWO_ROOMS), shut);
  world.walking = walking;
  return world;
}

test("Free and Solid are the ways of walking, read whatever their case; anything else is neither", () => {
  assert.equal(parseWalking("free"), "free");
  assert.equal(parseWalking(" Solid "), "solid");
  assert.equal(parseWalking("walls"), undefined);
  assert.equal(parseWalking(null), undefined);
  // Solid until told otherwise, as the world always walked.
  assert.equal(new WalkWorld(sceneOf(TWO_ROOMS)).walking, "solid");
});

test("walking solid an inner wall and a sofa stop you; walking free you pass through them", () => {
  const solid = walkingWorld("solid");
  const free = walkingWorld("free");
  // Right from the living room into the inner wall, above the door between the rooms.
  const wall = solid.move(at(1500, 2400), 3000, 0);
  assert.ok(wall.x <= 2950 - BODY_RADIUS + 1 && wall.x > 2950 - BODY_RADIUS - 30, `stopped at ${wall.x}`);
  assert.deepEqual(free.move(at(1500, 2400), 3000, 0), at(4500, 2400));
  // Down into the sofa: walking solid your feet stop at its front, walking free you go on to the outer wall behind it.
  const sofa = solid.move(at(1500, 2000), 0, -1750);
  assert.ok(sofa.y >= 950 && sofa.y < 1050, `stopped at ${sofa.y}`);
  assert.deepEqual(free.move(at(1500, 2000), 0, -1750), at(1500, 250));
  // Free, no sliding along it either: straight on, at the same height, as if it were not there.
  const diagonal = free.move(at(800, 2400), 1500, -1500);
  assert.deepEqual([Math.round(diagonal.x), Math.round(diagonal.y), diagonal.z], [2300, 900, 0]);
});

test("walking free or solid, the outer walls and windows stop you, and you go out through a door", () => {
  for (const walking of ["solid", "free"]) {
    const world = walkingWorld(walking);
    // Right, into the right outer wall, clear of the wardrobe.
    const right = world.move(at(4500, 2400), 3000, 0);
    assert.ok(right.x <= 5950 - BODY_RADIUS + 1 && right.x > 5950 - BODY_RADIUS - 30, `${walking}: stopped at ${right.x}`);
    // Up into the window: its wall is solid below the sill, the glass above it.
    const up = world.move(at(4650, 2000), 0, 3000);
    assert.ok(up.y <= 2950 - BODY_RADIUS + 1, `${walking}: stopped at ${up.y}`);
    // Left beside the door out, into the left outer wall.
    const beside = world.move(at(1500, 2400), -3000, 0);
    assert.ok(beside.x >= 50 + BODY_RADIUS - 1, `${walking}: stopped at ${beside.x}`);
    // Through the door, down onto the ground outside.
    const out = world.move(at(1500, 1500), -3000, 0);
    assert.ok(out.x < -500, `${walking}: stopped at ${out.x}`);
  }
});

test("walking free a shut door is no more in the way than an open one; walking solid it stops you", () => {
  const scene = sceneOf(TWO_ROOMS);
  const between = scene.solids.find((solid) => solid.kind === "door" && solid.material === "door" && solid.footprint[0].x > 2900);
  const shut = (solid) => solid === between;
  const solid = new WalkWorld(scene, shut);
  assert.ok(solid.move(at(2000, 1500), 2000, 0).x < 3000);
  const free = new WalkWorld(scene, shut);
  free.walking = "free";
  assert.deepEqual(free.move(at(2000, 1500), 2000, 0), at(4000, 1500));
  // A door is still not shut on someone standing in it, whichever way they walk.
  assert.ok(free.inTheWay(between, 3000, 1500, 0));
});

test("what free walking passes through: furniture, inner walls, doors; not outer walls, windows, stairs, railings or a fence", async () => {
  const kinds = (scene, pass) => [...new Set(scene.solids.filter((solid) => passable(solid) === pass).map((solid) => solid.sides === "inner-wall" || solid.sides === "outer-wall" ? `${solid.kind}:${solid.sides}` : solid.kind))].sort();
  const house = sceneOf(readFileSync("examples/two-storey.plandl", "utf8"));
  assert.deepEqual(kinds(house, true), ["curtain", "door", "furniture", "wall:inner-wall"]);
  assert.ok(!kinds(house, true).includes("wall:outer-wall"));
  for (const kind of ["window", "stair", "wall:outer-wall"]) assert.ok(kinds(house, false).includes(kind), kind);
  const garden = await siteScene("examples/sauna-pool-garage.plandl");
  const fence = garden.solids.filter((solid) => solid.id.includes("fence:"));
  assert.ok(fence.length > 0);
  assert.ok(fence.every((solid) => !passable(solid)), "the fence and its posts stop you");
});

test("walking free you cross the pool at the deck's height, and the fence still stops you", () => {
  const scene = sceneOf(readFileSync("examples/sauna-pool-garage.plandl", "utf8"));
  const world = new WalkWorld(scene);
  world.walking = "free";
  const water = scene.solids.find((solid) => solid.material === "water");
  const ys = water.footprint.map((point) => point.y);
  const middle = centre(water);
  const across = world.move(at(middle.x, Math.min(...ys) - 800), 0, Math.max(...ys) - Math.min(...ys) + 1600);
  assert.equal(across.y, Math.max(...ys) + 800);
  assert.equal(across.z, 0);
  // A closed fence's board, from inside the plot towards it, at right angles.
  const board = scene.solids.find((solid) => solid.id.startsWith("fence:") && solid.kind === "railing" && solid.material === "wood");
  assert.ok(board, "a closed fence");
  const xs = board.footprint.map((point) => point.x);
  const bys = board.footprint.map((point) => point.y);
  const along = Math.max(...xs) - Math.min(...xs) > Math.max(...bys) - Math.min(...bys);
  const { x, y } = centre(board);
  const plot = scene.solids.find((solid) => solid.id.startsWith("plot:"));
  const into = along ? Math.sign(centre(plot).y - y) : Math.sign(centre(plot).x - x);
  const start = along ? at(x, y + into * 1000) : at(x + into * 1000, y);
  const walked = world.move({ ...start, z: world.floorAt(start.x, start.y, 0) }, along ? 0 : -into * 2000, along ? -into * 2000 : 0);
  const reached = along ? Math.abs(walked.y - y) : Math.abs(walked.x - x);
  assert.ok(reached >= BODY_RADIUS, `walked through the fence, ${reached}mm from it`);
});

test("a free walk that stops with the eyes in a wall or a wardrobe settles at the nearest clear spot", () => {
  const free = walkingWorld("free");
  // In the middle of the inner wall: out to one side of it, just clear.
  const wall = free.settle(at(3000, 2400));
  assert.ok(Math.abs(wall.x - 3000) >= 50 + EYE_ROOM && Math.abs(wall.x - 3000) <= 50 + EYE_ROOM + 30, `settled at ${wall.x}`);
  assert.equal(wall.y, 2400);
  // Inside the wardrobe, 300mm from its front: out of its front, not through the outer wall behind it.
  const wardrobe = free.settle(at(5650, 1100));
  assert.ok(wardrobe.x <= 5350 - EYE_ROOM && wardrobe.x > 5350 - EYE_ROOM - 30, `settled at ${wardrobe.x}`);
  // Over the sofa the eyes are clear of it: you stay.
  assert.deepEqual(free.settle(at(1500, 500)), at(1500, 500));
  // Clear of everything, you stay whichever way you walk.
  assert.deepEqual(free.settle(at(1500, 1500)), at(1500, 1500));
  assert.deepEqual(walkingWorld("solid").settle(at(1500, 1500)), at(1500, 1500));
});

test("turned to solid inside a wall, you are not stuck: you walk or settle out of it", () => {
  const world = walkingWorld("solid");
  assert.ok(world.blocked(3000, 2400, 0));
  assert.deepEqual(world.move(at(3000, 2400), 1000, 0), at(4000, 2400));
  assert.ok(!world.blocked(world.settle(at(3000, 2400)).x, 2400, 0));
  // Out of it, it stops you again.
  assert.ok(world.move(at(3500, 2400), -1000, 0).x >= 3050 + BODY_RADIUS - 1);
});

test("walking free changes only walking: you are still not put down on furniture or in a wall", () => {
  const world = walkingWorld("free");
  assert.equal(world.standAt(1500, 500), undefined, "on the sofa");
  assert.equal(world.standAt(3000, 2400), undefined, "in the inner wall");
  assert.equal(world.standAt(1500, 1500), 0);
  // Where to start is the same either way.
  assert.deepEqual(world.start(), walkingWorld("solid").start());
});

for (const walking of ["solid", "free"]) test(`put down on a stair you stand on its step, facing up the stair, from either storey's drawing, walking ${walking}`, () => {
  for (const file of ["examples/two-storey.plandl", "examples/stair-shapes.plandl"]) {
    const scene = sceneOf(readFileSync(file, "utf8"));
    const world = new WalkWorld(scene);
    world.walking = walking;
    const steps = scene.solids.filter((solid) => solid.kind === "stair");
    assert.ok(steps.length > 10, file);
    for (const step of steps) {
      const { x, y } = centre(step);
      // On the storey it goes up from, and in the stairwell of the storey it comes up to.
      assert.equal(world.standAt(x, y, step.storey), step.top, `${file} ${step.id}`);
      assert.equal(world.standAt(x, y, step.storey + 1), step.top, `${file} ${step.id} from above`);
      // Facing the next step up; the top step, on along the way the last one came.
      const number = Number(step.id.split(":").at(-1));
      const next = steps.find((solid) => solid.id === step.id.replace(/\d+$/, String(number + 1)));
      const previous = steps.find((solid) => solid.id === step.id.replace(/\d+$/, String(number - 1)));
      const [from, to] = next ? [{ x, y }, centre(next)] : [centre(previous), { x, y }];
      const heading = world.viewFrom(x, y, step.top);
      assert.ok(Math.abs(Math.atan2(Math.sin(heading - Math.atan2(to.y - from.y, to.x - from.x)), Math.cos(heading - Math.atan2(to.y - from.y, to.x - from.x)))) < 1e-9, `${file} ${step.id} faces ${heading}`);
    }
  }
});

test("round a house with no plot the ground is a floor, out to the yard's edge, and on a storey above it is not", () => {
  const scene = sceneOf(ROOM);
  const world = new WalkWorld(scene);
  // The model reaches 4m x 3m and its outer walls and eaves a little past that; the yard YARD_MARGIN further.
  assert.deepEqual(world.yard, {
    minX: scene.bounds.min.x - YARD_MARGIN, maxX: scene.bounds.max.x + YARD_MARGIN, minY: scene.bounds.min.y - YARD_MARGIN, maxY: scene.bounds.max.y + YARD_MARGIN
  });
  assert.equal(world.standAt(6000, 1500, 0), scene.ground);
  assert.equal(world.standAt(2000, -4000, 0), scene.ground);
  assert.equal(world.standAt(world.yard.maxX - 100, 1500, 0), scene.ground);
  assert.equal(world.standAt(world.yard.maxX + 100, 1500, 0), undefined);
  assert.equal(world.standAt(6000, 1500, 1), undefined);
  // In the wall, still nowhere.
  assert.equal(world.standAt(3990, 1500, 0), undefined);
});

for (const walking of ["solid", "free"]) test(`walking ${walking}, out of the door you walk on the grass and stop at the yard's edge, slowing as you near it`, () => {
  const scene = sceneOf(ROOM);
  const world = new WalkWorld(scene);
  world.walking = walking;
  const out = world.move({ x: 2000, y: 1500, z: 0, heading: 0, pitch: 0 }, 0, -6000);
  assert.ok(out.y < -3000, `stopped at ${out.y}`);
  assert.equal(out.z, scene.ground);
  // On and on: you end at the edge, never past it, however far you walk.
  let walker = out;
  for (let k = 0; k < 400 && walker.y > world.yard.minY + 1; k += 1) walker = world.move(walker, 0, -1000);
  assert.ok(walker.y >= world.yard.minY && walker.y < world.yard.minY + 30, `ended at ${walker.y}`);
  assert.equal(world.move(walker, 0, -1000).y, walker.y);
  // Along the edge you walk at the usual pace; towards it, slower the nearer it is; away from it, at the usual pace.
  const near = { ...out, y: world.yard.minY + YARD_EASE / 4 };
  assert.equal(world.move(near, 400, 0).x - near.x, 400);
  const towards = near.y - world.move(near, 0, -400).y;
  assert.ok(towards > 0 && towards < 200, `moved ${towards}`);
  assert.equal(world.move(near, 0, 400).y - near.y, 400);
  // Back in through the door.
  const back = world.move({ ...out, x: 2000 }, 0, 1500 - out.y);
  assert.equal(back.z, 0);
  assert.ok(back.y > 1000, `stopped at ${back.y}`);
});

test("outside, at the front door: on the ground a few metres in front of the way in, facing it", () => {
  const scene = sceneOf(ROOM);
  assert.deepEqual(scene.entrances.map((entrance) => ({ id: entrance.id, x: entrance.x, y: entrance.y, out: entrance.out })), [{ id: "door@5", x: 2000, y: 0, out: { x: 0, y: -1 } }]);
  const world = new WalkWorld(scene);
  const spot = world.entrance();
  assert.ok(spot);
  assert.deepEqual({ x: spot.x, y: spot.y, z: spot.z }, { x: 2000, y: -ENTRANCE_FAR, z: scene.ground });
  assert.ok(Math.abs(spot.heading - Math.PI / 2) < 1e-9, `faces ${spot.heading}`);
  assert.ok(world.outdoors(spot.x, spot.y, spot.z));
  assert.equal(spot.house, undefined);
  // Straight ahead, in through the door.
  const inside = world.move(spot, 0, 1500 - spot.y);
  assert.equal(inside.z, 0);
  assert.ok(!world.outdoors(inside.x, inside.y, inside.z));
});

test("the way in a walkway and a gate lead to comes first, and you start on the plot's land in front of it", async () => {
  const scene = await siteScene("examples/three-bedroom-house.plandl");
  const world = new WalkWorld(scene);
  const [first, ...rest] = scene.entrances;
  assert.equal(first.id, "door@42", "the entrance hall's door to the path and the gate");
  assert.ok(rest.every((entrance) => entrance.rank < first.rank));
  const spot = world.entrance();
  // On the path, inside the fence, facing the door.
  assert.equal(spot.z, 0);
  assert.equal(spot.x, first.x);
  assert.ok(spot.y > 0 && spot.y < first.y - 1000, `at ${spot.y}`);
  assert.ok(Math.abs(spot.heading - Math.PI / 2) < 1e-9);
  const lawn = scene.solids.filter((solid) => solid.id.startsWith("plot:"));
  assert.ok(lawn.some((solid) => solid.material === "terrace" && spot.y > Math.min(...solid.footprint.map((point) => point.y))));
});

test("a door onto a porch is the way in: you start in front of the porch, facing the door", async () => {
  const scene = await siteScene("examples/two-storey.plandl");
  const world = new WalkWorld(scene);
  const door = scene.entrances[0];
  assert.deepEqual(door.out, { x: 0, y: -1 });
  const spot = world.entrance();
  assert.equal(spot.z, scene.ground);
  assert.equal(spot.x, door.x);
  assert.ok(door.y - spot.y >= 3000 && door.y - spot.y <= ENTRANCE_FAR, `${door.y - spot.y} in front`);
  // Up onto the porch and in.
  const inside = world.move(spot, 0, door.y + 1000 - spot.y);
  assert.equal(inside.z, 0);
  assert.ok(!world.outdoors(inside.x, inside.y, inside.z));
});

test("on a site you start outside the house chosen, on the site's ground, facing its door", async () => {
  const scene = await siteScene("examples/site-three-houses.plandl");
  const world = new WalkWorld(scene);
  for (const house of ["CarportHouse", "TwoStorey", "CornerHouse"]) {
    const spot = world.entrance(house);
    assert.ok(spot, house);
    const door = scene.entrances.find((entrance) => entrance.id.startsWith(`${house}/`));
    assert.ok(door, house);
    assert.ok(Math.hypot(spot.x - door.x, spot.y - door.y) <= ENTRANCE_FAR + 1, house);
    assert.ok(Math.abs(Math.atan2(door.y - spot.y, door.x - spot.x) - spot.heading) < 1e-9, house);
    assert.equal(world.planAt(spot.x, spot.y), undefined, house);
    assert.ok(spot.x >= scene.bounds.min.x && spot.x <= scene.bounds.max.x && spot.y >= scene.bounds.min.y && spot.y <= scene.bounds.max.y, house);
    // From there you walk in, into that house.
    const inside = world.move(spot, door.x - spot.x - door.out.x * 1000, door.y - spot.y - door.out.y * 1000);
    assert.equal(world.planAt(inside.x, inside.y), house);
  }
  // Without a house: the most fitting way into any of them, and which house it is.
  const any = world.entrance();
  assert.ok(["CarportHouse", "TwoStorey", "CornerHouse"].includes(any.house));
  assert.equal(world.entrance("NoSuchHouse"), undefined);
});

test("a plan with no way in starts in front of its bottom side, facing it", async () => {
  const scene = await siteScene("examples/terrace.plandl");
  assert.deepEqual(scene.entrances, []);
  const world = new WalkWorld(scene);
  const spot = world.entrance();
  assert.ok(spot);
  assert.equal(spot.z, scene.ground);
  assert.ok(Math.abs(spot.heading - Math.PI / 2) < 1e-9);
  const ys = scene.solids.filter((solid) => solid.storey === 0).flatMap((solid) => solid.footprint.map((point) => point.y));
  assert.ok(spot.y < Math.min(...ys) - 1000);
});
