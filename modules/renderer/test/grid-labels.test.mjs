// node --test modules/renderer/test/*.test.mjs (after npm run build) — how the grid lines are labelled: the distances
// between them (the default) or their indices.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { dimensionText, parseGridLabels, renderSvg, spreadLabels } from "@plandl/svg";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

function resolved(text) {
  const parsed = parseAny(text);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
}

// Three rooms either side of a 900mm path, and a grid with spacings down to 150mm.
const house = resolved([
  "VERSION 1.0",
  "GRID LINES_X=[3425mm,4325mm,7925mm] LINES_Y=[4.2m,4.5m,4650mm]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,3]",
  "ROOM NAME=Path TYPE=CIRCULATION X=[1,2] Y=[0,3]",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[2,3] Y=[0,3]",
  ""
].join("\n"));

/** One axis's dimension string: a line of the SVG of its own. */
function dimensions(svg, axis) {
  const start = svg.indexOf(`<g class="plandl-dimensions" data-axis="${axis}">`);
  return start < 0 ? "" : svg.slice(start, svg.indexOf("\n", start));
}

/** The text of every label in one axis's dimension string, in order: the spacings, then the overall distance. */
function texts(svg, axis) {
  return [...dimensions(svg, axis).matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((match) => match[1]);
}

/** Each label of one axis's dimension string: its centre on the sheet and its text. */
function placedLabels(svg, axis) {
  // Y's labels read up the sheet: placed by a transform, at x="0" y="0".
  const pattern = /<text (?:x="0" y="0" transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(-90\)"|x="([-\d.]+)" y="([-\d.]+)")[^>]*>([^<]*)<\/text>/g;
  return [...dimensions(svg, axis).matchAll(pattern)].map((match) => ({ x: Number(match[1] ?? match[3]), y: Number(match[2] ?? match[4]), text: match[5] }));
}

test("parseGridLabels takes dimensions or numbers, in any case, and nothing else", () => {
  assert.equal(parseGridLabels("dimensions"), "dimensions");
  assert.equal(parseGridLabels(" Numbers "), "numbers");
  assert.equal(parseGridLabels("indices"), undefined);
  assert.equal(parseGridLabels(undefined), undefined);
});

test("a spacing is written in metres to the millimetre, or in feet and inches to the inch", () => {
  assert.equal(dimensionText(3600), "3.6 m");
  assert.equal(dimensionText(3425), "3.425 m");
  assert.equal(dimensionText(900), "0.9 m");
  assert.equal(dimensionText(12000), "12 m");
  assert.equal(dimensionText(900, "us"), "2′ 11″");
  assert.equal(dimensionText(3600, "us"), "11′ 10″");
  assert.equal(dimensionText(150, "us"), "6″");
});

test("the grid is labelled with the distances between its lines by default", () => {
  const svg = renderSvg(house, { grid: true });
  assert.match(svg, /<g class="plandl-grid" data-labels="dimensions">/);
  assert.equal(svg, renderSvg(house, { grid: true, gridLabels: "dimensions" }));
  // No numbered bubbles.
  assert.doesNotMatch(svg, /X grid line \d+ at/);
  assert.doesNotMatch(svg.slice(svg.indexOf("plandl-grid")), /<circle/);
  // The spacings along X, grid line to grid line, then the overall distance, outside to outside: the outer walls' faces
  // stand 350mm beyond the outer grid lines.
  assert.deepEqual(texts(svg, "X"), ["3.425 m", "0.9 m", "3.6 m", "8.625 m"]);
  assert.deepEqual(texts(svg, "Y"), ["4.2 m", "0.3 m", "0.15 m", "5.35 m"]);
  assert.match(svg, /<title>X grid lines 1 to 2: 0\.9 m apart<\/title>/);
  assert.match(svg, /<title>Y overall, outside to outside: 5\.35 m<\/title>/);
});

test("U.S. units write the spacings in feet and inches", () => {
  const svg = renderSvg(house, { grid: true, units: "us" });
  assert.deepEqual(texts(svg, "X"), ["11′ 3″", "2′ 11″", "11′ 10″", "28′ 4″"]);
  assert.deepEqual(texts(svg, "Y"), ["13′ 9″", "1′ 0″", "6″", "17′ 7″"]);
  assert.doesNotMatch(svg.slice(svg.indexOf("plandl-grid")), / m</);
});

test("gridLabels numbers draws each line's index in a bubble, as before", () => {
  const svg = renderSvg(house, { grid: true, gridLabels: "numbers" });
  assert.match(svg, /<g class="plandl-grid" data-labels="numbers">/);
  assert.doesNotMatch(svg, /plandl-dimensions/);
  for (const index of [0, 1, 2, 3]) assert.match(svg, new RegExp(`<title>X grid line ${index} at `));
  assert.match(svg, /<title>Y grid line 3 at 4\.65 m<\/title>/);
  assert.equal(svg.slice(svg.indexOf("plandl-grid")).match(/<circle/g).length, 8);
});

test("every grid line comes first in the group, X lines then Y lines, in both styles", () => {
  for (const gridLabels of ["dimensions", "numbers"]) {
    const svg = renderSvg(house, { grid: true, gridLabels });
    const group = svg.slice(svg.indexOf('class="plandl-grid"'));
    const lines = [...group.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)].slice(0, 8);
    // Four vertical X lines, left to right, then four horizontal Y lines, top to bottom on the sheet.
    for (const [index, line] of lines.entries()) {
      if (index < 4) assert.equal(line[1], line[3], `${gridLabels}: line ${index} is an X grid line`);
      else assert.equal(line[2], line[4], `${gridLabels}: line ${index} is a Y grid line`);
    }
    assert.ok(Number(lines[1][1]) > Number(lines[0][1]));
    assert.ok(Number(lines[5][2]) < Number(lines[4][2]));
  }
});

test("narrow spacings do not overlap: crowded labels move apart, with a leader back to their span", () => {
  const svg = renderSvg(house, { grid: true });
  const size = Number(/<g class="plandl-dimensions"[^]*?font-size="([\d.]+)"/.exec(svg)[1]);
  for (const axis of ["X", "Y"]) {
    const labels = placedLabels(svg, axis).slice(0, 3);
    const along = labels.map((label) => (axis === "X" ? label.x : -label.y));
    // The renderer's own estimate: narrow glyphs (space, point, feet and inch marks) count about half.
    const widths = labels.map((label) => [...label.text].reduce((sum, char) => sum + (/[ .′″]/.test(char) ? 0.3 : 0.58), 0) * size);
    for (let index = 1; index < labels.length; index += 1) {
      assert.ok(along[index] - widths[index] / 2 >= along[index - 1] + widths[index - 1] / 2, `${axis}: "${labels[index - 1].text}" and "${labels[index].text}" overlap`);
    }
  }
});

test("spreadLabels keeps labels where they want to be when they fit, and apart when they do not", () => {
  assert.deepEqual(spreadLabels([100, 500, 900], [100, 100, 100], 20), [100, 500, 900]);
  const crowded = spreadLabels([0, 50, 100, 1000], [100, 100, 100, 100], 20);
  for (let index = 1; index < crowded.length; index += 1) assert.ok(crowded[index] - crowded[index - 1] >= 120 - 1e-9);
  // The crowded run stays centred on its labels' wanted centres; the far one does not move.
  assert.equal((crowded[0] + crowded[1] + crowded[2]) / 3, 50);
  assert.equal(crowded[3], 1000);
  // Kept between low and high where there is room.
  const kept = spreadLabels([0, 50, 100], [100, 100, 100], 20, 0, 1000);
  assert.ok(kept[0] - 50 >= 0);
  for (let index = 1; index < kept.length; index += 1) assert.ok(kept[index] - kept[index - 1] >= 120 - 1e-9);
});

test("the dimensions sit in a band of their own, which keepGridSpace keeps whether the grid is on or off", () => {
  const viewBox = (svg) => /viewBox="([^"]+)"/.exec(svg)[1];
  for (const gridLabels of ["dimensions", "numbers"]) {
    assert.equal(viewBox(renderSvg(house, { grid: false, keepGridSpace: true, gridLabels })), viewBox(renderSvg(house, { grid: true, keepGridSpace: true, gridLabels })));
  }
  const height = (svg) => Number(viewBox(svg).split(" ")[3]);
  assert.ok(height(renderSvg(house, { grid: true })) > height(renderSvg(house, { grid: true, gridLabels: "numbers" })));
  // Every label lies inside the sheet.
  const svg = renderSvg(house, { grid: true });
  const [, , width, sheetHeight] = viewBox(svg).split(" ").map(Number);
  for (const label of [...placedLabels(svg, "X"), ...placedLabels(svg, "Y")]) {
    assert.ok(label.x > 0 && label.x < width && label.y > 0 && label.y < sheetHeight, `${label.text} is on the sheet`);
  }
});

test("the dimensions keep clear of the compass", () => {
  const svg = renderSvg(house, { grid: true, keepGridSpace: true, north: 30 });
  const compass = /<g class="plandl-compass"[^>]*translate\(([\d.]+) ([\d.]+)\)[^]*?<circle r="([\d.]+)"/.exec(svg);
  const [cx, cy, r] = compass.slice(1).map(Number);
  for (const label of [...placedLabels(svg, "X"), ...placedLabels(svg, "Y")]) {
    assert.ok(label.x < cx - r * 2 || label.y < cy - r * 2, `${label.text} is clear of the compass`);
  }
});

test("a grid of two lines on an axis has its one spacing, and the overall distance takes in the walls", () => {
  const plan = resolved(["VERSION 1.0", "GRID LINES_X=[3.6m] LINES_Y=[4.2m]", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]", ""].join("\n"));
  const svg = renderSvg(plan, { grid: true });
  assert.deepEqual(texts(svg, "X"), ["3.6 m", "4.3 m"]);
  assert.deepEqual(texts(svg, "Y"), ["4.2 m", "4.9 m"]);
});

test("with nothing beyond the outer grid lines, a lone spacing has no overall line to repeat it", () => {
  const plan = resolved(["VERSION 1.0", "GRID LINES_X=[3.6m] LINES_Y=[4.2m]", ""].join("\n"));
  const svg = renderSvg(plan, { grid: true });
  assert.deepEqual(texts(svg, "X"), ["3.6 m"]);
  assert.deepEqual(texts(svg, "Y"), ["4.2 m"]);
  assert.doesNotMatch(svg, /overall/);
});

test("the drawing is deterministic", () => {
  assert.equal(renderSvg(house, { grid: true, units: "us", keepGridSpace: true }), renderSvg(house, { grid: true, units: "us", keepGridSpace: true }));
});

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
const example = new URL("../../../examples/open-plan.plandl.json", import.meta.url).pathname;
const site = new URL("../../../examples/site-three-houses.plandl.json", import.meta.url).pathname;
const examples = new URL("../../../examples/", import.meta.url).pathname;

/** The overall distances a drawing writes, in millimetres to the nearest one, X then Y. */
function overall(svg) {
  return ["X", "Y"].map((axis) => Math.round(Number(texts(svg, axis).at(-1).replace(" m", "")) * 1000));
}

/** A building of a plot's file, in a file of its own for the CLI. */
function houseFile(plot) {
  const file = join(mkdtempSync(join(tmpdir(), "plandl-house-")), "house.plandl.json");
  writeFileSync(file, buildingOf(`${examples}${plot}.plandl.json`));
  return file;
}

test("a house's overall dimensions are its OUTER_DIMENSIONS, on every kind of plan", () => {
  for (const name of ["open-plan", "carport", "terrace", "two-storey", "storeys", "veranda", "three-bedroom-house"]) {
    const file = name === "carport" ? houseFile("carport") : `${examples}${name}.plandl.json`;
    const described = JSON.parse(spawnSync(process.execPath, [cli, "describe", file], { encoding: "utf8" }).stdout);
    const svg = spawnSync(process.execPath, [cli, "compile", file, "--grid"], { encoding: "utf8" }).stdout;
    assert.deepEqual(overall(svg), described.grid.outerDimensions.map(Math.round), name);
  }
});

test("the overall dimensions are the house's, outer wall to outer wall, without its terrace and porch", () => {
  const svg = spawnSync(process.execPath, [cli, "compile", houseFile("sauna-pool-garage"), "--grid"], { encoding: "utf8" }).stdout;
  // Not the 12.9 × 10.7 m of the house with its terrace.
  assert.deepEqual(overall(svg), [12900, 7700]);
  assert.match(svg, /<title>X overall, outside to outside: 12\.9 m<\/title>/);
  // The three-bedroom house is square without its terrace.
  const house = spawnSync(process.execPath, [cli, "compile", `${examples}three-bedroom-house.plandl.json`, "--grid"], { encoding: "utf8" }).stdout;
  assert.deepEqual(overall(house), [11875, 11875]);
});

test("plandl compile --grid draws dimensions; --grid-labels numbers draws the indices; a bad value is exit code 2", () => {
  const run = (...args) => spawnSync(process.execPath, [cli, "compile", example, ...args], { encoding: "utf8" });
  assert.match(run("--grid").stdout, /data-labels="dimensions"/);
  assert.match(run("--grid", "--grid-labels", "dimensions").stdout, /data-labels="dimensions"/);
  // --grid-labels draws the grid on its own.
  assert.match(run("--grid-labels", "numbers").stdout, /data-labels="numbers"[^]*X grid line 0 at/);
  assert.doesNotMatch(run().stdout, /plandl-grid/);
  const bad = run("--grid-labels", "indices");
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /--grid-labels takes dimensions or numbers/);
});

test("a plot spec's dimensions measure the plot across its corners, outside it", () => {
  const result = spawnSync(process.execPath, [cli, "compile", site, "--grid", "--offline"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const svg = result.stdout;
  assert.deepEqual(texts(svg, "X"), ["42 m"]);
  assert.deepEqual(texts(svg, "Y"), ["22 m"]);
  assert.match(svg, /<title>Plot Site, left to right: 42 m<\/title>/);
  // Every label is above the plot or to its left.
  const land = /<g class="plandl-land"><polygon points="([^"]+)"/.exec(svg)[1].split(" ").map((point) => point.split(",").map(Number));
  const [left, bottom, top] = [Math.min(...land.map(([x]) => x)), Math.max(...land.map(([, y]) => y)), Math.min(...land.map(([, y]) => y))];
  for (const label of placedLabels(svg, "X")) assert.ok(label.y < top, `${label.text} is above the plot`);
  for (const label of placedLabels(svg, "Y")) assert.ok(label.x < left && label.y <= bottom, `${label.text} is left of the plot`);
});

test("gridLabels numbers draws a GRIDLINE's NAME in a pill, and GRID's lines keep their indices", () => {
  const parsed = parseAny([
    "VERSION 1.0",
    "GRID LINES_X=[4m,8m] LINES_Y=[3m]",
    "GRIDLINE NAME=Core X=-1.5m FROM=2",
    "GRIDLINE NAME=Porch Y=-1.5m",
    "ROOM NAME=A X=[0,1] Y=[0,1]",
    "ROOM NAME=B X=[1,Core] Y=[0,1]",
    "ROOM NAME=C X=[Core,2] Y=[0,1]",
    "TERRACE NAME=Deck X=[0,2] Y=[Porch,0]"
  ].join("\n"));
  const named = resolvePlan(parsed.document, parsed.diagnostics);
  const svg = renderSvg(named, { grid: true, gridLabels: "numbers" });
  assert.match(svg, /<title>X grid line Core at 6\.5 m<\/title><rect [^>]*rx=/);
  assert.match(svg, />Core<\/text>/);
  assert.match(svg, /<title>X grid line 2 at 8 m<\/title><circle/);
  assert.match(svg, /<title>Y grid line Porch at -1\.5 m<\/title>/);
  // The Porch pill, down the left, lies on the sheet.
  const [minX, , width] = /viewBox="([^"]+)"/.exec(svg)[1].split(" ").map(Number);
  const pill = /<title>Y grid line Porch[^<]*<\/title><rect x="([-\d.]+)"/.exec(svg);
  assert.ok(Number(pill[1]) >= minX && Number(pill[1]) < minX + width);
});
