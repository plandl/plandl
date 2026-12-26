// node --test modules/core/test/*.test.mjs (after npm run build) — a building on a plot: the ground it really takes, where
// its front door is, and what is measured from it and from what it leaves of the land.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAny } from "./plans.mjs";

const resolve = (source, ...rest) => resolveAny(JSON.stringify({ version: "1.0", ...source }), ...rest).plan;
const codes = (plan) => plan.diagnostics.map(({ code }) => code);
const message = (plan, code) => plan.diagnostics.find((diagnostic) => diagnostic.code === code)?.message ?? "";
const errors = (plan) => plan.diagnostics.filter(({ severity }) => severity === "error").map((diagnostic) => diagnostic.message);
const square = (width, height = width) => [[0, 0], [width, 0], [width, height], [0, height]];
/** An L: a wing 8 x 4 m along the bottom, one 4 x 4 m on its left, the recess at the top right. */
const L = (more) => ({
  grid: { lines_x: [4000, 8000], lines_y: [4000, 8000] },
  "room:A": { x: [0, 2], y: [0, 1] },
  "room:B": { x: [0, 1], y: [1, 2] },
  "door:2": { between: ["A", "B"], width: 900 },
  ...more
});
const front = { "door:1": { between: ["outside", "A"], side: "bottom", width: 1000 } };
const recess = { "door:3": { between: ["outside", "B"], side: "right", width: 1000 } };
const lot = (more, plan = L(front), size = [14000, 14000]) => resolve({
  "plot:Lot": { points: square(...size), "gate:Gate": { edge: 1 }, "building:House": { plan: "House", at: [2000, 4000] }, "path:Walk": { from: "Gate", to: "House" }, ...more },
  "plan:House": plan
});

test("what stands in the recess of an L-shaped house stands on the land, not on the house", () => {
  assert.deepEqual(errors(lot({ flowers: { at: [8500, 10500], width: 1000, depth: 1000 } })), []);
  // In a wing it still is on the house, and the move said takes it clear of the walls.
  const on = lot({ flowers: { at: [3000, 9000], width: 1000, depth: 1000 } });
  assert.deepEqual(codes(on).filter((code) => code === "ON_BUILDING"), ["ON_BUILDING"]);
  // Two houses may stand in each other's recess.
  const second = { grid: { lines_x: [2000], lines_y: [2000] }, "room:Shed": { x: [0, 1], y: [0, 1] }, "door:1": { between: ["outside", "Shed"], side: "top", width: 900 } };
  const pair = (at) => resolve({
    "plot:Lot": { points: square(14000), "building:House": { plan: "House", at: [2000, 4000] }, "building:Shed": { plan: "Shed", at } },
    "plan:House": L(front), "plan:Shed": second
  });
  assert.ok(!codes(pair([7500, 9500])).includes("BUILDING_OVERLAP"));
  assert.ok(codes(pair([6000, 8000])).includes("BUILDING_OVERLAP"));
});

test("a path to a door in the recess of a house runs up to the door", () => {
  const plan = lot({}, L(recess));
  assert.deepEqual(errors(plan), []);
  const { entrance, bounds } = plan.sockets[0];
  assert.equal(entrance.side, "RIGHT");
  // The outer face of B's right wall, not the right side of the rectangle round the house.
  assert.ok(entrance.point.x < bounds.maxX - 3500, `${entrance.point.x} of ${bounds.maxX}`);
  assert.deepEqual(plan.paths[0].points.at(-1), entrance.point);
});

test("the garden is the plot less what is paved or built on, each part of it once", () => {
  const empty = (building, gate = {}) => resolve({
    "plot:Lot": { points: square(20000, 10000), "gate:G": { edge: 1, ...gate }, "building:H": { width: 5000, depth: 5000, at: [2000, 2000], ...building }, path: { from: "G", to: "H" } }
  });
  // 200 m² less 7 x 7 m with the paving round the house, less the path up to that paving: 1 of its 2 m lie on it.
  assert.equal(Math.round(empty({ surround: 1000 }).plot.gardenArea / 1e4) / 100, 149.8);
  // Round a corner a path is counted once.
  assert.equal(Math.round(empty({}, { offset: 15000 }).plot.gardenArea / 1e4) / 100, 159.28);
});

test("merged rooms count once in the buildings' net area", () => {
  const plan = lot({}, {
    grid: { lines_x: [3000, 6000], lines_y: [4000] },
    "room:A": { x: [0, 1], y: [0, 1], merge: ["B"] },
    "room:B": { x: [1, 2], y: [0, 1] },
    "door:1": { between: ["outside", "A"], side: "bottom", width: 1000 }
  });
  // One room of 6 x 4 m between its grid lines, 5.9 x 3.9 m between the faces of its walls.
  assert.equal(plan.plans[0].area, 23.01e6);
});

test("a table on a plot has the chairs the same table has on a terrace", () => {
  const sides = (table) => lot({ table: { at: [9500, 1500], ...table } }).furniture.find(({ type }) => type === "TABLE").chairs;
  const onTerrace = (table) => resolve({ "plan:House": L({ ...front, "terrace:T": { x: [1, 2], y: [1, 2], table: { wall: "top", offset: 500, padding: 1200, ...table } } }) }).furniture.find(({ type }) => type === "TABLE").chairs;
  for (const table of [{ width: 1200, depth: 800 }, { width: 1800, depth: 900 }, { width: 1800, depth: 900, chairs: ["front"] }]) assert.deepEqual(sides(table), onTerrace(table), JSON.stringify(table));
});

test("the front door is the same one whatever order the doors are written in, and \"entrance\" picks between equals", () => {
  const rooms = {
    grid: { lines_x: [3000, 8000], lines_y: [4000, 6000] },
    "room:Store": { type: "storage", x: [0, 1], y: [0, 1] },
    "room:Living": { type: "living", x: [1, 2], y: [0, 1] },
    "terrace:Terrace": { x: [0, 2], y: [1, 2] },
    "door:Store-Living": { between: ["Store", "Living"], width: 800 }
  };
  const doors = { "door:Terrace-Living": { between: ["Terrace", "Living"], width: 1800, leaves: 2, glass: true }, "door:outside-Store": { between: ["outside", "Store"], side: "left", width: 900 } };
  const side = (order, more = {}) => lot({ "building:House": { plan: "House", at: [2000, 4000], ...more } }, { ...rooms, ...Object.fromEntries(order.map((key) => [key, doors[key]])) }).sockets[0].entrance.side;
  const [one, other] = Object.keys(doors);
  // Straight from the open ground before one through a terrace, however much wider.
  assert.deepEqual([side([one, other]), side([other, one])], ["LEFT", "LEFT"]);
  assert.deepEqual([side([one, other], { entrance: "top" }), side([other, one], { entrance: "top" })], ["TOP", "TOP"]);
});

test("a barbecue's 3 m are measured from the outer walls, past the building's terrace", () => {
  const plan = { grid: { lines_x: [6000], lines_y: [4000, 8000] }, "room:A": { x: [0, 1], y: [0, 1] }, "terrace:T": { x: [0, 1], y: [1, 2] }, "door:1": { between: ["outside", "A"], side: "bottom", width: 900 }, "door:2": { between: ["A", "T"], width: 900 } };
  // Just past the terrace's edge, more than 4 m from the wall behind it.
  assert.ok(!codes(lot({ barbecue: { at: [5000, 12200], width: 1400 } }, plan, [12000, 18000])).includes("BARBECUE_NEAR_HOUSE"));
  assert.match(message(lot({ barbecue: { at: [10500, 6000], width: 1400 } }, plan, [14000, 18000]), "BARBECUE_NEAR_HOUSE"), /from the outer walls of .*House.*move it .* further away/);
});

test("a wall's corner past the point of a half room is no terrace floor", () => {
  const plan = resolve({ "plan:House": {
    grid: { lines_x: [4000, 6000], lines_y: [3500, 7000] },
    "room:A": { x: [0, 1], y: [0, 2], merge: ["Bay"], door: { wall: "left", offset: 300, width: 900 } },
    "room:Bay": { x: [1, 2], y: [1, 2], half: "bottom_left" },
    "terrace:T": { x: [1, 2], y: [0, 1] }
  } });
  assert.equal(plan.terraces[0].area, 7e6);
});
