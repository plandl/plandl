// node --test modules/core/test/*.test.mjs (after npm run build) — PLAN: placing plans by their hash.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { hashOf, planFinder } from "@plandl/cli";
import { resolvePlan } from "@plandl/core/internal";
import { orientSource, parsePlan, placementOptions, resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

// An 8 × 5 m house, 8.7 × 5.7 m outside its 350 mm outer walls, with no warnings.
const house = readFileSync("examples/open-plan.plandl", "utf8");
const houseHash = hashOf(house);
// A studio with no door: valid, with warnings.
const studio = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio TYPE=LIVING X=[0,1] Y=[0,1]");
// A plan with an error on its line 3.
const broken = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio X=[0,5] Y=[0,1]");
// A plan that places a plan itself.
const nested = plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Inner HASH=${houseHash} X=0 Y=0`);

const library = new Map([house, studio, broken, nested].map((text, index) => [hashOf(text), { source: text, origin: `house-${index}.plandl` }]));
const find = (hash) => library.get(hash) ?? { missing: "in the test library" };

function site(...lines) {
  return resolveSource(plan(...lines), find).plan;
}

function codes(resolved, severity) {
  return resolved.diagnostics.filter((diagnostic) => !severity || diagnostic.severity === severity).map((diagnostic) => diagnostic.code);
}

test("a hash is base58 of the SHA-256 of the plan's bytes, with LF line endings", () => {
  assert.equal(hashOf("VERSION 1.0\n"), hashOf("VERSION 1.0\r\n"));
  assert.match(houseHash, /^[1-9A-HJ-NP-Za-km-z]{43,44}$/);
});

test("a placed plan's outer bottom-left corner lies on its grid intersection", () => {
  const resolved = site("GRID LINES_X=[2m,20m] LINES_Y=[3m,12m]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=1`);
  assert.deepEqual(codes(resolved), []);
  const [placed] = resolved.plans;
  assert.deepEqual(placed.bounds, { minX: 2000, maxX: 10700, minY: 3000, maxY: 8700 });
  assert.deepEqual(placed.outerDimensions, [8700, 5700]);
  // The house's grid line 0 is 350 mm inside its outer face.
  assert.deepEqual(placed.offset, { x: 2350, y: 3350 });
  assert.equal(placed.source, "house-0.plandl");
  assert.equal(Math.round(placed.area / 1e4) / 100, 38.22);
});

test("a site's terraces keep to its grid lines, flush with the placed plans' outer faces; a placed plan's terraces grow", () => {
  const terraced = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "TERRACE NAME=Deck X=[0,1] Y=[0,1]");
  const own = new Map([[hashOf(terraced), { source: terraced, origin: "deck.plandl" }]]);
  const resolved = resolveSource(plan(
    "GRID LINES_X=[2m,6.7m,10m] LINES_Y=[3m,6.7m,9m]",
    "TERRACE NAME=Path X=[0,3] Y=[0,1]",
    `PLAN NAME=Deck HASH=${hashOf(terraced)} X=1 Y=1`
  ), (hash) => own.get(hash) ?? { missing: "in the test library" }).plan;
  assert.deepEqual(codes(resolved, "error"), []);
  // The site's path stays on its grid lines, whatever is round it.
  const path = resolved.terraces.find((terrace) => terrace.name === "Path");
  assert.deepEqual(path.outline.bounds, { minX: 0, minY: 0, maxX: 10000, maxY: 3000 });
  // The placed plan's deck reaches 350mm past its own grid lines: its outer rectangle, 4.7 x 3.7m.
  const [placed] = resolved.plans;
  assert.deepEqual(placed.plan.terraces[0].outline.bounds, { minX: -350, minY: -350, maxX: 4350, maxY: 3350 });
  assert.deepEqual(placed.outerDimensions, [4700, 3700]);
});

test("a placed house's size leaves out its terrace, but the ground it takes up does not", () => {
  const terraced = plan("GRID LINES_X=[4m] LINES_Y=[3m,5m]", "ROOM NAME=Studio TYPE=LIVING X=[0,1] Y=[0,1]", "TERRACE NAME=Deck X=[0,1] Y=[1,2]");
  const own = new Map([[hashOf(terraced), { source: terraced, origin: "terraced.plandl" }]]);
  const place = (turn) => resolveSource(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${hashOf(terraced)} X=0 Y=0${turn}`), (hash) => own.get(hash) ?? { missing: "in the test library" }).plan.plans[0];
  assert.deepEqual(place("").outerDimensions, [4700, 3700]);
  assert.deepEqual(place("").bounds, { minX: 0, maxX: 4700, minY: 0, maxY: 5700 });
  assert.deepEqual(place(" ROTATE=90").outerDimensions, [3700, 4700]);
  assert.deepEqual(place(" ROTATE=90").bounds, { minX: 0, maxX: 5700, minY: 0, maxY: 4700 });
});

test("ROTATE turns a placed plan clockwise and MIRROR flips it first, as plandl orient does", () => {
  const turned = site("GRID LINES_X=[2m,20m] LINES_Y=[3m,15m]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=1 ROTATE=90`);
  assert.deepEqual(codes(turned), []);
  assert.deepEqual(turned.plans[0].outerDimensions, [5700, 8700]);
  assert.deepEqual(turned.plans[0].plan.grid.x, parsePlanGrid(orientSource(house, 1)).x);
  const flipped = site("GRID LINES_X=[2m,20m] LINES_Y=[3m,15m]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=1 ROTATE=270 MIRROR=TRUE`);
  assert.deepEqual(codes(flipped), []);
  assert.equal(flipped.plans[0].mirror, true);
  assert.deepEqual(flipped.plans[0].plan.grid.y, parsePlanGrid(orientSource(house, 3, true)).y);
});

function parsePlanGrid(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics).grid;
}

test("HASH may start with a digit, and must be a hash", () => {
  const hash = [...library.keys()].find((candidate) => /^\d/.test(candidate)) ?? "2AhYb6bjWSN5ernsmX7oAu1MxZbiiJBHSumT8v2gE5A5";
  const parsed = parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${hash} X=0 Y=0`));
  assert.equal(parsed.document.definitions[1].hash, hash);
  const bad = parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", "PLAN NAME=Home HASH=0OIl X=0 Y=0"));
  assert.deepEqual(bad.diagnostics.map((diagnostic) => diagnostic.code), ["INVALID_PARAMETER"]);
  const turn = parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0 ROTATE=45`));
  assert.match(turn.diagnostics[0].message, /ROTATE must be 0, 90, 180 or 270/);
});

test("an unknown hash is PLAN_NOT_FOUND, saying where it looked", () => {
  const resolved = site("GRID LINES_X=[20m] LINES_Y=[20m]", "PLAN NAME=Home HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9 X=0 Y=0");
  assert.deepEqual(codes(resolved), ["PLAN_NOT_FOUND"]);
  assert.match(resolved.diagnostics[0].message, /Looked in the test library\. .*run plandl hash/);
  // Without a way to look plans up (core alone, the playground), the line says to use the CLI.
  const parsed = parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`));
  const alone = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(codes(alone), ["PLAN_NOT_FOUND"]);
  assert.match(alone.diagnostics[0].message, /plandl check/);
});

test("a placed plan past the grid's outer lines is PLAN_OUTSIDE_GRID, with the index and the line that fit", () => {
  const resolved = site("GRID LINES_X=[2m,6m,12m] LINES_Y=[6m]", `PLAN NAME=Home HASH=${houseHash} X=2 Y=0`);
  assert.deepEqual(codes(resolved), ["PLAN_OUTSIDE_GRID"]);
  assert.equal(
    resolved.diagnostics[0].message,
    "PLAN Home: Home (house-0.plandl) is 8.7m × 5.7m outside (unturned). From X=2 (6m), Y=0 (0m) it reaches 14.7m on X, 2.7m past the last X line at 12m: move it to X=1 or lower, or put the last LINES_X line at 14.7m or more."
  );
});

test("placed plans may not overlap each other or the plan's own spaces", () => {
  const onTerrace = site("GRID LINES_X=[2m,20m] LINES_Y=[4m,12m]", "TERRACE NAME=Path X=[0,2] Y=[0,1]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=0`);
  assert.deepEqual(codes(onTerrace), ["PLAN_OVERLAP"]);
  assert.match(onTerrace.diagnostics[0].message, /overlaps TERRACE Path by 8\.7m × 4m/);
  // Touching is not overlapping: the house may stand on the path's edge.
  assert.deepEqual(codes(site("GRID LINES_X=[2m,20m] LINES_Y=[4m,12m]", "TERRACE NAME=Path X=[0,2] Y=[0,1]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=1`)), []);
  const twice = site("GRID LINES_X=[4m,20m] LINES_Y=[12m]", `PLAN NAME=A HASH=${houseHash} X=0 Y=0`, `PLAN NAME=B HASH=${houseHash} X=1 Y=0`);
  assert.deepEqual(codes(twice), ["PLAN_OVERLAP"]);
  assert.match(twice.diagnostics[0].message, /^PLAN B: .* overlaps PLAN A \(line 3\) by 4\.7m × 5\.7m\. Move one of them 4\.7m apart on X or 5\.7m on Y\.$/);
  // A room's walls reach past its grid lines, so a house against a shed's grid line overlaps the shed's wall.
  const shed = site(
    "GRID LINES_X=[3m,20m] LINES_Y=[3m,12m]",
    "ROOM NAME=Shed X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Shed] SIDE=BOTTOM WIDTH=900mm",
    `PLAN NAME=Home HASH=${houseHash} X=1 Y=0`
  );
  assert.ok(codes(shed).includes("PLAN_OVERLAP"));
  assert.match(shed.diagnostics.find((diagnostic) => diagnostic.code === "PLAN_OVERLAP").message, /overlaps ROOM Shed with its walls by 0\.35m × /);
});

test("a placed plan's errors make PLAN_INVALID, and its warnings one PLAN_WARNINGS, both with its first line", () => {
  const invalid = site("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Bad HASH=${hashOf(broken)} X=0 Y=0`);
  assert.deepEqual(codes(invalid), ["PLAN_INVALID"]);
  assert.match(invalid.diagnostics[0].message, /^PLAN Bad: Bad \(house-2\.plandl\) has 2 errors, so it cannot be placed\. The first is line 3: INVALID_GRID_INDEX /);
  const warned = site("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Studio HASH=${hashOf(studio)} X=0 Y=0`);
  assert.deepEqual(codes(warned), ["PLAN_WARNINGS"]);
  assert.equal(warned.diagnostics[0].severity, "warning");
  assert.match(warned.diagnostics[0].message, /Studio \(house-1\.plandl\) has \d+ warnings?\. The first is line \d+: /);
  assert.equal(warned.plans.length, 1);
});

test("a placed plan may not place plans itself, and a site has no storeys", () => {
  const deep = site("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Estate HASH=${hashOf(nested)} X=0 Y=0`);
  assert.deepEqual(codes(deep), ["PLAN_NESTED"]);
  assert.match(deep.diagnostics[0].message, /on its line 3/);
  const storeys = site("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`, "STOREY NAME=Ground", "TERRACE NAME=Yard X=[0,1] Y=[0,1]");
  assert.ok(codes(storeys).includes("PLAN_WITH_STOREYS"));
});

test("names are unique across spaces and placed plans", () => {
  const resolved = site("GRID LINES_X=[4m,20m] LINES_Y=[20m]", "TERRACE NAME=Home X=[0,1] Y=[0,1]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=0`);
  assert.deepEqual(codes(resolved), ["DUPLICATE_PLAN"]);
});

test("on a site the grid's outer lines and the placed plans' corners count as used", () => {
  const resolved = site("GRID LINES_X=[2m,9m,20m] LINES_Y=[3m,20m]", `PLAN NAME=Home HASH=${houseHash} X=1 Y=1`);
  const unused = resolved.diagnostics.filter((diagnostic) => diagnostic.code === "UNUSED_GRID_LINE");
  assert.deepEqual(unused.map((diagnostic) => diagnostic.message), [
    "X line 2 at 9m (9m in LINES_X) is the edge of no ROOM, TERRACE, STAIR or VOID or the corner of no PLAN. Drop it: write LINES_X=[2m,20m], and lower every X index above 2 by one."
  ]);
});

test("INFER OUTER_DIMENSIONS and AREA on a PLAN line are checked", () => {
  const resolved = site("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0 ROTATE=90 INFER OUTER_DIMENSIONS=[8.7m,5.7m] AREA=38.22sqm`);
  assert.deepEqual(resolved.diagnostics.map((diagnostic) => diagnostic.message), [
    "PLAN Home: INFER OUTER_DIMENSIONS=[8.7m,5.7m], but the compiler computes [5.7m,8.7m]."
  ]);
});

test("a plan that places plans cannot be turned as a whole", () => {
  assert.throws(() => orientSource(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`), 1), /Turn each placed plan with ROTATE and MIRROR/);
});

test("a site draws each placed plan in full, moved onto the site, with the plot's edge", () => {
  const resolved = site("GRID LINES_X=[2m,20m] LINES_Y=[3m,12m]", "TERRACE NAME=Path X=[0,2] Y=[0,1]", `PLAN NAME=Home LABEL="The house" HASH=${houseHash} X=1 Y=1 ROTATE=90`);
  const svg = renderSvg(resolved);
  assert.match(svg, /<g class="plandl-plan" data-plan="Home" transform="translate\(2350 -3350\)">/);
  assert.match(svg, /<g class="plandl-plot">/);
  assert.match(svg, />The house</);
  assert.match(svg, />Kitchen</);
  assert.equal(renderSvg(resolved), svg, "rendering is deterministic");
});

test("the CLI finds a placed plan in a folder below the site, and says where it looked when it cannot", async () => {
  const folder = mkdtempSync(join(tmpdir(), "plandl-site-"));
  const cache = mkdtempSync(join(tmpdir(), "plandl-cache-"));
  process.env.PLANDL_CACHE_DIR = cache;
  mkdirSync(join(folder, "houses"));
  writeFileSync(join(folder, "houses", "home.plandl"), house);
  writeFileSync(join(folder, "notes.plandl"), studio);
  const source = plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`, "PLAN NAME=Gone HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9 X=0 Y=0");
  writeFileSync(join(folder, "site.plandl"), source);
  const parsed = parsePlan(source);
  const finder = await planFinder(join(folder, "site.plandl"), parsed.document, { offline: true });
  assert.deepEqual(finder(houseHash), { source: house, origin: "houses/home.plandl" });
  assert.match(finder("5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9").missing, /in the 2 \.plandl files in .*\/ and the folders below it, and in the plan cache; plandl\.com was not asked \(--offline\)/);
  // A plan in the cache is found there, by its hash.
  writeFileSync(join(cache, `${hashOf(studio)}.plandl`), studio);
  const empty = mkdtempSync(join(tmpdir(), "plandl-empty-"));
  const cached = await planFinder(join(empty, "site.plandl"), parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=S HASH=${hashOf(studio)} X=0 Y=0`)).document, { offline: true });
  assert.deepEqual(cached(hashOf(studio)), { source: studio, origin: "plandl.com" });
  const resolved = resolvePlan(parsed.document, parsed.diagnostics, placementOptions(finder));
  assert.deepEqual(codes(resolved), ["PLAN_NOT_FOUND"]);
  delete process.env.PLANDL_CACHE_DIR;
});

test("the CLI fetches a plan it cannot find from plandl.com, checks it against its hash, and keeps it in the cache", async () => {
  const { createServer } = await import("node:http");
  const served = new Map([[houseHash, house], [hashOf(studio), "VERSION 1.0\n# not the studio\n"]]);
  const server = createServer((request, response) => {
    const text = served.get(request.url.slice("/p/".length));
    response.writeHead(text === undefined ? 404 : 200, { "content-type": "text/plain" });
    response.end(text ?? "not found");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const cache = mkdtempSync(join(tmpdir(), "plandl-cache-"));
  process.env.PLANDL_CACHE_DIR = cache;
  process.env.PLANDL_COM_PLAN_URL = `http://127.0.0.1:${server.address().port}/p/`;
  try {
    const empty = mkdtempSync(join(tmpdir(), "plandl-empty-"));
    const source = plan(
      "GRID LINES_X=[20m] LINES_Y=[20m]",
      `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`,
      `PLAN NAME=Wrong HASH=${hashOf(studio)} X=0 Y=0`,
      "PLAN NAME=Gone HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9 X=0 Y=0"
    );
    const finder = await planFinder(join(empty, "site.plandl"), parsePlan(source).document);
    assert.deepEqual(finder(houseHash), { source: house, origin: "plandl.com" });
    assert.equal(readFileSync(join(cache, `${houseHash}.plandl`), "utf8"), house);
    assert.match(finder(hashOf(studio)).missing, /plandl\.com sent a plan whose bytes do not hash to that id/);
    assert.match(finder("5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9").missing, /plandl\.com has no plan with that id/);
  } finally {
    server.close();
    delete process.env.PLANDL_CACHE_DIR;
    delete process.env.PLANDL_COM_PLAN_URL;
  }
});

test("a placed plan's corner may be on a GRIDLINE, named in X and Y", () => {
  const resolved = site("GRID LINES_X=[20m] LINES_Y=[12m]", "GRIDLINE NAME=Lot X=2m", "GRIDLINE NAME=Front Y=3m", `PLAN NAME=Home HASH=${houseHash} X=Lot Y=Front`);
  assert.deepEqual(codes(resolved), []);
  assert.deepEqual(resolved.plans[0].bounds, { minX: 2000, maxX: 10700, minY: 3000, maxY: 8700 });
  const unknown = site("GRID LINES_X=[20m] LINES_Y=[12m]", "GRIDLINE NAME=Lot X=2m", `PLAN NAME=Home HASH=${houseHash} X=Lt Y=0`);
  assert.match(unknown.diagnostics[0].message, /^PLAN Home X Lt names no X grid line\. Did you mean Lot\? It must be a unitless grid line index from 0 to 1, or a GRIDLINE's NAME/);
});
