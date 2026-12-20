// node --test modules/core/test/place.test.mjs (after npm run build) — where each warning is on the plan (Diagnostic.place).
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientDiagnostic, orientSource, parseLines, resolvePlan, WARNING_CODES } from "../dist/internal.js";
import { PLACED, UNPLACED } from "./fixtures-issues.mjs";

function resolve(source, options) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics, options);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan;
}

const found = (plan, code) => plan.diagnostics.filter((diagnostic) => diagnostic.code === code);
const bounds = (ring) => [Math.min(...ring.map(({ x }) => x)), Math.min(...ring.map(({ y }) => y)), Math.max(...ring.map(({ x }) => x)), Math.max(...ring.map(({ y }) => y))];
const signedArea = (ring) => ring.reduce((sum, a, index) => {
  const b = ring[(index + 1) % ring.length];
  return sum + (a.x * b.y - b.x * a.y) / 2;
}, 0);

test("every warning has a plan here, and a place unless it is about no single place", () => {
  assert.deepEqual(Object.keys(WARNING_CODES).filter((code) => !(code in PLACED) && !(code in UNPLACED) && code !== "PLAN_WARNINGS"), []);
  for (const [code, source] of Object.entries(PLACED)) {
    const warnings = found(resolve(source), code);
    assert.ok(warnings.length > 0, code);
    for (const { place } of warnings) {
      const rings = [...place?.areas ?? [], ...place?.outlines ?? []];
      assert.ok(rings.length > 0, code);
      for (const ring of rings) assert.ok(ring.length >= 2 && ring.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)), code);
      assert.ok((place.areas ?? []).every((ring) => ring.length > 2), code);
      // The first ring is never a hole: holes run clockwise, inside another.
      for (const set of [place.areas, place.outlines]) if (set && set[0].length > 2) assert.ok(signedArea(set[0]) > 0, code);
    }
  }
  for (const [code, source] of Object.entries(UNPLACED)) {
    const warnings = found(resolve(source), code);
    assert.ok(warnings.length > 0, code);
    for (const warning of warnings) assert.equal("place" in warning, false, code);
  }
});

test("an overlap is the floor both pieces stand on, with both outlined", () => {
  const [{ place }] = found(resolve(PLACED.FURNITURE_OVERLAP), "FURNITURE_OVERLAP");
  // Along the top wall: a 1.6m bed from 1m, a 1.5m wardrobe from 2.2m.
  const left = bounds(place.outlines[1])[0] < bounds(place.outlines[0])[0] ? place.outlines[1] : place.outlines[0];
  const start = bounds(left)[0];
  assert.deepEqual(place.areas.map(bounds).map(([minX, , maxX]) => [minX - start, maxX - start]), [[1200, 1600]]);
  assert.deepEqual(place.outlines.map(bounds).map(([minX, , maxX]) => [minX - start, maxX - start]).sort((a, b) => a[0] - b[0]), [[0, 1600], [1200, 2700]]);
});

test("a room is outlined inside its walls, an opening from face to face of its wall", () => {
  const [{ place: room }] = found(resolve(PLACED.UNREACHABLE_ROOM), "UNREACHABLE_ROOM");
  // Bedroom, X=[0,1] Y=[1,2] on 4m and 3m..6.6m, inside 100mm walls.
  assert.deepEqual(bounds(room.outlines[0]), [50, 3050, 3950, 6550]);
  const [{ place: window }] = found(resolve(PLACED.WINDOW_IN_INNER_WALL), "WINDOW_IN_INNER_WALL");
  const [minX, , maxX] = bounds(window.outlines[0]);
  assert.deepEqual([minX, maxX], [3950, 4050]);
});

test("doors that collide: the floor both leaves sweep, and a grid line as a line", () => {
  const [{ place, message }] = found(resolve(PLACED.DOOR_SWINGS_COLLIDE), "DOOR_SWINGS_COLLIDE");
  const total = place.areas.reduce((sum, ring) => sum + signedArea(ring), 0) / 1e6;
  assert.ok(total > 0.1, `${total}`);
  assert.match(message, /hit each other when they open/);
  const [{ place: line }] = found(resolve(PLACED.UNUSED_GRID_LINE), "UNUSED_GRID_LINE");
  assert.deepEqual(line, { outlines: [[{ x: 2000, y: 0 }, { x: 2000, y: 4000 }]] });
});

test("a place names its storey, and only in a plan that has them", () => {
  assert.equal(found(resolve(PLACED.UNSUPPORTED_ROOM), "UNSUPPORTED_ROOM")[0].place.storey, "Upper");
  assert.equal(found(resolve(PLACED.STAIR_WRONG_END), "STAIR_WRONG_END")[0].place.storey, "Ground1");
  assert.equal("storey" in found(resolve(PLACED.NO_WINDOW), "NO_WINDOW")[0].place, false);
});

test("turned and mirrored, a warning's place is where the turned plan has it", () => {
  // Rings as sets of their corners, to 1mm, since a turned plan may start its rings elsewhere.
  const shape = (rings = []) => rings.map((ring) => ring.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).sort().join(" ")).sort();
  const shapes = (diagnostics) => diagnostics.map(({ place }) => [place.storey, shape(place.areas), shape(place.outlines)].flat().join(" | ")).sort();
  for (const [code, source] of Object.entries(PLACED)) {
    // Turning a plan writes its INFER values again, so none is wrong there.
    if (code === "INFER_MISMATCH") continue;
    // A plot spec is not turned: its corners are the land's.
    if (source.includes("\nPLOT ")) continue;
    const plan = resolve(source);
    for (const [rotate, mirror] of [[90, false], [180, false], [0, true], [270, true]]) {
      const turned = resolve(orientSource(source, rotate / 90, mirror));
      const moved = found(plan, code).map((diagnostic) => orientDiagnostic(diagnostic, plan, rotate, mirror));
      assert.deepEqual(shapes(moved), shapes(found(turned, code)), `${code} turned ${rotate}${mirror ? " and mirrored" : ""}`);
      assert.deepEqual(moved.map(({ message, location }) => [message, location]), found(plan, code).map(({ message, location }) => [message, location]));
    }
  }
});
