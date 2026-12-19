import { ADVICE, CIRCULATION_LIMIT, DAY_ROOM_DEPTH, DEAD_END_LIMIT, FAMILY_BEDROOMS, FEW_BATHROOMS_BEDROOMS, HABITABLE_TYPES, MINIMUM_SIZES, REQUIRED_FIXTURES, warningsOf } from "./analyze.js";
import { ADDON_DOOR_TYPES, ADDON_FURNITURE, ADDON_ROOM_TYPES, ADDONS, type AddonId } from "./addons.js";
import {
  CURTAIN_DEPTH,
  CURTAIN_STACK,
  DEFAULT_DEFINITIONS,
  DEFAULT_STOREY_HEIGHT,
  DOOR_FRAME,
  DOOR_LEAF_THICKNESS,
  COFFEE_TABLE,
  COFFEE_TABLE_GAP,
  DOUBLE_BED_WIDTH,
  BEDROOM_SIZES,
  BEDROOM_SOURCE,
  BIDET,
  BIDET_SOURCE,
  FURNITURE_CLEARANCES,
  FURNITURE_DEFAULT_WIDTHS,
  FURNITURE_DEPTHS,
  FURNITURE_TYPICAL_WIDTHS,
  ROUND_PLANTS,
  GARAGE_DOOR_MIN_WIDTH,
  HEATER_SAFETY_DISTANCE,
  NIGHTSTAND_DEPTH,
  NIGHTSTAND_WIDTH,
  PASSAGE_CLEARANCE,
  SAUNA_BENCH,
  SAUNA_SOURCE,
  defaultDepth,
  POCKET_MIN_WALL,
  POCKET_WALL_SOURCE,
  SLIDING_DOOR_REACH,
  LEAF_BEFORE_DOORWAY,
  DOOR_CORNER_GAP,
  BALCONY_CANTILEVER,
  PIPED_FURNITURE,
  SCREWED_FURNITURE,
  SLIDING_DOOR_SOURCE,
  SHOWER_SHAPE_RULES,
  SHOWER_SHAPE_SOURCE,
  OVAL_TABLE_DEPTH,
  SOFA_RETURNS,
  STAIR_MAX_RISER,
  STAIR_MIN_GOING,
  STAIR_MIN_RISER,
  STAIR_MIN_WIDTH,
  STAIR_STRIDE,
  TABLE_CHAIR_SPACING,
  TABLE_END_CHAIR_DEPTH,
  TABLE_SHAPE_RULES,
  TALL_FURNITURE,
  UNDER_HOOKS,
  WARDROBE_MIN_DEPTH,
  WALL_HUNG,
  WALL_UNITS_SOURCE,
  MIRROR_SOURCE,
  SQUAT_TOILET,
  SQUAT_TOILET_CLEARANCE,
  BED_ACCESS_WIDTH,
  BENCH_ACCESS_WIDTH,
  CLEARANCE_CORNER,
  SEATED_PASS_MIN,
  STEP_OUT_WIDTH,
  TABLE_PUSHED_AGAINST,
  SQUAT_TOILET_SOURCE,
  WARDROBE_WALL_GAP,
  WINDOW_CLEARANCE,
  WET_STACK_REACH,
  VANITY_DESK,
  VANITY_SOURCE
} from "./defaults.js";
import { BIDET_BOTTOM, COFFEE_TABLE_HEIGHT, SAUNA_TIER_RISE, SAUNA_UPPER_BENCH, HOOD_BOTTOM, HOOKS_LINE, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, WALL_CABINET_BOTTOM, FURNITURE_HEIGHTS } from "./heights.js";
import { STAIR_L_WIDTH } from "./stairs.js";
import { shapedTableSeats } from "./table.js";
import { BIDET_TYPES, DOOR_TYPES, FURNITURE_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TOILET_TYPES, type FurnitureType, type RoomType } from "./types.js";
import { BATH_SOURCE } from "./bath.js";
import { COLUMN_SIZE, COLUMN_SOURCE } from "./column.js";
import { COOKTOP_BEHIND, COOKTOP_LANDING, COOKTOP_SOURCE } from "./worktop.js";
import { ISLAND_MIN_BASE, ISLAND_OVERHANG, ISLAND_SEATING_CLEARANCE, ISLAND_SOURCE, ISLAND_STOOL_SPACING, STOOL_REACH, STOOL_SEAT_HEIGHT } from "./island.js";
import { SPEC_VERSION, SUPPORTED_VERSIONS } from "./version.js";

// PlanDL's specification comes in three: the main specification, complete on its own, the list of checks, and the
// add-ons.
//
// The main specification has what an ordinary home is written with, in two texts. It names nothing that only an add-on
// explains, and no warning or advice code: every diagnostic says what to change, so a model learns of a problem from
// check itself. The two texts together (PLANDL_MAIN, `plandl spec --main`, spec/main.txt) are what a benchmark gives a
// model:
// - PLANDL_SPEC, published as spec.txt, is the language: every line and what it means.
// - PLANDL_GUIDE, printed by `plandl guide --all` and published as guide.txt, is the rest: the workflow, the commands,
//   the defaults and standard sizes, each room type's rules, the clearances, inference and what check does.
//
// PLANDL_CHECKS is every error check gives and every warning and advice code but the add-ons' own, with what it means.
// It is the section checks with the guide's block on check, published as spec/checks.txt.
//
// PLANDL_ADDONS, printed by `plandl spec --addons --all` and published as addons.txt, is the add-on specification: the
// features an ordinary home does without, such as roofs, gardens and garages, a chapter each (addons.ts), each with the
// warnings it adds.
//
// `plandl spec --all` prints everything. Each text is written as blocks, one per heading, which the sections at the end
// of this file share out; `plandl spec` prints PLANDL_CORE, a short core that ends with an index of those sections.
// The tables are generated from the same constants the checker uses, so they cannot drift.

/** Where the guide is, for the language to point to. */
const GUIDE_REF = "the guide (plandl guide, or plandl.org/guide.txt)";

/** Where the add-ons are, without naming one: the main specification stands on its own. */
const ADDONS_REF = `Whatever else PlanDL can draw is in its add-on specification (plandl spec --addons, or
plandl.org/addons.txt): read that only when a brief asks for something the specification and the guide do not cover.`;

/** The furniture tables' first column is as wide as the longest type's name. */
const TYPE_COLUMN = Math.max(...FURNITURE_TYPES.map((type) => type.length));

/** What the main specification lists: every type but the add-ons'. */
const MAIN_FURNITURE = FURNITURE_TYPES.filter((type) => !ADDON_FURNITURE.includes(type));
const MAIN_ROOM_TYPES = ROOM_TYPES.filter((type) => !ADDON_ROOM_TYPES.includes(type));
const MAIN_DOOR_TYPES = DOOR_TYPES.filter((type) => !ADDON_DOOR_TYPES.includes(type));

const furnitureTable = (types: readonly FurnitureType[]): string => types
  .map((type) => `  ${type.padEnd(TYPE_COLUMN)} depth ${ROUND_PLANTS.includes(type) ? "= WIDTH" : `${String(FURNITURE_DEPTHS[type]).padStart(4)}mm`}  width ${FURNITURE_TYPICAL_WIDTHS[type]}`)
  .join("\n");

const clearanceTable = (types: readonly FurnitureType[]): string => types
  .map((type) => `  ${type.padEnd(TYPE_COLUMN)} ${String(FURNITURE_CLEARANCES[type].depth).padStart(4)}mm  ${FURNITURE_CLEARANCES[type].reason}`)
  .join("\n");

const wallTable = DEFAULT_DEFINITIONS
  .map((entry) => `  ${entry.name.padEnd(17)} ${String(entry.value).padStart(4)}${entry.unit}  ${entry.description}`)
  .join("\n");

const showerTable = SHOWER_SHAPES
  .map((shape) => `  ${shape.padEnd(9)} ${SHOWER_SHAPE_RULES[shape].width} x ${SHOWER_SHAPE_RULES[shape].depth}mm  ${SHOWER_SHAPE_RULES[shape].reason}; trays ${SHOWER_SHAPE_RULES[shape].sizes}`)
  .join("\n");

// Each typical size with the chairs it seats, worked out by the same rule the renderer and checker use.
const tableShapeTable = TABLE_SHAPES
  .map((shape) => {
    const sizes = TABLE_SHAPE_RULES[shape].sizes
      .map(([width, depth]) => `${depth ? `${width}x${depth}` : width}mm seats ${shapedTableSeats(width!, depth ?? width!, shape)}`)
      .join(", ");
    return `  ${shape.padEnd(5)} ${sizes}`;
  })
  .join("\n");

const roomRules = (types: readonly RoomType[]): string => types.map((type) => {
  const rules: string[] = [];
  if (HABITABLE_TYPES.includes(type)) rules.push("needs a window in an outer wall");
  const fixtures = REQUIRED_FIXTURES[type];
  if (fixtures) rules.push(`needs ${fixtures.map((options) => options.length > 1 ? `(${options.join(" or ")})` : options[0]).join(" and ")}`);
  const minimum = MINIMUM_SIZES[type];
  if (minimum) {
    const parts = [minimum.area > 0 ? `${minimum.area / 1e6}sqm` : "", `${minimum.width / 1000}m wide`, minimum.length ? `${minimum.length / 1000}m long` : ""].filter(Boolean);
    rules.push(`at least ${parts.join(" and ")}`);
  }
  if (type === "BEDROOM") rules.push(`with a bed ${DOUBLE_BED_WIDTH}mm+ wide or two beds, best ${BEDROOM_SIZES.double.area / 1e6}sqm and ${BEDROOM_SIZES.double.width / 1000}m wide (one ${BEDROOM_SIZES.double.main / 1000}m wide in a home with a KITCHEN)`);
  if (type === "SAUNA") rules.push("no window; its doors open outward; a SHOWER in a space next to it");
  if (type === "GARAGE") rules.push(`a garage door (DOOR TYPE=SECTIONAL|ROLLER|TILT) to the outside, at least ${GARAGE_DOOR_MIN_WIDTH}mm wide`);
  if (type === "CIRCULATION") rules.push(`counts toward the circulation share (warning above ${Math.round(CIRCULATION_LIMIT * 100)}%)`);
  return `  ${type.padEnd(12)} ${rules.length > 0 ? rules.join("; ") : "no extra rules"}`;
}).join("\n");

const warningList = (part: "main" | AddonId): string => warningsOf(part).map(([code, description]) => `  ${code.padEnd(23)} ${ADVICE.has(code) ? "(advice) " : ""}${description}`).join("\n");

const LANGUAGE_INTRO = `PlanDL is a line-oriented language for floor plans on a rectangular grid. This specification is the language: every
line an ordinary home is written with and what it means. ${GUIDE_REF.charAt(0).toUpperCase()}${GUIDE_REF.slice(1)} goes with it:
the workflow, the commands, the standard sizes, each room type's rules, the clearances and what plandl check expects
of such a plan. Read both before writing a plan.
${ADDONS_REF}`;

const LANGUAGE = {
  version: `VERSION
- The first line of a plan is VERSION ${SPEC_VERSION}: the version of this specification the plan is written against.
  Only comments and blank lines may come before it, and it appears once.
- This compiler reads PlanDL ${SUPPORTED_VERSIONS.join(", ")}. A newer or unknown version is an error (UNSUPPORTED_VERSION), and so is a
  malformed one (INVALID_VERSION: write MAJOR.MINOR, such as ${SPEC_VERSION}). A plan without VERSION is read as ${SPEC_VERSION}, with a
  warning.`,

  lexical: `LEXICAL RULES
- One definition per line. Blank lines and lines starting with # are ignored.
- Every line starts with an uppercase command followed by space-separated parameters.
- Parameters are KEY=value or the INFER modifier. Values are strings, scalars, or arrays.
- Strings may be bare words or double-quoted strings. Arrays use commas: [one,two].
- A bare word starts with a letter or _ and goes on with letters, digits, _ and -. Every - must be followed by a
  letter, digit or _, so Bed-2 and En-suite are words but Bed- and Bed--2 are not (INVALID_NAME).
- A double-quoted string holds any text on its line. Inside it write \\" for a double quote and \\\\ for a backslash;
  there are no other escapes (INVALID_ESCAPE), and # does not start a comment.
- Lengths accept mm, cm, and m suffixes. Unitless lengths are millimetres.
- Areas accept sqm. Grid indices are unitless integers; a line GRIDLINE adds is referred to by its NAME instead.
- A leading + or - is only allowed in GRID LINES_X and LINES_Y, and in GRIDLINE X and Y.
- INFER marks every property after it on the line as a compiler-derived fact, not part of the design: check compares
  each with the value it computes and warns when they differ, and plandl infer writes them. A line that starts with
  INFER (INFER DOOR ...) is a complete compiler-generated opening and adds no new door.`,

  definitions: `DEFINITIONS
VERSION ${SPEC_VERSION}
GRID LINES_X=[line,...] LINES_Y=[line,...] [INFER OUTER_DIMENSIONS=[length,length] OUTER_AREA=area PERIMETER=length TOTAL_AREA=area]
GRIDLINE NAME=name X=length|Y=length [FROM=grid_index|name]
ROOM NAME=name [LABEL="text"] [TYPE=type] X=[start_index,end_index] Y=[start_index,end_index] [MERGE=[name,...]] [HALF=BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT] [OVERHANG=TRUE] [INFER INNER_DIMENSIONS=[length,length] AREA=area ACCESS=[name,...]]
TERRACE NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] [MERGE=[name,...]] [INFER ...]
STOREY NAME=name [LABEL="text"] [HEIGHT=length] [INFER ELEVATION=length AREA=area]
STAIR NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] UP=TOP|BOTTOM|LEFT|RIGHT [SHAPE=STRAIGHT|L|U|C] [TURN=LEFT|RIGHT] [WINDERS=TRUE] [WIDTH=length] [INFER INNER_DIMENSIONS=[length,length] RISERS=n RISER=length GOING=length ACCESS=[name,...]]
VOID NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] [INFER INNER_DIMENSIONS=[length,length] AREA=area]
DEFAULT [INNER_THICKNESS=length] [BEARING_THICKNESS=length] [OUTER_THICKNESS=length]
BEARING [X=[grid_index,...]] [Y=[grid_index,...]]
COLUMN X=grid_index Y=grid_index [WIDTH=length] [DEPTH=length] [SHAPE=ROUND]   (X or Y in BEARING)
<FURNITURE> WALL=RoomName_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length] [CLEARANCE=length]
BED ... [NIGHTSTANDS=START|END|BOTH]
DESK ... [TYPE=VANITY]
TABLE ... [SHAPE=RECTANGLE|ROUND|OVAL] [CHAIRS=[FRONT|BACK|START|END,...] | TYPE=COFFEE]
SOFA ... [CORNER=START|END | CHAISE=START|END] [RETURN=length]
SHOWER|BATHTUB ... [QUADRANT=START|END | PENTAGON=START|END]
SHOWER ... [CORNER=START|END | WALK_IN=START|END]
ISLAND ... [STOOLS=FRONT|BACK] [SEATS=n]
MIRROR ... [TALL=TRUE]
TOILET ... [TYPE=${TOILET_TYPES.join("|")}]
BIDET ... [TYPE=${BIDET_TYPES.join("|")} [BOXED=TRUE]]
BENCH ... [TIERS=1|2|3]
WINDOW WALL=RoomName_SIDE OFFSET=length WIDTH=length [TALL=TRUE|CEILING] [CURTAINS=TRUE] [CLEARANCE=length]
DOOR BETWEEN=[from,into] WIDTH=length [SIDE=TOP|BOTTOM|LEFT|RIGHT|DIAGONAL] [AT=START|CENTER|END]
DOOR WALL=RoomName_SIDE OFFSET=length WIDTH=length
DOOR ... [TYPE=${MAIN_DOOR_TYPES.join("|")}] [LEAVES=1|2] [HINGE=LEFT|RIGHT] [SLIDE=START|END] [OPENING=INWARD|OUTWARD] [GLASS=TRUE] [CLEARANCE=length]
OPENING BETWEEN=[a,b] WIDTH=length [SIDE=TOP|BOTTOM|LEFT|RIGHT|DIAGONAL] [AT=START|CENTER|END] [CLEARANCE=length]
OPENING WALL=RoomName_SIDE OFFSET=length WIDTH=length [CLEARANCE=length]`,

  gridRooms: `GRID AND ROOMS
- GRID is the first and only grid definition (after VERSION). There is always a grid line at 0; LINES_X and LINES_Y list the lines after it.
- Each line is absolute (3m), +X from the previous line (+3m), or -X back from the next line (-3m).
- These are equivalent: [3m,6m,9m,12m], [+3m,+3m,+3m,+3m], [3m,+3m,-3m,12m]. Each gives lines at 0, 3, 6, 9 and 12m.
- A -X line needs a next line that is absolute or another -X line. Lines must strictly increase, so 0 is never listed.
- Every line should be the edge of some ROOM, TERRACE, STAIR or VOID; check warns about one that is not.
- GRIDLINE adds one more line without renumbering GRID's: GRIDLINE NAME=Core X=-1.2m FROM=2 is an X line 1.2m before
  X line 2. X=length gives a line across X (upright on the drawing), Y=length a level one. The length is measured from
  FROM, + (or no sign) towards higher X or Y, - towards lower; FROM is one of GRID's lines on that axis by its index,
  or another GRIDLINE's NAME, and without FROM it is line 0, so X=10m is at 10m and X=-1.5m before line 0.
- A named line takes no index: GRID's lines keep theirs, and X, Y, BEARING, COLUMN and FROM name it where they would
  write an index, X=[1,Core]. Adding a line to a finished plan is one GRIDLINE line, with nothing else renumbered:
    GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]
    GRIDLINE NAME=Core X=-1.2m FROM=2
    ROOM NAME=Pantry X=[1,Core] Y=[0,1]
    ROOM NAME=Closet X=[Core,2] Y=[0,1]
- NAME is a bare word, unique among GRIDLINEs. A GRIDLINE on the spot of another line, FROM a line on the other axis,
  or measured FROM itself through other GRIDLINEs, is an error. GRIDLINE comes before the first STOREY.
- ROOM and TERRACE bounds are grid-line index ranges. Walls lie only on grid lines. X runs to the right and
  Y runs up the drawing, so a room's TOP side is at its high Y and its RIGHT side at its high X.
- Add a grid line wherever a wall should start or stop. A room can span several cells. A coarse grid forces every
  room in a row to the same depth; a finer grid lets each room have the size the brief asks for.
- Names are unique. Distinct spaces cannot overlap. Every cell inside the building should belong to a room.
- A TERRACE is an open space outside the walls: a patio, a path, or on an upper storey a balcony.`,

  names: `NAMES AND LABELS
- NAME is how a space or storey is referred to: in BETWEEN, MERGE, WALL=Name_SIDE and plandl compile --storey.
  Write it as a bare word: MainBedroom, Bed-2, En-suite. Names are case-sensitive.
- LABEL="text" on ROOM, TERRACE, STAIR, VOID and STOREY is the text drawn on the plan instead of the name, and
  plandl check shows it beside the name: Main bedroom (MainBedroom). References always use NAME:
    ROOM NAME=MainBedroom LABEL="Main bedroom" TYPE=BEDROOM X=[0,2] Y=[0,1]
    DOOR BETWEEN=[Hall,MainBedroom] WIDTH=800mm
- A MERGE member's label is not drawn, only the compound's (the member still shows it in plandl check).
- A quoted NAME such as NAME="Main bedroom" still works, but then every reference must quote it too
  (BETWEEN=[Hall,"Main bedroom"], WALL="Main bedroom_TOP"), and check warns about it. Use LABEL instead.`,

  merge: `COMPOUND SPACES (MERGE)
- Each member of a compound is its own non-overlapping rectangle. The parent lists its members in MERGE,
  and the walls between members are omitted. An L-shaped living room:
    GRID LINES_X=[3m,5m] LINES_Y=[3m,4.5m]
    ROOM NAME=Nook X=[1,2] Y=[1,2]
    ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,1] MERGE=[Nook]
- Never draw the parent as a bounding box around its members: that is ROOM_OVERLAP.
- Rooms merge only rooms and terraces only terraces. A space has at most one parent; no cycles.
- A merged member keeps its own name for walls (Nook_TOP) and can have its own TYPE (an open kitchen in a living room).`,

  half: `DIAGONAL WALLS (HALF)
- ROOM ... HALF=BOTTOM_LEFT keeps one triangle of the room's X/Y rectangle: the one with its right angle at that
  corner. A diagonal wall runs between the other two corners. The rectangle may span several cells.
- The other half is outside (an outer diagonal), or a ROOM with the opposite HALF and the same X and Y (an inner
  diagonal). Nothing else may share the rectangle. Merge each half into the room it belongs to, so a wall runs at
  an angle between two rooms:
    ROOM NAME=Bedroom X=[0,1] Y=[0,1] MERGE=[BedNook]
    ROOM NAME=BedNook X=[1,2] Y=[0,1] HALF=BOTTOM_LEFT
    ROOM NAME=LivingNook X=[1,2] Y=[0,1] HALF=TOP_RIGHT
    ROOM NAME=Living X=[0,2] Y=[1,2] MERGE=[LivingNook]
- The diagonal is never bearing. It is Name_DIAGONAL, and OFFSET runs along its inner face from its end with the
  lower X. Its usable length is the hypotenuse of the two legs check lists as the INNER SIZE: 3.8 x 2.85m gives
  4.75m. Windows go in an outer diagonal, doors and openings in an inner one; BETWEEN finds it like any shared wall,
  or name it with SIDE=DIAGONAL.
- Furniture stands only on straight walls (FURNITURE_ON_DIAGONAL). On a leg, its DEPTH must fit the floor in front
  of it before the diagonal; FURNITURE_OUTSIDE_ROOM says how deep it can be there.
- HALF is for rooms only: not for terraces, stairs or voids.`,

  storeys: `STOREYS AND STAIRS
- Without STOREY lines a plan is one storey. For several floors, start each floor with STOREY NAME=Ground HEIGHT=3m,
  lowest first. Every ROOM, TERRACE, STAIR, VOID, COLUMN, DOOR, OPENING, WINDOW and furniture line after it belongs to that
  storey, up to the next STOREY. GRID, GRIDLINE, DEFAULT and BEARING come before the first STOREY and apply to every storey.
- All storeys share the one GRID: X and Y name the same place on every floor, so walls line up between floors.
- HEIGHT is the floor-to-floor height (default ${DEFAULT_STOREY_HEIGHT / 1000}m).
- Names are unique across all storeys, so walls (Bed2_TOP) and BETWEEN never need a storey prefix. A line must be
  under the storey of the rooms it names (WRONG_STOREY otherwise).
- STAIR is written once, under the storey it starts from, and rises to the next STOREY. It takes the same cells on
  both storeys: the flight below, the stairwell above. Nothing else may use those cells on either storey.
  UP is the direction you walk going up the first flight: UP=LEFT puts the foot at the right end.
- SHAPE=STRAIGHT (the default) is one flight filling the rectangle: foot at the end opposite UP, head at the UP end.
- SHAPE=U is a half-turn stair: two flights side by side, each half the stair's width, and the turn across the UP
  end as deep as a flight is wide. You climb the first flight toward UP, turn LEFT or RIGHT, and climb the second
  flight back. Foot and head are both at the end opposite UP: the foot on the first flight's half, the head on the
  other. UP=RIGHT SHAPE=U TURN=RIGHT: foot at the left end of the top half, head at the left end of the bottom half.
  TURN without SHAPE means SHAPE=U.
- SHAPE=L is a quarter-turn stair: the first flight runs toward UP along one side, turns LEFT or RIGHT in the far
  corner, and the second flight runs along the UP end to the far corner on the other side, where the head is. Each
  flight is WIDTH wide (default ${STAIR_L_WIDTH}mm). The rest of the rectangle, inside the L, is floor on both storeys, so
  an opening onto it reaches the foot below and the head above. UP=BOTTOM SHAPE=L TURN=LEFT: foot at the top end of
  the left side, turn in the bottom-left corner, head at the right end of the bottom side.
- SHAPE=C is an L that turns once more: the first flight runs toward UP along one side, turns in the far corner, the
  second flight runs along the UP end, turns again in the other far corner, and the third flight comes back along the
  other side, so the head is at the end opposite UP, facing it. Each flight is WIDTH wide (default ${STAIR_L_WIDTH}mm), and the
  rest of the rectangle, inside the C, is floor on both storeys. UP=BOTTOM SHAPE=C TURN=LEFT: foot at the top end of
  the left side, turns in the bottom-left and bottom-right corners, head at the top end of the right side.
- TURN is the way you turn between the flights, so each flight lies on that side of the one before.
- Each turn of an L, U or C is a flat landing, or WINDERS=TRUE for winder steps: three per quarter turn.
- The stair keeps its name on both storeys. Connect it under each storey: at its foot on the lower storey and at its
  head on the upper one, for example OPENING BETWEEN=[Hall,Stair] WIDTH=1m AT=END under the lower STOREY and
  OPENING BETWEEN=[Landing,Stair] WIDTH=1m under the upper one. Put each opening in the wall across the end of the
  flight, facing along it. An opening in the wall along a flight's side reaches the foot or head only with its middle
  within one tread of the first or last step: further along it opens onto steps above the floor, or a drop below.
- The compiler picks the number of risers: risers of ${STAIR_MIN_RISER}-${STAIR_MAX_RISER}mm and treads (goings) of at least ${STAIR_MIN_GOING}mm, with
  2 x riser + going closest to ${STAIR_STRIDE}mm. Winders take three risers per quarter turn where a landing takes one.
- A stair is circulation. Its floor area counts on its lower storey; the stairwell above has none.
- Each ROOM on an upper storey stands over rooms or stairs of the storey below. Mark a room that projects beyond the
  storey below OVERHANG=TRUE. A TERRACE on an upper storey is a balcony: no room below and not an entrance. Held by the
  house alone it reaches ${BALCONY_CANTILEVER}mm out; further out, it stands on COLUMNs below its outer corners.
- VOID is an opening in the floor above a room of the storey below (a double-height space). It has no floor area.
- Entrances (doors to OUTSIDE or to a terrace) are usually on the first storey. Every other storey is reached by stairs.`,

  saunas: `SAUNAS
- ROOM ... TYPE=SAUNA is a sauna, with a BENCH and a HEATER (a sauna heater) inside:
    ROOM NAME=Sauna TYPE=SAUNA X=[2,3] Y=[1,2]
    BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m
    HEATER WALL=Sauna_RIGHT OFFSET=2.15m PADDING=100mm WIDTH=450mm
    DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm
  Its BENCH has two tiers, ${defaultDepth("BENCH", 2)}mm deep (see FURNITURE). A sauna door opens outward, so list the sauna first in BETWEEN.`,

  roomTypes: `ROOM TYPES
- TYPE says what a room is for: ${MAIN_ROOM_TYPES.join(", ")}. CIRCULATION is a hall, landing or corridor.
- TYPE is optional. check holds a typed room to its type's rules (the windows, fixtures and least size it needs, which
  ${GUIDE_REF} lists); an untyped room gets only the geometric checks.
- MERGE members with the same TYPE are one room: a bay of a BATHROOM shares its fixtures and its area. A member with
  another TYPE is checked on its own.`,

  walls: `WALLS
- DEFAULT sets the thickness of inner, bearing and outer walls for the whole plan; ${GUIDE_REF} gives the defaults.
- INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS, whether written or default (INVALID_THICKNESS_ORDER).
  A plan with thin outer walls lowers BEARING_THICKNESS too, even with no BEARING lines.
- BEARING marks complete vertical X or horizontal Y grid lines as bearing.
- COLUMN X=1 Y=2 stands where X line 1 crosses Y line 2, from floor to ceiling, and carries a bearing line: at least
  one of the two must be in BEARING (COLUMN_NOT_ON_BEARING_LINE). It is WIDTH along X by DEPTH along Y: ${COLUMN_SIZE}mm
  square unless written, DEPTH being WIDTH; SHAPE=ROUND is WIDTH across and takes no DEPTH. One COLUMN to a crossing.
  It suits an open room over a bearing line with no wall on it:
    GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]
    BEARING X=[1]
    ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,2]
    COLUMN X=1 Y=1
- A column stands as the walls do, on each axis by itself. On an outer edge (an outer wall, also one towards a terrace,
  or the open side of a terrace) its outer face lines up with the outer wall's outer face, whatever its size; at an
  outside corner both faces do. On any other line it is centred, as an inner wall is. Where a line is an outer edge on
  one side of the crossing only, the outer edge decides.
- In a wall a column is part of it: in an outer wall only what is deeper than the wall shows, inside. A room's sizes and area do not count it out.
  A grid line a column stands on counts as used.
- With storeys, COLUMN goes under the STOREY it stands on, and a column above needs a COLUMN line of its own.
- Inner and bearing walls are centered on their grid lines.
- An outer wall extends half the inner thickness inside, or half the bearing thickness on a bearing line.
  The rest extends outside: a 400mm outer wall with 100mm inner walls is 50mm inside the grid line and 350mm outside.
- A terrace has no walls. Its ground reaches past its grid lines by the same rule, so its edges line up with the
  building's outer faces. Each stretch of its edge goes by what lies beyond it: open ground or the outside, the outer
  wall's outer part past the grid line (350mm by default, 275mm on a bearing line), with the corner filled where two
  such edges meet; a wall of the building, that wall's outer face (the terrace butts it); another terrace or a
  HALF room's rectangle, the grid line itself. Where two terraces would reach into one corner, the first written keeps
  it.
- A terrace on its own on a 6 x 4m grid is 6.7 x 4.7m, the grid's outer dimensions. Its ground is what is drawn, in 2D
  and 3D, and what INNER_DIMENSIONS and AREA measure. Furniture on it stands from the edge of its ground, as in a room
  from the walls' inner faces: PADDING from the edge (at the house, the wall's outer face), OFFSET from the corner
  where that edge starts.`,

  wallCoordinates: `WALL COORDINATES
- RoomName_SIDE names one side of a room as drawn: TOP, BOTTOM, LEFT, or RIGHT (or DIAGONAL for a HALF room). Sides are not compass
  directions, so a plan can be turned to suit where it stands without renaming anything.
- OFFSET runs along the inner face of that wall from its lowest X or Y end, which is the inside corner, not the grid line.
  With 100mm inner walls, a room between grid lines X=0 and X=4m has its inner faces at X=50mm and X=3950mm, so its TOP
  and BOTTOM walls are 3.9m long and OFFSET=0 is at X=50mm. The usable length of each wall is the room's INNER_DIMENSIONS.
- Things on perpendicular walls meet in the corner: a CABINET at OFFSET=0 on Kitchen_BOTTOM and a FRIDGE at OFFSET=0 on
  Kitchen_LEFT overlap unless one starts beyond the other's DEPTH.`,

  doors: `DOORS, OPENINGS, AND WINDOWS
- Prefer DOOR BETWEEN=[Hall,Bed1]. The compiler finds the wall Hall and Bed1 share, places the door AT=START
  (default: 100mm from the corner at the low X or Y end of the shared stretch), CENTER, or END, hinges it on the
  corner side, and swings it into the second space (Bed1). List the hall first so doors open into rooms.
- OUTSIDE names the exterior: DOOR BETWEEN=[OUTSIDE,Hall] WIDTH=900mm is an entrance that swings into Hall.
- When the two spaces share more than one wall (always true for OUTSIDE), SIDE picks the side of the space the door
  opens into: DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm. Without SIDE the longest shared stretch is used.
- OPENING BETWEEN=[Kitchen,Dining] WIDTH=1.2m is a doorless opening on the shared wall.
- A DOOR's WIDTH is the structural opening in the wall. A ${DOOR_FRAME}mm frame (jamb) stands on each side of it, so the
  leaf is WIDTH - ${2 * DOOR_FRAME}mm wide and ${DOOR_LEAF_THICKNESS}mm thick: a typical interior door set, an 826mm leaf in about 926mm.
  Drawings show both jambs, the leaf open at 90 degrees, and the quarter circle it sweeps.
- WALL form: HINGE is LEFT or RIGHT as seen from inside the named room. OPENING is INWARD or OUTWARD
  relative to the named room (default INWARD): an INWARD door on Hall_RIGHT swings into Hall.
- DOOR LEAVES=2 is a double door: a pair of leaves, one hinged on each jamb, meeting in the middle, each half as wide
  and sweeping its own, smaller quarter circle. A pair takes no HINGE. Pairs are 1.2-1.7m wide.
- A DOOR swings on hinges (TYPE=HINGED, the default), unless TYPE says otherwise.
- DOOR TYPE=SLIDING hangs on the face of the wall and slides along it; TYPE=POCKET slides into the wall. Neither
  swings, so they take no HINGE and sweep no floor, but they need free wall beside the opening as long as the leaf is
  wide, and the leaf is as wide as the opening (WIDTH). SLIDE=START|END is the end of the wall it slides toward to
  open: START the low X or Y end (OFFSET 0), END the high one, as for AT. Without SLIDE it is the end with more free
  wall. OPENING on a SLIDING door is the side of the wall its leaf hangs on, INWARD (the default) for the named room,
  or the second of BETWEEN; a POCKET door takes no OPENING. LEAVES=2 slides half the door each way, with no SLIDE:
    DOOR BETWEEN=[Hall,Pantry] WIDTH=800mm TYPE=POCKET SLIDE=END
    DOOR BETWEEN=[Hall,Living] WIDTH=1.6m AT=CENTER TYPE=SLIDING LEAVES=2
- A door in an inner wall belongs to both rooms. Declare it once, from either side, never from both.
- Doors and openings are what connect rooms. Windows go in outer walls: walls to OUTSIDE or to a terrace.
- GLASS=TRUE on a DOOR makes its leaves glass, a frame round a pane: an inner door, an entrance, a patio door, with any
  TYPE. In an outer wall it lets in daylight, so it serves a room as a window does.
- A WINDOW is fixed glass and never opens. What opens is a DOOR. WINDOW TALL=TRUE takes the glass down to the floor, with
  no sill; its head stays level with the doors'. TALL=CEILING takes it from the floor up to the ceiling.
- A DOOR that lies wholly inside a WINDOW on the same wall is set into it: the glass goes on beside the door, and over
  it when the window is TALL=CEILING. Write both lines, each with its own OFFSET and WIDTH. The door may be glass or
  solid, HINGED, a pair or SLIDING (its leaf runs along the glass beside it), and a window may hold several:
    WINDOW WALL=Hall_BOTTOM OFFSET=400mm WIDTH=2.4m TALL=CEILING
    DOOR WALL=Hall_BOTTOM OFFSET=1.1m WIDTH=1m GLASS=TRUE
- Above the first storey, a tall window or a door with no floor outside it has a guard across it outside (a Juliet
  balcony: DOOR LEAVES=2 GLASS=TRUE). Such a door is no way in or out. With a TERRACE outside it, it leads onto a balcony.
- Older plans have French windows, WINDOW TALL=TRUE OPENING=INWARD|OUTWARD [LEAVES=1|2] [HINGE=LEFT|RIGHT]. They still
  read and draw, but connect nothing; write a DOOR with GLASS=TRUE instead, and a WINDOW round it for CURTAINS.
- WINDOW CURTAINS=TRUE hangs curtains in front of the window. They take ${CURTAIN_DEPTH}mm from the inner wall face and run
  ${CURTAIN_STACK}mm past each side of the window (as far as the wall goes).
- CLEARANCE=length on a door, opening or window sets the depth of the floor kept free in front of it (CLEARANCE=0
  for none); ${GUIDE_REF} gives the standard clearances.`,

  furniture: `FURNITURE
- Furniture types: ${MAIN_FURNITURE.join(", ")}.
- PADDING is the gap from the inner wall face. WIDTH runs along the wall and DEPTH extends into the room.
- DEPTH is optional: each type has a standard depth, listed in ${GUIDE_REF}. Furniture must fit on one wall
  segment and inside the room.
  In a compound room it may stand across into the other members (a sofa on the open kitchen's far wall, standing
  in the living room): it must stay on the compound's floor. Where a compound's wall steps, as where a living
  room's wall gives way to an open kitchen, it is several segments; a piece placed on one may run on past its end,
  across the step, again only on the compound's floor. OFFSET and PADDING then count on the segment it starts on.
- START is the end of a piece at the low X or Y end of its wall, END the other one.
- CLEARANCE=length sets the depth of the floor the piece keeps free round it (CLEARANCE=0 for none); without it the
  piece keeps its type's standard clearance, from ${GUIDE_REF}.
- BED NIGHTSTANDS puts a ${NIGHTSTAND_WIDTH}mm wide, ${NIGHTSTAND_DEPTH}mm deep nightstand beside the headboard at START, END or BOTH. The
  nightstands are part of the bed: WIDTH and OFFSET are the bed's, the nightstands stand on the wall beyond them
  and must fit on it.
- SOFA CORNER=START|END makes an L-shaped corner sofa: WIDTH is its whole length on the wall, DEPTH the seat, and at
  that end a second seated side runs RETURN (default ${SOFA_RETURNS.CORNER}mm) from the wall. CHAISE=START|END instead adds a chaise
  longue there, RETURN default ${SOFA_RETURNS.CHAISE}mm. Put a corner sofa's CORNER end in the room's corner to use both walls.
- TABLE CHAIRS lists the sides chairs stand on: FRONT (away from the wall), BACK (toward it), START, END; [] for
  none. Without it, chairs stand on the front and back, one per ${TABLE_CHAIR_SPACING}mm of WIDTH, and at both ends of a table at least
  ${TABLE_END_CHAIR_DEPTH}mm deep. Leave BACK out to stand a table against its wall:
    TABLE WALL=Kitchen_TOP OFFSET=1.2m WIDTH=1.2m CHAIRS=[FRONT,START,END]
- TABLE SHAPE=ROUND is a round top WIDTH across; DEPTH is WIDTH, and a different DEPTH is an error.
  SHAPE=OVAL is a stadium WIDTH long and DEPTH deep (default ${OVAL_TABLE_DEPTH}mm): two semicircles DEPTH across joined by
  straight sides. WIDTH must be longer than DEPTH, so an oval runs along its wall. Chairs face the middle, spaced
  round the edge, one per ${TABLE_CHAIR_SPACING}mm of it: all round by default, one facing FRONT on a round table and one at each end
  of an oval (an oval always seats an even number). Each side is the quarter of the edge facing that way, with an
  oval's straight side, so CHAIRS works as for a rectangle and spreads the chairs evenly over the sides it names:
    TABLE WALL=Nook_BOTTOM OFFSET=1.7m WIDTH=900mm SHAPE=ROUND CHAIRS=[FRONT,START,END]
- TABLE TYPE=COFFEE is a coffee table, a low one for a sofa: ${COFFEE_TABLE_HEIGHT}mm high where other tables are ${FURNITURE_HEIGHTS.TABLE}mm, and
  without chairs, so CHAIRS naming a side is an error. DEPTH, unless written, is ${COFFEE_TABLE.depth}mm, for SHAPE=OVAL too, and
  WIDTH for SHAPE=ROUND. WIDTH is about two-thirds of the sofa's: 900-1400mm, round 700-1000mm across, oval
  1100-1800mm. Place it from the sofa's wall, PADDING the sofa's PADDING and DEPTH and 300-450mm more:
    SOFA WALL=Living_TOP OFFSET=1m WIDTH=2.2m
    TABLE WALL=Living_TOP OFFSET=1.4m PADDING=1.3m WIDTH=1.4m TYPE=COFFEE
- DESK TYPE=VANITY is a vanity desk (a make-up desk, a dressing table), for a bedroom or a dressing room: one line for
  the desk, the mirror on it and its chair. WIDTH is 800-1200mm, DEPTH, unless written, ${VANITY_DESK.depth}mm. Its oval
  mirror stands in the middle of its back, facing the chair, ${VANITY_DESK.mirror.width}mm wide (at most ${VANITY_DESK.mirror.share * 100}% of WIDTH) and ${VANITY_DESK.mirror.bottom} to
  ${VANITY_DESK.mirror.top}mm up, so write no MIRROR for it. A bathroom vanity is a SINK, with a CABINET round it if wanted:
    DESK WALL=Bedroom_TOP OFFSET=3.2m WIDTH=1m TYPE=VANITY
- ISLAND is a kitchen island standing free of its wall (give it PADDING). STOOLS=FRONT|BACK puts counter stools along
  that long side: FRONT away from its wall, BACK toward it, one per ${ISLAND_STOOL_SPACING}mm of WIDTH, or SEATS=n of them. WIDTH x DEPTH
  is the worktop; it overhangs the base ${ISLAND_OVERHANG}mm on the stools' side for knees. The seats are ${STOOL_SEAT_HEIGHT}mm high and the
  stools reach ${STOOL_REACH}mm out from the worktop:
    ISLAND WALL=Kitchen_LEFT OFFSET=1.5m PADDING=1.6m WIDTH=1.8m STOOLS=FRONT
- COOKTOP is a hob alone, usually 600mm wide; an OVEN is a cooker with its hob on top, or a built-in oven without
  one where the same open space has a COOKTOP. A SINK or COOKTOP wholly inside a CABINET or an ISLAND, written on the
  same wall, is set into its worktop: the two do not overlap, the unit is drawn as one plain top with it let in, and
  the floor in front of the unit serves it. Give it the ISLAND's PADDING or a little more; in an ISLAND it is used from
  the side away from the STOOLS, or the long side it is nearer to. On its own either is a base unit. One half in a
  worktop, or two that overlap in it, is an overlap:
    CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=3.2m
    SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm
    COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm
    ISLAND WALL=Kitchen_TOP OFFSET=500mm PADDING=1.6m WIDTH=2.4m STOOLS=FRONT
    COOKTOP WALL=Kitchen_TOP OFFSET=1.4m PADDING=1.6m WIDTH=600mm
- A SHOWER without a shape is a tray with its door along the front. QUADRANT=START|END (a curved door), PENTAGON
  (a door on the diagonal) and CORNER (two sliding doors meeting at the outer corner) stand in a room corner, entered
  across it: the end named is the one in the corner, so write OFFSET=0 for START, or OFFSET = wall length - WIDTH for
  END, with no PADDING. WIDTH x DEPTH is the tray; write DEPTH for an offset tray (QUADRANT WIDTH=1200mm DEPTH=800mm).
  WALK_IN=START|END has a fixed screen along its front and the open entry at the end named.
- A BATHTUB without a shape is rectangular, its long side on its wall. QUADRANT=START|END (a curved front) and PENTAGON
  (a straight front across the corner) are corner baths: the end named stands in the room's corner, as a corner
  shower's does. WIDTH x DEPTH is the rectangle round it, and DEPTH is WIDTH unless written: write it for an offset
  bath, longer along one wall:
    BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m QUADRANT=START
    BATHTUB WALL=Bath_TOP OFFSET=1.2m WIDTH=1.5m DEPTH=1m QUADRANT=END
- TOILET TYPE=SQUAT is a squat pan (an Asian or Turkish toilet) set in the floor, its hooded end toward the wall, with
  a footrest on each side and a flush cistern high on the wall; SEATED, the default, is a toilet with a seat. WIDTH is
  the pan's, about ${SQUAT_TOILET.width}mm; DEPTH, as for a seated toilet ${FURNITURE_DEPTHS.TOILET}mm, takes the pan and the drain and pipe behind it.
  Either is the TOILET a WC needs. The floor kept clear is ${SQUAT_TOILET_CLEARANCE.minWidth}mm wide, centred on the pan, from the wall to
  ${SQUAT_TOILET_CLEARANCE.depth}mm in front of it, ${(FURNITURE_DEPTHS.TOILET + SQUAT_TOILET_CLEARANCE.depth) / 1000}m deep in all, for knees and elbows beside the pan and heels past it:
    TOILET WALL=WC_TOP OFFSET=175mm WIDTH=450mm TYPE=SQUAT
- BIDET is a ceramic bidet on its own foot, its tap at the back and its rim ${FURNITURE_HEIGHTS.BIDET}mm up, usually beside the TOILET.
  TYPE=WALL_HUNG hangs it on its wall, ${BIDET_BOTTOM}mm clear of the floor; FLOOR_STANDING is the default. WIDTH is about ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm;
  DEPTH, unless written, is ${FURNITURE_DEPTHS.BIDET}mm, or ${BIDET.hungDepth}mm for a wall-hung one. A wall-hung toilet stands out from its wall on a box with its
  cistern and flush button, which the TOILET's ${FURNITURE_DEPTHS.TOILET}mm has room for. A bidet needs no box; BOXED=TRUE puts one behind a
  wall-hung bidet to line it up with the toilet, ${BIDET.frame.depth}mm deep, ${BIDET.frame.width}mm wide and ${BIDET.frame.height}mm high. DEPTH counts the box and is then
  ${defaultDepth("BIDET", 1, { bidetType: "WALL_HUNG", boxed: true })}mm. Both kinds keep the same floor clear, and neither is the TOILET a WC needs:
    BIDET WALL=Bath_TOP OFFSET=1.83m WIDTH=360mm
    TOILET WALL=Bath_TOP OFFSET=2.45m WIDTH=500mm
    BIDET WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=360mm TYPE=WALL_HUNG BOXED=TRUE
- ARMCHAIR is a single seat; LOUNGER is a sun lounger for a terrace, its backrest against the wall.
- TV_STAND is a low cabinet with the screen at its back.
- WARDROBE is a wardrobe or a run of them, with doors on its front.
- HOOKS is a row of coat hooks on a board, hung on the wall with the hooks ${HOOKS_LINE}mm up; DEPTH is the board and hooks.
  SHOE_BENCH is a seat over open shoe shelves. A ${UNDER_HOOKS.join(" or ")} may stand under HOOKS on the same wall:
    HOOKS WALL=Hall_LEFT OFFSET=300mm WIDTH=1m
    SHOE_BENCH WALL=Hall_LEFT OFFSET=300mm WIDTH=1m
  Any other piece under HOOKS overlaps them.
- WALL_CABINET is a run of kitchen wall units (upper cabinets), hung on the wall ${WALL_CABINET_BOTTOM}mm up (550mm over the worktop) to
  ${FURNITURE_HEIGHTS.WALL_CABINET}mm, ${FURNITURE_DEPTHS.WALL_CABINET}mm deep. HOOD is a chimney cooker hood over an OVEN's hob or a COOKTOP: its canopy ${HOOD_BOTTOM}mm up (650mm over
  the hob), ${FURNITURE_DEPTHS.HOOD}mm deep, its chimney up to the ceiling. Neither takes floor, so they hang over the base units, the
  SINK and the OVEN on the same wall; plans draw them dashed:
    CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m
    OVEN WALL=Kitchen_TOP OFFSET=1.2m WIDTH=600mm
    CABINET WALL=Kitchen_TOP OFFSET=1.8m WIDTH=1.2m
    WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.05m
    HOOD WALL=Kitchen_TOP OFFSET=1.05m WIDTH=900mm
    WALL_CABINET WALL=Kitchen_TOP OFFSET=1.95m WIDTH=1.05m
  They overlap only tall furniture (${TALL_FURNITURE.join(", ")}) and each other. A HOOD hangs over the whole width of an
  OVEN or COOKTOP on its wall, and neither hangs in front of a window on its wall: stop the run at the window's edge.
- MIRROR is a mirror on the wall, ${FURNITURE_DEPTHS.MIRROR}mm deep with its frame, its glass ${MIRROR_BOTTOM}mm up to ${FURNITURE_HEIGHTS.MIRROR}mm. It takes no floor, so it
  hangs over a basin (SINK), a CABINET or a DESK on the same wall; WIDTH is about the basin's. TALL=TRUE makes a
  full-length mirror, ${MIRROR_TALL_BOTTOM}mm to ${MIRROR_TALL_TOP}mm up, 400-600mm wide, with nothing standing in front of it. Plans draw a
  mirror as a thin pane of glass on the wall, dashed where it hangs over the pieces under it:
    SINK WALL=Bathroom_LEFT OFFSET=200mm WIDTH=600mm DEPTH=450mm
    MIRROR WALL=Bathroom_LEFT OFFSET=200mm WIDTH=600mm
    MIRROR WALL=Hall_RIGHT OFFSET=1.2m WIDTH=500mm TALL=TRUE
  A mirror hangs indoors, in any room, and never in front of a window or across a door or opening on its wall.
- BENCH is a slatted bench, in a hall or on a terrace. In a SAUNA it has ${SAUNA_BENCH.tiers} tiers unless TIERS says
  otherwise: an upper bench against the wall, ${SAUNA_UPPER_BENCH[2]}mm up where the heat is, and a lower bench in front of it, ${SAUNA_UPPER_BENCH[2]! - SAUNA_TIER_RISE}mm up,
  where bathers on the upper one put their feet and from which they climb up. TIERS=3 adds a footstep in front (the
  tiers ${SAUNA_UPPER_BENCH[3]}, ${SAUNA_UPPER_BENCH[3]! - SAUNA_TIER_RISE} and ${SAUNA_UPPER_BENCH[3]! - 2 * SAUNA_TIER_RISE}mm up, for a taller sauna); TIERS=1 is a single bench, the default anywhere else.
  DEPTH covers every tier: the lower bench takes ${SAUNA_BENCH.lower[0]}mm, a footstep ${SAUNA_BENCH.lower[1]}mm, and the upper bench the rest, at
  least ${SAUNA_BENCH.upperMin}mm; in a shallower bench the lower tiers give way, down to ${SAUNA_BENCH.lowerMin}mm each. Without DEPTH a bench is ${defaultDepth("BENCH", 1)}mm deep in one tier, ${defaultDepth("BENCH", 2)}mm in two, ${defaultDepth("BENCH", 3)}mm in three. The ceiling is
  best 1.1-1.2m above the upper bench. HEATER is a sauna heater (see SAUNAS).
    BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m TIERS=3`
};

export const PLANDL_SPEC = `PlanDL ${SPEC_VERSION}\n\n${LANGUAGE_INTRO}\n\n${Object.values(LANGUAGE).join("\n\n")}\n`;

const GUIDE_INTRO = `This guide goes with the PlanDL language specification (plandl spec, or plandl.org/spec.txt), which says what each
line of a plan means. The guide says how to write a good plan and what plandl check expects of one: the workflow,
the commands, the defaults and standard sizes, each room type's rules, the clearances, inference and what check reports.
${ADDONS_REF}`;

const GUIDE = {
  workflow: `WORKFLOW
1. List the rooms the brief needs, with TYPE and a target area for each.
2. Start the plan with VERSION ${SPEC_VERSION}. Choose grid lines so each room is a rectangle of cells; add lines where room sizes differ.
3. Connect the rooms with DOOR BETWEEN, starting with an entrance from OUTSIDE into a hall or living room.
4. Add windows on outer walls, then furniture away from door swings and out of each other's clearances.
5. Run plandl check and fix every warning. Run plandl infer to read areas and access in the source.
6. Run plandl png and look at the image: proportions, door swings, furniture. Edit and check again.
To change a plan already written, write only a changeset of DELETE, REPLACE and APPEND lines (section changes).
For a house with several storeys, plan the ground storey first, place the STAIR where it is free on both storeys,
then write the upper STOREY over the rooms below, starting with a landing at the head of the stair.
Every diagnostic names its line and says what to change, with numbers. Fix errors first.`,

  changes: `CHANGESETS
To change a plan, write only the change: a changeset of DELETE, REPLACE and APPEND lines, applied with plandl apply
<file> <changes>, or with --changes <changes> on check, png and the other commands. It picks lines by what they say,
never by their number. Write a changeset instead of the whole plan again when a few lines change.
DELETE <command> [IN=name] [KEY=value ...]
- Removes the one line with that command whose parameters have these values. IN=name keeps to the lines of a storey,
  or to those about a room: its own line, lines naming it or one of its walls (Name_SIDE), and the rooms it merges.
  Lengths match in any unit (650mm or 0.65m), BETWEEN in either order. It must pick out exactly one line: add
  parameters until it does, or copy the whole line after DELETE.
- DELETE SOFA IN=Living, DELETE DOOR BETWEEN=[Hall,Bath], DELETE WINDOW WALL=Bedroom_TOP OFFSET=2.75m.
- DELETE STOREY removes the storey and every line on it. Deleting a room keeps the lines that name it: delete or
  change them too.
- DELETE GRIDLINE NAME=Core picks a named grid line, and an X or Y that names one matches by its name: DELETE ROOM
  X=[Core,3]. A new grid line is a GRIDLINE, which renumbers none of GRID's, so no other line has to change.
REPLACE <command> [IN=name] [KEY=value ...]
- Picks out a line as DELETE does and puts the plan lines after it in its place, up to the next DELETE, REPLACE or
  APPEND. To change a parameter, write the whole new line.
APPEND [IN=name]
- Adds the plan lines after it at the end of a storey, or after the last line about a room. APPEND alone lets the
  lines after it find their own place, so it ends a REPLACE or APPEND IN=name.
A plan line with no APPEND above it goes after the last line about the room it names (in WALL, BETWEEN or MERGE), on
that room's storey. A GRIDLINE goes after the grid's lines, and a DEFAULT or BEARING line above the first STOREY. A
line that names no room goes at the end of the plan; with several storeys, write APPEND IN=<storey> above it. Lines
starting with # are comments. The changes all apply or none does: an error names the changeset's line and what to
write. The changed plan is checked as any plan is, its diagnostics at the plan's lines, or at the changeset's for the
lines it added. For example:
# Two armchairs for the sofa, a wider bathroom door and a window in the bathroom.
DELETE SOFA IN=Living
ARMCHAIR WALL=Living_LEFT OFFSET=200mm WIDTH=800mm
ARMCHAIR WALL=Living_LEFT OFFSET=1.2m WIDTH=800mm
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
APPEND IN=Bath
WINDOW WALL=Bath_BOTTOM OFFSET=600mm WIDTH=600mm`,

  commands: `COMMANDS
Run them with npx -y plandl <command> (Node.js 18 or newer), or install the plandl npm package.
plandl check <file> [--json] [--strict] [--quiet] [--units metric|us]   (lint is the same command; exit 0 valid, 1 errors or --strict warnings, 2 bad arguments)
plandl infer <file> [--write | -o file]
plandl apply <file> <changes> [--write | -o file] [--force]   (applies a changeset, - reads it from stdin, and prints the changed plan; refuses a changed plan with errors unless --force)
plandl compile <file> [--output file.svg] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate 90|180|270] [--mirror] [--units metric|us]   (storeys side by side unless --storey; --units us labels areas in ft² and lengths in feet and inches)
plandl png <file> [-o file.png] [--width px | --scale n] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate 90|180|270] [--mirror] [--units metric|us]   (writes <file>.png, 1600px wide by default)
plandl publish <file> [--force] [--json]   (stores the plan on plandl.com and prints its editor link, https://plandl.com/edit#<id>; anyone with the link can read it; refuses a plan with errors unless --force)
plandl orient <file> [--rotate 90|180|270] [--mirror] [--write | -o file]   (the source turned: _TOP stays the wall drawn on top; a GRIDLINE keeps its NAME, written from line 0)
plandl describe <file>
plandl defaults [--json]   (the default wall thicknesses)
plandl spec [<section> | --section <section>] [--main | --addons | --all]   (the core: the syntax, every line, the essentials and the workflow, then an index of sections; a section by its id; --main the main specification, the whole language, then this whole guide; --addons the index of the add-on specification, with --all all of it; --all everything)
plandl guide [<section> | --section <section>] [--all]   (this guide's introduction and the index of its sections; a section, as plandl spec <section>; --all this whole guide)
plandl version   (the CLI version and the spec version it reads)
- --changes <changes> on any command that reads a plan applies that changeset to it first (section changes).
- --grid draws the grid lines with the distances between them, along the top and down the left, and the overall
  size of the house, outer wall to outer wall (OUTER_DIMENSIONS).
  --grid-labels numbers draws them with their indices instead, the numbers X=[..] and Y=[..] use, and a GRIDLINE's NAME. --clearances shades
  every clearance: furniture amber, doors and openings green, windows blue.
- --issues marks on the drawing where each warning of plandl check is, in red with a number, and prints the warnings with
  the same numbers (on stderr). If you can see images, run plandl png <file> --issues after a check with warnings and
  look at it before you move anything. A filled area is where things clash, or the part that is missing or too small; a
  dashed outline is the thing the warning is about. A warning about the whole plan or a whole storey, such as
  too much circulation or no entrance, has a number and no mark. On an invalid plan it marks the errors instead, when the
  plan got far enough to be drawn. check --json gives the same places as data: a warning's place has its storey, areas
  and outlines, each a ring of {x, y} points in mm from the grid's bottom-left corner; number is its number on the
  drawing, and problem groups warnings about one line or one spot, which one change fixes.`,

  defaults: `DEFAULTS
- Walls, unless DEFAULT sets them:
${wallTable}
  A default outer wall is 50mm inside its grid line and 350mm outside.
- Furniture types, standard depths (used when DEPTH is not written), and typical widths:
${furnitureTable(MAIN_FURNITURE)}
- Round and oval tables, typical sizes and the chairs each seats:
${tableShapeTable}`,

  roomTypes: `ROOM TYPES
Typed rooms get these checks; untyped rooms get only geometric checks.
${roomRules(MAIN_ROOM_TYPES)}
- A habitable room (LIVING, KITCHEN, DINING, BEDROOM, OFFICE) needs a window, or a DOOR with GLASS=TRUE, in an outer
  wall.
- Every room needs a door or opening, and the plan needs a door to OUTSIDE. A typed room should not be entered only
  through a bathroom, WC, kitchen or bedroom, and a BATHROOM or WC should not open off a KITCHEN.
- A bed belongs in a bedroom, wet fixtures (TOILET, BIDET, SHOWER, BATHTUB) in a wet room, a HEATER in a sauna,
  and nowhere else.
- Plan the way in from the front door. The LIVING room and the KITCHEN are not ${DAY_ROOM_DEPTH} or more doorways deeper than the
  nearest BEDROOM. Advice: the stair, and a BEDROOM or BATHROOM while other bedrooms have a hall, are better not
  entered only through a LIVING, DINING or KITCHEN room. A habitable, UTILITY or CIRCULATION room has a way in from
  inside the house, not only doors to the outside or a terrace.
- A door from a CIRCULATION room swings into the room it leads to, not into the hall, unless the hall is reached only
  through that room. A hall at least twice as long as it is wide does not run on past its last door, more than
  ${DEAD_END_LIMIT}mm and more than it is wide, to an end with no door, window or furniture: shorten it and give the floor to a room.
- In a home with a KITCHEN, ${FAMILY_BEDROOMS}+ BEDROOMs and furniture need somewhere to eat (a DINING room, a TABLE, or an ISLAND
  with STOOLS), and a storey with ${FEW_BATHROOMS_BEDROOMS}+ BEDROOMs has two BATHROOMs, one with 2+ at least one.
- An upstairs BATHROOM or WC has a BATHROOM, WC, KITCHEN, UTILITY or a room with a SINK, WASHER, DISHWASHER or wet
  fixture within ${WET_STACK_REACH}mm below it, for its drains.`,

  columns: `COLUMNS AND BEARING WALLS
- A column is as solid as a wall: no furniture stands on one, and none stands in a clearance or a landing, in a door,
  opening or window, or where a SLIDING or POCKET leaf runs. The warning gives the OFFSET that clears it. A ${COLUMN_SIZE}mm column stands 75mm out of a 100mm inner wall
  on each side, so a piece in the corner beside one starts at OFFSET=75mm. In an outer wall it is out of the way unless
  it is deeper than the wall.
- It stands in or on the edge of a room, a terrace or a void, never inside a stair.
- On an upper storey it stands over a column, a bearing wall or an outer wall of the storey below.
  In a double-height room, write it on both storeys, the upper one in the VOID.
- A bearing wall of an upper storey has a wall under it, or a column under each of its ends.`,

  stairs: `STAIRS
- A flight needs at least ${STAIR_MIN_WIDTH}mm clear width, so a half-turn stair at least ${STAIR_MIN_WIDTH * 2 / 1000}m wide. Treads (goings) are at least
  ${STAIR_MIN_GOING}mm and risers at most ${STAIR_MAX_RISER}mm.
- A straight flight for a 3m storey needs a run of about 3.1m; an L, U or C the same length of flights in all, plus the
  turns. Winders shorten the flights.
- Enter a stair at its foot and leave it at its head: an opening in the side of a flight counts only beside its first
  or last tread.`,

  saunas: `SAUNA RULES
- A SAUNA needs a BENCH and a HEATER and no window. Its door opens outward, out of the sauna, and a
  space next to it, through its doors, has a SHOWER. The HEATER keeps its safety
  distance free in front (${HEATER_SAFETY_DISTANCE}mm; CLEARANCE= from the heater's manual): no tier of a BENCH there.`,

  doors: `DOORS AND WINDOWS
- Leave the floor a door leaf sweeps clear: a door of WIDTH W sweeps a quarter circle of radius W - ${2 * DOOR_FRAME}mm (its leaf) on
  the side it opens to; each leaf of a pair (LEAVES=2) sweeps half that radius. Two doors may not swing into the same
  floor.
- A hinged door between two rooms does not stand open in front of another doorway: within ${LEAF_BEFORE_DOORWAY}mm of its wall and
  over more than half of it. The warning says when the other HINGE clears it. A door to the outside or
  a terrace is shut behind you, so it does not count.
- Without HINGE a door hangs from LEFT, or (BETWEEN) the end of the shared stretch it is placed at; but a door whose
  handle comes within ${DOOR_CORNER_GAP}mm of a wall on the side it opens to hangs from that side, so that open, its leaf folds
  back flat against the wall, when it swings clear of everything there. A HINGE written the other way gets a warning.
- A balcony reaching more than ${BALCONY_CANTILEVER}mm out from the house needs a room of the storey below or a COLUMN under its
  outer part; the warning writes the COLUMN lines for its outer corners.
- A SLIDING or POCKET door of WIDTH W has W of free wall on the side it slides to, or W/2 on each side with LEAVES=2,
  before the wall ends, another wall meets it, or another door, opening or window (the warning says
  which end has room or where to move the door). Nothing stands or hangs within ${SLIDING_DOOR_REACH}mm of the wall where a SLIDING leaf
  runs. Both keep the landing on each side, as any door.
- A POCKET door is cut into a wall at least ${POCKET_MIN_WALL}mm thick, never a bearing or an outer one, which would
  have to span the opening and the pocket: use TYPE=SLIDING there.
- Nothing has its pipes (${PIPED_FURNITURE.join(", ")}) or its screws (${SCREWED_FURNITURE.join(", ")}) in the wall
  a POCKET leaf slides into, on either side of it (the warning gives the OFFSET that clears it). Furniture that
  only stands there, and a MIRROR, are fine.
- A window goes in an outer wall, never in a wall between two rooms. A door or opening lies in the wall of one room,
  never across the walls of two.
- Nothing stands in front of a TALL window: its ${WINDOW_CLEARANCE}mm clearance is kept free of all furniture, not only tall
  furniture. Write CLEARANCE=0 on fixed glass that may have a sofa against it.
- A DOOR inside a WINDOW is set into it. It may not stick out past the window's end; the warning gives the
  OFFSET or WIDTH that fits it. The door keeps its landing and swing, and the window its clearance beside the door only.
- Above the first storey, a door with no floor outside opens INWARD, never OUTWARD into the guard.
- A WINDOW with OPENING, the old French window, opens nothing: write a DOOR with GLASS=TRUE (check gives the lines).
- Curtains keep their floor free of furniture: a desk or counter under a curtained window needs
  PADDING of at least ${CURTAIN_DEPTH}mm.`,

  furniture: `FURNITURE
- A WARDROBE is never less than ${WARDROBE_MIN_DEPTH}mm deep; ${FURNITURE_DEPTHS.WARDROBE}mm is usual. Run a WARDROBE near a side wall right
  to it, never less than ${WARDROBE_WALL_GAP}mm short of it.
- A QUADRANT, PENTAGON or CORNER shower stands in a room corner, and so does a QUADRANT or
  PENTAGON bath: the message gives the OFFSET that puts it there.
- An ISLAND with STOOLS is at least ${ISLAND_OVERHANG + ISLAND_MIN_BASE}mm deep; the default ${FURNITURE_DEPTHS.ISLAND}mm leaves a 600mm base.
  SEATS=n asks n x ${ISLAND_STOOL_SPACING}mm of WIDTH. Seat the side away from the kitchen run.
- A TV_STAND keeps a ${FURNITURE_CLEARANCES.TV_STAND.depth}mm viewing zone in front; seat a sofa facing it about 2-3m from the screen: on the
  opposite wall, or on the same side with PADDING so it stands free.
- HOOKS keep ${FURNITURE_CLEARANCES.HOOKS.depth}mm in front for the coats and someone taking one, and block a window like tall furniture.
- A SINK or COOKTOP set into the worktop of a CABINET or ISLAND lies wholly in it; for one half in, the warning gives
  the OFFSET and PADDING that set it in. A COOKTOP has at least ${COOKTOP_LANDING.narrow}mm of worktop on one side and ${COOKTOP_LANDING.wide}mm on the other, to put hot pans down
  and keep clear of a sink, tall units and walls, and on an ISLAND at least ${COOKTOP_BEHIND}mm behind its glass;
  the units beside it count as long as they touch. It never stands under a window on its wall:
  put the SINK there. Fixed glass, written with CLEARANCE=0, is no window to open.
- WALL_CABINET and HOOD hang over the base units, the SINK, the OVEN and the COOKTOP, whose work aisle serves them. A
  HOOD hangs over the whole width of an OVEN or COOKTOP on its wall (the message gives the OFFSET and WIDTH that
  centre it), and neither hangs in front of a window on its wall. Doors still sweep and land under them, and
  curtains still hang there.
- A MIRROR hangs over a SINK, a CABINET or a DESK and overlaps only tall furniture and other hung pieces; a TALL=TRUE
  one comes down to ${MIRROR_TALL_BOTTOM}mm, so any piece in front of it overlaps it. It never hangs in front of a window, or across
  a door or opening, on its wall; the message gives the OFFSETs that move it clear. A mirror does not go on a terrace. No room type needs or forbids one.
- The mirror of a DESK TYPE=VANITY hides a MIRROR on the wall behind it (remove the MIRROR), and
  covers the glass of a window it stands within 300mm of (the warning gives the OFFSETs that move it clear), so
  stand the desk beside a window, not under it. With PADDING the mirror stands on the desk all the same. The chair
  keeps ${FURNITURE_CLEARANCES.DESK.depth}mm, as at any DESK.
- A TOILET's activity space is ${FURNITURE_CLEARANCES.TOILET.minWidth}mm wide, centred on it, wider than the toilet: no side wall cuts it
  off, and the warning gives the OFFSET that centres it. A squat toilet (TYPE=SQUAT) keeps that width beside the
  pan too, back to its wall, so it stands at least ${(SQUAT_TOILET_CLEARANCE.minWidth! - SQUAT_TOILET.width) / 2}mm from a side wall when ${SQUAT_TOILET.width}mm wide.
- A BIDET is sat astride, so it keeps ${FURNITURE_CLEARANCES.BIDET.minWidth}mm clear, centred on it, from its wall to ${FURNITURE_CLEARANCES.BIDET.depth}mm in front: a ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm one stands at
  least ${(FURNITURE_CLEARANCES.BIDET.minWidth! - FURNITURE_DEFAULT_WIDTHS.BIDET) / 2}mm from a side wall and from the TOILET, basin or bath beside it;
  the warnings give the OFFSET. The floor in front of it and of the TOILET beside it may overlap.
  With BOXED=TRUE it is at least ${BIDET.frame.depth + BIDET.hungMin}mm deep: the ${BIDET.frame.depth}mm box and ${BIDET.hungMin}mm of bidet.
- A BENCH in tiers takes at least ${SAUNA_BENCH.upperMin}mm for the upper bench and ${SAUNA_BENCH.lowerMin}mm for each tier in front of it,
  and keeps ${FURNITURE_CLEARANCES.BENCH.depth}mm clear in front of its lowest tier: where the room is too shallow for that, the warning says
  how deep it may be, or how many tiers fit.
- BED nightstands count as part of the bed for overlaps and clearances.`,

  clearances: `CLEARANCES
- A clearance is floor that must stay free for something to be used: the work aisle in front of a counter, room to
  pull out a chair, the landing at a door. No other furniture may stand in a clearance, and a
  clearance may not run into a wall. Clearances may overlap each other: one aisle serves the
  counters on both sides of it. A clearance ends at a wall: what stands behind the wall is not in it, except straight
  through an OPENING.
- Each furniture type has a standard clearance, measured from its footprint (for TABLE and DESK, from the top):
${clearanceTable(MAIN_FURNITURE)}
- A shaped SHOWER keeps a smaller activity space in front of its entry instead of a strip along its whole front
  (width x depth; CLEARANCE=length sets the depth). ${SHOWER_SHAPE_SOURCE}.
${showerTable}
- Where two sides that meet at a corner both have a clearance, the corner between them is clear too, as deep as
  both, so the free floor runs on round the item: all round a TABLE, round the foot of a double BED. What stands that
  far from the item itself, measured straight to it, is clear.
- TABLE chairs stand on the sides CHAIRS names (by default front and back, one per ${TABLE_CHAIR_SPACING}mm of WIDTH, and each end of
  a table at least ${TABLE_END_CHAIR_DEPTH}mm deep). Sides with chairs keep ${FURNITURE_CLEARANCES.TABLE.depth}mm; sides without keep a ${FURNITURE_CLEARANCES.TABLE.walkway}mm walkway,
  or nothing where a wall is nearer than that (PADDING behind the table, the free wall beyond an end). A ROUND or
  OVAL table keeps a ring round its top instead, as deep beside each side as that side's clearance; beside a side
  with none, the ring stops level with the top, so a round table may stand against its wall.
- A rectangular TABLE's side without chairs may be pushed against another piece (within ${TABLE_PUSHED_AGAINST}mm), such as the end of
  an ISLAND. A coffee table (TABLE TYPE=COFFEE) may stand in front of a TV_STAND, and in front of a SOFA or ARMCHAIR at
  least ${COFFEE_TABLE_GAP}mm from it. A TABLE with CHAIRS=[] may too, but it is ${FURNITURE_HEIGHTS.TABLE}mm high.
- A straight SHOWER or BATHTUB needs ${STEP_OUT_WIDTH}mm of its front free, anywhere along it, not all of it: a basin may stand before
  the rest. A BENCH in a SAUNA needs ${BENCH_ACCESS_WIDTH}mm: the HEATER may stand before the rest, at its safety distance.
- An ISLAND keeps ${FURNITURE_CLEARANCES.ISLAND.depth}mm on both long sides, and ${ISLAND_SEATING_CLEARANCE}mm from the worktop's edge on the side with STOOLS.
- A single BED (WIDTH under ${DOUBLE_BED_WIDTH}mm) keeps its side clearance on one end only, the freer one, and ${BED_ACCESS_WIDTH}mm of
  its length free is enough: a desk may stand beside the rest. Push it into a corner and it is used from its open side.
- Stand a BED's head against a wall without a window: one that runs across its width there is advice to move it.
- Behind a TABLE's chairs plan the whole ${FURNITURE_CLEARANCES.TABLE.depth}mm; check warns only under ${SEATED_PASS_MIN}mm, where nobody edges past.
- What pokes into a piece's clearance no wider than ${CLEARANCE_CORNER.width}mm and at least ${CLEARANCE_CORNER.gap}mm away is walked round: no warning.
- Kitchen units (CABINET, SINK, OVEN, COOKTOP, FRIDGE, DISHWASHER, WASHER) on perpendicular walls meet in the corner of an L
  and do not block each other's clearance; nor do two WARDROBEs (an L of rails in a walk-in wardrobe). Units facing
  each other across a galley do: keep 1m between them.
- DOOR and OPENING keep a landing ${PASSAGE_CLEARANCE}mm deep on each side that has a space, as wide as the opening, or for a hinged
  DOOR as its leaf (WIDTH - ${2 * DOOR_FRAME}mm).
  On the side a hinged DOOR swings into, the landing is at least as deep as the leaf is wide, so it covers the swing.
- WINDOW keeps ${WINDOW_CLEARANCE}mm in front of it free of tall furniture (${TALL_FURNITURE.join(", ")}), to let in light and reach it.
  Low furniture such as a desk, a bed, a sofa, a TV stand or a counter may stand under a window, but not in front of a
  TALL window, which reaches the floor: its clearance is kept free of all furniture.
- ${WALL_HUNG.filter((type) => type !== "MIRROR").join(" and ")} hang on the wall and take no floor: they may hang in any piece's clearance or a window's, but not in a
  door's landing. A MIRROR, flat on the wall, blocks no clearance at all.
- CLEARANCE=length overrides the depth on every side and corner the item has one; CLEARANCE=0 turns it off.
- plandl compile --clearances shades every clearance: furniture amber, doors and openings green, windows blue.`,

  inference: `INFERENCE
- plandl infer rewrites the source with the computed facts after INFER: GRID OUTER_DIMENSIONS, OUTER_AREA, PERIMETER,
  and with storeys TOTAL_AREA; STOREY ELEVATION, AREA; ROOM INNER_DIMENSIONS, AREA, ACCESS (spaces reached through its
  doors and openings); STAIR INNER_DIMENSIONS, RISERS, RISER, GOING (tread depth), ACCESS; VOID INNER_DIMENSIONS, AREA; DOOR and
  OPENING CONNECTS, SWINGS_INTO, and for BETWEEN also WALL, OFFSET, HINGE, OPENING, SLIDE (those the door has); furniture DEPTH.
- A TERRACE's AREA is its ground's: past its grid lines on its open edges, up to the house wall. Terraces, voids and
  stairwells are not in the net area, a STOREY's AREA or TOTAL_AREA.
- OUTER_DIMENSIONS is the size of the house: the rectangle round its outer walls' outer faces, on all storeys, without
  its terraces and porches. OUTER_AREA and PERIMETER are that rectangle's. A plan with no outer walls (a terrace alone)
  is measured over its whole grid.
- check compares INFER values you write with the computed ones and warns where they differ. Writing your expectation,
  such as INFER AREA=12sqm on a bedroom, is a cheap way to catch a wrong mental picture of the plan.`,

  checks: `WHAT CHECK VERIFIES
plandl check reports three kinds of diagnostic. Each names its line and says what to change, with numbers, and often
gives the line to write instead.
- Errors reject the plan: it cannot be read or built as written, such as bad syntax, an unknown name or wall, spaces
  that overlap, or a piece, door or window that does not fit its wall or room. Fix them first.
- Warnings leave the plan valid but mark what an architect would redline: a rule of this guide not met.
- Advice, listed after the warnings, also leaves it valid: a matter of judgement, such as a small double bedroom.
check --strict exits with an error when there are warnings; advice never fails it. check also prints which checks ran,
in part or not, and why, then a room table with type, inner size, area, access and windows, and the circulation share;
with storeys, also each space's storey and each storey's net area. check --units us gives its sizes in feet and inches
and its areas in ft²; diagnostics stay in the source's metric units.
Every error, warning and advice is listed with what it means in the section checks (plandl spec checks, or
plandl.org/spec/checks.txt).`,

  sources: `SOURCES
- Bedrooms: ${BEDROOM_SOURCE}.
- Kitchen wall units and hoods: ${WALL_UNITS_SOURCE}.
- Mirrors: ${MIRROR_SOURCE}.
- Vanity desks: ${VANITY_SOURCE}.
- Squat toilets: ${SQUAT_TOILET_SOURCE}.
- Bidets: ${BIDET_SOURCE}.
- Saunas: ${SAUNA_SOURCE}.
- Sliding and pocket doors: ${SLIDING_DOOR_SOURCE}.
- What a pocket door's wall holds: ${POCKET_WALL_SOURCE}.
- Kitchen islands: ${ISLAND_SOURCE}.
- Cooktops: ${COOKTOP_SOURCE}.
- Corner baths: ${BATH_SOURCE}.
- Columns: ${COLUMN_SOURCE}.`
};

export const PLANDL_GUIDE = `PlanDL ${SPEC_VERSION} guide\n\n${GUIDE_INTRO}\n\n${Object.values(GUIDE).join("\n\n")}\n`;

const CHECKS_INTRO = `This is everything plandl check reports on a plan written with the main specification (plandl spec --main): the
errors, then every warning and advice by its code, with what it means. Each add-on lists the warnings it adds, or adds
to, in its own chapter (plandl spec --addons).`;

const CHECKS = {
  errors: `ERRORS
Errors reject the plan: syntax, a VERSION this compiler does not read, unknown names and walls, the grid, overlapping spaces, rooms with no interior,
furniture and openings that do not fit their wall or room, and BETWEEN spaces that share no wall or too little wall.
With storeys also: lines before the first STOREY, DEFAULT or BEARING inside a storey, names reused across storeys,
lines naming a room on another storey, a STAIR on the top storey, a VOID on the first storey, and rooms in the cells
of a stair arriving from below. STAIR and VOID need STOREY lines.`,

  warnings: `WARNINGS AND ADVICE
Warnings leave the plan valid but mark what an architect would redline; advice, marked so, is a matter of judgement,
which check --strict never fails on:
${warningList("main")}
Reachability and the circulation share cover the whole building, following stairs between storeys; the other checks
run storey by storey.`
};

/** Every error and every warning and advice code but the add-ons' own: the section checks, after the guide's block. */
export const PLANDL_CHECKS = `PlanDL ${SPEC_VERSION} checks\n\n${CHECKS_INTRO}\n\n${Object.values(CHECKS).join("\n\n")}\n`;

/** The main specification: the language, then the guide. A benchmark gives a model this and nothing else. */
export const PLANDL_MAIN = `${PLANDL_SPEC}\n${PLANDL_GUIDE}`;

/** An add-on's chapter: its lines and rules, then what the compiler's tables say of its types and its warnings. */
function chapter(id: AddonId): string {
  const { heading, lines, text, furniture, roomTypes, sources } = ADDONS[id];
  const warnings = warningList(id);
  return [
    `ADD-ON: ${heading}`,
    ...lines,
    text,
    ...(roomTypes ? [`- The room type's rules:\n${roomRules(roomTypes)}`] : []),
    ...(furniture ? [`- Standard depths (used when DEPTH is not written) and typical widths:\n${furnitureTable(furniture)}`, `- Standard clearances:\n${clearanceTable(furniture)}`] : []),
    ...(warnings ? [`- Warnings it adds, or adds to:\n${warnings}`] : []),
    ...(sources ? [`- Sources:\n${sources.map((source) => `  ${source}.`).join("\n")}`] : [])
  ].join("\n");
}

const ADDONS_INTRO = `These are PlanDL's add-ons: what the language has beyond its main specification (plandl spec --main, or
plandl.org/spec.txt and plandl.org/guide.txt), which an ordinary home does without. Each chapter is complete on top of
the main specification: its lines, what they mean, its sizes, clearances and warnings. Every compiler reads them, and a
plan needs nothing to turn them on.`;

/** The add-on specification, published as addons.txt. */
export const PLANDL_ADDONS = `PlanDL ${SPEC_VERSION} add-ons\n\n${ADDONS_INTRO}\n\n${(Object.keys(ADDONS) as AddonId[]).map(chapter).join("\n\n")}\n`;

// The specification in sections, for agents that read it a part at a time: `plandl spec` prints the core, which ends
// with an index of the sections, and `plandl spec <section>` prints one (plandl.com's MCP server serves the same).
// The sections divide the language, the guide, the checks and the add-ons between them, each block (a heading and its
// text) in exactly one section and unchanged, so the core and the sections lose nothing of spec.txt, guide.txt,
// PLANDL_CHECKS and addons.txt. A
// topic's language and its guide rules share one section: the stair rules and the stair checks come together. Ids are
// stable: agents, skills and plandl.com name them, so add a section rather than rename one.

/** Which part of the specification a block of a section comes from. */
export type SpecPart = "language" | "guide" | "checks" | "addon";

/** One section of the specification. */
export interface SpecSection {
  /** Stable id, as in plandl spec <id>. */
  readonly id: string;
  readonly title: string;
  /** What it covers, in one line. */
  readonly summary: string;
  /** The parts its blocks come from: the language's first, then the guide's, the list of checks, then the add-ons'. */
  readonly parts: readonly SpecPart[];
  /** The section as printed: a title line, then its blocks of the language, the guide, the checks and the add-ons, verbatim. */
  readonly text: string;
  /** The size of text in UTF-8 bytes. */
  readonly bytes: number;
}

const utf8 = new TextEncoder();

function section(id: string, title: string, summary: string, language: readonly string[], guide: readonly string[] = [], addons: readonly AddonId[] = [], checks: readonly string[] = []): SpecSection {
  const parts: SpecPart[] = [
    ...(language.length > 0 ? ["language" as const] : []), ...(guide.length > 0 ? ["guide" as const] : []),
    ...(checks.length > 0 ? ["checks" as const] : []), ...(addons.length > 0 ? ["addon" as const] : [])
  ];
  const main = language.length > 0 && guide.length > 0 ? "from the language, then the guide's rules and checks" : language.length > 0 ? "from the language" : guide.length > 0 ? "from the guide" : "";
  const listed = checks.length === 0 ? main : `${main}, then every error, warning and advice`;
  const from = addons.length === 0 ? listed : listed ? `${listed}, then add-ons` : "an add-on to the main specification";
  const text = `PlanDL ${SPEC_VERSION}, section ${id}: ${title} (${from})\n\n${[...language, ...guide, ...checks, ...addons.map(chapter)].join("\n\n")}\n`;
  return { id, title, summary, parts, text, bytes: utf8.encode(text).length };
}

/** The sections, in the order the core's index lists them: the basics of a plan first. */
export const SPEC_SECTIONS: readonly SpecSection[] = [
  section("syntax", "Syntax and every line", "VERSION, the lexical rules, every line and its parameters (in the core)",
    [LANGUAGE.version, LANGUAGE.lexical, LANGUAGE.definitions]),
  section("grid", "Grid, rooms and names", "GRID lines and indices, named lines (GRIDLINE), rooms and terraces as cells, NAME and LABEL",
    [LANGUAGE.gridRooms, LANGUAGE.names]),
  section("walls", "Walls and wall coordinates", "wall thicknesses, DEFAULT, BEARING, COLUMN, a terrace's ground, Name_SIDE and OFFSET",
    [LANGUAGE.walls, LANGUAGE.wallCoordinates], [GUIDE.columns]),
  section("doors-windows", "Doors, openings and windows", "hinged, double, sliding and pocket doors, openings, glass doors, windows, curtains; checks",
    [LANGUAGE.doors], [GUIDE.doors]),
  section("furniture", "Furniture", "each furniture type's parameters: beds, sofas, tables, islands, showers, kitchen units; checks",
    [LANGUAGE.furniture], [GUIDE.furniture]),
  section("room-types", "Room types", "TYPE and each type's rules: windows, fixtures, least sizes, access",
    [LANGUAGE.roomTypes], [GUIDE.roomTypes]),
  section("defaults", "Defaults and standard sizes", "default walls; each furniture type's standard depth and typical widths",
    [], [GUIDE.defaults]),
  section("clearances", "Clearances", "the floor each piece, door and window keeps free, and how it is counted",
    [], [GUIDE.clearances]),
  section("merge", "Compound spaces (MERGE)", "L-shaped and other compound rooms built from rectangles",
    [LANGUAGE.merge]),
  section("diagonal-walls", "Diagonal walls (HALF)", "rooms cut on the diagonal, and what goes on a diagonal wall",
    [LANGUAGE.half]),
  section("storeys-stairs", "Storeys and stairs", "STOREY, STAIR shapes and turns, connecting a stair, upper floors, voids; stair checks; as an add-on, basements and window wells",
    [LANGUAGE.storeys], [GUIDE.stairs], ["basements"]),
  section("roofs", "Roofs and covered terraces", "ROOF types, pitch, overhang and gables; ROOF OVER a terrace, on posts",
    [], [], ["roofs", "coveredTerraces"]),
  section("carports-garages-saunas-pools", "Garages and saunas", "saunas; as an add-on, garages, garage doors and cars; their checks (carports, pools: sites)",
    [LANGUAGE.saunas], [GUIDE.saunas], ["cars"]),
  section("fireplaces-chimneys", "Fireplaces, chimneys and vent channels", "FIREPLACE against a wall, in a corner or a free-standing stove; CHIMNEY and VENT rising through the storeys and out of the roof; their checks",
    [], [], ["fireplaces"]),
  section("gardens", "Plot specs: land, fence, paths, garden", "the land, a file apart: PLOT, FENCE, BEYOND, GATE, PATH, plants; checks",
    [], [], ["plots"]),
  section("sites", "Sockets: buildings, carports, pools", "SOCKET a building plugs into by HASH, FROM another; CARPORT, POOL; checks",
    [], [], ["sockets"]),
  section("options", "Options", "OPTION and GROUP: alternatives a reader picks, in a plan or plot",
    [], [], ["options"]),
  section("workflow", "Workflow", "the steps from a brief to a checked plan (in the core)",
    [], [GUIDE.workflow]),
  section("changes", "Changing a plan", "editing a plan with DELETE, REPLACE and APPEND lines",
    [], [GUIDE.changes]),
  section("commands", "Commands", "every plandl command and option",
    [], [GUIDE.commands]),
  section("inference", "Inference", "what plandl infer writes after INFER, and how areas are counted",
    [], [GUIDE.inference]),
  section("checks", "What check verifies", "every error, warning and advice check gives, by its code, but the add-ons' own warnings",
    [], [GUIDE.checks], [], [CHECKS.errors, CHECKS.warnings]),
  section("sources", "Sources", "the standards and references behind the sizes and rules",
    [], [GUIDE.sources])
];

/** The section with this id, or undefined. */
export function specSection(id: string): SpecSection | undefined {
  return SPEC_SECTIONS.find((entry) => entry.id === id);
}

const addonTag = ({ parts }: SpecSection): string => !parts.includes("addon") ? "" : parts.length === 1 ? "add-on, " : "part add-on, ";

/** One index line per section: id, whether it is an add-on, size and what it covers. */
function sectionIndex(sections: readonly SpecSection[]): string {
  return sections.map((entry) => `- ${entry.id} (${addonTag(entry)}${(entry.bytes / 1000).toFixed(1)} KB): ${entry.summary}`).join("\n");
}

const wall = (name: string) => DEFAULT_DEFINITIONS.find((entry) => entry.name === name)!.value;
const depthList = MAIN_FURNITURE.map((type) => `${type} ${FURNITURE_DEPTHS[type]}`).join(", ");
const clearanceList = MAIN_FURNITURE.map((type) => `${type} ${FURNITURE_CLEARANCES[type].depth}`).join(", ");

/** A small plan that passes plandl check --strict; the tests hold it to that. */
export const CORE_EXAMPLE = `VERSION ${SPEC_VERSION}
GRID LINES_X=[4.1m,5.4m,7.2m] LINES_Y=[3m,6m]
ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]
ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]
ROOM NAME=Bath TYPE=BATHROOM X=[2,3] Y=[0,1]
ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]
ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[1,2]
DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm AT=END
DOOR BETWEEN=[Hall,Bath] WIDTH=800mm
OPENING BETWEEN=[Hall,Living] WIDTH=1m AT=CENTER
OPENING BETWEEN=[Living,Kitchen] WIDTH=1.2m AT=START
WINDOW WALL=Bedroom_BOTTOM OFFSET=2.3m WIDTH=1m
WINDOW WALL=Living_TOP OFFSET=1.5m WIDTH=2m
WINDOW WALL=Kitchen_RIGHT OFFSET=1m WIDTH=1m
BED WALL=Bedroom_LEFT OFFSET=650mm WIDTH=1.6m NIGHTSTANDS=BOTH
WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m
SOFA WALL=Living_LEFT OFFSET=200mm PADDING=100mm WIDTH=2.2m
TV_STAND WALL=Living_RIGHT OFFSET=1.4m WIDTH=1.4m
SINK WALL=Kitchen_TOP OFFSET=0mm WIDTH=800mm
OVEN WALL=Kitchen_TOP OFFSET=800mm WIDTH=600mm
FRIDGE WALL=Kitchen_RIGHT OFFSET=0mm WIDTH=600mm
SHOWER WALL=Bath_TOP OFFSET=0mm WIDTH=900mm
SINK WALL=Bath_RIGHT OFFSET=1.2m WIDTH=600mm
TOILET WALL=Bath_RIGHT OFFSET=300mm WIDTH=500mm
`;

/**
 * The core, printed by `plandl spec`: enough to write a simple valid plan (the syntax, every line, the essentials of
 * grid, walls, doors, windows, furniture and room types, an example and the workflow), then the index of sections.
 */
export const PLANDL_CORE = `PlanDL ${SPEC_VERSION} core

PlanDL is a line-oriented language for floor plans on a rectangular grid. Read this core first. It ends with an
index of sections that give the details. Those marked add-on are for what a brief may ask beyond the home itself.
The main specification is plandl spec --main, or plandl.org/spec.txt (the language) and plandl.org/guide.txt (the
guide); the add-ons are plandl.org/addons.txt.

SYNTAX
- The first line of a plan is VERSION ${SPEC_VERSION}, then GRID. One definition per line: an uppercase command, then
  space-separated KEY=value parameters. Lines starting with # and blank lines are ignored.
- Values are bare words (a letter or _, then letters, digits, _ and -: Bed-2), "double-quoted text", numbers and
  arrays [a,b]. Lengths take mm, cm or m (unitless is mm), areas sqm; grid indices are plain integers.
- INFER marks the properties after it as computed facts, which check compares with its own and plandl infer writes.
  Leave them out of a new plan.

${LANGUAGE.definitions}
Room types: ${MAIN_ROOM_TYPES.join(", ")}.
Furniture types: ${MAIN_FURNITURE.join(", ")}.

GRID AND ROOMS
- GRID LINES_X=[4m,7m] LINES_Y=[3m,6m] puts grid lines at 0 and at each listed length (absolute, or +3m from the
  line before). X and Y are grid-line indices: index 0 is the line at 0, so X=[0,1] runs from 0 to 4m.
- GRIDLINE NAME=Core X=-1.2m FROM=2 adds a line 1.2m before X line 2 and renumbers nothing: write Core for an index.
- X runs to the right and Y up the drawing: a room's TOP side is at its high Y, its RIGHT side at its high X.
- ROOM X=[i,j] Y=[k,l] is a rectangle of cells. Walls lie only on grid lines, so add a line wherever a wall starts or
  stops. A room may span several cells, across lines other rooms use. Spaces may not overlap, every cell inside the
  building belongs to a room, and every grid line should be the edge of some space.
- NAME is a bare word (MainBedroom, Bed-2), unique and case-sensitive; LABEL="Main bedroom" is drawn instead.
- An L-shaped room is rectangles joined with MERGE (section merge). A TERRACE is open ground outside the walls.

WALLS AND OFFSETS
- Inner walls are ${wall("INNER_THICKNESS")}mm, centred on their grid line. Outer walls are ${wall("OUTER_THICKNESS")}mm: ${wall("INNER_THICKNESS") / 2}mm inside the grid line, the
  rest outside. So a room is ${wall("INNER_THICKNESS")}mm smaller inside than its grid span each way: X=[0,1] on lines 0 and 4m is 3.9m
  inside. plandl check prints each room's inner size.
- Room_SIDE (Kitchen_TOP, Kitchen_BOTTOM, Kitchen_LEFT, Kitchen_RIGHT) names one wall of a room. OFFSET runs along
  its inner face from the end with the lower X or Y: OFFSET=0 is the inside corner. Pieces on two walls that meet
  share the corner: OFFSET=0 on Kitchen_TOP and OFFSET=0 on Kitchen_LEFT overlap unless one starts past the other's
  depth.

DOORS, OPENINGS AND WINDOWS
- DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm goes in the wall the two spaces share and swings into the second, so list
  the hall first. AT=START (the default, 100mm from the low end of the shared wall), CENTER or END places it.
- OUTSIDE is the exterior: DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m is an entrance. SIDE picks the second
  space's wall when the two share more than one (always with OUTSIDE).
- OPENING BETWEEN=[Living,Kitchen] WIDTH=1.2m is a doorway with no door. Every room needs a door or opening, and the
  plan needs a door from OUTSIDE.
- A door's WIDTH is the opening in the wall: its leaf is WIDTH - ${2 * DOOR_FRAME}mm and sweeps a quarter circle that wide, which
  furniture must keep out of. Entrances are 900-1000mm, room doors 800-900mm. LEAVES=2 is a double door;
  TYPE=SLIDING slides along the wall beside it, POCKET into it.
- WINDOW WALL=Living_TOP OFFSET=1.5m WIDTH=2m goes in an outer wall (to OUTSIDE or a terrace), never between rooms.
  It is fixed glass: what opens is a DOOR. GLASS=TRUE makes a door glass, which serves as a window in an outer wall. A
  door placed inside a window is set into it. TALL=TRUE takes a window down to the floor, CEILING to the ceiling too.

FURNITURE
- <TYPE> WALL=Room_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length]: WIDTH runs along the wall from
  OFFSET, DEPTH out into the room, PADDING is a gap from the wall. A piece must fit on its wall and inside its room.
- Standard depths in mm, used without DEPTH: ${depthList}.
- Each piece keeps a clearance, floor in front of it that nothing else stands on and no wall cuts;
  clearances may overlap. Depths in mm: ${clearanceList}.
  Doors and openings keep a landing ${PASSAGE_CLEARANCE}mm deep on each side. A window keeps ${WINDOW_CLEARANCE}mm in front free of tall
  furniture (${TALL_FURNITURE.join(", ")}); low furniture may stand under it.
  A BED keeps its clearance at the foot and on both sides (a single bed on one side); a table all round.
- BED NIGHTSTANDS=BOTH adds a ${NIGHTSTAND_WIDTH}mm nightstand each side of the headboard, beyond WIDTH. A TABLE seats chairs front and back.
- DESK TYPE=VANITY is a make-up desk (a dressing table) with its own mirror; a bathroom vanity is a SINK.

ROOM TYPES
TYPE is optional. plandl check holds a typed room to its type's rules; an untyped room gets only geometric checks.
${roomRules(MAIN_ROOM_TYPES)}
A type with no window rule (BATHROOM, WC) needs no window. A typed room should not be entered only
through a bathroom, WC, kitchen or bedroom, nor a BATHROOM or WC off a KITCHEN. A TOILET, BIDET, SHOWER or
BATHTUB goes in a BATHROOM or WC, a BED in a BEDROOM.

EXAMPLE (passes plandl check --strict)
${CORE_EXAMPLE}
${GUIDE.workflow}

COMMANDS (npx -y plandl <command>; all of them: plandl spec commands)
plandl check <file> [--strict]   errors and warnings, each with its line and fix, and a room table
plandl infer <file> --write   writes the computed sizes, areas and access after INFER
plandl png <file>   draws the plan to <file>.png (plandl compile <file> writes SVG)
plandl spec [<section>] [--main | --all]   this core, one section, the main specification, or everything

SECTIONS
Load a section with plandl spec <section>, from plandl.org/spec/<section>.txt, or on the plandl.com MCP server with
get_plandl_spec and its section. A topic's section holds the language's lines, then the guide's rules and checks for
it, then add-ons.
${sectionIndex(SPEC_SECTIONS)}
`;

/** What `plandl guide` prints: the guide's introduction and the index of the sections that hold guide text. */
export const PLANDL_GUIDE_INDEX = `PlanDL ${SPEC_VERSION} guide

${GUIDE_INTRO}

The guide is in sections, each printed by plandl guide <section> (or plandl spec <section>); plandl guide --all prints
all of it, as plandl.org/guide.txt does. Start with plandl spec, the core, which has the workflow.

SECTIONS
${sectionIndex(SPEC_SECTIONS.filter((entry) => entry.parts.includes("guide")))}
`;

/** What `plandl spec --addons` prints: the add-ons' introduction and the index of the sections that hold them. */
export const PLANDL_ADDONS_INDEX = `PlanDL ${SPEC_VERSION} add-ons

${ADDONS_INTRO}

Each is a section, printed by plandl spec <section>; plandl spec --addons --all prints all of them, as
plandl.org/addons.txt does.

SECTIONS
${sectionIndex(SPEC_SECTIONS.filter((entry) => entry.parts.includes("addon")))}
`;
