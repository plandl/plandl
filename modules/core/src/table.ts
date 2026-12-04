import { TABLE_CHAIR_SPACING } from "./defaults.js";
import type { LocalPoint } from "./shower.js";
import type { FurnitureFace, TableShape } from "./types.js";

/**
 * Round and oval tabletops, in a table's own frame: `a` along its wall from its START end, `d` into the room from its
 * back. Both are stadiums: two semicircles DEPTH across joined by straight sides WIDTH - DEPTH long, which for a
 * ROUND table (WIDTH = DEPTH) is just the circle. An oval is a stadium rather than a true ellipse because that is what
 * an extending round table becomes with its leaf in, how most oval dining tables are drawn in plan, and because a
 * ring a set distance round it is the same shape again, so its clearance is exact.
 *
 * Its edge is walked by arc length s, from the middle of its FRONT (away from the wall) toward its END. Each point's
 * outward direction is an angle from FRONT toward END: 0 is FRONT, 90 degrees END, 180 BACK and 270 START.
 */

/** The four sides of a round or oval top, in the order its edge passes them. */
const FACES: readonly FurnitureFace[] = ["FRONT", "END", "BACK", "START"];
/** Curves are drawn and checked as straight pieces turning at most this far, radians (7.5 degrees). */
const ARC_STEP = Math.PI / 24;

/** A chair at the edge of a round or oval table: where its edge meets the top, and the way it faces out. */
export interface TableChair {
  at: LocalPoint;
  /** Outward from the table, radians: 0 toward FRONT, PI / 2 toward END. */
  angle: number;
}

/**
 * One piece of a ring clearance: its near edge on the top (a, b), then its far edge (far b, far a). A piece cut short
 * beside a side without clearance keeps a and b first, and its last point still lies straight out from a.
 */
export interface TableRingPiece {
  where: FurnitureFace;
  area: LocalPoint[];
}

export interface TableGeometry {
  /** The top, as a convex polygon. */
  outline: LocalPoint[];
  chairs: TableChair[];
  /**
   * The ring of clear floor round the top: `depth(face)` deep beside each side, none where it is 0. Like the corners of
   * a rectangular table's clearance, the ring runs on past the line of a side only where that side has clearance too:
   * beside a side without, it stops level with the top, so a table against a wall keeps its ring out of the wall.
   */
  ring: (depth: (face: FurnitureFace) => number) => TableRingPiece[];
}

/**
 * The part of a convex polygon where `inside` is not negative, starting from its first point when that point is kept.
 * `inside` is linear, so an edge that crosses the line is cut where it is 0.
 */
function clip(polygon: LocalPoint[], inside: (point: LocalPoint) => number): LocalPoint[] {
  const tolerance = 1e-6;
  const result: LocalPoint[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const p = polygon[index]!;
    const q = polygon[(index + 1) % polygon.length]!;
    const vp = inside(p);
    const vq = inside(q);
    if (vp >= -tolerance) result.push(p);
    if ((vp < -tolerance && vq > tolerance) || (vp > tolerance && vq < -tolerance)) {
      const t = vp / (vp - vq);
      result.push({ a: p.a + (q.a - p.a) * t, d: p.d + (q.d - p.d) * t });
    }
  }
  return result;
}

/** The outward direction of a point on the edge, as a unit vector in the table's frame. */
export function outward(angle: number): LocalPoint {
  return { a: Math.sin(angle), d: Math.cos(angle) };
}

/** How many chairs a round or oval table with chairs all round seats, from the length of its edge. */
export function shapedTableSeats(width: number, depth: number, shape: TableShape): number {
  const perimeter = 2 * (width - depth) + Math.PI * depth;
  if (shape === "OVAL") return Math.max(2, 2 * Math.floor(perimeter / (2 * TABLE_CHAIR_SPACING)));
  return Math.max(1, Math.floor(perimeter / TABLE_CHAIR_SPACING));
}

export function tableGeometry(width: number, depth: number, shape: TableShape, sides: readonly FurnitureFace[]): TableGeometry {
  const radius = depth / 2;
  const straight = Math.max(0, width - depth);
  const quarter = Math.PI * radius / 2;
  const perimeter = 2 * straight + 4 * quarter;
  // Where the straight sides meet the curved ends, in s: front straight [-L/2, L/2], END curve, back straight, START curve.
  const half = straight / 2;
  const endCurve = half;
  const backStraight = half + 2 * quarter;
  const startCurve = backStraight + straight;
  const frontStraight = startCurve + 2 * quarter;
  const wrap = (s: number): number => ((s % perimeter) + perimeter) % perimeter;
  /** The point on the edge s along it, and its outward angle. */
  const point = (s: number): { at: LocalPoint; angle: number } => {
    const t = wrap(s);
    if (t <= endCurve) return { at: { a: width / 2 + t, d: depth }, angle: 0 };
    if (t <= backStraight) {
      const angle = (t - endCurve) / radius;
      return { at: { a: width - radius + radius * Math.sin(angle), d: radius + radius * Math.cos(angle) }, angle };
    }
    if (t <= startCurve) return { at: { a: width - radius - (t - backStraight), d: 0 }, angle: Math.PI };
    if (t <= frontStraight) {
      const angle = Math.PI + (t - startCurve) / radius;
      return { at: { a: radius + radius * Math.sin(angle), d: radius + radius * Math.cos(angle) }, angle };
    }
    return { at: { a: radius + (t - frontStraight), d: depth }, angle: 0 };
  };
  // Each side covers the edge whose outward direction is within 45 degrees of it: a straight side and the eighth of
  // each curve beside it, or a quarter of a curved end.
  const faceStart: Record<FurnitureFace, number> = {
    FRONT: -(half + quarter / 2),
    END: half + quarter / 2,
    BACK: half + 3 * quarter / 2,
    START: 3 * half + 5 * quarter / 2
  };
  const faceLength: Record<FurnitureFace, number> = { FRONT: straight + quarter, END: quarter, BACK: straight + quarter, START: quarter };

  // The top: the corners where straight meets curve, and the curves in short pieces.
  const outline: LocalPoint[] = [];
  const breaks = [endCurve, backStraight, startCurve, frontStraight];
  for (let index = 0; index < breaks.length; index += 1) {
    const from = breaks[index]!;
    if (index % 2 === 0) {
      const steps = Math.ceil(Math.PI / ARC_STEP);
      for (let step = 0; step < steps; step += 1) outline.push(point(from + 2 * quarter * step / steps).at);
    } else if (straight > 0) {
      outline.push(point(from).at);
    }
  }

  // Chairs: all round, evenly spaced, one facing the FRONT of a round table and one at each end of an oval. Otherwise
  // each run of neighbouring sides that have chairs gets one per TABLE_CHAIR_SPACING of its edge, centred in equal shares.
  const chairs: TableChair[] = [];
  const chosen = FACES.map((face) => sides.includes(face));
  if (chosen.every(Boolean)) {
    const count = shapedTableSeats(width, depth, shape);
    const first = shape === "OVAL" ? endCurve + quarter : 0;
    for (let index = 0; index < count; index += 1) chairs.push(point(first + perimeter * index / count));
  } else if (chosen.some(Boolean)) {
    // Start the walk at a side without chairs, so each run is met from its beginning.
    const gap = chosen.indexOf(false);
    let run: { from: number; length: number } | undefined;
    const runs: Array<{ from: number; length: number }> = [];
    for (let step = 1; step <= FACES.length; step += 1) {
      const index = (gap + step) % FACES.length;
      const face = FACES[index]!;
      if (chosen[index]) {
        if (run) run.length += faceLength[face];
        else run = { from: faceStart[face], length: faceLength[face] };
      } else if (run) {
        runs.push(run);
        run = undefined;
      }
    }
    if (run) runs.push(run);
    for (const { from, length } of runs) {
      const count = Math.max(1, Math.floor(length / TABLE_CHAIR_SPACING));
      for (let index = 0; index < count; index += 1) chairs.push(point(from + length * (index + 0.5) / count));
    }
  }

  const ring = (depthOf: (face: FurnitureFace) => number): TableRingPiece[] => {
    const pieces: TableRingPiece[] = [];
    const open = (face: FurnitureFace): boolean => depthOf(face) > 0;
    for (const face of FACES) {
      const out = depthOf(face);
      if (out <= 0) continue;
      // The lines beside this side it may not cross: level with the back or front of the top, or with an end.
      const limits: Array<(point: LocalPoint) => number> = face === "START" || face === "END"
        ? [...(open("BACK") ? [] : [(point: LocalPoint) => point.d]), ...(open("FRONT") ? [] : [(point: LocalPoint) => depth - point.d])]
        : [...(open("START") ? [] : [(point: LocalPoint) => point.a]), ...(open("END") ? [] : [(point: LocalPoint) => width - point.a])];
      // Cut the side where its straight part meets a curve, and each curve into short pieces.
      const from = faceStart[face];
      const to = from + faceLength[face];
      const cuts = new Set<number>([from, to]);
      for (const at of breaks) {
        for (const shifted of [at - perimeter, at, at + perimeter]) if (shifted > from + 1e-6 && shifted < to - 1e-6) cuts.add(shifted);
      }
      const sorted = [...cuts].sort((x, y) => x - y);
      for (let index = 0; index + 1 < sorted.length; index += 1) {
        const low = sorted[index]!;
        const high = sorted[index + 1]!;
        if (high - low < 1e-6) continue;
        const middle = wrap((low + high) / 2);
        const curved = (middle > endCurve && middle < backStraight) || (middle > startCurve && middle < frontStraight);
        // Rounded first, so a curve of exactly six steps is not cut into seven by rounding error on one side only.
        const steps = curved ? Math.max(1, Math.ceil((high - low) / radius / ARC_STEP - 1e-6)) : 1;
        for (let step = 0; step < steps; step += 1) {
          const near = point(low + (high - low) * step / steps);
          const far = point(low + (high - low) * (step + 1) / steps);
          const beyond = (edge: { at: LocalPoint; angle: number }): LocalPoint => {
            const direction = outward(edge.angle);
            return { a: edge.at.a + direction.a * out, d: edge.at.d + direction.d * out };
          };
          const area = limits.reduce(clip, [near.at, far.at, beyond(far), beyond(near)]);
          if (area.length >= 3) pieces.push({ where: face, area });
        }
      }
    }
    return pieces;
  };

  return { outline, chairs, ring };
}
