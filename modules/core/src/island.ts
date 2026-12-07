import type { LocalPoint } from "./shower.js";
import type { FurnitureFace } from "./types.js";

/**
 * Bar stools at a kitchen ISLAND: ISLAND ... STOOLS=FRONT|BACK [SEATS=n]. The stools stand along one long side, the
 * worktop overhangs the base on that side for the sitters' knees, and the clear floor on that side is deeper, so
 * someone can walk past behind them. Sizes from the NKBA kitchen planning guidelines: 24in (600mm) of counter per
 * seat, 15in (380mm) of knee space at a 36in counter, and 44in (about 1100mm) from the counter edge to anything behind a
 * seated diner where people walk past (32in where nobody does). Kitchen makers overhang a breakfast bar 250-300mm
 * over a 600mm base unit, which is the default 900mm ISLAND.
 */
export const ISLAND_SOURCE = "NKBA asks 24in (600mm) of counter a seat, 15in (380mm) of knee space at a 36in counter, and 44in (about 1100mm) from the counter to anything behind a seated diner where people walk past; kitchen makers overhang a breakfast bar 250-300mm over a 600mm base unit";

/** Counter length per stool, mm (NKBA: 24in a seat). */
export const ISLAND_STOOL_SPACING = 600;
/** How far the worktop overhangs the base on the stools' side, for knees, mm. */
export const ISLAND_OVERHANG = 300;
/** The least base left under the worktop beside the overhang, mm: a shallow cupboard or panel. */
export const ISLAND_MIN_BASE = 300;
/** The clear floor on the stools' side, from the worktop's edge, mm: to sit, and to walk past behind (NKBA 44in). */
export const ISLAND_SEATING_CLEARANCE = 1100;
/** A bar stool's round seat, mm across, and how far a stool reaches beyond the worktop's edge (it tucks 50mm under). */
export const STOOL_SIZE = 400;
export const STOOL_REACH = 350;
/** A counter stool's seat height at a 900mm worktop, mm (counter stools are 600-700mm; bar stools for a 1050mm bar 750mm). */
export const STOOL_SEAT_HEIGHT = 650;

/** The stools at an island: the side they stand on and how many. */
export interface IslandStools {
  side: Extract<FurnitureFace, "FRONT" | "BACK">;
  count: number;
}

/** How many stools an island this long seats by default: one per ISLAND_STOOL_SPACING of WIDTH, at least one. */
export function islandSeats(width: number): number {
  return Math.max(1, Math.floor(width / ISLAND_STOOL_SPACING));
}

/**
 * Where an island's stools stand and where its base is, in its own frame: `a` along its wall from its START end, `d`
 * into the room from its back. The stools are spread evenly along WIDTH, each centred STOOL_REACH - STOOL_SIZE / 2
 * beyond the worktop's edge on their side. The base runs the island's whole WIDTH and stops ISLAND_OVERHANG short of
 * that edge (but leaves at least ISLAND_MIN_BASE), and the worktop covers the whole WIDTH x DEPTH. The renderer draws
 * from this and the checker counts the stools, so both use it.
 */
export function islandStools(width: number, depth: number, stools: IslandStools): { stools: LocalPoint[]; base: { d0: number; d1: number } } {
  const overhang = Math.min(ISLAND_OVERHANG, Math.max(0, depth - ISLAND_MIN_BASE));
  const out = STOOL_REACH - STOOL_SIZE / 2;
  const d = stools.side === "FRONT" ? depth + out : -out;
  return {
    stools: Array.from({ length: stools.count }, (_, index) => ({ a: width * (index + 0.5) / stools.count, d })),
    base: stools.side === "FRONT" ? { d0: 0, d1: depth - overhang } : { d0: overhang, d1: depth }
  };
}
