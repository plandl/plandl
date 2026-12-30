import type { LocalPoint } from "./shower.js";
import type { BathShape, FurnitureEnd } from "./types.js";

/**
 * Corner baths: BATHTUB SHAPE=QUADRANT, with a curved front, and SHAPE=PENTAGON, with its front cut straight
 * across. Both stand in a room corner, the named end in it, and are stepped into across it. A symmetric one is as deep
 * as it is wide, the default; an offset one, longer along one wall than the other, has its DEPTH written, and the wall
 * and the end it is written with make it left- or right-handed.
 */
export const BATH_SOURCE = "symmetric corner baths are 1200-1500mm along each wall, often 1300 or 1400mm (Carron 1300, BetteArco and Villeroy & Boch 1400mm), offset ones about 1500 x 1000mm, left- or right-handed; they stand 520-590mm high";

/** How far a corner bath's front leaves each wall before it curves or cuts across, as a share of its shorter side. */
export const BATH_FLAT: Readonly<Record<BathShape, number>> = Object.freeze({ QUADRANT: 0.3, PENTAGON: 0.45 });
/** The activity space in front of a corner bath: a square this wide and, unless CLEARANCE says otherwise, as deep, mm. */
export const CORNER_BATH_CLEARANCE = 700;

/**
 * Corner basins: SINK SHAPE=QUADRANT or PENTAGON has the shape of a corner bath, small: the hand basin of a WC, hung in
 * the corner with its tap behind the bowl.
 */
export const BASIN_SOURCE = "those for a small WC are 300-450mm along each wall (Arezzo 310, RAK 315mm)";
/** What a corner basin may take along each wall, mm: a larger one is a unit of a kitchen, SINK CORNER alone. */
export const CORNER_BASIN = Object.freeze({ min: 250, max: 700 });

/** The rim a corner basin's bowl leaves on every side at least, as a share of its shorter side. */
const CORNER_BASIN_RIM = 0.08;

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
  /** The front's length straight from end to end. */
  across: number;
  /** The activity space, turned to face the middle of the front, `wide` across: its near edge, then its far corners. */
  clearance: (depth: number, wide?: number) => LocalPoint[];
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
  return {
    mirrored: at === "END",
    flat,
    outline: outlineOf(width, depth, flat, 0),
    bowl: (rim) => outlineOf(width - 2 * rim, depth - 2 * rim, Math.max(0, flat - rim * 1.4), rim),
    across: size,
    clearance: (reach, wide = CORNER_BATH_CLEARANCE) => {
      const half = wide / 2;
      const a = { a: middle.a + half * out.d, d: middle.d - half * out.a };
      const b = { a: middle.a - half * out.d, d: middle.d + half * out.a };
      return [a, b, { a: b.a + out.a * reach, d: b.d + out.d * reach }, { a: a.a + out.a * reach, d: a.d + out.d * reach }];
    }
  };
}

/** A corner basin in its own frame, drawn with its corner at a = 0, as a corner bath is (see bathGeometry). */
export interface CornerBasinGeometry {
  mirrored: boolean;
  /** How far the straight ends of its front run out from the walls. */
  flat: number;
  outline: LocalPoint[];
  /** The way its bowl is turned, from the corner to the middle of its front: a unit vector. */
  facing: LocalPoint;
  /** An oval bowl, `rx` to each side across that way and `ry` along it. */
  bowl: LocalPoint & { rx: number; ry: number };
  /** Where the tap stands, in the corner behind the bowl. */
  tap: LocalPoint;
}

export function cornerBasin(width: number, depth: number, shape: BathShape, at: FurnitureEnd): CornerBasinGeometry {
  const { mirrored, flat, outline, clearance } = bathGeometry(width, depth, shape, at);
  const [p, q] = clearance(1) as [LocalPoint, LocalPoint];
  // The middle of its front, and the line to it from the corner, which the tap and the bowl stand on.
  const front = { a: (p.a + q.a) / 2, d: (p.d + q.d) / 2 };
  const length = Math.hypot(front.a, front.d);
  const along = (share: number): LocalPoint => ({ a: front.a * share, d: front.d * share });
  const size = shape === "QUADRANT" ? { rx: 0.33, ry: 0.27 } : { rx: 0.34, ry: 0.27 };
  const facing = { a: front.a / length, d: front.d / length };
  const middle = along(0.64);
  const rim = Math.min(width, depth) * CORNER_BASIN_RIM;
  // As large as leaves the rim on every side: an offset basin's bowl is smaller.
  const scale = Math.min(1, ...outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length]!;
    const side = Math.hypot(to.a - from.a, to.d - from.d);
    const [na, nd] = [(to.d - from.d) / side, (from.a - to.a) / side];
    const away = Math.abs((middle.a - from.a) * na + (middle.d - from.d) * nd);
    const reach = length * Math.hypot(size.rx * (na * facing.d - nd * facing.a), size.ry * (na * facing.a + nd * facing.d));
    return (away - rim) / reach;
  }));
  return { mirrored, flat, outline, facing, bowl: { ...middle, rx: length * size.rx * scale, ry: length * size.ry * scale }, tap: along(0.19) };
}
