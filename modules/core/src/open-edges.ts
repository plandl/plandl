import { openingInward, spaceContains } from "./half.js";
import { stairEdgeBreaks, stairLevelAt, stairReaches } from "./stairs.js";
import { allSpaces } from "./storeys.js";
import type { Point, ResolvedOpening, ResolvedPlan, ResolvedRoom } from "./types.js";

// Doorless openings beside a stair or a void. There is no room to close off there, so the opening goes up to the
// ceiling, and above a drop a railing stands across it: the plan says only that the wall is open.

/** How thick the railing in an opening is, in the middle of its wall, mm. */
export const RAILING_THICKNESS = 40;
/** The way off a stair is never closed by a railing to less than this, mm. */
const WAY_OFF = 600;
/** A shorter end of a railing is left out, mm. */
const SHORTEST_RAILING = 100;
/** How far to each side of the opening's grid line the space is looked up, mm. */
const BESIDE = 1;

type Spaces = Pick<ResolvedPlan, "rooms" | "terraces" | "stairs" | "voids">;

function besides(plan: Spaces, opening: ResolvedOpening): { spaces: ResolvedRoom[]; width: number; at: (along: number) => Point; sides: (along: number) => Array<ResolvedRoom | undefined> } {
  const spaces = allSpaces(plan as ResolvedPlan).filter((space) => space.storey === opening.storey);
  const inward = openingInward(opening);
  const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const at = (along: number): Point => ({
    x: opening.start.x + (opening.end.x - opening.start.x) * along / width,
    y: opening.start.y + (opening.end.y - opening.start.y) * along / width
  });
  const sides = (along: number): Array<ResolvedRoom | undefined> => [BESIDE, -BESIDE].map((out) => {
    const point = at(along);
    return spaces.find((space) => spaceContains(space, { x: point.x + inward.x * out, y: point.y + inward.y * out }));
  });
  return { spaces, width, at, sides };
}

/** Where along the opening (mm from its start) the spaces beside it, or a flight of a stair there, begin and end. */
function stretches(opening: ResolvedOpening, spaces: ResolvedRoom[], width: number): Array<[number, number]> {
  const alongX = (opening.end.x - opening.start.x) / width;
  const alongY = (opening.end.y - opening.start.y) / width;
  const points = spaces.flatMap((space) => [
    { x: space.bounds.minX, y: space.bounds.minY },
    { x: space.bounds.maxX, y: space.bounds.maxY },
    ...(space.stair ? stairEdgeBreaks(space) : [])
  ]);
  const cuts = [0, width, ...points.map((point) => (point.x - opening.start.x) * alongX + (point.y - opening.start.y) * alongY).filter((along) => along > 0 && along < width)].sort((a, b) => a - b);
  return cuts.slice(1).map((to, k): [number, number] => [cuts[k]!, to]).filter(([from, to]) => to - from > 1e-6);
}

/** Whether a doorless OPENING goes up to the ceiling: it opens onto a stair or a void, from indoors. */
export function opensToCeiling(plan: Spaces, opening: ResolvedOpening): boolean {
  if (opening.type !== "OPENING") return false;
  const { spaces, width, sides } = besides(plan, opening);
  return stretches(opening, spaces, width).some(([from, to]) => {
    const beside = sides((from + to) / 2);
    return beside.every((space) => space !== undefined && space.type !== "TERRACE") && beside.some((space) => space!.type === "STAIR" || space!.type === "VOID");
  });
}

/**
 * The stretches of a doorless OPENING with a railing across them, mm along it from its start: where there is floor on
 * one side and a drop on the other, a void or the stairwell of a stair from below. The head of that stair, where you
 * step off it, and the floor inside an L or C stay open.
 */
export function openingRailings(plan: Spaces, opening: ResolvedOpening): Array<[number, number]> {
  if (opening.type !== "OPENING") return [];
  const { spaces, width, at, sides } = besides(plan, opening);
  const well = (space: ResolvedRoom | undefined): space is ResolvedRoom => space?.stair?.part === "TOP";
  const drops = (space: ResolvedRoom, along: number): boolean => space.type === "VOID" || well(space) && !stairLevelAt(space, at(along));
  const railings: Array<[number, number]> = [];
  for (const [from, to] of stretches(opening, spaces, width)) {
    const middle = (from + to) / 2;
    const [one, other] = sides(middle);
    if (!one || !other || drops(one, middle) === drops(other, middle)) continue;
    const last = railings.at(-1);
    if (last && from - last[1] < 1e-6) last[1] = to;
    else railings.push([from, to]);
  }
  // The way off a stair stays wide enough to walk through, also in the side of a flight, beside its last tread.
  if (sides(width / 2).some((space) => well(space) && stairReaches(space, at(width / 2), "HEAD"))) {
    const wanted = Math.min(width, WAY_OFF) - (width - railings.reduce((sum, [from, to]) => sum + to - from, 0));
    const railing = railings[0];
    if (railing && wanted > 0) {
      if (railing[0] > 0) railing[0] += wanted;
      else railing[1] -= wanted;
    }
  }
  return railings.filter(([from, to]) => to - from >= SHORTEST_RAILING);
}

/** Whether a railing closes the whole width of an opening, so nobody walks through it. */
export function railedAcross(plan: Spaces, opening: ResolvedOpening): boolean {
  const [railing] = openingRailings(plan, opening);
  return railing !== undefined && railing[0] < 1 && railing[1] > Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) - 1;
}

/** The railings across an opening as they stand on the floor, in the middle of its wall. */
export function railingOutlines(plan: Spaces, opening: ResolvedOpening): Point[][] {
  const inward = openingInward(opening);
  const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const along = { x: (opening.end.x - opening.start.x) / width, y: (opening.end.y - opening.start.y) / width };
  const middle = (opening.faces.inside - opening.faces.outside) / 2;
  const point = (a: number, d: number): Point => ({ x: opening.start.x + along.x * a + inward.x * d, y: opening.start.y + along.y * a + inward.y * d });
  const [near, far] = [middle - RAILING_THICKNESS / 2, middle + RAILING_THICKNESS / 2];
  return openingRailings(plan, opening).map(([from, to]) => [point(from, near), point(to, near), point(to, far), point(from, far)]);
}
