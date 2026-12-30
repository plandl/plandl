// node --test modules/core/test/*.test.mjs (after npm run build) — WARDROBE and CABINET with an end cut: ANGLED=START|END|BOTH, off at an
// angle with a door on the cut, and ROUNDED, round with open shelves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cutEndsGeometry, signedArea } from "@plandl/core/geometry";
import { formatPlan, orientPlan, planSchema, PLANDL_GUIDE, PLANDL_SPEC, resolveSource } from "@plandl/core/internal";

// A room 4 x 3.5m inside, its inner faces at 50 and 4050mm, 50 and 3550mm; its door opens outward unless one is given.
const OUT = { door: { wall: "bottom", offset: 3000, width: 900, opening: "outward" } };
const room = (pieces, type) => JSON.stringify({ version: "1.0", "plan:Home": {
  grid: { lines_x: [4100], lines_y: [3600] },
  "room:Room": { ...(type && { type }), x: [0, 1], y: [0, 1], ...OUT, ...pieces }
} });
const resolve = (source) => resolveSource(source).plan;
const found = (source) => resolve(source).diagnostics.map(({ severity, code, message }) => `${severity} ${code} ${message}`);
const codes = (source) => resolve(source).diagnostics.map(({ code }) => code);
const pieceOf = (source, type = "WARDROBE") => resolve(source).furniture.find((item) => item.type === type);
const same = (points) => points.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).sort();
const areaOf = (points) => Math.abs(signedArea(points.map(({ a, d, x = a, y = d }) => ({ x, y }))));
const TOP = { wall: "top", offset: 0, width: 2000 };
// The wardrobe runs the whole top wall, and the door in the right one opens toward it, hung from its far side.
const doorAt = (offset, more) => ({ wall: "right", offset, width: 800, hinge: "right", ...more });

test("ANGLED takes the front corner off an end, half the depth each way, and ROUNDED rounds it", () => {
  const angled = pieceOf(room({ wardrobe: { ...TOP, angled: "end" } }));
  assert.deepEqual([angled.width, angled.depth, angled.cutEnds], [2000, 700, { END: "ANGLED" }]);
  assert.deepEqual(same(angled.outline), same([{ x: 50, y: 3550 }, { x: 2050, y: 3550 }, { x: 2050, y: 3200 }, { x: 1700, y: 2850 }, { x: 50, y: 2850 }]));
  assert.deepEqual(same(angled.footprint), same([{ x: 50, y: 3550 }, { x: 2050, y: 3550 }, { x: 2050, y: 2850 }, { x: 50, y: 2850 }]));
  const start = pieceOf(room({ wardrobe: { ...TOP, offset: 2000, angled: "start" } }));
  assert.deepEqual(same(start.outline), same(angled.outline.map(({ x, y }) => ({ x: 4100 - x, y }))));
  const [plain, one, both, round] = [{}, { END: "ANGLED" }, { START: "ANGLED", END: "ANGLED" }, { END: "ROUNDED" }].map((ends) => areaOf(cutEndsGeometry(2000, 700, ends).outline));
  assert.deepEqual([plain - one, plain - both], [350 * 350 / 2, 350 * 350]);
  assert.ok(round > one && round < plain, "a rounded end keeps more than an angled one");
  assert.deepEqual(cutEndsGeometry(2000, 700, { START: "ROUNDED", END: "ANGLED" }).front, { a0: 350, a1: 1650 });
  // A cut stays at 45 degrees and inside the piece: two on a narrow one meet at its middle.
  assert.deepEqual(cutEndsGeometry(300, 700, { END: "ANGLED" }).cuts[0].size, 300);
  assert.deepEqual(cutEndsGeometry(600, 700, { START: "ANGLED", END: "ANGLED" }).outline.length, 5);
});

test("a cabinet takes both keys, and a mix of them", () => {
  const cabinet = pieceOf(room({ cabinet: { ...TOP, offset: 500, angled: "start", rounded: "end" } }), "CABINET");
  assert.deepEqual([cabinet.depth, cabinet.cutEnds], [600, { START: "ANGLED", END: "ROUNDED" }]);
  assert.deepEqual(codes(room({ cabinet: { ...TOP, angled: "both" } })), []);
});

test("a piece without the keys is what it was", () => {
  const plain = pieceOf(room({ wardrobe: TOP }));
  assert.deepEqual([plain.outline, "cutEnds" in plain, plain.clearance.length], [undefined, false, 1]);
});

test("what cannot be is an error that says what to write", () => {
  const first = (piece, kind = "wardrobe") => found(room({ [kind]: piece }))[0];
  assert.match(first({ ...TOP, angled: "both", rounded: "end" }), /^error CONFLICTING_PARAMETERS "angled" and "rounded" both name end, and an end of a wardrobe is cut one way\. Write end in one of them only\.$/);
  assert.match(first({ ...TOP, width: 900, corner: "start", angled: "end" }, "cabinet"), /^error CONFLICTING_PARAMETERS A corner cabinet's front is cut across the room's corner already, so it takes no "angled"\. Remove "angled", or remove "corner":"start"/);
  assert.match(first({ ...TOP, angled: "right" }), /"angled" must be start, end or both/i);
  assert.match(first({ ...TOP, angled: "end" }, "fridge"), /^error SCHEMA /);
});

test("a door that hits a square wardrobe clears one with its end cut, and the warning says so", () => {
  const swing = (wardrobe, offset) => found(room({ wardrobe, door: doorAt(offset) })).filter((line) => line.includes("FURNITURE_IN_DOOR_SWING"));
  const run = { ...TOP, width: 4000 };
  assert.deepEqual(swing(run, 1950), [], "far enough away");
  assert.match(swing(run, 2100)[0], /The wardrobe in Room is in the way of the door .* Or cut its right end off at an angle, 350 mm each way: "angled":"end"\.$/);
  assert.deepEqual(swing({ ...run, angled: "end" }, 2100), []);
  assert.deepEqual(swing({ ...run, rounded: "end" }, 2100), []);
  // The other end cut does not help, and the message adds this one to it.
  assert.match(swing({ ...run, angled: "start" }, 2100)[0], /"angled":"both"\.$/);
  assert.match(swing({ ...run, rounded: "start" }, 2100)[0], /"angled":"end"\.$/);
  // Nearer still, the leaf reaches the cut end too, and cutting is not offered.
  for (const wardrobe of [run, { ...run, angled: "end" }]) assert.match(swing(wardrobe, 2250)[0], /is in the way of the door/);
  assert.doesNotMatch(swing(run, 2250)[0], /angled/);
  // A cabinet is told too, and a bed is not.
  assert.match(found(room({ cabinet: { ...run, depth: 700 }, door: doorAt(2100) })).find((line) => line.includes("DOOR_SWING")), /"angled":"end"/);
  assert.doesNotMatch(found(room({ shoe_bench: { ...run, depth: 700 }, door: doorAt(2100) })).find((line) => line.includes("DOOR_SWING")), /angled/);
});

test("a wardrobe whose end stands in a doorway's way says when a cut would leave enough of it", () => {
  const way = (more) => found(room({ door: { ...OUT.door, offset: 900 }, wardrobe: { wall: "left", offset: 300, width: 2400, depth: 1200, ...more } }));
  assert.match(way({})[0], /^warning CLEARANCE_BLOCKED The wardrobe .*now 550 mm\).* Or cut its lower end off at an angle, 600 mm each way: "angled":"start"\.$/);
  assert.deepEqual(way({ angled: "start" }), []);
});

test("a piece beside may use the free corner, and one in front of the door on the cut is warned about", () => {
  const said = (wardrobe, piece) => found(room({ wardrobe, ...piece })).filter((line) => /CLEARANCE|OVERLAP/.test(line));
  // Beside the cut a plant stands clear; no floor is asked for here, so that only what it stands on counts.
  const beside = (more) => said({ ...TOP, clearance: 0, ...more }, { plant: { wall: "top", offset: 1800, padding: 560, width: 200 } });
  assert.match(beside({})[0], /^warning FURNITURE_OVERLAP/);
  assert.deepEqual(beside({ angled: "end" }), []);
  const chair = { armchair: { wall: "top", offset: 2150, padding: 500, width: 850 } };
  assert.deepEqual(said(TOP, chair), []);
  assert.match(said({ ...TOP, angled: "end" }, chair)[0], /^warning CLEARANCE_BLOCKED The armchair in Room is \d+ mm from the angled end of the angled-end wardrobe\. Keep 700 mm free there/);
  assert.deepEqual(said({ ...TOP, rounded: "end" }, chair), [], "open shelves ask for no floor of their own");
  assert.deepEqual(said({ ...TOP, angled: "end", clearance: 0 }, chair), []);
});

test("the floor before an angled end lies square to the cut, and against a wall there is none", () => {
  const clear = (wardrobe) => pieceOf(room({ wardrobe })).clearance;
  const [front, cut, more] = clear({ ...TOP, angled: "end" });
  assert.deepEqual([front.where, cut.where, cut.depth, more], ["FRONT", "FRONT_END", 700, undefined]);
  assert.deepEqual(same(cut.area), same([{ x: 2050, y: 3200 }, { x: 1700, y: 2850 }, { x: 2195, y: 2355 }, { x: 2545, y: 2705 }]));
  assert.deepEqual(clear({ ...TOP, angled: "both" }).map(({ where }) => where), ["FRONT", "FRONT_END"], "its start is in the room's corner");
  assert.deepEqual(clear({ ...TOP, offset: 1000, angled: "both" }).map(({ where }) => where), ["FRONT", "FRONT_START", "FRONT_END"]);
  assert.deepEqual(found(room({ wardrobe: { ...TOP, width: 4000, angled: "both" } })), []);
});

test("a sink or a cooktop is set into what the cut leaves of the worktop", () => {
  const kitchen = (offset, more) => ({ cabinet: { ...TOP, ...more }, cooktop: { wall: "top", offset, width: 600 } });
  const set = (pieces) => resolve(room(pieces)).furniture.find(({ type }) => type === "COOKTOP").setInto;
  assert.ok(set(kitchen(1100, { angled: "end" })) && set(kitchen(1400)));
  assert.equal(set(kitchen(1400, { angled: "end" })), undefined);
  assert.match(found(room(kitchen(1400, { angled: "end" }))).find((line) => line.includes("OVERLAP")), /keep it off the right end, 300 mm of which is cut away: "offset":1100 for the cooktop, or remove "angled"\./);
  assert.match(found(room(kitchen(100, { angled: "start" }))).find((line) => line.includes("OVERLAP")), /keep it off the left end, 300 mm of which is cut away: "offset":300 for the cooktop/);
});

test("turned and mirrored plans cut the same end", () => {
  for (const pieces of [{ wardrobe: { ...TOP, offset: 600, angled: "end" } }, { wardrobe: { ...TOP, offset: 600, angled: "start", rounded: "end" } }, { wardrobe: { ...TOP, offset: 1000, angled: "both" } },
    { wardrobe: { ...TOP, width: 4000 }, door: doorAt(2100) }]) {
    const source = room(pieces), piece = pieceOf(source);
    for (const [turns, mirror] of [[0, true], [1, false], [2, false], [3, false], [1, true], [2, true], [3, true]]) {
      const turned = orientPlan(source, turns, mirror), item = pieceOf(turned);
      assert.ok(Math.abs(areaOf(item.outline ?? item.footprint) - areaOf(piece.outline ?? piece.footprint)) < 1);
      assert.deepEqual(codes(turned), codes(source), `${JSON.stringify(pieces)} ${turns} ${mirror}`);
    }
    const mirrored = pieceOf(orientPlan(source, 0, true));
    assert.deepEqual(same(mirrored.outline ?? mirrored.footprint), same((piece.outline ?? piece.footprint).map(({ x, y }) => ({ x: 4100 - x, y }))));
  }
});

test("the schema, the specification and formatting know the keys", () => {
  const schema = planSchema(), text = JSON.stringify(schema);
  assert.match(text, /"wall-wardrobe":\{[^}]*(\}[^}]*)*?"angled":[^}]*\},"rounded":/);
  assert.match(PLANDL_SPEC, /"wardrobe:<n>", "cabinet:<n>" \.\.\. "angled"\|"rounded"\?:"start\|end\|both"/);
  assert.match(PLANDL_SPEC, /"rounded" rounds it as much, with open shelves/);
  assert.match(PLANDL_GUIDE, /An "angled" end keeps its piece's clearance before the cut too/);
  const once = formatPlan(JSON.parse(room({ wardrobe: { ...TOP, angled: "end", rounded: "start" } })));
  assert.equal(formatPlan(JSON.parse(once)), once);
});
