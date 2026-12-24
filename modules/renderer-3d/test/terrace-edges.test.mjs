// node --test modules/renderer-3d/test/terrace-edges.test.mjs (after npm run build) — outside steps and railings in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { passable } from "../dist/walk.js";

const rooms = (terrace, door) => ({
  grid: { lines_x: [6000], lines_y: [2500, 7000] },
  "room:Hall": { x: [0, 1], y: [1, 2] },
  "terrace:Deck": { x: [0, 1], y: [0, 1], ...terrace },
  "door:Hall-Deck": { between: ["Hall", "Deck"], width: 1000, at: "center" },
  "door:outside-Hall": { between: ["outside", "Hall"], side: "top", width: 900, ...door }
});
const sceneOf = (plan) => {
  const resolved = resolveSource(JSON.stringify({ version: "1.0", ...plan })).plan;
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  return buildScene(resolved);
};
const house = (terrace, door) => sceneOf({ "plan:House": rooms(terrace, door) });
const steps = (scene) => scene.solids.filter(({ id }) => /(^|\/)steps@/.test(id));
const railings = (scene) => scene.solids.filter(({ id }) => /(^|\/)railing[@:]/.test(id));
/** The heights walked at, going up from in front of the deck to the middle of the hall. */
const walkIn = (scene, x, from, to, z) => {
  const world = new WalkWorld(scene);
  world.walking = "solid";
  let walker = { x, y: from, z, heading: 0, pitch: 0 };
  const heights = [z];
  for (let y = from; y < to; y += 100) {
    walker = { ...walker, ...world.move(walker, 0, 100) };
    if (walker.z !== heights.at(-1)) heights.push(walker.z);
  }
  return { heights: heights.map(Math.round), y: walker.y };
};

test("steps rise in equal steps from the ground to the floor, and are walked up", () => {
  const scene = house({ steps: { wall: "bottom" } });
  assert.deepEqual(steps(scene).map(({ bottom, top }) => [bottom, Math.round(top)]), [[-250, -83], [-250, -167]]);
  assert.deepEqual(walkIn(scene, 3000, -2500, 4000, -250), { heights: [-250, -167, -83, 0], y: 4000 });
  const five = steps(house({ steps: { wall: "bottom", treads: 4 } })).map(({ top }) => Math.round(top));
  assert.deepEqual(five, [-50, -100, -150, -200]);
});

test("a door that opens outward has a landing level with the floor", () => {
  const landing = steps(house({}, { opening: "outward", steps: 2 })).find(({ id }) => id.endsWith(":landing"));
  assert.equal(landing.top, 0);
});

test("a railing stands on the floor, in its material, and stops whoever walks into it", () => {
  const scene = house({ "railing:1": { wall: "left", type: "slats" }, "railing:2": { wall: "bottom", type: "solid" }, "railing:3": { wall: "right", type: "glass" } });
  assert.deepEqual(railings(scene).map(({ material, bottom, top }) => [material, bottom, top]).sort(), [["glass", 0, 1000], ["outer-wall", 0, 1000], ["wood", 0, 1800]]);
  assert.ok(walkIn(scene, 3000, 1000, 4000, 0).y > 3900);
  const world = new WalkWorld(scene);
  for (const walking of ["solid", "free"]) {
    world.walking = walking;
    assert.ok(world.move({ x: 3000, y: 1000, z: 0, heading: 0, pitch: 0 }, 0, -3000).y > -350, walking);
  }
});

test("a balcony keeps its guard where no railing is written", () => {
  const plan = (balcony) => sceneOf({ "plan:House": {
    grid: { lines_x: [4000, 6400], lines_y: [1500, 6000] },
    "storey:Ground": { height: 3000, "room:Hall": { x: [0, 1], y: [1, 2], "door:1": { wall: "left", offset: 1000, width: 900 } }, "stair:Stair": { x: [1, 2], y: [1, 2], up: "top", shape: "u", turn: "left" }, "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, at: "start" } },
    "storey:Upper": { height: 3000, "room:Landing": { x: [0, 1], y: [1, 2] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 900, at: "start" }, "terrace:Balcony": { x: [0, 1], y: [0, 1], ...balcony }, "door:Landing-Balcony": { between: ["Landing", "Balcony"], width: 900 } }
  } });
  const kinds = (scene) => railings(scene).map(({ material, bottom, top }) => `${material} ${bottom} ${top}`).sort();
  assert.deepEqual(kinds(plan({})), ["railing 3000 4000", "railing 3000 4000", "railing 3000 4000"]);
  assert.deepEqual(kinds(plan({ railing: { type: "glass" } })), ["glass 3000 4000", "glass 3000 4000", "glass 3000 4000"]);
  assert.deepEqual(kinds(plan({ railing: { wall: "left", type: "slats" } })), ["railing 3000 4000", "railing 3000 4000", "wood 3000 4800"]);
  // Half of a side: the guard goes on from where the railing ends.
  const half = railings(plan({ railing: { wall: "bottom", offset: 0, width: 2000, type: "solid" } }));
  const [guard, wall] = ["railing", "outer-wall"].map((material) => half.filter((solid) => solid.material === material && solid.footprint.every(({ y }) => y < 0)).map(({ footprint }) => [Math.min(...footprint.map(({ x }) => x)), Math.max(...footprint.map(({ x }) => x))]));
  assert.equal(wall.length, 1);
  assert.ok(guard.some(([low, high]) => Math.abs(low - wall[0][1]) < 1 && high > 4000), JSON.stringify([guard, wall]));
});

test("on a plot a house with outside steps stands 250mm above the lawn, and the others level with it", () => {
  const lot = (terrace) => sceneOf({
    "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], "building:House": { plan: "House", at: [6000, 6000] } },
    "plan:House": rooms(terrace)
  });
  const floor = (scene) => Math.max(...scene.solids.filter(({ id, material }) => id.startsWith("House/slab:") && material === "floor").map(({ top }) => top).filter((top) => top < 1000));
  assert.equal(floor(lot({})), 0);
  const raised = lot({ steps: { wall: "bottom" } });
  assert.equal(floor(raised), 250);
  assert.deepEqual(steps(raised).map(({ bottom, top }) => [bottom, Math.round(top)]), [[0, 167], [0, 83]]);
  // The house's outer ground starts 350mm before its grid: its door is at x 6350 + 3000.
  assert.deepEqual(walkIn(raised, 9350, 3000, 10500, 0).heights, [0, 83, 167, 250]);
  // Every height went up with it.
  assert.equal(raised.entrances.find(({ id }) => id.startsWith("House/")).z, 250);
  const lamp = (scene) => scene.lamps.find(({ room }) => room === "House/Hall").z;
  assert.equal(lamp(raised) - lamp(lot({})), 250);
});

const outside = (scene) => scene.solids.filter(({ id }) => /(^|\/)partition@/.test(id));
const heights = (solids) => solids.map(({ material, bottom, top }) => `${material} ${Math.round(bottom)} ${Math.round(top)}`);

test("a wall on a terrace is finished as the outer walls are: 2m high in the open, up to the roof or the storey over it", () => {
  const side = { wall: "left", offset: 0, width: 2500 };
  assert.deepEqual(heights(outside(house({ partition: side }))), ["outer-wall 0 2000"]);
  assert.deepEqual(heights(outside(house({ partition: { ...side, height: 1200 } }))), ["outer-wall 0 1200"]);
  assert.deepEqual(heights(outside(house({ partition: { ...side, type: "glass" } }))), ["glass 0 2000"]);
  const roofed = outside(sceneOf({ "plan:House": { ...rooms({ partition: side }), "roof:Deck": { over: "Deck" } } }));
  const [wall, head] = roofed;
  assert.equal(roofed.length, 2);
  assert.ok(wall.top >= 2100 && wall.top <= 2400, String(wall.top));
  assert.equal(head.bottom, wall.top);
  assert.ok(head.top > wall.top && head.surfaces.length > 0);
  const { "terrace:Deck": deck, ...rest } = rooms({ partition: side });
  const { grid, ...ground } = { ...rest, "terrace:Deck": deck };
  const under = outside(sceneOf({ "plan:House": { grid, "storey:G": { height: 3000, ...ground }, "storey:U": { "room:Up": { x: [0, 1], y: [0, 2] } } } }));
  assert.equal(under.length, 1);
  assert.ok(under[0].top > 2600);
});

test("a wall takes the place of a balcony's guard, and stops whoever walks, freely too", () => {
  const balcony = (terrace) => {
    const { grid, ...upstairs } = rooms(terrace);
    delete upstairs["door:outside-Hall"];
    return sceneOf({ "plan:House": { grid, "storey:G": { height: 3000, "room:Low": { x: [0, 1], y: [1, 2] } }, "storey:U": upstairs } });
  };
  assert.equal(railings(balcony({})).length, 3);
  const walled = balcony({ partition: { wall: "left", offset: 0, width: 2500 } });
  assert.equal(railings(walled).length, 2);
  assert.deepEqual(heights(outside(walled)), ["outer-wall 3000 5000"]);
  assert.equal(passable(outside(walled)[0]), false);
});
