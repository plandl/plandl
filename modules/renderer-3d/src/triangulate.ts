/*! Triangulation by earcut 3.0.2, https://github.com/mapbox/earcut, Copyright (c) 2024, Mapbox, ISC License */
import earcut from "earcut";
import type { Point } from "@plandl/core/internal";

/**
 * The triangles of a polygon and its holes, as index triples into `outline` followed by each hole's points in turn.
 * earcut is what three.js triangulates with too, and at this version the same code, so it is used on its own here: the
 * 3D model is built without three.js, which the page then loads only for the 3D view (viewer.ts).
 */
export function triangulate(outline: readonly Point[], holes: ReadonlyArray<readonly Point[]> = []): Array<[number, number, number]> {
  const starts: number[] = [];
  let count = outline.length;
  for (const hole of holes) {
    starts.push(count);
    count += hole.length;
  }
  const indices = earcut([outline, ...holes].flatMap((ring) => ring.flatMap((point) => [point.x, point.y])), starts);
  const triangles: Array<[number, number, number]> = [];
  for (let i = 0; i < indices.length; i += 3) triangles.push([indices[i]!, indices[i + 1]!, indices[i + 2]!]);
  return triangles;
}
