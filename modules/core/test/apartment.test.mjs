// node --test modules/core/test/apartment.test.mjs (after npm run build) — "apartment":{"level":6}, one home in a building
// of many: its front door opens onto a corridor, its terraces are balconies, and it has no roof and no land.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, inferPlan, orientPlan, planSchema, resolveSource, SPEC_VERSION, SUPPORTED_VERSIONS, validatePlan } from "@plandl/core";
import { apartmentCorridors, corridorDoors, enclosedCourtyards, roofOutlines, shaftStacks } from "@plandl/core/geometry";

/** A studio with a hall, a loggia under its window and its front door on top. */
const studio = () => ({
  version: "1.1",
  "plan:Flat": {
    apartment: { level: 6 },
    grid: { lines_x: [1400, 7400], lines_y: [1500, 6000] },
    "room:Hall": { type: "circulation", x: [0, 1], y: [1, 2] },
    "room:Studio": {
      x: [1, 2], y: [1, 2],
      window: { wall: "bottom", offset: 500, width: 2400, tall: true },
      door: { wall: "bottom", offset: 500, width: 900, glass: true, opening: "outward" }
    },
    "terrace:Loggia": { x: [1, 2], y: [0, 1], railing: { type: "glass" } },
    "door:Front": { between: ["outside", "Hall"], side: "top", width: 1000 },
    "door:Hall-Studio": { between: ["Hall", "Studio"], width: 900 }
  }
});
/** The studio with `change` made to its plan, resolved. */
const resolved = (change = () => {}, file = () => {}) => {
  const json = studio();
  change(json["plan:Flat"]);
  file(json);
  return resolveSource(JSON.stringify(json)).plan;
};
const codes = (plan, severity) => plan.diagnostics.filter((each) => !severity || each.severity === severity).map(({ code }) => code);
const found = (plan, code) => plan.diagnostics.find((each) => each.code === code);

test("an apartment checks with nothing to say, with a level or without one", () => {
  const plan = resolved();
  assert.deepEqual(plan.diagnostics, []);
  assert.equal(plan.apartment.level, 6);
  assert.equal(resolved((flat) => { flat.apartment = {}; }).apartment.level, 4);
  assert.equal(resolved((flat) => { delete flat.apartment; }).apartment, undefined);
});

test("apartments came in 1.1: a plan that says 1.0, or nothing, says what to write", () => {
  assert.equal(SPEC_VERSION, "1.1");
  assert.deepEqual(SUPPORTED_VERSIONS, ["1.0", "1.1"]);
  for (const change of [(json) => { json.version = "1.0"; }, (json) => { delete json.version; }]) {
    const plan = resolved(undefined, change);
    assert.deepEqual(codes(plan), ["VERSION_TOO_OLD"]);
    assert.match(plan.diagnostics[0].message, /Write "version":"1\.1"/);
    assert.equal(plan.diagnostics[0].location.pointer, "/plan:Flat/apartment");
  }
  // A house reads the same under both, and one with no version is still read as 1.0.
  const house = (version) => resolved((flat) => { delete flat.apartment; }, (json) => { if (version) json.version = version; else delete json.version; });
  assert.deepEqual({ ...house("1.0"), version: "" }, { ...house("1.1"), version: "" });
  assert.equal(house().version, "1.0");
  assert.match(found(house(), "MISSING_VERSION").message, /"version":"1\.0"/);
  assert.deepEqual(codes(resolved(undefined, (json) => { json.version = "1.2"; }), "error"), ["UNSUPPORTED_VERSION"]);
});

test("\"level\" is a whole number of storeys, from the street up", () => {
  for (const level of [0, 1, 200]) assert.equal(resolved((flat) => { flat.apartment.level = level; }).apartment.level, level);
  for (const level of [-1, 2.5, 201, "6", true]) {
    const plan = resolved((flat) => { flat.apartment.level = level; });
    assert.ok(codes(plan, "error").length > 0, String(level));
    assert.match(plan.diagnostics[0].message, /whole number/, String(level));
  }
  const named = resolved((flat) => { flat["apartment:A"] = flat.apartment; delete flat.apartment; });
  assert.deepEqual(codes(named, "error"), ["SCHEMA"]);
});

test("the level moves nothing in the plan", () => {
  const plain = ({ apartment: _, ...plan }) => plan;
  assert.deepEqual(plain(resolved((flat) => { flat.apartment.level = 10; })), plain(resolved((flat) => { flat.apartment.level = 30; })));
});

test("what an apartment does not have is an error at it, which says what to do", () => {
  const house = { "room:Store": { type: "utility", x: [0, 1], y: [0, 1] }, "door:Hall-Store": { between: ["Hall", "Store"], width: 800 } };
  for (const [change, pointer, words] of [
    [(flat) => { flat.roof = { type: "flat" }; }, "roof", /no "roof/],
    [(flat) => { flat["roof:1"] = { over: "Loggia" }; }, "roof:1", /no "roof/],
    [(flat) => { Object.assign(flat, house); flat["room:Store"].type = "garage"; }, "room:Store", /no garage/],
    [(flat) => { flat["terrace:Loggia"].steps = { wall: "bottom" }; }, "terrace:Loggia/steps", /no outside "steps"/],
    [(flat) => { flat["door:Front"].steps = 2; }, "door:Front", /no outside steps/]
  ]) {
    const error = resolved(change).diagnostics.find(({ code }) => code === "APARTMENT_PART");
    assert.ok(error, pointer);
    assert.equal(error.severity, "error");
    assert.equal(error.location.pointer, `/plan:Flat/${pointer}`);
    assert.match(error.message, words);
  }
});

test("a plot has no apartment on it", () => {
  const plan = resolved(undefined, (json) => {
    json["plot:Lot"] = { points: [[0, 0], [30000, 0], [30000, 30000], [0, 30000]], "building:Home": { plan: "Flat", at: [9000, 9000] } };
  });
  assert.match(found(plan, "APARTMENT_PART").message, /Flat is an apartment/);
});

test("its front door is the way in, and a balcony or a glass door over the street is none", () => {
  const only = resolved((flat) => { delete flat["door:Front"]; });
  assert.match(found(only, "NO_ENTRANCE").message, /corridor.*"between":\["outside","Hall"\]/);
  // In a house the same terrace is the ground, and a way in over it if it has no railing.
  assert.ok(!codes(resolved((flat) => { delete flat["door:Front"]; delete flat.apartment; delete flat["terrace:Loggia"].railing; })).includes("NO_ENTRANCE"));
  const glass = resolved((flat) => { flat["door:Front"].glass = true; });
  assert.ok(codes(glass).includes("NO_ENTRANCE"));
  assert.deepEqual(resolved((flat) => { Object.assign(flat["door:Front"], { glass: true, entrance: true }); }).diagnostics, []);
  const marked = resolved((flat) => { delete flat["room:Studio"].door; flat["door:Studio-Loggia"] = { between: ["Studio", "Loggia"], width: 900, glass: true, entrance: true }; });
  assert.match(found(marked, "ENTRANCE_NOT_OUTSIDE").message, /corridor/);
});

test("a glass door with nothing outside has a guard, and may not open out over it, but for one at the street", () => {
  const french = (level, opening) => resolved((flat) => {
    flat.apartment.level = level;
    flat["room:Studio"]["door:2"] = { wall: "right", offset: 1500, width: 900, glass: true, ...(opening ? { opening } : {}) };
  });
  const door = (plan) => plan.openings.find((opening) => opening.wall === "Studio_RIGHT");
  assert.equal(door(french(6)).drop, true);
  assert.deepEqual(codes(french(6)), []);
  assert.deepEqual(codes(french(6, "outward")), ["DOOR_OVER_DROP"]);
  assert.equal(door(french(0, "outward")).drop, undefined);
  assert.deepEqual(codes(french(0, "outward")), []);
  // The front door may open out into the corridor.
  assert.deepEqual(codes(resolved((flat) => { flat["door:Front"].opening = "outward"; })), []);
});

test("a window in the front door's wall looks into the corridor", () => {
  const into = (wall) => resolved((flat) => { flat["room:Studio"]["window:2"] = { wall, offset: 1500, width: 900 }; delete flat["room:Studio"].window; flat["room:Studio"]["window:1"] = { wall: "bottom", offset: 500, width: 2400, tall: true }; });
  assert.equal(found(into("top"), "CORRIDOR_WINDOW").location.pointer, "/plan:Flat/room:Studio/window:2");
  assert.deepEqual(codes(into("right")), []);
  // A second solid door is another way to the corridor.
  const two = resolved((flat) => { flat["room:Studio"]["door:2"] = { wall: "top", offset: 2000, width: 900 }; });
  assert.deepEqual(codes(two), []);
  assert.equal(corridorDoors(two).length, 2);
});

test("grass and trees are for the ground: a balcony has pots", () => {
  const garden = (level) => resolved((flat) => {
    flat.apartment.level = level;
    Object.assign(flat["terrace:Loggia"], { type: "garden", bush: { wall: "left", offset: 100, padding: 100, width: 600 } });
  });
  assert.deepEqual(codes(garden(3)).toSorted(), ["BALCONY_GARDEN", "MISPLACED_FIXTURE"]);
  assert.match(found(garden(3), "MISPLACED_FIXTURE").message, /"plant/);
  assert.deepEqual(codes(garden(0)), []);
  assert.deepEqual(codes(resolved((flat) => { flat["terrace:Loggia"].plant = { wall: "left", offset: 100, padding: 100, width: 500 }; })), []);
});

test("an apartment on two floors has storeys, its balcony and upper floor held by the building", () => {
  const duplex = (flat) => {
    const { apartment, grid, ...parts } = flat;
    for (const key of Object.keys(flat)) delete flat[key];
    Object.assign(flat, {
      apartment, grid: { lines_x: [1400, 7400, 9400], lines_y: [1900, 6000] },
      "storey:Lower": { level: 0, height: 2800, ...parts, "stair:Stair": { x: [2, 3], y: [1, 2], up: "top" }, "opening:Studio-Stair": { between: ["Studio", "Stair"], width: 900, side: "bottom" } },
      "storey:Upper": { level: 1, height: 2800, "room:Attic": { x: [0, 2], y: [0, 2] }, "opening:Attic-Stair": { between: ["Attic", "Stair"], width: 900, at: "end" } }
    });
    delete flat["storey:Lower"]["opening:Studio-Stair"].side;
  };
  const plan = resolved(duplex);
  assert.deepEqual(codes(plan, "error"), []);
  for (const code of ["UNSUPPORTED_ROOM", "BALCONY_UNSUPPORTED", "NO_ENTRANCE"]) assert.ok(!codes(plan).includes(code), code);
  const below = resolved((flat) => { duplex(flat); flat["storey:Cellar"] = { level: -1, height: 2500, "room:Cellar": { x: [0, 1], y: [0, 1] } }; });
  assert.match(found(below, "APARTMENT_PART").message, /no basement/);
});

test("no roof is over it, its balcony is no courtyard, and a chimney stops at the ceiling", () => {
  const plan = resolved((flat) => { flat["room:Studio"].vent = { wall: "top", offset: 2500, width: 300 }; });
  assert.deepEqual(roofOutlines(plan), []);
  assert.equal(enclosedCourtyards(plan).size, 0);
  const [stack] = shaftStacks(plan);
  assert.equal(stack.top, stack.exit);
});

test("the corridor is drawn outside the front door, clear of the apartment itself", () => {
  const [corridor, ...rest] = apartmentCorridors(resolved());
  assert.equal(rest.length, 0);
  assert.equal(corridor.side, "TOP");
  const door = corridorDoors(resolved())[0];
  const [from, to] = [Math.min(door.start.x, door.end.x), Math.max(door.start.x, door.end.x)];
  assert.ok(corridor.from < from && corridor.to > to);
  assert.equal(corridor.near, 6000 + 350);
  assert.equal(corridor.far, 6000 + 350 + 1600);
  // A room that stands out beside the door ends it there.
  const beside = apartmentCorridors(resolved((flat) => { flat.grid.lines_y = [1500, 6000, 7600]; flat["room:Studio"].y = [1, 3]; }))[0];
  assert.equal(beside.to, 1400 - 350);
  // A house has none.
  assert.deepEqual(apartmentCorridors(resolved((flat) => { delete flat.apartment; })), []);
});

test("turned, mirrored and inferred, it is still an apartment", () => {
  const json = studio();
  json["plan:Flat"].apartment.note = "On the sixth floor";
  const source = formatPlan(json);
  for (const [turns, mirror] of [[1, false], [2, true], [3, false]]) {
    const turned = orientPlan(source, turns, mirror);
    assert.deepEqual(JSON.parse(turned)["plan:Flat"].apartment, { note: "On the sixth floor", level: 6 });
    assert.deepEqual(resolveSource(turned).plan.diagnostics, []);
  }
  assert.deepEqual(JSON.parse(inferPlan(source).source)["plan:Flat"].apartment, { note: "On the sixth floor", level: 6 });
  assert.deepEqual(resolveSource(inferPlan(source).source).plan.diagnostics, []);
});

test("the schema takes an apartment", () => {
  assert.deepEqual(validatePlan(studio()), []);
  assert.equal(planSchema().$defs.plan.properties.apartment.properties.level.type, "integer");
  const wrong = studio();
  wrong["plan:Flat"].apartment.floor = 6;
  assert.match(validatePlan(wrong)[0].message, /floor is not allowed here.*level/);
});
