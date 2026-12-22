// node --test modules/core/test/*.test.mjs (after npm run build) — a terrace of "type":"garden", the plants on it, and a
// courtyard the house closes in, which is outdoors but no way in.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyPatch, enclosedCourtyards, inferPlan, orientPlan, resolveSource } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";

/** Four rooms round a court 5000mm square, on a grid of three by three, with a front door into Living. */
const house = (court, more = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [4000, 9700, 13700], lines_y: [4000, 9700, 13700] },
    "terrace:Court": { x: [1, 2], y: [1, 2], ...court },
    "room:Living": { type: "living", x: [0, 3], y: [0, 1], window: { wall: "bottom", offset: 2000, width: 1500 } },
    "room:West": { x: [0, 1], y: [1, 3] },
    "room:East": { x: [2, 3], y: [1, 3] },
    "room:North": { x: [1, 2], y: [2, 3] },
    "door:Front": { between: ["outside", "Living"], side: "bottom", width: 1000 },
    "door:West": { between: ["Living", "West"], width: 800 },
    "door:East": { between: ["Living", "East"], width: 800 },
    "door:North": { between: ["West", "North"], width: 800 },
    "door:Court": { between: ["Living", "Court"], width: 900, at: "center" },
    ...more
  }
});
const PLANTS = {
  tree: { wall: "left", offset: 1000, padding: 800, width: 3000, type: "birch" },
  bush: { wall: "right", offset: 300, padding: 200, width: 900, type: "flowering" },
  flowers: { wall: "top", offset: 600, width: 2000, depth: 600 }
};
const garden = { type: "garden", ...PLANTS };
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json)).plan;
const found = (json) => resolve(json).diagnostics.map(({ severity, code, message }) => [severity === "error" ? `error ${code}` : code, message]);
const codes = (json) => found(json).map(([code]) => code);
const piece = (plan, type) => plan.furniture.find((item) => item.type === type);

test("a tree, a bush and flowers stand on a garden terrace as furniture does, and give no warning", () => {
  const plan = resolve(house(garden));
  assert.deepEqual(plan.diagnostics, []);
  assert.equal(plan.terraces[0].terraceType, "GARDEN");
  // The ground runs from 4350 to 9350: offset along the wall, padding out from it, the crown round.
  const box = (item) => [Math.min(...item.footprint.map((p) => p.x)), Math.min(...item.footprint.map((p) => p.y)), Math.max(...item.footprint.map((p) => p.x)), Math.max(...item.footprint.map((p) => p.y))].map(Math.round);
  assert.deepEqual(box(piece(plan, "TREE")), [5150, 5350, 8150, 8350]);
  assert.deepEqual(box(piece(plan, "BUSH")), [8250, 4650, 9150, 5550]);
  assert.deepEqual(box(piece(plan, "FLOWERS")), [4950, 8750, 6950, 9350]);
  assert.equal(piece(plan, "TREE").plantType, "BIRCH");
  // Without a type it is paved, as before.
  assert.equal(resolve(house({})).terraces[0].terraceType, undefined);
  assert.deepEqual(codes(house({})), []);
});

test("a plant anywhere else in a plan says what to write", () => {
  const messages = (json) => found(json).filter(([code]) => code === "MISPLACED_FIXTURE").map(([, message]) => message);
  const { bush } = PLANTS;
  const paved = messages(house({ bush }));
  assert.equal(paved.length, 1);
  assert.match(paved[0], /^A bush stands on Court, a paved terrace, .* Write "type":"garden" on "terrace:Court"/);
  assert.match(messages(house({}, { "room:East": { x: [2, 3], y: [1, 3], bush } }))[0], /^A bush stands in East, indoors/);
  assert.match(messages(house(garden, { roof: { over: "Court", type: "flat" } }))[0], /under the roof over it .*Remove that "roof:…"/);
  // The grass alone may lie under a roof.
  assert.deepEqual(messages(house({ type: "garden" }, { roof: { over: "Court", type: "flat" } })), []);

  const upper = (space) => ({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [5000, 10000], lines_y: [6000] },
      "storey:Ground": {
        "room:Living": { type: "living", x: [0, 1], y: [0, 1], window: { wall: "bottom", offset: 500, width: 1500 }, door: { wall: "bottom", offset: 3000, width: 900 } },
        "terrace:Court": { type: "garden", x: [1, 2], y: [0, 1], ...(space.ground ?? {}) }
      },
      "storey:Upper": { ...space.upper }
    }
  });
  assert.match(messages(upper({ upper: { "terrace:Balcony": { type: "garden", x: [1, 2], y: [0, 1], bush } } }))[0], /on storey Upper, above the ground it grows in/);
  assert.match(messages(upper({ ground: { bush }, upper: { "room:Loft": { overhang: true, x: [1, 2], y: [0, 1] } } }))[0], /under Loft on storey Upper/);
});

test("what a plant or a garden does not take is an error that says what it takes", () => {
  const first = (json) => found(json).find(([code]) => code.startsWith("error"));
  const court = (tree) => house({ type: "garden", tree });
  assert.match(first(court({ ...PLANTS.tree, depth: 3000 }))[1], /round|width/);
  assert.match(first(court({ at: [2000, 2000], width: 3000 }))[1], /wall/);
  assert.match(first(court({ ...PLANTS.tree, type: "pine" }))[1], /conifer/);
  assert.match(first(court({ ...PLANTS.tree, width: 6000 }))[1], /width|offset/i);
  assert.match(first(house({ type: "grass" }))[1], /"garden"/);
  assert.match(first(house({ type: "paved" }))[1], /garden/);
  assert.match(first(house({}, { "room:North": { type: "courtyard", x: [1, 2], y: [2, 3] } }))[1], /terrace/);
  assert.match(first(house({}, { tree: { wall: "left", offset: 0, width: 2000 } }))[1], /terrace|garden/);
});

test("a terrace merged into a garden is garden too; a paved one merges no garden", () => {
  const split = (a, b) => house({ x: [1, 2], y: [1, 2], ...a }, {
    grid: { lines_x: [4000, 9700, 13700], lines_y: [4000, 9700, 13700, 17700] },
    "room:North": { x: [0, 3], y: [3, 4] },
    "door:North": { between: ["West", "North"], width: 800 },
    "terrace:Back": { x: [1, 2], y: [2, 3], ...b }
  });
  const types = (json) => resolve(json).terraces.map((terrace) => terrace.terraceType);
  assert.deepEqual(types(split({ type: "garden", merge: ["Back"] }, {})), ["GARDEN", "GARDEN"]);
  assert.ok(codes(split({ merge: ["Back"] }, { type: "garden" })).includes("error INVALID_MERGE_TYPE"));
  // Side by side they stay what they are, and are one courtyard.
  const both = resolve(split({ type: "garden" }, {}));
  assert.deepEqual(both.terraces.map((terrace) => terrace.terraceType), ["GARDEN", undefined]);
  assert.deepEqual([...enclosedCourtyards(both)], [["Court", "Court"], ["Back", "Court"]]);
});

test("a courtyard the house closes in is no way in, garden or paved", () => {
  const closed = { "door:Front": undefined };
  for (const court of [garden, {}]) {
    assert.deepEqual([...enclosedCourtyards(resolve(house(court)))], [["Court", "Court"]]);
    const [entry] = found(house(court, closed)).filter(([code]) => code === "NO_ENTRANCE");
    assert.match(entry[1], /Court is open to the sky, but the house closes it in on every side, so a door there is no way in/);
  }
  // A side left open, to a terrace or to nothing, and it is a way in like any terrace.
  const { "room:North": _, "door:North": __, ...open } = house({}, closed)["plan:House"];
  assert.ok(!codes({ version: "1.0", "plan:House": open }).includes("NO_ENTRANCE"));
  const passage = { version: "1.0", "plan:House": { ...open, "terrace:Passage": { x: [1, 2], y: [2, 3] } } };
  assert.equal(enclosedCourtyards(resolve(passage)).size, 0);
  assert.ok(!codes(passage).includes("NO_ENTRANCE"));
});

test("a garage door onto a closed courtyard lets no car in", () => {
  const garage = (side) => house({}, { "room:East": { type: "garage", x: [2, 3], y: [1, 3], "door:Car": { wall: side, offset: 800, width: 2500, type: "sectional" } } });
  assert.ok(codes(garage("left")).some((code) => /^GARAGE_/.test(code)));
  assert.ok(!codes(garage("top")).some((code) => /^GARAGE_(NO_DOOR|DOOR_MISPLACED)$/.test(code)));
});

test("on a plot the path comes to the front door, not to the courtyard's", () => {
  const lot = (plan, building = {}) => ({
    version: "1.0",
    "plot:Lot": {
      points: [[0, 0], [22000, 0], [22000, 22000], [0, 22000]],
      "fence:1": { edge: 1, beyond: "road" },
      "gate:Gate": { edge: 1 },
      "building:House": { plan: "House", at: [4000, 4000], ...building },
      "path:Walk": { from: "Gate", to: "House" }
    },
    "plan:House": plan["plan:House"]
  });
  // The courtyard's door is written first, and is wider.
  const plan = house(garden);
  const { "door:Court": court, "door:Front": front, ...rest } = plan["plan:House"];
  const given = { "plan:House": { ...rest, "door:Court": { ...court, width: 1800, leaves: 2 }, "door:Front": front } };
  for (const turned of [{}, { rotate: 180 }, { mirror: true }]) {
    const placed = resolve(lot(given, turned));
    assert.deepEqual(placed.diagnostics.filter(({ severity }) => severity === "error"), []);
    const end = placed.paths?.[0]?.points?.at(-1) ?? placed.plot.paths[0].points.at(-1);
    assert.ok(turned.rotate === 180 ? end.y > 17000 : end.y < 5000, JSON.stringify(end));
  }
});

test("a garden turns, mirrors, infers and is patched as the rest of the plan is", () => {
  const source = `${JSON.stringify(house(garden), null, 2)}\n`;
  for (const turn of [[1], [2], [3], [0, true], [1, true]]) {
    const turned = orientPlan(source, ...turn);
    assert.notEqual(turned, source);
    const plan = resolve(turned);
    assert.deepEqual(plan.diagnostics, [], JSON.stringify(turn));
    assert.deepEqual(plan.furniture.map((item) => [item.type, item.width, item.plantType]).sort(), resolve(source).furniture.map((item) => [item.type, item.width, item.plantType]).sort());
  }
  const text = inferPlan(source).source;
  const court = JSON.parse(text)["plan:House"]["terrace:Court"];
  assert.equal(court.tree.inferred, undefined);
  assert.equal(court.bush.inferred, undefined);
  assert.deepEqual(resolve(text).diagnostics, []);

  const patched = applyPatch(source, JSON.stringify({ "plan:House": { "terrace:Court": { tree: null, "bush:2": { wall: "left", offset: 2000, width: 1000 } } } }));
  assert.deepEqual(patched.changes.map(({ change, pointer }) => `${change} ${pointer}`).sort(), ["added /plan:House/terrace:Court/bush:2", "removed /plan:House/terrace:Court/tree"]);
  assert.deepEqual(resolve(patched.source).diagnostics, []);
  const paved = applyPatch(source, JSON.stringify({ "plan:House": { "terrace:Court": { type: null } } }));
  assert.deepEqual(codes(paved.source), ["MISPLACED_FIXTURE", "MISPLACED_FIXTURE", "MISPLACED_FIXTURE"]);
});

test("the courtyard house: its way in is the front door, its roof is open over the courtyard", () => {
  const plan = resolve(readFileSync("examples/courtyard-house.plandl.json", "utf8"));
  assert.deepEqual(plan.diagnostics, []);
  assert.deepEqual([...enclosedCourtyards(plan).keys()].sort(), ["Garden", "Patio"]);
  const scene = buildScene(plan);
  assert.deepEqual(scene.entrances.map(({ y }) => y < 500), [true]);
  assert.equal(scene.solids.filter((solid) => solid.kind === "roof" && solid.holes?.length === 1).length, 1);
});
