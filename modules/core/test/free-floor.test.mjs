// node --test modules/core/test/free-floor.test.mjs (after npm run build) — rooms and voids on the floor a stair leaves free.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openingRailings, orientPlan, resolveSource, voidRailings } from "@plandl/core/internal";

// An L up from a hall at the bottom left, turning right, to a landing on the right: 1800 x 2050mm of floor inside it.
const L = { x: [0, 2], y: [1, 3], up: "top", shape: "l", turn: "right", width: 900 };
const plan = ({ ground = {}, upper = {}, stair = L, x = [950, 2800, 6000], y = [1600, 3700, 4700], foot = { width: 850, at: "start" }, head = { width: 850, at: "end" }, landing = { x: [2, 3], y: [0, 3] }, bed = { x: [0, 2], y: [0, 1] } } = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: x, lines_y: y },
    "storey:Ground": { level: 0,
      height: 2800,
      "room:Hall": { type: "circulation", x: [0, 3], y: [0, 1], ...(ground["room:Nook"] ? { merge: ["Nook"] } : {}) },
      "room:Living": { type: "living", x: [2, 3], y: [1, 3] },
      "stair:Stair": stair,
      "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
      "opening:Hall-Living": { between: ["Hall", "Living"], width: 900 },
      ...(foot ? { "opening:Hall-Stair": { between: ["Hall", "Stair"], ...foot } } : {}),
      ...ground
    },
    "storey:Upper": { level: 1,
      height: 2700,
      "room:Landing": { type: "circulation", ...landing },
      ...(bed ? { "room:Bed": bed, "door:Landing-Bed": { between: ["Landing", "Bed"], width: 800 } } : {}),
      ...(head ? { "opening:Landing-Stair": { between: ["Landing", "Stair"], ...head } } : {}),
      ...upper
    }
  }
});
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json, null, 1)).plan;
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const stairs = (resolved) => resolved.diagnostics.filter(({ code }) => code.startsWith("STAIR") || code === "UNREACHABLE_ROOM").map(({ code, message }) => `${code} ${message}`);
const clean = (json) => {
  const resolved = resolve(json);
  assert.deepEqual(errors(resolved), []);
  assert.deepEqual(stairs(resolved), []);
  return resolved;
};
const spaceOf = (resolved, name, storey) => [...resolved.rooms, ...resolved.stairs, ...resolved.voids].find((space) => space.name === name && space.storey === storey);
const round = (value) => Math.round(value / 1e4) / 100;
const CLOSET = { "room:Closet": { type: "storage", x: [1, 2], y: [1, 2] }, "door:Landing-Closet": { between: ["Landing", "Closet"], width: 700 } };
const NOOK = { "room:Nook": { x: [1, 2], y: [1, 2] } };

test("the hall takes the floor inside an L, and counts it; the stair keeps its steps", () => {
  const [before, after] = [clean(plan()), clean(plan({ ground: NOOK }))];
  assert.equal(round(spaceOf(after, "Hall", "Ground").area - spaceOf(before, "Hall", "Ground").area), 3.68);
  assert.ok(spaceOf(after, "Stair", "Ground").area < spaceOf(before, "Stair", "Ground").area - 3.5e6);
  // Walls stand between it and both flights, unless an opening takes one away.
  assert.equal(after.walls.filter(({ storey, rooms }) => storey === "Ground" && rooms.includes("Nook") && rooms.includes("Stair")).length, 2);
  const open = clean(plan({ ground: { ...NOOK, "opening:Nook-Stair": { between: ["Nook", "Stair"], side: "right", width: 1500 } } }));
  assert.equal(open.openings.filter(({ edge }) => edge).length, 1);
});

test("a closet takes the same floor upstairs, and the storey's area stays what it was but for its walls", () => {
  const [before, after] = [clean(plan()), clean(plan({ upper: CLOSET }))];
  assert.equal(round(before.storeys[1].area) - round(after.storeys[1].area) < 0.3, true);
  assert.equal(spaceOf(after, "Stair", "Upper").stair.floor, 0);
  assert.equal(spaceOf(after, "Stair", "Upper").given.length, 1);
  assert.equal(round(spaceOf(after, "Closet", "Upper").area), 3.5);
});

test("a void there and the stairwell are one hole: no wall between them, a railing along the steps, none of its floor counted", () => {
  const resolved = clean(plan({ upper: { "void:Well": { x: [1, 2], y: [1, 2] }, "opening:Landing-Well": { between: ["Landing", "Well"], width: 1800 } } }));
  assert.ok(!resolved.walls.some(({ rooms }) => rooms.includes("Well") && rooms.includes("Stair")));
  assert.equal(voidRailings(resolved, spaceOf(resolved, "Stair", "Upper")).length, 2);
  assert.deepEqual(openingRailings(resolved, resolved.openings.find(({ component }) => component === "Well")), [[0, 1800]]);
  assert.equal(spaceOf(resolved, "Stair", "Upper").stair.floor, 0);
  assert.ok(!resolved.diagnostics.some(({ code }) => code === "VOID_NOT_OVER_ROOM"));
});

test("a void on part of that floor keeps a wall to the rest of it", () => {
  const make = (to) => plan({ y: [1600, 2600, 3700, 4700], stair: { ...L, y: [1, 4] }, landing: { x: [2, 3], y: [0, 4] }, ground: { "room:Living": { type: "living", x: [2, 3], y: [1, 4] } }, upper: { "void:Well": { x: [1, 2], y: [1, to] } } });
  const beside = (resolved) => resolved.walls.filter(({ rooms }) => rooms.includes("Well") && rooms.includes("Stair"));
  const part = clean(make(2));
  assert.deepEqual(beside(part).map(({ start, end }) => [start.y, end.y]), [[2600, 2600]]);
  assert.ok(spaceOf(part, "Stair", "Upper").stair.floor > 1.5e6);
  assert.deepEqual(beside(clean(make(3))), []);
});

test("too far over the steps, the message says where a room or a void may be", () => {
  const over = (upper) => errors(resolve(plan({ upper })))[0];
  assert.match(over({ "room:Closet": { x: [1, 2], y: [1, 3] } }), /^ROOM_OVERLAP Closet and Stair overlap: .*comes up through the floor\. A room of Upper may take the floor inside the L, and reach over .*take only "x":\[1,2\],"y":\[1,2\]/);
  assert.match(over({ "void:Well": { x: [0, 2], y: [1, 2] } }), /^ROOM_OVERLAP Well and Stair overlap: .*A void of Upper may take the floor inside the L: .*take only "x":\[1,2\],"y":\[1,2\]/);
});

// A U whose first flight is 1500mm long: 960mm of floor in front of its foot.
const U = { stair: { x: [0, 2], y: [1, 3], up: "top", shape: "u", turn: "right", first: 1500 }, x: [1000, 2000, 6000], y: [1600, 2560, 5300], landing: { x: [0, 3], y: [0, 1] }, head: { width: 900, at: "end" }, bed: null };
const FOOT = { "room:Nook": { x: [0, 1], y: [1, 2] } };

test("a hall takes the floor in front of a short first flight, and needs an opening there", () => {
  const open = { ...FOOT, "opening:Nook-Stair": { between: ["Nook", "Stair"], side: "bottom", width: 900 } };
  const resolved = clean(plan({ ...U, foot: null, ground: open }));
  assert.ok(resolved.connections.some(({ rooms }) => rooms.includes("Stair")));
  const [closed] = stairs(resolve(plan({ ...U, foot: null, ground: FOOT })));
  assert.match(closed, /^STAIR_NOT_CONNECTED .*nobody can get onto it there/);
});

test("a door onto the end of a short flight from a closet with no other way in is still the way onto the stair", () => {
  // The foot is behind that door, whatever the room is.
  const resolved = resolve(plan({ ...U, foot: null, ground: { ...FOOT, "door:Nook-Stair": { between: ["Nook", "Stair"], width: 800 } } }));
  assert.deepEqual(stairs(resolved).filter((message) => message.startsWith("STAIR_NOT")), []);
});

test("a cupboard's door onto the floor inside an L is no way onto the stair", () => {
  const y = [1600, 2600, 3700, 4700];
  const ground = { "room:Living": { type: "living", x: [2, 3], y: [1, 4] }, "room:Cupboard": { type: "storage", x: [1, 2], y: [1, 2] }, "door:Stair-Cupboard": { between: ["Stair", "Cupboard"], width: 700, opening: "outward" } };
  const make = (foot) => stairs(resolve(plan({ y, stair: { ...L, y: [1, 4] }, landing: { x: [2, 3], y: [0, 4] }, ground, foot })));
  assert.deepEqual(make({ width: 850, at: "start" }), []);
  assert.ok(make(null).some((message) => message.startsWith("STAIR_NOT_CONNECTED")));
});

test("turned and mirrored, the same floor is taken", () => {
  const source = JSON.stringify(plan({ ground: { ...NOOK, "opening:Nook-Stair": { between: ["Nook", "Stair"], side: "right", width: 1500 } }, upper: CLOSET }));
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
    const turned = clean(orientPlan(source, rotate, mirror));
    assert.equal(round(spaceOf(turned, "Closet", "Upper").area), 3.5, `${rotate} ${mirror}`);
    assert.equal(turned.openings.filter(({ edge }) => edge).length, 1);
  }
});
