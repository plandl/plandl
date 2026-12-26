// node --test modules/core/test/*.test.mjs (after npm run build) — roofs over what a storey really holds: a stair whose
// cells another space has taken, a shed roof cut off by a diagonal wall, and where the gable over a terrace goes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRoofs, resolveSource, roofOutlines, terraceRoofs } from "@plandl/core/internal";
import { roofShape, roofShapes } from "@plandl/core/geometry";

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
const area = (ring) => ring.reduce((sum, a, i) => sum + (a.x * ring[(i + 1) % ring.length].y - ring[(i + 1) % ring.length].x * a.y) / 2, 0);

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

// --- a shed roof and diagonal walls ---

/** The sloping faces of a plan's one roof, each as the outline edge it rises from, checked to cover all of it. */
function slopes(plan) {
  const built = roofShapes(plan);
  assert.equal(built.length, 1);
  const { shape } = built[0];
  const sloping = shape.skeleton.facets.filter(({ ring, edge }) => shape.weights[ring][edge] > 0);
  const under = shape.eaveRings.reduce((sum, { points }) => sum + area(points), 0);
  assert.ok(Math.abs(sloping.reduce((sum, { points }) => sum + area(points), 0) - under) < 100, "the slopes cover the roof");
  assert.deepEqual(shape.skeleton.tops, []);
  const from = [...new Set(sloping.map(({ ring, edge }) => shape.eaveRings[ring].sources[edge].join(":")))].map((key) => key.split(":").map(Number));
  return { shape, sloping, eaves: from.map(([r, i]) => [shape.outline[r][i], shape.outline[r][(i + 1) % shape.outline[r].length]].map(({ x, y }) => [x, y])) };
}

// A 9 x 7m house: its front is 5m wide, between two corners of 2 x 3m.
const CORNERS = { grid: { lines_x: [2000, 7000, 9000], lines_y: [3000, 7000] }, "room:Main": at([0, 3], [1, 2], { merge: ["Left", "Front", "Right"] }), "room:Left": at([0, 1], [0, 1]), "room:Front": at([1, 2], [0, 1]), "room:Right": at([2, 3], [0, 1]) };
const cornered = (halves, roof) => {
  const house = structuredClone(CORNERS);
  for (const [room, half] of Object.entries(halves)) house[`room:${room}`].half = half;
  return load({ ...house, roof: { type: "shed", pitch: 15, ...roof } });
};
const LEFT = { Left: "top_right" };
const RIGHT = { Right: "top_left" };

test("a shed roof is one plane, cut off along a diagonal wall at either end of its low side, or both", () => {
  for (const [halves, front] of [[LEFT, [[2000, 0], [9000, 0]]], [RIGHT, [[0, 0], [7000, 0]]], [{ ...LEFT, ...RIGHT }, [[2000, 0], [7000, 0]]]]) {
    for (const overhang of [0, 400, 1000]) {
      const { shape, sloping, eaves } = slopes(cornered(halves, { overhang }));
      assert.deepEqual(eaves, [front]);
      // One plane: every point as high as it is far back from the eaves.
      const low = Math.min(...shape.eaveRings[0].points.map(({ y }) => y));
      for (const { x, y, z } of sloping.flatMap(({ points }) => points)) assert.ok(Math.abs(z - (y - low) * Math.tan((15 * Math.PI) / 180)) < 0.01, `${x},${y},${z}`);
    }
  }
});

test("a diagonal wall on a shed roof's high side or beside it cuts the one plane off too", () => {
  assert.deepEqual(slopes(cornered({ ...LEFT, ...RIGHT }, { down: "top" })).eaves, [[[9000, 7000], [0, 7000]]]);
  assert.deepEqual(slopes(cornered(LEFT, { down: "right" })).eaves, [[[9000, 0], [9000, 7000]]]);
  assert.deepEqual(slopes(cornered(LEFT, { down: "left" })).eaves, [[[0, 7000], [0, 3000]]]);
});

test("with no straight wall at its low end, a shed roof falls to the diagonal", () => {
  const plan = load({ grid: { lines_x: [8000], lines_y: [3000, 7000] }, "room:Main": at([0, 1], [1, 2], { merge: ["Front"] }), "room:Front": at([0, 1], [0, 1], { half: "top_left" }), roof: { type: "shed" } });
  assert.deepEqual(slopes(plan).eaves, [[[0, 0], [8000, 3000]]]);
});

test("beside a bay, where the house goes on past them, the diagonals keep slopes of their own", () => {
  const plan = load({
    grid: { lines_x: [3000, 5000, 8000, 10000, 13000], lines_y: [2000, 7000] },
    "room:Main": at([0, 5], [1, 2], { merge: ["Left", "Front", "Right"] }), "room:Left": at([1, 2], [0, 1], { half: "top_right" }), "room:Front": at([2, 3], [0, 1]), "room:Right": at([3, 4], [0, 1], { half: "top_left" }),
    roof: { type: "shed" }
  });
  assert.equal(slopes(plan).eaves.length, 5);
});

// --- the gable over a terrace ---

/** A house and a porch with a gable roof, and its roof as it is drawn: the edges that end in a gable. */
function porch(house, roof = {}) {
  const plan = load({ ...house, "roof:Porch": { over: "Porch", type: "gable", ...roof } });
  const [cover] = terraceRoofs(plan);
  const settings = { type: cover.type, pitch: cover.pitch, overhang: cover.overhang, thickness: cover.thickness, down: cover.down, gables: [], leanToRise: Infinity, open: true };
  const shape = roofShape(cover.rings, cover.kinds, [], [], 0, cover.eaves, settings, new Set());
  const side = (key) => {
    const [r, i] = key.split(":").map(Number);
    const [a, b] = [cover.rings[r][i], cover.rings[r][(i + 1) % cover.rings[r].length]];
    return a.x === b.x ? (b.y > a.y ? "right" : "left") : b.x > a.x ? "bottom" : "top";
  };
  // It is drawn as high as its heights were worked out for, which keep it under the house's eaves.
  assert.ok(Math.abs(shape.ridge + shape.lift - cover.top) < 1, `${shape.ridge + shape.lift} is not ${cover.top}`);
  if (cover.limit !== undefined) assert.ok(cover.top <= cover.limit + 1e-6);
  return { cover, shape, gables: [...shape.gables].map(side).sort() };
}
const against = (width, depth) => ({ grid: { lines_x: [width], lines_y: [depth, depth + 5000] }, "terrace:Porch": at([0, 1], [0, 1]), "room:Room": at([0, 1], [1, 2]) });

test("over a terrace against the house the gable is on its front, however shallow", () => {
  for (const [width, depth] of [[2000, 1000], [2000, 2500], [8000, 2500]]) {
    const { shape, gables, cover } = porch(against(width, depth));
    assert.deepEqual(gables, ["bottom"], `${width} x ${depth}`);
    assert.ok(cover.pitch > 0);
    // Two slopes, from the sides.
    assert.equal(shape.weights.flat().filter((weight) => weight > 0).length, 2);
  }
});

test("in a corner of the house it is half a gable, and between two walls the ridge runs from wall to wall", () => {
  const corner = porch({ grid: { lines_x: [4000, 8000], lines_y: [3000, 8000] }, "terrace:Porch": at([1, 2], [0, 1]), "room:Room": at([0, 2], [1, 2], { merge: ["Side"] }), "room:Side": at([0, 1], [0, 1]) });
  assert.deepEqual(corner.gables, ["bottom"]);
  assert.equal(corner.shape.weights.flat().filter((weight) => weight > 0).length, 1);
  const between = porch({ grid: { lines_x: [4000, 7000, 11000], lines_y: [5000] }, "terrace:Porch": at([1, 2], [0, 1]), "room:Left": at([0, 1], [0, 1]), "room:Right": at([2, 3], [0, 1]) });
  assert.deepEqual(between.gables, []);
  assert.equal(between.shape.weights.flat().filter((weight) => weight > 0).length, 2);
});

test("past the ends of the house wall the gable has its like at the back; free of the house it has two short ends", () => {
  const past = porch({ grid: { lines_x: [1000, 7000, 8000], lines_y: [2500, 8000] }, "terrace:Porch": at([0, 3], [0, 1]), "room:Room": at([1, 2], [1, 2]) });
  assert.deepEqual(past.gables, ["bottom", "top", "top"]);
  const free = porch({ grid: { lines_x: [5000, 8000, 13000], lines_y: [3000] }, "room:Room": at([0, 1], [0, 1]), "terrace:Porch": at([2, 3], [0, 1]) });
  assert.deepEqual(free.gables, ["left", "right"]);
});

test("a gable roof over a terrace with one open side or none is an error that says what to write", () => {
  const notch = { grid: { lines_x: [3000, 6000, 9000], lines_y: [2500, 7000] }, "terrace:Porch": at([1, 2], [0, 1]), "room:A": at([0, 1], [0, 1]), "room:B": at([2, 3], [0, 1]), "room:C": at([0, 3], [1, 2]) };
  const court = { ...notch, grid: { lines_x: [3000, 6000, 9000], lines_y: [2500, 5000, 7000] }, "terrace:Porch": at([1, 2], [1, 2]), "room:A": at([0, 1], [0, 3]), "room:B": at([2, 3], [0, 3]), "room:C": at([1, 2], [2, 3]), "room:D": at([1, 2], [0, 1]) };
  assert.deepEqual(errors(resolve({ ...notch, "roof:Porch": { over: "Porch", type: "gable" } })), [["ROOF_GABLE_NOT_EAVE",
    "\"roof:…\":{\"over\":\"Porch\",\"type\":\"gable\"} has no place for a gable: Porch is open on 1 side, bottom, and has walls of the house on the others, so its roof is one slope falling towards bottom. Write \"type\":\"shed\",\"down\":\"bottom\"."]]);
  load({ ...notch, "roof:Porch": { over: "Porch", type: "shed", down: "bottom" } });
  const [[code, message]] = errors(resolve({ ...court, "roof:Porch": { over: "Porch", type: "gable" } }));
  assert.equal(code, "ROOF_GABLE_NOT_EAVE");
  assert.match(message, /every side.*Write "type":"flat"\.$/);
  load({ ...court, "roof:Porch": { over: "Porch", type: "flat" } });
});
