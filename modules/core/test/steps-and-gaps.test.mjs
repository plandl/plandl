// node --test modules/core/test/steps-and-gaps.test.mjs (after npm run build) — furniture at the top of outside steps,
// slots beside kitchen units, and a coffee table close to its seat.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAny } from "./plans.mjs";

const of = (building, code) => {
  const { diagnostics } = resolveAny(JSON.stringify({ version: "1.0", "plan:House": building })).plan;
  assert.deepEqual(diagnostics.filter(({ severity }) => severity === "error"), []);
  return diagnostics.filter((diagnostic) => diagnostic.code === code);
};
const messages = (building, code) => of(building, code).map(({ message }) => message);

/** A terrace 6 x 3m below a room, with steps along part of its lower side. */
const terrace = (steps, pieces) => ({
  grid: { lines_x: [6000], lines_y: [3000, 7000] },
  "terrace:Deck": { x: [0, 1], y: [0, 1], steps: { wall: "bottom", ...steps }, ...pieces },
  "room:Hall": { x: [0, 1], y: [1, 2], door: { wall: "bottom", offset: 2500, width: 900 } }
});
const blocked = (steps, pieces) => messages(terrace(steps, pieces), "STEPS_BLOCKED");
const narrow = { offset: 2000, width: 1200 };
const wide = { offset: 1000, width: 4000 };

test("a piece at the top of narrow steps is said, with how much is left and how far it moves", () => {
  const [message, ...more] = blocked(narrow, { bench: { wall: "bottom", offset: 1900, width: 1000 } });
  assert.deepEqual(more, []);
  assert.match(message, /^The bench on Deck stands at the top of the "steps" on Deck\.bottom, leaving 300 mm of their 1200 mm clear\./);
  assert.match(message, /Keep at least 900 mm of it clear, 700 mm deep, to walk on and off: move the bench on Deck 700 mm further in or aside/);
  // Moved in as far as it says, or aside, it is out of the way.
  assert.deepEqual(blocked(narrow, { bench: { wall: "bottom", offset: 1900, width: 1000, padding: 700 } }), []);
  assert.deepEqual(blocked(narrow, { bench: { wall: "bottom", offset: 3300, width: 1000 } }), []);
});

test("steps narrower than 900mm need all of their width", () => {
  assert.equal(blocked({ offset: 2000, width: 800 }, { plant: { wall: "bottom", offset: 2000, width: 400 } }).length, 1);
  assert.deepEqual(blocked({ offset: 2000, width: 800 }, {}), []);
});

test("wide steps need one way of 900mm, wherever it is", () => {
  const plants = (...offsets) => Object.fromEntries(offsets.map((offset, at) => [`plant:${at + 1}`, { wall: "bottom", offset, width: 500 }]));
  assert.deepEqual(blocked(wide, plants(1000, 4400)), []);
  // Three gaps, none of them 900mm wide.
  const [message] = blocked(wide, plants(1700, 2900, 4100));
  assert.match(message, /plant.*, .*plant.* and .*plant.* stand at the top of the "steps"/);
  assert.match(message, /leaving 700 mm of their 4000 mm clear/);
});

test("a table's chairs are pushed in, and what stands on another terrace does not count", () => {
  const table = { wall: "bottom", offset: 2000, padding: 750, width: 1200, chairs: ["back", "front"] };
  assert.deepEqual(blocked(narrow, { table }), []);
  assert.equal(blocked(narrow, { table: { ...table, padding: 200 } }).length, 1);
});

/** A kitchen 4 x 3m, its units on the wall across from the door. */
const kitchen = (units, type = "kitchen") => ({
  grid: { lines_x: [4000], lines_y: [3000] },
  "room:Kitchen": { type, x: [0, 1], y: [0, 1], door: { wall: "bottom", offset: 1500, width: 900 }, ...units }
});
const top = (offset, width, rest = {}) => ({ wall: "top", offset, width, ...rest });
const gaps = (units, type) => messages(kitchen(units, type), "UNIT_GAP");

test("a slot between a kitchen unit and the wall is said, and running the cabinet on closes it", () => {
  assert.deepEqual(gaps({ oven: top(1000, 600), cabinet: top(80, 920) }),
    ['The cabinet in Kitchen stops 80 mm short of the wall on its left side, a slot too narrow to use. Run it on with "offset":0,"width":1000, or leave at least 150 mm.']);
  assert.deepEqual(gaps({ oven: top(1000, 600), cabinet: top(0, 1000) }), []);
  assert.deepEqual(gaps({ oven: top(1000, 600), cabinet: top(150, 850) }), []);
  assert.deepEqual(gaps({ oven: top(1000, 600), cabinet: top(8, 992) }), []);
});

test("a slot between two units is said once, and moving either as it says closes it", () => {
  const found = gaps({ cabinet: top(0, 1000), oven: top(1100, 600) });
  assert.equal(found.length, 1);
  assert.match(found[0], /The cabinet in Kitchen stops 100 mm short of the (oven|cooker).*"width":1100/);
  assert.deepEqual(gaps({ cabinet: top(0, 1100), oven: top(1100, 600) }), []);
  const appliances = gaps({ oven: top(0, 600), dishwasher: top(660, 600) });
  assert.equal(appliances.length, 1);
  assert.match(appliances[0], /stops 60 mm short of the dishwasher.*Move the (oven|cooker) up with "offset":60/);
});

test("a piece at the end of a run is moved with the cabinet behind it made wider, so that the slot does not only move", () => {
  const [found] = gaps({ oven: top(1000, 600), cabinet: top(1600, 1600), fridge: top(3200, 600) });
  assert.match(found, /The fridge in Kitchen stops \d+ mm short of the wall on its right side.* Move the fridge up with "offset":\d+, and make the cabinet on its other side \d+ mm wider, or leave at least 150 mm\.$/);
});

test("a fridge may keep 50mm of air beside it", () => {
  assert.deepEqual(gaps({ oven: top(1500, 600), fridge: top(50, 600), cabinet: top(700, 800) }), []);
  assert.equal(gaps({ oven: top(1500, 600), fridge: top(90, 600), cabinet: top(690, 810) }).length, 1);
});

test("a room without a hob is no kitchen, and a plant beside a run is no part of it", () => {
  assert.deepEqual(gaps({ cabinet: top(80, 920) }, "office"), []);
  assert.deepEqual(gaps({ oven: top(0, 600), cabinet: top(600, 1000), plant: top(1680, 400) }), []);
});

test("a coffee table under 300mm from its seat is advice, not a warning", () => {
  const living = (padding) => ({
    grid: { lines_x: [6000], lines_y: [5000] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], door: { wall: "bottom", offset: 200, width: 900 }, sofa: { wall: "top", offset: 2000, width: 2200 }, table: { wall: "top", offset: 2400, padding, width: 1200, type: "coffee" } }
  });
  const [advice] = of(living(1100), "COFFEE_TABLE_CLOSE");
  assert.equal(advice.severity, "advice");
  assert.match(advice.message, /is 200 mm from.*Leave at least 300 mm between a coffee table and the seat\./);
  assert.deepEqual(of(living(1100), "CLEARANCE_BLOCKED"), []);
  assert.deepEqual(of(living(1200), "COFFEE_TABLE_CLOSE"), []);
});

test("at a corner sofa a coffee table's distance is to the return where that is nearer than the long side", () => {
  const living = (offset, padding = 1300) => messages({
    grid: { lines_x: [6000], lines_y: [5000] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], door: { wall: "bottom", offset: 4500, width: 900 }, sofa: { wall: "top", offset: 0, width: 2600, corner: "start" }, table: { wall: "top", offset, padding, width: 900, depth: 600, type: "coffee" } }
  }, "COFFEE_TABLE_CLOSE");
  assert.deepEqual(living(1000), ["The coffee table in Living is 100 mm from the corner sofa. Leave at least 300 mm between a coffee table and the seat."]);
  assert.match(living(1250, 1100)[0], /is 200 mm from the front of the corner sofa\./);
  assert.deepEqual(living(1200), []);
});

test("round the corner, it is the depth of the cabinet that closes the slot, and doing as it says clears it", () => {
  const corner = (depth) => ({ cooktop: { wall: "right", offset: 1000, width: 600 }, cabinet: { wall: "left", offset: 900, width: 2000, depth }, dishwasher: top(720, 600) });
  const [found, ...more] = gaps(corner(680));
  assert.deepEqual(more, []);
  assert.match(found, /^The dishwasher in Kitchen stops 40 mm short of the cabinet.* Make that cabinet 40 mm deeper, or move the dishwasher up with "offset":680/);
  assert.deepEqual(gaps(corner(720)), []);
});
