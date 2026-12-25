// node --test modules/core/test/orient-merged.test.mjs (after npm run build) — a plan with merged spaces turned and
// mirrored: a wall in several stretches is counted anew, so every piece stands where it stood, in all eight
// orientations and with each option on and off. The plans here are made up for these tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { optionSetup, orientPlan, parsePlan, resolveSource } from "../dist/internal.js";

const EIGHT = [false, true].flatMap((mirror) => [0, 1, 2, 3].map((quarters) => ({ quarters, mirror })));
const house = (parts, lines_x, lines_y) => ({ version: "1.0", "plan:House": { grid: { lines_x, lines_y }, ...parts } });

/** Where a point of a plan `width` by `height` is once it is mirrored and turned. */
const turnedPoint = (size, { quarters, mirror }) => ({ x, y }) => {
  let [width, height] = size;
  if (mirror) x = width - x;
  for (let turn = 0; turn < quarters; turn += 1) [x, y, width, height] = [y, width - x, height, width];
  return { x, y };
};

/** What stands on the walls, by JSON Pointer: the corners of each piece, and the middle of its back unless it is round. */
function pieces({ plan, document }) {
  const found = new Map();
  const put = ({ location }, points) => {
    const pointer = document.json.pointers[location.line - 1];
    found.set(pointer, [...(found.get(pointer) ?? []), ...points]);
  };
  for (const item of plan.furniture) {
    const [a, b] = item.footprint;
    put(item, [...item.footprint, ...(item.type === "PLANT" ? [] : [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }])]);
  }
  for (const opening of plan.openings) if (!opening.inferred) put(opening, [opening.start, opening.end]);
  for (const item of [...(plan.partitions ?? []), ...(plan.shafts ?? [])]) put(item, item.footprint);
  for (const item of [...(plan.steps ?? []), ...(plan.railings ?? [])]) put(item, [item.start, item.end]);
  return found;
}

const errors = ({ plan }) => plan.diagnostics.filter(({ severity }) => severity === "error").map(({ message }) => message);
const apart = (as, bs) => Math.max(...[[as, bs], [bs, as]].flatMap(([from, to]) => from.map((a) => Math.min(...to.map((b) => Math.hypot(a.x - b.x, a.y - b.y))))));

/** Every way to pick a plan's options. */
function selections(text) {
  return optionSetup(parsePlan(text).document).groups.reduce((all, { pick, options }) => (pick === "ONE"
    ? all.flatMap((picked) => options.map((option) => [...picked, option]))
    : options.reduce((some, option) => some.flatMap((picked) => [picked, [...picked, option]]), all)), [[]]);
}

/** The pieces of a turned plan that stand elsewhere than they did, turned: how far, by selection and pointer. */
function misplaced(json, turn, turned = orientPlan(JSON.stringify(json), turn.quarters, turn.mirror)) {
  const text = JSON.stringify(json);
  const found = [];
  for (const picked of selections(text)) {
    const [before, after] = [text, turned].map((source) => resolveSource(source, undefined, picked));
    assert.deepEqual(errors(before), [], "the plan as written has no errors");
    const { x, y } = before.plan.grid;
    const [was, now] = [pieces(before), pieces(after)];
    assert.ok(was.size > 0);
    assert.deepEqual([...now.keys()].sort(), [...was.keys()].sort());
    for (const [pointer, points] of was) {
      const by = apart(points.map(turnedPoint([x.at(-1), y.at(-1)], turn)), now.get(pointer));
      if (by > 0.2) found.push({ picked: picked.join("+"), piece: pointer.split("/").at(-1), by: Math.round(by) });
    }
    if (errors(after).length > 0) found.push({ picked: picked.join("+"), errors: errors(after) });
  }
  return found;
}

const standsInAllEight = (json) => {
  for (const turn of EIGHT) assert.deepEqual(misplaced(json, turn), [], JSON.stringify(turn));
};

// An L: a wing up from the left end of the room.
const L = house({
  "room:Wing": { x: [0, 1], y: [1, 2] },
  "room:Living": {
    type: "living", x: [0, 2], y: [0, 1], merge: ["Wing"],
    "window:1": { wall: "top", offset: 500, width: 900 }, "window:2": { wall: "top", offset: 4000, width: 1200 },
    "window:3": { wall: "right", offset: 300, width: 800 }, "window:4": { wall: "right", offset: 3300, width: 700 },
    "window:5": { wall: "left", offset: 3200, width: 900 }, "window:6": { wall: "bottom", offset: 600, width: 1000 },
    "cabinet:1": { wall: "top", offset: 3500, width: 1000 }, "cabinet:2": { wall: "right", offset: 3100, width: 1000 },
    "bed": { wall: "left", offset: 1000, width: 1400, nightstands: "start" }, "sofa": { wall: "bottom", offset: 3000, width: 2000 }
  }
}, [3000, 7000], [3000, 5000]);

// A U: its two arms start and end together, so their walls on the left and on the right lie beside each other.
const uRooms = {
  "room:West": { x: [0, 1], y: [1, 2] },
  "room:East": { x: [2, 3], y: [1, 2] },
  "room:Living": {
    type: "living", x: [0, 3], y: [0, 1], merge: ["West", "East"],
    "window:1": { wall: "left", offset: 500, width: 900 }, "window:2": { wall: "left", offset: 4000, width: 900 }, "window:3": { wall: "left", offset: 7000, width: 900 },
    "window:4": { wall: "right", offset: 500, width: 900 }, "window:5": { wall: "right", offset: 4500, width: 900 },
    "window:6": { wall: "top", offset: 500, width: 900 }, "window:7": { wall: "top", offset: 3000, width: 900 }, "window:8": { wall: "top", offset: 5700, width: 900 },
    "cabinet:1": { wall: "left", offset: 6200, width: 700 }, "cabinet:2": { wall: "right", offset: 6200, width: 900 }, "fridge": { wall: "right", offset: 3500, width: 600 },
    "sofa": { wall: "bottom", offset: 2000, width: 2000, padding: 300 }
  }
};
const U = house(uRooms, [2500, 5000, 7500], [3000, 6000]);

test("an L-shaped room of merged rooms keeps its pieces on every wall in all eight orientations", () => standsInAllEight(L));

test("a U-shaped room, whose stretches lie beside each other, keeps its pieces in all eight orientations", () => standsInAllEight(U));

test("a piece that runs on past its stretch is written from the other end, on its wall or from another", () => {
  // The room steps back on the right: what stands across the step starts on the other stretch once turned.
  const across = (piece) => house({
    "room:Bay": { x: [1, 2], y: [0, 2] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], merge: ["Bay"], ...piece }
  }, [3000, 6000], [3000, 5000]);
  const json = across({ "sofa": { wall: "top", offset: 1900, width: 2200 } });
  // A fridge is not turned: mirrored, it starts on the wall further back, "padding" off it, and runs on along the nearer.
  const fridge = across({ "fridge": { wall: "top", offset: 2600, width: 600 } });
  standsInAllEight(fridge);
  assert.deepEqual(JSON.parse(orientPlan(JSON.stringify(fridge), 0, true))["plan:House"]["room:Living"].fridge, { wall: "top", offset: 2700, width: 600, padding: 2000 });
  standsInAllEight(json);
  const sofa = JSON.parse(orientPlan(JSON.stringify(json), 0, true))["plan:House"]["room:Living"].sofa;
  assert.equal(sofa.width, 2200);
  assert.ok(sofa.padding > 0 || sofa.rotate !== undefined, JSON.stringify(sofa));
});

test("a door between two spaces stays on its wall when two stretches of it are as long", () => {
  const parts = { ...uRooms, "door:outside-Living": { between: ["outside", "Living"], side: "top", width: 900, at: "start" } };
  const { "window:6": _, "window:8": __, ...living } = uRooms["room:Living"];
  standsInAllEight(house({ ...parts, "room:Living": living }, [2500, 5000, 7500], [3000, 6000]));
});

test("a terrace that only an option extends keeps its furniture in place with the option on and off", () => {
  // With Long picked the deck's low or high end is no longer an edge, and its sides start and end elsewhere.
  const deck = (group) => house({
    "room:Hall": { type: "living", x: [0, 3], y: [1, 2], "window": { wall: "top", offset: 500, width: 1500 } },
    "terrace:Deck": {
      x: [0, 2], y: [0, 1],
      "table": { wall: "bottom", offset: 2600, padding: 1500, width: 1200, depth: 800, chairs: ["start", "front"] },
      "plant": { wall: "bottom", offset: 800, padding: 900, width: 500 },
      "bench": { wall: "left", offset: 1200, width: 1500 }
    },
    "terrace:End:Outside:Long": { x: [2, 3], y: [0, 1], merge: ["Deck"], "bench": { wall: "right", offset: 1000, width: 1500 } },
    "group:Outside": group
  }, [3000, 6000, 9000], [4000, 7000]);
  standsInAllEight(deck({ pick: "any" }));
  standsInAllEight(deck({ pick: "any", default: "Long" }));
});

test("where no one offset is right with an option on and off, a piece is right as the plan's defaults pick it", () => {
  // Steps cannot be written from another side, and mirrored, their side starts at the deck's edge or at the grid line.
  const json = house({
    "room:Hall": { type: "living", x: [0, 3], y: [1, 2] },
    "terrace:Deck": { x: [0, 2], y: [0, 1], "steps": { wall: "bottom", offset: 500, width: 1500 } },
    "terrace:End:Outside:Long": { x: [2, 3], y: [0, 1], merge: ["Deck"] },
    "group:Outside": { pick: "any" }
  }, [3000, 6000, 9000], [4000, 7000]);
  for (const turn of EIGHT) {
    const off = misplaced(json, turn);
    assert.deepEqual(off.filter(({ picked, errors: found }) => picked === "" || found), [], JSON.stringify(turn));
    // As far as the deck's edge stands out past the grid line.
    assert.ok(off.every(({ by }) => by <= 400), JSON.stringify(off));
  }
});

test("a merged room upstairs keeps its pieces, and a partition and a chimney on its walls, in all eight orientations", () => {
  const { "room:Living": living, ...arms } = uRooms;
  const { "cabinet:1": _, ...rest } = living;
  standsInAllEight({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [2500, 5000, 7500], lines_y: [3000, 6000] },
      "storey:Ground": { level: 0, height: 3000, "room:Hall": { type: "living", x: [0, 3], y: [0, 1], "window": { wall: "bottom", offset: 500, width: 900 } } },
      "storey:Upper": { level: 1, height: 3000, ...arms, "room:Living": { ...rest, "partition": { wall: "left", offset: 6400, depth: 900 }, "chimney": { wall: "right", offset: 6900, width: 600 } } }
    }
  });
});

test("a wall that is one stretch is turned as before, with nothing added to its pieces", () => {
  const json = house({ "room:Den": { type: "living", x: [0, 1], y: [0, 1], "sofa": { wall: "bottom", offset: 700, width: 2000 }, "window": { wall: "top", offset: 1000, width: 1200 } } }, [5000], [4000]);
  standsInAllEight(json);
  const den = JSON.parse(orientPlan(JSON.stringify(json), 2))["plan:House"]["room:Den"];
  assert.deepEqual([den.sofa, den.window], [{ wall: "top", offset: 2200, width: 2000 }, { wall: "bottom", offset: 2700, width: 1200 }]);
});

test("a building's rotate and mirror on a plot keep its merged rooms' pieces where they stood, turned", () => {
  for (const { quarters, mirror } of EIGHT) {
    const plot = {
      ...U,
      "plot:Lot": { points: [[0, 0], [30000, 0], [30000, 30000], [0, 30000]], "building:Home": { plan: "House", at: [8000, 8000], ...(quarters ? { rotate: quarters * 90 } : {}), ...(mirror ? { mirror } : {}) } }
    };
    const { plan } = resolveSource(JSON.stringify(plot));
    assert.deepEqual(errors({ plan }), []);
    const turned = turnedPoint([7500, 6000], { quarters, mirror });
    const corners = ({ furniture }) => furniture.map(({ footprint }) => footprint);
    const spans = ({ openings }) => openings.filter(({ inferred }) => !inferred).map(({ start, end }) => [start, end]);
    const [was, now] = [resolveSource(JSON.stringify(U)).plan, plan.plans[0].plan].map((one) => [...corners(one), ...spans(one)]);
    assert.equal(now.length, was.length);
    was.forEach((points, index) => assert.ok(apart(points.map(turned), now[index]) < 0.2, `piece ${index}, ${JSON.stringify({ quarters, mirror })}`));
  }
});
