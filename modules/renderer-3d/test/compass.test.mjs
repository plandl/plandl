// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): north at any angle, and the compass drawn with it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { parseLines, placementOptions } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { normalizeDegrees, northInView, northVector, screenBearing } from "@plandl/3d";
import { rememberedNorth, rememberNorth } from "../../viewer/dist/sun-panel.js";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const close = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual} is not ${expected}`);

async function example(name) {
  const parsed = parseAny(readFileSync(`examples/${name}.plandl.json`, "utf8"));
  // A site finds its placed plans in the folder next to it, as plandl check does.
  const finder = await planFinder(`examples/${name}.plandl.json`, parsed.document, { offline: true });
  return resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined);
}

test("north is kept to 0–360 degrees", () => {
  assert.equal(normalizeDegrees(37), 37);
  assert.equal(normalizeDegrees(360), 0);
  assert.equal(normalizeDegrees(397), 37);
  assert.equal(normalizeDegrees(-23), 337);
  assert.equal(normalizeDegrees(-720), 0);
});

test("north points up the drawing at 0°, turning clockwise", () => {
  // Plan coordinates: X to the right, Y up the drawing.
  const up = northVector(0);
  close(up.x, 0, "0° x");
  close(up.y, 1, "0° y");
  const right = northVector(90);
  close(right.x, 1, "90° x");
  close(right.y, 0, "90° y");
  const turned = northVector(37);
  close(turned.x, Math.sin((37 * Math.PI) / 180), "37° x");
  close(turned.y, Math.cos((37 * Math.PI) / 180), "37° y");
  close(Math.hypot(turned.x, turned.y), 1, "37° length");
});

test("a bearing on screen is measured clockwise from straight up", () => {
  close(screenBearing(0, 1), 0, "up");
  close(screenBearing(1, 0), 90, "right");
  close(screenBearing(0, -1), 180, "down");
  close(screenBearing(-1, 0), 270, "left");
  // The way back from north's own vector gives north again.
  for (const north of [0, 1, 37, 90, 179, 180, 271, 359]) {
    const { x, y } = northVector(north);
    close(screenBearing(x, y), north, `north ${north}`);
  }
});

test("over the model the compass turns with the camera's heading, and any pull has its north", () => {
  // Looking up the drawing the camera's right is +X, and the needle stands as on the drawing.
  close(northInView(37, { x: 1, y: 0 }), 37, "looking up the drawing");
  // Looking to the right of the drawing, its right is down the drawing: north at the top is to the left.
  close(northInView(0, { x: 0, y: -1 }), 270, "looking right");
  close(northInView(90, { x: 0, y: -1 }), 0, "north ahead");
  for (const heading of [0, 25, 90, 200, 340]) {
    const right = northVector(heading + 90);
    for (let pull = 0; pull < 360; pull += 5) {
      const turn = northInView(pull - northInView(0, right), right) - pull;
      close(((turn + 540) % 360) - 180, 0, `pulled to ${pull} with the camera facing ${heading}`);
    }
  }
});

test("no compass without north", async () => {
  const plan = await example("carport");
  assert.doesNotMatch(renderSvg(plan, { grid: true, keepGridSpace: true }), /plandl-compass/);
  assert.match(renderSvg(plan, { north: 0 }), /class="plandl-compass" data-north="0"/);
});

test("the compass turns to north in the corner, clear of the plan and the grid markers", async () => {
  for (const name of ["carport", "diagonal-walls", "site-three-houses"]) {
    const plan = await example(name);
    assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), [], name);
    for (const options of [{ grid: true, keepGridSpace: true }, { grid: false, keepGridSpace: true }, { grid: true }, {}]) {
      const svg = renderSvg(plan, { ...options, north: 397 });
      const label = `${name} ${JSON.stringify(options)}`;
      const [, width, height] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
      const group = svg.match(/<g class="plandl-compass" data-north="37" transform="translate\(([\d.]+) ([\d.]+)\)">[\s\S]*?<\/text><\/g>/);
      assert.ok(group, `${label}: a compass with north 37`);
      const centre = { x: Number(group[1]), y: Number(group[2]) };
      const radius = Number(group[0].match(/<circle r="([\d.]+)"/)[1]);
      assert.match(group[0], /<g transform="rotate\(37\)">/, `${label}: the needle turned 37°`);
      assert.ok(centre.x + radius <= width && centre.y + radius <= height, `${label}: inside the sheet`);
      // Everything else on the sheet stays outside the compass's circle.
      const rest = svg.replace(group[0], "");
      for (const marker of rest.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) {
        const gap = Math.hypot(Number(marker[1]) - centre.x, Number(marker[2]) - centre.y) - Number(marker[3]) - radius;
        assert.ok(gap > 0, `${label}: a grid marker at ${marker[1]},${marker[2]} overlaps the compass`);
      }
      for (const shape of rest.matchAll(/points="([^"]+)"/g)) {
        for (const point of shape[1].trim().split(/\s+/)) {
          const [x, y] = point.split(",").map(Number);
          assert.ok(Math.hypot(x - centre.x, y - centre.y) > radius, `${label}: the drawing at ${x},${y} is under the compass`);
        }
      }
    }
  }
});

test("north is remembered for each plan, and 0 for a plan with none saved", () => {
  const entries = new Map();
  const storage = {
    getItem: (key) => (entries.has(key) ? entries.get(key) : null),
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: (key) => entries.delete(key)
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  try {
    assert.equal(rememberedNorth("three-bedroom-house"), 0);
    rememberNorth("three-bedroom-house", 37);
    rememberNorth("playground", 200);
    assert.equal(entries.get("plandl-sun-north:three-bedroom-house"), "37");
    assert.equal(rememberedNorth("three-bedroom-house"), 37);
    assert.equal(rememberedNorth("playground"), 200);
    assert.equal(rememberedNorth("carport"), 0);
    // No key: nothing is remembered.
    assert.equal(rememberedNorth(undefined), 0);
    rememberNorth(undefined, 90);
    assert.equal(entries.size, 2);
    // Back to 0 removes the entry; unreadable values read as 0, values past a turn are kept to 0–359.
    rememberNorth("three-bedroom-house", 0);
    assert.equal(entries.has("plandl-sun-north:three-bedroom-house"), false);
    entries.set("plandl-sun-north:odd", "397");
    assert.equal(rememberedNorth("odd"), 37);
    entries.set("plandl-sun-north:odd", "north");
    assert.equal(rememberedNorth("odd"), 0);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});
