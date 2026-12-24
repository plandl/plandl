import type { HalfCorner, Point, ResolvedOpening, ResolvedRoom, ResolvedWall, WallSide } from "./types.js";

// HALF rooms: a ROOM with HALF keeps one triangle of its X/Y rectangle, the one with the right angle at the corner
// HALF names. A diagonal wall runs between the two other corners. Its legs are two sides of the rectangle, so every
// wall but the diagonal still lies on a grid line.

const EPSILON = 1e-6;

/** The two sides of its rectangle a half room keeps: the TOP or BOTTOM one, then the LEFT or RIGHT one. */
export function halfLegs(half: HalfCorner): [WallSide, WallSide] {
  const [vertical, horizontal] = half.split("_") as [WallSide, WallSide];
  return [vertical, horizontal];
}

/** The half across the diagonal: BOTTOM_LEFT and TOP_RIGHT share one diagonal, BOTTOM_RIGHT and TOP_LEFT the other. */
export function otherHalf(half: HalfCorner): HalfCorner {
  const [vertical, horizontal] = halfLegs(half);
  return `${vertical === "TOP" ? "BOTTOM" : "TOP"}_${horizontal === "LEFT" ? "RIGHT" : "LEFT"}` as HalfCorner;
}

type Bounds = ResolvedRoom["bounds"];

/** The diagonal on the grid lines, from its low-X end: OFFSET along a DIAGONAL counts from there. */
export function diagonalEnds(bounds: Bounds, half: HalfCorner): [Point, Point] {
  // BOTTOM_LEFT and TOP_RIGHT are cut by the diagonal falling from the top-left corner, the others by the rising one.
  return half === "BOTTOM_LEFT" || half === "TOP_RIGHT"
    ? [{ x: bounds.minX, y: bounds.maxY }, { x: bounds.maxX, y: bounds.minY }]
    : [{ x: bounds.minX, y: bounds.minY }, { x: bounds.maxX, y: bounds.maxY }];
}

/** The triangle on the grid lines: its right-angle corner, then the diagonal's ends. */
export function halfTriangle(bounds: Bounds, half: HalfCorner): Point[] {
  const [vertical, horizontal] = halfLegs(half);
  const corner = { x: horizontal === "LEFT" ? bounds.minX : bounds.maxX, y: vertical === "BOTTOM" ? bounds.minY : bounds.maxY };
  return [corner, ...diagonalEnds(bounds, half)];
}

/** A space's outline on the grid lines: its rectangle, or a half room's triangle. */
export function spaceOutline(room: ResolvedRoom): Point[] {
  if (room.half) return halfTriangle(room.bounds, room.half);
  const { minX, maxX, minY, maxY } = room.bounds;
  return [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
}

/**
 * Whether a point lies in a space: in its rectangle, for a half room on its side of the diagonal, and for a stair not
 * on the floor a room takes under it.
 */
export function spaceContains(room: ResolvedRoom, point: Point): boolean {
  const { minX, maxX, minY, maxY } = room.bounds;
  const inBox = point.x > minX - EPSILON && point.x < maxX + EPSILON && point.y > minY - EPSILON && point.y < maxY + EPSILON;
  if (inBox && (room.under ?? room.given)?.some(({ bounds }) => point.x > bounds.minX + EPSILON && point.x < bounds.maxX - EPSILON && point.y > bounds.minY + EPSILON && point.y < bounds.maxY - EPSILON)) return false;
  if (!inBox || !room.half) return inBox;
  const [corner, a, b] = halfTriangle(room.bounds, room.half) as [Point, Point, Point];
  const side = (p: Point): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  // On the corner's side of the diagonal, scaled so EPSILON is a distance.
  return side(point) * Math.sign(side(corner)) > -EPSILON * Math.hypot(b.x - a.x, b.y - a.y);
}

/** Whether a wall runs neither along X nor along Y: the diagonal of a half room. */
export function isDiagonal(wall: Pick<ResolvedWall, "start" | "end">): boolean {
  return Math.abs(wall.start.x - wall.end.x) > EPSILON && Math.abs(wall.start.y - wall.end.y) > EPSILON;
}

/** Unit vector from an opening's wall into the room it is written on. */
export function openingInward(opening: Pick<ResolvedOpening, "side" | "normal">): Point {
  if (opening.normal) return opening.normal;
  if (opening.side === "BOTTOM") return { x: 0, y: 1 };
  if (opening.side === "TOP") return { x: 0, y: -1 };
  if (opening.side === "LEFT") return { x: 1, y: 0 };
  return { x: -1, y: 0 };
}

/**
 * Whether the left hand of someone in the room facing the wall points to the opening's end (its high-OFFSET end):
 * true on BOTTOM and RIGHT walls, and on a DIAGONAL when its far end is on that hand.
 */
export function leftAtEnd(opening: Pick<ResolvedOpening, "side" | "normal" | "start" | "end">): boolean {
  if (opening.side !== "DIAGONAL") return opening.side === "BOTTOM" || opening.side === "RIGHT";
  const inward = openingInward(opening);
  return inward.y * (opening.end.x - opening.start.x) - inward.x * (opening.end.y - opening.start.y) > 0;
}
