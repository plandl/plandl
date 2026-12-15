import type { LocalPoint } from "./shower.js";
import type { BathShape, FurnitureEnd } from "./types.js";

/**
 * Corner baths: BATHTUB QUADRANT=START|END, with a curved front, and PENTAGON=START|END, with its front cut straight
 * across. Both stand in a room corner, the named end in it, and are stepped into across it. A symmetric one is as deep
 * as it is wide, the default; an offset one, longer along one wall than the other, has its DEPTH written, and the wall
 * and the end it is written with make it left- or right-handed.
 */
export const BATH_SOURCE = "symmetric corner baths are 1200-1500mm along each wall, often 1300 or 1400mm (Carron 1300, BetteArco and Villeroy & Boch 1400mm), offset ones about 1500 x 1000mm, left- or right-handed; they stand 520-590mm high";

/** How far a corner bath's front leaves each wall before it curves or cuts across, as a share of its shorter side. */
export const BATH_FLAT: Readonly<Record<BathShape, number>> = Object.freeze({ QUADRANT: 0.3, PENTAGON: 0.45 });
/** The activity space in front of a corner bath: a square this wide and, unless CLEARANCE says otherwise, as deep, mm. */
export const CORNER_BATH_CLEARANCE = 700;

const ARC_STEPS = 16;

/**
 * A corner bath in its own frame, drawn with its corner at a = 0. `mirrored` says the real piece has that end at END,
 * so a becomes WIDTH - a.
 */
export interface BathGeometry {
  mirrored: boolean;
  /** How far the straight ends of its front run out from the walls. */
  flat: number;
  /** Its outline: the corner, the two ends, and the front between them, a curve as short straight pieces. */
  outline: LocalPoint[];
  /** The bowl inside a rim `rim` wide, point for point with the outline. */
  bowl: (rim: number) => LocalPoint[];
  /** The activity space, turned to face the middle of the front: its near edge, then its far corners. */
  clearance: (depth: number) => LocalPoint[];
}

export function bathGeometry(width: number, depth: number, shape: BathShape, at: FurnitureEnd): BathGeometry {
  const flat = Math.min(width, depth) * BATH_FLAT[shape];
  const outlineOf = (W: number, D: number, end: number, from: number): LocalPoint[] => {
    const front: LocalPoint[] = [];
    const steps = shape === "QUADRANT" ? ARC_STEPS : 1;
    for (let step = 0; step <= steps; step += 1) {
      const angle = (Math.PI / 2) * step / steps;
      front.push({ a: end + (W - end) * Math.cos(angle), d: end + (D - end) * Math.sin(angle) });
    }
    return [{ a: 0, d: 0 }, { a: W, d: 0 }, ...front, { a: 0, d: D }].map((point) => ({ a: point.a + from, d: point.d + from }));
  };
  // The middle of the front, and the way it faces there.
  const [ra, rd] = [width - flat, depth - flat];
  const share = shape === "QUADRANT" ? Math.SQRT1_2 : 0.5;
  const middle = { a: flat + ra * share, d: flat + rd * share };
  const size = Math.hypot(ra, rd);
  const out = { a: rd / size, d: ra / size };
  const half = CORNER_BATH_CLEARANCE / 2;
  return {
    mirrored: at === "END",
    flat,
    outline: outlineOf(width, depth, flat, 0),
    bowl: (rim) => outlineOf(width - 2 * rim, depth - 2 * rim, Math.max(0, flat - rim * 1.4), rim),
    clearance: (reach) => {
      const a = { a: middle.a + half * out.d, d: middle.d - half * out.a };
      const b = { a: middle.a - half * out.d, d: middle.d + half * out.a };
      return [a, b, { a: b.a + out.a * reach, d: b.d + out.d * reach }, { a: a.a + out.a * reach, d: a.d + out.d * reach }];
    }
  };
}
