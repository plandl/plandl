import type { ResolvedRoom, WallSide } from "./types.js";

// A wall's stretches: what OFFSET runs along on one side of a space, its usable wall pieces laid end to end. A plain
// room has one on each side. A compound space (MERGE) has one for each member's wall that is not open to another
// member, counted from the one that starts lowest, and they may lie at different depths, or beside each other.

/** Millimetres two stretches may differ by and still meet: the resolver's own tolerance. */
const EPSILON = 1e-7;

export interface WallStretch {
  /** Its ends along the wall: X on a TOP or BOTTOM wall, Y on a LEFT or RIGHT one. */
  start: number;
  end: number;
  /** Where its inner face is, across the wall. */
  fixed: number;
  /** The grid line it stands on: where its doors and windows are. */
  centerFixed: number;
}

/** The stretch that holds `width` from `offset`, and how far along it that starts. */
export function placeOnWall<Stretch extends Pick<WallStretch, "start" | "end">>(stretches: readonly Stretch[], offset: number, width: number): { segment: Stretch; localOffset: number } | undefined {
  let cursor = 0;
  for (const segment of stretches) {
    const length = segment.end - segment.start;
    if (offset >= cursor - EPSILON && offset + width <= cursor + length + EPSILON) return { segment, localOffset: offset - cursor };
    cursor += length;
  }
  return undefined;
}

/**
 * A piece too long for the stretch its OFFSET falls on, in a wall broken into stretches (a compound space's wall,
 * stepping where one member meets the next), runs on past that stretch's end, across the gap; whether it then stands on
 * the floor is for the caller to check.
 */
export function runOnFromWall<Stretch extends Pick<WallStretch, "start" | "end">>(stretches: readonly Stretch[], offset: number): { segment: Stretch; localOffset: number } | undefined {
  let cursor = 0;
  for (const [index, segment] of stretches.entries()) {
    const length = segment.end - segment.start;
    if (index + 1 < stretches.length && offset >= cursor - EPSILON && offset < cursor + length - EPSILON) return { segment, localOffset: offset - cursor };
    cursor += length;
  }
  return undefined;
}

type Stretches = Readonly<Record<WallSide, readonly WallStretch[]>>;

const stretchesOf = new WeakMap<ResolvedRoom, Stretches>();

/** Record a space's stretches, in the order OFFSET counts them. The resolver calls this. */
export function recordStretches(space: ResolvedRoom, stretches: Stretches): void {
  stretchesOf.set(space, stretches);
}

/** The stretches of a resolved space's side, in the order OFFSET counts them. */
export function wallStretches(space: ResolvedRoom, side: WallSide): readonly WallStretch[] {
  return stretchesOf.get(space)?.[side] ?? [];
}
