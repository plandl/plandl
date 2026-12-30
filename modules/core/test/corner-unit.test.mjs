// node --test modules/core/test/*.test.mjs (after npm run build) — CABINET and SINK CORNER=START|END, a unit across a room's corner, and
// SINK SHAPE=QUADRANT|PENTAGON CORNER=START|END, a small basin in one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cornerBasin } from "@plandl/core/geometry";
import { cornerUnit, inferPlan, orientPlan, parsePlan, planSchema, resolveSource } from "@plandl/core/internal";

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
  assert.deepEqual([sink.width, sink.depth, sink.unitCorner, sink.setInto, sink.corner], [900, 900, "START", undefined, undefined]);
  // The room's inner faces are at 50 and 3350mm.
  assert.deepEqual(rounded(sink.outline), [[50, 3350], [950, 3350], [950, 2750], [650, 2450], [50, 2450]]);
  const [aisle] = sink.clearance;
  assert.deepEqual([sink.clearance.length, aisle.where, aisle.depth], [1, "FRONT", 1000]);
  assert.deepEqual(rounded(aisle.area), [[950, 2750], [650, 2450], [1357, 1743], [1657, 2043]]);
  assert.deepEqual(sinkOf(kitchen({ sink: { ...CORNER, clearance: 0 } })).clearance, []);
});

test("without a corner a sink is what it was", () => {
  const sink = sinkOf(kitchen({ sink: { wall: "top", offset: 0, width: 900 } }));
  assert.deepEqual([sink.depth, sink.outline, "unitCorner" in sink], [600, undefined, false]);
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
    const { bowl, tap, front: [p, q], facing, outline, mirrored } = cornerUnit(width, depth, "END");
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
    // The run on the left goes on to its end, 850 or 900mm from the corner.
    const source = kitchen({ sink, ...UNITS, "cabinet:3": { wall: "left", offset: 1800, width: 1500 - (sink.depth ?? 900) } });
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
  assert.equal(sinkOf(source).unitCorner, "START");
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

// Corner cabinets.
const CABINET = { "cabinet:9": CORNER };
const cabinetOf = (source) => resolve(source).furniture.find((item) => item.unitCorner);

test("a corner cabinet is laid out as a corner sink is, and is part of the runs beside it", () => {
  const { "cabinet:1": beside, ...units } = UNITS;
  const source = kitchen({ ...CABINET, sink: { ...beside, width: 700 }, "cabinet:1": { wall: "top", offset: 2800, width: 400 }, "cabinet:3": units["cabinet:3"], cooktop: { wall: "left", offset: 1200, width: 600 }, "cabinet:4": { wall: "left", offset: 800, width: 400 }, fridge: { wall: "left", offset: 0, width: 600 } });
  assert.deepEqual(found(source), []);
  const cabinet = cabinetOf(source);
  assert.deepEqual([cabinet.type, cabinet.depth, cabinet.unitCorner], ["CABINET", 900, "START"]);
  assert.deepEqual(cabinet.outline, sinkOf(kitchen({ sink: CORNER })).outline);
  assert.deepEqual(cabinet.clearance, sinkOf(kitchen({ sink: CORNER })).clearance);
  const straight = resolve(kitchen({ cabinet: { wall: "top", offset: 0, width: 900 } })).furniture[0];
  assert.deepEqual([straight.depth, straight.outline, "unitCorner" in straight], [600, undefined, false]);
});

test("its worktop takes a hot pan from the cooktop beside it, on either wall", () => {
  const landing = (pieces) => found(kitchen(pieces)).filter((line) => line.includes("COOKTOP_NO_LANDING"));
  const cooktops = [[{ wall: "top", offset: 900, width: 600 }, { wall: "top", offset: 1500, width: 400 }], [{ wall: "left", offset: 1800, width: 600 }, { wall: "left", offset: 1400, width: 400 }]];
  for (const [cooktop, cabinet] of cooktops) {
    assert.deepEqual(landing({ ...CABINET, cooktop, cabinet }), []);
    assert.equal(landing({ sink: CORNER, cooktop, cabinet }).length, 1);
  }
});

test("what a wrong corner cabinet is told", () => {
  const says = (pieces, code) => found(kitchen(pieces)).filter((line) => line.includes(code));
  assert.match(says({ "cabinet:9": { ...CORNER, offset: 300 } }, "CABINET_NOT_IN_CORNER")[0], /The corner cabinet in Kitchen .*its left end stops 300 mm short of the wall beside it; use "offset":0\. \("corner":"start" puts/);
  assert.match(says({ "cabinet:9": { ...CORNER, width: 600 } }, "INVALID_PARAMETER")[0], /A corner cabinet's "width" 600 mm is too small: .*to make it the same\.$/);
  assert.match(says({ ...CABINET, cabinet: { wall: "top", offset: 0, width: 3200 } }, "OVERLAP")[0], /A corner cabinet is a unit of its own: start the cabinet beside it with "offset":900,"width":2300\.$/);
  // It holds no sink and no cooktop, though they would fit in the square it stands in.
  for (const sink of [{ wall: "top", offset: 50, width: 800 }, { wall: "left", offset: 2450, width: 800 }]) {
    assert.match(says({ ...CABINET, sink }, "OVERLAP")[0], /make the sink the corner unit, on Kitchen\.top with "offset":0,"width":900,"corner":"start", and remove the cabinet\.$/);
  }
  assert.match(says({ ...CABINET, cooktop: { wall: "top", offset: 150, width: 600 } }, "OVERLAP")[0], /Move it: "offset":900\.$/);
  assert.match(says({ ...CABINET, sink: CORNER }, "OVERLAP")[0], /remove the corner cabinet\.$/);
});

// Corner basins.
const BASIN = { wall: "bottom", offset: 0, width: 400, shape: "quadrant", corner: "start" };
/** A WC 900mm wide inside, its toilet on the top wall and its door in the right one. */
const wc = (sink, { width = 1000, height = 2100 } = {}) => JSON.stringify({ version: "1.0", "plan:Home": {
  grid: { lines_x: [width], lines_y: [height] },
  "room:WC": { x: [0, 1], y: [0, 1], type: "wc", "door:1": { wall: "right", offset: 600, width: 700, opening: "outward" }, toilet: { wall: "top", offset: (width - 100) / 2 - 190, width: 380 }, sink }
} });

test("a corner basin has a corner bath's outline, small, and fits a WC 900 mm wide", () => {
  for (const shape of ["quadrant", "pentagon"]) for (const [corner, offset] of [["start", 0], ["end", 500]]) {
    const source = wc({ ...BASIN, shape, corner, offset });
    assert.deepEqual(found(source), [], `${shape} ${corner}`);
    const basin = sinkOf(source);
    assert.deepEqual([basin.depth, basin.corner, basin.unitCorner, basin.setInto], [400, { shape: shape.toUpperCase(), at: corner.toUpperCase() }, undefined, undefined]);
    assert.equal(basin.outline.length, shape === "quadrant" ? 20 : 5);
    const [aisle] = basin.clearance;
    const across = Math.hypot(aisle.area[1].x - aisle.area[0].x, aisle.area[1].y - aisle.area[0].y);
    assert.equal(aisle.depth, 700);
    assert.ok(Math.abs(across - 400 * (shape === "quadrant" ? 0.7 : 0.55) * Math.SQRT2) < 0.1, `${across}`);
  }
});

test("a corner basin needs room before it: across the corner, or straight out from one of its walls", () => {
  const blocked = (size) => found(wc(BASIN, size)).filter((line) => /corner basin/.test(line) && /CLEARANCE_(BLOCKED|INTO_WALL)/.test(line) && /stand at it|in front of it/.test(line));
  assert.deepEqual(blocked({ width: 900 }), []);
  assert.equal(blocked({ width: 800, height: 1500 }).length > 0, true);
});

test("what a wrong corner basin is told", () => {
  const says = (sink) => found(wc({ ...BASIN, ...sink })).filter((line) => /INVALID|MISSING_P|NOT_IN_CORNER|CONFLICT/.test(line));
  assert.match(says({ width: 900 })[0], /"width" 900 mm is too large: .*250–700 mm along each wall.*leave "shape" out: "width":900,"corner":"start"\.$/);
  assert.match(says({ depth: 200 })[0], /"depth" 200 mm is too small/);
  assert.match(says({ corner: undefined })[0], /requires "corner", the end in the room's corner: write "corner":"start" or "corner":"end"\.$/);
  assert.match(says({ shape: undefined })[0], /A corner sink's "width" 400 mm is too small.*A small hand basin in a corner has a shape too: "shape":"quadrant" or "shape":"pentagon"\.$/);
  assert.match(says({ shape: "round" })[0], /"shape" must be rectangle, quadrant or pentagon/);
  assert.match(says({ offset: 200 })[0], /SINK_NOT_IN_CORNER The corner basin in WC .*use "offset":0\. \("corner":"start" puts the corner at its left end\.\)$/);
});

test("turned and mirrored, corner cabinets and basins stay in their corners", () => {
  for (const source of [kitchen({ ...CABINET, "cabinet:1": UNITS["cabinet:1"] }), wc(BASIN), wc({ ...BASIN, shape: "pentagon", width: 450, depth: 350 })]) {
    const area = (plan) => plan.furniture.find((item) => item.outline).outline.reduce((sum, p, i, all) => sum + p.x * all[(i + 1) % all.length].y - all[(i + 1) % all.length].x * p.y, 0);
    for (let turns = 0; turns < 4; turns += 1) for (const mirror of [false, true]) {
      const turned = orientPlan(source, turns, mirror);
      assert.deepEqual(found(turned).map((line) => line.split(" ")[1]), found(source).map((line) => line.split(" ")[1]), `${turns} ${mirror}`);
      assert.ok(Math.abs(Math.abs(area(resolve(turned))) - Math.abs(area(resolve(source)))) < 1);
    }
  }
});

test("a corner basin's bowl keeps a rim on every side, however uneven the basin, and the tap stands behind it", () => {
  for (const shape of ["QUADRANT", "PENTAGON"]) for (const width of [250, 400, 550, 700]) for (const depth of [250, 350, 400, 700]) {
    const { outline, bowl, facing, tap } = cornerBasin(width, depth, shape, "START");
    const inside = ({ a, d }) => Math.min(...outline.map((p, i) => { const q = outline[(i + 1) % outline.length]; return ((q.a - p.a) * (d - p.d) - (q.d - p.d) * (a - p.a)) / Math.hypot(q.a - p.a, q.d - p.d); }));
    const edge = Array.from({ length: 72 }, (_, k) => {
      const [x, y] = [bowl.rx * Math.cos(k * Math.PI / 36), bowl.ry * Math.sin(k * Math.PI / 36)];
      return { a: bowl.a + x * facing.d + y * facing.a, d: bowl.d - x * facing.a + y * facing.d };
    });
    const label = `${shape} ${width} x ${depth}`;
    assert.ok(Math.min(...edge.map(inside)) > Math.min(width, depth) * 0.08 - 0.01, label);
    assert.ok(bowl.rx > Math.min(width, depth) * 0.2, label);
    assert.ok(inside(tap) > 15 && Math.min(...edge.map((point) => Math.hypot(point.a - tap.a, point.d - tap.d))) > 15, `${label}: tap`);
  }
});
