import { localToPlan } from "./fireplace.js";
import type { LocalPoint } from "./shower.js";
import type { CutEnd, CutEnds, FurnitureEnd, Point, ResolvedClearance, ResolvedFurniture } from "./types.js";

/**
 * Wardrobes and cabinets with a cut end: ANGLED=START|END|BOTH takes the front corner off that end, so the last unit
 * gets shallower toward it and a door's leaf, or people, get past; ROUNDED=START|END|BOTH rounds it, with open shelves
 * in place of a door. The cut runs at 45 degrees from the middle of the end to the front: half the DEPTH each way, less
 * where the piece is not wide enough for that.
 */
const CUT_SHARE = 0.5;
export const CUT_ENDS_SOURCE = "a base end cabinet 24in (about 600mm) deep is cut to 12in at its far end, over the 12in it takes along the wall";
/** A rounded end as short straight pieces: this many to its quarter circle. */
const ARC_STEPS = 8;

/** One end cut, in the piece's own frame. */
export interface CutEndGeometry {
  at: FurnitureEnd;
  shape: CutEnd;
  /** How much the cut takes of the front and of the end, mm. */
  size: number;
  /** Where the cut starts, on the end of the piece, and where it meets the front. */
  from: LocalPoint;
  to: LocalPoint;
  /** The way an angled cut faces, out into the room: a vector 1 long. */
  facing: LocalPoint;
}

export interface CutEndsGeometry {
  /** The floor the piece covers, a convex polygon; a rounded end as short straight pieces. */
  outline: LocalPoint[];
  /** What is left of the straight front, from a0 to a1 along it; nothing (a0 = a1) where the cuts take it all. */
  front: { a0: number; a1: number };
  cuts: CutEndGeometry[];
}

export function cutEndsGeometry(width: number, depth: number, ends: CutEnds = {}): CutEndsGeometry {
  const at = (["START", "END"] as const).filter((end) => ends[end]);
  const size = at.length === 0 ? 0 : Math.min(depth * CUT_SHARE, width / at.length);
  const cuts = at.map((end): CutEndGeometry => {
    const start = end === "START";
    return {
      at: end,
      shape: ends[end]!,
      size,
      from: { a: start ? 0 : width, d: depth - size },
      to: { a: start ? size : width - size, d: depth },
      facing: { a: start ? -Math.SQRT1_2 : Math.SQRT1_2, d: Math.SQRT1_2 }
    };
  });
  /** An end's front corner, from its end to the front: the corner itself, the cut across it, or the curve round it. */
  const corner = (end: FurnitureEnd): LocalPoint[] => {
    const cut = cuts.find((one) => one.at === end);
    if (!cut) return [{ a: end === "START" ? 0 : width, d: depth }];
    if (cut.shape === "ANGLED") return [cut.from, cut.to];
    return Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
      const angle = Math.PI / 2 * step / ARC_STEPS;
      return { a: cut.to.a + (cut.from.a - cut.to.a) * Math.cos(angle), d: cut.from.d + size * Math.sin(angle) };
    });
  };
  const points = [{ a: 0, d: 0 }, { a: width, d: 0 }, ...corner("END"), ...corner("START").reverse()];
  return {
    // Cuts that take the whole front meet in one point.
    outline: points.filter((point, index) => index === 0 || Math.hypot(point.a - points[index - 1]!.a, point.d - points[index - 1]!.d) > 1e-6),
    front: { a0: ends.START ? size : 0, a1: ends.END ? width - size : width },
    cuts
  };
}

/** The floor a wardrobe or cabinet covers with these ends cut, on the plan. */
export function cutEndsOutline(item: Pick<ResolvedFurniture, "footprint" | "width" | "depth">, ends: CutEnds): Point[] {
  return cutEndsGeometry(item.width, item.depth, ends).outline.map(localToPlan(item));
}

/**
 * The floor in front of the door on each angled end, `reach` deep and as wide as the cut, square to it. Where a wall
 * stands nearer that end than this runs out past it (`room`, the free wall beside each end) one stands at the front
 * instead, whose clearance is there already. A rounded end has open shelves and needs none.
 */
export function cutEndsClearance(item: Pick<ResolvedFurniture, "footprint" | "width" | "depth">, ends: CutEnds, reach: number, room: { start: number; end: number }): ResolvedClearance[] {
  if (reach <= 0) return [];
  const toPlan = localToPlan(item);
  return cutEndsGeometry(item.width, item.depth, ends).cuts
    .filter(({ at, shape, facing }) => shape === "ANGLED" && (at === "START" ? room.start : room.end) >= reach * Math.abs(facing.a) - 1)
    .map(({ at, from, to, facing }) => ({
      where: `FRONT_${at}` as const,
      depth: reach,
      area: [from, to, { a: to.a + facing.a * reach, d: to.d + facing.d * reach }, { a: from.a + facing.a * reach, d: from.d + facing.d * reach }].map(toPlan)
    }));
}
