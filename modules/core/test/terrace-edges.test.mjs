// node --test modules/core/test/terrace-edges.test.mjs (after npm run build) — outside steps and railings along the edge
// of a terrace, porch or balcony, and a door's own steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, inferPlan, orientPlan, resolveSource } from "@plandl/core/internal";

const text = (source) => (typeof source === "string" ? source : JSON.stringify(source));
const resolve = (source) => resolveSource(text(source)).plan;
const found = ({ diagnostics }, ...codes) => diagnostics.filter(({ code }) => codes.includes(code)).map(({ code, message }) => `${code} ${message}`);
const errors = ({ diagnostics }) => diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const valid = (source) => {
  const plan = resolve(source);
  assert.deepEqual(errors(plan), []);
  return plan;
};
const box = (points) => {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((value) => Math.round(value));
};
const railings = (plan) => (plan.railings ?? []).map(({ side, type, outline }) => `${type} ${side} ${box(outline).join(" ")}`).sort();

// A hall 7 x 4.5m with a terrace 2.5m deep along its bottom side: the ground of the whole one runs from -350 to 7350
// and from -350 up to the house wall's face at 2150.
const house = (terrace, more = {}) => ({ version: "1.0", "plan:House": {
  grid: { lines_x: [3000, 7000], lines_y: [2500, 7000] },
  "room:Hall": { x: [0, 2], y: [1, 2], "window:1": { wall: "top", offset: 1000, width: 1000 } },
  ...terrace ? { "terrace:Deck": { x: [0, 2], y: [0, 1], ...terrace }, "door:Hall-Deck": { between: ["Hall", "Deck"], width: 1000, at: "center" } } : {},
  ...more
} });

test("a terrace with neither steps nor a railing resolves as before", () => {
  const plan = valid(house({}));
  assert.equal("steps" in plan, false);
  assert.equal("railings" in plan, false);
});

test("steps take a whole side, outside the edge, 300mm a tread, and count in no area", () => {
  const plain = valid(house({}));
  const plan = valid(house({ steps: { wall: "bottom" } }));
  const [steps] = plan.steps;
  assert.deepEqual(steps.treads.map(box), [[-350, -650, 7350, -350], [-350, -950, 7350, -650]]);
  assert.equal(steps.landing, undefined);
  assert.equal(plan.terraces[0].area, plain.terraces[0].area);
  assert.equal(plan.totalArea, plain.totalArea);
  assert.deepEqual(plan.grid.outerDimensions, plain.grid.outerDimensions);
});

test("steps take part of a side from its left or bottom end, with as many treads as asked", () => {
  const [bottom] = valid(house({ steps: { wall: "bottom", offset: 1000, width: 2000, treads: 4 } })).steps;
  assert.equal(bottom.treads.length, 4);
  assert.deepEqual(box(bottom.outline), [650, -1550, 2650, -350]);
  const [left] = valid(house({ steps: { wall: "left", offset: 500, width: 1200 } })).steps;
  assert.deepEqual(box(left.outline), [-950, 150, -350, 1350]);
});

test("steps on two sides that meet go on round the corner, without overlapping", () => {
  const plan = valid(house({ "steps:1": { wall: "bottom" }, "steps:2": { wall: "left" } }));
  const [bottom, left] = plan.steps;
  assert.deepEqual(box(bottom.outline), [-950, -950, 7350, -350]);
  assert.deepEqual(box(left.outline).slice(0, 2), [-950, -950]);
  assert.deepEqual(found(plan, "STEPS_BLOCKED"), []);
});

test("a railing without a side takes every open side, and leaves out the steps", () => {
  assert.deepEqual(railings(valid(house({ railing: {}, steps: { wall: "bottom", offset: 1000, width: 2000 } }))), [
    "OPEN BOTTOM -310 -350 650 -310", "OPEN BOTTOM 2650 -350 7350 -310", "OPEN LEFT -350 -350 -310 2150", "OPEN RIGHT 7310 -310 7350 2150"
  ]);
});

test("a railing without a side takes what the ones with a side leave", () => {
  const plan = valid(house({ "railing:1": { wall: "left", type: "slats" }, "railing:2": { wall: "bottom", offset: 0, width: 3000, type: "solid" }, "railing:3": { type: "glass" }, steps: { wall: "right" } }));
  assert.deepEqual(plan.railings.map(({ type, side, height }) => `${side} ${type} ${height}`).sort(), ["BOTTOM GLASS 1000", "BOTTOM SOLID 1000", "LEFT SLATS 1800"]);
  const glass = plan.railings.find(({ type }) => type === "GLASS");
  assert.deepEqual(box(glass.outline), [2650, -350, 7350, -310]);
});

test("a side against the house gets a railing only where it is named", () => {
  const names = (railing) => railings(valid(house({ railing, steps: { wall: "left" } })));
  assert.ok(names({}).every((line) => !line.includes(" TOP ")));
  assert.ok(names({ wall: "top", type: "slats" }).some((line) => line.startsWith("SLATS TOP")));
});

test("merged terraces have one edge between them", () => {
  const plan = valid({ version: "1.0", "plan:House": {
    grid: { lines_x: [2000, 6000], lines_y: [2000, 6000] },
    "room:Hall": { x: [1, 2], y: [1, 2] },
    "terrace:Deck": { x: [0, 2], y: [0, 1], merge: ["Side"], railing: {}, steps: { wall: "left" } },
    "terrace:Side": { x: [0, 1], y: [1, 2] },
    "door:Hall-Deck": { between: ["Hall", "Deck"], width: 900 }
  } });
  assert.deepEqual(plan.railings.map(({ side }) => side).sort(), ["BOTTOM", "RIGHT", "TOP"]);
  assert.deepEqual(box(plan.steps[0].outline), [-950, -350, -350, 6350]);
});

test("a railing stops at a column, and at the posts of the terrace's roof", () => {
  const plan = valid(house({ railing: {}, steps: { wall: "left" } }, { roof: { over: "Deck" } }));
  const posts = plan.terraces[0].roof.posts.map(box);
  const bottom = plan.railings.filter(({ side }) => side === "BOTTOM").map(({ outline }) => box(outline));
  assert.ok(posts.length > 2 && bottom.length > 1);
  for (const [minX, , maxX] of bottom) for (const post of posts.filter(([, minY]) => minY < 0)) assert.ok(maxX <= post[0] || minX >= post[2], `${minX}-${maxX} through the post ${post}`);
});

test("a post of the terrace's roof that would stand in the steps' way moves to their end", () => {
  const posts = (steps) => valid(house(steps ? { steps } : {}, { roof: { over: "Deck" } })).terraces[0].roof.posts.map(box).filter(([, minY]) => minY < 0);
  const before = posts();
  const middle = before.find(([minX, , maxX]) => minX > 0 && maxX < 7000);
  assert.ok(middle, "a post between the corners");
  const after = posts({ wall: "bottom", offset: 3000, width: 2000 });
  // Steps from 2650 to 4650.
  assert.ok(after.every(([minX, , maxX]) => maxX <= 2650 || minX >= 4650), JSON.stringify(after));
  assert.ok(after.length >= before.length);
});

test("a door's own steps are 200mm wider on each side, with a landing under a leaf that opens out", () => {
  const door = (more) => valid(house(undefined, { "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000, at: "center", ...more } }));
  const [inward] = door({ steps: 2 }).steps;
  const [minX, minY, maxX, maxY] = box(inward.outline);
  assert.deepEqual([maxX - minX, maxY - minY, maxY], [1400, 600, 2150]);
  assert.equal(inward.landing, undefined);
  const [outward] = door({ steps: 3, opening: "outward" }).steps;
  const landing = box(outward.landing);
  assert.ok(landing[3] - landing[1] >= 850 && landing[3] - landing[1] <= 1000);
  assert.equal(outward.treads.length, 3);
  assert.deepEqual(door({ steps: true }).steps[0].treads.length, 2);
});

test("steps that have no ground to go down to are errors that say where they go", () => {
  const say = (source) => errors(resolve(source));
  assert.deepEqual(say(house({ steps: { wall: "top" } })), ['STEPS_NOT_OUTSIDE The "steps" on Deck.top would go down into the house, which is beyond that side. Put them on its bottom, left or right side, or remove them.']);
  const onDoor = house({});
  onDoor["plan:House"]["door:Hall-Deck"].steps = 2;
  assert.match(say(onDoor)[0], /^STEPS_NOT_OUTSIDE .*onto the terrace Deck.*"terrace:Deck":\{"steps":\{"wall":"bottom"\}\}/);
  const upstairs = (more, door = {}) => ({ version: "1.0", "plan:House": {
    grid: { lines_x: [4000, 6400], lines_y: [2000, 6000] },
    "storey:Ground": { height: 3000, "room:Hall": { x: [0, 1], y: [1, 2], "door:1": { wall: "left", offset: 1000, width: 900 } }, "stair:Stair": { x: [1, 2], y: [1, 2], up: "top", shape: "u", turn: "left" }, "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, at: "start" } },
    "storey:Upper": { height: 3000, "room:Landing": { x: [0, 1], y: [1, 2] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 900, at: "start" }, "terrace:Balcony": { x: [0, 1], y: [0, 1], ...more }, "door:Landing-Balcony": { between: ["Landing", "Balcony"], width: 900, ...door } }
  } });
  assert.match(say(upstairs({ steps: { wall: "bottom" } }))[0], /^STEPS_NO_GROUND .*from the ground storey only/);
  assert.match(say(upstairs({}, { steps: 2 }))[0], /^STEPS_NO_GROUND/);
  const balcony = valid(upstairs({ railing: { type: "solid" } }));
  assert.deepEqual(balcony.railings.map(({ side, storey }) => `${storey} ${side}`).sort(), ["Upper BOTTOM", "Upper LEFT", "Upper RIGHT"]);
});

test("a part that does not fit, a second railing on one stretch, and half an offset are errors", () => {
  const say = (terrace) => errors(resolve(house(terrace)));
  assert.match(say({ steps: { wall: "bottom", offset: 6000, width: 3000 } })[0], /^STEPS_OUTSIDE_EDGE .*7700 mm long\. Make "offset" at most 4700 mm/);
  assert.match(say({ railing: { wall: "bottom", offset: 6000, width: 3000 } })[0], /^RAILING_OUTSIDE_EDGE .*do(es)? not fit/);
  assert.match(say({ "railing:1": { wall: "left" }, "railing:2": { wall: "left" } })[0], /^DUPLICATE_RAILING .*railing:1/);
  assert.match(say({ "railing:1": {}, "railing:2": {} })[0], /^DUPLICATE_RAILING/);
  assert.match(say({ "steps:1": { wall: "left" }, "steps:2": { wall: "left" } })[0], /^DUPLICATE_STEPS/);
  assert.match(say({ steps: { wall: "bottom", width: 1000 } })[0], /^MISSING_PARAMETER .*"offset"/);
  assert.match(say({ parapet: {} })[0], /"railing":\{"type":"solid"\}/);
  assert.match(say({ glass: {} })[0], /"railing":\{"type":"glass"\}/);
  assert.match(say({ half_wall: {} })[0], /"railing":\{"type":"solid"\}/);
  assert.match(say({ partition: { wall: "left", offset: 0, depth: 900 } })[0], /stands in a room.*"railing":\{"type":"solid"\}/);
  assert.match(say({ railing: { type: "bars" } })[0], /open, solid/);
  const room = house({});
  room["plan:House"]["room:Hall"].railing = {};
  assert.match(errors(resolve(room))[0], /"terrace:…"/);
});

test("steps that run into the house, another terrace or other steps are blocked", () => {
  const notch = (steps, more = {}) => ({ version: "1.0", "plan:House": {
    grid: { lines_x: [3000, 5000, 8000], lines_y: [3000, 7000] },
    "room:Hall": { x: [0, 3], y: [1, 2], "door:1": { wall: "top", offset: 1000, width: 900 } },
    "room:Wing": { x: [2, 3], y: [0, 1] },
    "door:Hall-Wing": { between: ["Hall", "Wing"], width: 900 },
    "terrace:Deck": { x: [0, 1], y: [0, 1], steps },
    "door:Hall-Deck": { between: ["Hall", "Deck"], width: 900 },
    ...more
  } });
  // 1.3m between the deck's edge and the wing's wall.
  assert.deepEqual(found(valid(notch({ wall: "right", treads: 4 })), "STEPS_BLOCKED"), []);
  assert.match(found(valid(notch({ wall: "right", treads: 5 })), "STEPS_BLOCKED")[0], /run into the wall of Wing\. They reach 1500 mm out/);
  const both = notch({ wall: "right", treads: 3 }, { "door:outside-Wing": { between: ["outside", "Wing"], side: "left", width: 900, steps: 3 } });
  assert.match(found(valid(both), "STEPS_BLOCKED")[0], /run into the steps on Deck\.right|run into the "steps" on Deck\.right/);
});

test("furniture against a solid railing is told the padding that clears it, and an open one takes any", () => {
  const lounger = (type, more = {}) => valid(house({ steps: { wall: "bottom" }, railing: { wall: "left", type }, lounger: { wall: "left", offset: 200, width: 700, ...more } }));
  assert.match(found(lounger("solid"), "FURNITURE_IN_RAILING")[0], /"padding":100/);
  assert.deepEqual(found(lounger("solid", { padding: 100 }), "FURNITURE_IN_RAILING"), []);
  assert.deepEqual(found(lounger("open"), "FURNITURE_IN_RAILING"), []);
});

test("a door to a terrace railed all round is no way in, unless there are steps or a gap", () => {
  const ways = (terrace) => found(valid(house(terrace)), "NO_ENTRANCE").length;
  assert.equal(ways({}), 0);
  assert.equal(ways({ railing: {} }), 1);
  assert.equal(ways({ railing: {}, steps: { wall: "bottom", offset: 1000, width: 1200 } }), 0);
  assert.equal(ways({ "railing:1": { wall: "left" }, "railing:2": { wall: "bottom" } }), 0);
  assert.equal(ways({ "railing:1": { wall: "left" }, "railing:2": { wall: "right" }, "railing:3": { wall: "bottom", offset: 0, width: 6000 } }), 0);
  assert.equal(ways({ "railing:1": { wall: "left" }, "railing:2": { wall: "right" }, "railing:3": { wall: "bottom", offset: 0, width: 7500 } }), 1);
});

test("plandl orient turns steps and railings with the plan", () => {
  const source = formatPlan(house({ steps: { wall: "bottom", offset: 1000, width: 2000 }, railing: { wall: "left", type: "solid" } }));
  const size = (plan) => [plan.steps, plan.railings].map((list) => list.map(({ outline }) => { const [a, b, c, d] = box(outline); return [c - a, d - b]; }));
  const before = size(valid(source));
  for (const turn of [[1], [2], [3], [0, true], [1, true]]) {
    const turned = valid(orientPlan(source, ...turn));
    const swap = turn[0] % 2 === 1;
    assert.deepEqual(size(turned), before.map((list) => list.map(([w, d]) => (swap ? [d, w] : [w, d]))), JSON.stringify(turn));
    // Still beside the same end of the house: the distance from the steps' middle to the railing's stays.
    const apart = (plan) => { const [a, b] = [box(plan.steps[0].outline), box(plan.railings[0].outline)]; return Math.round(Math.hypot((a[0] + a[2] - b[0] - b[2]) / 2, (a[1] + a[3] - b[1] - b[3]) / 2)); };
    assert.equal(apart(turned), apart(valid(source)), JSON.stringify(turn));
  }
});

test("infer leaves the steps and railings as they are written", () => {
  const source = formatPlan(house({ steps: { wall: "bottom" }, railing: {} }));
  const { source: inferred } = inferPlan(source);
  const terrace = JSON.parse(inferred)["plan:House"]["terrace:Deck"];
  assert.deepEqual([terrace.steps, terrace.railing], [{ wall: "bottom" }, {}]);
  assert.deepEqual(errors(resolve(inferred)), []);
});

const lot = (building, terrace, more = {}) => ({ version: "1.0", "plot:Lot": {
  points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]],
  "fence:1": { edge: 1, type: "open", beyond: "road" },
  "gate:Gate": { edge: 1 },
  "building:House": { plan: "House", ...building },
  "path:Walk": { from: "Gate", to: "House" },
  ...more
}, ...Object.fromEntries(Object.entries(house(terrace)).filter(([key]) => key === "plan:House")) });

test("on a plot the path ends at the foot of the front door's steps", () => {
  const end = (terrace) => valid(lot({ at: [6000, 6000] }, terrace)).paths[0].points.at(-1);
  assert.equal(end({}).y, 6000);
  assert.equal(end({ steps: { wall: "bottom" } }).y, 5400);
  // On the terrace's left side, the way in is there.
  const left = end({ steps: { wall: "left" }, railing: {} });
  assert.equal(left.x, 5400);
  assert.ok(left.y > 6000);
});

test("outside steps stay on the plot, off its trees and clear of garden furniture", () => {
  const steps = { steps: { wall: "bottom" } };
  assert.deepEqual(errors(resolve(lot({ at: [6000, 400] }, steps))).map((line) => line.split(" ")[0]), ["BUILDING_OUTSIDE_PLOT"]);
  assert.match(errors(resolve(lot({ at: [6000, 6000] }, steps, { "tree:1": { at: [7000, 5700], width: 3000 } })))[0], /^BUILDING_ON_TREE The outside steps/);
  assert.match(errors(resolve(lot({ at: [6000, 6000] }, steps, { "lounger:1": { at: [7000, 4900], width: 700 } })))[0], /^ON_BUILDING .*outside steps of House/);
});

test("the steps of a building are no garden", () => {
  const area = (terrace) => valid(lot({ at: [6000, 6000] }, terrace, { "path:Walk": undefined, "gate:Gate": { edge: 1, offset: 1000 } })).plot.gardenArea;
  assert.equal(Math.round(area({}) - area({ steps: { wall: "bottom" } })), 7700 * 600);
});
