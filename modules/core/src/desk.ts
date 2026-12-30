import { DESK_ACCESS_WIDTH } from "./defaults.js";
import { localToPlan } from "./fireplace.js";
import type { LocalPoint } from "./shower.js";
import type { Desktop, Point, ResolvedFurniture } from "./types.js";

/**
 * Desks that are more than a rectangle.
 * - CORNER=START|END with RETURN is an L, as a corner sofa is: WIDTH x DEPTH on its wall, and at that end a second top
 *   that reaches RETURN from the wall, along the next wall or out into the room. One sits at the long top, beside it.
 * - CORNER alone fills the room's corner, as a corner cabinet does: WIDTH along its wall and DEPTH, the same unless
 *   written, along the other. One sits facing the corner, at an edge cut across the inner corner.
 * - SHAPE=CURVED hollows the edge one sits at toward the chair: a dip in the front of a straight desk, a sweep in place
 *   of a corner desk's cut, a rounded inner corner in an L.
 */
export const DESK_SOURCE = "a second top 900-1500mm long and 400-700mm deep (guides of Autonomous and Office Furniture 2go)";

/** An L's second top: how deep it is, or the desk's DEPTH if that is less, mm. */
export const DESK_RETURN_DEPTH = 500;
/** The least an L leaves of its long top beside the second one, to sit at, mm. */
export const DESK_SEAT_MIN = 600;
/** A corner desk: the least it takes along each wall, and the most its ends are deep and its cut takes of each side, mm. */
export const CORNER_DESK = Object.freeze({ min: 800, end: 600, cut: 600 });
/** SHAPE=CURVED: how deep the dip in a straight front is and how wide, the most and as a share of the desk; an L's rounding, mm. */
const CURVE = Object.freeze({ dip: 80, dipShare: 0.2, width: 900, widthShare: 0.6, rounding: 300 });
/** A curve as short straight pieces: this many to a quarter of a circle or a dip. */
const ARC_STEPS = 8;
/** The chair drawn at a desk: how wide it is and how far it reaches from the edge it stands at, tucked under a little, mm. */
export const CHAIR = Object.freeze({ size: 450, reach: 350 });

/** A desk in its own frame, its corner or second top at a = 0. */
export interface DeskGeometry {
  /** The real piece has its corner at END, so a becomes WIDTH - a. */
  mirrored: boolean;
  /** The whole desktop, its curves as short straight pieces. It is not convex where the edge one sits at turns in. */
  outline: LocalPoint[];
  /** The desktop as convex pieces. */
  parts: LocalPoint[][];
  /** The edge one sits at, straight from end to end; a curve lies behind it. */
  front: [LocalPoint, LocalPoint];
  /** The chair: the middle of the edge it stands at, on the curve, and the way out from there, 1 long. */
  chair: { at: LocalPoint; out: LocalPoint };
  /** An L: how deep its second top is. */
  returnDepth?: number;
  /** The floor kept free in front of the edge one sits at, `reach` deep and as wide as it. */
  clearance: (reach: number) => LocalPoint[];
}

const box = (a0: number, d0: number, a1: number, d1: number): LocalPoint[] => [{ a: a0, d: d0 }, { a: a1, d: d0 }, { a: a1, d: d1 }, { a: a0, d: d1 }];
/** The triangles from one point to each piece of a line of others. */
const fan = (from: LocalPoint, points: readonly LocalPoint[]): LocalPoint[][] => points.slice(1).map((point, index) => [from, points[index]!, point]);
/** A quarter circle that rounds an inner corner at (a, d), from its end along the wall to its end into the room. */
const rounded = (a: number, d: number, radius: number): LocalPoint[] => Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
  const angle = Math.PI / 2 * step / ARC_STEPS;
  return { a: a + radius * (1 - Math.sin(angle)), d: d + radius * (1 - Math.cos(angle)) };
});

export function deskGeometry(width: number, depth: number, { at, reach, curved }: Desktop = {}): DeskGeometry {
  const mirrored = at === "END";
  const strip = ([p, q]: [LocalPoint, LocalPoint], out: LocalPoint) => (deep: number): LocalPoint[] =>
    [p, q, { a: q.a + out.a * deep, d: q.d + out.d * deep }, { a: p.a + out.a * deep, d: p.d + out.d * deep }];
  const ahead = { a: 0, d: 1 };
  if (at && reach !== undefined) {
    const returnDepth = Math.min(DESK_RETURN_DEPTH, depth);
    const radius = Math.min(CURVE.rounding, (width - returnDepth) / 2, reach - depth);
    const inner = curved ? rounded(returnDepth, depth, radius) : [{ a: returnDepth, d: depth }];
    const front: [LocalPoint, LocalPoint] = [{ a: returnDepth, d: depth }, { a: width, d: depth }];
    return {
      mirrored,
      outline: distinct([{ a: 0, d: 0 }, { a: width, d: 0 }, { a: width, d: depth }, ...inner, { a: returnDepth, d: reach }, { a: 0, d: reach }]),
      parts: [box(0, 0, width, depth), box(0, depth, returnDepth, reach), ...fan({ a: returnDepth, d: depth }, inner)],
      front,
      chair: { at: { a: (returnDepth + width) / 2, d: depth }, out: ahead },
      returnDepth,
      clearance: strip(front, ahead)
    };
  }
  if (at) {
    const short = Math.min(width, depth);
    const end = Math.min(CORNER_DESK.end, short / 2);
    const cut = Math.min(CORNER_DESK.cut, short - end);
    const front: [LocalPoint, LocalPoint] = [{ a: end + cut, d: end }, { a: end, d: end + cut }];
    const edge = curved ? rounded(end, end, cut) : front;
    const points = distinct([{ a: width, d: 0 }, { a: width, d: end }, ...edge, { a: end, d: depth }, { a: 0, d: depth }]);
    const middle = end + cut * (curved ? 1 - Math.SQRT1_2 : 0.5);
    const out = { a: Math.SQRT1_2, d: Math.SQRT1_2 };
    return {
      mirrored,
      outline: [{ a: 0, d: 0 }, ...points],
      parts: fan({ a: 0, d: 0 }, points),
      front,
      chair: { at: { a: middle, d: middle }, out },
      clearance: strip(front, out)
    };
  }
  const dip = curved ? Math.min(CURVE.dip, depth * CURVE.dipShare) : 0;
  const half = Math.min(CURVE.width, width * CURVE.widthShare) / 2;
  // An arc through the dip's two ends and its deepest point, from the END side to the START side.
  const radius = curved ? (half * half + dip * dip) / (2 * dip) : 0;
  const sweep = curved ? Math.asin(half / radius) : 0;
  const hollow = curved ? Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
    const angle = sweep * (1 - 2 * step / ARC_STEPS);
    return { a: width / 2 + radius * Math.sin(angle), d: depth - dip + radius * (1 - Math.cos(angle)) };
  }) : [];
  const edge = [{ a: width, d: depth }, ...hollow, { a: 0, d: depth }];
  const front: [LocalPoint, LocalPoint] = [{ a: 0, d: depth }, { a: width, d: depth }];
  return {
    mirrored,
    outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, ...edge],
    parts: edge.slice(1).map((q, index) => [{ a: q.a, d: 0 }, { a: edge[index]!.a, d: 0 }, edge[index]!, q]),
    front,
    chair: { at: { a: width / 2, d: depth - dip }, out: ahead },
    clearance: strip(front, ahead)
  };
}

/** Points in order without those that repeat the one before. */
function distinct(points: readonly LocalPoint[]): LocalPoint[] {
  return points.filter((point, index) => index === 0 || Math.hypot(point.a - points[index - 1]!.a, point.d - points[index - 1]!.d) > 1e-6);
}

/** What stands on the floor of a piece itself, as convex parts: not its chairs, nor what its line adds beside it (attachedParts). */
export function bodyParts(item: Pick<ResolvedFurniture, "footprint" | "outline" | "width" | "depth" | "desktop">): Point[][] {
  if (!item.desktop) return [item.outline ?? item.footprint];
  const { parts, mirrored } = deskGeometry(item.width, item.depth, item.desktop);
  const toPlan = localToPlan(item, mirrored);
  return parts.map((part) => part.map(toPlan));
}

/** The floor the chair at a desk takes, out from the edge it stands at. */
export function deskChair(item: ResolvedFurniture): Point[] {
  const { chair: { at, out }, mirrored } = deskGeometry(item.width, item.depth, item.desktop);
  const half = CHAIR.size / 2;
  const point = (side: number, reach: number): LocalPoint => ({ a: at.a + out.d * side * half + out.a * reach, d: at.d - out.a * side * half + out.d * reach });
  return [point(-1, 0), point(1, 0), point(1, CHAIR.reach), point(-1, CHAIR.reach)].map(localToPlan(item, mirrored));
}

/** How much of the edge one sits at must be free to get to the chair, mm: all of it where it is short. */
export function deskAccess(item: ResolvedFurniture): number {
  const [p, q] = deskGeometry(item.width, item.depth, item.desktop).front;
  return Math.min(DESK_ACCESS_WIDTH, Math.hypot(q.a - p.a, q.d - p.d));
}

/**
 * The two ways out from a corner desk besides the one straight across the corner: along either wall, as wide as the cut
 * takes of that side and as deep from the chair as the clearance is. Each starts with its near edge.
 */
export function cornerDeskWays(item: ResolvedFurniture, reach: number): { area: Point[]; wide: number }[] {
  if (!item.desktop?.at || item.desktop.reach !== undefined) return [];
  const { front: [p, q], mirrored } = deskGeometry(item.width, item.depth, item.desktop);
  const toPlan = localToPlan(item, mirrored);
  const far = (p.a + q.a) / 2 + reach;
  const ways = [[q, { a: p.a, d: q.d }, { a: p.a, d: far }, { a: q.a, d: far }], [p, { a: p.a, d: q.d }, { a: far, d: q.d }, { a: far, d: p.d }]];
  return ways.map((area) => ({ area: area.map(toPlan), wide: p.a - q.a }));
}
