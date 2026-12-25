// node --test modules/core/test/stair-edge.test.mjs (after npm run build) — an opening beside a stair's steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientPlan, openingRailings, resolveSource, stepRailings } from "@plandl/core/internal";

// A hall along the bottom that runs on under the second flight of a U stair, 2300mm across, up its left half.
const plan = (ground, { hall = { merge: ["Under"] }, under = {}, stair = { up: "top", shape: "u", turn: "right" }, x = [1150, 2300, 6000], y = [1600, 5400], cells = [[1, 2], [1, 2]], over = [[0, 2], [1, 2]] } = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: x, lines_y: y },
    "storey:Ground": { level: 0,
      height: 2800,
      "room:Hall": { type: "circulation", x: [0, x.length], y: [0, 1], ...hall },
      "room:Under": { x: cells[0], y: cells[1], ...under },
      "stair:Stair": { x: over[0], y: over[1], ...stair },
      "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 1000, at: "start" },
      ...ground
    },
    "storey:Upper": { level: 1, height: 2700, "room:Landing": { type: "circulation", x: [0, x.length], y: [0, 1] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 900, at: "end" } }
  }
});
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json, null, 1)).plan;
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const codes = (resolved) => resolved.diagnostics.map(({ code }) => code);
const clean = (json) => {
  const resolved = resolve(json);
  assert.deepEqual(errors(resolved), []);
  return resolved;
};
const edgeOf = (resolved) => resolved.openings.filter(({ edge }) => edge);
const OPEN = (between = ["Under", "Stair"], more = {}) => ({ [`opening:${between.join("-")}`]: { between, width: 2000, ...more } });

test("an opening beside a stair's steps takes the wall away, and is no way through", () => {
  const resolved = clean(plan(OPEN()));
  const [edge] = edgeOf(resolved);
  assert.deepEqual([edge.component, edge.side, edge.offset, edge.clearance, openingRailings(resolved, edge)], ["Under", "LEFT", 100, [], []]);
  assert.deepEqual(resolved.connections.filter(({ storey }) => storey === "Ground").map(({ rooms }) => rooms.join("-")).sort(), ["Hall-OUTSIDE", "Stair-Hall"].sort());
  // Nothing else changes: the same diagnostics as with the wall.
  assert.deepEqual(codes(resolved), codes(clean(plan({}))));
});

test("either space may be named first, and the wall may be named instead", () => {
  const [edge] = edgeOf(clean(plan(OPEN())));
  for (const ground of [OPEN(["Stair", "Under"]), OPEN(["Stair", "Under"], { side: "left" }), OPEN(["Under", "Stair"], { side: "right" })]) {
    const [other] = edgeOf(clean(plan(ground)));
    assert.deepEqual([other.start, other.end], [edge.start, edge.end], JSON.stringify(ground));
  }
  const [end] = edgeOf(clean(plan(OPEN(["Stair", "Under"], { at: "end" }))));
  assert.ok(end.start.y > edge.start.y);
  const named = clean(plan({}, { under: { "opening:1": { wall: "left", offset: 100, width: 2000 } } }));
  assert.deepEqual(edgeOf(named).map(({ start }) => start), [edge.start]);
});

test("the way in is still a door elsewhere: an opening onto the steps gives a room none, nor the stair its foot", () => {
  const closed = resolve(plan(OPEN(), { hall: {}, under: { type: "storage" } }));
  assert.ok(codes(closed).includes("UNREACHABLE_ROOM"));
  const json = plan(OPEN());
  delete json["plan:House"]["storey:Ground"]["opening:Hall-Stair"];
  assert.ok(codes(resolve(json)).includes("STAIR_NOT_CONNECTED"));
});

test("a door there stays an error, which offers the opening", () => {
  assert.match(errors(resolve(plan({ "door:Hall-Under": { between: ["Under", "Stair"], width: 700 } })))[0], /^ROOMS_NOT_ADJACENT Under is under Stair: .*To leave the steps open to Under instead, write an "opening:…" there/);
});

test("beside the floor inside an L, an opening is a way through before it is an edge", () => {
  // The first flight along the left side, the second along the top; the store under the second borders the floor inside.
  const L = { stair: { up: "top", shape: "l", turn: "right", width: 900 }, x: [950, 2600, 6000], y: [1600, 3700, 4700], over: [[0, 2], [1, 3]], cells: [[0, 2], [2, 3]], hall: {}, under: { type: "storage" } };
  const ways = clean(plan({ "opening:Under-Stair": { between: ["Under", "Stair"], width: 700 } }, L));
  assert.deepEqual([edgeOf(ways).length, ways.connections.filter(({ rooms }) => rooms.includes("Under")).length], [0, 1]);
});

test("turned and mirrored, the edge stays one", () => {
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) assert.equal(edgeOf(clean(orientPlan(JSON.stringify(plan(OPEN())), rotate, mirror))).length, 1, `${rotate} ${mirror}`);
});

test("a railing runs along the steps the opening bares, and none across the turn", () => {
  const railings = (more) => {
    const resolved = clean(plan(OPEN(["Under", "Stair"], more)));
    return stepRailings(resolved, edgeOf(resolved)[0]).map(({ outline }) => [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x)), Math.min(...outline.map(({ y }) => y)), Math.max(...outline.map(({ y }) => y))]);
  };
  // On the first flight's edge, on its steps, from y 1700 as far as the opening goes.
  assert.deepEqual(railings({}), [[1110, 1150, 1700, 3700]]);
  // The first flight ends at 4250, where the landing goes on over the room.
  assert.deepEqual(railings({ at: "end" }), [[1110, 1150, 3250, 4250]]);
});
