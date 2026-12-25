// node --test modules/core/test/*.test.mjs (after npm run build) — display units: metric and U.S. customary.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { test } from "node:test";
import { areaValue, formatArea, formatLength, formatSize, lengthValue, parseUnits } from "@plandl/core/internal";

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

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
const example = new URL("./plans/open-plan.plandl.json", import.meta.url).pathname;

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
