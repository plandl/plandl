import { BARE_WORD, didYouMean, formatString, isBareWord } from "../names.js";
import { BATH_SHAPES, BEYOND_TYPES, BIDET_TYPES, BUSH_TYPES, DESK_SHAPES, DESK_TYPES, DOOR_TYPES, PARTITION_TYPES, POTTED_PLANT_TYPES, TOILET_TYPES, TREE_TYPES, FENCE_TYPES, RAILING_TYPES, ROOF_TYPES, HALF_CORNERS, FURNITURE_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES } from "../types.js";
import { APARTMENT_LEVEL_MAX, FIXED_FURNITURE, MAX_BENCH_TIERS, MAX_OUTSIDE_TREADS, ROUND_PLANTS, TERRACE_ROOF_TYPE } from "../defaults.js";
import { COFFEE_TABLE_HEIGHT, FURNITURE_HEIGHTS } from "../heights.js";
import { cannotTurn } from "../turn.js";
import { BASE_VERSION, SPEC_VERSION, SUPPORTED_VERSIONS } from "../version.js";
import type { BathShape, BeyondType, Definition, Diagnostic, FenceType, FurnitureDefinition, FurnitureEnd, FurnitureFace, GridLineRef, GroupDefinition, FurnitureType, HalfCorner, InferredProperties, OpeningDefinition, ParameterValue, ParseResult, PartitionType, PlanDocument, EmbeddedPlan, PlanRotation, PlantType, PointValue, RailingType, RoofType, RoomType, Scalar, ShowerShape, SocketType, SofaWing, SourceLocation, StairShape, VersionDeclaration, WallName, WallSide } from "../types.js";
import { TERRACE_TYPES } from "../types.js";
import type { TerraceType } from "../types.js";

interface Token {
  type: "identifier" | "number" | "string" | "symbol" | "eof";
  text: string;
  value?: string | Scalar;
  column: number;
}

type Fields = Record<string, ParameterValue>;

const ROOM_FIELDS = ["NAME", "LABEL", "TYPE", "X", "Y", "MERGE", "OVERHANG", "HALF"];
const TERRACE_FIELDS = ["NAME", "LABEL", "TYPE", "X", "Y", "MERGE"];
const ROOM_INFERENCE = ["INNER_DIMENSIONS", "AREA", "ACCESS"];
const FURNITURE_FIELDS = ["WALL", "OFFSET", "PADDING", "WIDTH", "DEPTH", "CLEARANCE"];
const PASSAGE_INFERENCE = ["WALL", "OFFSET", "HINGE", "OPENING", "SLIDE", "CONNECTS", "SWINGS_INTO"];

/** The lines of a building plan, which starts with GRID. */
const BUILDING_COMMANDS = ["VERSION", "GRID", "GRIDLINE", "GROUP", "APARTMENT", "STOREY", "ROOF", "ROOM", "TERRACE", "STAIR", "VOID", "DEFAULT", "BEARING", "COLUMN", "CHIMNEY", "VENT", "PARTITION", "STEPS", "RAILING", "WINDOW", "OPENING", "DOOR", ...FURNITURE_TYPES.filter((type) => type !== "POOL")];
/** The lines of a plot spec, which starts with PLOT. */
export const PLOT_COMMANDS = ["PLOT", "FENCE", "GATE", "BUILDING", "CARPORT", "POOL", "PATH", "TREE", "BUSH", "FLOWERS", "BARBECUE", "LOUNGER", "TABLE", "BENCH", "GROUP"];
/** The garden furniture a plot spec places: plants, and furniture made for outdoors. */
const LAND_FURNITURE = ["TREE", "BUSH", "FLOWERS", "BARBECUE", "LOUNGER", "TABLE", "BENCH"];

/** OPTION and GROUP, which any line but these may end with: they say when a line is in the plan, not what it is. */
const WITHOUT_OPTIONS: Readonly<Record<string, string>> = {
  GRID: "every option shares the grid, and a grid line only some options use is fine",
  GRIDLINE: "every option shares the grid, named lines too, and a line only some options use is fine",
  STOREY: "the lines after a STOREY belong to it in every option",
  DEFAULT: "wall thicknesses are the same in every option",
  APARTMENT: "a plan is an apartment in every option, or in none",
  GROUP: "a GROUP line describes how its options are picked",
  PLOT: "every option shares the plot's land and its corners"
};
/** Every command keyword, for suggestions when a line starts with an unknown one, and for highlighting. */
export const COMMANDS = [...new Set([...BUILDING_COMMANDS, ...PLOT_COMMANDS, "POOL"])];

/**
 * The bare words a parameter may take besides names, lengths and the types and shapes core lists (ROOM_TYPES and the
 * like): what the checks below compare values with. highlight.ts shows them as constants; test/highlight.test.mjs
 * fails when a check here compares a value with a word missing from this list.
 */
export const VALUE_WORDS = [
  "OUTSIDE", "TOP", "BOTTOM", "LEFT", "RIGHT", "DIAGONAL", "START", "CENTER", "END", "BOTH", "FRONT", "BACK",
  "INWARD", "OUTWARD", "TRUE", "FALSE", "CEILING", "STRAIGHT", "SPIRAL", "L", "U", "C", "RECTANGLE", "FREESTANDING", "ONE", "ANY",
  "BOTTOM_LEFT", "BOTTOM_RIGHT", "TOP_LEFT", "TOP_RIGHT"
] as const;

/** Every parameter name any command takes, written or inferred. */
export function parameterNames(): string[] {
  const names = new Set<string>(["OPTION", "GROUP"]);
  for (const command of COMMANDS) {
    for (const fields of [commandFields(command), plotCommandFields(command)]) {
      for (const name of [...(fields?.explicit ?? []), ...(fields?.inferred ?? [])]) names.add(name);
    }
  }
  return [...names].sort();
}

/** Kinds of tree and bush by their common names, and the TYPE each is written as. */
const TREE_NAMES: Readonly<Record<string, string>> = {
  PINE: "CONIFER", SPRUCE: "CONIFER", FIR: "CONIFER", CEDAR: "CONIFER", CYPRESS: "CONIFER", LARCH: "CONIFER", YEW: "CONIFER", EVERGREEN: "CONIFER",
  OAK: "DECIDUOUS", MAPLE: "DECIDUOUS", BEECH: "DECIDUOUS", ASH: "DECIDUOUS", LIME: "DECIDUOUS", LINDEN: "DECIDUOUS", ELM: "DECIDUOUS", ROWAN: "DECIDUOUS", CHESTNUT: "DECIDUOUS", WILLOW: "DECIDUOUS", POPLAR: "DECIDUOUS",
  APPLE: "FRUIT", CHERRY: "FRUIT", PEAR: "FRUIT", PLUM: "FRUIT", APRICOT: "FRUIT", PEACH: "FRUIT", ORCHARD: "FRUIT", BLOSSOM: "FRUIT",
  ASPEN: "BIRCH", PALMTREE: "PALM", COCONUT: "PALM"
};
const BUSH_NAMES: Readonly<Record<string, string>> = {
  BOX: "EVERGREEN", BOXWOOD: "EVERGREEN", LAUREL: "EVERGREEN", HOLLY: "EVERGREEN", YEW: "EVERGREEN", CONIFER: "EVERGREEN",
  LILAC: "FLOWERING", HYDRANGEA: "FLOWERING", RHODODENDRON: "FLOWERING", AZALEA: "FLOWERING", ROSE: "FLOWERING", FORSYTHIA: "FLOWERING", BLOSSOM: "FLOWERING", FLOWERS: "FLOWERING"
};
/** What people call planted and paved ground, as a TERRACE's TYPE: GARDEN, and none. */
const GARDEN_NAMES: readonly string[] = ["COURTYARD", "COURT", "ATRIUM", "LAWN", "GRASS", "GREEN", "PLANTED", "PLANTING", "LANDSCAPE", "YARD"];
const PAVED_NAMES: readonly string[] = ["PATIO", "TERRACE", "PAVED", "PAVING", "OPEN", "DECK", "BALCONY", "PORCH", "VERANDA", "LOGGIA"];
/** Common potted plants, and the TYPE of PLANT each is written as. */
export const POTTED_PLANT_NAMES: Readonly<Record<string, string>> = {
  FICUS: "LEAFY", FIDDLE_LEAF_FIG: "LEAFY", FIG: "LEAFY", FIG_TREE: "LEAFY", MONSTERA: "LEAFY", RUBBER_PLANT: "LEAFY", RUBBER_TREE: "LEAFY", PHILODENDRON: "LEAFY", POTHOS: "LEAFY", SCHEFFLERA: "LEAFY", DIEFFENBACHIA: "LEAFY", CALATHEA: "LEAFY", FERN: "LEAFY", OLIVE: "LEAFY", OLIVE_TREE: "LEAFY", CITRUS: "LEAFY", LEMON_TREE: "LEAFY", ZZ_PLANT: "LEAFY", FOLIAGE: "LEAFY", GREEN: "LEAFY", BUSHY: "LEAFY",
  PALM: "PALM", KENTIA: "PALM", KENTIA_PALM: "PALM", ARECA: "PALM", ARECA_PALM: "PALM", PARLOUR_PALM: "PALM", PARLOR_PALM: "PALM", PALM_TREE: "PALM", DRACAENA: "PALM", YUCCA: "PALM", BIRD_OF_PARADISE: "PALM", STRELITZIA: "PALM",
  SNAKE_PLANT: "UPRIGHT", SANSEVIERIA: "UPRIGHT", CACTUS: "UPRIGHT", SUCCULENT: "UPRIGHT", ALOE: "UPRIGHT", ALOE_VERA: "UPRIGHT", EUPHORBIA: "UPRIGHT", BAMBOO: "UPRIGHT", TALL: "UPRIGHT",
  ORCHID: "FLOWERING", PEACE_LILY: "FLOWERING", ANTHURIUM: "FLOWERING", BEGONIA: "FLOWERING", GERANIUM: "FLOWERING", AFRICAN_VIOLET: "FLOWERING", HYDRANGEA: "FLOWERING", AZALEA: "FLOWERING", ROSE: "FLOWERING", FLOWER: "FLOWERING", FLOWERS: "FLOWERING"
};
/** What people call the two kinds of toilet, and the TYPE each is written as. */
const TOILET_NAMES: Readonly<Record<string, string>> = {
  ASIAN: "SQUAT", TURKISH: "SQUAT", EASTERN: "SQUAT", ORIENTAL: "SQUAT", INDIAN: "SQUAT", ORISSA: "SQUAT", JAPANESE: "SQUAT", WASHIKI: "SQUAT", PAN: "SQUAT", SQUATTING: "SQUAT", FLOOR: "SQUAT",
  WESTERN: "SEATED", EUROPEAN: "SEATED", PEDESTAL: "SEATED", SITTING: "SEATED", SIT: "SEATED", SEAT: "SEATED", COMMODE: "SEATED", WALL_HUNG: "SEATED", YOSHIKI: "SEATED"
};
/** What people call the two kinds of bidet, and the TYPE each is written as. */
const BIDET_NAMES: Readonly<Record<string, string>> = {
  WALL: "WALL_HUNG", HUNG: "WALL_HUNG", WALLHUNG: "WALL_HUNG", WALL_MOUNTED: "WALL_HUNG", WALL_MOUNT: "WALL_HUNG", MOUNTED: "WALL_HUNG", HANGING: "WALL_HUNG", SUSPENDED: "WALL_HUNG", FLOATING: "WALL_HUNG",
  FLOOR: "FLOOR_STANDING", STANDING: "FLOOR_STANDING", FLOORSTANDING: "FLOOR_STANDING", FLOOR_MOUNTED: "FLOOR_STANDING", FLOOR_MOUNT: "FLOOR_STANDING", PEDESTAL: "FLOOR_STANDING", FREESTANDING: "FLOOR_STANDING", FREE_STANDING: "FLOOR_STANDING", BACK_TO_WALL: "FLOOR_STANDING"
};
/** What people call the kinds of fireplace: a stove is TYPE=FREESTANDING, a corner one CORNER=, one against its wall has no TYPE. */
const FIREPLACE_NAMES: Readonly<Record<string, string>> = {
  FREE_STANDING: "FREESTANDING", STOVE: "FREESTANDING", WOOD_STOVE: "FREESTANDING", WOODBURNER: "FREESTANDING", METAL: "FREESTANDING", STANDING: "FREESTANDING",
  CORNER: "CORNER", WALL: "", BUILT_IN: "", INSET: "", OPEN: ""
};
/** What people call a coffee table, as its TYPE; DINING and the like are a table without TYPE. */
const TABLE_NAMES: Readonly<Record<string, string>> = {
  COFFEE_TABLE: "COFFEE", COCKTAIL: "COFFEE", LOW: "COFFEE", SOFA: "COFFEE", LIVING: "COFFEE", CENTER: "COFFEE", CENTRE: "COFFEE",
  DINING: "", DINNER: "", KITCHEN: "", STANDARD: "", EATING: ""
};
/** What people call a vanity desk, as its TYPE; WRITING and the like are a desk without TYPE. */
const DESK_NAMES: Readonly<Record<string, string>> = {
  VANITY_DESK: "VANITY", VANITY_TABLE: "VANITY", MAKEUP: "VANITY", MAKE_UP: "VANITY", DRESSING: "VANITY", DRESSING_TABLE: "VANITY", BEAUTY: "VANITY", COSMETICS: "VANITY", MIRROR: "VANITY",
  WRITING: "", OFFICE: "", WORK: "", STUDY: "", COMPUTER: "", STANDARD: "", HOME_OFFICE: ""
};
/** What people call the kinds of door, and how each is written. */
const DOOR_NAMES: Readonly<Record<string, string>> = {
  BARN: "TYPE=SLIDING", BYPASS: "TYPE=SLIDING", SLIDER: "TYPE=SLIDING", PATIO: "TYPE=SLIDING", CAVITY: "TYPE=POCKET", CASSETTE: "TYPE=POCKET",
  DOUBLE: "LEAVES=2", PAIR: "LEAVES=2", FRENCH: "LEAVES=2 GLASS=TRUE", SINGLE: "TYPE=HINGED", SWING: "TYPE=HINGED", SWINGING: "TYPE=HINGED", GARAGE: "TYPE=SECTIONAL",
  GLASS: "GLASS=TRUE", GLAZED: "GLASS=TRUE", BALCONY: "GLASS=TRUE"
};
/** What people call the kinds of railing along a terrace's edge, and the TYPE each is written as. */
export const RAILING_NAMES: Readonly<Record<string, string>> = {
  PARAPET: "SOLID", WALL: "SOLID", LOW_WALL: "SOLID", BRICK: "SOLID", CONCRETE: "SOLID", MASONRY: "SOLID", CLOSED: "SOLID",
  SCREEN: "SLATS", SLAT: "SLATS", SLATTED: "SLATS", SLATTED_SCREEN: "SLATS", PRIVACY: "SLATS", PRIVACY_SCREEN: "SLATS", LOUVRE: "SLATS", LOUVRES: "SLATS", LOUVER: "SLATS", LATTICE: "SLATS", TRELLIS: "SLATS", LAMELLA: "SLATS",
  BARS: "OPEN", BALUSTERS: "OPEN", BALUSTRADE: "OPEN", RAILING: "OPEN", RAILS: "OPEN", HANDRAIL: "OPEN", METAL: "OPEN", STEEL: "OPEN", WIRE: "OPEN", CABLE: "OPEN", PICKET: "OPEN",
  GLAZED: "GLASS", GLAZING: "GLASS", PANE: "GLASS", PANES: "GLASS"
};
/** Other names of furniture, and the type each is written as. */
const FURNITURE_NAMES: Readonly<Record<string, string>> = {
  HOB: "COOKTOP", STOVETOP: "COOKTOP", COOKING_HOB: "COOKTOP", STOVE: "OVEN", COOKER: "OVEN", RANGE: "OVEN",
  WALL_BIDET: "BIDET TYPE=WALL_HUNG", HUNG_BIDET: "BIDET TYPE=WALL_HUNG", WALL_HUNG_BIDET: "BIDET TYPE=WALL_HUNG", WALL_MOUNTED_BIDET: "BIDET TYPE=WALL_HUNG",
  FLOOR_BIDET: "BIDET", FLOOR_STANDING_BIDET: "BIDET", FLOOR_MOUNTED_BIDET: "BIDET", PEDESTAL_BIDET: "BIDET",
  COFFEE_TABLE: "TABLE TYPE=COFFEE", COCKTAIL_TABLE: "TABLE TYPE=COFFEE", LOW_TABLE: "TABLE TYPE=COFFEE", CENTER_TABLE: "TABLE TYPE=COFFEE", CENTRE_TABLE: "TABLE TYPE=COFFEE",
  WOOD_STOVE: "FIREPLACE TYPE=FREESTANDING", WOODSTOVE: "FIREPLACE TYPE=FREESTANDING", WOODBURNER: "FIREPLACE TYPE=FREESTANDING", WOOD_BURNER: "FIREPLACE TYPE=FREESTANDING", LOG_BURNER: "FIREPLACE TYPE=FREESTANDING", BURNER: "FIREPLACE TYPE=FREESTANDING",
  HEARTH: "FIREPLACE", FIRE: "FIREPLACE", FIRE_PLACE: "FIREPLACE", INGLENOOK: "FIREPLACE", CORNER_FIREPLACE: "FIREPLACE CORNER=START", CORNER_SINK: "SINK CORNER=START", CORNER_CABINET: "CABINET CORNER=START", CORNER_BASIN: "SINK SHAPE=QUADRANT CORNER=START",
  FLUE: "CHIMNEY", STACK: "CHIMNEY", CHIMNEY_STACK: "CHIMNEY", VENTILATION: "VENT", VENT_CHANNEL: "VENT", VENTILATION_CHANNEL: "VENT", VENT_SHAFT: "VENT", DUCT: "VENT", SHAFT: "VENT",
  VANITY: "DESK TYPE=VANITY", VANITY_DESK: "DESK TYPE=VANITY", VANITY_TABLE: "DESK TYPE=VANITY", DRESSING_TABLE: "DESK TYPE=VANITY", MAKEUP_TABLE: "DESK TYPE=VANITY", MAKEUP_DESK: "DESK TYPE=VANITY",
  CORNER_DESK: "DESK CORNER=START", L_DESK: "DESK CORNER=START RETURN=1400mm", L_SHAPED_DESK: "DESK CORNER=START RETURN=1400mm", CURVED_DESK: "DESK SHAPE=CURVED"
};
/** What people call a wall inside a room, and the PARTITION each is written as. */
export const PARTITION_NAMES: Readonly<Record<string, string>> = {
  WALL: "PARTITION", PARTITION_WALL: "PARTITION", STUB_WALL: "PARTITION", NIB_WALL: "PARTITION", NIB: "PARTITION", WING_WALL: "PARTITION", INNER_WALL: "PARTITION", FREE_WALL: "PARTITION", FREESTANDING_WALL: "PARTITION", DIVIDER: "PARTITION", ROOM_DIVIDER: "PARTITION", HEADBOARD_WALL: "PARTITION", TV_WALL: "PARTITION", FEATURE_WALL: "PARTITION",
  GLASS: "PARTITION TYPE=GLASS", GLASS_WALL: "PARTITION TYPE=GLASS", GLASS_PARTITION: "PARTITION TYPE=GLASS", GLASS_SCREEN: "PARTITION TYPE=GLASS", SHOWER_SCREEN: "PARTITION TYPE=GLASS", SHOWER_GLASS: "PARTITION TYPE=GLASS", SHOWER_PANEL: "PARTITION TYPE=GLASS",
  SCREEN: "PARTITION TYPE=SLATS", SLATS: "PARTITION TYPE=SLATS", SLAT_WALL: "PARTITION TYPE=SLATS", SLATTED_SCREEN: "PARTITION TYPE=SLATS", SLATTED_WALL: "PARTITION TYPE=SLATS", BATTENS: "PARTITION TYPE=SLATS",
  HALF_WALL: "PARTITION HEIGHT=1100mm", LOW_WALL: "PARTITION HEIGHT=1100mm", PONY_WALL: "PARTITION HEIGHT=1100mm", KNEE_WALL: "PARTITION HEIGHT=1100mm", HALF_HEIGHT_WALL: "PARTITION HEIGHT=1100mm", PARAPET: "PARTITION HEIGHT=1100mm"
};
/** What people call the kinds of partition, and the TYPE each is written as; none for a solid one. */
const PARTITION_TYPE_NAMES: Readonly<Record<string, string>> = {
  GLAZED: "GLASS", GLAZING: "GLASS", GLASS_BLOCK: "GLASS", GLASS_BLOCKS: "GLASS", TRANSPARENT: "GLASS",
  SLATTED: "SLATS", SLAT: "SLATS", BATTEN: "SLATS", BATTENS: "SLATS", LOUVRE: "SLATS", LOUVRES: "SLATS", LOUVERS: "SLATS", SCREEN: "SLATS", WOOD: "SLATS",
  SOLID: "", WALL: "", FULL: "", STUD: "", DRYWALL: "", BRICK: "", STANDARD: "", LOW: "", HALF: ""
};
const article = (word: string): string => `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;

/** A plan's hash, its plandl.com id: base58 (no 0, O, I or l) of a SHA-256, so at most 44 characters. */
const PLAN_HASH = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function squareFields(command: string): { explicit: string[]; inferred: string[] } | undefined {
  if (command === "GROUP") return { explicit: ["NAME", "LABEL", "PICK", "DEFAULT"], inferred: [] };
  if (command === "GRID") return { explicit: ["LINES_X", "LINES_Y"], inferred: ["OUTER_DIMENSIONS", "OUTER_AREA", "PERIMETER", "TOTAL_AREA"] };
  if (command === "GRIDLINE") return { explicit: ["NAME", "X", "Y", "FROM"], inferred: [] };
  if (command === "STOREY") return { explicit: ["NAME", "LABEL", "HEIGHT", "BASEMENT"], inferred: ["ELEVATION", "AREA"] };
  if (command === "ROOF") return { explicit: ["OVER", "TYPE", "PITCH", "OVERHANG", "DOWN", "GABLES", "COVERS", "KNEE_WALL"], inferred: [] };
  if (command === "ROOM") return { explicit: ROOM_FIELDS, inferred: ROOM_INFERENCE };
  if (command === "TERRACE") return { explicit: TERRACE_FIELDS, inferred: ROOM_INFERENCE };
  if (command === "STAIR") return { explicit: ["NAME", "LABEL", "X", "Y", "UP", "SHAPE", "TURN", "WINDERS", "WIDTH", "FIRST", "LAST", "OUTSIDE"], inferred: ["INNER_DIMENSIONS", "RISERS", "RISER", "GOING", "FLIGHTS", "ACCESS"] };
  if (command === "VOID") return { explicit: ["NAME", "LABEL", "X", "Y"], inferred: ["INNER_DIMENSIONS", "AREA"] };
  if (command === "DEFAULT") return { explicit: ["INNER_THICKNESS", "BEARING_THICKNESS", "OUTER_THICKNESS"], inferred: [] };
  if (command === "APARTMENT") return { explicit: ["LEVEL"], inferred: [] };
  if (command === "BEARING") return { explicit: ["X", "Y"], inferred: [] };
  if (command === "CHIMNEY" || command === "VENT") return { explicit: ["WALL", "OFFSET", "WIDTH", "DEPTH"], inferred: [] };
  if (command === "STEPS") return { explicit: ["WALL", "OFFSET", "WIDTH", "TREADS"], inferred: [] };
  if (command === "RAILING") return { explicit: ["WALL", "OFFSET", "WIDTH", "TYPE"], inferred: [] };
  if (command === "PARTITION") return { explicit: ["WALL", "OFFSET", "PADDING", "WIDTH", "DEPTH", "TYPE", "HEIGHT"], inferred: ["WIDTH", "DEPTH"] };
  if (command === "FIREPLACE") return { explicit: [...FURNITURE_FIELDS, "CORNER", "TYPE"], inferred: ["DEPTH"] };
  if (command === "COLUMN") return { explicit: ["X", "Y", "WIDTH", "DEPTH", "SHAPE"], inferred: ["WIDTH", "DEPTH"] };
  if (command === "WINDOW") return { explicit: ["WALL", "OFFSET", "WIDTH", "TALL", "CURTAINS", "CLEARANCE"], inferred: [] };
  if (command === "OPENING") return { explicit: ["WALL", "OFFSET", "BETWEEN", "SIDE", "AT", "WIDTH", "STEPS", "CLEARANCE"], inferred: PASSAGE_INFERENCE };
  if (command === "DOOR") return { explicit: ["WALL", "OFFSET", "BETWEEN", "SIDE", "AT", "WIDTH", "HINGE", "OPENING", "TYPE", "SLIDE", "LEAVES", "GLASS", "ENTRANCE", "STEPS", "CLEARANCE"], inferred: PASSAGE_INFERENCE };
  if (command === "BED") return { explicit: [...FURNITURE_FIELDS, "NIGHTSTANDS", "FOOT_BENCH"], inferred: ["DEPTH"] };
  if (command === "WARDROBE") return { explicit: [...FURNITURE_FIELDS, "ANGLED", "ROUNDED"], inferred: ["DEPTH"] };
  if (command === "TABLE") return { explicit: [...FURNITURE_FIELDS, "CHAIRS", "SHAPE", "TYPE", "FLOWERS"], inferred: ["DEPTH"] };
  if (command === "DESK") return { explicit: [...FURNITURE_FIELDS, "TYPE", "SHAPE", "CORNER", "RETURN"], inferred: ["DEPTH"] };
  if (command === "CABINET") return { explicit: [...FURNITURE_FIELDS, "CORNER", "ANGLED", "ROUNDED"], inferred: ["DEPTH"] };
  if (command === "SINK") return { explicit: [...FURNITURE_FIELDS, "SHAPE", "CORNER"], inferred: ["DEPTH"] };
  if (command === "SOFA") return { explicit: [...FURNITURE_FIELDS, "CORNER", "CHAISE", "RETURN"], inferred: ["DEPTH"] };
  if (command === "SHOWER") return { explicit: [...FURNITURE_FIELDS, "SHAPE", "CORNER", "ENTRY"], inferred: ["DEPTH"] };
  if (command === "BATHTUB") return { explicit: [...FURNITURE_FIELDS, "SHAPE", "CORNER"], inferred: ["DEPTH"] };
  if (command === "POOL") return { explicit: [...FURNITURE_FIELDS, "STEPS"], inferred: ["DEPTH"] };
  if (command === "ISLAND") return { explicit: [...FURNITURE_FIELDS, "STOOLS", "SEATS"], inferred: ["DEPTH"] };
  if (command === "MIRROR") return { explicit: [...FURNITURE_FIELDS, "TALL"], inferred: ["DEPTH"] };
  if (command === "TOILET") return { explicit: [...FURNITURE_FIELDS, "TYPE"], inferred: ["DEPTH"] };
  if (command === "BIDET") return { explicit: [...FURNITURE_FIELDS, "TYPE", "BOXED"], inferred: ["DEPTH"] };
  if (command === "BENCH") return { explicit: [...FURNITURE_FIELDS, "TIERS"], inferred: ["DEPTH"] };
  // Plants, in a TERRACE TYPE=GARDEN: a TREE or BUSH is round, WIDTH across, so it takes no DEPTH. None keeps floor clear.
  if (command === "TREE" || command === "BUSH") return { explicit: ["WALL", "OFFSET", "PADDING", "WIDTH", "TYPE"], inferred: [] };
  if (command === "FLOWERS") return { explicit: FURNITURE_FIELDS.filter((field) => field !== "CLEARANCE"), inferred: ["DEPTH"] };
  // A potted plant is round, WIDTH across its leaves, and needs no floor round it.
  if (command === "PLANT") return { explicit: ["WALL", "OFFSET", "PADDING", "WIDTH", "TYPE"], inferred: [] };
  if ((FURNITURE_TYPES as readonly string[]).includes(command)) return { explicit: FURNITURE_FIELDS, inferred: ["DEPTH"] };
  return undefined;
}

/** The parameters of a building plan's lines: ROTATE too, on furniture that may be turned. */
function commandFields(command: string): { explicit: string[]; inferred: string[] } | undefined {
  const fields = squareFields(command);
  return fields && turns(command) ? { ...fields, explicit: [...fields.explicit, "ROTATE"] } : fields;
}

/** Whether a kind of furniture takes ROTATE: one that stands loose on the floor. */
function turns(command: string): boolean {
  return (FURNITURE_TYPES as readonly string[]).includes(command) && !(command in FIXED_FURNITURE);
}

/** ROTATE as written: whole degrees from 0 to 359, 0 as undefined. Anything else is an error, with the turn it means where that is plain. */
function rotation(value: ParameterValue | undefined, invalid: (field: string, expected: string) => void): number | undefined {
  if (value === undefined) return undefined;
  const degrees = scalar(value);
  const plain = degrees !== undefined && degrees.unit === undefined;
  if (plain && Number.isInteger(degrees.value) && degrees.value >= 0 && degrees.value < 360) return degrees.value === 0 ? undefined : degrees.value;
  const meant = plain ? ((Math.round(degrees.value) % 360) + 360) % 360 : undefined;
  invalid("ROTATE", `whole degrees from 0 to 359, how far the piece is turned clockwise about its middle${meant === undefined ? ", such as ROTATE=45" : `: write ROTATE=${meant}`}`);
  return undefined;
}

/** How many treads outside steps have, as written: a whole number from 1 to MAX_OUTSIDE_TREADS. */
function treadsOf(value: ParameterValue, field: string, invalid: (field: string, expected: string) => void): number | undefined {
  const count = scalar(value);
  if (count && count.unit === undefined && Number.isInteger(count.value) && count.value >= 1 && count.value <= MAX_OUTSIDE_TREADS) return count.value;
  invalid(field, `the number of treads, a whole number from 1 to ${MAX_OUTSIDE_TREADS}`);
  return undefined;
}

/** The parameters a command takes as written, in a building plan or a plot spec, and those INFER writes. */
export function commandParameters(command: string, plot = false): { explicit: string[]; inferred: string[] } | undefined {
  return plot ? plotCommandFields(command) : commandFields(command);
}

const SOCKET_FIELDS = ["NAME", "LABEL", "WIDTH", "DEPTH", "AT", "FROM", "ANCHOR", "ENTRANCE", "ENTRANCE_OFFSET", "SURROUND"];
const LAND_FIELDS = ["AT", "WALL", "OFFSET", "PADDING", "WIDTH", "DEPTH"];

/** The parameters of a plot spec's lines. */
function plotCommandFields(command: string): { explicit: string[]; inferred: string[] } | undefined {
  if (command === "GROUP") return commandFields(command);
  if (command === "PLOT") return { explicit: ["NAME", "LABEL", "POINTS", "FENCE", "BEYOND", "NORTH"], inferred: ["AREA"] };
  if (command === "FENCE") return { explicit: ["EDGE", "TYPE", "BEYOND"], inferred: [] };
  if (command === "GATE") return { explicit: ["NAME", "EDGE", "OFFSET", "WIDTH"], inferred: [] };
  if (command === "BUILDING") return { explicit: [...SOCKET_FIELDS, "HASH", "PLAN", "ROTATE", "MIRROR"], inferred: ["OUTER_DIMENSIONS", "AREA"] };
  if (command === "CARPORT") return { explicit: SOCKET_FIELDS, inferred: [] };
  // The roof of a carport, "roof" in it: OVER is the carport's name (json/lower.ts).
  if (command === "ROOF") return { explicit: ["OVER", "TYPE", "PITCH", "OVERHANG", "DOWN"], inferred: [] };
  if (command === "POOL") return { explicit: [...SOCKET_FIELDS, "STEPS", "DECK"], inferred: [] };
  if (command === "PATH") return { explicit: ["NAME", "FROM", "TO", "WIDTH"], inferred: [] };
  // A TREE or BUSH is round, WIDTH across, so it takes no DEPTH; TYPE says what kind it is.
  if (command === "TREE" || command === "BUSH") return { explicit: [...LAND_FIELDS.filter((field) => field !== "DEPTH"), "TYPE"], inferred: [] };
  if (command === "TABLE") return { explicit: [...LAND_FIELDS, "CHAIRS", "FLOWERS", "ROTATE"], inferred: [] };
  if (LAND_FURNITURE.includes(command)) return { explicit: [...LAND_FIELDS, "ROTATE"], inferred: [] };
  return undefined;
}

/** Other words for what lies past a fence, and the BEYOND value each means. */
const BEYOND_SYNONYMS: Record<string, BeyondType> = {
  NEIGHBOR: "NEIGHBOUR", NEIGHBOURS: "NEIGHBOUR", NEIGHBORS: "NEIGHBOUR", STREET: "ROAD",
  PAVEMENT: "FOOTPATH", SIDEWALK: "FOOTPATH", WALKWAY: "FOOTPATH", WOOD: "FOREST", WOODS: "FOREST"
};

/** Lines that belong to the other kind of file, and what to do with them. */
function otherSpec(keyword: string, plot: boolean): string | undefined {
  if (plot) {
    if (!BUILDING_COMMANDS.includes(keyword) || PLOT_COMMANDS.includes(keyword)) return undefined;
    return `${keyword} belongs in a building's plan, not on the plot, which holds ${PLOT_COMMANDS.slice(1, -1).join(", ")}. Move it into a "plan:House" beside the plot, and build it there with BUILDING NAME=House PLAN=House AT=(x,y).`;
  }
  if (keyword === "PLOT") return "A PLOT is the land, with its fence, gates, paths, plants and buildings. It stands at the top of the file beside the plan, not in it: a plan holds the building alone, with its terraces and balconies. Move PLOT and the garden there, and build this plan on it with BUILDING NAME=House PLAN=House AT=(x,y).";
  if (["GATE", "FENCE", "BUILDING", "CARPORT", "PATH", "POOL"].includes(keyword)) {
    return `${keyword} belongs on the plot, not in a building's plan: a plan holds the building alone, with its terraces and balconies, and the plot the land, its fence, gates, paths, garden, carports, pools and buildings. Move ${keyword} to a "plot:Lot" at the top of the file, beside the plan.`;
  }
  return undefined;
}

function tokenize(line: string, lineNumber: number, diagnostics: Diagnostic[]): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < line.length) {
    const char = line[index]!;
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === "#") break;
    const column = index + 1;
    // HASH=5Kd3...: a plan's hash is one word of letters and digits, though it may start with a digit.
    const previous = tokens.at(-1);
    if (previous?.text === "=" && tokens.at(-2)?.text === "HASH" && /[A-Za-z0-9]/.test(char)) {
      const word = /^[A-Za-z0-9]+/.exec(line.slice(index))![0];
      tokens.push({ type: "identifier", text: word, value: word, column });
      index += word.length;
      continue;
    }
    if (/[A-Za-z_]/.test(char)) {
      const match = line.slice(index).match(BARE_WORD)!;
      // A word that runs on into dashes, such as Bed- or Bed--2, is one bad name rather than a name and a sign.
      const runOn = /^[-A-Za-z0-9_]*/.exec(line.slice(index + match[0].length))![0];
      if (runOn) {
        diagnostics.push({
          code: "INVALID_NAME",
          message: `${match[0]}${runOn} is not a valid name: a dash must sit between letters, digits or _, as in Bed-2. Quote anything else, or write it as a LABEL.`,
          severity: "error",
          location: { line: lineNumber, column }
        });
        // Keep it as one word, so the rest of the line still parses.
        tokens.push({ type: "identifier", text: match[0] + runOn, value: match[0] + runOn, column });
        index += match[0].length + runOn.length;
        continue;
      }
      tokens.push({ type: "identifier", text: match[0], value: match[0], column });
      index += match[0].length;
      continue;
    }
    if (/\d/.test(char) || (char === "." && /\d/.test(line[index + 1] ?? ""))) {
      const match = line.slice(index).match(/^(?:\d+(?:\.\d+)?|\.\d+)(sqm|mm|cm|m)?/);
      if (match) {
        const raw = match[0];
        const unit = match[1] as Scalar["unit"];
        const scalar: Scalar = {
          value: Number.parseFloat(raw),
          unit,
          raw,
          location: { line: lineNumber, column }
        };
        tokens.push({ type: "number", text: raw, value: scalar, column });
        index += raw.length;
        continue;
      }
    }
    if (char === '"') {
      let value = "";
      let cursor = index + 1;
      let closed = false;
      while (cursor < line.length) {
        const current = line[cursor]!;
        if (current === '"') {
          closed = true;
          cursor += 1;
          break;
        }
        if (current === "\\") {
          // Only \" (a double quote) and \\ (a backslash) are escapes.
          const escaped = line[cursor + 1];
          if (escaped === undefined) break;
          if (escaped === '"' || escaped === "\\") value += escaped;
          else {
            diagnostics.push({
              code: "INVALID_ESCAPE",
              message: `Unknown escape \\${escaped} in a quoted string. Inside quotes write \\" for a double quote and \\\\ for a backslash; every other character stands for itself.`,
              severity: "error",
              location: { line: lineNumber, column: cursor + 1 }
            });
            value += escaped;
          }
          cursor += 2;
        } else {
          value += current;
          cursor += 1;
        }
      }
      if (!closed) {
        diagnostics.push({ code: "UNTERMINATED_STRING", message: "Unterminated string.", severity: "error", location: { line: lineNumber, column } });
      } else {
        tokens.push({ type: "string", text: value, value, column });
      }
      index = cursor;
      continue;
    }
    if ("[],=-+()".includes(char)) {
      tokens.push({ type: "symbol", text: char, value: char, column });
      index += 1;
      continue;
    }
    diagnostics.push({ code: "UNEXPECTED_CHARACTER", message: `Unexpected character: ${char}.`, severity: "error", location: { line: lineNumber, column } });
    index += 1;
  }
  tokens.push({ type: "eof", text: "", column: line.length + 1 });
  return tokens;
}

class LineParser {
  private index = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly line: number,
    private readonly diagnostics: Diagnostic[]
  ) {}

  location(token = this.peekToken()): SourceLocation {
    return { line: this.line, column: token.column };
  }

  peekToken(offset = 0): Token {
    return this.tokens[Math.min(this.index + offset, this.tokens.length - 1)]!;
  }

  peek(text: string): boolean {
    return this.peekToken().text === text;
  }

  take(): Token {
    const token = this.peekToken();
    this.index += 1;
    return token;
  }

  consume(text: string): boolean {
    if (!this.peek(text)) return false;
    this.take();
    return true;
  }

  error(code: string, message: string, token = this.peekToken()): void {
    this.diagnostics.push({ code, message, severity: "error", location: this.location(token) });
  }

  expect(text: string): Token | null {
    if (this.peek(text)) return this.take();
    this.error("EXPECTED_TOKEN", `Expected ${text}, found ${this.peekToken().text || "end of line"}.`);
    return null;
  }

  identifier(label = "identifier"): string | null {
    const token = this.peekToken();
    if (token.type !== "identifier") {
      this.error("EXPECTED_IDENTIFIER", `Expected ${label}.`, token);
      return null;
    }
    this.take();
    return token.text;
  }

  value(): ParameterValue | null {
    if (this.consume("[")) {
      const values: Array<string | Scalar | PointValue> = [];
      while (!this.peek("]") && this.peekToken().type !== "eof") {
        const value = this.peek("(") ? this.point() : this.scalarOrString();
        if (value === null) return null;
        values.push(value);
        if (!this.consume(",") && !this.peek("]")) {
          this.error("EXPECTED_COMMA", "Expected a comma between array values.");
          return null;
        }
      }
      if (!this.expect("]")) return null;
      return values;
    }
    if (this.peek("(")) return this.point();
    return this.scalarOrString();
  }

  /** (x,y): a point, two lengths. */
  private point(): PointValue | null {
    const open = this.take();
    const location = this.location(open);
    const coordinate = (): Scalar | null => {
      const value = this.scalarOrString();
      if (value === null) return null;
      if (typeof value === "string") {
        this.error("EXPECTED_SCALAR", `A point is two lengths in brackets, x then y, such as (12m,4.5m); ${value} is not a length.`, open);
        return null;
      }
      return value;
    };
    const x = coordinate();
    if (x === null) return null;
    if (!this.consume(",")) {
      this.error("EXPECTED_COMMA", "A point is two lengths in brackets, x then y, with a comma between: (12m,4.5m).");
      return null;
    }
    const y = coordinate();
    if (y === null || !this.expect(")")) return null;
    return { x, y, location };
  }

  private scalarOrString(): string | Scalar | null {
    const signToken = this.peekToken();
    const sign = this.consume("-") ? "-" : this.consume("+") ? "+" : undefined;
    const token = this.peekToken();
    if (token.type === "number") {
      this.take();
      const scalar = token.value as Scalar;
      if (!sign) return scalar;
      return {
        ...scalar,
        value: sign === "-" ? -scalar.value : scalar.value,
        sign,
        raw: `${sign}${scalar.raw}`,
        location: this.location(signToken)
      };
    }
    if (sign) {
      const name = token.type === "identifier" ? `; names start with a letter or _, so ${sign}${token.text} is not a name` : "";
      this.error("EXPECTED_SCALAR", `Expected a number after ${sign}${name}.`, token);
      return null;
    }
    if (token.type === "identifier" || token.type === "string") {
      this.take();
      return String(token.value);
    }
    this.error("EXPECTED_VALUE", "Expected a string, scalar, or array.", token);
    return null;
  }
}

/** A bare name for a quoted one: "Main bedroom" becomes MainBedroom. Undefined when no bare word comes out. */
function suggestName(name: string): string | undefined {
  const words = name.split(/[^A-Za-z0-9_-]+/).map((word) => word.replace(/^-+|-+$/g, "")).filter(Boolean);
  const joined = words.map((word) => word[0]!.toUpperCase() + word.slice(1)).join("");
  return joined && isBareWord(joined) ? joined : undefined;
}

/** A compass word written for a side: sides are the drawing's, so name the one meant. */
function compassHint(value: string | undefined): string {
  const side = ({ NORTH: "TOP", SOUTH: "BOTTOM", WEST: "LEFT", EAST: "RIGHT" } as Record<string, string>)[value ?? ""];
  return side ? ` (sides are the drawing's, not compass directions: for ${value} write ${side}, the side at the drawing's ${side.toLowerCase()})` : "";
}

function isPoint(value: unknown): value is PointValue {
  return typeof value === "object" && value !== null && "x" in value && "y" in value;
}

function scalar(value: ParameterValue | undefined): Scalar | undefined {
  return value !== undefined && !Array.isArray(value) && typeof value !== "string" && !isPoint(value) ? value : undefined;
}

function point(value: ParameterValue | undefined): PointValue | undefined {
  return isPoint(value) ? value : undefined;
}

function pointArray(value: ParameterValue | undefined): PointValue[] | undefined {
  return Array.isArray(value) && value.every(isPoint) ? value as PointValue[] : undefined;
}

function stringValue(value: ParameterValue | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** TABLE FLOWERS=TRUE: a vase of flowers in the middle of its top. Anything but TRUE or FALSE is an error. */
function tableFlowersOf(parser: LineParser, value: ParameterValue | undefined, token: Token): true | undefined {
  const written = stringValue(value);
  if (value !== undefined && written !== "TRUE" && written !== "FALSE") {
    parser.error("INVALID_PARAMETER", "A table has a vase of flowers in the middle of its top or none: write FLOWERS=TRUE or FLOWERS=FALSE. Their kind and number are not written.", token);
  }
  return written === "TRUE" ? true : undefined;
}

function scalarArray(value: ParameterValue | undefined): Scalar[] | undefined {
  return Array.isArray(value) && value.every((entry) => typeof entry !== "string" && !isPoint(entry)) ? value as Scalar[] : undefined;
}

/** A grid line: GRID's index, a unitless number, or the NAME of a line GRIDLINE adds. */
function lineRef(value: ParameterValue | undefined): GridLineRef | undefined {
  if (value === undefined || Array.isArray(value) || isPoint(value)) return undefined;
  return typeof value === "string" || value.unit === undefined ? value : undefined;
}

function lineRefArray(value: ParameterValue | undefined): GridLineRef[] | undefined {
  return Array.isArray(value) && value.every((entry) => lineRef(entry) !== undefined) ? value as GridLineRef[] : undefined;
}

function stringArray(value: ParameterValue | undefined): string[] | undefined {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string") ? value as string[] : undefined;
}

/** What OPTION= and GROUP= on a line say, filled in by parseDefinition. */
interface OptionTag {
  options?: string[];
  group?: string;
  groups?: string[];
}

/** How a file is read: a building plan (GRID first) or a plot spec (PLOT first); builtin for the plans core writes itself. */
interface ReadMode {
  plot: boolean;
  builtin?: boolean;
}

function parseDefinition(line: string, lineNumber: number, diagnostics: Diagnostic[], mode: ReadMode = { plot: false }, tag: OptionTag = {}): Definition | GroupDefinition | null {
  const initialDiagnostics = diagnostics.length;
  const parser = new LineParser(tokenize(line, lineNumber, diagnostics), lineNumber, diagnostics);
  if (parser.peekToken().type === "eof") return null;
  const inferredDefinition = parser.peek("INFER");
  if (inferredDefinition) parser.take();
  const keywordToken = parser.peekToken();
  const keyword = parser.identifier("command");
  if (!keyword) return null;
  const location = parser.location(keywordToken);
  // On a plot, a carport's roof: ROOF OVER=Cars.
  const carportRoof = mode.plot && keyword === "ROOF" && /\sOVER=/.test(line);
  const elsewhere = mode.builtin || carportRoof ? undefined : otherSpec(keyword, mode.plot);
  if (elsewhere) {
    parser.error(mode.plot ? "PLAN_PART_IN_PLOT" : "PLOT_PART_IN_PLAN", elsewhere, keywordToken);
    return null;
  }
  const schema = mode.plot ? plotCommandFields(keyword) : commandFields(keyword);
  if (!schema) {
    const named = FURNITURE_NAMES[keyword];
    const partition = PARTITION_NAMES[keyword];
    const hint = partition ? ` Write ${partition} for a wall that stands inside a room without dividing it.` : named === "BIDET" ? " Write BIDET for a bidet that stands on the floor." : named === "BIDET TYPE=WALL_HUNG" ? " Write BIDET ... TYPE=WALL_HUNG for a bidet hung on its wall." : named === "TABLE TYPE=COFFEE" ? " Write TABLE ... TYPE=COFFEE for a low table at a sofa." : named === "DESK TYPE=VANITY" ? " Write DESK ... TYPE=VANITY for a make-up desk with its mirror. The vanity in a bathroom is a SINK." : named === "COOKTOP" ? " Write COOKTOP for a hob." : named && /^(FIREPLACE|CHIMNEY|VENT)/.test(named) ? ` Write ${named} for ${article(keyword.toLowerCase().replace(/_/g, " "))}.` : named ? ` Write OVEN for ${article(keyword.toLowerCase())} with its oven under the hob, or COOKTOP for a hob alone.` : didYouMean(keyword, COMMANDS);
    parser.error("UNKNOWN_COMMAND", `Unknown command ${keyword}.${mode.plot ? didYouMean(keyword, PLOT_COMMANDS) : hint}`, keywordToken);
    return null;
  }
  if (inferredDefinition && keyword !== "WINDOW" && keyword !== "DOOR" && keyword !== "OPENING") {
    parser.error("INVALID_INFERRED_DEFINITION", "Only WINDOW, DOOR, and OPENING definitions can use leading INFER.", keywordToken);
    return null;
  }

  const fields: Fields = {};
  const inferred: InferredProperties = {};
  // Parameters whose value was written as a quoted string.
  const quoted = new Set<string>();
  let infer = false;
  while (parser.peekToken().type !== "eof") {
    if (parser.peek("INFER") && parser.peekToken(1).text !== "=") {
      const modifier = parser.take();
      if (infer) parser.error("DUPLICATE_MODIFIER", "INFER may appear only once.", modifier);
      infer = true;
      continue;
    }
    const fieldToken = parser.peekToken();
    const field = parser.identifier("parameter name");
    if (!field || !parser.expect("=")) return null;
    // OPTION=Kid and GROUP=Bedroom2: when the line is in the plan, kept apart from what the line is.
    if (!infer && (field === "OPTION" || (field === "GROUP" && keyword !== "GROUP"))) {
      if (WITHOUT_OPTIONS[keyword]) {
        parser.error("OPTION_NOT_ALLOWED", `${keyword} takes no ${field}: ${WITHOUT_OPTIONS[keyword]}. Put OPTION on the lines that differ between options.`, fieldToken);
        return null;
      }
      if ((field === "OPTION" ? tag.options : tag.group ?? tag.groups) !== undefined) {
        parser.error("DUPLICATE_PARAMETER", `Duplicate parameter ${field}.`, fieldToken);
        return null;
      }
      const value = parser.value();
      if (value === null) return null;
      if (field === "GROUP") {
        const groups = typeof value === "string" ? undefined : stringArray(value);
        if (groups?.length) {
          tag.groups = groups;
          continue;
        }
        if (typeof value !== "string" || !value) {
          parser.error("INVALID_PARAMETER", `${keyword} GROUP must be the name of a group of options, such as GROUP=Bedroom2.`, fieldToken);
          return null;
        }
        tag.group = value;
        continue;
      }
      const options = typeof value === "string" ? [value] : stringArray(value);
      if (!options?.length || options.some((option) => !option)) {
        parser.error("INVALID_PARAMETER", `${keyword} OPTION must be the name of an option, such as OPTION=Kid, or a list of them, such as OPTION=[Porch,PorchRoof] for an object in the plan only when both are picked.`, fieldToken);
        return null;
      }
      const repeated = options.find((option, index) => options.indexOf(option) !== index);
      if (repeated !== undefined) {
        parser.error("INVALID_PARAMETER", `${keyword} OPTION names ${formatString(repeated)} twice. Name each option once.`, fieldToken);
        return null;
      }
      tag.options = options;
      continue;
    }
    const target = infer ? inferred : fields;
    if (fields[field] !== undefined || inferred[field] !== undefined) {
      parser.error("DUPLICATE_PARAMETER", `Duplicate parameter ${field}.`, fieldToken);
      return null;
    }
    const allowed = infer ? schema.inferred : schema.explicit;
    if (!allowed.includes(field)) {
      parser.error(
        "UNKNOWN_PARAMETER",
        infer
          ? field === "OPTION" || field === "GROUP" ? `${field} goes before INFER: everything after INFER is computed. Move ${field}=... before INFER.` : `The compiler computes no ${field} for ${keyword}, so "inferred" cannot say it. Remove it.`
          : field === "DEPTH" && (ROUND_PLANTS as readonly string[]).includes(keyword)
            ? `A ${keyword} is round, WIDTH across, so it takes no DEPTH. Remove DEPTH${keyword === "TREE" ? " and give the crown's width as WIDTH" : keyword === "PLANT" ? " and give how far its leaves spread as WIDTH" : ""}.`
            : field === "CLEARANCE" && keyword === "PLANT"
              ? "A potted plant needs no clear floor round it, so it takes no CLEARANCE. Remove CLEARANCE."
            : mode.plot && keyword === "TREE" && ["WALL", "OFFSET", "PADDING"].includes(field)
              ? "A TREE stands where it grows and is not moved with the fence, a path or a building: give its trunk's place as AT=(x,y), in millimetres from the plot's origin."
            : field === "ROTATE" && keyword in FIXED_FURNITURE
              ? cannotTurn(keyword as FurnitureType)
            : keyword === "TERRACE" && field === "ROOF"
              ? "A TERRACE takes no ROOF parameter: cover it with a ROOF of its own, whose OVER is the terrace's name, which is a lean-to against the house unless it says TYPE=FLAT, HIP or GABLE."
              : keyword === "OPENING" && field === "ENTRANCE"
                  ? "The main entrance is a DOOR: write ENTRANCE=TRUE on a DOOR to the outside or to a terrace, not on an OPENING."
              : keyword === "WINDOW" && field === "GLASS"
                  ? "A WINDOW is glass already, so it takes no GLASS. GLASS=TRUE goes on a DOOR, which may stand inside the window's OFFSET and WIDTH."
                  : keyword === "DOOR" && field === "CURTAINS"
                    ? "Curtains hang on a WINDOW: write WINDOW with the door's WALL, OFFSET and WIDTH, or a wider one, with TALL=TRUE CURTAINS=TRUE. The DOOR is set into it."
                    : keyword === "DOOR" && field === "TALL"
                      ? "A DOOR keeps its height, 2100mm. For glass over it, write a WINDOW with TALL=CEILING whose OFFSET and WIDTH hold the door's."
                      : `Unknown ${keyword} parameter ${field}.`,
        fieldToken
      );
      return null;
    }
    if (parser.peekToken().type === "string") quoted.add(field);
    const value = parser.value();
    if (value === null) return null;
    const gridLines = !infer && keyword === "GRIDLINE" && (field === "X" || field === "Y");
    if (!gridLines) {
      const signed = (Array.isArray(value) ? value : [value]).find((entry) => typeof entry !== "string" && !isPoint(entry) && (entry.sign === "+" || (entry.sign === "-" && keyword === "GRID")));
      if (signed && typeof signed !== "string" && !isPoint(signed)) {
        diagnostics.push({
          code: "UNEXPECTED_SIGN",
          message: `${keyword} ${field} cannot use ${signed.sign}. Only a GRIDLINE's X and Y are measured from another line, with + or -; GRID's lines are where each lies from line 0.`,
          severity: "error",
          location: signed.location
        });
        return null;
      }
    }
    target[field] = value;
  }

  if ((tag.group ?? tag.groups) !== undefined && tag.options === undefined) {
    parser.error("MISSING_PARAMETER", `${keyword} GROUP=${formatString(tag.group ?? tag.groups!.join(","))} names the group of the line's option: write OPTION=name with it.`, keywordToken);
    return null;
  }
  if ((tag.groups?.length ?? 1) !== (tag.group !== undefined || tag.groups ? tag.options!.length : 1)) {
    parser.error("INVALID_PARAMETER", `${keyword} GROUP names the group of each option in OPTION, in their order: with OPTION=[${tag.options!.map(formatString).join(",")}] write a list of ${tag.options!.length} groups, "" for an option in none.`, keywordToken);
    return null;
  }

  const absent = new Set<string>();
  const missing = (field: string): boolean => {
    if (fields[field] !== undefined) return false;
    absent.add(field);
    parser.error("MISSING_PARAMETER", `${keyword} requires ${field}.`, keywordToken);
    return true;
  };
  const invalid = (field: string, expected: string): void => {
    if (absent.has(field)) return; // Said already: it is not there.
    parser.error("INVALID_PARAMETER", `${keyword} ${field} must be ${expected}.`, keywordToken);
  };
  // LABEL: the text drawn for a named space or storey; references keep using NAME.
  const label = stringValue(fields.LABEL);
  if (fields.LABEL !== undefined && !label?.trim()) invalid("LABEL", 'a nonempty string, such as LABEL="Main bedroom"');
  const labelled = label === undefined ? {} : { label };

  if (keyword === "GROUP") {
    missing("NAME");
    const name = stringValue(fields.NAME);
    if (fields.NAME !== undefined && !name) invalid("NAME", "the name of a group of options, such as NAME=Bedroom2");
    const pick = stringValue(fields.PICK) ?? "ONE";
    if (pick !== "ONE" && pick !== "ANY") invalid("PICK", "ONE, radio buttons that pick exactly one option, or ANY, checkboxes that pick any of them");
    const defaults = typeof fields.DEFAULT === "string" ? [fields.DEFAULT] : stringArray(fields.DEFAULT);
    if (fields.DEFAULT !== undefined && (!defaults || defaults.some((option) => !option))) {
      invalid("DEFAULT", "the option picked when nobody chooses, such as DEFAULT=Kid, or for PICK=ANY a list of them, such as DEFAULT=[Front,Back]");
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "group", name: name!, ...labelled, pick: pick as GroupDefinition["pick"], ...(defaults ? { defaults } : {}), location };
  }

  if (mode.plot && !carportRoof) return plotDefinition(keyword, { fields, inferred, location, keywordToken, parser, diagnostics, initialDiagnostics, missing, invalid, labelled });

  if (keyword === "GRID") {
    missing("LINES_X");
    missing("LINES_Y");
    const linesX = scalarArray(fields.LINES_X);
    const linesY = scalarArray(fields.LINES_Y);
    if (!linesX?.length) invalid("LINES_X", "a nonempty array of lengths");
    if (!linesY?.length) invalid("LINES_Y", "a nonempty array of lengths");
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "grid", linesX: linesX!, linesY: linesY!, inferred, location };
  }

  // GRIDLINE NAME=Core X=-1.2m FROM=2: a named grid line, measured from another line on its axis (line 0 without FROM).
  if (keyword === "GRIDLINE") {
    missing("NAME");
    const name = stringValue(fields.NAME);
    // A grid line's NAME stands in X, Y and FROM where an index would, so it is a bare word, never quoted.
    const bare = name === undefined ? undefined : suggestName(name);
    if (fields.NAME !== undefined && !isBareWord(name ?? "")) invalid("NAME", `a bare word (letters, digits, _ and -) such as ${bare ?? "Core"}: it stands in X, Y and FROM where an index would`);
    if ((fields.X === undefined) === (fields.Y === undefined)) {
      parser.error(
        fields.X === undefined ? "MISSING_PARAMETER" : "CONFLICTING_PARAMETERS",
        "GRIDLINE takes X or Y, not both: X=4m adds a line across X (upright on the drawing) 4m from FROM, Y=4m a level one.",
        keywordToken
      );
    }
    const axis = fields.X !== undefined ? "X" : "Y";
    const offset = scalar(fields[axis]);
    if (fields[axis] !== undefined && (!offset || offset.unit === "sqm")) invalid(axis, `a length from FROM (from line 0 without FROM), such as ${axis}=4m, ${axis}=+1.2m or ${axis}=-1.2m`);
    const from = lineRef(fields.FROM);
    if (fields.FROM !== undefined && (!from || (typeof from !== "string" && (from.sign !== undefined || !Number.isInteger(from.value))))) {
      invalid("FROM", "the grid line it is measured from: GRID's index, such as FROM=2, or another GRIDLINE's NAME, such as FROM=Core");
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "gridline", name: name!, axis, offset: offset!, ...(from !== undefined ? { from } : {}), location };
  }

  if (keyword === "STOREY") {
    missing("NAME");
    const name = stringValue(fields.NAME);
    const height = scalar(fields.HEIGHT);
    if (name === undefined || name.length === 0) invalid("NAME", "a nonempty string");
    if (fields.HEIGHT !== undefined && !height) invalid("HEIGHT", "a length such as 3m");
    // BASEMENT=TRUE: a storey below the ground.
    const basement = stringValue(fields.BASEMENT);
    if (fields.BASEMENT !== undefined && basement !== "TRUE" && basement !== "FALSE") invalid("BASEMENT", "TRUE or FALSE");
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "storey", name: name!, ...labelled, height, ...(basement === "TRUE" ? { basement: true } : {}), inferred, location };
  }

  if (keyword === "ROOF") {
    const typeValue = stringValue(fields.TYPE);
    if (fields.TYPE !== undefined && !(ROOF_TYPES as readonly string[]).includes(typeValue ?? "")) {
      invalid("TYPE", fields.OVER !== undefined
        ? "SHED, FLAT, HIP, or GABLE: SHED is one slope (the default), FLAT has none, HIP slopes up from every eave, GABLE has an upright gable at each short end"
        : "HIP, GABLE, SHED, or FLAT: HIP slopes up from every eave (the default), GABLE ends some eaves in an upright gable, SHED is one slope, FLAT is flat behind a parapet");
    }
    // OVER=Veranda: a roof on posts over a terrace, a lean-to (SHED) unless TYPE says otherwise.
    const over = stringValue(fields.OVER);
    if (fields.OVER !== undefined && !over) invalid("OVER", "the NAME of a TERRACE, such as OVER=Veranda: the terrace this roof covers");
    const type = (typeValue ?? (over !== undefined ? TERRACE_ROOF_TYPE : "HIP")) as RoofType;
    const pitch = scalar(fields.PITCH);
    if (fields.PITCH !== undefined && (!pitch || pitch.unit !== undefined)) invalid("PITCH", "the slope in degrees, a plain number such as PITCH=35");
    const overhang = scalar(fields.OVERHANG);
    if (fields.OVERHANG !== undefined && !overhang) invalid("OVERHANG", "a length such as 400mm: how far the eaves stand out past the outer walls");
    const down = stringValue(fields.DOWN);
    if (fields.DOWN !== undefined && !["TOP", "BOTTOM", "LEFT", "RIGHT"].includes(down ?? "")) invalid("DOWN", `TOP, BOTTOM, LEFT, or RIGHT: the side the roof slopes down towards${compassHint(down)}`);
    const gables = stringArray(fields.GABLES);
    if (fields.GABLES !== undefined && !gables?.length) invalid("GABLES", "an array of walls, such as GABLES=[Living_LEFT,Bed2_RIGHT]");
    // COVERS=[Terrace]: the storey's own roof carries on over these terraces.
    const covers = stringArray(fields.COVERS);
    if (fields.COVERS !== undefined && !covers?.length) invalid("COVERS", "an array of terraces, such as COVERS=[Terrace]: the terraces the house's roof carries on over");
    if (over !== undefined && fields.COVERS !== undefined) {
      parser.error("CONFLICTING_PARAMETERS", `ROOF OVER=${formatString(over)} takes no COVERS: OVER gives one terrace a roof of its own, and COVERS carries the house's roof on over terraces. Remove COVERS, or remove OVER to describe the house's roof.`, keywordToken);
    }
    // Parameters that do not fit the type: say which to remove.
    const unfit = type === "FLAT" ? ["PITCH", "OVERHANG", "DOWN", "GABLES"] : type === "SHED" ? ["GABLES"] : ["DOWN"];
    const written = unfit.filter((field) => fields[field] !== undefined);
    if (over !== undefined && fields.GABLES !== undefined && type !== "SHED" && type !== "FLAT") {
      parser.error("CONFLICTING_PARAMETERS", `ROOF OVER=${formatString(over)} takes no GABLES: a TYPE=GABLE roof over a terrace has its gables at its short ends. Remove GABLES.`, keywordToken);
    } else if (written.length > 0) {
      const why = type === "FLAT"
        ? over !== undefined ? `a flat roof over a ${carportRoof ? "carport" : "terrace"} covers its ground, with no slope` : "a flat roof stops at its parapet, with no slope or eaves"
        : type === "SHED" ? "a shed roof's sides are gables already" : "DOWN is the side a SHED roof falls towards";
      parser.error("CONFLICTING_PARAMETERS", `ROOF${over !== undefined && !carportRoof ? ` OVER=${formatString(over)}` : ""} TYPE=${type} takes no ${written.join(" or ")}: ${why}. Remove ${written.join(" and ")}${type === "SHED" || type === "FLAT" ? "" : ", or write TYPE=SHED"}.`, keywordToken);
    }
    const kneeWall = scalar(fields.KNEE_WALL);
    if (fields.KNEE_WALL !== undefined && (!kneeWall || over !== undefined || type === "FLAT")) {
      invalid("KNEE_WALL", "a height on a pitched house roof, such as KNEE_WALL=1100mm. Leave it out on a flat or terrace roof");
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return {
      kind: "roof",
      ...(kneeWall ? { kneeWall } : {}),
      ...(over !== undefined ? { over } : {}),
      ...(typeValue !== undefined ? { type } : {}),
      ...(pitch ? { pitch } : {}),
      ...(overhang ? { overhang } : {}),
      ...(down ? { down: down as WallSide } : {}),
      ...(gables ? { gables } : {}),
      ...(covers ? { covers } : {}),
      inferred,
      location
    };
  }

  if (keyword === "STAIR" || keyword === "VOID") {
    missing("NAME");
    missing("X");
    missing("Y");
    if (keyword === "STAIR") missing("UP");
    const name = stringValue(fields.NAME);
    const x = lineRefArray(fields.X);
    const y = lineRefArray(fields.Y);
    const up = stringValue(fields.UP);
    if (name === undefined || name.length === 0) invalid("NAME", "a nonempty string");
    if (x?.length !== 2) invalid("X", "an array of two grid lines, each an index or a GRIDLINE's NAME");
    if (y?.length !== 2) invalid("Y", "an array of two grid lines, each an index or a GRIDLINE's NAME");
    if (keyword === "STAIR" && fields.UP !== undefined && !["TOP", "BOTTOM", "LEFT", "RIGHT"].includes(up ?? "")) {
      invalid("UP", `TOP, BOTTOM, LEFT, or RIGHT: the direction you walk going up${compassHint(up)}`);
    }
    const turn = stringValue(fields.TURN);
    if (fields.TURN !== undefined && turn !== "LEFT" && turn !== "RIGHT") {
      invalid("TURN", "LEFT or RIGHT: the way you turn between the flights");
    }
    // TURN alone means a U stair, so SHAPE is only needed for L and C (or to be explicit).
    const shapeValue = stringValue(fields.SHAPE);
    if (fields.SHAPE !== undefined && shapeValue !== "STRAIGHT" && shapeValue !== "L" && shapeValue !== "U" && shapeValue !== "C" && shapeValue !== "SPIRAL") invalid("SHAPE", "STRAIGHT, L, U, C or SPIRAL");
    const shape = (shapeValue ?? (turn ? "U" : "STRAIGHT")) as StairShape;
    if (keyword === "STAIR" && shape !== "STRAIGHT" && fields.TURN === undefined) {
      parser.error("MISSING_PARAMETER", `STAIR SHAPE=${shape} requires TURN=LEFT or TURN=RIGHT: the way you turn between the flights.`, keywordToken);
    }
    if (shape === "STRAIGHT" && fields.TURN !== undefined && fields.SHAPE !== undefined) invalid("TURN", "omitted for SHAPE=STRAIGHT");
    const outside = stringValue(fields.OUTSIDE);
    if (fields.OUTSIDE !== undefined && outside !== "TRUE" && outside !== "FALSE") invalid("OUTSIDE", "TRUE or FALSE");
    if (shape === "SPIRAL" && fields.WINDERS !== undefined) invalid("WINDERS", "omitted for a SPIRAL, whose treads already turn");
    const winders = stringValue(fields.WINDERS);
    if (fields.WINDERS !== undefined && winders !== "TRUE" && winders !== "FALSE") invalid("WINDERS", "TRUE or FALSE");
    if (winders === "TRUE" && shape === "STRAIGHT") invalid("WINDERS", "used only with SHAPE=L, U, or C, which turn");
    const stairWidth = scalar(fields.WIDTH);
    if (fields.WIDTH !== undefined && !stairWidth) invalid("WIDTH", "a length");
    if (fields.WIDTH !== undefined && shape !== "L" && shape !== "C") invalid("WIDTH", "used only with SHAPE=L or SHAPE=C: straight and U flights fill the stair's width");
    const [first, last] = [scalar(fields.FIRST), scalar(fields.LAST)];
    for (const [field, value] of [["FIRST", first], ["LAST", last]] as const) {
      if (fields[field] === undefined) continue;
      if (!value) invalid(field, "a length: how long that flight is, without its landing");
      else if (shape !== "U" && shape !== "C") invalid(field, `used only with SHAPE=U or SHAPE=C, whose first and last flights lie side by side: ${shape === "L" ? "an L's flights are as long as the two sides of its rectangle" : "a straight stair is one flight, as long as its rectangle"}`);
    }
    if (first && last) invalid("LAST", "left out beside FIRST: write only the shorter flight, and the other one fills the stair's rectangle");
    if (diagnostics.length > initialDiagnostics) return null;
    return {
      kind: keyword === "STAIR" ? "stair" : "void",
      name: name!,
      ...labelled,
      x: x as [GridLineRef, GridLineRef],
      y: y as [GridLineRef, GridLineRef],
      merge: [],
      up: keyword === "STAIR" ? up as WallSide : undefined,
      turn: turn as "LEFT" | "RIGHT" | undefined,
      shape: keyword === "STAIR" ? shape : undefined,
      ...(outside === "TRUE" ? { outside: true as const } : {}),
      winders: winders === "TRUE" ? true : undefined,
      stairWidth,
      shortFlight: first ? { flight: "FIRST", length: first } : last ? { flight: "LAST", length: last } : undefined,
      inferred,
      location
    };
  }

  if (keyword === "ROOM" || keyword === "TERRACE") {
    missing("NAME");
    missing("X");
    missing("Y");
    const name = stringValue(fields.NAME);
    const roomType = stringValue(fields.TYPE);
    const x = lineRefArray(fields.X);
    const y = lineRefArray(fields.Y);
    const merge = fields.MERGE === undefined ? [] : stringArray(fields.MERGE);
    if (name === undefined || name.length === 0) invalid("NAME", "a nonempty string");
    if (x?.length !== 2) invalid("X", "an array of two grid lines, each an index or a GRIDLINE's NAME");
    if (y?.length !== 2) invalid("Y", "an array of two grid lines, each an index or a GRIDLINE's NAME");
    if (!merge) invalid("MERGE", "an array of room names");
    const overhang = stringValue(fields.OVERHANG);
    if (fields.OVERHANG !== undefined && overhang !== "TRUE" && overhang !== "FALSE") invalid("OVERHANG", "TRUE or FALSE");
    const half = stringValue(fields.HALF);
    if (fields.HALF !== undefined && !(HALF_CORNERS as readonly string[]).includes(half ?? "")) {
      invalid("HALF", `the corner of the rectangle the room keeps: ${HALF_CORNERS.join(", ")}`);
    }
    if (fields.TYPE !== undefined) {
      if (keyword === "TERRACE" && roomType === "CARPORT" && !mode.builtin) {
        parser.error("PLOT_PART_IN_PLAN", "A carport stands on the plot, not in a building's plan: write CARPORT NAME=Carport WIDTH=3m DEPTH=5.5m AT=(x,y) ENTRANCE=BOTTOM on the PLOT, with FROM=House_BOTTOM_RIGHT to keep it beside the house. Leave it out of the plan, or make this an open terrace by removing TYPE.", keywordToken);
      } else if (keyword === "TERRACE") {
        if (!roomType || !(TERRACE_TYPES as readonly string[]).includes(roomType)) {
          const hint = PAVED_NAMES.includes(roomType ?? "") ? " Leave TYPE out." : GARDEN_NAMES.includes(roomType ?? "") ? " Write TYPE=GARDEN." : didYouMean(roomType ?? "", ["GARDEN"]);
          parser.error("INVALID_PARAMETER", `TERRACE TYPE takes one value, GARDEN: planted ground, grass where trees, bushes and flowers grow. Without TYPE a terrace is paved.${hint}`, keywordToken);
        }
      } else if (!roomType || !(ROOM_TYPES as readonly string[]).includes(roomType)) {
        const planted = GARDEN_NAMES.includes(roomType ?? "") || roomType === "GARDEN";
        if (planted || PAVED_NAMES.includes(roomType ?? "")) {
          parser.error("INVALID_PARAMETER", `ROOM TYPE=${roomType} is no room: ground open to the sky is a TERRACE, ${planted ? "with TYPE=GARDEN where it is planted and without TYPE where it is paved" : "without TYPE where it is paved and with TYPE=GARDEN where it is planted"}. Write TERRACE in place of ROOM.`, keywordToken);
        } else invalid("TYPE", `one of ${ROOM_TYPES.join(", ")}`);
      }
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return {
      kind: keyword === "ROOM" ? "room" : "terrace",
      name: name!,
      ...labelled,
      ...(keyword === "TERRACE" ? { terraceType: roomType as TerraceType | undefined } : { roomType: roomType as RoomType | undefined }),
      x: x as [GridLineRef, GridLineRef],
      y: y as [GridLineRef, GridLineRef],
      merge: merge!,
      overhang: overhang === "TRUE" ? true : undefined,
      ...(half !== undefined ? { half: half as HalfCorner } : {}),
      inferred,
      location
    };
  }

  if (keyword === "DEFAULT") {
    const innerThickness = scalar(fields.INNER_THICKNESS);
    const bearingThickness = scalar(fields.BEARING_THICKNESS);
    const outerThickness = scalar(fields.OUTER_THICKNESS);
    if (fields.INNER_THICKNESS !== undefined && !innerThickness) invalid("INNER_THICKNESS", "a scalar");
    if (fields.BEARING_THICKNESS !== undefined && !bearingThickness) invalid("BEARING_THICKNESS", "a scalar");
    if (fields.OUTER_THICKNESS !== undefined && !outerThickness) invalid("OUTER_THICKNESS", "a scalar");
    if (Object.keys(fields).length === 0) parser.error("MISSING_PARAMETER", "DEFAULT requires at least one thickness.", keywordToken);
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "default", innerThickness, bearingThickness, outerThickness, location };
  }

  if (keyword === "APARTMENT") {
    const level = scalar(fields.LEVEL);
    if (fields.LEVEL !== undefined && !(level && level.unit === undefined && Number.isInteger(level.value) && level.value >= 0 && level.value <= APARTMENT_LEVEL_MAX)) {
      invalid("LEVEL", `how many storeys above the street the apartment is, a whole number from 0 to ${APARTMENT_LEVEL_MAX}`);
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "apartment", ...(level ? { level: level.value } : {}), location };
  }

  if (keyword === "BEARING") {
    const x = fields.X === undefined ? [] : lineRefArray(fields.X);
    const y = fields.Y === undefined ? [] : lineRefArray(fields.Y);
    if (!x) invalid("X", "an array of grid lines, each an index or a GRIDLINE's NAME");
    if (!y) invalid("Y", "an array of grid lines, each an index or a GRIDLINE's NAME");
    if (x?.length === 0 && y?.length === 0) parser.error("MISSING_PARAMETER", "BEARING requires X or Y.", keywordToken);
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "bearing", x: x!, y: y!, location };
  }

  // CHIMNEY and VENT: a shaft in a wall, placed along it as furniture is, rising through the storeys above.
  if (keyword === "CHIMNEY" || keyword === "VENT") {
    missing("WALL");
    missing("OFFSET");
    missing("WIDTH");
    const wall = stringValue(fields.WALL);
    const offset = scalar(fields.OFFSET);
    const width = scalar(fields.WIDTH);
    const depth = scalar(fields.DEPTH);
    if (fields.WALL !== undefined && !wall) invalid("WALL", "a room wall such as Living_TOP, the wall the shaft stands in");
    if (fields.OFFSET !== undefined && !offset) invalid("OFFSET", "a length along the wall from its low end");
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length, the shaft's size along its wall");
    if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a length, how far the shaft stands out from the wall's inner face into the room");
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "shaft", shaftType: keyword, wall: wall!, offset: offset!, width: width!, ...(depth ? { depth } : {}), inferred, location };
  }

  // STEPS and RAILING: what stands along a terrace's edge, on a whole side of it or, with OFFSET and WIDTH, a part.
  if (keyword === "STEPS" || keyword === "RAILING") {
    missing("WALL");
    const wall = stringValue(fields.WALL);
    const offset = scalar(fields.OFFSET);
    const width = scalar(fields.WIDTH);
    if (fields.WALL !== undefined && !wall) invalid("WALL", "a side of a terrace, such as Porch_BOTTOM");
    if (fields.OFFSET !== undefined && !offset) invalid("OFFSET", "a length along the side from its low end");
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length along the side");
    if ((fields.OFFSET === undefined) !== (fields.WIDTH === undefined)) {
      parser.error("MISSING_PARAMETER", `${keyword} on a part of a side takes both OFFSET and WIDTH, and this one has only ${fields.OFFSET === undefined ? "WIDTH" : "OFFSET"}. Add ${fields.OFFSET === undefined ? "OFFSET" : "WIDTH"}, or remove ${fields.OFFSET === undefined ? "WIDTH" : "OFFSET"} for the whole side.`, keywordToken);
    }
    if (keyword === "STEPS") {
      const treads = fields.TREADS === undefined ? undefined : treadsOf(fields.TREADS, "TREADS", invalid);
      if (diagnostics.length > initialDiagnostics) return null;
      return { kind: "steps", wall: wall!, ...(offset ? { offset, width: width! } : {}), ...(treads !== undefined ? { treads } : {}), inferred, location };
    }
    if (fields.OFFSET !== undefined && wall && !/_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/.test(wall)) {
      parser.error("MISSING_PARAMETER", "A RAILING with OFFSET and WIDTH stands on a part of one side, and this one names no side. Add WALL, or remove OFFSET and WIDTH for every open side.", keywordToken);
    }
    const type = stringValue(fields.TYPE);
    if (fields.TYPE !== undefined && !(RAILING_TYPES as readonly string[]).includes(type ?? "")) {
      const named = RAILING_NAMES[type ?? ""];
      parser.error("INVALID_PARAMETER", `RAILING TYPE must be ${RAILING_TYPES.slice(0, -1).join(", ")} or ${RAILING_TYPES.at(-1)}: OPEN is bars (the default), SOLID a parapet, GLASS panes, and SLATS a screen of upright slats.${named ? ` Write TYPE=${named}.` : didYouMean(type ?? "", RAILING_TYPES)}`, keywordToken);
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "railing", wall: wall!, ...(offset ? { offset, width: width! } : {}), ...(type !== undefined ? { type: type as RailingType } : {}), inferred, location };
  }

  // PARTITION: a wall inside a room, placed as furniture is; the one of WIDTH and DEPTH left out is its thickness.
  if (keyword === "PARTITION") {
    missing("WALL");
    missing("OFFSET");
    const wall = stringValue(fields.WALL);
    const offset = scalar(fields.OFFSET);
    const padding = scalar(fields.PADDING);
    const width = scalar(fields.WIDTH);
    const depth = scalar(fields.DEPTH);
    const height = scalar(fields.HEIGHT);
    const type = stringValue(fields.TYPE);
    if (fields.WALL !== undefined && !wall) invalid("WALL", "a room wall such as Living_TOP, the wall the partition is placed from");
    if (fields.OFFSET !== undefined && !offset) invalid("OFFSET", "a length along the wall from its low end");
    if (fields.PADDING !== undefined && !padding) invalid("PADDING", "a length, how far from its wall the partition starts");
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length, the partition's size along its wall");
    if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a length, the partition's size out from its wall");
    if (fields.HEIGHT !== undefined && !height) invalid("HEIGHT", "a length, how high the partition stands; leave it out from floor to ceiling");
    if (fields.WIDTH === undefined && fields.DEPTH === undefined) {
      parser.error("MISSING_PARAMETER", "PARTITION requires the length it runs: DEPTH=900mm when it runs out from its wall, WIDTH=2400mm when it runs along it.", keywordToken);
    }
    if (fields.TYPE !== undefined && !(PARTITION_TYPES as readonly string[]).includes(type ?? "")) {
      const meant = PARTITION_TYPE_NAMES[type ?? ""];
      invalid("TYPE", `one of GLASS, SLATS${meant ? `: write TYPE=${meant}` : meant === "" ? ": leave TYPE out for a solid wall" : "; leave TYPE out for a solid wall"}`);
    }
    if (diagnostics.length > initialDiagnostics) return null;
    return {
      kind: "partition", ...(type ? { partitionType: type as PartitionType } : {}), wall: wall!, offset: offset!,
      ...(padding ? { padding } : {}), ...(width ? { width } : {}), ...(depth ? { depth } : {}), ...(height ? { height } : {}),
      inferred, location
    };
  }

  if (keyword === "COLUMN") {
    missing("X");
    missing("Y");
    const x = lineRef(fields.X);
    const y = lineRef(fields.Y);
    const width = scalar(fields.WIDTH);
    const depth = scalar(fields.DEPTH);
    const shape = stringValue(fields.SHAPE);
    if (fields.X !== undefined && !x) invalid("X", "one grid line, an index or a GRIDLINE's NAME; write a COLUMN for each");
    if (fields.Y !== undefined && !y) invalid("Y", "one grid line, an index or a GRIDLINE's NAME; write a COLUMN for each");
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length, the column's size along X");
    if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a length, the column's size along Y");
    if (fields.SHAPE !== undefined && shape !== "ROUND" && shape !== "RECTANGLE") invalid("SHAPE", "RECTANGLE or ROUND (a square column is a RECTANGLE, the default, with no DEPTH)");
    if (shape === "ROUND" && fields.DEPTH !== undefined) parser.error("CONFLICTING_PARAMETERS", "A round COLUMN is WIDTH across, so it takes no DEPTH. Remove DEPTH.", keywordToken);
    if (diagnostics.length > initialDiagnostics) return null;
    return { kind: "column", x: x!, y: y!, ...(width ? { width } : {}), ...(depth ? { depth } : {}), ...(shape === "ROUND" ? { shape } : {}), inferred, location };
  }

  if (keyword === "WINDOW" || keyword === "DOOR" || keyword === "OPENING") {
    const usesBetween = fields.BETWEEN !== undefined;
    let between: [string, string] | undefined;
    let at: string | undefined;
    let betweenSide: string | undefined;
    if (usesBetween) {
      const names = stringArray(fields.BETWEEN);
      if (fields.WALL !== undefined || fields.OFFSET !== undefined) {
        parser.error("CONFLICTING_PARAMETERS", `${keyword} uses either BETWEEN (and optional AT) or WALL with OFFSET, not both.`, keywordToken);
      }
      if (!names || names.length !== 2) invalid("BETWEEN", "an array of two room names, or a room name and OUTSIDE");
      else between = [names[0]!, names[1]!];
      at = stringValue(fields.AT);
      if (fields.AT !== undefined && at !== "START" && at !== "CENTER" && at !== "END") invalid("AT", "START, CENTER, or END");
      betweenSide = stringValue(fields.SIDE);
      if (fields.SIDE !== undefined && !["TOP", "BOTTOM", "LEFT", "RIGHT", "DIAGONAL"].includes(betweenSide ?? "")) invalid("SIDE", `TOP, BOTTOM, LEFT, RIGHT, or DIAGONAL${compassHint(betweenSide)}`);
    } else {
      if (fields.AT !== undefined || fields.SIDE !== undefined) parser.error("CONFLICTING_PARAMETERS", `${keyword} AT and SIDE are only used with BETWEEN.`, keywordToken);
      missing("WALL");
      missing("OFFSET");
    }
    missing("WIDTH");
    const wall = stringValue(fields.WALL);
    const offset = scalar(fields.OFFSET);
    const width = scalar(fields.WIDTH);
    const hinge = stringValue(fields.HINGE);
    const swing = stringValue(fields.OPENING);
    if (!usesBetween && !wall) invalid("WALL", "a room wall string such as Bedroom_RIGHT");
    if (!usesBetween && !offset) invalid("OFFSET", "a scalar");
    if (!width) invalid("WIDTH", "a scalar");
    if (hinge !== undefined && hinge !== "LEFT" && hinge !== "RIGHT") invalid("HINGE", "LEFT or RIGHT");
    if (swing !== undefined && swing !== "INWARD" && swing !== "OUTWARD") invalid("OPENING", "INWARD or OUTWARD");
    const curtains = stringValue(fields.CURTAINS);
    if (fields.CURTAINS !== undefined && curtains !== "TRUE" && curtains !== "FALSE") invalid("CURTAINS", "TRUE or FALSE");
    // TALL=TRUE: a window whose glass reaches down to the floor; TALL=CEILING, up to the ceiling as well.
    const tall = stringValue(fields.TALL);
    if (fields.TALL !== undefined && tall !== "TRUE" && tall !== "FALSE" && tall !== "CEILING") invalid("TALL", "TRUE, CEILING or FALSE: TRUE takes the glass down to the floor, CEILING from the floor up to the ceiling");
    // GLASS=TRUE: a door whose leaves are glass.
    const glass = stringValue(fields.GLASS);
    if (fields.GLASS !== undefined && glass !== "TRUE" && glass !== "FALSE") invalid("GLASS", "TRUE or FALSE: TRUE makes the door's leaves glass");
    // ENTRANCE=TRUE: the main entrance of a building with more than one door outside.
    const entrance = stringValue(fields.ENTRANCE);
    if (fields.ENTRANCE !== undefined && entrance !== "TRUE" && entrance !== "FALSE") invalid("ENTRANCE", "TRUE or FALSE: TRUE marks the building's main entrance");
    const leaves = scalar(fields.LEAVES);
    if (fields.LEAVES !== undefined && (!leaves || leaves.unit !== undefined || (leaves.value !== 1 && leaves.value !== 2))) {
      invalid("LEAVES", "1 or 2: LEAVES=2 is a double door, a pair of leaves meeting in the middle; one leaf is the default");
    }
    // TYPE=SLIDING runs along the wall's face, POCKET into the wall; SECTIONAL|ROLLER|TILT is a garage door, which opens
    // overhead. None of them has a hinge or a swing; HINGED is the default.
    const doorType = stringValue(fields.TYPE);
    if (fields.TYPE !== undefined && !(DOOR_TYPES as readonly string[]).includes(doorType ?? "")) {
      const named = DOOR_NAMES[doorType ?? ""];
      const hint = named ? ` Write ${named}.` : didYouMean(doorType ?? "", DOOR_TYPES);
      parser.error("INVALID_PARAMETER", `DOOR TYPE must be ${DOOR_TYPES.slice(0, -1).join(", ")} or ${DOOR_TYPES.at(-1)}: HINGED swings on hinges (the default), SLIDING slides along the wall, POCKET into it, and SECTIONAL, ROLLER and TILT are garage doors that open overhead.${hint}`, keywordToken);
    }
    const special = doorType !== undefined && doorType !== "HINGED" && (DOOR_TYPES as readonly string[]).includes(doorType);
    const sliding = doorType === "SLIDING" || doorType === "POCKET";
    const slide = stringValue(fields.SLIDE);
    if (fields.SLIDE !== undefined && slide !== "START" && slide !== "END") {
      invalid("SLIDE", "START or END, the end of its wall the leaf slides toward to open: START toward the low X or Y end (OFFSET 0), END toward the high one");
    }
    if (glass === "TRUE" && special && !sliding) parser.error("CONFLICTING_PARAMETERS", `DOOR TYPE=${doorType} is a garage door, whose panels are not glass, so it takes no GLASS. Remove GLASS, or write TYPE=HINGED or TYPE=SLIDING for a glass door.`, keywordToken);
    const written = (names: string[]): string => names.filter((field) => fields[field] !== undefined).join(" and ");
    if (special && !sliding) {
      if (entrance === "TRUE") parser.error("CONFLICTING_PARAMETERS", `DOOR TYPE=${doorType} is a garage door, for cars, so it is no main entrance. Remove ENTRANCE and write it on the door people come in by.`, keywordToken);
      const extra = written(["HINGE", "OPENING", "SLIDE", "LEAVES"]);
      if (extra) parser.error("CONFLICTING_PARAMETERS", `DOOR TYPE=${doorType} opens overhead and has no leaf to swing, so it takes no ${extra}. Remove ${extra}, or write TYPE=HINGED for a swinging door.`, keywordToken);
    } else if (sliding) {
      const extra = written(doorType === "POCKET" ? ["HINGE", "OPENING"] : ["HINGE"]);
      if (extra) parser.error("CONFLICTING_PARAMETERS", `DOOR TYPE=${doorType} slides ${doorType === "POCKET" ? "into its wall" : "along its wall"} and does not swing, so it takes no ${extra}. Remove ${extra}${doorType === "POCKET" ? "" : " (OPENING=INWARD|OUTWARD says which side of the wall the leaf hangs on)"} and write SLIDE=START or SLIDE=END for the way it slides.`, keywordToken);
      if (fields.SLIDE !== undefined && leaves?.value === 2) parser.error("CONFLICTING_PARAMETERS", `DOOR TYPE=${doorType} LEAVES=2 slides one leaf each way, so it takes no SLIDE. Remove SLIDE, or remove LEAVES=2 for one leaf.`, keywordToken);
    } else if (keyword === "DOOR") {
      if (fields.SLIDE !== undefined) parser.error("CONFLICTING_PARAMETERS", `A hinged DOOR swings, so it takes no SLIDE. Write TYPE=SLIDING SLIDE=${slide ?? "END"} for a door that slides along its wall, TYPE=POCKET for one that slides into it, or remove SLIDE.`, keywordToken);
      if (fields.HINGE !== undefined && leaves?.value === 2) parser.error("CONFLICTING_PARAMETERS", "A double DOOR (LEAVES=2) hangs one leaf on each jamb, so it takes no HINGE. Remove HINGE, or remove LEAVES=2 for one leaf.", keywordToken);
    }
    const clearance = scalar(fields.CLEARANCE);
    if (fields.CLEARANCE !== undefined && !clearance) invalid("CLEARANCE", "a length");
    // STEPS=2 or STEPS=TRUE: steps down to the ground outside, for a door with no terrace.
    const stepsWord = stringValue(fields.STEPS);
    const steps = fields.STEPS === undefined || stepsWord === "FALSE" ? undefined : treadsOf(fields.STEPS, "STEPS", invalid);
    if (diagnostics.length > initialDiagnostics) return null;
    return {
      kind: "opening",
      openingType: keyword,
      wall: usesBetween ? undefined : wall!,
      offset: usesBetween ? undefined : offset!,
      between,
      betweenSide: betweenSide as WallName | undefined,
      at: at as "START" | "CENTER" | "END" | undefined,
      width: width!,
      hinge: hinge as "LEFT" | "RIGHT" | undefined,
      swing: swing as "INWARD" | "OUTWARD" | undefined,
      curtains: curtains === "TRUE" ? true : undefined,
      ...(tall === "TRUE" || tall === "CEILING" ? { tall: true } : {}),
      ...(tall === "CEILING" ? { ceiling: true } : {}),
      ...(glass === "TRUE" ? { glass: true } : {}),
      ...(entrance === "TRUE" ? { entrance: true } : {}),
      ...(leaves && (leaves.value === 1 || leaves.value === 2) ? { leaves: leaves.value as 1 | 2 } : {}),
      ...(special ? { doorType: doorType as OpeningDefinition["doorType"] } : {}),
      ...(slide === "START" || slide === "END" ? { slide } : {}),
      ...(steps !== undefined ? { steps } : {}),
      clearance,
      isInferred: inferredDefinition,
      inferred,
      location
    };
  }

  missing("WALL");
  missing("OFFSET");
  missing("WIDTH");
  const wall = stringValue(fields.WALL);
  const offset = scalar(fields.OFFSET);
  const padding = scalar(fields.PADDING);
  const width = scalar(fields.WIDTH);
  const depth = scalar(fields.DEPTH);
  if (!wall) invalid("WALL", "a room wall string such as Bedroom_BOTTOM");
  if (!offset) invalid("OFFSET", "a scalar");
  if (fields.PADDING !== undefined && !padding) invalid("PADDING", "a scalar");
  if (!width) invalid("WIDTH", "a scalar");
  if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a scalar");
  const rotate = rotation(fields.ROTATE, invalid);
  const clearance = scalar(fields.CLEARANCE);
  if (fields.CLEARANCE !== undefined && !clearance) invalid("CLEARANCE", "a length");
  const nightstands = stringValue(fields.NIGHTSTANDS);
  if (fields.NIGHTSTANDS !== undefined && nightstands !== "START" && nightstands !== "END" && nightstands !== "BOTH") {
    invalid("NIGHTSTANDS", "START, END, or BOTH");
  }
  const footBench = stringValue(fields.FOOT_BENCH);
  if (fields.FOOT_BENCH !== undefined && footBench !== "TRUE" && footBench !== "FALSE") invalid("FOOT_BENCH", "TRUE or FALSE: TRUE puts a bench across the foot of the bed");
  const flowers = tableFlowersOf(parser, fields.FLOWERS, keywordToken);
  // CHAIRS=[FRONT,START,END]: the sides of a TABLE that seat people.
  const faces = ["FRONT", "BACK", "START", "END"];
  const chairs = fields.CHAIRS === undefined ? undefined : stringArray(fields.CHAIRS);
  if (fields.CHAIRS !== undefined && (!chairs || chairs.some((side) => !faces.includes(side)) || new Set(chairs).size !== chairs.length)) {
    invalid("CHAIRS", "a list of the sides with chairs, each once: FRONT, BACK, START, END (for example [FRONT,START,END]), or [] for none");
  }
  // SHAPE=ROUND|OVAL: a round or oval TABLE top; RECTANGLE, the default, may be written too.
  const shape = stringValue(fields.SHAPE);
  if (fields.SHAPE !== undefined && keyword === "TABLE" && shape !== "RECTANGLE" && !(TABLE_SHAPES as readonly string[]).includes(shape ?? "")) {
    invalid("SHAPE", `RECTANGLE, ${TABLE_SHAPES.join(", or ")}`);
  }
  // TABLE TYPE=COFFEE: a low table for a sofa, so it has no chairs.
  const tableType = keyword === "TABLE" ? stringValue(fields.TYPE) : undefined;
  if (fields.TYPE !== undefined && keyword === "TABLE" && !(TABLE_TYPES as readonly string[]).includes(tableType ?? "")) {
    const named = TABLE_NAMES[tableType ?? ""];
    const hint = named === "COFFEE" ? " Write TYPE=COFFEE."
      : named === "" ? ` Leave TYPE out for a table to sit at, ${FURNITURE_HEIGHTS.TABLE}mm high.`
        : tableType === "VANITY" || DESK_NAMES[tableType ?? ""] === "VANITY" ? " A dressing table is a DESK: write DESK ... TYPE=VANITY."
        : tableType === "RECTANGLE" || (TABLE_SHAPES as readonly string[]).includes(tableType ?? "") ? ` ${tableType} is a shape: write SHAPE=${tableType}.`
          : didYouMean(tableType ?? "", TABLE_TYPES);
    parser.error("INVALID_PARAMETER", `TABLE TYPE takes one value, COFFEE: a low table for a sofa, ${COFFEE_TABLE_HEIGHT}mm high and without chairs.${hint}`, keywordToken);
  }
  if (tableType === "COFFEE" && chairs && chairs.length > 0) {
    parser.error("CONFLICTING_PARAMETERS", `A coffee table (TABLE TYPE=COFFEE) is ${COFFEE_TABLE_HEIGHT}mm high, too low to sit at, so it takes no chairs. Remove CHAIRS=[${chairs.join(",")}], or remove TYPE=COFFEE for a table ${FURNITURE_HEIGHTS.TABLE}mm high with chairs.`, keywordToken);
  }
  // DESK TYPE=VANITY: a small desk with its own mirror, for make-up.
  const deskType = keyword === "DESK" ? stringValue(fields.TYPE) : undefined;
  if (fields.TYPE !== undefined && keyword === "DESK" && !(DESK_TYPES as readonly string[]).includes(deskType ?? "")) {
    const named = DESK_NAMES[deskType ?? ""];
    const hint = named === "VANITY" ? " Write TYPE=VANITY."
      : named === "" ? " Leave TYPE out for a desk to work at."
        : didYouMean(deskType ?? "", DESK_TYPES);
    parser.error("INVALID_PARAMETER", `DESK TYPE takes one value, VANITY: a small desk with its own mirror, for make-up.${hint}`, keywordToken);
  }
  let wing: FurnitureDefinition["wing"];
  let otherWing: FurnitureDefinition["otherWing"];
  let desktop: FurnitureDefinition["desktop"];
  let enclosure: FurnitureDefinition["enclosure"];
  let corner: FurnitureDefinition["corner"];
  let unitCorner: FurnitureDefinition["unitCorner"];
  if (keyword === "SHOWER" || keyword === "BATHTUB") {
    // SHAPE=QUADRANT CORNER=START: a shaped tray or bath, and the end of it in the room's corner; a walk-in shower stands
    // anywhere, and ENTRY is its open end. RECTANGLE, the default, may be written too.
    const shapes: readonly string[] = keyword === "SHOWER" ? SHOWER_SHAPES : BATH_SHAPES;
    const shaped = shape !== undefined && shapes.includes(shape);
    const end = shape === "WALK_IN" ? "ENTRY" : "CORNER";
    const what = end === "ENTRY" ? "the end with the open entry" : "the end in the room's corner";
    if (fields.SHAPE !== undefined && !shaped && shape !== "RECTANGLE") invalid("SHAPE", `RECTANGLE, ${shapes.slice(0, -1).join(", ")} or ${shapes.at(-1)}`);
    for (const field of ["CORNER", "ENTRY"]) {
      if (fields[field] === undefined || (shaped && field === end)) continue;
      // A shower's "corner" alone is what the drafts of 1.0 wrote for one entered at its corner; a bath had none.
      const suggested = field === "ENTRY" ? "WALK_IN" : keyword === "SHOWER" ? "CORNER_ENTRY" : "QUADRANT";
      parser.error("CONFLICTING_PARAMETERS", shaped
        ? `A ${keyword} with SHAPE=${shape} takes ${end}, ${what}, not ${field}. Write ${end}=START or ${end}=END.`
        : `${field} goes with a SHAPE that has one: write SHAPE=${suggested} ${field}=${stringValue(fields[field]) === "END" ? "END" : "START"}, or remove ${field}.`, keywordToken);
    }
    if (shaped) {
      const at = stringValue(fields[end]);
      if (fields[end] === undefined) parser.error("MISSING_PARAMETER", `A ${keyword} with SHAPE=${shape} requires ${end}, ${what}: write ${end}=START or ${end}=END.`, keywordToken);
      else if (at !== "START" && at !== "END") invalid(end, `START or END, ${what}`);
      else if (keyword === "SHOWER") enclosure = { shape: shape as ShowerShape, at };
      else corner = { shape: shape as BathShape, at };
    }
  } else if (keyword === "SINK" || keyword === "CABINET") {
    // CORNER=START alone: a base unit across the corner. With a SHAPE a SINK is a small basin in it.
    const at = stringValue(fields.CORNER);
    const shaped = keyword === "SINK" && (BATH_SHAPES as readonly (string | undefined)[]).includes(shape);
    if (keyword === "SINK" && fields.SHAPE !== undefined && !shaped && shape !== "RECTANGLE") invalid("SHAPE", "RECTANGLE, QUADRANT or PENTAGON");
    if (at === "START" || at === "END") {
      if (shaped) corner = { shape: shape as BathShape, at };
      else unitCorner = at;
    } else if (fields.CORNER !== undefined) invalid("CORNER", `START or END, the end of its wall whose corner the ${keyword.toLowerCase()} stands in`);
    else if (shaped) parser.error("MISSING_PARAMETER", `A SINK with SHAPE=${shape} requires CORNER, the end in the room's corner: write CORNER=START or CORNER=END.`, keywordToken);
  } else if (keyword === "DESK") {
    // CORNER with RETURN: an L; CORNER alone: a desk across the room's corner. SHAPE=CURVED hollows the edge one sits at.
    const at = stringValue(fields.CORNER);
    if (fields.SHAPE !== undefined && shape !== "RECTANGLE" && !(DESK_SHAPES as readonly (string | undefined)[]).includes(shape)) {
      const hint = shape === "L" || shape === "L_SHAPED" || shape === "L_SHAPE" ? " An L-shaped desk is written CORNER=START or CORNER=END with RETURN, how far its second top reaches from the wall."
        : shape === "CORNER" || shape === "PENTAGON" || shape === "DIAGONAL" || shape === "TRIANGLE" ? " A desk across the room's corner is written CORNER=START or CORNER=END, without SHAPE."
          : ["QUADRANT", "ROUND", "OVAL", "ROUNDED", "CURVE", "BOW", "KIDNEY", "ARC", "WAVE"].includes(shape ?? "") ? " Write SHAPE=CURVED." : didYouMean(shape ?? "", DESK_SHAPES);
      parser.error("INVALID_PARAMETER", `A desk's SHAPE must be RECTANGLE or CURVED: CURVED hollows the edge one sits at toward the chair.${hint}`, keywordToken);
    }
    if (fields.CORNER !== undefined && at !== "START" && at !== "END") invalid("CORNER", "START or END, the end of the desk with its second top, or in the room's corner");
    else if (at && deskType === "VANITY") {
      parser.error("CONFLICTING_PARAMETERS", "A vanity desk stands against one wall, its mirror in the middle of its back, so it takes no CORNER. Remove CORNER, or remove TYPE=VANITY for a desk in the corner. SHAPE=CURVED may curve its front.", keywordToken);
    }
    if (fields.RETURN !== undefined && fields.CORNER === undefined) {
      parser.error("CONFLICTING_PARAMETERS", "A desk's RETURN is how far the second top of an L-shaped one reaches from the wall: write CORNER=START or CORNER=END too, the end it stands at, or remove RETURN.", keywordToken);
    }
    if (at || shape === "CURVED") desktop = { ...(at === "START" || at === "END" ? { at } : {}), ...(shape === "CURVED" ? { curved: true as const } : {}) };
  } else if (keyword !== "FIREPLACE") {
    // SOFA CORNER and CHAISE=START|END|BOTH: a side at one end, or at both, a U. Each end has one.
    const sides: Partial<Record<FurnitureEnd, SofaWing>> = {};
    for (const shape of ["CORNER", "CHAISE"] as const) {
      if (fields[shape] === undefined) continue;
      const at = stringValue(fields[shape]);
      if (at !== "START" && at !== "END" && at !== "BOTH") {
        invalid(shape, "START, END or BOTH, the ends of the sofa it stands at");
        continue;
      }
      for (const end of at === "BOTH" ? ["START", "END"] as const : [at]) {
        if (sides[end]) {
          parser.error("CONFLICTING_PARAMETERS", `CORNER and CHAISE both name the sofa's ${end}, and each end has one of them. For a sofa in a U write one at each end, CORNER=START CHAISE=END; for the same at both ends, CORNER=BOTH or CHAISE=BOTH alone.`, keywordToken);
          break;
        }
        sides[end] = shape;
      }
    }
    if (sides.START) wing = { shape: sides.START, at: "START" };
    else if (sides.END) wing = { shape: sides.END, at: "END" };
    if (sides.START && sides.END) otherWing = { shape: sides.END, at: "END" };
  }
  // WARDROBE and CABINET ANGLED and ROUNDED=START|END|BOTH: ends with their front corner taken off, each cut one way.
  let cutEnds: FurnitureDefinition["cutEnds"];
  for (const cut of ["ANGLED", "ROUNDED"] as const) {
    if (fields[cut] === undefined) continue;
    const at = stringValue(fields[cut]);
    const piece = keyword.toLowerCase();
    if (at !== "START" && at !== "END" && at !== "BOTH") {
      invalid(cut, `START, END or BOTH, the ends of the ${piece} ${cut === "ANGLED" ? "cut off at an angle" : "rounded off, with open shelves"}`);
      continue;
    }
    if (unitCorner) {
      parser.error("CONFLICTING_PARAMETERS", `A corner ${piece}'s front is cut across the room's corner already, so it takes no ${cut}. Remove ${cut}, or remove CORNER=${unitCorner} for a ${piece} along its wall.`, keywordToken);
      continue;
    }
    for (const end of at === "BOTH" ? ["START", "END"] as const : [at]) {
      if (cutEnds?.[end]) parser.error("CONFLICTING_PARAMETERS", `ANGLED and ROUNDED both name ${end}, and an end of a ${piece} is cut one way. Write ${end} in one of them only.`, keywordToken);
      else cutEnds = { ...cutEnds, [end]: cut };
    }
  }
  // FIREPLACE CORNER=START|END: in the corner at that end of its wall; TYPE=FREESTANDING: a metal stove off the wall.
  let fireplace: FurnitureDefinition["fireplace"];
  if (keyword === "FIREPLACE") {
    const at = stringValue(fields.CORNER);
    if (fields.CORNER !== undefined) {
      if (at !== "START" && at !== "END") invalid("CORNER", "START or END, the end of its wall whose corner the fireplace stands in");
      else fireplace = { type: "CORNER", at };
    }
    const kind = stringValue(fields.TYPE);
    if (fields.TYPE !== undefined) {
      if (kind === "FREESTANDING") {
        if (fireplace) parser.error("CONFLICTING_PARAMETERS", "A FIREPLACE TYPE=FREESTANDING is a stove standing out from its wall, and CORNER fits a fireplace into a corner. Remove CORNER, or remove TYPE=FREESTANDING.", keywordToken);
        else fireplace = { type: "FREESTANDING" };
      } else {
        const named = FIREPLACE_NAMES[kind ?? ""];
        const hint = named === "FREESTANDING" ? " Write TYPE=FREESTANDING for a metal stove." : named === "CORNER" ? " A corner fireplace is written CORNER=START or CORNER=END: the end of its wall whose corner it stands in." : named === "" ? " Leave TYPE out for a fireplace against its wall." : didYouMean(kind ?? "", ["FREESTANDING"]);
        parser.error("INVALID_PARAMETER", `FIREPLACE TYPE takes one value, FREESTANDING: a metal stove standing out from its wall, its flue pipe running back to the chimney.${hint}`, keywordToken);
      }
    }
  }
  // TREE TYPE=CONIFER and the like, BUSH TYPE=EVERGREEN: what kind of plant. Common names of trees get their TYPE.
  const plantType = stringValue(fields.TYPE);
  if (fields.TYPE !== undefined && (keyword === "TREE" || keyword === "BUSH" || keyword === "PLANT")) {
    const types: readonly string[] = keyword === "TREE" ? TREE_TYPES : keyword === "BUSH" ? BUSH_TYPES : POTTED_PLANT_TYPES;
    if (!plantType || !types.includes(plantType)) {
      const named = (keyword === "TREE" ? TREE_NAMES : keyword === "BUSH" ? BUSH_NAMES : POTTED_PLANT_NAMES)[plantType ?? ""];
      const hint = named ? ` Write TYPE=${named} for ${article(plantType!.toLowerCase())}.` : didYouMean(plantType ?? "", types);
      parser.error("INVALID_PARAMETER", `${keyword} TYPE must be ${types.slice(0, -1).join(", ")} or ${types.at(-1)}; ${types[0]} is the default.${hint}`, keywordToken);
    }
  }
  // TOILET TYPE=SQUAT: a squat pan in the floor; SEATED, the default, may be written too.
  const toiletType = keyword === "TOILET" ? stringValue(fields.TYPE) : undefined;
  if (fields.TYPE !== undefined && keyword === "TOILET" && !(TOILET_TYPES as readonly string[]).includes(toiletType ?? "")) {
    const named = TOILET_NAMES[toiletType ?? ""];
    const hint = toiletType === "BIDET" ? " A bidet is a piece of its own: write BIDET WALL=... OFFSET=... WIDTH=360mm beside the TOILET." : named ? ` Write TYPE=${named} for ${named === "SQUAT" ? "a squat pan in the floor" : "a toilet with a seat"}.` : didYouMean(toiletType ?? "", TOILET_TYPES);
    parser.error("INVALID_PARAMETER", "TOILET TYPE must be SEATED or SQUAT: SEATED is a toilet with a seat (the default), SQUAT a squat pan set in the floor." + hint, keywordToken);
  }
  // BIDET TYPE=WALL_HUNG: hung on its wall; FLOOR_STANDING, the default, may be written too.
  const bidetType = keyword === "BIDET" ? stringValue(fields.TYPE) : undefined;
  if (fields.TYPE !== undefined && keyword === "BIDET" && !(BIDET_TYPES as readonly string[]).includes(bidetType ?? "")) {
    const named = BIDET_NAMES[bidetType ?? ""];
    const hint = named ? ` Write TYPE=${named} for ${named === "WALL_HUNG" ? "a bidet hung on its wall" : "a bidet that stands on the floor, or leave TYPE out"}.` : didYouMean(bidetType ?? "", BIDET_TYPES);
    parser.error("INVALID_PARAMETER", "BIDET TYPE must be FLOOR_STANDING or WALL_HUNG: FLOOR_STANDING stands on its own foot (the default), WALL_HUNG hangs on its wall clear of the floor." + hint, keywordToken);
  }
  // BIDET TYPE=WALL_HUNG BOXED=TRUE: hung on a frame boxed in against the wall, in line with a wall-hung toilet's.
  const boxed = stringValue(fields.BOXED);
  if (fields.BOXED !== undefined && boxed !== "TRUE" && boxed !== "FALSE") invalid("BOXED", "TRUE or FALSE: TRUE hangs the bidet on a frame boxed in against the wall");
  if (boxed === "TRUE" && bidetType !== "WALL_HUNG") {
    parser.error("CONFLICTING_PARAMETERS", "BIDET BOXED=TRUE is the box a wall-hung bidet hangs on, and this one stands on the floor. Write TYPE=WALL_HUNG too, or remove BOXED=TRUE.", keywordToken);
  }
  // POOL STEPS=START|END: entry steps across that end of the pool; without it, a ladder.
  const steps = stringValue(fields.STEPS);
  if (fields.STEPS !== undefined && steps !== "START" && steps !== "END") invalid("STEPS", "START or END, the end of the pool with the entry steps");
  // ISLAND STOOLS=FRONT|BACK: bar stools along that long side; SEATS=n sets how many (by default one per 600mm).
  const stools = stringValue(fields.STOOLS);
  if (fields.STOOLS !== undefined && stools !== "FRONT" && stools !== "BACK") {
    invalid("STOOLS", "FRONT or BACK, the long side of the island the stools stand at: FRONT away from its wall, BACK toward it");
  }
  const seats = scalar(fields.SEATS);
  if (fields.SEATS !== undefined && (!seats || seats.unit !== undefined || !Number.isInteger(seats.value) || seats.value < 1)) {
    invalid("SEATS", "a whole number of stools, at least 1, such as SEATS=3");
  }
  if (fields.SEATS !== undefined && fields.STOOLS === undefined) {
    parser.error("MISSING_PARAMETER", "ISLAND SEATS is how many stools stand at it: write STOOLS=FRONT or STOOLS=BACK too, the side they stand at.", keywordToken);
  }
  // BENCH TIERS=1|2|3: a sauna's tiers of benches, the upper one against the wall; 2 in a SAUNA, 1 elsewhere.
  const tiers = scalar(fields.TIERS);
  if (fields.TIERS !== undefined && (!tiers || tiers.unit !== undefined || !Number.isInteger(tiers.value) || tiers.value < 1 || tiers.value > MAX_BENCH_TIERS)) {
    invalid("TIERS", `1, 2 or ${MAX_BENCH_TIERS}, how many tiers of benches step down from the wall: TIERS=2, an upper bench and a lower one in front of it, is a sauna's default, TIERS=1 a single bench`);
  }
  // MIRROR TALL=TRUE: a full-length mirror, hung from low on the wall; without it, one over a basin or a chest.
  const tall = stringValue(fields.TALL);
  if (fields.TALL !== undefined && tall !== "TRUE" && tall !== "FALSE") invalid("TALL", "TRUE or FALSE: TRUE makes a full-length mirror");
  // One length, or for the two sides of a U-shaped sofa one each, [start,end].
  const reaches = keyword === "SOFA" ? scalarArray(fields.RETURN) : undefined;
  const reach = scalar(fields.RETURN) ?? (reaches?.length === 2 ? reaches[0] : undefined);
  const otherReach = reaches?.length === 2 ? reaches[1] : undefined;
  if (fields.RETURN !== undefined && !reach) invalid("RETURN", keyword === "SOFA" ? "a length, or for a sofa with a side at both ends two, [start,end]" : "a scalar");
  else if (reaches && wing && !otherWing) invalid("RETURN", `one length: this sofa has a side at its ${wing.at} only. For a U-shaped one write CORNER=BOTH or CHAISE=BOTH, or one of them at each end`);
  if (keyword !== "DESK" && fields.RETURN !== undefined && fields.CORNER === undefined && fields.CHAISE === undefined) {
    parser.error("CONFLICTING_PARAMETERS", "SOFA RETURN is only used with CORNER or CHAISE.", keywordToken);
  }
  if (diagnostics.length > initialDiagnostics) return null;
  return {
    kind: "furniture",
    furnitureType: keyword as FurnitureType,
    wall: wall!,
    offset: offset!,
    padding,
    width: width!,
    depth,
    ...(rotate !== undefined ? { rotate } : {}),
    clearance,
    nightstands: nightstands as FurnitureDefinition["nightstands"],
    ...(footBench === "TRUE" ? { footBench: true as const } : {}),
    ...(tableType === "COFFEE" ? { tableType: "COFFEE" as const, chairs: [] } : chairs ? { chairs: chairs as FurnitureDefinition["chairs"] } : {}),
    ...(flowers ? { flowers } : {}),
    ...(deskType === "VANITY" ? { deskType: "VANITY" as const } : {}),
    ...(desktop ? { desktop } : {}),
    ...(shape && shape !== "RECTANGLE" && keyword !== "DESK" ? { shape: shape as FurnitureDefinition["shape"] } : {}),
    wing,
    ...(otherWing ? { otherWing } : {}),
    reach,
    ...(otherReach ? { otherReach } : {}),
    enclosure,
    ...(corner ? { corner } : {}),
    ...(unitCorner ? { unitCorner } : {}),
    ...(cutEnds ? { cutEnds } : {}),
    ...(steps === "START" || steps === "END" ? { steps } : {}),
    ...((ROUND_PLANTS as readonly string[]).includes(keyword) && plantType && plantType !== (keyword === "PLANT" ? "LEAFY" : "DECIDUOUS") ? { plantType: plantType as FurnitureDefinition["plantType"] } : {}),
    ...(toiletType === "SQUAT" ? { toiletType: "SQUAT" as const } : {}),
    ...(bidetType === "WALL_HUNG" ? { bidetType: "WALL_HUNG" as const } : {}),
    ...(bidetType === "WALL_HUNG" && boxed === "TRUE" ? { boxed: true as const } : {}),
    ...(stools === "FRONT" || stools === "BACK" ? { stools } : {}),
    ...(seats ? { seats } : {}),
    ...(tiers ? { tiers: tiers.value } : {}),
    ...(tall === "TRUE" ? { tall: true } : {}),
    ...(fireplace ? { fireplace } : {}),
    inferred,
    location
  };
}

/** One line as a plan line: its definition, or null with the line's errors in diagnostics. For changesets (changes.ts). */
export function parseLine(line: string, lineNumber: number, diagnostics: Diagnostic[], plot = false): Definition | GroupDefinition | null {
  return parseDefinition(line, lineNumber, diagnostics, { plot });
}

/** A line read loosely, without its command's rules: the bare words before the first KEY=, and its written parameters. */
export interface LineWords {
  words: Array<{ text: string; column: number }>;
  fields: Record<string, ParameterValue>;
}

/**
 * Reads a line as words and KEY=value parameters, for changesets (changes.ts): DELETE SOFA IN=Bedroom is the words
 * DELETE and SOFA and the parameter IN. Parameters after INFER are left out. Undefined, with errors in diagnostics, when
 * the line does not read; a blank or comment line has no words.
 */
export function readLineWords(line: string, lineNumber: number, diagnostics: Diagnostic[]): LineWords | undefined {
  const initial = diagnostics.length;
  const parser = new LineParser(tokenize(line, lineNumber, diagnostics), lineNumber, diagnostics);
  const words: LineWords["words"] = [];
  // A leading INFER (INFER DOOR ...) is a word; INFER after the command starts the inferred parameters.
  while (parser.peekToken().type === "identifier" && parser.peekToken(1).text !== "=" && (words.length === 0 || !parser.peek("INFER"))) {
    const token = parser.take();
    words.push({ text: token.text, column: token.column });
  }
  const fields: LineWords["fields"] = {};
  let infer = false;
  while (parser.peekToken().type !== "eof") {
    if (parser.peek("INFER") && parser.peekToken(1).text !== "=") {
      parser.take();
      infer = true;
      continue;
    }
    const fieldToken = parser.peekToken();
    const field = parser.identifier("parameter name");
    if (!field || !parser.expect("=")) return undefined;
    const value = parser.value();
    if (value === null) return undefined;
    if (infer) continue;
    if (fields[field] !== undefined) {
      parser.error("DUPLICATE_PARAMETER", `Duplicate parameter ${field}.`, fieldToken);
      return undefined;
    }
    fields[field] = value;
  }
  return diagnostics.length > initial ? undefined : { words, fields };
}

/** What parseDefinition has read of a line, for the plot spec's lines. */
interface LineContext {
  fields: Fields;
  inferred: InferredProperties;
  location: SourceLocation;
  keywordToken: Token;
  parser: LineParser;
  diagnostics: Diagnostic[];
  initialDiagnostics: number;
  missing: (field: string) => boolean;
  invalid: (field: string, expected: string) => void;
  labelled: { label?: string };
}

const SIDES = ["TOP", "BOTTOM", "LEFT", "RIGHT"];

/** A line of a plot spec. */
function plotDefinition(keyword: string, context: LineContext): Definition | null {
  const { fields, inferred, location, keywordToken, parser, diagnostics, initialDiagnostics, missing, invalid, labelled } = context;
  const failed = (): boolean => diagnostics.length > initialDiagnostics;
  const name = stringValue(fields.NAME);
  if (fields.NAME !== undefined && !name) invalid("NAME", "a name, such as NAME=House");
  const fence = (field: string): FenceType | undefined => {
    const value = stringValue(fields[field]);
    if (fields[field] === undefined) return undefined;
    if (value && (FENCE_TYPES as readonly string[]).includes(value)) return value as FenceType;
    invalid(field, `${FENCE_TYPES.join(" or ")}: SOLID is a close-boarded fence (the default), OPEN a see-through one of rails, pickets or mesh`);
    return undefined;
  };
  const beyondOf = (): BeyondType | undefined => {
    const value = stringValue(fields.BEYOND);
    if (fields.BEYOND === undefined) return undefined;
    if (value && (BEYOND_TYPES as readonly string[]).includes(value)) return value as BeyondType;
    const meant = value ? BEYOND_SYNONYMS[value] : undefined;
    const hint = meant ? ` Write BEYOND=${meant}.` : "";
    invalid("BEYOND", `${BEYOND_TYPES.join(", ")}: what lies past the fence, a road, a footpath for people on foot, a field, a forest, a cliff, a beach or a neighbour's plot${hint}`);
    return undefined;
  };
  const edgeOf = (): Scalar | undefined => {
    missing("EDGE");
    const edge = scalar(fields.EDGE);
    if (fields.EDGE !== undefined && (!edge || edge.unit !== undefined || !Number.isInteger(edge.value) || edge.value < 1)) {
      invalid("EDGE", "an edge of the plot, counted from 1: edge 1 runs from the plot's first corner to its second");
      return undefined;
    }
    return edge;
  };

  if (keyword === "PLOT") {
    missing("NAME");
    missing("POINTS");
    const points = pointArray(fields.POINTS);
    if (fields.POINTS !== undefined && (!points || points.length < 3)) invalid("POINTS", "at least three corners in brackets, in order round the plot, such as POINTS=[(0m,0m),(30m,0m),(30m,25m),(0m,25m)]");
    const fenceType = fence("FENCE");
    const beyond = beyondOf();
    // Where north points on the drawing, degrees clockwise from its top: the land is bound to the compass, a plan is not.
    const north = scalar(fields.NORTH);
    if (fields.NORTH !== undefined && (!north || north.unit !== undefined || north.value < 0 || north.value >= 360)) {
      invalid("NORTH", "where north points on the drawing, in degrees clockwise from its top, from 0 up to 360: 0 when the top faces north, 90 when north is to the right");
    }
    if (failed()) return null;
    return { kind: "plot", name: name!, ...labelled, points: points!, ...(fenceType ? { fence: fenceType } : {}), ...(beyond ? { beyond } : {}), ...(north ? { north: north.value } : {}), inferred, location };
  }

  if (keyword === "FENCE") {
    const edge = edgeOf();
    const type = fence("TYPE");
    const beyond = beyondOf();
    if (fields.TYPE === undefined && fields.BEYOND === undefined) parser.error("MISSING_PARAMETER", "FENCE says what the fence along an edge is, TYPE=SOLID|OPEN, or what lies past it, BEYOND=ROAD and the like: write one of them.", keywordToken);
    if (failed()) return null;
    return { kind: "fence", edge: edge!, ...(type ? { type } : {}), ...(beyond ? { beyond } : {}), location };
  }

  if (keyword === "GATE") {
    const edge = edgeOf();
    const offset = scalar(fields.OFFSET);
    const width = scalar(fields.WIDTH);
    if (fields.OFFSET !== undefined && !offset) invalid("OFFSET", "a length along the edge from its first corner");
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length");
    if (fields.OFFSET === undefined && !name) parser.error("MISSING_PARAMETER", "A GATE without OFFSET stands where its path meets the fence, so it needs a NAME for a PATH to start from: GATE NAME=Front EDGE=1, and PATH FROM=Front TO=House. Or fix it along the edge with OFFSET.", keywordToken);
    if (failed()) return null;
    return { kind: "gate", ...(name ? { name } : {}), edge: edge!, ...(offset ? { offset } : {}), ...(width ? { width } : {}), inferred, location };
  }

  if (keyword === "BUILDING" || keyword === "CARPORT" || keyword === "POOL") {
    missing("NAME");
    // Its size: a building's plan brings its own, so there both may be left out, but not one of them.
    const sized = fields.WIDTH !== undefined || fields.DEPTH !== undefined;
    if (keyword !== "BUILDING" || fields.PLAN === undefined || sized) {
      missing("WIDTH");
      missing("DEPTH");
    }
    missing("AT");
    const width = scalar(fields.WIDTH);
    const depth = scalar(fields.DEPTH);
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length, its size along X");
    if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a length, its size along Y");
    const size = width && depth ? [width, depth] : undefined;
    const at = point(fields.AT);
    if (fields.AT !== undefined && !at) invalid("AT", "a point in brackets, x then y, such as AT=(8m,6m)");
    const from = stringValue(fields.FROM);
    if (fields.FROM !== undefined && !/_(BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT)$/.test(from ?? "")) {
      invalid("FROM", "a corner of another building, carport or pool, such as FROM=House_BOTTOM_RIGHT: AT is then measured from that corner");
    }
    const anchor = stringValue(fields.ANCHOR);
    if (fields.ANCHOR !== undefined && !(HALF_CORNERS as readonly string[]).includes(anchor ?? "")) {
      invalid("ANCHOR", `${HALF_CORNERS.join(", ")}: the corner that lies at AT and stays there whatever size the building is`);
    }
    const entrance = stringValue(fields.ENTRANCE);
    if (fields.ENTRANCE !== undefined && !SIDES.includes(entrance ?? "")) invalid("ENTRANCE", `TOP, BOTTOM, LEFT or RIGHT: the side the way in is on${compassHint(entrance)}`);
    const entranceOffset = scalar(fields.ENTRANCE_OFFSET);
    if (fields.ENTRANCE_OFFSET !== undefined && !entranceOffset) invalid("ENTRANCE_OFFSET", "a length along the entrance side from its low end");
    if (fields.ENTRANCE_OFFSET !== undefined && fields.ENTRANCE === undefined) parser.error("MISSING_PARAMETER", `${keyword} ENTRANCE_OFFSET is measured along the side the way in is on: write ENTRANCE=BOTTOM or the like too.`, keywordToken);
    const surround = scalar(fields.SURROUND);
    if (fields.SURROUND !== undefined && !surround) invalid("SURROUND", "a length, the width of the paving all round it, such as SURROUND=1m");
    const hash = stringValue(fields.HASH);
    if (fields.HASH !== undefined && !PLAN_HASH.test(hash ?? "")) {
      invalid("HASH", "the hash of the building's plan, as plandl hash prints it: 44 letters and digits, such as HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9");
    }
    const embedded = stringValue(fields.PLAN);
    if (fields.PLAN !== undefined && !isBareWord(embedded ?? "")) invalid("PLAN", "the NAME of a PLAN section of this file, the building's plan written after the plot's lines, such as PLAN=House");
    if (fields.PLAN !== undefined && fields.HASH !== undefined) parser.error("INVALID_PARAMETER", "BUILDING takes its plan from HASH, a plan stored apart, or from PLAN, a PLAN section of this file, not both: remove one of them.", keywordToken);
    const rotate = scalar(fields.ROTATE);
    if (fields.ROTATE !== undefined && (!rotate || rotate.unit !== undefined || ![0, 90, 180, 270].includes(rotate.value))) {
      invalid("ROTATE", "0, 90, 180 or 270: the quarter turn clockwise, in degrees");
    }
    const mirror = stringValue(fields.MIRROR);
    if (fields.MIRROR !== undefined && mirror !== "TRUE" && mirror !== "FALSE") invalid("MIRROR", "TRUE or FALSE: TRUE flips the building's plan left to right, before ROTATE turns it");
    const steps = stringValue(fields.STEPS);
    if (fields.STEPS !== undefined && steps !== "START" && steps !== "END") invalid("STEPS", "START or END: the end of the pool with the entry steps, its left end or its right one");
    const deck = scalar(fields.DECK);
    if (fields.DECK !== undefined && !deck) invalid("DECK", "a length, the paving round the water, such as DECK=1.2m");
    if (failed()) return null;
    return {
      kind: "socket",
      socketType: keyword as SocketType,
      name: name!,
      ...labelled,
      ...(size ? { size: size as [Scalar, Scalar] } : {}),
      at: at!,
      ...(from ? { from } : {}),
      anchor: (anchor ?? "BOTTOM_LEFT") as HalfCorner,
      ...(entrance ? { entrance: entrance as WallSide } : {}),
      ...(entranceOffset ? { entranceOffset } : {}),
      ...(surround ? { surround } : {}),
      ...(hash ? { hash } : {}),
      ...(embedded ? { plan: embedded } : {}),
      rotate: (rotate?.value ?? 0) as PlanRotation,
      ...(mirror === "TRUE" ? { mirror: true } : {}),
      ...(steps === "START" || steps === "END" ? { steps } : {}),
      ...(deck ? { deck } : {}),
      inferred,
      location
    };
  }

  if (keyword === "PATH") {
    missing("FROM");
    missing("TO");
    const from = stringValue(fields.FROM);
    const to = stringValue(fields.TO);
    if (fields.FROM !== undefined && !from) invalid("FROM", "the NAME of a gate or a building, or a terrace of one, \"House.Deck\", where the path starts");
    if (fields.TO !== undefined && !to) invalid("TO", "the NAME of a building or a gate, or a terrace of a building, \"House.Deck\", where the path leads");
    const width = scalar(fields.WIDTH);
    if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length, such as WIDTH=1.2m");
    if (failed()) return null;
    return { kind: "path", ...(name ? { name } : {}), from: from!, to: to!, ...(width ? { width } : {}), inferred, location };
  }

  // Plants and garden furniture: AT, or WALL with OFFSET.
  missing("WIDTH");
  const at = point(fields.AT);
  if (fields.AT !== undefined && !at) invalid("AT", "a point in brackets, x then y, such as AT=(6m,20m): the middle of it");
  const wall = stringValue(fields.WALL);
  if (fields.WALL !== undefined && !wall) invalid("WALL", "an edge of the plot (WALL=EDGE2), a side of a building (WALL=House_LEFT) or a side of a path (WALL=Walk_LEFT)");
  if (keyword === "TREE") missing("AT");
  else if (fields.AT === undefined && fields.WALL === undefined) {
    parser.error("MISSING_PARAMETER", `${keyword} needs a place: AT=(x,y), its middle, or WALL=EDGE2, WALL=House_LEFT or WALL=Walk_LEFT with OFFSET along it and PADDING out from it.`, keywordToken);
  } else if (fields.AT !== undefined && fields.WALL !== undefined) {
    parser.error("CONFLICTING_PARAMETERS", `${keyword} stands either AT a point or along a WALL, not both: remove AT or WALL.`, keywordToken);
  } else if (fields.WALL !== undefined) missing("OFFSET");
  if (fields.AT !== undefined && (fields.OFFSET !== undefined || fields.PADDING !== undefined)) {
    parser.error("CONFLICTING_PARAMETERS", `${keyword} AT=(x,y) is its middle, so it takes no OFFSET or PADDING, which place it along a WALL. Remove them.`, keywordToken);
  }
  const offset = scalar(fields.OFFSET);
  const padding = scalar(fields.PADDING);
  const width = scalar(fields.WIDTH);
  const depth = scalar(fields.DEPTH);
  if (fields.OFFSET !== undefined && !offset) invalid("OFFSET", "a length");
  if (fields.PADDING !== undefined && !padding) invalid("PADDING", "a length");
  if (fields.WIDTH !== undefined && !width) invalid("WIDTH", "a length");
  if (fields.DEPTH !== undefined && !depth) invalid("DEPTH", "a length");
  const rotate = rotation(fields.ROTATE, invalid);
  const plantType = stringValue(fields.TYPE);
  if (fields.TYPE !== undefined) {
    const types: readonly string[] = keyword === "TREE" ? TREE_TYPES : BUSH_TYPES;
    if (!plantType || !types.includes(plantType)) {
      const named = keyword === "TREE" ? TREE_NAMES[plantType ?? ""] : BUSH_NAMES[plantType ?? ""];
      const hint = named ? ` Write TYPE=${named} for ${article(plantType!.toLowerCase())}.` : didYouMean(plantType ?? "", types);
      parser.error("INVALID_PARAMETER", `${keyword} TYPE must be ${types.slice(0, -1).join(", ")} or ${types.at(-1)}; ${types[0]} is the default.${hint}`, keywordToken);
    }
  }
  const faces = ["FRONT", "BACK", "START", "END"];
  const chairs = fields.CHAIRS === undefined ? undefined : stringArray(fields.CHAIRS);
  if (fields.CHAIRS !== undefined && (!chairs || chairs.some((side) => !faces.includes(side)) || new Set(chairs).size !== chairs.length)) {
    invalid("CHAIRS", "a list of the sides with chairs, each once: FRONT, BACK, START, END, or [] for none");
  }
  const flowers = tableFlowersOf(parser, fields.FLOWERS, keywordToken);
  if (failed()) return null;
  return {
    kind: "land",
    furnitureType: keyword as FurnitureType,
    ...(at ? { at } : {}),
    ...(wall ? { wall } : {}),
    ...(offset ? { offset } : {}),
    ...(padding ? { padding } : {}),
    width: width!,
    ...(depth ? { depth } : {}),
    ...(rotate !== undefined ? { rotate } : {}),
    ...(plantType && plantType !== "DECIDUOUS" ? { plantType: plantType as PlantType } : {}),
    ...(chairs ? { chairs: chairs as FurnitureFace[] } : {}),
    ...(flowers ? { flowers } : {}),
    inferred,
    location
  };
}

const VERSION_LINE = /^\s*VERSION(?=[\s#]|$)/;

function supportedList(): string {
  return SUPPORTED_VERSIONS.length === 1 ? SUPPORTED_VERSIONS[0]! : `${SUPPORTED_VERSIONS.slice(0, -1).join(", ")} and ${SUPPORTED_VERSIONS.at(-1)}`;
}

/** Compare two MAJOR.MINOR versions: negative when a is older than b. */
function compareVersions(a: string, b: string): number {
  const [aMajor = 0, aMinor = 0] = a.split(".").map(Number);
  const [bMajor = 0, bMinor = 0] = b.split(".").map(Number);
  return aMajor - bMajor || aMinor - bMinor;
}

/**
 * VERSION 1.0: the spec version the plan is written against. Exactly one MAJOR.MINOR number with no unit.
 * Returns the declaration when it names a version this compiler reads.
 */
function parseVersion(line: string, lineNumber: number, diagnostics: Diagnostic[]): VersionDeclaration | null {
  const initialDiagnostics = diagnostics.length;
  const tokens = tokenize(line, lineNumber, diagnostics);
  if (diagnostics.length > initialDiagnostics) return null;
  const keyword = tokens[0]!;
  const value = tokens[1]!;
  const location: SourceLocation = { line: lineNumber, column: keyword.column };
  const raw = value.type === "number" ? (value.value as Scalar).raw : "";
  if (value.type !== "number" || !/^\d+\.\d+$/.test(raw) || tokens[2]!.type !== "eof") {
    const found = line.slice(keyword.column - 1 + "VERSION".length).replace(/#.*$/, "").trim();
    diagnostics.push({
      code: "INVALID_VERSION",
      message: `VERSION takes a spec version written MAJOR.MINOR, such as VERSION ${SPEC_VERSION}${found ? `, not ${found}` : ""}. This compiler supports PlanDL ${supportedList()}.`,
      severity: "error",
      location: { line: lineNumber, column: value.type === "eof" ? keyword.column : value.column }
    });
    return null;
  }
  if (!SUPPORTED_VERSIONS.includes(raw)) {
    const latest = SUPPORTED_VERSIONS.at(-1)!;
    diagnostics.push({
      code: "UNSUPPORTED_VERSION",
      message: compareVersions(raw, latest) > 0
        ? `PlanDL ${raw} is newer than this compiler, which supports PlanDL ${supportedList()}. Update plandl, or write the plan for VERSION ${latest}.`
        : `PlanDL ${raw} is not a version this compiler reads; it supports PlanDL ${supportedList()}: write VERSION ${latest}.`,
      severity: "error",
      location: { line: lineNumber, column: value.column }
    });
    return null;
  }
  return { value: raw, location };
}

/** The first word of a line, past any INFER. */
function firstWord(line: string): string {
  return /^\s*(?:INFER\s+)?([A-Za-z_][A-Za-z0-9_]*)/.exec(line)?.[1] ?? "";
}

export interface ParseOptions {
  /** For the plans core writes itself (a plot's carport or pool): lines a building plan may not hold are read. */
  builtin?: boolean;
}

/**
 * Reads the compiler's lines: what a plan's JSON is written as for the compiler (json/lower.ts), and the plans core
 * writes itself (a plot's carport or pool). Not a language of its own since PlanDL 1.0, which is JSON.
 */
export function parseLines(source: string, options: ParseOptions = {}): ParseResult {
  const diagnostics: Diagnostic[] = [];
  const definitions: Definition[] = [];
  const groups: GroupDefinition[] = [];
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  let version: VersionDeclaration | undefined;
  // The line of the first VERSION, valid or not, so a second one is reported once as a duplicate.
  let versionLine: number | undefined;
  // The first line that is not a comment, a blank line or VERSION.
  let content: number | undefined;
  let mode: ReadMode | undefined;
  // A plot spec's PLAN sections: each takes the lines after its PLAN line, up to the next one.
  const sections: Array<{ name: string; location: SourceLocation; start: number }> = [];
  lines.forEach((line, index) => {
    if (!line.trim() || line.trimStart().startsWith("#")) return;
    const lineNumber = index + 1;
    if (mode?.plot && firstWord(line) === "PLAN") {
      const section = parsePlanLine(line, lineNumber, diagnostics, sections);
      if (section) sections.push(section);
      else sections.push({ name: "", location: { line: lineNumber, column: 1 }, start: index });
      return;
    }
    if (sections.length > 0) return;
    if (VERSION_LINE.test(line)) {
      const column = line.indexOf("VERSION") + 1;
      if (versionLine !== undefined) {
        diagnostics.push({ code: "DUPLICATE_VERSION", message: `VERSION may appear only once; it is already declared on line ${versionLine}.`, severity: "error", location: { line: lineNumber, column } });
        return;
      }
      versionLine = lineNumber;
      if (content !== undefined) {
        diagnostics.push({ code: "VERSION_NOT_FIRST", message: "VERSION must be the first line of the plan; only comments and blank lines may come before it.", severity: "error", location: { line: lineNumber, column } });
        return;
      }
      version = parseVersion(line, lineNumber, diagnostics) ?? undefined;
      return;
    }
    content ??= lineNumber;
    // A file whose first line is PLOT is a plot spec; any other is a building plan.
    mode ??= { plot: firstWord(line) === "PLOT", ...(options.builtin ? { builtin: true } : {}) };
    const tag: OptionTag = {};
    const definition = parseDefinition(line, lineNumber, diagnostics, mode, tag);
    if (definition?.kind === "group") groups.push(definition);
    else if (definition) definitions.push(Object.assign(definition, tag));
  });
  if (versionLine === undefined && content !== undefined) {
    diagnostics.unshift({
      code: "MISSING_VERSION",
      message: `The plan has no VERSION line, so it is read as PlanDL ${BASE_VERSION}. Start it with VERSION ${BASE_VERSION}.`,
      severity: "warning",
      location: { line: content, column: 1 }
    });
  }
  const plans = embeddedPlans(lines, sections, versionLine);
  const document: PlanDocument = { ...(version ? { version } : {}), ...(mode?.plot ? { plot: true as const } : {}), definitions, ...(groups.length > 0 ? { groups } : {}), ...(plans.length > 0 ? { plans } : {}) };
  return { document, diagnostics };
}

/** A plot spec's PLAN line: PLAN NAME=House, which starts the building's plan written in the same file. */
function parsePlanLine(line: string, lineNumber: number, diagnostics: Diagnostic[], earlier: ReadonlyArray<{ name: string; location: SourceLocation }>): { name: string; location: SourceLocation; start: number } | undefined {
  const read = readLineWords(line, lineNumber, diagnostics);
  const column = line.indexOf("PLAN") + 1;
  const location = { line: lineNumber, column };
  if (!read) return undefined;
  const error = (code: string, message: string): undefined => {
    diagnostics.push({ code, message, severity: "error", location });
    return undefined;
  };
  if (read.words.length > 1) return error("INVALID_SYNTAX", `PLAN takes only NAME, such as PLAN NAME=House: write ${read.words[1]!.text} as a parameter or remove it.`);
  const unknown = Object.keys(read.fields).find((field) => field !== "NAME");
  if (unknown) return error("UNKNOWN_PARAMETER", `PLAN takes only NAME, the name its BUILDING line gives in PLAN=: remove ${unknown}. The building's own lines go on the lines after it.`);
  const name = read.fields.NAME;
  if (name === undefined) return error("MISSING_PARAMETER", "PLAN needs NAME, such as PLAN NAME=House, for its BUILDING line to name in PLAN=House.");
  if (typeof name !== "string" || !isBareWord(name)) return error("INVALID_PARAMETER", "PLAN NAME is a name of letters, digits and underscores, such as PLAN NAME=House.");
  const before = earlier.find((section) => section.name === name);
  if (before) return error("DUPLICATE_NAME", `PLAN ${name} is already written on line ${before.location.line}. Give each building's plan its own NAME.`);
  return { name, location, start: lineNumber - 1 };
}

/** The plot spec's PLAN sections as plans: padded with blank lines to keep the file's line numbers, and on their own. */
function embeddedPlans(lines: string[], sections: ReadonlyArray<{ name: string; location: SourceLocation; start: number }>, versionLine: number | undefined): EmbeddedPlan[] {
  const plans: EmbeddedPlan[] = [];
  const version = versionLine !== undefined ? lines[versionLine - 1]! : undefined;
  sections.forEach((section, index) => {
    if (section.name === "") return;
    const end = index + 1 < sections.length ? sections[index + 1]!.start : lines.length;
    const own = lines.slice(section.start + 1, end);
    while (own.length > 0 && !own.at(-1)!.trim()) own.pop();
    const padded = lines.map((line, at) => (at > section.start && at < end) || at === (versionLine ?? 0) - 1 ? line : "");
    const source = `${version !== undefined ? `${version.trim()}\n` : ""}${own.join("\n")}\n`;
    plans.push({ name: section.name, location: section.location, endLine: section.start + own.length + 1, padded: padded.join("\n"), source });
  });
  return plans;
}
