// node --test modules/core/test/uneven-flights.test.mjs (after npm run build) — "first" and "last": a U or C stair with
// one short flight, and the floor left in front of it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyPatch, flightLengths, inferPlan, orientPlan, resolveSource, stairLevelAt, stairUnderside } from "@plandl/core/internal";

// A 2.2 x 3.8m clear stair between a hall on its bottom side and a room on its right, on both storeys.
const plan = (stair, { ground = {}, upper = {}, x = [2300, 6000], y = [1600, 5500], hall = 2200, landing = 2200 } = {}) => ({ version: "1.0", "plan:House": {
  grid: { lines_x: x, lines_y: y },
  "storey:Ground": { level: 0,
    height: 2800,
    "room:Hall": { x: [0, x.length], y: [0, 1] },
    "room:Side": { x: [x.length - 1, x.length], y: [1, 2] },
    "stair:Stair": { x: [0, x.length - 1], y: [1, 2], up: "top", shape: "u", turn: "left", ...stair },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
    ...hall ? { "opening:Hall-Stair": { between: ["Hall", "Stair"], width: hall } } : {},
    ...ground
  },
  "storey:Upper": { level: 1,
    height: 2700,
    "room:Landing": { x: [0, x.length], y: [0, 1] },
    "room:Up": { x: [x.length - 1, x.length], y: [1, 2] },
    ...landing ? { "opening:Landing-Stair": { between: ["Landing", "Stair"], width: landing } } : {},
    ...upper
  }
} });
const text = (source) => (typeof source === "string" ? source : JSON.stringify(source));
const resolve = (source) => resolveSource(text(source)).plan;
const errors = ({ diagnostics }) => diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const stairs = (resolved) => resolved.diagnostics.filter(({ code }) => code.startsWith("STAIR_")).map(({ code, message }) => `${code} ${message}`);
const flightOf = (resolved, part = "BOTTOM") => {
  assert.deepEqual(errors(resolved), []);
  return [...resolved.stairs, ...(resolved.storeys ?? []).flatMap(({ part: storey }) => storey?.stairs ?? [])].find(({ stair }) => stair.part === part);
};
const DOOR = { width: 800, at: "start" };

test("a short first or last flight has whole treads as deep as the long one's, and the riser follows from them", () => {
  const even = flightOf(resolve(plan({}))).stair;
  assert.equal(even.short, undefined);
  assert.deepEqual([even.risers, Math.round(even.riser), Math.round(even.going)], [18, 156, 338]);
  const first = flightOf(resolve(plan({ first: 1100 }))).stair;
  assert.deepEqual(first.short.treads, [4, 10]);
  assert.deepEqual([first.risers, Math.round(first.riser), Math.round(first.going)], [16, 175, 270]);
  assert.deepEqual(flightLengths(first).map(Math.round), [1080, 2700]);
  const last = flightOf(resolve(plan({ last: 1100 }))).stair;
  assert.deepEqual(last.short.treads, [10, 4]);
  assert.deepEqual(flightLengths(last).map(Math.round), [2700, 1080]);
  // The floor in front of it is floor on both storeys: the depth it leaves, as wide as the flight.
  assert.ok(Math.abs(first.floor - first.short.free * first.width) < 1);
});

test("both flights of a C take the keys too, with winders or without", () => {
  for (const winders of [false, true]) for (const key of ["first", "last"]) {
    const { stair } = flightOf(resolve(plan({ shape: "c", width: 900, [key]: 1000, ...winders ? { winders } : {} }, { x: [2900, 6000], hall: 2700, landing: 2700 })));
    assert.equal(stair.short.treads.length, 3);
    const lengths = flightLengths(stair);
    assert.ok(Math.abs(lengths[key === "first" ? 0 : 2] - 1000) <= stair.short.length / Math.min(stair.short.treads[0], stair.short.treads[2]) / 2 + 1, `${lengths}`);
    assert.equal(stair.risers, stair.short.treads.reduce((a, b) => a + b, 0) + 1 + (winders ? 6 : 2));
  }
});

test("the keys are for a U or C, one at a time, and shorter than the other flight", () => {
  const said = (stair) => errors(resolve(plan(stair))).join("\n");
  assert.match(said({ shape: "straight", turn: undefined, first: 1100 }), /a straight stair is one flight/);
  assert.match(said({ shape: "l", last: 1100 }), /an L's flights are as long as the two sides/);
  assert.match(said({ first: 1100, last: 1100 }), /write only the shorter flight/);
  for (const length of [2700, 5000, 100]) assert.match(said({ first: length }), /from 220 ?mm, one tread, to less than \d+ ?mm/, String(length));
  assert.match(said({ first: 5000 }), /"last"/);
  assert.doesNotMatch(said({ first: 5000 }), /FIRST|LAST/);
});

test("a room's door opens onto the floor in front of the short flight on both storeys, with no warning about the stair", () => {
  for (const key of ["first", "last"]) {
    const stair = key === "first" ? { first: 1100 } : { last: 1100, turn: "right" };
    const resolved = resolve(plan(stair, { ground: { "door:Stair-Side": { between: ["Stair", "Side"], ...DOOR } }, upper: { "door:Stair-Up": { between: ["Stair", "Up"], ...DOOR } } }));
    assert.deepEqual(errors(resolved), []);
    // With "last" the storey below has the long flight at the hall and the free floor beside it, open to it too.
    assert.deepEqual(stairs(resolved), [], key);
  }
});

test("floor as deep as the flight is wide is a landing; less deep, an opening beside it is at a wall", () => {
  const side = (first) => stairs(resolve(plan({ first, "opening:Side": { wall: "right", offset: 100, width: 400 } }, { hall: 0, ground: { "door:Hall-Side": { between: ["Hall", "Side"], width: 800 } } })));
  assert.deepEqual(side(1100), []);
  const [message, ...more] = side(2100);
  assert.deepEqual(more, []);
  assert.match(message, /^STAIR_ENDS_AT_WALL .*mm in from the wall/);
});

test("the floor in front of the first flight is no way off the stair upstairs, and the message says so", () => {
  const [message, ...more] = stairs(resolve(plan({ first: 1100 }, { landing: 0, upper: { "door:Stair-Up": { between: ["Stair", "Up"], ...DOOR } } })));
  assert.deepEqual(more, []);
  assert.match(message, /^STAIR_WRONG_END On Upper, .* is not at its head but onto the floor in front of its first flight/);
});

test("where a flight ends at a wall beside a door that could reach it, the length the message gives is enough", () => {
  const opening = { "opening:Side": { wall: "right", offset: 0, width: 600 } };
  const options = { hall: 0, ground: { "door:Hall-Side": { between: ["Hall", "Side"], width: 800 } } };
  const [message] = stairs(resolve(plan({ first: 2200, ...opening }, options)));
  const length = Number(/"first":(\d+)/.exec(message)[1]);
  assert.deepEqual(stairs(resolve(plan({ first: length, ...opening }, options))), [], message);
});

test("upstairs the free floor is level and the long flight beside it a drop", () => {
  const up = flightOf(resolve(plan({ first: 1100 })), "TOP");
  const { minX, maxX, minY } = up.bounds;
  assert.equal(stairLevelAt(up, { x: maxX - 500, y: minY }), true);
  assert.equal(stairLevelAt(up, { x: maxX, y: minY + 800 }), true);
  assert.equal(stairLevelAt(up, { x: maxX, y: minY + 2300 }), false);
  assert.equal(stairLevelAt(up, { x: minX, y: minY + 800 }), false);
  const last = flightOf(resolve(plan({ last: 1100 })), "TOP");
  assert.equal(stairLevelAt(last, { x: minX, y: minY + 800 }), true);
  assert.equal(stairLevelAt(last, { x: maxX - 500, y: minY }), false);
});

test("a room under a short last flight runs on over the floor in front of it; one across a short first flight is told which part it may take", () => {
  const under = (stair) => plan({ ...stair, turn: "right", x: [0, 2] }, { x: [1150, 2300, 6000], hall: 0, ground: {
    "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, at: "start" }, "room:Store": { type: "storage", x: [1, 2], y: [1, 2] }, "door:Hall-Store": { between: ["Hall", "Store"], width: 800 }
  } });
  const resolved = resolve(under({ last: 1100 }));
  assert.deepEqual(errors(resolved), []);
  assert.deepEqual(stairs(resolved), []);
  const stair = flightOf(resolved);
  // Nothing hangs over the free floor: the flight starts further in.
  const back = stairUnderside(stair).at(-1).box;
  assert.ok(back.minY - stair.bounds.minY > 1500, `${back.minY}`);
  assert.deepEqual(errors(resolve(plan({ first: 1100, turn: "left", x: [0, 2] }, { x: [1150, 2300, 6000], hall: 0, ground: { "room:Store": { type: "storage", x: [1, 2], y: [1, 2] } } }))).map((message) => message.split(" ")[0]), ["ROOM_OVERLAP"]);
});

test("infer writes the flights' lengths, and check compares them", () => {
  const source = JSON.stringify(plan({ first: 1100 }), null, 2);
  const infer = (given) => {
    const inferred = inferPlan(given);
    return typeof inferred === "string" ? inferred : inferred.source;
  };
  const written = infer(source);
  assert.match(written, /"flights":\s*\[\s*1080,\s*2700\s*\]/);
  const mismatches = (given) => resolve(given).diagnostics.filter(({ code }) => /INFER/.test(code));
  assert.deepEqual(mismatches(written), []);
  const [wrong] = mismatches(written.replace(/1080/, "1300"));
  assert.match(wrong.message, /1080/);
  assert.doesNotMatch(infer(JSON.stringify(plan({}))), /flights/);
});

test("a stair too steep with a short flight is told a length that is enough", () => {
  const steep = (y) => resolve(plan({ first: 900 }, { y: [1600, y] })).diagnostics.filter(({ code }) => code === "STAIR_TOO_STEEP");
  const [{ message }] = steep(4400);
  const clear = Number(/to at least ([\d.]+) ?(mm|m) clear/.exec(message)[1]) * (/least [\d.]+ ?mm/.test(message) ? 1 : 1000);
  // 100mm of the stair's length is wall.
  assert.deepEqual(steep(Math.ceil(1600 + clear + 100 + 50)), [], message);
});

test("turned, mirrored or patched, the short flight stays the short one", () => {
  const source = JSON.stringify(plan({ first: 1100 }));
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
    const turned = resolve(orientPlan(source, rotate, mirror));
    assert.deepEqual(flightOf(turned).stair.short.treads, [4, 10], `${rotate} ${mirror}`);
    assert.deepEqual(stairs(turned), []);
  }
  const patched = applyPatch(source, JSON.stringify({ "plan:House": { "storey:Ground": { level: 0, "stair:Stair": { first: null } } } }));
  assert.equal(flightOf(resolve(patched.source)).stair.short, undefined);
});
