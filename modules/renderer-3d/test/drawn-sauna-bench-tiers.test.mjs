// How the drawings show what modules/core/test/sauna-bench-tiers.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FURNITURE_HEIGHTS, parseLines, resolvePlan } from "@plandl/core/internal";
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

const bench = (source) => resolve(source).furniture.find((item) => item.type === "BENCH");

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
