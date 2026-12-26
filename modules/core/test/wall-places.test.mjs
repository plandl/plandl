// node --test modules/core/test/wall-places.test.mjs (after npm run build) — where a door, an opening or a window
// stands in its wall: the order of the names in "between", merged rooms, a void beside a stair, one door written twice.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAny } from "./plans.mjs";

const house = (building) => resolveAny(JSON.stringify({ version: "1.0", "plan:House": building })).plan;
const issues = (plan, code) => plan.diagnostics.filter((diagnostic) => diagnostic.code === code);
const errors = (plan) => plan.diagnostics.filter(({ severity }) => severity === "error").map(({ code }) => code);
/** Where the opening on the page stands, whichever of its rooms it was written from. */
const place = (plan, a, b) => {
  const found = plan.openings.find((opening) => !opening.inferred && [opening.component, opening.otherRoom ?? ""].some((name) => name === a || name === b) && opening.type !== "WINDOW");
  return [found.start, found.end].map(({ x, y }) => [Math.round(x), Math.round(y)]).sort().join(" ");
};

const besideMerged = (between, width) => house({
  grid: { lines_x: [2000, 4000], lines_y: [2000, 4000] },
  "room:Living": { x: [0, 2], y: [0, 1], merge: ["Nook"], door: { wall: "bottom", offset: 300, width: 900 } },
  "room:Nook": { x: [1, 2], y: [1, 2] },
  "room:Study": { x: [0, 1], y: [1, 2] },
  "opening:1": { between, width, side: between[0] === "Study" ? "top" : "bottom" }
});

test("an opening fits its wall whichever of its two rooms is named first", () => {
  for (const width of [1950, 1900, 1200]) {
    const [one, other] = [besideMerged(["Study", "Living"], width), besideMerged(["Living", "Study"], width)];
    assert.deepEqual(errors(one), errors(other), `${width}`);
    if (errors(one).length === 0) assert.equal(place(one, "Study", "Living"), place(other, "Study", "Living"), `${width}`);
  }
});

test("a door to a terrace stands in the same place whichever is named first", () => {
  const plan = (between) => house({
    grid: { lines_x: [4000, 7000], lines_y: [3000, 7000] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 2], window: { wall: "left", offset: 1000, width: 2000 } },
    "room:Store": { type: "storage", x: [1, 2], y: [0, 1], window: { wall: "top", offset: 0, width: 900 } },
    "terrace:Terrace": { x: [1, 2], y: [1, 2] },
    "door:Living-Store": { between: ["Living", "Store"], width: 800 },
    "door:Terrace": { between, width: 1000, at: "start" }
  });
  const doorOf = (resolved) => {
    const door = resolved.openings.find((opening) => !opening.inferred && opening.width === 1000);
    return [door.start, door.end].map(({ x, y }) => [Math.round(x), Math.round(y)]).sort().join(" ");
  };
  assert.equal(doorOf(plan(["Terrace", "Living"])), doorOf(plan(["Living", "Terrace"])));
});

const besideVoid = (offset, building = {}) => house({
  grid: { lines_x: [950, 2050, 3000], lines_y: [2400, 3850, 4900] },
  "storey:Ground": {
    level: 0, height: 3000,
    "room:Hall": { x: [0, 3], y: [0, 1] },
    "stair:Stair": { x: [0, 3], y: [1, 3], up: "top", shape: "c", turn: "right" },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 },
    "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 800 }
  },
  "storey:Upper": {
    level: 1, height: 3000,
    "room:Gallery": { x: [0, 3], y: [0, 1] },
    "void:Well": { x: [1, 2], y: [1, 2] },
    "opening:Gallery-Stair": { wall: "Stair.bottom", offset, width: 800 }
  }
});

test("an offset on a stair's wall counts the part a void took from its middle", () => {
  const right = besideVoid(2050);
  assert.deepEqual(errors(right), []);
  const opening = right.openings.find((found) => !found.inferred && found.storey === "Upper");
  // The stair's clear side starts half a wall or a whole one in from the grid's edge, and 2050 from there is past the void.
  assert.ok(Math.min(opening.start.x, opening.end.x) >= 2050, `${opening.start.x}`);
  const onVoid = besideVoid(850);
  assert.deepEqual(errors(onVoid), ["OPENING_OUTSIDE_WALL"]);
  assert.match(issues(onVoid, "OPENING_OUTSIDE_WALL")[0].message, /"offset":\d+/, "it names an offset that fits");
});

test("a window that would run across merged rooms is told why it does not fit, and where it does", () => {
  const plan = house({
    grid: { lines_x: [4000], lines_y: [3000, 6000] },
    "room:Kitchen": { x: [0, 1], y: [0, 1] },
    "room:Living": { x: [0, 1], y: [1, 2], merge: ["Kitchen"], door: { wall: "top", offset: 300, width: 900 }, window: { wall: "right", offset: 2200, width: 1400 } }
  });
  const [issue] = issues(plan, "OPENING_OUTSIDE_WALL");
  assert.match(issue.message, /merge/);
  assert.match(issue.message, /"offset":\d+ or "offset":\d+/);
});

test("one door written in both of its rooms at the same place is written twice", () => {
  const study = { type: "office", x: [0, 1], y: [0, 1], window: { wall: "left", offset: 1000, width: 1500 } };
  const plan = (hall, door = { wall: "right", offset: 1000, width: 900, opening: "inward" }) => house({
    grid: { lines_x: [4000, 8000], lines_y: [4000] },
    "room:Study": { ...study, door },
    "room:Hall": { type: "circulation", x: [1, 2], y: [0, 1], "door:Front": { wall: "right", offset: 1000, width: 1000 }, ...hall }
  });
  const copy = { "door:Study": { wall: "left", offset: 1000, width: 900, opening: "outward" } };
  const [issue, ...more] = issues(plan(copy), "OPENINGS_OVERLAP");
  assert.deepEqual(more, []);
  assert.match(issue.message, /^The door between Study and Hall is written twice at the same place, here and on \/plan:House\/room:Study\/door\. .* Remove one of the two\.$/);
  assert.equal(issue.location.pointer, "/plan:House/room:Hall/door:Study");
  assert.deepEqual(issues(plan({}), "OPENINGS_OVERLAP"), [], "the same door written once");
});

test("between a hall and a room with a kitchen merged into it, a door stands in the room's own wall where it fits", () => {
  const open = (between, at, width = 1000) => house({
    grid: { lines_x: [4000, 7000], lines_y: [2000, 6000] },
    "room:Hall": { x: [0, 2], y: [1, 2], door: { wall: "top", offset: 300, width: 900 } },
    "room:Living": { x: [0, 1], y: [0, 1], merge: ["Kitchen"] },
    "room:Kitchen": { x: [1, 2], y: [0, 1] },
    "opening:1": { between, at, width }
  });
  const stands = (plan) => {
    const { start, end } = plan.openings.find((opening) => opening.type === "OPENING" && !opening.inferred);
    return [start, end].sort((a, b) => a.x - b.x).map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(" ");
  };
  for (const pair of [["Hall", "Living"], ["Living", "Hall"]]) {
    assert.equal(stands(open(pair, "end")), "2900,2000 3900,2000");
    assert.equal(stands(open(pair, "start")), "150,2000 1150,2000");
  }
  // The kitchen's own wall is named by its own name.
  for (const pair of [["Hall", "Kitchen"], ["Kitchen", "Hall"]]) assert.equal(stands(open(pair, "end")), "5850,2000 6850,2000");
});
