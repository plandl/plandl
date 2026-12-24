import { benchTierDepths, DEFAULT_STOREY_HEIGHT } from "./defaults.js";
import { POTTED_PLANT_TYPES, TREE_TYPES } from "./types.js";
import type { FireplaceKind, FurnitureType, PlantType, PottedPlantType, TableType, TreeType } from "./types.js";

// Heights. A plan is drawn in plan view and says nothing about heights except each STOREY's floor-to-floor HEIGHT,
// so the 3D view and the sunlight use these fixed values. They are not part of the language: no line sets them, and
// check uses them only under a stair's flight, where the ceiling is low (headroom.ts). All in mm, measured up from the
// finished floor of the storey.

/** The floor structure at the bottom of every storey, inside its floor-to-floor height: ceiling height is HEIGHT less this. */
export const SLAB_THICKNESS = 250;
/**
 * The floor of a terrace over a room, and so over a stair's first steps: the same structure under about 150mm of
 * insulation, which a flat roof over a heated room needs (UK roofing suppliers give 130 to 150mm of PIR board). check
 * measures the headroom under it with this; in 3D its floor is drawn SLAB_THICKNESS thick, level with the rooms'.
 */
export const TERRACE_FLOOR = 400;
/** The top of a door opening (a door set's head). */
export const DOOR_HEAD = 2100;
/** The top of a doorless OPENING between rooms. One onto a stair or a void goes up to the ceiling (open-edges.ts). */
export const OPENING_HEAD = 2100;
/** A window's sill: the bottom of the glass. A TALL window has none: its glass reaches the floor. */
export const WINDOW_SILL = 900;
/**
 * A basement window's sill: higher than other windows', so its well need not be so deep, and low enough to climb out
 * of (an escape window's sill is at most 44in, 1118mm, IRC R310.2.2).
 */
export const BASEMENT_WINDOW_SILL = 1100;
/** The ground round the house: the underside of the ground storey's floor slab. */
export const GROUND_LEVEL = -SLAB_THICKNESS;
/** A window's head: the top of the glass, level with the door heads. A TALL=CEILING window's is the ceiling. */
export const WINDOW_HEAD = 2100;
/**
 * The guard round a TERRACE above the first storey (a balcony), on its edges that have no wall, and across a tall window
 * or a door there with no floor outside. Also the railing across a doorless OPENING over a drop (open-edges.ts).
 */
export const RAILING_HEIGHT = 1000;
/** The railing along a stair's steps, over the line through their nosings: 900mm to 1m in Approved Document K, 1.5. */
export const STAIR_RAILING_HEIGHT = 900;
/** A slatted screen on a terrace's edge, mm: high enough not to be looked over. */
export const SCREEN_HEIGHT = 1800;
/** A partition on a terrace open to the sky, mm: as high as a garden wall may be without planning permission (England). */
export const OUTSIDE_WALL_HEIGHT = 2000;
/** A carport: the underside of its roof, and the roof's thickness. */
export const CARPORT_HEIGHT = 2400;
export const CARPORT_ROOF_THICKNESS = 150;
/**
 * A roof over a terrace (ROOF OVER), and a carport's roof: the underside at its eaves, over the posts on its open
 * edges, as high as a carport's roof and a usual patio cover (8ft, 2.44m). Where it leans on the house it keeps
 * TERRACE_ROOF_GAP under the house's eaves, or 150mm under the sills of the windows above, by bringing its eaves down
 * to TERRACE_ROOF_MIN_HEIGHT, a door's height, and then by flattening. Its build-up, rafters and sheet, is as thick as
 * a carport's roof.
 */
export const TERRACE_ROOF_HEIGHT = 2400;
export const TERRACE_ROOF_MIN_HEIGHT = 2100;
export const TERRACE_ROOF_THICKNESS = CARPORT_ROOF_THICKNESS;
export const TERRACE_ROOF_GAP = 50;

/** One height default, for the defaults page and `plandl defaults`. */
export interface HeightEntry {
  name: string;
  value: number;
  unit: "mm";
  description: string;
}

export const HEIGHT_DEFINITIONS: readonly HeightEntry[] = [
  { name: "STOREY_HEIGHT", value: DEFAULT_STOREY_HEIGHT, unit: "mm", description: "Floor-to-floor height of a storey without HEIGHT, and of a plan without STOREY" },
  { name: "SLAB_THICKNESS", value: SLAB_THICKNESS, unit: "mm", description: "Floor structure, inside the floor-to-floor height: a 3m storey has a 2.75m ceiling" },
  { name: "DOOR_HEAD", value: DOOR_HEAD, unit: "mm", description: "Top of a DOOR" },
  { name: "OPENING_HEAD", value: OPENING_HEAD, unit: "mm", description: "Top of a doorless OPENING; one onto a stair or a void reaches the ceiling" },
  { name: "WINDOW_SILL", value: WINDOW_SILL, unit: "mm", description: "Bottom of a WINDOW's glass; a TALL window's glass reaches the floor" },
  { name: "BASEMENT_WINDOW_SILL", value: BASEMENT_WINDOW_SILL, unit: "mm", description: "Bottom of a basement WINDOW's glass, and the floor of its window well; a TALL one's reaches the floor" },
  { name: "WINDOW_HEAD", value: WINDOW_HEAD, unit: "mm", description: "Top of a WINDOW's glass, level with the door heads; a TALL=CEILING window's glass reaches the ceiling" },
  { name: "RAILING_HEIGHT", value: RAILING_HEIGHT, unit: "mm", description: "Guard on the open edges of a TERRACE above the first storey, and across a TALL window or a DOOR above it with no floor outside; the railing across an OPENING onto a VOID or a stairwell" },
  { name: "STAIR_RAILING_HEIGHT", value: STAIR_RAILING_HEIGHT, unit: "mm", description: "The railing along a stair's steps, where an OPENING takes the wall beside them away: above the line through their nosings" },
  { name: "SCREEN_HEIGHT", value: SCREEN_HEIGHT, unit: "mm", description: "A terrace's RAILING of TYPE=SLATS; one of any other type is RAILING_HEIGHT" },
  { name: "OUTSIDE_WALL_HEIGHT", value: OUTSIDE_WALL_HEIGHT, unit: "mm", description: "A PARTITION on a terrace open to the sky, without HEIGHT; under a roof or a storey it reaches up to that" },
  { name: "CARPORT_HEIGHT", value: CARPORT_HEIGHT, unit: "mm", description: "Underside of a carport's roof" },
  { name: "TERRACE_ROOF_HEIGHT", value: TERRACE_ROOF_HEIGHT, unit: "mm", description: "Underside of a covered terrace's roof (ROOF OVER) at its eaves, over its posts; down to 2100mm where a lean-to must stay under the house's eaves" }
] as const;

/**
 * How tall each piece of furniture stands, to its highest part: a worktop, a seat back, a mattress. Typical catalogue
 * heights (Neufert, kitchen and furniture makers' standard units).
 */
export const FURNITURE_HEIGHTS: Readonly<Record<FurnitureType, number>> = Object.freeze({
  BED: 550,
  /** The top of a cot's sides: 800-850mm. */
  COT: 850,
  DESK: 750,
  CABINET: 900,
  /** The top of a kitchen wall unit, 720mm tall (UK standard units), hung from WALL_CABINET_BOTTOM. */
  WALL_CABINET: 2170,
  SINK: 900,
  FRIDGE: 1850,
  OVEN: 900,
  COOKTOP: 900,
  /** The top of a cooker hood's canopy, from HOOD_BOTTOM; its chimney runs on up to the ceiling. */
  HOOD: 1700,
  SOFA: 850,
  ARMCHAIR: 850,
  TV_STAND: 500,
  TABLE: 750,
  ISLAND: 900,
  TOILET: 400,
  /** The rim of a bidet of either kind: makers draw it 385-400mm up on a floor-standing one, 400-430mm on a wall-hung one. */
  BIDET: 400,
  SHOWER: 2000,
  BATHTUB: 550,
  WARDROBE: 2100,
  /** The top of the board a row of coat hooks is screwed to; the board hangs on the wall, HOOKS_LINE is the hooks. */
  HOOKS: 1700,
  /** The top of a mirror's frame, 800mm tall from MIRROR_BOTTOM; a TALL=TRUE one runs from MIRROR_TALL_BOTTOM to MIRROR_TALL_TOP. */
  MIRROR: 1950,
  /** The seat of a shoe bench, with shoe shelves under it. */
  SHOE_BENCH: 450,
  WASHER: 850,
  DISHWASHER: 850,
  LOUNGER: 350,
  /** A large SUV's height to its length, 1.87m to 5.05m, on a car 5m long; it clears a garage door (DOOR_HEAD). */
  CAR: 1850,
  /** The seat of a bench in a hall or on a terrace: a chair's seat height (CHAIR_SEAT_HEIGHT). A sauna's are SAUNA_UPPER_BENCH. */
  BENCH: 450,
  /** A sauna heater (stove) with its stones. */
  HEATER: 700,
  /** The water lies below the deck (POOL_WATER_DROP), so a pool stands no height above the floor. */
  POOL: 0,
  /** A small garden tree (birch, rowan, crab apple), to the top of its crown; the crown starts at TREE_CROWN_BASE. */
  TREE: 6000,
  /** A garden shrub. */
  BUSH: 1000,
  /** A flower bed or border in bloom. */
  FLOWERS: 400,
  /** A grill with its lid shut. */
  BARBECUE: 1100,
  /** The mantel shelf over a fireplace's surround; a stove (TYPE=FREESTANDING) is FIREPLACE_STOVE_HEIGHT. */
  FIREPLACE: 1150,
  /** A LEAFY potted plant 600mm across; POTTED_PLANT_FORMS has each TYPE's by its WIDTH. */
  PLANT: 1080,
  /** The top of the plants in a planter; its box is PLANTER_BOX_HEIGHT. */
  PLANTER: 1000
});

/** The box of a PLANTER, mm (Lechuza Cararo, sold as a room divider: 430mm). */
export const PLANTER_BOX_HEIGHT = 450;

/**
 * How tall each TYPE of potted PLANT is, pot and all: `ratio` times its WIDTH, at most `most`, mm. Gardens
 * Illustrated gives a fiddle leaf fig 1.8m tall and 1.2m across, an areca palm 1.8m and 750mm, a snake plant (Sansevieria
 * cylindrica) 1.2m and 500mm; the ratios lie between such plants, and are our judgement.
 */
export const POTTED_PLANT_FORMS: Readonly<Record<PottedPlantType, { ratio: number; most: number }>> = Object.freeze({
  LEAFY: { ratio: 1.8, most: 1900 },
  PALM: { ratio: 2, most: 2200 },
  UPRIGHT: { ratio: 2.5, most: 1500 },
  FLOWERING: { ratio: 1.4, most: 900 }
});

/** A PLANT's TYPE, LEAFY when it has none. */
export function pottedPlantType(item: { type: FurnitureType; plantType?: PlantType }): PottedPlantType {
  return item.type === "PLANT" && item.plantType && (POTTED_PLANT_TYPES as readonly string[]).includes(item.plantType) ? item.plantType as PottedPlantType : "LEAFY";
}

/**
 * TABLE FLOWERS=TRUE: how far the flowers rise above the top, mm. World Market's guide keeps a centrepiece under 12in
 * (305mm), so people see each other over it.
 */
export const TABLE_FLOWERS_HEIGHT = 300;

/** A free-standing stove's body; its flue pipe rises from its top. */
export const FIREPLACE_STOVE_HEIGHT = 950;
/** The mouth of a fireplace's firebox above its hearth, and how tall it is, mm. */
export const FIREBOX_BOTTOM = 150;
export const FIREBOX_HEIGHT = 600;

/**
 * HOOKS hang on the wall: the hooks are HOOKS_LINE up (guides ask 60-66in, 1.5-1.7m, for adults), and the coats on
 * them hang down to HOOKS_HEM, the lowest part of the piece. Below that the floor is free, for a bench.
 */
export const HOOKS_LINE = 1600;
export const HOOKS_HEM = 900;

/**
 * Kitchen wall units hang with their underside 550mm above the 900mm worktop (European makers ask 500-600mm, NKBA at
 * least 15in, 380mm), and a cooker hood 650mm above the hob (makers ask 650-750mm over gas, 550-650mm over electric
 * or induction; NKBA 24-30in). Below them the floor and the worktop are free.
 */
export const WALL_CABINET_BOTTOM = 1450;
export const HOOD_BOTTOM = 1550;

/**
 * A MIRROR hangs with its bottom 1150mm up, over a 900mm basin or a chest of drawers, to FURNITURE_HEIGHTS.MIRROR, so
 * its middle is at eye height. A TALL=TRUE one, full length, runs from 300mm off the floor to 2000mm: a standing person
 * sees themselves head to foot in a mirror half their height, hung with its top above their eyes.
 */
export const MIRROR_BOTTOM = 1150;
export const MIRROR_TALL_BOTTOM = 300;
export const MIRROR_TALL_TOP = 2000;

/** BIDET TYPE=WALL_HUNG: its underside is this far off the floor, mm (makers' drawings: 80, 100 and 145mm). */
export const BIDET_BOTTOM = 100;

/** TREE: the underside of its crown, high enough to sit and walk beneath, mm. */
export const TREE_CROWN_BASE = 2200;

/**
 * Each TREE TYPE's height to the top of its crown and the underside of its crown, mm: a garden-sized tree of its kind.
 * DECIDUOUS is FURNITURE_HEIGHTS.TREE and TREE_CROWN_BASE. A CONIFER's branches come down to a metre off the ground; a
 * BIRCH is tall and narrow; a FRUIT tree is small, its crown low enough to pick from; a PALM's fronds spread from the
 * top of a bare trunk.
 */
export const TREE_FORMS: Readonly<Record<TreeType, { height: number; crownBase: number }>> = Object.freeze({
  DECIDUOUS: { height: 6000, crownBase: TREE_CROWN_BASE },
  CONIFER: { height: 9000, crownBase: 1000 },
  BIRCH: { height: 8000, crownBase: 2800 },
  FRUIT: { height: 4000, crownBase: 1600 },
  PALM: { height: 7000, crownBase: 5200 }
});

/** A TREE's TYPE, DECIDUOUS when it has none. */
export function treeType(item: { type: FurnitureType; plantType?: PlantType }): TreeType {
  return item.type === "TREE" && item.plantType && (TREE_TYPES as readonly string[]).includes(item.plantType) ? item.plantType as TreeType : "DECIDUOUS";
}

/**
 * The top of a coffee table (TABLE TYPE=COFFEE), mm: guides ask 16-18in (406-457mm: Bob Vila, World Market, Castlery),
 * level with the sofa's seat or just below it, which is 430mm up here. IKEA's are 350 to 490mm high.
 */
export const COFFEE_TABLE_HEIGHT = 420;

/** A squat pan (TOILET TYPE=SQUAT) is set in the floor: its rim stands this far proud of it, mm. */
export const SQUAT_PAN_RIM = 20;

/**
 * A sauna's BENCH in tiers: the top of its upper bench, by how many tiers it has, and how far each tier below steps
 * down. Two tiers: the upper bench 1000mm up and the lower one 550mm, so bathers on the upper bench sit with their feet
 * on the lower one and the heat reaches them, under a ceiling 1.1-1.2m higher (Harvia asks at most 1.2m), 2.1-2.2m up.
 * Guides ask 410-460mm between tiers and an upper bench 0.9-1.2m up. Three tiers, for a taller sauna: 1150, 700 and a
 * footstep at 250mm. One tier, TIERS=1 in a SAUNA: a single bench 900mm up. A bench anywhere else is an ordinary one to
 * sit on, FURNITURE_HEIGHTS.BENCH high.
 */
export const SAUNA_TIER_RISE = 450;
export const SAUNA_UPPER_BENCH: Readonly<Record<number, number>> = Object.freeze({ 1: 900, 2: 1000, 3: 1150 });

/** Each tier of a sauna's bench, from the wall out: how far it reaches from the wall, d0 to d1, and its top, mm up. */
export function benchTierLayout(depth: number, tiers: number): Array<{ d0: number; d1: number; top: number }> {
  const upper = SAUNA_UPPER_BENCH[tiers]!;
  let d0 = 0;
  return benchTierDepths(depth, tiers).map((tier, index) => {
    const result = { d0, d1: d0 + tier, top: upper - index * SAUNA_TIER_RISE };
    d0 += tier;
    return result;
  });
}

/**
 * A piece's height: FURNITURE_HEIGHTS, for a TREE its TYPE's (TREE_FORMS), for a PLANT its TYPE's by its WIDTH, for a squat toilet its pan's rim, for a
 * sauna's bench its upper tier's top, for a coffee table COFFEE_TABLE_HEIGHT.
 */
export function furnitureHeight(item: { type: FurnitureType; width?: number; plantType?: PlantType; toiletType?: "SQUAT"; tableType?: TableType; tiers?: number; fireplace?: FireplaceKind }): number {
  if (item.type === "FIREPLACE" && item.fireplace?.type === "FREESTANDING") return FIREPLACE_STOVE_HEIGHT;
  if (item.type === "TABLE" && item.tableType === "COFFEE") return COFFEE_TABLE_HEIGHT;
  if (item.type === "TOILET" && item.toiletType === "SQUAT") return SQUAT_PAN_RIM;
  if (item.type === "BENCH" && item.tiers) return SAUNA_UPPER_BENCH[item.tiers]!;
  if (item.type === "PLANT" && item.width !== undefined) {
    const { ratio, most } = POTTED_PLANT_FORMS[pottedPlantType(item)];
    return Math.min(most, Math.round(item.width * ratio));
  }
  return item.type === "TREE" ? TREE_FORMS[treeType(item)].height : FURNITURE_HEIGHTS[item.type];
}

/** POOL: how far the water's surface lies below the deck round it, mm. */
export const POOL_WATER_DROP = 150;
/**
 * POOL with STEPS: how far each entry step lies below the one before it, from the deck down, mm. The water is drawn
 * only POOL_WATER_DROP deep, so of its POOL_STEPS steps the first two stand out of it and the last lies just under it.
 */
export const POOL_STEP_RISE = 60;

/** A nightstand beside a BED, and a chair's seat at a TABLE or DESK, mm. */
export const NIGHTSTAND_HEIGHT = 550;
/** The seat of the bench at the foot of a BED, a little below the mattress, mm. */
export const FOOT_BENCH_HEIGHT = 450;
export const CHAIR_SEAT_HEIGHT = 450;

/**
 * A window's glass, sill to head, from the floor: a TALL window's glass reaches down to the floor, and a TALL=CEILING
 * one's up to the ceiling as well.
 */
export function windowGlass(window: { tall?: boolean; ceiling?: boolean }, heights: { sill: number; head: number; ceiling: number }): { sill: number; head: number } {
  return { sill: window.tall ? 0 : heights.sill, head: window.ceiling ? heights.ceiling : heights.head };
}

/**
 * The heights of one storey's openings, from its floor: a door, a doorless opening, a window's glass and the ceiling. A head never
 * reaches past the ceiling, so in a low storey the heads drop to it and a window keeps at least 300mm of glass.
 */
export function openingHeights(storeyHeight: number, basement = false): { door: number; opening: number; sill: number; head: number; ceiling: number } {
  const ceiling = storeyHeight - SLAB_THICKNESS;
  const head = Math.min(WINDOW_HEAD, ceiling);
  return {
    door: Math.min(DOOR_HEAD, ceiling),
    opening: Math.min(OPENING_HEAD, ceiling),
    sill: Math.max(0, Math.min(basement ? BASEMENT_WINDOW_SILL : WINDOW_SILL, head - 300)),
    head,
    ceiling
  };
}
