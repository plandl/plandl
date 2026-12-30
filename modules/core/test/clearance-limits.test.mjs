// node --test modules/core/test/clearance-limits.test.mjs (after npm run build) — where each clearance starts to warn:
// rooms that are bad to live in, each of which must keep its warning, beside the same room with just enough floor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADVICE, parsePlan, resolvePlan } from "../dist/internal.js";

const check = (json) => {
  const parsed = parsePlan(JSON.stringify(json));
  const { diagnostics } = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(diagnostics.filter(({ severity }) => severity === "error").map(({ message }) => message), []);
  return diagnostics;
};
/** One room, `width` x `height` mm inside its 100mm walls' centre lines, with a door out on its right. */
const room = (type, width, height, pieces) => ({
  version: "1.0",
  "plan:T": { grid: { lines_x: [width], lines_y: [height] }, "room:R": { type, x: [0, 1], y: [0, 1], "door:Out": { wall: "right", offset: height - 1300, width: 900, opening: "outward" }, ...pieces } }
});
const blocked = (...args) => check(room(...args)).filter(({ code }) => /^CLEARANCE|^COFFEE_TABLE_CLOSE$/.test(code)).map(({ message }) => message);

/** [what, a room that warns and how it says so, the same room that does not]. */
const LIMITS = [
  ["a wardrobe along the whole side of a bed",
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 1100, width: 1600 }, wardrobe: { wall: "left", offset: 300, width: 3900, depth: 600 } }], /wardrobe in R is 500 mm from the left side of the bed/,
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 1350, width: 1600 }, wardrobe: { wall: "left", offset: 300, width: 3900, depth: 600 } }]],
  ["a nightstand before a wardrobe",
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 1350, width: 1600, nightstands: "both" }, wardrobe: { wall: "left", offset: 300, width: 3900, depth: 600 } }], /nightstand of the bed in R is 300 mm from the front of the wardrobe\. Keep 700 mm/,
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 1750, width: 1600, nightstands: "both" }, wardrobe: { wall: "left", offset: 300, width: 3900, depth: 600 } }]],
  ["a desk before half a wardrobe",
    ["bedroom", 5000, 4600, { wardrobe: { wall: "left", offset: 600, width: 1500, depth: 600 }, desk: { wall: "bottom", offset: 850, width: 1400, depth: 700 } }], /desk in R is 250 mm from the front of the wardrobe/,
    ["bedroom", 5000, 4600, { wardrobe: { wall: "left", offset: 600, width: 1500, depth: 600 }, desk: { wall: "bottom", offset: 1300, width: 1400, depth: 700 } }]],
  ["a TV at the foot of a bed",
    ["bedroom", 5000, 2950, { bed: { wall: "top", offset: 1500, width: 1600 }, tv_stand: { wall: "bottom", offset: 1500, width: 1500, depth: 400 } }], /450 mm from the foot of the bed\. Keep 600 mm/,
    ["bedroom", 5000, 3100, { bed: { wall: "top", offset: 1500, width: 1600 }, tv_stand: { wall: "bottom", offset: 1500, width: 1500, depth: 400 } }]],
  ["a dining table's bare side before a counter",
    ["kitchen", 5000, 3400, { cabinet: { wall: "top", offset: 300, width: 3000 }, table: { wall: "top", offset: 800, width: 1400, depth: 800, padding: 1100, chairs: ["front"] } }], /table in R is 500 mm from the front of the cabinet\. Keep 1000 mm/,
    ["kitchen", 5000, 4100, { cabinet: { wall: "top", offset: 300, width: 3000 }, table: { wall: "top", offset: 800, width: 1400, depth: 800, padding: 1600, chairs: ["front"] } }]],
  ["a dining table's chairs before a counter",
    ["kitchen", 5000, 4400, { cabinet: { wall: "top", offset: 300, width: 3000 }, table: { wall: "top", offset: 800, width: 1400, depth: 800, padding: 1500, chairs: ["back", "front"] } }], /550 mm from the front of the cabinet.*750 mm to its chairs/,
    ["kitchen", 5000, 4400, { cabinet: { wall: "top", offset: 300, width: 3000 }, table: { wall: "top", offset: 800, width: 1400, depth: 800, padding: 1700, chairs: ["back", "front"] } }]],
  ["furniture before a window down to the floor",
    ["bedroom", 5000, 4600, { window: { wall: "top", offset: 1000, width: 1800, tall: true }, wardrobe: { wall: "top", offset: 1200, width: 1200, depth: 600 } }], /wardrobe in R stands in front of the tall window/,
    ["bedroom", 5000, 4600, { window: { wall: "top", offset: 1000, width: 1800, tall: true }, armchair: { wall: "top", offset: 1200, width: 800 } }]],
  ["a coffee table by a sofa",
    ["living", 5000, 4600, { sofa: { wall: "left", offset: 1000, width: 2200, depth: 900 }, table: { wall: "left", offset: 1500, width: 1100, depth: 700, padding: 1000, chairs: [] } }], /100 mm from the front of the sofa\. Leave at least 300 mm/,
    ["living", 5000, 4600, { sofa: { wall: "left", offset: 1000, width: 2200, depth: 900 }, table: { wall: "left", offset: 1500, width: 600, depth: 600, padding: 950, chairs: [] } }]],
  ["a dining table's chairs before a wall",
    ["dining", 5000, 4600, { table: { wall: "left", offset: 1500, width: 1600, depth: 800, padding: 600, chairs: ["front", "back"] } }], /600 mm from the wall behind it.*\(750 mm is the least to a wall\)/,
    ["dining", 5000, 4600, { table: { wall: "left", offset: 1500, width: 1600, depth: 800, padding: 750, chairs: ["front", "back"] } }]],
  ["a double bed by a wall",
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 300, width: 1600 } }], /300 mm from the wall on its left side.*\(450 mm is the least to a wall\)/,
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 450, width: 1600 } }]],
  ["a wardrobe beside part of a double bed",
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 900, width: 1600 }, wardrobe: { wall: "top", offset: 0, width: 600, depth: 900 } }], /300 mm from the left side of the bed.* over a length of at least 1200 mm \(now 1100 mm\)/,
    ["bedroom", 5000, 4600, { bed: { wall: "top", offset: 900, width: 1600 }, wardrobe: { wall: "top", offset: 0, width: 600, depth: 750 } }]],
  ["a toilet by a side wall",
    ["bathroom", 3000, 2600, { toilet: { wall: "left", offset: 40, width: 520 } }], /too close to a side wall: it needs a space 760 mm wide/,
    ["bathroom", 3000, 2600, { toilet: { wall: "left", offset: 120, width: 520 } }]],
  ["a basin before a toilet",
    ["bathroom", 1650, 2600, { toilet: { wall: "left", offset: 900, width: 520 }, sink: { wall: "right", offset: 900, width: 600, depth: 500 } }], /350 mm from the front of the toilet/,
    ["bathroom", 2050, 2600, { toilet: { wall: "left", offset: 900, width: 520 }, sink: { wall: "right", offset: 900, width: 600, depth: 500 } }]],
  ["a shower closed in on every side",
    ["bathroom", 3000, 2600, { shower: { wall: "top", offset: 0, width: 900 }, sink: { wall: "top", offset: 0, width: 900, depth: 500, padding: 1200 }, cabinet: { wall: "top", offset: 950, width: 700, depth: 900 } }], /300 mm from the front of the shower/,
    ["bathroom", 3000, 2600, { shower: { wall: "top", offset: 0, width: 900 }, sink: { wall: "top", offset: 0, width: 900, depth: 500, padding: 1200 } }]],
  ["a cabinet behind a desk's chair",
    ["office", 2100, 3600, { desk: { wall: "left", offset: 600, width: 1400, depth: 700 }, cabinet: { wall: "right", offset: 50, width: 3300, depth: 600, clearance: 0 } }], /700 mm from the front of the desk/,
    ["office", 2100, 3600, { desk: { wall: "left", offset: 600, width: 1400, depth: 700 }, cabinet: { wall: "bottom", offset: 1350, width: 600, depth: 600, clearance: 0 } }]],
  ["two runs of bathroom units",
    ["bathroom", 1800, 3200, { "cabinet:1": { wall: "left", offset: 500, width: 1500, depth: 600 }, "cabinet:2": { wall: "right", offset: 100, width: 1200, depth: 600 } }], /aisle between the two runs of units in R is 500 mm wide\. Keep 700 mm/,
    ["bathroom", 2000, 3200, { "cabinet:1": { wall: "left", offset: 500, width: 1500, depth: 600 }, "cabinet:2": { wall: "right", offset: 100, width: 1200, depth: 600 } }]],
  ["a wardrobe before a doorway",
    ["bedroom", 5000, 4600, { wardrobe: { wall: "top", offset: 4000, width: 900, depth: 600, padding: 200 } }], /in front of the door.* over a width of at least 600 mm/,
    ["bedroom", 5000, 4600, { wardrobe: { wall: "top", offset: 4000, width: 900, depth: 550 } }]],
  ["a cabinet opening onto the foot of a single bed",
    ["bedroom", 3000, 3050, { bed: { wall: "top", offset: 0, width: 900 }, cabinet: { wall: "bottom", offset: 0, width: 900, depth: 600 } }], /350 mm from the front of the cabinet/,
    ["bedroom", 3000, 2750, { bed: { wall: "top", offset: 0, width: 900 }, cabinet: { wall: "bottom", offset: 0, width: 900, depth: 600, clearance: 0 } }]]
];

for (const [what, bad, says, good] of LIMITS) {
  test(`${what}: too little warns, enough does not`, () => {
    const messages = blocked(...bad);
    assert.ok(messages.some((message) => says.test(message)), messages.join("\n") || "no warning");
    assert.deepEqual(blocked(...good), []);
  });
}

test("a table joined to an island, a seat at a bed's foot and a lounger with one side free are no warnings", () => {
  assert.deepEqual(blocked("kitchen", 6000, 6000, { island: { wall: "left", offset: 2000, padding: 1500, width: 1600, depth: 900 }, table: { wall: "left", offset: 2000, padding: 2400, width: 1600, depth: 900, chairs: ["start", "end"] } }), []);
  for (const seat of ["armchair", "bench"]) assert.deepEqual(blocked("bedroom", 5000, 5000, { bed: { wall: "top", offset: 1500, width: 1600 }, [seat]: { wall: "top", offset: 1800, padding: 2050, width: 900, depth: 500, clearance: 0 } }), [], seat);
  const terrace = (offset) => check({ version: "1.0", "plan:T": { grid: { lines_x: [5000], lines_y: [4000, 8000] }, "room:R": { x: [0, 1], y: [0, 1], "door:Out": { wall: "top", offset: 200, width: 900 } }, "terrace:Deck": { x: [0, 1], y: [1, 2], "lounger:1": { wall: "bottom", offset: 2000, width: 700 }, "lounger:2": { wall: "bottom", offset, width: 700 } } } }).filter(({ code }) => code === "CLEARANCE_BLOCKED");
  assert.deepEqual(terrace(2800), []);
});

// --- doors into a hall ---

/** A hall `deep` mm across with a room over it, whose door opens into the hall, and a door out at its left. */
const hall = (type, deep, more = {}) => check({
  version: "1.0",
  "plan:T": {
    grid: { lines_x: [3000, 6000], lines_y: [deep, deep + 3000] },
    "room:Hall": { type: "circulation", x: [0, 2], y: [0, 1], "door:Out": { wall: "left", offset: 200, width: 900, opening: "outward" }, ...more },
    "room:R": { type, x: [0, 1], y: [1, 2], door: { wall: "bottom", offset: 1000, width: 800, opening: "outward" } },
    "room:Other": { x: [1, 2], y: [1, 2] },
    "door:Hall-Other": { between: ["Hall", "Other"], width: 800, at: "end" }
  }
}).filter(({ code }) => code === "DOOR_INTO_CORRIDOR").map(({ message }) => message);

test("a bathroom's door may open into a hall it leaves 850mm of; a bedroom's may not, a utility room's may", () => {
  assert.deepEqual(hall("bathroom", 1750), []);
  const [narrow, ...rest] = hall("bathroom", 1500);
  assert.deepEqual(rest, []);
  assert.match(narrow, /leaves only 700 mm to walk past when it stands open \(at least 850 mm\)\. Make it open into R: write "opening":"inward"\.$/);
  assert.equal(hall("bedroom", 1750).length, 1);
  assert.deepEqual(hall("utility", 1200), []);
  // A piece across from the door takes from what is left as a wall does.
  assert.equal(hall("bathroom", 1750, { cabinet: { wall: "bottom", offset: 1000, width: 900, depth: 300, clearance: 0 } }).length, 1);
});

test("a bathroom's door that swings across the way to another door is in the way", () => {
  const plan = (offset) => check({
    version: "1.0",
    "plan:T": {
      grid: { lines_x: [3000, 6000], lines_y: [2500, 5500] },
      "room:Hall": { type: "circulation", x: [0, 1], y: [0, 1], "door:Out": { wall: "bottom", offset: 200, width: 900, opening: "outward" } },
      "room:Bath": { type: "bathroom", x: [0, 1], y: [1, 2], door: { wall: "bottom", offset: 2000, width: 800, opening: "outward", hinge: "left" } },
      "room:Bed": { x: [1, 2], y: [0, 2], door: { wall: "left", offset, width: 800 } }
    }
  }).filter(({ code }) => code === "DOOR_INTO_CORRIDOR").map(({ message }) => message);
  assert.match(plan(1550)[0], /swings across the way to the door/);
  assert.deepEqual(plan(200), []);
});

test("a door across the foot of a stair is reported, one further off is not", () => {
  const plan = (deep, more = {}) => check({
    version: "1.0",
    "plan:T": {
      grid: { lines_x: [5000, 6200], lines_y: [deep, deep + 4800] },
      "storey:Ground": { level: 0,
        height: 3000,
        "room:Hall": { type: "circulation", x: [1, 2], y: [0, 1], "opening:Up": { wall: "top", offset: 100, width: 900 }, "door:Front": { wall: "bottom", offset: 100, width: 900 }, ...more },
        "room:Rest": { x: [0, 1], y: [0, 2] },
        "opening:Hall-Rest": { between: ["Hall", "Rest"], width: 900 },
        "stair:Stair": { x: [1, 2], y: [1, 2], up: "top" }
      },
      "storey:Upper": { level: 1, height: 3000, "room:Landing": { x: [0, 1], y: [1, 2] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 900, at: "end" } }
    }
  }).filter(({ code }) => code === "DOOR_AT_STAIR").map(({ message }) => message);
  assert.match(plan(1000)[0], /swings across the foot of Stair, where it meets whoever comes down: keep 400 mm before the first step clear of it/);
  assert.deepEqual(plan(1500), []);
});

// --- wardrobes and bathrooms ---

test("a wardrobe may be 450mm deep in a walk-in wardrobe, 600mm elsewhere", () => {
  const shallow = (type, depth) => check(room(type, 3000, 3000, { wardrobe: { wall: "left", offset: 200, width: 1500, depth } })).filter(({ code }) => code === "WARDROBE_TOO_SHALLOW").map(({ message }) => message);
  assert.deepEqual([shallow("storage", 450), shallow("bedroom", 600)], [[], []]);
  assert.match(shallow("storage", 440)[0], /at least 450 mm/);
  assert.match(shallow("bedroom", 590)[0], /at least 600 mm/);
});

test("a bathroom 1.2m to 1.4m wide is advice, a narrower one a warning", () => {
  const size = (width) => check(room("bathroom", width + 100, 3000, {})).filter(({ code }) => /^(ROOM_TOO_SMALL|BATHROOM_NARROW)$/.test(code)).map(({ code, severity }) => [code, severity]);
  assert.deepEqual(size(1190), [["ROOM_TOO_SMALL", "warning"]]);
  assert.deepEqual(size(1200), [["BATHROOM_NARROW", "advice"]]);
  assert.deepEqual(size(1400), []);
});

test("a bedroom behind its own walk-in wardrobe is a suite; behind a kitchen it is not", () => {
  const through = (type) => check({
    version: "1.0",
    "plan:T": {
      grid: { lines_x: [3000, 6000, 9000], lines_y: [4000] },
      "room:Hall": { type: "circulation", x: [0, 1], y: [0, 1], "door:Out": { wall: "left", offset: 200, width: 900 } },
      "room:Between": { type, x: [1, 2], y: [0, 1] },
      "room:Bed": { type: "bedroom", x: [2, 3], y: [0, 1] },
      "door:Hall-Between": { between: ["Hall", "Between"], width: 800 },
      "door:Between-Bed": { between: ["Between", "Bed"], width: 800 }
    }
  }).filter(({ code }) => code === "ACCESS_THROUGH_ROOM").length;
  assert.deepEqual([through("storage"), through("kitchen")], [0, 1]);
});

test("what describes a custom or a cost is advice", () => {
  for (const code of ["BEARING_NOT_STACKED", "FIREPLACE_NO_CHIMNEY", "CHIMNEY_STACK_TALL", "FEW_BATHROOMS", "CIRCULATION_SHARE", "WET_ROOM_NOT_STACKED", "DAY_ROOM_DEEPER", "DOOR_HINGE_SIDE"]) assert.ok(ADVICE.has(code), code);
});
