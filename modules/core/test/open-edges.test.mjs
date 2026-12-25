// node --test modules/core/test/open-edges.test.mjs (after npm run build) — doorless openings onto stairs and voids.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openingRailings, opensToCeiling, railingOutlines, resolveSource } from "@plandl/core/internal";

// A room L left of the middle cell and T above it, on both storeys; the cell is a stair, or a room under a void.
// Every wall of the cell inside the house is 4m, 3.9m clear, and its openings are 3.8m wide: 50mm from each corner.
const plan = ({ stair, upper = {}, lower = {} }) => {
  const rooms = (a, b) => ({ [`room:${a}`]: { type: "living", x: [0, 1], y: [0, 2] }, [`room:${b}`]: { type: "living", x: [1, 2], y: [1, 2] } });
  const { plan } = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [4000, 8000], lines_y: [4000, 8000] },
      "storey:Ground": { level: 0, height: 3000, ...rooms("GL", "GT"), ...(stair ? { "stair:S": { x: [1, 2], y: [0, 1], ...stair } } : { "room:Hall": { type: "living", x: [1, 2], y: [0, 1] } }), "door:outside-GL": { between: ["outside", "GL"], width: 900 }, ...lower },
      "storey:Upper": { level: 1, height: 3000, ...rooms("L", "T"), ...(stair ? {} : { "void:V": { x: [1, 2], y: [0, 1] } }), ...upper }
    }
  }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan;
};
const between = (a, b, width = 3800, more = {}) => ({ [`opening:${a}-${b}`]: { between: [a, b], width, ...more } });
const opening = (plan, a, b) => plan.openings.find((one) => one.between?.[0] === a && one.between[1] === b);
const railings = (plan, a, b) => openingRailings(plan, opening(plan, a, b)).map((ends) => ends.map(Math.round));

test("an opening onto a stair or a void reaches the ceiling, one between rooms does not", () => {
  const stairs = plan({ stair: { up: "left" }, lower: { ...between("GT", "S", 1000), ...between("GL", "GT", 1000) }, upper: { ...between("L", "S", 1000), ...between("L", "T", 1000) } });
  assert.deepEqual([["GT", "S"], ["L", "S"], ["GL", "GT"], ["L", "T"]].map(([a, b]) => opensToCeiling(stairs, opening(stairs, a, b))), [true, true, false, false]);
  const voids = plan({ upper: between("L", "V", 1000), lower: between("GL", "Hall", 1000) });
  assert.equal(opensToCeiling(voids, opening(voids, "L", "V")), true);
  assert.equal(opensToCeiling(voids, opening(voids, "GL", "Hall")), false);
});

test("a void has a railing across the whole opening, in the middle of its wall", () => {
  const house = plan({ upper: between("L", "V", 1000) });
  assert.deepEqual(railings(house, "L", "V"), [[0, 1000]]);
  const [outline] = railingOutlines(house, opening(house, "L", "V"));
  assert.deepEqual([...new Set(outline.map(({ x }) => Math.round(x)))].sort((a, b) => a - b), [3980, 4020]);
});

test("there is no railing on the storey a stair starts from", () => {
  const house = plan({ stair: { up: "left" }, lower: { ...between("GL", "S"), ...between("GT", "S") } });
  assert.deepEqual([railings(house, "GL", "S"), railings(house, "GT", "S")], [[], []]);
});

// L is at the stairwell's left, T at its top; an opening is measured from its low end.
for (const [title, stair, left, top] of [
  ["straight, up to L", { up: "left" }, [], [[0, 3800]]],
  ["straight, away from L", { up: "right" }, [[0, 3800]], [[0, 3800]]],
  ["U, back to T, its foot on the right", { up: "bottom", shape: "u", turn: "right" }, [[0, 3800]], [[1900, 3800]]],
  ["U, back to T, its foot on the left", { up: "bottom", shape: "u", turn: "left" }, [[0, 3800]], [[0, 1900]]],
  ["L, from T round to L", { up: "bottom", shape: "l", turn: "right", width: 900 }, [], [[2950, 3800]]],
  ["L, from L round to the bottom", { up: "right", shape: "l", turn: "right", width: 900 }, [[2950, 3800]], [[0, 3800]]],
  ["C, back to T", { up: "bottom", shape: "c", turn: "left", width: 900 }, [[0, 3800]], [[0, 850]]]
]) {
  test(`a stairwell has a railing but at the head and the floor inside: ${title}`, () => {
    const house = plan({ stair, upper: { ...between("L", "S"), ...between("T", "S") } });
    assert.deepEqual([railings(house, "L", "S"), railings(house, "T", "S")], [left, top]);
  });
}

test("the way off a stair stays 600mm wide, however near the flight below it is", () => {
  // The head is the left half of the end wall. The openings, 1m wide, have 500mm and 400mm of their width in it.
  const house = plan({ stair: { up: "bottom", shape: "u", turn: "right" }, upper: { "opening:T-S": { between: ["T", "S"], width: 1000, at: "center" } } });
  const one = opening(house, "T", "S");
  const moved = { ...one, start: { ...one.start, x: one.start.x + 100 }, end: { ...one.end, x: one.end.x + 100 } };
  assert.deepEqual(openingRailings(house, one).map((ends) => ends.map(Math.round)), [[600, 1000]]);
  assert.deepEqual(openingRailings(house, moved).map((ends) => ends.map(Math.round)), [[600, 1000]]);
});

test("an opening with a railing all across it keeps no landing, unless its clearance is written", () => {
  const wardrobe = { "room:L": { type: "bedroom", x: [0, 1], y: [0, 2], wardrobe: { wall: "right", offset: 0, width: 1500 } } };
  const codes = (more) => {
    const house = plan({ upper: { ...wardrobe, ...between("L", "V", 1000, more) } });
    return [opening(house, "L", "V").clearance.length, house.diagnostics.some(({ code }) => code === "CLEARANCE_BLOCKED")];
  };
  assert.deepEqual(codes({}), [0, false]);
  const [written, blocked] = codes({ clearance: 800 });
  assert.ok(written > 0 && blocked);
  const stairs = plan({ stair: { up: "left" }, upper: between("L", "S", 1000) });
  assert.equal(opening(stairs, "L", "S").clearance.length, 2);
});

test("nobody gets to a room across a void", () => {
  // The stair leads up to L, on the other side of the void from T.
  const { plan: reached } = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [4000, 8000, 12000], lines_y: [4000, 8000] },
      "storey:Ground": { level: 0, height: 3000, "room:GL": { type: "living", x: [0, 1], y: [0, 2] }, "room:GM": { type: "living", x: [1, 3], y: [1, 2] }, "room:GR": { type: "living", x: [2, 3], y: [0, 1] }, "stair:S": { x: [1, 2], y: [0, 1], up: "left" }, "door:outside-GR": { between: ["outside", "GR"], width: 900 }, "opening:GR-S": { between: ["GR", "S"], width: 1000 }, "door:GR-GM": { between: ["GR", "GM"], width: 800 }, "door:GL-GM": { between: ["GL", "GM"], width: 800 } },
      "storey:Upper": { level: 1, height: 3000, "room:L": { type: "living", x: [0, 1], y: [0, 2] }, "void:V": { x: [1, 2], y: [1, 2] }, "room:T": { type: "living", x: [2, 3], y: [0, 2] }, "opening:L-S": { between: ["L", "S"], width: 1000 }, "opening:L-V": { between: ["L", "V"], width: 1000 }, "opening:T-V": { between: ["T", "V"], width: 1000 } }
    }
  }));
  const cut = reached.diagnostics.filter(({ code }) => code === "UNREACHABLE_ROOM");
  assert.deepEqual(cut.map(({ message }) => message.split(",").slice(0, 3).join(",")), ["T opens only onto V, which has no floor, so nobody can get in. Add a door"]);
});
