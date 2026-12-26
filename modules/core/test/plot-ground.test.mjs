// node --test modules/core/test/*.test.mjs (after npm run build) — a building on a plot: the ground it really takes, where
// its front door is, and what is measured from it and from what it leaves of the land.
import assert from "node:assert/strict";
import { test } from "node:test";
import { planIdSync } from "@plandl/core/internal";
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

test("garden furniture on a plot keeps its clearances, as on a terrace", () => {
  const garden = (furniture, more = {}) => resolve({ "plot:Lot": { points: square(16000), "gate:Gate": { edge: 1, ...(more["path:Walk"] ? {} : { offset: 0 }) }, ...more, ...furniture }, ...(more["building:House"]?.plan ? { "plan:House": L(front) } : {}) });
  const blocked = (plan) => plan.diagnostics.filter(({ code }) => code.startsWith("CLEARANCE_")).map(({ code, message }) => [code, message]);
  // Loungers 100 mm apart: the one in the middle has no side to get on from. 600 mm on one side is enough.
  const loungers = (second, third) => garden({ "lounger:1": { at: [2000, 3000], width: 700 }, "lounger:2": { at: [second, 3000], width: 700 }, "lounger:3": { at: [third, 3000], width: 700 } });
  assert.deepEqual(blocked(loungers(2800, 3600)).map(([code]) => code), ["CLEARANCE_BLOCKED", "CLEARANCE_BLOCKED"]);
  assert.deepEqual(blocked(loungers(3300, 4100)), []);
  // A bush, and a tree's crown, too near a barbecue. The move said is written as the piece's place is, and it is enough.
  const [[, bush]] = blocked(garden({ bush: { at: [5000, 3000], width: 800 }, barbecue: { at: [5800, 3000], width: 600 } }));
  assert.match(bush, /is 100 mm from the left side of the barbecue.*"at":\[6300,3000\]/);
  assert.deepEqual(blocked(garden({ bush: { at: [5000, 3000], width: 800 }, barbecue: { at: [6300, 3000], width: 600 } })), []);
  assert.deepEqual(blocked(garden({ tree: { at: [5000, 3000], width: 4000 }, barbecue: { at: [6000, 3000], width: 600 } })).length, 1);
  assert.deepEqual(blocked(garden({ tree: { at: [5000, 3000], width: 4000 }, bench: { at: [6000, 3000], width: 1500 } })), []);
  // A bench that looks at a building's wall, and one with its back to it.
  const house = { "building:House": { plan: "House", at: [2000, 4000] }, "path:Walk": { from: "Gate", to: "House" } };
  const bench = (rotate) => blocked(garden({ bench: { at: [11200, 6000], width: 1500, rotate } }, house)).map(([code]) => code);
  assert.deepEqual([bench(270), bench(90)], [["CLEARANCE_INTO_WALL"], []]);
  // The table's sides without chairs may stand by the wall, as in a room.
  assert.deepEqual(blocked(garden({ table: { wall: "House.right", offset: 500, padding: 100, width: 1200, depth: 800, chairs: ["front"] } }, house)), []);
  assert.equal(blocked(garden({ table: { wall: "House.right", offset: 500, padding: 500, width: 1200, depth: 800, chairs: ["front", "back"] } }, house))[0][0], "CLEARANCE_INTO_WALL");
});

test("a start and an end are named as they are drawn, along any edge of the plot", () => {
  // Edge 3 runs from right to left: the bush beyond the lounger's end is on its left.
  const plan = resolve({ "plot:Lot": { points: square(12000), barbecue: { wall: "edge3", offset: 3000, padding: 1000, width: 1000 }, bush: { wall: "edge3", offset: 4100, padding: 1000, width: 800 } } });
  assert.match(message(plan, "CLEARANCE_BLOCKED"), /from the left side of the barbecue/);
});

/** A house `width` x 4 m between its grid lines, 700 mm more outside its walls. */
const cabin = (width = 4000) => ({ grid: { lines_x: [width], lines_y: [4000] }, "room:Room": { x: [0, 1], y: [0, 1] }, "door:1": { between: ["outside", "Room"], side: "bottom", width: 900 } });
const site = (building, more = {}) => ({ "plot:Lot": { points: square(16000), "gate:Gate": { edge: 1 }, "building:House": { at: [3000, 3000], ...building }, "path:Walk": { from: "Gate", to: "House" } }, ...more });

test("a plan given for a building stands in place of the one the file names, its own or a stored one", () => {
  const given = JSON.stringify({ version: "1.0", "plan:Big": cabin(7000) });
  const find = (hash, name) => (name === "House" ? { source: given, origin: "big.plandl.json" } : undefined);
  const width = ({ bounds }) => bounds.maxX - bounds.minX;
  const plan = resolve(site({ plan: "House" }, { "plan:House": cabin() }), find);
  assert.deepEqual(errors(plan), []);
  assert.equal(width(plan.sockets[0]), 7700);
  assert.equal(plan.plans[0].source, "big.plandl.json");
  // The plan it stands in for is still the building's, and the size written is that one's.
  assert.deepEqual(codes(resolve(site({ plan: "House", width: 4700, depth: 4700 }, { "plan:House": cabin() }), find)), []);
  // One with an error is not built, and says so.
  const broken = resolve(site({ plan: "House" }, { "plan:House": cabin() }), () => ({ source: '{"version":"1.0","plan:House":{"grid":{"lines_x":[4000],"lines_y":[4000]},"room:A":{"x":[0,3],"y":[0,1]}}}', origin: "broken.plandl.json" }));
  assert.match(message(broken, "PLAN_INVALID"), /broken\.plandl\.json/);
  assert.doesNotMatch(message(broken, "PLAN_INVALID"), /hash/);
});

test("a building's size is its plan's: one written otherwise is a warning, and without a plan it is what stands there", () => {
  const source = JSON.stringify({ version: "1.0", "plan:House": cabin() });
  const hash = planIdSync(source);
  const find = (wanted) => (wanted === hash ? { source, origin: "house.plandl.json" } : { missing: "here" });
  assert.deepEqual(codes(resolve(site({ hash, width: 4700, depth: 4700 }), find)), []);
  assert.match(message(resolve(site({ hash, width: 9000, depth: 4700 }), find), "BUILDING_SIZE_MISMATCH"), /Write "width":4700,"depth":4700\.$/);
  assert.match(message(resolve(site({ plan: "House", width: 9000, depth: 4700 }, { "plan:House": cabin() })), "BUILDING_SIZE_MISMATCH"), /or leave them out/);
  // As it stands on the plot, turned.
  assert.deepEqual(codes(resolve(site({ plan: "House", rotate: 90, width: 4700, depth: 6700 }, { "plan:House": cabin(6000) }))), []);
  // Not found: that one error, and what is placed by the building still finds it.
  const missing = site({ hash: hash.replace(/^./, hash[0] === "5" ? "6" : "5"), width: 4700, depth: 4700 });
  missing["plot:Lot"].bush = { wall: "House.right", offset: 1000, padding: 500, width: 1000 };
  const plan = resolve(missing, find);
  assert.deepEqual(codes(plan), ["PLAN_NOT_FOUND"]);
  assert.deepEqual([plan.sockets[0].bounds.maxX, plan.furniture.length], [7700, 1]);
});

const drive = (what, paths, gate = {}, more = {}) => {
  const from = (name) => Object.values(paths).some((path) => path.from === name);
  return resolve({
    "plot:Lot": {
      points: square(16000), "fence:1": { edge: 1, beyond: "field" }, "fence:3": { edge: 3, beyond: "road" },
      ...(from("Field") ? { "gate:Field": { edge: 1 } } : {}), ...(from("Street") ? { "gate:Street": { edge: 3, ...gate } } : {}), ...what, ...paths
    },
    ...more
  });
};

test("a carport is measured from the side the car drives in at", () => {
  const cars = (width, depth, entrance) => message(drive({ "carport:Cars": { width, depth, at: [4000, 4000], ...(entrance ? { entrance } : {}) } }, { path: { from: "Street", to: "Cars" } }), "CARPORT_TOO_SMALL");
  assert.match(cars(6000, 3000), /6000 mm wide and 3000 mm deep.*"width":6000,"depth":5500.*"entrance":"left"/);
  assert.equal(cars(6000, 3000, "left"), "");
  assert.equal(cars(3000, 5500), "");
  assert.match(cars(3000, 5500, "right"), /5500 mm wide and 3000 mm deep.*"width":5500,"depth":5500.*"entrance":"bottom"/);
});

test("the drive to a garage is checked as one to a carport is, and one good drive is enough", () => {
  const plan = { "plan:Garage": { grid: { lines_x: [4000], lines_y: [6200] }, "room:Garage": { x: [0, 1], y: [0, 1], type: "garage", door: { wall: "bottom", offset: 700, width: 2500, type: "sectional" } } } };
  for (const [what, name] of [[{ "building:Garage": { plan: "Garage", at: [4000, 5000] } }, "Garage"], [{ "carport:Cars": { width: 3500, depth: 6000, at: [4000, 5000] } }, "Cars"]]) {
    const found = (paths, gate) => codes(drive(what, paths, gate, name === "Garage" ? plan : {})).filter((code) => /DRIVE/.test(code));
    const field = { "path:1": { from: "Field", to: name, width: 2000 } };
    const street = { "path:2": { from: "Street", to: name } };
    assert.deepEqual(found(field), ["PLOT_NO_DRIVEWAY"], name);
    assert.deepEqual(found({ "path:1": { from: "Field", to: name } }), ["DRIVE_NOT_FROM_ROAD"], name);
    assert.deepEqual(found(street, { offset: 2000, width: 1200 }), ["PLOT_NO_DRIVEWAY"], name);
    // 3 m wide without a "width"; whichever path is written first.
    assert.deepEqual([found(street), found({ ...field, ...street }), found({ ...street, ...field })], [[], [], []], name);
  }
  // Beside a door for people a garage's drive still goes to its garage door, whichever is written first; a house has its
  // own front door, and a walk to it.
  const side = structuredClone(plan);
  side["plan:Garage"]["door:Side"] = { between: ["outside", "Garage"], side: "left", width: 900 };
  const garage = drive({ "building:Garage": { plan: "Garage", at: [4000, 5000] } }, { "path:1": { from: "Street", to: "Garage" } }, {}, side);
  assert.deepEqual([garage.sockets[0].entrance.side, garage.paths[0].width], ["BOTTOM", 3000]);
  side["plan:Garage"].grid.lines_x.push(8000);
  side["plan:Garage"]["room:Living"] = { x: [1, 2], y: [0, 1] };
  side["plan:Garage"]["door:Front"] = { between: ["outside", "Living"], side: "top", width: 900 };
  side["plan:Garage"]["door:In"] = { between: ["Living", "Garage"], width: 900 };
  const house = drive({ "building:Garage": { plan: "Garage", at: [4000, 5000] } }, { "path:1": { from: "Street", to: "Garage" } }, {}, side);
  assert.deepEqual([house.sockets[0].entrance.side, house.paths[0].width, codes(house).filter((code) => /DRIVE/.test(code))], ["TOP", 1200, []]);
});

test("a carport's and a pool's label is what their own plan is called", () => {
  const plan = drive({ "carport:Cars": { width: 3500, depth: 6000, at: [4000, 4000], label: "Covered parking" }, "pool:Tub": { width: 2000, depth: 2000, at: [9000, 4000], label: "Hot tub" } }, { "path:1": { from: "Street", to: "Cars" }, "path:2": { from: "Cars", to: "Tub" } });
  assert.deepEqual(plan.plans.map((placement) => placement.plan.terraces[0].label), ["Covered parking", "Hot tub"]);
});
