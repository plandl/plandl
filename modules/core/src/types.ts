import type { WorktopInset } from "./worktop.js";

export interface SourceLocation {
  line: number;
  column: number;
  /** In a plan's JSON, the JSON Pointer of what the diagnostic is about: /building:House/room:Living. */
  pointer?: string;
  /**
   * In a plan's JSON, the line of the compiler's lines it was read as: what a resolved element's own location gives,
   * so a diagnostic can be put where its element is drawn.
   */
  compiledLine?: number;
}

export type Severity = "error" | "warning" | "advice";

export interface Diagnostic {
  code: string;
  message: string;
  /** An error makes the plan invalid; a warning is what an architect would redline; advice is a matter of judgement, which check --strict never fails on. */
  severity: Severity;
  location?: SourceLocation;
  /** Where on the plan a warning is. Omitted for one about the whole plan or a whole storey, and for errors. */
  place?: DiagnosticPlace;
  /**
   * In a plan with options, the options picked beyond the defaults when check found it: present only for a problem
   * that the plan as it opens (its default options) does not have.
   */
  options?: string[];
}

/**
 * Where on the plan a warning is, in plan millimetres (X right, Y up, from the grid's line 0). It has areas, outlines
 * or both. Each is a ring of points; a ring that runs clockwise is a hole in the ring round it.
 */
export interface DiagnosticPlace {
  /** The storey it is on. Omitted on a plan without STOREY, and for something on every storey (a grid line). */
  storey?: string;
  /** Exactly the floor, or the stretch of wall, where things clash: an overlap, the part of a clearance taken. */
  areas?: Point[][];
  /** The things at fault: the piece, opening, wall, column or room. Two points are a line, such as a grid line. */
  outlines?: Point[][];
}

export type ScalarUnit = "mm" | "cm" | "m" | "sqm";

export interface Scalar {
  value: number;
  unit?: ScalarUnit;
  /** Explicit leading sign in source. A "-" scalar also has a negative value. */
  sign?: "+" | "-";
  raw: string;
  location: SourceLocation;
}

/** A point written (x,y): two lengths, x then y, in a plot spec. */
export interface PointValue {
  x: Scalar;
  y: Scalar;
  location: SourceLocation;
}

export type ParameterValue = string | Scalar | PointValue | Array<string | Scalar | PointValue>;
export type InferredProperties = Record<string, ParameterValue>;

interface DefinitionBase {
  location: SourceLocation;
  /** OPTION=name or OPTION=[name,name]: the line is in the plan only when every option it names is picked. */
  options?: string[];
  /** GROUP=name, with a single OPTION: the group that option is one of. */
  group?: string;
  /** GROUP=[name,name], with a list of options: each option's group, in their order, "" for one in no group. */
  groups?: string[];
}

/**
 * GROUP NAME=Bedroom2 [LABEL="text"] [PICK=ONE|ANY] [DEFAULT=option|[options]]: how the options of a group are picked.
 * PICK=ONE (radio buttons, the default) picks exactly one, the first in the plan unless DEFAULT names another;
 * PICK=ANY (checkboxes) picks any of them, none unless DEFAULT names them. A group no GROUP line describes is PICK=ONE.
 */
export interface GroupDefinition {
  kind: "group";
  name: string;
  label?: string;
  pick: OptionPick;
  /** DEFAULT: the options picked when nobody chooses. */
  defaults?: string[];
  location: SourceLocation;
}

/** ONE: radio buttons, exactly one option picked. ANY: checkboxes, any of them. */
export type OptionPick = "ONE" | "ANY";

/** A group of options as a reader picks them: from GROUP= on lines and the GROUP lines. */
export interface OptionGroup {
  /** The GROUP name; absent for an option no line puts in a group, which is a checkbox of its own. */
  name?: string;
  label?: string;
  pick: OptionPick;
  /** Its options, in the order the plan first names them. */
  options: string[];
  /** The options picked when nobody chooses. */
  defaults: string[];
}

/** A plan's options: its groups, and the options picked in this resolved plan. */
export interface PlanOptions {
  groups: OptionGroup[];
  /** The options picked, in the order of groups and their options. */
  picked: string[];
}

export interface GridDefinition extends DefinitionBase {
  kind: "grid";
  /** Grid lines after the implicit line at 0: absolute (3m), from the previous line (+3m), or to the next line (-3m). */
  linesX: Scalar[];
  linesY: Scalar[];
  inferred: InferredProperties;
}

/**
 * A grid line as X, Y, FROM, BEARING, COLUMN and PLAN refer to it: one of GRID's lines by its index (a unitless
 * Scalar), or a line GRIDLINE adds by its NAME (a string).
 */
export type GridLineRef = Scalar | string;

/**
 * GRIDLINE NAME=Core X=-1.2m FROM=2: one more grid line, named, at a distance from another line on its axis (FROM, GRID's
 * index or another GRIDLINE's NAME; line 0 when FROM is absent). It takes no index, so GRID's indices stay as they are.
 */
export interface GridLineDefinition extends DefinitionBase {
  kind: "gridline";
  name: string;
  /** X: a line across X, upright on the drawing, at an X position; Y: a level one. */
  axis: "X" | "Y";
  /** The distance from FROM, + towards higher X or Y, - towards lower. */
  offset: Scalar;
  from?: GridLineRef;
}

export const ROOM_TYPES = [
  "LIVING",
  "KITCHEN",
  "DINING",
  "BEDROOM",
  "BATHROOM",
  "WC",
  "CIRCULATION",
  "STORAGE",
  "UTILITY",
  "OFFICE",
  "SAUNA",
  "GARAGE"
] as const;

export type RoomType = typeof ROOM_TYPES[number];

/**
 * What a TERRACE is, when it is more than a paved patio. GARDEN: planted ground, grass in place of paving, where trees,
 * bushes and flowers grow: a planted courtyard, a front garden. CARPORT: a roof on posts over open ground, where a CAR
 * parks; the compiler writes it for a plot's carport, and a plan does not. Each is still a terrace: no outer walls,
 * outdoor ground on the first storey, and not part of the net area.
 */
export const TERRACE_TYPES = ["GARDEN", "CARPORT"] as const;

export type TerraceType = typeof TERRACE_TYPES[number];

export interface RoomDefinition extends DefinitionBase {
  /** STAIR rises from its storey to the next one; VOID is an opening in the floor above a room (double height). */
  kind: "room" | "terrace" | "stair" | "void";
  name: string;
  /** LABEL: the text drawn and shown for the space instead of its NAME. References always use NAME. */
  label?: string;
  roomType?: RoomType;
  /** TERRACE TYPE: GARDEN, planted ground; CARPORT, a covered terrace to park a car in. */
  terraceType?: TerraceType;
  x: [GridLineRef, GridLineRef];
  y: [GridLineRef, GridLineRef];
  merge: string[];
  /** ROOM OVERHANG=TRUE: an upper-storey room may project beyond the storey below. */
  overhang?: boolean;
  /** ROOM HALF: the room is the triangle of its X/Y rectangle that keeps this corner, cut off by a diagonal wall. */
  half?: HalfCorner;
  /** STAIR UP: the direction of travel going up (along the first flight). */
  up?: WallSide;
  /** An exterior stair is open to the air and adds no indoor floor area. */
  outside?: true;
  /** One straight flight, an L, U or C stair, or a spiral. TURN alone means U. */
  shape?: StairShape;
  /** Direction of the turn between flights or around a spiral's centre post. */
  turn?: "LEFT" | "RIGHT";
  /** STAIR WINDERS=TRUE: turn with winder steps instead of a flat landing. */
  winders?: boolean;
  /** STAIR WIDTH: the clear width of each flight of an L or C stair. */
  stairWidth?: Scalar;
  /** STAIR FIRST or LAST: the length of a U or C stair's first or last flight, shorter than the other. */
  shortFlight?: { flight: "FIRST" | "LAST"; length: Scalar };
  inferred: InferredProperties;
}

/** STOREY NAME=Ground HEIGHT=3m: every following space, opening and furniture line belongs to this storey. */
export interface StoreyDefinition extends DefinitionBase {
  kind: "storey";
  name: string;
  /** LABEL: the text drawn for the storey instead of its NAME. */
  label?: string;
  /** Floor-to-floor height. */
  height?: Scalar;
  /** BASEMENT=TRUE: the storey is below the ground. */
  basement?: true;
  inferred: InferredProperties;
}

export interface DefaultDefinition extends DefinitionBase {
  kind: "default";
  innerThickness?: Scalar;
  bearingThickness?: Scalar;
  outerThickness?: Scalar;
}

/** APARTMENT LEVEL=6: the plan is one home in a building of many, and how many storeys above the street it is. */
export interface ApartmentDefinition extends DefinitionBase {
  kind: "apartment";
  level?: number;
}

/** A quarter turn clockwise, in degrees: how a placed plan is turned on the site. */
export type PlanRotation = 0 | 90 | 180 | 270;

export interface BearingDefinition extends DefinitionBase {
  kind: "bearing";
  x: GridLineRef[];
  y: GridLineRef[];
}

/** COLUMN: a structural column where grid line X crosses grid line Y, at least one of them in BEARING. */
export interface ColumnDefinition extends DefinitionBase {
  kind: "column";
  x: GridLineRef;
  y: GridLineRef;
  /** WIDTH along X and DEPTH along Y, as written; a round column has only WIDTH, its diameter. */
  width?: Scalar;
  depth?: Scalar;
  shape?: "ROUND";
  inferred: InferredProperties;
}

export const FURNITURE_TYPES = [
  "BED",
  "COT",
  "DESK",
  "CABINET",
  "WALL_CABINET",
  "SINK",
  "FRIDGE",
  "OVEN",
  "COOKTOP",
  "HOOD",
  "MIRROR",
  "SOFA",
  "ARMCHAIR",
  "TV_STAND",
  "TABLE",
  "ISLAND",
  "TOILET",
  "BIDET",
  "SHOWER",
  "BATHTUB",
  "WARDROBE",
  "HOOKS",
  "SHOE_BENCH",
  "WASHER",
  "DISHWASHER",
  "LOUNGER",
  "CAR",
  "BENCH",
  "HEATER",
  "POOL",
  "TREE",
  "BUSH",
  "BARBECUE",
  "FLOWERS",
  "FIREPLACE",
  "PLANT",
  "PLANTER"
] as const;

export type FurnitureType = typeof FURNITURE_TYPES[number];
export type WallSide = "TOP" | "BOTTOM" | "RIGHT" | "LEFT";
/** The walls of a space by name: its four sides, and the diagonal of a HALF room. */
export type WallName = WallSide | "DIAGONAL";
/**
 * ROOM HALF: the corner of its rectangle a half room keeps. A diagonal wall runs between the two corners next to it,
 * so BOTTOM_LEFT is the triangle below the diagonal from the top-left corner to the bottom-right one.
 */
export type HalfCorner = "BOTTOM_LEFT" | "BOTTOM_RIGHT" | "TOP_LEFT" | "TOP_RIGHT";
export const HALF_CORNERS: readonly HalfCorner[] = ["BOTTOM_LEFT", "BOTTOM_RIGHT", "TOP_LEFT", "TOP_RIGHT"];
/** Which end of a piece along its wall: START is the low X or Y end, END the high one. */
export type FurnitureEnd = "START" | "END";
/** A side of a piece of furniture: FRONT away from its wall, BACK toward it, START and END its two ends. */
export type FurnitureFace = "FRONT" | "BACK" | "START" | "END";
/** A SOFA's part at an end, reaching out from the wall: a CORNER is a second seated side, a CHAISE a lounge seat. One at each end makes a U. */
export type SofaWing = "CORNER" | "CHAISE";
/**
 * A SHOWER enclosure other than the plain tray with its door on the front. QUADRANT (curved front), PENTAGON (a
 * diagonal door) and CORNER_ENTRY (two sliding doors meeting at the outer corner) stand in a room corner and are entered
 * from it; WALK_IN has a fixed screen along its front and an open entry at one end.
 */
export type ShowerShape = "QUADRANT" | "PENTAGON" | "CORNER_ENTRY" | "WALK_IN";
export const SHOWER_SHAPES: readonly ShowerShape[] = ["QUADRANT", "PENTAGON", "CORNER_ENTRY", "WALK_IN"];
/** A corner BATHTUB, named as a shower is: QUADRANT has a curved front, PENTAGON one cut straight across the corner. */
export type BathShape = "QUADRANT" | "PENTAGON";
export const BATH_SHAPES: readonly BathShape[] = ["QUADRANT", "PENTAGON"];
/**
 * A TABLE top other than the plain rectangle (SHAPE=RECTANGLE, the default). ROUND is a circle WIDTH across; OVAL is
 * a stadium WIDTH long and DEPTH deep, its ends semicircles DEPTH across joined by straight sides along the wall.
 */
export type TableShape = "ROUND" | "OVAL";
export const TABLE_SHAPES: readonly TableShape[] = ["ROUND", "OVAL"];
/**
 * TREE TYPE: DECIDUOUS (the default), a broad crown like an oak's or a maple's, bare in winter; CONIFER, an evergreen
 * cone like a pine's, a spruce's or a fir's; BIRCH, slender, with a white trunk; FRUIT, a small apple or cherry tree
 * that blossoms in spring; PALM, a bare trunk under a head of fronds, evergreen, for warm places.
 */
export type TreeType = "DECIDUOUS" | "CONIFER" | "BIRCH" | "FRUIT" | "PALM";
export const TREE_TYPES: readonly TreeType[] = ["DECIDUOUS", "CONIFER", "BIRCH", "FRUIT", "PALM"];
/**
 * BUSH TYPE: DECIDUOUS (the default), bare in winter; EVERGREEN, such as box, laurel or holly, green all year;
 * FLOWERING, such as lilac, hydrangea or rhododendron, in flower in spring and early summer.
 */
export type BushType = "DECIDUOUS" | "EVERGREEN" | "FLOWERING";
export const BUSH_TYPES: readonly BushType[] = ["DECIDUOUS", "EVERGREEN", "FLOWERING"];
/**
 * PLANT TYPE, a potted plant: LEAFY (the default), broad leaves on stems, like a ficus, a monstera or a rubber plant;
 * PALM, long fronds arching out from the pot, like a kentia or an areca; UPRIGHT, stiff and narrow, like a snake plant
 * or a cactus; FLOWERING, low leaves under flowers, like an orchid or a peace lily.
 */
export type PottedPlantType = "LEAFY" | "PALM" | "UPRIGHT" | "FLOWERING";
export const POTTED_PLANT_TYPES: readonly PottedPlantType[] = ["LEAFY", "PALM", "UPRIGHT", "FLOWERING"];
/** The TYPE of a TREE, a BUSH or a PLANT. */
export type PlantType = TreeType | BushType | PottedPlantType;
/**
 * TOILET TYPE: SEATED (the default), a WC with a seat and a cistern behind it, on a pedestal or hung on a boxed-in frame; SQUAT, a squat
 * pan (an Asian or Turkish toilet) set in the floor, with a footrest on each side and a flush cistern high on the wall.
 */
export type ToiletType = "SEATED" | "SQUAT";
export const TOILET_TYPES: readonly ToiletType[] = ["SEATED", "SQUAT"];
/**
 * BIDET TYPE: FLOOR_STANDING (the default), a ceramic bidet on its own foot against the wall; WALL_HUNG, one hung
 * on the wall clear of the floor, or with BOXED=TRUE on a frame boxed in against it.
 */
export type BidetType = "FLOOR_STANDING" | "WALL_HUNG";
export const BIDET_TYPES: readonly BidetType[] = ["FLOOR_STANDING", "WALL_HUNG"];
/** TABLE TYPE: COFFEE, a low table for a sofa, without chairs. A table without TYPE is one to sit at, at its usual height. */
/**
 * FIREPLACE: against its wall (the default), CORNER=START|END in the corner at that end of its wall, its front across
 * the corner, or TYPE=FREESTANDING, a metal stove standing out from the wall on legs, its flue pipe running back to the
 * chimney.
 */
export type FireplaceKind = { type: "CORNER"; at: FurnitureEnd } | { type: "FREESTANDING" };

/** CHIMNEY and VENT: a shaft that rises from its storey through every storey above it and out of the roof. */
export type ShaftType = "CHIMNEY" | "VENT";
export const SHAFT_TYPES: readonly ShaftType[] = ["CHIMNEY", "VENT"];

/** PARTITION TYPE: a sheet of glass or a row of upright slats. One without TYPE is a solid wall. */
export type PartitionType = "GLASS" | "SLATS";
export const PARTITION_TYPES: readonly PartitionType[] = ["GLASS", "SLATS"];

export type TableType = "COFFEE";
export const TABLE_TYPES: readonly TableType[] = ["COFFEE"];
/** DESK TYPE: VANITY, a small desk with a mirror standing on it, for make-up. A desk without TYPE is one to work at. */
export type DeskType = "VANITY";
export const DESK_TYPES: readonly DeskType[] = ["VANITY"];
/** DESK SHAPE: CURVED hollows the edge one sits at toward the chair. RECTANGLE, the default, may be written too. */
export type DeskShape = "CURVED";
export const DESK_SHAPES: readonly DeskShape[] = ["CURVED"];
/** What makes a desk more than a rectangle (deskGeometry): with `at` and `reach` an L, with `at` alone a corner desk. */
export interface Desktop {
  /** CORNER: the end with the second top of an L, or in the room's corner. */
  at?: FurnitureEnd;
  /** RETURN: how far an L's second top reaches from the wall, mm. */
  reach?: number;
  /** SHAPE=CURVED. */
  curved?: true;
}

/** An end of a WARDROBE or a CABINET with its front corner taken off: ANGLED straight across, a door on it, or ROUNDED, open shelves. */
export type CutEnd = "ANGLED" | "ROUNDED";
export type CutEnds = Partial<Record<FurnitureEnd, CutEnd>>;

export interface FurnitureDefinition extends DefinitionBase {
  kind: "furniture";
  furnitureType: FurnitureType;
  wall: string;
  offset: Scalar;
  padding?: Scalar;
  width: Scalar;
  depth?: Scalar;
  /** ROTATE: degrees clockwise about its middle, 1 to 359. Omitted for 0, square to its wall. */
  rotate?: number;
  /** CLEARANCE: how deep the clear floor around it is, on every side its type needs one. 0 means none. */
  clearance?: Scalar;
  /** BED: nightstands beside the headboard, part of the bed. */
  nightstands?: FurnitureEnd | "BOTH";
  /** BED FOOT_BENCH=TRUE: a bench across its foot, part of the bed. */
  footBench?: true;
  /** SOFA: a corner or chaise at one end, or of a U-shaped one the START's. */
  wing?: { shape: SofaWing; at: FurnitureEnd };
  /** SOFA with a corner or chaise at both ends, a U: the END's. */
  otherWing?: { shape: SofaWing; at: "END" };
  /** TABLE: the sides chairs stand on, as written; none for TYPE=COFFEE. */
  chairs?: FurnitureFace[];
  /** TABLE TYPE=COFFEE: a low table for a sofa. Omitted for a table without TYPE. */
  tableType?: TableType;
  /** TABLE FLOWERS=TRUE: a vase of flowers in the middle of its top. */
  flowers?: true;
  /** DESK TYPE=VANITY: a dressing table, its mirror part of it. Omitted for a desk without TYPE. */
  deskType?: DeskType;
  /** DESK with CORNER or SHAPE=CURVED; its RETURN is `reach`. Omitted for a rectangular desk. */
  desktop?: Pick<Desktop, "at" | "curved">;
  /** TABLE SHAPE=ROUND|OVAL: a round or oval top. Omitted for the plain rectangle. */
  shape?: TableShape;
  /** ISLAND STOOLS=FRONT|BACK: the long side bar stools stand on, and SEATS=n, how many, as written. */
  stools?: "FRONT" | "BACK";
  seats?: Scalar;
  /** SOFA with CORNER or CHAISE, DESK with CORNER: how far that end reaches from the wall. */
  reach?: Scalar;
  /** SOFA with a corner or chaise at both ends and RETURN=[start,end]: how far the END's reaches; both reach as far as `reach` without it. */
  otherReach?: Scalar;
  /** SHOWER: the enclosure, and the end it stands in the corner at (for WALK_IN, the end with the open entry). */
  enclosure?: { shape: ShowerShape; at: FurnitureEnd };
  /** BATHTUB or SINK QUADRANT or PENTAGON: a corner bath or basin, and the end it stands in the corner at. Omitted for a rectangular one. */
  corner?: { shape: BathShape; at: FurnitureEnd };
  /** CABINET or SINK CORNER=START|END: a corner unit, and the end it stands in the corner at. Omitted for a straight one. */
  unitCorner?: FurnitureEnd;
  /** WARDROBE or CABINET ANGLED and ROUNDED: the ends cut. Omitted for a rectangular one. */
  cutEnds?: CutEnds;
  /** POOL STEPS=START|END: entry steps across that end. Without it the pool has a ladder. */
  steps?: FurnitureEnd;
  /** TREE, BUSH or PLANT TYPE, as written; omitted for the default, DECIDUOUS or for a PLANT LEAFY. */
  plantType?: PlantType;
  /** BENCH TIERS=n, as written: how many tiers of benches it has, the upper one against the wall. */
  tiers?: number;
  /** TOILET TYPE=SQUAT: a squat pan; omitted for the default, SEATED. */
  toiletType?: "SQUAT";
  /** BIDET TYPE=WALL_HUNG: hung on its wall; omitted for the default, FLOOR_STANDING. */
  bidetType?: "WALL_HUNG";
  /** BIDET TYPE=WALL_HUNG BOXED=TRUE: hung on a frame boxed in against the wall. */
  boxed?: true;
  /** MIRROR TALL=TRUE: a full-length mirror, hung low enough to see yourself head to foot. */
  tall?: boolean;
  /** FIREPLACE CORNER=START|END or TYPE=FREESTANDING; omitted for one against its wall. */
  fireplace?: FireplaceKind;
  inferred: InferredProperties;
}

/**
 * CHIMNEY or VENT WALL=Room_SIDE OFFSET WIDTH [DEPTH]: a shaft in a wall, WIDTH along it from OFFSET, through the whole
 * wall and DEPTH out from its inner face into the room.
 */
export interface ShaftDefinition extends DefinitionBase {
  kind: "shaft";
  shaftType: ShaftType;
  wall: string;
  offset: Scalar;
  width: Scalar;
  depth?: Scalar;
  inferred: InferredProperties;
}

/**
 * RAILING TYPE: what stands along a terrace's edge. OPEN (the default) is bars one sees through, SOLID a parapet, GLASS
 * panes of glass, SLATS a screen of upright slats, taller than the others.
 */
export const RAILING_TYPES = ["OPEN", "SOLID", "GLASS", "SLATS"] as const;
export type RailingType = (typeof RAILING_TYPES)[number];

/**
 * STEPS WALL=Porch_BOTTOM: outside steps from a terrace's edge down to the ground, along the whole side or, with OFFSET
 * and WIDTH, a part of it.
 */
export interface StepsDefinition extends DefinitionBase {
  kind: "steps";
  wall: string;
  offset?: Scalar;
  width?: Scalar;
  /** How many treads; OUTSIDE_TREADS without it. */
  treads?: number;
  inferred: InferredProperties;
}

/**
 * RAILING WALL=Terrace_LEFT TYPE=SLATS: what stands along a side of a terrace, or a part of it with OFFSET and WIDTH.
 * RAILING WALL=Terrace stands along every side open to the outside that no other railing takes.
 */
export interface RailingDefinition extends DefinitionBase {
  kind: "railing";
  /** A side of a terrace, or a terrace's name alone. */
  wall: string;
  offset?: Scalar;
  width?: Scalar;
  type?: RailingType;
  inferred: InferredProperties;
}

/**
 * PARTITION WALL=Room_SIDE OFFSET [PADDING] WIDTH|DEPTH [TYPE] [HEIGHT]: a wall standing in a room without dividing it,
 * placed as furniture is. DEPTH is how far it runs out from its wall, WIDTH how far along it; the one left out is its
 * thickness.
 */
export interface PartitionDefinition extends DefinitionBase {
  kind: "partition";
  partitionType?: PartitionType;
  wall: string;
  offset: Scalar;
  padding?: Scalar;
  width?: Scalar;
  depth?: Scalar;
  height?: Scalar;
  inferred: InferredProperties;
}

export type OpeningCommand = "WINDOW" | "DOOR" | "OPENING";
export type DoorPosition = "START" | "CENTER" | "END";
/** The name used in BETWEEN for the outside of the building. */
export const OUTSIDE = "OUTSIDE";
export type DoorHinge = "LEFT" | "RIGHT";
export type DoorSwing = "INWARD" | "OUTWARD";
/**
 * DOOR TYPE: HINGED (the default) swings on its hinges. SLIDING runs along the face of the wall beside the opening,
 * POCKET into the wall itself. The others are garage doors that open overhead, with no leaf to swing: SECTIONAL
 * (panels that run up and back under the ceiling), ROLLER (slats that roll up into a drum over the opening) and TILT
 * (one panel that tilts up and over, its lower edge swinging out in front of the wall).
 */
export const DOOR_TYPES = ["HINGED", "SLIDING", "POCKET", "SECTIONAL", "ROLLER", "TILT"] as const;
export type GarageDoorType = "SECTIONAL" | "ROLLER" | "TILT";
export type SlidingDoorType = "SLIDING" | "POCKET";
/** LEAVES: a door's one leaf, or its pair. */
export type WindowLeaves = 1 | 2;
/**
 * How a SLIDING or POCKET door opens: its leaf slides toward that end of its wall (START, the low X or Y end, or END),
 * or with LEAVES=2 one leaf toward each (BOTH). A SLIDING leaf runs along the wall's face on `face`, INWARD for the
 * named room's side.
 */
export interface DoorSlide {
  type: SlidingDoorType;
  to: "START" | "END" | "BOTH";
  face?: DoorSwing;
  /**
   * Set into a tall window whose glass lies beside it as far as its leaves slide: they run in the window's frame, next
   * to the glass, not on the wall's face.
   */
  inFrame?: true;
}

export interface OpeningDefinition extends DefinitionBase {
  kind: "opening";
  openingType: OpeningCommand;
  /** WALL and OFFSET place the opening directly. DOOR and OPENING can instead use BETWEEN. */
  wall?: string;
  offset?: Scalar;
  /** Two spaces (or OUTSIDE): the compiler finds their shared wall. A door swings into the second space. */
  between?: [string, string];
  /** With BETWEEN: which side of the space it opens into to use, when they share more than one wall. */
  betweenSide?: WallName;
  at?: DoorPosition;
  width: Scalar;
  hinge?: DoorHinge;
  swing?: DoorSwing;
  /** DOOR TYPE: SLIDING or POCKET, or a garage door that opens overhead. Omitted for a hinged door. */
  doorType?: GarageDoorType | SlidingDoorType;
  /** DOOR TYPE=SLIDING|POCKET SLIDE=START|END: the end of its wall the leaf slides toward to open. */
  slide?: FurnitureEnd;
  /** WINDOW CURTAINS=TRUE: curtains hang in front of the window and take floor. */
  curtains?: boolean;
  /** WINDOW TALL=TRUE or CEILING: the glass reaches down to the floor, with no sill and no wall under it. */
  tall?: boolean;
  /** WINDOW TALL=CEILING: the glass reaches up to the ceiling too. */
  ceiling?: boolean;
  /** DOOR GLASS=TRUE: its leaves are glass. */
  glass?: boolean;
  /** DOOR ENTRANCE=TRUE: the main entrance. */
  entrance?: boolean;
  /**
   * A DOOR has one leaf unless LEAVES=2. Only what was written.
   */
  leaves?: WindowLeaves;
  /** DOOR and OPENING STEPS: how many treads go down from it to the ground outside. */
  steps?: number;
  /** CLEARANCE: how deep the clear floor in front of it is. 0 means none. */
  clearance?: Scalar;
  isInferred: boolean;
  inferred: InferredProperties;
}

/**
 * PLOT FENCE: SOLID (the default) is a close-boarded fence one cannot see through; OPEN is a see-through fence of
 * rails, pickets or mesh between its posts.
 */
export const FENCE_TYPES = ["SOLID", "OPEN"] as const;
export type FenceType = (typeof FENCE_TYPES)[number];

/**
 * What lies past a side of the plot, beyond its fence (FENCE BEYOND=, or PLOT BEYOND= for every side): a ROAD, a
 * FOOTPATH (a pavement or a lane for people on foot), a FIELD, a FOREST, a CLIFF dropping away from the plot, a sandy BEACH or a NEIGHBOUR's plot.
 */
export const BEYOND_TYPES = ["ROAD", "FOOTPATH", "FIELD", "FOREST", "CLIFF", "BEACH", "NEIGHBOUR"] as const;
export type BeyondType = (typeof BEYOND_TYPES)[number];

/** A corner of a rectangle: of a socket, as its ANCHOR or in FROM=Name_CORNER. */
export type Corner = HalfCorner;

/**
 * PLOT NAME=Lot12 POINTS=[(0m,0m),(30m,0m),(32m,25m),(0m,22m)]: the first line of a plot spec, the land as a polygon
 * of any shape, its corners in metres from the plot's origin. Edge 1 runs from the first corner to the second, and the
 * last edge back to the first. Its edges are fenced.
 */
export interface PlotDefinition extends DefinitionBase {
  kind: "plot";
  name: string;
  label?: string;
  points: PointValue[];
  /** FENCE=SOLID|OPEN and BEYOND= for every edge; FENCE lines say an edge's own. Only what was written. */
  fence?: FenceType;
  beyond?: BeyondType;
  /** Where north points on the drawing, degrees clockwise from its top (NORTH=). */
  north?: number;
  inferred: InferredProperties;
}

/** FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD: the fence along one edge of the plot, and what lies past it. */
export interface FenceDefinition extends DefinitionBase {
  kind: "fence";
  edge: Scalar;
  type?: FenceType;
  beyond?: BeyondType;
}

/** GATE NAME=Front EDGE=1 OFFSET=4m WIDTH=1m: a gate in the fence along an edge, OFFSET from the edge's first corner. */
export interface GateDefinition extends DefinitionBase {
  kind: "gate";
  name?: string;
  edge: Scalar;
  /** Where along the edge; without it, the gate stands where its paths meet the fence. */
  offset?: Scalar;
  /** Without it, the width of its widest path. */
  width?: Scalar;
  inferred: InferredProperties;
}

/**
 * What a socket holds: BUILDING a building plan (a house, a shed, a sauna), CARPORT a carport, POOL a swimming pool with
 * its deck.
 */
export const SOCKET_TYPES = ["BUILDING", "CARPORT", "POOL"] as const;
export type SocketType = (typeof SOCKET_TYPES)[number];

/**
 * BUILDING NAME=House WIDTH=10m DEPTH=10m AT=(8m,6m) ENTRANCE=BOTTOM HASH=...: a place on the plot for a building, of a
 * default size, one corner (ANCHOR) fixed at AT, or at AT from a corner of another socket (FROM=Garage_TOP_RIGHT). The
 * building plugged into it (HASH) gives it its size and its entrance. CARPORT and POOL lines are sockets too.
 */
export interface SocketDefinition extends DefinitionBase {
  kind: "socket";
  socketType: SocketType;
  name: string;
  label?: string;
  /** WIDTH and DEPTH: its size while empty; a carport's or pool's size always. A BUILDING with PLAN may leave it out. */
  size?: [Scalar, Scalar];
  at: PointValue;
  /** FROM=Name_CORNER: AT is measured from that corner of another socket. */
  from?: string;
  /** ANCHOR: the corner that lies at AT and stays there whatever the size; BOTTOM_LEFT by default. */
  anchor: Corner;
  /** ENTRANCE: the side the way in is on; ENTRANCE_OFFSET along it from its low end (the middle by default). */
  entrance?: WallSide;
  entranceOffset?: Scalar;
  /** SURROUND: a band of paving this wide all round it. */
  surround?: Scalar;
  /** The plan plugged in: its hash, as plandl hash prints it. */
  hash?: string;
  /** PLAN=name: the plan is the plot spec's own PLAN section of that NAME, in the same file. */
  plan?: string;
  rotate: PlanRotation;
  mirror?: boolean;
  /** POOL STEPS: the end with entry steps. DECK: the paving round the water. */
  steps?: FurnitureEnd;
  deck?: Scalar;
  inferred: InferredProperties;
}

/**
 * PATH FROM=Front TO=House WIDTH=1.2m: a paved path, routed from a gate or a socket's entrance to another, round the
 * sockets and the trees; it follows the entrance wherever the socket's building puts it. TO="House.Deck" is a terrace
 * of the building, at the foot of its steps, and TO="House.Deck_LEFT" the steps on one side of it.
 */
export interface PathDefinition extends DefinitionBase {
  kind: "path";
  name?: string;
  from: string;
  to: string;
  width?: Scalar;
  inferred: InferredProperties;
}

/**
 * A plant or a piece of garden furniture on the plot: AT=(x,y), its middle, or placed from a fence edge
 * (WALL=EDGE2), a side of a socket (WALL=House_LEFT) or a side of a path (WALL=Walk_LEFT), OFFSET along it and PADDING
 * out from it. A TREE stands at AT: trees are not moved.
 */
export interface LandDefinition extends DefinitionBase {
  kind: "land";
  furnitureType: FurnitureType;
  at?: PointValue;
  wall?: string;
  offset?: Scalar;
  padding?: Scalar;
  width: Scalar;
  depth?: Scalar;
  /** ROTATE: degrees clockwise about its middle, 1 to 359. Omitted for 0. */
  rotate?: number;
  plantType?: PlantType;
  /** TABLE: the sides with chairs. */
  chairs?: FurnitureFace[];
  /** TABLE FLOWERS=TRUE: a vase of flowers in the middle of its top. */
  flowers?: true;
  inferred: InferredProperties;
}

/**
 * ROOF TYPE: HIP slopes up from every eave; GABLE ends some eaves in an upright gable wall; SHED is one slope, falling
 * towards DOWN; FLAT is flat behind a parapet.
 */
export const ROOF_TYPES = ["HIP", "GABLE", "SHED", "FLAT"] as const;
export type RoofType = (typeof ROOF_TYPES)[number];

/**
 * ROOF TYPE=GABLE PITCH=40 OVERHANG=500mm: the roof over the parts of its storey with nothing above them. One per
 * storey, written under its STOREY; without one, a storey's roof is a hip roof with the defaults. ROOF OVER=Veranda:
 * a roof on posts over a terrace (a veranda, a covered patio, a porch), a lean-to against the house unless TYPE says
 * otherwise. COVERS=[Terrace]: the storey's roof carries on over these terraces, one roof over them and the rooms.
 */
export interface RoofDefinition extends DefinitionBase {
  kneeWall?: Scalar;
  kind: "roof";
  /** OVER: the terrace this roof covers, instead of its storey; on a plot, the carport whose "roof" it is. */
  over?: string;
  type?: RoofType;
  /** Degrees from horizontal, a plain number. */
  pitch?: Scalar;
  overhang?: Scalar;
  /** SHED: the side the slope falls towards. */
  down?: WallSide;
  /** Walls named as gable ends, such as Living_LEFT. */
  gables?: string[];
  /** Terraces the storey's roof carries on over. Never with OVER. */
  covers?: string[];
  inferred: InferredProperties;
}

export type Definition =
  | GridDefinition
  | GridLineDefinition
  | RoofDefinition
  | PlotDefinition
  | FenceDefinition
  | GateDefinition
  | SocketDefinition
  | PathDefinition
  | LandDefinition
  | StoreyDefinition
  | RoomDefinition
  | DefaultDefinition
  | ApartmentDefinition
  | BearingDefinition
  | ColumnDefinition
  | ShaftDefinition
  | StepsDefinition
  | RailingDefinition
  | PartitionDefinition
  | FurnitureDefinition
  | OpeningDefinition;

/** The VERSION line: the spec version a plan is written against, such as "1.0". */
export interface VersionDeclaration {
  value: string;
  location: SourceLocation;
}

/**
 * A building's plan written in a plot spec, after the plot's lines: PLAN NAME=House and every line after it up to the
 * next PLAN line or the end of the file. A BUILDING line places it with PLAN=House.
 */
export interface EmbeddedPlan {
  name: string;
  /** The PLAN line. */
  location: SourceLocation;
  /** The file's last line of the section. */
  endLine: number;
  /**
   * The plan's text for resolving it: the file with every line outside the section blank but VERSION, so its
   * diagnostics carry the file's line numbers.
   */
  padded: string;
  /** The plan as a file of its own: VERSION, then its lines. Its hash is the plan's id on plandl.com. */
  source: string;
}

/** A plan read from its JSON: the compiler's lines for it, and where in the JSON each line came from. */
export interface JsonSourceMap {
  /** The compiler's lines. */
  text: string;
  /** Each line's JSON Pointer, by its index (line number - 1). */
  pointers: readonly string[];
  /** Where each value of the JSON starts, by its JSON Pointer. */
  positions: ReadonlyMap<string, SourceLocation>;
  /** Each space's kind by its name, for messages. */
  spaceKinds: ReadonlyMap<string, string>;
  /** Every name the plan gives, which a message keeps as it is: LIVING is a room, not the word "living". */
  names?: ReadonlySet<string>;
}

export interface PlanDocument {
  /** For a plan read from JSON (every PlanDL 1.0 plan): its lines, and where each came from. */
  json?: JsonSourceMap;
  /** Set when the plan's JSON has errors of its own: the compiler did not read it, and has nothing to add. */
  unread?: true;
  /** Present when the plan has a valid VERSION line. */
  version?: VersionDeclaration;
  /** A plot spec, whose first line is PLOT, rather than a building plan, whose first line is GRID. */
  plot?: true;
  definitions: Definition[];
  /** A plot spec's PLAN sections, the buildings' plans written in the same file. Present only when it has any. */
  plans?: EmbeddedPlan[];
  /** The GROUP lines, which describe how options are picked. Present only when the plan has any. */
  groups?: GroupDefinition[];
  /**
   * In the document for one selection of a plan's options (applySelection), the lines it leaves out. They are not
   * resolved; a grid line one of them stands on still counts as used.
   */
  unpicked?: Definition[];
}

export interface Point {
  x: number;
  y: number;
}

export interface WallDefaults {
  innerThickness: number;
  bearingThickness: number;
  outerThickness: number;
}

export interface ResolvedGrid {
  /** Every grid line's position, mm, lowest first: GRID's lines, with line 0 at 0, and the lines GRIDLINE adds among them. */
  x: number[];
  y: number[];
  /**
   * The NAME of each line GRIDLINE added, at its index in x and y; GRID's own lines have none. Absent without GRIDLINE,
   * when the indices in x and y are GRID's.
   */
  names?: { x: Array<string | undefined>; y: Array<string | undefined> };
  /**
   * The size of the house, outer face to outer face of its outer walls on every storey, mm. Terraces, porches, carports
   * and the plot are not counted. A plan with no outer walls (a site, a terrace alone) is measured over its whole grid.
   */
  outerDimensions: [number, number];
  /** The rectangle outerDimensions measures, in the plan's coordinates, mm; absent when the plan has no outer walls. */
  outerBounds?: { minX: number; maxX: number; minY: number; maxY: number };
  /** The area of that rectangle, mm², and the length round it, mm. */
  outerArea: number;
  perimeter: number;
  location: SourceLocation;
}

export type SpaceKind = "ROOM" | "TERRACE" | "STAIR" | "VOID";
export type StairShape = "STRAIGHT" | "L" | "U" | "C" | "SPIRAL";

/** Stair geometry. The flight is drawn on both storeys; its floor area counts on the lower one. */
export interface ResolvedStairFlight {
  up: WallSide;
  outside?: true;
  shape: StairShape;
  /** L, U and C stairs: the way you turn between the flights, so each flight lies on that side of the one before. */
  turn?: "LEFT" | "RIGHT";
  /** 1 for a straight stair, 2 for L and U stairs, 3 for a C stair. */
  flights: number;
  /** Winder steps in the turns (3 for an L, 6 for a U or a C), or 0 for flat landings. */
  winders: number;
  /** BOTTOM: the flight on the storey it starts from. TOP: the stairwell on the storey it reaches. */
  part: "BOTTOM" | "TOP";
  from: string;
  to: string;
  /** Rise (the lower storey's height), total length of straight flights, and clear width of each flight, all in mm. */
  rise: number;
  run: number;
  width: number;
  /** Depth of each turn (a landing or winders) of L, U and C stairs, as deep as a flight is wide; 0 when straight. */
  landing: number;
  /**
   * Area of the stair's rectangle that is floor on both storeys, mm²: inside an L or C, and in front of a short flight
   * (`short`). 0 for a straight stair and a U with equal flights.
   */
  floor: number;
  risers: number;
  riser: number;
  going: number;
  /**
   * FIRST or LAST on a U or C stair: which of its two flights side by side is the short one. `length` is that flight's,
   * in whole treads as deep as the long one's, and `free` the depth of the floor left in front of it, both mm; `treads`
   * are the treads of each flight, first flight first.
   */
  short?: { flight: "FIRST" | "LAST"; length: number; free: number; treads: number[] };
}

/** The cells of a stair's rectangle that another space (`room`) is in too, by their grid lines and in mm. */
export interface StairClaim {
  room: string;
  x: [number, number];
  y: [number, number];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface ResolvedRoom {
  name: string;
  /** The text drawn for the space, from LABEL. Omitted when the space has none, and its NAME is drawn. */
  label?: string;
  type: SpaceKind;
  roomType?: RoomType;
  /** TERRACE TYPE, on every member of a compound: GARDEN or CARPORT. */
  terraceType?: TerraceType;
  /** A carport's posts and its way in, on the compound's root only. */
  carport?: ResolvedCarport;
  /** The roof over a carport or a covered terrace (ROOF OVER), with its posts, on the compound's root only. */
  roof?: ResolvedTerraceRoof;
  /**
   * A terrace's (or carport's) ground: its cells, reaching past its grid lines as the outer walls do. Present on every
   * terrace member; `bounds` stays its grid rectangle.
   */
  outline?: ResolvedOutline;
  /** The storey this space is on. Omitted when the plan declares no STOREY. */
  storey?: string;
  overhang?: boolean;
  stair?: ResolvedStairFlight;
  /**
   * A stair on the storey it starts from: the cells of its rectangle that rooms use, under its landing and higher
   * flights. They are the rooms' floor, not the stair's: `x`, `y` and `bounds` stay the whole stair.
   */
  under?: StairClaim[];
  /**
   * A stair on the storey it rises to: the cells of its rectangle that rooms of that storey stand on, over its first
   * steps. They are the rooms' floor, not the stairwell's: `x`, `y` and `bounds` stay the whole stair.
   */
  given?: StairClaim[];
  /**
   * A stair on a storey between two others: the cells it shares with the stairs under or over it there, one that
   * arrives and one that goes on up. Each names the other in `room`; the cells are still its own too.
   */
  stacked?: StairClaim[];
  /** ROOM HALF: the triangle of the rectangle this room keeps. `bounds` stays the whole rectangle. */
  half?: HalfCorner;
  x: [number, number];
  y: [number, number];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  merge: string[];
  compound: string;
  innerDimensions?: [number, number];
  area: number;
  /** The usable length of each side, mm: the wall pieces OFFSET runs along, laid end to end. */
  wallLengths?: Partial<Record<WallName, number>>;
  location: SourceLocation;
}

/**
 * The roof of a TERRACE TYPE=CARPORT stands on posts along its open edges: at each end of an open edge, except where
 * it meets a wall of the building, which carries the roof there, and evenly between them so no span is longer than
 * CARPORT_POST_SPACING. Each post is a CARPORT_POST square inside the carport, flush with its edges. An edge with a
 * COLUMN on its grid line rests on its columns instead, with a post only at an end that has neither column nor wall.
 */
export interface ResolvedCarport {
  posts: Point[][];
  /** The widest clear way in for a car: the longest gap between posts or columns (or one and a wall) on an edge to the outside, mm. 0 when none. */
  entry: number;
}

/**
 * The roof over a terrace compound: a plot's carport's (flat unless its "roof" says otherwise) or a terrace's that a
 * ROOF OVER line covers. It covers the ground, out to OVERHANG past its open edges, and stands on posts there as a
 * carport's does; the house wall carries it where it meets the house. Its heights are not part of the language: see
 * terraceRoofs() in roofs.ts. Or the house's own roof, carried on over it by ROOF COVERS: `joined`.
 */
export interface ResolvedTerraceRoof {
  /** The storey's roof covers it (ROOF COVERS), so its type, pitch and overhang are that roof's: see roofOutlines(). */
  joined?: true;
  type: RoofType;
  /** Degrees from horizontal, as written or the type's default; 0 for FLAT. The 3D view may make it flatter (roofs.ts). */
  pitch: number;
  /** How far the roof reaches past the ground's open edges, mm. */
  overhang: number;
  /** SHED: the side it falls towards, away from the house unless DOWN says otherwise. */
  down?: WallSide;
  posts: Point[][];
  /** A plot's carport: the parts of its ground the eaves of the buildings beside it reach over, and the level each keeps it under. */
  beside?: Array<{ area: { minX: number; maxX: number; minY: number; maxY: number }; limit: number }>;
  /** The ROOF OVER line (of the plot, for a carport), or the storey's ROOF line when `joined`; absent on a carport without one. */
  location?: SourceLocation;
}

/** What lies beyond a stretch of a terrace's edge. MEMBER: another member of the same compound terrace. */
export type OutlineBeyond = "OUTSIDE" | "BUILDING" | "TERRACE" | "WALKWAY" | "MEMBER";

/** A straight stretch of an outline's edge, the ground on its left (anticlockwise), and what lies beyond it. */
export interface OutlineEdge {
  start: Point;
  end: Point;
  beyond: OutlineBeyond;
}

/**
 * The ground a terrace or carport covers. Where its edge faces the open it lies past its grid line by the outer part
 * of an outer wall on that line (OUTER_THICKNESS less half INNER_THICKNESS, or half BEARING_THICKNESS on a BEARING
 * line), flush with the building's outer faces; where it meets the building it stops at the wall's outer face; where
 * it meets another terrace or a walkway it stays on their grid line. On a site it keeps to its grid lines.
 */
export interface ResolvedOutline {
  /** Anticlockwise polygons; one unless the building cuts it apart. */
  polygons: Point[][];
  edges: OutlineEdge[];
  /** The same ground as rectangles that do not overlap, each anticlockwise from its low corner. */
  pieces: Point[][];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  /** mm². */
  area: number;
}

export interface ResolvedWall {
  storey?: string;
  start: Point;
  end: Point;
  type: "INNER" | "OUTER" | "TERRACE";
  bearing: boolean;
  thickness: number;
  inside: number;
  outside: number;
  interiorSide?: "LEFT" | "RIGHT";
  rooms: string[];
  /**
   * Beside a stair over another stair, two in the same cells: the well of the one that arrives is in `rooms`, and here,
   * under its name, the one that goes on up.
   */
  stacked?: Record<string, string>;
}

/**
 * A COLUMN where two grid lines cross, from its storey's floor to its ceiling. On an outer edge (an outer wall, or the
 * open side of a terrace) its outer face lines up with the outer walls'; on an inner line it is centred, as an inner
 * wall is. Each axis is decided on its own.
 */
export interface ResolvedColumn {
  storey?: string;
  /** Its grid lines, by index, and the point they cross at, mm. */
  x: number;
  y: number;
  at: Point;
  /** The middle of the column itself, mm: off the crossing on an outer edge. */
  centre: Point;
  /** Along X and along Y, mm; the same for a round one. */
  width: number;
  depth: number;
  shape?: "ROUND";
  outline: Point[];
  location: SourceLocation;
}

/**
 * A CHIMNEY or VENT: a shaft in a wall of its room, from the floor of its storey up through every storey above it that
 * stands over it, and out of the roof over the last of them. It takes the whole wall over its WIDTH, and DEPTH of the
 * room in front of the wall.
 */
export interface ResolvedShaft {
  /** The storey it starts on. */
  storey?: string;
  type: ShaftType;
  wall: string;
  room: string;
  side: WallSide;
  /** Along the wall's inner face from its low end, as written, mm. */
  offset: number;
  width: number;
  /** How far it stands out from the wall's inner face into the room, mm. */
  depth: number;
  /** The wall it stands in, as thick as it is there, mm. */
  wallThickness: number;
  /** Its whole outline on the plan, the wall's part included: a rectangle, mm. */
  footprint: Point[];
  /** The flue inside it: a square in its middle, mm. */
  flue: Point[];
  /** The storeys it passes through, its own first. Present with storeys. */
  storeys?: string[];
  location: SourceLocation;
}

/**
 * A PARTITION: a wall that stands in a room without dividing it, from the floor to the ceiling or `height` high. It
 * carries nothing and takes no grid line.
 */
export interface ResolvedPartition {
  storey?: string;
  /** Glass or slats; omitted for a solid one. */
  type?: PartitionType;
  wall: string;
  /** The room its wall is in. */
  room: string;
  side: WallSide;
  /** Along the wall's inner face from its low end, as written, mm. */
  offset: number;
  /** It stands on a terrace: a wall outside, along an edge, out from the house or free. */
  outside?: true;
  /** From the wall's inner face to the partition, mm. */
  padding: number;
  /** Along the wall and out from it, mm: the longer is its length, the other its thickness. */
  width: number;
  depth: number;
  /** How high it stands, mm. Omitted from floor to ceiling. */
  height?: number;
  footprint: Point[];
  location: SourceLocation;
}

/**
 * Floor that must stay free for something to be used: the aisle in front of a counter, the space to pull out a chair,
 * the landing at a door. No furniture may stand in it and it may not run into a wall, but clearances may overlap.
 */
export interface ResolvedClearance {
  /**
   * Furniture: FRONT (away from its wall), BACK (between it and its wall), START and END (beyond the low and high
   * OFFSET end of its WIDTH), and the corners between two of them, such as FRONT_END: the front clearance carried on
   * past the high-OFFSET end, or for a WARDROBE or CABINET with that end ANGLED, in front of the cut. Of
   * a U-shaped SOFA, FRONT is the floor inside it and MOUTH its open side, where one gets in to the seats. Doors, openings and windows: FRONT is the named room's side, BACK the other side.
   */
  where: "FRONT" | "BACK" | "START" | "END" | "FRONT_START" | "FRONT_END" | "BACK_START" | "BACK_END" | "MOUTH";
  /** How far it reaches from the item or the wall face, mm; for a corner, as far as the front or back clearance. */
  depth: number;
  /**
   * A rectangle: the edge it starts from first (area[0], area[1]), then the far edge. A corner starts from the edge
   * it shares with the end clearance beside it, an angled end's from the cut.
   */
  area: Point[];
}

export interface ResolvedFurniture {
  storey?: string;
  type: FurnitureType;
  wall: string;
  room: string;
  side: WallSide;
  offset: number;
  padding: number;
  width: number;
  depth: number;
  /**
   * ROTATE: degrees it is turned clockwise about the middle of its footprint, 1 to 359. Omitted for a piece square to
   * its wall. `side`, `offset` and `padding` are where it stood before the turn.
   */
  rotate?: number;
  /**
   * WIDTH x DEPTH from the wall: for a BED the bed alone, for a corner or chaise SOFA or an L-shaped DESK its straight part. Its corners in
   * the order near start, near end, far end, far start, turned with the piece.
   */
  footprint: Point[];
  clearance: ResolvedClearance[];
  /** BED: the ends that carry a nightstand. */
  nightstands?: FurnitureEnd[];
  /** BED FOOT_BENCH=TRUE: the bench across its foot, centred on the bed: how long it is and how far it reaches past the foot. */
  footBench?: { width: number; depth: number };
  /** SOFA: the corner or chaise, reaching `reach` from the wall at one end; of a U-shaped one the START's. */
  wing?: { shape: SofaWing; at: FurnitureEnd; reach: number };
  /** SOFA with a corner or chaise at both ends, a U: the END's. */
  otherWing?: { shape: SofaWing; at: "END"; reach: number };
  /**
   * TABLE: the sides chairs stand on, from CHAIRS or the default (front, back, and the ends of a deep table; every
   * side of a round or oval table).
   */
  chairs?: FurnitureFace[];
  /** TABLE: a round or oval top, drawn and checked by its real shape. Omitted for a rectangular one. */
  shape?: TableShape;
  /** TABLE TYPE=COFFEE: a low table for a sofa, without chairs. Omitted for a table without TYPE. */
  tableType?: TableType;
  /** TABLE FLOWERS=TRUE: a vase of flowers in the middle of its top, part of the table. Omitted for a table without. */
  flowers?: true;
  /** DESK TYPE=VANITY: a small desk with an oval mirror standing at its back (vanityMirror). Omitted for a desk without TYPE. */
  deskType?: DeskType;
  /** DESK with CORNER or SHAPE=CURVED: an L, a corner desk or a curved edge (deskGeometry draws it). Omitted for a rectangular desk. */
  desktop?: Desktop;
  /** ISLAND: the long side its bar stools stand on, and how many (SEATS, or one per 600mm of WIDTH). */
  stools?: { side: "FRONT" | "BACK"; count: number };
  /**
   * SINK or COOKTOP: set into the worktop of the CABINET or ISLAND it lies wholly in, and the side it is used from.
   * Omitted for one that stands on the floor as a unit of its own.
   */
  setInto?: { type: "CABINET" | "ISLAND"; facing: "FRONT" | "BACK" };
  /** CABINET or ISLAND: the sinks and cooktops set into its worktop, in its own frame. Omitted when it holds none. */
  insets?: WorktopInset[];
  /** OVEN: false where the same open space has a COOKTOP, so the oven is built in under a plain worktop. Omitted for a cooker with its hob on top. */
  hob?: false;
  /** SHOWER: the enclosure, and the end it stands in the corner at (for WALK_IN, the end with the open entry). */
  enclosure?: { shape: ShowerShape; at: FurnitureEnd };
  /** BATHTUB or SINK QUADRANT or PENTAGON: a corner bath or basin, and the end it stands in the corner at. Omitted for a rectangular one. */
  corner?: { shape: BathShape; at: FurnitureEnd };
  /** CABINET or SINK CORNER=START|END: a corner unit, and the end it stands in the corner at. Omitted for a straight one. */
  unitCorner?: FurnitureEnd;
  /** WARDROBE or CABINET ANGLED and ROUNDED: the ends cut (cutEndsGeometry draws them). Omitted for a rectangular one. */
  cutEnds?: CutEnds;
  /** POOL: the end with entry steps; omitted for a pool entered by a ladder. */
  steps?: FurnitureEnd;
  /** TREE, BUSH or PLANT: its TYPE; omitted for the default, DECIDUOUS or for a PLANT LEAFY. */
  plantType?: PlantType;
  /** TOILET TYPE=SQUAT: a squat pan in the floor. Omitted for a seated toilet. */
  toiletType?: "SQUAT";
  /** BIDET TYPE=WALL_HUNG: hung on its wall, clear of the floor. Omitted for a floor-standing bidet. */
  bidetType?: "WALL_HUNG";
  /** BIDET BOXED=TRUE: a wall-hung bidet on a frame boxed in against the wall, which its DEPTH counts. Omitted without one. */
  boxed?: true;
  /**
   * BENCH: how many tiers a sauna's bench has, the upper one against the wall and each lower one in front of it: TIERS,
   * or 2 in a SAUNA. 1 is a single bench as high as a sauna's. Omitted for an ordinary bench of one tier outside a sauna.
   */
  tiers?: number;
  /** MIRROR TALL=TRUE: a full-length mirror, from MIRROR_TALL_BOTTOM up. Omitted for one hung over a basin or a chest. */
  tall?: boolean;
  /** FIREPLACE CORNER=START|END or TYPE=FREESTANDING. Omitted for one against its wall. */
  fireplace?: FireplaceKind;
  /**
   * The floor the piece really covers, where that is not its WIDTH x DEPTH footprint: a QUADRANT or PENTAGON tray, bath or
   * basin, a corner fireplace, cabinet or sink, a ROUND or OVAL tabletop (a convex polygon; its curves as short straight pieces); of a DESK with
   * `desktop` the whole top, an L's second one too, which is not convex.
   */
  outline?: Point[];
  location: SourceLocation;
}

export interface ResolvedOpening {
  storey?: string;
  type: OpeningCommand;
  wall: string;
  room: string;
  component: string;
  side: WallName;
  /** DIAGONAL: the unit vector from the wall into the named room (on the four sides it follows from `side`). */
  normal?: Point;
  offset: number;
  width: number;
  hinge?: DoorHinge;
  /**
   * HINGE was written. Without it, a door beside a corner is hung from the corner's side (analyze.ts), so that open, its
   * leaf folds back against the wall there.
   */
  hingeWritten?: true;
  swing?: DoorSwing;
  /** A garage door that opens overhead (DOOR TYPE=SECTIONAL, ROLLER or TILT): no hinge, no swing. */
  overhead?: GarageDoorType;
  /** A SLIDING or POCKET door: which way it slides. It has no hinge and no swing. */
  slide?: DoorSlide;
  start: Point;
  end: Point;
  wallThickness: number;
  /** Distance from the grid line (start-end) to the wall face on the named room's side, and on the other side, mm. */
  faces: { inside: number; outside: number };
  /** Windows with CURTAINS=TRUE: the floor the curtains take, along the inner wall face. */
  curtains?: Point[];
  /** WINDOW TALL=TRUE or CEILING: the glass reaches down to the floor, and nothing may stand in front of it. */
  tall?: true;
  /** WINDOW TALL=CEILING: the glass reaches up to the ceiling too, over the heads of the doors set into it. */
  ceiling?: true;
  /** DOOR GLASS=TRUE: its leaves are glass. In a wall to the outside or a terrace it lets in daylight. */
  glass?: true;
  /** DOOR ENTRANCE=TRUE: the building's main entrance, which a plot's paths lead to and routes through the house start at. */
  entrance?: true;
  /**
   * 2 for a double door (DOOR LEAVES=2); omitted for a door of one leaf.
   */
  leaves?: WindowLeaves;
  /** A window with doors set into it (see glazing.ts): where they stand, mm along it from `start`, in order. */
  doors?: Array<[number, number]>;
  /** A door set into a window: the WINDOW's line. */
  inWindow?: number;
  /** A window in an outer wall of a basement: the window well dug out of the ground outside it. */
  well?: ResolvedWell;
  /**
   * A door above the first storey with no floor outside it: a Juliet balcony. A guard stands across it and it leads
   * nowhere, so it joins no spaces (`connections`).
   */
  drop?: true;
  /**
   * An OPENING between a stair and a space that takes some of its cells, with the stair's steps behind it: the wall is
   * open there, but nobody goes through, so it joins no spaces (`connections`) and keeps no clearance.
   */
  edge?: true;
  /**
   * Doors and openings: a landing on each side that has a space. Windows: the floor in front, which only tall
   * furniture (TALL_FURNITURE) may not take, and no furniture at all in front of a TALL window.
   */
  clearance: ResolvedClearance[];
  inferred: boolean;
  inferredFrom?: string;
  /** For openings written with BETWEEN: the two spaces as written. */
  between?: [string, string];
  location: SourceLocation;
}

/**
 * Outside steps down to the ground: from a stretch of a terrace's edge, or from a door or opening to the outside. They
 * lie outside the edge and count in no area. Steps on two sides that meet go round the corner: their treads are mitred.
 */
export interface ResolvedSteps {
  storey?: string;
  /** The terrace they go down from, as written, with its side; not present on a door's. */
  terrace?: string;
  /** The space the door is in; not present on a terrace's. */
  room?: string;
  side: WallName;
  /** The edge they go down from: the terrace's, or the outer face of the door's wall. The floor is on its left. */
  start: Point;
  end: Point;
  /** Unit vector away from the building. */
  out: Point;
  /** Level with the floor, in front of a door that opens outward: as deep as its leaf. */
  landing?: Point[];
  /** Each tread's outline, the highest first. */
  treads: Point[][];
  /** All of it, landing and treads. */
  outline: Point[];
  location: SourceLocation;
}

/** A stretch of railing, parapet, glass or slatted screen, standing just inside a terrace's edge. */
export interface ResolvedRailing {
  storey?: string;
  /** The terrace it is written on. */
  terrace: string;
  side: WallSide;
  type: RailingType;
  /** The stretch of the edge it stands along, the terrace on its left. */
  start: Point;
  end: Point;
  thickness: number;
  height: number;
  /** The floor it takes, mm: a rectangle just inside the edge. */
  outline: Point[];
  location: SourceLocation;
}

/**
 * A window well: a pit in the ground outside a basement window, so daylight reaches it, held back by low retaining
 * walls round its three open sides.
 */
export interface ResolvedWell {
  /** The pit, clear inside its retaining walls: from the wall's outer face out, a little wider than the window. mm. */
  outline: Point[];
  /** Its floor, at the window's sill: mm above the ground storey's floor (below zero). */
  floor: number;
  /** How deep it is, from the ground down to its floor, mm. */
  depth: number;
}

/**
 * The ramp a car drives down to a garage door in a basement: straight out from the door, dug open to the sky between
 * two retaining walls. Its door's opening is on the same source line.
 */
export interface ResolvedRamp {
  /** The garage door's source line, and the wall it is in. */
  door: number;
  wall: string;
  /** The basement it leads down to. */
  storey?: string;
  /** The driving surface, clear between its walls: a rectangle from the wall's outer face to the top, mm. */
  outline: Point[];
  /** The retaining walls along its two sides, mm. */
  walls: Point[][];
  /** The middle of its foot, at the wall's outer face, and of its top. */
  foot: Point;
  top: Point;
  /** The way from its foot to its top: a unit vector. */
  out: Point;
  width: number;
  length: number;
  /** How far it climbs, mm: from the basement's floor to the ground storey's. */
  rise: number;
  /** Its slope between its eased ends, rise over length. */
  slope: number;
  /** Its surface from foot to top: how far out, and how high above its foot, mm, straight from each to the next. */
  profile: Array<[number, number]>;
  location: SourceLocation;
}

/** A door or opening joining two spaces. Names are room or terrace names, or OUTSIDE. */
export interface ResolvedConnection {
  /** Walkable edge of an exterior stair, kept free of terrace guards. */
  passage?: { start: Point; end: Point };
  storey?: string;
  type: "DOOR" | "OPENING";
  rooms: [string, string];
  /** For doors: the space the leaf swings into. */
  swingsInto?: string;
  wall: string;
  location: SourceLocation;
}

/** A gate in the fence: `start` to `end` along an edge of the plot. */
export interface ResolvedGate {
  name?: string;
  /** The edge it stands in, counted from 1. */
  edge: number;
  offset: number;
  width: number;
  start: Point;
  end: Point;
  /** Into the plot, square to its edge. */
  inward: Point;
  /** Placed where its paths meet the fence: it had no OFFSET. */
  routed?: boolean;
  location: SourceLocation;
}

/** An edge of the plot, from one corner to the next. */
export interface ResolvedPlotEdge {
  /** Counted from 1: edge 1 runs from the first corner to the second. */
  index: number;
  start: Point;
  end: Point;
  length: number;
  /** Into the plot, square to the edge. */
  inward: Point;
  fence: FenceType;
  /** What lies past it, when written. */
  beyond?: BeyondType;
}

/** The plot of a plot spec: its land, a polygon, with its fence and gates. */
export interface ResolvedPlot {
  name: string;
  label?: string;
  /** Its corners as written, mm. */
  points: Point[];
  edges: ResolvedPlotEdge[];
  /** The fence: the edges, less their gates. Each piece is of its edge's fence type. */
  fence: Array<{ start: Point; end: Point; edge: number; type: FenceType }>;
  gates: ResolvedGate[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  /** The land not covered by the sockets and the paving, mm². */
  gardenArea: number;
  /** The plot's whole area, mm². */
  area: number;
  /** Where north points on the drawing, degrees clockwise from its top, when the plot says: the land is on the compass. */
  north?: number;
  location: SourceLocation;
}

/** A socket on the plot, where it lies once its building is plugged in. */
export interface ResolvedSocket {
  name: string;
  label?: string;
  type: SocketType;
  /** SIZE as written, mm: its size while empty. */
  size: [number, number];
  /** Where it lies, mm: its building's outer size, or SIZE while empty. */
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  /** The ground its building stands on, its ground storey with its walls and terraces, as convex pieces that do not overlap. Only where that is not all of `bounds`. */
  ground?: Point[][];
  anchor: Corner;
  /** The way in: on this side, at this point of its edge; from the building's front door when one is plugged in. */
  entrance: { side: WallSide; point: Point; door: boolean };
  /** SURROUND: the paving all round it, clipped to the plot. */
  surround?: { width: number; polygons: Point[][] };
  /** The ramps of its building's basement garages, on the plot: the ground each takes with its walls, and its top, where a drive ends. */
  ramps?: Array<{ ground: { minX: number; maxX: number; minY: number; maxY: number }; top: Point; side: WallSide; length: number; rise: number }>;
  /** The outside steps of its building, on the plot: the ground each flight takes. */
  steps?: Array<{ ground: { minX: number; maxX: number; minY: number; maxY: number } }>;
  /** Whether a building fills it: its placed plan in plan.plans, by the same name. */
  filled: boolean;
  location: SourceLocation;
}

/** A PATH, routed: its middle line from end to end, and the paving along it. */
export interface ResolvedPath {
  name?: string;
  /** A gate or a socket by its name, or a terrace of a socket's building: House.Deck, House.Deck_LEFT. */
  from: string;
  to: string;
  width: number;
  /** The middle line, from FROM to TO: square turns but for its first and last pieces. */
  points: Point[];
  /** The paving: a rectangle along each piece and a square at each turn. */
  polygons: Point[][];
  length: number;
  location: SourceLocation;
}

/** A wall named in ROOF GABLES: the space it belongs to (a compound's root name) and its side. */
export interface GableWall {
  wall: string;
  room: string;
  side: WallName;
}

/** A storey's ROOF, with every default filled in. */
export interface ResolvedRoof {
  /** Height of a habitable attic at the outside wall face, from its finished floor, mm. */
  kneeWall?: number;
  type: RoofType;
  /** Degrees from horizontal; 0 for FLAT. */
  pitch: number;
  /** How far the eaves stand out past the outer walls, mm; 0 for FLAT. */
  overhang: number;
  /** SHED: the side the slope falls towards (BOTTOM unless written). */
  down?: WallSide;
  /** The walls named as gable ends; empty unless GABLES was written. */
  gables: GableWall[];
  /** The terrace compounds COVERS names, by their roots: this roof carries on over them. Absent without COVERS. */
  covers?: string[];
  /** The storey it roofs; undefined for a plan without STOREY. */
  storey?: string;
  location: SourceLocation;
}

export interface ResolvedStorey {
  name: string;
  /** The storey's LABEL, drawn instead of its name. */
  label?: string;
  /** Floor-to-floor height, mm. */
  height: number;
  /**
   * Height of this floor above the ground storey's floor, mm: the first storey that is not a basement. A basement's is
   * below zero.
   */
  elevation: number;
  /** A storey below the ground (STOREY BASEMENT=TRUE). */
  basement?: true;
  /** Net floor area: rooms, plus stairs that start on this storey. Terraces, voids and stairwells are excluded. mm². */
  area: number;
  location: SourceLocation;
}

/** A socket's building, resolved: the placed plan, turned, and where it lies on the plot. */
export interface ResolvedPlacement {
  /** The socket's name. */
  name: string;
  label?: string;
  /** Its hash; empty for a plan the socket made itself (a carport's, a pool's). */
  hash: string;
  /** Where the placed plan was found: a file path relative to the plot's folder, the cache, or plandl.com. */
  source: string;
  rotate: PlanRotation;
  mirror: boolean;
  /** A point of the placed plan, in its own (turned) coordinates, lies at that point plus `offset` here, mm. */
  offset: Point;
  /** The ground it takes up here, its terraces included, mm. */
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  /** Its GRID OUTER_DIMENSIONS after the turn, mm. */
  outerDimensions: [number, number];
  /** Its net floor area, all storeys, mm². */
  area: number;
  /** The placed plan, mirrored and turned, in its own coordinates. */
  plan: ResolvedPlan;
  location: SourceLocation;
}

export interface ResolvedPlan {
  /** The spec version the plan was read as: its VERSION, or the current version when it has none. */
  version: string;
  grid?: ResolvedGrid;
  defaults: WallDefaults;
  /**
   * Present only for an apartment, one home in a building of many: the storeys above the street its front door is, for
   * the view from its windows, and where the plan says so. Its front door opens onto the building's corridor, its
   * terraces are balconies, and it has no roof.
   */
  apartment?: { level: number; location: SourceLocation };
  /** Present only when the plan declares STOREY blocks, lowest first. */
  storeys?: ResolvedStorey[];
  /** Sum of the storey areas, mm². Present with storeys. */
  totalArea?: number;
  /** A plot spec's plot. */
  plot?: ResolvedPlot;
  /** A plot spec's sockets, in source order. */
  sockets?: ResolvedSocket[];
  /** A plot spec's paths, routed. */
  paths?: ResolvedPath[];
  rooms: ResolvedRoom[];
  terraces: ResolvedRoom[];
  /** Both parts of every stair: the flight (BOTTOM) and the stairwell above it (TOP). */
  stairs: ResolvedRoom[];
  voids: ResolvedRoom[];
  walls: ResolvedWall[];
  /** The COLUMN lines. Present only when the plan has any. */
  columns?: ResolvedColumn[];
  /** The CHIMNEY and VENT lines, each tagged with the storey it starts on. Present only when the plan has any. */
  shafts?: ResolvedShaft[];
  /** Outside steps from terraces and doors down to the ground. Present only when the plan has any. */
  steps?: ResolvedSteps[];
  /** The railings, parapets and screens along the edges of terraces. Present only when the plan has any. */
  railings?: ResolvedRailing[];
  /** The PARTITION lines. Present only when the plan has any. */
  partitions?: ResolvedPartition[];
  furniture: ResolvedFurniture[];
  openings: ResolvedOpening[];
  connections: ResolvedConnection[];
  /** The ramps down to garage doors in a basement. Present only when the plan has any. */
  ramps?: ResolvedRamp[];
  /** A plot spec's buildings: the plans plugged into its sockets, in source order. */
  plans?: ResolvedPlacement[];
  /** The ROOF lines, at most one a storey. Present only when the plan has any; a storey without one has a hip roof. */
  roofs?: ResolvedRoof[];
  /** The plan's options and those picked here. Present only when a line has OPTION. */
  options?: PlanOptions;
  diagnostics: Diagnostic[];
}

export interface ParseResult {
  document: PlanDocument;
  diagnostics: Diagnostic[];
}
