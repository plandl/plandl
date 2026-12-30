import { FURNITURE_DEPTHS } from "./defaults.js";
import type { LocalPoint } from "./shower.js";
import type { FurnitureEnd, ResolvedFurniture, WallSide } from "./types.js";

/**
 * Corner units: CABINET or SINK CORNER=START|END is a base unit of its own in the corner at that end of its wall, between
 * the units on the corner's two walls. WIDTH runs along its wall and DEPTH along the other, both from the corner, DEPTH
 * being WIDTH unless written. Its two ends are as deep as the units beside it, so the worktop runs on round the corner,
 * and between them its front is cut across. A sink's bowl is turned to that front, with the tap in the corner behind.
 */
export const CORNER_UNIT_SOURCE = "a diagonal corner cabinet or sink base takes 36in (about 900mm) along each wall, or 39 or 42in, its ends 24in (about 600mm) deep";

/** How deep the ends of a corner unit are, where the worktop of the units beside it meets its own, mm. */
export const CORNER_UNIT_END = FURNITURE_DEPTHS.CABINET;
/** The least a corner unit takes along each wall: under it no bowl fits behind a front that narrow, and no door across it, mm. */
export const CORNER_UNIT_MIN = 750;
/** A sink's bowl: how far behind the front it starts, its largest size, its least distance from the walls and the ends, and the tap behind it, mm. */
const BOWL = Object.freeze({ front: 110, width: 480, depth: 380, edge: 50, tap: 60 });

/** A corner unit in its own frame, its corner at a = 0. */
export interface CornerUnitGeometry {
  /** The real piece has its corner at END, so a becomes WIDTH - a. */
  mirrored: boolean;
  /** The corner, the end on its wall, the front across the corner, and the end on the other wall. */
  outline: LocalPoint[];
  /** The front: from its end at a = WIDTH to its end at d = DEPTH. */
  front: [LocalPoint, LocalPoint];
  /** The way the front faces, into the room: a vector 1 long. */
  facing: LocalPoint;
  /** A sink's bowl, a rectangle square to the front: its two corners at the front, then the two behind them. */
  bowl: [LocalPoint, LocalPoint, LocalPoint, LocalPoint];
  /** The foot of the tap, behind the middle of the bowl. */
  tap: LocalPoint;
  /** The floor kept free in front of the front, `reach` deep and as wide as the front. */
  clearance: (reach: number) => LocalPoint[];
}

export function cornerUnit(width: number, depth: number, at: FurnitureEnd): CornerUnitGeometry {
  const p = { a: width, d: CORNER_UNIT_END };
  const q = { a: CORNER_UNIT_END, d: depth };
  const length = Math.hypot(p.a - q.a, q.d - p.d);
  const along = { a: (q.a - p.a) / length, d: (q.d - p.d) / length };
  const facing = { a: along.d, d: -along.a };
  const middle = { a: (p.a + q.a) / 2, d: (p.d + q.d) / 2 };
  /** The point `s` along the front from its middle and `back` behind it. */
  const point = (s: number, back: number): LocalPoint => ({ a: middle.a + along.a * s - facing.a * back, d: middle.d + along.d * s - facing.d * back });
  const bowlOf = (wide: number): CornerUnitGeometry["bowl"] => {
    const back = BOWL.front + Math.min(BOWL.depth, wide);
    return [point(-wide / 2, BOWL.front), point(wide / 2, BOWL.front), point(wide / 2, back), point(-wide / 2, back)];
  };
  // As wide as fits between the walls and the ends, in steps of 10mm.
  let wide = BOWL.width;
  while (wide > 100 && bowlOf(wide).some(({ a, d }) => a < BOWL.edge || d < BOWL.edge || a > width - BOWL.edge || d > depth - BOWL.edge)) wide -= 10;
  return {
    mirrored: at === "END",
    outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, p, q, { a: 0, d: depth }],
    front: [p, q],
    facing,
    bowl: bowlOf(wide),
    tap: point(0, BOWL.front + Math.min(BOWL.depth, wide) + BOWL.tap),
    clearance: (reach) => [p, q, { a: q.a + facing.a * reach, d: q.d + facing.d * reach }, { a: p.a + facing.a * reach, d: p.d + facing.d * reach }]
  };
}

/** The other wall of the corner a corner unit, a corner basin or a corner desk stands in, and the end of that wall it is at; undefined for any other piece. */
export function cornerUnitWall(item: Pick<ResolvedFurniture, "type" | "side" | "corner" | "unitCorner" | "desktop">): { side: WallSide; end: FurnitureEnd } | undefined {
  const at = item.unitCorner ?? (item.type === "SINK" ? item.corner?.at : item.desktop?.reach === undefined ? item.desktop?.at : undefined);
  if (!at) return undefined;
  const start = at === "START";
  const horizontal = item.side === "TOP" || item.side === "BOTTOM";
  const side: WallSide = horizontal ? (start ? "LEFT" : "RIGHT") : start ? "BOTTOM" : "TOP";
  return { side, end: item.side === "BOTTOM" || item.side === "LEFT" ? "START" : "END" };
}
