import { doorFrame, doorLeafWidth } from "./defaults.js";
import { leftAtEnd, openingInward } from "./half.js";
import type { Point, ResolvedOpening } from "./types.js";

/**
 * A leaf that swings on hinges: a hinged door's, or one of a French window's. Shut, it lies along the wall from its
 * hinge towards `closed`; open, it stands square to the wall, along `open`.
 */
export interface Leaf {
  /** The end of the opening, on its grid line, whose jamb the leaf hangs on. */
  jamb: Point;
  /** Along the wall, from the hinge towards where the leaf's free edge rests when it is shut. */
  closed: Point;
  /** Square to the wall, the way the leaf swings: into the named room for INWARD, out of it for OUTWARD. */
  open: Point;
  /** How far along the wall the hinge stands from `jamb`: the frame on that side, mm. */
  frame: number;
  /** The leaf's width, and the radius its free edge sweeps, mm. */
  width: number;
}

/** Whether an opening has leaves that swing on hinges: a hinged door, or a French window (TALL=TRUE with OPENING). */
export function swingsOpen(opening: Pick<ResolvedOpening, "type" | "overhead" | "slide" | "leaves" | "swing">): boolean {
  if (opening.type === "DOOR") return !opening.overhead && !opening.slide;
  return opening.type === "WINDOW" && opening.leaves !== undefined && opening.swing !== undefined;
}

/**
 * The leaves of a hinged door or a French window. One leaf (a door's without LEAVES=2, a window's with LEAVES=1) is
 * WIDTH less a frame each side wide, on the jamb HINGE names (seen from inside the named room); a pair hangs half that
 * on each jamb, their free edges meeting in the middle. None for anything that does not swing open.
 */
export function openingLeaves(opening: ResolvedOpening): Leaf[] {
  if (!swingsOpen(opening)) return [];
  const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
  const along = { x: (opening.end.x - opening.start.x) / span, y: (opening.end.y - opening.start.y) / span };
  const inward = openingInward(opening);
  const direction = opening.swing === "OUTWARD" ? -1 : 1;
  const open = { x: inward.x * direction, y: inward.y * direction };
  const frame = doorFrame(opening.width);
  const back = { x: -along.x, y: -along.y };
  if (opening.leaves === 2) {
    const width = doorLeafWidth(opening.width) / 2;
    return [
      { jamb: opening.start, closed: along, open, frame, width },
      { jamb: opening.end, closed: back, open, frame, width }
    ];
  }
  const atEnd = (opening.hinge ?? "LEFT") === "LEFT" ? leftAtEnd(opening) : !leftAtEnd(opening);
  return [{ jamb: atEnd ? opening.end : opening.start, closed: atEnd ? back : along, open, frame, width: doorLeafWidth(opening.width) }];
}
