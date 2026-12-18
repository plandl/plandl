import { HEARTH_DEPTH, HEARTH_SIDE, SHAFT_SIZES } from "./defaults.js";
import type { LocalPoint } from "./shower.js";
import type { FurnitureEnd, Point, ResolvedFurniture, ResolvedShaft } from "./types.js";

/**
 * Fireplaces. FIREPLACE stands against its wall, its fire in the middle of its front; CORNER=START|END stands in the
 * corner at that end of its wall, its front cut across the corner; TYPE=FREESTANDING is a metal stove off the wall, its
 * flue pipe rising from its top and running back to the wall. Each keeps a hearth of fireproof floor in front of its
 * fire, and its flue joins a CHIMNEY behind it.
 */

/** How far a corner fireplace's front runs along each wall before it cuts across, as a share of its shorter side. */
export const CORNER_FIREPLACE_FLAT = 0.3;

export interface CornerFireplaceGeometry {
  /** The real piece has its corner at END, so a becomes WIDTH - a. */
  mirrored: boolean;
  /** The corner, the two ends against the walls, and the front across the corner. */
  outline: LocalPoint[];
  /** The front: from its end on the wall at a = WIDTH to its end on the other wall. */
  front: [LocalPoint, LocalPoint];
  /** The floor kept free in front of the front, `reach` deep and as wide as the front. */
  clearance: (reach: number) => LocalPoint[];
  /** The hearth in front of the front. */
  hearth: LocalPoint[];
}

/** A corner fireplace in its own frame, its corner at a = 0. */
export function cornerFireplace(width: number, depth: number, at: FurnitureEnd): CornerFireplaceGeometry {
  const flat = Math.min(width, depth) * CORNER_FIREPLACE_FLAT;
  const p = { a: width, d: flat };
  const q = { a: flat, d: depth };
  const length = Math.hypot(p.a - q.a, q.d - p.d);
  // Out of the front, into the room: square to it, away from the corner.
  const out = { a: (q.d - p.d) / length, d: (p.a - q.a) / length };
  const strip = (from: LocalPoint, to: LocalPoint, reach: number): LocalPoint[] => [
    from, to, { a: to.a + out.a * reach, d: to.d + out.d * reach }, { a: from.a + out.a * reach, d: from.d + out.d * reach }
  ];
  const along = { a: (q.a - p.a) / length, d: (q.d - p.d) / length };
  const widen = (point: LocalPoint, by: number): LocalPoint => ({ a: point.a + along.a * by, d: point.d + along.d * by });
  return {
    mirrored: at === "END",
    outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, p, q, { a: 0, d: depth }],
    front: [p, q],
    clearance: (reach) => strip(p, q, reach),
    hearth: strip(widen(p, -Math.min(HEARTH_SIDE, flat)), widen(q, Math.min(HEARTH_SIDE, flat)), HEARTH_DEPTH)
  };
}

/** A point of a piece's own frame on the plan, from its footprint: [origin, along its wall, ..., into the room]. */
export function localToPlan(item: Pick<ResolvedFurniture, "footprint" | "width" | "depth">, mirrored = false): (point: LocalPoint) => Point {
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  return ({ a, d }) => {
    const along = mirrored ? item.width - a : a;
    return {
      x: origin.x + (alongEnd.x - origin.x) * along / item.width + (inwardEnd.x - origin.x) * d / item.depth,
      y: origin.y + (alongEnd.y - origin.y) * along / item.width + (inwardEnd.y - origin.y) * d / item.depth
    };
  };
}

/** The hearth in front of a fireplace, on the plan: HEARTH_DEPTH deep and HEARTH_SIDE past each side of its front. */
export function hearthOf(item: ResolvedFurniture): Point[] {
  if (item.fireplace?.type === "CORNER") {
    const geometry = cornerFireplace(item.width, item.depth, item.fireplace.at);
    return geometry.hearth.map(localToPlan(item, geometry.mirrored));
  }
  const toPlan = localToPlan(item);
  // A stove stands on its hearth: a plate under it and in front of it.
  const back = item.fireplace?.type === "FREESTANDING" ? Math.max(-item.padding, -HEARTH_SIDE) : item.depth;
  const front = item.depth + HEARTH_DEPTH;
  return [{ a: -HEARTH_SIDE, d: back }, { a: item.width + HEARTH_SIDE, d: back }, { a: item.width + HEARTH_SIDE, d: front }, { a: -HEARTH_SIDE, d: front }].map(toPlan);
}

/**
 * Where a fireplace's flue meets its wall, on the plan, and the way into the wall from there: behind the middle of a
 * fireplace or a stove, in the corner behind a corner fireplace (the way in running diagonally into the corner).
 */
export function flueStart(item: ResolvedFurniture): { at: Point; into: Point } {
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  const unit = (from: Point, to: Point): Point => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  };
  const along = unit(origin, alongEnd);
  const inward = unit(origin, inwardEnd);
  const wallPoint = (a: number): Point => ({ x: origin.x + along.x * a - inward.x * item.padding, y: origin.y + along.y * a - inward.y * item.padding });
  if (item.fireplace?.type === "CORNER") {
    const corner = wallPoint(item.fireplace.at === "END" ? item.width : 0);
    const side = item.fireplace.at === "END" ? 1 : -1;
    const into = { x: along.x * side - inward.x, y: along.y * side - inward.y };
    const length = Math.hypot(into.x, into.y);
    return { at: corner, into: { x: into.x / length, y: into.y / length } };
  }
  return { at: wallPoint(item.width / 2), into: { x: -inward.x, y: -inward.y } };
}

/** Whether a point lies in a rectangle given by its corners, within `tolerance`. */
function within(point: Point, rectangle: readonly Point[], tolerance: number): boolean {
  const xs = rectangle.map((corner) => corner.x);
  const ys = rectangle.map((corner) => corner.y);
  return point.x >= Math.min(...xs) - tolerance && point.x <= Math.max(...xs) + tolerance && point.y >= Math.min(...ys) - tolerance && point.y <= Math.max(...ys) + tolerance;
}

/**
 * The chimney a fireplace's flue joins: one whose shaft the flue meets going back from the fireplace into its wall, as
 * far as `reach` (the wall's thickness and a little more), on the fireplace's storey. A stove's pipe may also rise
 * straight into a chimney standing behind it.
 */
export function chimneyOf(item: ResolvedFurniture, shafts: readonly ResolvedShaft[], reach: number): ResolvedShaft | undefined {
  const { at, into } = flueStart(item);
  const chimneys = shafts.filter((shaft) => shaft.type === "CHIMNEY");
  for (let step = 0; step <= reach; step += 10) {
    const point = { x: at.x + into.x * step, y: at.y + into.y * step };
    const found = chimneys.find((shaft) => within(point, shaft.footprint, 1));
    if (found) return found;
  }
  return undefined;
}

/** The flue in a shaft: a square of its type's size in its middle, or as big as fits. */
export function flueOf(type: ResolvedShaft["type"], footprint: readonly Point[]): Point[] {
  const xs = footprint.map((corner) => corner.x);
  const ys = footprint.map((corner) => corner.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.min(SHAFT_SIZES[type].flue, (maxX - minX) * 0.6, (maxY - minY) * 0.6);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return [{ x: cx - size / 2, y: cy - size / 2 }, { x: cx + size / 2, y: cy - size / 2 }, { x: cx + size / 2, y: cy + size / 2 }, { x: cx - size / 2, y: cy + size / 2 }];
}

/** "the chimney in Living_TOP", and on a storey above its own, "the chimney rising from Living_TOP on Ground". */
export function describeShaft(shaft: Pick<ResolvedShaft, "type" | "wall" | "storey">, storey?: string): string {
  const word = shaft.type === "CHIMNEY" ? "chimney" : "vent channel";
  return storey !== undefined && shaft.storey !== undefined && storey !== shaft.storey ? `the ${word} rising from ${shaft.wall} on ${shaft.storey}` : `the ${word} in ${shaft.wall}`;
}
