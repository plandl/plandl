// node --test modules/core/test/*.test.mjs (after npm run build) — roofs over what a storey really holds: a stair whose
// cells another space has taken.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRoofs, resolveSource, roofOutlines } from "@plandl/core/internal";
import { roofShapes } from "@plandl/core/geometry";

const resolve = (house) => resolveSource(JSON.stringify({ version: "1.0", "plan:House": house })).plan;
const errors = (plan) => plan.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => [code, message]);
/** A plan that must have no errors. */
function load(house) {
  const plan = resolve(house);
  assert.deepEqual(errors(plan), []);
  return plan;
}
const at = (x, y, more = {}) => ({ x, y, ...more });
const corners = (rings) => rings.map((ring) => ring.map(({ x, y }) => `${x},${y}`).sort());
const outlines = (plan, storey) => roofOutlines(plan).filter((outline) => outline.storey === storey).map(({ rings }) => corners(rings));
const box = (x0, y0, x1, y1) => [[`${x0},${y0}`, `${x0},${y1}`, `${x1},${y0}`, `${x1},${y1}`].sort()];

// --- a stair whose cells another space has taken ---

const TYPES = ["flat", "gable", "hip", "shed"];

const wellHouse = (type) => ({
  grid: { lines_x: [3000], lines_y: [2500, 5900] },
  "gridline:In": { x: 2050 },
  "gridline:Out": { y: 4950 },
  "storey:Ground": {
    level: 0,
    "room:Hall": at([0, 1], [0, 1]),
    "stair:Stair": at([0, 1], [1, 2], { up: "right", shape: "l", turn: "right" }),
    "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 1500, at: "start" }
  },
  "storey:Upper": {
    level: 1,
    "room:Landing": at([0, 1], [0, 1]),
    "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 800, at: "end" },
    "void:Well": at([0, "In"], [1, "Out"]),
    roof: { type }
  }
});

const terraceHouse = (roof, upper = {}) => ({
  grid: { lines_x: [1000, 5000], lines_y: [2500, 6300, 9300] },
  "gridline:Edge": { y: 3200 },
  "storey:Ground": {
    level: 0,
    "room:Hall": at([0, 2], [0, 1]),
    "stair:Stair": at([0, 1], [1, 2], { up: "top" }),
    "room:Side": at([1, 2], [1, 2]),
    "room:Back": at([0, 2], [2, 3]),
    "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900 }
  },
  "storey:Upper": {
    level: 1,
    "terrace:Terrace": at([0, 2], [0, "Edge"]),
    "room:Front": at([1, 2], ["Edge", 2]),
    "room:Rear": at([0, 2], [2, 3]),
    "opening:Rear-Stair": { between: ["Rear", "Stair"], width: 900 },
    roof,
    ...upper
  }
});

const NICHE = { "terrace:Terrace": at([0, 2], [0, 1]), "room:Front": at([1, 2], [1, 2]), "terrace:Niche": at([0, 1], [1, "Edge"]) };

test("a void in a stair's rectangle is roofed once, with every type of roof", () => {
  for (const type of TYPES) assert.deepEqual(outlines(load(wellHouse(type)), 1), [box(0, 0, 3000, 5900)], type);
});

test("the house's roof does not reach over a terrace that has taken cells of the stair", () => {
  for (const type of TYPES) assert.deepEqual(outlines(load(terraceHouse({ type })), 1), [box(0, 3200, 5000, 9300)], type);
});

test("\"covers\" carries the roof on over a terrace on the stair's cells", () => {
  for (const type of TYPES) {
    assert.deepEqual(outlines(load(terraceHouse({ type, covers: ["Niche"] }, NICHE)), 1), [box(0, 2500, 5000, 9300)], type);
    // Without it, the roof leaves those cells out.
    assert.deepEqual(outlines(load(terraceHouse({ type }, NICHE)), 1), [[["0,3200", "0,9300", "1000,2500", "1000,3200", "5000,2500", "5000,9300"]]], type);
  }
});

test("a gable may be named on a stair's side as it stands, past the cells it has given up", () => {
  const plan = load(terraceHouse({ type: "gable", gables: ["Stair.bottom"] }, NICHE));
  const [{ shape }] = roofShapes(plan).filter(({ storey }) => storey === 1);
  const edges = [...shape.gables].map((key) => key.split(":").map(Number)).map(([r, i]) => [shape.outline[r][i], shape.outline[r][(i + 1) % shape.outline[r].length]].map(({ x, y }) => [x, y]));
  assert.deepEqual(edges, [[[0, 3200], [1000, 3200]]]);
});

test("beside a terrace on the stair's cells the lower roof stops at the terrace, not at a wall", () => {
  const house = terraceHouse({});
  // A wing at the left of the stair, one storey high.
  house.grid.lines_x = [3000, 4000, 8000];
  for (const storey of ["storey:Ground", "storey:Upper"]) for (const space of Object.values(house[storey])) if (space?.x) space.x = space.x.map((line) => line + 1);
  house["storey:Ground"]["room:Wing"] = at([0, 1], [1, 2]);
  const [outline] = roofOutlines(load(house)).filter(({ storey }) => storey === 0);
  const beside = outline.rings[0].flatMap((a, i) => {
    const b = outline.rings[0][(i + 1) % outline.rings[0].length];
    return a.x === 3000 && b.x === 3000 ? [[a.y, b.y, outline.kinds[0][i]]] : [];
  });
  assert.deepEqual(beside, [[2500, 3200, "terrace"], [3200, 6300, "abut"]]);
});

test("a terrace apart from the house is an error that names no storey where none is above", () => {
  const plan = load({ grid: { lines_x: [4000], lines_y: [3000, 7000] }, "terrace:Deck": at([0, 1], [0, 1]), "room:Room": at([0, 1], [1, 2]), roof: { covers: ["Deck"] } });
  assert.deepEqual(checkRoofs(plan), []);
  // Too small to be found in the roof's outline, though beside the room.
  plan.terraces[0].bounds = { minX: 0, maxX: 50, minY: 2950, maxY: 3000 };
  assert.deepEqual(checkRoofs(plan).map(({ code }) => code), ["ROOF_TERRACE_APART"]);
  assert.doesNotMatch(checkRoofs(plan)[0].message, /STOREY|undefined/);
});
