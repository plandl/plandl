import type { BidetType, DeskType, FurnitureFace, FurnitureType, RailingType, RoomType, ShowerShape, TableShape, TableType, ToiletType, WallDefaults } from "./types.js";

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
/**
 * BED FOOT_BENCH=TRUE: a bench across the foot of the bed, centred on it and against it: this deep, and this much
 * shorter than the bed is wide, so it ends within the bed's sides. The bed's clear floor starts at the bench's front.
 */
export const FOOT_BENCH_DEPTH = 400;
export const FOOT_BENCH_INSET = 200;
export const FOOT_BENCH_SOURCE = "furniture shops sell benches for the foot of a bed 1200-1500mm long, 400-460mm deep and about 450mm high, and advise one 75-90% of the bed's width, within its sides (Chita Living, Homemakers, Houzz). They ask 30-36in (762-914mm) of floor past it for a main way through; PlanDL asks the 600mm it asks at a double bed's foot";
/** How long the bench at the foot of a bed WIDTH wide is, mm. */
export function footBenchWidth(bed: number): number {
  return Math.max(bed - FOOT_BENCH_INSET, bed / 2);
}
/**
 * COT: its longer side is at least this long, mm (EN 716 covers cots 900-1400mm long inside). It stands with that side
 * on its wall, or end-on, with DEPTH written longer than WIDTH, and is used from one long side.
 */
export const COT_MIN_LENGTH = 900;
/** COT: a long side this close to a bed's side stands against it, a bedside cot reached from the bed, mm. */
export const COT_BESIDE_BED = 50;
/** COT_AT_WINDOW: a cot nearer to a window than this, mm. The advice is RoSPA's; the distance is our judgement, that of a bed's head. */
export const COT_WINDOW_GAP = 300;
export const COT_SOURCE = "a cot for a 600 x 1200mm mattress is about 660 x 1240mm outside, a cot bed for a 700 x 1400mm one 760 x 1450mm, their sides 800-850mm high (IKEA SNIGLAR, SUNDVIK); EN 716 covers cots 900-1400mm long inside. Northern Ireland's housing association guide asks space for a cot in a family home's main bedroom. A bedside cot stands with no gap between it and the bed (BASIS). RoSPA keeps a cot away from radiators and sunny windows, and looped blind cords out of a child's room. None gives the clear floor beside a cot: the 600mm is a bed's";
/**
 * A BED's head is against a window when the window, in the wall at most BED_HEAD_GAP behind the bed's back, runs more
 * than BED_WINDOW_OVERLAP across its width (less is the frame at its edge), mm. Moved to another wall, a bed asks the
 * room BED_FOOT_ROOM past its foot, but for a single bed with no bench there.
 */
export const BED_HEAD_GAP = 300;
export const BED_WINDOW_OVERLAP = 50;
export const BED_FOOT_ROOM = 600;
/** How far a SOFA's corner or chaise reaches from the wall when RETURN is not written, mm. */
export const SOFA_RETURNS = Object.freeze({ CORNER: 1700, CHAISE: 1600 });
/** A WARDROBE shallower than this does not take a coat hanger across, mm. */
export const WARDROBE_MIN_DEPTH = 600;
/** The same in a walk-in wardrobe (a STORAGE room), where an open rail needs no doors to clear and shelves are shallower, mm. */
export const WARDROBE_RAIL_DEPTH = 450;

export const FURNITURE_DEPTHS: Readonly<Record<FurnitureType, number>> = Object.freeze({
  BED: 2000,
  COT: 700,
  DESK: 600,
  CABINET: 600,
  WALL_CABINET: 350,
  SINK: 600,
  FRIDGE: 600,
  OVEN: 600,
  COOKTOP: 600,
  HOOD: 500,
  MIRROR: 25,
  SOFA: 900,
  ARMCHAIR: 850,
  TV_STAND: 450,
  TABLE: 900,
  ISLAND: 900,
  TOILET: 700,
  BIDET: 570,
  SHOWER: 900,
  BATHTUB: 800,
  WARDROBE: 700,
  HOOKS: 100,
  SHOE_BENCH: 350,
  WASHER: 600,
  DISHWASHER: 600,
  LOUNGER: 1900,
  CAR: 5000,
  BENCH: 600,
  HEATER: 450,
  POOL: 4000,
  // A TREE, BUSH or PLANT is round: its DEPTH is always its WIDTH (see ROUND_PLANTS).
  TREE: 0,
  BUSH: 0,
  BARBECUE: 600,
  FLOWERS: 1000,
  FIREPLACE: 500,
  PLANT: 0,
  PLANTER: 300
});

/** Typical widths along the wall, published in the spec so authors do not have to guess. */
export const FURNITURE_TYPICAL_WIDTHS: Readonly<Record<FurnitureType, string>> = Object.freeze({
  BED: `900mm single, 1400-1800mm double, plus ${NIGHTSTAND_WIDTH}mm for each nightstand`,
  COT: "1250mm; a cot bed 1450mm, 760mm deep; end-on to its wall WIDTH=700mm DEPTH=1250mm",
  DESK: "1200-1600mm; \"width\" x \"depth\" is the desktop, a chair is drawn in front of it, so keep about 600mm clear there; TYPE=VANITY, a make-up desk with its mirror, 800-1200mm wide and 450mm deep",
  CABINET: "any; kitchen base units 600mm each; a CORNER one 900-1050mm",
  WALL_CABINET: "any; wall units 300-1000mm each, usually 600mm, in a run over the base units; 300-350mm deep",
  SINK: "600-1000mm; a CORNER sink 900-1050mm, a corner basin 300-450mm",
  FRIDGE: "600-700mm",
  OVEN: "600mm",
  COOKTOP: "600mm, 750-900mm with five zones, 300mm with two; set into a cabinet or an island, or a unit of its own",
  HOOD: "600-900mm (600, 700, 900mm hoods are standard); at least as wide as the oven (hob) or cooktop under it, a chimney hood 450-500mm deep",
  SOFA: "1800-2600mm; a CORNER or CHAISE sofa 2400-3000mm",
  ARMCHAIR: "800-950mm",
  TV_STAND: "1200-2000mm; a low cabinet with the screen standing at its back, about 200mm wider than the screen",
  TABLE: "1200-1800mm; \"width\" x \"depth\" is the tabletop, chairs are drawn around it, one per 650mm on the front and back and one at each end of a table 700mm or more deep; CHAIRS lists the sides; SHAPE=ROUND 900-1500mm across, SHAPE=OVAL 1600-2400mm long; TYPE=COFFEE, a low table for a sofa, 900-1400mm wide and 600mm deep",
  ISLAND: "1200-2000mm; with STOOLS, 600mm of \"width\" a stool",
  TOILET: "360-500mm; a wall-hung one and the boxed-in frame that holds it take 690mm too; TYPE=SQUAT a squat pan 400-450mm wide and 530-630mm long (IS 2556 Orissa pans 580 x 440 and 630 x 450mm), drawn about 100mm off its wall",
  BIDET: "350-370mm; a floor-standing one reaches 550-580mm from its wall, TYPE=WALL_HUNG 530-540mm, or 690mm with the box BOXED=TRUE puts behind it; usually beside the toilet",
  SHOWER: "800-1000mm; a QUADRANT, PENTAGON or CORNER_ENTRY tray 800x800 to 1000x1000 (\"depth\" = \"width\" unless offset), a WALK_IN tray 1200-1700mm",
  BATHTUB: "1500-1800mm; a corner bath (QUADRANT or PENTAGON) 1200-1500mm, as deep as it is wide, or offset about 1500x1000mm with \"depth\" written",
  WARDROBE: `1000-2400mm; never less than ${WARDROBE_MIN_DEPTH}mm deep`,
  HOOKS: "600-1200mm, one hook about every 150mm; a row of coat hooks on a board on the wall, the hooks 1.6m up, so \"depth\" is only the board and hooks",
  MIRROR: "400-1200mm; over a basin about as wide as the basin, 500-900mm, and 800mm tall; TALL=TRUE a full-length mirror 400-600mm wide and 1700mm tall; 20-30mm deep with its frame",
  SHOE_BENCH: "600-1200mm, 600mm a person; a seat 450-500mm high over open shoe shelves, 300-400mm deep",
  WASHER: "600mm",
  DISHWASHER: "450-600mm",
  LOUNGER: "650-750mm; a sun lounger for a terrace",
  CAR: "2000mm across a large SUV, 1800mm a family car, 1700mm a small one, mirrors not counted; it parks nose to its wall, so \"depth\" is its length: 5000mm, a large SUV, without it; 4700mm family, 4200mm small",
  BENCH: "600mm a person; in a sauna two tiers by default (TIERS), 1050mm deep: an upper bench 600mm deep (500-600mm, 600-900mm to lie on) and a lower one 450mm in front of it",
  HEATER: "400-500mm; a sauna heater (stove), only in a sauna",
  POOL: "the water: 6000-10000mm long, 3000-5000mm \"depth\"; a plunge pool 2000-3000mm",
  TREE: "the crown across, by TYPE: deciduous 3000-5000mm a small garden tree (rowan, crab apple), 6000-10000mm a large one (oak, maple); conifer 2500-4000mm; birch 3000-4000mm; fruit 2500-4000mm; palm 3000-5000mm",
  BUSH: "500-1500mm across, any TYPE; a hedge is a row of them",
  BARBECUE: "600mm a kettle grill, 1200-1500mm a gas grill with its side shelves",
  FLOWERS: "any; a flower bed or border, 600-1500mm \"depth\"",
  FIREPLACE: "900-1500mm against a wall, 400-600mm deep with its surround; CORNER=START|END 800-1100mm along each wall, as deep as it is wide; TYPE=FREESTANDING a metal stove 450-700mm wide, 400-550mm deep, standing 300-500mm off its wall (\"padding\")",
  PLANT: "a potted plant, across its leaves, by TYPE: leafy (ficus, monstera) 500-900mm; palm (kentia, areca) 800-1200mm; upright (snake plant, cactus) 300-500mm; flowering (orchid, peace lily) 300-500mm",
  PLANTER: "750-1200mm; a long box of plants, 300-400mm deep, by a wall, along a railing or out in a room as a low divider"
});

/**
 * A width for each piece of furniture, for a tool that places one without being told its WIDTH (plandl.com's editor
 * does): a common size within FURNITURE_TYPICAL_WIDTHS, mm. PlanDL itself never assumes one: WIDTH is required.
 */
export const FURNITURE_DEFAULT_WIDTHS: Readonly<Record<FurnitureType, number>> = Object.freeze({
  BED: 1600,
  COT: 1250,
  DESK: 1200,
  CABINET: 600,
  WALL_CABINET: 600,
  SINK: 600,
  FRIDGE: 600,
  OVEN: 600,
  COOKTOP: 600,
  HOOD: 600,
  MIRROR: 600,
  SOFA: 2000,
  ARMCHAIR: 850,
  TV_STAND: 1600,
  TABLE: 1600,
  ISLAND: 1800,
  TOILET: 600,
  BIDET: 360,
  SHOWER: 900,
  BATHTUB: 1700,
  WARDROBE: 1200,
  HOOKS: 900,
  SHOE_BENCH: 1000,
  WASHER: 600,
  DISHWASHER: 600,
  LOUNGER: 700,
  CAR: 2000,
  BENCH: 1200,
  HEATER: 450,
  POOL: 8000,
  TREE: 4000,
  BUSH: 1000,
  BARBECUE: 600,
  FLOWERS: 2000,
  FIREPLACE: 1200,
  PLANT: 600,
  PLANTER: 900
});

/** Plants are round: WIDTH is how far they spread, and their DEPTH is always their WIDTH. */
export const ROUND_PLANTS: readonly FurnitureType[] = ["TREE", "BUSH", "PLANT"];
/**
 * Plants in pots and boxes, indoors, on a terrace or on a balcony. They like the light and a pot is easily moved, so
 * one may stand in front of a window, however tall it or the glass is.
 */
export const POTTED_PLANTS: readonly FurnitureType[] = ["PLANT", "PLANTER"];
export const POTTED_PLANT_SOURCE = "Gardens Illustrated gives the height and spread of large indoor plants: fiddle leaf fig 1.8 x 1.2m, areca palm 1.8m x 750mm, Sansevieria cylindrica 1.2m x 500mm, Euphorbia trigona 1.8m x 500mm, kentia palm 3 x 2m full grown; the RHS a peace lily 100-500mm high and wide. A planter sold as a room divider, Lechuza's Cararo, is 750 x 300mm and 430mm high. World Market keeps flowers on a dining table under 12in (305mm), so people see each other over them. How tall a plant of each type stands for its width, and how wide the vase is drawn, are our judgement";
/** TABLE FLOWERS=TRUE: the vase of flowers as drawn, mm across, and the most of a narrow top it takes. */
export const TABLE_FLOWERS = Object.freeze({ width: 300, share: 0.45 });

/** How far across the flowers on a table WIDTH x DEPTH are drawn, in the middle of its top, mm. */
export function tableFlowers(width: number, depth: number): number {
  return Math.min(TABLE_FLOWERS.width, Math.min(width, depth) * TABLE_FLOWERS.share);
}
/** TREE: the trunk, a square this wide at the middle of its crown, the only part of it on the ground, mm. */
export const TREE_TRUNK = 400;
/** Plants grow in the ground: on a PLOT, or in a plan's TERRACE TYPE=GARDEN, not in paving or indoors. */
export const GARDEN_PLANTS: readonly FurnitureType[] = ["TREE", "BUSH", "FLOWERS"];
/** What may stand in the garden, on a PLOT's land: plants, and furniture made for outdoors. */
export const GARDEN_FURNITURE: readonly FurnitureType[] = [...GARDEN_PLANTS, "BARBECUE", "LOUNGER", "POOL", "TABLE", "BENCH"];
/** PATH: the least clear width of a path, mm (UK Approved Document M: 900mm for an approach route; US ADA: 36in). */
export const WALKWAY_MIN_WIDTH = 900;
/** GATE: the least width of a gate a car drives through, mm (gate makers ask 10-12ft, 3.0-3.7m, for one car). */
export const DRIVEWAY_GATE_MIN_WIDTH = 3000;
/** PLOT fence: the spacing of its posts as drawn, mm. */
export const FENCE_POST_SPACING = 2400;
/** A basement window's well: how far it reaches out from the wall's outer face, mm (IRC R310.2.3: 36in, 914mm, for an escape window). */
export const WELL_PROJECTION = 1000;
/** How far a well reaches past each side of its window, mm, so light falls on all of the glass. */
export const WELL_MARGIN = 200;
/** WINDOW_WELL_TOO_DEEP: a well deeper than this, ground to floor, lets in little light and needs a ladder, mm. */
export const WELL_MAX_DEPTH = 2000;
/** The retaining walls round a well's three open sides, mm (precast concrete well rings are 80-120mm). */
export const WELL_WALL = 100;
export const BASEMENT_SOURCE = "a basement window lights its room through a window well, a pit dug out of the ground in front of it with retaining walls round it. Its floor is at the sill, 1.1m up, so the whole glass sees the sky; it is 1m out from the wall and 200mm wider than the window on each side. The IRC asks an escape window in a basement bedroom to have its sill at most 44in (1118mm) up and a well at least 36in (914mm) out and 9 sq ft (0.84m²) in area, with a ladder when it is over 44in deep (R310.2); Germany's DIN 4095 and makers' light wells (Lichtschächte) are 400-1000mm deep out from the wall and up to about 1.5-2m deep. Only the storey just below the ground floor can have windows: a storey under it is too deep for a well to reach";
/** The ramp down to a garage in a basement: its slope, rise over length. */
export const RAMP_SLOPE = 0.2;
/** A ramp eases into its slope at the foot, and out of it at the top, over this length at half the slope, mm. */
export const RAMP_EASE = 2000;
/** The level stretch between a ramp's foot and the garage door, with the drain across it, mm. */
export const RAMP_LANDING = 1000;
/** How far a ramp's retaining walls stand clear of the garage door on each side, mm. */
export const RAMP_CLEARANCE = 300;
/** The least width of a ramp, clear between its walls, mm. */
export const RAMP_MIN_WIDTH = 3000;
/** A ramp's retaining walls, mm. */
export const RAMP_WALL = 200;
export const RAMP_SOURCE = "the ramp to a garage in a basement climbs at 20%, the most West Vancouver's Driveway Grades guide allows a house (Australia's AS/NZS 2890.1 allows 25%, and Germany's GarBBAnO § 3 allows bigger garages 15%, so ask what holds locally). A change of slope over 12% grounds a car, so it eases over 2m at each end; it is at least 3m wide, with 300mm from door to wall (City of Ryde DCP 2014, part 8.3), and has a drain at the door (West Vancouver)";
export const PLOT_SOURCE = "a plot is the land, fenced round its edge, with its buildings on it. Its paths are at least 900mm wide (UK Approved Document M asks 900mm clear on an approach route; the US ADA 36in). A gate for a car is at least 3m wide: gate makers ask 10-12ft (3.0-3.7m) clear for one car";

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
   * one end of a single bed, the one with more free wall beside it, as a single bed may stand with its side to a wall,
   * and no front: a wall or a wardrobe may stand at its foot.
   */
  ends?: boolean | "BED";
  /** A COT: only one long side, the front, or end-on to its wall the end with more free floor beside it. */
  longSide?: boolean;
  /** TABLE: the depth on a side without chairs, a walkway past the table; none where a wall is nearer than this. */
  walkway?: number;
  /** The front clearance is at least this wide, centred on the item (the activity space in front of a toilet). */
  minWidth?: number;
  /**
   * The minWidth runs on back beside the item to its wall: strips at both ends, (minWidth - WIDTH) / 2 wide, so the
   * floor is minWidth wide right across it (a squat pan, with knees and elbows beside it; a bidet, sat astride).
   */
  beside?: boolean;
  /** Why the clearance is this deep, for the spec and the defaults page. */
  reason: string;
}

/**
 * TOILET TYPE=SQUAT: a squat pan set flush in the floor, its hooded end toward the wall and a footrest on each side,
 * with the flush cistern high on the wall behind it. Pans are 400-450mm wide and 530-630mm long (India's IS 2556-3
 * Orissa pans 580 x 440 and 630 x 450mm; Cera 510 x 400 to 580 x 440mm; Roca's and SWISH's oriental pans 600 x 450mm),
 * so with the drain and the flush pipe behind it a squat toilet takes the same 700mm from its wall as a seated one. The
 * user squats over it with knees and elbows out beside it and heels at its open end: the floor is kept clear 800mm wide
 * from the wall to 500mm in front of it, 1.2m deep in all.
 */
export const SQUAT_TOILET = Object.freeze({
  /** A typical pan's width, for a tool that places one without a WIDTH, mm. */
  width: 450,
  /** The pan's length on a 700mm DEPTH; it stands at the front of the footprint, the drain and pipe behind it. */
  pan: 600,
  /** The flush cistern on the wall behind it: its bottom and top, mm up, and how far it stands out from the wall. */
  cistern: { bottom: 1500, top: 1850, depth: 160 }
});
export const SQUAT_TOILET_SOURCE = "a squat pan (toilet TYPE=SQUAT) is 400-450mm wide and 530-630mm long: India's IS 2556-3 makes Orissa pans 580 x 440mm and 630 x 450mm, Roca's oriental pans 600 x 450mm. Squatting takes knees and elbows out beside the pan and heels past its open end, so the floor beside it is kept clear too";
/**
 * BIDET: a ceramic bidet, its tap at the back and its drain in the bowl. The default stands on its own foot against the
 * wall; TYPE=WALL_HUNG hangs on it, and with BOXED=TRUE on a steel frame in front of it, boxed in (`frame`). Both are 350-370mm wide, with the tap hole 60-100mm from the wall, the drain
 * 180-255mm and the bowl 250-290mm wide and 350-415mm long. Wall-hung: Duravit 2230150000 and Laufen PRO X H830860
 * 360 x 540mm, Roca Meridian A357745000 360 x 540mm and The Gap 357475 350 x 540mm, Ideal Standard Tesi T350401
 * 360 x 530mm. Floor-standing: Ideal Standard Tesi T350101 360 x 550mm, Duravit D-Code 272310 370 x 570mm, Laufen PRO
 * 832951 360 x 580mm, Duravit DuraStyle 228310 370 x 630mm, and Roca Laura 355394 355 x 530mm, 40mm off its wall and so
 * 570mm from it. Its heights are in heights.ts.
 */
export const BIDET = Object.freeze({
  /**
   * TYPE=WALL_HUNG: how far the bidet reaches out from the wall, or from the face of its box (BOXED=TRUE), mm, and the
   * least a compact one does. A boxed one's DEPTH counts the box too. A floor-standing one's is FURNITURE_DEPTHS.BIDET.
   */
  hungDepth: 540,
  hungMin: 480,
  /**
   * BOXED=TRUE: the box round the frame a wall-hung one hangs on, mm. It stands on the floor against the wall. The
   * steel frames are 500mm wide, 820mm high (the low ones, which go under a window) and 100-131mm deep with their pipes;
   * boards and tiles add about 20mm on each side that shows.
   */
  frame: { width: 540, depth: 150, height: 840 },
  /** The middle of the tap and of the drain, from the wall, and the bowl's width and length, mm, on a 360 x 540mm bidet. */
  tap: 70,
  drain: 220,
  bowl: { width: 280, length: 350 },
  /**
   * The foot of a floor-standing one, mm, on a 360 x 570mm bidet: as narrow as Ideal Standard's and Duravit's (230 and
   * 235mm wide) and as long (425 and 455mm), from the wall out; and how far up its bowl's underside is, in front of the
   * foot and beside it, as Laufen's side view draws it.
   */
  foot: { width: 230, length: 430, top: 215 }
});
/** The box round a BOXED bidet's frame, in its piece's own frame: centred behind it, `a0` to `a1` along the wall, and `depth`. */
export function bidetFrame(width: number, depth: number): { a0: number; a1: number; depth: number } {
  const half = Math.max(BIDET.frame.width, width) / 2;
  // A DEPTH too short for both (BIDET_TOO_SHALLOW) is shared between them.
  return { a0: width / 2 - half, a1: width / 2 + half, depth: Math.min(BIDET.frame.depth, depth / 2) };
}
/**
 * A BIDET's parts in its own frame, `a` along its wall and `d` out from it (from its box, for a BOXED one, whose
 * `depth` here is without it), for both drawings and both kinds: its sides
 * run straight out to `front`, where a half ellipse `front` to DEPTH closes it; the bowl, whose own front is as round;
 * the tap and drain.
 */
export function bidetGeometry(width: number, depth: number): { front: number; bowl: { a0: number; d0: number; a1: number; d1: number; front: number }; tap: number; drain: number } {
  const across = width / 360;
  const out = depth / BIDET.hungDepth;
  const half = BIDET.bowl.width * across / 2;
  const d1 = depth - 40 * out;
  return {
    front: depth - 180 * out,
    bowl: { a0: width / 2 - half, d0: d1 - BIDET.bowl.length * out, a1: width / 2 + half, d1, front: d1 - 140 * out },
    tap: BIDET.tap * out,
    drain: BIDET.drain * out
  };
}
export const BIDET_SOURCE = "a bidet is 350-370mm wide, its rim 385-430mm above the floor. A floor-standing one reaches 550-580mm from its wall, some 630mm (Ideal Standard Tesi 360 x 550mm, Duravit D-Code 370 x 570mm, Roca Laura 355 x 530mm). A wall-hung one (TYPE=WALL_HUNG) reaches 530-540mm out from the finished wall it hangs on, compact ones 480mm, its underside 80-145mm clear of the floor (Duravit, Ideal Standard, Laufen). It is held by bolts in the wall, or with BOXED=TRUE by a steel frame in front of it, boxed in, to line up with a wall-hung toilet beside it. Geberit's Duofix frames for bidets are 500mm wide, 820 or 1120mm high and 100mm deep, under boards and tiles, so the box is drawn 540mm wide, 150mm deep and 840mm high, and \"depth\" is 150 + 540 = 690mm. A wall-hung toilet always has such a box, for its cistern, and takes about 690mm with it. The user of either kind sits astride, so the room is measured from the centreline: US code asks at least 15in (381mm) from there to any fixture or wall and 21in (533mm) clear in front (IRC P2705.1, R307.1), the NKBA 18in (457mm) and 30in (762mm). PlanDL keeps 400mm each side of the centreline and 600mm in front, between the two, the same activity space as a toilet's. Beside a toilet the two spaces may overlap, as clear spaces may (ICC A117.1 305.3), but neither fixture stands in the other's";
/** Kitchen work aisle in front of counters and appliances: about 1m (NKBA asks 42in, 1070mm, for one cook). */
export const KITCHEN_CLEARANCE = 1000;
/**
 * HOOKS: the floor kept free in front of a row of coat hooks, mm. Coats on hooks hang about 300mm out from the wall,
 * and a person needs about 400mm more to stand at them and take one down.
 */
export const HOOKS_CLEARANCE = 700;
/**
 * Furniture that takes no ROTATE, and why: "a mirror hangs on its wall". Every other kind stands loose on the floor and
 * may be turned to any angle.
 */
export const FIXED_FURNITURE: Readonly<Partial<Record<FurnitureType, string>>> = Object.freeze({
  WALL_CABINET: "hangs on its wall",
  HOOD: "hangs on its wall",
  MIRROR: "hangs on its wall",
  HOOKS: "hangs on its wall",
  SINK: "is piped to its wall",
  TOILET: "is piped to its wall",
  BIDET: "is piped to its wall",
  SHOWER: "is piped to its wall",
  BATHTUB: "is piped to its wall",
  WASHER: "is piped to its wall",
  DISHWASHER: "is piped to its wall",
  FRIDGE: "stands square in its row of kitchen units",
  OVEN: "stands square in its row of kitchen units",
  COOKTOP: "stands square in its row of kitchen units",
  HEATER: "is fixed by its wall",
  FIREPLACE: "is fixed by its wall, where its flue runs",
  POOL: "is dug square to its wall",
  CAR: "parks nose to its wall",
  TREE: "is round, so turning it changes nothing",
  BUSH: "is round, so turning it changes nothing",
  PLANT: "is round, so turning it changes nothing"
});
/** Seats that may stand under HOOKS, in their clearance: a bench under a row of coat hooks is the usual hall layout. */
export const UNDER_HOOKS: readonly FurnitureType[] = ["SHOE_BENCH", "BENCH"];
/**
 * Pieces that hang on the wall above the floor: kitchen wall units, a cooker hood and a mirror. They take no floor, so they may
 * hang over any piece below them and stand in its clearance, except tall furniture (TALL_FURNITURE) that reaches up
 * to them, and another piece hung on the wall. Doors still sweep and land under them, and curtains still hang there.
 * A BIDET TYPE=WALL_HUNG hangs too, but just off the floor, so it takes its floor as a toilet does and is not one of
 * these.
 */
export const WALL_HUNG: readonly FurnitureType[] = ["WALL_CABINET", "HOOD", "MIRROR"];
export const WALL_UNITS_SOURCE = "kitchen wall units are 300-350mm deep (US wall cabinets 12in, 305mm; European units 320-370mm with doors) and hang with their underside 500-600mm above the worktop (NKBA asks at least 15in, 380mm; European makers 500-600mm), here 550mm; they are 720mm tall (UK standard units 720mm, IKEA METOD 800mm). A cooker hood is 600-900mm wide and hangs 650mm above the hob (makers ask 650-750mm over a gas hob, 550-650mm over an electric or induction one; NKBA 24-30in, 610-760mm)";
export const MIRROR_SOURCE = "a bathroom mirror hangs over the basin with its bottom 1.1-1.2m up and its top about 1.9-2m, so it shows the face of a tall adult and a child. A full-length mirror is 1.5-1.8m tall, hung 250-350mm off the floor, so it shows a standing person head to foot";
/** HEATER: the safety distance kept free in front of a sauna heater, mm (manuals ask 50-870mm; about 500mm for a usual wall heater). */
export const HEATER_SAFETY_DISTANCE = 500;
/** POOL: the clear deck round the water, mm: 4ft, the width US public-pool codes ask (Idaho, Massachusetts, Oklahoma). */
export const POOL_DECK = 1200;
/** FIREPLACE: the floor kept free in front of it, mm; the hearth (HEARTH_DEPTH) is part of it. */
export const FIREPLACE_CLEARANCE = 900;
/** FIREPLACE: the fireproof hearth in front of the fire, mm deep, and how far it reaches past each side, mm. */
export const HEARTH_DEPTH = 500;
export const HEARTH_SIDE = 150;
/** FIREPLACE TYPE=FREESTANDING: how far a stove stands off its wall when PADDING is not written, mm. */
export const STOVE_PADDING = 300;
/**
 * CHIMNEY and VENT. A chimney's flue is 200mm square in at least 100mm of masonry, so the shaft is at least 400mm each
 * way, its wall counted; a vent channel's is 150mm in 50mm, at least 250mm. Without DEPTH a shaft stands out from its
 * wall as far as it needs to be that deep.
 */
export const SHAFT_SIZES: Readonly<Record<"CHIMNEY" | "VENT", { flue: number; least: number }>> = Object.freeze({
  CHIMNEY: { flue: 200, least: 400 },
  VENT: { flue: 150, least: 250 }
});
/**
 * A chimney's stack: its top at least STACK_ABOVE_EXIT above where it leaves the roof, and STACK_ABOVE_NEAR above any
 * roof within STACK_NEAR of it (NFPA 211's 3-2-10 rule: 3ft above the roof, 2ft above anything within 10ft); no higher
 * above the roof than STACK_SLENDERNESS times its least width without stays (Approved Document A, 4.5W). A vent's
 * stack rises VENT_ABOVE_ROOF above where it leaves the roof.
 */
export const STACK_ABOVE_EXIT = 900;
export const STACK_ABOVE_NEAR = 600;
export const STACK_NEAR = 3000;
/**
 * An upstairs BATHROOM or WC over a wet room below, or within this of one, mm: its soil pipe drops straight down the
 * stack, or runs a short way in the floor or a wall to it, instead of across the ceiling of a dry room (a convention of
 * plumbing: short drains, few boxed-in pipes).
 */
export const WET_STACK_REACH = 1000;
export const STACK_SLENDERNESS = 4.5;
export const VENT_ABOVE_ROOF = 500;
export const CHIMNEY_SOURCE = "a fireplace keeps a hearth of fireproof floor 500mm deep in front of its fire and 150mm past each side (Approved Document J, 2.25; IRC R1001.10 asks 16in, 406mm, in front and 8in, 203mm, at the sides), and anything that burns about 900mm from the fire (stove manuals ask 36in, 914mm, in front). A flue for an open fire is at least 200mm across (J, 2.18), in at least 100mm of masonry (J, 2.20), so a chimney is at least 400mm each way; a vent channel 150mm, so 250mm. A chimney's top is at least 900mm above where it leaves the roof and 600mm above any part of the building within 3m (NFPA 211 and IRC R1003.9, the 3-2-10 rule: 3ft, 2ft, 10ft), and stands no more than 4.5 times its least width above the roof without stays (Approved Document A, 2C29: 4.5W). A vent stack rises 500mm above the roof (SP 60.13330, 6.6.16, for a shaft beside the ridge)";

/** BARBECUE: how far anything that burns keeps from it on every side, mm (Weber's manuals: 24in, 610mm). */
export const BARBECUE_CLEARANCE = 600;
/** BARBECUE: how far it stands from the house's outer walls, mm: 10ft, as fire codes ask at flats and fire services advise at houses. */
export const BARBECUE_HOUSE_DISTANCE = 3000;
/** TV_STAND: how deep the viewing zone in front of it is, mm. */
export const TV_VIEWING_CLEARANCE = 1200;
/** A bathroom or utility basin needs less room than a kitchen sink. */
export const BASIN_CLEARANCE = 700;
/**
 * Beds at least this wide are doubles and need a clearance on both long sides: the narrowest standard double is 1350mm
 * (UK 4ft 6in, US full 54in). A 1200mm bed, a small double, suits one sleeper, or two now and then (the National
 * Bed Federation's Bed Advice), and may stand with its side against a wall. 1300mm lies between them.
 */
export const DOUBLE_BED_WIDTH = 1300;
/**
 * A BEDROOM by the beds in it: a double (a bed DOUBLE_BED_WIDTH or wider, or two beds) or a single, as the UK's
 * nationally described space standard sizes them. One double bedroom of a home is wider than the others: `main`.
 */
export const BEDROOM_SIZES = Object.freeze({ single: { area: 7.5e6, width: 2150 }, double: { area: 11.5e6, width: 2550, main: 2750 } });
export const BEDROOM_SOURCE = "the UK's nationally described space standard (DCLG, 2015), 10(c)-(e): a single bedroom 7.5 m² and 2.15m wide, a double or twin 11.5 m² and 2.55m, one double of a home 2.75m";
/** TABLE: one chair per this much WIDTH, on the front and on the back. */
export const TABLE_CHAIR_SPACING = 650;
/** TABLE without CHAIRS: a table at least this deep also seats one at each end. */
export const TABLE_END_CHAIR_DEPTH = 700;
/**
 * TABLE TYPE=COFFEE: a low table for a sofa, without chairs. `depth` is its DEPTH when none is written, an oval one's
 * too, and `width` a common WIDTH for a tool that places one. Guides make it 18-30in deep (457-762mm: World Market,
 * Castlery) and about two-thirds of its sofa's length; IKEA's rectangular ones are 900 x 550 to 1300 x 650mm, its round
 * ones 700 and 750mm across, its oval ones 1100 x 680 and 1800 x 590mm. Its height is COFFEE_TABLE_HEIGHT.
 */
export const COFFEE_TABLE = Object.freeze({ width: 1100, depth: 600 });
/**
 * DESK TYPE=VANITY: a vanity desk, also called a make-up desk or a dressing table: a small desk with an oval
 * mirror standing on it. `depth` is its DEPTH when none is written, and `width` a common WIDTH for a tool that places one.
 * Its top is as high as any DESK's, 750mm.
 *
 * The desk. IKEA gives (W x D, top) HEMNES 1000 x 500, 744mm; GRÅFJÄLLET 1000 x 420, 760mm; SYVDE 1003 x 482
 * and MALM 1200 x 410, both 780mm, without a mirror; BRIMNES, the smallest, 700 x 420, 770mm. Hollywood Mirrors'
 * guide calls 700-800 wide small and 1000-1200 medium, and a typical top 400-500 deep; 450mm is the middle of that.
 *
 * The mirror. HEMNES's is oval, 494mm wide, and ends 1583mm up; GRÅFJÄLLET's is 360mm wide and ends 1350mm up. Selis Home's guide
 * starts the glass 150-250mm above the top, clear of the bottles on it, and puts a seated adult's eyes 1150-1250mm up
 * (Aaditya Interior the same). Ours is oval, 400mm wide, and runs from 900 to 1450mm up, so its middle is at 1175mm.
 * That width and that top, each between IKEA's two, and `share`, the most of a narrow desk's WIDTH the mirror takes, are
 * our judgement. Its thickness is a MIRROR's.
 */
export const VANITY_DESK = Object.freeze({
  width: 1000,
  depth: 450,
  mirror: Object.freeze({ width: 400, share: 0.6, depth: FURNITURE_DEPTHS.MIRROR, bottom: 900, top: 1450 })
});
export const VANITY_SOURCE = "a dressing table is 1000-1200mm wide and 400-500mm deep (Hollywood Mirrors' guide), its top 740-780mm up (IKEA) and its mirror 360-490mm wide, ending 1350-1580mm up (IKEA GRÅFJÄLLET and HEMNES, whose mirror is oval)";

/** Where a vanity desk's mirror stands on it: from a0 to a1 along the desk, centred, and from its back, 0, to `d`; mm. */
export function vanityMirror(width: number): { a0: number; a1: number; d: number } {
  const { mirror } = VANITY_DESK;
  const across = Math.min(mirror.width, width * mirror.share);
  return { a0: (width - across) / 2, a1: (width + across) / 2, d: mirror.depth };
}
/** A coffee table (TYPE=COFFEE, or a TABLE with CHAIRS=[]) stands at least this far from the SOFA or ARMCHAIR it serves, mm: our lower limit, a little under the 14-18in (356-457mm) Homes & Gardens suggests, a rule of thumb, not a standard. */
export const COFFEE_TABLE_GAP = 300;
/** A table's side without chairs this close to another piece is pushed up against it, and nobody walks between them, mm. */
export const TABLE_PUSHED_AGAINST = 50;
/** SHOWER, BATHTUB with a straight front: this much of the front's width kept free is enough to step out, mm. */
export const STEP_OUT_WIDTH = 700;
/** A double BED's side: this much of its length kept free is enough to get in and out and make it, mm; the rest may stand beside a wardrobe or a desk. Our judgement, not a published figure. */
export const DOUBLE_BED_ACCESS_WIDTH = 1200;
/** On a short double bed, this much at its head is never asked for: a nightstand and the pillow end, mm. */
export const BED_SIDE_HEAD = 650;
/** A BED's side to a wall: `check` warns only below this, mm. The UK's Housing Quality Indicators (HQI v4) ask 400mm beside a bed to make it; Approved Document M 750mm in an accessible home. */
export const BED_SIDE_WALL_MIN = 450;
/** A DESK: this much of its width kept free in front is enough for the one chair, mm. HQI: 700mm to sit and work at a desk. */
export const DESK_ACCESS_WIDTH = 700;
/** A LOUNGER is got onto from one long side with this much of its length free, mm. Our judgement, not a published figure. */
export const LOUNGER_ACCESS_WIDTH = 1000;
/** A single BED's side, and a COT's: this much of its length kept free is enough to get in and out, mm; a desk may stand beside the rest. Our judgement, not a published figure. */
export const BED_ACCESS_WIDTH = 800;
/** A sauna BENCH: this much of its length kept free in front is enough to get on and off it, one person's width on a bench, mm; the heater may stand before the rest. Our judgement, not a published figure. */
export const BENCH_ACCESS_WIDTH = 600;
/** A TABLE's side with chairs: with this much behind it people still edge past a seated diner, mm (NKBA: at least 36in, 914mm, to edge past and 44in to walk past). `check` recommends the whole clearance and warns below this. */
export const SEATED_PASS_MIN = 900;
/** The same with a wall behind it, where nobody has to walk past: room to push the chair back and sit down, mm (HQI v4: 700mm; NKBA: 32in, 813mm). Kitchen units keep it to a table's chairs as well, which are pushed in while someone cooks. */
export const CHAIR_PULL_OUT = 750;
/** A coffee table no bigger than this each way is a side table, which stands right beside its seat, mm. */
export const SIDE_TABLE_MAX = 600;
/** A TV_STAND at the foot of a bed keeps a walkway to it, not the viewing zone of a seat, mm: the screen is watched from the pillows. */
export const TV_BED_CLEARANCE = 600;
/** CABINET outside a kitchen, living or dining room: to stand and open it, mm; KITCHEN_CLEARANCE is a work aisle. HQI v4 asks 700mm in front of storage. */
export const STORAGE_CLEARANCE = 700;
/** The rooms where a CABINET is a kitchen's or stands in one with it, and keeps KITCHEN_CLEARANCE. */
export const WORKTOP_ROOMS: readonly RoomType[] = ["KITCHEN", "LIVING", "DINING"];
/** What pokes into a piece's clearance no wider than `width` and no nearer than `gap` is walked round, mm: a chair's corner at the end of a run of cabinets, a thin post behind a table. Our judgement, not a published figure. */
export const CLEARANCE_CORNER = Object.freeze({ width: 300, gap: 700 });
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

/** TOILET TYPE=SQUAT: 500mm in front, and 800mm wide, centred, from the wall to the front of that, beside the pan too. */
export const SQUAT_TOILET_CLEARANCE: Readonly<ClearanceRule> = Object.freeze({
  depth: 500,
  front: true,
  minWidth: 800,
  beside: true,
  reason: "in front and beside it, 800mm wide, centred, from the wall to 500mm in front: room to squat, knees and elbows out beside the pan, heels past its open end"
});

export const FURNITURE_CLEARANCES: Readonly<Record<FurnitureType, ClearanceRule>> = Object.freeze({
  BED: { depth: 600, front: true, ends: "BED", reason: "at the foot and on both sides of a double bed (\"width\" 1300mm or more), to walk round it and make it; a single bed only along its freer side, 800mm of it" },
  COT: { depth: 600, front: true, longSide: true, reason: "along one long side, to lift the child out, and 800mm of it is enough; none for a cot with a long side right against a bed's side" },
  DESK: { depth: 900, front: true, reason: "in front, to pull out the chair and stand up" },
  CABINET: { depth: KITCHEN_CLEARANCE, front: true, reason: `in front: the kitchen work aisle; ${STORAGE_CLEARANCE}mm outside a KITCHEN, LIVING or DINING room` },
  WALL_CABINET: { depth: 0, front: false, reason: "none: it hangs on the wall over the worktop, and the base units under it keep the work aisle" },
  SINK: { depth: KITCHEN_CLEARANCE, front: true, reason: `in front: the kitchen work aisle; ${BASIN_CLEARANCE}mm for a basin in a BATHROOM, WC or UTILITY room` },
  FRIDGE: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and the work aisle" },
  OVEN: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and the work aisle" },
  COOKTOP: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, to stand and cook, and the work aisle" },
  HOOD: { depth: 0, front: false, reason: "none: it hangs on the wall over the oven or cooktop, whose work aisle serves it" },
  SOFA: { depth: 600, front: true, reason: "in front, for legs and to stand up" },
  ARMCHAIR: { depth: 600, front: true, reason: "in front, for legs and to stand up" },
  TV_STAND: { depth: TV_VIEWING_CLEARANCE, front: true, reason: "in front: the viewing zone, so nothing stands between the screen and the seats and no seat is closer than about 1.6m to the screen; a sofa facing it usually sits 2-3m from the screen; a coffee table (table TYPE=COFFEE) may stand there" },
  TABLE: { depth: 1100, front: true, back: true, ends: true, walkway: 700, reason: "on every side of the top that has chairs: 750mm to pull a chair out and sit, and room to walk behind it (NKBA asks 44in, about 1100mm, to pass a seated diner); 700mm on a side without chairs, a walkway past it, unless a wall is nearer than that (CHAIRS=[FRONT,START,END] for a table against its wall) or the side is pushed against another piece; round a ROUND or OVAL top, a ring just as deep" },
  ISLAND: { depth: KITCHEN_CLEARANCE, front: true, back: true, reason: "on both long sides: the work aisles; 1100mm on the side with STOOLS, to sit and walk past behind the sitters (NKBA asks 44in)" },
  // The IRC (P2705.1) asks 15in, 381mm, from a toilet's centreline to each side: 762mm in all.
  TOILET: { depth: 600, front: true, minWidth: 760, reason: `in front, at least 760mm wide, centred: the activity space; TYPE=SQUAT ${SQUAT_TOILET_CLEARANCE.depth}mm in front, and 800mm wide, which runs back beside the pan to the wall, to squat with knees and elbows out` },
  BIDET: { depth: 600, front: true, minWidth: 800, beside: true, reason: "in front and beside it, 800mm wide, centred, from the wall to 600mm in front: room to sit astride it, facing its tap or away" },
  SHOWER: { depth: 700, front: true, reason: "in front, to step out and dry off: 700mm of its width free, or of an open end, is enough; a shaped enclosure (QUADRANT, PENTAGON, CORNER_ENTRY, WALK_IN) keeps a smaller space in front of its entry instead" },
  BATHTUB: { depth: 700, front: true, reason: "along the front, to step out and dry off: 700mm of its length free, or of an open end, is enough; a corner bath (QUADRANT, PENTAGON) a 700x700mm square in front of the middle of its front, turned to face it, or 700mm free straight out from its front or its open end" },
  // HQI v4 asks 700 x 1100mm to dress and 700mm before storage; makers advise 900-1000mm for hinged doors.
  WARDROBE: { depth: 700, front: true, reason: "in front, to stand at it and dress; plan 900mm before hinged doors" },
  MIRROR: { depth: 0, front: false, reason: "none: it hangs flat on the wall and takes no floor, so it hangs over a sink (basin), a cabinet or a desk, whose floor in front serves it" },
  HOOKS: { depth: HOOKS_CLEARANCE, front: true, reason: "in front: coats hang about 300mm out from the wall, and you stand in front of them to take one; a SHOE_BENCH or bench may stand under the hooks, on the same wall, and in this clearance" },
  SHOE_BENCH: { depth: 600, front: true, reason: "in front, for legs and to bend down to your shoes" },
  WASHER: { depth: 900, front: true, reason: "in front, for the open door and to load it" },
  DISHWASHER: { depth: KITCHEN_CLEARANCE, front: true, reason: "in front, for the open door and to load it" },
  LOUNGER: { depth: 600, front: false, ends: true, reason: "beside it, to get on and off: 1000mm of one long side is enough" },
  CAR: { depth: 700, front: false, back: true, ends: true, reason: "beside both long sides where the doors open, to get in and out, and across its nose, between it and its wall, to walk round it; nothing behind its tail, where it drives in" },
  BENCH: { depth: 600, front: true, reason: "in front, for legs and to stand up; in front of a sauna bench's lowest tier, to sit there with your feet down and to step up" },
  HEATER: { depth: HEATER_SAFETY_DISTANCE, front: true, reason: "in front: the heater's safety distance, kept free of benches and anything else that burns; heaters ask 50-870mm, so write \"clearance\" from your heater's manual" },
  POOL: { depth: POOL_DECK, front: true, ends: true, reason: "a deck on the front and at both ends, with the corners: public-pool codes ask 4ft (1.2m) of clear deck round the water; none behind it, so it may stand against a wall" },
  TREE: { depth: 0, front: false, reason: "none: its crown is overhead and only its trunk stands on the ground, so furniture may stand under it, but not a barbecue" },
  BUSH: { depth: 0, front: false, reason: "none" },
  BARBECUE: { depth: BARBECUE_CLEARANCE, front: true, back: true, ends: true, reason: "on every side, with the corners: anything that burns keeps 600mm away (Weber's manuals: 24in, 610mm), a house wall, a bush or a tree's crown included, and the cook stands in front" },
  FLOWERS: { depth: 0, front: false, reason: "none" },
  FIREPLACE: { depth: FIREPLACE_CLEARANCE, front: true, reason: `in front: the hearth, ${HEARTH_DEPTH}mm of fireproof floor before the fire, and room beyond it so nothing that burns stands within about 900mm of the flames (a stove's manual asks 36in, 914mm, to anything combustible in front); a corner fireplace keeps it in front of the middle of its front` },
  PLANT: { depth: 0, front: false, reason: "none" },
  PLANTER: { depth: 0, front: false, reason: "none" }
});

/** A piece's clearance rule: its type's, or for a squat toilet SQUAT_TOILET_CLEARANCE. */
export function clearanceRule(item: { type: FurnitureType; toiletType?: ToiletType }): ClearanceRule {
  return item.type === "TOILET" && item.toiletType === "SQUAT" ? SQUAT_TOILET_CLEARANCE : FURNITURE_CLEARANCES[item.type];
}

/**
 * Saunas. A sauna seats about one person per 600mm of bench, on benches in tiers (SAUNA_BENCH): an upper bench
 * 500-600mm deep (Harvia's interiors use 500 or 600mm) and a lower one 400-500mm deep in front of it, 350mm where space
 * is tight. The heater keeps a safety distance in front, free of the benches, as its manual gives: 50-870mm depending on
 * the model, about 500mm for a usual 6-9kW wall heater.
 */
export const SAUNA_SOURCE = "a sauna seats one person per 600mm of bench. Its benches step down from the wall in two tiers, often three: an upper bench 500-600mm deep (Harvia; 600-900mm to lie on), its top about 1-1.1m up with the ceiling 1.1-1.2m above it (Harvia: at most 1.2m), and a lower bench 400-500mm deep (guides allow 14in, about 350mm, where space is tight) about 410-460mm below it. The heater's safety distance is 50-870mm depending on the model, 500mm here. The smallest home saunas, for two, are about 1.2 x 1.5m";

/** BENCH TIERS: at most this many tiers of benches, an upper bench, a lower bench and a footstep. */
export const MAX_BENCH_TIERS = 3;
/**
 * A sauna's benches in tiers (BENCH TIERS), from the wall out: the upper bench, where the heat is, then a lower bench in
 * front of it, where bathers on the upper one put their feet and from which they climb up, and with three tiers a
 * footstep in front of that. Harvia makes upper benches 500 or 600mm deep and lower ones from 400mm; guides ask at
 * least 500mm (20in) to sit on the upper bench and 600mm or more to lie on it, and 400-500mm for a lower one, or 14in
 * (about 350mm) where space is tight, as it is more of a step. A BENCH's DEPTH covers every tier: the lower tiers keep
 * their depths here and the upper bench takes the rest, down to its least; then the lower tiers give way, to theirs.
 */
export const SAUNA_BENCH = Object.freeze({
  /** The upper bench's usual depth, and the least to sit on, mm. */
  upper: 600,
  upperMin: 500,
  /** The tiers in front of it, from the wall out: the lower bench, then a footstep, mm deep. */
  lower: [450, 400] as readonly number[],
  /** The least depth of each of those, mm. */
  lowerMin: 350,
  /** How many tiers a BENCH in a SAUNA has when TIERS is not written. */
  tiers: 2
});

/** How many tiers a BENCH has: TIERS as written, else 2 in a SAUNA and 1 anywhere else. Other furniture has one. */
export function benchTiers(type: FurnitureType, written: number | undefined, roomType: RoomType | undefined): number {
  if (type !== "BENCH") return 1;
  return written ?? (roomType === "SAUNA" ? SAUNA_BENCH.tiers : 1);
}

/** The depth of the tiers in front of a tiered bench's upper one, together, mm: 0 for a bench of one tier. */
export function lowerTiersDepth(tiers: number): number {
  return SAUNA_BENCH.lower.slice(0, Math.max(0, tiers - 1)).reduce((sum, depth) => sum + depth, 0);
}

/** The least DEPTH of a sauna bench with this many tiers, every tier at its least, mm (BENCH_TOO_SHALLOW below it). */
export function leastBenchDepth(tiers: number): number {
  return SAUNA_BENCH.upperMin + SAUNA_BENCH.lowerMin * Math.max(0, tiers - 1);
}

/**
 * A piece's DEPTH when none is written: FURNITURE_DEPTHS, for a bench in tiers the depth of all its tiers, and for a
 * wall-hung bidet its own, with the box behind a BOXED one. For a coffee table it is COFFEE_TABLE.depth, and for any
 * other OVAL table OVAL_TABLE_DEPTH; a ROUND one is as deep as it is wide. For a vanity desk it is VANITY_DESK.depth.
 */
export function defaultDepth(type: FurnitureType, tiers = 1, kind: { bidetType?: BidetType; boxed?: boolean; tableType?: TableType; shape?: TableShape; deskType?: DeskType } = {}): number {
  if (type === "BIDET" && kind.bidetType === "WALL_HUNG") return BIDET.hungDepth + (kind.boxed ? BIDET.frame.depth : 0);
  if (type === "TABLE" && kind.tableType === "COFFEE") return COFFEE_TABLE.depth;
  if (type === "DESK" && kind.deskType === "VANITY") return VANITY_DESK.depth;
  if (type === "TABLE" && kind.shape === "OVAL") return OVAL_TABLE_DEPTH;
  return type === "BENCH" && tiers > 1 ? SAUNA_BENCH.upper + lowerTiersDepth(tiers) : FURNITURE_DEPTHS[type];
}

/**
 * The depth of each tier of a bench DEPTH deep, from the wall out: the lower tiers keep theirs (SAUNA_BENCH.lower) and
 * the upper bench takes the rest. Where that would leave it less than its least, it keeps that and the lower tiers give
 * way together, down to theirs. On a bench too shallow even for that (BENCH_TOO_SHALLOW), every tier gives way in step.
 */
export function benchTierDepths(depth: number, tiers: number): number[] {
  if (tiers <= 1) return [depth];
  const lower = SAUNA_BENCH.lower.slice(0, tiers - 1);
  const { upperMin, lowerMin } = SAUNA_BENCH;
  const rest = depth - lowerTiersDepth(tiers);
  if (rest >= upperMin) return [rest, ...lower];
  const least = leastBenchDepth(tiers);
  if (depth >= least) {
    const share = (depth - least) / (upperMin + lowerTiersDepth(tiers) - least);
    return [upperMin, ...lower.map((tier) => lowerMin + (tier - lowerMin) * share)];
  }
  const scale = depth / least;
  return [upperMin * scale, ...lower.map(() => lowerMin * scale)];
}

/**
 * Carports and cars. A CAR is a large SUV, 2m across without mirrors and, without DEPTH, 5m long; family
 * cars are smaller (VW Golf 4.28 x 1.79m, Toyota RAV4 4.60 x 1.86m, Skoda Octavia 4.69 x 1.83m). A carport less than
 * 5.8m deep parks a shorter car, 800mm less than its depth: 4.7m in the least one, 5.5m; and one less
 * than 3.4m across a narrower one, with 700mm beside it, but never under 1.8m. A carport for one needs room beside it to open the doors and
 * to walk past its nose: US carport guidance gives 10 x 18ft (3.05 x 5.5m) as the least for one car and 3 x 6m as
 * usual, the UK's Manual for Streets (DfT 2007) asks 3.0 x 6.0m inside a garage, which is closed on both sides, and
 * the UK's 2.4 x 4.8m parking bay is the floor a car takes with no room beside it to open the doors.
 */
export const CARPORT_SOURCE = "a car is a large SUV, 2m across without mirrors and, without \"depth\", 5m long; a family car is smaller (VW Golf 4.28 x 1.79m, Skoda Octavia 4.69 x 1.83m), and a carport less than 3.4 x 5.8m parks one. It keeps 700mm beside its doors on each long side to open them (guidance asks 600-900mm) and 700mm across its nose to walk round it. One car needs a carport at least 3.0 x 5.5m inside (US carport guidance, 10 x 18ft; 3 x 6m is usual). Two cars side by side need 5.5m across: two 1.8m cars, 700mm between them, which their doors share, and 600mm to each outer edge, as one has in a 3m carport (the smallest double carports sold in the US are 18ft, 5.49m, across); from 6.1m (20ft) they are 2m SUVs with 700mm on every side. A garage, closed at the sides, needs 3.0 x 6.0m (UK Manual for Streets, 2007)";
/**
 * CAR: the stretch of each long side its doors open over, as shares of its length from the nose. Front doors start
 * just behind the front wheel arch, 27% of the way back (1.35m on a 5m car), and rear doors end just ahead of the rear
 * one, 73% of the way back (3.65m): a front door about 1.25m long and a rear one about 1.05m, as on a large SUV.
 */
export const CAR_DOOR_SPAN = Object.freeze({ from: 0.27, to: 0.73 });
/** The least inside size of a carport for one car, narrow side x long side, mm. */
export const CARPORT_MIN_SIZE = Object.freeze({ narrow: 3000, long: 5500 });
/**
 * The least carport that parks two cars side by side, mm: `across` its way in, `deep` from it to the back. Two 1.8m
 * family cars with 700mm between them, which their doors share, and 600mm to each outer edge, as one has in a 3m
 * carport; and as deep as one car asks. From 6.1m across they are two 2m SUVs with 700mm on every side. Two is the most.
 */
export const CARPORT_TWO_CARS = Object.freeze({ across: 5500, deep: CARPORT_MIN_SIZE.long });
/** A carport post: a square this wide, standing inside the carport flush with its edges, mm (timber 120mm, steel 100mm). */
export const CARPORT_POST = 120;
/** The longest span between carport posts along an open edge, mm: a single carport up to 6m long stands on four corner posts. An edge with a COLUMN on its grid line rests on its columns instead. */
export const CARPORT_POST_SPACING = 6000;
/** A carport needs a way in this wide, clear between its posts, on an edge to the outside, mm (a 2.4m parking bay; single garage doors are 2.25-2.4m). */
export const CARPORT_MIN_ENTRY = 2400;

/**
 * Covered terraces: a ROOF OVER line puts a roof on posts over a terrace, a veranda, a covered patio or a porch. Without
 * TYPE it is a lean-to, a SHED roof falling away from the house wall it is fixed to, at 10° (the ROOF line's shed pitch;
 * metal and polycarbonate veranda sheets ask at least 5°, interlocking tiles about 15°). Its eaves stand 300mm out past
 * the terrace's ground, clear of the posts and columns, as the house's stand out past its walls; less than the house's
 * 400mm because they are low, and the further out, the lower they come. A FLAT one ends over the posts, as a carport's
 * does. Its posts are a carport's, closer: a timber veranda beam spans about 3-4.5m between posts (a 190 x 45mm pair about 3.6m), so no span is longer than 4.5m.
 * An edge with a COLUMN on its grid line rests on the plan's columns instead, however far apart, with a post only at an
 * end that has neither a column nor a wall.
 */
export const TERRACE_ROOF_TYPE = "SHED";
/**
 * ROOF OVER: how far a sloping roof reaches past the edge of the terrace's ground without OVERHANG, mm. A FLAT one, and one
 * that meets another covered terrace, ends at its ground.
 */
export const TERRACE_ROOF_OVERHANG = 300;
/** The longest span between the posts of a covered terrace's roof along an open edge, mm. */
export const TERRACE_POST_SPACING = 4500;
export const TERRACE_ROOF_SOURCE = "a roof \"over\" a terrace covers it with a roof on posts: without a \"type\" a lean-to, one shed slope at 10° falling away from the house wall it is fixed to (metal and polycarbonate veranda sheets ask at least 5°, interlocking tiles about 15°). Its eaves stand 300mm out past the terrace's ground, so rain drips clear of the posts; less than the house's 400mm, because low eaves come lower the further out they reach. A flat one ends over its posts, as a carport's. Posts are 120mm square, at the ends of each open edge and no more than 4.5m apart (a timber veranda beam spans about 3-4.5m); an edge with a column on it rests on its columns instead. In the 3D view its eaves are 2.4m up, the height of a carport's roof and of a usual patio cover (8ft); a lean-to keeps 50mm under the house's eaves, or 150mm under the sills of the windows above, by bringing its eaves down to 2.1m, the height of a door, and then by flattening";

/**
 * Gardens. A TREE is drawn as its crown, WIDTH across; only its trunk stands on the ground. A BARBECUE keeps anything
 * that burns 600mm away: Weber's manuals ask that no combustible material be within 24in (610mm) of the grill. The US
 * fire codes (IFC 308.1.4, NFPA 1) keep open-flame cooking 10ft (3m) from combustible construction, but not at one- and
 * two-family houses. Tree roots reach out about as far as the tree is tall: on shrinkable clay NHBC Standards 4.2 deepens
 * foundations within 1.25 times the mature height of a high-water-demand tree (oak, poplar, willow).
 */
export const GARDEN_SOURCE = "a tree is drawn as its crown, \"width\" across, and only its 400mm trunk stands on the ground. A barbecue keeps anything that burns 600mm away on every side: Weber's manuals ask no combustible material within 24in (610mm); US fire codes (IFC 308.1.4, NFPA 1) keep open-flame cooking 10ft (3m) from combustible construction at flats, and fire services advise the same at houses, which the codes exempt: so a barbecue stands 3m from the house's outer walls, where its smoke and heat stay out of the windows and off the wall. Tree roots reach about as far as the tree is tall: on clay soils NHBC Standards 4.2 deepens foundations within 1.25 times the mature height of a thirsty tree (oak, poplar, willow), so plant big trees well away from the house";

/** POOL: how far each entry step reaches into the water, and how many steps are drawn, mm. */
export const POOL_STEP = 300;
export const POOL_STEPS = 3;
export const POOL_SOURCE = "a pool is the water. It keeps a 1.2m deck clear on its front and at both ends, with the corners: US public-pool codes ask a continuous deck at least 4ft (1.2m) wide (Idaho 16.02.14, Massachusetts 105 CMR 435.13, Oklahoma 310:315-7-6), and a home pool should keep at least as much where people walk. It keeps none behind it, so it may stand against a wall; outdoors, paving (a terrace or walkway) reaches as far as the deck on every side not against a wall, so the water's edge can be walked round and nobody steps out onto grass (a convention: coping and a walkway all round). CLEARANCE= sets the deck";

/**
 * Garages and garage doors. One family car in a garage needs the car (1.8m) plus 700mm beside each side to open its doors,
 * 3.2m (a 2m wide SUV 3.4m), and 6.0m of length (the UK's Manual for Streets, DfT 2007, asks at least 3.0 x 6.0m inside). Garage doors
 * come in single doors 2.4m wide and double doors 4.8m wide, 2.1m high (Australia and New Zealand; US singles are
 * 8-9ft, 2.44-2.74m, doubles 16ft, 4.88m); a single door narrower than 2.4m leaves too little room past the mirrors.
 */
export const GARAGE_MIN_SIZE = Object.freeze({ narrow: 3200, long: 6000 });
/** A garage door this wide, clear, takes one car, mm. */
export const GARAGE_DOOR_MIN_WIDTH = 2400;
/** How tall a garage door is, mm: it sets how far the open door reaches under the ceiling. */
export const GARAGE_DOOR_HEIGHT = 2100;
/** A ROLLER door's drum (coil box) over the opening: how deep it is from the wall, mm. */
export const GARAGE_DOOR_DRUM = 300;
/** A TILT door: the share of its height that swings out past the wall as it opens (a canopy door), mm. */
export const GARAGE_DOOR_TILT_OUT = 1 / 3;
export const GARAGE_SOURCE = "one car in a garage needs 3.2 x 6.0m inside: 1.8m for a family car, 700mm beside each side to open its doors, and room to walk round it; a 2m wide SUV needs 3.4m (the UK's Manual for Streets, DfT 2007, asks at least 3.0 x 6.0m). Garage doors are 2.4m wide for one car and 4.8m for two, 2.1m high (the usual sizes in Australia and New Zealand; US doors are 8-9ft, 2.44-2.74m, and 16ft, 4.88m); a single door under 2.4m leaves too little room past the mirrors";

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
export const SHOWER_SHAPE_SOURCE = "BS 6465-2 gives a shower a 900 x 700mm activity space and lets it be moved off the centre line and turned to suit the entry; 700mm is the usual clear depth in front of a shower door, 600mm the least";

/**
 * The shower enclosures besides the plain front-entry tray, with the activity space in front of each one's entry.
 * QUADRANT, PENTAGON and CORNER_ENTRY stand in a room corner and are entered across it, so they need floor in front of
 * that corner only; WALK_IN is entered at one end, beside its screen.
 */
export const SHOWER_SHAPE_RULES: Readonly<Record<ShowerShape, ShowerShapeRule>> = Object.freeze({
  QUADRANT: { sizes: "800x800, 900x900, 1000x1000; offset 1000x800, 1200x800, 1200x900", width: 700, depth: 700, reason: "a square in front of the curved door, turned to face it" },
  PENTAGON: { sizes: "800x800, 900x900, 1000x1000; offset 1200x900", width: 700, depth: 700, reason: "a square in front of the diagonal door, turned to face it" },
  CORNER_ENTRY: { sizes: "760x760, 800x800, 900x900, 1000x1000", width: 700, depth: 700, reason: "a square in front of the outer corner, where the two sliding doors meet, turned to face it" },
  WALK_IN: { sizes: "1200x800, 1400x900, 1600x900, 1700x800", width: WALK_IN_ENTRY, depth: 700, reason: "in front of the open entry beside the screen, exactly as wide as it: a third of the tray's \"width\", never under 500mm" }
});

/** A WARDROBE end this close to a wall, but not against it, leaves a gap too narrow to use; check warns below it, mm. */
export const WARDROBE_WALL_GAP = 150;
/** A kitchen unit this close to a wall, a wardrobe or the next unit, but not against it, leaves a slot too narrow to use, mm. */
export const UNIT_GAP = 150;
/** A slot no wider than this is a joint or a rounding, mm. */
export const UNIT_GAP_MIN = 10;
/** A unit whose back stands further than this from its wall is not part of the run along it, mm. */
export const UNIT_AT_WALL = 60;
/** The slot beside a unit is measured this far in from its back and its front, so that a skew corner is not one, mm. */
export const UNIT_GAP_EDGE = 60;
/** A fridge may keep this much air beside it, mm. */
export const FRIDGE_AIR = 50;
/** At the top of outside steps this much of the edge stays clear to walk on and off, or all of narrower steps, mm. */
export const STEPS_WAY = 900;
/** How far in from the top of outside steps the floor stays clear, mm. */
export const STEPS_CLEAR = 700;
/** How much less than STEPS_WAY passes, mm: a piece's corner is stepped past. */
export const STEPS_TOUCH = 60;
/** An outside step's tread is this deep, mm. */
export const OUTSIDE_TREAD = 300;
/** Outside steps written without TREADS have this many. */
export const OUTSIDE_TREADS = 2;
/** The most treads outside steps may have. */
export const MAX_OUTSIDE_TREADS = 20;
/** A door's outside steps run on past each side of it, mm, where nothing stands there. */
export const DOOR_STEPS_MARGIN = 200;
/** How thick each kind of railing along a terrace's edge is, mm. */
export const RAILING_DEPTHS: Readonly<Record<RailingType, number>> = Object.freeze({ OPEN: 40, SOLID: 100, GLASS: 40, SLATS: 50 });
/** A slatted screen's slats: each this wide along the edge, and one starting every so far, mm. */
export const SLAT_WIDTH = 50;
export const SLAT_SPACING = 120;
/** A door or doorless opening keeps a clear landing this deep on both sides, as wide as the opening, or for a hinged door as its leaf, mm. */
export const PASSAGE_CLEARANCE = 800;
/** A door's or opening's landing: a way this wide straight through it is enough, mm; a piece may stand in the rest. */
export const PASSAGE_LANE = 600;
/** A leaf standing open into a hall leaves at least this much of it to walk past, mm (Russia's SP 55 asks halls 850mm wide; Approved Document M 750mm past an obstruction). */
export const HALL_PASS_MIN = 850;
/** The floor before a stair's first step that no door leaf sweeps, across its whole flight, mm (UK Approved Document K). */
export const STAIR_FOOT_CLEAR = 400;
/**
 * DOOR: the frame (jamb) on each side of the opening, along the wall, mm. A DOOR's WIDTH is the structural opening
 * in the wall, between the jambs' outer edges, so the leaf is WIDTH - 2 x DOOR_FRAME: an 826mm leaf, the usual
 * interior door, hangs in a door set about 926mm wide.
 */
export const DOOR_FRAME = 50;
/** DOOR: the leaf's thickness, mm. Interior leaves are 35-44mm thick, entrance doors 44-54mm. */
export const DOOR_LEAF_THICKNESS = 40;

/** DOOR TYPE=SLIDING: how far from the wall's face its leaf reaches, mm: 20mm past the casing, then the leaf. */
export const SLIDING_DOOR_REACH = 60;
/** DOOR TYPE=POCKET: the thinnest wall a leaf slides into, finished, mm. */
export const POCKET_MIN_WALL = 100;
/** What has its pipes in the wall at its back: none can run through a POCKET door's slot. */
export const PIPED_FURNITURE: readonly FurnitureType[] = ["SINK", "TOILET", "BIDET", "SHOWER", "BATHTUB"];
/** What hangs its weight on screws into the wall: more than the thin skin over a POCKET door's slot holds. */
export const SCREWED_FURNITURE: readonly FurnitureType[] = ["WALL_CABINET", "HOOD", "HOOKS"];
export const POCKET_WALL_SOURCE = "a pocket leaves only a thin skin of board on each side of the leaf. Pipes and vents cannot pass through it, and long screws would reach the leaf; its split studs hold a towel bar, not a fixture that carries weight (Bob Vila, inspectandtest.net). A mirror is light and can be glued";
/** A hinged leaf standing open this close in front of another doorway leaves no room to walk round it, mm. */
export const LEAF_BEFORE_DOORWAY = 600;
/**
 * A door whose handle side comes within this of a wall standing across its own, on the side it opens to, is hung from
 * that side (DOOR_HINGE_SIDE): open, its leaf then folds back against that wall, not out into the room. Rules of thumb
 * for hanging a door put its hinges on the side nearest the corner; 500mm leaves room for a hand on the handle.
 */
export const DOOR_CORNER_GAP = 500;
/**
 * A balcony held by the house alone, cantilevered from its floor, reaches at most this far out from the wall
 * (BALCONY_UNSUPPORTED); further out it stands on columns or on rooms below. Cantilevered balconies are commonly 1-1.5m
 * deep: deeper ones need a much heavier floor, or posts.
 */
export const BALCONY_CANTILEVER = 1500;
export const SLIDING_DOOR_SOURCE = "a leaf that slides is as wide as the opening, so it covers the clear width and laps 50mm past it on each side (makers of wall-hung sliding doors ask 2in, 50mm, a side). A pocket takes the same wall, cut open for the whole leaf: Eclisse's pocket kits finish a wall 100-125mm thick for leaves up to about 1.0-1.3m wide, 150mm for larger ones. In a wall that carries load the lintel has to span the opening and the pocket, about twice the door, which is an engineer's job";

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
/**
 * Furniture tall enough to block a window, and HOOKS, whose coats would hang over it. Lower furniture (a desk, a bed,
 * a counter) may stand under one.
 */
export const TALL_FURNITURE: readonly FurnitureType[] = ["WARDROBE", "FRIDGE", "HOOKS"];
/** CURTAINS=TRUE: the track and fabric stand this far out from the wall, mm. */
export const CURTAIN_DEPTH = 150;
/** CURTAINS=TRUE: the curtains run on past each side of the window, so they can be drawn clear of the glass, mm. */
export const CURTAIN_STACK = 200;

/** Floor-to-floor height of a STOREY written without HEIGHT, mm. */
export const DEFAULT_STOREY_HEIGHT = 3000;
/** ROOF: the pitch of a hip or gable roof without PITCH, and of a shed roof, degrees; and the range PITCH may take. */
export const ROOF_PITCH = 35;
export const ROOF_SHED_PITCH = 10;
export const ROOF_PITCH_MIN = 5;
export const ROOF_PITCH_MAX = 60;
/** ROOF: how far the eaves stand out past the outer walls without OVERHANG, and the most OVERHANG may be, mm. */
export const ROOF_OVERHANG = 400;
export const ROOF_OVERHANG_MAX = 1000;
/** Stair limits used by check: the tallest comfortable riser, the shortest going (tread depth) and the narrowest clear width, mm. */
export const STAIR_MAX_RISER = 200;
export const STAIR_MIN_RISER = 150;
/** A comfortable step: twice the riser plus the going, about one stride, mm. */
export const STAIR_STRIDE = 630;
export const STAIR_MIN_GOING = 220;
export const STAIR_MIN_WIDTH = 800;
/**
 * The least of a flight's width an opening leaves free across the stair's foot or head, mm; with less it is at a wall.
 * It is about as wide as a person, and lets one 900mm opening in the middle of a U's end serve both flights.
 */
export const STAIR_END_OPENING = 400;
/** From the line through a stair's nosings, or a landing's top, straight down to its underside, mm: steps, structure and lining. */
export const STAIR_DEPTH = 300;
/**
 * Headroom under a stair, mm. A room may take the floor there where the underside is HEADROOM_STORE up, enough to store
 * things; a piece people use sitting or lying needs HEADROOM_SEATED over it, and the floor they stand and walk on
 * HEADROOM_STANDING.
 */
export const HEADROOM_STORE = 900;
export const HEADROOM_SEATED = 1500;
export const HEADROOM_STANDING = 2000;
/** Empty floor under a stair lower than HEADROOM_SEATED that a room other than a store may take before check says so, mm². */
export const LOW_FLOOR_EMPTY = 5e5;
export const HEADROOM_SOURCE = "the UK's space standard counts floor under 1.5m high only as storage, and none under 900mm (10(f), (g)); Approved Document K asks 2m over stairs (1.11), the IRC 6ft 8in (2032mm) in front of fixtures (R305.1), and Geberit 1.45-1.55m over a WC under a slope. 300mm holds a timber flight with its lining, or a thin concrete one";
