// node --test modules/core/test/*.test.mjs (after npm run build) — the roof a plot's carport takes in its "roof": its
// parameters and defaults, those of a roof over a terrace, and how it gives way to what stands beside the carport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, parsePlan } from "@plandl/core";
import { linesToJson, resolvePlan, terraceRoofs } from "@plandl/core/internal";

// 9.7 x 8.7m outside its walls.
const HOUSE = {
  grid: { lines_x: [5000, 9000], lines_y: [4000, 8000] },
  "room:Living": { type: "living", x: [0, 2], y: [0, 1] },
  "room:Bed": { type: "bedroom", x: [0, 1], y: [1, 2] },
  "room:Hall": { type: "circulation", x: [1, 2], y: [1, 2] },
  "door:outside-Living": { between: ["outside", "Living"], side: "bottom", width: 1000 }
};

/** A 30 x 24m plot of these members, with the house at (14m, 9m) when asked for. */
const lot = (members, house = false) => ({
  version: "1.0",
  "plot:Lot": { points: [[0, 0], [30000, 0], [30000, 24000], [0, 24000]], ...(house ? { "building:House": { plan: "House", at: [14000, 9000] } } : {}), ...members },
  ...(house ? { "plan:House": HOUSE } : {})
});
const carport = (x, roof, more = {}) => ({ width: 3500, depth: 6000, at: [x, 9000], ...more, ...(roof ? { roof } : {}) });
const resolve = (json, options) => {
  const { document, diagnostics } = parsePlan(JSON.stringify(json, null, 2));
  return resolvePlan(document, diagnostics, options);
};
const errors = (plan) => plan.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message, location }) => [code, location.pointer, message]);
const shape = (plan, name = "Cars") => terraceRoofs(plan.plans.find((placement) => placement.name === name).plan)[0];
const brief = ({ type, pitch, overhang, down, eaves }) => [type, pitch, overhang, type === "SHED" ? down : undefined, eaves].filter((value) => value !== undefined);
/** The carport's roof, alone on the plot or with the house beside it. */
const roofed = (roof, x = 2000, house = false) => {
  const plan = resolve(lot({ "carport:Cars": carport(x, roof) }, house));
  assert.deepEqual(errors(plan), []);
  return brief(shape(plan));
};

test("a carport's roof takes the types and defaults of a roof over a terrace, over a car's height", () => {
  assert.deepEqual(roofed({ type: "hip" }), ["HIP", 35, 300, 2400]);
  assert.deepEqual(roofed({ type: "gable", pitch: 25, overhang: 500 }), ["GABLE", 25, 500, 2400]);
  assert.deepEqual(roofed({}), ["SHED", 10, 300, "BOTTOM", 2400]);
  assert.deepEqual(roofed({ down: "left" }), ["SHED", 10, 300, "LEFT", 2400]);
  assert.deepEqual(roofed({ type: "flat" }), ["FLAT", 0, 0, 2400]);
  // A deep overhang on a steep roof lifts its eaves, so its edge stays 2.1m up.
  const steep = resolve(lot({ "carport:Cars": carport(2000, { type: "hip", pitch: 60, overhang: 1000 }) }));
  assert.equal(shape(steep).eaves, Math.ceil(2100 + 1000 * Math.tan(Math.PI / 3)));
});

test("a carport without a roof, or with a flat one, is the carport it was", () => {
  const placed = (roof) => { const { plan, bounds, offset } = resolve(lot({ "carport:Cars": carport(2000, roof) })).plans[0]; return { bounds, offset, furniture: plan.furniture, carport: plan.terraces[0].carport, posts: plan.terraces[0].roof.posts }; };
  const plain = placed();
  assert.deepEqual(roofed(), ["FLAT", 0, 0, 2400]);
  // Whatever its roof, its ground, its car and its posts stay where they are.
  for (const roof of [{ type: "flat" }, {}, { type: "hip" }, { type: "gable", overhang: 600 }]) assert.deepEqual(placed(roof), plain);
});

test("beside a house the roof ends at its ground, falls away from it and passes under its eaves", () => {
  assert.deepEqual(roofed({ type: "hip" }, 10500, true), ["HIP", 15.9, 0, 2400]);
  assert.deepEqual(roofed({}, 10500, true), ["SHED", 1.9, 0, "LEFT", 2400]);
  assert.deepEqual(roofed({}, 23700, true), ["SHED", 1.9, 0, "RIGHT", 2400]);
  // Clear of the house and its eaves it is as it is alone.
  assert.deepEqual(roofed({ type: "hip" }, 9000, true), ["HIP", 35, 300, 2400]);
  // Its top, the roof's thickness with it, is under the house's eaves.
  const { roof } = resolve(lot({ "carport:Cars": carport(10500, { type: "hip" }) }, true)).plans.find(({ name }) => name === "Cars").plan.terraces[0];
  assert.ok(roof.beside.length > 0 && roof.beside.every(({ limit }) => limit > 2400 + 150));
  // Placed from the house's corner it is the same.
  const from = resolve(lot({ "carport:Cars": { width: 3500, depth: 6000, from: "House.bottom_left", anchor: "bottom_right", at: [0, 0], surround: 500, roof: { type: "hip" } } }, true));
  assert.deepEqual([errors(from), brief(shape(from))], [[], ["HIP", 15.9, 0, 2400]]);
});

test("two carports side by side keep their eaves out of each other", () => {
  const pair = (second, first = { type: "gable" }, x = 5500) => resolve(lot({ "carport:Cars": carport(2000, first), "carport:Guests": carport(x, second) }));
  const overhangs = (plan) => [shape(plan).overhang, shape(plan, "Guests").overhang];
  assert.deepEqual(overhangs(pair({ type: "gable" })), [0, 0]);
  assert.deepEqual(overhangs(pair({ type: "gable" }, { type: "gable" }, 6100)), [300, 300]);
  assert.deepEqual(overhangs(pair(undefined, { type: "hip" })), [0, 0]);
  // One written keeps its own, and the other gives way.
  const written = pair({ type: "gable" }, { type: "gable", overhang: 300 }, 5900);
  assert.deepEqual([errors(written), overhangs(written)], [[], [300, 0]]);
  // Of two written, the later is told how far it may go.
  assert.deepEqual(errors(pair({ type: "gable", overhang: 300 }, { type: "gable", overhang: 300 }, 5900)), [["ROOF_OVERHANG_RANGE", "/plot:Lot/carport:Guests/roof",
    '"roof:…":{"overhang":300} takes the roof of Guests into the roof of Cars: there is room for 100 mm. Write "overhang":100 or less, or move Guests 200 mm away.']]);
});

test("what a carport's roof cannot be is told at the roof, with what to write", () => {
  const told = (roof, x = 2000, house = false) => errors(resolve(lot({ "carport:Cars": carport(x, roof) }, house)));
  const at = "/plot:Lot/carport:Cars/roof";
  assert.deepEqual(told({ type: "hip", overhang: 300 }, 10500, true), [["ROOF_OVERHANG_RANGE", at,
    '"roof:…":{"overhang":300} takes the roof of Cars into a wall of House: there is room for 0 mm. Write "overhang":0, or move Cars 300 mm away.']]);
  assert.deepEqual(told({ down: "right" }, 10500, true), [["ROOF_DOWN_TO_WALL", at,
    '"roof:…":{"down":"right"}: the right side of Cars is all along a wall of House, which would take the roof\'s rain. Write "down":"bottom", a side open to the air (open sides: bottom, top, left).']]);
  assert.deepEqual(told({ type: "hip", pitch: 80 }), [["ROOF_PITCH_RANGE", at, '"roof:…":{"pitch":80} is outside 5 to 60 degrees. Write "pitch":60.']]);
  assert.deepEqual(told({ overhang: 1500 }), [["ROOF_OVERHANG_RANGE", at,
    '"roof:…":{"overhang":1500} is more than 1000 mm: a roof over a carport reaches at most 1000 mm past its ground. Write "overhang":1000 or less, or make the "carport:…" larger.']]);
  assert.deepEqual(told({ type: "flat", pitch: 10 }).map(([code, pointer]) => [code, pointer]), [["CONFLICTING_PARAMETERS", at]]);
  assert.deepEqual(told({ type: "hip", down: "left" }).map(([code, pointer]) => [code, pointer]), [["CONFLICTING_PARAMETERS", at]]);
  assert.match(told({ type: "round" })[0][2], /"type" must be shed, flat, hip, or gable: shed is one slope \(the default\)/);
  for (const key of ["over", "covers", "gables"]) assert.deepEqual(told({ [key]: "Cars" }).map(([code, pointer]) => [code, pointer]), [["SCHEMA", `${at}/${key}`]]);
  // One carport, one roof; and it is written in the carport, not on the plot.
  const two = resolve(lot({ "carport:Cars": { ...carport(2000), "roof:1": { type: "hip" }, "roof:2": {} } }));
  assert.deepEqual(errors(two).map(([code, pointer]) => [code, pointer]), [["DUPLICATE_ROOF", "/plot:Lot/carport:Cars/roof:2"]]);
  const [[code, pointer, message]] = errors(resolve(lot({ "carport:Cars": carport(2000), "roof:1": { over: "Cars" } })));
  assert.deepEqual([code, pointer], ["SCHEMA", "/plot:Lot/roof:1"]);
  assert.match(message, /A carport's roof is written in the carport: "carport:Cars":\{\.\.\.,"roof":\{"type":"hip"\}\}/);
});

test("options pick a carport with its roof, or the roof alone", () => {
  const groups = { "group:Shelter": { default: "Hip" } };
  const whole = lot({ ...groups, "carport:Cars:Shelter:Hip": carport(2000, { type: "hip" }), "carport:Cars:Shelter:Gable": carport(2000, { type: "gable" }) });
  const alone = lot({ ...groups, "carport:Cars": { ...carport(2000), "roof:1:Shelter:Hip": { type: "hip" }, "roof:2:Shelter:Gable": { type: "gable" } } });
  for (const json of [whole, alone]) {
    assert.deepEqual([errors(resolve(json)), shape(resolve(json)).type], [[], "HIP"]);
    assert.equal(shape(resolve(json, { selection: ["Gable"] })).type, "GABLE");
  }
});

test("a carport's roof keeps its place when the plan is formatted or written from its lines", () => {
  assert.match(formatPlan(lot({ "carport:Cars": carport(2000, { type: "hip", pitch: 30 }) })), /"roof":\{"type":"hip","pitch":30\}/);
  const lines = 'VERSION 1.0\nPLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,24m),(0m,24m)]\nCARPORT NAME=Cars WIDTH=3.5m DEPTH=6m AT=(2m,9m)\nROOF OVER=Cars TYPE=HIP PITCH=30\n';
  assert.deepEqual(Object.values(linesToJson(lines)["plot:Lot"]["carport:Cars"]).at(-1), { type: "hip", pitch: 30 });
});
