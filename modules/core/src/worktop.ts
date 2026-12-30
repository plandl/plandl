import { cornerUnitWall } from "./corner-unit.js";
import type { LocalPoint } from "./shower.js";
import { cutEndsGeometry } from "./cut-ends.js";
import type { FurnitureEnd, FurnitureFace, FurnitureType, Point, ResolvedFurniture } from "./types.js";

/**
 * Worktops that hold a SINK or a COOKTOP. A SINK or COOKTOP placed wholly inside a CABINET or an ISLAND on the same
 * wall is set into its worktop: it stands on no floor of its own, and the unit is drawn as one plain top with it let in.
 * Sizes from a 60cm cooktop (Franke: glass 590 x 520mm) and the NKBA kitchen planning guidelines: beside a cooktop 12in
 * (about 300mm) of worktop on one side and 15in (about 380mm) on the other, 9in (about 230mm) behind one on an island,
 * and none under a window that opens.
 */
export const COOKTOP_SOURCE = "a 60cm cooktop is a glass 590 x 520mm let into a 600mm worktop (Franke); NKBA asks 12in (about 300mm) of worktop on one side and 15in (about 380mm) on the other, 9in (about 230mm) behind one on an island, and no window that opens over it";

/** The units whose worktop holds a SINK or COOKTOP, and the pieces they hold. */
export const WORKTOP_UNITS: readonly FurnitureType[] = ["CABINET", "ISLAND"];
export const WORKTOP_INSETS: readonly FurnitureType[] = ["SINK", "COOKTOP"];
/** Units under one worktop height: what a cook puts a pan down on beside a COOKTOP. */
export const WORKTOP_RUN: readonly FurnitureType[] = ["CABINET", "ISLAND", "DISHWASHER", "WASHER"];

/** The worktop a COOKTOP needs beside it: at least `narrow` on one side and `wide` on the other, mm. */
export const COOKTOP_LANDING = Object.freeze({ narrow: 300, wide: 380 });
/** The least worktop behind a COOKTOP's glass on an ISLAND, mm. */
export const COOKTOP_BEHIND = 230;
/** A COOKTOP's glass: this much narrower than WIDTH at each side, and at most this deep, centred in DEPTH. */
export const COOKTOP_GLASS = Object.freeze({ side: 5, depth: 520, front: 20 });

/** A rectangle in a piece's own frame: `a` along its wall from its START end, `d` into the room from its back. */
export interface LocalBox {
  a0: number;
  d0: number;
  a1: number;
  d1: number;
}

/** The glass of a COOKTOP WIDTH x DEPTH. */
export function cooktopGlass(width: number, depth: number): LocalBox {
  const deep = Math.min(COOKTOP_GLASS.depth, depth - 2 * COOKTOP_GLASS.front);
  return { a0: COOKTOP_GLASS.side, d0: (depth - deep) / 2, a1: width - COOKTOP_GLASS.side, d1: (depth + deep) / 2 };
}

/** The cooking zones on that glass, each a circle of radius `r`: four, five from 750mm wide, two under 450mm. */
export function cooktopZones(width: number, depth: number): Array<LocalPoint & { r: number }> {
  const glass = cooktopGlass(width, depth);
  const [W, D] = [glass.a1 - glass.a0, glass.d1 - glass.d0];
  const at = (a: number, d: number, r: number): LocalPoint & { r: number } => ({ a: glass.a0 + W * a, d: glass.d0 + D * d, r });
  if (width < 450) {
    const r = Math.min(W * 0.36, D * 0.19);
    return [at(0.5, 0.25, r), at(0.5, 0.67, r * 0.8)];
  }
  const five = width >= 750;
  const r = Math.min(W * (five ? 0.14 : 0.2), D * 0.2);
  const [near, far] = five ? [0.17, 0.83] : [0.26, 0.74];
  return [at(near, 0.26, r * 0.8), at(near, 0.68, r), at(far, 0.26, r), at(far, 0.68, r * 0.8), ...(five ? [at(0.5, 0.47, r * 1.2)] : [])];
}

/** The bowl of a SINK WIDTH x DEPTH, let into its top. */
export function sinkBowl(width: number, depth: number): LocalBox {
  return { a0: width * 0.18, d0: depth * 0.3, a1: width * 0.82, d1: depth * 0.84 };
}

/** A SINK or COOKTOP in a worktop, as its unit holds it: its place in the unit's own frame and the side it is used from. */
export interface WorktopInset extends LocalBox {
  type: Extract<FurnitureType, "SINK" | "COOKTOP">;
  facing: Extract<FurnitureFace, "FRONT" | "BACK">;
}

/** A box in a piece used from its `facing` side, in the frame of one used from its FRONT, or back again. */
export function facingBox(box: LocalBox, depth: number, facing: "FRONT" | "BACK"): LocalBox {
  return facing === "FRONT" ? box : { a0: box.a0, d0: depth - box.d1, a1: box.a1, d1: depth - box.d0 };
}

/** The box a piece takes in a unit's frame, the unit and the piece on walls on the same side. */
export function boxIn(unit: ResolvedFurniture, item: ResolvedFurniture): LocalBox {
  const [origin, along, , inward] = unit.footprint as [Point, Point, Point, Point];
  const a = { x: (along.x - origin.x) / unit.width, y: (along.y - origin.y) / unit.width };
  const d = { x: (inward.x - origin.x) / unit.depth, y: (inward.y - origin.y) / unit.depth };
  const local = item.footprint.map((point) => ({ a: (point.x - origin.x) * a.x + (point.y - origin.y) * a.y, d: (point.x - origin.x) * d.x + (point.y - origin.y) * d.y }));
  return { a0: Math.min(...local.map((p) => p.a)), d0: Math.min(...local.map((p) => p.d)), a1: Math.max(...local.map((p) => p.a)), d1: Math.max(...local.map((p) => p.d)) };
}

/** The end of a unit whose cut takes a corner of the box a SINK or COOKTOP takes in it, and how far along the unit it has to stay from that end, mm. */
export function cutInto(unit: ResolvedFurniture, box: LocalBox): { at: FurnitureEnd; size: number } | undefined {
  return cutEndsGeometry(unit.width, unit.depth, unit.cutEnds).cuts.find(({ at, size }) => {
    const past = (at === "START" ? size - box.a0 : box.a1 - (unit.width - size));
    return past > 1 && past + box.d1 - unit.depth > 1;
  });
}

/**
 * The unit whose worktop holds this SINK or COOKTOP: the CABINET or ISLAND on its wall's side that it lies wholly in. A
 * turned one holds none, as a sink or cooktop does not turn with it, and a corner unit neither holds one nor is set into one.
 */
export function worktopUnit(item: ResolvedFurniture, furniture: readonly ResolvedFurniture[]): ResolvedFurniture | undefined {
  if (!WORKTOP_INSETS.includes(item.type) || cornerUnitWall(item)) return undefined;
  return furniture.find((unit) => {
    if (!WORKTOP_UNITS.includes(unit.type) || unit.side !== item.side || unit.rotate || unit.unitCorner || (unit.storey ?? "") !== (item.storey ?? "")) return false;
    const box = boxIn(unit, item);
    if (cutInto(unit, box)) return false;
    return box.a0 >= -1 && box.d0 >= -1 && box.a1 <= unit.width + 1 && box.d1 <= unit.depth + 1;
  });
}

/**
 * The side an inset is used from. In an ISLAND that is the long side it lies nearer to, FRONT when it lies in the
 * middle, and never the side with stools; in a CABINET always the FRONT.
 */
export function insetFacing(unit: ResolvedFurniture, box: LocalBox): "FRONT" | "BACK" {
  if (unit.type !== "ISLAND") return "FRONT";
  if (unit.stools) return unit.stools.side === "FRONT" ? "BACK" : "FRONT";
  return box.d0 < unit.depth - box.d1 - 1 ? "BACK" : "FRONT";
}
