// Relational and room-type checks that run after a plan resolves without errors.
// Everything here is a warning: the plan is geometrically valid, but an architect would mark it up.
// Messages carry numbers (lengths, offsets, areas) so an author can fix the problem in one edit.

import { acrossWall, wallFrom, wallRooms } from "./stacked-stairs.js";
import { describeColumn } from "./column.js";
import { CORNER_UNIT_END, cornerUnitWall } from "./corner-unit.js";
import { cutEndsGeometry, cutEndsOutline } from "./cut-ends.js";
import { chimneyOf, describeShaft } from "./fireplace.js";
import { clearsWindow, describePartition, gapsPast, LOW_PARTITION, PARTITION_WAY, partitionBox, partsOfFloor, runsOut, standsAsWall } from "./partition.js";
import { leastStackWidth, shaftStacks } from "./shafts.js";
import { bodyParts, CHAIR, cornerDeskWays, deskAccess, deskChair } from "./desk.js";
import { WINDOW_CLEARANCE, UNIT_GAP, UNIT_GAP_MIN, UNIT_AT_WALL, UNIT_GAP_EDGE, FRIDGE_AIR, STEPS_WAY, STEPS_CLEAR, STEPS_TOUCH, SOFA_INSIDE, BENCH_ACCESS_WIDTH, COT_BESIDE_BED, COT_WINDOW_GAP, BIDET, bidetFrame, CARPORT_MIN_ENTRY, CARPORT_MIN_SIZE, CARPORT_POST, GARAGE_DOOR_MIN_WIDTH, GARAGE_MIN_SIZE, CURTAIN_DEPTH, CURTAIN_STACK, doorFrame, benchTierDepths, benchTiers, clearanceRule, BALCONY_CANTILEVER, COFFEE_TABLE_GAP, defaultDepth, DOOR_CORNER_GAP, HEATER_SAFETY_DISTANCE, LEAF_BEFORE_DOORWAY, leastBenchDepth, PIPED_FURNITURE, POCKET_MIN_WALL, SAUNA_BENCH, SCREWED_FURNITURE, SEATED_PASS_MIN, SLIDING_DOOR_REACH, STEP_OUT_WIDTH, BED_ACCESS_WIDTH, BEDROOM_SIZES, CLEARANCE_CORNER, DOUBLE_BED_WIDTH, FURNITURE_CLEARANCES, TABLE_PUSHED_AGAINST, NIGHTSTAND_DEPTH, NIGHTSTAND_WIDTH, HEADROOM_SEATED, HEADROOM_STANDING, LOW_FLOOR_EMPTY, STAIR_MIN_GOING, STAIR_MIN_WIDTH, TALL_FURNITURE, TREE_TRUNK, UNDER_HOOKS, WALL_HUNG, GARDEN_PLANTS, DRIVEWAY_GATE_MIN_WIDTH, WALKWAY_MIN_WIDTH, WARDROBE_MIN_DEPTH, WARDROBE_WALL_GAP, vanityMirror, STACK_ABOVE_EXIT, STACK_ABOVE_NEAR, STACK_NEAR, STACK_SLENDERNESS, BARBECUE_HOUSE_DISTANCE, WET_STACK_REACH, BED_HEAD_GAP, BED_WINDOW_OVERLAP, BED_FOOT_ROOM, BED_SIDE_HEAD, BED_SIDE_WALL_MIN, CHAIR_PULL_OUT, DOUBLE_BED_ACCESS_WIDTH, HALL_PASS_MIN, LOUNGER_ACCESS_WIDTH, PASSAGE_LANE, SIDE_TABLE_MAX, STAIR_FOOT_CLEAR, TV_BED_CLEARANCE, WARDROBE_RAIL_DEPTH, STAIR_END_OPENING } from "./defaults.js";
import { bedsideGap, wallPoints } from "./resolve.js";
import { givenUp, besideFreeFloor, describeStairEnd, flightLengths, freeAtEnd, openingReaches, stairBeside, stairUnderside, straightTreads, wallInStair, wayOntoStair, stairFrame } from "./stairs.js";
import { lowFloor } from "./under-stair.js";
import { checkHeadroom } from "./headroom.js";
import { formatString } from "./names.js";
import { findLine, lineLabel, lineNames, ownLines, rangeLabel } from "./gridlines.js";
import { clearanceUse, endWord, FURNITURE_WORDS, isCoffeeTable, namesOf, openingWord, pieceWord, ROOM_WORDS, withArticle } from "./wording.js";
import type { Names } from "./wording.js";
import { backSide, endAsDrawn, isAngled, turnFootprint, turnVector, wallAxes } from "./turn.js";
import { outward, tableGeometry } from "./table.js";
import { ISLAND_MIN_BASE, ISLAND_OVERHANG, ISLAND_STOOL_SPACING, islandStools, STOOL_SIZE } from "./island.js";
import { boxIn, cutInto, COOKTOP_BEHIND, COOKTOP_LANDING, cooktopGlass, facingBox, WORKTOP_INSETS, WORKTOP_RUN, WORKTOP_UNITS, worktopUnit } from "./worktop.js";
import { subtractConvex } from "./polygons.js";
import { allSpaces, groundStorey, storeyPlan } from "./storeys.js";
import { enclosedCourtyards } from "./courtyards.js";
import { rampGround } from "./ramps.js";
import { wallsAlong } from "./terrace-edges.js";
import { POTTED_PLANTS, WELL_MARGIN, WELL_MAX_DEPTH, WELL_PROJECTION } from "./defaults.js";
import { atticProfile } from "./attic.js";
import { EDGE_PAST, EDGE_PAST_LOW, leastGap, WALK_THROUGH, waysOf } from "./ways.js";
import type { Built, Place } from "./ways.js";
import { openingHeights, windowGlass, furnitureHeight } from "./heights.js";
import { openingOutline as atticOpening } from "./place.js";
import { checkRoofs, checkTerraceRoofs } from "./roofs.js";
import { mergeAreas, openingOutline, openingPlace, pieceOutline, piecePlace, placeByLine, spaceOutlines, spacePlace, tidyPlace, wallPlace } from "./place.js";
import { outlineHolds } from "./outline.js";
import { isDiagonal, leftAtEnd, openingInward, spaceContains, spaceOutline } from "./half.js";
import { openingLeaves, swingsOpen } from "./leaves.js";
import { isGlazed, spanAlong } from "./glazing.js";
import { slideRoom, slidingLeaves } from "./sliding.js";
import type { SlideRoom, SlidingLeaf } from "./sliding.js";
import type { AddonId } from "./addons.js";
import { OUTSIDE } from "./types.js";
import { BASE_VERSION } from "./version.js";
import { corridorDoors, corridorWindows, gardensInTheAir, onLand } from "./apartment.js";
import type {
  DoorHinge,
  Diagnostic,
  GridLineDefinition,
  GridLineRef,
  DiagnosticPlace,
  FurnitureEnd,
  FurnitureFace,
  FurnitureType,
  HalfCorner,
  InferredProperties,
  ParameterValue,
  PlanDocument,
  Point,
  ResolvedClearance,
  ResolvedColumn,
  ResolvedGrid,
  ResolvedShaft,
  ResolvedConnection,
  ResolvedFurniture,
  ResolvedOpening,
  ResolvedPartition,
  ResolvedPlan,
  ResolvedRoom,
  ResolvedSteps,
  ResolvedWall,
  RoomType,
  Scalar,
  SourceLocation,
  WallSide,
  WallName
} from "./types.js";

const EPSILON = 1e-6;
/** Overlaps smaller than this (0.01 m², a 10 × 10 cm corner) are ignored as touching. */
const OVERLAP_TOLERANCE = 10_000;
/** A piece deeper than this in the way of a door's leaf stops it, however small the overlap, mm. Curtains give: their limit is the area alone. */
const LEAF_BITE = 30;
/** The floor in front of a full-length mirror that a piece standing in it covers its glass from, mm: our judgement. */
const BEFORE_TALL_MIRROR = 300;
/** HANGS_OVER_WINDOW: a wall cabinet, a hood or a vanity desk's mirror this close in front of a window's wall, within its span, hangs over it, mm. */
const WINDOW_FRONT = 300;
/** A MIRROR on the wall this close behind a vanity desk's own mirror, or closer, is hidden by it, mm: our judgement. */
const BEHIND_VANITY = 300;
/** POCKET_WALL_FIXTURE: a fixture whose back stands this close to a pocket's wall is fixed to it, mm. */
const POCKET_WALL_REACH = 50;
/** How far into the room a MIRROR across a door or opening is looked for, past the wall's face, mm. */
const MIRROR_REACH = 50;

export const HABITABLE_TYPES: readonly RoomType[] = ["LIVING", "KITCHEN", "DINING", "BEDROOM", "OFFICE"];

export const REQUIRED_FIXTURES: Readonly<Partial<Record<RoomType, ReadonlyArray<readonly FurnitureType[]>>>> = {
  KITCHEN: [["SINK"], ["OVEN", "COOKTOP"], ["FRIDGE"]],
  BATHROOM: [["SINK"], ["SHOWER", "BATHTUB"]],
  WC: [["TOILET"]],
  // A nursery sleeps a baby in a cot alone.
  BEDROOM: [["BED", "COT"]],
  SAUNA: [["BENCH"], ["HEATER"]]
};

/** The least area and narrow side of a typed room, mm² and mm; `length`, where given, is the least long side. */
export const MINIMUM_SIZES: Readonly<Partial<Record<RoomType, { area: number; width: number; length?: number }>>> = {
  LIVING: { area: 10e6, width: 2800 },
  KITCHEN: { area: 4e6, width: 1500 },
  DINING: { area: 5e6, width: 2000 },
  BEDROOM: BEDROOM_SIZES.single,
  BATHROOM: { area: 2.5e6, width: 1200 },
  WC: { area: 0.9e6, width: 800 },
  OFFICE: { area: 4e6, width: 1800 },
  CIRCULATION: { area: 0, width: 900 },
  UTILITY: { area: 1.5e6, width: 1000 },
  // Two on a 1.2m bench beside the heater: the smallest home saunas are about 1.2 x 1.5m.
  SAUNA: { area: 1.8e6, width: 1200 },
  // One car with room to open its doors on both sides and walk round it.
  GARAGE: { area: GARAGE_MIN_SIZE.narrow * GARAGE_MIN_SIZE.long, width: GARAGE_MIN_SIZE.narrow, length: GARAGE_MIN_SIZE.long }
};

/** A bathroom narrower than this, but wide enough for MINIMUM_SIZES, works only with its fixtures well placed: advice, mm. Russia's SP 55 asks 1500mm. */
export const BATHROOM_USUAL_WIDTH = 1400;

/** The second top of an L-shaped desk is not worth having if it reaches less than this past the first, mm: our judgement. */
const SHORT_RETURN = 300;
/** How far the chairs drawn at a TABLE or DESK reach beyond its top, and a chair's width, in millimetres. */
export const CHAIR_REACH = CHAIR.reach;
export const CHAIR_SIZE = CHAIR.size;

/** Circulation above this share of the net area is reported. Typical dwellings use 10-15%. */
export const CIRCULATION_LIMIT = 0.2;
/** How far a hall may run past its last door before its end leads nowhere, mm. */
export const DEAD_END_LIMIT = 1000;

/** The rooms the household sits, cooks and eats in, and the private rooms a route from the front door should not cross them to reach. */
const DAY_ROOMS: readonly RoomType[] = ["LIVING", "DINING", "KITCHEN"];
const PRIVATE_ROOMS: readonly RoomType[] = ["BEDROOM", "OFFICE", "BATHROOM"];
/** Rooms of the house that need a way in from inside it; a garage, store, sauna, WC or bathroom may be an outbuilding's, and a boiler room often has only a door outside. */
const INDOOR_ONLY: readonly RoomType[] = ["LIVING", "KITCHEN", "DINING", "BEDROOM", "OFFICE", "CIRCULATION"];
/** How many doorways deeper than the nearest bedroom a living room or kitchen may be before DAY_ROOM_DEEPER. */
export const DAY_ROOM_DEPTH = 2;
/** A storey with this many bedrooms and one bathroom gets FEW_BATHROOMS. */
export const FEW_BATHROOMS_BEDROOMS = 4;
/** A home with this many bedrooms is a family's, with somewhere indoors to eat together. */
export const FAMILY_BEDROOMS = 3;

/** Every warning `check` can emit, with what it means as the specification says it: one text, or by part where an add-on owns it or adds to it (addons.ts). */
type WarningText = string | Readonly<Partial<Record<"main" | AddonId, string>>>;

const WARNINGS: Readonly<Record<string, WarningText>> = {
  MISSING_VERSION: `the plan has no "version", so it is read as PlanDL ${BASE_VERSION}`,
  NO_ENTRANCE: {
    main: "no door or opening leads outside; one onto a courtyard the house closes in does not",
    terraceEdges: "nor does one onto a terrace with a railing along every open side and no steps or gap in it",
    apartments: "an apartment has no front door to the building's corridor: a solid door between \"outside\" and a room of its lowest storey"
  },
  CORRIDOR_WINDOW: { apartments: "a window, or a glass door, is in the wall the front door of an apartment is in, so it looks into the building's corridor" },
  BALCONY_GARDEN: { apartments: "a terrace of an apartment above street level has \"type\" \"garden\", and a lawn grows on the ground" },
  ENTRANCE_NOT_OUTSIDE: "a door with \"entrance\":true does not lead out of the ground storey, to the outside or an open terrace",
  UNREACHABLE_ROOM: "a room has no door, or cannot be reached from an entrance",
  ACCESS_THROUGH_ROOM: "a typed room is entered only through a bathroom, WC, kitchen or bedroom; a bedroom or an office may be entered through its walk-in wardrobe",
  PRIVATE_THROUGH_DAY_ROOM: "the stair, or a bedroom or bathroom while other bedrooms have a hall, is entered only through a living, dining or kitchen room",
  ROOM_ONLY_FROM_OUTSIDE: "a habitable or circulation room's doors lead only outside or to a terrace",
  DAY_ROOM_DEEPER: `a living room or kitchen is ${DAY_ROOM_DEPTH}+ doorways deeper from the front door than the nearest bedroom`,
  WET_ROOM_OFF_KITCHEN: "a bathroom or WC opens directly off a kitchen",
  NO_DINING_PLACE: `a home with a kitchen, ${FAMILY_BEDROOMS}+ bedrooms and furniture has no dining room, table or island with "stools"`,
  NO_BATHROOM: "a home, with two of a bedroom, a living room and a kitchen, has no bathroom, WC or toilet at all",
  FEW_BATHROOMS: `in a home with a kitchen, a storey has ${FEW_BATHROOMS_BEDROOMS}+ bedrooms and one bathroom, or 2+ and none`,
  DOOR_INTO_CORRIDOR: `a door swings into a circulation room instead of into the room, unless that passage is reached only through the room; a utility room's may, and a bathroom's while it leaves ${HALL_PASS_MIN}mm of the passage free and meets no other door`,
  DOOR_AT_STAIR: `a door swings over the first step of a stair, or within ${STAIR_FOOT_CLEAR}mm before it`,
  DEAD_END_CORRIDOR: `a circulation room at least twice as long as it is wide runs on past its last door, more than ${DEAD_END_LIMIT}mm and more than it is wide, with nothing at that end: no door, window or furniture`,
  NO_WINDOW: {
    main: "a living, kitchen, dining, bedroom or office room has no window, and no door with \"glass\":true, in an outer wall",
    basements: "in a basement too, where a window gets a well; on a storey deeper down, which no well reaches, it has no vent either"
  },
  WINDOW_IN_INNER_WALL: "a window is in a wall between two rooms",
  MISSING_FIXTURE: "a typed room lacks its required fixtures",
  MISPLACED_FIXTURE: {
    main: "a toilet, bidet, shower or bathtub stands in a dry room, a bed or cot in a kitchen, bathroom, WC or hall, a heater outside a sauna, or a mirror on a terrace",
    cars: "a car stands anywhere but in a garage",
    plots: "a barbecue stands indoors or under a roof over a terrace, or a tree, bush or flowers in a plan anywhere but on a terrace with \"type\":\"garden\" on the ground storey, with no roof over it"
  },
  ROOM_TOO_SMALL: "a typed room is below its minimum area or width",
  BATHROOM_NARROW: `a bathroom is narrower than the usual ${BATHROOM_USUAL_WIDTH}mm, so its fixtures fit only with the toilet and the shower or bath at opposite ends`,
  BEDROOM_SMALL_FOR_BED: `a bedroom with a bed ${DOUBLE_BED_WIDTH}mm+ wide, or two beds, is under the UK's ${BEDROOM_SIZES.double.area / 1e6} m² and ${m(BEDROOM_SIZES.double.width)} (one ${m(BEDROOM_SIZES.double.main)} in a home with a kitchen)`,
  CARPORT_TOO_SMALL: { buildings: `a carport is smaller inside than ${CARPORT_MIN_SIZE.narrow / 1000} x ${CARPORT_MIN_SIZE.long / 1000}m, the least for one car; on a plot, than ${CARPORT_MIN_SIZE.narrow / 1000}m across its "entrance" side and ${CARPORT_MIN_SIZE.long / 1000}m deep from it` },
  CARPORT_NO_ENTRY: { buildings: `a carport has no side with a way in at least ${CARPORT_MIN_ENTRY}mm wide between its posts` },
  SAUNA_DOOR_OPENS_IN: "a door swings into a sauna; a sauna door opens outward, so a bather who faints cannot block it",
  SAUNA_NO_SHOWER: "no space next to a sauna, through its doors and openings, has a shower",
  GARAGE_NO_DOOR: { cars: "a garage has no garage door (a door with \"type\" \"sectional\", \"roller\" or \"tilt\") to the outside" },
  GARAGE_DOOR_TOO_NARROW: { cars: `a garage door is narrower than ${GARAGE_DOOR_MIN_WIDTH}mm, the least for one car` },
  GARAGE_DOOR_MISPLACED: { cars: "a garage door does not lead from a garage to the outside or a terrace" },
  BARBECUE_NEAR_HOUSE: { plots: `a barbecue, on the plot or on a building's terrace, stands within ${BARBECUE_HOUSE_DISTANCE}mm of a building's outer walls` },
  PLOT_NO_GATE: { plots: "a plot's fence has no gate, so nobody can come in" },
  PLOT_NO_STREET_GATE: { plots: "the plot meets a road or footpath, but no gate opens onto one" },
  PATH_TOO_NARROW: { plots: `a path is narrower than ${WALKWAY_MIN_WIDTH}mm` },
  PATH_BLOCKED: { plots: "a plant or a piece of garden furniture stands on a path (a tree on its trunk)" },
  BUILDING_NO_PATH: { buildings: "no path leads from a gate, directly or through other buildings, to a building's front door, a carport or a pool" },
  PLOT_NO_DRIVEWAY: { buildings: `the path to a carport, or to a building with no door but a garage's, or the gate it starts at, is narrower than ${DRIVEWAY_GATE_MIN_WIDTH}mm, or none that wide leads to the ramp of a garage in a basement` },
  DRIVE_NOT_FROM_ROAD: { buildings: "the drive to a carport or a garage starts at a gate whose edge has \"beyond\" something other than \"road\"" },
  CIRCULATION_SHARE: `circulation rooms take more than ${Math.round(CIRCULATION_LIMIT * 100)}% of the net area`,
  FURNITURE_OVERLAP: {
    main: `two pieces of furniture overlap (often at a corner between perpendicular walls), a piece stands on a partition, or a sink or cooktop reaches out of the worktop it is set into or overlaps another in it; a wall_cabinet, hood or mirror overlaps only tall furniture under it and other pieces hung on the wall, and a mirror also the mirror of a vanity desk in front of it; a piece stands within ${BEFORE_TALL_MIRROR}mm in front of a \"tall\":true mirror and hides it`,
    coveredTerraces: "a piece stands on a post of a covered terrace's roof",
    fireplaces: "a piece stands on a chimney or vent channel, on its own storey or one it rises through; a fireplace may stand into a chimney",
    buildings: "a carport's car stands on a post of its roof",
    plots: "two plants or pieces of garden furniture on a plot overlap (a tree by its trunk)"
  },
  FURNITURE_IN_DOOR_SWING: "furniture stands where a door leaf swings",
  BIDET_TOO_SHALLOW: `a bidet with "boxed":true is less than ${BIDET.frame.depth + BIDET.hungMin}mm deep: its "depth" counts the ${BIDET.frame.depth}mm box it hangs on`,
  WARDROBE_TOO_SHALLOW: `a wardrobe is less than ${WARDROBE_MIN_DEPTH}mm deep, or in a walk-in wardrobe (a storage room) less than ${WARDROBE_RAIL_DEPTH}mm`,
  ISLAND_TOO_MANY_STOOLS: `an island's "seats" asks more stools than fit along it at ${ISLAND_STOOL_SPACING}mm each`,
  BENCH_TOO_SHALLOW: `a bench is too shallow for its tiers: the upper bench takes at least ${SAUNA_BENCH.upperMin}mm, and each lower tier ${SAUNA_BENCH.lowerMin}mm`,
  ISLAND_TOO_SHALLOW: `an island with "stools" is less than ${ISLAND_OVERHANG + ISLAND_MIN_BASE}mm deep: its ${ISLAND_OVERHANG}mm overhang for knees and a base under it`,
  HANGS_OVER_WINDOW: "a wall_cabinet, hood or mirror hangs in front of a window on its wall, or the mirror of a vanity desk stands in front of one",
  HANGS_OVER_DOOR: "a mirror hangs across a door or opening on its wall",
  HOOD_NOT_OVER_OVEN: "a hood does not hang over the whole width of an oven (the hob) or cooktop on its wall",
  COOKTOP_NO_LANDING: `a cooktop has less than ${COOKTOP_LANDING.narrow}mm of worktop on one side or ${COOKTOP_LANDING.wide}mm on the other, before a sink, tall furniture, a wall or the end of the units, or on an island less than ${COOKTOP_BEHIND}mm behind it`,
  COOKTOP_UNDER_WINDOW: "a cooktop stands under a window on its wall",
  BED_HEAD_AT_WINDOW: `a bed's head stands against a window: the window, in the wall within ${BED_HEAD_GAP}mm behind it, runs more than ${BED_WINDOW_OVERLAP}mm across the bed's width`,
  COT_AT_WINDOW: `a cot stands less than ${COT_WINDOW_GAP}mm from a window`,
  UNIT_GAP: `in a kitchen, a unit stops less than ${UNIT_GAP}mm short of a wall, a wardrobe or the next unit, leaving a slot too narrow to use; beside a fridge, a slot up to ${FRIDGE_AIR}mm is for air`,
  COFFEE_TABLE_CLOSE: `a coffee table stands less than ${COFFEE_TABLE_GAP}mm from the front of a sofa or armchair`,
  WARDROBE_WALL_GAP: `a wardrobe stops less than ${WARDROBE_WALL_GAP}mm short of a wall at one end, leaving a slot too narrow to use`,
  SHOWER_NOT_IN_CORNER: "a \"quadrant\", \"pentagon\" or \"corner\" shower does not stand in a room corner, with its back and its corner end against walls",
  BATH_NOT_IN_CORNER: "a \"quadrant\" or \"pentagon\" bath does not stand in a room corner, with its back and its corner end against walls",
  CABINET_NOT_IN_CORNER: "a \"corner\" cabinet does not stand in a room corner, with its back and its corner end against walls",
  SINK_NOT_IN_CORNER: "a \"corner\" sink or basin does not stand in a room corner, with its back and its corner end against walls",
  DESK_NOT_IN_CORNER: "a \"corner\" desk without a \"return\" does not stand in a room corner, with its back and its corner end against walls",
  FIREPLACE_NOT_IN_CORNER: { fireplaces: "a \"corner\" fireplace does not stand in a room corner, with its back and its corner end against walls" },
  DOOR_OVER_DROP: {
    main: "a door above the first storey opens outward, or slides on the outside, with no floor outside it, where a guard stands across it",
    apartments: "so does a glass door on any storey of an apartment above street level"
  },
  SLIDING_DOOR_NO_WALL: "a sliding or pocket door's leaf has less free wall beside the opening than it is wide, before the wall ends, another wall meets it, or another opening or sliding leaf stands in its way",
  SLIDING_DOOR_BLOCKED: `furniture or a partition stands or hangs within ${SLIDING_DOOR_REACH}mm of the wall where a sliding door's leaf runs`,
  POCKET_WALL_TOO_THIN: `a pocket door's wall is thinner than ${POCKET_MIN_WALL}mm`,
  POCKET_IN_BEARING_WALL: "a pocket door is cut into a bearing or outer wall, which then spans the opening and the pocket",
  POCKET_WALL_FIXTURE: `a fixture's pipes (${PIPED_FURNITURE.map((type) => type.toLowerCase()).join(", ")}) or screws (${SCREWED_FURNITURE.map((type) => type.toLowerCase()).join(", ")}) are in the wall a pocket door's leaf slides into`,
  DOOR_SWINGS_COLLIDE: "two door leaves swing into the same floor",
  DOOR_BLOCKS_DOORWAY: `a hinged door between two rooms stands open within ${LEAF_BEFORE_DOORWAY}mm in front of more than half of another doorway`,
  BALCONY_UNSUPPORTED: `a balcony reaches more than ${BALCONY_CANTILEVER}mm out from the house with no column, and no room below, under its outer part`,
  DOOR_HINGE_SIDE: `a hinged door is hung from the side away from a wall that stands within ${DOOR_CORNER_GAP}mm of its handle, so it opens out into the room instead of back against that wall, with no wall that near its hinges either`,
  CLEARANCE_BLOCKED: {
    main: "furniture stands in the clear floor another piece, a door or a window needs (for a window, only tall furniture and hooks); a wall_cabinet or hood takes no floor, so it blocks only a door's landing, and a mirror, flat on the wall, blocks none; a partition blocks them all as a wall does, but a low one no window that is not tall",
    coveredTerraces: "a post of a covered terrace's roof stands in the clear floor a piece, a door or an opening needs",
    fireplaces: "a chimney or vent channel, on its own storey or one it rises through, stands in the clear floor a piece, a door or an opening needs",
    buildings: "a post of a carport's roof stands in the clear floor its car needs",
    terraceEdges: `a wall on a terrace, higher than ${LOW_PARTITION}mm or before a \"tall\":true window, stands within ${WINDOW_CLEARANCE}mm in front of a window, outside it`
  },
  WAY_BLOCKED: `the only way to a piece of furniture, a side of a table with chairs, or a door is through a gap narrower than ${EDGE_PAST}mm, between two pieces or a piece and a wall; ${EDGE_PAST_LOW}mm beside a piece no higher than a bed, a sofa or an armchair`,
  PARTITION_DIVIDES_ROOM: `a partition leaves no way at least ${PARTITION_WAY}mm wide between two parts of its room`,
  CLEARANCE_INTO_WALL: "the clear floor a piece of furniture, a door or a window needs runs into a wall",
  CURTAINS_BLOCKED: "furniture or a partition stands where a window's curtains hang",
  OPENINGS_OVERLAP: "two openings overlap on the same wall; a door may stand inside a window, but not stick out of it",
  OPENING_SPANS_ROOMS: "a door or opening spans the walls of two different rooms",
  ENCLOSED_EMPTY_CELL: "a grid cell surrounded by rooms belongs to no room",
  UNUSED_GRID_LINE: "a line of the grid, or a gridline, is the edge of no room, terrace, stair or void on any storey, so it can be dropped",
  STEPS_BLOCKED: { terraceEdges: "outside steps run into the house, a terrace, a window well, a garage's ramp or other steps, or a wall stands along the edge they go down from, or furniture or plants on the terrace leave less than " + STEPS_WAY + "mm of a flight's top clear (all of a narrower one), " + STEPS_CLEAR + "mm deep" },
  FURNITURE_IN_RAILING: { terraceEdges: "a piece stands in a \"solid\" railing, which stands just inside the edge of its terrace" },
  WINDOW_WELL_TOO_DEEP: { basements: `a basement window's well is deeper than ${WELL_MAX_DEPTH / 1000}m from the ground to its sill (a tall window's, to the floor)` },
  WINDOW_WELL_BLOCKED: { basements: "a basement window's well runs into a terrace of the ground storey or another well" },
  STOREY_NOT_REACHED: {
    main: "no space on a storey can be reached from an entrance, because no connected stair arrives there",
    basements: "a basement is reached only by a stair written in it, rising to the storey above"
  },
  ROOF_NOTHING_TO_COVER: {
    roofs: "a roof is on a storey with nothing open to the sky",
    coveredTerraces: "a roof is \"over\" a terrace, or \"covers\" names one, and the storey above covers all of it"
  },
  STAIR_NOT_CONNECTED: "a stair has no door or opening on one of the two storeys it joins",
  STAIR_WRONG_END: "on the lower storey a stair is entered only away from its foot, or on the upper storey left only away from its head: an opening in the side of a flight counts only beside its first or last tread",
  STAIR_ENDS_AT_WALL: `a stair's foot or head is at a wall, so it is stepped onto or off sideways: the wall across that end leaves less than ${STAIR_END_OPENING}mm of the flight's width open, and no opening in the flight's side is beside its first or last tread`,
  STAIR_TOO_STEEP: `a stair's flights give treads shallower than ${STAIR_MIN_GOING}mm for its rise (risers are at most 200mm)`,
  STAIR_TOO_NARROW: `a stair flight is narrower than ${STAIR_MIN_WIDTH}mm clear, also between its outer wall and the wall of a room under the flight beside it`,
  ATTIC_HEADROOM: { roofs: "an opening or piece of furniture rises above the slope of an attic roof" },
  LOW_HEADROOM: `under a stair, a piece people sit, lie or wash at has less than ${HEADROOM_SEATED}mm over it, or the floor they stand on in front of it, a shower, a squat toilet or a hall's floor less than ${HEADROOM_STANDING}mm; a piece stands or hangs higher than the stair's underside; or a door or window there does not fit under it`,
  LOW_FLOOR_EMPTY: `a room other than a store takes floor under a stair less than ${HEADROOM_SEATED}mm high, more than ${LOW_FLOOR_EMPTY / 1e6} m² of it with nothing on it`,
  UNSUPPORTED_ROOM: "an upper-storey room stands over no room of the storey below and is not marked \"overhang\":true",
  VOID_NOT_OVER_ROOM: "a void does not open onto a room of the storey below",
  BEARING_NOT_STACKED: "a bearing wall on an upper storey has no wall, and no columns, under it on the storey below",
  WET_ROOM_NOT_STACKED: `an upstairs bathroom or WC has no bathroom, WC, kitchen, utility or plumbed room within ${WET_STACK_REACH}mm below`,
  COLUMN_NOT_STACKED: "a column on an upper storey has no column, bearing wall or outer wall under it on the storey below",
  COLUMN_IN_OPENING: "a column stands in a door, an opening or a window, or where its leaf swings",
  COLUMN_IN_STAIR: "a column stands in a stair",
  COLUMN_OUTSIDE: "a column stands outside every room and terrace",
  FIREPLACE_NO_CHIMNEY: { fireplaces: "a fireplace indoors has no chimney behind it for its flue to join, on its storey or rising from one below" },
  SHAFT_IN_OPENING: { fireplaces: "a door, an opening or a window cuts a chimney or vent channel, on its own storey or one it rises through, or a leaf swings into one" },
  SHAFT_IN_STAIR: { fireplaces: "a chimney or vent channel rises through a stair" },
  CHIMNEY_STACK_TALL: { fireplaces: "a chimney leaves the roof so low beside a higher roof that its stack must stand more than 4.5 times its least width above the roof" },
  OPTION_ALWAYS_PICKED: { options: "a \"pick\":\"one\" group of options has only one, so it is always picked" },
  PLAN_WARNINGS: { buildings: "the plan a building takes by its \"hash\" has warnings of its own" },
  BUILDING_SIZE_MISMATCH: { buildings: "a building's \"width\" and \"depth\" are not the outer size of the plan it is built to" },
  UNUSED_PLAN: { buildings: "a plan of a plot's file is the plan of no building" },
  INFER_MISMATCH: "a value written in \"inferred\" differs from what the compiler computes"
};

/** The checks that give advice, not warnings: a matter of judgement, which check --strict never fails on. */
export const ADVICE: ReadonlySet<string> = new Set(["COFFEE_TABLE_CLOSE", "NO_BATHROOM", "PRIVATE_THROUGH_DAY_ROOM", "BEDROOM_SMALL_FOR_BED", "BED_HEAD_AT_WINDOW", "COT_AT_WINDOW", "LOW_FLOOR_EMPTY",
  "BATHROOM_NARROW", "DOOR_HINGE_SIDE", "BEARING_NOT_STACKED", "WET_ROOM_NOT_STACKED", "FEW_BATHROOMS", "DAY_ROOM_DEEPER", "CIRCULATION_SHARE", "FIREPLACE_NO_CHIMNEY", "CHIMNEY_STACK_TALL"]);

/** Every warning check gives, by its code, with what it means. */
export const WARNING_CODES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(WARNINGS).map(([code, text]) => [code, typeof text === "string" ? text : Object.values(text).join("; ")])
);

/** The warnings a part of the specification explains: the main one's, or an add-on's own and what it adds to others. */
export function warningsOf(part: "main" | AddonId): Array<[code: string, text: string]> {
  return Object.entries(WARNINGS).flatMap(([code, text]) => {
    const own = typeof text === "string" ? (part === "main" ? text : undefined) : text[part];
    return own === undefined ? [] : [[code, own] as [string, string]];
  });
}

const WET_FIXTURES: readonly FurnitureType[] = ["TOILET", "BIDET", "SHOWER", "BATHTUB"];
/**
 * Units that stand in runs along the walls and meet in corners: kitchen and laundry units, and wardrobes (an L of
 * rails in a walk-in wardrobe). Two units of one run on perpendicular walls do not block each other's clearance.
 */
const RUNS: ReadonlyArray<readonly FurnitureType[]> = [["CABINET", "SINK", "OVEN", "COOKTOP", "FRIDGE", "DISHWASHER", "WASHER"], ["WARDROBE"]];

/**
 * HOOKS hang on the wall above a bench on the same wall: the two share the floor, and neither stands in the other's
 * clearance. A bench elsewhere is furniture like any other.
 */
function underHooks(a: ResolvedFurniture, b: ResolvedFurniture): boolean {
  const [hooks, seat] = a.type === "HOOKS" ? [a, b] : [b, a];
  if (hooks.type !== "HOOKS" || !UNDER_HOOKS.includes(seat.type) || hooks.wall !== seat.wall) return false;
  if (seat.rotate) return Math.min(alongExtent(hooks)[1], alongExtent(seat)[1]) - Math.max(alongExtent(hooks)[0], alongExtent(seat)[0]) > EPSILON;
  return Math.min(hooks.offset + hooks.width, seat.offset + seat.width) - Math.max(hooks.offset, seat.offset) > EPSILON;
}

/**
 * A WALL_CABINET, HOOD or MIRROR hangs on the wall over a piece that does not reach up to it (anything but tall
 * furniture): the two share the floor, and neither stands in the other's way. A full-length (TALL) mirror comes down
 * almost to the floor, so nothing stands in front of it.
 */
function hangsOver(a: ResolvedFurniture, b: ResolvedFurniture): boolean {
  if (a.tall || b.tall) return false;
  const hungA = WALL_HUNG.includes(a.type);
  if (hungA === WALL_HUNG.includes(b.type)) return false;
  return !TALL_FURNITURE.includes((hungA ? b : a).type);
}

/**
 * Whether a piece in the floor a window keeps clear is in its way: tall furniture is, also before a window down to the
 * floor, where a sofa, a bed or a table may stand. Plants in pots and planters never are: they belong in the light, and are easily moved.
 */
function blocksWindow(item: ResolvedFurniture): boolean {
  return !POTTED_PLANTS.includes(item.type) && TALL_FURNITURE.includes(item.type);
}

/** The part of a wall mirror that hangs behind a vanity desk's own mirror, which stands at the back of the desk. */
function behindVanity(mirror: ResolvedFurniture, desk: ResolvedFurniture): Point[] | undefined {
  if (mirror.type !== "MIRROR" || desk.deskType !== "VANITY" || mirror.wall !== desk.wall || desk.rotate || desk.padding > BEHIND_VANITY) return undefined;
  const { a0, a1, d } = vanityMirror(desk.width);
  const hidden = intersection(mirror.footprint, localRectangle(desk, a0, -desk.padding, a1, d));
  return hidden.length >= 3 && Math.abs(signedArea(hidden)) > OVERLAP_TOLERANCE / 10 ? hidden : undefined;
}

/** How to clear the floor beside a BIDET of a piece that stands in it: on the same wall, the OFFSET that moves one along. */
function besideBidet(bidet: ResolvedFurniture, other: ResolvedFurniture, end: FurnitureEnd, depth: number): string {
  const why = `To sit astride a bidet takes ${mm(bidet.width + 2 * depth)} of width, centred on it: keep the ${pieceWord(other)} ${mm(depth)} from its side`;
  if (other.wall !== bidet.wall) return `${why}.`;
  const [low, high] = end === "START" ? [other, bidet] : [bidet, other];
  return `${why}, with the ${pieceWord(high)} at OFFSET=${mm(low.offset + low.width + depth)} or more.`;
}

function rectangle(minX: number, minY: number, maxX: number, maxY: number): Point[] {
  return [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
}

/** A piece's extent along its wall, in plan coordinates: x on a TOP or BOTTOM wall, y on a LEFT or RIGHT one. */
function alongExtent(item: ResolvedFurniture): [number, number] {
  const values = item.footprint.map((point) => isHorizontal(item.side) ? point.x : point.y);
  return [Math.min(...values), Math.max(...values)];
}

function isHorizontal(side: WallSide): boolean {
  return side === "TOP" || side === "BOTTOM";
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function uncapitalize(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

const DRY_ROOMS: readonly RoomType[] = ["LIVING", "KITCHEN", "DINING", "BEDROOM", "OFFICE", "CIRCULATION"];

/**
 * Reports a warning. `place` says where it is, where the check knows better than its source line does: without one, it
 * is the thing that line defines (placeByLine).
 */
function warn(plan: ResolvedPlan, code: string, message: string, location?: SourceLocation, place?: { storey?: string | undefined; areas?: Point[][]; outlines?: Point[][] }): void {
  const where: DiagnosticPlace | undefined = tidyPlace(place);
  const diagnostic: Diagnostic = { code, message, severity: ADVICE.has(code) ? "advice" : "warning", location, ...(where ? { place: where } : {}) };
  plan.diagnostics.push(diagnostic);
}

function m(value: number): string {
  return `${Number((value / 1000).toFixed(2))}m`;
}

function mm(value: number): string {
  return `${Math.round(value)}mm`;
}

/** A size a whole number of mm short of what it needs: less than half a mm is rounding. */
const HALF_MM = 0.5;

/** A size that is less than `least`, in words that show it: to the mm, rounded down, where m() would name `least` itself. */
function under(value: number, least: number): string {
  return m(value) === m(least) ? mm(Math.min(Math.round(value), Math.ceil(least) - 1)) : m(value);
}

/** The same for an area. */
function sqmUnder(value: number, least: number): string {
  return sqm(value) === sqm(least) ? `${Number((Math.floor(value / 1e4) / 100).toFixed(2))} m²` : sqm(value);
}

function sqm(value: number): string {
  return `${Number((value / 1e6).toFixed(2))} m²`;
}

// ---------- convex polygon geometry ----------

function signedArea(polygon: Point[]): number {
  let area = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!;
    const b = polygon[(index + 1) % polygon.length]!;
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function counterClockwise(polygon: Point[]): Point[] {
  return signedArea(polygon) < 0 ? [...polygon].reverse() : polygon;
}

/** How far a point is from the nearest edge of a polygon. */
function edgeDistance(point: Point, polygon: Point[]): number {
  let nearest = Infinity;
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!;
    const b = polygon[(index + 1) % polygon.length]!;
    const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length));
    nearest = Math.min(nearest, Math.hypot(point.x - a.x - t * (b.x - a.x), point.y - a.y - t * (b.y - a.y)));
  }
  return nearest;
}

/** The nearest two polygons that do not overlap come to each other, mm. */
export function polygonDistance(a: Point[], b: Point[]): number {
  return Math.min(...a.map((point) => edgeDistance(point, b)), ...b.map((point) => edgeDistance(point, a)));
}

/** Area of the intersection of two convex polygons. */
export function overlapArea(subject: Point[], clip: Point[]): number {
  const output = intersection(subject, clip);
  return output.length < 3 ? 0 : Math.abs(signedArea(output));
}

/** How deep an overlap goes, mm: the least width of a convex polygon, measured across each of its edges. */
function depthOf(polygon: readonly Point[]): number {
  let least = Infinity;
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length <= EPSILON) return;
    least = Math.min(least, Math.max(...polygon.map((point) => Math.abs((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)) / length)));
  });
  return polygon.length < 3 || least === Infinity ? 0 : least;
}

/** The intersection of two convex polygons (Sutherland-Hodgman clipping). */
function intersection(subject: Point[], clip: Point[]): Point[] {
  let output = counterClockwise(subject);
  const clipper = counterClockwise(clip);
  for (let index = 0; index < clipper.length && output.length > 0; index += 1) {
    const a = clipper[index]!;
    const b = clipper[(index + 1) % clipper.length]!;
    const inside = (point: Point): boolean => (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) >= -EPSILON;
    const intersect = (p: Point, q: Point): Point => {
      const a1 = b.y - a.y;
      const b1 = a.x - b.x;
      const c1 = a1 * a.x + b1 * a.y;
      const a2 = q.y - p.y;
      const b2 = p.x - q.x;
      const c2 = a2 * p.x + b2 * p.y;
      const determinant = a1 * b2 - a2 * b1;
      if (Math.abs(determinant) < EPSILON) return q;
      return { x: (b2 * c1 - b1 * c2) / determinant, y: (a1 * c2 - a2 * c1) / determinant };
    };
    const input = output;
    output = [];
    for (let current = 0; current < input.length; current += 1) {
      const p = input[current]!;
      const q = input[(current + 1) % input.length]!;
      if (inside(q)) {
        if (!inside(p)) output.push(intersect(p, q));
        output.push(q);
      } else if (inside(p)) {
        output.push(intersect(p, q));
      }
    }
  }
  return output;
}

function center(points: Point[]): Point {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length
  };
}

function inside(point: Point, room: ResolvedRoom): boolean {
  if (room.half) return spaceContains(room, point);
  // A terrace covers its ground, past its grid lines as far as the outer walls reach.
  if (room.outline) return outlineHolds(room.outline, point, EPSILON);
  return point.x > room.bounds.minX - EPSILON && point.x < room.bounds.maxX + EPSILON
    && point.y > room.bounds.minY - EPSILON && point.y < room.bounds.maxY + EPSILON;
}

// ---------- doors ----------

export interface DoorSweep {
  opening: ResolvedOpening;
  hinge: Point;
  /** The quarter disk the leaf sweeps, as a convex polygon. */
  area: Point[];
  swingsInto: string;
  /** The leaf's width: how far it sweeps from its hinge, mm. */
  radius: number;
}

/** The leaf geometry used by the renderer: hinge end, and the direction the leaf opens. */
export function doorLeafGeometry(opening: ResolvedOpening): { hinge: Point; closed: Point; open: Point } {
  const atEnd = opening.hinge === "LEFT" ? leftAtEnd(opening) : !leftAtEnd(opening);
  const hinge = atEnd ? opening.end : opening.start;
  const other = atEnd ? opening.start : opening.end;
  const length = Math.hypot(other.x - hinge.x, other.y - hinge.y) || 1;
  const inward = openingInward(opening);
  const direction = opening.swing === "OUTWARD" ? -1 : 1;
  return {
    hinge,
    closed: { x: (other.x - hinge.x) / length, y: (other.y - hinge.y) / length },
    open: { x: inward.x * direction, y: inward.y * direction }
  };
}

/** The floor each leaf of a door sweeps, swinging into `swingsInto`: a quarter disk per leaf. */
export function sweepsFor(plan: ResolvedPlan, opening: ResolvedOpening, hosts: ResolvedWall[], swingsInto: string): DoorSweep[] {
  const wall = hosts[0];
  const room = allSpaces(plan).find((candidate) => candidate.name === swingsInto);
  // Start the sweep at the wall face on the side the door opens to.
  const face = !wall ? 0 : wall.type === "OUTER" ? room && room.type !== "TERRACE" ? wall.inside : wall.outside : wall.thickness / 2;
  // A leaf hangs on the inner edge of its jamb and sweeps a quarter circle as wide as the leaf.
  return openingLeaves(opening).map((leaf) => {
    const hinge = {
      x: leaf.jamb.x + leaf.open.x * face + leaf.closed.x * leaf.frame,
      y: leaf.jamb.y + leaf.open.y * face + leaf.closed.y * leaf.frame
    };
    const area: Point[] = [hinge];
    const steps = 8;
    for (let step = 0; step <= steps; step += 1) {
      const angle = (Math.PI / 2) * (step / steps);
      area.push({
        x: hinge.x + leaf.width * (Math.cos(angle) * leaf.closed.x + Math.sin(angle) * leaf.open.x),
        y: hinge.y + leaf.width * (Math.cos(angle) * leaf.closed.y + Math.sin(angle) * leaf.open.y)
      });
    }
    return { opening, hinge, area, swingsInto, radius: leaf.width };
  });
}

// ---------- spaces ----------

export interface SpaceIndex {
  spaces: ResolvedRoom[];
  byName: Map<string, ResolvedRoom>;
  members: (name: string) => ResolvedRoom[];
  root: (name: string) => ResolvedRoom | undefined;
  typeOf: (name: string) => SpaceType | undefined;
  label: (name: string) => string;
}

type SpaceType = RoomType | "OUTSIDE" | "TERRACE" | "STAIR" | "VOID";

export function indexSpaces(plan: ResolvedPlan): SpaceIndex {
  const spaces = allSpaces(plan);
  const byName = new Map(spaces.map((room) => [room.name, room]));
  const parent = new Map<string, string>();
  for (const room of spaces) for (const child of room.merge) parent.set(child, room.name);
  const members = (name: string): ResolvedRoom[] => spaces.filter((room) => {
    for (let current: string | undefined = room.name; current; current = parent.get(current)) {
      if (current === name) return true;
    }
    return false;
  });
  const root = (name: string): ResolvedRoom | undefined => {
    const room = byName.get(name);
    return room ? byName.get(room.compound) ?? room : undefined;
  };
  const typeOf = (name: string): SpaceType | undefined => {
    if (name === OUTSIDE) return "OUTSIDE";
    const room = byName.get(name);
    if (!room) return undefined;
    if (room.type !== "ROOM") return room.type;
    return room.roomType ?? root(name)?.roomType;
  };
  // A space as diagnostics name it: Bedroom1, or with a LABEL, Main bedroom (Bedroom1), as the source needs its NAME.
  // A LABEL that already holds the NAME, as Galley kitchen does Galley, is enough to find it by.
  const label = (name: string): string => {
    if (name === OUTSIDE) return "the outside";
    const shown = byName.get(name)?.label;
    return shown !== undefined && shown !== name && !holdsName(shown, name) ? `${shown} (${name})` : shown ?? name;
  };
  return { spaces, byName, members, root, typeOf, label };
}

/** Whether a LABEL holds a room's NAME, as a word or a run of words: Galley kitchen holds Galley, Bedroom 2 Bedroom2. */
function holdsName(label: string, name: string): boolean {
  const words = label.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const wanted = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (let first = 0; first < words.length; first += 1) {
    let joined = "";
    for (let last = first; last < words.length && joined.length < wanted.length; last += 1) {
      joined += words[last];
      if (joined === wanted) return true;
    }
  }
  return false;
}

function sideOf(room: ResolvedRoom, wall: ResolvedWall): string {
  if (isDiagonal(wall)) return "DIAGONAL";
  const vertical = Math.abs(wall.start.x - wall.end.x) < EPSILON;
  if (vertical) return Math.abs(wall.start.x - room.bounds.minX) < EPSILON ? "LEFT" : "RIGHT";
  return Math.abs(wall.start.y - room.bounds.minY) < EPSILON ? "BOTTOM" : "TOP";
}

const OPPOSITE_SIDE: Readonly<Record<string, string>> = { LEFT: "RIGHT", RIGHT: "LEFT", TOP: "BOTTOM", BOTTOM: "TOP" };

/** Everything across the walls of a space: other spaces and the outside, with the side of the space they are on. */
function borders(plan: ResolvedPlan, index: SpaceIndex, name: string): Array<{ name: string; side: string }> {
  const members = new Set(index.members(name).map((room) => room.name));
  const found: Array<{ name: string; side: string }> = [];
  for (const wall of plan.walls) {
    const own = wallRooms(wall).find((room) => members.has(room));
    // A room under a stair's higher flights, or over its first steps, is behind them: nobody goes from one to the other there.
    if (!own || wall.rooms.some((room) => index.byName.get(room)?.type === "STAIR" && stairBeside(index.byName.get(room)!, wall) === "STEPS")) continue;
    // The side of a wall inside a stair's rectangle is the room's, seen from the stair.
    const others = acrossWall(wall, (room) => members.has(room));
    const across = others[0];
    const inside = index.byName.get(own)!.type === "STAIR" && across !== undefined && wallInStair(index.byName.get(own)!, wall);
    const side = inside ? OPPOSITE_SIDE[sideOf(index.byName.get(across)!, wall)]! : sideOf(index.byName.get(own)!, wall);
    for (const other of others.length > 0 ? others : wall.type !== "INNER" ? [OUTSIDE] : []) {
      if (!found.some((entry) => entry.name === other && entry.side === side)) found.push({ name: other, side });
    }
  }
  return found;
}

function formatBorders(entries: Array<{ name: string; side: string }>, index: SpaceIndex): string {
  const grouped = new Map<string, string[]>();
  for (const entry of entries) grouped.set(entry.name, [...(grouped.get(entry.name) ?? []), entry.side]);
  return [...grouped].map(([name, sides]) => `${index.label(name)} (${sides.join(", ").toLowerCase()})`).join(", ");
}

/** "a, b and c". */
function listed(entries: readonly string[], joint = "and"): string {
  return entries.length > 1 ? `${entries.slice(0, -1).join(", ")} ${joint} ${entries.at(-1)}` : entries[0] ?? "";
}

/** How the diagnostics of a plan name its pieces, doors and windows. */
export function namesIn(plan: ResolvedPlan, index: SpaceIndex): Names {
  return namesOf(plan.furniture, physicalOpenings(plan), index, (opening) =>
    plan.connections.find(({ location }) => location.line === opening.location.line && location.column === opening.location.column)?.rooms);
}

// ---------- summary ----------

export interface RoomSummary {
  name: string;
  /** The space's LABEL, when it has one. */
  label?: string;
  type?: RoomType | "TERRACE" | "GARDEN" | "CARPORT" | "STAIR" | "VOID";
  /** With storeys: the storey the space is on (for a stair, the one it starts from). */
  storey?: string;
  /** A ROOM with HALF: its innerDimensions are the triangle's two legs. */
  half?: HalfCorner;
  innerDimensions?: [number, number];
  area: number;
  access: string[];
  /** For a part of a MERGE, the room it is part of: its own doors are listed in access, the way into it is that room. */
  partOf?: string;
  /** For a stair, the rooms that take the floor under its higher flights: `area` is without it, innerDimensions with it. */
  over?: string[];
  windows: number;
}

export interface PlanSummary {
  rooms: RoomSummary[];
  /** Net floor area of rooms and stairs (terraces, voids and stairwells excluded), in mm². */
  netArea: number;
  /** CIRCULATION rooms and stairs, in mm². */
  circulationArea: number;
  circulationShare: number;
  /** With storeys: each storey's net area, lowest first. */
  storeys?: Array<{ name: string; label?: string; height: number; area: number }>;
  /** A plot spec's buildings, plugged into its sockets, in source order; their areas are not in netArea. */
  plans?: PlacementSummary[];
  /** A plot spec: its land, and its sockets in source order. */
  plot?: PlotSummary;
}

export interface PlotSummary {
  name: string;
  label?: string;
  /** The land inside the fence, mm². */
  area: number;
  /** What the sockets, their surrounds and the paths leave of it, mm². */
  gardenArea: number;
  sockets: SocketSummary[];
}

export interface SocketSummary {
  name: string;
  label?: string;
  type: "BUILDING" | "CARPORT" | "POOL";
  /** Its bottom-left corner on the plot, mm. */
  x: number;
  y: number;
  /** Its size: its building's, or SIZE while nothing is plugged in, mm. */
  size: [number, number];
  /** The side its way in is on; door when it is its building's front door. */
  entrance: WallSide;
  door: boolean;
  /** Where its building was found (a path, the cache or plandl.com) and its hash; absent while empty. */
  source?: string;
  hash?: string;
  /** Net floor area of its building, all storeys, mm². */
  area?: number;
  storeys?: number;
}

export interface PlacementSummary {
  name: string;
  label?: string;
  hash: string;
  source: string;
  /** The grid lines its outer left and bottom sides lie on, as indices of the resolved grid. */
  x: number;
  y: number;
  /** The same lines as the plan writes them, GRID's index or a GRIDLINE's NAME; only on a grid with GRIDLINE lines. */
  lines?: { x: string; y: string };
  rotate: number;
  mirror: boolean;
  /** Outer size after the turn, mm. */
  outerDimensions: [number, number];
  /** Net floor area, all storeys, mm². */
  area: number;
  /** How many storeys it has (1 without STOREY lines). */
  storeys: number;
}

/** Spaces directly connected to a room or terrace (or its merged members) through doors and openings. */
export function accessOf(plan: ResolvedPlan, name: string): string[] {
  const index = indexSpaces(plan);
  const members = new Set(index.members(name).map((room) => room.name));
  const result: string[] = [];
  for (const connection of plan.connections) {
    const [a, b] = connection.rooms;
    const other = members.has(a) && !members.has(b) ? b : members.has(b) && !members.has(a) ? a : undefined;
    if (other && !result.includes(other)) result.push(other);
  }
  return result;
}

export function summarizePlan(plan: ResolvedPlan): PlanSummary {
  const index = indexSpaces(plan);
  // A stair is listed once, on the storey it starts from. With storeys, spaces are listed storey by storey in source order.
  const listed = index.spaces.filter((room) => room.stair?.part !== "TOP");
  if (plan.storeys) {
    const order = plan.storeys.map((storey) => storey.name);
    listed.sort((a, b) => order.indexOf(a.storey!) - order.indexOf(b.storey!) || a.location.line - b.location.line);
  }
  const rooms: RoomSummary[] = listed.map((room) => {
    const members = new Set(index.members(room.name).map((member) => member.name));
    return {
      name: room.name,
      ...(room.label !== undefined ? { label: room.label } : {}),
      type: room.type === "ROOM" ? room.roomType : room.terraceType ?? room.type,
      ...(room.storey !== undefined ? { storey: room.storey } : {}),
      ...(room.half ? { half: room.half } : {}),
      innerDimensions: room.innerDimensions,
      area: room.area,
      access: accessOf(plan, room.name),
      ...(room.compound !== room.name ? { partOf: room.compound } : {}),
      ...(room.under ? { over: [...new Set(room.under.map((claim) => claim.room))] } : {}),
      windows: plan.openings.filter((opening) => opening.type === "WINDOW" && !opening.inferred && members.has(opening.component)).length
    };
  });
  const roots = plan.rooms.filter((room) => room.compound === room.name);
  const flights = plan.stairs.filter((stair) => stair.stair?.part === "BOTTOM" && !stair.stair.outside);
  // The floor inside an L stair is floor on its upper storey as well.
  const stairArea = flights.reduce((sum, stair) => sum + stair.area, 0)
    + plan.stairs.filter((stair) => stair.stair?.part === "TOP" && !stair.stair.outside).reduce((sum, stair) => sum + stair.stair!.floor, 0);
  const netArea = roots.reduce((sum, room) => sum + room.area, 0) + stairArea;
  const circulationArea = roots.filter((room) => room.roomType === "CIRCULATION").reduce((sum, room) => sum + room.area, 0) + stairArea;
  const summary: PlanSummary = { rooms, netArea, circulationArea, circulationShare: netArea > 0 ? circulationArea / netArea : 0 };
  // A CARPORT or POOL is built in: it has no file of its own to list.
  const placed = plan.plans?.filter((placement) => placement.hash !== "");
  if (placed?.length) summary.plans = placed.map((placement) => ({
    name: placement.name,
    ...(placement.label !== undefined ? { label: placement.label } : {}),
    hash: placement.hash,
    source: placement.source,
    x: placement.bounds.minX,
    y: placement.bounds.minY,
    rotate: placement.rotate,
    mirror: placement.mirror,
    outerDimensions: placement.outerDimensions,
    area: placement.area,
    storeys: placement.plan.storeys?.length ?? 1
  }));
  if (plan.plot) {
    const placements = new Map((plan.plans ?? []).map((placement) => [placement.name, placement]));
    summary.plot = {
      name: plan.plot.name,
      ...(plan.plot.label !== undefined ? { label: plan.plot.label } : {}),
      area: plan.plot.area,
      gardenArea: plan.plot.gardenArea,
      sockets: (plan.sockets ?? []).map((socket) => {
        const placement = placements.get(socket.name);
        return {
          name: socket.name,
          ...(socket.label !== undefined ? { label: socket.label } : {}),
          type: socket.type,
          x: socket.bounds.minX,
          y: socket.bounds.minY,
          size: [socket.bounds.maxX - socket.bounds.minX, socket.bounds.maxY - socket.bounds.minY] as [number, number],
          entrance: socket.entrance.side,
          door: socket.entrance.door,
          ...(placement && socket.type === "BUILDING" ? { source: placement.source, hash: placement.hash, area: placement.area, storeys: placement.plan.storeys?.length ?? 1 } : {})
        };
      })
    };
  }
  if (plan.storeys) summary.storeys = plan.storeys.map((storey) => ({
    name: storey.name,
    ...(storey.label !== undefined ? { label: storey.label } : {}),
    height: storey.height,
    area: storey.area
  }));
  return summary;
}

// ---------- coverage ----------

/** How fully check could look at one part of a plan: `skipped` when the plan has nothing for it yet, `partial` when only some. */
export interface CoverageEntry {
  /** rooms, furniture, routes, home, storeys; for a plot spec plot, buildings, paths. */
  family: string;
  status: "ran" | "partial" | "skipped";
  /** Why not all of it ran, and what was not checked. */
  reason?: string;
}

/** Rooms that are furnished in a finished plan: without furniture, their clearances go unchecked. */
const FURNISHED_TYPES: readonly RoomType[] = ["LIVING", "KITCHEN", "DINING", "BEDROOM", "OFFICE", "BATHROOM", "WC"];

/**
 * Which families of checks check could run on a plan, which only in part and which not at all, and why: a plan with
 * no furniture, no PLOT or untyped rooms passes the checks it gave them nothing for.
 */
export function coverageOf(plan: ResolvedPlan): CoverageEntry[] {
  if (plan.plot) {
    const empty = (plan.sockets ?? []).filter((socket) => socket.type === "BUILDING" && !socket.filled);
    return [
      { family: "plot", status: "ran" },
      empty.length === 0
        ? { family: "buildings", status: "ran" }
        : { family: "buildings", status: empty.length === (plan.sockets ?? []).filter((socket) => socket.type === "BUILDING").length ? "skipped" : "partial", reason: `${listed(empty.map((socket) => socket.name))} ${empty.length > 1 ? "have" : "has"} no plan ("hash", "plan", or plandl check --building ${empty[0]!.name}=file.plandl.json): ${empty.length > 1 ? "their" : "its"} "size" and "entrance" stand in for the plan and its front door` },
      (plan.paths ?? []).length > 0 ? { family: "paths", status: "ran" } : { family: "paths", status: "skipped", reason: "no path" }
    ];
  }
  const index = indexSpaces(plan);
  const roots = index.spaces.filter((space) => space.type === "ROOM" && space.compound === space.name);
  const typed = (room: ResolvedRoom): boolean => index.members(room.name).some((member) => member.roomType !== undefined);
  const typeOf = (room: ResolvedRoom): RoomType | undefined => room.roomType;
  const names = (rooms: readonly ResolvedRoom[]): string => listed(rooms.map((room) => index.label(room.name)));
  const furnished = (room: ResolvedRoom): boolean => {
    const members = new Set(index.members(room.name).map((member) => member.name));
    return plan.furniture.some((item) => members.has(item.room));
  };
  const coverage: CoverageEntry[] = [];

  const untyped = roots.filter((room) => !typed(room));
  coverage.push(roots.length === 0
    ? { family: "rooms", status: "skipped", reason: "no room" }
    : untyped.length > 0
      ? { family: "rooms", status: "partial", reason: `${names(untyped)} ${untyped.length > 1 ? "have" : "has"} no type: no size, window or fixture checks there` }
      : { family: "rooms", status: "ran" });

  const bare = roots.filter((room) => FURNISHED_TYPES.includes(typeOf(room) as RoomType) && !furnished(room));
  coverage.push(plan.furniture.length === 0
    ? { family: "furniture", status: "skipped", reason: "no furniture: no clearance, overlap or door-swing checks" }
    : bare.length > 0
      ? { family: "furniture", status: "partial", reason: `${names(bare)} ${bare.length > 1 ? "have" : "has"} no furniture: no clearances checked there` }
      : { family: "furniture", status: "ran" });

  coverage.push(roots.length > 0 && mainEntrance(plan, index) === undefined
    ? { family: "routes", status: "skipped", reason: "no door from outside into a room: no routes from the front door checked" }
    : { family: "routes", status: roots.length > 0 ? "ran" : "skipped", ...(roots.length > 0 ? {} : { reason: "no room" }) });

  const { bedrooms, kitchens, livingRooms } = homeRooms(index);
  coverage.push(bedrooms.length === 0
    ? { family: "home", status: "skipped", reason: "no bedroom: no checks of the home as a whole" }
    : kitchens.length === 0
      ? { family: "home", status: "skipped", reason: "no kitchen, so not a whole home: no dining place, bathroom or main double bedroom checks" }
      : bedrooms.length >= FAMILY_BEDROOMS && ![...livingRooms, ...kitchens].some(furnished)
        ? { family: "home", status: "partial", reason: "the living room and kitchen have no furniture: no dining place check" }
        : { family: "home", status: "ran" });

  if (plan.storeys) coverage.push({ family: "storeys", status: "ran" });
  return coverage;
}

// ---------- INFER claims ----------

function scalarLength(value: ParameterValue | undefined): number | undefined {
  if (!value || typeof value === "string" || Array.isArray(value)) return undefined;
  const scalar = value as Scalar;
  if (scalar.unit === "sqm") return undefined;
  return scalar.value * (scalar.unit === "m" ? 1000 : scalar.unit === "cm" ? 10 : 1);
}

function scalarArea(value: ParameterValue | undefined): number | undefined {
  if (!value || typeof value === "string" || Array.isArray(value)) return undefined;
  const scalar = value as Scalar;
  return scalar.unit === "sqm" ? scalar.value * 1e6 : undefined;
}

function stringList(value: ParameterValue | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") return [value];
  if (Array.isArray(value) && value.every((entry) => typeof entry === "string")) return value as string[];
  return undefined;
}

function lengthDiffers(claimed: number, actual: number): boolean {
  return Math.abs(claimed - actual) > Math.max(10, Math.abs(actual) * 0.01);
}

function areaDiffers(claimed: number, actual: number): boolean {
  return Math.abs(claimed - actual) > Math.max(0.05e6, Math.abs(actual) * 0.01);
}

function checkClaims(plan: ResolvedPlan, document: PlanDocument): void {
  const mismatch = (subject: string, field: string, claimed: string, actual: string, location: SourceLocation): void => {
    warn(plan, "INFER_MISMATCH", `${subject}: "inferred" says ${field}=${claimed}, but the compiler computes ${actual}. Run plandl infer to write it again, or remove it.`, location);
  };
  const one = (value: Exclude<ParameterValue, unknown[]>): string => typeof value === "string" ? value
    : "raw" in value ? value.raw : `(${value.x.raw},${value.y.raw})`;
  const raw = (value: ParameterValue): string => Array.isArray(value) ? `[${value.map(one).join(",")}]` : one(value);
  const sameSet = (a: string[], b: string[]): boolean => a.length === b.length && a.every((entry) => b.includes(entry));
  const fmtList = (values: string[]): string => `[${values.join(",")}]`;

  for (const definition of document.definitions) {
    const claims: InferredProperties | undefined = "inferred" in definition && typeof definition.inferred === "object" ? definition.inferred : undefined;
    if (!claims || Object.keys(claims).length === 0) continue;
    if (definition.kind === "grid" && plan.grid) {
      const grid = plan.grid;
      const dims = claims.OUTER_DIMENSIONS;
      if (Array.isArray(dims) && dims.length === 2) {
        const values = dims.map((entry) => scalarLength(entry));
        if (values.some((value, axis) => value === undefined || lengthDiffers(value, grid.outerDimensions[axis]!))) {
          mismatch("GRID", "OUTER_DIMENSIONS", raw(dims), `[${m(grid.outerDimensions[0])},${m(grid.outerDimensions[1])}]`, definition.location);
        }
      }
      const area = scalarArea(claims.OUTER_AREA);
      if (area !== undefined && areaDiffers(area, grid.outerArea)) mismatch("GRID", "OUTER_AREA", raw(claims.OUTER_AREA!), sqm(grid.outerArea).replace(" m²", "sqm"), definition.location);
      const perimeter = scalarLength(claims.PERIMETER);
      if (perimeter !== undefined && lengthDiffers(perimeter, grid.perimeter)) mismatch("GRID", "PERIMETER", raw(claims.PERIMETER!), m(grid.perimeter), definition.location);
      const total = scalarArea(claims.TOTAL_AREA);
      const actualTotal = plan.totalArea ?? summarizePlan(plan).netArea;
      if (total !== undefined && areaDiffers(total, actualTotal)) mismatch("GRID", "TOTAL_AREA", raw(claims.TOTAL_AREA!), sqm(actualTotal).replace(" m²", "sqm"), definition.location);
    }
    if (definition.kind === "storey") {
      const storey = plan.storeys?.find((candidate) => candidate.name === definition.name);
      if (!storey) continue;
      const area = scalarArea(claims.AREA);
      if (area !== undefined && areaDiffers(area, storey.area)) mismatch(`STOREY ${storey.name}`, "AREA", raw(claims.AREA!), sqm(storey.area).replace(" m²", "sqm"), definition.location);
      const elevation = scalarLength(claims.ELEVATION);
      if (elevation !== undefined && Math.abs(elevation - storey.elevation) > 10) mismatch(`STOREY ${storey.name}`, "ELEVATION", raw(claims.ELEVATION!), m(storey.elevation), definition.location);
    }
    if (definition.kind === "room" || definition.kind === "terrace" || definition.kind === "stair" || definition.kind === "void") {
      const room = allSpaces(plan).find((candidate) => candidate.name === definition.name && candidate.stair?.part !== "TOP");
      if (!room) continue;
      const flight = room.stair;
      if (flight) {
        const risers = claims.RISERS;
        if (risers && typeof risers !== "string" && !Array.isArray(risers) && "raw" in risers && risers.unit === undefined && risers.value !== flight.risers) {
          mismatch(room.name, "RISERS", risers.raw, String(flight.risers), definition.location);
        }
        const riser = scalarLength(claims.RISER);
        if (riser !== undefined && Math.abs(riser - flight.riser) > 1) mismatch(room.name, "RISER", raw(claims.RISER!), mm(flight.riser), definition.location);
        const going = scalarLength(claims.GOING);
        if (going !== undefined && Math.abs(going - flight.going) > 1) mismatch(room.name, "GOING", raw(claims.GOING!), mm(flight.going), definition.location);
        const lengths = claims.FLIGHTS;
        if (lengths !== undefined) {
          const actual = flight.short ? flightLengths(flight) : [];
          const given = Array.isArray(lengths) ? lengths.map((value) => scalarLength(value)) : [];
          if (given.length !== actual.length || given.some((value, at) => value === undefined || Math.abs(value - actual[at]!) > 1)) mismatch(room.name, "FLIGHTS", raw(lengths), `[${actual.map(mm).join(",")}]`, definition.location);
        }
      }
      const dims = claims.INNER_DIMENSIONS;
      if (Array.isArray(dims) && dims.length === 2 && room.innerDimensions) {
        const values = dims.map((entry) => scalarLength(entry));
        if (values.some((value, axis) => value === undefined || lengthDiffers(value, room.innerDimensions![axis]!))) {
          mismatch(room.name, "INNER_DIMENSIONS", raw(dims), `[${m(room.innerDimensions[0])},${m(room.innerDimensions[1])}]`, definition.location);
        }
      }
      const area = scalarArea(claims.AREA);
      if (area !== undefined && areaDiffers(area, room.area)) mismatch(room.name, "AREA", raw(claims.AREA!), sqm(room.area).replace(" m²", "sqm"), definition.location);
      const access = stringList(claims.ACCESS);
      const actual = accessOf(plan, room.name);
      if (access && !sameSet(access, actual)) mismatch(room.name, "ACCESS", fmtList(access), fmtList(actual), definition.location);
    }
    if (definition.kind === "socket") {
      const placement = plan.plans?.find((candidate) => candidate.name === definition.name);
      if (!placement) continue;
      const dims = claims.OUTER_DIMENSIONS;
      if (Array.isArray(dims) && dims.length === 2) {
        const values = dims.map((entry) => scalarLength(entry));
        if (values.some((value, axis) => value === undefined || lengthDiffers(value, placement.outerDimensions[axis]!))) {
          mismatch(`${definition.socketType} ${placement.name}`, "OUTER_DIMENSIONS", raw(dims), `[${m(placement.outerDimensions[0])},${m(placement.outerDimensions[1])}]`, definition.location);
        }
      }
      const area = scalarArea(claims.AREA);
      if (area !== undefined && areaDiffers(area, placement.area)) mismatch(`${definition.socketType} ${placement.name}`, "AREA", raw(claims.AREA!), sqm(placement.area).replace(" m²", "sqm"), definition.location);
    }
    if (definition.kind === "column") {
      const column = plan.columns?.find((candidate) => candidate.location.line === definition.location.line);
      for (const [field, actual] of [["WIDTH", column?.width], ["DEPTH", column?.depth]] as const) {
        const claimed = scalarLength(claims[field]);
        if (actual !== undefined && claimed !== undefined && lengthDiffers(claimed, actual)) mismatch(`COLUMN X=${column!.x} Y=${column!.y}`, field, raw(claims[field]!), mm(actual), definition.location);
      }
    }
    if (definition.kind === "partition") {
      const partition = plan.partitions?.find((candidate) => candidate.location.line === definition.location.line);
      for (const [field, actual] of [["WIDTH", partition?.width], ["DEPTH", partition?.depth]] as const) {
        const claimed = scalarLength(claims[field]);
        if (actual !== undefined && claimed !== undefined && lengthDiffers(claimed, actual)) mismatch(`PARTITION on ${partition!.wall}`, field, raw(claims[field]!), mm(actual), definition.location);
      }
    }
    if (definition.kind === "furniture") {
      const furniture = plan.furniture.find((candidate) => candidate.location.line === definition.location.line);
      const depth = scalarLength(claims.DEPTH);
      if (furniture && depth !== undefined && lengthDiffers(depth, furniture.depth)) {
        mismatch(`${furniture.type} on ${furniture.wall}`, "DEPTH", raw(claims.DEPTH!), mm(furniture.depth), definition.location);
      }
    }
    if (definition.kind === "opening" && !definition.isInferred) {
      const opening = plan.openings.find((candidate) => !candidate.inferred && candidate.location.line === definition.location.line);
      const connection = plan.connections.find((candidate) => candidate.location.line === definition.location.line);
      if (!opening) continue;
      const subject = `${opening.type} ${definition.between ? `BETWEEN=[${definition.between.map(formatString).join(",")}]` : `on ${opening.wall}`}`;
      const wall = stringList(claims.WALL)?.[0];
      if (wall && wall !== opening.wall) mismatch(subject, "WALL", wall, opening.wall, definition.location);
      const offset = scalarLength(claims.OFFSET);
      if (offset !== undefined && lengthDiffers(offset, opening.offset)) mismatch(subject, "OFFSET", raw(claims.OFFSET!), mm(opening.offset), definition.location);
      const hinge = stringList(claims.HINGE)?.[0];
      if (hinge && opening.hinge && hinge !== opening.hinge) mismatch(subject, "HINGE", hinge, opening.hinge, definition.location);
      const swing = stringList(claims.OPENING)?.[0];
      const way = opening.swing ?? opening.slide?.face;
      if (swing && way && swing !== way) mismatch(subject, "OPENING", swing, way, definition.location);
      const slide = stringList(claims.SLIDE)?.[0];
      if (slide && opening.slide && slide !== opening.slide.to) mismatch(subject, "SLIDE", slide, opening.slide.to, definition.location);
      const connects = stringList(claims.CONNECTS);
      if (connects && connection && !sameSet(connects, connection.rooms)) mismatch(subject, "CONNECTS", fmtList(connects), fmtList(connection.rooms), definition.location);
      const into = stringList(claims.SWINGS_INTO)?.[0];
      if (into && connection?.swingsInto && into !== connection.swingsInto) mismatch(subject, "SWINGS_INTO", into, connection.swingsInto, definition.location);
    }
  }
}

// ---------- the checks ----------

/** Where an opening is: the same for the two sides of a door between two rooms. */
const placeOf = (opening: ResolvedOpening): string =>
  [opening.storey ?? "", opening.type, Math.round(opening.start.x), Math.round(opening.start.y), Math.round(opening.end.x), Math.round(opening.end.y)].join(":");

/** Physical openings: one entry per opening, explicit definitions preferred over mirrored ones. */
export function physicalOpenings(plan: ResolvedPlan): ResolvedOpening[] {
  const physical = new Map<string, ResolvedOpening>();
  for (const opening of plan.openings) {
    const key = placeOf(opening);
    const existing = physical.get(key);
    if (!existing || (existing.inferred && !opening.inferred)) physical.set(key, opening);
  }
  return [...physical.values()];
}

/** The walls of the opening's own storey that it cuts through. */
export function hostWallsOf(plan: ResolvedPlan): (opening: ResolvedOpening) => ResolvedWall[] {
  return (opening: ResolvedOpening): ResolvedWall[] => {
    if (opening.side === "DIAGONAL") return plan.walls.filter((wall) => isDiagonal(wall) && wall.rooms.includes(opening.component) && wall.storey === opening.storey);
    const horizontal = opening.side === "TOP" || opening.side === "BOTTOM";
    const along = (point: Point): number => horizontal ? point.x : point.y;
    return plan.walls.filter((wall) => {
      if (!wallRooms(wall).includes(opening.component) || isDiagonal(wall)) return false;
      const wallFixed = horizontal ? wall.start.y : wall.start.x;
      const openingFixed = horizontal ? opening.start.y : opening.start.x;
      if (Math.abs(wallFixed - openingFixed) > EPSILON) return false;
      if (wall.storey !== opening.storey) return false;
      return Math.min(along(wall.end), along(opening.end)) - Math.max(along(wall.start), along(opening.start)) > EPSILON;
    }).map((wall) => wallFrom(wall, (room) => room === opening.component));
  };
}

/**
 * Runs every relational check. Access, circulation and INFER claims look at the whole building; the room,
 * window, fixture and collision checks run on each storey on its own; storey checks compare neighbouring storeys.
 */
export function analyzePlan(plan: ResolvedPlan, document: PlanDocument): void {
  // A plot spec has its own checks, made as it resolves (plot.ts); its buildings were checked as plans of their own.
  if (plan.plot) {
    checkClaims(plan, document);
    placeByLine(plan);
    return;
  }
  const parts = plan.storeys ? plan.storeys.map((storey) => storeyPlan(plan, storey.name)) : [plan];
  for (const part of parts) hangDoors(part);
  checkAccess(plan, parts);
  const hallDoors = parts.map(checkRooms);
  checkRoutes(plan);
  checkProgram(plan);
  for (const part of parts) checkDeadEnds(part);
  checkCirculation(plan);
  checkCarports(plan);
  checkGarages(plan);
  checkOutdoors(plan);
  for (const [at, part] of parts.entries()) checkCollisions(part, hallDoors[at]!);
  for (const part of parts) checkPartitions(part);
  for (const part of parts) checkColumns(part);
  for (const part of parts) checkFireplaces(part);
  for (const part of parts) for (const { code, message, location, place } of checkHeadroom(part)) warn(plan, code, message, location, place);
  checkFurnitureSizes(plan);
  checkGridLines(plan, document);
  if (plan.storeys) checkStoreys(plan, parts);
  // What holds an apartment's balconies and floors up is the building, which the plan does not describe.
  if (!plan.apartment) checkBalconies(plan);
  checkApartment(plan);
  checkWells(plan);
  checkTerraceEdges(plan);
  plan.diagnostics.push(...checkRoofs(plan));
  const attic = parts.at(-1)!;
  const profile = atticProfile(attic);
  if (profile) {
    const heights = openingHeights(attic.storeys![0]!.height);
    const check = (kind: string, outline: Point[], needed: number, location: SourceLocation) => {
      const clear = profile.lowest(outline);
      if (clear + 1 < needed) warn(plan, "ATTIC_HEADROOM", `The attic roof leaves ${mm(clear)} over this ${kind}, which needs ${mm(needed)}. Move it towards the ridge or raise KNEE_WALL by at least ${Math.ceil(needed - clear)}mm.`, location, { storey: attic.storeys![0]!.name, outlines: [outline] });
    };
    for (const o of attic.openings) {
      if (o.inferred) continue;
      if (o.type === "WINDOW" && !o.doors && profile.windowHead(o, windowGlass(o, heights).sill)) continue;
      check(o.type.toLowerCase(), atticOpening(o), o.type === "WINDOW" ? windowGlass(o, heights).head : o.type === "DOOR" ? heights.door : heights.opening, o.location);
    }
    for (const item of attic.furniture) check(item.type.toLowerCase(), item.footprint, furnitureHeight(item), item.location);
  }
  plan.diagnostics.push(...checkTerraceRoofs(plan));
  checkStacks(plan);
  checkClaims(plan, document);
  placeByLine(plan);
}

/**
 * The space a name belongs to as walking sees it: its compound, or OUTSIDE for a terrace on the first storey. One the
 * building closes in on every side is a space of its own, its courtyard: nobody comes into it from the land.
 */
function outdoorsOrRoot(plan: ResolvedPlan, index: SpaceIndex): (name: string) => string {
  const ground = onLand(plan);
  const courtyards = enclosedCourtyards(plan);
  return (name) => {
    if (name === OUTSIDE) return OUTSIDE;
    const root = index.root(name);
    if (root?.type === "TERRACE" && ground(root.storey)) return courtyards.get(root.name) ?? OUTSIDE;
    return root?.name ?? name;
  };
}

/** Which spaces doors and openings join, for walking. A void has no floor, so an opening onto one leads nowhere. */
function doorGraph(plan: ResolvedPlan, rootName: (name: string) => string): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  const voids = new Set(plan.voids.map((space) => space.name));
  for (const connection of plan.connections) {
    if (connection.rooms.some((name) => voids.has(name))) continue;
    const [a, b] = connection.rooms.map(rootName) as [string, string];
    if (a === b) continue;
    graph.set(a, (graph.get(a) ?? new Set()).add(b));
    graph.set(b, (graph.get(b) ?? new Set()).add(a));
  }
  return graph;
}

/** The spaces reached from outside, without walking through `avoid`. */
function reachedFrom(graph: ReadonlyMap<string, ReadonlySet<string>>, avoid?: string): Set<string> {
  const reached = new Set<string>([OUTSIDE]);
  const queue: string[] = [OUTSIDE];
  while (queue.length > 0) {
    for (const next of graph.get(queue.shift()!) ?? []) {
      if (next === avoid || reached.has(next)) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  return reached;
}

function checkAccess(plan: ResolvedPlan, parts: ResolvedPlan[]): void {
  const index = indexSpaces(plan);
  const gridLocation = plan.grid?.location;
  const rooms = plan.rooms;

  // --- access: entrance and reachability ---
  // Stairs are nodes too: a stair keeps its name on both storeys, so its openings join them.
  // A terrace on the first storey is outdoor ground, but for an enclosed courtyard, which is walked through as a room
  // is; one higher up is a balcony and leads nowhere else.
  const roots = rooms.filter((room) => room.compound === room.name);
  const rootName = outdoorsOrRoot(plan, index);
  const graph = doorGraph(plan, rootName);
  const reached = reachedFrom(graph);
  const hasEntrance = (graph.get(OUTSIDE)?.size ?? 0) > 0;
  if (rooms.length > 0 && !hasEntrance) {
    const ground = parts[Math.max(0, plan.storeys?.findIndex((storey) => storey === groundStorey(plan)) ?? 0)]!;
    const outerWalls = roots.filter((room) => room.storey === ground.storeys?.[0]?.name)
      .filter((room) => borders(ground, index, room.name).some((entry) => entry.name === OUTSIDE)).map((room) => room.name);
    // A flat's front door is its hall's.
    if (plan.apartment) outerWalls.sort((a, b) => Number(index.typeOf(b) === "CIRCULATION") - Number(index.typeOf(a) === "CIRCULATION"));
    const [way, door] = plan.apartment
      ? ["The apartment has no way in: no front door opens onto the building's corridor. A door to a balcony is none, nor is a glass door with nothing outside it.", "Add a solid one"]
      : ["The home has no way in: no door or opening leads outside.", "Add one"];
    const courtyards = [...new Set(enclosedCourtyards(plan).values())].filter((name) => (graph.get(name)?.size ?? 0) > 0).map((name) => index.label(name));
    const closed = courtyards.length > 0 ? ` ${listed(courtyards)} ${courtyards.length > 1 ? "are" : "is"} open to the sky, but the house${plan.railings ? " or a railing" : plan.partitions?.some(({ outside }) => outside) ? " or a wall" : ""} closes ${courtyards.length > 1 ? "them" : "it"} in on every side, so a door there is no way in.${plan.railings ? " Give a railed terrace steps, STEPS WALL=..., or leave a side of it without a RAILING." : plan.partitions?.some(({ outside }) => outside) ? " Leave a way out past the walls on the terrace." : ""}` : "";
    warn(
      plan,
      "NO_ENTRANCE",
      `${way}${closed} ${door}, for example DOOR BETWEEN=[OUTSIDE,${outerWalls[0] ?? "Hall"}] WIDTH=900mm. Rooms with an outer wall: ${outerWalls.join(", ") || "none"}.`,
      gridLocation
    );
  }
  const main = plan.openings.find((opening) => opening.entrance && !opening.inferred);
  if (main && !waysIn(plan, index).some(({ marked }) => marked)) {
    warn(
      plan,
      "ENTRANCE_NOT_OUTSIDE",
      `The door on ${main.wall} is marked as the main entrance, but nobody comes in by it: it does not lead ${plan.storeys ? "out of the ground storey, " : ""}to the outside${plan.apartment ? ", where the building's corridor is" : " or to an open terrace"}. Write ENTRANCE=TRUE on a door that does, and remove it here.`,
      main.location
    );
  }
  // A storey with no reachable space at all gets one warning instead of one per room.
  const cutOff = new Set<string>();
  if (hasEntrance) {
    for (const storey of plan.storeys ?? []) {
      const here = roots.filter((space) => space.storey === storey.name);
      if (here.length === 0 || here.some((space) => reached.has(space.name))) continue;
      cutOff.add(storey.name);
      const landings = plan.stairs.filter((stair) => stair.storey === storey.name && stair.stair?.part === "TOP");
      const arriving = landings.map((stair) => stair.name);
      warn(
        plan,
        "STOREY_NOT_REACHED",
        arriving.length > 0
          ? `Nobody can get to storey ${storey.name}: ${arriving.join(", ")} leads there, but has no door or opening on one of its two storeys.`
          : storey.basement
            ? `Nobody can get to storey ${storey.name}: no stair leads down to it. Add a STAIR under STOREY NAME=${storey.name}, rising to the storey above, at cells that are free on both storeys, with an opening at its foot and its head.`
            : `Nobody can get to storey ${storey.name}: no stair leads there. Add a STAIR under the storey below, at cells that are free on both storeys.`,
        storey.location,
        { storey: storey.name, outlines: landings.flatMap((stair) => spaceOutlines(plan, stair)) }
      );
    }
  }
  for (const room of roots) {
    if (reached.has(room.name) || (room.storey !== undefined && cutOff.has(room.storey))) continue;
    // A single room with no entrance is already covered by NO_ENTRANCE.
    if (!hasEntrance && roots.length === 1) continue;
    const neighbours = [...(graph.get(room.name) ?? [])];
    if (neighbours.length === 0) {
      const drop = physicalOpenings(plan).find((opening) => opening.drop && opening.component === room.name);
      const overlooks = accessOf(plan, room.name).find((name) => plan.voids.some((space) => space.name === name));
      const door = doorInto(plan, index, room, reached);
      const only = drop ? `The only door of ${index.label(room.name)} (on ${drop.wall}) opens over a drop, with no floor outside it. Put a TERRACE outside it, or add a door to a room beside it.`
        : overlooks ? `${index.label(room.name)} opens only onto ${index.label(overlooks)}, which has no floor, so nobody can get in. ${door.replace(/^Add one/, "Add a door")}`
          : `${index.label(room.name)} has no door or opening, so nobody can get in. ${door}`;
      warn(plan, "UNREACHABLE_ROOM", `${only} It is next to ${formatBorders(borders(plan, index, room.name), index)}.`, room.location);
    } else if (hasEntrance) {
      warn(plan, "UNREACHABLE_ROOM", `Nobody can get to ${index.label(room.name)} from outside: its doors lead only to ${neighbours.map((name) => index.label(name)).join(", ")}, which cannot be reached either.`, room.location);
    }
  }
}

/**
 * The room the front door opens into: a door from the outside, or from an open terrace on the ground, the one marked
 * ENTRANCE=TRUE; without a mark into a hall, else into any room but a garage; a door before an opening, the outside
 * before a terrace, then source order. A door from an enclosed courtyard is no front door.
 */
function mainEntrance(plan: ResolvedPlan, index: SpaceIndex): string | undefined {
  return waysIn(plan, index).sort((a, b) => a.rank - b.rank)[0]?.room;
}

/** The doors and openings mainEntrance chooses from, the lowest rank first. */
function waysIn(plan: ResolvedPlan, index: SpaceIndex): Array<{ room: string; rank: number; marked: boolean; line: number }> {
  const marks = new Set(plan.openings.filter((opening) => opening.entrance).map((opening) => opening.location.line));
  const firstStorey = groundStorey(plan)?.name;
  const ground = onLand(plan);
  const courtyards = enclosedCourtyards(plan);
  const outdoors = (name: string, marked: boolean): boolean => name === OUTSIDE
    || (index.byName.get(name)?.type === "TERRACE" && ground(index.root(name)?.storey) && (marked || index.root(name)?.terraceType !== "CARPORT"));
  const closed = (name: string): boolean => courtyards.has(index.root(name)?.name ?? name);
  return plan.connections.flatMap((connection): Array<{ room: string; rank: number; marked: boolean; line: number }> => {
    const { line } = connection.location;
    const [a, b] = connection.rooms;
    const marked = marks.has(connection.location.line);
    const inside = outdoors(a, marked) && !outdoors(b, marked) ? b : outdoors(b, marked) && !outdoors(a, marked) ? a : undefined;
    const root = inside === undefined || closed(a) || closed(b) ? undefined : index.root(inside);
    if (!root || root.type !== "ROOM") return [];
    // Upstairs a door outside is over a drop, or onto a balcony.
    if (marked) return root.storey === firstStorey ? [{ room: root.name, rank: -1, marked, line }] : [];
    if (index.typeOf(root.name) === "GARAGE") return [];
    const rank = (index.typeOf(root.name) === "CIRCULATION" ? 0 : 4) + (connection.rooms.includes(OUTSIDE) ? 0 : 2) + (connection.type === "DOOR" ? 0 : 1);
    return [{ room: root.name, rank, marked, line }];
  });
}

/**
 * Routes through the house from the front door, along doors and openings, never out of the house and back in:
 * private rooms reached only through a day room, rooms reached only from outside, and day rooms deeper than the
 * bedrooms. Stairs join their storeys; a terrace on the first storey is the outside, and so is an enclosed courtyard:
 * crossing it is going out of the house.
 */
function checkRoutes(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const rootName = outdoorsOrRoot(plan, index);
  const graph = doorGraph(plan, (name) => {
    const root = rootName(name);
    return index.byName.get(root)?.type === "TERRACE" && onLand(plan)(index.byName.get(root)?.storey) ? OUTSIDE : root;
  });
  const start = mainEntrance(plan, index);
  const roots = index.spaces.filter((space) => space.type === "ROOM" && space.compound === space.name);
  const roomType = (name: string): RoomType | undefined => {
    const type = index.typeOf(name);
    return type === "OUTSIDE" || type === "TERRACE" || type === "STAIR" || type === "VOID" ? undefined : type;
  };
  const isDay = (name: string): boolean => DAY_ROOMS.includes(roomType(name) as RoomType);
  const described = (name: string): string => `${index.label(name)}, ${withArticle(ROOM_WORDS[roomType(name)!])}`;
  // A stair is entered through an opening.
  const door = (a: string, b: string): string => `${[a, b].some((name) => index.byName.get(name)?.type === "STAIR") ? "OPENING" : "DOOR"} BETWEEN=[${formatString(a)},${formatString(b)}] WIDTH=900mm`;
  const indoorNeighbours = (name: string): string[] => [...new Set(borders(plan, index, name).map((entry) => rootName(entry.name)))]
    .filter((other) => other !== OUTSIDE && other !== name && (index.byName.get(other)?.type === "ROOM" || index.byName.get(other)?.type === "STAIR"));
  // The shortest route from the front door to each space, as the names along it, without going out of the house.
  const walk = (pass: (name: string) => boolean): Map<string, string[]> => {
    const routes = new Map<string, string[]>([[start!, [start!]]]);
    const queue = [start!];
    while (queue.length > 0) {
      const at = queue.shift()!;
      for (const next of [...graph.get(at) ?? []].sort()) {
        if (next === OUTSIDE || routes.has(next) || !pass(next)) continue;
        routes.set(next, [...routes.get(at)!, next]);
        queue.push(next);
      }
    }
    return routes;
  };
  const route = (path: string[]): string => path.join(" > ");

  // --- rooms reached only from outside ---
  for (const room of roots) {
    const type = roomType(room.name);
    const neighbours = graph.get(room.name);
    if (!type || !INDOOR_ONLY.includes(type) || room.name === start || start === undefined || !neighbours || neighbours.size === 0) continue;
    if (![...neighbours].every((name) => name === OUTSIDE)) continue;
    const doors = accessOf(plan, room.name).map((name) => name === OUTSIDE ? "the outside" : index.label(name));
    // A door into a room, before one into a stair's flight.
    const beside = indoorNeighbours(room.name).sort((a, b) => Number(index.byName.get(a)?.type === "STAIR") - Number(index.byName.get(b)?.type === "STAIR"));
    warn(
      plan,
      "ROOM_ONLY_FROM_OUTSIDE",
      `${index.label(room.name)} can be reached only from outside: its doors lead only to ${listed(doors, "or")}, so nobody gets to it from inside the house. ${beside.length > 0
        ? `Add a door to ${listed(beside.map((name) => index.label(name)), "or")}, for example ${door(beside[0]!, room.name)}.`
        : "Move it beside a room of the house and add a door to it."}`,
      room.location
    );
  }
  if (start === undefined) return;

  // --- private rooms reached only through a day room ---
  const all = walk(() => true);
  const near = walk((name) => !isDay(name));
  // Rooms ACCESS_THROUGH_ROOM already names, entered only through their neighbours.
  const named = new Set(plan.diagnostics.filter((diagnostic) => diagnostic.code === "ACCESS_THROUGH_ROOM").map((diagnostic) => diagnostic.location?.line));
  const cut = roots.filter((room) => PRIVATE_ROOMS.includes(roomType(room.name) as RoomType) && all.has(room.name) && !near.has(room.name) && !named.has(room.location.line));
  // The rooms beyond the day rooms, in groups that join without them: one warning a group.
  const done = new Set<string>();
  for (const first of cut) {
    if (done.has(first.name)) continue;
    const group = new Set([first.name]);
    const queue = [first.name];
    while (queue.length > 0) {
      for (const next of graph.get(queue.shift()!) ?? []) {
        if (next === OUTSIDE || isDay(next) || near.has(next) || group.has(next)) continue;
        group.add(next);
        queue.push(next);
      }
    }
    const targets = cut.filter((room) => group.has(room.name));
    for (const room of targets) done.add(room.name);
    // A day room may lead on to a hall that serves the bedrooms. It is a flaw where a stair is entered only from it, or
    // where a bedroom or bathroom opens off it while other bedrooms open off a hall.
    const stair = [...group].some((name) => index.byName.get(name)?.type === "STAIR");
    const offDayRoom = targets.filter((room) => (roomType(room.name) === "BEDROOM" || roomType(room.name) === "BATHROOM")
      && [...graph.get(room.name) ?? []].every((name) => name === OUTSIDE || isDay(name)));
    const halls = (name: string): boolean => [...graph.get(name) ?? []].some((other) => roomType(other) === "CIRCULATION" || index.byName.get(other)?.type === "STAIR");
    const hallBedrooms = roots.some((room) => roomType(room.name) === "BEDROOM" && !offDayRoom.includes(room) && halls(room.name));
    if (!stair && (offDayRoom.length === 0 || !hallBedrooms)) continue;
    if (!stair) targets.splice(0, targets.length, ...offDayRoom);
    const crossed = [...new Set(targets.flatMap((room) => all.get(room.name)!.slice(1).filter(isDay)))];
    // A door from a room before the day rooms into the group, best from a hall to a hall, gives the group a way round
    // them; one through a private room does not.
    const passage = (name: string): boolean => !PRIVATE_ROOMS.includes(roomType(name) as RoomType);
    // A room that opens off a day room is given a door from a hall instead.
    const into = (to: string): boolean => (stair ? group.has(to) && passage(to) : targets.some((room) => room.name === to));
    const pairs = [...near.keys()].filter(passage).flatMap((from) => indoorNeighbours(from).filter(into).map((to) => ({ from, to })))
      .map((pair) => ({ ...pair, rank: Number(roomType(pair.to) !== "CIRCULATION" && index.byName.get(pair.to)?.type !== "STAIR") * 2 + Number(roomType(pair.from) !== "CIRCULATION") }))
      .sort((a, b) => a.rank - b.rank);
    const hall = [...group].find((name) => roomType(name) === "CIRCULATION" && index.byName.get(name)?.storey === groundStorey(plan)?.name
      && borders(plan, index, name).some((entry) => rootName(entry.name) === OUTSIDE));
    const nearHalls = [...near.keys()].filter((name) => roomType(name) === "CIRCULATION").map((name) => index.label(name));
    const fix = pairs.length > 0
      ? `A door between ${index.label(pairs[0]!.from)} and ${index.label(pairs[0]!.to)} gives them a way round it: ${door(pairs[0]!.from, pairs[0]!.to)}.`
      : !stair && nearHalls.length > 0
        ? `Open ${targets.length > 1 ? "them" : "it"} off a hall instead: move ${targets.length > 1 ? "them" : "it"} beside ${listed(nearHalls, "or")}, or run a hall to ${targets.length > 1 ? "them" : "it"}.`
      : hall
        ? `Put the front door in an outer wall of ${index.label(hall)}, or a hall from ${index.label(start)} to it.`
        : `Add a hall from ${index.label(start)} to them that does not cross ${crossed.length > 1 ? "those rooms" : "it"}.`;
    warn(
      plan,
      "PRIVATE_THROUGH_DAY_ROOM",
      `Every way from the front door to ${listed(targets.map((room) => index.label(room.name)))} goes through ${listed(crossed.map(described))} (${route(all.get(targets[0]!.name)!)}): guests and family share one way through the room people sit and eat in. ${fix}`,
      targets[0]!.location,
      { storey: targets[0]!.storey, outlines: targets.filter((room) => room.storey === targets[0]!.storey).flatMap((room) => spaceOutlines(plan, room)) }
    );
  }

  // --- day rooms deeper than the bedrooms ---
  const depth = (name: string): number => all.get(name)!.length - 1;
  const bedrooms = roots.filter((room) => roomType(room.name) === "BEDROOM" && all.has(room.name)).sort((a, b) => depth(a.name) - depth(b.name));
  const nearest = bedrooms[0];
  if (!nearest) return;
  for (const room of roots) {
    const type = roomType(room.name);
    if ((type !== "LIVING" && type !== "KITCHEN") || !all.has(room.name) || depth(room.name) < depth(nearest.name) + DAY_ROOM_DEPTH) continue;
    // A door from a hall or another day room nearer the front door brings it nearer.
    const nearer = indoorNeighbours(room.name).filter((name) => all.has(name) && (roomType(name) === "CIRCULATION" || isDay(name)) && depth(name) + 1 < depth(room.name))
      .sort((a, b) => depth(a) - depth(b))[0];
    warn(
      plan,
      "DAY_ROOM_DEEPER",
      `${index.label(room.name)} is ${depth(room.name)} doorways in from the front door (${route(all.get(room.name)!)}), and ${index.label(nearest.name)} only ${depth(nearest.name)} (${route(all.get(nearest.name)!)}): the rooms everyone uses are usually nearer the door than the bedrooms. ${nearer
        ? `A door between ${index.label(nearer)} and ${index.label(room.name)} brings it to ${depth(nearer) + 1}: ${door(nearer, room.name)}.`
        : `Move it nearer the front door, or the bedrooms further from it.`}`,
      room.location
    );
  }
}

/** Where a household eats: a dining room, or a table (not a coffee table) or an island with stools in one of these rooms. */
const EATING_ROOMS: readonly (RoomType | undefined)[] = ["LIVING", "KITCHEN", "DINING", "CIRCULATION", undefined];

/**
 * The house as a whole: somewhere indoors to eat, and bathrooms for its bedrooms, storey by storey. Run only on a
 * furnished home for the first: a plan whose living rooms and kitchens have no furniture yet is not judged on it.
 */
function checkProgram(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const typeOf = (name: string): RoomType | undefined => index.byName.get(name)?.type === "ROOM" ? index.typeOf(name) as RoomType | undefined : undefined;
  const { bedrooms, kitchens, livingRooms, diningRooms, bathrooms } = homeRooms(index);
  // --- a toilet at all ---
  // Two of the rooms people live in make a home. Bedrooms with a kitchen and no bathroom are told of below.
  const lived = [bedrooms, kitchens, livingRooms].filter((rooms) => rooms.length > 0);
  const counted = kitchens.length > 0 && (plan.storeys?.map(({ name }) => name) ?? [undefined]).some((storey) => bedrooms.filter((room) => room.storey === storey).length >= 2);
  if (lived.length >= 2 && !counted && bathrooms.length === 0 && !plan.rooms.some((room) => room.roomType === "WC" || room.roomType === "BATHROOM") && !plan.furniture.some((item) => item.type === "TOILET")) {
    warn(
      plan,
      "NO_BATHROOM",
      `This home has no bathroom and no toilet. Add a ROOM TYPE=BATHROOM, at least ${sqm(MINIMUM_SIZES.BATHROOM!.area)}, with a TOILET, a SINK and a SHOWER or BATHTUB, off the hall if there is one. Leave it so if they are in another building.`,
      plan.grid?.location
    );
  }

  // A plan with no kitchen is part of a home, not the whole of one.
  if (bedrooms.length === 0 || kitchens.length === 0) return;

  // --- somewhere to eat ---
  const indoors = (item: ResolvedFurniture): boolean => index.byName.get(item.room)?.type === "ROOM";
  const furnished = plan.furniture.some((item) => indoors(item) && (typeOf(item.room) === "LIVING" || typeOf(item.room) === "KITCHEN"));
  const dining = diningRooms.length > 0 || plan.furniture.some((item) => indoors(item) && EATING_ROOMS.includes(typeOf(item.room))
    && ((item.type === "TABLE" && !isCoffeeTable(item)) || (item.type === "ISLAND" && (item.stools?.count ?? 0) > 0)));
  if (furnished && !dining && bedrooms.length >= FAMILY_BEDROOMS) {
    const candidates = [...livingRooms, ...kitchens].sort((a, b) => b.area - a.area);
    const outside = plan.furniture.find((item) => item.type === "TABLE" && !isCoffeeTable(item) && !indoors(item));
    const where = candidates[0];
    warn(
      plan,
      "NO_DINING_PLACE",
      `There is nowhere indoors to eat: no DINING room, and no TABLE (other than a coffee table) or ISLAND with STOOLS in a living room, kitchen or hall${outside ? `; the only table is outdoors, on ${index.label(outside.room)}` : ""}. Add a dining table for ${bedrooms.length + 1}${where ? ` in ${index.label(where.name)} (${sqm(where.area)})` : ""}: TABLE ... WIDTH=${mm(Math.max(1200, 600 * Math.ceil((bedrooms.length + 1) / 2)))} with CHAIRS, or a DINING room.`,
      (where ?? bedrooms[0]!).location
    );
  }

  // --- one double bedroom wide enough to be the main one ---
  const furnitureOf = (room: ResolvedRoom): ResolvedFurniture[] => roomParts(index, room)
    .flatMap((part) => plan.furniture.filter((item) => item.storey === part.storey && inside(center(item.footprint), part)));
  const doubles = bedrooms.filter((room) => doubleBed(furnitureOf(room)) !== undefined)
    .map((room) => ({ room, width: narrowSide(plan, room, roomParts(index, room)) ?? 0 }))
    .sort((a, b) => b.width - a.width);
  const widest = doubles[0];
  // A double narrower than any double may be is reported with its size; this asks for one wider still.
  if (widest && widest.width + EPSILON >= BEDROOM_SIZES.double.width && widest.width + EPSILON < BEDROOM_SIZES.double.main) {
    warn(
      plan,
      "BEDROOM_SMALL_FOR_BED",
      `No double bedroom is ${m(BEDROOM_SIZES.double.main)} wide: the widest, ${index.label(widest.room.name)}, is ${m(widest.width)}. The UK's space standard asks one double bedroom of a home ${m(BEDROOM_SIZES.double.main)} wide and the others ${m(BEDROOM_SIZES.double.width)}; narrower doubles are common elsewhere. To meet it, widen ${index.label(widest.room.name)} by ${mm(BEDROOM_SIZES.double.main - widest.width)}.`,
      widest.room.location
    );
  }

  // --- bathrooms for the bedrooms, storey by storey ---
  const storeys = plan.storeys?.map((storey) => storey.name) ?? [undefined];
  for (const storey of storeys) {
    const beds = bedrooms.filter((room) => room.storey === storey);
    if (beds.length === 0) continue;
    const baths = bathrooms.filter((room) => room.storey === storey);
    const on = storey === undefined ? "" : ` on storey ${storey}`;
    const largest = [...beds].sort((a, b) => b.area - a.area)[0]!;
    const named = listed(beds.map((room) => index.label(room.name)));
    if (baths.length === 0 && beds.length >= 2) {
      warn(
        plan,
        "FEW_BATHROOMS",
        `${named} have no bathroom${on}. A floor of bedrooms usually has a bathroom of its own (a convention, not a code): add a ROOM TYPE=BATHROOM${on}, at least ${sqm(MINIMUM_SIZES.BATHROOM!.area)}, with a SINK and a SHOWER or BATHTUB.`,
        beds[0]!.location
      );
    } else if (baths.length === 1 && beds.length >= FEW_BATHROOMS_BEDROOMS) {
      warn(
        plan,
        "FEW_BATHROOMS",
        `${beds.length} bedrooms${on} (${named}) share one bathroom, ${index.label(baths[0]!.name)}. A home with ${FEW_BATHROOMS_BEDROOMS} or more bedrooms usually has a second bathroom or an en-suite (a convention, not a code): add a ROOM TYPE=BATHROOM${on}, for example an en-suite off ${index.label(largest.name)}, the largest bedroom (${sqm(largest.area)}).`,
        baths[0]!.location
      );
    }
  }
}

/**
 * A hall or corridor that runs on past its last door leads nowhere there: floor that is walked to by nobody, paid for
 * and cleaned. Only a long, narrow CIRCULATION room of one rectangle is looked at, along its length; its end is in
 * use if a door, an opening, a window or a piece stands in that stretch.
 */
function checkDeadEnds(part: ResolvedPlan): void {
  const index = indexSpaces(part);
  const hostsOf = hostWallsOf(part);
  const openings = physicalOpenings(part);
  for (const room of part.rooms) {
    if (room.roomType !== "CIRCULATION" || room.compound !== room.name || room.merge.length > 0 || room.half) continue;
    const { minX, maxX, minY, maxY } = room.bounds;
    const alongX = maxX - minX > maxY - minY;
    const [length, width] = alongX ? [maxX - minX, maxY - minY] : [maxY - minY, maxX - minX];
    if (length < 2 * width) continue;
    const along = (point: Point): number => alongX ? point.x : point.y;
    const [low, high] = alongX ? [minX, maxX] : [minY, maxY];
    const onRoom = (opening: ResolvedOpening): boolean => opening.component === room.name || hostsOf(opening).some((wall) => wall.rooms.includes(room.name));
    const ways = openings.filter((opening) => opening.type !== "WINDOW" && !opening.edge && onRoom(opening)).map((opening): [number, number] => [Math.min(along(opening.start), along(opening.end)), Math.max(along(opening.start), along(opening.end))]);
    if (ways.length === 0) continue;
    const used = [
      ...openings.filter((opening) => opening.type === "WINDOW" && onRoom(opening)).map((opening): [number, number] => [Math.min(along(opening.start), along(opening.end)), Math.max(along(opening.start), along(opening.end))]),
      ...part.furniture.filter((item) => index.root(item.room)?.name === room.name).map((item): [number, number] => [Math.min(...item.footprint.map(along)), Math.max(...item.footprint.map(along))])
    ];
    const ends: Array<{ from: number; to: number }> = [
      { from: low, to: Math.min(...ways.map(([a]) => a)) },
      { from: Math.max(...ways.map(([, b]) => b)), to: high }
    ];
    for (const { from, to } of ends) {
      const dead = to - from;
      // A window or piece on the end wall itself stands at the very end: it counts too.
      // No longer than the hall is wide, it is a square of hall to stand or turn in: a lobby.
      if (dead <= Math.max(DEAD_END_LIMIT, width) || used.some(([a, b]) => b > from + 1 && a < to - 1 || (b - a < 1 && a >= from - 1 && a <= to + 1))) continue;
      const area = alongX ? rectangle(from, minY, to, maxY) : rectangle(minX, from, maxX, to);
      warn(part, "DEAD_END_CORRIDOR", `${index.label(room.name)} runs ${mm(dead)} past its last door, to an end that leads nowhere. Make it shorter and give that floor to a room beside it, or give the end a use: a door, a window or a cupboard.`, room.location, { storey: room.storey, areas: [area] });
    }
  }
}

/** Where a room with no way in could have a door: the line to add, to the neighbour it suits best. */
function doorInto(plan: ResolvedPlan, index: SpaceIndex, room: ResolvedRoom, reached: ReadonlySet<string>): string {
  const members = new Set(index.members(room.name).map((member) => member.name));
  // The longest stretch of wall the room shares with each neighbour: a door needs DOOR_FOR_ACCESS of it.
  const shared = new Map<string, number>();
  for (const wall of plan.walls) {
    if (wall.type !== "INNER" || !wall.rooms.some((name) => members.has(name))) continue;
    // Not onto the steps of a stair the room is under or over.
    if (wall.rooms.some((name) => index.byName.get(name)?.stair && stairBeside(index.byName.get(name)!, wall) === "STEPS")) continue;
    for (const name of wallRooms(wall)) {
      const other = index.root(name)?.name;
      if (other === undefined || members.has(name) || other === room.name) continue;
      shared.set(other, Math.max(shared.get(other) ?? 0, Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y)));
    }
  }
  const rank = (name: string): number => {
    const type = index.typeOf(name);
    const kind = type === "CIRCULATION" || type === "STAIR" ? 0 : type === "LIVING" || type === "DINING" || type === "KITCHEN" ? 1 : type === "WC" || type === "STORAGE" || type === "SAUNA" ? 3 : 2;
    return (reached.has(name) ? 0 : 10) + kind;
  };
  const width = ACCESS_DOOR_WIDTH[index.typeOf(room.name) === "STORAGE" || index.typeOf(room.name) === "WC" ? "small" : "usual"];
  const into = [...shared].filter(([name, length]) => length >= width + 100 && index.typeOf(name) !== "VOID" && index.typeOf(name) !== "TERRACE")
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))[0]?.[0];
  return into === undefined ? "Add one." : `Add one, for example DOOR BETWEEN=[${formatString(into)},${formatString(room.name)}] WIDTH=${mm(width)}.`;
}

const ACCESS_DOOR_WIDTH = { usual: 800, small: 700 } as const;

/** The longest move a warning suggests to clear a piece, mm. */
const MOVE_LIMIT = 2000;
/** The pieces a blocked way may be opened by making smaller, and the least that is suggested, mm. */
const SMALLER: Partial<Record<FurnitureType, { width: number; depth: number }>> = {
  TABLE: { width: 600, depth: 600 }, DESK: { width: 800, depth: 500 }, SHOWER: { width: 800, depth: 800 }, CABINET: { width: 300, depth: 300 }, WARDROBE: { width: 500, depth: 550 }, BATHTUB: { width: 1500, depth: 700 }
};

/**
 * The parts of a compound that make up one room with `room`: its members of the same TYPE, the compound's own rectangle
 * first when it has that type too. A bay of a bathroom is bathroom, but an open kitchen in a living room is a room of its own.
 */
function roomParts(index: SpaceIndex, room: ResolvedRoom): ResolvedRoom[] {
  const parts = index.members(room.compound).filter((member) => member.type === "ROOM" && member.roomType === room.roomType);
  return parts.sort((a, b) => Number(b.name === room.compound) - Number(a.name === room.compound));
}

/**
 * The rooms of a home by TYPE, each once, by the first of its parts: the members of a merge are looked at too, so the
 * open kitchen of a living room is a kitchen, and a bedroom with its bay is one bedroom.
 */
function homeRooms(index: SpaceIndex): Record<"bedrooms" | "kitchens" | "livingRooms" | "diningRooms" | "bathrooms", ResolvedRoom[]> {
  const rooms = index.spaces.filter((room) => room.type === "ROOM" && room.roomType && roomParts(index, room)[0] === room);
  const of = (type: RoomType): ResolvedRoom[] => rooms.filter((room) => room.roomType === type);
  return { bedrooms: of("BEDROOM"), kitchens: of("KITCHEN"), livingRooms: of("LIVING"), diningRooms: of("DINING"), bathrooms: of("BATHROOM") };
}

/**
 * The narrow side of a room, mm. A part open along its whole long side to other parts of the same room only widens
 * them, so it counts together with them; one joined by its end is a leg, as narrow as it is.
 */
function narrowSide(plan: ResolvedPlan, room: ResolvedRoom, parts: ResolvedRoom[]): number | undefined {
  if (!room.innerDimensions) return undefined;
  const narrow = Math.min(...room.innerDimensions);
  if (room.half) return narrow;
  const across = room.innerDimensions[0] <= room.innerDimensions[1] ? "x" : "y";
  const lines = plan.grid![across === "x" ? "y" : "x"];
  const [from, to] = across === "x" ? room.y : room.x;
  const beside = (low: boolean): number => {
    const neighbours = parts.filter((part) => part !== room && !part.half && (low ? part[across][1] === room[across][0] : part[across][0] === room[across][1]));
    const along = neighbours.map((part) => across === "x" ? part.y : part.x);
    for (let cell = from; cell < to; cell += 1) {
      if (lines[cell + 1]! - lines[cell]! > EPSILON && !along.some(([start, end]) => start <= cell && cell < end)) return 0;
    }
    const size = (part: ResolvedRoom): number => across === "x" ? part.bounds.maxX - part.bounds.minX : part.bounds.maxY - part.bounds.minY;
    return Math.min(...neighbours.filter((_, at) => along[at]![0] < to && along[at]![1] > from).map(size));
  };
  return narrow + beside(true) + beside(false);
}

/** A bathroom's door into a hall, for checkCollisions to say when its leaf is in the way there, and why. */
interface HallDoor {
  connection: ResolvedConnection;
  warn: (why: string) => void;
}

function checkRooms(plan: ResolvedPlan): HallDoor[] {
  const hallDoors: HallDoor[] = [];
  const index = indexSpaces(plan);
  const openings = physicalOpenings(plan);
  const hostsOf = hostWallsOf(plan);

  // --- access: rooms entered through the wrong kind of room ---
  const neighboursOf = (name: string): string[] => accessOf(plan, name);
  const throughOnly: Partial<Record<RoomType, readonly string[]>> = {
    BEDROOM: ["KITCHEN", "BATHROOM", "WC", "BEDROOM", "STORAGE", "UTILITY"],
    LIVING: ["BATHROOM", "WC", "STORAGE", "UTILITY", "BEDROOM"],
    KITCHEN: ["BATHROOM", "WC", "STORAGE", "BEDROOM"],
    DINING: ["BATHROOM", "WC", "STORAGE", "BEDROOM"],
    OFFICE: ["BATHROOM", "WC", "STORAGE", "KITCHEN"]
  };
  for (const room of index.spaces) {
    const type = room.type === "ROOM" ? room.roomType : undefined;
    const bad = type ? throughOnly[type] : undefined;
    // A merged member is open to the rest of its compound, so it is never entered only through its own doors.
    if (!bad || room.compound !== room.name) continue;
    const neighbours = neighboursOf(room.name);
    if (neighbours.length === 0) continue;
    // A suite: the bedroom, or an office, beyond its own walk-in wardrobe.
    if ((type === "BEDROOM" || type === "OFFICE") && neighbours.some((name) => index.typeOf(name) === "STORAGE") && neighbours.every((name) => index.typeOf(name) === "STORAGE" || index.typeOf(name) === "BATHROOM")) continue;
    if (neighbours.every((name) => bad.includes(index.typeOf(name) ?? ""))) {
      const better = borders(plan, index, room.name)
        .map((entry) => entry.name)
        .filter((name, position, list) => list.indexOf(name) === position)
        .filter((name) => name !== OUTSIDE && !bad.includes(index.typeOf(name) ?? "OTHER"));
      warn(
        plan,
        "ACCESS_THROUGH_ROOM",
        `The only way into ${index.label(room.name)} is through ${listed(neighbours.map((name) => index.label(name)), "or")}.${better.length > 0 ? ` It is also next to ${listed(better.map((name) => index.label(name)))}: a door there would avoid this.` : ""}`,
        room.location
      );
    }
  }
  const rootName = outdoorsOrRoot(plan, index);
  const graph = doorGraph(plan, rootName);
  const reached = reachedFrom(graph);
  // A door that swings the wrong way: the floor its leaf sweeps there.
  const swungInto = (connection: ResolvedConnection, into: string) => {
    const opening = openings.find((candidate) => candidate.location.line === connection.location.line);
    return opening && { storey: opening.storey, areas: sweepsFor(plan, opening, hostsOf(opening), into).map((sweep) => counterClockwise(sweep.area)), outlines: [openingOutline(opening)] };
  };
  for (const connection of plan.connections) {
    const [a, b] = connection.rooms;
    const types = [index.typeOf(a), index.typeOf(b)];
    const wet = types[0] === "BATHROOM" || types[0] === "WC" ? a : types[1] === "BATHROOM" || types[1] === "WC" ? b : undefined;
    const kitchen = types[0] === "KITCHEN" ? a : types[1] === "KITCHEN" ? b : undefined;
    if (wet && kitchen) {
      warn(plan, "WET_ROOM_OFF_KITCHEN", `${index.label(wet)} opens straight into ${index.label(kitchen)}, through the door on ${connection.wall}. Enter it from a hall or a bedroom instead.`, connection.location);
    }
    if (connection.type === "DOOR" && connection.swingsInto) {
      const into = connection.swingsInto;
      const other = into === a ? b : a;
      const otherType = index.typeOf(other);
      const door = openings.find(({ location }) => location.line === connection.location.line && location.column === connection.location.column);
      // A door placed with BETWEEN opens into the second room it names; one on a WALL takes OPENING.
      const turned = door?.between ? `write BETWEEN=[${formatString(into)},${formatString(other)}]` : `write OPENING=${connection.wall.startsWith(`${into}_`) ? "OUTWARD" : "INWARD"}`;
      const from = other === OUTSIDE ? "The door from the outside" : `The door between ${index.label(index.root(other)?.name ?? other)} and ${index.label(index.root(into)?.name ?? into)}`;
      // A door opens into the space it leads to: a passage beyond this room, reached only through it, is that space.
      const beyond = reached.has(rootName(into)) && !reachedFrom(graph, rootName(other)).has(rootName(into));
      if (index.typeOf(into) === "CIRCULATION" && !beyond && other !== OUTSIDE && otherType !== "CIRCULATION" && otherType !== "WC" && otherType !== "STORAGE" && otherType !== "TERRACE" && otherType !== "SAUNA" && otherType !== "UTILITY") {
        const say = (why: string): void => warn(
          plan,
          "DOOR_INTO_CORRIDOR",
          `${from} opens into ${index.label(index.root(into)?.name ?? into)}, where it ${why}. Make it open into ${index.label(index.root(other)?.name ?? other)}: ${turned}.`,
          connection.location,
          swungInto(connection, into)
        );
        // A bathroom is small, and a door that opens outward can be opened when someone has fallen behind it.
        if (otherType === "BATHROOM") hallDoors.push({ connection, warn: say });
        else say("gets in the way of people walking past");
      }
      if (index.typeOf(into) === "SAUNA") {
        warn(
          plan,
          "SAUNA_DOOR_OPENS_IN",
          `${from} opens into the sauna. It must open outward, so a bather who faints against it cannot block it: ${turned}.`,
          connection.location,
          swungInto(connection, into)
        );
      }
    }
  }

  // --- windows ---
  for (const opening of openings) {
    if (opening.type !== "WINDOW") continue;
    const hosts = hostsOf(opening);
    if (hosts.length > 0 && hosts.every((wall) => wall.type === "INNER")) {
      const others = [...new Set(hosts.flatMap((wall) => wall.rooms).filter((name) => name !== opening.component))];
      warn(plan, "WINDOW_IN_INNER_WALL", `The window on ${opening.wall} looks into ${listed(others.map((name) => index.label(name)))}, not outside. Put it in an outer wall.`, opening.location);
    }
  }
  for (const room of index.spaces) {
    if (room.type !== "ROOM" || !room.roomType || !HABITABLE_TYPES.includes(room.roomType)) continue;
    const compound = new Set(index.members(room.compound).map((member) => member.name));
    // A glass door to the outside or a terrace is written from either side of its wall.
    const lit = openings.some((opening) => isGlazed(opening) && (compound.has(opening.component) || opening.type === "DOOR" && hostsOf(opening).some((wall) => wall.rooms.some((name) => compound.has(name))))
      && hostsOf(opening).some((wall) => wall.type !== "INNER"));
    if (lit) continue;
    const outer = borders(plan, index, room.compound).filter((entry) => entry.name === OUTSIDE || index.typeOf(entry.name) === "TERRACE");
    const outerDoor = openings.find((opening) => opening.type === "DOOR" && !opening.overhead && hostsOf(opening).some((wall) => wall.type !== "INNER" && wall.rooms.some((name) => compound.has(name))));
    // A straight wall makes the simpler example; a diagonal is named after its half room.
    const sides = [...new Set(outer.map((entry) => entry.side))].sort((a, b) => Number(a === "DIAGONAL") - Number(b === "DIAGONAL"));
    // In a basement, only the storey just below the ground storey (whose ceiling is at the ground) can have windows.
    const basement = plan.storeys?.[0]?.basement ? plan.storeys[0] : undefined;
    const escape = room.roomType === "BEDROOM" ? " A bedroom below the ground needs one most: with its well, it is the way out in a fire." : "";
    if (basement && basement.elevation + basement.height < 0) {
      // Too deep for daylight: a vent channel in one of its walls, starting there or rising past, brings it air instead.
      const aired = index.members(room.compound).some((member) => {
        const { minX, maxX, minY, maxY } = member.bounds;
        const own = [rectangle(minX, minY, maxX, maxY), ...plan.walls.filter((wall) => wall.thickness > 0 && wall.rooms.includes(member.name)).map(wallPoints)];
        return (plan.shafts ?? []).some((shaft) => shaft.type === "VENT" && own.some((area) => overlapArea(shaft.footprint, area) > OVERLAP_TOLERANCE));
      });
      if (aired) continue;
      const wall = `${room.compound}_${(sides[0] ?? "TOP")}`;
      warn(plan, "NO_WINDOW", `${index.label(room.name)} has no window: it is on ${basement.name}, too deep below the ground for a window well to reach. Give it air by a vent channel up to the open, for example VENT WALL=${formatString(wall)} OFFSET=300mm WIDTH=300mm, or move it up to the storey just below the ground floor and give it a window there.`, room.location);
      continue;
    }
    warn(
      plan,
      "NO_WINDOW",
      basement && outer.length > 0
        ? `${index.label(room.name)} has no window. Add one in an outer wall (${sides.join(", ").toLowerCase()}), for example WINDOW WALL=${formatString(`${room.compound}_${sides[0]}`)} OFFSET=500mm WIDTH=1200mm: in the basement it gets a window well outside.${escape}`
        : outer.length > 0
        ? `${index.label(room.name)} has no window. Add one in an outer wall (${sides.join(", ").toLowerCase()}), for example WINDOW WALL=${formatString(`${room.compound}_${sides[0]}`)} OFFSET=500mm WIDTH=1200mm.${outerDoor ? ` Or write GLASS=TRUE on its door on ${outerDoor.wall}.` : ""}`
        : `${index.label(room.name)} gets no daylight: it has no window, and no outer wall to put one in. Move it to the edge of the plan.`,
      room.location
    );
  }

  // --- fixtures ---
  const names = namesIn(plan, index);
  const furnitureIn = (name: string): ResolvedFurniture[] => {
    const members = index.members(name);
    return plan.furniture.filter((item) => members.some((member) => inside(center(item.footprint), member)));
  };
  for (const room of index.spaces) {
    if (room.type !== "ROOM" || !room.roomType) continue;
    const required = REQUIRED_FIXTURES[room.roomType];
    // The parts of one room share its fixtures: they are asked of the first.
    const parts = roomParts(index, room);
    if (!required || parts[0] !== room) continue;
    // One that stands elsewhere in the compound counts too, as the fridge of an open kitchen in its living room, unless
    // it is a fixture of the room it stands in: a bathroom's basin is no kitchen sink.
    const present = new Set(parts.flatMap((part) => furnitureIn(part.name)).map((item) => item.type));
    for (const other of index.members(room.compound)) {
      const own = new Set(other.roomType ? REQUIRED_FIXTURES[other.roomType]?.flat() : []);
      for (const item of plan.furniture) if (!own.has(item.type) && inside(center(item.footprint), other)) present.add(item.type);
    }
    const missing = required.filter((options) => !options.some((type) => present.has(type)));
    if (missing.length > 0) {
      const tiers = (type: FurnitureType): number => benchTiers(type, undefined, room.roomType);
      const lacks = missing.map((options) => `no ${listed(options.map((type) => FURNITURE_WORDS[type]), "or")}`);
      const adds = missing.map((options) => options.map((type) => `${type} (${mm(defaultDepth(type, tiers(type)))} deep${tiers(type) > 1 ? ` in ${tiers(type)} tiers` : ""})`).join(" or "));
      warn(plan, "MISSING_FIXTURE", `${index.label(room.name)} has ${listed(lacks)}. Add ${listed(adds)}.`, room.location);
    }
  }
  for (const item of plan.furniture) {
    const point = center(item.footprint);
    const holder = index.spaces.find((room) => room.type === "ROOM" && inside(point, room));
    if (!holder) continue;
    const type = index.typeOf(holder.name);
    const wetInDry = WET_FIXTURES.includes(item.type) && type && DRY_ROOMS.includes(type as RoomType);
    const bedMisplaced = (item.type === "BED" || item.type === "COT") && (type === "KITCHEN" || type === "BATHROOM" || type === "WC" || type === "CIRCULATION");
    if (wetInDry || bedMisplaced) {
      warn(plan, "MISPLACED_FIXTURE", `${capitalize(withArticle(pieceWord(item)))} stands in ${index.label(holder.name)}, ${withArticle(ROOM_WORDS[type as RoomType])}. Move it to a ${bedMisplaced ? "bedroom" : item.type === "TOILET" ? "bathroom or a WC" : "bathroom"}.`, item.location);
    }
  }
  // A car parks in a carport or a garage: another room has no way in for it, and an open terrace is a patio.
  for (const item of plan.furniture) {
    if (item.type !== "CAR") continue;
    const point = center(item.footprint);
    const holder = index.spaces.find((space) => inside(point, space));
    if (!holder || holder.terraceType === "CARPORT" || index.typeOf(holder.name) === "GARAGE") continue;
    const what = holder.type === "TERRACE" ? `${index.label(holder.name)}, an open terrace` : index.label(holder.name);
    const fix = holder.type === "TERRACE"
      ? "leave it out of the building and put a CARPORT, which parks its own car, on the plot"
      : `make it ROOM NAME=${formatString(holder.name)} TYPE=GARAGE with a garage door to the outside, or leave it out and put a CARPORT on the plot`;
    warn(plan, "MISPLACED_FIXTURE", `The car is parked in ${what}. Park it in a garage or a carport: ${fix}.`, item.location);
  }
  // A sauna heater belongs in a sauna; a pool on a terrace or in a room of its own (an untyped ROOM, a pool hall).
  for (const item of plan.furniture) {
    if (item.type !== "HEATER" && item.type !== "POOL") continue;
    const point = center(item.footprint);
    const holder = index.spaces.find((space) => inside(point, space));
    if (!holder) continue;
    const type = index.typeOf(holder.name);
    if (item.type === "HEATER" && type !== "SAUNA") {
      warn(plan, "MISPLACED_FIXTURE", `A sauna heater stands in ${index.label(holder.name)}, which is not a sauna. A HEATER is a sauna's stove: put it in a ROOM TYPE=SAUNA, or leave it out.`, item.location);
    }
    if (item.type === "POOL" && (holder.terraceType === "CARPORT" || (holder.type === "ROOM" && type !== undefined))) {
      warn(plan, "MISPLACED_FIXTURE", `The pool is in ${index.label(holder.name)}, ${holder.type === "ROOM" ? withArticle(ROOM_WORDS[type as RoomType]) : "a carport"}. Put it on a TERRACE outdoors, or indoors in a ROOM without TYPE (a pool hall).`, item.location);
    }
  }
  // A mirror hangs indoors: on a terrace, sun, rain and frost spoil its silvering. So does a vanity desk's.
  for (const item of plan.furniture) {
    if (item.type !== "MIRROR" && item.deskType !== "VANITY") continue;
    const holder = index.spaces.find((space) => inside(center(item.footprint), space));
    if (holder?.type !== "TERRACE") continue;
    const what = holder.terraceType === "CARPORT" ? "a carport" : "a terrace";
    if (item.type === "DESK") {
      warn(plan, "MISPLACED_FIXTURE", `A vanity desk stands outdoors on ${index.label(holder.name)}, ${what}, where sun and rain spoil its mirror. Put it in a ROOM.`, item.location);
      continue;
    }
    warn(plan, "MISPLACED_FIXTURE", `A mirror hangs outdoors on ${index.label(holder.name)}, ${what}, where sun and rain spoil it. Hang it on a wall of a ROOM.`, item.location);
  }
  // A barbecue's smoke and fumes need the open air (plants: checkOutdoors). On the plot stand only
  // plants and furniture made for outdoors.
  for (const item of plan.furniture) {
    const point = center(item.footprint);
    const holder = index.spaces.find((space) => inside(point, space));
    const roofed = holder?.type === "TERRACE" && index.root(holder.name)?.roof !== undefined;
    if (item.type === "BARBECUE" && holder && (holder.type !== "TERRACE" || roofed)) {
      const carport = holder.terraceType === "CARPORT";
      const root = index.root(holder.name)!;
      const joined = root.roof?.joined;
      const over = carport ? "carport's roof" : joined ? `house's roof (COVERS, line ${root.roof?.location?.line})` : `roof over it (ROOF OVER=${root.name}, line ${root.roof?.location?.line})`;
      const under = holder.type === "TERRACE" ? `${index.label(holder.name)}, under the ${over}` : `${index.label(holder.name)}, indoors`;
      warn(plan, "MISPLACED_FIXTURE", `The barbecue stands ${holder.type === "TERRACE" && !carport ? "on" : "in"} ${under}. Its smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot, away from the house wall${holder.type === "TERRACE" && !carport ? joined ? `, or take ${root.name} out of COVERS` : ", or remove the ROOF over it" : ""}.`, item.location);
      continue;
    }
  }
  // A sauna is used with a shower: bathers wash before and cool off after, through the door they come out of.
  for (const room of index.spaces) {
    if (room.type !== "ROOM" || room.roomType !== "SAUNA" || room.compound !== room.name) continue;
    const neighbours = accessOf(plan, room.name).filter((name) => name !== OUTSIDE);
    if (neighbours.length === 0) continue;
    const showered = neighbours.some((name) => furnitureIn(index.root(name)?.name ?? name).some((item) => item.type === "SHOWER"));
    if (showered) continue;
    const wet = neighbours.find((name) => index.typeOf(name) === "BATHROOM" || index.typeOf(name) === "UTILITY") ?? neighbours[0]!;
    warn(
      plan,
      "SAUNA_NO_SHOWER",
      `There is no shower next to ${index.label(room.name)}. Bathers shower before and after the sauna: add a SHOWER in ${index.label(wet)}, or a door from the sauna to a room with one.`,
      room.location
    );
  }

  // --- sizes ---
  for (const room of index.spaces) {
    if (room.type !== "ROOM" || !room.roomType) continue;
    // The parts of one room make up its area together: it is asked of the first, and of each only that it is wide enough.
    const parts = roomParts(index, room);
    // A bedroom is sized by its beds: a double bed, or two beds, asks more of it.
    const bed = room.roomType === "BEDROOM" ? doubleBed(parts.flatMap((part) => furnitureIn(part.name))) : undefined;
    const minimum: { area: number; width: number; length?: number } | undefined = MINIMUM_SIZES[room.roomType];
    if (!minimum) continue;
    const whole = parts[0] === room;
    const areaOf = (part: ResolvedRoom): number => part.compound === part.name || part.half || !part.innerDimensions ? part.area : part.innerDimensions[0] * part.innerDimensions[1];
    // Floor under a stair too low to stand or sit at is no part of the room it needs, except to store things.
    const names = new Set(room.compound === room.name ? index.members(room.name).map((member) => member.name) : parts.map((part) => part.name));
    const low = room.roomType === "STORAGE" ? 0 : lowFloor(plan, names, HEADROOM_SEATED).reduce((sum, box) => sum + (box.maxX - box.minX) * (box.maxY - box.minY), 0);
    const area = (room.compound === room.name ? room.area : parts.reduce((sum, part) => sum + areaOf(part), 0)) - low;
    const width = narrowSide(plan, room, parts);
    const problems: string[] = [];
    if (whole && area + EPSILON < minimum.area) problems.push(`it has ${sqmUnder(area, minimum.area)}${low > 0 ? `, without the ${sqm(low)} under the stair less than ${mm(HEADROOM_SEATED)} high,` : ""} (at least ${sqm(minimum.area)})`);
    if (width !== undefined && width + HALF_MM < minimum.width) problems.push(`it is ${under(width, minimum.width)} wide (at least ${m(minimum.width)})`);
    const long = room.innerDimensions ? Math.max(...room.innerDimensions) : undefined;
    if (whole && minimum.length !== undefined && long !== undefined && long + HALF_MM < minimum.length) problems.push(`it is ${under(long, minimum.length)} long (at least ${m(minimum.length)})`);
    if (problems.length > 0) {
      warn(plan, "ROOM_TOO_SMALL", `${index.label(room.name)} is too small for ${withArticle(ROOM_WORDS[room.roomType])}: ${problems.join(" and ")}.`, room.location);
      continue;
    }
    if (room.roomType === "BATHROOM" && width !== undefined && width + HALF_MM < BATHROOM_USUAL_WIDTH) {
      warn(plan, "BATHROOM_NARROW", `${index.label(room.name)} is ${under(width, BATHROOM_USUAL_WIDTH)} wide, narrower than the usual ${m(BATHROOM_USUAL_WIDTH)}. It works with the toilet and the shower or bath at opposite ends and the basin between them; or make it ${mm(Math.ceil((BATHROOM_USUAL_WIDTH - width) / 10 - 1e-6) * 10)} wider.`, room.location);
      continue;
    }
    // A double bedroom by the UK's standard: advice, as doubles of 10-11 m² are common elsewhere.
    if (!bed) continue;
    const double = BEDROOM_SIZES.double;
    const short = [
      ...(whole && area + EPSILON < double.area ? [`it has ${sqm(area)}`] : []),
      ...(width !== undefined && width + HALF_MM < double.width ? [`it is ${under(width, double.width)} wide`] : [])
    ];
    if (short.length === 0) continue;
    warn(
      plan,
      "BEDROOM_SMALL_FOR_BED",
      `${index.label(room.name)} is small for ${bed}: ${short.join(" and ")}, and the UK's space standard asks ${sqm(double.area)} and ${m(double.width)} of a double bedroom (doubles of 10-11 m² are common elsewhere). To meet it, ${largerBedroom(room, parts, plan.furniture)}`,
      room.location
    );
  }
  return hallDoors;
}

/** What makes a bedroom a double: "a 1400mm bed", "two beds"; or undefined for a single bed or none. */
/**
 * How to make a bedroom too small for its double bed fit it: a rectangle grown on one side, by what it needs to the next
 * 10mm, and its one bed made a single.
 */
function largerBedroom(room: ResolvedRoom, parts: readonly ResolvedRoom[], furniture: readonly ResolvedFurniture[]): string {
  const { area, width } = BEDROOM_SIZES.double;
  const up = (value: number): number => Math.ceil(value / 10 - 1e-6) * 10;
  const grow: string[] = [];
  if (parts.length === 1 && room.compound === room.name && !room.half && room.innerDimensions) {
    const [across, along] = [...room.innerDimensions].sort((x, y) => x - y) as [number, number];
    // Wider: to the least width, and as far as the area asks; or, wide enough already, longer.
    const wider = up(Math.max(width, area / along) - across);
    if (wider > 0) grow.push(`${mm(wider)} wider (${m(across + wider)} across)`);
    if (across + EPSILON >= width) {
      const longer = up(area / across - along);
      if (longer > 0) grow.push(`${mm(longer)} longer (${m(along + longer)})`);
    }
  }
  const beds = furniture.filter((item) => item.type === "BED" && parts.some((part) => item.storey === part.storey && inside(center(item.footprint), part)));
  const single = beds.length === 1 ? `make its bed a single: WIDTH=900mm on line ${beds[0]!.location.line}` : "take one bed out";
  return grow.length > 0 ? `make it ${grow.join(" or ")}, or ${single}.` : `make it larger, or ${single}.`;
}

function doubleBed(furniture: readonly ResolvedFurniture[]): string | undefined {
  const beds = furniture.filter((item) => item.type === "BED");
  if (beds.length > 1) return `${beds.length === 2 ? "two" : beds.length} beds`;
  return beds[0] && beds[0].width + EPSILON >= DOUBLE_BED_WIDTH ? `a ${mm(beds[0].width)} bed` : undefined;
}

/**
 * The rectangle round a carport compound's ground: its inside size, for the size check and for naming posts. The
 * ground reaches past the grid lines where the outer walls do, and stops at the house wall's outer face.
 */
function carportShape(index: SpaceIndex, root: ResolvedRoom): { minX: number; maxX: number; minY: number; maxY: number } {
  const boxes = index.members(root.name).map((member) => member.outline?.bounds ?? member.bounds);
  return {
    minX: Math.min(...boxes.map((box) => box.minX)),
    maxX: Math.max(...boxes.map((box) => box.maxX)),
    minY: Math.min(...boxes.map((box) => box.minY)),
    maxY: Math.max(...boxes.map((box) => box.maxY))
  };
}

/** A post of a carport's roof, or a covered terrace's, as diagnostics name it: "the roof post at the lower left corner of Carport", "the roof post on the left edge of Carport, 3.25m from its lower end", or for one inside the rectangle round a compound carport, how far it is from that rectangle's left and bottom. */
function describePost(index: SpaceIndex, root: ResolvedRoom, post: Point[]): string {
  const box = carportShape(index, root);
  const middle = center(post);
  const across = middle.x <= box.minX + CARPORT_POST ? "left" : middle.x >= box.maxX - CARPORT_POST ? "right" : undefined;
  const up = middle.y <= box.minY + CARPORT_POST ? "lower" : middle.y >= box.maxY - CARPORT_POST ? "upper" : undefined;
  const name = index.label(root.name);
  if (across && up) return `the roof post at the ${up} ${across} corner of ${name}`;
  if (across) return `the roof post on the ${across} edge of ${name}, ${m(middle.y - box.minY)} from its lower end`;
  if (up) return `the roof post on the ${up} edge of ${name}, ${m(middle.x - box.minX)} from its left end`;
  return `the roof post of ${name} ${m(middle.x - box.minX)} from its left and ${m(middle.y - box.minY)} from its bottom`;
}

/** What is moved along its wall: a piece, or an opening, which BETWEEN may have placed. */
type Movable = Pick<ResolvedFurniture | ResolvedOpening, "offset" | "wall"> & { side: WallName; between?: unknown };

/**
 * The OFFSETs at which a piece or an opening stands clear of a post or a column: `area` is its floor or its clearance,
 * which moves with it. The shorter move first; one past the wall's start, or that `fits` refuses, is left out.
 */
function movesClear(moved: Movable, post: Point[], area: Point[], fits: (by: number) => boolean = () => true): number[] {
  if (moved.side === "DIAGONAL") return [];
  const alongX = isHorizontal(moved.side);
  const span = (points: Point[]): [number, number] => {
    const values = points.map((point) => (alongX ? point.x : point.y));
    return [Math.min(...values), Math.max(...values)];
  };
  const [p0, p1] = span(post);
  const [c0, c1] = span(area);
  // OFFSET runs from the wall's low X or Y end, so up the wall is a larger OFFSET.
  return [Math.ceil(p1 - c0), -Math.ceil(c1 - p0)].sort((a, b) => Math.abs(a) - Math.abs(b))
    .filter((by) => moved.offset + by >= -1 && fits(by)).map((by) => Math.max(0, moved.offset + by));
}

/** How to write those OFFSETs: "Move it along its wall: OFFSET=4025mm or OFFSET=2875mm." */
function moveTo(moved: Movable, offsets: readonly number[], otherwise: string): string {
  if (offsets.length === 0) return otherwise;
  const places = offsets.map((offset) => `OFFSET=${mm(offset)}`).join(" or ");
  return `Move it along its wall: ${moved.between ? `WALL=${formatString(moved.wall)} ${places} in place of BETWEEN` : places}.`;
}

function checkCarports(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const firstStorey = groundStorey(plan)?.name;
  for (const root of plan.terraces) {
    if (root.terraceType !== "CARPORT" || root.compound !== root.name || root.stair) continue;
    if (root.storey !== firstStorey) {
      warn(plan, "CARPORT_NOT_ON_GROUND", `${index.label(root.name)} is a carport on storey ${root.storey}, where no car can get to it. Put it on storey ${firstStorey}, or make it an open TERRACE (a balcony).`, root.location);
      continue;
    }
    const box = carportShape(index, root);
    const sides = [box.maxX - box.minX, box.maxY - box.minY];
    const narrow = Math.min(...sides);
    const long = Math.max(...sides);
    if (narrow + EPSILON < CARPORT_MIN_SIZE.narrow || long + EPSILON < CARPORT_MIN_SIZE.long) {
      warn(
        plan,
        "CARPORT_TOO_SMALL",
        `${index.label(root.name)} is too small for a car: it is ${m(narrow)} x ${m(long)} inside, and one car needs at least ${m(CARPORT_MIN_SIZE.narrow)} x ${m(CARPORT_MIN_SIZE.long)}: a 1.8m car with room to open its doors, and 4.7m long with room to walk round it.`,
        root.location
      );
    }
    const entry = root.carport?.entry ?? 0;
    if (entry + EPSILON < CARPORT_MIN_ENTRY) {
      warn(
        plan,
        "CARPORT_NO_ENTRY",
        entry > 0
          ? `${index.label(root.name)} has no way in for a car: its widest gap between posts on an edge to the outside is ${mm(entry)}, and a car needs ${mm(CARPORT_MIN_ENTRY)}. Widen it, or give it an edge to the outside.`
          : `${index.label(root.name)} has no edge to the outside, so no car can drive in. Put it at the edge of the plan.`,
        root.location
      );
    }
  }
}

/**
 * Garages and garage doors. A GARAGE needs a garage door to the outside; a garage door (DOOR TYPE=SECTIONAL, ROLLER
 * or TILT) is wide enough for a car and joins a garage, or a carport, to the outside or a terrace (a drive).
 */
function checkGarages(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const firstStorey = groundStorey(plan)?.name;
  // No car drives into a courtyard the house closes in.
  const courtyards = enclosedCourtyards(plan);
  const outdoor = (name: string): boolean => name === OUTSIDE || (index.typeOf(name) === "TERRACE" && index.root(name)?.storey === firstStorey && !courtyards.has(index.root(name)!.name));
  const garage = (name: string): boolean => index.typeOf(name) === "GARAGE" || index.root(name)?.terraceType === "CARPORT";
  const doors = physicalOpenings(plan).filter((opening) => opening.overhead);
  const connectionFor = (opening: ResolvedOpening): ResolvedConnection | undefined =>
    plan.connections.find((connection) => connection.location.line === opening.location.line && connection.location.column === opening.location.column);
  const names = namesIn(plan, index);
  // Garages with a garage door to the outside, by compound.
  const served = new Set<string>();
  for (const opening of doors) {
    const describe = capitalize(names.opening(opening));
    if (opening.width + EPSILON < GARAGE_DOOR_MIN_WIDTH) {
      warn(plan, "GARAGE_DOOR_TOO_NARROW", `${describe} is ${mm(opening.width)} wide, too narrow for a car: make WIDTH at least ${mm(GARAGE_DOOR_MIN_WIDTH)} for one car, or 4800mm for two.`, opening.location);
    }
    const connection = connectionFor(opening);
    if (!connection) continue;
    const [a, b] = connection.rooms;
    const inside = garage(a) && outdoor(b) ? a : garage(b) && outdoor(a) ? b : undefined;
    if (inside) {
      served.add(index.root(inside)?.name ?? inside);
      continue;
    }
    warn(
      plan,
      "GARAGE_DOOR_MISPLACED",
      `${describe} does not let a car into a garage or a carport from outside. Move it to an outer wall of a ROOM TYPE=GARAGE, or make it a hinged DOOR (leave out TYPE).`,
      opening.location
    );
  }
  for (const room of plan.rooms) {
    if (room.roomType !== "GARAGE" || room.compound !== room.name || served.has(room.name)) continue;
    const outer = borders(plan, index, room.name).filter((entry) => entry.name === OUTSIDE || outdoor(entry.name)).map((entry) => entry.side);
    // Suggest a straight wall first: a garage door on a diagonal is an odd choice.
    const sides = [...new Set(outer)].sort((a, b) => Number(a === "DIAGONAL") - Number(b === "DIAGONAL"));
    warn(
      plan,
      "GARAGE_NO_DOOR",
      sides.length > 0
        ? `${index.label(room.name)} has no garage door to the outside, so no car can drive in. Add one, for example DOOR BETWEEN=[OUTSIDE,${formatString(room.name)}] SIDE=${sides[0]} WIDTH=2500mm TYPE=SECTIONAL.`
        : `${index.label(room.name)} has no outer wall, so no car can drive in. Put it at the edge of the plan and add DOOR BETWEEN=[OUTSIDE,${formatString(room.name)}] WIDTH=2500mm TYPE=SECTIONAL.`,
      room.location
    );
  }
}

/**
 * What is wrong with where a plant grows, and what to write instead: in the ground and under the open sky is a garden
 * terrace of the ground storey with no roof over it. Undefined there.
 */
function misplacedPlant(plan: ResolvedPlan, index: SpaceIndex, holder: ResolvedRoom, item: ResolvedFurniture): string | undefined {
  const root = index.root(holder.name) ?? holder;
  const name = index.label(root.name);
  const ground = groundStorey(plan)?.name;
  const garden = "a TERRACE with TYPE=GARDEN" + (plan.storeys ? ` on storey ${ground}` : "");
  if (holder.type !== "TERRACE") {
    const type = index.typeOf(holder.name);
    const what = holder.type === "ROOM" && holder.roomType ? `, ${withArticle(ROOM_WORDS[type as RoomType])}` : "";
    return `stands in ${name}${what}, indoors, and grows in the ground under the open sky. Move it to ${garden}, such as a courtyard, or to the plot, or ${item.type === "FLOWERS" ? "write FLOWERS=TRUE on a TABLE for a vase of flowers" : "write a PLANT, which stands in a pot"}.`;
  }
  if (plan.apartment && (plan.apartment.level > 0 || root.storey !== ground)) {
    return `stands on ${name}, a balcony, above the ground it grows in. Write a PLANT, which stands in a pot, or a PLANTER in its place.`;
  }
  if (root.storey !== ground) {
    return `stands on ${name}, on storey ${root.storey}, above the ground it grows in. Move it to ${garden}, or to the plot, or ${item.type === "FLOWERS" ? "write FLOWERS=TRUE on a TABLE for a vase of flowers" : "write a PLANT, which stands in a pot"}.`;
  }
  const planted = root.terraceType === "GARDEN";
  if (root.roof || root.terraceType === "CARPORT") {
    const by = !root.roof?.location ? "its roof" : root.roof.joined ? `the house's roof (COVERS, line ${root.roof.location.line})` : `the roof over it (ROOF OVER=${root.name}, line ${root.roof.location.line})`;
    const fix = !root.roof?.location ? `Move it to ${garden} or to the plot.` : `${root.roof.joined ? `Take ${root.name} out of COVERS` : "Remove that ROOF"}${planted ? "" : ` and write TYPE=GARDEN on TERRACE NAME=${formatString(root.name)}`}, or move it to a garden with no roof over it, or to the plot.`;
    return `stands on ${name}, under ${by}, where no rain reaches it. ${fix}`;
  }
  const middle = center(item.footprint);
  const above = index.spaces.find((space) => space.storey !== ground && space.type !== "VOID" && !(plan.storeys ?? []).find((storey) => storey.name === space.storey)?.basement && spaceContains(space, middle));
  if (above) return `stands on ${name}, under ${index.label(above.name)} on storey ${above.storey}, where no rain reaches it. Move it out from under that floor, or to the plot, or take it out.`;
  if (planted) return undefined;
  return `stands on ${name}, a paved terrace, and grows in the ground. Write TYPE=GARDEN on TERRACE NAME=${formatString(root.name)} to make it planted ground, grass in place of paving, or move it to ${garden} of its own or to the plot.`;
}

/** How far a point is from a wall, mm: from its grid line less the wider of its two sides; within it, below zero. */
function fromWall(point: Point, wall: ResolvedWall): number {
  return edgeDistance(point, [wall.start, wall.end]) - Math.max(wall.inside, wall.outside);
}

/** Plants grow in the ground, in a garden terrace; a barbecue on a terrace stands 3m from the house's outer walls. */
function checkOutdoors(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const firstStorey = groundStorey(plan)?.name;
  const names = namesIn(plan, index);
  const holderOf = (item: ResolvedFurniture): ResolvedRoom | undefined => {
    const middle = center(item.footprint);
    return index.spaces.find((space) => space.storey === item.storey && inside(middle, space));
  };

  // --- plants: in the ground, where rain and sun reach them ---
  for (const item of plan.furniture) {
    const holder = GARDEN_PLANTS.includes(item.type) ? holderOf(item) : undefined;
    const place = holder && misplacedPlant(plan, index, holder, item);
    if (place) warn(plan, "MISPLACED_FIXTURE", `${capitalize(withArticle(FURNITURE_WORDS[item.type]))} ${place}`, item.location);
  }

  // --- barbecues: 3m from the house ---
  for (const item of plan.furniture) {
    if (item.type !== "BARBECUE" || item.storey !== firstStorey) continue;
    const holder = holderOf(item);
    if (holder?.type === "ROOM" || holder?.terraceType === "CARPORT") continue;
    // A barbecue given its own clearance as deep as this is checked by it.
    if (item.clearance.some((entry) => entry.depth + EPSILON >= BARBECUE_HOUSE_DISTANCE)) continue;
    const outer = plan.walls.filter((wall) => wall.type === "OUTER" && wall.storey === item.storey);
    const near = outer
      .map((wall) => ({ wall, distance: Math.max(0, polygonDistance(item.footprint, [wall.start, wall.end]) - wall.outside) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!near || near.distance + EPSILON >= BARBECUE_HOUSE_DISTANCE) continue;
    const room = near.wall.rooms.find((name) => index.byName.get(name)?.type === "ROOM");
    const opening = physicalOpenings(plan)
      .filter((entry) => entry.storey === item.storey && outer.some((wall) => edgeDistance(center([entry.start, entry.end]), [wall.start, wall.end]) <= wall.thickness / 2 + EPSILON))
      .map((entry) => ({ entry, distance: polygonDistance(item.footprint, [entry.start, entry.end]) }))
      .filter(({ distance }) => distance < BARBECUE_HOUSE_DISTANCE)
      .sort((a, b) => a.distance - b.distance)[0];
    const by = opening ? `, and ${m(opening.distance)} from ${names.opening(opening.entry)}` : "";
    // The least move along its wall (OFFSET) or out from it (PADDING), in 10mm steps, that stands it 3m from every outer
    // wall, on the plot and out of the rooms.
    const { along, inward } = wallAxes(item);
    const rooms = plan.rooms.filter((space) => space.storey === item.storey);
    const clear = (by: number, out: number): boolean => {
      const moved = item.footprint.map((point) => ({ x: point.x + along.x * by + inward.x * out, y: point.y + along.y * by + inward.y * out }));
      const bounds = plan.plot?.bounds;
      return (!bounds || moved.every((point) => point.x >= bounds.minX - EPSILON && point.x <= bounds.maxX + EPSILON && point.y >= bounds.minY - EPSILON && point.y <= bounds.maxY + EPSILON))
        && !rooms.some((space) => inside(center(moved), space))
        && outer.every((wall) => polygonDistance(moved, [wall.start, wall.end]) - wall.outside + EPSILON >= BARBECUE_HOUSE_DISTANCE);
    };
    const moves: string[] = [];
    for (const [key, from, sign] of [["OFFSET", item.offset, 1], ["OFFSET", item.offset, -1], ["PADDING", item.padding, 1], ["PADDING", item.padding, -1]] as const) {
      for (let step = 10; step <= 2 * BARBECUE_HOUSE_DISTANCE; step += 10) {
        const to = from + sign * step;
        if (to < 0) break;
        if (!clear(key === "OFFSET" ? to - from : 0, key === "PADDING" ? to - from : 0)) continue;
        moves.push(`${step}:${key}=${mm(to)}`);
        break;
      }
    }
    const best = moves.sort((x, y) => Number(x.split(":")[0]) - Number(y.split(":")[0])).slice(0, 2).map((move) => move.split(":")[1]!);
    const moveTo = best.length > 0 ? `Move it ${m(BARBECUE_HOUSE_DISTANCE)} from the house's walls (fire services ask 10ft): ${best.join(" or ")}.` : `Move it ${m(BARBECUE_HOUSE_DISTANCE - near.distance)} further from the house, ${m(BARBECUE_HOUSE_DISTANCE)} from its walls (fire services ask 10ft).`;
    warn(
      plan,
      "BARBECUE_NEAR_HOUSE",
      `${capitalize(names.piece(item))} stands ${m(near.distance)} from the outer wall of ${room ? index.label(index.root(room)?.name ?? room) : "the house"}${by}: its smoke blows in at the windows and doors, and its heat reaches the wall. ${moveTo}`,
      item.location,
      piecePlace(item)
    );
  }
}

function checkCirculation(plan: ResolvedPlan): void {
  const summary = summarizePlan(plan);
  if (summary.circulationArea > 0 && summary.circulationShare > CIRCULATION_LIMIT) {
    const roots = plan.rooms.filter((room) => room.compound === room.name);
    const halls = [...roots.filter((room) => room.roomType === "CIRCULATION"), ...plan.stairs.filter((stair) => stair.stair?.part === "BOTTOM")]
      .map((room) => `${room.name} ${sqm(room.area)}`);
    warn(
      plan,
      "CIRCULATION_SHARE",
      `Halls and stairs take ${Math.round(summary.circulationShare * 100)}% of the floor (${sqm(summary.circulationArea)} of ${sqm(summary.netArea)}: ${halls.join(", ")}). In most homes they take 10-15%: narrow or shorten the halls.`,
      plan.grid?.location
    );
  }
}

/** A rectangle in a piece's own frame (along its wall from OFFSET, and into the room from its back), in plan coordinates. */
function localRectangle(item: ResolvedFurniture, a0: number, d0: number, a1: number, d1: number): Point[] {
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
  const inward = { x: (inwardEnd.x - origin.x) / item.depth, y: (inwardEnd.y - origin.y) / item.depth };
  const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
  return [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)];
}

/** The floor a piece takes, as convex parts: with a table's and a desk's chairs, an island's stools, a bed's nightstands and bench, and of a tree its trunk. */
export function occupiedFloor(item: ResolvedFurniture): Point[][] {
  // A tree's crown is overhead: only its trunk, at the middle, stands on the ground.
  if (item.type === "TREE") {
    const middle = item.width / 2;
    return [localRectangle(item, middle - TREE_TRUNK / 2, middle - TREE_TRUNK / 2, middle + TREE_TRUNK / 2, middle + TREE_TRUNK / 2)];
  }
  if (item.type === "TABLE" && item.shape) return [item.outline ?? item.footprint, ...roundTableChairs(item)];
  if (item.type === "TABLE") {
    const reach = (face: FurnitureFace): number => item.chairs?.includes(face) ? CHAIR_REACH : 0;
    return [localRectangle(item, -reach("START"), -reach("BACK"), item.width + reach("END"), item.depth + reach("FRONT"))];
  }
  if (item.type === "ISLAND" && item.stools) {
    const half = STOOL_SIZE / 2;
    return [item.footprint, ...islandStools(item.width, item.depth, item.stools).stools.map(({ a, d }) => localRectangle(item, a - half, d - half, a + half, d + half))];
  }
  if (item.type === "DESK") return [...bodyParts(item), deskChair(item)];
  return [item.outline ?? item.footprint, ...attachedParts(item)];
}

/** The chairs round a ROUND or OVAL table, each CHAIR_SIZE wide and reaching CHAIR_REACH out from the top. */
function roundTableChairs(item: ResolvedFurniture): Point[][] {
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
  const inward = { x: (inwardEnd.x - origin.x) / item.depth, y: (inwardEnd.y - origin.y) / item.depth };
  const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
  return tableGeometry(item.width, item.depth, item.shape!, item.chairs ?? []).chairs.map(({ at: edge, angle }) => {
    const out = outward(angle);
    const across = { a: out.d, d: -out.a };
    const corner = (reach: number, side: number): Point =>
      at(edge.a + out.a * reach + across.a * side * CHAIR_SIZE / 2, edge.d + out.d * reach + across.d * side * CHAIR_SIZE / 2);
    // The chair tucks under the top by as much as it is deeper than its reach.
    const tuck = CHAIR_REACH - CHAIR_SIZE;
    return [corner(tuck, -1), corner(tuck, 1), corner(CHAIR_REACH, 1), corner(CHAIR_REACH, -1)];
  });
}

/**
 * The parts a line adds beyond its WIDTH x DEPTH: a bed's nightstands and the bench at its foot, the deeper end of a corner or chaise sofa, both ends of a U-shaped one, and the
 * ends of the box behind a BOXED wall-hung bidet, which is wider than the bidet.
 */
export function attachedParts(item: ResolvedFurniture): Point[][] {
  const parts: Point[][] = [];
  for (const end of item.nightstands ?? []) {
    const start = end === "START" ? -NIGHTSTAND_WIDTH : item.width;
    parts.push(localRectangle(item, start, 0, start + NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH));
  }
  if (item.footBench) {
    const { width, depth } = item.footBench;
    const start = (item.width - width) / 2;
    parts.push(localRectangle(item, start, item.depth, start + width, item.depth + depth));
  }
  for (const wing of [item.wing, item.otherWing]) {
    if (!wing) continue;
    const start = wing.at === "START" ? 0 : item.width - item.depth;
    parts.push(localRectangle(item, start, item.depth, start + item.depth, wing.reach));
  }
  if (item.boxed) {
    const { a0, a1, depth } = bidetFrame(item.width, item.depth);
    if (a0 < -EPSILON) parts.push(localRectangle(item, a0, 0, 0, depth), localRectangle(item, item.width, 0, a1, depth));
  }
  return parts;
}

/** The tiers in front of a tiered bench's upper one, named: "lower bench", "lower bench and footstep". */
function lowerTierNames(tiers: number): string {
  return tiers > 2 ? "lower bench and footstep" : "lower bench";
}

/** The tiers of a bench, named with their depths: "an upper bench 600mm and a lower one 450mm". */
function tierDepths(item: ResolvedFurniture): string {
  const names = ["an upper bench", "a lower one", "a footstep"];
  const tiers = benchTierDepths(item.depth, item.tiers ?? 1).map((depth, index) => `${names[index]} ${mm(depth)}`);
  return tiers.length > 1 ? `${tiers.slice(0, -1).join(", ")} and ${tiers.at(-1)}` : tiers[0]!;
}

/**
 * A tiered bench whose clear floor in front runs `short` into a wall: the room is too shallow for its tiers and the
 * floor in front of them. Say how deep it may be, or how many tiers fit.
 */
function tieredBenchFix(item: ResolvedFurniture, clear: number, short: number): string {
  const tiers = item.tiers ?? 1;
  const fits = item.depth - short;
  const least = leastBenchDepth(tiers);
  const fixes: string[] = [];
  if (fits + EPSILON >= least) fixes.push(`make DEPTH at most ${mm(fits)}`);
  for (let fewer = tiers - 1; fewer >= 1; fewer -= 1) {
    const depth = Math.min(defaultDepth("BENCH", fewer), fits);
    if (depth + EPSILON >= leastBenchDepth(fewer)) {
      fixes.push(`write TIERS=${fewer} with DEPTH=${mm(depth)}`);
      break;
    }
  }
  fixes.push("stand it on a wall with more floor in front");
  const need = item.padding + item.depth + clear;
  const fix = fixes.join(", or ");
  return `Its ${tiers} tiers take ${mm(item.depth)} (${tierDepths(item)}), and in front of the lowest bathers sit with their feet down and step up: with ${mm(clear)} there they reach ${mm(need)} from ${item.wall}, and ${item.room} has ${mm(need - short)}. ${fix[0]!.toUpperCase()}${fix.slice(1)}.`;
}

function checkFurnitureSizes(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const names = namesIn(plan, index);
  for (const item of plan.furniture) {
    if (item.type === "BENCH" && item.tiers && item.tiers > 1) {
      const least = leastBenchDepth(item.tiers);
      if (item.depth + EPSILON < least) {
        warn(plan, "BENCH_TOO_SHALLOW", `${capitalize(names.piece(item))} is too shallow at ${mm(item.depth)} for its ${item.tiers} tiers: the upper bench takes at least ${mm(SAUNA_BENCH.upperMin)} to sit on, and the ${lowerTierNames(item.tiers)} at least ${mm(SAUNA_BENCH.lowerMin)}${item.tiers > 2 ? " each" : ""}. Make DEPTH at least ${mm(least)} (${mm(defaultDepth("BENCH", item.tiers))} is usual), or write TIERS=${item.tiers - 1}${item.tiers - 1 === 1 ? " for a single bench" : ""}.`, item.location);
      }
    }
    const rail = index.typeOf(item.room) === "STORAGE";
    if (item.type === "WARDROBE" && item.depth + EPSILON < (rail ? WARDROBE_RAIL_DEPTH : WARDROBE_MIN_DEPTH)) {
      warn(plan, "WARDROBE_TOO_SHALLOW", rail
        ? `${capitalize(names.piece(item))} is only ${mm(item.depth)} deep. An open rail or shelves in a walk-in wardrobe need a DEPTH of at least ${mm(WARDROBE_RAIL_DEPTH)}; ${mm(WARDROBE_MIN_DEPTH)} takes a hanger across.`
        : `${capitalize(names.piece(item))} is only ${mm(item.depth)} deep. Clothes on hangers need a DEPTH of at least ${mm(WARDROBE_MIN_DEPTH)}; 700mm is usual.`, item.location);
    }
    if (item.boxed && item.depth + EPSILON < BIDET.frame.depth + BIDET.hungMin) {
      warn(plan, "BIDET_TOO_SHALLOW", `${capitalize(names.piece(item))} is too shallow at ${mm(item.depth)}: with BOXED=TRUE its DEPTH counts the box behind it, ${mm(BIDET.frame.depth)}, as well as the bidet, at least ${mm(BIDET.hungMin)}. Make DEPTH at least ${mm(BIDET.frame.depth + BIDET.hungMin)}, leave it out for the usual ${mm(BIDET.frame.depth + BIDET.hungDepth)}, or remove BOXED=TRUE.`, item.location);
    }
    if (item.type === "ISLAND" && item.stools) {
      const { side, count } = item.stools;
      const fits = Math.floor((item.width + EPSILON) / ISLAND_STOOL_SPACING);
      if (count > fits) {
        const fix = fits > 0 ? `write SEATS=${fits}, or make WIDTH at least ${mm(count * ISLAND_STOOL_SPACING)}` : `make WIDTH at least ${mm(count * ISLAND_STOOL_SPACING)}`;
        warn(plan, "ISLAND_TOO_MANY_STOOLS", `${capitalize(names.piece(item))} is too short for ${count} stools: each needs ${mm(ISLAND_STOOL_SPACING)} of counter, so it seats ${fits}. ${capitalize(fix)}.`, item.location);
      }
      const least = ISLAND_OVERHANG + ISLAND_MIN_BASE;
      if (item.depth + EPSILON < least) {
        warn(plan, "ISLAND_TOO_SHALLOW", `${capitalize(names.piece(item))} is only ${mm(item.depth)} deep, too shallow for stools at its ${side.toLowerCase()}: the worktop overhangs ${mm(ISLAND_OVERHANG)} there for knees, over a base at least ${mm(ISLAND_MIN_BASE)} deep. Make DEPTH at least ${mm(least)}; 900mm is usual.`, item.location);
      }
    }
  }
}

/** A point `along` mm along an opening's wall from its start and `depth` mm from the wall's line into the named room. */
function openingPoint(opening: ResolvedOpening): (along: number, depth: number) => Point {
  const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
  const along = { x: (opening.end.x - opening.start.x) / span, y: (opening.end.y - opening.start.y) / span };
  const inward = openingInward(opening);
  return (a, d) => ({ x: opening.start.x + along.x * a + inward.x * d, y: opening.start.y + along.y * a + inward.y * d });
}

/** A stretch of the strip a sliding leaf runs in: along the wall's face, or for a pocket the wall itself. */
function leafPath(opening: ResolvedOpening, [low, high]: [number, number]): Point[] {
  const at = openingPoint(opening);
  const { inside, outside } = opening.faces;
  const [near, far] = opening.slide?.type === "POCKET" ? [-outside, inside]
    : opening.slide?.face === "OUTWARD" ? [-outside - SLIDING_DOOR_REACH, -outside] : [inside, inside + SLIDING_DOOR_REACH];
  return counterClockwise([at(low, near), at(high, near), at(high, far), at(low, far)]);
}

/**
 * SLIDING and POCKET doors: each leaf has free wall beside the opening as long as it is wide, two leaves never share
 * it, and a pocket is cut into an inner wall thick enough to hold it.
 */
/** Where a sliding leaf goes as its door opens, as SLIDE says it: "past the end of". */
function toward(_opening: ResolvedOpening, end: FurnitureEnd): string {
  return `past the ${end === "END" ? "end" : "start"} of`;
}

function checkSlidingDoors(plan: ResolvedPlan, openings: ResolvedOpening[], hostsOf: (opening: ResolvedOpening) => ResolvedWall[], describe: (opening: ResolvedOpening) => string): void {
  const stopText = (room: SlideRoom): string => room.stop === "END" ? "the wall ends" : room.stop === "WALL" ? "another wall stands in the way" : `${describe(room.stop)} is in the way`;
  const doors = openings.filter((opening) => opening.slide);
  for (const opening of doors) {
    const slide = opening.slide!;
    const pocket = slide.type === "POCKET";
    const leaves = slidingLeaves(opening);
    const need = opening.width / leaves.length;
    const rooms = { START: slideRoom(plan, opening, slide, "START"), END: slideRoom(plan, opening, slide, "END") };
    const short = leaves.filter((leaf) => rooms[leaf.to].free < need - 1);
    const placed = (offset: number): string => opening.between ? `WALL=${formatString(opening.wall)} OFFSET=${mm(offset)} in place of BETWEEN` : `OFFSET=${mm(offset)}`;
    if (short.length > 0) {
      const { to } = short[0]!;
      const other = to === "START" ? "END" : "START";
      const room = rooms[to];
      const missing = need - room.free;
      const spare = rooms[other].free - (leaves.length === 2 ? need : 0);
      const widest = Math.floor((opening.width + rooms.START.free + rooms.END.free) / 2);
      const fixes: string[] = [];
      // Set into a window, there is glass beside it and no wall for a pocket.
      const beside = pocket && opening.inWindow !== undefined;
      if (beside) fixes.push("write TYPE=SLIDING, whose leaf runs along the glass");
      else if (leaves.length === 1 && rooms[other].free >= need - 1) fixes.push(`write SLIDE=${other}, where ${mm(rooms[other].free)} is free`);
      else if (leaves.length === 1 && Math.min(rooms.START.free, rooms.END.free) >= need / 2 - 1) fixes.push("write LEAVES=2 for a pair, which needs half as much on each side");
      if (!beside && spare >= missing - 1) fixes.push(`move the door to ${placed(opening.offset + (to === "START" ? Math.ceil(missing) : -Math.ceil(missing)))}`);
      else if (fixes.length === 0) fixes.push(`make WIDTH at most ${mm(widest)} and move the door so as much wall is free ${leaves.length === 2 ? "in all beside it, half on each side" : "beside it"}`, "write TYPE=HINGED");
      warn(plan, "SLIDING_DOOR_NO_WALL", `${capitalize(describe(opening))} has no room to slide open: its leaf takes ${mm(need)} of wall ${toward(opening, to)} it, and only ${mm(room.free)} is free there before ${stopText(room)}. ${capitalize(fixes.join(", or "))}.`, opening.location, { ...openingPlace(opening), areas: [leafPath(opening, to === "START" ? [-need, -room.free] : [opening.width + room.free, opening.width + need])] });
    }
    for (const other of doors) {
      if (other === opening || doors.indexOf(other) > doors.indexOf(opening)) continue;
      const { shared: clash, area: meeting } = leavesMeet(opening, other);
      if (clash > 1) warn(plan, "SLIDING_DOOR_NO_WALL", `${capitalize(describe(opening))} and ${describe(other)} slide into each other: they open over the same ${mm(clash)} of wall. Slide one the other way with SLIDE, move them apart, or hang one on the other side of the wall with OPENING.`, opening.location, { ...openingPlace(opening, other), areas: meeting ? [meeting] : [] });
    }
    if (!pocket || opening.inWindow !== undefined) continue;
    const hosts = hostsOf(opening);
    const pockets = { ...openingPlace(opening), areas: leaves.map((leaf) => leafPath(opening, leaf.open)) };
    if (opening.wallThickness < POCKET_MIN_WALL - 1) {
      const inner = hosts.every((wall) => wall.type === "INNER" && !wall.bearing);
      warn(plan, "POCKET_WALL_TOO_THIN", `The wall is too thin for ${describe(opening)} to slide into: it is ${mm(opening.wallThickness)} thick, and a pocket needs at least ${mm(POCKET_MIN_WALL)}. Write ${inner ? `DEFAULT INNER_THICKNESS=${mm(POCKET_MIN_WALL)} or more, or ` : ""}TYPE=SLIDING.`, opening.location, pockets);
    }
    const loaded = hosts.find((wall) => wall.type === "OUTER" || wall.bearing);
    if (loaded) {
      warn(plan, "POCKET_IN_BEARING_WALL", `${capitalize(describe(opening))} weakens ${loaded.type === "OUTER" ? "an outer" : "a bearing"} wall, which carries load: with the pocket the wall has to span ${mm(opening.width * 2)}, twice the door. Write TYPE=SLIDING, which leaves the wall whole beside the opening, or put the pocket in an inner wall.`, opening.location, pockets);
    }
  }
}

/**
 * POCKET_WALL_FIXTURE: nothing is piped or screwed into the wall where a pocket's leaf slides, on either side of it.
 * Pipes are at the middle of their fixture; a wall cabinet, hood or row of hooks is screwed up along its whole width.
 * `at` gives the point a mm along the opening's wall from its start and d mm into the named room.
 */
function checkPocketWall(plan: ResolvedPlan, opening: ResolvedOpening, leaf: SlidingLeaf, at: (a: number, d: number) => Point, describeFurniture: (item: ResolvedFurniture) => string, describeOpening: Names["opening"]): void {
  const [low, high] = leaf.open;
  if (opening.side === "DIAGONAL") return;
  const horizontal = isHorizontal(opening.side);
  const strip = [at(low, -opening.faces.outside - POCKET_WALL_REACH), at(high, -opening.faces.outside - POCKET_WALL_REACH), at(high, opening.faces.inside + POCKET_WALL_REACH), at(low, opening.faces.inside + POCKET_WALL_REACH)];
  const ends = strip.map((point) => (horizontal ? point.x : point.y));
  const faces = strip.map((point) => (horizontal ? point.y : point.x));
  const [from, to] = [Math.min(...ends), Math.max(...ends)];
  for (const item of plan.furniture) {
    const piped = PIPED_FURNITURE.includes(item.type);
    if (!piped && !SCREWED_FURNITURE.includes(item.type)) continue;
    // Only what has its back to this wall: a shower whose side touches it has its pipes in its own wall.
    if ((item.storey ?? "") !== (opening.storey ?? "") || isHorizontal(item.side) !== horizontal) continue;
    const back = localRectangle(item, 0, 0, item.width, 0)[0]!;
    const offWall = horizontal ? back.y : back.x;
    if (offWall < Math.min(...faces) - EPSILON || offWall > Math.max(...faces) + EPSILON) continue;
    const [start, end] = alongExtent(item);
    const middle = (start + end) / 2;
    if (piped ? middle <= from + 1 || middle >= to - 1 : Math.min(end, to) - Math.max(start, from) <= 1) continue;
    // OFFSET runs from the wall's low X or Y end on either face.
    const down = item.offset - (end - from);
    const moves = [...(down >= -EPSILON ? [`at most ${mm(Math.max(0, Math.floor(down)))}`] : []), `at least ${mm(Math.ceil(item.offset + to - start))}`];
    const other = opening.slide!.to === "START" ? "END" : "START";
    const turn = opening.slide!.to !== "BOTH" && slideRoom(plan, opening, opening.slide!, other).free + 1 >= high - low ? `, write SLIDE=${other} on the door` : "";
    const why = piped ? "has its pipes in the wall" : "is screwed to the wall";
    // A corner sink or basin keeps to its corner, and is piped to whichever of the corner's two walls it is written on.
    const corner = cornerUnitWall(item);
    const move = corner ? `To pipe it to the other wall of its corner, write it on ${item.room}_${corner.side} with CORNER=${corner.end}` : `Move it to an OFFSET of ${moves.join(" or ")}, put it on another wall`;
    warn(plan, "POCKET_WALL_FIXTURE", `${capitalize(describeFurniture(item))} ${why} that ${describeOpening(opening)} slides into, which is hollow for ${mm(high - low)} ${toward(opening, leaf.to)} the door. ${move}${turn}, or write TYPE=HINGED on the door.`, item.location, {
      ...piecePlace(item),
      areas: [intersection(leafPath(opening, leaf.open), horizontal ? rectangle(start, Math.min(...faces), end, Math.max(...faces)) : rectangle(Math.min(...faces), start, Math.max(...faces), end))]
    });
  }
}

/**
 * How much of a doorway's clear width a leaf standing open covers, and how far in front of the wall it stands, mm; and
 * that stretch of the doorway, out to the leaf.
 */
function leafBefore(swing: DoorSweep, doorway: ResolvedOpening): { covered: number; clear: number; away: number; area: Point[] } | undefined {
  const span = Math.hypot(doorway.end.x - doorway.start.x, doorway.end.y - doorway.start.y) || 1;
  const along = { x: (doorway.end.x - doorway.start.x) / span, y: (doorway.end.y - doorway.start.y) / span };
  const inward = openingInward(doorway);
  const frame = (point: Point): [number, number] => [(point.x - doorway.start.x) * along.x + (point.y - doorway.start.y) * along.y, (point.x - doorway.start.x) * inward.x + (point.y - doorway.start.y) * inward.y];
  // The sweep's last point is the leaf's free edge at 90 degrees.
  const [hinge, free] = [frame(swing.hinge), frame(swing.area[swing.area.length - 1]!)];
  // Edge-on, a leaf takes only its thickness.
  if (Math.abs(free[0] - hinge[0]) < Math.abs(free[1] - hinge[1])) return undefined;
  const [near, far] = [Math.min(hinge[1], free[1]), Math.max(hinge[1], free[1])];
  const away = near > 0 ? near - doorway.faces.inside : far < 0 ? -far - doorway.faces.outside : -1;
  if (away < 0 || away >= LEAF_BEFORE_DOORWAY) return undefined;
  const jamb = doorway.type === "DOOR" ? doorFrame(doorway.width) : 0;
  const [low, high] = [Math.max(Math.min(hinge[0], free[0]), jamb), Math.min(Math.max(hinge[0], free[0]), span - jamb)];
  const covered = high - low;
  const clear = span - 2 * jamb;
  if (covered <= clear / 2 + EPSILON) return undefined;
  const at = openingPoint(doorway);
  const [from, to] = near > 0 ? [-doorway.faces.outside, far] : [near, doorway.faces.inside];
  return { covered, clear, away, area: counterClockwise([at(low, from), at(high, from), at(high, to), at(low, to)]) };
}

/** How much wall two sliding doors' open leaves share, mm, and where: on the same face of one wall, or both in pockets in it. */
function leavesMeet(a: ResolvedOpening, b: ResolvedOpening): { shared: number; area?: Point[] } {
  const span = Math.hypot(a.end.x - a.start.x, a.end.y - a.start.y) || 1;
  const along = { x: (a.end.x - a.start.x) / span, y: (a.end.y - a.start.y) / span };
  const inward = openingInward(a);
  const at = (opening: ResolvedOpening, distance: number, d: number): Point => {
    const length = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
    const normal = openingInward(opening);
    const t = distance / length;
    return { x: opening.start.x + (opening.end.x - opening.start.x) * t + normal.x * d, y: opening.start.y + (opening.end.y - opening.start.y) * t + normal.y * d };
  };
  // Both in a's frame: along its wall and across it.
  const frame = (point: Point): [number, number] => [(point.x - a.start.x) * along.x + (point.y - a.start.y) * along.y, (point.x - a.start.x) * inward.x + (point.y - a.start.y) * inward.y];
  const runs = (opening: ResolvedOpening): number[][] => slidingLeaves(opening).map((leaf) => {
    const corners = [frame(at(opening, leaf.open[0], leaf.across[0])), frame(at(opening, leaf.open[1], leaf.across[1]))];
    return [Math.min(corners[0]![0], corners[1]![0]), Math.max(corners[0]![0], corners[1]![0]), Math.min(corners[0]![1], corners[1]![1]), Math.max(corners[0]![1], corners[1]![1])];
  });
  let most: { shared: number; area?: Point[] } = { shared: 0 };
  for (const p of runs(a)) {
    for (const q of runs(b)) {
      const across = Math.min(p[3]!, q[3]!) - Math.max(p[2]!, q[2]!);
      if (across <= 1) continue;
      const [low, high] = [Math.max(p[0]!, q[0]!), Math.min(p[1]!, q[1]!)];
      if (high - low > most.shared) most = { shared: high - low, area: leafPath(a, [low, high]) };
    }
  }
  return most;
}

/** An OVEN is a cooker with its hob on top, unless a COOKTOP in the same space is the hob. */
function hasHob(item: ResolvedFurniture): boolean {
  return item.type === "COOKTOP" || (item.type === "OVEN" && item.hob !== false);
}

/** How to end a CABINET that runs into a corner unit where that begins, on either of the corner's walls. */
function besideCornerUnit(corner: ResolvedFurniture, cabinet: ResolvedFurniture): string {
  const lead = corner.type === "SINK" ? " A corner sink is a base unit of its own, set into no worktop:" : " A corner cabinet is a unit of its own:";
  const [from, to] = alongExtent(cabinet);
  const own = isHorizontal(corner.side) === isHorizontal(cabinet.side);
  if (![corner.side, cornerUnitWall(corner)!.side].includes(cabinet.side)) return "";
  const at = corner.footprint.map((point) => isHorizontal(cabinet.side) ? point.x : point.y);
  const [low, high] = [Math.min(...at), Math.max(...at)];
  const [before, after] = [Math.max(0, low - from), Math.max(0, to - high)];
  const width = Math.max(before, after);
  const where = own ? "" : `, clear of the ${mm(corner.depth)} it takes on that wall`;
  if (width < 1) return `${lead} remove the cabinet it stands in.`;
  return `${lead} ${after > before ? `start the cabinet beside it with OFFSET=${mm(cabinet.offset + high - from)} WIDTH=${mm(after)}` : `stop the cabinet beside it with WIDTH=${mm(before)}`}${where}.`;
}

/** What to write where a piece stands in a corner unit: a unit beside it ends there, and it holds no SINK or COOKTOP. */
function cornerUnitHint(corner: ResolvedFurniture, other: ResolvedFurniture): string {
  if (other.type === "CABINET" && !other.rotate && !other.unitCorner) return besideCornerUnit(corner, other);
  if (corner.type !== "CABINET" || other.rotate) return "";
  if (other.type === "SINK" && other.unitCorner) return " A corner sink is a base unit of its own: remove the corner cabinet.";
  if (other.type === "SINK" && !other.corner) return ` A corner cabinet holds no sink: make the sink the corner unit, on ${corner.wall} with OFFSET=${mm(corner.offset)} WIDTH=${mm(corner.width)}${Math.abs(corner.depth - corner.width) > 1 ? ` DEPTH=${mm(corner.depth)}` : ""} CORNER=${corner.unitCorner}, and remove the cabinet.`;
  return "";
}

/** How to set a SINK or COOKTOP that stands half in a CABINET or ISLAND wholly into its worktop. */
function setInHint(a: ResolvedFurniture, b: ResolvedFurniture): string {
  if (a.unitCorner || b.unitCorner) return a.unitCorner ? cornerUnitHint(a, b) || (b.unitCorner ? cornerUnitHint(b, a) : "") : cornerUnitHint(b, a);
  const [item, unit] = WORKTOP_INSETS.includes(a.type) ? [a, b] : [b, a];
  if (!WORKTOP_INSETS.includes(item.type) || !WORKTOP_UNITS.includes(unit.type)) return "";
  const [it, its] = [pieceWord(item), pieceWord(unit)];
  // A corner basin hangs in its corner, set into nothing.
  if (item.corner) return "";
  const lead = ` To set the ${it} into the ${its}'s worktop, `;
  if (unit.rotate) return `${lead}stand the ${its} square to its wall: a turned one holds none, so remove its ROTATE.`;
  if (item.side !== unit.side) return `${lead}write it on the ${its}'s wall, ${unit.wall}, wholly inside it.`;
  if (item.width > unit.width + EPSILON) return `${lead}make the ${its} at least ${mm(item.width)} wide, or write the units beside each other as one ${unit.type}.`;
  const box = boxIn(unit, item);
  const cut = cutInto(unit, box);
  if (cut) return `${lead}keep it off the ${endAsDrawn(unit, cut.at)} end, ${mm(cut.size)} of which is cut away: OFFSET=${mm(item.offset + (cut.at === "START" ? cut.size - box.a0 : unit.width - cut.size - box.a1))} for the ${it}, or remove ${unit.cutEnds![cut.at]}.`;
  const fixes: string[] = [];
  const low = item.offset - box.a0;
  if (box.a0 < -1 || box.a1 > unit.width + 1) fixes.push(`OFFSET ${mm(Math.max(0, low))}-${mm(low + unit.width - item.width)}`);
  const depth = Math.min(item.depth, unit.depth);
  if (item.depth > unit.depth + EPSILON) fixes.push(`DEPTH=${mm(unit.depth)}`);
  const back = item.padding - box.d0;
  if (box.d0 < -1 || box.d1 > unit.depth + 1) fixes.push(unit.depth - depth < 1 ? `PADDING=${mm(back)}` : `PADDING ${mm(back)}-${mm(back + unit.depth - depth)}`);
  return `${lead}keep it wholly inside: ${fixes.join(", ")} for the ${it}.`;
}

/**
 * COOKTOPs: worktop on both sides to put a hot pan down on, and behind one on an island, and no window over it. The
 * worktop beside it runs on through the units that touch, round the corner of an L too, and stops at a sink, an oven,
 * another cooktop, a tall piece, a gap or the wall.
 */
function checkCooktops(plan: ResolvedPlan, openings: ResolvedOpening[], describe: (item: ResolvedFurniture) => string, describeOpening: Names["opening"]): void {
  const { narrow, wide } = COOKTOP_LANDING;
  for (const item of plan.furniture) {
    if (item.type !== "COOKTOP") continue;
    const unit = worktopUnit(item, plan.furniture);
    const horizontal = isHorizontal(item.side);
    const [from, to] = alongExtent(item);
    const across = item.footprint.map((point) => horizontal ? point.y : point.x);
    const middle = (Math.min(...across) + Math.max(...across)) / 2;
    // What lies on the line along the cooktop's middle, as stretches of it.
    const stretches = (pieces: ReadonlyArray<{ footprint: Point[] }>): Array<[number, number]> => pieces.flatMap((piece) => {
      const xs = piece.footprint.map((point) => horizontal ? point.x : point.y);
      const ys = piece.footprint.map((point) => horizontal ? point.y : point.x);
      return Math.min(...ys) < middle && Math.max(...ys) > middle ? [[Math.min(...xs), Math.max(...xs)] as [number, number]] : [];
    });
    const tops = stretches(plan.furniture.filter((other) => WORKTOP_RUN.includes(other.type) && !isAngled(other)));
    const stops = stretches([...plan.furniture.filter((other) => other !== item && (!WORKTOP_RUN.includes(other.type) || isAngled(other)) && !WALL_HUNG.includes(other.type)), ...(plan.partitions ?? [])]);
    const free = (edge: number, way: 1 | -1): number => {
      let at = edge;
      for (let next = at; ; at = next) {
        for (const [low, high] of tops) if (low <= at + 1 && high >= at - 1) next = way > 0 ? Math.max(next, high) : Math.min(next, low);
        if (Math.abs(next - at) < EPSILON) break;
      }
      for (const [low, high] of stops) {
        if (way > 0 && high > edge + 1 && low < at) at = Math.max(edge, low);
        if (way < 0 && low < edge - 1 && high > at) at = Math.min(edge, high);
      }
      return Math.abs(at - edge);
    };
    const [before, after] = [free(from, -1), free(to, 1)];
    const shown = capitalize(describe(item));
    const [first, second] = [endWord(item.side, "START"), endWord(item.side, "END")];
    if (Math.min(before, after) < narrow - 1 || Math.max(before, after) < wide - 1) {
      // The shortest move along its unit that leaves enough on both sides.
      const box = unit ? boxIn(unit, item) : undefined;
      const moves = [[narrow, wide], [wide, narrow]].flatMap(([low, high]) => {
        const [least, most] = [low! - before, after - high!];
        const move = least > 0 ? least : Math.min(most, 0);
        const inside = box && box.a0 + move >= -1 && box.a1 + move <= unit!.width + 1;
        return least <= most + 1 && inside ? [move] : [];
      }).sort((a, b) => Math.abs(a) - Math.abs(b));
      const fix = moves.length > 0
        ? `Move it to OFFSET=${mm(item.offset + moves[0]!)}.`
        : unit
          ? `Make the worktop round it at least ${mm(item.width + narrow + wide)} long, clear of sinks and tall units, or make the cooktop narrower.`
          : `Put a CABINET at least ${mm(narrow)} wide on one side of it and ${mm(wide)} on the other, or set it into one CABINET at least ${mm(item.width + narrow + wide)} wide.`;
      warn(plan, "COOKTOP_NO_LANDING", `${shown} has too little worktop beside it to put hot pans down: ${mm(before)} on its ${first} side and ${mm(after)} on its ${second} side. Leave at least ${mm(narrow)} on one side and ${mm(wide)} on the other, before a sink, a tall unit or a wall. ${fix}`, item.location);
    }
    if (unit?.type === "ISLAND") {
      const { facing } = item.setInto!;
      const box = boxIn(unit, item);
      const glass = facingBox(cooktopGlass(item.width, item.depth), item.depth, facing);
      const behind = facing === "FRONT" ? box.d0 + glass.d0 : unit.depth - box.d0 - glass.d1;
      const missing = COOKTOP_BEHIND - behind;
      if (missing > 1) {
        const room = facing === "FRONT" ? unit.depth - box.d1 : box.d0;
        const fix = room >= missing
          ? `Write PADDING=${mm(item.padding + (facing === "FRONT" ? missing : -missing))} to move it toward the cook`
          : `Make the island at least ${mm(unit.depth + missing - Math.max(0, room))} deep${room > 1 ? ", with the cooktop at its edge" : ""}`;
        warn(plan, "COOKTOP_NO_LANDING", `${shown} is too near the far edge of the island: ${mm(behind)} of worktop is behind its glass. Leave at least ${mm(COOKTOP_BEHIND)} there, so nobody across the island reaches a hot pan or its steam. ${fix}.`, item.location);
      }
    }
    for (const opening of openings) {
      // Fixed glass, a window with CLEARANCE=0, is not opened over the flames.
      if (opening.type !== "WINDOW" || opening.side !== item.side || opening.clearance.length === 0) continue;
      const ends = horizontal ? [opening.start.x, opening.end.x] : [opening.start.y, opening.end.y];
      const [low, high] = [Math.min(...ends), Math.max(...ends)];
      const line = horizontal ? opening.start.y : opening.start.x;
      const gap = Math.min(...across.map((value) => Math.abs(value - line))) - opening.faces.inside;
      const shared = Math.min(to, high) - Math.max(from, low);
      if (gap > WINDOW_FRONT || shared <= 1) continue;
      const box = unit ? boxIn(unit, item) : undefined;
      const moves = [item.offset - (to - low), item.offset + (high - from)]
        .filter((offset) => offset >= -EPSILON && (!box || (box.a0 + offset - item.offset >= -1 && box.a1 + offset - item.offset <= unit!.width + 1)));
      const fix = moves.length > 0 ? `Move it clear of the window, ${moves.map((offset) => `OFFSET=${mm(Math.max(0, offset))}`).join(" or ")}, or move the window` : "Move it to another stretch of wall, or move the window";
      warn(plan, "COOKTOP_UNDER_WINDOW", `${shown} is under ${describeOpening(opening, item)}. Opening it means reaching over hot pans, a draught puts a flame out and curtains catch fire. ${fix}; for fixed glass, write CLEARANCE=0 on the window.`, item.location, { ...piecePlace(item), outlines: [...pieceOutline(item), openingOutline(opening)] });
    }
  }
}

/**
 * How to set a door that overlaps a window into it, or to stand it beside it. Both are measured along the wall toward
 * its high X or Y end, the way every OFFSET runs; along a diagonal, whose two sides may run apart, without numbers.
 */
function intoWindow(plan: ResolvedPlan, window: ResolvedOpening, door: ResolvedOpening): string {
  if (door.type !== "DOOR") return "Only a DOOR is set into a window: move one of them.";
  if (door.overhead) return "A garage door is not set into a window: move one of them.";
  if (window.leaves) return "To set the door into the window, take OPENING off the window, which is then fixed glass.";
  const span = spanAlong(window, door)!;
  const before = Math.max(0, -span[0]);
  const after = Math.max(0, span[1] - window.width);
  const end = (at: FurnitureEnd): string => window.side === "DIAGONAL" ? at : endWord(window.side, at);
  const out = `It sticks ${[...(before > 1 ? [`${mm(before)} out of the window's ${end("START")} end`] : []), ...(after > 1 ? [`${mm(after)} out of ${before > 1 ? "its" : "the window's"} ${end("END")} end`] : [])].join(" and ")}`;
  if (window.side === "DIAGONAL") return `${out}: a door is set into a window only when it stands wholly inside it.`;
  const placed = (offset: number): string => door.between ? `WALL=${formatString(door.wall)} OFFSET=${mm(offset)} in place of BETWEEN` : `OFFSET=${mm(offset)}`;
  const wider = `WIDTH=${mm(window.width + before + after)}${before > 1 ? ` and OFFSET=${mm(window.offset - before)}` : ""} on the window`;
  const fits = door.width <= window.width + 1;
  const length = allSpaces(plan).find((space) => space.name === door.room)?.wallLengths?.[door.side];
  const beside = before > after ? door.offset - (span[1]) : door.offset + (window.width - span[0]);
  const fixes = [
    ...(fits ? [`write ${placed(door.offset + (before > 1 ? before : -after))}`] : []),
    ...(window.offset - before >= -EPSILON ? [fits ? wider : `write ${wider}`] : []),
    ...(fits ? [] : [`make the door at most WIDTH=${mm(window.width)}`])
  ];
  const clear = beside >= -EPSILON && (length === undefined || beside + door.width <= length + 1) ? `; to stand it beside the window, ${placed(Math.max(0, beside))}` : "";
  return `${out}. To set it into the window, ${fixes.join(", or ")}${clear}.`;
}

interface HungDoors {
  /** The floor each leaf sweeps. */
  swings: DoorSweep[];
  /** The doorways a leaf standing open is in front of. */
  doorwaysBehind: (swing: DoorSweep) => Array<{ doorway: ResolvedOpening; covered: number; clear: number; away: number; area: Point[] }>;
  /** A leaf whose handle comes by a corner, hung from the corner's side instead, when it swings clear there. */
  rehung: (swing: DoorSweep) => { hinge: DoorHinge; handleGap: number; hingeGap: number; leaf: DoorSweep } | undefined;
}

/** The leaves of a plan's doors as they hang now, and how else each could: `hangDoors` hangs them by it, then the checks read it. */
function hungDoors(plan: ResolvedPlan): HungDoors {
  const openings = physicalOpenings(plan);
  const hostsOf = hostWallsOf(plan);
  const connectionFor = (opening: ResolvedOpening): ResolvedConnection | undefined =>
    plan.connections.find((connection) => connection.location.line === opening.location.line && connection.location.column === opening.location.column);
  const swings: DoorSweep[] = [];
  for (const opening of openings) {
    if (!swingsOpen(opening)) continue;
    // A door over a drop is no connection: an outward one swings into the outside.
    const hosts = hostsOf(opening);
    const connection = connectionFor(opening);
    const into = connection?.swingsInto ?? (opening.swing === "OUTWARD" ? OUTSIDE : opening.component);
    swings.push(...sweepsFor(plan, opening, hosts, into));
  }
  const standing = plan.furniture.filter((item) => !item.setInto);
  const partitions = (plan.partitions ?? []).map(({ footprint }) => footprint);
  const solidWalls = plan.walls.filter((wall) => wall.thickness > 0).map(wallPoints);
  // A partition is a wall to a leaf that swings beside it.
  const besideWalls = [...solidWalls, ...partitions];
  const solids = [
    ...solidWalls,
    ...plan.terraces.flatMap((root) => root.roof?.posts ?? root.carport?.posts ?? []),
    ...(plan.columns ?? []).map(({ outline }) => outline),
    ...(plan.shafts ?? []).map(({ footprint }) => footprint),
    ...partitions
  ];
  const spaces = allSpaces(plan);
  const compoundOf = (name: string): string => spaces.find((space) => space.name === name)?.compound ?? name;
  const doorwaysBehind = (swing: DoorSweep): Array<{ doorway: ResolvedOpening; covered: number; clear: number; away: number; area: Point[] }> => openings.flatMap((doorway) => {
    if (doorway === swing.opening || doorway.type === "WINDOW" || (doorway.storey ?? "") !== (swing.opening.storey ?? "")) return [];
    if (!connectionFor(doorway)?.rooms.some((name) => compoundOf(name) === compoundOf(swing.swingsInto))) return [];
    if (swings.some((other) => other.opening === doorway && overlapArea(other.area, swing.area) > OVERLAP_TOLERANCE)) return [];
    const before = leafBefore(swing, doorway);
    return before ? [{ doorway, ...before }] : [];
  });
  /** How far along its wall from `from` (in `along`) the nearest wall stands, in front of the leaf's floor. */
  const besideGap = (swing: DoorSweep, from: Point, along: Point, open: Point): number => {
    const reach = 3000;
    const corner = (a: number, b: number): Point => ({ x: from.x + along.x * a + open.x * b, y: from.y + along.y * a + open.y * b });
    const strip = counterClockwise([corner(0, 30), corner(reach, 30), corner(reach, swing.radius), corner(0, swing.radius)]);
    let gap = Infinity;
    for (const solid of besideWalls) {
      const overlap = intersection(strip, solid);
      if (overlap.length < 3 || Math.abs(signedArea(overlap)) <= 100) continue;
      gap = Math.min(gap, ...overlap.map((point) => (point.x - from.x) * along.x + (point.y - from.y) * along.y));
    }
    return Math.max(0, gap);
  };
  const rehung = (swing: DoorSweep): { hinge: DoorHinge; handleGap: number; hingeGap: number; leaf: DoorSweep } | undefined => {
    const { opening } = swing;
    if (opening.type !== "DOOR" || opening.leaves === 2 || !opening.hinge) return undefined;
    const unit = (point: Point): Point => ({ x: (point.x - swing.hinge.x) / swing.radius, y: (point.y - swing.hinge.y) / swing.radius });
    const closed = unit(swing.area[1]!);
    const open = unit(swing.area[swing.area.length - 1]!);
    const handle = { x: swing.hinge.x + closed.x * swing.radius, y: swing.hinge.y + closed.y * swing.radius };
    const handleGap = besideGap(swing, handle, closed, open);
    const hingeGap = besideGap(swing, swing.hinge, { x: -closed.x, y: -closed.y }, open);
    if (!(handleGap < DOOR_CORNER_GAP) || hingeGap <= handleGap) return undefined;
    const hinge = opening.hinge === "LEFT" ? "RIGHT" : "LEFT";
    const [leaf] = sweepsFor(plan, { ...opening, hinge }, hostsOf(opening), swing.swingsInto);
    if (!leaf || doorwaysBehind(leaf).length > 0
      || swings.some((sweep) => sweep.opening !== opening && overlapArea(sweep.area, leaf.area) > OVERLAP_TOLERANCE)
      || standing.some((item) => bodyParts(item).reduce((sum, part) => sum + overlapArea(leaf.area, part), 0) > OVERLAP_TOLERANCE)
      || solids.some((solid) => overlapArea(solid, leaf.area) > OVERLAP_TOLERANCE)) return undefined;
    return { hinge, handleGap, hingeGap, leaf };
  };
  return { swings, doorwaysBehind, rehung };
}

/**
 * A door beside a corner hangs from the corner's side: open, its leaf folds back flat against the wall there. Hung from
 * the other side it sticks out into the room, with a pocket behind it nobody can use. A single leaf is hung the other
 * way when its handle comes within DOOR_CORNER_GAP of a wall, nearer than its hinges do, and on the other jamb it
 * swings clear of every other leaf, doorway, piece, post and wall. Done before the checks, which then all see each door
 * as it is drawn.
 */
function hangDoors(plan: ResolvedPlan): void {
  const { swings, rehung } = hungDoors(plan);
  for (const [at, swing] of swings.entries()) {
    if (swing.opening.hingeWritten) continue;
    const rehang = rehung(swing);
    if (!rehang) continue;
    swing.opening.hinge = rehang.hinge;
    // The same door, seen from the room on its other side, has its hinges on the other hand.
    const place = placeOf(swing.opening);
    for (const side of plan.openings) {
      if (side !== swing.opening && side.inferred && placeOf(side) === place) side.hinge = rehang.hinge === "LEFT" ? "RIGHT" : "LEFT";
    }
    swings[at] = rehang.leaf;
  }
}

/** The land a plot's furniture stands on, for checkLand. */
export interface Land {
  /** The buildings' walls round their ground storeys, each a convex outline. */
  walls: Point[][];
  /** The pieces that stand AT a point. */
  at: ReadonlyMap<ResolvedFurniture, Point>;
  /** Whether a piece could stand `by` further along what it stands along and `out` further from it, on these outlines. */
  stands: (item: ResolvedFurniture, by: number, out: number, body: Point[][]) => boolean;
}

/**
 * The clear floor round the plants and furniture of a plot, checked as on a terrace: nothing else that stands on the land
 * may be in it, nor a building's wall. A barbecue keeps further from a building than its clearance, which checkPlot says.
 */
export function checkLand(plan: ResolvedPlan, furniture: readonly ResolvedFurniture[], land: Land): void {
  // On the open land everything is in one place, whatever it stands along. One AT a point moves along x and y.
  const at = new Map<ResolvedFurniture, Point>();
  const pieces = furniture.map((item): ResolvedFurniture => {
    const point = land.at.get(item);
    const piece = { ...item, room: "", ...(point ? { offset: point.x, padding: point.y } : {}) };
    if (point) at.set(piece, point);
    return piece;
  });
  const source = new Map(pieces.map((piece, index) => [piece, furniture[index]!]));
  const open: ResolvedPlan = { ...plan, plot: undefined, sockets: undefined, plans: undefined, paths: undefined, rooms: [], terraces: [], stairs: [], voids: [], walls: [], openings: [], connections: [], furniture: pieces, diagnostics: [] };
  checkCollisions(open, [], { ...land, at, stands: (item, by, out, body) => land.stands(source.get(item) ?? item, by, out, body) });
  const barbecues = new Set(furniture.filter(({ type }) => type === "BARBECUE").map(({ location }) => location));
  plan.diagnostics.push(...open.diagnostics.filter(({ code, location }) => code === "CLEARANCE_BLOCKED" || (code === "CLEARANCE_INTO_WALL" && !(location && barbecues.has(location)))));
}

function checkCollisions(plan: ResolvedPlan, hallDoors: readonly HallDoor[], land?: Land): void {
  const index = indexSpaces(plan);
  const gridLocation = plan.grid?.location;
  const openings = physicalOpenings(plan);
  const hostsOf = hostWallsOf(plan);
  const connectionFor = (opening: ResolvedOpening): ResolvedConnection | undefined =>
    plan.connections.find((connection) => connection.location.line === opening.location.line && connection.location.column === opening.location.column);

  // --- collisions: furniture, door swings, openings ---
  const { swings, doorwaysBehind, rehung } = hungDoors(plan);
  // A sink or cooktop set into a worktop stands on its unit's floor, which the unit answers for.
  const standing = plan.furniture.filter((item) => !item.setInto);
  // The posts that carry a carport's roof, or a covered terrace's, stand on its floor, as solid as a wall.
  // So do columns, which also count in a clearance and stop a leaf.
  // And chimneys and vent channels, on their own storey and each one they rise through, and partitions.
  const partitions = plan.partitions ?? [];
  const storeyName = plan.storeys?.[0]?.name;
  const posts: Array<{ area: Point[]; describe: string; column?: ResolvedColumn; shaft?: ResolvedShaft; partition?: ResolvedPartition }> = [
    ...plan.terraces.flatMap((root) => (root.roof?.posts ?? root.carport?.posts ?? []).map((area) => ({ area, describe: describePost(index, root, area) }))),
    ...(plan.columns ?? []).map((column) => ({ area: column.outline, describe: describeColumn(column, plan.grid), column })),
    ...(plan.shafts ?? []).map((shaft) => ({ area: shaft.footprint, describe: describeShaft(shaft, storeyName), shaft })),
    ...partitions.map((partition) => ({ area: partition.footprint, describe: describePartition(partition), partition }))
  ];
  const solidWalls = land?.walls ?? plan.walls.filter((wall) => wall.thickness > 0).map(wallPoints);
  // A partition is a wall to what stands or swings beside it, and a high solid or glass one to a shower or a bath.
  const besideWalls = [...solidWalls, ...partitions.map(({ footprint }) => footprint)];
  const standingWalls = [...solidWalls, ...partitions.filter(standsAsWall).map(({ footprint }) => footprint)];
  const spaces = allSpaces(plan);
  const compoundOf = (name: string): string => spaces.find((space) => space.name === name)?.compound ?? name;
  const names = namesIn(plan, index);
  const describeFurniture = names.piece;
  const describeOpening = names.opening;
  const occupied = occupiedFloor;
  const overlapsOf = (a: Point[][], b: Point[][]): Point[][] => mergeAreas(a.flatMap((first) => b.map((second) => intersection(first, second))));
  const overlapOf = (a: Point[][], b: Point[][]): number => a.reduce((sum, first) => sum + b.reduce((inner, second) => inner + overlapArea(first, second), 0), 0);
  /** Whether a piece reaches into the way of a door's leaf: by a corner's worth of floor, or by any strip deep enough to be hit. */
  const bites = (body: Point[][], way: Point[], least: number): boolean => {
    const parts = body.map((part) => intersection(part, way)).filter((part) => part.length >= 3);
    return parts.reduce((sum, part) => sum + Math.abs(signedArea(part)), 0) > least || parts.some((part) => depthOf(part) > LEAF_BITE);
  };
  /** Two pieces that overlap, by how much along each axis: "130 x 290mm". */
  const extentOf = (areas: Point[][]): string => {
    const [xs, ys] = [areas.flat().map(({ x }) => x), areas.flat().map(({ y }) => y)];
    return `${Math.round(Math.max(...xs) - Math.min(...xs))} x ${mm(Math.max(...ys) - Math.min(...ys))}`;
  };
  /** What of a piece is in some floor: the piece, or only a chair, a stool, a nightstand or the foot bench of it. */
  const partIn = (item: ResolvedFurniture, floor: Point[][], beside?: ResolvedFurniture): string => {
    const name = describeFurniture(item, beside);
    if (overlapOf(bodyParts(item), floor) > OVERLAP_TOLERANCE / 10) return name;
    if (item.type === "TABLE" || item.type === "DESK") return `a chair at ${name}`;
    if (item.type === "ISLAND") return `a stool at ${name}`;
    if (item.footBench && overlapOf(attachedParts(item).slice(item.nightstands?.length ?? 0), floor) > OVERLAP_TOLERANCE / 10) return `the bench at the foot of ${name}`;
    return item.nightstands ? `a nightstand of ${name}` : name;
  };

  // Above the first storey, a door with no floor outside it has a guard across it: it opens inward. So it has anywhere in
  // an apartment above street level, but for the doors onto the corridor.
  const atCorridor = new Set(corridorDoors(plan).map((door) => door.location.line));
  const overDrop = (opening: ResolvedOpening): boolean => ((plan.storeys?.[0]?.elevation ?? 0) > 0 || (plan.apartment?.level ?? 0) > 0 && !atCorridor.has(opening.location.line))
    && (opening.drop === true || opening.type === "WINDOW" && !hostsOf(opening).some((wall) => wall.rooms.some((name) => name !== opening.component)));
  for (const opening of openings) {
    const slides = opening.slide?.face === "OUTWARD" && !opening.slide.inFrame;
    if (!overDrop(opening) || !(slides || swings.some((swing) => swing.opening === opening && swing.swingsInto === OUTSIDE))) continue;
    warn(plan, "DOOR_OVER_DROP", `${capitalize(describeOpening(opening))} ${slides ? "slides on the outside of its wall" : "opens outward"} over a drop: there is no floor outside it${plan.storeys ? ` on ${plan.storeys[0]!.name}` : ""}, so a guard rail stands across it, in the way of its ${opening.leaves === 2 ? "leaves" : "leaf"}. Write OPENING=INWARD, or put a TERRACE outside it.`, opening.location, { ...openingPlace(opening), areas: swings.filter((swing) => swing.opening === opening).map((swing) => counterClockwise(swing.area)) });
  }


  /** Points moved `by` along a piece's wall and `out` from it, however the piece is turned. */
  const mover = (item: ResolvedFurniture, by: number, out: number): ((area: Point[]) => Point[]) => {
    const [from] = localRectangle(item, 0, 0, 1, 1);
    const [to] = localRectangle(item, by, out, by + 1, out + 1);
    const back = item.rotate ? -item.rotate : 0;
    const shift = back ? turnVector({ x: to!.x - from!.x, y: to!.y - from!.y }, back) : undefined;
    return (area) => area.map((point) => shift ? { x: point.x + shift.x, y: point.y + shift.y } : { x: point.x + to!.x - from!.x, y: point.y + to!.y - from!.y });
  };
  /**
   * The part of a piece that stands right in front of a full-length mirror, off its wall or against it, or nothing. The
   * mirror comes down almost to the floor, so whatever stands there hides it.
   */
  const coversMirror = (mirror: ResolvedFurniture, hung: Point[][], item: ResolvedFurniture, body: Point[][]): Point[][] | undefined => {
    if (mirror.type !== "MIRROR" || !mirror.tall || item.type === "MIRROR") return undefined;
    const { inward } = wallAxes(mirror);
    const front = hung.map(([a, b]) => [a!, b!, { x: b!.x + inward.x * BEFORE_TALL_MIRROR, y: b!.y + inward.y * BEFORE_TALL_MIRROR }, { x: a!.x + inward.x * BEFORE_TALL_MIRROR, y: a!.y + inward.y * BEFORE_TALL_MIRROR }]);
    const areas = overlapsOf(front, body);
    return overlapOf(front, body) > OVERLAP_TOLERANCE ? areas : undefined;
  };
  /** The least overlap that counts: a piece at an angle meets another with a corner, which goes deep for its area. */
  const touching = (...items: Array<ResolvedFurniture | undefined>): number => items.some((item) => item && isAngled(item)) ? OVERLAP_TOLERANCE / 10 : OVERLAP_TOLERANCE;
  /**
   * Whether a piece could stand `by` further along its wall and `out` further from it: on its room's floor, on nothing
   * else, and with no post, wall or piece in its clearance that is not in it now. A suggested move is tried first.
   */
  const fits = (item: ResolvedFurniture, by: number, out: number): boolean => {
    // A corner unit, basin or desk keeps to its corner: what is in its way moves.
    if (item.offset + by < -1 || item.padding + out < -1 || cornerUnitWall(item)) return false;
    const moved = mover(item, by, out);
    if (land && !land.stands(item, by, out, [moved(item.footprint)])) return false;
    const root = index.root(item.room);
    // Before its turn a piece stands square to its wall, and its OFFSET and WIDTH must be on that wall.
    if (root && item.rotate) {
      const [start, end] = turnFootprint(moved(item.footprint), -item.rotate) as [Point, Point];
      const { inward } = wallAxes(item);
      const back = [start, end, { x: end.x + inward.x * 10, y: end.y + inward.y * 10 }, { x: start.x + inward.x * 10, y: start.y + inward.y * 10 }];
      if (![start, end].every((point) => index.members(root.name).some((member) => inside(point, member))) || solidWalls.some((wall) => overlapArea(back, wall) > 1)) return false;
    }
    if (root && !moved(item.footprint).every((point) => index.members(root.name).some((member) => inside(point, member)))) return false;
    const body = occupied(item).map(moved);
    const others = standing.filter((other) => other !== item && (other.storey ?? "") === (item.storey ?? "") && !underHooks(item, other) && !hangsOver(item, other));
    if (solidWalls.some((wall) => overlapOf(body, [wall]) > (item.rotate ? 1 : 100)) || posts.some((post) => overlapOf(body, [post.area]) > 100)) return false;
    if (others.some((other) => overlapOf(body, occupied(other)) > touching(item, other)) || swings.some((swing) => bites(body, swing.area, touching(item)))) return false;
    if (others.some((other) => coversMirror(other, occupied(other), item, body) || coversMirror(item, body, other, occupied(other)))) return false;
    return item.clearance.every(({ area }) => {
      const clear = moved(area);
      return posts.every((post) => overlapArea(clear, post.area) <= OVERLAP_TOLERANCE / 10)
        && solidWalls.every((wall) => overlapArea(clear, wall) <= Math.max(OVERLAP_TOLERANCE, overlapArea(area, wall)))
        && others.every((other) => overlapOf([clear], occupied(other)) <= Math.max(OVERLAP_TOLERANCE, overlapOf([area], occupied(other))));
    });
  };
  /** How a move `by` along its wall and `out` from it is written: its new OFFSET, or its PADDING, or on a plot its AT. */
  const placed = (item: ResolvedFurniture, by: number, out: number): string => land?.at.has(item)
    ? `AT=(${mm(item.offset + by)},${mm(item.padding + out)})`
    : by !== 0 ? `OFFSET=${mm(item.offset + by)}` : `PADDING=${mm(Math.max(0, item.padding + out))}`;
  /** Where points lie in a piece's own frame: `a` along its wall from where it stands, `d` into the room from its back. */
  const frameOf = (item: ResolvedFurniture): ((point: Point) => { a: number; d: number }) => {
    const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
    const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
    const inward = { x: (inwardEnd.x - origin.x) / item.depth, y: (inwardEnd.y - origin.y) / item.depth };
    return (point) => ({ a: (point.x - origin.x) * along.x + (point.y - origin.y) * along.y, d: (point.x - origin.x) * inward.x + (point.y - origin.y) * inward.y });
  };
  /**
   * The shortest moves that take a piece clear of `areas`: its floor, or with `clearances` the floor it needs, which
   * moves with it. Along its wall (a new OFFSET) or out from it or back toward it (a new PADDING), each tried with fits,
   * in steps of 10mm.
   */
  const movesOff = (item: ResolvedFurniture, areas: Point[][], clearances?: Point[][], partner?: ResolvedFurniture): string[] => {
    // A pool is dug and a tree or a bush grows: neither is moved to make room.
    if (areas.length === 0 || item.type === "POOL" || GARDEN_PLANTS.includes(item.type)) return [];
    // Along the wall it is placed from and out from it, which for a turned piece is not its own frame.
    const axes = wallAxes(item);
    const [origin] = item.footprint as [Point];
    const local = item.rotate
      ? (point: Point): { a: number; d: number } => ({ a: (point.x - origin.x) * axes.along.x + (point.y - origin.y) * axes.along.y, d: (point.x - origin.x) * axes.inward.x + (point.y - origin.y) * axes.inward.y })
      : frameOf(item);
    const moving = clearances ?? occupied(item);
    const span = (parts: Point[][]): { a0: number; a1: number; d0: number; d1: number } => {
      const points = parts.flat().map(local);
      return { a0: Math.min(...points.map(({ a }) => a)), a1: Math.max(...points.map(({ a }) => a)), d0: Math.min(...points.map(({ d }) => d)), d1: Math.max(...points.map(({ d }) => d)) };
    };
    const fixed = span(areas);
    const own = span(moving);
    // To a round 10mm in the direction of the move: the new OFFSET or PADDING, not the move, is what is written.
    const step = (from: number, by: number): number => (by > 0 ? Math.ceil((from + by) / 10) : Math.floor((from + by) / 10)) * 10 - from;
    const candidates: Array<[by: number, out: number]> = [
      [step(item.offset, fixed.a1 - own.a0), 0], [step(item.offset, fixed.a0 - own.a1), 0],
      [0, step(item.padding, fixed.d1 - own.d0)], [0, step(item.padding, fixed.d0 - own.d1)]
    ];
    // Nor may it move into the floor another piece, a door or a window needs, more than it stands in that now; and
    // out of a clash with a partner, it leaves the partner's own floor free too, or that is the next warning.
    const body = occupied(item);
    const partnerNeeds = partner ? partner.clearance.map(({ area }) => area) : [];
    const needs = [
      ...plan.furniture.filter((other) => other !== item && (other.storey ?? "") === (item.storey ?? "")).flatMap((other) => other.clearance.map(({ area }) => area)),
      ...openings.filter((opening) => (opening.storey ?? "") === (item.storey ?? "") && (opening.type !== "WINDOW" || blocksWindow(item))).flatMap((opening) => opening.clearance.map(({ area }) => area))
    ];
    const clear = ([by, out]: [number, number]): boolean => {
      const shift = (parts: Point[][]): Point[][] => parts.map(mover(item, by, out));
      const moved = shift(body);
      return overlapOf(shift(moving), areas) <= OVERLAP_TOLERANCE / 10
        && needs.every((area) => overlapOf(moved, [area]) <= Math.max(OVERLAP_TOLERANCE, partnerNeeds.includes(area) ? 0 : overlapOf(body, [area])));
    };
    // Those candidates clear the box round a piece. One at an angle, or beside one, may clear it sooner.
    if (item.rotate || partner?.rotate) {
      candidates.forEach(([by, out], at) => {
        const most = Math.min(Math.abs(by + out), MOVE_LIMIT);
        for (let tried = 10; tried < most; tried += 10) {
          const move: [number, number] = by !== 0 ? [step(item.offset, Math.sign(by) * tried), 0] : [0, step(item.padding, Math.sign(out) * tried)];
          if (!clear(move) || !fits(item, ...move)) continue;
          candidates[at] = move;
          break;
        }
      });
    }
    // A move of more than MOVE_LIMIT is a new plan for the room, not a fix.
    return candidates.filter(([by, out]) => (by !== 0 || out !== 0) && Math.abs(by) + Math.abs(out) <= MOVE_LIMIT && clear([by, out]) && fits(item, by, out))
      .sort((x, y) => Math.abs(x[0] + x[1]) - Math.abs(y[0] + y[1]))
      .map(([by, out]) => placed(item, by, out))
      .filter((move, at, all) => all.indexOf(move) === at);
  };
  /** The shortest moves that take a turned piece's clearances off every wall, along the wall it is placed from or out from it. */
  const movesIntoOpen = (item: ResolvedFurniture): string[] => {
    const found: Array<{ by: number; text: string }> = [];
    for (const [along, way] of [[true, 1], [true, -1], [false, 1], [false, -1]] as const) {
      const from = along ? item.offset : item.padding;
      for (let to = way > 0 ? Math.floor(from / 10) * 10 + 10 : Math.ceil(from / 10) * 10 - 10; to >= 0 && Math.abs(to - from) <= MOVE_LIMIT; to += way * 10) {
        const [by, out] = along ? [to - from, 0] : [0, to - from];
        const move = mover(item, by, out);
        if (item.clearance.some(({ area }) => solidWalls.some((wall) => overlapArea(move(area), wall) > OVERLAP_TOLERANCE)) || !fits(item, by, out)) continue;
        found.push({ by: Math.abs(to - from), text: placed(item, by, out) });
        break;
      }
    }
    return found.sort((a, b) => a.by - b.by).map(({ text }) => text);
  };
  /** "Move it: OFFSET=2600mm or PADDING=800mm." for the first two moves, or nothing. */
  const moveIt = (moves: readonly string[], who = "it"): string => moves.length === 0 ? "" : `Move ${who}: ${moves.slice(0, 2).join(" or ")}.`;
  // Moves for the piece a warning is about, or else for the other one: with both, each piece is named.
  const eitherOf = (item: ResolvedFurniture, moves: readonly string[], other: ResolvedFurniture | undefined, otherMoves: readonly string[]): string => {
    const own = other && otherMoves.length > 0 ? describeFurniture(item, other) : "it";
    const alternative = other && otherMoves.length > 0 ? moveIt(otherMoves.slice(0, 1), describeFurniture(other, item)) : "";
    return [moveIt(moves, own), alternative.replace(/^Move/, moves.length > 0 ? "Or move" : "Move")].filter(Boolean).join(" ");
  };
  /** How long the second top of an L-shaped desk may be to stop before what it runs into, where only that top does. */
  const shorterReturn = (desk: ResolvedFurniture, shared: Point[][], other: ResolvedFurniture): string => {
    if (desk.desktop?.reach === undefined) return "";
    const most = Math.floor(Math.min(...shared.flat().map(frameOf(desk)).map(({ d }) => d)) / 10 + EPSILON) * 10;
    return most < desk.depth + SHORT_RETURN ? "" : ` Or stop the second top of ${describeFurniture(desk, other)} before it: RETURN=${mm(most)}.`;
  };
  /**
   * The end of a wardrobe or a cabinet to cut off at an angle where that alone takes it out of the way: `clear` says so
   * with the piece as it would then stand. "Or cut its right end off at an angle, 350mm each way: ANGLED=END."
   */
  const cutEnd = (item: ResolvedFurniture, clear: () => boolean): string => {
    if ((item.type !== "WARDROBE" && item.type !== "CABINET") || item.unitCorner) return "";
    const { outline, cutEnds } = item;
    for (const end of ["START", "END"] as const) {
      const other = cutEnds?.[end === "START" ? "END" : "START"];
      if (cutEnds?.[end]) continue;
      const ends = { ...cutEnds, [end]: "ANGLED" as const };
      const { size } = cutEndsGeometry(item.width, item.depth, ends).cuts.find(({ at }) => at === end)!;
      item.outline = cutEndsOutline(item, ends);
      item.cutEnds = ends;
      const frees = !(item.insets ?? []).some((inset) => cutInto(item, inset)) && clear();
      if (outline) item.outline = outline; else delete item.outline;
      if (cutEnds) item.cutEnds = cutEnds; else delete item.cutEnds;
      if (frees) return ` Or cut its ${endAsDrawn(item, end)} end off at an angle, ${mm(size)} each way: ANGLED=${other === "ANGLED" ? "BOTH" : end}.`;
    }
    return "";
  };
  // A clash is said once: two pieces that overlap, or a piece in a door's way, are not told again that one stands in
  // the floor the other needs.
  const clashed = new Set<string>();
  const pairOf = (a: ResolvedFurniture, b: ResolvedFurniture): string => [plan.furniture.indexOf(a), plan.furniture.indexOf(b)].sort((x, y) => x - y).join(":");
  const inSwingOf = (item: ResolvedFurniture, opening: ResolvedOpening): string => `${plan.furniture.indexOf(item)}@${opening.location.line}:${opening.location.column}`;
  for (let first = 0; first < plan.furniture.length; first += 1) {
    for (let second = first + 1; second < plan.furniture.length; second += 1) {
      const a = plan.furniture[first]!;
      const b = plan.furniture[second]!;
      const [mirror, desk] = a.type === "MIRROR" ? [a, b] : [b, a];
      const hidden = (a.storey ?? "") === (b.storey ?? "") ? behindVanity(mirror, desk) : undefined;
      if (hidden) {
        warn(plan, "FURNITURE_OVERLAP", `${capitalize(describeFurniture(mirror))} hangs behind the mirror of ${describeFurniture(desk, mirror)}. A DESK TYPE=VANITY has its own mirror: remove the MIRROR, or take TYPE=VANITY off the DESK.`, mirror.location, { ...piecePlace(mirror, desk), areas: [hidden] });
        continue;
      }
      if (underHooks(a, b) || hangsOver(a, b)) continue;
      // A set-in piece overlaps only another one in the same worktop: anything else on its unit overlaps the unit.
      const unit = a.setInto || b.setInto ? worktopUnit(a.setInto ? a : b, plan.furniture) : undefined;
      if (unit && !(a.setInto && b.setInto && worktopUnit(b, plan.furniture) === unit)) continue;
      const area = overlapOf(occupied(a), occupied(b));
      const [glass, before] = a.type === "MIRROR" && a.tall ? [a, b] : [b, a];
      const covered = (a.storey ?? "") === (b.storey ?? "") ? coversMirror(glass, occupied(glass), before, occupied(before)) : undefined;
      if (covered) {
        clashed.add(pairOf(a, b));
        // Out from the wall it would still hide the mirror: along it, or the mirror moves.
        const along = (moves: string[]): string[] => moves.filter((move) => !move.startsWith("PADDING"));
        const front = [localRectangle(glass, 0, 0, glass.width, BEFORE_TALL_MIRROR)];
        const apart = eitherOf(before, along(movesOff(before, front, undefined, glass)), glass, along(movesOff(glass, occupied(before), undefined, before))) || "Move one of them.";
        warn(plan, "FURNITURE_OVERLAP", `${capitalize(partIn(before, covered))} ${WALL_HUNG.includes(before.type) ? "hangs" : "stands"} in front of ${describeFurniture(glass, before)} and hides it. ${apart}`, before.location, { ...piecePlace(before, glass), areas: covered });
        continue;
      }
      if (area > touching(a, b)) {
        const shared = overlapsOf(occupied(a), occupied(b));
        clashed.add(pairOf(a, b));
        const apart = setInHint(a, b).trim()
          || eitherOf(b, movesOff(b, occupied(a), undefined, a), a, movesOff(a, occupied(b), undefined, b))
          || "Move one of them.";
        const shorter = [a, b].map((item) => shorterReturn(item, shared, item === a ? b : a)).join("");
        warn(plan, "FURNITURE_OVERLAP", `${capitalize(partIn(b, shared))} overlaps ${describeFurniture(a, b)} by ${extentOf(shared)}. ${unit ? `Both are set into the worktop of ${describeFurniture(unit, b)}: move them apart.` : apart}${shorter}`, b.location, { ...piecePlace(b, a), areas: shared });
      }
    }
  }
  // A piece on a partition is told so once: not again that the partition stands in the floor it needs.
  const onPartition = new Set<string>();
  for (const item of standing) {
    for (const { partition, area: wall, describe } of posts) {
      if (!partition || (WALL_HUNG.includes(item.type) && (partition.height ?? Infinity) <= LOW_PARTITION)) continue;
      if (overlapOf(occupied(item), [wall]) <= OVERLAP_TOLERANCE / 10) continue;
      onPartition.add(`${plan.furniture.indexOf(item)}@${partition.location.line}`);
      const fix = moveIt(movesOff(item, [wall])) || "Move one of them: a piece may stand against a partition, not in it.";
      warn(plan, "FURNITURE_OVERLAP", `${capitalize(describeFurniture(item))} stands in ${describe}, ${extentOf(overlapsOf(occupied(item), [wall]))} of it. ${fix}`, item.location, { ...piecePlace(item), areas: overlapsOf(occupied(item), [wall]) });
    }
    for (const post of posts) {
      if (post.partition) continue;
      // A fireplace stands into the chimney breast its flue rises in.
      if (post.shaft?.type === "CHIMNEY" && item.type === "FIREPLACE") continue;
      const area = overlapOf(occupied(item), [post.area]);
      const thing = post.column ? "column" : post.shaft ? (post.shaft.type === "CHIMNEY" ? "chimney" : "vent channel") : "post";
      if (area > OVERLAP_TOLERANCE / 10) warn(plan, "FURNITURE_OVERLAP", `${capitalize(describeFurniture(item))} stands on ${post.describe}. ${moveTo(item, movesClear(item, post.area, item.footprint, (by) => fits(item, by, 0)), `Move it clear of the ${thing}.`)}`, item.location, { ...piecePlace(item), areas: overlapsOf(occupied(item), [post.area]) });
    }
  }
  const columnsInOpenings = new Set<string>();
  const shaftsInOpenings = new Set<string>();
  for (const column of plan.columns ?? []) {
    for (const opening of openings) {
      const inward = openingInward(opening);
      const at = (point: Point, d: number): Point => ({ x: point.x + inward.x * d, y: point.y + inward.y * d });
      const gap = [at(opening.start, -opening.faces.outside), at(opening.end, -opening.faces.outside), at(opening.end, opening.faces.inside), at(opening.start, opening.faces.inside)];
      const shown = `${capitalize(describeColumn(column, plan.grid))} stands`;
      if (overlapArea(column.outline, gap) > OVERLAP_TOLERANCE / 10) {
        columnsInOpenings.add(`${column.x}:${column.y}@${opening.location.line}`);
        warn(plan, "COLUMN_IN_OPENING", `${shown} in ${describeOpening(opening)}. ${moveTo(opening, movesClear(opening, column.outline, gap), `Move the ${openingWord(opening)}.`)} Or make it narrower.`, opening.location, { storey: opening.storey, areas: [intersection(column.outline, gap)], outlines: [column.outline, openingOutline(opening)] });
        continue;
      }
      // A door's landing covers its swing and is checked with the clearances, unless its CLEARANCE is written shallower
      // than the leaf is wide. Only the leaf is said then, with an OFFSET that clears the whole opening.
      const hit = (area: Point[]): boolean => overlapArea(column.outline, area) > OVERLAP_TOLERANCE / 10;
      const landing = opening.type !== "WINDOW" && (opening.clearance ?? []).some((clearance) => hit(clearance.area));
      if (!landing && swings.some((leaf) => leaf.opening === opening && hit(leaf.area))) {
        warn(plan, "COLUMN_IN_OPENING", `${shown} where ${describeOpening(opening)} swings open. ${moveTo(opening, movesClear(opening, column.outline, gap), "Move the door.")}`, opening.location, {
          storey: opening.storey,
          areas: mergeAreas(swings.filter((leaf) => leaf.opening === opening).map((leaf) => intersection(column.outline, leaf.area))),
          outlines: [column.outline]
        });
      }
    }
  }
  // A chimney or a vent channel is as solid as a column on every storey it rises through: no door, opening or window
  // in it, and no leaf swinging into it.
  for (const shaft of plan.shafts ?? []) {
    const shown = describeShaft(shaft, storeyName);
    for (const opening of openings) {
      const inward = openingInward(opening);
      const at = (point: Point, d: number): Point => ({ x: point.x + inward.x * d, y: point.y + inward.y * d });
      const gap = [at(opening.start, -opening.faces.outside), at(opening.end, -opening.faces.outside), at(opening.end, opening.faces.inside), at(opening.start, opening.faces.inside)];
      if (overlapArea(shaft.footprint, gap) > OVERLAP_TOLERANCE / 10) {
        shaftsInOpenings.add(`${shaft.location.line}@${opening.location.line}`);
        warn(plan, "SHAFT_IN_OPENING", `${capitalize(describeOpening(opening))}${shaft.storey !== opening.storey && opening.storey ? ` on ${opening.storey}` : ""} cuts ${shown}: the shaft runs ${extentOf([intersection(shaft.footprint, gap)])} into it. ${moveTo(opening, movesClear(opening, shaft.footprint, gap), `Move the ${openingWord(opening)} clear of it, or move the ${shaft.type === "CHIMNEY" ? "CHIMNEY" : "VENT"}.`)}`, opening.location, { storey: opening.storey, areas: [intersection(shaft.footprint, gap)], outlines: [shaft.footprint, openingOutline(opening)] });
        continue;
      }
      const hit = (area: Point[]): boolean => overlapArea(shaft.footprint, area) > OVERLAP_TOLERANCE / 10;
      const landing = opening.type !== "WINDOW" && (opening.clearance ?? []).some((clearance) => hit(clearance.area));
      if (!landing && swings.some((leaf) => leaf.opening === opening && hit(leaf.area))) {
        warn(plan, "SHAFT_IN_OPENING", `${capitalize(describeOpening(opening))} swings open into ${shown}. ${moveTo(opening, movesClear(opening, shaft.footprint, gap), "Move the door.")}`, opening.location, {
          storey: opening.storey,
          areas: mergeAreas(swings.filter((leaf) => leaf.opening === opening).map((leaf) => intersection(shaft.footprint, leaf.area))),
          outlines: [shaft.footprint]
        });
      }
    }
  }
  // A vanity desk's mirror rises above the sill, so the desk stands beside a window, where a plain desk may stand under
  // it.
  for (const desk of standing) {
    if (desk.deskType !== "VANITY") continue;
    const { a0, a1, d } = vanityMirror(desk.width);
    const mirror = localRectangle(desk, a0, 0, a1, d);
    for (const opening of openings) {
      if (opening.type !== "WINDOW" || opening.side === "DIAGONAL" || (!isAngled(desk) && isHorizontal(opening.side) !== isHorizontal(backSide(desk)!)) || (opening.storey ?? "") !== (desk.storey ?? "")) continue;
      const inward = openingInward(opening);
      const at = (point: Point, out: number): Point => ({ x: point.x + inward.x * out, y: point.y + inward.y * out });
      const [back, front] = [-opening.faces.outside - WINDOW_FRONT, opening.faces.inside + WINDOW_FRONT];
      const covered = intersection(mirror, [at(opening.start, back), at(opening.end, back), at(opening.end, front), at(opening.start, front)]);
      if (covered.length < 3 || Math.abs(signedArea(covered)) <= OVERLAP_TOLERANCE / 10) continue;
      const along = covered.map((point) => Math.abs(inward.y) > 0.5 ? point.x : point.y);
      const fix = moveTo(desk, movesClear(desk, openingOutline(opening), mirror, (by) => fits(desk, by, 0)), "Stand the desk beside the window or against another wall.");
      warn(plan, "HANGS_OVER_WINDOW", `The mirror of ${describeFurniture(desk)} stands in front of ${describeOpening(opening, desk)}, over ${mm(Math.max(...along) - Math.min(...along))} of its glass. ${fix}`, desk.location, { ...piecePlace(desk), areas: [covered], outlines: [...pieceOutline(desk), openingOutline(opening)] });
    }
  }
  // Wall cabinets, hoods and mirrors: never across a window on their wall, a mirror never across a doorway either,
  // and a hood over the whole hob of an OVEN or a COOKTOP.
  for (const item of plan.furniture) {
    if (!WALL_HUNG.includes(item.type)) continue;
    const mirror = item.type === "MIRROR";
    for (const opening of openings) {
      if ((opening.type !== "WINDOW" && !mirror) || opening.side === "DIAGONAL" || (opening.storey ?? "") !== (item.storey ?? "")) continue;
      // The window's span, from the face of its wall on either side out to WINDOW_FRONT; a doorway's, as far as a
      // mirror on the wall reaches.
      const window = opening.type === "WINDOW";
      const horizontal = isHorizontal(opening.side);
      const [low, high] = horizontal ? [Math.min(opening.start.x, opening.end.x), Math.max(opening.start.x, opening.end.x)] : [Math.min(opening.start.y, opening.end.y), Math.max(opening.start.y, opening.end.y)];
      const line = horizontal ? opening.start.y : opening.start.x;
      const reach = Math.max(opening.faces.inside, opening.faces.outside) + (window ? WINDOW_FRONT : MIRROR_REACH);
      const strip = horizontal ? rectangle(low, line - reach, high, line + reach) : rectangle(line - reach, low, line + reach, high);
      if (overlapArea(item.footprint, strip) <= OVERLAP_TOLERANCE / 10) continue;
      const hanging = { ...piecePlace(item), areas: [intersection(item.footprint, strip)], outlines: [...pieceOutline(item), openingOutline(opening)] };
      const [from, to] = alongExtent(item);
      const across = Math.min(to, high) - Math.max(from, low);
      const sameWall = across > EPSILON && item.side === opening.side;
      const length = sameWall ? ` for ${mm(across)}` : "";
      if (mirror) {
        // On the wall the opening is in, from either side of it: its OFFSET runs the same way as the opening's.
        const inLine = across > EPSILON && isHorizontal(item.side) === horizontal;
        // Along the wall, the nearest OFFSET past either side of the opening.
        const after = item.offset + (high - from);
        const before = item.offset - (to - low);
        const moves = [before, after].filter((offset) => offset >= -EPSILON).sort((a, b) => Math.abs(a - item.offset) - Math.abs(b - item.offset));
        const fix = inLine && moves.length > 0
          ? `move it along the wall clear of it, ${moves.map((offset) => `OFFSET=${mm(Math.max(0, offset))}`).join(" or ")}, or hang it on another wall`
          : "hang it on another wall, or move the opening";
        const blocked = window ? "It would cover the glass" : "A doorway stays open";
        warn(plan, window ? "HANGS_OVER_WINDOW" : "HANGS_OVER_DOOR", `${capitalize(describeFurniture(item))} hangs ${window ? "in front of" : "across"} ${describeOpening(opening, item)}${inLine ? `, over ${mm(across)} of it` : ""}. ${blocked}: ${fix}.`, item.location, hanging);
        continue;
      }
      warn(plan, "HANGS_OVER_WINDOW", `${capitalize(describeFurniture(item))} hangs in front of ${describeOpening(opening, item)}${length}, over its glass and in the way of opening it. Stop it at the window's edge, or move the window.`, item.location, hanging);
    }
    if (item.type !== "HOOD") continue;
    const [from, to] = alongExtent(item);
    const ovens = plan.furniture.filter((other) => hasHob(other) && (other.storey ?? "") === (item.storey ?? "") && other.side === item.side && overlapArea(other.footprint, item.footprint) > OVERLAP_TOLERANCE / 10);
    if (ovens.length === 0) {
      const nearby = plan.furniture.find((other) => hasHob(other) && (other.storey ?? "") === (item.storey ?? "") && other.room === item.room);
      const fix = nearby
        ? ` Hang it over the ${pieceWord(nearby)}: HOOD WALL=${nearby.wall} OFFSET=${mm(Math.max(0, nearby.offset - Math.max(0, item.width - nearby.width) / 2))} WIDTH=${mm(Math.max(item.width, nearby.width))}.`
        : " Put it on the wall of an OVEN, over its hob, or of a COOKTOP.";
      warn(plan, "HOOD_NOT_OVER_OVEN", `${capitalize(describeFurniture(item))} does not hang over an oven or a cooktop, so it cannot draw off their steam and fumes.${fix}`, item.location);
      continue;
    }
    for (const oven of ovens) {
      const [low, high] = alongExtent(oven);
      const covered = Math.min(to, high) - Math.max(from, low);
      if (covered >= high - low - 1) continue;
      const width = Math.max(item.width, oven.width);
      const offset = item.offset + (low - from) - (width - oven.width) / 2;
      warn(plan, "HOOD_NOT_OVER_OVEN", `${capitalize(describeFurniture(item))} covers only ${mm(Math.max(0, covered))} of the ${mm(high - low)} width of ${describeFurniture(oven, item)}. Make it at least as wide and centre it: OFFSET=${mm(Math.max(0, offset))} WIDTH=${mm(width)}.`, item.location, piecePlace(item, oven));
    }
  }
  checkCooktops(plan, openings, describeFurniture, describeOpening);
  for (const swing of swings) {
    for (const item of standing) {
      // A mirror, flat on the wall, is in the way only where the leaf comes down on it.
      if (item.type === "MIRROR" ? overlapOf(occupied(item), [swing.area]) > touching(item) : bites(occupied(item), swing.area, touching(item))) {
        const shared = overlapsOf(occupied(item), [swing.area]);
        clashed.add(inSwingOf(item, swing.opening));
        const angled = cutEnd(item, () => !swings.some((each) => bites(occupied(item), each.area, touching(item))));
        const keep = item.wall === swing.opening.wall && !item.rotate
          ? `Keep it out of OFFSET ${mm(swing.opening.offset)}-${mm(swing.opening.offset + swing.opening.width)} on that wall.`
          : `${swing.opening.leaves === 2 ? "Each leaf sweeps" : "The door sweeps"} ${mm(swing.radius)} into ${swing.swingsInto === OUTSIDE ? "the outside" : index.label(index.root(swing.swingsInto)?.name ?? swing.swingsInto)}. ${moveIt(movesOff(item, [swing.area])) || "Move one of them."}`;
        warn(plan, "FURNITURE_IN_DOOR_SWING", `${capitalize(partIn(item, shared))} is in the way of ${describeOpening(swing.opening, item)} as it opens. ${keep}${angled}`, item.location, { ...piecePlace(item), areas: shared });
      }
    }
  }
  // A SLIDING leaf runs along the wall's face: nothing stands or hangs in the strip it takes, on either side of it.
  checkSlidingDoors(plan, openings, hostsOf, describeOpening);
  for (const opening of openings) {
    if (!opening.slide) continue;
    const beside = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
    const along = { x: (opening.end.x - opening.start.x) / beside, y: (opening.end.y - opening.start.y) / beside };
    const inward = openingInward(opening);
    const at = (a: number, d: number): Point => ({ x: opening.start.x + along.x * a + inward.x * d, y: opening.start.y + along.y * a + inward.y * d });
    const face = opening.slide.face === "OUTWARD" ? -opening.faces.outside : opening.faces.inside;
    const reach = face + (face < 0 ? -SLIDING_DOOR_REACH : SLIDING_DOOR_REACH);
    for (const leaf of slidingLeaves(opening)) {
      const [low, high] = leaf.open;
      // A SLIDING leaf runs along the wall's face, a POCKET one inside the wall, where only a column can stand in it.
      const pocket = opening.slide.type === "POCKET";
      // In a tall window's frame it runs beside the glass, inside the wall too, where furniture cannot be in its way.
      const within = pocket || opening.slide.inFrame;
      const strip = within
        ? [at(low, -opening.faces.outside), at(high, -opening.faces.outside), at(high, opening.faces.inside), at(low, opening.faces.inside)]
        : [at(low, face), at(high, face), at(high, reach), at(low, reach)];
      for (const column of plan.columns ?? []) {
        if (overlapArea(column.outline, strip) <= OVERLAP_TOLERANCE / 10) continue;
        const other = opening.slide.to === "START" ? "END" : "START";
        const turn = opening.slide.to !== "BOTH" && slideRoom(plan, opening, opening.slide, other).free + 1 >= high - low ? `Write SLIDE=${other}. Or move` : "Move";
        warn(plan, "SLIDING_DOOR_BLOCKED", `${capitalize(describeColumn(column, plan.grid))} stands where ${describeOpening(opening)} slides open: its leaf runs ${mm(high - low)} along the wall ${toward(opening, leaf.to)} the door, ${within ? "inside the wall" : `within ${mm(SLIDING_DOOR_REACH)} of its face`}. ${moveTo(opening, movesClear(opening, column.outline, strip), "Move the door.").replace(/^Move/, turn)}`, opening.location, { storey: opening.storey, areas: [intersection(column.outline, strip)], outlines: [column.outline] });
      }
      for (const partition of within ? [] : partitions) {
        if (overlapArea(partition.footprint, strip) <= OVERLAP_TOLERANCE / 10) continue;
        warn(plan, "SLIDING_DOOR_BLOCKED", `${capitalize(describePartition(partition))} stands where ${describeOpening(opening)} slides open: its leaf runs ${mm(high - low)} along the wall ${toward(opening, leaf.to)} the door, within ${mm(SLIDING_DOOR_REACH)} of its face. Move the partition clear of it, write SLIDE=${opening.slide.to === "START" ? "END" : "START"} on the door where the wall is free on that side, or write TYPE=POCKET.`, opening.location, { storey: opening.storey, areas: [intersection(partition.footprint, strip)], outlines: mergeAreas([partition.footprint]) });
      }
      if (pocket) {
        checkPocketWall(plan, opening, leaf, at, describeFurniture, describeOpening);
      }
      if (within) continue;
      for (const item of standing) {
        if ((item.storey ?? "") !== (opening.storey ?? "")) continue;
        const area = overlapOf(occupied(item), [strip]);
        if (area <= OVERLAP_TOLERANCE / 10) continue;
        const depths = occupied(item).flatMap((part) => intersection(part, strip)).map((point) => Math.abs((point.x - at(0, face).x) * inward.x + (point.y - at(0, face).y) * inward.y));
        const off = SLIDING_DOOR_REACH - Math.min(...depths);
        const hung = WALL_HUNG.includes(item.type);
        const other = opening.slide.to === "START" ? "END" : "START";
        const turn = opening.slide.to !== "BOTH" && slideRoom(plan, opening, opening.slide, other).free + 1 >= high - low ? `, write SLIDE=${other} on the door` : "";
        // Along the wall, how much of the leaf's run the piece takes, and the OFFSET or WIDTH that leaves it free.
        const run: [number, number] = [opening.offset + low, opening.offset + high];
        const span: [number, number] = [item.offset, item.offset + item.width];
        const takes = Math.min(run[1], span[1]) - Math.max(run[0], span[0]);
        const shorter = item.wall !== opening.wall || item.rotate ? undefined
          : span[0] >= run[0] - 1 && span[1] > run[1] + 1 ? `OFFSET=${mm(run[1])} WIDTH=${mm(span[1] - run[1])}`
            : span[1] <= run[1] + 1 && span[0] < run[0] - 1 ? `WIDTH=${mm(run[0] - span[0])}` : undefined;
        const shortened = shorter !== undefined && Number(shorter.match(/WIDTH=(\d+)/)![1]) >= 400 ? shorter : undefined;
        const moves = movesOff(item, [strip]).filter((move) => item.rotate || !move.startsWith("PADDING"));
        const along = [moves.length > 0 ? `move it along: ${moves.slice(0, 2).join(" or ")}` : shortened ? "" : "move it clear of it", shortened ? `make it shorter: ${shortened}` : ""].filter(Boolean).join(", ");
        const move = hung || item.wall !== opening.wall || item.rotate ? capitalize(along) : `Pull it ${mm(off)} off the wall with PADDING=${mm(item.padding + off)}, ${along}`;
        const part = item.wall === opening.wall && !item.rotate && takes > 0 && takes < high - low - 1 ? `, and ${hung ? "it hangs over" : "it takes"} ${mm(takes)} of that` : "";
        warn(plan, "SLIDING_DOOR_BLOCKED", `${capitalize(describeFurniture(item))} ${hung ? "hangs" : "stands"} where ${describeOpening(opening)} slides open: its leaf runs ${mm(high - low)} along the wall ${toward(opening, leaf.to)} the door, within ${mm(SLIDING_DOOR_REACH)} of its face${part}. ${move}${turn}, or write TYPE=POCKET.`, item.location, { ...piecePlace(item), areas: overlapsOf(occupied(item), [strip]) });
      }
    }
  }
  // --- clearances: the floor furniture, doors and windows need to be used ---
  // Clearances may overlap each other, but no other furniture may stand in one and none may run into a wall.
  // Kitchen units, or wardrobes, on perpendicular walls meet in the corner of an L and do not block each other.
  // A window's clearance is only blocked by tall furniture: a desk, a bed or a sofa may stand under a window, or before
  // a TALL one.
  type Owner = { location: SourceLocation; clearance: ResolvedClearance[]; item?: ResolvedFurniture; opening?: ResolvedOpening };
  const owners: Owner[] = [
    ...plan.furniture.map((item): Owner => ({ location: item.location, clearance: item.clearance, item })),
    ...openings.map((opening): Owner => ({ location: opening.location, clearance: opening.clearance, opening }))
  ];
  /** The side of a piece a clearance lies at: "the front of the bed", "the left side of the bed in Bedroom1". */
  const edgeOf = (item: ResolvedFurniture, where: ResolvedClearance["where"], beside?: ResolvedFurniture): string => {
    const name = describeFurniture(item, beside);
    if (where.includes("_")) return item.cutEnds ? `the angled end of ${name}` : `the corner of ${name}`;
    if (where === "MOUTH") return `the open side of ${name}`;
    if (where === "FRONT" && item.otherWing) return `the seats inside ${name}`;
    if (where === "FRONT" && item.footBench) return `the bench at the foot of ${name}`;
    if (where === "FRONT") return `the ${item.enclosure ? "entry" : item.type === "BED" ? "foot" : "front"} of ${name}`;
    if (where === "BACK") return `the ${item.type === "CAR" ? "nose" : "back"} of ${name}`;
    return `the ${endAsDrawn(item, where as FurnitureEnd)} side of ${name}`;
  };
  /** The same, said of a wall: "in front of it", "on its left side". */
  const sideOfIt = (item: ResolvedFurniture, where: ResolvedClearance["where"]): string => {
    if (where.includes("_")) return item.cutEnds ? "in front of its angled end" : "past its corner";
    if (where === "MOUTH") return "at its open side";
    if (where === "FRONT") return item.enclosure ? "in front of its entry" : item.type === "BED" ? "at its foot" : "in front of it";
    if (where === "BACK") return item.type === "CAR" ? "at its nose" : "behind it";
    return `on its ${endAsDrawn(item, where as FurnitureEnd)} side`;
  };
  /** What is in a clearance, and how far from the edge it starts at: the piece's own for a corner or a round table. */
  const gapTo = (owner: Owner, clearance: ResolvedClearance, parts: Point[][]): number => {
    const { item } = owner;
    // Inside a U-shaped sofa there is a seat on three sides.
    if (item?.otherWing && clearance.where === "FRONT") return Math.min(...occupied(item).flatMap((seats) => parts.map((part) => polygonDistance(seats, part))));
    const [a, b] = clearance.area as [Point, Point];
    // A clearance may be wider than its piece, as beside a toilet: the edge is the piece's own.
    const own = (): Point[] => {
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const along = item!.footprint.map((point) => ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length);
      const at = (value: number): Point => ({ x: a.x + (b.x - a.x) * value / length, y: a.y + (b.y - a.y) * value / length });
      return [at(Math.max(0, Math.min(...along))), at(Math.min(length, Math.max(...along)))];
    };
    const edge = !item ? [a, b] : item.shape || clearance.where.includes("_") ? item.outline ?? item.footprint : own();
    return Math.max(0, Math.min(...parts.map((part) => polygonDistance(edge, part))));
  };
  /** "Keep 900mm free there to open its doors." */
  const keepFree = (owner: Owner, clearance: ResolvedClearance, wall = false): string => {
    const depth = mm(clearance.depth);
    const item = owner.item;
    if (!item) {
      const lane = accessWidth(owner, clearance);
      return `Keep ${depth} free there to walk through${lane === undefined ? "" : `, over a width of at least ${mm(lane)} (now ${mm(widestFree(owner, clearance))})`}.`;
    }
    const access = accessWidth(owner, clearance);
    const free = access === undefined ? 0 : widestFree(owner, clearance);
    // A bench with none of its length free faces a wall: its depth is what to change (tieredBenchFix).
    const along = access === undefined || (item.type === "BENCH" && free < 1) ? "" : `, over a ${item.type === "BED" || item.type === "COT" || item.type === "BENCH" || item.type === "LOUNGER" ? "length" : "width"} of at least ${mm(access)} (now ${mm(free)})`;
    // The distance depends on the heater, and this one is only the usual figure.
    const manual = item.type === "HEATER" && Math.abs(clearance.depth - HEATER_SAFETY_DISTANCE) < 1 ? " If its manual gives another distance, write that as CLEARANCE on the HEATER." : "";
    const least = seated(owner, clearance) ? wall ? CHAIR_PULL_OUT : SEATED_PASS_MIN : wall && bedSide(owner, clearance) && clearance.depth > BED_SIDE_WALL_MIN ? BED_SIDE_WALL_MIN : undefined;
    const either = item.type === "LOUNGER" ? " One long side is enough." : "";
    return `Keep ${depth} free there ${clearanceUse(item, clearance.where)}${least === undefined ? "" : ` (${mm(least)} is the least${wall ? " to a wall" : ""})`}${along}.${either}${manual}`;
  };
  const blocks = (owner: Owner, other: ResolvedFurniture): boolean => {
    if (owner.item === other) return false;
    // A mirror hangs flat on the wall, 25mm deep: it takes no floor at all. Across a doorway it is HANGS_OVER_DOOR.
    if (other.type === "MIRROR") return false;
    // A wall cabinet or hood takes no floor: it hangs over the clear floor of furniture and windows. A door's landing,
    // walked through at its height, it does block.
    if (WALL_HUNG.includes(other.type) && (owner.item || owner.opening?.type === "WINDOW")) return false;
    if (owner.opening?.type === "WINDOW") return blocksWindow(other);
    // A car drives through a garage door, so it may stand in the landing behind it.
    if (owner.opening?.overhead && other.type === "CAR") return false;
    const item = owner.item;
    if (item && (bedsideGap(item, other) ?? Infinity) <= COT_BESIDE_BED + EPSILON) return false;
    if (item && underHooks(item, other)) return false;
    // A corner unit is part of the runs on both its walls, and what it takes of a unit's aisle is asked of its floor.
    if (item?.unitCorner && !isAngled(other) && RUNS[0]!.includes(other.type)) return other.side !== item.side && other.side !== cornerUnitWall(item)!.side;
    if (item && other.unitCorner) return true;
    if (item && !isAngled(item) && !isAngled(other) && isHorizontal(backSide(item)!) !== isHorizontal(backSide(other)!)
      && RUNS.some((run) => run.includes(item.type) && run.includes(other.type))) return false;
    return true;
  };
  /**
   * The floor of a piece as it stands in another's clearance: all of it, but of a corner unit before a kitchen unit only
   * the end on the wall the unit's own is parallel to, as units on perpendicular walls do not block each other.
   */
  const floorOf = (owner: Owner, other: ResolvedFurniture): Point[][] => {
    const { item } = owner;
    if (!item || !other.unitCorner || isAngled(item) || !RUNS[0]!.includes(item.type)) return occupied(other);
    const { width, depth } = other;
    if (isHorizontal(item.side) === isHorizontal(other.side)) return [localRectangle(other, 0, 0, width, CORNER_UNIT_END)];
    return [other.unitCorner === "START" ? localRectangle(other, 0, 0, CORNER_UNIT_END, depth) : localRectangle(other, width - CORNER_UNIT_END, 0, width, depth)];
  };
  // A clearance is floor someone uses, so it ends at a wall: what stands in the next room, or outside, is not in it,
  // except straight through a doorless opening between the two.
  const spaceOf = (owner: Owner, clearance: ResolvedClearance): ResolvedRoom | undefined => {
    if (owner.item) return index.root(owner.item.room);
    const [a, b] = clearance.area as [Point, Point];
    const far = clearance.area.at(-1)!;
    const depth = Math.hypot(far.x - a.x, far.y - a.y) || 1;
    const near = { x: (a.x + b.x) / 2 + (far.x - a.x) / depth * 10, y: (a.y + b.y) / 2 + (far.y - a.y) / depth * 10 };
    const name = index.spaces.find((space) => space.type !== "VOID" && inside(near, space))?.name;
    return name === undefined ? undefined : index.root(name);
  };
  const outdoors = (space: ResolvedRoom | undefined): boolean => space === undefined || space.type === "TERRACE";
  // The floor straight through each doorless opening of a space, as far as any clearance reaches, and what it leads to.
  const ways = openings.filter((opening) => opening.type === "OPENING" && !opening.edge).map((opening) => {
    const inward = openingInward(opening);
    const reach = 5000;
    const at = (point: Point, d: number): Point => ({ x: point.x + inward.x * d, y: point.y + inward.y * d });
    return {
      spaces: hostsOf(opening).flatMap((wall) => wall.rooms).map((name) => index.root(name)?.name),
      area: [at(opening.start, -reach), at(opening.end, -reach), at(opening.end, reach), at(opening.start, reach)]
    };
  });
  /**
   * What of a piece of wall is wall: a doorless OPENING leaves a gap in it, through which a clearance carries on into
   * the space beyond. The wall is cut either side of each opening it holds.
   */
  const doorless = openings.filter((opening) => opening.type === "OPENING" && !opening.edge).map((opening) => {
    const at = openingPoint(opening);
    const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
    const far = 100000;
    const across = opening.faces.outside + opening.faces.inside + 10;
    return {
      cut: counterClockwise([at(0, -across), at(span, -across), at(span, across), at(0, across)]),
      before: counterClockwise([at(-far, -far), at(0, -far), at(0, far), at(-far, far)]),
      after: counterClockwise([at(span, -far), at(span + far, -far), at(span + far, far), at(span, far)])
    };
  });
  const besideOpenings = (piece: Point[]): Array<Point[] & { jamb?: true }> => {
    let pieces: Array<Point[] & { jamb?: true }> = piece.length >= 3 ? [piece] : [];
    for (const gap of doorless) {
      if (pieces.every((part) => overlapArea(part, gap.cut) <= 1)) continue;
      pieces = pieces.flatMap((part) => [intersection(part, gap.before), intersection(part, gap.after)])
        .filter((part) => part.length >= 3).map((part) => Object.assign(part, { jamb: true as const }));
    }
    return pieces;
  };
  const waysFrom = (space: ResolvedRoom, into?: ResolvedRoom): Point[][] => ways
    .filter((way) => way.spaces.includes(space.name) && (!into || way.spaces.includes(into.name))).map((way) => way.area);
  /** The parts of a clearance's floor on this side of every partition: the partition itself is what is in its way. */
  const beforePartitions = (clearance: ResolvedClearance, parts: Point[][]): Point[][] => {
    const [a, b] = clearance.area as [Point, Point];
    const far = clearance.area.at(-1)!;
    const width = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const across = { x: (b.x - a.x) / width, y: (b.y - a.y) / width };
    const depth = Math.hypot(far.x - a.x, far.y - a.y) || 1;
    const out = { x: (far.x - a.x) / depth, y: (far.y - a.y) / depth };
    const at = (s: number, t: number): Point => ({ x: a.x + across.x * s + out.x * t, y: a.y + across.y * s + out.y * t });
    let left = parts;
    for (const { footprint } of partitions) {
      const shared = intersection(clearance.area, footprint);
      if (shared.length < 3 || Math.abs(signedArea(shared)) <= 100) continue;
      const ss = shared.map((point) => (point.x - a.x) * across.x + (point.y - a.y) * across.y);
      const ts = shared.map((point) => (point.x - a.x) * out.x + (point.y - a.y) * out.y);
      const [s0, s1, t0, t1] = [Math.min(...ss), Math.max(...ss), Math.min(...ts), Math.max(...ts)];
      // One that runs across it hides what is past it; one that runs out along it, what is on its outer side.
      const far = 100000;
      const hidden = s1 - s0 >= t1 - t0 ? [at(s0, t0), at(s1, t0), at(s1, far), at(s0, far)]
        : (s0 + s1) / 2 < width / 2 ? [at(-far, t0), at(s1, t0), at(s1, far), at(-far, far)] : [at(s0, t0), at(far, t0), at(far, far), at(s0, far)];
      left = left.flatMap((part) => subtractConvex(counterClockwise(part), counterClockwise(hidden)));
    }
    return left;
  };
  /** The parts of a clearance where a piece standing in `room` counts. */
  const floorToward = (owner: Owner, clearance: ResolvedClearance, room: string): Point[][] => {
    const from = spaceOf(owner, clearance);
    const to = index.root(room);
    if (from?.name === to?.name || (outdoors(from) && outdoors(to))) return beforePartitions(clearance, [clearance.area]);
    const space = from ?? to!;
    return beforePartitions(clearance, waysFrom(space, space === from ? to : undefined).map((way) => intersection(clearance.area, way)).filter((part) => part.length >= 3));
  };
  /** Whether a post or column stands on the floor a clearance is on, not beyond its walls. */
  const onFloor = (owner: Owner, clearance: ResolvedClearance, post: Point[]): boolean => {
    const from = spaceOf(owner, clearance);
    if (outdoors(from)) return true;
    const floor = [...index.members(from!.name).map(({ bounds }) => rectangle(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY)), ...waysFrom(from!)];
    const part = intersection(clearance.area, post);
    return part.length >= 3 && overlapOf([part], floor) > OVERLAP_TOLERANCE / 10;
  };
  // A table without chairs is a low one, for a sofa: it stands before the seats and between them and the screen.
  const seat = (item: ResolvedFurniture): boolean => item.type === "SOFA" || item.type === "ARMCHAIR";
  const gapBetween = (a: ResolvedFurniture, b: ResolvedFurniture): number =>
    Math.min(...occupied(a).flatMap((first) => occupied(b).map((second) => overlapArea(first, second) > 0 ? 0 : polygonDistance(first, second))));
  const coffeeTableAtSeat = (a: ResolvedFurniture, b: ResolvedFurniture): boolean => (isCoffeeTable(a) && seat(b)) || (seat(a) && isCoffeeTable(b));
  /** How wide a coffee table may be between the sides of a U-shaped sofa. */
  const insideOf = (sofa: ResolvedFurniture): string => {
    if (!sofa.otherWing) return "";
    const inside = sofa.width - 2 * sofa.depth;
    const most = inside - 2 * COFFEE_TABLE_GAP;
    return ` ${capitalize(describeFurniture(sofa))} is ${mm(inside)} wide between its sides${most >= 300 ? `: a table at most ${mm(most)} across stands inside it` : ", too narrow for a table: put it before the open side"}.`;
  };
  /** A coffee table small enough to stand right beside its seat. */
  const isSideTable = (item: ResolvedFurniture): boolean => isCoffeeTable(item) && Math.max(item.width, item.depth) <= SIDE_TABLE_MAX + EPSILON;
  /** A table people eat at. */
  const atTable = (item: ResolvedFurniture): boolean => item.type === "TABLE" && !isCoffeeTable(item);
  /** A kitchen or laundry unit, standing square on the floor. */
  const unit = (item: ResolvedFurniture): boolean => RUNS[0]!.includes(item.type) && !item.setInto && !item.rotate;
  const bedSide = (owner: Owner, clearance: ResolvedClearance): boolean => owner.item?.type === "BED" && (clearance.where === "START" || clearance.where === "END");
  /** Whether `other` is pushed up against a side of a rectangular table where nobody sits. */
  const pushedAgainst = (table: ResolvedFurniture, side: string, other: ResolvedFurniture): boolean => {
    if (table.type !== "TABLE" || table.shape || table.chairs?.includes(side as FurnitureFace)) return false;
    const { width, depth } = table;
    const t = TABLE_PUSHED_AGAINST;
    const strip = side === "FRONT" ? localRectangle(table, 0, depth, width, depth + t)
      : side === "BACK" ? localRectangle(table, 0, -t, width, 0)
        : side === "START" ? localRectangle(table, -t, 0, 0, depth) : localRectangle(table, width, 0, width + t, depth);
    return overlapOf([strip], bodyParts(other)) > EPSILON;
  };
  /** Whether a piece may stand in another's clearance after all: the usual places of a coffee table, and tables pushed together. */
  const belongs = (owner: Owner, clearance: ResolvedClearance, other: ResolvedFurniture): boolean => {
    const item = owner.item;
    if (!item) return false;
    if (item.type === "TV_STAND" && isCoffeeTable(other)) return true;
    // A coffee table inside a U-shaped sofa stands out of its open side: what it keeps to the seats lets people past it.
    if (clearance.where === "MOUTH" && isCoffeeTable(other)) return true;
    // From a bed the screen is watched from the pillows: only the walkway at its foot is kept.
    if (item.type === "TV_STAND" && other.type === "BED" && gapBetween(item, other) >= TV_BED_CLEARANCE - 1) return true;
    if (coffeeTableAtSeat(item, other) && (gapBetween(item, other) >= COFFEE_TABLE_GAP - 1 || [item, other].some(isSideTable))) return true;
    // A dining table's chairs are pushed in while someone works at the units: the table's top keeps the whole depth.
    if (unit(item) && atTable(other) && gapBetween(item, other) >= CHAIR_PULL_OUT - 1
      && polygonDistance(item.footprint, other.outline ?? other.footprint) >= clearance.depth - 1) return true;
    // Made to touch: a table joined to an island, and a seat at the foot of a bed.
    if (((item.type === "ISLAND" && atTable(other)) || (atTable(item) && other.type === "ISLAND"))
      && polygonDistance(item.outline ?? item.footprint, other.outline ?? other.footprint) <= TABLE_PUSHED_AGAINST) return true;
    if (item.type === "BED" && clearance.where === "FRONT" && !item.footBench && (seat(other) || other.type === "BENCH")) return true;
    return clearance.where.split("_").some((side) => pushedAgainst(item, side, other));
  };
  /**
   * How much of a clearance's width is enough to get in and out, where not all of it is needed: a lane through a door
   * or an opening, the front of a straight shower or bath, the front of a sauna's bench or a desk, the side of a bed or
   * a lounger and the long side of a cot. A car needs all of a garage door.
   */
  const accessWidth = (owner: Owner, clearance: ResolvedClearance): number | undefined => {
    const { item, opening } = owner;
    if (opening) return opening.type === "WINDOW" || opening.overhead ? undefined : Math.min(PASSAGE_LANE, opening.width);
    if (!item) return undefined;
    if (item.type === "DESK") return deskAccess(item);
    if (clearance.where === "MOUTH") return SOFA_INSIDE;
    if (item.type === "LOUNGER" && (clearance.where === "START" || clearance.where === "END")) return Math.min(LOUNGER_ACCESS_WIDTH, item.depth);
    if (item.type === "COT") return Math.min(BED_ACCESS_WIDTH, Math.max(item.width, item.depth));
    if (item.type === "BENCH" && index.typeOf(item.room) === "SAUNA") return Math.min(BENCH_ACCESS_WIDTH, item.width);
    if ((item.type === "SHOWER" || item.type === "BATHTUB") && !item.enclosure && !item.corner) return Math.min(STEP_OUT_WIDTH, item.width);
    if (bedSide(owner, clearance)) return item.width < DOUBLE_BED_WIDTH - EPSILON ? Math.min(BED_ACCESS_WIDTH, item.depth) : Math.min(DOUBLE_BED_ACCESS_WIDTH, item.depth - BED_SIDE_HEAD);
    return undefined;
  };
  /** A table's side where people sit, with the usual clearance: they are still edged past with SEATED_PASS_MIN behind it. */
  const seated = (owner: Owner, clearance: ResolvedClearance): boolean => owner.item?.type === "TABLE"
    && Math.abs(clearance.depth - FURNITURE_CLEARANCES.TABLE.depth) < 1
    && clearance.where.split("_").some((side) => owner.item!.chairs?.includes(side as FurnitureFace));
  /** Whether what stands in a clearance only pokes into it: a chair's corner or a thin post, walked round (CLEARANCE_CORNER). */
  const pokesIn = (owner: Owner, clearance: ResolvedClearance, parts: Point[][]): boolean => {
    const item = owner.item;
    if (!item || item.type === "BARBECUE" || item.type === "HEATER" || gapTo(owner, clearance, parts) < CLEARANCE_CORNER.gap - 1) return false;
    const points = parts.flat();
    const across = (low: Point, high: Point): number => {
      const length = Math.hypot(high.x - low.x, high.y - low.y) || 1;
      const along = points.map((point) => ((point.x - low.x) * (high.x - low.x) + (point.y - low.y) * (high.y - low.y)) / length);
      return Math.max(...along) - Math.min(...along);
    };
    const [a, b] = clearance.area as [Point, Point];
    const corner = clearance.where.includes("_") || item.shape !== undefined;
    return Math.max(across(a, b), corner ? across(b, clearance.area[2]!) : 0) <= CLEARANCE_CORNER.width + 1;
  };
  /**
   * Whether what is in a clearance is as far from the piece as the clearance is deep. The floor between two sides is a
   * square, and its outer corner is further from the piece than either side's depth: what stands only there is clear.
   */
  const farEnough = (owner: Owner, clearance: ResolvedClearance, parts: Point[][]): boolean =>
    owner.item !== undefined && gapTo(owner, clearance, parts) >= clearance.depth - 1;
  /** The widest stretch of a clearance's near edge with nothing in front of it, mm. */
  const widestFree = (owner: Owner, clearance: ResolvedClearance): number => {
    const [a, b] = clearance.area as [Point, Point];
    const width = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const taken = [
      ...standing.filter((other) => blocks(owner, other)).map((other) => floorToward(owner, clearance, other.room).flatMap((part) => floorOf(owner, other).map((area) => intersection(part, area)))),
      ...posts.filter((post) => onFloor(owner, clearance, post.area)).map((post) => [intersection(clearance.area, post.area)]),
      ...solidWalls.map((wall) => [intersection(clearance.area, wall)])
    ].map((parts) => parts.filter((part) => part.length >= 3))
      .filter((parts) => parts.reduce((sum, part) => sum + Math.abs(signedArea(part)), 0) > OVERLAP_TOLERANCE / 10)
      .flat()
      .map((part) => part.map((point) => ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / width))
      .map((along): [number, number] => [Math.min(...along), Math.max(...along)])
      .sort((x, y) => x[0] - y[0]);
    let free = 0;
    let from = 0;
    for (const [low, high] of taken) {
      free = Math.max(free, low - from);
      from = Math.max(from, high);
    }
    return Math.max(free, width - from);
  };
  // A corner bath is stepped out of wherever its front or its open end has the room, not only straight from its middle.
  const cornerBathOpen = (owner: Owner): boolean => {
    const { item } = owner;
    const deep = owner.clearance[0]?.depth;
    if (item?.type !== "BATHTUB" || !item.corner || deep === undefined) return false;
    const [a, b, c, d] = item.corner.at === "START" ? localRectangle(item, item.width, 0, item.width + deep, item.depth) : localRectangle(item, -deep, 0, 0, item.depth);
    const open = item.corner.at === "START" ? [a!, d!, c!, b!] : [b!, c!, d!, a!];
    return [localRectangle(item, 0, item.depth, item.width, item.depth + deep), open]
      .some((area) => widestFree(owner, { where: "FRONT", depth: deep, area }) >= STEP_OUT_WIDTH - 1);
  };
  // A corner basin is stood at from wherever its front has the room: across the corner, or straight out from either wall.
  const cornerBasinOpen = (owner: Owner): boolean => {
    const { item } = owner;
    const deep = owner.clearance[0]?.depth;
    if (item?.type !== "SINK" || !item.corner || deep === undefined) return false;
    const [a, b, c, d] = item.corner.at === "START" ? localRectangle(item, item.width, 0, item.width + deep, item.depth) : localRectangle(item, -deep, 0, 0, item.depth);
    const along = item.corner.at === "START" ? [a!, d!, c!, b!] : [b!, c!, d!, a!];
    return widestFree(owner, { where: "FRONT", depth: deep, area: localRectangle(item, 0, item.depth, item.width, item.depth + deep) }) >= item.width - 1
      || widestFree(owner, { where: "FRONT", depth: deep, area: along }) >= item.depth - 1;
  };
  // A corner desk's chair is pulled out across the corner, or along either wall.
  const cornerDeskOpen = (owner: Owner): boolean => {
    const deep = owner.clearance[0]?.depth;
    return owner.item?.type === "DESK" && deep !== undefined
      && cornerDeskWays(owner.item, deep).some(({ area, wide }) => widestFree(owner, { where: "FRONT", depth: deep, area }) >= wide - 1);
  };
  // A straight shower or bath may be open at an end too: it is stepped out of there as well as at its front.
  const endOpen = (owner: Owner): boolean => {
    const { item } = owner;
    const deep = owner.clearance[0]?.depth;
    if (!item || (item.type !== "SHOWER" && item.type !== "BATHTUB") || item.enclosure || item.corner || deep === undefined) return false;
    const [a, b, c, d] = localRectangle(item, -deep, 0, 0, item.depth);
    const [e, f, g, h] = localRectangle(item, item.width, 0, item.width + deep, item.depth);
    // Each from the piece's own edge out, as widestFree measures along the first one.
    return [[b!, c!, d!, a!], [e!, h!, g!, f!]]
      .some((area) => widestFree(owner, { where: "FRONT", depth: deep, area }) >= Math.min(STEP_OUT_WIDTH, item.width, item.depth) - 1);
  };
  /** Whether a lounger has one long side to get onto it from. */
  const loungerOpen = (owner: Owner): boolean => owner.item?.type === "LOUNGER"
    && owner.clearance.some((side) => { const access = accessWidth(owner, side); return access !== undefined && widestFree(owner, side) >= access - 1; });
  /** The clearances of a piece that still need looking at: not where enough of one is free to get in and out. */
  const wanted = (owner: Owner): ResolvedClearance[] => cornerBathOpen(owner) || cornerBasinOpen(owner) || cornerDeskOpen(owner) || endOpen(owner) || loungerOpen(owner) ? [] : owner.clearance.filter((clearance) => {
    const access = accessWidth(owner, clearance);
    return access === undefined || widestFree(owner, clearance) < access - 1;
  });
  /**
   * The other way to put a cot or a shoe bench by a bed: a cot along its side goes right against it, and a bench at its
   * foot is written on the bed.
   */
  const cotOrBench = (item: ResolvedFurniture, clearance: ResolvedClearance, other: ResolvedFurniture): string => {
    if (item.type === "BED" && clearance.where === "FRONT" && other.type === "SHOE_BENCH") {
      return ` A bench at the foot of a bed is part of the bed: write FOOT_BENCH=TRUE on the bed and take the ${FURNITURE_WORDS[other.type]} out.`;
    }
    const gap = bedsideGap(item, other);
    if (gap === undefined) return "";
    return ` Or stand the cot right against the bed, ${mm(gap)} nearer: a bedside cot is reached from the bed.`;
  };
  /** How much floor a leaf standing open leaves beyond its edge, to the wall or the piece across from it, mm. */
  const leftToPass = (swing: DoorSweep): number => {
    const reach = 6000;
    const unitOf = (point: Point): Point => ({ x: (point.x - swing.hinge.x) / swing.radius, y: (point.y - swing.hinge.y) / swing.radius });
    const closed = unitOf(swing.area[1]!);
    const open = unitOf(swing.area.at(-1)!);
    const at = (a: number, b: number): Point => ({ x: swing.hinge.x + closed.x * a + open.x * b, y: swing.hinge.y + closed.y * a + open.y * b });
    const strip = counterClockwise([at(50, 30), at(swing.radius - 50, 30), at(swing.radius - 50, reach), at(50, reach)]);
    const across = (solid: Point[], least: number): number => {
      const cut = intersection(strip, solid);
      if (cut.length < 3 || Math.abs(signedArea(cut)) <= least) return reach;
      return Math.min(...cut.map((point) => (point.x - swing.hinge.x) * open.x + (point.y - swing.hinge.y) * open.y));
    };
    return Math.min(
      ...besideWalls.map((wall) => across(wall, 1000)),
      ...standing.filter((item) => (item.storey ?? "") === (swing.opening.storey ?? "")).map((item) => {
        const parts = bodyParts(item);
        return overlapOf([strip], parts) <= 20000 ? reach : Math.min(...parts.map((part) => across(part, 0)));
      }),
      reach
    ) - swing.radius;
  };
  /** Another doorway of the same space whose way, as wide as it is and PASSAGE_LANE deep, a leaf swings across. */
  const doorwayCrossed = (swing: DoorSweep): ResolvedOpening | undefined => openings.find((other) => other !== swing.opening && other.type !== "WINDOW"
    && (other.storey ?? "") === (swing.opening.storey ?? "")
    && connectionFor(other)?.rooms.some((name) => compoundOf(name) === compoundOf(swing.swingsInto))
    && (other.clearance ?? []).some((clearance) => overlapArea(shallower(clearance, PASSAGE_LANE).area, swing.area) > 40000));
  /** The floor at the foot of a stair that a leaf sweeps, where no wall stands between: before its first step, and on it. */
  const footSwept = (stair: ResolvedRoom, swing: DoorSweep): Point[] | undefined => {
    const { world, local, across } = stairFrame(stair);
    const { going, width, shape } = stair.stair!;
    const wide = shape === "STRAIGHT" ? across : Math.min(across, width);
    const box = (a0: number, a1: number, c0: number, c1: number): Point[] => counterClockwise([world(a0, c0), world(a1, c0), world(a1, c1), world(a0, c1)]);
    const swept = intersection(box(-STAIR_FOOT_CLEAR, going, 0, wide), swing.area);
    if (swept.length < 3 || Math.abs(signedArea(swept)) <= OVERLAP_TOLERANCE) return undefined;
    const at = swept.map(local);
    const between = box(Math.min(...at.map(({ a }) => a)), Math.max(0, ...at.map(({ a }) => a)), Math.min(...at.map(({ c }) => c)), Math.max(...at.map(({ c }) => c)));
    const walled = solidWalls.some((wall) => besideOpenings(intersection(between, wall)).some((part) => Math.abs(signedArea(part)) > OVERLAP_TOLERANCE));
    return walled ? undefined : swept;
  };
  /** What a table with chairs keeps to kitchen units, beside the depth to its top. */
  const toChairs = (table: ResolvedFurniture): string => atTable(table) && table.chairs?.length ? ` (to the table's top; ${mm(CHAIR_PULL_OUT)} to its chairs)` : "";
  /** The part of a clearance nearest its piece, `depth` deep. */
  const shallower = (clearance: ResolvedClearance, depth: number): ResolvedClearance => {
    const [a, b, c, d] = clearance.area as [Point, Point, Point, Point];
    const part = Math.min(1, depth / clearance.depth);
    const toward = (from: Point, to: Point): Point => ({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
    return { ...clearance, depth: Math.min(depth, clearance.depth), area: [a, b, toward(b, c), toward(a, d)] };
  };
  // Two pieces that stand in each other's clearance (counters facing across a galley) are reported once.
  const mutual = new Set<string>();
  // Kitchen units on two facing walls of a room share the floor between them: an aisle too narrow for both is one
  // problem, the room's width, however many units face each other across it.
  const FACING: Readonly<Record<WallSide, WallSide>> = { LEFT: "RIGHT", RIGHT: "LEFT", TOP: "BOTTOM", BOTTOM: "TOP" };
  type Aisle = { room: ResolvedRoom; sides: [WallSide, WallSide]; gap: number; depth: number; floors: Point[][]; pieces: Set<ResolvedFurniture> };
  const aisles = new Map<string, Aisle>();
  // A piece in front of several units of one run stands in front of the run: one warning, naming them all.
  type Before = { units: ResolvedFurniture[]; message: string; gap: number; depth: number; floors: Point[][]; needed: Point[][] };
  const beforeRuns = new Map<string, { other: ResolvedFurniture; found: Before[] }>();
  // The partitions a door's landing has been told of, by the lines of both.
  const inLandings = new Set<string>();
  for (const owner of owners) {
    const clearances = wanted(owner);
    for (const other of standing) {
      if (!blocks(owner, other)) continue;
      // A barbecue keeps anything that burns away, a tree's crown overhead included.
      const taken = owner.item?.type === "BARBECUE" && other.type === "TREE" ? [other.footprint] : floorOf(owner, other);
      const hits = clearances
        .map((clearance) => ({ clearance, parts: overlapsOf(floorToward(owner, clearance, other.room), taken), area: overlapOf(floorToward(owner, clearance, other.room), taken) }))
        .filter(({ clearance, parts, area }) => area > OVERLAP_TOLERANCE && !belongs(owner, clearance, other)
          && !farEnough(owner, clearance, parts) && !pokesIn(owner, clearance, parts)
          && !(seated(owner, clearance) && gapTo(owner, clearance, parts) >= SEATED_PASS_MIN - 1));
      if (hits.length === 0) continue;
      if (owner.item ? clashed.has(pairOf(owner.item, other)) : clashed.has(inSwingOf(other, owner.opening!))) continue;
      const room = owner.item && index.root(owner.item.room);
      if (owner.item && room && unit(owner.item) && unit(other) && index.root(other.room) === room && FACING[owner.item.side] === other.side) {
        const sides = [owner.item.side, other.side].sort() as [WallSide, WallSide];
        const key = `${room.name}:${sides.join("")}`;
        const aisle = aisles.get(key) ?? { room, sides, gap: Infinity, depth: 0, floors: [], pieces: new Set() };
        aisles.set(key, aisle);
        for (const hit of hits) {
          aisle.gap = Math.min(aisle.gap, gapTo(owner, hit.clearance, hit.parts));
          aisle.depth = Math.max(aisle.depth, hit.clearance.depth);
          aisle.floors.push(...hit.parts);
        }
        aisle.pieces.add(owner.item).add(other);
        continue;
      }
      // A heater's fire distance is always said, whatever else the same piece is too close for.
      if (owner.item && owner.item.type !== "HEATER") {
        const pair = [plan.furniture.indexOf(owner.item), plan.furniture.indexOf(other)].sort((x, y) => x - y).join(":");
        if (mutual.has(pair)) continue;
        mutual.add(pair);
      }
      // Said of the clearance it comes nearest in.
      const nearest = hits.map((hit) => ({ ...hit, gap: gapTo(owner, hit.clearance, hit.parts) })).sort((a, b) => a.gap - b.gap)[0]!;
      const first = nearest.clearance;
      const floor = mergeAreas(hits.flatMap((hit) => hit.parts));
      const what = capitalize(partIn(other, floor, owner.item));
      // A coffee table is measured to the seat itself: a corner sofa's return comes nearer than its long front.
      const toSeat = owner.item && coffeeTableAtSeat(owner.item, other) ? gapBetween(owner.item, other) : undefined;
      const beside = toSeat !== undefined && toSeat < nearest.gap - 1;
      const gap = beside ? toSeat : nearest.gap;
      const lead = owner.opening
        ? `${what} ${WALL_HUNG.includes(other.type) || other.type === "HOOKS" ? "hangs" : "stands"} ${nearest.gap > 10 ? `${mm(nearest.gap)} ` : ""}in front of ${describeOpening(owner.opening, other)}.`
        : `${capitalize(partIn(other, floor))} ${gap > 10 ? `is ${mm(gap)} from` : "stands right against"} ${beside ? describeFurniture(owner.item!, other) : edgeOf(owner.item!, first.where, other)}.`;
      const stools = owner.item?.stools;
      const screenToBed = owner.item?.type === "TV_STAND" && other.type === "BED";
      const why = screenToBed
        ? `Keep ${mm(TV_BED_CLEARANCE)} free between them to walk past.`
        : owner.opening?.type === "WINDOW"
          ? `Tall furniture there blocks the light and the reach to open it: keep it ${mm(first.depth)} away.`
          : stools && first.where === stools.side
            ? `${keepFree(owner, first).slice(0, -1)}, or seat them on the other side with STOOLS=${stools.side === "FRONT" ? "BACK" : "FRONT"} on the island.`
            : owner.item?.type === "BIDET" && (first.where === "START" || first.where === "END")
              ? besideBidet(owner.item, other, first.where, first.depth)
              : owner.item && coffeeTableAtSeat(owner.item, other)
                ? `Leave at least ${mm(COFFEE_TABLE_GAP)} between a coffee table and the seat.${insideOf(owner.item.otherWing ? owner.item : other)}`
                : owner.item && unit(owner.item) && atTable(other)
                  ? keepFree(owner, first).replace(/\.$/, `${toChairs(other)}.`)
                  : keepFree(owner, first);
      // What to move: the piece out of that floor, or the piece that needs the floor clear of it.
      const special = (stools && first.where === stools.side) || owner.item?.type === "BIDET" || owner.item?.type === "HEATER" || (owner.item && coffeeTableAtSeat(owner.item, other));
      const kept = hits.map(({ clearance }) => screenToBed ? shallower(clearance, TV_BED_CLEARANCE) : clearance);
      const needed = kept.flatMap((clearance) => floorToward(owner, clearance, other.room)).filter((part) => part.length >= 3);
      const instead = owner.item ? cotOrBench(owner.item, first, other)
        : owner.opening!.type === "WINDOW" ? "" : cutEnd(other, () => wanted(owner).every((clearance) => overlapOf(floorToward(owner, clearance, other.room), floorOf(owner, other)) <= OVERLAP_TOLERANCE));
      const fix = special ? "" : eitherOf(other, movesOff(other, needed), owner.item, owner.item ? movesOff(owner.item, taken, kept.map(({ area }) => area)) : []);
      if (owner.item && unit(owner.item) && !unit(other) && !special) {
        const key = `${plan.furniture.indexOf(other)}@${owner.item.storey ?? ""}:${owner.item.wall}`;
        const run = beforeRuns.get(key) ?? { other, found: [] };
        beforeRuns.set(key, run);
        run.found.push({ units: [owner.item], message: `${lead} ${why}${fix ? ` ${fix}` : ""}`, gap: nearest.gap, depth: first.depth, floors: floor.length ? floor : [], needed });
        continue;
      }
      const code = owner.item && coffeeTableAtSeat(owner.item, other) ? "COFFEE_TABLE_CLOSE" : "CLEARANCE_BLOCKED";
      warn(plan, code, `${lead} ${why}${fix ? ` ${fix}` : ""}${instead}`, other.location, { ...piecePlace(other), areas: floor });
    }
    {
      const window = owner.opening?.type === "WINDOW" ? owner.opening : undefined;
      for (const post of posts) {
        // A window needs its floor clear only of what is tall: a wall, unless it is a low one under the glass.
        if (window && (!post.partition || clearsWindow(post.partition, window))) continue;
        if (post.partition && owner.item && onPartition.has(`${plan.furniture.indexOf(owner.item)}@${post.partition.location.line}`)) continue;
        // Said once: a column in the opening itself is COLUMN_IN_OPENING.
        if (post.column && owner.opening && columnsInOpenings.has(`${post.column.x}:${post.column.y}@${owner.opening.location.line}`)) continue;
        if (post.shaft && owner.opening && shaftsInOpenings.has(`${post.shaft.location.line}@${owner.opening.location.line}`)) continue;
        const hits = clearances.filter((clearance) => overlapArea(clearance.area, post.area) > OVERLAP_TOLERANCE / 10 && onFloor(owner, clearance, post.area)
          // One inside the house is behind the wall from a terrace.
          && !(post.partition && !post.partition.outside && outdoors(spaceOf(owner, clearance)))
          && !farEnough(owner, clearance, [intersection(clearance.area, post.area)]) && !pokesIn(owner, clearance, [intersection(clearance.area, post.area)]));
        if (hits.length === 0) continue;
        if (post.partition && owner.opening) inLandings.add(`${post.partition.location.line}@${owner.opening.location.line}`);
        const gapOf = (clearance: ResolvedClearance): number => gapTo(owner, clearance, [intersection(clearance.area, post.area)]);
        const first = [...hits].sort((a, b) => gapOf(a) - gapOf(b))[0]!;
        const gap = gapOf(first);
        const { item, opening } = owner;
        const lead = item
          ? `${capitalize(post.describe)} ${gap > 10 ? `is ${mm(gap)} from` : "stands right against"} ${edgeOf(item, first.where)}.`
          : `${capitalize(post.describe)} stands in front of ${describeOpening(opening!)}${gap > 10 ? `, ${mm(gap)} away` : ""}.`;
        const offsets = movesClear(item ?? opening!, post.area, hits.flatMap((clearance) => clearance.area), item ? (by) => fits(item, by, 0) : undefined);
        const fix = post.partition
          ? `${item ? moveIt(movesOff(item, [post.area], hits.map((clearance) => clearance.area)), `the ${pieceWord(item)}`).replace(/\.$/, ", or move") || "Move" : offsets.length > 0 ? moveTo(opening!, offsets, "").replace(/^Move it/, `Move the ${openingWord(opening!)}`).replace(/\.$/, ", or move") : "Move"} the partition or make it shorter.`
          : moveTo(item ?? opening!, offsets, `Move one of them.`);
        const keep = window ? `Keep ${mm(first.depth)} free in front of a window for its light and the reach to open it.` : keepFree(owner, first);
        warn(plan, "CLEARANCE_BLOCKED", `${lead} ${keep} ${fix}`, owner.location, { storey: (item ?? opening!).storey, areas: overlapsOf(hits.map((clearance) => clearance.area), [post.area]), outlines: mergeAreas([post.area]) });
      }
    }
    // A corner carries on from the sides beside it: a wall that already stops one of them is reported once, there.
    // The ring round a ROUND or OVAL table comes in many short pieces per side: each side is reported once, at the
    // piece the wall comes nearest.
    const intoWall = new Set<string>();
    const ring = owner.item?.shape !== undefined;
    const sides: ResolvedClearance[][] = [];
    for (const clearance of clearances) {
      const last = sides.at(-1);
      if (ring && last && last[0]!.where === clearance.where) last.push(clearance);
      else sides.push([clearance]);
    }
    const wallAhead = (clearance: ResolvedClearance): { ahead: number; side: number; width: number; face: number; low: number; reach: { low: number; high: number }; walls: Point[][] } | undefined => {
      const round = owner.item && (ring || clearance.where.includes("_")) ? owner.item.outline ?? owner.item.footprint : undefined;
      // In the clearance's own frame: "across" runs along the edge it starts from, "out" away from it.
      const [a, b] = clearance.area as [Point, Point];
      const far = clearance.area.at(-1)!;
      const width = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const across = { x: (b.x - a.x) / width, y: (b.y - a.y) / width };
      const span = Math.hypot(far.x - a.x, far.y - a.y) || 1;
      const out = { x: (far.x - a.x) / span, y: (far.y - a.y) / span };
      // Walls are split into pieces at grid lines, so collect every piece the clearance runs into first.
      const hits: Array<{ low: number; high: number; distance: number; jamb: boolean }> = [];
      // The near face of the walls it runs into, from the edge it starts from: below 0 when the piece stands in one.
      let face = Infinity;
      // Across the clearance, how far into it the walls at either side reach: their faces toward its middle.
      const reach = { low: 0, high: width };
      const walls: Point[][] = [];
      for (const wall of solidWalls) for (const overlap of besideOpenings(intersection(clearance.area, wall))) {
        if (overlap.length < 3 || Math.abs(signedArea(overlap)) <= (ring ? OVERLAP_TOLERANCE / 10 : OVERLAP_TOLERANCE)) continue;
        if (farEnough(owner, clearance, [overlap])) continue;
        walls.push(overlap);
        const along = overlap.map((point) => (point.x - a.x) * across.x + (point.y - a.y) * across.y);
        // How far the wall is from the edge the clearance starts from; for a ring or a corner, from the piece itself.
        const distance = round
          ? polygonDistance(round, overlap)
          : Math.min(...overlap.map((point) => (point.x - a.x) * out.x + (point.y - a.y) * out.y));
        hits.push({ low: Math.min(...along), high: Math.max(...along), distance, jamb: overlap.jamb === true });
        const faces = wall.map((point) => (point.x - a.x) * across.x + (point.y - a.y) * across.y);
        if (Math.min(...along) <= 1) reach.low = Math.max(reach.low, Math.max(...faces.filter((value) => value < width / 2)));
        else reach.high = Math.min(reach.high, Math.min(...faces.filter((value) => value > width / 2)));
        face = Math.min(face, ...wall.map((point) => (point.x - a.x) * out.x + (point.y - a.y) * out.y));
      }
      if (hits.length === 0) return undefined;
      // Past a corner, the end of a wall beside a doorless opening is its jamb: the way past the corner is through it.
      if (clearance.where.includes("_") && hits.every((hit) => hit.jamb)) return undefined;
      // A wall ahead stands clear of the edge the clearance starts from, or runs right across it. A ring piece is
      // short and faces straight out from the top, so a wall in it is always ahead.
      let covered = 0;
      for (const hit of [...hits].sort((x, y) => x.low - y.low)) {
        if (hit.low > covered + 1) break;
        covered = Math.max(covered, hit.high);
      }
      const spansWidth = ring || covered >= width - 1;
      const ahead = hits.some((hit) => hit.distance > 1) || spansWidth
        ? Math.min(...hits.filter((hit) => hit.distance > 1 || spansWidth).map((hit) => hit.distance))
        : Infinity;
      // Past a corner there is no one way out: the shortest way to the wall is what it has to move by.
      // Nor does the wall in front of a piece at an angle run along its clearance: its nearest point says how far it is.
      if ((clearance.where.includes("_") || (owner.item && isAngled(owner.item))) && ahead !== Infinity) face = ahead;
      return { ahead, side: Math.max(...hits.map((hit) => hit.high - hit.low)), width, face, low: Math.min(...hits.map((hit) => hit.low)), reach, walls };
    };
    for (const pieces of sides) {
      const clearance = pieces[0]!;
      if (clearance.where.split("_").some((side) => side !== clearance.where && intoWall.has(side))) continue;
      // A barbecue backed against a wall is told how far to move out from it; the wall it stands in is not news.
      if (owner.item?.type === "BARBECUE" && intoWall.has("BACK") && (clearance.where === "START" || clearance.where === "END")) continue;
      const found = pieces.map(wallAhead).filter((hit) => hit !== undefined).sort((x, y) => x.ahead - y.ahead);
      const hit = found[0];
      if (!hit) continue;
      const { ahead, side, width, face, low, reach } = hit;
      // A toilet's activity space is wider than the toilet, centred on it: a side wall cutting it off says how far to
      // move the toilet along its wall. A squat toilet's or a bidet's strip beside that end has said so already.
      const cutEnd: FurnitureEnd | undefined = (owner.item?.type === "TOILET" || owner.item?.type === "BIDET") && clearance.where === "FRONT" && ahead === Infinity ? (low <= 1 ? "START" : "END") : undefined;
      if (cutEnd && clearanceRule(owner.item!).beside && intoWall.has(cutEnd)) continue;
      intoWall.add(clearance.where);
      // Nobody walks past between the chairs and a wall, and a bed is made from less.
      if (seated(owner, clearance) && ahead !== Infinity && ahead >= CHAIR_PULL_OUT - 1) continue;
      if (bedSide(owner, clearance) && ahead !== Infinity && ahead >= BED_SIDE_WALL_MIN - 1) continue;
      const { item, opening } = owner;
      const lane = opening && accessWidth(owner, clearance);
      const away = ahead > 10 ? `is ${mm(ahead)} from` : "stands right against";
      const problem = item
        ? ahead !== Infinity
          ? `${item.footBench && clearance.where === "FRONT" ? `The bench at the foot of ${describeFurniture(item)} ${away} the wall` : `${capitalize(describeFurniture(item))} ${away} the wall ${sideOfIt(item, clearance.where)}`}. ${keepFree(owner, clearance, true)}`
          : `${capitalize(describeFurniture(item))} is too close to a side wall: it needs a space ${mm(width)} wide ${sideOfIt(item, clearance.where)}, and the wall cuts ${mm(side)} off it.`
        : ahead !== Infinity
          ? `A wall ${ahead > 10 ? `is ${mm(ahead)} from` : "stands right against"} ${describeOpening(opening!)}. Keep ${mm(clearance.depth)} free in front of it ${opening!.type === "WINDOW" ? "to open it" : "to walk through"}.`
          : `${capitalize(describeOpening(opening!))} is too close to a side wall: ${lane === undefined
            ? `it needs a space ${mm(width)} wide in front of it, and the wall cuts ${mm(side)} off it.`
            : `it needs a way at least ${mm(lane)} wide in front of it, and ${mm(widestFree(owner, clearance))} is left.`}`;
      // Standing free, it can often just move away from that wall.
      const short = Math.ceil(clearance.depth - face);
      const shift: [by: number, out: number] = clearance.where === "FRONT" || clearance.where === "MOUTH" ? [0, -short] : clearance.where === "BACK" ? [0, short] : clearance.where === "START" ? [short, 0] : [-short, 0];
      const moves = item?.rotate ? moveIt(movesIntoOpen(item)).replace(/\.$/, "") || undefined
        : item && ahead !== Infinity && !clearance.where.includes("_") && fits(item, ...shift)
        ? `Move it ${mm(short)} away from that wall: ${placed(item, ...shift)}` : undefined;
      // A table side with chairs against a wall: say how to take the chairs off that side.
      const chairSide = owner.item?.type === "TABLE" && owner.item.chairs?.includes(clearance.where as FurnitureFace);
      const stoolSide = owner.item?.stools?.side === clearance.where ? owner.item.stools : undefined;
      // The sides of a U-shaped sofa may end sooner, where that leaves them longer than its seats are deep.
      const sides = clearance.where === "MOUTH" && ahead !== Infinity ? Math.floor((Math.min(item!.wing!.reach, item!.otherWing!.reach) - short) / 10) * 10 : 0;
      const hint = item && sides >= item.depth + SHORT_RETURN
        ? ` ${moves ? `${moves}, or make` : "Make"} its sides shorter: RETURN=${mm(sides)}.`
        : chairSide
        ? ` ${moves ? `${moves}. ` : ""}If nobody sits on that side, write CHAIRS=[${owner.item!.chairs!.filter((face) => face !== clearance.where).join(",")}] and it may stand against the wall.`
        : item?.rotate
          ? ` ${moves ?? `Turn it another way with ROTATE, now ${item.rotate}, or move it further from that wall`}${item.footBench && clearance.where === "FRONT" && short <= item.footBench.depth ? ", or leave out FOOT_BENCH=TRUE" : ""}.`
        : stoolSide
          ? ` ${ahead === Infinity ? "S" : stoolSide.side === "BACK"
            ? `Make PADDING at least ${mm(owner.item!.padding + clearance.depth - face)}, or s`
            : `Move it ${mm(clearance.depth - face)} further from that wall, or s`}eat them on the other side with STOOLS=${stoolSide.side === "FRONT" ? "BACK" : "FRONT"}.`
        : cutEnd
          ? ` Make OFFSET ${cutEnd === "START" ? `at least ${mm(owner.item!.offset + reach.low)}` : `at most ${mm(Math.max(0, owner.item!.offset - (width - reach.high)))}`}.`
        : owner.item && clearanceRule(owner.item).beside && (clearance.where === "START" || clearance.where === "END") && ahead !== Infinity
          ? ` It takes ${mm(owner.item.width + 2 * clearance.depth)} of width in all, centred on it: make OFFSET ${clearance.where === "START"
            ? `at least ${mm(owner.item.offset + clearance.depth - face)}`
            : `at most ${mm(Math.max(0, owner.item.offset - (clearance.depth - face)))}`}.`
        : (owner.item?.tiers ?? 1) > 1 && clearance.where === "FRONT" && ahead !== Infinity
          ? ` ${tieredBenchFix(owner.item!, clearance.depth, clearance.depth - face)}`
        : owner.item?.type === "BARBECUE" && ahead !== Infinity
          ? ` The house wall counts too: ${clearance.where === "BACK"
            ? `make PADDING at least ${mm(owner.item.padding + clearance.depth - face)}`
            : `move it ${mm(clearance.depth - face)} further from that wall`}.`
        : owner.item?.footBench && clearance.where === "FRONT" && short <= owner.item.footBench.depth
          ? ` ${moves ? `${moves}, or leave` : "Leave"} out FOOT_BENCH=TRUE.`
          : moves ? ` ${moves}.` : "";
      warn(plan, "CLEARANCE_INTO_WALL", `${problem}${hint}`, owner.location, { ...(owner.item ? piecePlace(owner.item) : openingPlace(owner.opening!)), areas: mergeAreas(found.flatMap((piece) => piece.walls)) });
    }
  }
  for (const { other, found } of beforeRuns.values()) {
    const floors = mergeAreas(found.flatMap((entry) => entry.floors));
    if (found.length === 1) {
      warn(plan, "CLEARANCE_BLOCKED", found[0]!.message, other.location, { ...piecePlace(other), areas: floors });
      continue;
    }
    const units = found.flatMap((entry) => entry.units).sort((a, b) => a.offset - b.offset);
    const gap = Math.min(...found.map((entry) => entry.gap));
    const depth = Math.max(...found.map((entry) => entry.depth));
    const names = listed(units.map((item, at) => at === 0 ? describeFurniture(item, other) : describeFurniture(item, other).replace(/^another /, "the ")));
    const lead = `${capitalize(partIn(other, floors))} ${gap > 10 ? `is ${mm(gap)} from` : "stands right against"} the front of ${names}.`;
    const fix = moveIt(movesOff(other, found.flatMap((entry) => entry.needed)));
    warn(plan, "CLEARANCE_BLOCKED", `${lead} Keep ${mm(depth)} free in front of them to open them and work there${toChairs(other)}.${fix ? ` ${fix}` : ""}`, other.location, { storey: other.storey, areas: floors, outlines: [...pieceOutline(other), ...units.flatMap((item) => pieceOutline(item))] });
  }
  for (const { room, sides, gap, depth, floors, pieces } of aisles.values()) {
    const across = sides[0] === "LEFT" || sides[0] === "RIGHT" ? "X" : "Y";
    const lines = across === "X" ? plan.grid?.x : plan.grid?.y;
    const [low, high] = across === "X" ? room.x : room.y;
    const wider = Math.ceil((depth - gap) / 10) * 10;
    // Widen the room at the line that moves least else: its upper edge, unless that would pass the next line.
    const line = lines === undefined ? undefined
      : high === lines.length - 1 || lines[high]! + wider < lines[high + 1]! - 1 ? { at: high, to: lines[high]! + wider }
        : low > 0 && lines[low]! - wider > lines[low - 1]! + 1 ? { at: low, to: lines[low]! - wider } : undefined;
    const widen = line ? `Widen it by ${mm(wider)}: move ${across} line ${lineLabel(plan.grid!, across, line.at)} from ${m(lines![line.at]!)} to ${m(line.to)}` : `Widen it by ${mm(wider)}`;
    const name = index.label(room.name);
    warn(plan, "CLEARANCE_BLOCKED", `The aisle between the two runs of units in ${name} is ${mm(gap)} wide. Keep ${mm(depth)} free between them to open them and work there. ${widen}, or keep units on one side only.`, room.location, { storey: room.storey, areas: mergeAreas(floors), outlines: [...pieces].flatMap((item) => pieceOutline(item)) });
  }
  // A wardrobe that stops just short of a side wall leaves a slot too narrow to use or to clean: it should run to the
  // wall. Measured across the wardrobe's own depth, from each end; another piece standing in the slot is fine, but not one hung on the wall there.
  for (const item of plan.furniture) {
    // Turned, a wardrobe is not built in along its wall.
    if (item.type !== "WARDROBE" || item.rotate) continue;
    const [origin, alongEnd] = item.footprint as [Point, Point];
    const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
    const alongOf = (point: Point): number => (point.x - origin.x) * along.x + (point.y - origin.y) * along.y;
    for (const end of ["START", "END"] as const) {
      const outward = (a: number): number => end === "START" ? -a : a - item.width;
      const strip = end === "START"
        ? localRectangle(item, -WARDROBE_WALL_GAP, 0, 0, item.depth)
        : localRectangle(item, item.width, 0, item.width + WARDROBE_WALL_GAP, item.depth);
      let gap = Infinity;
      for (const wall of besideWalls) {
        const overlap = intersection(strip, wall);
        if (overlap.length < 3 || Math.abs(signedArea(overlap)) <= 100) continue;
        gap = Math.min(gap, ...overlap.map((point) => outward(alongOf(point))));
      }
      if (gap <= 1 || gap >= WARDROBE_WALL_GAP) continue;
      const slot = end === "START"
        ? localRectangle(item, -gap, 0, 0, item.depth)
        : localRectangle(item, item.width, 0, item.width + gap, item.depth);
      if (plan.furniture.some((other) => other !== item && !WALL_HUNG.includes(other.type) && overlapOf([slot], occupied(other)) > 100)) continue;
      const fix = end === "START" ? `OFFSET=${mm(item.offset - gap)} WIDTH=${mm(item.width + gap)}` : `WIDTH=${mm(item.width + gap)}`;
      warn(
        plan,
        "WARDROBE_WALL_GAP",
        `${capitalize(describeFurniture(item))} stops ${mm(gap)} short of the wall on its ${endWord(item.side, end)} side, a slot too narrow to use. Run it to the wall with ${fix}, or leave at least ${mm(WARDROBE_WALL_GAP)}.`,
        item.location,
        { ...piecePlace(item), areas: [counterClockwise(slot)] }
      );
    }
  }
  // Kitchen units stand in a closed run: a slot beside one, too narrow to use, is dirt nobody reaches. Measured from each end
  // to the nearest wall, wardrobe or other unit, across the piece's depth but for its corners. Said once for two units.
  const kitchens = new Set(plan.furniture.filter(({ type }) => type === "COOKTOP" || type === "OVEN").map(({ room }) => compoundOf(room)));
  const slotted = new Set<string>();
  for (const item of plan.furniture) {
    if (!unit(item) || !kitchens.has(compoundOf(item.room)) || item.padding > UNIT_AT_WALL) continue;
    const [origin, alongEnd] = item.footprint as [Point, Point];
    const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
    const alongOf = (point: Point): number => (point.x - origin.x) * along.x + (point.y - origin.y) * along.y;
    const [near, far] = [Math.min(UNIT_GAP_EDGE, item.depth / 4), item.depth - Math.min(UNIT_GAP_EDGE, item.depth / 4)];
    const neighbours = plan.furniture.filter((other) => other !== item && !other.setInto && !WALL_HUNG.includes(other.type) && (other.storey ?? "") === (item.storey ?? ""));
    for (const end of ["START", "END"] as const) {
      const outward = (a: number): number => end === "START" ? -a : a - item.width;
      const strip = end === "START" ? localRectangle(item, -UNIT_GAP, near, 1, far) : localRectangle(item, item.width - 1, near, item.width + UNIT_GAP, far);
      const reach = (areas: Point[][]): number => Math.min(...areas.map((area) => intersection(strip, area)).filter((part) => part.length >= 3 && Math.abs(signedArea(part)) > 100).flat().map((point) => outward(alongOf(point))));
      const beside = [...besideWalls.map((wall) => ({ gap: reach([wall]), piece: undefined })), ...neighbours.map((piece) => ({ gap: reach(occupied(piece)), piece }))]
        .filter(({ gap }) => Number.isFinite(gap)).sort((a, b) => a.gap - b.gap)[0];
      if (!beside || beside.gap <= UNIT_GAP_MIN || beside.gap >= UNIT_GAP) continue;
      const { gap, piece } = beside;
      // A plant, a table or a bed beside a run is no part of it.
      if (piece && !unit(piece) && piece.type !== "WARDROBE") continue;
      if ((item.type === "FRIDGE" || piece?.type === "FRIDGE") && gap <= FRIDGE_AIR + EPSILON) continue;
      const pair = piece ? [item, piece].map((one) => plan.furniture.indexOf(one)).sort((a, b) => a - b).join(":") : "";
      if (piece && slotted.has(pair)) continue;
      slotted.add(pair);
      // Where a merged room goes on past the start of the member's own wall, no offset of the member's says it.
      const outside = end === "START" && item.offset - gap < -EPSILON;
      const wider = end === "END" ? ` with WIDTH=${mm(item.width + gap)}` : outside ? `, ${mm(gap)} longer at its ${endWord(item.side, end)} end` : ` with OFFSET=${mm(item.offset - gap)} WIDTH=${mm(item.width + gap)}`;
      const moved = outside ? `by ${mm(gap)}` : `with OFFSET=${mm(item.offset + (end === "START" ? -gap : gap))}`;
      // Round the corner, on the wall beside, it is the cabinet's front that stops short, not its end.
      const across = (one: ResolvedFurniture): string => (one.side === "LEFT" || one.side === "RIGHT") === (item.side === "LEFT" || item.side === "RIGHT") ? "wider" : "deeper";
      const what = piece ? describeFurniture(piece, item) : `the wall on its ${endWord(item.side, end)} side`;
      const fix = item.type === "CABINET" && !item.unitCorner ? `Run it on${wider}`
        : `${piece?.type === "CABINET" && !piece.unitCorner ? `Make that cabinet ${mm(gap)} ${across(piece)}, or move` : "Move"} the ${pieceWord(item)} up ${moved}`;
      // A piece in a run brings the run with it: the slot would only move to its other end.
      const behind = end === "START" ? localRectangle(item, item.width - 1, near, item.width + UNIT_GAP_MIN, far) : localRectangle(item, -UNIT_GAP_MIN, near, 1, far);
      const next = item.type === "CABINET" && !item.unitCorner || piece?.type === "CABINET" && !piece.unitCorner ? undefined
        : neighbours.find((other) => other !== piece && unit(other) && occupied(other).some((area) => Math.abs(signedArea(intersection(behind, area))) > 100));
      const withRun = !next ? "" : next.type === "CABINET" && !next.unitCorner ? `, and make the cabinet on its other side ${mm(gap)} ${across(next)}` : ", and the run beside it with it";
      const slot = end === "START" ? localRectangle(item, -gap, 0, 0, item.depth) : localRectangle(item, item.width, 0, item.width + gap, item.depth);
      warn(plan, "UNIT_GAP", `${capitalize(describeFurniture(item))} stops ${mm(gap)} short of ${what}, a slot too narrow to use. ${fix}${withRun}, or leave at least ${mm(UNIT_GAP)}.`, item.location, { ...piecePlace(item), areas: [counterClockwise(slot)] });
    }
  }
  // A corner shower or bath is entered across the room's corner, and a corner fireplace, unit, basin or desk faces across it,
  // so it must stand in one: its back against its wall and its corner end against the wall beside it.
  for (const item of plan.furniture) {
    const hearth = item.fireplace?.type === "CORNER" ? item.fireplace : undefined;
    const { shape, at: end } = item.enclosure ?? item.corner ?? (hearth ? { shape: "CORNER", at: hearth.at } : item.unitCorner ? { shape: "CORNER", at: item.unitCorner } : item.desktop?.at && item.desktop.reach === undefined ? { shape: "CORNER", at: item.desktop.at } : {});
    if (!shape || !end || shape === "WALK_IN") continue;
    // A fireplace may stand against its chimney's breast.
    const cornerWalls = hearth ? [...standingWalls, ...(plan.shafts ?? []).filter((shaft) => shaft.type === "CHIMNEY").map((shaft) => shaft.footprint)] : standingWalls;
    const problems: string[] = [];
    // Its back may be to a partition instead of its wall.
    const backed = cornerWalls.some((wall) => overlapArea(wall, localRectangle(item, 0, -2, item.width, 0)) > item.width);
    if (item.padding > 1 && !backed) problems.push(`it stands ${mm(item.padding)} off its wall; remove PADDING`);
    const [origin, alongEnd] = item.footprint as [Point, Point];
    const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
    const outward = (point: Point): number => {
      const a = (point.x - origin.x) * along.x + (point.y - origin.y) * along.y;
      return end === "START" ? -a : a - item.width;
    };
    const reach = 5000;
    const strip = end === "START" ? localRectangle(item, -reach, 0, 0, item.depth) : localRectangle(item, item.width, 0, item.width + reach, item.depth);
    let gap = Infinity;
    for (const wall of cornerWalls) {
      const overlap = intersection(strip, wall);
      if (overlap.length < 3 || Math.abs(signedArea(overlap)) <= 100) continue;
      gap = Math.min(gap, ...overlap.map(outward));
    }
    const endName = `${endWord(item.side, end)} end`;
    if (gap === Infinity) problems.push(`no wall stands beside its ${endName}; put that end where ${item.wall} meets another wall`);
    else if (gap > 1) problems.push(`its ${endName} stops ${mm(gap)} short of the wall beside it; use OFFSET=${mm(end === "START" ? item.offset - gap : item.offset + gap)}`);
    if (problems.length === 0 && (!item.rotate || backed)) continue;
    // Only a desk turns: its OFFSET is along the wall it was placed from, so no number for that sets it right.
    if (item.rotate) problems.splice(0, problems.length, `with ROTATE=${item.rotate} its back and its ${endAsDrawn(item, end)} end are not both against walls; remove ROTATE, and write it on a wall with CORNER at the end in the corner`);
    warn(
      plan,
      hearth ? "FIREPLACE_NOT_IN_CORNER" : item.type === "CABINET" ? "CABINET_NOT_IN_CORNER" : item.type === "SINK" ? "SINK_NOT_IN_CORNER" : item.type === "DESK" ? "DESK_NOT_IN_CORNER" : item.corner ? "BATH_NOT_IN_CORNER" : "SHOWER_NOT_IN_CORNER",
      `${capitalize(describeFurniture(item))} does not stand in a corner of the room: ${problems.join(", and ")}.${item.rotate ? "" : ` (CORNER=${end} puts the corner at its ${endWord(item.side, end)} end.)`}`,
      item.location
    );
  }
  for (const opening of openings) {
    if (!opening.curtains) continue;
    for (const item of standing) {
      if (overlapOf([opening.curtains], occupied(item)) > OVERLAP_TOLERANCE) {
        warn(plan, "CURTAINS_BLOCKED", `${capitalize(partIn(item, [opening.curtains]))} stands where the curtains of ${describeOpening(opening, item)} hang. They take ${mm(CURTAIN_DEPTH)} from the wall and run ${mm(CURTAIN_STACK)} past each side of the window.`, item.location, { ...piecePlace(item), areas: overlapsOf([opening.curtains], occupied(item)) });
      }
    }
  }
  for (const opening of openings) {
    for (const partition of opening.curtains ? partitions : []) {
      if (overlapArea(opening.curtains!, partition.footprint) <= OVERLAP_TOLERANCE / 10 || (opening.clearance ?? []).some(({ area }) => !clearsWindow(partition, opening) && overlapArea(area, partition.footprint) > OVERLAP_TOLERANCE / 10)) continue;
      warn(plan, "CURTAINS_BLOCKED", `${capitalize(describePartition(partition))} stands where the curtains of ${describeOpening(opening)} hang. They take ${mm(CURTAIN_DEPTH)} from the wall and run ${mm(CURTAIN_STACK)} past each side of the window. Move the partition clear of them, or leave out CURTAINS.`, partition.location, { storey: partition.storey, areas: [intersection(opening.curtains!, partition.footprint)], outlines: mergeAreas([partition.footprint]) });
    }
  }
  for (let first = 0; first < swings.length; first += 1) {
    for (let second = first + 1; second < swings.length; second += 1) {
      const a = swings[first]!;
      const b = swings[second]!;
      // A pair's two leaves meet in the middle of their window; they never swing into each other.
      if (a.opening === b.opening) continue;
      const area = overlapArea(a.area, b.area);
      if (area > OVERLAP_TOLERANCE) {
        warn(plan, "DOOR_SWINGS_COLLIDE", `${capitalize(describeOpening(b.opening))} and ${describeOpening(a.opening)} hit each other when they open. Move one of them, or change its HINGE or OPENING.`, b.opening.location, { storey: b.opening.storey, areas: [intersection(a.area, b.area)] });
      }
    }
  }
  // A leaf standing open in front of another doorway shuts it off. Two that swing into the same floor are said above.
  // Only a door between two rooms is left standing open: one to the outside or a terrace is shut behind you.
  const indoors = (opening: ResolvedOpening): boolean => opening.type === "DOOR" && (connectionFor(opening)?.rooms ?? [OUTSIDE])
    .every((name) => name !== OUTSIDE && spaces.find((space) => space.name === name)?.type !== "TERRACE");
  for (const swing of swings.filter(({ opening }) => indoors(opening))) {
    for (const { doorway, covered, clear, away, area } of doorwaysBehind(swing)) {
      const { opening } = swing;
      const other = opening.hinge === "LEFT" ? "RIGHT" : "LEFT";
      // On its other jamb the leaf must clear every doorway and every other leaf.
      const rehung = opening.leaves === 2 ? [] : sweepsFor(plan, { ...opening, hinge: other }, hostsOf(opening), swing.swingsInto);
      const turns = rehung.length > 0 && rehung.every((leaf) => doorwaysBehind(leaf).length === 0
        && !swings.some((sweep) => sweep.opening !== opening && overlapArea(sweep.area, leaf.area) > OVERLAP_TOLERANCE));
      const fix = turns ? `Write HINGE=${other} to hang it on the other side` : "Swing it into the other room, or move one of them";
      warn(plan, "DOOR_BLOCKS_DOORWAY", `${capitalize(describeOpening(opening))} blocks ${describeOpening(doorway)} when it stands open: it covers ${mm(covered)} of the ${mm(clear)} you walk through, ${mm(away)} from the wall. ${fix}, or write TYPE=POCKET or TYPE=SLIDING.`, opening.location, { storey: opening.storey, areas: [area], outlines: [openingOutline(doorway)] });
    }
  }
  // A door may not open into a partition. Said once: not of one its landing has already named.
  for (const partition of partitions) {
    for (const opening of openings) {
      const hit = (area: Point[]): boolean => overlapArea(partition.footprint, area) > OVERLAP_TOLERANCE / 10;
      if (opening.type === "WINDOW" || inLandings.has(`${partition.location.line}@${opening.location.line}`)) continue;
      const leaves = swings.filter((leaf) => leaf.opening === opening && hit(leaf.area));
      if (leaves.length === 0) continue;
      warn(plan, "CLEARANCE_BLOCKED", `${capitalize(describePartition(partition))} stands where ${describeOpening(opening)} swings open. Move the partition or make it shorter, or let the door open the other way.`, opening.location, { storey: opening.storey, areas: mergeAreas(leaves.map((leaf) => intersection(partition.footprint, leaf.area))), outlines: mergeAreas([partition.footprint]) });
    }
  }
  // A window's own clearance is on the floor of its room. Outside, a wall on a terrace takes its light and its view too.
  for (const opening of openings) {
    if (opening.type !== "WINDOW" || !partitions.some(({ outside }) => outside)) continue;
    const inward = openingInward(opening);
    const strips = [[opening.faces.outside, -1], [opening.faces.inside, 1]].map(([face, sign]) => {
      const out = (point: Point, d: number): Point => ({ x: point.x + inward.x * sign! * d, y: point.y + inward.y * sign! * d });
      return {
        area: counterClockwise([out(opening.start, face!), out(opening.end, face!), out(opening.end, face! + WINDOW_CLEARANCE), out(opening.start, face! + WINDOW_CLEARANCE)]),
        from: (points: readonly Point[]): number => Math.min(...points.map((point) => ((point.x - opening.start.x) * inward.x + (point.y - opening.start.y) * inward.y) * sign! - face!))
      };
    });
    for (const partition of partitions) {
      if (!partition.outside || clearsWindow(partition, opening) || (opening.clearance ?? []).some(({ area }) => overlapArea(area, partition.footprint) > OVERLAP_TOLERANCE / 10)) continue;
      const strip = strips.find(({ area }) => overlapArea(area, partition.footprint) > OVERLAP_TOLERANCE / 10);
      if (!strip) continue;
      // Along the window's wall, past either end of it, as far as the terrace goes.
      const horizontal = opening.side === "TOP" || opening.side === "BOTTOM";
      const box = partitionBox(partition);
      const [low, high, from, to] = horizontal
        ? [Math.min(opening.start.x, opening.end.x), Math.max(opening.start.x, opening.end.x), box.minX, box.maxX]
        : [Math.min(opening.start.y, opening.end.y), Math.max(opening.start.y, opening.end.y), box.minY, box.maxY];
      const along = (partition.side === "TOP" || partition.side === "BOTTOM") === horizontal;
      const ground = index.members(index.root(partition.room)?.name ?? partition.room);
      const places = opening.side === "DIAGONAL" ? [] : [low - to, high - from].flatMap((by) => {
        const moved = partition.footprint.map((point) => (horizontal ? { x: point.x + by, y: point.y } : { x: point.x, y: point.y + by }));
        const value = along ? partition.offset + by : partition.padding + (partition.side === "LEFT" || partition.side === "BOTTOM" ? by : -by);
        return value >= -EPSILON && moved.every((point) => ground.some((terrace) => terrace.outline && outlineHolds(terrace.outline, point, 1))) ? [`${along ? "OFFSET" : "PADDING"}=${mm(Math.max(0, value))}`] : [];
      });
      const gap = strip.from(partition.footprint);
      warn(plan, "CLEARANCE_BLOCKED", `${capitalize(describePartition(partition))} stands in front of ${describeOpening(opening)}, outside it${gap > 10 ? `, ${mm(gap)} away` : ""}. Keep ${mm(WINDOW_CLEARANCE)} free there for its light and view: ${places.length > 0 ? `write ${places.join(" or ")} on the partition` : "move the partition or make it shorter"}${opening.tall ? "" : `, or make it at most ${mm(LOW_PARTITION)} high with HEIGHT`}.`, partition.location, { storey: partition.storey, areas: [intersection(strip.area, partition.footprint)], outlines: mergeAreas([partition.footprint]) });
    }
  }
  // A bathroom's door that opens into a hall is in the way there only when its leaf leaves too little of the hall to walk
  // past, stands in the way to another door or shares its floor with another leaf.
  const said = new Set<ResolvedOpening>();
  for (const { connection, warn: say } of hallDoors) {
    const leaves = swings.filter(({ opening }) => opening.location.line === connection.location.line && opening.location.column === connection.location.column);
    const passing = Math.min(...leaves.map(leftToPass));
    const crossed = leaves.map((swing) => doorwayCrossed(swing)).find((doorway) => doorway !== undefined);
    const shared = swings.find((other) => leaves.some((swing) => other.opening !== swing.opening && other.swingsInto === swing.swingsInto && overlapArea(other.area, swing.area) > OVERLAP_TOLERANCE / 10));
    const why = passing < HALL_PASS_MIN ? `leaves only ${mm(Math.max(0, passing))} to walk past when it stands open (at least ${mm(HALL_PASS_MIN)})`
      : shared ? `swings over the same floor as ${describeOpening(shared.opening)}`
        : crossed ? `swings across the way to ${describeOpening(crossed)}` : undefined;
    if (why === undefined) continue;
    say(why);
    for (const { opening } of leaves) said.add(opening);
  }
  // A leaf that swings across the foot of a stair meets whoever comes down it.
  for (const swing of swings) {
    const { opening } = swing;
    if (said.has(opening) || plan.diagnostics.some(({ code, location }) => code === "DOOR_INTO_CORRIDOR" && location?.line === opening.location.line && location.column === opening.location.column)) continue;
    for (const stair of plan.stairs ?? []) {
      if (stair.stair?.part !== "BOTTOM" || (stair.storey ?? "") !== (opening.storey ?? "")) continue;
      const swept = footSwept(stair, swing);
      if (!swept) continue;
      said.add(opening);
      warn(plan, "DOOR_AT_STAIR", `${capitalize(describeOpening(opening))} swings across the foot of ${index.label(stair.name)}, where it meets whoever comes down: keep ${mm(STAIR_FOOT_CLEAR)} before the first step clear of it. Make it open the other way, hang it on its other side with HINGE, or move it.`, opening.location, { storey: opening.storey, areas: [counterClockwise(swept)] });
      break;
    }
  }
  // A HINGE written on the side away from a corner; without one, the door was hung from the corner's side above.
  for (const swing of swings) {
    if (!swing.opening.hingeWritten) continue;
    const rehang = rehung(swing);
    // A wall near its hinges folds the leaf back out of the way on that side as well.
    if (!rehang || rehang.hingeGap < DOOR_CORNER_GAP) continue;
    warn(plan, "DOOR_HINGE_SIDE", `${capitalize(describeOpening(swing.opening))} has its handle ${mm(rehang.handleGap)} from the wall beside it, so when it stands open its leaf sticks out into ${index.label(swing.swingsInto)}, with a pocket behind it that nobody can use. Write HINGE=${rehang.hinge} to hang it from the side by that wall, where it folds back flat against it.`, swing.opening.location, { storey: swing.opening.storey, areas: [counterClockwise(swing.area)] });
  }
  // The same door written in both of its rooms, or twice in one, at the very same place: one of the two says nothing.
  const written = new Map<string, ResolvedOpening>();
  for (const opening of plan.openings) {
    if (opening.inferred) continue;
    const before = written.get(placeOf(opening));
    if (!before) written.set(placeOf(opening), opening);
    else if (before.location.line !== opening.location.line) {
      const what = opening.type === "WINDOW" || before.component === opening.component ? describeOpening(opening) : `the ${opening.type === "DOOR" ? "door" : "opening"} between ${index.label(before.component)} and ${index.label(opening.component)}`;
      const why = opening.type !== "WINDOW" && before.component !== opening.component ? ` ${opening.type === "DOOR" ? "A door" : "An opening"} in the wall between two rooms belongs to both, so it is written in one of them.` : "";
      warn(plan, "OPENINGS_OVERLAP", `${capitalize(what)} is written twice at the same place, here and on line ${before.location.line}.${why} Remove one of the two.`, opening.location, { ...openingPlace(opening, before), areas: [openingOutline(opening)] });
    }
  }
  for (let first = 0; first < openings.length; first += 1) {
    for (let second = first + 1; second < openings.length; second += 1) {
      const a = openings[first]!;
      const b = openings[second]!;
      const span = spanAlong(a, b);
      if (!span) continue;
      const shared = Math.min(a.width, span[1]) - Math.max(0, span[0]);
      if (shared <= 1) continue;
      const window = a.type === "WINDOW" ? a : b.type === "WINDOW" ? b : undefined;
      const other = window === a ? b : a;
      if (window && window !== other && other.inWindow === window.location.line) continue;
      const fix = window && other.type !== "WINDOW" ? ` ${intoWindow(plan, window, other)}` : "";
      warn(plan, "OPENINGS_OVERLAP", `${capitalize(describeOpening(b))} overlaps ${describeOpening(a)} by ${mm(shared)}.${fix || " Move one of them."}`, b.location, { ...openingPlace(b, a), areas: [intersection(openingOutline(a), openingOutline(b))] });
    }
  }

  // --- a bed's head against a window ---
  for (const item of plan.furniture) {
    if (item.type !== "BED") continue;
    const local = frameOf(item);
    // The windows in the wall at its head: parallel to its back, and that wall's face at most BED_HEAD_GAP behind it.
    // Each as the stretch of the bed's frame it runs along, from 0 at the bed's start.
    const behind = openings.filter((opening) => opening.type === "WINDOW" && (opening.storey ?? "") === (item.storey ?? "")).flatMap((opening) => {
      const [start, end] = [local(opening.start), local(opening.end)];
      // The wall's face on the bed's side: the window's own room's, or the other.
      const face = index.root(opening.component)?.name === index.root(item.room)?.name ? opening.faces.inside : opening.faces.outside;
      if (Math.abs(start.d - end.d) > 1 || start.d > EPSILON || -start.d > face + BED_HEAD_GAP) return [];
      return [{ opening, a0: Math.min(start.a, end.a), a1: Math.max(start.a, end.a) }];
    });
    const across = (from: number, window: { a0: number; a1: number }): number => Math.min(window.a1, from + item.width) - Math.max(window.a0, from);
    const hit = behind.filter((window) => across(0, window) > BED_WINDOW_OVERLAP).sort((a, b) => across(0, b) - across(0, a))[0];
    if (!hit) continue;
    // The least move along the wall, either way, that clears every window there and leaves the bed standing.
    const moves: string[] = [];
    for (const sign of [-1, 1]) {
      for (let step = 10; step <= MOVE_LIMIT; step += 10) {
        const by = sign * step;
        if (item.offset + by < -EPSILON) break;
        if (behind.some((window) => across(by, window) > BED_WINDOW_OVERLAP) || !fits(item, by, 0)) continue;
        moves.push(`${step}:OFFSET=${mm(item.offset + by)}`);
        break;
      }
    }
    const offsets = moves.sort((a, b) => Number(a.split(":")[0]) - Number(b.split(":")[0])).map((move) => move.split(":")[1]!);
    // Or another wall of a plain rectangular room, with no opening in it and long enough for the bed and its nightstands.
    const root = index.root(item.room);
    const sides = (["TOP", "BOTTOM", "LEFT", "RIGHT"] as const).filter((side) => {
      if (!root || side === item.side || root.half || index.members(root.name).length > 1) return false;
      const length = root.wallLengths?.[side] ?? 0;
      const across = root.wallLengths?.[side === "TOP" || side === "BOTTOM" ? "LEFT" : "TOP"] ?? 0;
      const { minX, maxX, minY, maxY } = root.bounds;
      const line = side === "TOP" ? maxY : side === "BOTTOM" ? minY : side === "LEFT" ? minX : maxX;
      const onSide = (opening: ResolvedOpening): boolean => {
        const middle = center([opening.start, opening.end]);
        return side === "TOP" || side === "BOTTOM"
          ? Math.abs(middle.y - line) <= opening.wallThickness && middle.x > minX - EPSILON && middle.x < maxX + EPSILON
          : Math.abs(middle.x - line) <= opening.wallThickness && middle.y > minY - EPSILON && middle.y < maxY + EPSILON;
      };
      return length + EPSILON >= item.width + (item.nightstands?.length ?? 0) * NIGHTSTAND_WIDTH && across + EPSILON >= item.depth + (item.footBench?.depth ?? 0) + BED_FOOT_ROOM
        && !openings.some((opening) => (opening.storey ?? "") === (item.storey ?? "") && onSide(opening));
    }).map((side) => `${root!.name}_${side}`);
    const ways = [
      offsets.length > 0 ? `move it along the wall: ${offsets.join(" or ")}` : "",
      sides.length > 0 ? `stand it against a wall with no window or door: ${listed(sides.map((side) => `WALL=${side}`), "or")}` : ""
    ].filter(Boolean);
    const window = hit.opening;
    if (item.rotate) {
      warn(plan, "BED_HEAD_AT_WINDOW", `${capitalize(describeFurniture(item))} has its head against ${describeOpening(window)}, once turned by ROTATE=${item.rotate}. A head under a window lies in the cold and the draught off the glass, and the window is hard to reach to open, shut or curtain. Turn it another way, or move it to a wall without a window.`, item.location, { ...piecePlace(item), outlines: [...pieceOutline(item), openingOutline(window)] });
      continue;
    }
    const fix = ways.length > 0 ? `${capitalize(ways.join(", or "))}.` : "Move it to a wall without a window, or move the window.";
    warn(
      plan,
      "BED_HEAD_AT_WINDOW",
      `${capitalize(describeFurniture(item))} has its head against ${describeOpening(window)}: along ${item.wall} the window runs ${mm(item.offset + hit.a0)}-${mm(item.offset + hit.a1)}, and the bed ${mm(item.offset)}-${mm(item.offset + item.width)}. A head under a window lies in the cold and the draught off the glass, and the window is hard to reach to open, shut or curtain. ${fix}`,
      item.location,
      { ...piecePlace(item), outlines: [...pieceOutline(item), openingOutline(window)] }
    );
  }

  // --- a cot by a window ---
  for (const item of plan.furniture) {
    if (item.type !== "COT") continue;
    const root = index.root(item.room);
    const windows = openings.filter((opening) => opening.type === "WINDOW" && (opening.storey ?? "") === (item.storey ?? "") && index.root(opening.component) === root)
      .map((opening) => ({ opening, area: openingOutline(opening) }));
    const nearest = (by: number): { opening: ResolvedOpening; gap: number } | undefined => {
      const moved = mover(item, by, 0)(item.footprint);
      return windows.map(({ opening, area }) => ({ opening, gap: polygonDistance(moved, area) })).filter(({ gap }) => gap < COT_WINDOW_GAP - 1).sort((a, b) => a.gap - b.gap)[0];
    };
    const hit = nearest(0);
    if (!hit) continue;
    // The least move along its wall, either way, that clears every window and leaves the cot standing.
    const moves = [-1, 1].flatMap((sign) => {
      for (let step = 10; step <= MOVE_LIMIT && item.offset + sign * step >= -EPSILON; step += 10) {
        if (!nearest(sign * step) && fits(item, sign * step, 0)) return [{ step, offset: item.offset + sign * step }];
      }
      return [];
    }).sort((a, b) => a.step - b.step);
    const fix = moves.length > 0 ? `Move it along the wall: ${moves.map(({ offset }) => `OFFSET=${mm(offset)}`).join(" or ")}.` : `Move it to a wall ${mm(COT_WINDOW_GAP)} or more from every window.`;
    warn(
      plan,
      "COT_AT_WINDOW",
      `${capitalize(describeFurniture(item))} stands ${hit.gap > 10 ? `${mm(hit.gap)} from` : "right against"} ${describeOpening(hit.opening, item)}. The sun through it can overheat a baby, and the cords of its blinds and curtains must stay out of reach. ${fix}`,
      item.location,
      { ...piecePlace(item), outlines: [...pieceOutline(item), openingOutline(hit.opening)] }
    );
  }

  // --- empty cells enclosed by rooms ---
  if (!land) checkWays();

  if (plan.grid) {
    const columns = plan.grid.x.length - 1;
    const rows = plan.grid.y.length - 1;
    const covered = (column: number, row: number): boolean => index.spaces.some((room) => room.x[0] <= column && room.x[1] > column && room.y[0] <= row && room.y[1] > row);
    const open = new Set<string>();
    const pending: Array<[number, number]> = [];
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        if ((column === 0 || row === 0 || column === columns - 1 || row === rows - 1) && !covered(column, row)) {
          open.add(`${column}:${row}`);
          pending.push([column, row]);
        }
      }
    }
    while (pending.length > 0) {
      const [column, row] = pending.pop()!;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nc = column + dc;
        const nr = row + dr;
        if (nc < 0 || nr < 0 || nc >= columns || nr >= rows || open.has(`${nc}:${nr}`) || covered(nc, nr)) continue;
        open.add(`${nc}:${nr}`);
        pending.push([nc, nr]);
      }
    }
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        if (covered(column, row) || open.has(`${column}:${row}`)) continue;
        const area = (plan.grid.x[column + 1]! - plan.grid.x[column]!) * (plan.grid.y[row + 1]! - plan.grid.y[row]!);
        const where = plan.storeys?.length === 1 ? ` on storey ${plan.storeys[0]!.name}` : "";
        warn(plan, "ENCLOSED_EMPTY_CELL", `${sqm(area)} of floor between the rooms belongs to no room: grid cell X=${rangeLabel(plan.grid, "X", [column, column + 1])} Y=${rangeLabel(plan.grid, "Y", [row, row + 1])}${where}. Add a ROOM there, or MERGE it into one beside it.`, gridLocation, {
          storey: plan.storeys?.length === 1 ? plan.storeys[0]!.name : undefined,
          areas: [rectangle(plan.grid.x[column]!, plan.grid.y[row]!, plan.grid.x[column + 1]!, plan.grid.y[row + 1]!)]
        });
      }
    }
  }

  /** A gap too narrow to get through on the only way to a place in a room (ways.ts), unless a warning above is about the same gap. */
  function checkWays(): void {
    const stairs = openings.filter((opening) => connectionFor(opening)?.rooms.some((name) => index.typeOf(name) === "STAIR"));
    // Someone comes in by the front door, or up or down the stairs on any other storey.
    const doors = (plan.storeys?.[0]?.elevation ?? 0) === 0 ? waysIn(plan, index).sort((a, b) => a.rank - b.rank) : [];
    const front = openings.filter((opening) => doors.some(({ rank, line }) => rank === doors[0]!.rank && line === opening.location.line));
    const built = posts.filter(({ column, shaft, partition }) => column || shaft || partition).map(({ area, describe }) => ({ shape: area, describe }));
    const { blocked, opens } = waysOf(plan, { openings, from: front.length > 0 ? front : stairs, built });
    const said = plan.diagnostics.filter(({ code }) => /^(CLEARANCE_|FURNITURE_|COFFEE_|DOOR_|SLIDING_)/.test(code)).flatMap(({ place }) => place?.areas ?? []);
    const nameOf = ({ item, opening, where }: Place, beside?: ResolvedFurniture): string => !item ? describeOpening(opening!, beside)
      : item.type === "TABLE" ? `the chairs on ${edgeOf(item, where, beside)}` : item.stools?.side === where ? `the stools at ${describeFurniture(item, beside)}`
        : where === "FRONT" && !item.otherWing ? describeFurniture(item, beside) : edgeOf(item, where, beside);
    for (const { between: [piece, other], gap, across, places } of blocked) {
      const line = [...across, across[0]];
      const [xs, ys] = [across.map(({ x }) => x), across.map(({ y }) => y)];
      const spot = rectangle(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1);
      if (said.some((floor) => polygonDistance(line, floor) < 1 || overlapArea(spot, floor) > 0)) continue;
      const second = "type" in other ? other : undefined;
      const least = leastGap(piece, second);
      const body = (item: ResolvedFurniture): Point[][] => [...bodyParts(item), ...attachedParts(item)];
      const far = (a: Point[][], b: Point[][]): number => Math.min(...a.flatMap((p) => b.map((q) => overlapArea(p, q) > 0 ? 0 : polygonDistance(p, q))));
      const altered = (item: ResolvedFurniture, change: (area: Point[]) => Point[], size: { width?: number; depth?: number } = {}): ResolvedFurniture => ({
        ...item, ...size, footprint: change(item.footprint), clearance: item.clearance.map((clearance) => ({ ...clearance, area: change(clearance.area) })), ...(item.outline ? { outline: change(item.outline) } : {})
      });
      type Fix = { by: number; text: string };
      // A piece in the room named already goes by its name alone.
      const known = (item: ResolvedFurniture, beside: ResolvedFurniture): string => describeFurniture(item, index.root(item.room) === index.root(beside.room) ? item : undefined);
      const shortest = (found: Fix[]): Fix | undefined => found.sort((a, b) => a.by - b.by)[0];
      // The shortest move of a piece that leaves room to walk through, or else to get past.
      const moveOf = (item: ResolvedFurniture, rest: Point[][]): Fix | undefined => {
        if (cornerUnitWall(item)) return undefined;
        for (const way of [WALK_THROUGH, least]) {
          const found: Fix[] = [];
          for (const [along, sign] of [[true, 1], [true, -1], [false, 1], [false, -1]] as const) {
            const start = along ? item.offset : item.padding;
            for (let to = (sign > 0 ? Math.floor(start / 10) + 1 : Math.ceil(start / 10) - 1) * 10; to >= 0 && Math.abs(to - start) <= MOVE_LIMIT; to += sign * 10) {
              const [by, out] = along ? [to - start, 0] : [0, to - start];
              const shift = mover(item, by, out);
              if (far(body(item).map(shift), rest) < way || !fits(item, by, out)) continue;
              if (!opens(item, altered(item, shift), places)) continue;
              found.push({ by: Math.abs(to - start), text: placed(item, by, out) });
              break;
            }
          }
          if (found.length > 0) return shortest(found);
        }
        return undefined;
      };
      // Where no move helps, the largest size that does: a plain rectangle made up to a quarter shorter, from either end, or less deep.
      const sizeOf = (item: ResolvedFurniture, rest: Point[][]): Fix | undefined => {
        const smallest = SMALLER[item.type];
        if (!smallest || item.outline || item.shape || item.desktop || item.cutEnds || item.enclosure || item.unitCorner || item.rotate || land) return undefined;
        const at = frameOf(item);
        const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
        const point = (a: number, d: number): Point => ({
          x: origin.x + (alongEnd.x - origin.x) * a / item.width + (inwardEnd.x - origin.x) * d / item.depth, y: origin.y + (alongEnd.y - origin.y) * a / item.width + (inwardEnd.y - origin.y) * d / item.depth
        });
        for (const way of [WALK_THROUGH, least]) {
          const found: Fix[] = [];
          for (const from of ["END", "START", "FAR"] as const) {
            const size = from === "FAR" ? item.depth : item.width;
            const low = Math.max(size * 0.75, smallest[from === "FAR" ? "depth" : "width"]);
            for (let to = Math.ceil(size / 10 - 1) * 10; to >= low; to -= 10) {
              const less = size - to;
              const change = (area: Point[]): Point[] => area.map(at).map(({ a, d }) => from === "FAR" ? point(a, d > 1 ? d - less : d) : from === "END" ? point(a > 1 ? a - less : a, d) : point(a < item.width - 1 ? a + less : a, d));
              const smaller = altered(item, change, from === "FAR" ? { depth: to } : { width: to });
              if (far([smaller.footprint], rest) < way || !opens(item, smaller, places)) continue;
              found.push({ by: less / size, text: from === "FAR" ? `DEPTH at most ${mm(to)}` : from === "END" ? `WIDTH at most ${mm(to)}` : `WIDTH at most ${mm(to)} and OFFSET=${mm(item.offset + less)}` });
              break;
            }
          }
          if (found.length > 0) return shortest(found);
        }
        return undefined;
      };
      const rests = new Map<ResolvedFurniture, Point[][]>([[piece, second ? body(second) : [(other as Built).shape]], ...(second ? [[second, body(piece)] as const] : [])]);
      const both = (fixOf: typeof moveOf): Array<Fix & { item: ResolvedFurniture }> => [...rests].flatMap(([item, rest]) => {
        const fix = fixOf(item, rest);
        return fix ? [{ item, ...fix }] : [];
      }).sort((a, b) => a.by - b.by);
      const moves = both(moveOf).map(({ item, text }, at) => `${at === 0 ? "Move" : "Or move"} ${known(item, piece)}: ${text}.`);
      const sizes = moves.length > 0 ? [] : both(sizeOf).slice(0, 1).map(({ item, text }) => `Make ${known(item, piece)} smaller: ${text}.`);
      // Chairs nobody can reach may be left out, if the table keeps some.
      const table = places[0]!.item;
      const kept = table?.type === "TABLE" && places.every(({ item }) => item === table) ? table.chairs!.filter((side) => places.every(({ where }) => where !== side)) : [];
      if (kept.length > 0) sizes.push(`${moves.length + sizes.length > 0 ? "Or, if" : "If"} nobody sits on that side, write CHAIRS=[${kept.join(",")}].`);
      const fix = [...moves, ...sizes];
      if (fix.length === 0) fix.push(`Free another ${mm(Math.ceil(least - gap))} there: ${second ? "moving either of them" : "moving it"} along its wall or off it does not, so put ${second ? "one of them" : "it"} elsewhere or use a smaller one.`);
      // The room is named once, with the first thing in it.
      const [first, ...others] = places;
      const anchor = first!.item ?? piece;
      const placeNames = [...new Set([nameOf(first!), ...others.map((place) => nameOf(place, anchor))])];
      const more = placeNames.length > 3 ? [...placeNames.slice(0, 2), `${placeNames.length - 2} more places`] : placeNames;
      const who = second ? describeFurniture(second, piece) : (other as Built).describe;
      const which = first!.item ? known(piece, first!.item) : describeFurniture(piece);
      warn(plan, "WAY_BLOCKED", `Nobody can get to ${listed(more)}: the only way there is between ${which} and ${who}, ${gap < 1 ? "which touch" : `and the gap is ${mm(gap)}`}. Leave ${mm(WALK_THROUGH)} to walk through, or at least ${mm(least)} to get past sideways. ${fix.join(" ")}`, piece.location, { storey: piece.storey, outlines: [...pieceOutline(piece), ...(second ? pieceOutline(second) : []), [...across]] });
    }
  }
}

// ---------- grid lines ----------

/** A length written in the unit of the GRID entry it replaces: 4.2m, 420cm, 4200mm or 4200. */
function formatLength(value: number, unit: Scalar["unit"]): string {
  if (unit === "m") return `${Number((value / 1000).toFixed(3))}m`;
  if (unit === "cm") return `${Number((value / 10).toFixed(1))}cm`;
  return `${Math.round(value)}${unit === "mm" ? "mm" : ""}`;
}

/** LINES_X or LINES_Y with line `index` (1 or more) left out: the others keep their positions. */
function withoutLine(entries: Scalar[], index: number): string[] {
  const raws = entries.map((entry) => entry.raw);
  raws.splice(index - 1, 1);
  return raws;
}

/** LINES_X or LINES_Y with line `origin` made the new line 0: the lines before it are dropped and the rest moved down. */
function fromOrigin(entries: Scalar[], lines: number[], origin: number): string[] {
  const shift = lines[origin]!;
  return entries.slice(origin).map((entry, offset) => formatLength(lines[origin + offset + 1]! - shift, entry.unit));
}

/**
 * A grid line on which no space starts or ends draws no wall and bounds nothing: plans converted from drawings or
 * edited by hand keep them. Spaces and columns on every storey count, MERGE members included. BEARING does not: a bearing wall
 * lies on a room edge, so a BEARING index on an unused line marks no wall and is dropped with the line.
 */
function checkGridLines(plan: ResolvedPlan, document: PlanDocument): void {
  const grid = plan.grid;
  const definition = document.definitions.find((candidate) => candidate.kind === "grid");
  const spaces = allSpaces(plan);
  const placed = plan.plans ?? [];
  if (!grid || !definition || spaces.length + placed.length === 0) return;
  const bearings = document.definitions.filter((candidate) => candidate.kind === "bearing");
  const gridLineDefinitions = document.definitions.filter((candidate): candidate is GridLineDefinition => candidate.kind === "gridline");
  for (const axis of ["X", "Y"] as const) {
    const lines = axis === "X" ? grid.x : grid.y;
    // GRID's own lines, by GRID's index, which LINES_X and LINES_Y write; the resolved lines also hold GRIDLINE's.
    const own = ownLines(grid, axis);
    const names = grid.names?.[axis === "X" ? "x" : "y"];
    const named = gridLineDefinitions.filter((candidate) => candidate.axis === axis);
    const entries = axis === "X" ? definition.linesX : definition.linesY;
    const field = `LINES_${axis}`;
    const used = new Set<number>();
    for (const space of spaces) {
      const range = axis === "X" ? space.x : space.y;
      used.add(range[0]);
      used.add(range[1]);
    }
    for (const column of plan.columns ?? []) used.add(axis === "X" ? column.x : column.y);
    // A line that options not picked here stand on is used: a porch only some selections build still needs its line.
    // GRID's index or a GRIDLINE's name, as findLine reads it on the lines every option shares.
    const use = (ref: GridLineRef): void => {
      const index = findLine(grid, axis, ref);
      if (typeof index === "number") used.add(index);
    };
    for (const other of document.unpicked ?? []) {
      if (other.kind === "room" || other.kind === "terrace" || other.kind === "stair" || other.kind === "void") {
        for (const entry of axis === "X" ? other.x : other.y) use(entry);
      } else if (other.kind === "column") use(axis === "X" ? other.x : other.y);
    }
    const lowest = Math.min(...used);
    for (let index = 0; index < lines.length; index += 1) {
      if (used.has(index)) continue;
      const position = m(lines[index]!);
      const [farX, farY] = [grid.x.at(-1)!, grid.y.at(-1)!];
      const [nearX, nearY] = [grid.x[0]!, grid.y[0]!];
      const drawn = { outlines: [axis === "X" ? [{ x: lines[index]!, y: nearY }, { x: lines[index]!, y: farY }] : [{ x: nearX, y: lines[index]! }, { x: farX, y: lines[index]! }]] };
      const label = lineLabel(grid, axis, index);
      const unused = `${axis} line ${label} at ${position}`;
      const bearing = bearings.some((candidate) => (axis === "X" ? candidate.x : candidate.y).some((entry) => findLine(grid, axis, entry) === index))
        ? `, drop ${label} from BEARING ${axis}`
        : "";
      // GRIDLINE lines measured FROM this one move with it, so they need another line to measure from.
      const measured = named.filter((candidate) => candidate.from !== undefined && findLine(grid, axis, candidate.from) === index).map((candidate) => candidate.name);
      const remeasure = measured.length > 0 ? `, and measure GRIDLINE ${measured.join(", ")} from another line` : "";
      const name = names?.[index];
      if (name !== undefined) {
        const gridLine = named.find((candidate) => candidate.name === name)!;
        warn(
          plan,
          "UNUSED_GRID_LINE",
          `${unused} (GRIDLINE ${name}) is the edge of no ROOM, TERRACE, STAIR or VOID. Remove the GRIDLINE NAME=${name} line${bearing}${remeasure}.`,
          gridLine.location,
          drawn
        );
        continue;
      }
      const at = Number(label);
      if (at === 0) {
        const start = names === undefined
          ? `move the grid ${m(lines[lowest]!)} down to start there: write ${field}=[${fromOrigin(entries, own, lowest).join(",")}]${bearing}, and lower every ${axis} index by ${lowest}`
          : `start the grid there: make that line GRID's line 0, and measure the other lines and every GRIDLINE on ${axis} from it${bearing}`;
        warn(
          plan,
          "UNUSED_GRID_LINE",
          `${unused} is the edge of no ROOM, TERRACE, STAIR or VOID; the lowest line used on ${axis} is ${lineLabel(grid, axis, lowest)}, at ${m(lines[lowest]!)}. ` +
            `Line 0 always exists, so ${start}.`,
          grid.location,
          drawn
        );
        continue;
      }
      const above = at < own.length - 1 ? `, and lower every ${axis} index above ${at} by one` : "";
      warn(
        plan,
        "UNUSED_GRID_LINE",
        `${unused} (${entries[at - 1]!.raw} in ${field}) is the edge of no ROOM, TERRACE, STAIR or VOID. ` +
          `Drop it: write ${field}=[${withoutLine(entries, at).join(",")}]${bearing}${above}${remeasure}.`,
        entries[at - 1]!.location,
        drawn
      );
    }
  }
}

/** A column stands on the floor of a room or a terrace, never in a stair's flights or on open ground. */
function checkColumns(part: ResolvedPlan): void {
  const spaces = allSpaces(part);
  for (const column of part.columns ?? []) {
    const shown = capitalize(describeColumn(column, part.grid));
    const stair = part.stairs.find((space) => space.x[0] < column.x && column.x < space.x[1] && space.y[0] < column.y && column.y < space.y[1]);
    if (stair) warn(part, "COLUMN_IN_STAIR", `${shown} stands inside ${stair.name}. Put it on one of the stair's edges, X line ${lineLabel(part.grid!, "X", stair.x[0])} or ${lineLabel(part.grid!, "X", stair.x[1])}, or Y line ${lineLabel(part.grid!, "Y", stair.y[0])} or ${lineLabel(part.grid!, "Y", stair.y[1])}.`, column.location, { storey: column.storey, outlines: [column.outline, ...spaceOutlines(part, stair)] });
    else if (!spaces.some((space) => space.x[0] <= column.x && column.x <= space.x[1] && space.y[0] <= column.y && column.y <= space.y[1])) {
      warn(part, "COLUMN_OUTSIDE", `${shown} stands outside every ROOM, TERRACE and VOID${part.storeys ? ` of ${part.storeys[0]!.name}` : ""}. Move it to a crossing in or on the edge of one, or put a TERRACE round it.`, column.location);
    }
  }
}

/** A partition leaves a way round it: a wall right across is the edge of a room, and a room of its own has a door. */
function checkPartitions(part: ResolvedPlan): void {
  // On a terrace a wall may stand right across: it is walked round over the ground, or there is a door on each side.
  const partitions = (part.partitions ?? []).filter((partition) => !partition.outside);
  if (partitions.length === 0) return;
  const index = indexSpaces(part);
  const solids = [
    ...part.walls.filter((wall) => wall.thickness > 0).map(wallPoints),
    ...(part.columns ?? []).map((column) => column.outline),
    ...(part.shafts ?? []).map((shaft) => shaft.footprint)
  ];
  const rooms = [...new Set(partitions.map((partition) => index.root(partition.room)?.name ?? partition.room))];
  for (const name of rooms) {
    const members = index.members(name);
    const floor = {
      holds: (point: Point): boolean => members.some((member) => spaceContains(member, point)),
      bounds: {
        minX: Math.min(...members.map(({ bounds }) => bounds.minX)), maxX: Math.max(...members.map(({ bounds }) => bounds.maxX)),
        minY: Math.min(...members.map(({ bounds }) => bounds.minY)), maxY: Math.max(...members.map(({ bounds }) => bounds.maxY))
      },
      solids
    };
    let left = partitions.filter((partition) => (index.root(partition.room)?.name ?? partition.room) === name);
    let parts = partsOfFloor(floor, left.map(({ footprint }) => footprint));
    for (const partition of [...left]) {
      if (parts < 2) break;
      const others = left.filter((other) => other !== partition);
      const without = partsOfFloor(floor, others.map(({ footprint }) => footprint));
      if (without >= parts) continue;
      const { near, far } = gapsPast(partition, [...solids, ...others.map(({ footprint }) => footprint)]);
      const out = runsOut(partition);
      const length = out ? partition.depth : partition.width;
      const gap = Math.max(near < PARTITION_WAY ? near : 0, far < PARTITION_WAY ? far : 0);
      // Shorter at its far end, which leaves OFFSET and PADDING as they are.
      const shorter = Math.floor((length - (PARTITION_WAY - Math.min(far, PARTITION_WAY))) / 10) * 10;
      const fix = shorter > 0 && shorter < length
        ? `Leave ${mm(PARTITION_WAY)} past its end: make ${out ? "DEPTH" : "WIDTH"} at most ${mm(shorter)}.`
        : `Leave a way ${mm(PARTITION_WAY)} wide past it: make it shorter, or move it.`;
      const shown = gap < 1 ? "runs right across" : `leaves only ${mm(gap)} past its end in`;
      warn(part, "PARTITION_DIVIDES_ROOM", `${capitalize(describePartition(partition))} ${shown} ${index.label(name)}, with no other way from one part of it to the other. ${fix} For a wall right across, make two rooms that meet on a grid line, with a door or an opening between them.`, partition.location, { storey: partition.storey, outlines: mergeAreas([partition.footprint]) });
      left = others;
      parts = without;
    }
  }
}

/** An apartment's windows onto the building's corridor, and its balconies written as gardens. */
function checkApartment(plan: ResolvedPlan): void {
  if (!plan.apartment) return;
  const index = indexSpaces(plan);
  const names = namesIn(plan, index);
  for (const opening of corridorWindows(plan)) {
    warn(plan, "CORRIDOR_WINDOW", `${capitalize(names.opening(opening))} looks into the building's corridor, not out: the front door is in the same wall, so the corridor runs along it. Move it to a wall with the open air outside, or ${opening.type === "WINDOW" ? "remove it" : "write it without GLASS for a second door to the corridor"}.`, opening.location, openingPlace(opening));
  }
  for (const terrace of gardensInTheAir(plan)) {
    warn(plan, "BALCONY_GARDEN", `${index.label(terrace.name)} is TYPE=GARDEN, a lawn, and it is ${plan.apartment.level} ${plan.apartment.level === 1 ? "storey" : "storeys"} above the ground. Leave out TYPE for a paved balcony and stand each PLANT on it in its pot, or write APARTMENT LEVEL=0 if the apartment is at street level.`, terrace.location, { storey: terrace.storey, outlines: spaceOutlines(plan, terrace) });
  }
}

/**
 * A balcony, a TERRACE above the ground storey, is held by the house up to BALCONY_CANTILEVER out from it. Its floor
 * further out stands on something below: rooms of the storey below it, or a COLUMN there at its outer edge.
 */
function checkBalconies(plan: ResolvedPlan): void {
  const order = (plan.storeys ?? []).map((storey) => storey.name);
  const ground = order.indexOf(groundStorey(plan)?.name ?? "");
  const spaces = allSpaces(plan);
  const index = indexSpaces(plan);
  type Box = ResolvedRoom["bounds"];
  const away = (box: Box, point: Point): number => Math.hypot(Math.max(box.minX - point.x, 0, point.x - box.maxX), Math.max(box.minY - point.y, 0, point.y - box.maxY));
  const within = (box: Box, point: Point, slack = 1): boolean => box.minX - slack <= point.x && point.x <= box.maxX + slack && box.minY - slack <= point.y && point.y <= box.maxY + slack;
  const solid = (space: ResolvedRoom): boolean => space.type !== "TERRACE" && space.type !== "VOID";
  for (const balcony of spaces.filter((space) => space.type === "TERRACE" && space.compound === space.name && order.indexOf(space.storey ?? "") > Math.max(0, ground))) {
    const level = order.indexOf(balcony.storey!);
    // Of a stair the balcony reaches over, the house has the cells the stair keeps.
    const house = spaces.filter((space) => space.storey === balcony.storey && solid(space)).flatMap((space) => space.given?.some(({ room }) => index.byName.get(room)?.type === "TERRACE")
      ? cellsOf(space).filter(([column, row]) => !givenUp(space, column, row)).map(([column, row]) => ({ minX: plan.grid!.x[column]!, maxX: plan.grid!.x[column + 1]!, minY: plan.grid!.y[row]!, maxY: plan.grid!.y[row + 1]! }))
      : [space.bounds]);
    if (house.length === 0) continue;
    const below = order[level - 1]!;
    const under = spaces.filter((space) => space.storey === below && solid(space)).map((space) => space.bounds);
    const members = index.members(balcony.name).map((member) => member.bounds);
    const fromHouse = (point: Point): number => Math.min(...house.map((box) => away(box, point)));
    // The floor more than BALCONY_CANTILEVER out from the house, on a 100mm mesh.
    const out: Point[] = [];
    let depth = 0;
    for (const box of members) {
      const steps = (from: number, to: number): number[] => Array.from({ length: Math.floor((to - from) / 100) + 2 }, (_, step) => Math.min(to, from + step * 100));
      for (const x of steps(box.minX, box.maxX)) {
        for (const y of steps(box.minY, box.maxY)) {
          const reach = fromHouse({ x, y });
          depth = Math.max(depth, reach);
          if (reach > BALCONY_CANTILEVER + 1 && !under.some((room) => within(room, { x, y }))) out.push({ x, y });
        }
      }
    }
    if (out.length === 0) continue;
    // Columns below, in the balcony's outer part, each carrying what lies within BALCONY_CANTILEVER of it along the edge.
    const columns = (plan.columns ?? []).filter((column) => column.storey === below && members.some((box) => within(box, column.at, 300)) && fromHouse(column.at) > BALCONY_CANTILEVER);
    const span = Math.max(...members.map((box) => Math.max(box.maxX - box.minX, box.maxY - box.minY)));
    const carries = (at: Point, point: Point): boolean => Math.hypot(point.x - at.x, point.y - at.y) <= Math.max(BALCONY_CANTILEVER, span / 2) + BALCONY_CANTILEVER;
    const loose = out.filter((point) => !columns.some((column) => carries(column.at, point)));
    if (columns.length > 0 && loose.length === 0) continue;
    // Where columns would stand: the balcony's corners furthest from the house.
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ({
      x: balcony.x[i!]!, y: balcony.y[j!]!,
      at: { x: i ? balcony.bounds.maxX : balcony.bounds.minX, y: j ? balcony.bounds.maxY : balcony.bounds.minY }
    })).filter((corner) => fromHouse(corner.at) >= depth - 1);
    const [onX, onY] = [(at: number): string => lineLabel(plan.grid!, "X", at), (at: number): string => lineLabel(plan.grid!, "Y", at)];
    const label = index.label(balcony.name);
    const reaches = `${label} on ${balcony.storey} reaches ${mm(depth)} out from the house with nothing under its outer edge, and a balcony held by the house alone reaches at most ${mm(BALCONY_CANTILEVER)}.`;
    const others = `or put a room under it, or make it at most ${mm(BALCONY_CANTILEVER)} deep.`;
    const place = { storey: balcony.storey, outlines: spaceOutlines(plan, balcony) };
    const taken = (at: Point): boolean => (plan.columns ?? []).some((column) => column.storey === below && column.at.x === at.x && column.at.y === at.y);
    // Columns there are not the answer when none of them is that far out, as round a bay or between rooms, when they
    // leave floor uncarried, as under a balcony of several parts, or when one of them stands already.
    if (corners.some((corner) => taken(corner.at)) || loose.some((point) => !corners.some((corner) => carries(corner.at, point)))) {
      const free = (at: Point): boolean => fromHouse(at) > BALCONY_CANTILEVER && !under.some((room) => within(room, at)) && !taken(at);
      const { lines, columns: added, atCorners } = balconyColumns(plan.grid!, index.members(balcony.name), loose, { carries, free, fromHouse });
      const [xs, ys] = [[...new Set(added.map(({ x }) => x))], [...new Set(added.map(({ y }) => y))]];
      const bearing = ys.length <= xs.length ? `BEARING Y=[${ys.join(",")}]` : `BEARING X=[${xs.join(",")}]`;
      const columnsThere = `under its outer ${atCorners ? "corner" : "edge"}${atCorners && added.length > 1 ? "s" : ""} on ${below}, write ${listed(added.map(({ x, y }) => `COLUMN X=${x} Y=${y}`), "and")}, with ${bearing}`;
      const fix = lines.length > 0 ? `Add ${listed(lines, "and")} to the plan, and ${columnsThere}` : capitalize(columnsThere);
      warn(plan, "BALCONY_UNSUPPORTED", `${reaches} ${fix}; ${others}`, balcony.location, place);
      continue;
    }
    const where = corners.map((corner) => `COLUMN X=${onX(corner.x)} Y=${onY(corner.y)}`).join(" and ");
    const line = corners.every((corner) => corner.y === corners[0]!.y) ? `BEARING Y=[${onY(corners[0]!.y)}]` : corners.every((corner) => corner.x === corners[0]!.x) ? `BEARING X=[${onX(corners[0]!.x)}]` : "a line of each in BEARING";
    warn(plan, "BALCONY_UNSUPPORTED", `${reaches} Under ${corners.length > 1 ? "its outer corners" : "its outer corner"} on ${below}, write ${where}, with ${line}; ${others}`, balcony.location, place);
  }
}

/**
 * Where columns carry the floor `loose` of a balcony that columns at its first part's deepest corners do not: under the outer
 * corners of its parts; then where grid lines cross on its edge, the crossing that carries most first; then, where no
 * lines cross, under the deepest floor left along its edge, on grid lines to add. X and Y are lines as the plan writes them.
 */
function balconyColumns(
  grid: ResolvedGrid,
  members: ResolvedRoom[],
  loose: Point[],
  { carries, free, fromHouse }: { carries: (at: Point, point: Point) => boolean; free: (at: Point) => boolean; fromHouse: (at: Point) => number }
): { lines: string[]; columns: Array<{ x: string; y: string }>; atCorners: boolean } {
  // How many of the four quarters round a point are the balcony's floor: one at an outer corner, four inside it.
  const quarters = ({ x, y }: Point): number => [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([i, j]) => members.some(({ bounds }) =>
    bounds.minX < x + i! && x + i! < bounds.maxX && bounds.minY < y + j! && y + j! < bounds.maxY)).length;
  const crossings = grid.y.flatMap((y) => grid.x.map((x) => ({ x, y }))).filter(free);
  const spots = crossings.filter((at) => quarters(at) === 1 && loose.some((point) => carries(at, point)));
  const atCorner = spots.length;
  const edge = crossings.filter((at) => [2, 3].includes(quarters(at)));
  const lines: string[] = [];
  const added: Record<"X" | "Y", Array<{ at: number; name: string }>> = { X: [], Y: [] };
  const names = new Set([...lineNames(grid, "X"), ...lineNames(grid, "Y")]);
  const lineAt = (axis: "X" | "Y", at: number): string => {
    const known = (axis === "X" ? grid.x : grid.y).findIndex((line) => Math.abs(line - at) < 1);
    if (known >= 0) return lineLabel(grid, axis, known);
    const before = added[axis].find((line) => Math.abs(line.at - at) < 1);
    if (before) return before.name;
    let name = "Column";
    for (let count = 2; names.has(name); count += 1) name = `Column${count}`;
    names.add(name);
    added[axis].push({ at, name });
    lines.push(`GRIDLINE NAME=${name} ${axis}=${mm(at)}`);
    return name;
  };
  let left = loose.filter((point) => !spots.some((at) => carries(at, point)));
  while (left.length > 0) {
    const carried = (at: Point): number => left.filter((point) => carries(at, point)).length;
    let spot = edge.filter((at) => carried(at) > 0).sort((a, b) => carried(b) - carried(a) || fromHouse(b) - fromHouse(a))[0];
    if (!spot) {
      // The middle of the deepest floor along the balcony's edge, or inside it once its edge is carried.
      const outer = left.filter((point) => quarters(point) < 4);
      const among = outer.length > 0 ? outer : left;
      const deepest = Math.max(...among.map(fromHouse));
      const deep = among.filter((point) => fromHouse(point) >= deepest - 1);
      const middle = center(deep);
      spot = deep.sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))[0]!;
    }
    const at = spot;
    spots.push(at);
    left = left.filter((point) => !carries(at, point));
  }
  const atCorners = atCorner === spots.length;
  spots.sort((a, b) => a.y - b.y || a.x - b.x);
  return { columns: spots.map((at) => ({ x: lineAt("X", at.x), y: lineAt("Y", at.y) })), lines, atCorners };
}

/**
 * Fireplaces and the shafts they need: a fireplace indoors has a CHIMNEY behind it, on its storey or rising from one
 * below; a chimney or a vent channel stays out of the stairs it would rise through.
 */
function checkFireplaces(part: ResolvedPlan): void {
  const shafts = part.shafts ?? [];
  const storey = part.storeys?.[0]?.name;
  const index = indexSpaces(part);
  const reach = Math.max(part.defaults.outerThickness, part.defaults.bearingThickness) + 50;
  const describeFurniture = namesIn(part, index).piece;
  for (const item of part.furniture) {
    if (item.type !== "FIREPLACE" || index.root(item.room)?.type === "TERRACE") continue;
    if (chimneyOf(item, shafts, reach)) continue;
    const kind = item.fireplace?.type === "CORNER" ? `in the corner at the ${item.fireplace.at} of ${item.wall}` : `on ${item.wall}`;
    const offset = item.fireplace?.type === "CORNER"
      ? item.fireplace.at === "START" ? item.offset : item.offset + item.width - 400
      : item.offset + item.width / 2 - 200;
    const nearest = shafts.filter((shaft) => shaft.type === "CHIMNEY" && shaft.wall === item.wall);
    const hint = nearest.length > 0
      ? ` ${capitalize(describeShaft(nearest[0]!, storey))} is at OFFSET ${mm(nearest[0]!.offset)} to ${mm(nearest[0]!.offset + nearest[0]!.width)}: move the fireplace so its middle is within that.`
      : "";
    warn(part, "FIREPLACE_NO_CHIMNEY", `${capitalize(describeFurniture(item))} ${kind} has no chimney behind it for its flue: its smoke has nowhere to go. Add CHIMNEY WALL=${formatString(item.wall)} OFFSET=${mm(Math.max(0, offset))} WIDTH=400mm behind ${item.fireplace?.type === "CORNER" ? "its corner" : "its middle"}.${hint}`, item.location, piecePlace(item));
  }
  for (const shaft of shafts) {
    for (const stair of part.stairs) {
      const area = overlapArea(shaft.footprint, spaceOutlines(part, stair)[0] ?? rectangle(stair.bounds.minX, stair.bounds.minY, stair.bounds.maxX, stair.bounds.maxY));
      if (area <= OVERLAP_TOLERANCE / 10) continue;
      const word = shaft.type === "CHIMNEY" ? "CHIMNEY" : "VENT";
      warn(part, "SHAFT_IN_STAIR", `${capitalize(describeShaft(shaft, storey))} runs up through ${stair.name}${storey ? ` on ${storey}` : ""}, where its flights or stairwell are. Move the ${word} to a wall clear of the stair, or the stair clear of it.`, shaft.location, { storey, areas: [intersection(shaft.footprint, rectangle(stair.bounds.minX, stair.bounds.minY, stair.bounds.maxX, stair.bounds.maxY))], outlines: [shaft.footprint] });
    }
  }
}

/**
 * A chimney's stack: as high as the rules ask above the roof round it, which beside a higher roof (low on a slope, or
 * by the wall of a storey above) can be more than it stands without stays.
 */
function checkStacks(plan: ResolvedPlan): void {
  for (const { shaft, exit, near, top, least } of shaftStacks(plan)) {
    if (shaft.type !== "CHIMNEY") continue;
    const rise = top - exit;
    if (rise <= STACK_SLENDERNESS * least + 1) continue;
    const width = leastStackWidth(rise);
    const why = near + STACK_ABOVE_NEAR > exit + STACK_ABOVE_EXIT
      ? `the roof within ${m(STACK_NEAR)} of it rises to ${m(near)}, and its top must stand ${mm(STACK_ABOVE_NEAR)} above that`
      : `its top must stand ${mm(STACK_ABOVE_EXIT)} above the roof`;
    warn(plan, "CHIMNEY_STACK_TALL", `${capitalize(describeShaft(shaft))} leaves the roof ${m(exit)} up, and ${why}: ${m(top)}, a stack ${m(rise)} tall, more than ${STACK_SLENDERNESS} times its least width of ${mm(least)} (${m(STACK_SLENDERNESS * least)}) that stands without stays. Move it nearer the ridge, where the roof round it is lower, or make it at least ${mm(width)} each way, its wall counted (WIDTH, and the wall with DEPTH).`, shaft.location, { storey: shaft.storey, outlines: [shaft.footprint] });
  }
}

// ---------- storeys ----------

const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", RIGHT: "LEFT", LEFT: "RIGHT" };

function cellsOf(room: ResolvedRoom): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let column = room.x[0]; column < room.x[1]; column += 1) {
    for (let row = room.y[0]; row < room.y[1]; row += 1) cells.push([column, row]);
  }
  return cells;
}

/** Describes a set of grid cells as compactly as possible: one rectangle when they form one. */
function describeCells(grid: ResolvedGrid, cells: Array<[number, number]>): string {
  const columns = cells.map(([column]) => column);
  const rows = cells.map(([, row]) => row);
  const [x0, x1, y0, y1] = [Math.min(...columns), Math.max(...columns) + 1, Math.min(...rows), Math.max(...rows) + 1];
  const cell = (x: [number, number], y: [number, number]): string => `X=${rangeLabel(grid, "X", x)} Y=${rangeLabel(grid, "Y", y)}`;
  if ((x1 - x0) * (y1 - y0) === cells.length) return cell([x0, x1], [y0, y1]);
  return cells.map(([column, row]) => cell([column, column + 1], [row, row + 1])).join(", ");
}

/**
 * Basement windows' wells: no deeper than WELL_MAX_DEPTH, and clear of the terraces and walkways of the ground storey,
 * of the plot's fence and of each other.
 */
function checkWells(plan: ResolvedPlan): void {
  const wells = plan.openings.filter((opening) => opening.well !== undefined);
  if (wells.length === 0) return;
  const index = indexSpaces(plan);
  const ground = groundStorey(plan)?.name;
  const box = (bounds: { minX: number; maxX: number; minY: number; maxY: number }): Point[] => rectangle(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY);
  const span = (outline: Point[]): string => {
    const xs = outline.map((point) => point.x);
    const ys = outline.map((point) => point.y);
    return `X ${m(Math.min(...xs))} to ${m(Math.max(...xs))}, Y ${m(Math.min(...ys))} to ${m(Math.max(...ys))}`;
  };
  for (const opening of wells) {
    const well = opening.well!;
    const place = { storey: opening.storey, outlines: [well.outline] };
    const storey = plan.storeys!.find((candidate) => candidate.name === opening.storey)!;
    if (well.depth > WELL_MAX_DEPTH + EPSILON) {
      const height = Math.floor((storey.height - (well.depth - WELL_MAX_DEPTH)) / 10) * 10;
      const fix = opening.tall && well.depth - storey.height + height > 0
        ? `Drop TALL, so its sill is higher, or make ${storey.name} lower: HEIGHT=${m(height)} or less.`
        : `Make ${storey.name} lower: HEIGHT=${m(height)} or less.`;
      warn(plan, "WINDOW_WELL_TOO_DEEP", `The window on ${opening.wall} needs a well ${m(well.depth)} deep, from the ground down to its ${opening.tall ? "foot (a TALL window reaches the floor)" : "sill"}: deeper than ${m(WELL_MAX_DEPTH)}, a well lets in little daylight and needs a ladder to climb out of. ${fix}`, opening.location, place);
    }
    const blockers: string[] = [];
    for (const terrace of plan.terraces) {
      if (terrace.storey === ground && overlapArea(well.outline, spaceOutline(terrace)) > OVERLAP_TOLERANCE) blockers.push(`${terrace.terraceType === "CARPORT" ? "the carport" : "the terrace"} ${index.label(terrace.compound)}`);
    }
    for (const other of wells) {
      if (other !== opening && overlapArea(well.outline, other.well!.outline) > OVERLAP_TOLERANCE) blockers.push(`the well of the window on ${other.wall}${other.wall === opening.wall ? ` at OFFSET=${m(other.offset)}` : ""}`);
    }
    if (blockers.length === 0) continue;
    warn(
      plan,
      "WINDOW_WELL_BLOCKED",
      `The well of the window on ${opening.wall} at OFFSET=${m(opening.offset)} runs into ${listed([...new Set(blockers)])}. A window well is a pit open to the sky, ${m(WELL_PROJECTION)} out from the wall's face and ${mm(WELL_MARGIN)} past each side of the window (${span(well.outline)}). Move the window along its wall (OFFSET) or to another wall, or move what is in the way.`,
      opening.location,
      place
    );
  }
}

/** Outside steps that run into something, and furniture standing in a parapet. */
function checkTerraceEdges(plan: ResolvedPlan): void {
  const index = indexSpaces(plan);
  const names = namesIn(plan, index);
  const ground = groundStorey(plan)?.name;
  const steps = plan.steps ?? [];
  const describe = (flight: ResolvedSteps): string => flight.terrace !== undefined
    ? `The STEPS on ${flight.terrace}_${flight.side}`
    : `The steps of ${names.opening(plan.openings.find((opening) => opening.location.line === flight.location.line && !opening.inferred)!)}`;
  const hits = (outline: Point[], shape: Point[]): boolean => overlapArea(outline, shape) > OVERLAP_TOLERANCE;
  for (const [at, flight] of steps.entries()) {
    const blockers: Array<{ name: string; area: Point[] }> = [];
    for (const wall of plan.walls) {
      if (wall.storey !== ground || wall.type !== "OUTER") continue;
      const outline = wallPoints(wall);
      if (hits(flight.outline, outline)) blockers.push({ name: `the wall of ${index.label(wall.rooms.find((name) => index.typeOf(name) !== "TERRACE") ?? wall.rooms[0]!)}`, area: outline });
    }
    for (const terrace of plan.terraces) {
      const piece = terrace.storey === ground ? (terrace.outline?.pieces ?? []).find((outline) => hits(flight.outline, outline)) : undefined;
      if (piece) blockers.push({ name: `${terrace.terraceType === "CARPORT" ? "the carport" : "the terrace"} ${index.label(terrace.compound)}`, area: piece });
    }
    for (const opening of plan.openings) if (opening.well && hits(flight.outline, opening.well.outline)) blockers.push({ name: `the well of the window on ${opening.wall}`, area: opening.well.outline });
    for (const ramp of plan.ramps ?? []) {
      const outline = rampGround(ramp);
      if (hits(flight.outline, outline)) blockers.push({ name: "the ramp down to the basement garage", area: outline });
    }
    // Each pair once, at the later one.
    for (const other of steps.slice(0, at)) if (hits(flight.outline, other.outline)) blockers.push({ name: describe(other).replace(/^The/, "the"), area: other.outline });
    if (blockers.length === 0) continue;
    const reach = Math.abs((flight.outline[0]!.x - flight.start.x) * flight.out.x + (flight.outline[0]!.y - flight.start.y) * flight.out.y);
    warn(
      plan,
      "STEPS_BLOCKED",
      `${describe(flight)} run into ${listed([...new Set(blockers.map(({ name }) => name))])}. They reach ${mm(reach)} out from the edge${flight.landing ? ", their landing counted" : ""}. ${flight.terrace !== undefined ? "Make them narrower with OFFSET and WIDTH, move them along the side or to another one" : "Move the door along its wall, or let it open INWARD"}, or write fewer treads.`,
      flight.location,
      { storey: flight.storey, outlines: [flight.outline], areas: mergeAreas(blockers.map(({ area }) => intersection(flight.outline, area))) }
    );
  }
  for (const flight of steps) {
    if (flight.terrace === undefined) continue;
    const horizontal = flight.side === "TOP" || flight.side === "BOTTOM";
    const [fixed, a, b] = horizontal ? [flight.start.y, flight.start.x, flight.end.x] : [flight.start.x, flight.start.y, flight.end.y];
    const [from, to] = [Math.min(a, b), Math.max(a, b)];
    for (const wall of plan.partitions ?? []) {
      if (!wall.outside || wall.storey !== flight.storey) continue;
      const [span] = wallsAlong({ side: flight.side as WallSide, fixed, from, to }, [wall]);
      if (!span || Math.min(span[1], to) - Math.max(span[0], from) <= 1) continue;
      const [before, after] = [span[0] - from, to - span[1]];
      const left = Math.max(before, after);
      warn(plan, "STEPS_BLOCKED", `${capitalize(describePartition(wall))} stands along the edge the STEPS on ${flight.terrace}_${flight.side} go down from, across ${mm(Math.min(span[1], to) - Math.max(span[0], from))} of their ${mm(to - from)}. ${left >= PARTITION_WAY ? `Keep the steps beside it, ${mm(left)} wide at most, or remove their OFFSET and WIDTH and they leave it out by themselves` : "Put the steps on another side, or make the partition shorter"}.`, flight.location, { storey: flight.storey, outlines: [flight.outline], areas: mergeAreas([wall.footprint]) });
    }
  }
  // What stands on the terrace at the top of its steps: people need a way on and off between the pieces. A table's chairs
  // are pushed in.
  for (const flight of steps) {
    const terrace = flight.terrace === undefined ? undefined : plan.terraces.find(({ name }) => name === flight.terrace);
    if (!terrace) continue;
    const length = Math.hypot(flight.end.x - flight.start.x, flight.end.y - flight.start.y);
    if (length <= EPSILON) continue;
    const along = { x: (flight.end.x - flight.start.x) / length, y: (flight.end.y - flight.start.y) / length };
    const local = (point: Point): [along: number, inward: number] => {
      const [x, y] = [point.x - flight.start.x, point.y - flight.start.y];
      return [x * along.x + y * along.y, -(x * flight.out.x + y * flight.out.y)];
    };
    const floor = (from: number, to: number): Point[] => counterClockwise(([[from, 0], [to, 0], [to, STEPS_CLEAR], [from, STEPS_CLEAR]] as const)
      .map(([a, b]) => ({ x: flight.start.x + along.x * a - flight.out.x * b, y: flight.start.y + along.y * a - flight.out.y * b })));
    const top = floor(0, length);
    const standing = plan.furniture.filter((item) => !WALL_HUNG.includes(item.type) && item.type !== "HOOKS"
      && plan.terraces.some((other) => other.name === item.room && other.compound === terrace.compound && other.storey === terrace.storey))
      .map((item) => ({ item, parts: (item.type === "TABLE" ? [item.outline ?? item.footprint] : occupiedFloor(item)).map((part) => intersection(part, top)).filter((part) => part.length >= 3 && Math.abs(signedArea(part)) > OVERLAP_TOLERANCE / 10) }))
      .filter(({ parts }) => parts.length > 0)
      .map(({ item, parts }) => {
        const points = parts.flat().map(local);
        return { item, parts, from: Math.min(...points.map(([a]) => a)), to: Math.max(...points.map(([a]) => a)), away: Math.min(...points.map(([, b]) => b)) };
      }).sort((a, b) => a.from - b.from);
    if (standing.length === 0) continue;
    let [clear, at] = [0, 0];
    for (const { from, to } of standing) {
      clear = Math.max(clear, from - at);
      at = Math.max(at, to);
    }
    clear = Math.max(clear, length - at);
    const least = Math.min(STEPS_WAY, length);
    // A corner of a piece in a narrow flight's way is stepped past.
    if (clear >= least - STEPS_TOUCH) continue;
    const further = (piece: { item: ResolvedFurniture; away: number }): string => {
      const by = Math.ceil((STEPS_CLEAR - piece.away) / 10) * 10;
      return `${names.piece(piece.item)} ${mm(by)} further in`;
    };
    warn(
      plan,
      "STEPS_BLOCKED",
      `${capitalize(listed(standing.map(({ item }) => names.piece(item))))} ${standing.length === 1 ? "stands" : "stand"} at the top of the STEPS on ${flight.terrace}_${flight.side}, leaving ${clear < 1 ? "none" : mm(clear)} of their ${mm(length)} clear. Keep at least ${mm(least)} of it clear, ${mm(STEPS_CLEAR)} deep, to walk on and off: move ${listed(standing.map(further))} or aside, or put the steps on another side.`,
      standing[0]!.item.location,
      { storey: terrace.storey, areas: mergeAreas(standing.flatMap(({ parts }) => parts)), outlines: [flight.outline] }
    );
  }
  for (const item of plan.furniture) {
    const parapet = (plan.railings ?? []).filter((railing) => railing.type === "SOLID" && railing.storey === item.storey)
      .map((railing) => ({ railing, area: bodyParts(item).reduce((sum, part) => sum + overlapArea(part, railing.outline), 0) }))
      .filter(({ area }) => area > OVERLAP_TOLERANCE).sort((a, b) => b.area - a.area)[0]?.railing;
    if (!parapet || WALL_HUNG.includes(item.type)) continue;
    // How far the piece reaches out past the parapet's inner face.
    const inside = { x: parapet.start.x - parapet.outline[0]!.x + parapet.outline[3]!.x, y: parapet.start.y - parapet.outline[0]!.y + parapet.outline[3]!.y };
    const inward = { x: (parapet.outline[3]!.x - parapet.outline[0]!.x) / parapet.thickness, y: (parapet.outline[3]!.y - parapet.outline[0]!.y) / parapet.thickness };
    const deep = Math.ceil(Math.max(...(item.outline ?? item.footprint).map((point) => (inside.x - point.x) * inward.x + (inside.y - point.y) * inward.y)) - EPSILON);
    const low = item.side === "BOTTOM" || item.side === "TOP" ? parapet.side === "LEFT" : parapet.side === "BOTTOM";
    const fix = item.side === parapet.side ? `PADDING=${mm(item.padding + deep)}`
      : (item.side === "BOTTOM" || item.side === "TOP") !== (parapet.side === "BOTTOM" || parapet.side === "TOP") ? `OFFSET=${mm(Math.max(0, item.offset + (low ? deep : -deep)))}`
        : `PADDING=${mm(Math.max(0, item.padding - deep))}`;
    warn(plan, "FURNITURE_IN_RAILING", `${capitalize(names.piece(item))} stands ${mm(deep)} into the solid RAILING along ${parapet.terrace}_${parapet.side}, which is ${mm(parapet.thickness)} thick and stands inside the edge. Write ${fix}.`, item.location, { ...piecePlace(item), areas: mergeAreas(bodyParts(item).map((part) => intersection(part, parapet.outline))) });
  }
}

function checkStoreys(plan: ResolvedPlan, parts: ResolvedPlan[]): void {
  const grid = plan.grid!;
  const index = indexSpaces(plan);
  /** The floor of some grid cells, as areas. */
  const cellFloor = (cells: Array<[number, number]>): Point[][] => mergeAreas(cells.map(([column, row]) => rectangle(grid.x[column]!, grid.y[row]!, grid.x[column + 1]!, grid.y[row + 1]!)));
  const cellArea = ([column, row]: [number, number]): number => (grid.x[column + 1]! - grid.x[column]!) * (grid.y[row + 1]! - grid.y[row]!);
  const covers = (part: ResolvedPlan, column: number, row: number, accept: (space: ResolvedRoom) => boolean): boolean =>
    allSpaces(part).some((space) => accept(space) && space.x[0] <= column && space.x[1] > column && space.y[0] <= row && space.y[1] > row && !givenUp(space, column, row));

  // --- stairs: connected at both ends, entered at the right end, comfortable ---
  for (const part of parts) {
    const storey = part.storeys![0]!.name;
    const index = indexSpaces(part);
    const hostsOf = hostWallsOf(part);
    const openings = physicalOpenings(part).filter((opening) => opening.type !== "WINDOW");
    for (const stair of part.stairs) {
      const flight = stair.stair!;
      // A cupboard's door onto the floor inside an L or C is no way onto the stair.
      // Of two stairs in the same cells, each has the openings at its own end, and those that name it.
      const joined = (opening: ResolvedOpening): boolean => !stair.stacked || part.connections.some(({ location, rooms }) => location.line === opening.location.line && location.column === opening.location.column && rooms.includes(stair.name));
      const own = openings.filter((opening) => (opening.component === stair.name || hostsOf(opening).some((wall) => wallRooms(wall).includes(stair.name))) && joined(opening) && wayOntoStair(part, stair, opening, [opening.component, ...hostsOf(opening).flatMap((wall) => wall.rooms)]));
      const target = flight.part === "BOTTOM" ? "FOOT" : "HEAD";
      const openEnd = flight.outside && part.connections.some((connection) =>
        connection.rooms.includes(stair.name) && connection.passage);
      if (openEnd) {
        // The open landing needs no doorway.
      } else if (own.length === 0) {
        const neighbours = formatBorders(borders(part, index, stair.name).filter((entry) => entry.name !== OUTSIDE), index);
        const end = describeStairEnd(stair, target);
        warn(
          plan,
          "STAIR_NOT_CONNECTED",
          `${stair.name} has no door or opening on ${storey}, so nobody can ${flight.part === "BOTTOM" ? "get onto it there" : "leave it there"}. It is next to ${neighbours || "no room"}. Add an OPENING BETWEEN=[...,${stair.name}] at ${end}, under STOREY NAME=${storey}.`,
          stair.location,
          spacePlace(part, stair)
        );
      } else {
        // The openings should reach the foot on the lower storey and the head on the upper one.
        const middle = (opening: ResolvedOpening): Point => ({ x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 });
        const shape = `UP=${flight.up}${flight.shape === "STRAIGHT" ? "" : ` SHAPE=${flight.shape} TURN=${flight.turn}`}`;
        const change = flight.shape === "STRAIGHT" ? "UP" : "UP or TURN";
        const free = Math.max(...own.map((opening) => freeAtEnd(stair, opening, target)));
        if (!own.some((opening) => openingReaches(stair, opening, target))) {
          // The floor in front of the short flight is no way to the end of the long one beside it.
          const aside = own.some((opening) => besideFreeFloor(stair, middle(opening))) ? `onto the floor in front of its ${flight.short!.flight.toLowerCase()} flight` : undefined;
          warn(
            plan,
            "STAIR_WRONG_END",
            flight.part === "BOTTOM"
              ? `On ${storey}, the way onto ${stair.name} (${shape}) is not at its foot but ${aside ?? "where the steps are already above the floor"}. Its foot is at ${describeStairEnd(stair, "FOOT")}: put the opening in the wall across that end, facing up the flight, or in the side wall with its middle within one tread (${mm(flight.going)}) of the first step; or change ${change}.`
              : `On ${storey}, the way off ${stair.name} (${shape}) is not at its head but ${aside ?? "over a drop to the storey below"}. Its head is at ${describeStairEnd(stair, "HEAD")}: put the opening in the wall across that end, facing along the last flight, or in the side wall with its middle within one tread (${mm(flight.going)}) of the last step; or change ${change}.`,
            stair.location,
            { storey, outlines: [...spaceOutlines(part, stair), ...own.map(openingOutline)] }
          );
        } else if (free + EPSILON < STAIR_END_OPENING) {
          const foot = target === "FOOT";
          const open = free < 1 ? "is solid" : `leaves only ${mm(free)} of the flight's ${mm(flight.width)} open`;
          // A landing in front of that end: a shorter flight on a U or C, less stair on an L.
          const key = foot ? "FIRST" : "LAST";
          const longest = stair.innerDimensions![flight.up === "LEFT" || flight.up === "RIGHT" ? 0 : 1] - flight.landing - flight.width;
          const other = flight.short !== undefined && flight.short.flight !== key;
          const inner = (flight.shape === "U" || flight.shape === "C") && !other && longest >= STAIR_MIN_GOING ? `, or write ${key}=${Math.floor(longest / 10) * 10}mm or less on ${stair.name}, so that the floor in front of that flight is as deep as it is wide`
            : flight.shape === "L" || flight.shape === "C" ? `, or make the stair ${mm(flight.width)} or more shorter there, give that floor to a room and put the opening between them` : "";
          warn(
            plan,
            "STAIR_ENDS_AT_WALL",
            `On ${storey}, ${stair.name} (${shape}) ${foot ? "starts" : "ends"} at a wall. Its ${foot ? "foot" : "head"} is at ${describeStairEnd(stair, target)}, and the wall across it ${open}, so you step ${foot ? "onto the first" : "off the last"} tread, ${mm(flight.going)} deep, sideways. Put an OPENING in that wall that leaves at least ${mm(STAIR_END_OPENING)} of the flight's ${mm(flight.width)} free${inner}; or change UP, SHAPE or TURN so that the stair ${foot ? "starts" : "ends"} at the opening it has.`,
            stair.location,
            { storey, outlines: [...spaceOutlines(part, stair), ...own.map(openingOutline)] }
          );
        }
      }
      if (flight.part !== "BOTTOM") continue;
      if (flight.going + HALF_MM < STAIR_MIN_GOING) {
        const needed = STAIR_MIN_GOING * straightTreads(flight);
        const turn = flight.shape === "SPIRAL" ? " between its platforms" : flight.shape === "STRAIGHT" ? "" : flight.winders > 0 ? ` plus ${flight.winders} winders`
          : flight.shape === "C" ? " plus two landings" : " plus a landing";
        const longer = flight.shape === "SPIRAL" ? "by increasing both spans of its square" : flight.shape === "STRAIGHT" ? `along ${flight.up} to at least ${m(needed)} clear`
          : flight.shape === "U" ? `along ${flight.up} to at least ${m((flight.short ? STAIR_MIN_GOING * Math.max(...flight.short.treads) : needed / 2) + flight.landing)} clear`
          : `so its ${flight.shape === "C" ? "three" : "two"} flights add up to at least ${m(needed)} (now ${m(flight.run)})`;
        warn(
          plan,
          "STAIR_TOO_STEEP",
          `${stair.name} is too steep: its treads are ${mm(flight.going)} deep, and they need at least ${mm(STAIR_MIN_GOING)}. It climbs ${m(flight.rise)} in ${flight.risers} steps of ${mm(flight.riser)} over ${m(flight.run)} of ${flight.shape === "SPIRAL" ? "curved walking line" : "straight flights"}${turn}. Lengthen it ${longer}.`,
          stair.location
        );
      }
      if (flight.width + HALF_MM < STAIR_MIN_WIDTH) {
        const what = flight.shape === "SPIRAL" ? `The spiral has ${under(flight.width, STAIR_MIN_WIDTH)} from the centre post to the edge. Increase both spans of the square` : flight.shape === "STRAIGHT" ? `${stair.name} is ${under(flight.width, STAIR_MIN_WIDTH)} wide between its walls`
          : flight.shape === "U" ? `Each flight of ${stair.name} is ${under(flight.width, STAIR_MIN_WIDTH)} wide, half its clear width`
          : `Each flight of ${stair.name} is ${under(flight.width, STAIR_MIN_WIDTH)} wide (WIDTH)`;
        warn(plan, "STAIR_TOO_NARROW", `${what}, and a stair needs at least ${m(STAIR_MIN_WIDTH)}.`, stair.location);
      } else {
        // The wall of a room under the flight beside it stands half in the first flight, which starts on the floor. A later
        // flight passes over a wall under it, and is narrowed only by one that stands beside it, on the floor inside the stair.
        const parts = stairUnderside(stair);
        const beside = part.walls.filter((wall) => stair.under && wall.thickness > 0 && wallInStair(stair, wall) && wallRooms(wall).includes(stair.name)).flatMap((wall) => parts
          .filter(({ part: kind, box: { minX, maxX, minY, maxY } }) => kind === "FLIGHT" && !stair.under!.some(({ bounds }) => bounds.minX <= minX + EPSILON && bounds.maxX >= maxX - EPSILON && bounds.minY <= minY + EPSILON && bounds.maxY >= maxY - EPSILON))
          .flatMap(({ toward, number, box: { minX, maxX, minY, maxY } }) => {
            const upright = Math.abs(wall.start.x - wall.end.x) < EPSILON;
            if (upright !== (toward === "TOP" || toward === "BOTTOM")) return [];
            const [low, high, at] = upright ? [minX, maxX, wall.start.x] : [minY, maxY, wall.start.y];
            if (number !== 1) {
              const past = Math.abs(at - low) < EPSILON ? low - EPSILON : Math.abs(at - high) < EPSILON ? high + EPSILON : undefined;
              const along = upright ? (wall.start.y + wall.end.y) / 2 : (wall.start.x + wall.end.x) / 2;
              const [x, y] = upright ? [past, along] : [along, past];
              if (x === undefined || y === undefined || parts.some(({ box }) => x > box.minX && x < box.maxX && y > box.minY && y < box.maxY)) return [];
            }
            const taken = at + wall.thickness / 2 > low && at < (low + high) / 2 ? at + wall.thickness / 2 - low : at - wall.thickness / 2 < high && at > (low + high) / 2 ? high - at + wall.thickness / 2 : 0;
            return taken > 0 ? [{ wall, number, clear: flight.width - taken }] : [];
          })).sort((a, b) => a.clear - b.clear)[0];
        if (beside && beside.clear + EPSILON < STAIR_MIN_WIDTH) {
          const room = index.label(index.root(acrossWall(beside.wall, (name) => name === stair.name)[0]!)!.name);
          const short = STAIR_MIN_WIDTH - beside.clear;
          const wider = flight.shape === "U" ? `Make ${stair.name} ${mm(Math.ceil(2 * short / 10) * 10)} wider` : `Move that wall ${mm(Math.ceil(short / 10) * 10)} away from that flight`;
          warn(plan, "STAIR_TOO_NARROW", `The ${["first", "second", "third"][beside.number - 1]} flight of ${stair.name} is ${under(beside.clear, STAIR_MIN_WIDTH)} wide between its wall and the wall of ${room}, which stands beside it on the stair's cells; a stair needs at least ${m(STAIR_MIN_WIDTH)}. ${wider}, or take ${room} off the stair.`, stair.location);
        }
      }
    }
  }

  // --- what stands over what: above the ground storey (a basement and the ground storey stand on the ground) ---
  const groundLevel = Math.max(0, plan.storeys!.findIndex((storey) => storey === groundStorey(plan)));
  for (let level = groundLevel + 1; level < parts.length; level += 1) {
    const part = parts[level]!;
    const below = parts[level - 1]!;
    const storey = part.storeys![0]!.name;
    const lower = below.storeys![0]!.name;
    for (const room of part.rooms) {
      // Over an apartment's lower floor or a neighbour's.
      if (room.overhang || plan.apartment) continue;
      const loose = cellsOf(room).filter(([column, row]) => !covers(below, column, row, (space) => space.type !== "TERRACE"));
      if (loose.length === 0) continue;
      const area = loose.reduce((sum, cell) => sum + cellArea(cell), 0);
      warn(
        plan,
        "UNSUPPORTED_ROOM",
        `${sqm(area)} of ${room.name} on ${storey} has no room of ${lower} under it, at ${describeCells(plan.grid!, loose)}. Move it over the storey below, or write OVERHANG=TRUE if it is meant to project.`,
        room.location,
        { ...spacePlace(part, room), areas: cellFloor(loose) }
      );
    }
    // Wet rooms over wet rooms: an upstairs bathroom drains down a stack in a wet room below, or in a wall beside one.
    const WET_TYPES: readonly (RoomType | undefined)[] = ["BATHROOM", "WC", "KITCHEN", "UTILITY"];
    const PLUMBED: readonly FurnitureType[] = [...WET_FIXTURES, "SINK", "WASHER", "DISHWASHER"];
    const rootOf = (name: string): string => below.rooms.find((room) => room.name === name)?.compound ?? name;
    const plumbed = new Set(below.furniture.filter((item) => PLUMBED.includes(item.type)).map((item) => rootOf(item.room)));
    const lowerRoots = below.rooms.filter((room) => room.compound === room.name);
    const outlinesOf = (piece: ResolvedPlan, root: ResolvedRoom): Point[][] => piece.rooms.filter((room) => room.compound === root.name).flatMap((room) => spaceOutlines(piece, room));
    const wetBelow = lowerRoots.filter((room) => WET_TYPES.includes(room.roomType) || plumbed.has(room.name)).map((room) => ({ room, outlines: outlinesOf(below, room) }));
    for (const room of part.rooms) {
      if (room.compound !== room.name || (room.roomType !== "BATHROOM" && room.roomType !== "WC")) continue;
      const outlines = outlinesOf(part, room);
      const distance = (others: Point[][]): number => Math.min(...outlines.flatMap((a) => others.map((b) => (overlapArea(a, b) > OVERLAP_TOLERANCE ? 0 : polygonDistance(a, b)))));
      const nearest = wetBelow.map((entry) => ({ ...entry, distance: distance(entry.outlines) })).sort((a, b) => a.distance - b.distance)[0];
      if (nearest && nearest.distance <= WET_STACK_REACH + EPSILON) continue;
      const under = lowerRoots.filter((other) => outlinesOf(below, other).some((b) => outlines.some((a) => overlapArea(a, b) > OVERLAP_TOLERANCE))).map((other) => index.label(other.name));
      const over = under.length > 0 ? `stands over ${listed(under)} on ${lower}` : `stands over no room of ${lower}`;
      const fix = nearest
        ? `The nearest wet room below is ${index.label(nearest.room.name)}, ${m(nearest.distance)} away: move ${index.label(room.name)} over it or beside it, or put a bathroom, WC or utility room under it.`
        : `Put a bathroom, WC, kitchen or utility room under it.`;
      warn(
        plan,
        "WET_ROOM_NOT_STACKED",
        `${index.label(room.name)} on ${storey} ${over}, with no wet room under it or within ${m(WET_STACK_REACH)} of it, so its soil pipe runs across the ceiling of a dry room to reach a stack. ${fix}`,
        room.location,
        spacePlace(part, room)
      );
    }
    for (const space of part.voids) {
      const open = cellsOf(space).filter(([column, row]) => !covers(below, column, row, (candidate) => candidate.type === "ROOM" || candidate.stair?.part === "BOTTOM"));
      if (open.length === 0) continue;
      warn(plan, "VOID_NOT_OVER_ROOM", `${space.name} on ${storey} is not over a room of ${lower} at ${describeCells(plan.grid!, open)}. A VOID is the upper half of a double-height room.`, space.location, { ...spacePlace(part, space), areas: cellFloor(open) });
    }
    // Bearing walls carry the storey above: each bearing piece needs a wall at the same place below.
    const keyOf = (wall: ResolvedWall): string => [wall.start.x, wall.start.y, wall.end.x, wall.end.y].map((value) => Math.round(value)).join(":");
    const lowerWalls = new Set(below.walls.filter((wall) => wall.type !== "TERRACE").map(keyOf));
    const runs: ResolvedWall[] = [];
    for (const wall of part.walls.filter((candidate) => candidate.bearing && candidate.type !== "TERRACE" && !lowerWalls.has(keyOf(candidate)))) {
      // Walls come in grid order, so contiguous pieces of one line follow each other.
      const last = runs[runs.length - 1];
      if (last && Math.abs(last.end.x - wall.start.x) < EPSILON && Math.abs(last.end.y - wall.start.y) < EPSILON
        && (Math.abs(last.start.x - wall.end.x) < EPSILON || Math.abs(last.start.y - wall.end.y) < EPSILON)) {
        runs[runs.length - 1] = { ...last, end: wall.end, rooms: [...new Set([...last.rooms, ...wall.rooms])] };
      } else {
        runs.push(wall);
      }
    }
    // A wall or a column under a point of a storey.
    const on = (wall: ResolvedWall, at: Point): boolean => {
      const run = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
      return Math.abs(Math.hypot(at.x - wall.start.x, at.y - wall.start.y) + Math.hypot(at.x - wall.end.x, at.y - wall.end.y) - run) < EPSILON;
    };
    const loaded = below.walls.filter((wall) => wall.type === "OUTER" || (wall.type === "INNER" && wall.bearing));
    const carried = (at: Point): boolean => columnsBelow.some((column) => samePoint(column.at, at)) || loaded.some((wall) => on(wall, at));
    const columnsBelow = below.columns ?? [];
    const samePoint = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) < EPSILON;
    for (const column of part.columns ?? []) {
      if (carried(column.at)) continue;
      warn(
        plan,
        "COLUMN_NOT_STACKED",
        `${capitalize(describeColumn(column, plan.grid))} on ${storey} has no column, bearing wall or outer wall under it on ${lower}. Write COLUMN X=${lineLabel(plan.grid!, "X", column.x)} Y=${lineLabel(plan.grid!, "Y", column.y)} under STOREY NAME=${lower} too, or move it over one.`,
        column.location
      );
    }
    for (const wall of runs) {
      // A beam on columns carries it too: both ends of the run on a column or a bearing or outer wall, and a column there or between.
      if (carried(wall.start) && carried(wall.end) && columnsBelow.some((column) => on(wall, column.at))) continue;
      const vertical = Math.abs(wall.start.x - wall.end.x) < EPSILON;
      const where = vertical
        ? `X=${m(wall.start.x)} from Y=${m(wall.start.y)} to ${m(wall.end.y)}`
        : `Y=${m(wall.start.y)} from X=${m(wall.start.x)} to ${m(wall.end.x)}`;
      warn(
        plan,
        "BEARING_NOT_STACKED",
        `The bearing wall of ${wall.rooms.join(", ")} on ${storey}, at ${where}, has no wall under it on ${lower}. Line the rooms below up with it, stand a COLUMN under it where it starts and ends, or drop that line from BEARING.`,
        part.storeys![0]!.location,
        wallPlace(wall)
      );
    }
  }
}
