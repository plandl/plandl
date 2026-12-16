import { CIRCULATION_LIMIT, HABITABLE_TYPES, MINIMUM_SIZES, REQUIRED_FIXTURES, WARNING_CODES } from "./analyze.js";
import {
  CAR_DOOR_SPAN,
  CARPORT_MIN_ENTRY,
  CARPORT_MIN_SIZE,
  CARPORT_POST,
  CARPORT_POST_SPACING,
  CARPORT_SOURCE,
  CURTAIN_DEPTH,
  CURTAIN_STACK,
  DEFAULT_DEFINITIONS,
  DEFAULT_STOREY_HEIGHT,
  ROOF_OVERHANG,
  ROOF_OVERHANG_MAX,
  ROOF_PITCH,
  ROOF_PITCH_MAX,
  ROOF_PITCH_MIN,
  ROOF_SHED_PITCH,
  TERRACE_POST_SPACING,
  TERRACE_ROOF_SOURCE,
  DOOR_FRAME,
  DOOR_LEAF_THICKNESS,
  DOUBLE_BED_WIDTH,
  BIDET,
  BIDET_SOURCE,
  FURNITURE_CLEARANCES,
  FURNITURE_DEFAULT_WIDTHS,
  FURNITURE_DEPTHS,
  FURNITURE_TYPICAL_WIDTHS,
  GARAGE_DOOR_MIN_WIDTH,
  GARAGE_MIN_SIZE,
  GARAGE_SOURCE,
  GARDEN_FURNITURE,
  GARDEN_SOURCE,
  BARBECUE_CLEARANCE,
  DRIVEWAY_GATE_MIN_WIDTH,
  FENCE_POST_SPACING,
  PLOT_SOURCE,
  WALKWAY_MIN_WIDTH,
  ROUND_PLANTS,
  TREE_TRUNK,
  HEATER_SAFETY_DISTANCE,
  NIGHTSTAND_DEPTH,
  NIGHTSTAND_WIDTH,
  PASSAGE_CLEARANCE,
  POOL_DECK,
  POOL_SOURCE,
  SAUNA_BENCH,
  SAUNA_SOURCE,
  defaultDepth,
  POCKET_MIN_WALL,
  POCKET_WALL_SOURCE,
  SLIDING_DOOR_REACH,
  LEAF_BEFORE_DOORWAY,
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
  SQUAT_TOILET_SOURCE,
  WARDROBE_WALL_GAP,
  WINDOW_CLEARANCE
} from "./defaults.js";
import { BIDET_BOTTOM, SAUNA_TIER_RISE, SAUNA_UPPER_BENCH, HOOD_BOTTOM, HOOKS_LINE, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, WALL_CABINET_BOTTOM, FURNITURE_HEIGHTS, TREE_FORMS } from "./heights.js";
import { STAIR_L_WIDTH } from "./stairs.js";
import { shapedTableSeats } from "./table.js";
import { BIDET_TYPES, BUSH_TYPES, DOOR_TYPES, FURNITURE_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TOILET_TYPES, TREE_TYPES } from "./types.js";
import { BATH_SOURCE } from "./bath.js";
import { COLUMN_SIZE, COLUMN_SOURCE } from "./column.js";
import { COOKTOP_BEHIND, COOKTOP_LANDING, COOKTOP_SOURCE } from "./worktop.js";
import { ISLAND_MIN_BASE, ISLAND_OVERHANG, ISLAND_SEATING_CLEARANCE, ISLAND_SOURCE, ISLAND_STOOL_SPACING, STOOL_REACH, STOOL_SEAT_HEIGHT } from "./island.js";
import { SPEC_VERSION, SUPPORTED_VERSIONS } from "./version.js";

// PlanDL's specification comes in two parts, each complete on its own:
// - PLANDL_SPEC, published as spec.txt, is the language: every line a plan can hold and what it means. It names no
//   warning code: what check expects of a plan is the guide's.
// - PLANDL_GUIDE, printed by `plandl guide --all` and published as guide.txt, is the rest: the workflow, the commands,
//   the defaults and standard sizes, each room type's rules, the clearances, inference and every check.
// `plandl spec --all` prints both. Each is written as blocks, one per heading, which the sections at the end of this
// file share out; `plandl spec` prints PLANDL_CORE, a short core that ends with an index of those sections.
// The tables in the guide are generated from the same constants the checker uses, so they cannot drift.

/** Where the guide is, for the language to point to. */
const GUIDE_REF = "the guide (plandl guide, or plandl.org/guide.txt)";

/** The furniture tables' first column is as wide as the longest type's name. */
const TYPE_COLUMN = Math.max(...FURNITURE_TYPES.map((type) => type.length));

const furnitureTable = FURNITURE_TYPES
  .map((type) => `  ${type.padEnd(TYPE_COLUMN)} depth ${ROUND_PLANTS.includes(type) ? "= WIDTH" : `${String(FURNITURE_DEPTHS[type]).padStart(4)}mm`}  width ${FURNITURE_TYPICAL_WIDTHS[type]}`)
  .join("\n");

const clearanceTable = FURNITURE_TYPES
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

const roomRules = ROOM_TYPES.map((type) => {
  const rules: string[] = [];
  if (HABITABLE_TYPES.includes(type)) rules.push("needs a window in an outer wall");
  const fixtures = REQUIRED_FIXTURES[type];
  if (fixtures) rules.push(`needs ${fixtures.map((options) => options.length > 1 ? `(${options.join(" or ")})` : options[0]).join(" and ")}`);
  const minimum = MINIMUM_SIZES[type];
  if (minimum) {
    const parts = [minimum.area > 0 ? `${minimum.area / 1e6}sqm` : "", `${minimum.width / 1000}m wide`, minimum.length ? `${minimum.length / 1000}m long` : ""].filter(Boolean);
    rules.push(`at least ${parts.join(" and ")}`);
  }
  if (type === "SAUNA") rules.push("no window; its doors open outward; a SHOWER in a space next to it");
  if (type === "GARAGE") rules.push(`a garage door (DOOR TYPE=SECTIONAL|ROLLER|TILT) to the outside, at least ${GARAGE_DOOR_MIN_WIDTH}mm wide`);
  if (type === "CIRCULATION") rules.push(`counts toward the circulation share (warning above ${Math.round(CIRCULATION_LIMIT * 100)}%)`);
  return `  ${type.padEnd(12)} ${rules.length > 0 ? rules.join("; ") : "no extra rules"}`;
}).join("\n");

const warningList = Object.entries(WARNING_CODES).map(([code, description]) => `  ${code.padEnd(23)} ${description}`).join("\n");

const LANGUAGE_INTRO = `PlanDL is a line-oriented language for floor plans on a rectangular grid. This specification is the language: every
line a plan can hold and what it means. ${GUIDE_REF.charAt(0).toUpperCase()}${GUIDE_REF.slice(1)} goes with it:
the workflow, the commands, the standard sizes, each room type's rules, the clearances and every warning plandl check
gives. Read both before writing a plan.`;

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
- Areas accept sqm. Grid indices are unitless integers.
- A leading + or - is only allowed in GRID LINES_X and LINES_Y.
- INFER marks every property after it on the line as a compiler-derived fact, not part of the design: check compares
  each with the value it computes and warns when they differ, and plandl infer writes them. A line that starts with
  INFER (INFER DOOR ...) is a complete compiler-generated opening and adds no new door.`,

  definitions: `DEFINITIONS
VERSION ${SPEC_VERSION}
GRID LINES_X=[line,...] LINES_Y=[line,...] [INFER OUTER_DIMENSIONS=[length,length] OUTER_AREA=area PERIMETER=length TOTAL_AREA=area]
ROOM NAME=name [LABEL="text"] [TYPE=type] X=[start_index,end_index] Y=[start_index,end_index] [MERGE=[name,...]] [HALF=BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT] [OVERHANG=TRUE] [INFER INNER_DIMENSIONS=[length,length] AREA=area ACCESS=[name,...]]
TERRACE NAME=name [LABEL="text"] [TYPE=CARPORT] X=[start_index,end_index] Y=[start_index,end_index] [MERGE=[name,...]] [INFER ...]
STOREY NAME=name [LABEL="text"] [HEIGHT=length] [INFER ELEVATION=length AREA=area]
ROOF [TYPE=HIP|GABLE|SHED|FLAT] [PITCH=degrees] [OVERHANG=length] [DOWN=TOP|BOTTOM|LEFT|RIGHT] [GABLES=[RoomName_SIDE,...]]
ROOF OVER=TerraceName [TYPE=SHED|FLAT|HIP|GABLE] [PITCH=degrees] [OVERHANG=length] [DOWN=TOP|BOTTOM|LEFT|RIGHT]
STAIR NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] UP=TOP|BOTTOM|LEFT|RIGHT [SHAPE=STRAIGHT|L|U|C] [TURN=LEFT|RIGHT] [WINDERS=TRUE] [WIDTH=length] [INFER INNER_DIMENSIONS=[length,length] RISERS=n RISER=length GOING=length ACCESS=[name,...]]
VOID NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] [INFER INNER_DIMENSIONS=[length,length] AREA=area]
PLAN NAME=name [LABEL="text"] HASH=plan_id X=grid_index Y=grid_index [ROTATE=0|90|180|270] [MIRROR=TRUE] [INFER OUTER_DIMENSIONS=[length,length] AREA=area]
PLOT NAME=name [LABEL="text"] X=[start_index,end_index] Y=[start_index,end_index] [FENCE=SOLID|OPEN] [FENCE_TOP|FENCE_BOTTOM|FENCE_LEFT|FENCE_RIGHT=SOLID|OPEN]
GATE WALL=PlotName_SIDE OFFSET=length WIDTH=length
WALKWAY [NAME=name] X=[start_index,end_index] Y=[start_index,end_index]
DEFAULT [INNER_THICKNESS=length] [BEARING_THICKNESS=length] [OUTER_THICKNESS=length]
BEARING [X=[grid_index,...]] [Y=[grid_index,...]]
COLUMN X=grid_index Y=grid_index [WIDTH=length] [DEPTH=length] [SHAPE=ROUND]   (X or Y in BEARING)
<FURNITURE> WALL=RoomName_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length] [CLEARANCE=length]
BED ... [NIGHTSTANDS=START|END|BOTH]
TABLE ... [SHAPE=RECTANGLE|ROUND|OVAL] [CHAIRS=[FRONT|BACK|START|END,...]]
SOFA ... [CORNER=START|END | CHAISE=START|END] [RETURN=length]
SHOWER|BATHTUB ... [QUADRANT=START|END | PENTAGON=START|END]
SHOWER ... [CORNER=START|END | WALK_IN=START|END]
POOL ... [STEPS=START|END]
ISLAND ... [STOOLS=FRONT|BACK] [SEATS=n]
MIRROR ... [TALL=TRUE]
TOILET ... [TYPE=${TOILET_TYPES.join("|")}]
BIDET ... [TYPE=${BIDET_TYPES.join("|")}]
BENCH ... [TIERS=1|2|3]
TREE|BUSH WALL=PlotName_SIDE OFFSET=length [PADDING=length] WIDTH=length   (round: no DEPTH)
TREE ... [TYPE=${TREE_TYPES.join("|")}]
BUSH ... [TYPE=${BUSH_TYPES.join("|")}]
WINDOW WALL=RoomName_SIDE OFFSET=length WIDTH=length [TALL=TRUE|CEILING] [CURTAINS=TRUE] [CLEARANCE=length]
DOOR BETWEEN=[from,into] WIDTH=length [SIDE=TOP|BOTTOM|LEFT|RIGHT|DIAGONAL] [AT=START|CENTER|END]
DOOR WALL=RoomName_SIDE OFFSET=length WIDTH=length
DOOR ... [TYPE=${DOOR_TYPES.join("|")}] [LEAVES=1|2] [HINGE=LEFT|RIGHT] [SLIDE=START|END] [OPENING=INWARD|OUTWARD] [GLASS=TRUE] [CLEARANCE=length]
OPENING BETWEEN=[a,b] WIDTH=length [SIDE=TOP|BOTTOM|LEFT|RIGHT|DIAGONAL] [AT=START|CENTER|END] [CLEARANCE=length]
OPENING WALL=RoomName_SIDE OFFSET=length WIDTH=length [CLEARANCE=length]`,

  gridRooms: `GRID AND ROOMS
- GRID is the first and only grid definition (after VERSION). There is always a grid line at 0; LINES_X and LINES_Y list the lines after it.
- Each line is absolute (3m), +X from the previous line (+3m), or -X back from the next line (-3m).
- These are equivalent: [3m,6m,9m,12m], [+3m,+3m,+3m,+3m], [3m,+3m,-3m,12m]. Each gives lines at 0, 3, 6, 9 and 12m.
- A -X line needs a next line that is absolute or another -X line. Lines must strictly increase, so 0 is never listed.
- Every line should be the edge of some ROOM, TERRACE, STAIR, VOID, PLOT or WALKWAY; check warns about one that is not.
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
- Rooms merge only rooms and terraces only terraces; a carport merges only carports. A space has at most one parent; no cycles.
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
- HALF is for rooms only: not for terraces, carports, stairs or voids.`,

  storeys: `STOREYS AND STAIRS
- Without STOREY lines a plan is one storey. For several floors, start each floor with STOREY NAME=Ground HEIGHT=3m,
  lowest first. Every ROOM, TERRACE, STAIR, VOID, COLUMN, DOOR, OPENING, WINDOW, ROOF and furniture line after it belongs to that
  storey, up to the next STOREY. GRID, DEFAULT and BEARING come before the first STOREY and apply to every storey.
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
  storey below OVERHANG=TRUE. A TERRACE on an upper storey is a balcony: it needs nothing below and is not an entrance.
- VOID is an opening in the floor above a room of the storey below (a double-height space). It has no floor area.
- Entrances (doors to OUTSIDE or to a terrace) are usually on the first storey. Every other storey is reached by stairs.`,

  roofs: `ROOFS
- Every part of a storey with nothing above it has a roof: its rooms, stairs and voids, less what the storey above
  stands on. Its edges are eaves where open air is outside; where a room or terrace of the storey above is, the roof
  stops at it and leans against that storey's wall, made flatter if need be to stay below the sills of its windows.
- ROOF describes that roof. Write it under its STOREY (anywhere in a plan without STOREY), at most one per storey
  (DUPLICATE_ROOF). A storey without one has a hip roof at ${ROOF_PITCH} degrees with eaves ${ROOF_OVERHANG}mm out.
- TYPE=HIP (the default) slopes up from every eave. TYPE=GABLE ends some eaves in an upright gable: those GABLES
  names, or without GABLES the short ends of each wing, never two side by side. TYPE=SHED is one slope falling towards
  DOWN (default BOTTOM), its other sides gables. TYPE=FLAT is flat behind a parapet, with no eaves.
- PITCH is the slope in degrees, a plain number from ${ROOF_PITCH_MIN} to ${ROOF_PITCH_MAX} (ROOF_PITCH_RANGE); default ${ROOF_PITCH}, or ${ROOF_SHED_PITCH} for SHED.
  OVERHANG is how far the eaves stand out past the outer walls, 0 to ${ROOF_OVERHANG_MAX / 1000}m (ROOF_OVERHANG_RANGE).
- GABLES=[Living_LEFT,Bed2_RIGHT] names the walls whose eaves end in a gable, with TYPE=GABLE or TYPE=HIP (a hip
  roof with gable ends). Each must lie along an eave, an outer wall with open air above it (ROOF_GABLE_NOT_EAVE, which
  lists the walls that do), and no two may meet at a corner (ROOF_GABLES_ADJACENT). A wall stands for the whole
  straight edge of the roof it lies along.
- FLAT takes no PITCH, OVERHANG, DOWN or GABLES; SHED takes no GABLES; HIP and GABLE take no DOWN.
- The roof is drawn in 3D only. plandl orient turns DOWN and the sides in GABLES with the plan.
- Each kind of roof (one of these per storey), then gables named wall by wall:
    ROOF                                # hipped at ${ROOF_PITCH} degrees: the same as no ROOF line
    ROOF TYPE=GABLE                     # gables at the short ends of each wing
    ROOF TYPE=SHED PITCH=12 DOWN=TOP    # one slope, falling towards the top
    ROOF TYPE=FLAT                      # flat, behind a parapet
    STOREY NAME=Upper HEIGHT=2.8m
    ROOF TYPE=GABLE PITCH=40 GABLES=[Bed1_LEFT,Bed2_RIGHT]`,

  coveredTerraces: `COVERED TERRACES
- ROOF OVER=Terrace is not the storey's roof but a roof on posts over a TERRACE: a veranda, a covered patio, a porch.
  OVER names a terrace on the line's own storey (UNKNOWN_ROOF_TERRACE, WRONG_STOREY); it covers the terrace and every
  terrace merged with it, once (DUPLICATE_ROOF). The terrace stays outdoor ground, not part of the net area.
    TERRACE NAME=Veranda X=[1,3] Y=[2,3]
    ROOF OVER=Veranda                          # a lean-to against the house, falling away from it
    TERRACE NAME=Pavilion X=[2,3] Y=[0,1]
    ROOF OVER=Pavilion TYPE=HIP PITCH=30       # a free-standing hipped roof
- TYPE=SHED (the default) is a lean-to, one slope at ${ROOF_SHED_PITCH} degrees falling towards DOWN. Without DOWN it falls away from the
  house: to the side opposite the one where most of the terrace meets the house wall, BOTTOM if it meets none. A DOWN
  whose side is all house wall is ROOF_DOWN_TO_WALL. TYPE=FLAT is flat, with no parapet. TYPE=HIP and TYPE=GABLE (gables
  at the short ends) are at ${ROOF_PITCH} degrees. PITCH and OVERHANG as for ROOF; OVERHANG (default 0) is how far the roof reaches past
  the terrace's ground. FLAT takes no PITCH, OVERHANG or DOWN; HIP and GABLE no DOWN; none takes GABLES.
- The roof covers the terrace's ground (see WALLS) and stands on ${CARPORT_POST}mm posts along its open edges, as a carport's: one at each
  end of an open edge, except where a wall of the house meets it and carries the roof, and more between them so no
  span is over ${TERRACE_POST_SPACING / 1000}m. Drawings shade the covered ground, dash its open edges (or the roof's edge, with OVERHANG)
  and show the posts. A post is as solid as a wall for furniture, doors and their clearances.
- A carport has a flat roof without a ROOF line; ROOF OVER=Carport gives it another. plandl orient turns DOWN.`,

  sites: `PLACING PLANS (SITES)
- PLAN places another plan on this plan's grid, such as three houses on a plot. Each house is a plan of its own;
  the site names it by HASH, its plandl.com id, base58 of the SHA-256 of its bytes, which plandl hash <file> prints.
  Any edit to the house, even a comment or plandl infer, gives it a new hash: write the new one in HASH.
    GRID LINES_X=[2m,16m,30m,42m] LINES_Y=[3m,16m,22m]
    TERRACE NAME=Path X=[0,4] Y=[0,1]
    PLAN NAME=HouseA HASH=CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W X=1 Y=1
    PLAN NAME=HouseB HASH=3ohKomBaDbV8VT5WzXchbor38Vd1s4v6isui7mk4H2Wn X=2 Y=1 ROTATE=90
- The placed plan is mirrored left to right (MIRROR=TRUE), then turned clockwise by ROTATE degrees, as plandl orient
  does, so its walls still run along X and Y. Its outer bottom-left corner, the outside face of its walls, then lies
  on grid intersection X, Y. Its far sides need not be on grid lines.
- The grid's outer lines are the edge of the plot. A placed plan must lie inside them (PLAN_OUTSIDE_GRID) and may not
  overlap another placed plan or a space of the site with its walls (PLAN_OVERLAP); touching is fine.
- A site holds anything else a plan holds: terraces for paths and gardens, furniture on them, rooms such as a shed.
  It has no STOREY lines (PLAN_WITH_STOREYS); a placed plan may have storeys, and the site draws its first storey.
  A placed plan is sealed: doors and BETWEEN cannot name its rooms. A placed plan may not place plans (PLAN_NESTED).
  Names are unique across spaces and placed plans. A hash names its bytes, so plans can never place each other in a cycle.
- A hash no plan has is PLAN_NOT_FOUND, and a placed plan with errors is PLAN_INVALID. ${GUIDE_REF.charAt(0).toUpperCase()}${GUIDE_REF.slice(1)}
  says where the CLI looks for a plan by its hash.
- plandl orient and --rotate cannot turn a site: turn each placed plan with ROTATE and MIRROR instead.`,

  carports: `CARPORTS
- TERRACE ... TYPE=CARPORT is a carport: open ground under a roof on posts, with no walls of its own. It is a terrace
  in every other way: edges named Carport_TOP and so on, MERGE (with carports only), doors and openings to the house,
  outdoor ground on the first storey (a door from it is an entrance), and no part of the net area.
    TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[0,2]
    DOOR BETWEEN=[Carport,Hall] WIDTH=900mm AT=END
    CAR WALL=Carport_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm
- Its roof covers its ground (see WALLS) and stands on ${CARPORT_POST}mm posts inside the ground's open edges: one at each end of an open edge, except where a wall of the
  building meets it and carries the roof, and more between them so no span is over ${CARPORT_POST_SPACING / 1000}m. Drawings show the open
  edges dashed (the roof's edge overhead) and the posts.
- A CAR parks in a carport or a GARAGE.`,

  saunas: `SAUNAS, POOLS AND GARAGES
- ROOM ... TYPE=SAUNA is a sauna, with a BENCH and a HEATER (a sauna heater) inside:
    ROOM NAME=Sauna TYPE=SAUNA X=[2,3] Y=[1,2]
    BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m
    HEATER WALL=Sauna_RIGHT OFFSET=2.15m PADDING=100mm WIDTH=450mm
    DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm
  Its BENCH has two tiers, ${defaultDepth("BENCH", 2)}mm deep (see FURNITURE). A sauna door opens outward, so list the sauna first in BETWEEN.
- POOL is a swimming pool, placed like furniture: WIDTH along its wall, DEPTH out from it (the water). Outdoors it
  stands on a TERRACE, indoors in a ROOM without TYPE (a pool hall). It may stand against a wall; give it PADDING for a
  deck behind. STEPS=START|END draws entry steps across that end; without STEPS it has a ladder.
    POOL WALL=Terrace_TOP OFFSET=3m PADDING=1.2m WIDTH=8m DEPTH=4m STEPS=START
- ROOM ... TYPE=GARAGE is a garage: a room with walls where a CAR parks (as in a carport), entered by a garage door.
- DOOR ... TYPE=SECTIONAL|ROLLER|TILT is a garage door. It opens overhead, so it has no HINGE, OPENING or swing:
  drawings show the shut door on the inside face and, dashed, where it lies open. A car may stand in its landing.
  It joins a GARAGE or carport to the outside or a terrace. TYPE=HINGED, the default, is an ordinary swinging door (DOORS, OPENINGS, AND WINDOWS has the sliding ones).
    DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL`,

  gardens: `GARDENS
- PLOT is the land the house stands on, a rectangle of grid cells round the house and its terraces (OUTSIDE_PLOT
  otherwise, which gives the ranges to write). It is not a space: it has no walls and no area in the totals. Its edge is
  a fence, except where a wall of the house stands on the edge (the boundary there). GRID's INFER OUTER_DIMENSIONS and
  the rest measure the house only, not the plot. A plan has one PLOT, on its first storey, with its GATEs
  and WALKWAYs (PLOT_NOT_ON_FIRST_STOREY).
    GRID LINES_X=[3m,9m,12m] LINES_Y=[6m,10m,13m,20m]
    PLOT NAME=Garden X=[0,3] Y=[0,4]
    ROOM NAME=House X=[1,2] Y=[1,2]
- The plot's sides are named like a room's walls, Garden_TOP and so on, OFFSET from the low end. GATE stands in the
  fence (GATE_OUTSIDE_FENCE past its end, GATE_IN_WALL where the house is the boundary). Drawings show the fence with
  posts every ${FENCE_POST_SPACING / 1000}m and each gate open into the plot, two leaves above 1.5m.
    GATE WALL=Garden_BOTTOM OFFSET=5m WIDTH=1m
- FENCE=SOLID (the default) is a close-boarded fence; FENCE=OPEN a see-through one of rails, pickets or mesh, drawn as
  a thin rail with pickets and see-through in 3D. FENCE sets every side; FENCE_BOTTOM=OPEN and the like set one side,
  such as an open fence to the street and a solid one round the back garden.
    PLOT NAME=Garden X=[0,3] Y=[0,4] FENCE_BOTTOM=OPEN
- WALKWAY is a paved path or drive: grid cells on the plot, off the house and its terraces (WALKWAY_OVERLAP). NAME is
  optional.
    WALKWAY NAME=Path X=[1,2] Y=[0,1]
- TREE, BUSH and FLOWERS grow on the plot, placed from its fence: WALL=Garden_TOP OFFSET=1m PADDING=1m. They stand on
  open land or a walkway, never on the house or a terrace (FURNITURE_OUTSIDE_ROOM, which gives the PADDING to write).
  On the plot stand only plants and furniture made for outdoors: ${GARDEN_FURNITURE.filter((type) => !["TREE", "BUSH", "FLOWERS"].includes(type)).join(", ")}.
- TREE and BUSH are round: WIDTH is how far they spread (a tree's crown), and they take no DEPTH. The whole crown stays
  on the plot. Only a tree's ${TREE_TRUNK}mm trunk, at the middle, stands on the ground: furniture may stand under its crown,
  but not on its trunk. Trees are drawn last, over the rest.
    TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m
    BUSH WALL=Garden_RIGHT OFFSET=15m PADDING=300mm WIDTH=1m
- TYPE says what kind of tree or bush it is; DECIDUOUS, the default, is a broadleaf that drops its leaves (oak, maple,
  rowan). A tree is CONIFER (pine, spruce, fir: evergreen needles, a narrow cone), BIRCH (a white trunk, a light high
  crown), FRUIT (apple, pear, cherry: low and spreading, blossom in spring, fruit in late summer) or PALM (a bare trunk,
  fronds at the top). A bush is EVERGREEN (box, holly, laurel: in leaf all year) or FLOWERING (lilac, hydrangea, rose).
  Each is drawn as its kind, and in 3D stands its own height: ${TREE_TYPES.map((type) => `${type} ${TREE_FORMS[type].height / 1000}m`).join(", ")}.
  When the 3D view shows the sun, it shows the season of its date and place: the broadleaves bare in winter, in
  blossom and fresh leaf in spring, turning yellow and red in autumn; conifers, palms and evergreens stay green.
    TREE WALL=Garden_TOP OFFSET=6m PADDING=1m WIDTH=3m TYPE=CONIFER
    BUSH WALL=Garden_TOP OFFSET=9m PADDING=300mm WIDTH=1m TYPE=FLOWERING
- FLOWERS is a flower bed or border: WIDTH along the fence, DEPTH out from it (default 1000mm).
    FLOWERS WALL=Garden_TOP OFFSET=6m PADDING=300mm WIDTH=4m DEPTH=1m
- BARBECUE is a grill: below 900mm WIDTH a round kettle, wider a gas grill with side shelves. It stands in the open
  air, on an open TERRACE or the plot.
    BARBECUE WALL=Patio_BOTTOM OFFSET=1m PADDING=600mm WIDTH=1.4m`,

  roomTypes: `ROOM TYPES
- TYPE says what a room is for: ${ROOM_TYPES.join(", ")}. CIRCULATION is a hall, landing or corridor.
- TYPE is optional. check holds a typed room to its type's rules (the windows, fixtures and least size it needs, which
  ${GUIDE_REF} lists); an untyped room gets only the geometric checks.`,

  walls: `WALLS
- DEFAULT sets the thickness of inner, bearing and outer walls for the whole plan; ${GUIDE_REF} gives the defaults.
- INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS, whether written or default (INVALID_THICKNESS_ORDER).
  A plan with thin outer walls lowers BEARING_THICKNESS too, even with no BEARING lines.
- BEARING marks complete vertical X or horizontal Y grid lines as bearing.
- COLUMN X=1 Y=2 stands where X line 1 crosses Y line 2, from floor to ceiling, and carries a bearing line: at least
  one of the two must be in BEARING (COLUMN_NOT_ON_BEARING_LINE). It is centred on the crossing, WIDTH along X by
  DEPTH along Y: ${COLUMN_SIZE}mm square unless written, DEPTH being WIDTH; SHAPE=ROUND is WIDTH across and takes no DEPTH. One
  COLUMN to a crossing. It suits an open room over a bearing line with no wall on it:
    GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]
    BEARING X=[1]
    ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,2]
    COLUMN X=1 Y=1
- In a wall a column is part of it. A room's sizes and area do not count it out.
  A grid line a column stands on counts as used.
- With storeys, COLUMN goes under the STOREY it stands on, and a column above needs a COLUMN line of its own.
- Inner and bearing walls are centered on their grid lines.
- An outer wall extends half the inner thickness inside, or half the bearing thickness on a bearing line.
  The rest extends outside: a 400mm outer wall with 100mm inner walls is 50mm inside the grid line and 350mm outside.
- A terrace has no walls. Its ground reaches past its grid lines by the same rule, so its edges line up with the
  building's outer faces. Each stretch of its edge goes by what lies beyond it: open ground or the outside, the outer
  wall's outer part past the grid line (350mm by default, 275mm on a bearing line), with the corner filled where two
  such edges meet; a wall of the building, that wall's outer face (the terrace butts it); another terrace, a WALKWAY
  or a HALF room's rectangle, the grid line itself. Where two terraces would reach into one corner, the first written
  keeps it. The plot's fence stops it. Walkways keep to their grid lines, and so do the terraces of a site.
- A terrace on its own on a 6 x 4m grid is 6.7 x 4.7m, the grid's outer dimensions. Its ground is what is drawn, in 2D
  and 3D, and what INNER_DIMENSIONS and AREA measure. Furniture on it stands from the edge of its ground, as in a room
  from the walls' inner faces: PADDING from the edge (at the house, the wall's outer face), OFFSET from the corner
  where that edge starts.`,

  wallCoordinates: `WALL COORDINATES
- RoomName_SIDE names one side of a room as drawn: TOP, BOTTOM, LEFT, or RIGHT (or DIAGONAL for a HALF room). Sides are not compass
  directions, so a plan can be turned to suit its site without renaming anything.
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
- WALL form: HINGE is LEFT or RIGHT as seen from inside the named room (default LEFT). OPENING is INWARD or OUTWARD
  relative to the named room (default INWARD): an INWARD door on Hall_RIGHT swings into Hall.
- DOOR LEAVES=2 is a double door: a pair of leaves, one hinged on each jamb, meeting in the middle, each half as wide
  and sweeping its own, smaller quarter circle. A pair takes no HINGE. Pairs are 1.2-1.7m wide.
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
  TYPE but a garage door's. In an outer wall it lets in daylight, so it serves a room as a window does.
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
- Furniture types: ${FURNITURE_TYPES.join(", ")}.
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
    TABLE WALL=Kitchen_TOP OFFSET=1m WIDTH=1.2m CHAIRS=[FRONT,START,END]
- TABLE SHAPE=ROUND is a round top WIDTH across; DEPTH is WIDTH, and a different DEPTH is an error.
  SHAPE=OVAL is a stadium WIDTH long and DEPTH deep (default ${OVAL_TABLE_DEPTH}mm): two semicircles DEPTH across joined by
  straight sides. WIDTH must be longer than DEPTH, so an oval runs along its wall. Chairs face the middle, spaced
  round the edge, one per ${TABLE_CHAIR_SPACING}mm of it: all round by default, one facing FRONT on a round table and one at each end
  of an oval (an oval always seats an even number). Each side is the quarter of the edge facing that way, with an
  oval's straight side, so CHAIRS works as for a rectangle and spreads the chairs evenly over the sides it names:
    TABLE WALL=Nook_BOTTOM OFFSET=1.7m WIDTH=900mm SHAPE=ROUND CHAIRS=[FRONT,START,END]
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
  TYPE=WALL_HUNG hangs it ${BIDET_BOTTOM}mm clear of the floor; FLOOR_STANDING is the default. WIDTH is about ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm; DEPTH,
  unless written, is ${FURNITURE_DEPTHS.BIDET}mm, or ${defaultDepth("BIDET", 1, "WALL_HUNG")}mm for a wall-hung one: it hangs on a steel frame that stands in front of the wall,
  never inside it, in a box ${BIDET.frame.depth}mm deep, ${BIDET.frame.width}mm wide and ${BIDET.frame.height}mm high that PlanDL draws, and DEPTH counts the box and the
  bidet, at least ${BIDET.frame.depth + BIDET.hungMin}mm. Add ${BIDET.frame.depth}mm to the depth a maker gives. Both kinds keep the same floor clear, and
  neither is the TOILET a WC needs. A wall-hung toilet needs such a frame too: the TOILET's ${FURNITURE_DEPTHS.TOILET}mm has room for it.
    BIDET WALL=Bath_TOP OFFSET=1.83m WIDTH=360mm
    TOILET WALL=Bath_TOP OFFSET=2.45m WIDTH=500mm
    BIDET WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=360mm TYPE=WALL_HUNG
- ARMCHAIR is a single seat; LOUNGER is a sun lounger for a terrace or the garden, its backrest against the wall.
- CAR is a car seen from above, parked nose to its wall in a carport or a garage: WIDTH is its width without mirrors (1800mm),
  DEPTH its length. It drives in from the side away from the wall. Give it PADDING for the walk across its nose.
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
- BENCH is a slatted bench, in a hall, on a terrace or in the garden. In a SAUNA it has ${SAUNA_BENCH.tiers} tiers unless TIERS says
  otherwise: an upper bench against the wall, ${SAUNA_UPPER_BENCH[2]}mm up where the heat is, and a lower bench in front of it, ${SAUNA_UPPER_BENCH[2]! - SAUNA_TIER_RISE}mm up,
  where bathers on the upper one put their feet and from which they climb up. TIERS=3 adds a footstep in front (the
  tiers ${SAUNA_UPPER_BENCH[3]}, ${SAUNA_UPPER_BENCH[3]! - SAUNA_TIER_RISE} and ${SAUNA_UPPER_BENCH[3]! - 2 * SAUNA_TIER_RISE}mm up, for a taller sauna); TIERS=1 is a single bench, the default anywhere else.
  DEPTH covers every tier: the lower bench takes ${SAUNA_BENCH.lower[0]}mm, a footstep ${SAUNA_BENCH.lower[1]}mm, and the upper bench the rest, at
  least ${SAUNA_BENCH.upperMin}mm. Without DEPTH a bench is ${defaultDepth("BENCH", 1)}mm deep in one tier, ${defaultDepth("BENCH", 2)}mm in two, ${defaultDepth("BENCH", 3)}mm in three. The ceiling is
  best 1.1-1.2m above the upper bench. HEATER is a sauna heater. POOL, TREE, BUSH, FLOWERS and BARBECUE are described
  under SAUNAS, POOLS AND GARAGES and GARDENS.
    BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m TIERS=3`
};

export const PLANDL_SPEC = `PlanDL ${SPEC_VERSION}\n\n${LANGUAGE_INTRO}\n\n${Object.values(LANGUAGE).join("\n\n")}\n`;

const GUIDE_INTRO = `This guide goes with the PlanDL language specification (plandl spec, or plandl.org/spec.txt), which says what each
line of a plan means. The guide says how to write a good plan and what plandl check expects of one: the workflow,
the commands, the defaults and standard sizes, each room type's rules, the clearances, inference and every check.`;

const GUIDE = {
  workflow: `WORKFLOW
1. List the rooms the brief needs, with TYPE and a target area for each.
2. Start the plan with VERSION ${SPEC_VERSION}. Choose grid lines so each room is a rectangle of cells; add lines where room sizes differ.
3. Connect the rooms with DOOR BETWEEN, starting with an entrance from OUTSIDE into a hall or living room.
4. Add windows on outer walls, then furniture away from door swings and out of each other's clearances.
5. Run plandl check and fix every warning. Run plandl infer to read areas and access in the source.
6. Run plandl png and look at the image: proportions, door swings, furniture. Edit and check again.
For a house with several storeys, plan the ground storey first, place the STAIR where it is free on both storeys,
then write the upper STOREY over the rooms below, starting with a landing at the head of the stair.
Every diagnostic names its line and says what to change, with numbers. Fix errors first.`,

  commands: `COMMANDS
Run them with npx -y plandl <command> (Node.js 18 or newer), or install the plandl npm package.
plandl check <file> [--json] [--strict] [--quiet] [--units metric|us]   (lint is the same command; exit 0 valid, 1 errors or --strict warnings, 2 bad arguments)
plandl infer <file> [--write | -o file]
plandl compile <file> [--output file.svg] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate 90|180|270] [--mirror] [--units metric|us]   (storeys side by side unless --storey; --units us labels areas in ft² and lengths in feet and inches)
plandl png <file> [-o file.png] [--width px | --scale n] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate 90|180|270] [--mirror] [--units metric|us]   (writes <file>.png, 1600px wide by default)
plandl publish <file> [--force] [--json]   (stores the plan on plandl.com and prints its editor link, https://plandl.com/edit#<id>; anyone with the link can read it; refuses a plan with errors unless --force)
plandl orient <file> [--rotate 90|180|270] [--mirror] [--write | -o file]   (the source turned: _TOP stays the wall drawn on top)
plandl describe <file>
plandl hash <file>...   (a plan's id, for PLAN HASH=...; any command that reads a plan takes --offline, so placed plans are not fetched from plandl.com)
plandl defaults [--json]   (the default wall thicknesses)
plandl spec [<section> | --section <section>] [--all]   (the core: the syntax, every line, the essentials and the workflow, then an index of sections; a section by its id; --all the whole language, then this whole guide)
plandl guide [<section> | --section <section>] [--all]   (this guide's introduction and the index of its sections; a section, as plandl spec <section>; --all this whole guide)
plandl version   (the CLI version and the spec version it reads)
- --grid draws the grid lines with the distances between them, along the top and down the left, and the overall
  size of the house, outer wall to outer wall (OUTER_DIMENSIONS); on a site, its outer grid lines.
  --grid-labels numbers draws them with their indices instead, the numbers X=[..] and Y=[..] use. --clearances shades
  every clearance: furniture amber, doors and openings green, windows blue.
- --issues marks on the drawing where each warning of plandl check is, in red with a number, and prints the warnings with
  the same numbers (on stderr). If you can see images, run plandl png <file> --issues after a check with warnings and
  look at it before you move anything. A filled area is where things clash, or the part that is missing or too small; a
  dashed outline is the thing the warning is about. A warning about the whole plan or a whole storey, such as
  CIRCULATION_SHARE or NO_ENTRANCE, has a number and no mark. check --json gives the same places as data: a warning's
  place has its storey, areas and outlines, each a ring of {x, y} points in mm from the grid's bottom-left corner.
- A site finds each plan it places by its hash: in the .plandl files in the site's folder and the folders below it,
  then in the plan cache (~/.cache/plandl/plans), then on plandl.com, checking every text against its hash; --offline
  skips plandl.com. PLAN_NOT_FOUND says where it looked. A placed plan's errors are one PLAN_INVALID error, and its
  warnings one PLAN_WARNINGS warning, each quoting the first with its line; so check --strict on a site holds its
  plans to it.`,

  defaults: `DEFAULTS
- Walls, unless DEFAULT sets them:
${wallTable}
  A default outer wall is 50mm inside its grid line and 350mm outside.
- Furniture types, standard depths (used when DEPTH is not written), and typical widths:
${furnitureTable}
- Round and oval tables, typical sizes and the chairs each seats:
${tableShapeTable}`,

  roomTypes: `ROOM TYPES
Typed rooms get these checks; untyped rooms get only geometric checks.
${roomRules}
- A habitable room (LIVING, KITCHEN, DINING, BEDROOM, OFFICE) without a window has a DOOR with GLASS=TRUE in an outer wall,
  or it is NO_WINDOW.
- Every room needs a door or opening, and the plan needs a door to OUTSIDE. A typed room should not be entered only
  through a bathroom, WC, kitchen or bedroom, and a BATHROOM or WC should not open off a KITCHEN.
- A bed belongs in a bedroom, wet fixtures (TOILET, BIDET, SHOWER, BATHTUB) in a wet room, a HEATER in a sauna, a CAR in a
  carport or GARAGE; anywhere else is MISPLACED_FIXTURE.`,

  columns: `COLUMNS AND BEARING WALLS
- A column is as solid as a wall: furniture on one is FURNITURE_OVERLAP, one in a clearance or a landing
  CLEARANCE_BLOCKED, one in a door, opening or window COLUMN_IN_OPENING, and one where a SLIDING or POCKET leaf runs
  SLIDING_DOOR_BLOCKED. Each gives the OFFSET that clears it. A ${COLUMN_SIZE}mm column stands 75mm out of a 100mm inner wall
  on each side, so a piece in the corner beside one starts at OFFSET=75mm.
- It stands in or on the edge of a room, a terrace or a void (COLUMN_OUTSIDE), never inside a stair (COLUMN_IN_STAIR).
- On an upper storey it stands over a column, a bearing wall or an outer wall of the storey below (COLUMN_NOT_STACKED).
  In a double-height room, write it on both storeys, the upper one in the VOID.
- A bearing wall of an upper storey has a wall under it, or a column under each of its ends (BEARING_NOT_STACKED).`,

  stairs: `STAIRS
- A flight needs at least ${STAIR_MIN_WIDTH}mm clear width, so a half-turn stair at least ${STAIR_MIN_WIDTH * 2 / 1000}m wide. Treads (goings) are at least
  ${STAIR_MIN_GOING}mm and risers at most ${STAIR_MAX_RISER}mm (STAIR_TOO_STEEP otherwise).
- A straight flight for a 3m storey needs a run of about 3.1m; an L, U or C the same length of flights in all, plus the
  turns. Winders shorten the flights.
- Enter a stair at its foot and leave it at its head: an opening in the side of a flight counts only beside its first
  or last tread (STAIR_WRONG_END).`,

  carports: `CARPORTS, GARAGES, SAUNAS AND POOLS
- A carport needs at least ${CARPORT_MIN_SIZE.narrow / 1000} x ${CARPORT_MIN_SIZE.long / 1000}m inside for one car, measured on its ground (CARPORT_TOO_SMALL), an edge to the outside with
  ${CARPORT_MIN_ENTRY}mm clear between posts to drive in (CARPORT_NO_ENTRY), and the first storey (CARPORT_NOT_ON_GROUND). A post in a
  clearance or under furniture is CLEARANCE_BLOCKED or FURNITURE_OVERLAP.
- A covered terrace's posts (ROOF OVER) count the same way: a post in a door's landing or a furniture clearance is
  CLEARANCE_BLOCKED, which gives the OFFSET that moves the door or the furniture so the post stands beside it. A ROOF
  OVER a terrace whose cells the storey above covers is ROOF_NOTHING_TO_COVER: that storey's floor is its roof.
- A GARAGE needs at least ${GARAGE_MIN_SIZE.narrow / 1000} x ${GARAGE_MIN_SIZE.long / 1000}m inside for one car (ROOM_TOO_SMALL) and a garage door to the outside
  (GARAGE_NO_DOOR). A garage door is at least ${GARAGE_DOOR_MIN_WIDTH}mm wide for one car, 4800mm for two (GARAGE_DOOR_TOO_NARROW), and joins a
  GARAGE or carport to the outside or a terrace (GARAGE_DOOR_MISPLACED).
- A SAUNA needs a BENCH and a HEATER and no window. Its door opens outward, out of the sauna (SAUNA_DOOR_OPENS_IN
  otherwise), and a space next to it, through its doors, has a SHOWER (SAUNA_NO_SHOWER). The HEATER keeps its safety
  distance free in front (${HEATER_SAFETY_DISTANCE}mm; CLEARANCE= from the heater's manual): no tier of a BENCH there.
- A POOL keeps a ${POOL_DECK}mm deck clear on its front and both ends, nothing behind. In a typed room or a carport it is
  MISPLACED_FIXTURE.
- Give a CAR PADDING for the walk across its nose; against a house wall it counts from the wall's outer face.`,

  gardens: `GARDENS
- A fence needs a gate (PLOT_NO_GATE); a walkway (or terrace) leads from a gate to an entrance door (PLOT_NO_WALKWAY);
  a garage door or carport to the outside has a gate in line with it on the same side, at least ${DRIVEWAY_GATE_MIN_WIDTH}mm wide
  (PLOT_NO_DRIVEWAY). Each says what to add.
- A WALKWAY is at least ${WALKWAY_MIN_WIDTH}mm across (WALKWAY_TOO_NARROW) and has no furniture or tree trunk on it (WALKWAY_BLOCKED).
- A TREE, BUSH or FLOWERS on a TERRACE, in a ROOM, or with no PLOT is MISPLACED_FIXTURE, and so is furniture not made
  for outdoors on the plot. A tree's trunk under furniture is FURNITURE_OVERLAP.
- A BARBECUE indoors, in a carport or under a ROOF OVER a terrace is MISPLACED_FIXTURE. Anything that burns keeps ${BARBECUE_CLEARANCE}mm from it on every side:
  a bush or a tree's crown there is CLEARANCE_BLOCKED, and a house wall CLEARANCE_INTO_WALL, which says the PADDING to
  give it (on a terrace it counts from the house wall's outer face: 600mm).`,

  doors: `DOORS AND WINDOWS
- Leave the floor a door leaf sweeps clear: a door of WIDTH W sweeps a quarter circle of radius W - ${2 * DOOR_FRAME}mm (its leaf) on
  the side it opens to (FURNITURE_IN_DOOR_SWING); each leaf of a pair (LEAVES=2) sweeps half that radius. Two doors may
  not swing into the same floor (DOOR_SWINGS_COLLIDE).
- A hinged door between two rooms does not stand open in front of another doorway: within ${LEAF_BEFORE_DOORWAY}mm of its wall and
  over more than half of it is DOOR_BLOCKS_DOORWAY, which says when the other HINGE clears it. A door to the outside or
  a terrace is shut behind you, so it does not count.
- A SLIDING or POCKET door of WIDTH W has W of free wall on the side it slides to, or W/2 on each side with LEAVES=2,
  before the wall ends, another wall meets it, or another door, opening or window (SLIDING_DOOR_NO_WALL, which says
  which end has room or where to move the door). Nothing stands or hangs within ${SLIDING_DOOR_REACH}mm of the wall where a SLIDING leaf
  runs (SLIDING_DOOR_BLOCKED). Both keep the landing on each side, as any door.
- A POCKET door is cut into a wall at least ${POCKET_MIN_WALL}mm thick (POCKET_WALL_TOO_THIN), never a bearing or an outer one, which would
  have to span the opening and the pocket (POCKET_IN_BEARING_WALL): use TYPE=SLIDING there.
- Nothing has its pipes (${PIPED_FURNITURE.join(", ")}) or its screws (${SCREWED_FURNITURE.join(", ")}) in the wall
  a POCKET leaf slides into, on either side of it (POCKET_WALL_FIXTURE gives the OFFSET that clears it). Furniture that
  only stands there, and a MIRROR, are fine.
- A window in a wall between two rooms is WINDOW_IN_INNER_WALL.
- Nothing stands in front of a TALL window: any furniture in its ${WINDOW_CLEARANCE}mm clearance is CLEARANCE_BLOCKED, not only
  tall furniture. Write CLEARANCE=0 on fixed glass that may have a sofa against it.
- A DOOR inside a WINDOW is set into it. One that sticks out past the window's end is OPENINGS_OVERLAP, which gives the
  OFFSET or WIDTH that fits it. The door keeps its landing and swing, and the window its clearance beside the door only.
- Above the first storey, a door with no floor outside opens INWARD: OUTWARD, into the guard, is DOOR_OVER_DROP.
- A WINDOW with OPENING, the old French window, is FRENCH_WINDOW_REPLACED, which gives the lines to write in its place.
- Curtains keep their floor free of furniture (CURTAINS_BLOCKED): a desk or counter under a curtained window needs
  PADDING of at least ${CURTAIN_DEPTH}mm.`,

  furniture: `FURNITURE
- A WARDROBE is never less than ${WARDROBE_MIN_DEPTH}mm deep; ${FURNITURE_DEPTHS.WARDROBE}mm is usual (WARDROBE_TOO_SHALLOW). Run a WARDROBE near a side
  wall right to it: an end that stops less than ${WARDROBE_WALL_GAP}mm short is WARDROBE_WALL_GAP.
- A QUADRANT, PENTAGON or CORNER shower stands in a room corner (SHOWER_NOT_IN_CORNER), and so does a QUADRANT or
  PENTAGON bath (BATH_NOT_IN_CORNER): the message gives the OFFSET that puts it there.
- An ISLAND with STOOLS is at least ${ISLAND_OVERHANG + ISLAND_MIN_BASE}mm deep (ISLAND_TOO_SHALLOW); the default ${FURNITURE_DEPTHS.ISLAND}mm leaves a 600mm base.
  SEATS=n asks n x ${ISLAND_STOOL_SPACING}mm of WIDTH (ISLAND_TOO_MANY_STOOLS). Seat the side away from the kitchen run.
- A TV_STAND keeps a ${FURNITURE_CLEARANCES.TV_STAND.depth}mm viewing zone in front; seat a sofa facing it about 2-3m from the screen: on the
  opposite wall, or on the same side with PADDING so it stands free.
- HOOKS keep ${FURNITURE_CLEARANCES.HOOKS.depth}mm in front for the coats and someone taking one, and block a window like tall furniture.
- A SINK or COOKTOP half in the worktop of a CABINET or ISLAND is FURNITURE_OVERLAP, which gives the OFFSET and PADDING
  that set it in. A COOKTOP has at least ${COOKTOP_LANDING.narrow}mm of worktop on one side and ${COOKTOP_LANDING.wide}mm on the other, to put hot pans down
  and keep clear of a sink, tall units and walls, and on an ISLAND at least ${COOKTOP_BEHIND}mm behind its glass (COOKTOP_NO_LANDING);
  the units beside it count as long as they touch. It never stands under a window on its wall (COOKTOP_UNDER_WINDOW):
  put the SINK there. Fixed glass, written with CLEARANCE=0, is no window to open.
- WALL_CABINET and HOOD hang over the base units, the SINK, the OVEN and the COOKTOP, whose work aisle serves them. A
  HOOD that does not hang over the whole width of an OVEN or COOKTOP on its wall is HOOD_NOT_OVER_OVEN, and the message gives the OFFSET and WIDTH that
  centre it; either one in front of a window on its wall is HANGS_OVER_WINDOW. Doors still sweep and land under them, and
  curtains still hang there.
- A MIRROR hangs over a SINK, a CABINET or a DESK and overlaps only tall furniture and other hung pieces; a TALL=TRUE
  one comes down to ${MIRROR_TALL_BOTTOM}mm, so any piece in front of it overlaps it (FURNITURE_OVERLAP). One in front of a window on
  its wall is HANGS_OVER_WINDOW, one across a door or opening on its wall HANGS_OVER_DOOR; the message gives the
  OFFSETs that move it clear. A mirror on a terrace is MISPLACED_FIXTURE. No room type needs or forbids one.
- A TOILET's activity space is ${FURNITURE_CLEARANCES.TOILET.minWidth}mm wide, centred on it, wider than the toilet: a side wall that cuts it off is
  CLEARANCE_INTO_WALL, which gives the OFFSET that centres it. A squat toilet (TYPE=SQUAT) keeps that width beside the
  pan too, back to its wall, so it stands at least ${(SQUAT_TOILET_CLEARANCE.minWidth! - SQUAT_TOILET.width) / 2}mm from a side wall when ${SQUAT_TOILET.width}mm wide.
- A BIDET is sat astride, so it keeps ${FURNITURE_CLEARANCES.BIDET.minWidth}mm clear, centred on it, from its wall to ${FURNITURE_CLEARANCES.BIDET.depth}mm in front: a ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm one stands at
  least ${(FURNITURE_CLEARANCES.BIDET.minWidth! - FURNITURE_DEFAULT_WIDTHS.BIDET) / 2}mm from a side wall (CLEARANCE_INTO_WALL) and from the TOILET, basin or bath beside it (CLEARANCE_BLOCKED);
  both messages give the OFFSET. The floor in front of it and of the TOILET beside it may overlap.
  A BIDET TYPE=WALL_HUNG is at least ${BIDET.frame.depth + BIDET.hungMin}mm deep (BIDET_TOO_SHALLOW): the ${BIDET.frame.depth}mm box round the frame that holds it, in front of its
  wall, and ${BIDET.hungMin}mm of bidet; ${defaultDepth("BIDET", 1, "WALL_HUNG")}mm is usual.
- A BENCH in tiers leaves its upper bench at least ${SAUNA_BENCH.upperMin}mm deep behind the tiers in front of it (BENCH_TOO_SHALLOW), and
  keeps ${FURNITURE_CLEARANCES.BENCH.depth}mm clear in front of its lowest tier: where the room is too shallow for that, CLEARANCE_INTO_WALL says
  how deep it may be, or how many tiers fit.
- BED nightstands count as part of the bed for overlaps and clearances.`,

  clearances: `CLEARANCES
- A clearance is floor that must stay free for something to be used: the work aisle in front of a counter, room to
  pull out a chair, the landing at a door. No other furniture may stand in a clearance (CLEARANCE_BLOCKED), and a
  clearance may not run into a wall (CLEARANCE_INTO_WALL). Clearances may overlap each other: one aisle serves the
  counters on both sides of it.
- Each furniture type has a standard clearance, measured from its footprint (for TABLE and DESK, from the top):
${clearanceTable}
- A shaped SHOWER keeps a smaller activity space in front of its entry instead of a strip along its whole front
  (width x depth; CLEARANCE=length sets the depth). ${SHOWER_SHAPE_SOURCE}.
${showerTable}
- Where two sides that meet at a corner both have a clearance, the corner between them is clear too, as deep as
  both, so the free floor runs on round the item: all round a TABLE, round the foot of a double BED.
- TABLE chairs stand on the sides CHAIRS names (by default front and back, one per ${TABLE_CHAIR_SPACING}mm of WIDTH, and each end of
  a table at least ${TABLE_END_CHAIR_DEPTH}mm deep). Sides with chairs keep ${FURNITURE_CLEARANCES.TABLE.depth}mm; sides without keep a ${FURNITURE_CLEARANCES.TABLE.walkway}mm walkway,
  or nothing where a wall is nearer than that (PADDING behind the table, the free wall beyond an end). A ROUND or
  OVAL table keeps a ring round its top instead, as deep beside each side as that side's clearance; beside a side
  with none, the ring stops level with the top, so a round table may stand against its wall.
- An ISLAND keeps ${FURNITURE_CLEARANCES.ISLAND.depth}mm on both long sides, and ${ISLAND_SEATING_CLEARANCE}mm from the worktop's edge on the side with STOOLS.
- A CAR keeps ${FURNITURE_CLEARANCES.CAR.depth}mm across its nose and ${FURNITURE_CLEARANCES.CAR.depth}mm beside its doors: along each long side from ${CAR_DOOR_SPAN.from * 100}% to ${CAR_DOOR_SPAN.to * 100}% of
  its length back from the nose. These strips do not meet round its corners. Carport posts may not stand in them.
- A single BED (WIDTH under ${DOUBLE_BED_WIDTH}mm) keeps its side clearance on one end only: the one with more free wall
  beside it. Push it into a corner and it is used from its open side.
- Kitchen units (CABINET, SINK, OVEN, COOKTOP, FRIDGE, DISHWASHER, WASHER) on perpendicular walls meet in the corner of an L
  and do not block each other's clearance; nor do two WARDROBEs (an L of rails in a walk-in wardrobe). Units facing
  each other across a galley do: keep 1m between them.
- DOOR and OPENING keep a landing ${PASSAGE_CLEARANCE}mm deep and as wide as the opening on each side that has a space.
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
  doors and openings); STAIR INNER_DIMENSIONS, RISERS, RISER, GOING (tread depth), ACCESS; VOID INNER_DIMENSIONS, AREA; PLAN OUTER_DIMENSIONS
  (after the turn) and AREA (net, all storeys); DOOR and
  OPENING CONNECTS, SWINGS_INTO, and for BETWEEN also WALL, OFFSET, HINGE, OPENING, SLIDE (those the door has); furniture DEPTH.
- A TERRACE's AREA (a carport's too) is its ground's: past its grid lines on its open edges, up to the house wall. Terraces, carports, voids and stairwells are not in
  the net area, a STOREY's AREA or TOTAL_AREA.
- OUTER_DIMENSIONS is the size of the house: the rectangle round its outer walls' outer faces, on all storeys, without
  its terraces, porches, carports and plot. OUTER_AREA and PERIMETER are that rectangle's. A plan with no outer walls
  (a site, a terrace alone) is measured over its whole grid.
- check compares INFER values you write with the computed ones and warns INFER_MISMATCH. Writing your expectation,
  such as INFER AREA=12sqm on a bedroom, is a cheap way to catch a wrong mental picture of the plan.`,

  checks: `WHAT CHECK VERIFIES
Errors reject the plan: syntax, a VERSION this compiler does not read, unknown names and walls, the grid, overlapping spaces, rooms with no interior,
furniture and openings that do not fit their wall or room, and BETWEEN spaces that share no wall or too little wall.
With storeys also: lines before the first STOREY, DEFAULT or BEARING inside a storey, names reused across storeys,
lines naming a room on another storey, a STAIR on the top storey, a VOID on the first storey, and rooms in the cells
of a stair arriving from below. STAIR and VOID need STOREY lines.
ROOF lines add: two on one storey, a PITCH or OVERHANG out of range, parameters that do not fit the TYPE, a wall in
GABLES that is unknown, on another storey or not along an eave, and two gables meeting at a corner; a ROOF OVER that
names no terrace on its storey, a second over one terrace, and a lean-to falling towards the house wall.
With PLAN lines also: a hash no plan has, a placed plan with errors, one past the grid's outer lines or overlapping
another or a space, a placed plan that places plans, and STOREY lines in a site.
Warnings leave the plan valid but mark what an architect would redline:
${warningList}
Reachability and the circulation share cover the whole building, following stairs between storeys; the other checks
run storey by storey.
check also prints a room table with type, inner size, area, access and windows, and the circulation share; with
storeys, also each space's storey and each storey's net area; with PLAN lines, also each placed plan's file, corner,
turn, outer size, area and storeys. check --units us gives its sizes in feet and inches and
its areas in ft²; diagnostics stay in the source's metric units.
check --strict exits with an error when there are warnings.`,

  sources: `SOURCES
- Carports: ${CARPORT_SOURCE}.
- Covered terraces: ${TERRACE_ROOF_SOURCE}.
- Kitchen wall units and hoods: ${WALL_UNITS_SOURCE}.
- Mirrors: ${MIRROR_SOURCE}.
- Squat toilets: ${SQUAT_TOILET_SOURCE}.
- Bidets: ${BIDET_SOURCE}.
- Saunas: ${SAUNA_SOURCE}.
- Pools: ${POOL_SOURCE}.
- Garages: ${GARAGE_SOURCE}.
- Sliding and pocket doors: ${SLIDING_DOOR_SOURCE}.
- What a pocket door's wall holds: ${POCKET_WALL_SOURCE}.
- Plots: ${PLOT_SOURCE}.
- Gardens: ${GARDEN_SOURCE}.
- Kitchen islands: ${ISLAND_SOURCE}.
- Cooktops: ${COOKTOP_SOURCE}.
- Corner baths: ${BATH_SOURCE}.
- Columns: ${COLUMN_SOURCE}.`
};

export const PLANDL_GUIDE = `PlanDL ${SPEC_VERSION} guide\n\n${GUIDE_INTRO}\n\n${Object.values(GUIDE).join("\n\n")}\n`;

// The specification in sections, for agents that read it a part at a time: `plandl spec` prints the core, which ends
// with an index of the sections, and `plandl spec <section>` prints one (plandl.com's MCP server serves the same).
// The sections divide the language and the guide between them, each block (a heading and its text) in exactly one
// section and unchanged, so the core and the sections lose nothing of spec.txt and guide.txt. A topic's language and
// its guide rules share one section: the stair rules and the stair checks come together. Ids are stable: agents,
// skills and plandl.com name them, so add a section rather than rename one.

/** Which part of the specification a block of a section comes from. */
export type SpecPart = "language" | "guide";

/** One section of the specification. */
export interface SpecSection {
  /** Stable id, as in plandl spec <id>. */
  readonly id: string;
  readonly title: string;
  /** What it covers, in one line. */
  readonly summary: string;
  /** The parts its blocks come from, the language's first. */
  readonly parts: readonly SpecPart[];
  /** The section as printed: a title line, then its blocks of the language and the guide, verbatim. */
  readonly text: string;
  /** The size of text in UTF-8 bytes. */
  readonly bytes: number;
}

const utf8 = new TextEncoder();

function section(id: string, title: string, summary: string, language: readonly string[], guide: readonly string[] = []): SpecSection {
  const parts: SpecPart[] = [...(language.length > 0 ? ["language" as const] : []), ...(guide.length > 0 ? ["guide" as const] : [])];
  const from = parts.length === 2 ? "the language, then the guide's rules and checks" : parts[0] === "language" ? "the language" : "the guide";
  const text = `PlanDL ${SPEC_VERSION}, section ${id}: ${title} (from ${from})\n\n${[...language, ...guide].join("\n\n")}\n`;
  return { id, title, summary, parts, text, bytes: utf8.encode(text).length };
}

/** The sections, in the order the core's index lists them: the basics of a plan first. */
export const SPEC_SECTIONS: readonly SpecSection[] = [
  section("syntax", "Syntax and every line", "VERSION, the lexical rules, every line and its parameters (in the core)",
    [LANGUAGE.version, LANGUAGE.lexical, LANGUAGE.definitions]),
  section("grid", "Grid, rooms and names", "GRID lines and indices, rooms and terraces as cells, NAME and LABEL",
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
  section("storeys-stairs", "Storeys and stairs", "STOREY, STAIR shapes and turns, connecting a stair, upper floors, voids; stair checks",
    [LANGUAGE.storeys], [GUIDE.stairs]),
  section("roofs", "Roofs and covered terraces", "ROOF types, pitch, overhang and gables; ROOF OVER a terrace, on posts",
    [LANGUAGE.roofs, LANGUAGE.coveredTerraces]),
  section("carports-garages-saunas-pools", "Carports, garages, saunas and pools", "carports, garages and garage doors, cars, saunas, pools; their checks",
    [LANGUAGE.carports, LANGUAGE.saunas], [GUIDE.carports]),
  section("gardens", "Plots and gardens", "PLOT, fences, GATE, WALKWAY, trees and bushes by TYPE, flowers, barbecues; their checks",
    [LANGUAGE.gardens], [GUIDE.gardens]),
  section("sites", "Placing plans (sites)", "PLAN HASH=...: placing house plans on a site",
    [LANGUAGE.sites]),
  section("workflow", "Workflow", "the steps from a brief to a checked plan (in the core)",
    [], [GUIDE.workflow]),
  section("commands", "Commands", "every plandl command and option",
    [], [GUIDE.commands]),
  section("inference", "Inference", "what plandl infer writes after INFER, and how areas are counted",
    [], [GUIDE.inference]),
  section("checks", "What check verifies", "every error check gives, and every warning code with what it means",
    [], [GUIDE.checks]),
  section("sources", "Sources", "the standards and references behind the sizes and rules",
    [], [GUIDE.sources])
];

/** The section with this id, or undefined. */
export function specSection(id: string): SpecSection | undefined {
  return SPEC_SECTIONS.find((entry) => entry.id === id);
}

/** One index line per section: id, size and what it covers. */
function sectionIndex(sections: readonly SpecSection[]): string {
  return sections.map((entry) => `- ${entry.id} (${(entry.bytes / 1000).toFixed(1)} KB): ${entry.summary}`).join("\n");
}

const wall = (name: string) => DEFAULT_DEFINITIONS.find((entry) => entry.name === name)!.value;
const depthList = FURNITURE_TYPES.map((type) => `${type} ${ROUND_PLANTS.includes(type) ? "=WIDTH" : FURNITURE_DEPTHS[type]}`).join(", ");
const clearanceList = FURNITURE_TYPES.map((type) => `${type} ${FURNITURE_CLEARANCES[type].depth}`).join(", ");

/** A small plan that passes plandl check --strict; the tests hold it to that. */
export const CORE_EXAMPLE = `VERSION ${SPEC_VERSION}
GRID LINES_X=[4m,5.4m,7.2m] LINES_Y=[3m,6m]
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
WINDOW WALL=Bedroom_LEFT OFFSET=800mm WIDTH=1.2m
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

PlanDL is a line-oriented language for floor plans on a rectangular grid. This core is the part to read first: the
syntax, every line a plan can hold, what a simple plan needs, an example and the workflow. It ends with an index of
sections that give the details. The whole specification is
plandl spec --all, or plandl.org/spec.txt (the language) and plandl.org/guide.txt (the guide).

SYNTAX
- The first line of a plan is VERSION ${SPEC_VERSION}, then GRID. One definition per line: an uppercase command, then
  space-separated KEY=value parameters. Lines starting with # and blank lines are ignored.
- Values are bare words (a letter or _, then letters, digits, _ and -: Bed-2), "double-quoted text", numbers and
  arrays [a,b]. Lengths take mm, cm or m (unitless is mm), areas sqm; grid indices are plain integers.
- INFER marks the properties after it as computed facts, which check compares with its own and plandl infer writes.
  Leave them out of a new plan.

${LANGUAGE.definitions}
Room types: ${ROOM_TYPES.join(", ")}.
Furniture types: ${FURNITURE_TYPES.join(", ")}.

GRID AND ROOMS
- GRID LINES_X=[4m,7m] LINES_Y=[3m,6m] puts grid lines at 0 and at each listed length (absolute, or +3m from the
  line before). X and Y are grid-line indices: index 0 is the line at 0, so X=[0,1] runs from 0 to 4m.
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

ROOM TYPES
TYPE is optional. plandl check holds a typed room to its type's rules; an untyped room gets only geometric checks.
${roomRules}
A typed room should not be entered only
through a bathroom, WC, kitchen or bedroom, nor a BATHROOM or WC off a KITCHEN. A TOILET, BIDET, SHOWER or
BATHTUB goes in a BATHROOM or WC, a BED in a BEDROOM.

EXAMPLE (passes plandl check --strict)
${CORE_EXAMPLE}
${GUIDE.workflow}

COMMANDS (npx -y plandl <command>; all of them: plandl spec commands)
plandl check <file> [--strict]   errors and warnings, each with its line and fix, and a room table
plandl infer <file> --write   writes the computed sizes, areas and access after INFER
plandl png <file>   draws the plan to <file>.png (plandl compile <file> writes SVG)
plandl spec [<section>] [--all]   this core, one section, or the whole specification

SECTIONS
Load a section with plandl spec <section>, from plandl.org/spec/<section>.txt, or on the plandl.com MCP server with
get_plandl_spec and its section.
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
