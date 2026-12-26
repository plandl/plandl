// node --test modules/core/test/room-faults.test.mjs (after npm run build) — checks inside a room that something beside
// what they look at used to silence or skew: the low floor under a stair, a wardrobe's slot, a full-length mirror, a
// corner fireplace, a vent in the next wall, a door's leaf that meets only a strip of a piece.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAny } from "./plans.mjs";

const house = (building) => resolveAny(JSON.stringify({ version: "1.0", "plan:House": building })).plan;
const issues = (plan, code) => {
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan.diagnostics.filter((diagnostic) => diagnostic.code === code).map(({ message }) => message);
};
const door = { wall: "bottom", offset: 1000, width: 900 };

test("the floor too low to use under a stair is no more than the room's own", () => {
  const plan = house({
    grid: { lines_x: [1150, 2300, 5000], lines_y: [1800, 4000, 5400] },
    "storey:Ground": {
      level: 0,
      "room:Hall": { x: [0, 3], y: [0, 1], door: { wall: "bottom", offset: 300, width: 900 } },
      "room:Side": { x: [2, 3], y: [1, 3] },
      "room:Store": { type: "utility", x: [1, 2], y: [2, 3] },
      "stair:Stair": { x: [0, 2], y: [1, 3], up: "top", shape: "u", turn: "right" },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900 },
      "opening:Hall-Side": { between: ["Hall", "Side"], width: 900 },
      "door:Side-Store": { between: ["Side", "Store"], width: 700 }
    },
    "storey:Upper": { level: 1, "room:Landing": { x: [0, 3], y: [0, 1] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 900, at: "end" } }
  });
  assert.match(issues(plan, "ROOM_TOO_SMALL")[0], /it has 0 m², without the 1\.36 m² under the stair/);
  assert.match(issues(plan, "LOW_FLOOR_EMPTY")[0], /takes 1\.36 m² of floor/);
});

test("a mirror on the wall beside a wardrobe's slot does not fill it", () => {
  const hall = (extra) => house({ grid: { lines_x: [2200], lines_y: [3000] }, "room:Hall": { x: [0, 1], y: [0, 1], door, wardrobe: { wall: "left", offset: 1600, width: 1200 }, ...extra } });
  const alone = issues(hall({}), "WARDROBE_WALL_GAP");
  assert.match(alone[0], /stops 100 mm short of the wall/);
  assert.deepEqual(issues(hall({ mirror: { wall: "top", offset: 50, width: 500 } }), "WARDROBE_WALL_GAP"), alone);
  // A piece that stands in the slot does.
  assert.deepEqual(issues(hall({ cabinet: { wall: "top", offset: 0, width: 600, depth: 90 } }), "WARDROBE_WALL_GAP"), []);
});

test("nothing stands in front of a full-length mirror, off the wall or against it, and no fix leaves it hidden", () => {
  const hall = (piece, mirror = {}) => house({ grid: { lines_x: [2200], lines_y: [3600] }, "room:Hall": { x: [0, 1], y: [0, 1], door, mirror: { wall: "left", offset: 1500, width: 500, tall: true, ...mirror }, ...piece } });
  for (const padding of [0, 30, 250]) {
    const [message, ...more] = issues(hall({ wardrobe: { wall: "left", offset: 1200, width: 1200, padding } }), "FURNITURE_OVERLAP");
    assert.match(message, /^The wardrobe in Hall stands in front of the full-length mirror and hides it\. Move the wardrobe: "offset":2000/);
    assert.doesNotMatch(message, /padding/);
    assert.deepEqual(more, []);
  }
  assert.equal(issues(hall({ bench: { wall: "left", offset: 1400, width: 800, padding: 30 } }), "FURNITURE_OVERLAP").length, 1);
  // Moved as the message says, beside it, or across the hall from it; and over a low piece an ordinary mirror hangs well.
  assert.deepEqual(issues(hall({ wardrobe: { wall: "left", offset: 2000, width: 1200 } }), "FURNITURE_OVERLAP"), []);
  assert.deepEqual(issues(hall({ wardrobe: { wall: "right", offset: 1500, width: 1200 } }), "FURNITURE_OVERLAP"), []);
  assert.deepEqual(issues(hall({ bench: { wall: "left", offset: 1400, width: 800 } }, { tall: undefined }), "FURNITURE_OVERLAP"), []);
});

test("a corner fireplace stands in a corner, as a corner shower does", () => {
  const living = (fireplace, chimney) => issues(house({ grid: { lines_x: [4500], lines_y: [4200] }, "room:Living": { x: [0, 1], y: [0, 1], door: { ...door, offset: 300 }, fireplace: { wall: "right", width: 1000, ...fireplace }, chimney: { wall: "right", width: 700, ...chimney } } }), "FIREPLACE_NOT_IN_CORNER");
  const [message] = living({ offset: 1600, corner: "start" }, { offset: 1600 });
  assert.match(message, /^The fireplace in Living does not stand in a corner of the room: its lower end stops 1600 mm short of the wall beside it; use "offset":0\. \("corner":"start" puts the corner at its lower end\.\)$/);
  assert.deepEqual(living({ offset: 0, corner: "start" }, { offset: 0 }), []);
  assert.deepEqual(living({ offset: 1600 }, { offset: 1600 }), []);
});

test("a vent that ends short of a deep room's wall gives it no air", () => {
  const deep = (wall, offset) => issues(house({
    grid: { lines_x: [2000, 6000], lines_y: [3000, 7000] },
    default: { inner_thickness: 250, outer_thickness: 400 },
    "storey:Deep": {
      level: -2,
      "room:Store": { type: "storage", x: [0, 1], y: [0, 1], vent: { wall, offset, width: 300 } },
      "room:Hall": { type: "circulation", x: [1, 2], y: [0, 1] },
      "room:Bedroom": { type: "bedroom", x: [0, 2], y: [1, 2], bed: { wall: "top", offset: 500, width: 1600 } },
      "door:a": { between: ["Hall", "Bedroom"], width: 900 },
      "door:b": { between: ["Hall", "Store"], width: 800, at: "start" }
    },
    "storey:Mid": { level: -1, "room:Cellar": { type: "storage", x: [0, 2], y: [0, 2] } },
    "storey:Ground": { level: 0, "room:Shed": { type: "storage", x: [0, 2], y: [0, 2] } }
  }), "NO_WINDOW").length;
  // In the wall between the store and the hall, right up to the bedroom's; then in the bedroom's own, from the other side.
  assert.equal(deep("right", 2400), 1);
  assert.equal(deep("top", 500), 0);
});

test("a door's leaf that meets a strip of a piece is stopped by it, however little floor they share", () => {
  const store = (offset) => issues(house({
    grid: { lines_x: [2000, 5000], lines_y: [3000] },
    "room:Hall": { x: [0, 1], y: [0, 1], type: "circulation" },
    "room:Store": { x: [1, 2], y: [0, 1], type: "storage", cabinet: { wall: "top", offset, width: 1000, depth: 400 } },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 },
    "door:Hall-Store": { between: ["Hall", "Store"], width: 900, at: "end" }
  }), "FURNITURE_IN_DOOR_SWING");
  assert.match(store(760)[0], /Move it: "offset":800/);
  assert.equal(store(740).length, 1);
  assert.deepEqual(store(800), []);
});
