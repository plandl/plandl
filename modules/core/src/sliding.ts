import { clipConvex, signedArea } from "./polygons.js";
import { SLIDING_DOOR_REACH, DOOR_LEAF_THICKNESS } from "./defaults.js";
import { openingInward } from "./half.js";
import { wallPoints } from "./resolve.js";
import type { DoorSlide, Point, ResolvedOpening, ResolvedPlan } from "./types.js";

// SLIDING and POCKET doors: where each leaf hangs, shut and open, and how much wall it has beside its opening to run
// along. The checker, the plan and the 3D model all use these.

/** One leaf of a SLIDING or POCKET door, in its wall's own coordinates. */
export interface SlidingLeaf {
  /** The end of its wall it slides toward to open. */
  to: "START" | "END";
  /** Where it stands when shut, mm along the wall from the opening's start: it covers the opening, or a pair half each. */
  closed: [number, number];
  /** Where it stands when open, clear of the opening. */
  open: [number, number];
  /** How far from the wall's line its two faces stand, mm: positive toward the named room. */
  across: [number, number];
}

/** The leaves of a SLIDING or POCKET door: one as wide as the opening, or with LEAVES=2 a pair half as wide each. */
export function slidingLeaves(opening: ResolvedOpening): SlidingLeaf[] {
  const slide = opening.slide;
  if (!slide) return [];
  const { inside, outside } = opening.faces;
  const middle = (inside - outside) / 2;
  const across: [number, number] = slide.type === "POCKET" ? [middle - DOOR_LEAF_THICKNESS / 2, middle + DOOR_LEAF_THICKNESS / 2]
    : slide.face === "OUTWARD" ? [-outside - SLIDING_DOOR_REACH, -outside - SLIDING_DOOR_REACH + DOOR_LEAF_THICKNESS]
      : [inside + SLIDING_DOOR_REACH - DOOR_LEAF_THICKNESS, inside + SLIDING_DOOR_REACH];
  const ends: Array<"START" | "END"> = slide.to === "BOTH" ? ["START", "END"] : [slide.to];
  const width = opening.width / ends.length;
  return ends.map((to) => {
    const closed: [number, number] = to === "START" ? [0, width] : [opening.width - width, opening.width];
    return { to, closed, open: to === "START" ? [-width, 0] : [opening.width, opening.width + width], across };
  });
}

/** The free wall beside an opening, as far as a leaf can slide. */
export interface SlideRoom {
  /** How much there is, mm from the opening's edge. */
  free: number;
  /** What ends it: the end of the wall, a wall that meets it (or steps out from it), or another opening in it. */
  stop: "END" | "WALL" | ResolvedOpening;
}

/** How deep a strip beside a pocket's wall is looked at for a wall that meets it, mm. */
const JOIN_DEPTH = 10;

/**
 * The free wall beside an opening toward one end of its wall. A SLIDING leaf needs the wall's face on its own side
 * clear; a POCKET is cut into the wall, so a wall that meets it on either side ends it. `plan` is one storey.
 */
export function slideRoom(plan: Pick<ResolvedPlan, "walls" | "openings">, opening: ResolvedOpening, slide: Pick<DoorSlide, "type" | "face">, end: "START" | "END"): SlideRoom {
  const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
  const sign = end === "START" ? -1 : 1;
  const along = { x: sign * (opening.end.x - opening.start.x) / span, y: sign * (opening.end.y - opening.start.y) / span };
  const origin = end === "START" ? opening.start : opening.end;
  const inward = openingInward(opening);
  const a = (point: Point): number => (point.x - origin.x) * along.x + (point.y - origin.y) * along.y;
  const d = (point: Point): number => (point.x - origin.x) * inward.x + (point.y - origin.y) * inward.y;
  const inLine = (item: { start: Point; end: Point }): boolean => Math.abs(d(item.start)) < 1 && Math.abs(d(item.end)) < 1;
  const walls = plan.walls.filter((wall) => wall.thickness > 0);
  // Walls are split at grid lines: follow the line from piece to piece as far as it goes.
  const pieces = walls.filter(inLine).map((wall) => [a(wall.start), a(wall.end)].sort((x, y) => x - y) as [number, number]).sort((x, y) => x[0] - y[0]);
  let free = 0;
  for (const [low, high] of pieces) if (low <= free + 1) free = Math.max(free, high);
  let stop: SlideRoom["stop"] = "END";
  const at = (x: number, y: number): Point => ({ x: origin.x + along.x * x + inward.x * y, y: origin.y + along.y * x + inward.y * y });
  const { inside, outside } = opening.faces;
  const strips: Array<[number, number]> = slide.type === "POCKET" ? [[inside + 1, inside + JOIN_DEPTH], [-outside - JOIN_DEPTH, -outside - 1]]
    : slide.face === "OUTWARD" ? [[-outside - SLIDING_DOOR_REACH, -outside - 1]] : [[inside + 1, inside + SLIDING_DOOR_REACH]];
  for (const [near, far] of strips) {
    const reach = free;
    if (reach <= 0) break;
    const strip = [at(0, near), at(reach, near), at(reach, far), at(0, far)];
    for (const wall of walls) {
      const overlap = clipConvex(strip, wallPoints(wall));
      if (overlap.length < 3 || Math.abs(signedArea(overlap)) <= 1) continue;
      const from = Math.max(0, Math.min(...overlap.map(a)));
      if (from < free - 1e-6) [free, stop] = [from, "WALL"];
    }
  }
  for (const other of plan.openings) {
    if (!inLine(other)) continue;
    const [low, high] = [a(other.start), a(other.end)].sort((x, y) => x - y) as [number, number];
    if (low < -1 || high < 1 || low >= free) continue;
    [free, stop] = [Math.max(0, low), other];
  }
  return { free, stop };
}
