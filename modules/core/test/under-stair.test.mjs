// node --test modules/core/test/under-stair.test.mjs (after npm run build) — rooms under a stair's higher flights.
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyPatch, lowestOver, lowCeilings, orientPlan, resolveSource, stairUnderside, undersideAbove, undersideAt } from "@plandl/core/internal";

// A 3m storey with a hall along the bottom and a U stair above it, 2100mm across and 3600mm long: up its left half from
// the hall, round a landing at the top and back down over its right half, which rises toward the hall again.
const STAIR = { x: [1, 3], y: [1, 2], up: "top", turn: "right", shape: "u" };
const DOOR = { "door:Hall-Under": { between: ["Hall", "Under"], width: 700, opening: "outward" } };
const plan = (ground, { x = [4000, 5050, 6100, 8000], y = [1200, 4800, 6000], stair = STAIR, height = 3000, foot = "start", head = "end", more = {} } = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: x, lines_y: y },
    "storey:Ground": { level: 0,
      height,
      "room:Hall": { type: "circulation", x: [0, x.length], y: [0, 1] },
      "stair:Stair": stair,
      "door:outside-Hall": { between: ["outside", "Hall"], side: "left", width: 900 },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 800, at: foot },
      ...ground
    },
    "storey:Upper": { level: 1,
      height: 2700,
      "room:Landing": { type: "circulation", x: [0, x.length], y: [0, 1] },
      "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 800, at: head }
    },
    ...more
  }
});
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json, null, 1)).plan;
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const found = (resolved, code) => resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map(({ message }) => message);
const clean = (json) => {
  const resolved = resolve(json);
  assert.deepEqual(errors(resolved), []);
  return resolved;
};
const under = (fields, options) => plan({ "room:Under": { x: [2, 3], y: [1, 2], ...fields }, ...DOOR }, options);
const spaceOf = (resolved, name, storey = "Ground") => [...resolved.rooms, ...resolved.stairs].find((space) => space.name === name && space.storey === storey);

test("the underside of a flight runs 300mm under its nosings, and a landing's 300mm under its top", () => {
  const stair = spaceOf(clean(plan({})), "Stair");
  assert.equal(stair.stair.risers, 18);
  const [first, landing, second] = stairUnderside(stair);
  assert.deepEqual([first.part, landing.part, second.part], ["FLIGHT", "TURN", "FLIGHT"]);
  // Nine risers of 166.7mm up to the landing, nine more to the storey above.
  assert.deepEqual([first.low, landing.low, Math.round(second.low), Math.round(second.high)], [0, 1200, 1367, 2700]);
  assert.deepEqual([first.toward, landing.toward, second.toward], ["TOP", undefined, "BOTTOM"]);
  assert.deepEqual(second.box, { minX: 5050, maxX: 6100, minY: 1200, maxY: 3750 });
});

test("a first flight's underside comes out of the floor a little way up it, at its own pitch", () => {
  // 3695mm between its walls, 16 risers of 187.5mm: 15 treads, and the underside starts 112.5mm below the floor.
  const options = { x: [4000, 7795, 11000], y: [1200, 2300, 4000], stair: { x: [1, 2], y: [1, 2] } };
  for (const [up, foot, sign] of [["right", 4050, 1], ["left", 7745, -1]]) {
    const stair = spaceOf(resolve(plan({}, { ...options, stair: { ...options.stair, up } })), "Stair");
    assert.deepEqual([stair.stair.risers, stair.stair.riser], [16, 187.5]);
    const [flight] = stairUnderside(stair);
    const pitch = 187.5 * 15 / 3695;
    assert.deepEqual([flight.low, flight.high, flight.run], [0, 2700, [foot, foot + sign * 3695]]);
    assert.ok(Math.abs(flight.span[0] - (foot + sign * 112.5 / pitch)) < 1e-6 && flight.span[1] === flight.run[1], String(flight.span));
    for (const along of [0, 100, 147, 148, 300, 1000, 2000, 3000, 3695]) {
      const height = undersideAt(flight, { x: foot + sign * along, y: 1750 });
      assert.ok(Math.abs(height - Math.max(0, along * pitch - 112.5)) < 1e-6, `${up} ${along}: ${height}`);
    }
    // 700mm down from its head, at that pitch, it is 2m up.
    const high = undersideAbove(flight, 2000);
    assert.equal(Math.round(sign > 0 ? foot + 3695 - high.minX : high.maxX - (foot - 3695)), 920);
  }
});

test("a flight that starts above the floor slopes over all its length", () => {
  const [first, , second] = stairUnderside(spaceOf(clean(plan({})), "Stair"));
  // Down from the landing at y 3750 to the hall: from 1366.7mm up to 2700mm.
  assert.deepEqual([second.span, second.run], [[3750, 1250], [3750, 1250]]);
  for (const [y, height] of [[3750, 4100 / 3], [2500, 6100 / 3], [1250, 2700]]) assert.ok(Math.abs(undersideAt(second, { x: 5600, y }) - height) < 1e-6, String(y));
  // The first one, beside it, starts 133.3mm below the floor.
  assert.deepEqual(first.run, [1250, 3750]);
  assert.ok(Math.abs(first.span[0] - 1500) < 1e-6, String(first.span));
});

test("a room takes the cells under the second flight, and no floor is counted twice", () => {
  const resolved = clean(under({ type: "storage" }));
  const [stair, room] = [spaceOf(resolved, "Stair"), spaceOf(resolved, "Under")];
  assert.deepEqual(stair.under.map(({ room, x, y }) => ({ room, x, y })), [{ room: "Under", x: [2, 3], y: [1, 2] }]);
  // 1050 - 100 by 3600 - 100 each: the wall between them stands on the middle line.
  assert.deepEqual([room.area, stair.area], [950 * 3500, 950 * 3500]);
  assert.equal(resolved.walls.filter((wall) => wall.storey === "Ground" && wall.rooms.includes("Stair") && wall.rooms.includes("Under")).length, 1);
  // The storey above keeps its whole stairwell, and both parts climb alike.
  const well = spaceOf(resolved, "Stair", "Upper");
  assert.deepEqual([well.under, well.stair.risers, well.stair.going], [undefined, stair.stair.risers, stair.stair.going]);
  for (const code of ["STAIR_NOT_CONNECTED", "STAIR_WRONG_END", "STAIR_TOO_NARROW", "LOW_HEADROOM", "UNREACHABLE_ROOM"]) assert.deepEqual(found(resolved, code), [], code);
});

test("a room over the whole stair is an error that says how low it is and which cells to take", () => {
  const [error, ...more] = errors(resolve(plan({ "room:Under": { type: "wc", x: [1, 3], y: [1, 2] } })));
  assert.deepEqual(more, []);
  assert.match(error, /^ROOM_OVERLAP Under and Stair overlap, and its first flight comes down to the floor there\. A room may take the floor under a stair where the underside is at least 900 mm up/);
  assert.match(error, /Of its cells, take only "x":\[2,3\],"y":\[1,2\], or move Under off the stair\.$/);
});

test("with no grid line between the flights, the message gives the gridline, which then holds the room", () => {
  const stair = { ...STAIR, x: [1, 2] };
  const make = (x, more) => plan({ "room:Under": { type: "storage", x, y: [1, 2] }, ...DOOR }, { x: [4000, 6100, 8000], stair, more });
  const [error] = errors(resolve(make([1, 2])));
  assert.match(error, /add "gridline:UnderStair":\{"x":5050\} to the plan, and end Under on it/);
  clean(make(["UnderStair", 2], { "gridline:UnderStair": { x: 5050 } }));
});

test("under a straight stair a room starts where the flight is 900mm up", () => {
  const options = { x: [4000, 8800, 11000], y: [1200, 2300, 4000], stair: { x: [1, 2], y: [1, 2], up: "right" } };
  const make = (x, more) => plan({ "room:Under": { type: "storage", x, y: [1, 2] } }, { ...options, more });
  const [error] = errors(resolve(make([1, 2])));
  const [, line] = /add "gridline:UnderStair":\{"x":(\d+)\}/.exec(error);
  assert.equal(line, "5760");
  const resolved = resolve(make([line && "UnderStair", 2], { "gridline:UnderStair": { x: Number(line) } }));
  // The hall's openings reach the stair's side here, away from its foot: only the room matters.
  assert.deepEqual(errors(resolved).filter((message) => message.includes("overlap")), []);
  assert.equal(spaceOf(resolved, "Stair").under.length, 1);
});

test("a room takes the floor inside an L, alone or with what is under the second flight, but not under the first", () => {
  const options = { x: [4000, 6200, 7200], y: [1200, 2200, 5200], stair: { x: [1, 3], y: [1, 3], up: "right", shape: "l", turn: "left" } };
  const make = (x, y) => plan({ "room:Under": { type: "storage", x, y } }, options);
  for (const [x, y] of [[[1, 3], [2, 3]], [[1, 2], [2, 3]], [[2, 3], [2, 3]], [[2, 3], [1, 3]]]) assert.equal(spaceOf(clean(make(x, y)), "Stair").under.length, 1);
  const [message] = errors(resolve(make([1, 2], [1, 3])));
  assert.match(message, /its first flight comes down to the floor there\. .*at least 900 ?mm up, and the floor inside the L: .*take only "x":\[1,2\],"y":\[2,3\]/);
});

test("a door from the stair into the room under it is an error, except from the floor inside an L", () => {
  const door = (between, more = {}) => ({ [`door:${between.join("-")}`]: { between, width: 700, ...more } });
  assert.match(errors(resolve(plan({ "room:Under": { x: [2, 3], y: [1, 2] }, ...door(["Stair", "Under"]) })))[0], /^ROOMS_NOT_ADJACENT Under is under Stair: the wall between them has the stair's steps behind it/);
  assert.match(errors(resolve(plan({ "room:Under": { x: [2, 3], y: [1, 2], door: { wall: "left", offset: 100, width: 700 } } })))[0], /^ROOMS_NOT_ADJACENT Under is under Stair/);
  const options = { x: [4000, 6200, 7200], y: [1200, 2200, 5200], stair: { x: [1, 3], y: [1, 3], up: "right", shape: "l", turn: "left" } };
  const L = (...of) => plan({ "room:Under": { type: "storage", x: [2, 3], y: [2, 3] }, ...door(...of) }, options);
  assert.deepEqual(clean(L(["Stair", "Under"], { opening: "outward", at: "end" })).connections.filter(({ rooms }) => rooms.includes("Under")).length, 1);
  assert.match(errors(resolve(L(["Under", "Stair"])))[0], /name the stair first: "between":\["Stair","Under"\],"opening":"outward"/);
});

test("nothing takes the cells of a stair that arrives from below, on the storey between", () => {
  const json = plan({ "room:Under": { type: "storage", x: [2, 3], y: [1, 2] }, ...DOOR });
  json["plan:House"]["storey:Upper"]["room:Store"] = { x: [2, 3], y: [1, 2] };
  assert.match(errors(resolve(json))[0], /^ROOM_OVERLAP Store and Stair overlap: Stair rises from Ground there, and comes up through the floor\./);
});

test("two rooms share the floor under one flight", () => {
  const resolved = clean(plan({
    "room:Low": { type: "storage", x: [2, 3], y: ["Between", 2] },
    "room:High": { x: [2, 3], y: [1, "Between"] },
    "opening:High-Low": { between: ["High", "Low"], width: 700 },
    "door:Hall-High": { between: ["Hall", "High"], width: 700 }
  }, { more: { "gridline:Between": { y: 3000 } } }));
  assert.equal(spaceOf(resolved, "Stair").under.length, 2);
});

test("a toilet needs 1500mm over its seat and 2000mm in front of it, and the move the message gives is enough", () => {
  const toilet = (offset) => under({ type: "wc", toilet: { wall: "right", offset, width: 450 } }, { x: [4000, 5250, 6500, 8000] });
  const [message] = found(clean(toilet(2300)), "LOW_HEADROOM");
  assert.match(message, /^The toilet in Under is under Stair, with only \d+ mm in front of it and only 1200 mm over it\. Keep 2000 mm in front of it, to stand there, and 1500 mm over it, to sit there\. Move it: "offset":(\d+)\.$/);
  const offset = Number(/"offset":(\d+)/.exec(message)[1]);
  assert.deepEqual(found(clean(toilet(offset)), "LOW_HEADROOM"), []);
  assert.equal(found(clean(toilet(offset + 20)), "LOW_HEADROOM").length, 1);
});

test("a toilet with its back to the low end is told where to end the room", () => {
  const toilet = { wall: "top", offset: 250, width: 450 };
  const [message] = found(clean(under({ type: "wc", toilet })), "LOW_HEADROOM");
  const [, line] = /End Under \d+ mm sooner, at a wall for it on "gridline:EndUnder":\{"y":(\d+)\}/.exec(message);
  const moved = clean(under({ type: "wc", y: [1, "EndUnder"], toilet }, { more: { "gridline:EndUnder": { y: Number(line) } } }));
  assert.deepEqual(found(moved, "LOW_HEADROOM"), []);
  // 1500mm over the seat, which starts 200mm off the wall.
  const ceiling = lowestOver(lowCeilings(moved), moved.furniture[0].footprint);
  assert.ok(ceiling.height > 1300 && ceiling.height < 1700, String(ceiling.height));
});

test("a wardrobe is built to the slope, a fridge is not, and a store needs no headroom to stand", () => {
  const with_ = (type, piece) => clean(under({ type, ...piece }));
  const wardrobe = { wardrobe: { wall: "top", offset: 0, width: 950 } };
  assert.deepEqual(found(with_("storage", wardrobe), "LOW_HEADROOM"), []);
  assert.match(found(with_("storage", { fridge: { wall: "top", offset: 100, width: 600 } }), "LOW_HEADROOM")[0], /only 1200 mm over it\. Keep 1850 mm for its own height/);
  assert.deepEqual(found(with_("storage", { washer: { wall: "top", offset: 100, width: 600 } }), "LOW_HEADROOM"), []);
});

test("a door under the landing is too low, but for a store, and a leaf may not swing in where the stair is lower", () => {
  const make = (type, door) => clean(plan({ "room:Under": { type, x: [2, 3], y: [1, 2] }, "room:Back": { x: [0, 4], y: [2, 3] }, "door:Back-Under": { between: ["Back", "Under"], width: 700, ...door } }));
  assert.match(found(make("wc"), "LOW_HEADROOM")[0], /^The door between Under and Back is under Stair, with only 1200 mm of height there, and it needs 2000 mm to walk through\./);
  assert.deepEqual(found(make("storage"), "LOW_HEADROOM"), []);
  // From a passage under the high end, the leaf turns in toward the landing.
  const side = (more) => clean(plan({
    "room:Gap": { x: [2, 3], y: [1, "In"] }, "opening:Hall-Gap": { between: ["Hall", "Gap"], width: 900 },
    "room:Under": { type: "utility", x: [2, 3], y: ["In", 2] }, "door:Gap-Under": { between: ["Gap", "Under"], width: 800, ...more }
  }, { more: { "gridline:In": { y: 2450 } } }));
  const [message] = found(side({}), "LOW_HEADROOM");
  assert.match(message ?? "", /opens in under Stair, which comes down to \d+ mm where its leaf swings.*Write "opening":"outward"/);
  assert.deepEqual(found(side({ opening: "outward" }), "LOW_HEADROOM"), []);
});

test("floor under 1500mm high is no part of the size a room needs, and says so when nothing stands on it", () => {
  const nook = { "room:Living": { type: "living", x: [3, 4], y: [1, 3], merge: ["Nook"] }, "opening:Hall-Living": { between: ["Hall", "Living"], width: 900 } };
  const make = (fields) => clean(plan({ ...nook, "room:Nook": { x: [2, 3], y: [1, 2], ...fields } }, { x: [4000, 5050, 6100, 7750] }));
  assert.match(found(make({}), "LOW_FLOOR_EMPTY")[0], /^Living takes [\d.]+ m² of floor under Stair less than 1500 mm high, down to 1200 mm, with nothing on it/);
  assert.deepEqual(found(make({ wardrobe: { wall: "top", offset: 0, width: 950 } }), "LOW_FLOOR_EMPTY"), []);
  assert.match(found(make({}), "ROOM_TOO_SMALL")[0] ?? "", /without the [\d.]+ m² under the stair less than 1500 mm high/);
});

test("a hall that runs on under the low part of a stair is told where to end", () => {
  const resolved = clean(plan({ "room:Under": { type: "circulation", x: [2, 3], y: [1, 2] }, ...DOOR }));
  assert.match(found(resolved, "LOW_HEADROOM")[0], /^Under has [\d.]+ m² of floor under Stair less than 2000 mm high, down to 1200 mm, where people walk into the stair\. Stair is 2000 mm up or higher where y is \d+ mm or less, toward the bottom: end the hall there, and give/);
});

test("the wall of a room under one flight narrows the flight beside it", () => {
  const options = { x: [4000, 4890, 5780, 8000], foot: "start" };
  const narrow = under({ type: "storage" }, options);
  narrow["plan:House"]["storey:Ground"]["opening:Hall-Stair"].width = 700;
  assert.deepEqual(found(clean(plan({}, options)), "STAIR_TOO_NARROW"), []);
  const [message] = found(clean(narrow), "STAIR_TOO_NARROW");
  assert.match(message, /^The first flight of Stair is 790 mm wide between its wall and the wall of Under, which stands beside it on the stair's cells; a stair needs at least 800 mm\. Make Stair 20 mm wider, or take Under off the stair\.$/);
});

test("a wall further under the second flight takes nothing from the first", () => {
  const further = under({ type: "storage" }, { x: [4000, 5000, 5780, 8000], foot: "start" });
  further["plan:House"]["storey:Ground"]["opening:Hall-Stair"].width = 700;
  further["plan:House"]["storey:Ground"]["door:Hall-Under"].width = 650;
  assert.deepEqual(found(clean(further), "STAIR_TOO_NARROW"), []);
});

test("turned and mirrored, a plan says the same", () => {
  const source = JSON.stringify(under({ type: "wc", toilet: { wall: "right", offset: 2300, width: 450 } }, { x: [4000, 5250, 6500, 8000] }));
  const codes = (resolved) => resolved.diagnostics.map(({ code }) => code).sort();
  const straight = resolve(source);
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
    const turned = resolve(orientPlan(source, rotate, mirror));
    assert.deepEqual(errors(turned), []);
    assert.deepEqual(codes(turned), codes(straight), `${rotate} ${mirror}`);
    const area = (name) => Math.round(spaceOf(turned, name).area);
    assert.deepEqual([area("Under"), area("Stair")], [Math.round(spaceOf(straight, "Under").area), Math.round(spaceOf(straight, "Stair").area)]);
  }
});

test("a patch puts a room under a stair, and takes it out again", () => {
  const source = JSON.stringify(plan({}));
  const patch = (storey) => ({ "plan:House": { "storey:Ground": storey } });
  const added = applyPatch(source, JSON.stringify(patch({ "room:Under": { type: "storage", x: [2, 3], y: [1, 2] }, ...DOOR })));
  assert.equal(spaceOf(clean(added.source), "Stair").under.length, 1);
  const removed = applyPatch(added.source, JSON.stringify(patch({ "room:Under": null, "door:Hall-Under": null })));
  assert.equal(spaceOf(clean(removed.source), "Stair").under, undefined);
});

test("winders and a C keep their lowest step's height in each quarter", () => {
  const c = { x: [1, 3], y: [1, 2], up: "top", turn: "right", shape: "c", winders: true };
  const stair = spaceOf(resolve(plan({}, { x: [4000, 5700, 7400, 9000], stair: c })), "Stair");
  const parts = stairUnderside(stair);
  assert.deepEqual(parts.map(({ part, number }) => `${part}${number}`), ["FLIGHT1", "TURN1", "FLIGHT2", "TURN2", "FLIGHT3"]);
  for (let at = 1; at < parts.length; at += 1) assert.ok(parts[at].low >= parts[at - 1].low, String(at));
  assert.ok(Math.abs(parts.at(-1).high - (3000 - 300)) < 1);
});
