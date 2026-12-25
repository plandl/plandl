// node --test modules/core/test/stacked-stairs.test.mjs (after npm run build) — a stair in the cells of the one that arrives on its storey.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { openingRailings, orientPlan, resolveSource, stairCut, wallRooms } from "@plandl/core/internal";

const NAMES = ["Ground", "First", "Second", "Third"];
// A hall in front of a stairwell on every storey, and a room beside them. `stairs` are the stairs, lowest first.
const tower = (stairs, { heights = [3000, 3000, 3000, 3000], x = [2300, 7000], y = [1500, 5000], storey = {}, foot = { at: "end" }, head = { at: "start" } } = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: x, lines_y: y },
    ...Object.fromEntries(Array.from({ length: stairs.length + 1 }, (_, level) => [`storey:${NAMES[level]}`, {
      level,
      height: heights[level],
      [`room:Hall${level}`]: { type: "circulation", x: [0, x.length - 1], y: [0, 1] },
      [`room:Room${level}`]: { type: "living", x: [x.length - 1, x.length], y: [0, y.length] },
      [`door:${level}`]: { between: [`Hall${level}`, `Room${level}`], width: 800 },
      ...(level === 0 ? { "door:in": { between: ["outside", "Hall0"], side: "bottom", width: 1000 } } : {}),
      ...(stairs[level] ? { [`stair:S${level}`]: { x: [0, 1], y: [1, 2], ...stairs[level] }, [`opening:foot${level}`]: { between: [`Hall${level}`, `S${level}`], width: 900, ...foot } } : {}),
      ...(level > 0 ? { [`opening:head${level}`]: { between: [`Hall${level}`, `S${level - 1}`], width: 900, ...head } } : {}),
      ...storey[level]
    }]))
  }
});
const U = { up: "top", shape: "u", turn: "left" };
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json, null, 1)).plan;
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const codes = (resolved) => resolved.diagnostics.filter(({ code }) => !["NO_WINDOW", "CIRCULATION_SHARE"].includes(code)).map(({ code }) => code);
const clean = (json) => {
  const resolved = resolve(json);
  assert.deepEqual(errors(resolved), []);
  return resolved;
};
const stairOf = (resolved, name, part) => resolved.stairs.find((stair) => stair.name === name && stair.stair.part === part);
const joined = (resolved, storey) => resolved.connections.filter(({ rooms }) => rooms.some((room) => room === `Hall${storey}`)).flatMap(({ rooms }) => rooms).filter((room) => /^S/.test(room)).sort();

test("a stair takes the cells of the one that arrives, in every shape, and every storey is reached", () => {
  for (const stair of [U, { ...U, winders: true }, { ...U, first: 1300 }, { ...U, last: 1300 }]) {
    const resolved = clean(tower([stair, stair, stair]));
    assert.deepEqual(codes(resolved), [], JSON.stringify(stair));
    assert.deepEqual([0, 1, 2, 3].map((storey) => joined(resolved, storey)), [["S0"], ["S0", "S1"], ["S1", "S2"], ["S2"]]);
    // Each counts its floor once, on the storey it starts from.
    const alone = clean(tower([stair]));
    assert.equal(stairOf(resolved, "S1", "BOTTOM").area, stairOf(alone, "S0", "BOTTOM").area);
    assert.equal(resolved.storeys[1].area, resolved.storeys[0].area);
  }
});

test("the storey between names the well beside a wall, and the stair that goes on with it", () => {
  const resolved = clean(tower([U, U]));
  const beside = resolved.walls.filter((wall) => wallRooms(wall).includes("S1") && wall.storey === "First");
  assert.ok(beside.length >= 4);
  for (const wall of beside) assert.deepEqual([wall.rooms.includes("S0"), wall.stacked], [true, { S0: "S1" }]);
  // Nowhere else.
  for (const wall of resolved.walls) if (wall.storey !== "First") assert.equal(wall.stacked, undefined);
  assert.deepEqual(stairOf(resolved, "S0", "TOP").stacked.map(({ room }) => room), ["S1"]);
  assert.deepEqual(stairOf(resolved, "S1", "BOTTOM").stacked.map(({ room }) => room), ["S0"]);
});

test("one opening in front of both a head and a foot serves both; in front of one, that one", () => {
  const both = tower([U, U]);
  const first = both["plan:House"]["storey:First"];
  delete first["opening:head1"];
  first["opening:foot1"] = { between: ["Hall1", "S1"], width: 2000 };
  assert.deepEqual(joined(clean(both), 1), ["S0", "S1"]);
  // A railing stands across neither end.
  const resolved = clean(both);
  const opening = resolved.openings.find(({ storey, component }) => storey === "First" && ["S0", "S1", "Hall1"].includes(component));
  assert.deepEqual(openingRailings(resolved, opening), []);
  const one = tower([U, U]);
  delete one["plan:House"]["storey:First"]["opening:head1"];
  const missing = resolve(one);
  assert.deepEqual(joined(missing, 1), ["S1"]);
  assert.ok(codes(missing).some((code) => /STAIR|STOREY/.test(code)));
});

test("too close, the message gives the height left, where, and what to write, which then holds", () => {
  const turned = resolve(tower([U, { ...U, turn: "right" }]));
  assert.equal(errors(turned).length, 1);
  assert.match(errors(turned)[0], /^ROOM_OVERLAP S1 starts on First over S0, which rises there from Ground, and leaves only \d+ mm between the steps of S0 and its own underside, at x \d+ mm, y \d+ mm\. It needs 2000 mm there to walk under\. Give S1 the cells and the shape of S0, "shape":"u","up":"top","turn":"left": .*Or move S1 off the cells of S0\.$/);
  const low = tower([U, U], { heights: [2200, 3000, 3000] });
  const [message, ...more] = errors(resolve(low));
  assert.deepEqual(more, []);
  const higher = Number(/Make storey Ground at least (\d+) mm higher/.exec(message)[1]);
  clean(tower([U, U], { heights: [2200 + higher, 3000, 3000] }));
  assert.equal(errors(resolve(tower([U, U], { heights: [2200 + higher - 20, 3000, 3000] }))).length, 1);
});

test("a short first flight in a storey of another height is told the length that fits", () => {
  const stair = { ...U, first: 900 };
  const tried = tower([stair, stair], { heights: [3000, 2600, 3000], y: [1500, 4500] });
  const [message] = errors(resolve(tried));
  const first = Number(/Make its first flight reach out as far as that of S0: "first":(\d+)\./.exec(message)[1]);
  tried["plan:House"]["storey:First"]["stair:S1"].first = first;
  clean(tried);
});

test("no room goes under the upper stair over the lower one's well", () => {
  const closet = tower([U, U], { y: [1500, 3800, 5000], storey: { 0: { "stair:S0": { ...U, x: [0, 1], y: [1, 3] } }, 1: { "stair:S1": { ...U, x: [0, 1], y: [1, 3] }, "room:Closet": { type: "storage", x: [0, 1], y: [2, 3] } } } });
  assert.deepEqual(errors(resolve(closet)), ["ROOM_OVERLAP Closet and S0 overlap: the steps of S0 and S1 are there, one over the other, with no floor between them. Move Closet off both stairs."]);
});

test("stairs that share only some cells: a room stands under the upper one past the lower one's well", () => {
  // An L, and over it a C that starts like it and turns once more, over the landing the L arrives on.
  const plan = tower([{ up: "top", shape: "l", turn: "right", width: 900 }, { x: [0, 2], up: "top", shape: "c", turn: "right", width: 900, last: 900 }], {
    heights: [3000, 3200, 3000], x: [2800, 3900, 8000], y: [1500, 4800], foot: { at: "start", width: 850 },
    storey: {
      0: { "room:Store": { type: "storage", x: [1, 2], y: [1, 2] }, "door:s": { between: ["Hall0", "Store"], width: 700 } },
      1: { "room:Land1": { type: "circulation", x: [1, 2], y: [1, 2] }, "opening:l1": { between: ["Hall1", "Land1"], width: 900 }, "opening:head1": { between: ["Land1", "S0"], width: 850, at: "end" } },
      2: { "opening:head2": { between: ["Hall2", "S1"], width: 850, at: "end" } }
    }
  });
  const resolved = clean(plan);
  assert.deepEqual(stairOf(resolved, "S1", "BOTTOM").under.map(({ room }) => room), ["Land1"]);
  assert.deepEqual(stairOf(resolved, "S1", "BOTTOM").stacked.map(({ room, x }) => [room, x]), [["S0", [0, 1]]]);
  assert.ok(resolved.connections.some(({ rooms }) => rooms.includes("Land1") && rooms.includes("S0")));
  // Between the two on the storey where both are, no wall of the C stands across the L's well but the landing's.
  assert.ok(resolved.walls.filter(({ storey, rooms }) => storey === "First" && rooms.includes("S0") && rooms.includes("S1")).length === 0);
});

test("the floor inside two Ls is a room's or a void's on the storey between", () => {
  const L = { up: "top", shape: "l", turn: "right", width: 900, x: [0, 2], y: [1, 3] };
  const plan = (inside) => tower([L, L], { x: [950, 2800, 4000, 8000], y: [1500, 3700, 4700], foot: { at: "start", width: 850 }, storey: {
    0: { "room:Land0": { type: "circulation", x: [2, 3], y: [1, 3] }, "opening:l0": { between: ["Hall0", "Land0"], width: 900 } },
    1: { "room:Land1": { type: "circulation", x: [2, 3], y: [1, 3] }, "opening:l1": { between: ["Hall1", "Land1"], width: 900 }, "opening:head1": { between: ["Land1", "S0"], width: 850, at: "end" }, ...inside },
    2: { "room:Land2": { type: "circulation", x: [2, 3], y: [1, 3] }, "opening:l2": { between: ["Hall2", "Land2"], width: 900 }, "opening:head2": { between: ["Land2", "S1"], width: 850, at: "end" } }
  } });
  const room = clean(plan({ "room:Closet": { type: "storage", x: [1, 2], y: [1, 2] }, "door:c": { between: ["Land1", "Closet"], width: 700 } }));
  const closet = room.rooms.find(({ name }) => name === "Closet");
  assert.ok(closet.area > 3e6);
  const opened = clean(plan({ "void:Well": { x: [1, 2], y: [1, 2] } }));
  assert.equal(opened.storeys[1].area, room.storeys[1].area - closet.area);
  // The same floor is counted once: with nothing inside, the storey between has the Ls' own floor and no more.
  const bare = clean(plan({}));
  assert.ok(Math.abs(bare.storeys[1].area - bare.storeys[0].area) < 1e-6 * bare.storeys[0].area + 1, `${bare.storeys[1].area} ${bare.storeys[0].area}`);
});

test("a basement's stair counts too", () => {
  const plan = tower([U, U]);
  const house = plan["plan:House"];
  ["Ground", "First", "Second"].forEach((name, index) => { house[`storey:${name}`].level = index - 1; });
  delete house["storey:Ground"]["door:in"];
  house["storey:First"]["door:in"] = { between: ["outside", "Hall1"], side: "bottom", width: 1000 };
  assert.deepEqual(errors(resolve(plan)), []);
  assert.ok(!codes(resolve(plan)).includes("STOREY_NOT_REACHED"));
});

test("turned and mirrored, two stairs stay one over the other", () => {
  const source = JSON.stringify(tower([U, U]));
  const areas = clean(source).storeys.map(({ area }) => Math.round(area));
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
    const turned = clean(orientPlan(source, rotate, mirror));
    assert.deepEqual(turned.storeys.map(({ area }) => Math.round(area)), areas, `${rotate} ${mirror}`);
    assert.deepEqual(codes(turned), []);
    assert.deepEqual(joined(turned, 1), ["S0", "S1"]);
  }
});

test("the drawing passes from one stair to the other at a break line, and shows no part of both", () => {
  const resolved = clean(tower([U, U]));
  const cut = stairCut(stairOf(resolved, "S1", "BOTTOM"), stairOf(resolved, "S0", "TOP"), 50);
  assert.ok(cut.line.length >= 4);
  assert.ok(cut.shown.length > 0 && cut.hidden.length > 0);
  for (const a of [...cut.shown]) for (const b of [...cut.hidden, ...cut.gap]) {
    assert.ok(Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) < 1 || Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) < 1);
  }
});

test("a terrace reaches over the upper stair's first steps, and the house's wall stands at its edge", () => {
  const source = readFileSync(new URL("./plans/townhouse.plandl.json", import.meta.url), "utf8");
  const resolved = clean(source);
  const [well, terrace] = [stairOf(resolved, "Upper", "TOP"), resolved.terraces.find(({ name }) => name === "Roof")];
  assert.deepEqual(well.given.map(({ room }) => room), ["Roof"]);
  // Its ground runs up to the wall's outer face right across the house, over the stair too.
  assert.equal(terrace.outline.polygons.length, 1);
  assert.equal(terrace.outline.polygons[0].length, 4);
  assert.ok(resolved.walls.some(({ type, rooms, storey }) => storey === "Second" && type === "OUTER" && rooms.includes("Roof") && rooms.includes("Upper")));
  // A room there may go one step further: its floor is thinner.
  const far = JSON.parse(source);
  far["plan:Townhouse"]["gridline:TerraceEdge"].y = 3300;
  assert.match(errors(resolve(far))[0], /^ROOM_OVERLAP Roof and Upper overlap: .* A terrace of Second may reach over a stair's first steps only where 2000 mm or more is left between them and the underside of its floor, 400 mm thick/);
});
