// node --test modules/core/test/*.test.mjs (after npm run build) — PLANT (a potted plant), PLANTER, and FLOWERS, the vase on a TABLE.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyPatch, furnitureHeight, inferPlan, orientPlan, parsePlan, POTTED_PLANT_NAMES, POTTED_PLANT_TYPES, resolvePlan, tableFlowers, tokenizePlandl
} from "@plandl/core/internal";

/** A living room 5m x 4.5m between grid lines, beside a hall it opens to, with a window in its bottom wall. */
const home = (pieces, { window = {}, plot } = {}) => ({
  version: "1.0",
  ...(plot ? { "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], "gate:Gate": { edge: 1, offset: 6000 }, "building:Home": { plan: "Home", at: [5000, 9000] }, ...plot } } : {}),
  "plan:Home": {
    grid: { lines_x: [5000, 8000], lines_y: [4500] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], window: { wall: "bottom", offset: 1500, width: 2000, ...window }, ...pieces },
    "room:Hall": { x: [1, 2], y: [0, 1] },
    "opening:Hall-Living": { between: ["Hall", "Living"], width: 1000 },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 }
  }
});
const resolve = (json) => {
  const parsed = parsePlan(typeof json === "string" ? json : JSON.stringify(json));
  return resolvePlan(parsed.document, parsed.diagnostics);
};
const found = (...given) => resolve(home(...given)).diagnostics.map(({ code, message }) => `${code} ${message}`);
const only = (...given) => {
  const all = found(...given);
  assert.equal(all.length, 1, all.join("\n"));
  return all[0];
};
/** The first message of an error, whatever the ones that follow from it. */
const first = (...given) => found(...given)[0];
const piece = (plan, type) => plan.furniture.find((item) => item.type === type);

const plant = { wall: "left", offset: 100, padding: 100, width: 600 };
const table = { wall: "top", offset: 1500, padding: 1100, width: 1600 };

test("a plant of every type is round, as deep as it is wide, and checks clean", () => {
  for (const type of POTTED_PLANT_TYPES) {
    assert.deepEqual(found({ plant: { ...plant, type: type.toLowerCase() } }), [], type);
    const item = piece(resolve(home({ plant: { ...plant, type: type.toLowerCase() } })), "PLANT");
    assert.equal(item.width, 600);
    assert.equal(item.depth, 600);
    assert.equal(item.plantType ?? "LEAFY", type);
  }
  assert.equal(piece(resolve(home({ plant })), "PLANT").plantType, undefined);
});

test("a plant's height follows its type and its width, up to the type's most", () => {
  const height = (type, width) => furnitureHeight(piece(resolve(home({ plant: { ...plant, width, type } })), "PLANT"));
  assert.deepEqual(["leafy", "palm", "upright", "flowering"].map((type) => height(type, 400)), [720, 800, 1000, 560]);
  assert.deepEqual(["leafy", "palm", "upright", "flowering"].map((type) => height(type, 1500)), [1900, 2200, 1500, 900]);
});

test("a plant takes no depth, rotate or clearance, and the message says width", () => {
  assert.match(first({ plant: { ...plant, depth: 500 } }), /A plant is round: "width" is how far its leaves spread/);
  assert.match(first({ plant: { ...plant, clearance: 300 } }), /needs no clear floor round it/);
  assert.match(first({ plant: { ...plant, height: 1500 } }), /height follows its "type" and "width"/);
  assert.match(first({ plant: { ...plant, rotate: 45 } }), /round.*Remove "rotate"/);
  const deep = first({ plant: { wall: "left", offset: 100, padding: 4000, width: 1500 } });
  assert.match(deep, /"width"/);
  assert.doesNotMatch(deep, /"depth"/);
});

test("a plant's own name is told its type, as a type and as a kind", () => {
  for (const [name, type] of Object.entries(POTTED_PLANT_NAMES)) {
    const written = name.toLowerCase();
    if (POTTED_PLANT_TYPES.includes(name)) continue;
    assert.match(first({ plant: { ...plant, type: written } }), new RegExp(`Write "type":"${type.toLowerCase()}"`), name);
  }
  assert.match(first({ "monstera:1": plant }), /A potted plant such as a monstera is written "plant":\{.*"type":"leafy"\}/);
  assert.match(first({ orchid: plant }), /such as an orchid is written .*"type":"flowering"/);
  assert.match(first({ plant: { ...plant, type: "leavy" } }), /Did you mean leafy\?/);
});

test("other words for a plant or flowers in a room say what to write", () => {
  for (const word of ["houseplant", "potted_plant"]) assert.match(first({ [word]: plant }), /A potted plant is written "plant":\{/, word);
  assert.match(first({ planter_box: plant }), /A long box of plants is written "planter":\{/);
  assert.match(first({ vase: plant }), /write "flowers":true on the table/);
  assert.match(first({ flowers: true }), /not an object\. For a vase of flowers write "flowers":true on the table/);
  // Written whole, flowers and trees are a garden's: indoors they are misplaced, and told what stands there instead.
  for (const word of ["flowers", "flowers:1"]) assert.match(first({ [word]: plant }), /^MISPLACED_FIXTURE .*write "flowers":true on a "table:…" for a vase/, word);
  for (const word of ["tree", "bush"]) assert.match(first({ [word]: plant }), /^MISPLACED_FIXTURE .*or write a "plant:…", which stands in a pot/, word);
  assert.match(first({ table: { ...table, vase: true } }), /"flowers":true on the table/);
  assert.match(first({ desk: { wall: "left", offset: 200, width: 1200, flowers: true } }), /stands on a table only/);
  assert.match(first({ table: { ...table, flowers: "roses" } }), /write "flowers":true or "flowers":false/);
  assert.match(first({}, { plot: { plant: { at: [2000, 2000], width: 600 } } }), /A potted plant stands in a building's plan/);
});

test("a plant or planter may stand before any window, but not where curtains hang", () => {
  const under = { wall: "bottom", offset: 2000, width: 600 };
  const long = { wall: "bottom", offset: 2000, width: 900 };
  for (const window of [{}, { tall: true }, { tall: "ceiling" }]) {
    assert.deepEqual(found({ plant: under }, { window }), []);
    assert.deepEqual(found({ planter: long }, { window }), []);
  }
  assert.match(only({ plant: under }, { window: { tall: true, curtains: true } }), /^CURTAINS_BLOCKED The potted plant/);
  assert.deepEqual(found({ plant: { ...under, padding: 150 } }, { window: { tall: true, curtains: true } }), []);
  // A cabinet there is still in the tall window's way.
  assert.match(found({ cabinet: long }, { window: { tall: true } }).join("\n"), /CLEARANCE_BLOCKED/);
});

test("a plant is in the way of an opening, another piece and its clearance", () => {
  assert.match(only({ plant: { wall: "right", offset: 300, width: 600 } }), /^CLEARANCE_BLOCKED The potted plant in Living stands in front of the opening/);
  assert.match(only({ plant, sofa: { wall: "left", offset: 100, width: 2000 } }), /^FURNITURE_OVERLAP/);
  assert.match(only({ sofa: { wall: "left", offset: 100, width: 2000 }, plant: { ...plant, offset: 700, padding: 1100 } }), /^CLEARANCE_BLOCKED The potted plant in Living is 200 mm from the front of the sofa/);
  // Its corners are round: one tucked beside a sofa's arm takes no more than its circle.
  assert.deepEqual(found({ sofa: { wall: "left", offset: 100, width: 2000 }, plant: { ...plant, offset: 2150 } }), []);
});

test("a planter is a box 300mm deep that turns and stands end-on", () => {
  const item = piece(resolve(home({ planter: { wall: "left", offset: 100, width: 900 } })), "PLANTER");
  assert.deepEqual([item.width, item.depth], [900, 300]);
  assert.deepEqual(found({ planter: { wall: "top", offset: 2000, width: 300, depth: 1200 } }), []);
  assert.deepEqual(found({ planter: { wall: "top", offset: 2000, padding: 500, width: 900, rotate: 30 } }), []);
});

test("flowers stand on any table, take no floor and give no warning", () => {
  for (const extra of [{}, { shape: "round", width: 1000 }, { shape: "oval", width: 1700 }, { type: "coffee" }, { rotate: 20, padding: 1300 }]) {
    const without = resolve(home({ table: { ...table, ...extra } }));
    const with_ = resolve(home({ table: { ...table, ...extra, flowers: true } }));
    assert.deepEqual(with_.diagnostics.map(({ code }) => code), without.diagnostics.map(({ code }) => code));
    assert.equal(piece(with_, "TABLE").flowers, true);
    assert.deepEqual(piece(with_, "TABLE").footprint, piece(without, "TABLE").footprint);
  }
  assert.equal(piece(resolve(home({ table: { ...table, flowers: false } })), "TABLE").flowers, undefined);
  const garden = resolve(home({}, { plot: { table: { at: [3000, 3000], width: 1600, flowers: true }, flowers: { at: [15000, 3000], width: 2000 } } }));
  assert.deepEqual(garden.diagnostics.filter(({ severity }) => severity === "error"), []);
  // The vase is no wider than the table allows.
  assert.equal(tableFlowers(1600, 900), 300);
  assert.ok(tableFlowers(900, 400) < 200);
});

test("turned and mirrored plans keep their plants and flowers", () => {
  const source = JSON.stringify(home({ plant: { ...plant, type: "palm" }, planter: { wall: "left", offset: 2500, width: 900 }, table: { ...table, flowers: true } }));
  for (const [quarters, mirror] of [[1, false], [2, true], [0, true]]) {
    const turned = resolve(orientPlan(source, quarters, mirror));
    assert.deepEqual(turned.diagnostics, []);
    assert.equal(piece(turned, "PLANT").plantType, "PALM");
    assert.equal(piece(turned, "PLANT").width, 600);
    assert.equal(piece(turned, "TABLE").flowers, true);
    assert.ok(piece(turned, "PLANTER"));
  }
});

test("a patch adds and removes flowers and changes a plant", () => {
  const source = JSON.stringify(home({ plant, table }));
  const patch = { "plan:Home": { "room:Living": { plant: { type: "upright" }, table: { flowers: true } } } };
  const once = applyPatch(source, JSON.stringify(patch));
  assert.deepEqual(once.diagnostics, []);
  assert.deepEqual(once.changes.map(({ change, pointer, fields }) => `${change} ${pointer} ${fields}`).sort(), [
    "changed /plan:Home/room:Living/plant type", "changed /plan:Home/room:Living/table flowers"
  ]);
  const plan = resolve(once.source);
  assert.equal(piece(plan, "PLANT").plantType, "UPRIGHT");
  assert.equal(piece(plan, "TABLE").flowers, true);
  const back = applyPatch(once.source, JSON.stringify({ "plan:Home": { "room:Living": { plant: null, table: { flowers: null } } } }));
  assert.deepEqual(back.changes.map(({ change }) => change).sort(), ["changed", "removed"]);
  assert.equal(piece(resolve(back.source), "TABLE").flowers, undefined);
});

test("infer writes a planter's depth and none for a plant, and leaves flowers as they are", () => {
  const source = JSON.stringify(home({ plant, planter: { wall: "left", offset: 2500, width: 900 }, table: { ...table, flowers: true } }));
  const living = JSON.parse(inferPlan(source).source)["plan:Home"]["room:Living"];
  assert.deepEqual(living.plant, plant);
  assert.deepEqual(living.planter.inferred, { depth: 300 });
  assert.equal(living.table.flowers, true);
});

test("a table's flowers are highlighted as a parameter, a plot's as a kind", () => {
  const kinds = (source) => tokenizePlandl(source).filter(({ text }) => /flowers/.test(text)).map(({ kind }) => kind);
  assert.deepEqual(kinds('"table":{"width":1600,"flowers":true}'), ["attribute"]);
  assert.deepEqual(kinds('"flowers":{"at":[1000,1000],"width":2000}'), kinds('"bush":{"at":[1000,1000]}'.replace("bush", "flowers")));
  assert.deepEqual(kinds('"flowers:1":{"at":[1000,1000],"width":2000}'), ["furniture"]);
});
