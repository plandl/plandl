import type { ResolvedClearance, ResolvedOpening } from "./types.js";

// Glass: doors set into windows, and what lets daylight in. A DOOR whose place lies wholly inside a WINDOW on the same
// wall is set into it. It cuts the window: the glass goes on beside the door, and over it where the window is higher
// (TALL=CEILING). The checker, the drawing and the 3D model all read `doors` on the window and `inWindow` on the door.

/** How far apart two places along a wall may be and still be one, mm. */
const SAME = 1;

/** Where `other` stands along `opening`'s line, mm from its start, or undefined when it is in another wall. */
export function spanAlong(opening: Pick<ResolvedOpening, "start" | "end">, other: Pick<ResolvedOpening, "start" | "end">): [number, number] | undefined {
  const length = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
  const along = { x: (opening.end.x - opening.start.x) / length, y: (opening.end.y - opening.start.y) / length };
  const off = (point: { x: number; y: number }): number => Math.abs((point.x - opening.start.x) * along.y - (point.y - opening.start.y) * along.x);
  if (off(other.start) > SAME || off(other.end) > SAME) return undefined;
  const at = (point: { x: number; y: number }): number => (point.x - opening.start.x) * along.x + (point.y - opening.start.y) * along.y;
  const [a, b] = [at(other.start), at(other.end)];
  return [Math.min(a, b), Math.max(a, b)];
}

/** Whether a door can be set into a window: not a garage door, whose panels need the wall's inside face and the ceiling. */
const setsIn = (opening: ResolvedOpening): boolean => opening.type === "DOOR" && !opening.overhead;

/**
 * Sets each door that lies wholly inside a window of one storey into it: `inWindow` on the door (and on its mirrored
 * definition), `doors` on the window, whose clear floor is then kept only in front of the glass left beside the doors.
 * The old French window, whose leaves fill it, takes no door.
 */
export function setDoorsInWindows(openings: readonly ResolvedOpening[]): void {
  for (const window of openings) {
    if (window.type !== "WINDOW" || window.inferred || window.leaves) continue;
    const spans: Array<[number, number]> = [];
    for (const door of openings) {
      if (!setsIn(door) || door.inWindow !== undefined) continue;
      const span = spanAlong(window, door);
      if (!span || span[0] < -SAME || span[1] > window.width + SAME) continue;
      door.inWindow = window.location.line;
      const [from, to] = [Math.max(0, span[0]), Math.min(window.width, span[1])];
      if (!spans.some(([a, b]) => Math.abs(a - from) < SAME && Math.abs(b - to) < SAME)) spans.push([from, to]);
    }
    if (spans.length === 0) continue;
    window.doors = spans.sort((a, b) => a[0] - b[0]);
    window.clearance = window.clearance.flatMap((clearance) => glassSpans(window).map((span) => cutClearance(clearance, span, window.width)));
  }
}

/** The part of a window's clearance in front of one stretch of it. Its area runs along the window, then out and back. */
function cutClearance(clearance: ResolvedClearance, [from, to]: [number, number], width: number): ResolvedClearance {
  const [a, b, c, d] = clearance.area as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
  const between = (p: { x: number; y: number }, q: { x: number; y: number }, t: number): { x: number; y: number } => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  return { ...clearance, area: [between(a, b, from / width), between(a, b, to / width), between(d, c, to / width), between(d, c, from / width)] };
}

/** The stretches of a window beside the doors set into it, mm along it from its start: all of it when it has none. */
export function glassSpans(window: Pick<ResolvedOpening, "width" | "doors">): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  let from = 0;
  for (const [low, high] of window.doors ?? []) {
    if (low > from + SAME) spans.push([from, low]);
    from = Math.max(from, high);
  }
  if (window.width > from + SAME) spans.push([from, window.width]);
  return spans;
}

/** Whether an opening is glass, so it lets daylight through when it is shut: a window, or a DOOR with GLASS=TRUE. */
export function isGlazed(opening: Pick<ResolvedOpening, "type" | "glass">): boolean {
  return opening.type === "WINDOW" || opening.glass === true;
}

/** The least height of glass over a door set into a TALL=CEILING window; under a lower ceiling the door's frame fills it, mm. */
export const MIN_FANLIGHT = 150;
