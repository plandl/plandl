// node --test modules/core/test/*.test.mjs (after npm run build) — display units: metric and U.S. customary.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { areaValue, formatArea, formatLength, formatSize, lengthValue, parseUnits, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { buildingOf, parseAny, resolveAny } from "./plans.mjs";

test("metric lengths and areas keep two decimals, trailing zeros dropped", () => {
  assert.equal(formatLength(3600), "3.6 m");
  assert.equal(formatLength(2750), "2.75 m");
  assert.equal(formatLength(0), "0 m");
  assert.equal(formatArea(12_250_000), "12.25 m²");
  assert.equal(formatArea(81_706_000), "81.71 m²");
  assert.equal(formatSize(3600, 4200), "3.6 x 4.2 m");
  assert.equal(formatLength(3600, "metric"), formatLength(3600));
});

test("U.S. lengths are feet and inches, to the nearest inch", () => {
  assert.equal(formatLength(3810, "us"), "12′ 6″");
  assert.equal(formatLength(3657.6, "us"), "12′ 0″");
  assert.equal(formatLength(228.6, "us"), "9″");
  assert.equal(formatLength(0, "us"), "0″");
  // 3600 mm is 141.73 in: 142 in, 11 ft 10 in.
  assert.equal(formatLength(3600, "us"), "11′ 10″");
  // Rounding up to a whole foot carries into the feet.
  assert.equal(formatLength(3650, "us"), "12′ 0″");
  assert.equal(formatLength(-305, "us"), "-1′ 0″");
  assert.equal(lengthValue(1000, "us"), "3′ 3″");
  assert.equal(formatSize(3600, 4200, "us"), "11′ 10″ x 13′ 9″");
});

test("U.S. areas are whole square feet, 1 m² = 10.7639 ft²", () => {
  assert.equal(formatArea(1_000_000, "us"), "11 ft²");
  assert.equal(formatArea(12_250_000, "us"), "132 ft²");
  assert.equal(formatArea(92_903.04, "us"), "1 ft²");
  assert.equal(formatArea(0, "us"), "0 ft²");
  assert.equal(areaValue(100_000_000, "us"), "1076");
});

test("parseUnits takes metric or us, in any case, and nothing else", () => {
  assert.equal(parseUnits("metric"), "metric");
  assert.equal(parseUnits(" US "), "us");
  assert.equal(parseUnits("imperial"), undefined);
  assert.equal(parseUnits(null), undefined);
  assert.equal(parseUnits(undefined), undefined);
});

const source = [
  "VERSION 1.0",
  "GRID LINES_X=[3.6m] LINES_Y=[4.2m]",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  ""
].join("\n");

function resolved(text) {
  const parsed = parseAny(text);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the renderer is metric by default, byte for byte", () => {
  const plan = resolved(source);
  assert.equal(renderSvg(plan, { units: "metric", grid: true }), renderSvg(plan, { grid: true }));
  assert.match(renderSvg(plan), / m²</);
  assert.doesNotMatch(renderSvg(plan), /ft²/);
});

test("units: us labels room areas in ft² and grid lines in feet and inches", () => {
  const plan = resolved(source);
  const svg = renderSvg(plan, { units: "us", grid: true });
  const area = formatArea(plan.rooms[0].area, "us");
  assert.match(svg, new RegExp(`>${area}<`));
  assert.match(svg, />11′ 10″</);
  assert.match(renderSvg(plan, { units: "us", grid: true, gridLabels: "numbers" }), /X grid line 1 at 11′ 10″/);
  assert.doesNotMatch(svg, / m²| m</);
  // Only the labels change: the geometry is the same.
  const shapes = (text) => text.replace(/<text[^>]*>[^<]*<\/text>|<title>[^<]*<\/title>/g, "");
  assert.equal(shapes(svg), shapes(renderSvg(plan, { grid: true })));
});

test("units: us titles each storey with its height in feet and inches and its area in ft²", () => {
  const plan = resolved([
    "VERSION 1.0",
    "GRID LINES_X=[4m] LINES_Y=[4m]",
    "STOREY NAME=Ground HEIGHT=3m",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
    "STOREY NAME=Upper HEIGHT=2.7m",
    "ROOM NAME=Den TYPE=LIVING X=[0,1] Y=[0,1]",
    ""
  ].join("\n"));
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const svg = renderSvg(plan, { units: "us" });
  assert.match(svg, /Ground · 9′ 10″ · \d+ ft²/);
  assert.match(svg, /Upper · 8′ 10″ · \d+ ft²/);
});

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
const example = new URL("../../../examples/open-plan.plandl.json", import.meta.url).pathname;

test("plandl check --units us prints the room table in feet and inches and ft²", () => {
  const metric = execFileSync(process.execPath, [cli, "check", example], { encoding: "utf8" });
  const us = execFileSync(process.execPath, [cli, "check", example, "--units", "us"], { encoding: "utf8" });
  assert.match(metric, /Net area [\d.]+ m²/);
  assert.match(us, /Net area \d+ ft²/);
  assert.match(us, /\d+′ \d+″ x \d+′ \d+″/);
  assert.equal(execFileSync(process.execPath, [cli, "check", example, "--units", "metric"], { encoding: "utf8" }), metric);
});

test("plandl compile --units us draws ft²; a bad --units is exit code 2", () => {
  const metric = execFileSync(process.execPath, [cli, "compile", example], { encoding: "utf8" });
  const us = execFileSync(process.execPath, [cli, "compile", example, "--units", "us"], { encoding: "utf8" });
  assert.match(us, / ft²</);
  assert.doesNotMatch(metric, /ft²/);
  const bad = spawnSync(process.execPath, [cli, "compile", example, "--units", "feet"], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /--units takes metric or us/);
});
