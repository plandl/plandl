import { SHOWER_PENTAGON_CUT, SHOWER_QUADRANT_RADIUS, SHOWER_SHAPE_RULES, WALK_IN_ENTRY } from "./defaults.js";
import type { FurnitureEnd, ShowerShape } from "./types.js";

/** A point in a piece's own frame: `a` along its wall from its START end, `d` into the room from its back. */
export interface LocalPoint {
  a: number;
  d: number;
}

/**
 * A shaped SHOWER in its own frame, drawn with its closed end at a = 0 (the end in the room's corner, or for WALK_IN
 * the end away from the entry). `mirrored` says the real piece has that end at END, so a becomes WIDTH - a.
 */
export interface ShowerGeometry {
  mirrored: boolean;
  /** The tray's outline. A QUADRANT's curved front is drawn as short straight pieces. */
  outline: LocalPoint[];
  /** QUADRANT: the radius of the curved front, centred at (width - radius, depth - radius). */
  radius?: number;
  /** PENTAGON: how far the diagonal door cuts back from the outer corner along each side. */
  cut?: number;
  /** WALK_IN: how wide the open entry beside the screen is. */
  entry?: number;
  /** The activity space in front of the entry: its near edge a-b, then its far corners, in that order. */
  clearance: (depth: number) => LocalPoint[];
}

/** The end a shaped shower's closed side stands at: its corner, or for WALK_IN the end away from the entry. */
export function showerClosedEnd(shape: ShowerShape, at: FurnitureEnd): FurnitureEnd {
  if (shape !== "WALK_IN") return at;
  return at === "START" ? "END" : "START";
}

const ARC_STEPS = 8;

export function showerGeometry(width: number, depth: number, shape: ShowerShape, at: FurnitureEnd): ShowerGeometry {
  const mirrored = showerClosedEnd(shape, at) === "END";
  const rule = SHOWER_SHAPE_RULES[shape];
  const half = rule.width / 2;
  if (shape === "WALK_IN") {
    const entry = Math.min(width, Math.max(WALK_IN_ENTRY, width / 3));
    // The activity space lies in front of the open entry, as wide as it, so it lines up with the end of the screen.
    const from = width - entry;
    return {
      mirrored,
      entry,
      outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, { a: width, d: depth }, { a: 0, d: depth }],
      clearance: (out) => [{ a: from, d: depth }, { a: width, d: depth }, { a: width, d: depth + out }, { a: from, d: depth + out }]
    };
  }
  // Corner shapes are entered across the outer corner, facing out at 45 degrees from both walls.
  const diagonal = Math.SQRT1_2;
  const square = (centre: LocalPoint) => (out: number): LocalPoint[] => {
    const a = { a: centre.a + half * diagonal, d: centre.d - half * diagonal };
    const b = { a: centre.a - half * diagonal, d: centre.d + half * diagonal };
    const step = out * diagonal;
    return [a, b, { a: b.a + step, d: b.d + step }, { a: a.a + step, d: a.d + step }];
  };
  const short = Math.min(width, depth);
  if (shape === "QUADRANT") {
    const radius = short * SHOWER_QUADRANT_RADIUS;
    const centre = { a: width - radius, d: depth - radius };
    const arc: LocalPoint[] = [];
    for (let step = 0; step <= ARC_STEPS; step += 1) {
      const angle = (Math.PI / 2) * step / ARC_STEPS;
      arc.push({ a: centre.a + radius * Math.cos(angle), d: centre.d + radius * Math.sin(angle) });
    }
    return {
      mirrored,
      radius,
      outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, ...arc, { a: 0, d: depth }],
      clearance: square({ a: centre.a + radius * diagonal, d: centre.d + radius * diagonal })
    };
  }
  if (shape === "PENTAGON") {
    const cut = short * SHOWER_PENTAGON_CUT;
    return {
      mirrored,
      cut,
      outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, { a: width, d: depth - cut }, { a: width - cut, d: depth }, { a: 0, d: depth }],
      clearance: square({ a: width - cut / 2, d: depth - cut / 2 })
    };
  }
  return {
    mirrored,
    outline: [{ a: 0, d: 0 }, { a: width, d: 0 }, { a: width, d: depth }, { a: 0, d: depth }],
    clearance: square({ a: width, d: depth })
  };
}
