import type { Point } from "./types.js";

// Small plane geometry shared by the roofs (roofs.ts), the 3D model and the sunlight patches.

export const EPSILON = 1e-6;

export function rectangle(minX: number, minY: number, maxX: number, maxY: number): Point[] {
  return [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
}

/** Twice the signed area: positive when the points run anticlockwise (X right, Y up). */
export function signedArea(polygon: readonly Point[]): number {
  let sum = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!;
    const b = polygon[(index + 1) % polygon.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function area(polygon: readonly Point[]): number {
  return Math.abs(signedArea(polygon));
}

/** The same polygon running anticlockwise. */
export function anticlockwise(polygon: readonly Point[]): Point[] {
  return signedArea(polygon) < 0 ? [...polygon].reverse() : [...polygon];
}

/** The part of `subject` inside the convex polygon `clip` (Sutherland-Hodgman). Empty when they do not overlap. */
export function clipConvex(subject: readonly Point[], clip: readonly Point[]): Point[] {
  const edges = anticlockwise(clip);
  let output = [...subject];
  for (let index = 0; index < edges.length && output.length > 0; index += 1) {
    const a = edges[index]!;
    const b = edges[(index + 1) % edges.length]!;
    const inside = (p: Point): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const input = output;
    output = [];
    for (let k = 0; k < input.length; k += 1) {
      const current = input[k]!;
      const previous = input[(k + input.length - 1) % input.length]!;
      const dc = inside(current);
      const dp = inside(previous);
      if (dc >= -EPSILON) {
        if (dp < -EPSILON) output.push(crossing(previous, current, dp, dc));
        output.push(current);
      } else if (dp >= -EPSILON) {
        output.push(crossing(previous, current, dp, dc));
      }
    }
  }
  return area(output) > EPSILON ? dedupe(output) : [];
}

function crossing(p: Point, q: Point, dp: number, dq: number): Point {
  const t = dp / (dp - dq);
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}

function dedupe(points: Point[]): Point[] {
  return points.filter((point, index) => {
    const next = points[(index + 1) % points.length]!;
    return Math.hypot(point.x - next.x, point.y - next.y) > 1e-3;
  });
}

/** Rounds a polygon's coordinates to a tenth of a millimetre, so output stays stable across platforms. */
export function tidy(polygon: readonly Point[]): Point[] {
  const round = (value: number): number => Math.round(value * 10) / 10 + 0;
  return polygon.map((point) => ({ x: round(point.x), y: round(point.y) }));
}

/** The part of `polygon` on the left of the line from `a` to `b` (looking from `a` to `b`), or on its right. */
function halfPlane(polygon: readonly Point[], a: Point, b: Point, left: boolean): Point[] {
  const side = (p: Point): number => ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) * (left ? 1 : -1);
  const output: Point[] = [];
  for (let k = 0; k < polygon.length; k += 1) {
    const current = polygon[k]!;
    const previous = polygon[(k + polygon.length - 1) % polygon.length]!;
    const dc = side(current);
    const dp = side(previous);
    if (dc >= -EPSILON) {
      if (dp < -EPSILON) output.push(crossing(previous, current, dp, dc));
      output.push(current);
    } else if (dp >= -EPSILON) {
      output.push(crossing(previous, current, dp, dc));
    }
  }
  return area(output) > EPSILON ? dedupe(output) : [];
}

/**
 * The convex polygon `subject` less the convex polygon `hole`, as convex pieces: the part outside each edge of the
 * hole in turn, each piece cut from what is left.
 */
export function subtractConvex(subject: readonly Point[], hole: readonly Point[]): Point[][] {
  if (clipConvex(subject, hole).length === 0) return [[...subject]];
  const edges = anticlockwise(hole);
  const pieces: Point[][] = [];
  let rest: Point[] = [...subject];
  for (let index = 0; index < edges.length && rest.length > 0; index += 1) {
    const a = edges[index]!;
    const b = edges[(index + 1) % edges.length]!;
    const outside = halfPlane(rest, a, b, false);
    if (outside.length > 0 && area(outside) > 1) pieces.push(outside);
    rest = halfPlane(rest, a, b, true);
  }
  return pieces;
}
