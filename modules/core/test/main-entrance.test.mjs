// node --test modules/core/test/main-entrance.test.mjs (after npm run build) — "entrance":true on a door: the main
// entrance of a building with several doors outside, for the paths of a plot and the routes through the house.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, resolveSource } from "@plandl/core/internal";

/**
 * A 10 x 5m house whose hall has a front door 1000mm wide onto a porch at the bottom and a glass door 1800mm wide onto
 * a terrace at the top: without a mark the wider one is taken.
 */
const house = (front = {}, back = {}, more = {}) => ({
  grid: { lines_x: [4000, 10000], lines_y: [1500, 6500, 9500] },
  "room:Hall": { type: "circulation", x: [0, 1], y: [1, 2] },
  "room:Living": { type: "living", x: [1, 2], y: [1, 2], window: { wall: "right", offset: 1000, width: 2000 } },
  "terrace:Porch": { x: [0, 1], y: [0, 1], steps: { wall: "bottom" } },
  "terrace:Terrace": { x: [0, 2], y: [2, 3], steps: { wall: "top" } },
  "door:Porch-Hall": { between: ["Porch", "Hall"], at: "center", width: 1000, ...front },
  "door:Terrace-Hall": { between: ["Terrace", "Hall"], at: "center", width: 1800, leaves: 2, glass: true, ...back },
  "door:Hall-Living": { between: ["Hall", "Living"], width: 900 },
  ...more
});
const MAIN = { entrance: true };
const file = (plan) => JSON.stringify({ version: "1.0", "plan:House": plan });
const lot = (plan, building = {}) => JSON.stringify({
  version: "1.0",
  "plot:Lot": {
    points: [[0, 0], [30000, 0], [30000, 30000], [0, 30000]],
    "gate:Front": { edge: 1 },
    "building:House": { plan: "House", at: [9000, 9000], ...building },
    "path:Walk": { from: "Front", to: "House" }
  },
  "plan:House": plan
});
const resolve = (source) => resolveSource(source).plan;
const found = (source, ...codes) => resolve(source).diagnostics.filter(({ code }) => codes.includes(code));
const errors = (source) => resolve(source).diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => [code, message]);
const side = (source) => {
  assert.deepEqual(errors(source), []);
  const { entrance } = resolve(source).sockets.find(({ name }) => name === "House");
  assert.equal(entrance.door, true);
  return entrance.side;
};

test("a plot's path leads to the door marked as the main entrance, a narrower one too", () => {
  assert.equal(side(lot(house())), "TOP");
  assert.equal(side(lot(house(MAIN))), "BOTTOM");
  assert.equal(side(lot(house({}, MAIN))), "TOP");
  assert.equal(side(lot(house({ entrance: false }))), "TOP");
});

test("the mark counts for more than the side the building's \"entrance\" names, and turns with the building", () => {
  assert.equal(side(lot(house(), { entrance: "bottom" })), "BOTTOM");
  assert.equal(side(lot(house({}, MAIN), { entrance: "bottom" })), "TOP");
  assert.equal(side(lot(house(MAIN), { rotate: 90 })), side(lot(house(), { rotate: 90, entrance: side(lot(house(MAIN), { rotate: 90 })).toLowerCase() })));
  assert.notEqual(side(lot(house(MAIN), { rotate: 180 })), side(lot(house(MAIN))));
});

test("a marked door into a living room counts for more than a hall's", () => {
  const door = (more = {}) => house({}, {}, { "door:outside-Living": { between: ["outside", "Living"], side: "bottom", width: 900, ...more } });
  assert.equal(side(lot(door())), "TOP");
  assert.equal(side(lot(door(MAIN))), "BOTTOM");
});

test("the routes through the house start at the marked door", () => {
  // Bed is entered from Living: from the hall's front door that is crossing a day room, from Living's it is not.
  const plan = (hall, living) => ({
    grid: { lines_x: [3000, 8000, 12000], lines_y: [5000] },
    "room:Hall": { type: "circulation", x: [0, 1], y: [0, 1] },
    "room:Living": { type: "living", x: [1, 2], y: [0, 1] },
    "room:Bed": { type: "bedroom", x: [2, 3], y: [0, 1] },
    "room:Bed2": { type: "bedroom", x: [0, 1], y: [1, 2] },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900, ...hall },
    "door:outside-Living": { between: ["outside", "Living"], side: "bottom", width: 900, ...living },
    "door:Hall-Living": { between: ["Hall", "Living"], width: 900 },
    "door:Living-Bed": { between: ["Living", "Bed"], width: 900 },
    "door:Hall-Bed2": { between: ["Hall", "Bed2"], width: 900 }
  });
  const upright = (hall, living) => { const each = plan(hall, living); each.grid.lines_y.push(9000); return file(each); };
  const crossed = (source) => found(source, "PRIVATE_THROUGH_DAY_ROOM").map(({ message }) => /\(([^)]*)\)/.exec(message)[1]);
  assert.deepEqual(errors(upright({}, {})), []);
  assert.deepEqual(crossed(upright({}, {})), ["Hall > Living > Bed"]);
  assert.deepEqual(crossed(upright(MAIN, {})), crossed(upright({}, {})));
  assert.deepEqual(crossed(upright({}, MAIN)), []);
});

test("a building has one main entrance", () => {
  const [[code, message], ...more] = errors(file(house(MAIN, MAIN)));
  assert.equal(code, "SEVERAL_ENTRANCES");
  assert.deepEqual(more, []);
  assert.match(message, /second main entrance/);
  assert.match(message, /leave "entrance":true on the door people come in by/);
  // Two options that are never picked together may each have one.
  const { "door:Porch-Hall": front, "door:Terrace-Hall": back, ...rest } = house(MAIN, MAIN);
  assert.deepEqual(errors(file({ ...rest, "group:Way": { default: "Front" }, "door:Porch-Hall:Way:Front": front, "door:Terrace-Hall:Way:Back": back })), []);
});

test("a marked door that leads nowhere outside is said, and another is taken", () => {
  const inner = house({}, {}, { "door:Hall-Living": { between: ["Hall", "Living"], width: 900, ...MAIN } });
  const [warning] = found(file(inner), "ENTRANCE_NOT_OUTSIDE");
  assert.equal(warning.severity, "warning");
  assert.match(warning.message, /nobody comes in by it/);
  assert.equal(side(lot(inner)), "TOP");
  for (const plan of [house(), house(MAIN), house({}, MAIN)]) assert.deepEqual(found(file(plan), "ENTRANCE_NOT_OUTSIDE"), []);
});

test("what is no door for people, or another word for it, is refused with what to write", () => {
  const [[code, message]] = errors(file(house({ main: true })));
  assert.equal(code, "SCHEMA");
  assert.match(message, /The main entrance is marked on its door: "entrance":true\./);
  assert.match(errors(file(house({ type: "sectional", entrance: true })))[0][1], /garage door, for cars/);
  assert.equal(errors(file(house({ entrance: "bottom" })))[0][0], "INVALID_PARAMETER");
  const opening = { ...house(), "opening:Porch-Hall": { between: ["Porch", "Hall"], width: 900, entrance: true } };
  delete opening["door:Porch-Hall"];
  assert.equal(errors(file(opening))[0][0], "SCHEMA");
});

test("the mark is kept when a plan is formatted, and in the resolved plan", () => {
  assert.match(formatPlan(JSON.parse(file(house(MAIN)))), /"entrance":\s*true/);
  const marked = resolve(file(house(MAIN))).openings.filter(({ entrance, inferred }) => entrance && !inferred);
  assert.deepEqual(marked.map(({ width }) => width), [1000]);
});
