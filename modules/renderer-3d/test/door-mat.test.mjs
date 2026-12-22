// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): the doormat on the floor inside the front door.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { resolveAny } from "../../core/test/plans.mjs";

const load = (rooms, storey) => {
  const plan = { grid: { lines_x: [4000, 8000], lines_y: [3000, 6000] } };
  const parsed = parsePlan(JSON.stringify({ version: "1.0", "plan:Home": storey ? { ...plan, "storey:Ground": rooms, "storey:Upper": { "room:Loft": { x: [0, 2], y: [0, 2] } } } : { ...plan, ...rooms } }));
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  return buildScene(resolved);
};
const mats = (scene) => scene.solids.filter((solid) => solid.kind === "mat");
const box = ({ footprint }) => {
  const xs = footprint.map((point) => point.x);
  const ys = footprint.map((point) => point.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1, `${what}: ${actual}, not ${expected}`);
const HALL = { type: "circulation", x: [0, 1], y: [0, 2] };
const LIVING = { x: [1, 2], y: [0, 2] };

test("a mat lies on the floor inside the front door, in the middle of the doorway, narrower than it", () => {
  for (const [wall, door] of [["bottom", {}], ["left", {}], ["top", { opening: "outward" }]]) {
    const scene = load({ "room:Hall": { ...HALL, "door:1": { wall, offset: 1500, width: 1000, ...door } }, "room:Living": LIVING });
    const [mat, ...more] = mats(scene);
    assert.ok(mat, `a mat inside the ${wall} wall`);
    assert.deepEqual(more, [], "only one");
    const { minX, maxX, minY, maxY } = box(mat);
    const [entrance] = scene.entrances;
    const across = wall === "left" ? "y" : "x";
    const [low, high] = across === "x" ? [minX, maxX] : [minY, maxY];
    near((low + high) / 2, entrance[across], "in the middle of the doorway");
    near(high - low, 850, "narrower than the doorway");
    // Indoors, 60mm in from the wall, whichever way the door opens.
    const walls = scene.solids.filter((solid) => solid.kind === "wall").map(box);
    for (const side of walls) assert.ok(maxX <= side.minX || minX >= side.maxX || maxY <= side.minY || minY >= side.maxY, "clear of the walls");
    const middle = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    assert.ok((middle.x - entrance.x) * entrance.out.x + (middle.y - entrance.y) * entrance.out.y < 0, "on the house's side");
    assert.ok(minX > 0 && minY > 0 && maxX < 4000 && maxY < 6000, "in the hall");
    assert.equal(mat.bottom, 0);
    assert.ok(mat.top > 0 && mat.top <= 15, "flat");
    assert.deepEqual(mat.parts.map((part) => part.material), ["dark", "coir"]);
  }
});

test("only the front door has one: not the back door, a door between rooms or a garage door", () => {
  const scene = load({
    "room:Hall": { ...HALL, "door:1": { wall: "bottom", offset: 1500, width: 1000 } },
    "room:Living": { ...LIVING, "door:1": { wall: "top", offset: 1500, width: 1000 } },
    "door:1": { between: ["Hall", "Living"], width: 900 }
  }, true);
  assert.equal(mats(scene).length, 1);
  assert.equal(mats(scene)[0].id, `mat@${scene.entrances[0].id.replace("door@", "")}`);
  assert.equal(mats(scene)[0].storey, 0);
  assert.deepEqual(mats(load({ "room:Garage": { type: "garage", x: [0, 2], y: [0, 2], "door:1": { wall: "bottom", offset: 1500, width: 2500, type: "sectional" } } })), []);
});

test("it needs clear floor: a shallower mat where a piece stands close, and none where there is no room", () => {
  const withBench = (padding) => load({ "room:Hall": { ...HALL, "door:1": { wall: "bottom", offset: 1500, width: 1000 }, cabinet: { wall: "bottom", offset: 1500, padding, width: 1000, depth: 400 } }, "room:Living": LIVING });
  const depth = (scene) => { const { minY, maxY } = box(mats(scene)[0]); return maxY - minY; };
  near(depth(withBench(1200)), 450, "at its full depth");
  near(depth(withBench(450)), 350, "shallower");
  assert.deepEqual(mats(withBench(200)), []);
});

test("walking goes over it as over the bare floor", () => {
  const scene = load({ "room:Hall": { ...HALL, "door:1": { wall: "bottom", offset: 1500, width: 1000 } }, "room:Living": LIVING });
  const { minX, maxX, minY, maxY } = box(mats(scene)[0]);
  const world = new WalkWorld(scene);
  assert.equal(world.floorAt((minX + maxX) / 2, (minY + maxY) / 2, 0), 0);
  assert.ok(world.clear((minX + maxX) / 2, (minY + maxY) / 2, 0));
});

test("each house on a plot has its own, moved to where the house stands", () => {
  const { plan } = resolveAny(readFileSync("examples/house-and-shed.plandl.json", "utf8"));
  const scene = buildScene(plan);
  const found = mats(scene);
  assert.deepEqual(found.map((mat) => mat.id.split("/")[0]).sort(), ["House", "Studio"]);
  for (const mat of found) {
    const entrance = scene.entrances.find((candidate) => candidate.id === mat.id.replace("mat@", "door@"));
    const { minX, maxX, minY, maxY } = box(mat);
    assert.ok(Math.hypot((minX + maxX) / 2 - entrance.x, (minY + maxY) / 2 - entrance.y) < 800, "just inside its own door");
    for (const part of mat.parts) assert.ok(box(part).minX >= minX - 1 && box(part).maxX <= maxX + 1, "its parts moved with it");
  }
});
