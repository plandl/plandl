// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — potted plants, planters and the flowers on a table in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { furnitureHeight, parsePlan, POTTED_PLANT_TYPES, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";

const load = (pieces, height = 3000) => {
  const parsed = parsePlan(JSON.stringify({
    version: "1.0",
    "plan:Home": {
      grid: { lines_x: [8000], lines_y: [6000] },
      "storey:Ground": { height, "room:Living": { x: [0, 1], y: [0, 1], ...pieces, "door:1": { wall: "bottom", offset: 200, width: 900 } } }
    }
  }));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, scene: buildScene(plan) };
};
const solidOf = ({ plan, scene }, type) => {
  const item = plan.furniture.find((piece) => piece.type === type);
  return { item, solid: scene.solids.find((solid) => solid.id === `furniture@${item.location.line}`) };
};
const INDOOR = new Set(["potted", "potted-light", "pot", "compost", "flower", "flower-eye", "flower-light"]);
/** Every corner of a part's footprint. */
const corners = (part) => part.footprint ?? [];

for (const type of POTTED_PLANT_TYPES) {
  test(`a potted plant of type ${type.toLowerCase()} stands within its width and height, in a pot, and changes with no season`, () => {
    const built = load({ plant: { wall: "top", offset: 2000, padding: 500, width: 700, type: type.toLowerCase() } });
    const { item, solid } = solidOf(built, "PLANT");
    assert.equal(solid.top - solid.bottom, furnitureHeight(item));
    assert.ok(solid.parts.some((part) => part.material === "pot"));
    assert.ok(solid.parts.some((part) => part.material.startsWith("potted")));
    assert.equal(solid.parts.some((part) => part.material.startsWith("flower")), type === "FLOWERING");
    const middle = { x: 50 + 2000 + 350, y: 5950 - 500 - 350 };
    for (const part of solid.parts) {
      // None of the garden's materials, which turn, fall and carry snow, and no seed to turn by.
      assert.ok(INDOOR.has(part.material) || part.material === "bark" || part.material === "timber", part.material);
      assert.equal(part.plant, undefined);
      assert.ok(part.top <= solid.top + 1 && part.bottom >= solid.bottom - 1, `${part.material} ${part.bottom}-${part.top}`);
      for (const { x, y } of corners(part)) assert.ok(Math.hypot(x - middle.x, y - middle.y) <= 350 * 1.06, `${part.material} reaches ${Math.hypot(x - middle.x, y - middle.y)}`);
    }
  });
}

test("under a low ceiling a tall plant stops short of it", () => {
  const { solid } = solidOf(load({ plant: { wall: "top", offset: 2000, padding: 500, width: 1200, type: "palm" } }, 2300), "PLANT");
  assert.ok(solid.top <= 2300 - 100, String(solid.top));
  assert.ok(solid.top > 1700);
});

test("a planter is a box with its plants in it", () => {
  const { item, solid } = solidOf(load({ planter: { wall: "top", offset: 2000, width: 1200 } }), "PLANTER");
  assert.equal(solid.top, furnitureHeight(item));
  const box = solid.parts.filter((part) => part.material === "pot");
  assert.equal(Math.max(...box.map((part) => part.top)), 450);
  assert.ok(solid.parts.some((part) => part.material === "potted"));
});

test("flowers stand on the middle of a table's top, whatever its shape and height, and add nothing else", () => {
  for (const extra of [{}, { shape: "round", width: 1000 }, { shape: "oval" }, { type: "coffee" }, { rotate: 30 }]) {
    const table = { wall: "top", offset: 2500, padding: 1500, width: 1700, chairs: [], ...extra };
    const plain = solidOf(load({ table }), "TABLE");
    const { item, solid } = solidOf(load({ table: { ...table, flowers: true } }), "TABLE");
    const all = [...load({ table: { ...table, flowers: true } }).scene.solids.flatMap((each) => each.parts ?? [])];
    const vase = all.filter((part) => INDOOR.has(part.material));
    assert.ok(vase.some((part) => part.material === "pot") && vase.some((part) => part.material === "flower"));
    const top = furnitureHeight(item);
    for (const part of vase) assert.ok(part.bottom >= top - 1 && part.top <= top + 320, `${part.material} ${part.bottom}-${part.top}`);
    const points = vase.flatMap(corners);
    const middle = { x: item.footprint.reduce((sum, { x }) => sum + x, 0) / item.footprint.length, y: item.footprint.reduce((sum, { y }) => sum + y, 0) / item.footprint.length };
    for (const { x, y } of points) assert.ok(Math.hypot(x - middle.x, y - middle.y) <= 170, JSON.stringify(extra));
    assert.ok(!(plain.solid.parts ?? []).some((part) => INDOOR.has(part.material)));
  }
});
