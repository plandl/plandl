import type { FurnitureFace, FurnitureType, RoomType, ShowerShape, TableShape, WallDefaults } from "./types.js";

export interface DefaultEntry {
  name: "INNER_THICKNESS" | "BEARING_THICKNESS" | "OUTER_THICKNESS";
  value: number;
  unit: "mm";
  description: string;
}

export const DEFAULT_DEFINITIONS: readonly DefaultEntry[] = [
  { name: "INNER_THICKNESS", value: 100, unit: "mm", description: "Inner wall thickness" },
  { name: "BEARING_THICKNESS", value: 250, unit: "mm", description: "Bearing wall thickness" },
  { name: "OUTER_THICKNESS", value: 400, unit: "mm", description: "Outer wall thickness" }
] as const;

export const DEFAULT_WALLS: Readonly<WallDefaults> = Object.freeze({
  innerThickness: 100,
  bearingThickness: 250,
  outerThickness: 400
});

/** A nightstand beside a BED: its width along the wall and its depth, mm. */
export const NIGHTSTAND_WIDTH = 450;
export const NIGHTSTAND_DEPTH = 400;
/** How far a SOFA's corner or chaise reaches from the wall when RETURN is not written, mm. */
export const SOFA_RETURNS = Object.freeze({ CORNER: 1700, CHAISE: 1600 });
/** A WARDROBE shallower than this does not take a coat hanger across, mm. */
export const WARDROBE_MIN_DEPTH = 600;

export const FURNITURE_DEPTHS: Readonly<Record<FurnitureType, number>> = Object.freeze({
  BED: 2000,
  DESK: 600,
  CABINET: 600,
  SINK: 600,
  FRIDGE: 700,
  OVEN: 600,
  SOFA: 900,
  ARMCHAIR: 850,
  TV_STAND: 450,
  TABLE: 900,
  ISLAND: 900,
  TOILET: 700,
  SHOWER: 900,
  BATHTUB: 800,
  WARDROBE: 700,
  WASHER: 600,
  DISHWASHER: 600,
  LOUNGER: 1900,
  CAR: 4700
});

/** Typical widths along the wall, published in the spec so authors do not have to guess. */
export const FURNITURE_TYPICAL_WIDTHS: Readonly<Record<FurnitureType, string>> = Object.freeze({
  BED: `900mm single, 1400-1800mm double, plus ${NIGHTSTAND_WIDTH}mm for each nightstand`,
  DESK: "1200-1600mm; WIDTH x DEPTH is the desktop, a chair is drawn in front of it, so keep about 600mm clear there",
  CABINET: "any; kitchen base units 600mm each",
  SINK: "600-1000mm",
  FRIDGE: "600-700mm",
  OVEN: "600mm",
  SOFA: "1800-2600mm; a CORNER or CHAISE sofa 2400-3000mm",
  ARMCHAIR: "800-950mm",
  TV_STAND: "1200-2000mm; a low cabinet with the screen standing at its back, about 200mm wider than the screen",
  TABLE: "1200-1800mm; WIDTH x DEPTH is the tabletop, chairs are drawn around it, one per 650mm on the front and back and one at each end of a table 700mm or more deep; CHAIRS lists the sides; SHAPE=ROUND 900-1500mm across, SHAPE=OVAL 1600-2400mm long",
  ISLAND: "1200-2000mm",
  TOILET: "400-600mm",
  SHOWER: "800-1000mm; a QUADRANT, PENTAGON or CORNER tray 800x800 to 1000x1000 (DEPTH = WIDTH unless offset), a WALK_IN tray 1200-1700mm",
  BATHTUB: "1500-1800mm",
  WARDROBE: `1000-2400mm; never less than ${WARDROBE_MIN_DEPTH}mm deep`,
  WASHER: "600mm",
  DISHWASHER: "450-600mm",
  LOUNGER: "650-750mm; a sun lounger for a terrace",
  CAR: "1700-1900mm across the car, mirrors not counted; it parks nose to its wall, so DEPTH is its length: 4200mm small, 4700mm family, 5000mm large"
});

/**
 * Clearance: the floor next to a piece of furniture that has to stay free so it can be used, in mm.
 * FRONT is in front of it (away from its wall), BACK between it and its wall, ENDS beyond both ends of its WIDTH.
 * Where two sides that meet at a corner both have one, the corner between them is clear too, so the clear floor
 * runs on round the item.
 * Other furniture may not stand in a clearance and a clearance may not run into a wall; clearances may overlap.
 * Sources: Neufert's Architects' Data, NKBA kitchen and bath planning guidelines, BS 6465 activity spaces.
 */
export interface ClearanceRule {
  /** How deep it is; for a TABLE, on the sides with chairs. */
  depth: number;
  front: boolean;
  back?: boolean;
  /**
   * true: both ends. "BED": both ends of a double bed (WIDTH at least DOUBLE_BED_WIDTH), which is used from both sides;
   * one end of a single bed, the one with more free wall beside it, as a single bed may stand with its side to a wall.
   */
  ends?: boolean | "BED";
  /** TABLE: the depth on a side without chairs, a walkway past the table; none where a wall is nearer than this. */
  walkway?: number;
  /** The front clearance is at least this wide, centred on the item (the activity space in front of a toilet). */
  minWidth?: number;
  /** Why the clearance is this deep, for the spec and the defaults page. */
  reason: string;
}

/** Kitchen work aisle in front of counters and appliances: about 1m (NKBA asks 42in, 1070mm, for one cook). */
export const KITCHEN_CLEARANCE = 1000;
/** TV_STAND: how deep the viewing zone in front of it is, mm. */
export const TV_VIEWING_CLEARANCE = 1200;
/** A bathroom or utility basin needs less room than a kitchen sink. */
export const BASIN_CLEARANCE = 700;
/** Beds at least this wide are doubles and need a clearance on both long sides. */
export const DOUBLE_BED_WIDTH = 1200;
/** TABLE: one chair per this much WIDTH, on the front and on the back. */
export const TABLE_CHAIR_SPACING = 650;
/** TABLE without CHAIRS: a table at least this deep also seats one at each end. */
export const TABLE_END_CHAIR_DEPTH = 700;
/** TABLE SHAPE=OVAL written without DEPTH: how deep the oval is, mm. A ROUND table's DEPTH is its WIDTH. */
export const OVAL_TABLE_DEPTH = 1000;

export interface TableShapeRule {
  /** Typical sizes, WIDTH (x DEPTH), for the spec and the defaults page; the seats each one gets are worked out there. */
  sizes: number[][];
}

/**
 * Round and oval dining tables. Their chairs are spaced round the edge of the top, one per TABLE_CHAIR_SPACING of it
 * (an oval always seats an even number, so it stays symmetric), and the clearance is a ring round the top, as deep as
 * a rectangular table's on each side. Sizes from furniture catalogues and Neufert: a 900-1000mm round table seats 4,
 * a 1600-1800 x 900-1000mm oval 6.
 */
export const TABLE_SHAPE_RULES: Readonly<Record<TableShape, TableShapeRule>> = Object.freeze({
  ROUND: { sizes: [[900], [1000], [1200], [1350], [1500]] },
  OVAL: { sizes: [[1600, 900], [1800, 1000], [2000, 1100], [2400, 1100]] }
});

/**
 * The chairs drawn round a TABLE of this size: `perSide` on the front and on the back where those sides have chairs,
 * and one at each end that has them. `sides` is CHAIRS as written, or by default the front and back, and the ends of
 * a table at least TABLE_END_CHAIR_DEPTH deep. The renderer draws the chairs, and the checker counts them and makes
 * the clearance deeper on their sides, so all of them use this.
 */
export function tableChairs(width: number, depth: number, sides?: readonly FurnitureFace[]): { perSide: number; sides: FurnitureFace[] } {
  const chosen: FurnitureFace[] = sides ? [...sides] : ["FRONT", "BACK", ...(depth >= TABLE_END_CHAIR_DEPTH ? ["START", "END"] as const : [])];
  return { perSide: Math.max(1, Math.floor(width / TABLE_CHAIR_SPACING)), sides: chosen };
}
/** Room types where a SINK is a basin, with BASIN_CLEARANCE in front. */
export const BASIN_ROOMS: readonly RoomType[] = ["BATHROOM", "WC", "UTILITY"];

export const FURNITURE_CLEARANCES: Readonly<Record<FurnitureType, ClearanceRule>> = Object.freeze({
  BED: { depth: 600, front: true, ends: "BED", reason: "at the foot and on both sides of a double bed (WIDTH 1200mm or more), to walk round it and make it; a single bed needs only the side with more free wall beside it, so its other side may stand against a wall" },
  DESK: { depth: 900, front: true, reason: "in front, to pull out the chair and stand up" },
  CABINET: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front: the kitchen work aisle" },
  SINK: { depth: KITCHEN_CLEARANCE, front: true, reason: `in front: the kitchen work aisle; ${BASIN_CLEARANCE}mm for a basin in a BATHROOM, WC or UTILITY room` },
  FRIDGE: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and the work aisle" },
  OVEN: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and the work aisle" },
  SOFA: { depth: 600, front: true, reason: "in front, for legs and to stand up" },
  ARMCHAIR: { depth: 600, front: true, reason: "in front, for legs and to stand up" },
  TV_STAND: { depth: TV_VIEWING_CLEARANCE, front: true, reason: "in front: the viewing zone, so nothing stands between the screen and the seats and no seat is closer than about 1.6m to the screen; a sofa facing it usually sits 2-3m from the screen" },
  TABLE: { depth: 1100, front: true, back: true, ends: true, walkway: 700, reason: "on every side of the top that has chairs: 750mm to pull a chair out and sit, and room to walk behind it (NKBA asks 44in, about 1100mm, to pass a seated diner); 700mm on a side without chairs, a walkway past it, unless a wall is nearer than that (CHAIRS=[FRONT,START,END] for a table against its wall); round a ROUND or OVAL top, a ring just as deep" },
  ISLAND: { depth: KITCHEN_CLEARANCE, front: true, back: true, reason: "on both long sides: the work aisles" },
  TOILET: { depth: 600, front: true, minWidth: 800, reason: "in front, at least 800mm wide, centred: the activity space" },
  SHOWER: { depth: 700, front: true, reason: "in front, to step out and dry off; a shaped enclosure (QUADRANT, PENTAGON, CORNER, WALK_IN) keeps a smaller space in front of its entry instead" },
  BATHTUB: { depth: 700, front: true, reason: "along the front, to step out and dry off" },
  WARDROBE: { depth: 900, front: true, reason: "in front, for the open doors and to stand at them" },
  WASHER: { depth: 900, front: true, reason: "in front, for the open door and to load it" },
  DISHWASHER: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and to load it" },
  LOUNGER: { depth: 600, front: false, ends: true, reason: "beside it on both sides, to get on and off" },
  CAR: { depth: 700, front: false, back: true, ends: true, reason: "beside both long sides where the doors open, to get in and out, and across its nose, between it and its wall, to walk round it; nothing behind its tail, where it drives in" }
});

/**
 * Carports and cars. A CAR is a typical family car, 1.8m across without mirrors and 4.7m long (VW Golf 4.28 x 1.79m,
 * Toyota RAV4 4.60 x 1.86m, Skoda Octavia 4.69 x 1.83m). A carport for one needs room beside it to open the doors and
 * to walk past its nose: US carport guidance gives 10 x 18ft (3.05 x 5.5m) as the least for one car and 3 x 6m as
 * usual, the UK's Manual for Streets (DfT 2007) asks 3.0 x 6.0m inside a garage, which is closed on both sides, and
 * the UK's 2.4 x 4.8m parking bay is the floor a car takes with no room beside it to open the doors.
 */
export const CARPORT_SOURCE = "a CAR is 1.8m across without mirrors and 4.7m long, the size of a family car (VW Golf 4.28 x 1.79m, Skoda Octavia 4.69 x 1.83m). It keeps 700mm beside its doors on each long side to open them (guidance asks 600-900mm) and 700mm across its nose to walk round it. One car needs a carport at least 3.0 x 5.5m inside (US carport guidance, 10 x 18ft; 3 x 6m is usual); a garage, closed at the sides, needs 3.0 x 6.0m (UK Manual for Streets, 2007)";
/**
 * CAR: the stretch of each long side its doors open over, as shares of its length from the nose. Front doors start
 * behind the bonnet, about a fifth of the way back, and rear doors end about three quarters of the way back.
 */
export const CAR_DOOR_SPAN = Object.freeze({ from: 0.2, to: 0.75 });
/** The least inside size of a carport for one car, narrow side x long side, mm. */
export const CARPORT_MIN_SIZE = Object.freeze({ narrow: 3000, long: 5500 });
/** A carport post: a square this wide, standing inside the carport flush with its edges, mm (timber 120mm, steel 100mm). */
export const CARPORT_POST = 120;
/** The longest span between carport posts along an open edge, mm: a single carport up to 6m long stands on four corner posts. */
export const CARPORT_POST_SPACING = 6000;
/** A carport needs a way in this wide, clear between its posts, on an edge to the outside, mm (a 2.4m parking bay; single garage doors are 2.25-2.4m). */
export const CARPORT_MIN_ENTRY = 2400;

/** SHOWER QUADRANT: the radius of the curved front, as a share of the tray's shorter side (540mm on a 900mm tray). */
export const SHOWER_QUADRANT_RADIUS = 0.6;
/** SHOWER PENTAGON: how far the diagonal door cuts back from the outer corner along each side, as a share of the shorter side. */
export const SHOWER_PENTAGON_CUT = 0.45;
/** SHOWER WALK_IN: the open entry beside the screen is a third of the tray's WIDTH, and never narrower than this, mm. */
export const WALK_IN_ENTRY = 500;

export interface ShowerShapeRule {
  /** Typical tray sizes, WIDTH x DEPTH. */
  sizes: string;
  /** The activity space: `width` across the entry and `depth` out from it, mm. CLEARANCE=length overrides the depth. */
  width: number;
  depth: number;
  /** Where the activity space lies and why it is this size, for the spec and the defaults page. */
  reason: string;
}

/**
 * Why a shaped shower's activity space is smaller than a plain one's, printed once in the spec and on the defaults page.
 * BS 6465-2 gives a shower a 900 x 700mm activity space and lets it be moved off the appliance's centre line and turned
 * to suit the entry; 700mm is the usual clear depth in front of a shower door in UK practice, 600mm the least.
 */
export const SHOWER_SHAPE_SOURCE = "BS 6465-2 gives a shower a 900 x 700mm activity space and lets it be moved off the centre line and turned to suit the entry; 700mm is the usual clear depth in front of a shower door, 600mm the least. A corner shower is entered through one door across the corner, about 700mm wide with its frame, so it keeps a 700 x 700mm square in front of that door, turned to face it. A walk-in is entered through the gap beside its screen, so it keeps 700mm in front of that opening, as wide as it";

/**
 * The shower enclosures besides the plain front-entry tray, with the activity space in front of each one's entry.
 * QUADRANT, PENTAGON and CORNER stand in a room corner and are entered across it, so they need floor in front of
 * that corner only; WALK_IN is entered at one end, beside its screen.
 */
export const SHOWER_SHAPE_RULES: Readonly<Record<ShowerShape, ShowerShapeRule>> = Object.freeze({
  QUADRANT: { sizes: "800x800, 900x900, 1000x1000; offset 1000x800, 1200x800, 1200x900", width: 700, depth: 700, reason: "a square in front of the curved door, turned to face it (BS 6465-2 activity space, moved to the entry)" },
  PENTAGON: { sizes: "800x800, 900x900, 1000x1000; offset 1200x900", width: 700, depth: 700, reason: "a square in front of the diagonal door, turned to face it (BS 6465-2 activity space, moved to the entry)" },
  CORNER: { sizes: "760x760, 800x800, 900x900, 1000x1000", width: 700, depth: 700, reason: "a square in front of the outer corner, where the two sliding doors meet, turned to face it (BS 6465-2 activity space, moved to the entry)" },
  WALK_IN: { sizes: "1200x800, 1400x900, 1600x900, 1700x800", width: WALK_IN_ENTRY, depth: 700, reason: "in front of the open entry beside the screen, exactly as wide as it: a third of the tray's WIDTH, never under 500mm (BS 6465-2's shower activity space, moved to the entry)" }
});

/** A WARDROBE end this close to a wall, but not against it, leaves a gap too narrow to use; check warns below it, mm. */
export const WARDROBE_WALL_GAP = 150;
/** A door or doorless opening keeps a clear landing this deep on both sides, as wide as the opening, mm. */
export const PASSAGE_CLEARANCE = 800;
/**
 * DOOR: the frame (jamb) on each side of the opening, along the wall, mm. A DOOR's WIDTH is the structural opening
 * in the wall, between the jambs' outer edges, so the leaf is WIDTH - 2 x DOOR_FRAME: an 826mm leaf, the usual
 * interior door, hangs in a door set about 926mm wide.
 */
export const DOOR_FRAME = 50;
/** DOOR: the leaf's thickness, mm. Interior leaves are 35-44mm thick, entrance doors 44-54mm. */
export const DOOR_LEAF_THICKNESS = 40;

/** The jamb on each side of a door WIDTH wide, mm: DOOR_FRAME, or less in an opening too narrow for it. */
export function doorFrame(width: number): number {
  return Math.min(DOOR_FRAME, width / 8);
}

/** The width of the leaf of a door WIDTH wide, and the radius it sweeps, mm. */
export function doorLeafWidth(width: number): number {
  return width - 2 * doorFrame(width);
}
/** A window keeps this much floor in front of it free of tall furniture, to reach and open it, mm. */
export const WINDOW_CLEARANCE = 600;
/** Furniture tall enough to block a window. Lower furniture (a desk, a bed, a counter) may stand under one. */
export const TALL_FURNITURE: readonly FurnitureType[] = ["WARDROBE", "FRIDGE"];
/** CURTAINS=TRUE: the track and fabric stand this far out from the wall, mm. */
export const CURTAIN_DEPTH = 150;
/** CURTAINS=TRUE: the curtains run on past each side of the window, so they can be drawn clear of the glass, mm. */
export const CURTAIN_STACK = 200;

/** Floor-to-floor height of a STOREY written without HEIGHT, mm. */
export const DEFAULT_STOREY_HEIGHT = 3000;
/** Stair limits used by check: the tallest comfortable riser, the shortest going (tread depth) and the narrowest clear width, mm. */
export const STAIR_MAX_RISER = 200;
export const STAIR_MIN_RISER = 150;
/** A comfortable step: twice the riser plus the going, about one stride, mm. */
export const STAIR_STRIDE = 630;
export const STAIR_MIN_GOING = 220;
export const STAIR_MIN_WIDTH = 800;
