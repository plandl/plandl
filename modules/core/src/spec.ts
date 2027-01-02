import { ADVICE, BATHROOM_USUAL_WIDTH, CIRCULATION_LIMIT, DAY_ROOM_DEPTH, DEAD_END_LIMIT, FAMILY_BEDROOMS, FEW_BATHROOMS_BEDROOMS, HABITABLE_TYPES, MINIMUM_SIZES, REQUIRED_FIXTURES, warningsOf } from "./analyze.js";
import { ADDON_DOOR_TYPES, ADDON_FURNITURE, ADDON_ROOM_TYPES, ADDONS, type AddonId } from "./addons.js";
import { BED_SIDE_WALL_MIN, CHAIR_PULL_OUT, DESK_ACCESS_WIDTH, DOUBLE_BED_ACCESS_WIDTH, HALL_PASS_MIN, KITCHEN_CLEARANCE, PASSAGE_LANE, SIDE_TABLE_MAX, STAIR_FOOT_CLEAR, TV_BED_CLEARANCE, WARDROBE_RAIL_DEPTH,
  COT_WINDOW_GAP,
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
  HEADROOM_SEATED,
  HEADROOM_SOURCE,
  HEADROOM_STANDING,
  HEADROOM_STORE,
  STAIR_DEPTH,
  STAIR_END_OPENING,
  BIDET,
  BIDET_SOURCE,
  FURNITURE_CLEARANCES,
  FURNITURE_DEFAULT_WIDTHS,
  FOOT_BENCH_DEPTH,
  FOOT_BENCH_INSET,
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
  SOFA_INSIDE,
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
  UNIT_GAP,
  FRIDGE_AIR,
  WINDOW_CLEARANCE,
  WET_STACK_REACH,
  VANITY_DESK,
  VANITY_SOURCE
} from "./defaults.js";
import { SLAB_THICKNESS, TERRACE_FLOOR, BIDET_BOTTOM, COFFEE_TABLE_HEIGHT, SAUNA_TIER_RISE, SAUNA_UPPER_BENCH, HOOD_BOTTOM, HOOKS_LINE, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, WALL_CABINET_BOTTOM, FURNITURE_HEIGHTS } from "./heights.js";
import { STAIR_L_WIDTH } from "./stairs.js";
import { shapedTableSeats } from "./table.js";
import { BIDET_TYPES, DOOR_TYPES, FURNITURE_TYPES, PARTITION_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TOILET_TYPES, type FurnitureType, type RoomType } from "./types.js";
import { BASIN_SOURCE, BATH_SOURCE, CORNER_BASIN } from "./bath.js";
import { GLASS_PARTITION, LOW_PARTITION, PARTITION_SOURCE, PARTITION_WALL_HEIGHT, PARTITION_WAY, SLATS_PARTITION } from "./partition.js";
import { EDGE_PAST, EDGE_PAST_LOW, LOW_PIECE, WALK_THROUGH, WAYS_SOURCE } from "./ways.js";
import { COLUMN_SIZE, COLUMN_SOURCE } from "./column.js";
import { CORNER_UNIT_END, CORNER_UNIT_MIN, CORNER_UNIT_SOURCE } from "./corner-unit.js";
import { CUT_ENDS_SOURCE } from "./cut-ends.js";
import { CORNER_DESK, DESK_RETURN_DEPTH, DESK_SEAT_MIN, DESK_SOURCE } from "./desk.js";
import { COOKTOP_BEHIND, COOKTOP_LANDING, COOKTOP_SOURCE } from "./worktop.js";
import { ISLAND_MIN_BASE, ISLAND_OVERHANG, ISLAND_SOURCE, ISLAND_STOOL_SPACING, STOOL_REACH, STOOL_SEAT_HEIGHT } from "./island.js";
import { BASE_VERSION, SPEC_VERSION, SUPPORTED_VERSIONS } from "./version.js";

import { COMMANDS, PLOT_COMMANDS, VALUE_WORDS, parameterNames } from "./parser/parser.js";

// PlanDL's specification comes in three: the main specification, complete on its own, the list of checks, and the
// add-ons. A plan is JSON (PlanDL 1.0), and every rule and example here is written in its terms: keys "kind:name",
// lowercase parameters and words, a wall as the side of the space that holds it.
//
// The main specification has what an ordinary home is written with, in two texts. It names nothing that only an add-on
// explains, and no warning or advice code: every diagnostic says what to change, so a model learns of a problem from
// check itself. The two texts together (PLANDL_MAIN, `plandl spec --main`, spec/main.txt) are what a benchmark gives a
// model:
// - PLANDL_SPEC, published as spec.txt, is the language: every object and what it means.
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
// The tables are generated from the same constants the checker uses, so they cannot drift. The examples indented four
// spaces are JSON a plan holds, and the tests check each in a plan round it.

/** Where the guide is, for the language to point to. */
const GUIDE_REF = "the guide (plandl guide, or plandl.org/guide.txt)";

/** Where the add-ons are, without naming one: the main specification stands on its own. */
const ADDONS_REF = `Whatever else PlanDL can draw is in its add-on specification (plandl spec --addons, or
plandl.org/addons.txt): read that only when a brief asks for something the specification and the guide do not cover.`;

/** A kind or a type as a plan writes it. */
const lower = (word: string): string => word.toLowerCase();
const words = (list: readonly string[]): string => list.map(lower).join(", ");
const choices = (list: readonly string[]): string => list.map(lower).join("|");

const KINDS = new Set<string>([...COMMANDS, ...PLOT_COMMANDS]);
const VALUES = new Set<string>([...VALUE_WORDS, ...ROOM_TYPES, ...DOOR_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TOILET_TYPES, ...BIDET_TYPES, ...PARTITION_TYPES]);
let PARAMETERS: Set<string> | undefined;

/**
 * A text of the compiler's tables (a clearance's reason, a shape's rule) in a plan's terms: a parameter with its value
 * as JSON ("type":"coffee"), a parameter alone in quotes ("width"), a kind or a word lowercase (an oven, "round").
 */
function jsonTerms(text: string): string {
  PARAMETERS ??= new Set(parameterNames());
  // A length is a number of millimetres: 900mm is 900, 1.2m 1200.
  const length = (word: string): string | undefined => {
    const match = /^(\d+(?:\.\d+)?)(mm|cm|m)$/.exec(word);
    return match ? String(Number((Number(match[1]) * { mm: 1, cm: 10, m: 1000 }[match[2] as "mm" | "cm" | "m"]).toFixed(3))) : undefined;
  };
  const value = (word: string): string => (word === "TRUE" || word === "FALSE" || /^\d+$/.test(word) ? lower(word) : length(word) ?? (/^[A-Z][A-Z_]*$/.test(word) ? `"${lower(word)}"` : `"${word}"`));
  return text
    .replace(/\b([A-Z][A-Z_]*)=(\[[^\]]*\]|[A-Za-z0-9_.]+)?/g, (whole, key: string, given?: string) => {
      if (!PARAMETERS!.has(key)) return whole;
      if (given === undefined) return `"${lower(key)}"`;
      const json = given.startsWith("[") ? `[${given.slice(1, -1).split(",").map(value).join(",")}]` : value(given);
      return `"${lower(key)}":${json}`;
    })
    .replace(/\b[A-Z][A-Z_]+\b/g, (word) => (word === "WC" ? word : KINDS.has(word) || VALUES.has(word) ? lower(word) : PARAMETERS!.has(word) ? `"${lower(word)}"` : word));
}

/** The furniture tables' first column is as wide as the longest type's name. */
const TYPE_COLUMN = Math.max(...FURNITURE_TYPES.map((type) => type.length));

/** What the main specification lists: every type but the add-ons'. */
const MAIN_FURNITURE = FURNITURE_TYPES.filter((type) => !ADDON_FURNITURE.includes(type));
const MAIN_ROOM_TYPES = ROOM_TYPES.filter((type) => !ADDON_ROOM_TYPES.includes(type));
const MAIN_DOOR_TYPES = DOOR_TYPES.filter((type) => !ADDON_DOOR_TYPES.includes(type));

const furnitureTable = (types: readonly FurnitureType[]): string => types
  .map((type) => `  ${lower(type).padEnd(TYPE_COLUMN)} depth ${ROUND_PLANTS.includes(type) ? "= width" : `${String(FURNITURE_DEPTHS[type]).padStart(4)}mm`}  width ${jsonTerms(FURNITURE_TYPICAL_WIDTHS[type])}`)
  .join("\n");

const clearanceTable = (types: readonly FurnitureType[]): string => types
  .map((type) => `  ${lower(type).padEnd(TYPE_COLUMN)} ${String(FURNITURE_CLEARANCES[type].depth).padStart(4)}mm  ${jsonTerms(FURNITURE_CLEARANCES[type].reason)}`)
  .join("\n");

const wallTable = DEFAULT_DEFINITIONS
  .map((entry) => `  ${`"${lower(entry.name)}"`.padEnd(19)} ${String(entry.value).padStart(4)}${entry.unit}  ${entry.description}`)
  .join("\n");

const showerTable = SHOWER_SHAPES
  .map((shape) => `  ${`"${lower(shape)}"`.padEnd(11)} ${SHOWER_SHAPE_RULES[shape].width} x ${SHOWER_SHAPE_RULES[shape].depth}mm  ${jsonTerms(SHOWER_SHAPE_RULES[shape].reason)}; trays ${SHOWER_SHAPE_RULES[shape].sizes}`)
  .join("\n");

// Each typical size with the chairs it seats, worked out by the same rule the renderer and checker use.
const tableShapeTable = TABLE_SHAPES
  .map((shape) => {
    const sizes = TABLE_SHAPE_RULES[shape].sizes
      .map(([width, depth]) => `${depth ? `${width}x${depth}` : width}mm seats ${shapedTableSeats(width!, depth ?? width!, shape)}`)
      .join(", ");
    return `  ${`"${lower(shape)}"`.padEnd(7)} ${sizes}`;
  })
  .join("\n");

const roomRules = (types: readonly RoomType[]): string => types.map((type) => {
  const rules: string[] = [];
  if (HABITABLE_TYPES.includes(type)) rules.push("needs a window in an outer wall");
  const fixtures = REQUIRED_FIXTURES[type];
  if (fixtures) rules.push(`needs ${fixtures.map((options) => options.length > 1 ? `(${options.map(lower).join(" or ")})` : lower(options[0]!)).join(" and ")}`);
  const minimum = MINIMUM_SIZES[type];
  if (minimum) {
    const parts = [minimum.area > 0 ? `${minimum.area / 1e6}sqm` : "", `${minimum.width / 1000}m wide`, minimum.length ? `${minimum.length / 1000}m long` : ""].filter(Boolean);
    rules.push(`at least ${parts.join(" and ")}`);
  }
  if (type === "BEDROOM") rules.push(`with a bed ${DOUBLE_BED_WIDTH}mm+ wide or two beds, best ${BEDROOM_SIZES.double.area / 1e6}sqm and ${BEDROOM_SIZES.double.width / 1000}m wide (one ${BEDROOM_SIZES.double.main / 1000}m wide in a home with a kitchen)`);
  if (type === "BATHROOM") rules.push(`best ${BATHROOM_USUAL_WIDTH / 1000}m wide`);
  if (type === "SAUNA") rules.push("no window; its doors open outward; a shower in a space next to it");
  if (type === "GARAGE") rules.push(`a garage door ("type":"sectional", "roller" or "tilt") to the outside, at least ${GARAGE_DOOR_MIN_WIDTH}mm wide`);
  if (type === "CIRCULATION") rules.push(`counts toward the circulation share (warning above ${Math.round(CIRCULATION_LIMIT * 100)}%)`);
  return `  ${lower(type).padEnd(12)} ${rules.length > 0 ? rules.join("; ") : "no extra rules"}`;
}).join("\n");

const warningList = (part: "main" | AddonId): string => warningsOf(part).map(([code, description]) => `  ${code.padEnd(23)} ${ADVICE.has(code) ? "(advice) " : ""}${description}`).join("\n");

const LANGUAGE_INTRO = `PlanDL is an LLM-first language for floor plans on a rectangular grid, written as JSON. This specification is the language: every
object an ordinary home is written with and what it means. ${GUIDE_REF.charAt(0).toUpperCase()}${GUIDE_REF.slice(1)} goes with it:
the workflow, the commands, the standard sizes, each room type's rules, the clearances and what plandl check expects
of such a plan. Read both before writing a plan.
${ADDONS_REF}`;

const LANGUAGE = {
  version: `VERSION
- A plan is a JSON file named <name>.plandl.json: one object, its "version" first, then the plan under the key
  "plan:<name>":
    {"version":"${BASE_VERSION}","plan:House":{"grid":{"lines_x":[7000],"lines_y":[4000]},"room:Living":{"x":[0,1],"y":[0,1]}}}
- "version" is the oldest version that has all the plan uses: "${BASE_VERSION}", unless a part says it is newer. This
  compiler reads PlanDL ${SUPPORTED_VERSIONS.join(" and ")}. Errors: another (UNSUPPORTED_VERSION), a malformed one
  (INVALID_VERSION), one older than a part (VERSION_TOO_OLD). Without "version" it is ${BASE_VERSION}, with a warning.
- A file holds one plan: a second "plan:" key is an error.`,

  lexical: `KEYS, NESTING AND VALUES
- Every object of a plan is under a key "kind:name": "room:Kitchen", "door:Hall-Bath", "window:1". The kind says what
  it is, lowercase; the name tells it from the others. What a plan has once is under its kind alone: "grid",
  "default". So may the only object of a kind in the object that holds it: "bed" for a room's one bed, "bed:1" and
  "bed:2" for two. Spaces and storeys keep their names. A key written twice in one object is an error
  (DUPLICATE_KEY): JSON would keep only one of them.
- An object holds its parameters, lowercase keys with values ("width":900), and its parts, each under its own key.
  Nesting says what belongs to what: the plan holds its grid, its spaces and the doors and openings between
  them; a space (a room, terrace, stair or void) holds what is on its walls: its windows, its own doors and openings,
  and its furniture. Nothing else names the room or storey it is in. A parameter or part a kind does not take, or a
  value of the wrong type, is an error (SCHEMA) that lists what the object takes.
- A space or storey is referred to by its name, and its name is unique in the plan. It starts with
  a capital, then letters A to Z, digits, _ and dashes between them (MainBedroom, Bed-2), and is no word of the
  language in capitals, as OUTSIDE is. Other objects need a name only unique in the object that holds them: number them ("window:1",
  "window:2") or name a door by its two spaces ("door:Hall-Bath").
- Every length is a number of millimetres, with no unit: "width":900, "offset":2300. A length written as a string,
  "900mm", is an error (LENGTH_AS_STRING). Areas, which only plandl infer writes, are numbers of square metres
  ("area":12.25). Grid indices, counts and degrees are numbers too. A choice is a lowercase word ("bottom",
  "sliding"), yes is true, and several values are a list (["front","end"]).
- A length is negative only where it is measured back, towards lower x or y, as a gridline's "x" or "y" may be.
- "note":"text" may go on any object: a comment, kept with what it is about.
- "inferred":{...} on an object holds what the compiler computes for it, which plandl infer writes and check holds
  the plan to (see INFERENCE). Leave it out of a new plan.
- plandl writes a plan with no space after , or : and an object that has no parts on one line; any layout, and
  any order of keys, reads the same.`,

  definitions: `EVERY OBJECT
"key"? may be left out; a|b is a choice; side is "top", "bottom", "left", "right" or "diagonal"; i a grid index.
In the plan, once:
"grid":{"lines_x":[length,...],"lines_y":[length,...]}
"default":{"inner_thickness"?:length,"bearing_thickness"?:length,"outer_thickness"?:length}
In the plan:
"gridline:<name>":{"x"|"y":length,"from"?:i|name}
"bearing:<n>":{"x"?:[i,...],"y"?:[i,...]}
"storey:<name>":{"level":n,"label"?:text,"height"?:length, and its spaces, doors, openings and columns}
In the plan, or with storeys in a storey:
"room:<name>":{"x":[i,i],"y":[i,i],"type"?:type,"label"?:text,"merge"?:[name,...],"half"?:"bottom_left|bottom_right|top_left|top_right","overhang"?:true}
"terrace:<name>":{"x":[i,i],"y":[i,i],"label"?:text,"merge"?:[name,...]}
"stair:<name>":{"x":[i,i],"y":[i,i],"up":side,"shape"?:"straight|l|u|c","turn"?:"left|right","winders"?:true,"width"?:length,"first"|"last"?:length,"label"?:text}
"void:<name>":{"x":[i,i],"y":[i,i],"label"?:text}
"column:<n>":{"x":i,"y":i,"width"?:length,"depth"?:length,"shape"?:"round"}   ("x" or "y" in a bearing line)
"door:<name>", "opening:<name>":{"between":[from,into],"width":length,"side"?:side,"at"?:"start|center|end"}
In a room, terrace, stair or void, on its walls:
"window:<n>":{"wall":side,"offset":length,"width":length,"tall"?:true|"ceiling","curtains"?:true}
"door:<n>", "opening:<n>":{"wall":side,"offset":length,"width":length}
"<furniture>:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length,"rotate"?:degrees}
"partition:<n>":{"wall":side,"offset":length,"padding"?:length,"width"|"depth":length,"type"?:"glass|slats","height"?:length}   (in a room)
Doors, openings, windows and furniture take "clearance"?:length. A door, either way, also takes "type"?:"${choices(MAIN_DOOR_TYPES)}","leaves"?:1|2,"hinge"?:"left|right","slide"?:"start|end",
"opening"?:"inward|outward","glass"?:true,"entrance"?:true. Some furniture takes more:
"bed:<n>" ... "nightstands"?:"start|end|both","foot_bench"?:true
"desk:<n>" ... "type"?:"vanity","shape"?:"curved","corner"?:"start|end","return"?:length
"table:<n>" ... "shape"?:"rectangle|round|oval","chairs"?:["front|back|start|end",...] | "type"?:"coffee"
"sofa:<n>" ... "corner"|"chaise"?:"start|end|both","return"?:length|[start,end]
"cabinet:<n>", "sink:<n>" ... "corner"?:"start|end"
"wardrobe:<n>", "cabinet:<n>" ... "angled"|"rounded"?:"start|end|both"
"shower:<n>", "bathtub:<n>", "sink:<n>" ... "shape"?:"quadrant|pentagon","corner":"start|end"
"shower:<n>" ... "shape"?:"corner_entry","corner":"start|end" | "walk_in","entry":"start|end"
"island:<n>" ... "stools"?:"front|back","seats"?:n
"mirror:<n>" ... "tall"?:true
"toilet:<n>" ... "type"?:"${choices(TOILET_TYPES)}"
"bidet:<n>" ... "type"?:"${choices(BIDET_TYPES)}","boxed"?:true
"bench:<n>" ... "tiers"?:1|2|3`,

  gridRooms: `GRID AND ROOMS
- "grid" is the plan's one grid. There is always a grid line at 0; "lines_x" and "lines_y" list the lines after it,
  each its distance from line 0 in mm: [3000,6000,9000,12000] gives lines at 0, 3, 6, 9 and 12m. Lines must be above 0
  and strictly increase (GRID_LINE_ORDER), so 0 is never listed. A line measured from another is a gridline.
- Every line should be the edge of some room, terrace, stair or void; check warns about one that is not.
- A gridline adds one more line without renumbering the grid's: "gridline:Core":{"x":-1200,"from":2} is an x line
  1.2m before x line 2. "x" gives a line across x (upright on the drawing), "y" a level one. The length is measured
  from "from", positive towards higher x or y, negative towards lower; "from" is one of the grid's lines on that axis by
  its index, or another gridline's name, and without "from" it is line 0, so "x":10000 is at 10m and "x":-1500
  before line 0.
- A gridline takes no index: the grid's lines keep theirs, and "x", "y", a bearing line, a column and "from" name it
  where they would write an index, "x":[1,"Core"]. Adding a line to a finished plan is one gridline, with nothing else
  renumbered:
    "grid":{"lines_x":[4000,7000],"lines_y":[3000,6000]},
    "gridline:Core":{"x":-1200,"from":2},
    "room:Pantry":{"x":[1,"Core"],"y":[0,1]},
    "room:Closet":{"x":["Core",2],"y":[0,1]}
- A gridline's name is unique among gridlines. One where another line is, "from" a line on the other axis, or
  measured from itself through other gridlines, is an error. Gridlines are the plan's, never a storey's.
- A space's "x" and "y" are grid-line index ranges. Walls lie only on grid lines. x runs to the right and y runs up the
  drawing, so a room's top side is at its high y and its right side at its high x.
- Add a grid line wherever a wall should start or stop. A room can span several cells. A coarse grid forces every
  room in a row to the same depth; a finer grid lets each room have the size the brief asks for.
- Distinct spaces cannot overlap (ROOM_OVERLAP). Every cell inside the building should belong to a room.
- A terrace is an open space outside the walls: a patio, a path, or on an upper storey a balcony.`,

  names: `NAMES AND LABELS
- A space's or storey's name, in its key, is how it is referred to: in "between", "merge" and plandl compile --storey,
  and as Name.side for one of its walls.
- "label":"text" on a room, terrace, stair, void or storey is the text drawn on the plan instead of the name, and
  plandl check shows it beside the name: Main bedroom (MainBedroom). References always use the name:
    "room:MainBedroom":{"label":"Main bedroom","type":"bedroom","x":[0,2],"y":[0,1]},
    "door:Hall-MainBedroom":{"between":["Hall","MainBedroom"],"width":800}
- A merge member's label is not drawn, only the compound's.
- A name with a space in it ("room:Main bedroom") works, but check warns: write a bare name and a label.`,

  merge: `COMPOUND SPACES (MERGE)
- Each member of a compound is its own non-overlapping rectangle. The parent lists its members in "merge", and the
  walls between members are omitted. An L-shaped living room:
    "grid":{"lines_x":[3000,5000],"lines_y":[3000,4500]},
    "room:Nook":{"x":[1,2],"y":[1,2]},
    "room:Living":{"type":"living","x":[0,2],"y":[0,1],"merge":["Nook"]}
- Never draw the parent as a bounding box around its members: that is ROOM_OVERLAP.
- Rooms merge only rooms and terraces only terraces. A space has at most one parent; no cycles.
- A merged member keeps its own walls ("wall":"top" in Nook, Nook.top) and can have its own type (an open kitchen in a
  living room).
- A side of the parent ("wall":"left" in Living) is its members' walls on that side, laid end to end from the lowest
  or leftmost, and "offset" runs on from each to the next. In the member it counts from its own corner. A window, a door or an opening lies in the wall of one member:
  a "between" keeps to the named room's own part of the shared wall if it fits.`,

  half: `DIAGONAL WALLS (HALF)
- "half":"bottom_left" on a room keeps one triangle of its x/y rectangle: the one with its right angle at that
  corner. A diagonal wall runs between the other two corners. The rectangle may span several cells.
- The other half is outside (an outer diagonal), or a room with the opposite "half" and the same "x" and "y" (an inner
  diagonal). Nothing else may share the rectangle. Merge each half into the room it belongs to, so a wall runs at
  an angle between two rooms:
    "room:Bedroom":{"x":[0,1],"y":[0,1],"merge":["BedNook"]},
    "room:BedNook":{"x":[1,2],"y":[0,1],"half":"bottom_left"},
    "room:LivingNook":{"x":[1,2],"y":[0,1],"half":"top_right"},
    "room:Living":{"x":[0,2],"y":[1,2],"merge":["LivingNook"]}
- The diagonal is never bearing. It is the wall "diagonal" (BedNook.diagonal), and "offset" runs along its inner face
  from its end with the lower x. Its usable length is the hypotenuse of the two legs check lists as the inner size:
  3.8 x 2.85m gives 4.75m. Doors and openings go in either diagonal, windows in an outer one; "between" finds it like
  any shared wall, or name it with "side":"diagonal".
- Furniture stands only on straight walls (FURNITURE_ON_DIAGONAL). On a leg, its "depth" must fit the floor in front
  of it before the diagonal; FURNITURE_OUTSIDE_ROOM says how deep it can be there.
- "half" is for rooms only: not for terraces, stairs or voids.`,

  storeys: `STOREYS AND STAIRS
- A plan without storeys is one storey. For several floors, write each as "storey:Ground":{"level":0,"height":3000,...}
  in the plan, with its rooms, terraces, stairs, voids, columns, doors and openings in it. The grid, gridlines,
  "default" and bearing lines stay in the plan and apply to every storey.
- "level" says where a storey is: 0 at the ground, 1 above it, 2 above that.
- "height" is the floor-to-floor height (default ${DEFAULT_STOREY_HEIGHT / 1000}m).
- Names are unique across all storeys, so "between" never needs a storey.
- A stair is written once, in the storey it starts from, and rises to the next storey. It takes the same cells on
  both storeys: the flight below, the stairwell above. No other space uses them, except as said below. "up" is the
  direction you walk going up the first flight: "up":"left" puts the foot at the right end.
- "shape":"straight" (the default) is one flight filling the rectangle: foot at the end opposite "up", head at the
  "up" end.
- "shape":"u" is a half-turn stair: two flights side by side, each half the stair's width, and the turn across the up
  end as deep as a flight is wide. Foot and head are both at the end opposite "up": the foot on the first flight's
  half, the head on the other. "up":"right","shape":"u","turn":"right": foot at the left end of the top half, head at
  the left end of the bottom half. "turn" without "shape" means "u".
- "shape":"l" is a quarter-turn stair: the first flight runs toward "up" along one side, the second from its far
  corner along the up end, to the head in the other far corner. Each flight is "width" wide (default ${STAIR_L_WIDTH}mm).
  The rest of the rectangle, inside the L, is floor on both storeys.
  "up":"bottom","shape":"l","turn":"left": foot at the top end of the left side, turn in the bottom-left corner, head
  at the right end of the bottom side.
- "shape":"c" is an L that turns once more, in the other far corner: its third flight comes back along the other side,
  so the head is at the end opposite "up", facing it. "width" and the floor inside are as in an L.
  "up":"bottom","shape":"c","turn":"left": foot at the top end of the left side, turns in the bottom-left and
  bottom-right corners, head at the top end of the right side.
- "first" or "last" on a U or C is the length of that flight, without the turn, when it is the shorter of the two side
  by side; the other fills the rectangle. What is left in front of the short flight is floor on both storeys, where a
  room's door may open.
- "turn" is the way you turn between the flights. Each turn is a flat landing, or "winders":true for winder steps.
- Connect it in each storey, by the same name: at its foot on the lower one and at its head on the
  upper one, as "opening:Hall-Stair":{"between":["Hall","Stair"],"width":1000,"at":"end"}. Put each in
  the wall across the end of the flight, leaving ${STAIR_END_OPENING}mm or more of its width free: at a wall you step on or off sideways,
  also from the floor inside an L or C. Floor in front of a short flight, as deep as it is wide, is a landing: an
  opening onto it counts. An opening in the wall along a flight's side counts only with its middle within one
  tread of the first or last step.
- The compiler picks the steps: risers of ${STAIR_MIN_RISER}-${STAIR_MAX_RISER}mm and treads (goings) of at least ${STAIR_MIN_GOING}mm, with
  2 x riser + going closest to ${STAIR_STRIDE}mm. Winders take three risers per quarter turn where a landing takes one.
- Under a stair: on the storey it starts from, a room may take the stair's cells where its underside is ${HEADROOM_STORE}mm
  up or more (its landing and later flights, the high part of a straight one), as a WC, a store or part of
  a room. The grid needs a line there. With "stair:Stair":{"x":[0,2],"y":[1,2],
  "up":"top","shape":"u","turn":"right"} and x line 1 down its middle, "room:WC":{"type":"wc","x":[1,2],"y":[1,2]} is
  under the flight that comes back.
- Over a stair: upstairs a room may reach over the first steps where ${HEADROOM_STANDING / 1000}m is left between them and its floor's
  underside, ${SLAB_THICKNESS}mm down: 2 to 4 steps. A terrace, ${TERRACE_FLOOR}mm thick there: 2 or 3.
- Where a stair arrives, the next may start in its cells: with the same x, y, "shape", "up" and "turn", or any that
  leave ${HEADROOM_STANDING / 1000}m over the lower one's steps. No room goes under it.
- The floor inside an L or C, or in front of a short flight: a room may take its cells on either storey, a void
  upstairs. In front of the foot or head, such a room needs an opening to the stair.
- An "opening" between any of these rooms and the steps bares them, with a railing: no way through.
- A stair is circulation. Its floor area counts on its lower storey; the stairwell above has none.
- Each room on an upper storey stands over rooms or stairs of the storey below. Mark a room that projects beyond the
  storey below "overhang":true. A terrace on an upper storey is a balcony: no room below and not an entrance. Held by
  the house alone it reaches ${BALCONY_CANTILEVER}mm out; further out, it stands on columns below its outer corners.
- A void leaves out the floor above a room of the storey below (a double-height space). It has no floor area.
- Every storey but the entrance's is reached by stairs.`,

  saunas: `SAUNAS
- A room with "type":"sauna" is a sauna, with a bench and a heater (a sauna heater) inside:
    "room:Sauna":{
      "type":"sauna","x":[2,3],"y":[1,2],
      "bench":{"wall":"right","offset":0,"width":2000},
      "heater":{"wall":"right","offset":2150,"padding":100,"width":450}
    },
    "door:Sauna-Washroom":{"between":["Sauna","Washroom"],"width":700}
  Its bench has two tiers, ${defaultDepth("BENCH", 2)}mm deep (see FURNITURE). A sauna door opens outward, so list the sauna first
  in "between".`,

  roomTypes: `ROOM TYPES
- "type" says what a room is for: ${MAIN_ROOM_TYPES.map((type) => `"${lower(type)}"`).join(", ")}. A circulation room is
  a hall, landing or corridor.
- "type" is optional. check holds a typed room to its type's rules (the windows, fixtures and least size it needs,
  which ${GUIDE_REF} lists); an untyped room gets only the geometric checks.
- Merge members with the same type are one room: a bathroom and its bay. One of another type is checked on its own,
  but its fixtures may be anywhere in the merge.`,

  walls: `WALLS
- "default" sets the thickness of inner, bearing and outer walls for the whole building; ${GUIDE_REF} gives the
  defaults.
- "inner_thickness" <= "bearing_thickness" <= "outer_thickness", whether written or default (INVALID_THICKNESS_ORDER).
  A plan with thin outer walls lowers "bearing_thickness" too, even with no bearing lines.
- "bearing":{"x":[1],"y":[0,2]} marks whole grid lines as bearing: x lines upright on the drawing, y lines level.
- A column stands where x line "x" crosses y line "y", from floor to ceiling, and carries a bearing line: at least
  one of the two must be in a bearing (COLUMN_NOT_ON_BEARING_LINE). It is "width" along x by "depth" along y:
  ${COLUMN_SIZE}mm square unless written, "depth" being "width"; "shape":"round" is "width" across and takes no "depth". One
  column to a crossing. It suits an open room over a bearing line with no wall on it:
    "grid":{"lines_x":[4000,8000],"lines_y":[3000,6000]},
    "bearing":{"x":[1]},
    "room:Living":{"type":"living","x":[0,2],"y":[0,2]},
    "column":{"x":1,"y":1}
- A column stands as the walls do, on each axis by itself. On an outer edge (an outer wall, also one towards a
  terrace, or the open side of a terrace) its outer face lines up with the outer wall's outer face, whatever its size;
  at an outside corner both faces do. On any other line it is centred, as an inner wall is. Where a line is an outer
  edge on one side of the crossing only, the outer edge decides.
- In a wall a column is part of it: in an outer wall only what is deeper than the wall shows, inside. A room's sizes
  and area do not count it out. A grid line a column stands on counts as used.
- With storeys, a column goes in the storey it stands on, and a column above needs a column of its own.
- Inner and bearing walls are centered on their grid lines.
- An outer wall extends half the inner thickness inside, or half the bearing thickness on a bearing line.
  The rest extends outside: a 400mm outer wall with 100mm inner walls is 50mm inside the grid line and 350mm outside.
- A terrace has no walls. Its ground reaches past its grid lines by the same rule, so its edges line up with the
  building's outer faces. Each stretch of its edge goes by what lies beyond it: open ground or the outside, the outer
  wall's outer part past the grid line (350mm by default, 275mm on a bearing line), with the corner filled where two
  such edges meet; a wall of the building, that wall's outer face (the terrace butts it); another terrace or a
  "half" room's rectangle, the grid line itself. Where two terraces would reach into one corner, the lower one keeps
  it, or of two level ones the left.
- A terrace on its own on a 6 x 4m grid is 6.7 x 4.7m, the grid's outer dimensions. Its ground is what is drawn
  and what "inner_dimensions" and "area" measure. Furniture on it stands from the edge of its ground, as in a
  room from the walls' inner faces: "padding" from the edge (at the house, the wall's outer face), "offset" from the
  corner where that edge starts.`,

  partitions: `PARTITIONS
- A partition is a wall that stands inside a room without dividing it: at the end of a wardrobe, between a shower and a
  toilet, behind a bed. It takes no grid line, and the room stays one room with one area. A wall that closes off
  a room is on a grid line.
- It is written in its room and placed as furniture is. Write the length it runs: "depth" when it stands out from its
  wall, "width" when it runs along it, held off it by "padding". The other is its thickness, unless written: an
  inner wall's, for "type":"glass" ${GLASS_PARTITION}mm, for "type":"slats" (upright battens) ${SLATS_PARTITION}mm. It reaches the ceiling unless
  "height" is written, takes no door and carries nothing. In Bedroom, Bath and Living:
    "partition:1":{"wall":"top","offset":2200,"depth":600},
    "partition:2":{"wall":"top","offset":900,"padding":1500,"width":2400}
    "partition":{"wall":"top","offset":1000,"depth":1000,"type":"glass"}
    "partition":{"wall":"right","offset":1800,"depth":2600,"height":1100}`,

  wallCoordinates: `WALL COORDINATES
- An object in a space stands on one of its walls: "wall":"top", "bottom", "left" or "right" (or "diagonal" for a
  "half" room), its side as drawn. Sides are not compass directions, so a plan can be turned to suit where it stands
  without renaming anything. Elsewhere, and in messages, a wall is Name.side: Kitchen.top. A piece on a stair's wall
  on the storey it rises to goes in that storey, with "wall":"Stair.right".
- "offset" runs along the inner face of that wall from its lowest x or y end, which is the inside corner, not the grid
  line. With 100mm inner walls, a room between grid lines x=0 and x=4m has its inner faces at 50mm and 3950mm, so its
  top and bottom walls are 3.9m long and "offset":0 is at 50mm. The usable length of each wall is the room's
  "inner_dimensions".
- Things on perpendicular walls meet in the corner: in a kitchen, a cabinet at offset 0 on its bottom wall and a fridge
  at offset 0 on its left wall overlap unless one starts beyond the other's depth.`,

  doors: `DOORS, OPENINGS, AND WINDOWS
- A door between two spaces is the plan's (or its storey's), written once and named by the two:
  "door:Hall-Bed1":{"between":["Hall","Bed1"],"width":800}. The compiler finds the wall Hall and Bed1 share,
  places the door "at":"start" (the default: 100mm from the low x or y end of the stretch free on both its faces),
  "center" or "end", hinges it on the corner side, and swings it into the second space (Bed1). List the hall first so
  doors open into rooms. Written in a room it is an error (DOOR_IN_ROOM), which says where it goes.
- "outside" names the exterior: "door:outside-Hall":{"between":["outside","Hall"],"width":900} is an entrance
  that swings into Hall.
- When the two spaces share more than one wall (always true for "outside"), "side" picks the side of the space the
  door opens into: "side":"bottom". Without it the longest shared stretch is used.
- "opening:Kitchen-Dining":{"between":["Kitchen","Dining"],"width":1200} is a doorless opening on the shared wall.
  Onto a stair or a void it reaches the ceiling. Upstairs a railing closes it, but for a stair's head: no
  way in. Such openings that meet at a corner, each as wide as its wall is clear, leave no post there.
- A door can also be written in a space, on its wall, like a window: "door":{"wall":"bottom","offset":300,
  "width":900} in Hall. There "hinge" is "left" or "right" as seen from inside the space, and "opening" is
  "inward" (the default) or "outward" for that space: an inward door on Hall's right wall swings into Hall. A door in
  an inner wall belongs to both rooms: write it in one, never in both.
- A door's "width" is the structural opening in the wall. A ${DOOR_FRAME}mm frame (jamb) stands on each side of it, so the
  leaf is "width" - ${2 * DOOR_FRAME}mm wide and ${DOOR_LEAF_THICKNESS}mm thick: usually an 826mm leaf in about 926mm.
- "leaves":2 is a double door: a pair of leaves, one hinged on each jamb, each half as wide and sweeping its own,
  smaller quarter circle. A pair takes no "hinge". Pairs are 1.2-1.7m wide.
- A door is "type":"hinged" by default.
- "type":"sliding" hangs on the face of the wall and slides along it; "type":"pocket" slides into the wall. Neither
  swings, so they take no "hinge" and sweep no floor, but they need free wall beside the opening as long as the leaf
  is wide, and the leaf is as wide as the opening ("width"). "slide":"start" or "end" is the end of the wall it slides
  toward to open: start the low x or y end (offset 0), end the high one, as for "at". Without "slide" it is the end
  with more free wall. "opening" on a sliding door is the side of the wall its leaf hangs on, "inward" (the default)
  for the space it is written in, or the second of "between"; a pocket door takes no "opening". "leaves":2 slides
  half the door each way, with no "slide":
    "door:Hall-Pantry":{"between":["Hall","Pantry"],"width":800,"type":"pocket","slide":"end"},
    "door:Hall-Living":{"between":["Hall","Living"],"width":1600,"at":"center","type":"sliding","leaves":2}
- Windows go in outer walls: walls to "outside" or to a terrace.
- "entrance":true on a door marks the main entrance, one in a building, to "outside" or an open terrace. Write it when
  several doors lead out.
- "glass":true makes a door of any type glass, a frame round a pane. In an outer wall it serves a room as a window does.
- A window never opens. What opens is a door. "tall":true takes a window's glass down to the floor,
  with no sill; its head stays level with the doors'. "tall":"ceiling" takes it from the floor up to the ceiling.
- A door that lies wholly inside a window on the same wall is set into it: the glass goes on beside the door, and
  over it when the window is "tall":"ceiling". Write both, each with its own "offset" and "width". The door may be
  glass or solid, hinged, a pair or sliding (its leaf runs along the glass beside it), and a window may hold several.
  In Hall:
    "window":{"wall":"bottom","offset":400,"width":2400,"tall":"ceiling"},
    "door":{"wall":"bottom","offset":1100,"width":1000,"glass":true}
- Above the first storey, a tall window or a door with no floor outside it has a guard across it outside (a Juliet
  balcony). Such a door is no way in or out. With a terrace outside, it leads onto a balcony.
- A French window is a door with "glass":true (and "leaves":2 for a pair), with a window round it for "curtains". A
  window takes no "opening", "leaves" or "hinge".
- "curtains":true on a window hangs curtains in front of it. They take ${CURTAIN_DEPTH}mm from the inner wall face and run
  ${CURTAIN_STACK}mm past each side of the window (as far as the wall goes).
- "clearance" on a door, opening or window sets the depth of the floor kept free in front of it (0 for none);
  ${GUIDE_REF} gives the standard clearances.`,

  furniture: `FURNITURE
- Furniture kinds: ${words(MAIN_FURNITURE)}.
- A piece is written in its room: "sofa":{"wall":"left","offset":200,"width":2200}. "padding" is the
  gap from the inner wall face. "width" runs along the wall and "depth" extends into the room.
- "depth" is optional: each kind has a standard depth, listed in ${GUIDE_REF}. Furniture must fit on one wall
  segment and inside the room.
  In a compound room it may stand across into the other members (a sofa on the open kitchen's far wall, standing
  in the living room), always on the compound's floor. Where its wall steps, a piece may run on past the end
  of one member's wall, across the step, with its "padding" from the wall it starts on.
- "rotate" turns a loose piece, as an armchair facing out of a corner, about its middle: whole degrees clockwise as
  drawn, 0 to 359. The other numbers place it square to its wall first, then its corners swing out: at 45 an armchair
  850mm square needs "padding" 180, and "offset" 180 in a corner. Its clearance turns with it. What is hung, piped or
  built in (a mirror, a sink, an oven, a heater) takes none. In Living:
    "armchair":{"wall":"left","offset":300,"padding":300,"width":850,"rotate":15}
- Start is the end of a piece at the low x or y end of its wall, end the other one.
- "clearance" sets the depth of the floor the piece keeps free round it (0 for none); without it the piece keeps
  its kind's standard clearance, from ${GUIDE_REF}.
- A bed's "nightstands" puts a ${NIGHTSTAND_WIDTH}mm wide, ${NIGHTSTAND_DEPTH}mm deep nightstand beside the headboard at "start", "end" or
  "both", on the wall beyond the bed's own "width" and "offset", where they must fit. "foot_bench":true puts a bench
  across its foot, ${FOOT_BENCH_DEPTH}mm deep and ${FOOT_BENCH_INSET}mm shorter than the bed is wide, always centred on it: write no bench for it. Both are
  part of the bed.
- A cot, a baby's crib, has a long side on its wall, or stands end-on with "width":700,"depth":1250. With a long side
  right against a bed's side ("padding" takes it past a nightstand) it is a bedside cot, reached from the bed.
- A sofa with "corner":"start" or "end" is an L-shaped corner sofa: "width" is its whole length on the wall, "depth"
  the seat, and at that end a second seated side runs "return" (default ${SOFA_RETURNS.CORNER}mm) from the wall. "chaise" instead adds a
  chaise longue there, "return" default ${SOFA_RETURNS.CHAISE}mm. Put a corner sofa's corner end in the room's corner. A side at both
  ends makes a U: "both", or a "corner" at one end and a "chaise" at the other, "return" one length or [start,end].
  Between them it needs ${SOFA_INSIDE}mm, so "width" is at least twice "depth" and ${SOFA_INSIDE}mm; keep that floor clear, and ${FURNITURE_CLEARANCES.SOFA.depth}mm
  before the open side to get in. Only a coffee table stands inside:
    "sofa":{"wall":"top","offset":800,"width":3300,"corner":"start","chaise":"end","return":[1900,1600]}
- A table's "chairs" lists the sides chairs stand on: "front" (away from the wall), "back" (toward it), "start",
  "end"; [] for none. Without it, chairs stand on the front and back, one per ${TABLE_CHAIR_SPACING}mm of width, and at both ends of
  a table at least ${TABLE_END_CHAIR_DEPTH}mm deep. Leave "back" out to stand a table against its wall; in Kitchen:
    "table":{"wall":"top","offset":1200,"width":1200,"chairs":["front","start","end"]}
- "shape":"round" is a round top "width" across; "depth" is "width", and a different "depth" is an error.
  "shape":"oval" is a stadium "width" long and "depth" deep (default ${OVAL_TABLE_DEPTH}mm): two half circles
  joined by straight sides. "width" must be longer than "depth", so an oval runs along its wall. Chairs face the
  middle, spaced round the edge, one per ${TABLE_CHAIR_SPACING}mm of it: all round by default, one facing front on a round table and
  one at each end of an oval (an oval always seats an even number). "chairs"
  works as for a rectangle and spreads the chairs evenly over the sides it names; in Nook:
    "table":{"wall":"bottom","offset":1700,"width":900,"shape":"round","chairs":["front","start","end"]}
- A table with "type":"coffee" is a coffee table, a low one for a sofa: ${COFFEE_TABLE_HEIGHT}mm high where other tables are
  ${FURNITURE_HEIGHTS.TABLE}mm, and without chairs, so "chairs" naming a side is an error. "depth", unless written, is ${COFFEE_TABLE.depth}mm, for
  an oval too, and "width" for a round one. "width" is about two-thirds of the sofa's: 900-1400mm, round 700-1000mm
  across, oval 1100-1800mm. Place it from the sofa's wall, "padding" the sofa's "padding" and "depth" and 300-450mm
  more; in Living:
    "sofa":{"wall":"top","offset":1000,"width":2200},
    "table":{"wall":"top","offset":1400,"padding":1300,"width":1400,"type":"coffee"}
- A desk with "type":"vanity" is a vanity desk (a make-up desk, a dressing table), for a bedroom or a dressing room:
  one object for the desk, the mirror on it and its chair. "width" is 800-1200mm, "depth", unless written,
  ${VANITY_DESK.depth}mm. Its oval mirror stands in the middle of its back, facing the chair, ${VANITY_DESK.mirror.width}mm wide (at most
  ${VANITY_DESK.mirror.share * 100}% of "width") and ${VANITY_DESK.mirror.bottom} to ${VANITY_DESK.mirror.top}mm up, so write no mirror for it. A bathroom vanity is a sink, with a
  cabinet round it if wanted. In Bedroom:
    "desk":{"wall":"top","offset":3200,"width":1000,"type":"vanity"}
- A desk with "corner" and "return" is L-shaped, as a corner sofa is: at that end a second top, ${DESK_RETURN_DEPTH}mm deep, runs
  "return" from the wall, along the next wall or out into the room. The chair is at the long top, which keeps
  ${DESK_SEAT_MIN}mm or more beside the second. "corner" without "return" is a corner desk, across the room's corner: "width"
  along its wall and "depth", the same unless written, along the other, each at least ${CORNER_DESK.min}mm, its chair facing the
  corner. "shape":"curved" hollows the edge one sits at, on any desk: the front of a straight or a vanity desk, a
  corner desk's cut, an L's inner corner. A vanity desk takes no "corner". In Study:
    "desk:1":{"wall":"top","offset":0,"width":1600,"corner":"start","return":1400},
    "desk:2":{"wall":"bottom","offset":2300,"width":1200,"corner":"end","shape":"curved"}
- An island is a kitchen island standing free of its wall (give it "padding"). "stools":"front" or "back" puts
  counter stools along that long side: front away from its wall, back toward it, one per ${ISLAND_STOOL_SPACING}mm of width, or
  "seats":n of them. "width" x "depth" is the worktop; it overhangs the base ${ISLAND_OVERHANG}mm on the stools' side for knees.
  The seats are ${STOOL_SEAT_HEIGHT}mm high and the stools reach ${STOOL_REACH}mm out from the worktop; in Kitchen:
    "island":{"wall":"left","offset":1500,"padding":1600,"width":1800,"stools":"front"}
- A cooktop is a hob alone, usually 600mm wide; an oven is a cooker with its hob on top, or a built-in oven without
  one where the same open space has a cooktop. A sink or cooktop wholly inside a cabinet or an island, written on the
  same wall, is set into its worktop: the two do not overlap, and the floor in front of the unit
  serves it. Give it the island's "padding" or a little more; in an island it is used
  from the side away from the stools, or the long side it is nearer to. On its own either is a base unit. In Kitchen:
    "cabinet":{"wall":"top","offset":0,"width":3200},
    "sink":{"wall":"top","offset":300,"width":800},
    "cooktop:1":{"wall":"top","offset":2000,"width":600},
    "island":{"wall":"top","offset":500,"padding":1600,"width":2400,"stools":"front"},
    "cooktop:2":{"wall":"top","offset":1400,"padding":1600,"width":600}
- A cabinet or sink with "corner":"start" or "end" stands across the room's corner at that end of its wall, a base
  unit between the runs on both walls; neither is set into the other. "width" runs from the corner along its wall and
  "depth", the same unless written, along the other, each at least ${CORNER_UNIT_MIN}mm; its ends are ${CORNER_UNIT_END}mm deep. The units
  beside it start past it. In Kitchen:
    "sink":{"wall":"top","offset":0,"width":900,"corner":"start"},
    "cabinet":{"wall":"top","offset":900,"width":2300}
- A wardrobe or a cabinet by a door may have its end cut back, so the door's leaf and people get past: "angled":"start",
  "end" or "both" cuts the front corner of that end off at 45 degrees, half the depth each way, with a door on the cut;
  "rounded" rounds it as much, with open shelves. Each end is cut one way, and a "corner" cabinet at none. In Bedroom:
    "wardrobe":{"wall":"right","offset":0,"width":1800,"angled":"end"}
- A shower without a shape is a tray with its door along the front. "shape":"quadrant" (a curved door),
  "pentagon" (a door on the diagonal) and "corner_entry" (two sliding doors meeting at the outer corner) stand in a
  room corner, entered across it: "corner" is the end in it, so write offset 0 for "start", or the wall's length less
  "width" for "end", with no "padding". "width" x "depth" is the tray; write "depth" for an offset tray (a quadrant
  1200mm wide and 800mm deep). "shape":"walk_in" has a fixed screen along its front, open at the "entry" end.
- A bathtub without a shape is rectangular, its long side on its wall. "quadrant" (a curved front) and "pentagon" (a
  straight one across the corner) are corner baths, "corner" the end in the room's corner, as a shower's. "width" x
  "depth" is the rectangle round it; "depth" is "width" unless written, for an offset bath. In Bath:
    "bathtub:1":{"wall":"top","offset":0,"width":1400,"shape":"quadrant","corner":"start"},
    "bathtub:2":{"wall":"top","offset":1200,"width":1500,"depth":1000,"shape":"quadrant","corner":"end"}
- A sink takes these shapes too, a corner hand basin, ${CORNER_BASIN.min}-${CORNER_BASIN.max}mm along each wall, 400mm in a small WC. In WC:
    "sink":{"wall":"bottom","offset":0,"width":400,"shape":"quadrant","corner":"start"}
- A toilet with "type":"squat" is a squat pan (an Asian or Turkish toilet) set in the floor, its hooded end toward the
  wall, with a footrest on each side and a flush cistern high on the wall; "seated" is the default.
  "width" is the pan's, about ${SQUAT_TOILET.width}mm; "depth", as for a seated toilet ${FURNITURE_DEPTHS.TOILET}mm, takes the pan and the drain and pipe
  behind it. Either is the toilet a WC needs. The floor kept clear is ${SQUAT_TOILET_CLEARANCE.minWidth}mm wide, centred on the pan, from the wall
  to ${SQUAT_TOILET_CLEARANCE.depth}mm in front of it. In WC:
    "toilet":{"wall":"top","offset":175,"width":450,"type":"squat"}
- A bidet stands on its own foot, its tap at the back and its rim ${FURNITURE_HEIGHTS.BIDET}mm up, usually beside the toilet.
  "type":"wall_hung" hangs it on its wall, ${BIDET_BOTTOM}mm clear of the floor; "floor_standing" is the default. "width" is
  about ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm; "depth", unless written, is ${FURNITURE_DEPTHS.BIDET}mm, or ${BIDET.hungDepth}mm for a wall-hung one.
  "boxed":true puts a box behind a wall-hung bidet, like a wall-hung toilet's, to line the two up, ${BIDET.frame.depth}mm deep,
  ${BIDET.frame.width}mm wide and ${BIDET.frame.height}mm high. "depth" counts the box and is then ${defaultDepth("BIDET", 1, { bidetType: "WALL_HUNG", boxed: true })}mm. Both kinds keep the same floor clear, and neither is the
  toilet a WC needs. In Bath, then in Ensuite:
    "bidet":{"wall":"top","offset":1830,"width":360},
    "toilet":{"wall":"top","offset":2450,"width":500}
    "bidet:2":{"wall":"left","offset":1200,"width":360,"type":"wall_hung","boxed":true}
- An armchair is a single seat; a lounger is a sun lounger for a terrace, its backrest against the wall.
- Hooks are a row of coat hooks on a board, hung on the wall with the hooks ${HOOKS_LINE}mm up; "depth" is the board and
  hooks. A shoe_bench is a seat over open shoe shelves. A ${UNDER_HOOKS.map(lower).join(" or ")} may stand under hooks on the same wall;
  any other piece under them overlaps them. In Hall:
    "hooks":{"wall":"left","offset":300,"width":1000},
    "shoe_bench":{"wall":"left","offset":300,"width":1000}
- A wall_cabinet is a run of kitchen wall units (upper cabinets), hung ${WALL_CABINET_BOTTOM}mm up (550mm over the
  worktop) to ${FURNITURE_HEIGHTS.WALL_CABINET}mm, ${FURNITURE_DEPTHS.WALL_CABINET}mm deep. A hood is a chimney cooker hood over an oven's hob or a cooktop: its canopy
  ${HOOD_BOTTOM}mm up (650mm over the hob), ${FURNITURE_DEPTHS.HOOD}mm deep, its chimney up to the ceiling. Neither takes floor, so they hang
  over the base units, the sink and the oven on the same wall. In Kitchen:
    "cabinet:1":{"wall":"top","offset":0,"width":1200},
    "oven":{"wall":"top","offset":1200,"width":600},
    "cabinet:2":{"wall":"top","offset":1800,"width":1200},
    "wall_cabinet:1":{"wall":"top","offset":0,"width":1050},
    "hood":{"wall":"top","offset":1050,"width":900},
    "wall_cabinet:2":{"wall":"top","offset":1950,"width":1050}
  They overlap only tall furniture (${words(TALL_FURNITURE)}) and each other. Neither hangs in front of a window
  on its wall: stop the run at the window's edge.
- A mirror hangs on the wall, ${FURNITURE_DEPTHS.MIRROR}mm deep with its frame, its glass ${MIRROR_BOTTOM}mm up to ${FURNITURE_HEIGHTS.MIRROR}mm. It takes no floor, so it
  hangs over a sink, a cabinet or a desk on the same wall; "width" is about the sink's. "tall":true makes a
  full-length mirror, ${MIRROR_TALL_BOTTOM}mm to ${MIRROR_TALL_TOP}mm up, 400-600mm wide, with nothing standing within 300mm in front of it.
  In Bathroom, then in Hall:
    "sink":{"wall":"left","offset":200,"width":600,"depth":450},
    "mirror:1":{"wall":"left","offset":200,"width":600}
    "mirror:2":{"wall":"right","offset":1200,"width":500,"tall":true}
  A mirror hangs indoors, in any room.
- A bench is a slatted bench, in a hall or on a terrace, its seat ${FURNITURE_HEIGHTS.BENCH}mm up. In a sauna it has ${SAUNA_BENCH.tiers} tiers unless "tiers" says
  otherwise: an upper bench against the wall, ${SAUNA_UPPER_BENCH[2]}mm up where the heat is, and a lower bench in front of it, ${SAUNA_UPPER_BENCH[2]! - SAUNA_TIER_RISE}mm up,
  for the feet and to climb up by. "tiers":3 adds a footstep in front (the
  tiers ${SAUNA_UPPER_BENCH[3]}, ${SAUNA_UPPER_BENCH[3]! - SAUNA_TIER_RISE} and ${SAUNA_UPPER_BENCH[3]! - 2 * SAUNA_TIER_RISE}mm up, for a taller sauna); "tiers":1 is a single bench, the default anywhere else.
  "depth" covers every tier: the lower bench takes ${SAUNA_BENCH.lower[0]}mm, a footstep ${SAUNA_BENCH.lower[1]}mm, and the upper bench the rest, at
  least ${SAUNA_BENCH.upperMin}mm; in a shallower bench the lower tiers give way, down to ${SAUNA_BENCH.lowerMin}mm each. Without "depth" a bench is ${defaultDepth("BENCH", 1)}mm deep in one tier,
  ${defaultDepth("BENCH", 2)}mm in two, ${defaultDepth("BENCH", 3)}mm in three. The ceiling is best 1.1-1.2m above the upper bench. A heater is a
  sauna heater (see SAUNAS). In Sauna:
    "bench":{"wall":"right","offset":0,"width":2000,"tiers":3}`
};

export const PLANDL_SPEC = `PlanDL ${SPEC_VERSION}\n\n${LANGUAGE_INTRO}\n\n${Object.values(LANGUAGE).join("\n\n")}\n`;

const GUIDE_INTRO = `This guide goes with the PlanDL language specification (plandl spec, or plandl.org/spec.txt), which says what each
object of a plan means. The guide says how to write a good plan and what plandl check expects of one: the workflow,
the commands, the defaults and standard sizes, each room type's rules, the clearances, inference and what check reports.
${ADDONS_REF}`;

const GUIDE = {
  workflow: `WORKFLOW
1. List the rooms the brief needs, with a type and a target area for each.
2. Write {"version":"${BASE_VERSION}","plan:House":{...}} and its "grid": choose grid lines so each room is a rectangle
   of cells; add lines where room sizes differ.
3. Connect the rooms with doors "between" them, starting with an entrance from "outside" into a hall or living room.
4. Add windows on outer walls, then furniture away from door swings and out of each other's clearances.
5. Run plandl check and fix every warning. Run plandl infer to read areas and access.
6. Run plandl png and look: proportions, door swings, furniture. Edit and check again.
To change a plan, write only a patch (section changes).
With storeys, plan the ground storey first, place the stair where it is free on both,
then write the upper one over the rooms below, starting with a landing at the stair's head.
Every diagnostic gives its line, column and JSON Pointer and what to change, with numbers. Fix errors first.`,

  changes: `CHANGING A PLAN
To change a plan, write only the change: a JSON Merge Patch (RFC 7396), the part of the plan that changes, applied
with plandl apply <file> <patch>, or with --changes <patch> on check, png and the other commands.
- A patch has the plan's shape with only the keys that change: {"plan:House":{"room:Living":{...}}}. Objects
  merge key by key, any other value (a string, a number, a list) replaces the one there, and null removes the key and
  all it holds.
- A key the plan does not have adds that object. A key it has changes the parameters the patch gives and keeps the
  others: "door:Hall-Bath":{"width":900} widens the door. A list is replaced whole: write all of "x":[0,3].
- To move an object to another room, or rename it, remove its key with null and write it under its new key. Removing
  a room keeps what names it (a door "between" it and another, a "merge"): remove or change those too.
- plandl apply prints the changed plan, or writes it with --write or -o, and lists on stderr what the patch did,
  object by object, each by its JSON Pointer: added, removed, or changed with the parameters it changed, as
  changed /plan:House/door:Hall-Bath (width). Read the list: a new object under a taken key is merged into
  the old one. It refuses a changed plan with errors unless --force. The changed plan is checked as any plan is.
For example, two armchairs for the sofa, a wider bathroom door and a window in the bathroom:
{"plan:House":{
  "room:Living":{
    "sofa":null,
    "armchair:1":{"wall":"left","offset":200,"width":800},
    "armchair:2":{"wall":"left","offset":1200,"width":800}
  },
  "door:Hall-Bath":{"width":900},
  "room:Bath":{"window":{"wall":"bottom","offset":600,"width":600}}
}}`,

  commands: `COMMANDS
Run them with npx -y plandl <command> (Node.js 20 or newer), or install the plandl npm package.
plandl check <file> [--json] [--strict] [--quiet] [--units metric|us]   (lint is the same command; exit 0 valid, 1 errors or --strict warnings, 2 bad arguments)
plandl infer <file> [--write | -o file]   (writes what it computes into each object's "inferred")
plandl apply <file> <patch> [--write | -o file] [--force]   (- for stdin; prints the changed plan and lists what changed; refuses errors unless --force)
plandl compile <file> [--output file.svg] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate 90|180|270] [--mirror] [--units metric|us]   (storeys side by side unless --storey; --units us labels in ft² and feet and inches)
plandl png <file> [-o file.png] [--width px | --scale n]   (writes <file>.png, 1600px wide by default; takes compile's other flags too)
plandl publish <file> [--force] [--json]   (stores the plan on plandl.com and prints its editor link, https://plandl.com/edit#<id>; anyone with the link can read it; refuses errors unless --force)
plandl orient <file> [--rotate 90|180|270] [--mirror] [--write | -o file]   (the plan turned: "top" stays the wall drawn on top; "inferred" is dropped)
plandl describe <file>   (the resolved plan as JSON)
plandl schema   (the JSON Schema of a plan)
plandl defaults [--json]   (the default wall thicknesses)
plandl spec [<section> | --section <section>] [--main | --addons | --all]   (the core, which ends with an index of sections; a section by its id; --main the main specification, the language and this guide; --addons the index of the add-ons, with --all all of them; --all everything)
plandl guide [<section> | --section <section>] [--all]   (the index of this guide's sections; a section; --all this whole guide)
plandl version   (the CLI's version and the spec's)
- --changes <patch> on any command that reads a plan applies that JSON Merge Patch to it first (section changes).
- A diagnostic is file:line:column, its severity and code, "at" the JSON Pointer of the object it is about, and what
  to change: plan.plandl.json:9:7: error FURNITURE_OUTSIDE_WALL at /plan:House/room:Living/sofa:1: ...
- --grid draws the grid lines with the distances between them, along the top and down the left, and the overall
  size of the house, outer wall to outer wall.
  --grid-labels numbers draws them with their indices instead, the numbers "x":[..] and "y":[..] use, and a
  gridline's name. --clearances shades every clearance: furniture amber, doors and openings green, windows blue.
- --issues marks on the drawing where each warning of plandl check is, in red with a number, and prints the warnings with
  the same numbers (on stderr). If you can see images, look at plandl png <file> --issues after a check with warnings,
  before you move anything. A filled area is where things clash, or the part that is missing or too small; a
  dashed outline is what the warning is about. On an invalid plan it marks the errors. check --json gives
  the same places as data: a warning's place has its storey, areas
  and outlines, each a ring of {x, y} points in mm from the grid's bottom-left corner; number is its number on the
  drawing, and problem groups warnings that one change fixes.`,

  defaults: `DEFAULTS
- Walls, unless "default" sets them:
${wallTable}
  A default outer wall is 50mm inside its grid line and 350mm outside.
- Furniture kinds, standard depths (used when "depth" is not written), and typical widths:
${furnitureTable(MAIN_FURNITURE)}
- Round and oval tables, typical sizes and the chairs each seats:
${tableShapeTable}`,

  roomTypes: `ROOM TYPES
Typed rooms get these checks; untyped rooms get only geometric checks.
${roomRules(MAIN_ROOM_TYPES)}
- A habitable room (living, kitchen, dining, bedroom, office) needs a window, or a door with "glass":true, in an outer
  wall.
- Every room needs a door or opening, and the plan needs a door to "outside". A typed room should not be entered only
  through a bathroom, WC, kitchen or bedroom, but a bedroom may through its walk-in wardrobe (a storage room), and a
  bathroom or WC should not open off a kitchen.
- A bed or cot belongs in a bedroom, wet fixtures (toilet, bidet, shower, bathtub) in a bathroom or WC, a heater in a sauna,
  and nowhere else.
- Plan the way in from the front door. The living room and the kitchen are not ${DAY_ROOM_DEPTH} or more doorways deeper than the
  nearest bedroom. Advice: the stair, and a bedroom or bathroom while other bedrooms have a hall, are better not
  entered only through a living, dining or kitchen room. A habitable or circulation room has a way in from
  inside the house, not only doors to the outside or a terrace.
- A door from a circulation room swings into the room it leads to, not into the hall, unless the hall is reached only
  through that room. A WC's, store's, sauna's or utility room's may open into the hall, and a bathroom's where it leaves
  ${HALL_PASS_MIN}mm of it and crosses no other door. No door swings within ${STAIR_FOOT_CLEAR}mm of a stair's first step.
- A hall at least twice as long as it is wide does not run on past its last door, more than ${DEAD_END_LIMIT}mm and more than it
  is wide, to an end with no door, window or furniture: give that floor to a room.
- In a home with a kitchen, ${FAMILY_BEDROOMS}+ bedrooms and furniture need somewhere to eat (a dining room, a table, or an island
  with "stools"), and a storey with ${FEW_BATHROOMS_BEDROOMS}+ bedrooms has two bathrooms, one with 2+ at least one.
  A home has a bathroom or a WC.
- An upstairs bathroom or WC has a bathroom, WC, kitchen, utility room or a room with a sink, washer, dishwasher or wet
  fixture within ${WET_STACK_REACH}mm below it, for its drains.`,

  columns: `COLUMNS AND BEARING WALLS
- A column is as solid as a wall: no furniture stands on one, and none stands in a clearance or a landing, in a door,
  opening or window, or where a sliding or pocket leaf runs. The warning gives the "offset" that clears it. A ${COLUMN_SIZE}mm
  column stands 75mm out of a 100mm inner wall on each side, so a piece in the corner beside one starts at
  "offset":75. In an outer wall it is out of the way unless it is deeper than the wall.
- It stands in or on the edge of a room, a terrace or a void, never inside a stair.
- On an upper storey it stands over a column, a bearing wall or an outer wall of the storey below.
  In a double-height room, write it on both storeys, the upper one in the void.
- A bearing wall of an upper storey has a wall under it, or a column under each of its ends.`,

  partitions: `PARTITION RULES
- A partition is as solid as a wall, a glass, slatted or low one too: furniture may touch it, not overlap it, and none
  stands in a clearance, a landing or a door's swing, or across a door, opening or window. One up to
  ${LOW_PARTITION}mm high may stand before a window that is not "tall".
- It leaves a way ${PARTITION_WAY}mm wide or more between the parts of its room. A solid or glass one ${PARTITION_WALL_HEIGHT}mm high or more makes a corner
  for a corner shower or bath, and a shower has no glass of its own along it.
- A piece with its back to a partition is written from the same wall, its "padding" to the partition's far face.`,

  stairs: `STAIRS
- A flight needs at least ${STAIR_MIN_WIDTH}mm clear width, so a half-turn stair at least ${STAIR_MIN_WIDTH * 2 / 1000}m wide. Treads (goings) are at least
  ${STAIR_MIN_GOING}mm and risers at most ${STAIR_MAX_RISER}mm.
- A straight flight for a 3m storey needs a run of about 3.1m; an L, U or C the same length of flights in all, plus the
  turns. Winders shorten the flights.
- Under a stair the ceiling runs ${STAIR_DEPTH}mm below the flight's nosings, highest at its head, and ${STAIR_DEPTH}mm below a landing's
  top: 1.2m up halfway in a 3m storey. Keep ${HEADROOM_STANDING / 1000}m over a door, a hall and where someone stands at a
  piece, ${HEADROOM_SEATED / 1000}m over a toilet, sink or seat: the door at the high end, the toilet's back at the low end. A wardrobe is
  cut to fit. A "type":"storage" room and its door may be lower. Elsewhere, floor under ${HEADROOM_SEATED / 1000}m high does not count toward
  a room's least size, and wants something on it.`,

  saunas: `SAUNA RULES
- A sauna needs a bench and a heater and no window. Its door opens outward, out of the sauna, and a space next to it,
  through its doors, has a shower. The heater keeps its safety distance free in front (${HEATER_SAFETY_DISTANCE}mm; "clearance" from
  the heater's manual): no tier of a bench there.`,

  doors: `DOORS AND WINDOWS
- Leave the floor a door leaf sweeps clear: a door of "width" W sweeps a quarter circle of radius W - ${2 * DOOR_FRAME}mm (its leaf) on
  the side it opens to; each leaf of a pair ("leaves":2) sweeps half that radius. Two doors may not swing into the same
  floor.
- A hinged door between two rooms does not stand open in front of another doorway: within ${LEAF_BEFORE_DOORWAY}mm of its wall and
  over more than half of it. The warning says when the other "hinge" clears it. A door to the outside or a terrace is
  shut behind you, so it does not count.
- Without "hinge" a door hangs from the left, or (with "between") the end of the shared stretch it is placed at; but a
  door whose handle comes within ${DOOR_CORNER_GAP}mm of a wall on the side it opens to hangs from that side, so that open, its leaf
  folds back flat against the wall, when it swings clear of everything there. A "hinge" written the other way gets a
  warning.
- A balcony reaching more than ${BALCONY_CANTILEVER}mm out from the house needs a room of the storey below or a column under its
  outer part; the warning writes the columns.
- A sliding or pocket door of "width" W has W of free wall on the side it slides to, or W/2 on each side with
  "leaves":2, before the wall ends, another wall meets it, or another door, opening or window (the warning says which
  end has room or where to move the door). Nothing stands or hangs within ${SLIDING_DOOR_REACH}mm of the wall where a sliding leaf
  runs. Both keep the landing on each side, as any door.
- A pocket door is cut into a wall at least ${POCKET_MIN_WALL}mm thick, never a bearing or an outer one, which would have to
  span the opening and the pocket: use "type":"sliding" there.
- Nothing has its pipes (${words(PIPED_FURNITURE)}) or its screws (${words(SCREWED_FURNITURE)}) in the wall a pocket
  leaf slides into, on either side of it (the warning gives the "offset" that clears it). Furniture that only stands
  there, and a mirror, are fine.
- A window goes in an outer wall, never between two rooms. A door or opening lies in the wall of one room,
  never across the walls of two.
- A door set into a window may not stick out past the window's end; the warning gives the "offset"
  or "width" that fits it. The door keeps its landing and swing, and the window its clearance beside the door only.
- Above the first storey, a door with no floor outside opens inward, never outward into the guard.
- Curtains keep their floor free of furniture: a desk or counter under a curtained window needs "padding" of at least
  ${CURTAIN_DEPTH}mm.`,

  furniture: `FURNITURE
- A wardrobe is never less than ${WARDROBE_MIN_DEPTH}mm deep (${WARDROBE_RAIL_DEPTH}mm in a storage room); ${FURNITURE_DEPTHS.WARDROBE}mm is usual. Run a wardrobe near a side wall right to it,
  never less than ${WARDROBE_WALL_GAP}mm short of it. So do kitchen units and a washer among them: no slot under ${UNIT_GAP}mm to a wall, a
  wardrobe or the next unit, but up to ${FRIDGE_AIR}mm by a fridge for air.
- A quadrant, pentagon or corner_entry shower stands in a room corner, and so do a quadrant or pentagon bath or basin and a
  "corner" cabinet, sink or desk (not an L): the message gives the "offset" that puts it there.
- An island with "stools" is at least ${ISLAND_OVERHANG + ISLAND_MIN_BASE}mm deep; the default ${FURNITURE_DEPTHS.ISLAND}mm leaves a 600mm base. "seats":n asks n x
  ${ISLAND_STOOL_SPACING}mm of width. Seat the side away from the kitchen run.
- A tv_stand keeps a ${FURNITURE_CLEARANCES.TV_STAND.depth}mm viewing zone in front; seat a sofa facing it about 2-3m from the screen: on the
  opposite wall, or on the same side with "padding" so it stands free.
- Hooks keep ${FURNITURE_CLEARANCES.HOOKS.depth}mm in front for the coats and someone taking one, and block a window like tall furniture.
- A sink or cooktop set into the worktop of a cabinet or island lies wholly in it; for one half in, the warning gives
  the "offset" and "padding" that set it in. A cooktop has at least ${COOKTOP_LANDING.narrow}mm of worktop on one side and ${COOKTOP_LANDING.wide}mm on the
  other, to put hot pans down and keep clear of a sink, tall units and walls, and on an island at least ${COOKTOP_BEHIND}mm behind
  its glass; the units beside it count as long as they touch. It never stands under a window on its wall: put the sink
  there. Fixed glass, written with "clearance":0, is no window to open.
- A wall_cabinet and a hood are served by the work aisle of the units they hang over.
  A hood hangs over the whole width of an oven or cooktop on its wall (the message gives the "offset" and "width" that
  centre it), and neither hangs in front of a window on its wall. Doors still sweep and land under them, and curtains
  still hang there.
- A mirror overlaps only tall furniture and other hung pieces; a "tall":true
  one comes down to ${MIRROR_TALL_BOTTOM}mm, so a piece within 300mm in front hides it. It never hangs in front of a window, or across
  a door or opening, on its wall; the message gives the offsets that move it clear.
- The mirror of a vanity desk hides a mirror on the wall behind it, and covers the glass of a window it stands
  within 300mm of, so stand the desk beside a window, not under it.
- A toilet's activity space is ${FURNITURE_CLEARANCES.TOILET.minWidth}mm wide, centred on it, wider than the toilet: no side wall cuts it off, and
  the warning gives the "offset" that centres it. A squat toilet keeps that width beside the pan too.
- A bidet is sat astride, so it keeps ${FURNITURE_CLEARANCES.BIDET.minWidth}mm clear, centred on it, from its wall to ${FURNITURE_CLEARANCES.BIDET.depth}mm in front: a ${FURNITURE_DEFAULT_WIDTHS.BIDET}mm one stands at
  least ${(FURNITURE_CLEARANCES.BIDET.minWidth! - FURNITURE_DEFAULT_WIDTHS.BIDET) / 2}mm from a side wall and from the toilet, basin or bath beside it; the warnings give the
  "offset". With "boxed":true it is at least
  ${BIDET.frame.depth + BIDET.hungMin}mm deep: the ${BIDET.frame.depth}mm box and ${BIDET.hungMin}mm of bidet.
- A bench in tiers takes at least ${SAUNA_BENCH.upperMin}mm for the upper bench and ${SAUNA_BENCH.lowerMin}mm for each tier in front of it, and keeps
  ${FURNITURE_CLEARANCES.BENCH.depth}mm clear in front of its lowest tier: where the room is too shallow for that, the warning says how deep it
  may be, or how many tiers fit.
- A bed's nightstands and bench count as part of it: the clearance at its foot starts from the bench. Advice: a cot
  stands ${COT_WINDOW_GAP}mm or more from any window, out of the sun and of reach of blind cords.`,

  clearances: `CLEARANCES
- A clearance is floor that must stay free for something to be used: the work aisle in front of a counter, room to
  pull out a chair, the landing at a door. No other furniture may stand in one, and it may not run
  into a wall. Clearances may overlap: one aisle serves the counters on both sides of it. A clearance ends at a wall:
  what stands behind it is not in it, except straight through an opening.
- Each furniture kind has a standard clearance, measured from its footprint (for a table and a desk, from the top):
${clearanceTable(MAIN_FURNITURE)}
- A shaped shower keeps a smaller activity space in front of its entry instead of a strip along its whole front
  (width x depth; "clearance" sets the depth). ${SHOWER_SHAPE_SOURCE}.
${showerTable}
- An "angled" end keeps its piece's clearance before the cut too, unless a wall stands nearer that end.
- Where two sides that meet at a corner both have a clearance, the corner between them is clear too, as deep as
  both, measured straight to the item: round the foot of a double bed, but not at a table's corners.
- A table's sides with chairs keep ${FURNITURE_CLEARANCES.TABLE.depth}mm; its sides without keep a ${FURNITURE_CLEARANCES.TABLE.walkway}mm walkway, or nothing
  where a wall is nearer than that ("padding" behind the table, the free wall beyond an end). A round or oval table
  keeps a ring round its top instead, as deep beside each side as that side's clearance; beside a side with none, the
  ring stops level with the top, so a round table may stand against its wall.
- A rectangular table's side without chairs may be pushed against another piece (within ${TABLE_PUSHED_AGAINST}mm), such as the end of
  an island. A coffee table may stand in front of a tv_stand, and in front of a sofa or armchair at least
  ${COFFEE_TABLE_GAP}mm from it, or right beside it if no side is over ${SIDE_TABLE_MAX}mm. A table with "chairs":[] may too, but it is ${FURNITURE_HEIGHTS.TABLE}mm high.
- Of some clearances a part of the width is enough, anywhere along it: ${BENCH_ACCESS_WIDTH}mm of a sauna bench, ${DESK_ACCESS_WIDTH}mm of a desk
  (a corner desk: or a way out along either wall),
  ${DOUBLE_BED_ACCESS_WIDTH}mm of each side of a double bed, a way ${PASSAGE_LANE}mm wide straight through a door's landing.
- A single bed ("width" under ${DOUBLE_BED_WIDTH}mm) may have a wall or a wardrobe at its foot and its other side,
  and a desk beside the rest of its clear one.
- A seat may stand at a bed's foot, and a tv_stand ${TV_BED_CLEARANCE}mm from it.
- Stand a bed's head against a wall without a window: one that runs across its width there is advice to move it.
- Plan the whole depth. check warns behind a table's chairs only under ${SEATED_PASS_MIN}mm, or ${CHAIR_PULL_OUT}mm to a wall; beside a bed under
  ${BED_SIDE_WALL_MIN}mm to a wall; before kitchen units where a dining table's top is within ${KITCHEN_CLEARANCE}mm or its chairs ${CHAIR_PULL_OUT}mm.
- Leave a way from the front door, or the stairs, to every door, every piece and each side of a table with chairs:
  ${WALK_THROUGH}mm wide. check warns where the only way is a gap under ${EDGE_PAST}mm, or ${EDGE_PAST_LOW}mm beside a sofa, an armchair or a piece up to ${LOW_PIECE}mm
  high. Chairs are pushed in; a coffee table is not in the way.
- What pokes into a piece's clearance no wider than ${CLEARANCE_CORNER.width}mm and at least ${CLEARANCE_CORNER.gap}mm away is walked round: no warning.
- Kitchen units (cabinet, sink, oven, cooktop, fridge, dishwasher, washer) on perpendicular walls meet in the corner of
  an L and do not block each other's clearance; nor do two wardrobes (an L of rails in a walk-in wardrobe). Units
  facing each other across a galley do: keep 1m between them.
- A door and an opening keep a landing ${PASSAGE_CLEARANCE}mm deep on each side that has a space, as wide as the opening, or for a
  hinged door as its leaf ("width" - ${2 * DOOR_FRAME}mm).
  On the side a hinged door swings into, the landing is at least as deep as the leaf is wide, so it covers the swing.
- A window keeps ${WINDOW_CLEARANCE}mm in front of it free of tall furniture (${words(TALL_FURNITURE)}), to let in light and reach it.
  Low furniture such as a desk, a bed or a sofa may stand under a window, and before a tall one.
- ${WALL_HUNG.filter((type) => type !== "MIRROR").map(lower).join(" and ")} hang on the wall and take no floor: they may hang in any piece's clearance or a window's, but not in a
  door's landing. A mirror, flat on the wall, blocks no clearance at all.
- "clearance" overrides the depth on every side and corner the item has one; "clearance":0 turns it off.`,

  inference: `INFERENCE
- plandl infer writes into each object's "inferred" what the compiler computes for it: the grid's "outer_dimensions",
  "outer_area", "perimeter", and with storeys "total_area"; a storey's "elevation" and "area"; a room's
  "inner_dimensions", "area" and "access" (the spaces reached through its doors and openings); a stair's
  "inner_dimensions", "risers", "riser", "going" (tread depth), "flights" (lengths) and "access"; a void's "inner_dimensions"
  and "area"; a door's and an opening's "connects" and "swings_into", and with "between" also "wall", "offset",
  "hinge", "opening" and "slide" (those you left out); a piece of furniture's "depth". Its lengths are millimetres and its areas square
  metres: "inferred":{"inner_dimensions":[3500,3500],"area":12.25,"access":["Hall"]}.
- A terrace's "area" is its ground's: past its grid lines on its open edges, up to the house wall. Terraces, voids and
  stairwells are not in the net area, a storey's "area" or "total_area".
- A space that merges others has no "inner_dimensions", and its "area" is the whole compound's. "access" leaves out
  the space's own compound: [] for a member with no door of its own.
- "outer_dimensions" is the size of the house: the rectangle round its outer walls' outer faces, on all storeys,
  without its terraces and porches. "outer_area" and "perimeter" are that rectangle's. A plan with no outer walls (a
  terrace alone) is measured over its whole grid.
- check compares the "inferred" values you write with the computed ones and warns where they differ. Write the
  "area" you expect of a room to catch a wrong picture of the plan.`,

  checks: `WHAT CHECK VERIFIES
plandl check reports three kinds of diagnostic. Each says what to change, with numbers, and often the JSON to write
instead.
- Errors reject the plan: it cannot be read or built as written, such as JSON that does not parse, a key a kind does
  not take, an unknown name, spaces that overlap, or a piece that does not fit its wall or room. Fix them first.
- Warnings leave the plan valid but mark what an architect would redline: a rule of this guide not met.
- Advice, listed after the warnings, also leaves it valid: a matter of judgement, such as a small double bedroom.
check --strict exits with an error when there are warnings; advice never fails it. check also prints which checks ran,
in part or not, and why, then a room table with type, inner size, area, access and windows, and the circulation share;
with storeys, also each space's storey and each storey's net area. check --units us gives its sizes in feet and inches
and its areas in ft²; diagnostics stay in the plan's metric units.
Every error, warning and advice is listed with what it means in the section checks (plandl spec checks, or
plandl.org/spec/checks.txt).`,

  sources: `SOURCES
- Bedrooms: ${jsonTerms(BEDROOM_SOURCE)}.
- Under a stair: ${jsonTerms(HEADROOM_SOURCE)}.
- Kitchen wall units and hoods: ${jsonTerms(WALL_UNITS_SOURCE)}.
- Mirrors: ${jsonTerms(MIRROR_SOURCE)}.
- Vanity desks: ${jsonTerms(VANITY_SOURCE)}.
- L-shaped desks: ${DESK_SOURCE}.
- Squat toilets: ${jsonTerms(SQUAT_TOILET_SOURCE)}.
- Bidets: ${jsonTerms(BIDET_SOURCE).replace(" (bidet)", "")}.
- Saunas: ${jsonTerms(SAUNA_SOURCE)}.
- Sliding and pocket doors: ${jsonTerms(SLIDING_DOOR_SOURCE)}.
- What a pocket door's wall holds: ${jsonTerms(POCKET_WALL_SOURCE)}.
- Kitchen islands: ${jsonTerms(ISLAND_SOURCE)}.
- Cooktops: ${jsonTerms(COOKTOP_SOURCE)}.
- Corner units: ${CORNER_UNIT_SOURCE}.
- U-shaped sofas: 2300-4300mm wide (Wayfair), one 3350 x 1660mm (Lowe's).
- Angled ends: ${CUT_ENDS_SOURCE}.
- Corner basins: ${BASIN_SOURCE}.
- Corner baths: ${jsonTerms(BATH_SOURCE)}.
- Columns: ${jsonTerms(COLUMN_SOURCE)}.
- Partitions: ${jsonTerms(PARTITION_SOURCE)}.
- Ways: ${WAYS_SOURCE}.`
};

export const PLANDL_GUIDE = `PlanDL ${SPEC_VERSION} guide\n\n${GUIDE_INTRO}\n\n${Object.values(GUIDE).join("\n\n")}\n`;

const CHECKS_INTRO = `This is everything plandl check reports on a plan written with the main specification (plandl spec --main): the
errors, then every warning and advice by its code, with what it means. Each add-on lists the warnings it adds, or adds
to, in its own chapter (plandl spec --addons).`;

const CHECKS = {
  errors: `ERRORS
Errors reject the plan. The JSON first, before the compiler reads it: text that is not JSON (NOT_JSON), JSON that
stops (JSON_SYNTAX, at the line and column where it does) or is not an object (NOT_A_PLAN), a key written twice in one
object (DUPLICATE_KEY), a key, parameter or value a kind does not take (SCHEMA, which lists what it takes), a door or
opening "between" two spaces written in a room (DOOR_IN_ROOM, which says where it goes), no plan (NO_PLAN) or
a second one with no plot to build it on (SEVERAL_PLANS), a second plot (SEVERAL_PLOTS), and an option key that
names an option's group wrongly (OPTION_GROUP). Then the plan: a "version" this compiler does not read, unknown names
and walls, the grid, overlapping spaces, rooms with no interior, furniture and openings that do not fit their wall or
room, "between" spaces that share no wall or too little wall, and a second door marked "entrance":true
(SEVERAL_ENTRANCES). With storeys also: spaces outside the storeys, names reused across storeys, a door "between"
spaces on another storey, a stair on the top storey, a void on the first storey, and rooms in the cells of a stair
arriving from below or under one where it is too low. Stairs and voids need storeys.`,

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

/** An add-on's chapter: its objects and rules, then what the compiler's tables say of its types and its warnings. */
function chapter(id: AddonId): string {
  const { heading, lines, text, furniture, roomTypes, sources } = ADDONS[id];
  const warnings = warningList(id);
  return [
    `ADD-ON: ${heading}`,
    ...lines,
    text,
    ...(roomTypes ? [`- The room type's rules:\n${roomRules(roomTypes)}`] : []),
    ...(furniture ? [`- Standard depths (used when "depth" is not written) and typical widths:\n${furnitureTable(furniture)}`, `- Standard clearances:\n${clearanceTable(furniture)}`] : []),
    ...(warnings ? [`- Warnings it adds, or adds to:\n${warnings}`] : []),
    ...(sources ? [`- Sources:\n${sources.map((source) => `  ${source}.`).join("\n")}`] : [])
  ].join("\n");
}

const ADDONS_INTRO = `These are PlanDL's add-ons: what the language has beyond its main specification (plandl spec --main, or
plandl.org/spec.txt and plandl.org/guide.txt), which an ordinary home does without. Each chapter is complete on top of
the main specification: its objects, what they mean, its sizes, clearances and warnings. Every compiler reads them, and
a plan needs nothing to turn them on.`;

/** The add-on specification, published as addons.txt. */
export const PLANDL_ADDONS = `PlanDL ${SPEC_VERSION} add-ons\n\n${ADDONS_INTRO}\n\n${(Object.keys(ADDONS) as AddonId[]).map(chapter).join("\n\n")}\n`;

// The specification in sections, for agents that read it a part at a time: `plandl spec` prints the core, which ends
// with an index of the sections, and `plandl spec <section>` prints one (plandl.com's MCP server serves the same).
// The sections divide the language, the guide, the checks and the add-ons between them, each block (a heading and its
// text) in exactly one section and unchanged, so the core and the sections lose nothing of spec.txt, guide.txt,
// PLANDL_CHECKS and addons.txt. A topic's language and its guide rules share one section: the stair rules and the stair
// checks come together. Ids are stable: agents, skills and plandl.com name them, so add a section rather than rename
// one.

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
  section("syntax", "Syntax and every object", "keys, nesting, values, every object and its parameters (in the core)",
    [LANGUAGE.version, LANGUAGE.lexical, LANGUAGE.definitions]),
  section("grid", "Grid, rooms and names", "the grid's lines and indices, gridlines, spaces as cells, names and labels",
    [LANGUAGE.gridRooms, LANGUAGE.names]),
  section("walls", "Walls and wall coordinates", "wall thicknesses, bearing lines, columns, partitions, a terrace's ground, \"offset\"",
    [LANGUAGE.walls, LANGUAGE.partitions, LANGUAGE.wallCoordinates], [GUIDE.columns, GUIDE.partitions]),
  section("doors-windows", "Doors, openings and windows", "doors of each type, openings, windows, curtains",
    [LANGUAGE.doors], [GUIDE.doors]),
  section("furniture", "Furniture", "each kind's parameters: beds, sofas, tables, kitchens",
    [LANGUAGE.furniture], [GUIDE.furniture]),
  section("room-types", "Room types", "\"type\" and each type's rules: windows, fixtures, least sizes, access",
    [LANGUAGE.roomTypes], [GUIDE.roomTypes]),
  section("defaults", "Defaults and standard sizes", "default walls; each furniture kind's standard depth and typical widths",
    [], [GUIDE.defaults]),
  section("clearances", "Clearances", "the floor each piece, door and window keeps free, and how it is counted",
    [], [GUIDE.clearances]),
  section("merge", "Compound spaces (merge)", "L-shaped and other compound rooms built from rectangles",
    [LANGUAGE.merge]),
  section("diagonal-walls", "Diagonal walls (half)", "rooms cut on the diagonal, and what goes on a diagonal wall",
    [LANGUAGE.half]),
  section("storeys-stairs", "Storeys and stairs", "storeys, voids, basements, spiral and outside stairs",
    [LANGUAGE.storeys], [GUIDE.stairs], ["basements", "openStairs"]),
  section("roofs", "Roofs, covered terraces, outside steps, railings and walls", "pitch, gables, attics, covered terraces, outside steps, railings, walls",
    [], [], ["roofs", "coveredTerraces", "terraceEdges"]),
  section("carports-garages-saunas-pools", "Garages and saunas", "saunas; add-on: garages and cars (carports, pools: sites)",
    [LANGUAGE.saunas], [GUIDE.saunas], ["cars"]),
  section("fireplaces-chimneys", "Fireplaces, chimneys and vent channels", "fireplaces, stoves, chimneys and vent channels",
    [], [], ["fireplaces"]),
  section("indoor-plants", "Indoor plants and flowers", "potted plants, planters, flowers on a table",
    [], [], ["indoorPlants"]),
  section("gardens", "Plots: land, fence, paths, garden", "a plot's fence, gates, paths, plants; a planted courtyard",
    [], [], ["plots"]),
  section("apartments", "Apartments", "one home in a building of many",
    [], [], ["apartments"]),
  section("sites", "Buildings, carports, pools on a plot", "buildings on a plot, each built to a plan; carports, pools",
    [], [], ["buildings"]),
  section("options", "Options", "alternatives a reader picks",
    [], [], ["options"]),
  section("workflow", "Workflow", "the steps from a brief to a checked plan (in the core)",
    [], [GUIDE.workflow]),
  section("changes", "Changing a plan", "a JSON Merge Patch of what changes",
    [], [GUIDE.changes]),
  section("commands", "Commands", "every command and option, and how a diagnostic reads",
    [], [GUIDE.commands]),
  section("inference", "Inference", "what plandl infer writes in \"inferred\", and how areas are counted",
    [], [GUIDE.inference]),
  section("checks", "What check verifies", "every error, warning and advice by its code, but the add-ons'",
    [], [GUIDE.checks], [], [CHECKS.errors, CHECKS.warnings]),
  section("sources", "Sources", "the standards behind the sizes and rules",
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
const depthList = MAIN_FURNITURE.map((type) => `${lower(type)} ${FURNITURE_DEPTHS[type]}`).join(", ");
const clearanceList = MAIN_FURNITURE.map((type) => `${lower(type)} ${FURNITURE_CLEARANCES[type].depth}`).join(", ");

/** A small plan that passes plandl check --strict, as plandl writes it; the tests hold it to both. */
export const CORE_EXAMPLE = `{
  "version":"${BASE_VERSION}",
  "plan:House":{
    "grid":{"lines_x":[4100,5400,7200],"lines_y":[3000,6000]},
    "room:Bedroom":{
      "type":"bedroom",
      "x":[0,1],
      "y":[0,1],
      "window":{"wall":"bottom","offset":2300,"width":1000},
      "bed":{"wall":"left","offset":650,"width":1600,"nightstands":"both"},
      "wardrobe":{"wall":"right","offset":0,"width":1600}
    },
    "room:Hall":{"type":"circulation","x":[1,2],"y":[0,1]},
    "room:Bath":{
      "type":"bathroom",
      "x":[2,3],
      "y":[0,1],
      "shower":{"wall":"top","offset":0,"width":900},
      "sink":{"wall":"right","offset":1200,"width":600},
      "toilet":{"wall":"right","offset":300,"width":500}
    },
    "room:Living":{
      "type":"living",
      "x":[0,2],
      "y":[1,2],
      "window":{"wall":"top","offset":1500,"width":2000},
      "sofa":{"wall":"left","offset":200,"padding":100,"width":2200},
      "tv_stand":{"wall":"right","offset":1400,"width":1400}
    },
    "room:Kitchen":{
      "type":"kitchen",
      "x":[2,3],
      "y":[1,2],
      "window":{"wall":"right","offset":1000,"width":1000},
      "sink":{"wall":"top","offset":0,"width":800},
      "oven":{"wall":"top","offset":800,"width":600},
      "fridge":{"wall":"right","offset":0,"width":600}
    },
    "door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":1000,"at":"center"},
    "door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"at":"end"},
    "door:Hall-Bath":{"between":["Hall","Bath"],"width":800},
    "opening:Hall-Living":{"between":["Hall","Living"],"width":1000,"at":"center"},
    "opening:Living-Kitchen":{"between":["Living","Kitchen"],"width":1200,"at":"start"}
  }
}
`;

/**
 * The core, printed by `plandl spec`: enough to write a simple valid plan (the syntax, every object, the essentials of
 * grid, walls, doors, windows, furniture and room types, an example and the workflow), then the index of sections.
 */
export const PLANDL_CORE = `PlanDL ${SPEC_VERSION} core

PlanDL is an LLM-first language for floor plans on a grid, in JSON. This core ends with an index of sections;
add-on ones go beyond a home. The main specification is plandl.org/spec.txt and guide.txt, the add-ons addons.txt.

SYNTAX
- A plan is a .plandl.json file, {"version":"${BASE_VERSION}","plan:House":{...}}, of objects under keys "kind:name"
  ("room:Kitchen", "bed:1"), and "grid" and "default"; the only one of a kind in its object may be bare, "bed".
  Parameters are lowercase keys.
- The plan holds the grid, the spaces and the doors and openings between them; a space holds what is on its
  walls (windows, its own doors, furniture), each with "wall" a side of that space.
- Lengths are numbers of millimetres, never strings with a unit; grid indices numbers, choices lowercase words, yes true.
- "note" is a comment on any object. Leave "inferred", the facts plandl infer writes, out of a new plan.

${LANGUAGE.definitions}
Room types: ${words(MAIN_ROOM_TYPES)}.

GRID AND ROOMS
- "grid":{"lines_x":[4000,7000],"lines_y":[3000,6000]} puts grid lines at 0 and at each distance from it, ascending.
  "x" and "y" are grid-line indices: 0 is the line at 0, so "x":[0,1] runs from 0 to 4m.
- "gridline:Core":{"x":-1200,"from":2} adds a line 1.2m before x line 2, renumbering nothing: "Core" is its index.
- x runs to the right and y up the drawing: a room's top side is at its high y, its right side at its high x.
- "x":[i,j],"y":[k,l] is a rectangle of cells. Walls lie only on grid lines, so add a line wherever a wall starts or
  stops. Spaces may not overlap, every cell inside the building belongs to a room, and every grid line should be the
  edge of some space.
- A name starts with a capital (MainBedroom, Bed-2) and is unique; "label":"Main bedroom" is drawn instead.
- An L-shaped room is rectangles joined with "merge" (section merge). A terrace is open ground outside the walls.
- A partition is a wall inside a room that does not divide it, "depth" long out from its wall or "width" along it.

WALLS AND OFFSETS
- Inner walls are ${wall("INNER_THICKNESS")}mm, centred on their grid line. Outer walls are ${wall("OUTER_THICKNESS")}mm: ${wall("INNER_THICKNESS") / 2}mm inside the grid line, the
  rest outside. So a room is ${wall("INNER_THICKNESS")}mm smaller inside than its grid span each way: "x":[0,1] on lines 0 and 4m is 3.9m
  inside. plandl check prints each room's inner size.
- "wall":"top" ("bottom", "left", "right") is a side of the space the object is in; elsewhere it is Kitchen.top.
  "offset" runs along its inner face from the end with the lower x or y: 0 is the inside corner. Pieces on two walls
  that meet share the corner, so they overlap unless one starts past the other's depth.

DOORS, OPENINGS AND WINDOWS
- "door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800}, in the plan, goes in the wall the two share
  and swings into the second, so list the hall first. "at":"start" (default, 100mm from the wall's low
  end), "center" or "end" places it. An opening has no door.
- "outside" is the exterior: {"between":["outside","Hall"],"side":"bottom"...} is an entrance. "side" picks the
  second space's wall when the two share more than one. Every room needs a door or opening, the plan an entrance.
  Mark the main one of several "entrance":true.
- A door's "width" is the opening in the wall: its leaf is "width" - ${2 * DOOR_FRAME}mm and sweeps a quarter circle that wide,
  which furniture must keep out of. Entrances are 900-1000mm, room doors 800-900mm. "leaves":2 is a double door;
  "type":"sliding" slides along the wall, "pocket" into it.
- "window":{"wall":"top","offset":1500,"width":2000} in a room goes in an outer wall (to "outside" or a terrace),
  never between rooms. It never opens. "glass":true makes a door glass, a window in an
  outer wall. A door inside a window is set into it. "tall":true takes a window down to the floor,
  "ceiling" to the ceiling too.

FURNITURE
- In its room, "width" runs along the wall from "offset", "depth" out into the room, and "padding" is a gap from the
  wall. "rotate":45 then turns a loose piece clockwise about its middle. It must fit on its wall and in its room.
- Standard depths in mm, used without "depth": ${depthList}.
- Each piece keeps a clearance, floor in front of it that nothing else stands on and no wall cuts;
  clearances may overlap. Depths in mm: ${clearanceList}.
  Doors and openings keep a landing ${PASSAGE_CLEARANCE}mm deep on each side. A window keeps ${WINDOW_CLEARANCE}mm in front free of tall
  furniture (${words(TALL_FURNITURE)}).
  A double bed keeps it at the foot and both sides, a single bed or cot on one side, a table all round.
- "nightstands":"both" adds a ${NIGHTSTAND_WIDTH}mm nightstand each side of a bed's headboard, beyond "width"; "foot_bench":true a bench
  across its foot. A table seats chairs front and back. A vanity desk is a dressing table; a bathroom vanity is a sink.

ROOM TYPES
"type" is optional. plandl check holds a typed room to its type's rules; an untyped room gets only geometric checks.
${roomRules(MAIN_ROOM_TYPES)}
A typed room should not be entered only through a bathroom, WC, kitchen or
bedroom, nor a bathroom or WC off a kitchen. A toilet, bidet, shower or bathtub goes in a bathroom or WC, a bed or
cot in a bedroom.

EXAMPLE (passes plandl check --strict)
${CORE_EXAMPLE}
${GUIDE.workflow}

COMMANDS (npx -y plandl <command>; all of them: plandl spec commands)
plandl check <file> [--strict]   errors and warnings, each with its line and fix, and a room table
plandl infer <file> --write   writes the computed sizes, areas and access into "inferred"
plandl png <file>   draws <file>.png (plandl compile <file> writes SVG)
plandl spec [<section>] [--main | --all]   this core, one section, the main specification, or everything

SECTIONS
Load a section with plandl spec <section>, from plandl.org/spec/<section>.txt, or with the plandl.com MCP server's
get_plandl_spec.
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
