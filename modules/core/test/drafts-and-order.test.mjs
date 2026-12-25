// What 1.x promises of every plan: the order of its keys means nothing, and what is wrong with one is said once, in
// JSON's words. Tried on every test plan, whole and broken.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { parsePlan, resolvePlan } from "@plandl/core";

// A folder of other plans to try, such as a plandl.org checkout's examples: PLANS=../plandl.org/examples node --test <this file>
const folders = process.env.PLANS ? [pathToFileURL(`${process.env.PLANS}/`)] : ["./plans/", "./main-only/"].map((folder) => new URL(folder, import.meta.url));
// A plot with houses in files of their own needs a finder: scripts/cli-features.test.mjs reads such a one.
const plans = folders.flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith(".plandl.json") && !name.startsWith("site-three"))
  .map((name) => [name, JSON.parse(readFileSync(new URL(name, folder), "utf8"))]));

function resolve(json) {
  const parsed = parsePlan(JSON.stringify(json));
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const reorder = (value, sort) => isObject(value) ? Object.fromEntries(sort(Object.keys(value)).map((key) => [key, reorder(value[key], sort)])) : value;
const ORDERS = {
  "in alphabetical order": (keys) => keys.sort(),
  "shortest first, as PostgreSQL's jsonb keeps them": (keys) => keys.sort((a, b) => a.length - b.length || (a < b ? -1 : 1)),
  "back to front": (keys) => keys.reverse()
};

/** Where everything stands: each space, piece and opening with its lengths, and nothing of where it is written. */
function standing(plan) {
  const rest = (value) => Array.isArray(value) ? value.map(rest)
    : isObject(value) ? Object.fromEntries(Object.entries(value).filter(([key]) => !["location", "json", "openingIndex", "inWindow"].includes(key)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, each]) => [key, rest(each)]))
      : typeof value === "number" ? Math.round(value * 100) / 100 : value;
  const list = (items, take) => (items ?? []).map((item) => JSON.stringify(rest(take(item)))).sort();
  // Which polygon of a compound is written first says nothing about where it lies.
  const space = ({ name, type, roomType, x, y, bounds, area, innerDimensions, wallLengths, storey, stair }) => ({ name, type, roomType, x, y, bounds, area, innerDimensions, wallLengths, storey, stair });
  return {
    spaces: list([...plan.rooms, ...plan.terraces, ...plan.stairs, ...plan.voids], space),
    furniture: list(plan.furniture, ({ type, wall, offset, width, depth, footprint, storey }) => ({ type, wall, offset, width, depth, footprint, storey })),
    openings: list(plan.openings, ({ type, wall, offset, width, start, end, swing, storey }) => ({ type, wall, offset, width, start, end, swing, storey })),
    storeys: (plan.storeys ?? []).map(({ name, elevation, height }) => ({ name, elevation, height })),
    codes: plan.diagnostics.map(({ code }) => code).sort()
  };
}

test("a plan's keys in any order are the same plan", () => {
  for (const [name, json] of plans) {
    const as = standing(resolve(json));
    assert.ok(as.spaces.length > 0 || Object.keys(json).some((key) => key.startsWith("plot:")), name);
    for (const [order, sort] of Object.entries(ORDERS)) assert.deepEqual(standing(resolve(reorder(json, sort))), as, `${name} with its keys ${order}`);
  }
});

const VALUES = [0, -5, 1.5, 99999, "nonsense", "Nowhere", "TOP", true, null, [], [1, 0], ["Living", "Nowhere"], {}, ""];
const pathsOf = (value, at = []) => Object.entries(value).flatMap(([key, each]) => [[...at, key], ...(isObject(each) ? pathsOf(each, [...at, key]) : [])]);
// Words in capitals that are no part of the language, and the names the examples give in them.
const SHOUTED = /(?<![\w"])(?!(?:WC|TV|LED|JSON|SUV|UK|US|NKBA|IRC)\b)[A-Z][A-Z_]*[A-Z](?![\w"])/;
const LEFTOVER = /\b[A-Z][A-Z_]*=|\[object|\bundefined\b|\bNaN\b|\bidentifier\b|\bunitless\b/;

test("a broken plan never throws, and no message speaks of the compiler's lines", () => {
  let tried = 0;
  for (const [name, json] of plans) {
    const paths = pathsOf(json).filter((path) => path.length > 1);
    // Every 7th key: enough to meet each kind of object, in a few seconds.
    for (let index = name.length % 7; index < paths.length; index += 7) {
      const path = paths[index];
      const broken = structuredClone(json);
      const holder = path.slice(0, -1).reduce((value, key) => value[key], broken);
      const value = VALUES[(tried += 1) % (VALUES.length + 1)];
      if (value === undefined) delete holder[path.at(-1)];
      else holder[path.at(-1)] = value;
      const where = `${name} /${path.join("/")} = ${JSON.stringify(value)}`;
      for (const { code, message } of resolve(broken).diagnostics) {
        const own = message.replace(/"[^"]*"/g, "\"\"");
        assert.doesNotMatch(message, LEFTOVER, `${where}: ${code}`);
        assert.doesNotMatch(own, SHOUTED, `${where}: ${code}`);
      }
    }
  }
  assert.ok(tried > 200, `${tried} broken plans`);
});

const plan = (parts) => ({ version: "1.0", "plan:House": { grid: { lines_x: [4000], lines_y: [4000] }, ...parts } });
const errors = (json) => resolve(json).diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => [code, message]);
const room = { type: "living", x: [0, 1], y: [0, 1] };

test("what fails is reported, not everything that follows from it", () => {
  const door = { "door:outside-Living": { between: ["outside", "Living"], side: "bottom", width: 900 } };
  const badGrid = errors({ version: "1.0", "plan:House": { grid: { lines_x: [4000, 3000], lines_y: [4000] }, "room:Living": room, ...door } });
  assert.deepEqual(badGrid.map(([code]) => code), ["GRID_LINE_ORDER"]);
  const badRoom = errors(plan({ "room:Living": { ...room, x: [0, 7] }, ...door }));
  assert.equal(badRoom.length, 1, JSON.stringify(badRoom));
});

test("what the drafts of 1.0 wrote another way is answered with how to write it", () => {
  const inBath = (piece) => plan({ "room:Bath": { x: [0, 1], y: [0, 1], ...piece } });
  const first = (json) => errors(json)[0][1];
  assert.match(first(inBath({ shower: { wall: "top", offset: 0, width: 900, quadrant: "end" } })), /Write "shape":"quadrant","corner":"end"\./);
  assert.match(first(inBath({ shower: { wall: "top", offset: 0, width: 1200, walk_in: "start" } })), /Write "shape":"walk_in","entry":"start"\./);
  // A shower's "corner" alone was one entered at its corner, not a quadrant.
  assert.match(first(inBath({ shower: { wall: "top", offset: 0, width: 900, corner: "start" } })), /write "shape":"corner_entry","corner":"start", or remove "corner"/);
  assert.match(first(inBath({ bathtub: { wall: "top", offset: 0, width: 1400, corner: "end" } })), /write "shape":"quadrant","corner":"end"/);
  assert.match(first(inBath({ bathtub: { wall: "top", offset: 0, width: 1400, pentagon: "start" } })), /Write "shape":"pentagon","corner":"start"\./);
  assert.match(first({ version: "1.0", "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], "pool:Pool": { size: [8000, 4000], at: [2000, 2000] } } }), /Write "width":8000,"depth":4000\./);
  assert.match(first(plan({ "storey:Cellar": { basement: true, "room:Store": { x: [0, 1], y: [0, 1] } } })), /write "level":-1 instead of "basement":true/);
});
