import type { ResolvedPlan, ResolvedRoom, SourceLocation } from "@plandl/core/internal";
import type { PlanPoint } from "./drawing-point.js";

// What a press on the 2D drawing is on, and where that is in the plan's JSON: plain arithmetic, tested without a
// browser. The playground selects the object of what was pressed in its editor. The drawing's point comes from
// PlanStage.pointAt (drawing-point.ts); the resolved element's own location is the compiler's line it was read as, and
// the document's JSON map gives that line's JSON Pointer and where it starts.

/** How near a door, window or opening a press must be, mm from its line in the wall. */
const OPENING_REACH = 250;

/** What a press picked: the compiler's line of the element, and what it is. */
export interface PickedElement {
  location: SourceLocation;
  kind: "opening" | "furniture" | "space";
}

function inside(point: PlanPoint, ring: readonly PlanPoint[]): boolean {
  let within = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const a = ring[index]!;
    const b = ring[previous]!;
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

function area(ring: readonly PlanPoint[]): number {
  let sum = 0;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) sum += ring[previous]!.x * ring[index]!.y - ring[index]!.x * ring[previous]!.y;
  return Math.abs(sum) / 2;
}

function distanceToSegment(point: PlanPoint, start: PlanPoint, end: PlanPoint): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length));
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

/**
 * The element drawn at a plan point on a storey (undefined: a plan without storeys): a door, window or opening near
 * it, else the smallest piece of furniture under it, else the smallest room, terrace, stair or void it is in. A plot
 * spec's buildings come from other plans, so on a plot spec nothing is picked.
 */
export function elementAt(plan: ResolvedPlan, point: PlanPoint, storey?: string): PickedElement | undefined {
  if (plan.plot) return undefined;
  const here = (item: { storey?: string }): boolean => storey === undefined || item.storey === undefined || item.storey === storey;
  const opening = plan.openings
    .filter(here)
    .map((candidate) => ({ candidate, distance: distanceToSegment(point, candidate.start, candidate.end) }))
    .filter(({ candidate, distance }) => distance <= Math.max(OPENING_REACH, candidate.wallThickness / 2))
    .sort((a, b) => a.distance - b.distance)[0];
  if (opening) return { location: opening.candidate.location, kind: "opening" };
  const piece = plan.furniture
    .filter((candidate) => here(candidate) && candidate.footprint.length > 2 && inside(point, candidate.footprint))
    .sort((a, b) => area(a.footprint) - area(b.footprint))[0];
  if (piece) return { location: piece.location, kind: "furniture" };
  // Over the floor a room takes under a stair, the room.
  const taken = ({ under }: Pick<ResolvedRoom, "under">): boolean => under?.some(({ bounds }) => point.x >= bounds.minX && point.x <= bounds.maxX && point.y >= bounds.minY && point.y <= bounds.maxY) ?? false;
  const space = [...plan.rooms, ...plan.terraces, ...plan.stairs.filter((stair) => !taken(stair)), ...plan.voids]
    .filter(({ bounds }) => point.x >= bounds.minX && point.x <= bounds.maxX && point.y >= bounds.minY && point.y <= bounds.maxY)
    .filter(here)
    .sort((a, b) => (a.bounds.maxX - a.bounds.minX) * (a.bounds.maxY - a.bounds.minY) - (b.bounds.maxX - b.bounds.minX) * (b.bounds.maxY - b.bounds.minY))[0];
  return space ? { location: space.location, kind: "space" } : undefined;
}

/**
 * Where a JSON value is in its text: from the start of its member's key (or of the value itself, for an array's item
 * or the whole) to the end of the value, as offsets [start, end). `line` and `column` count from 1, as readJson's
 * positions do. Undefined when the text there is not what the position says.
 */
export function jsonValueRange(text: string, line: number, column: number): [number, number] | undefined {
  let start = 0;
  for (let at = 1; at < line; at += 1) {
    const next = text.indexOf("\n", start);
    if (next < 0) return undefined;
    start = next + 1;
  }
  start += column - 1;
  let index = start;
  const space = (): void => {
    while (index < text.length && /\s/.test(text[index]!)) index += 1;
  };
  const string = (): boolean => {
    if (text[index] !== '"') return false;
    for (index += 1; index < text.length && text[index] !== '"' && text[index] !== "\n"; index += text[index] === "\\" ? 2 : 1);
    if (text[index] !== '"') return false;
    index += 1;
    return true;
  };
  // A member: its key and colon first.
  if (text[index] === '"') {
    const key = index;
    string();
    space();
    if (text[index] === ":") {
      index += 1;
      space();
    } else index = key;
  }
  const open = text[index];
  if (open === '"') return string() ? [start, index] : undefined;
  if (open === "{" || open === "[") {
    let depth = 0;
    while (index < text.length) {
      const char = text[index]!;
      if (char === '"') {
        if (!string()) return undefined;
        continue;
      }
      if (char === "{" || char === "[") depth += 1;
      else if (char === "}" || char === "]") {
        depth -= 1;
        if (depth === 0) return [start, index + 1];
      }
      index += 1;
    }
    return undefined;
  }
  const scalar = /^[^\s,\]}]+/.exec(text.slice(index));
  return scalar ? [start, index + scalar[0].length] : undefined;
}
