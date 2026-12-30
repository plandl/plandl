// node --test modules/core/test/*.test.mjs (after npm run build) — SINK CORNER=START|END, a sink across a room's corner.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cornerSink, inferPlan, orientPlan, parsePlan, planSchema, resolveSource } from "@plandl/core/internal";

const CORNER = { wall: "top", offset: 0, width: 900, corner: "start" };
// A kitchen 3.5 x 3.3m inside, its sink in the top left corner and an L of units from it along the top and left walls.
const UNITS = {
  "cabinet:1": { wall: "top", offset: 900, width: 700 }, cooktop: { wall: "top", offset: 1600, width: 600 }, "cabinet:2": { wall: "top", offset: 2200, width: 600 },
  "cabinet:3": { wall: "left", offset: 1800, width: 600 }, fridge: { wall: "left", offset: 1200, width: 600 }
};
const kitchen = (pieces, { size = [3600, 3400], plan = {}, room = {} } = {}) => JSON.stringify({ version: "1.0", "plan:Home": {
  grid: { lines_x: [size[0]], lines_y: [size[1]] },
  "door:outside-Kitchen": { between: ["outside", "Kitchen"], side: "bottom", at: "end", width: 900 },
  "room:Kitchen": { x: [0, 1], y: [0, 1], type: "kitchen", "window:1": { wall: "right", offset: 1200, width: 1000 }, ...room, ...pieces },
  ...plan
} });
const resolve = (source) => resolveSource(source).plan;
const found = (source) => resolve(source).diagnostics.map(({ severity, code, message }) => `${severity} ${code} ${message}`);
const sinkOf = (source) => resolve(source).furniture.find((item) => item.type === "SINK");
const rounded = (points) => points.map(({ x, y }) => [Math.round(x), Math.round(y)]);
const same = (points) => rounded(points).map(String).sort();

test("a corner sink is a unit between two runs: its ends 600mm deep, its front across the corner, its aisle before that", () => {
  const source = kitchen({ sink: CORNER, ...UNITS });
  assert.deepEqual(found(source), []);
  const sink = sinkOf(source);
  assert.deepEqual([sink.width, sink.depth, sink.sinkCorner, sink.setInto, sink.corner], [900, 900, "START", undefined, undefined]);
  // The room's inner faces are at 50 and 3350mm.
  assert.deepEqual(rounded(sink.outline), [[50, 3350], [950, 3350], [950, 2750], [650, 2450], [50, 2450]]);
  const [aisle] = sink.clearance;
  assert.deepEqual([sink.clearance.length, aisle.where, aisle.depth], [1, "FRONT", 1000]);
  assert.deepEqual(rounded(aisle.area), [[950, 2750], [650, 2450], [1357, 1743], [1657, 2043]]);
  assert.deepEqual(sinkOf(kitchen({ sink: { ...CORNER, clearance: 0 } })).clearance, []);
});

test("without a corner a sink is what it was", () => {
  const sink = sinkOf(kitchen({ sink: { wall: "top", offset: 0, width: 900 } }));
  assert.deepEqual([sink.depth, sink.outline, "sinkCorner" in sink], [600, undefined, false]);
});

test("depth is width unless written, and neither is under 750mm", () => {
  assert.deepEqual(rounded(sinkOf(kitchen({ sink: { ...CORNER, depth: 1000 } })).outline), [[50, 3350], [950, 3350], [950, 2750], [650, 2350], [50, 2350]]);
  assert.deepEqual(found(kitchen({ sink: { ...CORNER, width: 750 }, ...UNITS })).filter((line) => line.startsWith("error")), []);
  const [narrow] = found(kitchen({ sink: { ...CORNER, width: 600 } }));
  assert.match(narrow, /^error INVALID_PARAMETER A corner sink's "width" 600 mm is too small: .* Make "width" at least 750 mm/);
  const [shallow] = found(kitchen({ sink: { ...CORNER, depth: 600 } }));
  assert.match(shallow, /^error INVALID_PARAMETER A corner sink's "depth" 600 mm is too small: .*"depth" along the other wall.* leave "depth" out/);
  assert.match(found(kitchen({ sink: { ...CORNER, corner: "left" } }))[0], /"corner" must be start or end, the end of its wall whose corner the sink stands in/);
});

test("the bowl is square to the front and inside the unit, whatever its size, with the tap behind it", () => {
  for (const [width, depth] of [[750, 750], [780, 780], [900, 900], [1050, 1050], [900, 1200], [1500, 800]]) {
    const { bowl, tap, front: [p, q], facing, outline, mirrored } = cornerSink(width, depth, "END");
    const ahead = (point) => (point.a - p.a) * facing.a + (point.d - p.d) * facing.d;
    const name = `${width}x${depth}`;
    assert.equal(mirrored, true);
    assert.equal(outline.length, 5);
    assert.ok(Math.abs(ahead(q)) < 1e-6 && Math.abs(Math.hypot(facing.a, facing.d) - 1) < 1e-9, name);
    assert.ok(Math.abs(ahead(bowl[0]) - ahead(bowl[1])) < 1e-6 && ahead(bowl[0]) < -100 && ahead(tap) < ahead(bowl[2]), name);
    assert.ok([...bowl, tap].every(({ a, d }) => a >= 50 && d >= 50 && a <= width - 50 && d <= depth - 50), name);
    assert.ok(Math.hypot(bowl[1].a - bowl[0].a, bowl[1].d - bowl[0].d) >= 250, name);
  }
});

test("SINK_NOT_IN_CORNER says how to put it there", () => {
  const off = (sink) => found(kitchen({ sink: { ...CORNER, ...sink } })).filter((line) => line.includes("SINK_NOT_IN_CORNER"));
  assert.match(off({ offset: 300 })[0], /^warning .*its left end stops 300 mm short of the wall beside it; use "offset":0\./);
  assert.match(off({ corner: "end", offset: 2000 })[0], /its right end stops 600 mm short of the wall beside it; use "offset":2600\./);
  assert.match(off({ padding: 100 })[0], /it stands 100 mm off its wall; remove "padding"/);
  assert.deepEqual(off({ corner: "end", offset: 2600 }), []);
  // A partition makes a corner too.
  const partition = { "partition:1": { wall: "top", offset: 1500, depth: 1200 } };
  assert.deepEqual(found(kitchen({ ...partition, sink: { ...CORNER, offset: 1600 } })).filter((line) => /IN_CORNER|OVERLAP/.test(line)), []);
});

test("a cabinet that runs into it is told where to start or stop, on either wall", () => {
  const overlap = (pieces) => found(kitchen({ sink: CORNER, ...pieces })).filter((line) => line.includes("FURNITURE_OVERLAP"));
  assert.match(overlap({ cabinet: { wall: "top", offset: 0, width: 3200 } })[0], /start the cabinet beside it with "offset":900,"width":2300\.$/);
  assert.match(overlap({ cabinet: { wall: "left", offset: 1000, width: 1700 } })[0], /stop the cabinet beside it with "width":1400, clear of the 900 mm it takes on that wall\.$/);
  assert.match(overlap({ cabinet: { wall: "top", offset: 0, width: 900 } })[0], /remove the cabinet it stands in\.$/);
  assert.match(overlap({ fridge: { wall: "left", offset: 2000, width: 600 } })[0], /Move it: "offset":1800\.$/);
  // Deep enough to hold it, a cabinet still does not: the sink is a unit of its own.
  assert.equal(overlap({ cabinet: { wall: "top", offset: 0, width: 1200, depth: 1000 } }).length, 1);
  assert.deepEqual(overlap({ cabinet: { wall: "top", offset: 900, width: 2300 } }), []);
});

test("it ends the worktop beside a cooktop, as a sink does", () => {
  const landing = (width) => found(kitchen({ sink: CORNER, "cabinet:1": { wall: "top", offset: 900, width }, cooktop: { wall: "top", offset: 900 + width, width: 600 }, "cabinet:2": { wall: "top", offset: 1500 + width, width: 600 } })).filter((line) => line.includes("COOKTOP_NO_LANDING"));
  assert.match(landing(200)[0], /200 mm on its left side and 600 mm on its right side/);
  assert.deepEqual(landing(300), []);
});

test("the same corner written on its other wall gives the same sink and the same warnings", () => {
  const other = { wall: "left", offset: 2400, width: 900, corner: "end" };
  // Rooms with units facing it across aisles wide and narrow, on the wall below and the wall on the right.
  const rooms = [[3600, 3400], [2200, 3400], [3600, 2200], [2000, 3400], [3600, 1900]];
  for (const size of rooms) for (const units of [
    { "cabinet:1": { wall: "right", offset: 200, width: size[1] - 300 } },
    { "cabinet:1": { wall: "bottom", offset: 0, width: 2000 } },
    { table: { wall: "top", offset: 900, padding: 900, width: 700, depth: 700, chairs: [] } }
  ]) {
    const codes = (sink) => found(kitchen({ sink, ...units }, { size })).map((line) => line.split(" ")[1]).filter((code) => /CLEARANCE|OVERLAP|CORNER/.test(code));
    const there = { ...other, offset: size[1] - 100 - 900 };
    assert.deepEqual(same(sinkOf(kitchen({ sink: there }, { size })).outline), same(sinkOf(kitchen({ sink: CORNER }, { size })).outline));
    assert.deepEqual(codes(there), codes(CORNER), `${size} ${JSON.stringify(units)}`);
  }
});

test("its aisle is kept from what stands before it, but not from the units beside it, deeper ones too", () => {
  const blocked = (pieces, size) => found(kitchen({ sink: CORNER, ...pieces }, { size })).filter((line) => /CLEARANCE_BLOCKED|CLEARANCE_INTO_WALL/.test(line));
  assert.match(blocked({ island: { wall: "top", offset: 1200, padding: 1300, width: 1200, clearance: 0 } })[0], /from the front of the corner sink\. Keep 1000 mm free/);
  assert.deepEqual(blocked({ fridge: { wall: "top", offset: 900, width: 700, depth: 750 }, "cabinet:1": { wall: "left", offset: 1200, width: 1200, depth: 700 } }), []);
  assert.match(blocked({ "window:1": { wall: "right", offset: 100, width: 600 } }, [1500, 1500])[0], /The corner sink in Kitchen is 707 mm from the wall in front of it\./);
});

test("turned and mirrored, it stays in its corner, its units beside it", () => {
  for (const sink of [CORNER, { ...CORNER, depth: 850 }]) {
    const source = kitchen({ sink, ...UNITS });
    for (const [turns, mirror] of [[0, true], [1, false], [2, false], [3, false], [1, true], [2, true], [3, true]]) {
      const turned = orientPlan(source, turns, mirror);
      assert.deepEqual(found(turned), found(source), `${turns} ${mirror}`);
      // Mirrored, x becomes 3600 - x; each turn clockwise, (x, y) becomes (y, width - x).
      let [width, height] = [3600, 3400];
      let points = sinkOf(source).outline;
      if (mirror) points = points.map(({ x, y }) => ({ x: width - x, y }));
      for (let turn = 0; turn < turns; turn += 1) {
        const across = width;
        points = points.map(({ x, y }) => ({ x: y, y: across - x }));
        [width, height] = [height, width];
      }
      assert.deepEqual(same(sinkOf(turned).outline), same(points), `${turns} ${mirror}`);
    }
  }
});

test("infer writes its depth, the schema takes corner on a sink, and an option may have one", () => {
  assert.match(inferPlan(kitchen({ sink: CORNER })).source.replace(/\s/g, ""), /"corner":"start","inferred":\{"depth":900\}/);
  assert.match(JSON.stringify(planSchema()), /"corner"/);
  assert.equal(parsePlan(kitchen({ sink: CORNER })).diagnostics.length, 0);
  assert.match(found(kitchen({ oven: { wall: "top", offset: 0, width: 600, corner: "start" } }))[0], /corner is not allowed here/);
  const { "cabinet:1": beside, ...units } = UNITS;
  const source = kitchen({
    "sink:1:Sink:Corner": CORNER, "cabinet:1:Sink:Corner": beside,
    "sink:1:Sink:Straight": { wall: "top", offset: 0, width: 900 }, "cabinet:1:Sink:Straight": beside,
    ...units
  }, { plan: { "group:Sink": { default: "Corner" } } });
  assert.deepEqual(found(source), []);
  assert.equal(sinkOf(source).sinkCorner, "START");
});

test("a pocket door's leaf behind it: it is piped to the corner's other wall instead", () => {
  const flat = (sink) => JSON.stringify({ version: "1.0", "plan:Home": {
    grid: { lines_x: [3600, 6600], lines_y: [3400] },
    "door:outside-Living": { between: ["outside", "Living"], side: "bottom", width: 900 },
    "room:Kitchen": { x: [0, 1], y: [0, 1], sink, "door:1": { wall: "right", offset: 1300, width: 900, type: "pocket", slide: "end" } },
    "room:Living": { x: [1, 2], y: [0, 1] }
  } });
  const pipes = (sink) => found(flat(sink)).filter((line) => line.includes("POCKET_WALL_FIXTURE"));
  assert.match(pipes({ wall: "right", offset: 2400, width: 900, corner: "end" })[0], /To pipe it to the other wall of its corner, write it on Kitchen\.top with "corner":"end"/);
  assert.deepEqual(pipes({ wall: "top", offset: 2600, width: 900, corner: "end" }), []);
});
