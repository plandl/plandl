// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — polygons as triangles, without three.js.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ShapeUtils, Vector2 } from "three";
import { triangulate } from "../dist/triangulate.js";

const SQUARE = [[0, 0], [10, 0], [10, 10], [0, 10]];
const L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
const HOLE = [[2, 2], [2, 4], [4, 4], [4, 2]];
const HOLE_2 = [[6, 6], [6, 9], [8, 9], [8, 6]];
const STAR = Array.from({ length: 24 }, (_, i) => {
  const radius = i % 2 ? 4.3 : 9.7;
  return [radius * Math.cos((i * Math.PI) / 12), radius * Math.sin((i * Math.PI) / 12)];
});
const points = (ring) => ring.map(([x, y]) => ({ x, y }));
const area = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;

test("triangles cover a polygon less its holes", () => {
  for (const [outline, holes, expected] of [[SQUARE, [], 100], [L, [], 64], [SQUARE, [HOLE], 96], [SQUARE, [HOLE, HOLE_2], 90]]) {
    const all = [outline, ...holes].flatMap(points);
    const covered = triangulate(points(outline), holes.map(points)).reduce((sum, [a, b, c]) => sum + area(all[a], all[b], all[c]), 0);
    assert.ok(Math.abs(covered - expected) < 1e-9, `${covered}, not ${expected}`);
  }
});

test("the same triangles as three.js's ShapeUtils", () => {
  const vectors = (ring) => ring.map(([x, y]) => new Vector2(x, y));
  for (const [outline, holes] of [[SQUARE, []], [L, []], [STAR, []], [SQUARE, [HOLE]], [SQUARE, [HOLE, HOLE_2]]]) {
    assert.deepEqual(triangulate(points(outline), holes.map(points)), ShapeUtils.triangulateShape(vectors(outline), holes.map(vectors)));
  }
});
