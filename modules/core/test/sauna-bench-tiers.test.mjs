// node --test modules/core/test/*.test.mjs (after npm run build) — BENCH TIERS: a sauna's benches in tiers.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHAIR_SEAT_HEIGHT,
  FURNITURE_DEPTHS,
  FURNITURE_HEIGHTS,
  PLANDL_CORE,
  PLANDL_GUIDE,
  specSection,
  PLANDL_SPEC,
  SAUNA_BENCH,
  SAUNA_TIER_RISE,
  SAUNA_UPPER_BENCH,
  benchTierDepths,
  leastBenchDepth,
  benchTierLayout,
  defaultDepth,
  furnitureHeight,
  inferSource,
  parseLines,
  resolvePlan
} from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/**
 * A washroom with a shower and a sauna beside it, entered from it through a door that opens out of the sauna. The
 * sauna is 2.7m wide inside less its walls, and `deep` from its top wall to its bottom one, by the grid.
 */
const sauna = (bench, { deep = "3m", heater = "HEATER WALL=Sauna_RIGHT OFFSET=2.2m PADDING=100mm WIDTH=450mm" } = {}) => [
  "VERSION 1.0",
  `GRID LINES_X=[2.5m,5.2m] LINES_Y=[${deep}]`,
  "ROOM NAME=Washroom TYPE=BATHROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Sauna TYPE=SAUNA X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Washroom] SIDE=BOTTOM WIDTH=900mm AT=END",
  "DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm AT=END",
  "SINK WALL=Washroom_LEFT OFFSET=200mm WIDTH=600mm DEPTH=500mm",
  "SHOWER WALL=Washroom_TOP OFFSET=0mm WIDTH=900mm",
  bench,
  heater
].join("\n") + "\n";

/** A hall with a bench under nothing, and a terrace with a garden bench: benches outside a sauna. */
const outside = (hallBench = "BENCH WALL=Hall_TOP OFFSET=500mm WIDTH=1.2m") => [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m,6m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "TERRACE NAME=Terrace X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=END",
  "DOOR BETWEEN=[Hall,Terrace] WIDTH=900mm AT=START",
  hallBench,
  "BENCH WALL=Terrace_RIGHT OFFSET=1m WIDTH=1.5m"
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

function warnings(source, ...codes) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => codes.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

function errors(source) {
  return parseLines(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

/** A heater in the bottom right corner, beside the benches on the top wall, for a sauna too shallow for one opposite. */
const CORNER_HEATER = "HEATER WALL=Sauna_BOTTOM OFFSET=2.1m PADDING=50mm WIDTH=450mm";

const bench = (source) => resolve(source).furniture.find((item) => item.type === "BENCH");

test("TIERS parses as 1, 2 or 3 on a BENCH, and nothing else", () => {
  for (const tiers of [1, 2, 3]) {
    const parsed = parseLines(sauna(`BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=${tiers}`));
    assert.equal(parsed.document.definitions.find((definition) => definition.furnitureType === "BENCH").tiers, tiers);
  }
  const message = "BENCH TIERS must be 1, 2 or 3, how many tiers of benches step down from the wall: TIERS=2, an upper bench and a lower one in front of it, is a sauna's default, TIERS=1 a single bench.";
  for (const tiers of ["0", "4", "2.5", "1m", "TWO"]) {
    assert.deepEqual(errors(sauna(`BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=${tiers}`)), [["INVALID_PARAMETER", message]]);
  }
  assert.equal(errors(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m", { heater: "HEATER WALL=Sauna_RIGHT OFFSET=2.2m WIDTH=450mm TIERS=2" })).length, 1);
});

test("a BENCH in a SAUNA has two tiers, 1050mm deep; TIERS=1 and TIERS=3 change both", () => {
  const two = bench(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m"));
  assert.equal(two.tiers, 2);
  assert.equal(two.depth, 1050);
  assert.equal(two.depth, SAUNA_BENCH.upper + SAUNA_BENCH.lower[0]);
  const three = bench(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=3"));
  assert.equal(three.tiers, 3);
  assert.equal(three.depth, 1450);
  const one = bench(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=1"));
  assert.equal(one.tiers, 1);
  assert.equal(one.depth, FURNITURE_DEPTHS.BENCH);
  // DEPTH, written, covers every tier.
  assert.equal(bench(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=1.2m")).depth, 1200);
  assert.deepEqual([1, 2, 3].map((tiers) => defaultDepth("BENCH", tiers)), [600, 1050, 1450]);
});

test("outside a sauna a BENCH has one tier and its old depth, unless TIERS says otherwise", () => {
  const resolved = resolve(outside());
  for (const item of resolved.furniture) {
    assert.equal(item.tiers, undefined);
    assert.equal(item.depth, 600);
  }
  assert.equal(bench(outside("BENCH WALL=Hall_TOP OFFSET=500mm WIDTH=1.2m TIERS=2")).tiers, 2);
});

test("infer writes a sauna bench's depth, all its tiers", () => {
  const source = sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m");
  const parsed = parseLines(source);
  const inferred = inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics));
  assert.match(inferred, /BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m[^\n]*DEPTH=1050mm/);
});

test("the upper bench takes what the lower tiers leave; tiers step down from the wall", () => {
  assert.deepEqual(benchTierDepths(1050, 2), [600, 450]);
  assert.deepEqual(benchTierDepths(1200, 2), [750, 450]);
  assert.deepEqual(benchTierDepths(1450, 3), [600, 450, 400]);
  assert.deepEqual(benchTierDepths(600, 1), [600]);
  assert.deepEqual(benchTierLayout(1050, 2), [{ d0: 0, d1: 600, top: 1000 }, { d0: 600, d1: 1050, top: 550 }]);
  assert.deepEqual(benchTierLayout(1450, 3).map((tier) => tier.top), [1150, 700, 250]);
  assert.equal(SAUNA_UPPER_BENCH[2] - SAUNA_TIER_RISE, 550);
  assert.deepEqual(benchTierLayout(600, 1), [{ d0: 0, d1: 600, top: 900 }]);
  // A shallower bench keeps 500mm for the upper tier, and the lower ones give way down to 350mm.
  assert.deepEqual(benchTierDepths(950, 2), [500, 450]);
  assert.deepEqual(benchTierDepths(900, 2), [500, 400]);
  assert.deepEqual(benchTierDepths(850, 2), [500, 350]);
  assert.deepEqual(benchTierDepths(1350, 3), [500, 450, 400]);
  assert.deepEqual(benchTierDepths(1200, 3), [500, 350, 350]);
  assert.equal(leastBenchDepth(2), 850);
  assert.equal(leastBenchDepth(3), 1200);
  // A bench too shallow for its tiers gives way in step, so every tier still has some depth.
  const shallow = benchTierDepths(600, 2);
  assert.ok(Math.abs(shallow[0] + shallow[1] - 600) < 1e-9 && shallow.every((depth) => depth > 200));
  assert.equal(furnitureHeight({ type: "BENCH", tiers: 2 }), 1000);
  assert.equal(furnitureHeight({ type: "BENCH", tiers: 3 }), 1150);
  assert.equal(furnitureHeight({ type: "BENCH", tiers: 1 }), 900);
  // An ordinary bench, in a hall or on a terrace, is as high as a chair's seat.
  assert.equal(furnitureHeight({ type: "BENCH" }), 450);
  assert.equal(FURNITURE_HEIGHTS.BENCH, CHAIR_SEAT_HEIGHT);
});

test("a sauna with a two-tier bench and its heater beside it passes", () => {
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m"), "BENCH_TOO_SHALLOW", "CLEARANCE_INTO_WALL", "CLEARANCE_BLOCKED", "FURNITURE_OVERLAP", "MISSING_FIXTURE"), []);
});

test("BENCH_TOO_SHALLOW: less than 500mm for the upper bench and 350mm for each lower tier", () => {
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=800mm"), "BENCH_TOO_SHALLOW"), [[
    "BENCH_TOO_SHALLOW",
    "The bench in Sauna is too shallow at 800mm for its 2 tiers: the upper bench takes at least 500mm to sit on, and the lower bench at least 350mm. Make DEPTH at least 850mm (1050mm is usual), or write TIERS=1 for a single bench."
  ]]);
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=1.1m TIERS=3"), "BENCH_TOO_SHALLOW"), [[
    "BENCH_TOO_SHALLOW",
    "The bench in Sauna is too shallow at 1100mm for its 3 tiers: the upper bench takes at least 500mm to sit on, and the lower bench and footstep at least 350mm each. Make DEPTH at least 1200mm (1450mm is usual), or write TIERS=2."
  ]]);
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=850mm"), "BENCH_TOO_SHALLOW"), []);
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=1.2m TIERS=3"), "BENCH_TOO_SHALLOW"), []);
  assert.deepEqual(warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=500mm TIERS=1"), "BENCH_TOO_SHALLOW"), []);
});

test("a sauna too shallow for the tiers and the floor in front of them: the DEPTH, or the TIERS, that fit", () => {
  // 1.8m from the top wall to the bottom one, less the walls: 1.7m inside.
  const tight = sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=3", { deep: "1.8m", heater: CORNER_HEATER });
  const [[code, message]] = warnings(tight, "CLEARANCE_INTO_WALL");
  assert.equal(code, "CLEARANCE_INTO_WALL");
  assert.match(message, /^The bench in Sauna is \d+mm from the wall in front of it\. Keep 600mm free there to sit down and stand up\. Its 3 tiers take 1450mm \(an upper bench 600mm, a lower one 450mm and a footstep 400mm\), and in front of the lowest bathers sit with their feet down and step up: with 600mm there they reach 2050mm from Sauna_TOP, and Sauna has \d+mm\. Write TIERS=2 with DEPTH=\d+mm, or stand it on a wall with more floor in front\.$/);
  const inside = Number(message.match(/Sauna has (\d+)mm/)[1]);
  assert.equal(Number(message.match(/is (\d+)mm from the wall/)[1]), inside - 1450);
  assert.equal(Number(message.match(/TIERS=2 with DEPTH=(\d+)mm/)[1]), Math.min(1050, inside - 600));
  // Two tiers in a deeper room: room for a shallower upper bench.
  const two = sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m", { deep: "1.7m", heater: CORNER_HEATER });
  const [[, twoMessage]] = warnings(two, "CLEARANCE_INTO_WALL");
  const room = Number(twoMessage.match(/Sauna has (\d+)mm/)[1]);
  assert.ok(twoMessage.includes(`Make DEPTH at most ${room - 600}mm, or write TIERS=1 with DEPTH=600mm, or stand it on a wall with more floor in front.`), twoMessage);
  // Following the fix clears the warning.
  const fixed = sauna(`BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m DEPTH=${room - 600}mm`, { deep: "1.7m", heater: CORNER_HEATER });
  assert.deepEqual(warnings(fixed, "CLEARANCE_INTO_WALL", "BENCH_TOO_SHALLOW"), []);
});

test("the heater's safety distance keeps clear of both tiers", () => {
  // The heater on the far wall reaches 1.05m into the 2.6m room; the two tiers and their front reach 1.65m.
  const source = sauna("BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2.9m", { heater: "HEATER WALL=Sauna_LEFT OFFSET=1.8m PADDING=100mm WIDTH=450mm CLEARANCE=1100mm" });
  const blocked = warnings(source, "CLEARANCE_BLOCKED").filter(([, message]) => message.includes("the front of the sauna heater"));
  assert.equal(blocked.length, 1);
  assert.match(blocked[0][1], /^The bench in Sauna is \d+mm from the front of the sauna heater\. Keep 1100mm free there/);
});

/** A bench along the sauna's top wall and a heater on the bottom one, facing it. */
const facing = (heater, { bench = "BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2.6m", deep = "2.4m" } = {}) => warnings(sauna(bench, { deep, heater }), "CLEARANCE_BLOCKED")
  .filter(([, message]) => message.includes("sauna heater"));

test("a heater may stand before part of a sauna bench: 600mm of its length free is enough", () => {
  // 2.3m inside: the bench's 1050mm and the heater's 500mm leave more than the heater's 500mm, less than the bench's 600mm.
  assert.deepEqual(facing("HEATER WALL=Sauna_BOTTOM OFFSET=0mm PADDING=250mm WIDTH=450mm"), []);
  // In the middle of a short bench, neither side of it has 600mm.
  const short = facing("HEATER WALL=Sauna_BOTTOM OFFSET=1075mm PADDING=250mm WIDTH=450mm", { bench: "BENCH WALL=Sauna_TOP OFFSET=800mm WIDTH=1m" });
  assert.equal(short.length, 1);
  assert.match(short[0][1], /^The sauna heater in Sauna is \d+mm from the front of the bench\. Keep 600mm free there to sit down and stand up, over a length of at least 600mm \(now \d+mm\)\.( Move .*)?$/);
});

test("a bench inside the heater's safety distance is always reported, and the manual's figure settles it", () => {
  const manual = " If its manual gives another distance, write that as CLEARANCE on the HEATER.";
  const near = facing("HEATER WALL=Sauna_BOTTOM OFFSET=0mm PADDING=350mm WIDTH=450mm");
  assert.equal(near.length, 1);
  assert.match(near[0][1], /^The bench in Sauna is \d+mm from the front of the sauna heater\. Keep 500mm free there so nothing near it can catch fire\./);
  assert.ok(near[0][1].endsWith(manual));
  assert.deepEqual(facing("HEATER WALL=Sauna_BOTTOM OFFSET=0mm PADDING=350mm WIDTH=450mm CLEARANCE=400mm"), []);
  // Too near to sit down too: the sitting warning does not hide the fire one.
  const both = facing("HEATER WALL=Sauna_BOTTOM OFFSET=1075mm PADDING=350mm WIDTH=450mm", { bench: "BENCH WALL=Sauna_TOP OFFSET=800mm WIDTH=1m" });
  assert.equal(both.length, 2);
  assert.equal(both.filter(([, message]) => message.includes("catch fire")).length, 1);
});

test("MISSING_FIXTURE gives a sauna bench's depth in tiers", () => {
  const source = sauna("", { heater: "HEATER WALL=Sauna_RIGHT OFFSET=2.2m PADDING=100mm WIDTH=450mm" });
  assert.deepEqual(warnings(source, "MISSING_FIXTURE"), [["MISSING_FIXTURE", "Sauna has no bench. Add BENCH (1050mm deep in 2 tiers)."]]);
});

/** The <g> drawn for the plan's `index`th BENCH, in the order they are written. */
function benchSymbol(svg, index = 0) {
  const match = [...svg.matchAll(/<g data-furniture="BENCH"[^>]*>.*?<\/g>/g)][index];
  assert.ok(match, `no BENCH ${index}`);
  return match[0];
}

const TIER_EDGE = 'stroke-width="34"';

test("2D: a two-tier sauna bench is two bands of slats with a heavy line where the upper steps down", () => {
  const source = sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m");
  const symbol = benchSymbol(renderSvg(resolve(source)));
  assert.equal(symbol.split(TIER_EDGE).length - 1, 1);
  // The upper bench's 600mm in 5 slats and the lower one's 450mm in 4: 4 + 3 lines between them.
  assert.equal(symbol.split('stroke-width="20"').length - 1, 7);
  const three = benchSymbol(renderSvg(resolve(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=3", { deep: "3.2m" }))));
  assert.equal(three.split(TIER_EDGE).length - 1, 2);
});

test("2D and 3D: a bench outside a sauna, or TIERS=1 in one, draws as a single bench", () => {
  const svg = renderSvg(resolve(outside()));
  for (const index of [0, 1]) {
    const symbol = benchSymbol(svg, index);
    assert.ok(!symbol.includes(TIER_EDGE));
    // 600mm in 5 slats: 4 lines.
    assert.equal(symbol.split('stroke-width="20"').length - 1, 4);
  }
  const single = benchSymbol(renderSvg(resolve(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=1.2m TIERS=1"))));
  const hall = benchSymbol(renderSvg(resolve(outside())));
  const shapes = (symbol) => symbol.replace(/^<g[^>]*>/, "").replace(/transform="[^"]*"/g, "");
  assert.equal(shapes(single), shapes(hall));
  const scene = buildScene(resolve(outside()));
  for (const line of [7, 8]) assert.equal(scene.solids.find((solid) => solid.id === `furniture@${line}`).top, FURNITURE_HEIGHTS.BENCH);
});

/** The parts of the bench on `line` that stand on the floor or hang under its seat, and its slats. */
function benchParts(source, line) {
  const solid = buildScene(resolve(source)).solids.find((candidate) => candidate.id === `furniture@${line}`);
  const seat = Math.max(...solid.parts.map((part) => part.top));
  const size = (part, axis) => Math.max(...part.footprint.map((point) => point[axis])) - Math.min(...part.footprint.map((point) => point[axis]));
  return { top: solid.top, seat, slats: solid.parts.filter((part) => part.top === seat), under: solid.parts.filter((part) => part.top < seat), size };
}

test("3D: an ordinary bench is a 450mm seat on open legs; a sauna's single bench is 900mm up with a closed front", () => {
  const hall = benchParts(outside(), 7);
  assert.equal(hall.top, 450);
  assert.equal(hall.seat, 450);
  assert.equal(hall.slats.length, 5);
  // Four legs down to the floor, and what else is under the seat stays right under it: nothing closes the front.
  const legs = hall.under.filter((part) => part.bottom === 0);
  assert.equal(legs.length, 4);
  for (const leg of legs) assert.ok(hall.size(leg, "x") <= 60 && hall.size(leg, "y") <= 60);
  assert.ok(hall.under.filter((part) => part.bottom > 0).every((part) => part.bottom >= 300));
  // A long bench has more legs under its middle.
  const long = benchParts(outside("BENCH WALL=Hall_TOP OFFSET=100mm WIDTH=2.6m"), 7);
  assert.equal(long.under.filter((part) => part.bottom === 0).length, 6);
  const single = benchParts(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=1"), 9);
  assert.equal(single.top, 900);
  assert.equal(single.seat, 900);
  assert.ok(single.under.filter((part) => single.size(part, "x") > 1900 || single.size(part, "y") > 1900).length >= 6);
});

test("a sauna's single bench too close to a wall is not told about its tiers", () => {
  const [[, message]] = warnings(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m TIERS=1", { deep: "1.1m", heater: CORNER_HEATER }), "CLEARANCE_INTO_WALL");
  assert.doesNotMatch(message, /tiers/i);
});

test("3D: the tiers stand at their heights, with backrest boards on the wall over the upper bench", () => {
  const scene = buildScene(resolve(sauna("BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2m")));
  const solid = scene.solids.find((candidate) => candidate.id === "furniture@9");
  assert.equal(solid.top, 1000);
  const tops = new Set(solid.parts.map((part) => Math.round(part.top ?? part.z1 ?? 0)));
  assert.ok(tops.has(1000) && tops.has(550), [...tops].join(", "));
  assert.ok(solid.parts.length < 40, `${solid.parts.length} parts`);
  const single = buildScene(resolve(outside())).solids.find((candidate) => candidate.id === "furniture@7");
  assert.ok(single.parts.length < solid.parts.length);
});

test("the spec says how a sauna's BENCH steps down in tiers, and the core stays within its budget", () => {
  assert.ok(PLANDL_CORE.includes('"bench:<n>" ... "tiers"?:1|2|3'));
  assert.ok(new TextEncoder().encode(PLANDL_CORE).length <= 15000);
  assert.ok(PLANDL_SPEC.includes('In a sauna it has 2 tiers unless "tiers" says'));
  assert.ok(PLANDL_SPEC.includes("1050mm in two, 1450mm in three"));
  assert.ok(PLANDL_GUIDE.includes("takes at least 500mm for the upper bench and 350mm for each tier in front of it"));
  assert.ok(specSection("checks").text.includes("BENCH_TOO_SHALLOW"));
});
