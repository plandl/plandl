// node --test modules/core/test/*.test.mjs (after npm run build) — the ways round the furniture of a room (ways.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientPlan, PLANDL_GUIDE, resolveSource } from "@plandl/core/internal";

const text = (value) => JSON.stringify(value, null, 2);
const plan = (value) => {
  const found = resolveSource(text(value)).plan;
  assert.deepEqual(found.diagnostics.filter(({ severity }) => severity === "error").map(({ message }) => message), []);
  return found;
};
const ways = (value) => plan(value).diagnostics.filter(({ code }) => code === "WAY_BLOCKED");
const said = (value) => ways(value).map(({ message }) => message);

/** A dining room open at its top: a table at the window with a chair on each side, and a sofa whose corner almost meets the table's. */
const dining = (change = {}) => ({
  version: "1.0",
  "plan:Flat": {
    grid: { lines_x: [2800], lines_y: [2880, 6400] },
    "room:Living": { type: "living", x: [0, 1], y: [1, 2], window: { wall: "left", offset: 800, width: 1600 }, "door:Out": { wall: "top", offset: 900, width: 900 } },
    "room:Dining": {
      type: "dining", x: [0, 1], y: [0, 1],
      "opening:1": { wall: "top", offset: 0, width: 2700 },
      window: { wall: "bottom", offset: 600, width: 1500 },
      tv_stand: { wall: "left", offset: 1200, width: 1400, depth: 400 },
      sofa: { wall: "right", offset: 1300, width: 1480, depth: 850 },
      table: { wall: "bottom", offset: 950, width: 750, depth: 1200, chairs: ["start", "end"] },
      ...change
    }
  }
});

test("a sofa's corner at a table's corner closes off the chairs behind it", () => {
  const found = ways(dining());
  assert.deepEqual(found.map(({ severity, location, message }) => [severity, location.line !== undefined, message]), [["warning", true,
    "Nobody can get to the chairs on the right side of the table in Dining: the only way there is between the table and the sofa, and the gap is 180 mm. Leave 600 mm to walk through, or at least 300 mm to get past sideways. Make the table smaller: \"depth\" at most 1040 mm. Or, if nobody sits on that side, write \"chairs\":[\"start\"]."]]);
  // What it suggests is enough.
  assert.deepEqual(said(dining({ table: { wall: "bottom", offset: 950, width: 750, depth: 1040, chairs: ["start", "end"] } })), []);
  assert.deepEqual(said(dining({ table: { wall: "bottom", offset: 950, width: 750, depth: 1200, chairs: ["start"] } })), []);
  assert.equal(said(dining({ table: { wall: "bottom", offset: 950, width: 750, depth: 1060, chairs: ["start", "end"] } })).length, 1);
});

/** A room 4.9 x 3.9m inside, its door at the left of its bottom wall; nothing in it. */
const kitchen = (room = {}, door = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [5000], lines_y: [4000] },
    "room:Room": { x: [0, 1], y: [0, 1], ...room },
    "door:Entrance": { between: ["outside", "Room"], side: "bottom", width: 1000, at: "start", ...door }
  }
});
/** Cabinets that reach from the right wall to `gap` straight below the table's corner: the chairs on that side are behind them. */
const TABLE = { wall: "top", offset: 2400, width: 1000, depth: 1800, chairs: ["start", "end"] };
const corner = (gap, more = {}) => kitchen({ table: TABLE, cabinet: { wall: "right", offset: 3900 - 1800 - gap - 600, width: 600, depth: 1500 }, ...more });

test("the least gap is 400mm beside a tall piece, kept to the millimetre", () => {
  assert.equal(said(corner(200)).length, 1);
  assert.match(said(corner(399))[0], /^Nobody can get to the chairs on the right side of the table in Room: .* between the (cabinet|table) and the (cabinet|table), and the gap is 399 mm\. Leave 600 mm .* at least 400 mm /);
  assert.deepEqual(said(corner(400)), []);
});

test("the least gap is 300mm beside a low piece: a bed, a sofa", () => {
  const low = (gap) => kitchen({ table: TABLE, sofa: { wall: "right", offset: 3900 - 1800 - gap - 900, width: 900, depth: 1500 } });
  assert.match(said(low(299))[0], /the gap is 299 mm\. .* at least 300 mm /);
  assert.deepEqual(said(low(300)), []);
});

test("another way round, however long, is a way", () => {
  // The table off the top wall: someone walks behind it.
  assert.deepEqual(said(corner(200, { table: { ...TABLE, padding: 700, depth: 1100 } })), []);
  // A door of the chairs' own side is a way in only where one gets to it from the front door.
  const round = corner(200);
  round["plan:House"].grid = { lines_x: [5000, 7000], lines_y: [4000] };
  round["plan:House"]["room:Hall"] = { x: [1, 2], y: [0, 1] };
  round["plan:House"]["room:Room"]["door:Side"] = { wall: "right", offset: 2700, width: 800 };
  assert.equal(said(round).length, 1);
  round["plan:House"]["room:Room"]["door:Front"] = { wall: "right", offset: 100, width: 800 };
  assert.deepEqual(said(round), []);
});

test("chairs, coffee tables, potted plants and what hangs on the wall are not in the way", () => {
  const between = { ...corner(700) };
  assert.deepEqual(said(between), []);
  const at = (piece) => corner(700, piece);
  assert.deepEqual(said(at({ plant: { wall: "right", offset: 1500, padding: 1500, width: 400 } })), []);
  assert.deepEqual(said(at({ "table:Low": { type: "coffee", wall: "right", offset: 1450, padding: 1400, width: 600, depth: 500 } })), []);
  assert.deepEqual(said(kitchen({ table: TABLE, wall_cabinet: { wall: "right", offset: 1300, width: 600, depth: 1700 } })), []);
});

test("one gap is one warning, with all that is behind it", () => {
  const found = said(corner(200, { "cabinet:Far": { wall: "right", offset: 3100, width: 700, depth: 400 } }));
  assert.equal(found.length, 1);
  assert.match(found[0], /the chairs on the right side of the table/);
  assert.match(found[0], /cabinet/);
});

test("where a warning is already about that gap, there is no second one", () => {
  const value = kitchen({ table: TABLE, cabinet: { wall: "right", offset: 1300, width: 600, depth: 1700 } });
  assert.deepEqual(plan(value).diagnostics.map(({ code }) => code), ["CLEARANCE_BLOCKED"]);
});

test("the move it suggests opens the way", () => {
  const value = corner(200);
  const [message] = said(value);
  value["plan:House"]["room:Room"].cabinet.offset = Number(message.match(/Move the cabinet: "offset":(\d+)/)[1]);
  assert.deepEqual(said(value), []);
});

test("on an upper storey someone comes up the stairs", () => {
  const upstairs = (gap) => ({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [5000, 7400], lines_y: [1200, 5200] },
      "storey:Ground": {
        level: 0, height: 2800,
        "room:Hall": { type: "circulation", x: [0, 1], y: [0, 2] },
        "room:Store": { type: "storage", x: [1, 2], y: [0, 1] },
        "stair:Stair": { x: [1, 2], y: [1, 2], up: "right", turn: "right" },
        "door:In": { between: ["outside", "Hall"], side: "left", width: 1000 },
        "door:Hall-Store": { between: ["Hall", "Store"], width: 800 },
        "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, at: "end" }
      },
      "storey:Upper": {
        level: 1, height: 2800,
        "room:Room": { x: [0, 1], y: [0, 2], table: { wall: "left", offset: 1000, width: 1000, depth: 2200, chairs: ["start", "end"] }, cabinet: { wall: "bottom", offset: 2200 + gap, width: 600, depth: 1000 }, "cabinet:Far": { wall: "bottom", offset: 2200 + gap + 600, width: 2700 - gap - 600, depth: 1000 } },
        "opening:Room-Stair": { between: ["Room", "Stair"], width: 900, at: "start" }
      }
    }
  });
  assert.equal(said(upstairs(200)).length, 1);
  assert.deepEqual(said(upstairs(450)), []);
});

test("turned, mirrored and with its keys in another order, a room says the same", () => {
  const count = (value) => ways(value).map(({ message }) => message.match(/gap is (\d+) mm/)[1]);
  const wanted = count(dining());
  for (const turn of [[1], [2], [3], [0, true], [1, true]]) assert.deepEqual(count(JSON.parse(orientPlan(text(dining()), ...turn))), wanted, turn.join());
  const backwards = (value) => value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).reverse().map(([key, inner]) => [key, backwards(inner)])) : value;
  assert.deepEqual(said(backwards(dining())), said(dining()));
});

test("the guide states the rule, and no code", () => {
  assert.match(PLANDL_GUIDE, /gap under 400mm, or 300mm beside a sofa, an armchair or a piece up to 600mm/);
  assert.doesNotMatch(PLANDL_GUIDE, /WAY_BLOCKED/);
});
