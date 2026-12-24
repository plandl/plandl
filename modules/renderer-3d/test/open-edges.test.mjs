// node --test modules/renderer-3d/test/open-edges.test.mjs (after npm run build) — openings onto stairs and voids in 3D.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { OPENING_HEAD, RAILING_HEIGHT, resolveSource, SLAB_THICKNESS } from "@plandl/core/internal";
import { BODY_RADIUS, buildScene, WalkWorld } from "@plandl/3d";

const text = readFileSync(new URL("../../../examples/storeys.plandl.json", import.meta.url), "utf8");
const key = Object.keys(JSON.parse(text)).find((name) => name.startsWith("plan:"));
const load = (upper = {}, ground = {}) => {
  const patched = JSON.stringify(JSON.parse(text), (name, value) => name === "storey:Upper" ? { ...value, ...upper } : name === "storey:Ground" ? { ...value, ...ground } : value);
  const { plan } = resolveSource(patched);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, scene: buildScene(plan) };
};
const { plan, scene } = load();
const opening = (plan, a, b) => plan.openings.find((one) => one.between?.[0] === a && one.between[1] === b);
const middle = ({ start, end }) => ({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
const box = ({ footprint }) => ({ minX: Math.min(...footprint.map(({ x }) => x)), maxX: Math.max(...footprint.map(({ x }) => x)), minY: Math.min(...footprint.map(({ y }) => y)), maxY: Math.max(...footprint.map(({ y }) => y)) });
const over = (scene, storey, { x, y }, kind) => scene.solids.filter((solid) => {
  const { minX, maxX, minY, maxY } = box(solid);
  return solid.kind === kind && solid.storey === storey && x > minX && x < maxX && y > minY && y < maxY;
});

test("no wall stands over an opening onto a stair or a void, on either storey", () => {
  assert.ok(key);
  assert.deepEqual(over(scene, 0, middle(opening(plan, "Hall", "Stair")), "wall"), []);
  assert.deepEqual(over(scene, 1, middle(opening(plan, "Landing", "Stair")), "wall"), []);
  assert.deepEqual(over(scene, 1, middle(opening(plan, "Landing", "Void")), "wall"), []);
  // What shows over it instead is the ceiling, on the edge of the floor above as well.
  const onto = middle(opening(plan, "Hall", "Stair"));
  const above = scene.solids.filter((solid) => { const { minX, maxX, minY, maxY } = box(solid); return solid.id.startsWith("slab:1:") && onto.x + 20 > minX && onto.x + 20 < maxX && onto.y > minY && onto.y < maxY; });
  assert.ok(above.length > 0);
  for (const slab of above) assert.equal(slab.under, "ceiling", slab.id);
  const [head] = over(scene, 0, middle(opening(plan, "Living", "Kitchen")), "wall");
  assert.deepEqual([head.bottom, head.top], [OPENING_HEAD, 3000 - SLAB_THICKNESS]);
});

test("a railing 1m high stands across the opening onto the void, and none at the head of the stair", () => {
  const [railing, ...more] = over(scene, 1, middle(opening(plan, "Landing", "Void")), "railing");
  assert.equal(more.length, 0);
  assert.deepEqual([railing.bottom, railing.top, railing.material], [3000, 3000 + RAILING_HEIGHT, "railing"]);
  const { minX, maxX, minY, maxY } = box(railing);
  assert.deepEqual([Math.round(maxX - minX), Math.round(maxY - minY)].sort((a, b) => a - b), [40, 1000]);
  assert.equal(scene.solids.filter(({ id }) => id.startsWith("opening")).length, 1);
});

test("the railing stops you, walking free or solid, and the head of the stair lets you off and on", () => {
  const { minX, maxX } = plan.rooms.find(({ name }) => name === "Landing").bounds;
  const from = { x: (minX + maxX) / 2 };
  const onto = middle(opening(plan, "Landing", "Void"));
  const down = middle(opening(plan, "Landing", "Stair"));
  for (const walking of ["free", "solid"]) {
    const world = new WalkWorld(scene);
    world.walking = walking;
    assert.equal(world.clear(onto.x, onto.y, 3000), false, walking);
    assert.equal(world.clear(down.x, down.y, 3000), true, walking);
    // Off the landing's middle: as far as the railing, or down the first steps.
    const start = (y) => ({ x: from.x, y, z: 3000, heading: 0, pitch: 0 });
    const stopped = world.move(start(onto.y), onto.x - 1000 - from.x, 0);
    assert.ok(stopped.z === 3000 && stopped.x > onto.x + BODY_RADIUS, `${walking}: ${stopped.x}`);
    assert.ok(world.move(start(down.y), down.x + 1000 - from.x, 0).z < 3000, walking);
  }
});

test("a long opening beside the flight has a railing all along it upstairs, and on the storey below one on the steps, not in the wall", () => {
  const { plan, scene } = load({ "opening:Study-Stair": { between: ["Study", "Stair"], width: 3000 } }, { "opening:Front-Stair": { between: ["Front", "Stair"], width: 2000 } });
  const [railing] = over(scene, 1, middle(opening(plan, "Study", "Stair")), "railing");
  assert.equal(Math.round(box(railing).maxX - box(railing).minX), 3000);
  assert.deepEqual(over(scene, 0, middle(opening(plan, "Front", "Stair")), "railing"), []);
  assert.deepEqual(over(scene, 0, middle(opening(plan, "Front", "Stair")), "wall"), []);
  assert.ok(scene.solids.some(({ id, storey }) => storey === 0 && id.startsWith("stair:Stair:railing~")));
});
