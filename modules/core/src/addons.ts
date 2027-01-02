import { GABLE_HEAD_CLEARANCE, GABLE_MIN_HEIGHT } from "./attic.js";
import {
  APARTMENT_LEVEL,
  APARTMENT_LEVEL_MAX,
  BARBECUE_CLEARANCE,
  BASEMENT_SOURCE,
  CAR_DOOR_SPAN,
  CARPORT_MIN_ENTRY,
  CARPORT_MIN_SIZE,
  CARPORT_POST,
  CARPORT_POST_SPACING,
  CARPORT_SOURCE,
  CARPORT_TWO_CARS,
  DEFAULT_WALLS,
  CHIMNEY_SOURCE,
  FIREPLACE_CLEARANCE,
  HEARTH_DEPTH,
  HEARTH_SIDE,
  SHAFT_SIZES,
  STACK_ABOVE_EXIT,
  STACK_ABOVE_NEAR,
  STACK_NEAR,
  STACK_SLENDERNESS,
  STOVE_PADDING,
  VENT_ABOVE_ROOF,
  DRIVEWAY_GATE_MIN_WIDTH,
  FENCE_POST_SPACING,
  FURNITURE_CLEARANCES,
  GARAGE_DOOR_MIN_WIDTH,
  GARAGE_MIN_SIZE,
  GARAGE_SOURCE,
  GARDEN_FURNITURE,
  GARDEN_PLANTS,
  GARDEN_SOURCE,
  PLOT_SOURCE,
  POOL_DECK,
  BARBECUE_HOUSE_DISTANCE,
  POOL_SOURCE,
  ROOF_OVERHANG,
  ROOF_OVERHANG_MAX,
  ROOF_PITCH,
  ROOF_PITCH_MAX,
  ROOF_PITCH_MIN,
  ROOF_SHED_PITCH,
  TERRACE_POST_SPACING,
  TERRACE_ROOF_OVERHANG,
  TERRACE_ROOF_SOURCE,
  POTTED_PLANT_SOURCE,
  DOOR_STEPS_MARGIN,
  MAX_OUTSIDE_TREADS,
  OUTSIDE_TREAD,
  OUTSIDE_TREADS,
  RAILING_DEPTHS,
  RAMP_CLEARANCE,
  RAMP_EASE,
  RAMP_LANDING,
  RAMP_MIN_WIDTH,
  RAMP_SLOPE,
  RAMP_SOURCE,
  RAMP_WALL,
  TREE_TRUNK,
  WALKWAY_MIN_WIDTH,
  WELL_MARGIN,
  WELL_MAX_DEPTH,
  WELL_PROJECTION,
  WINDOW_CLEARANCE,
  STEPS_WAY,
  STEPS_CLEAR
} from "./defaults.js";
import { BASEMENT_WINDOW_SILL, OUTSIDE_WALL_HEIGHT, PLANTER_BOX_HEIGHT, POTTED_PLANT_FORMS, RAILING_HEIGHT, SCREEN_HEIGHT, SLAB_THICKNESS, TABLE_FLOWERS_HEIGHT, TREE_FORMS } from "./heights.js";
import { LOW_PARTITION, OUTSIDE_PARTITION, OUTSIDE_PARTITION_SOURCE } from "./partition.js";
import { RAMP_MIN_HEIGHT, rampLength } from "./ramps.js";
import { BEYOND_TYPES, BUSH_TYPES, FENCE_TYPES, PARTITION_TYPES, POTTED_PLANT_TYPES, RAILING_TYPES, TREE_TYPES, type DOOR_TYPES, type FurnitureType, type RoomType } from "./types.js";

// PlanDL's add-ons: the features an ordinary home does without, kept out of the main specification (spec.txt and
// guide.txt) and published as a specification of their own, addons.txt. The compiler reads them like any other object.
//
// Each add-on below is one chapter, complete in itself on top of the main specification: its objects, what they mean,
// and the rules check holds them to, in a plan's JSON terms. spec.ts adds its sizes, clearances and warnings from the
// compiler's own tables, and leaves its types out of the main specification's lists. To add one, add an entry here,
// give its warnings its id in WARNINGS (analyze.ts), and name it in a section of SPEC_SECTIONS (spec.ts).

export type AddonId = "basements" | "openStairs" | "roofs" | "coveredTerraces" | "terraceEdges" | "fireplaces" | "apartments" | "cars" | "indoorPlants" | "plots" | "buildings" | "options";

export interface Addon {
  readonly heading: string;
  /** The objects and parameters it adds, as in the main specification's EVERY OBJECT. */
  readonly lines: readonly string[];
  /** What they mean and the rules they follow, as bullets. */
  readonly text: string;
  /** The furniture, room and door types it adds. */
  readonly furniture?: readonly FurnitureType[];
  readonly roomTypes?: readonly RoomType[];
  readonly doorTypes?: readonly (typeof DOOR_TYPES)[number][];
  /** The standards and references behind its sizes. */
  readonly sources?: readonly string[];
}

const m = (value: number): string => `${Number((value / 1000).toFixed(2))}m`;
const choices = (list: readonly string[]): string => list.map((word) => word.toLowerCase()).join("|");
const outdoorFurniture = GARDEN_FURNITURE.filter((type) => !GARDEN_PLANTS.includes(type) && type !== "POOL").map((type) => type.toLowerCase()).join(", ");

export const ADDONS: Readonly<Record<AddonId, Addon>> = {
  basements: {
    heading: "BASEMENTS",
    lines: [
      `"storey:<name>":{"level":-1 or lower, and a storey's parameters and parts}`
    ],
    text: `- A storey with a "level" below 0 is a basement: -1 is just under the ground storey, -2 under that. The ground storey,
  "level":0, is always there, and no level between is left out (STOREY_LEVEL). Its floor is at elevation 0
  and a basement's below it: plandl infer writes its "elevation":-2700. The ground is ${SLAB_THICKNESS}mm below the ground
  storey's floor, under its slab, so the ceiling of a basement just under it is at the ground.
    "storey:Basement":{
      "level":-1,"height":2700,
      "room:Utility":{"type":"utility","x":[0,1],"y":[0,1]},
      "stair:Stair":{"x":[1,2],"y":[0,1],"up":"top"},
      "opening:Utility-Stair":{"between":["Utility","Stair"],"width":900}
    },
    "storey:Ground":{"level":0,"height":3000}
- A basement is reached by a stair written in it, rising to the storey above like any stair, with an opening at its
  foot and its head (STOREY_NOT_REACHED otherwise). It has no terrace and no door or opening to "outside" but the
  garage door of a garage, which has a ramp (BASEMENT_OUTDOORS; see GARAGES AND CARS). It may be smaller than the storey
  above or reach past it, out under the open ground: a shelter under a small stair cabin. The ground storey stands on the
  ground, so it needs nothing under its rooms; its land, terraces and entrances are a first storey's.
- Only the storey just below the ground storey has windows; one on a storey deeper down is BASEMENT_WINDOW_TOO_DEEP.
  A window in an outer wall there gets a window well: a pit in the ground outside it, open to the sky, ${m(WELL_PROJECTION)} out from
  the wall's outer face and ${WELL_MARGIN}mm past each end of the window, with retaining walls round it. Its floor is at the
  sill, which is ${BASEMENT_WINDOW_SILL}mm up in a basement (a tall window's is the floor), so a basement 2.7m high has wells
  2.7 - ${SLAB_THICKNESS / 1000} - ${BASEMENT_WINDOW_SILL / 1000} = 1.35m deep. Deeper than ${m(WELL_MAX_DEPTH)} is WINDOW_WELL_TOO_DEEP: make the basement lower.
- A well must be out in the open: under a room or stair of the storey above it is BASEMENT_WINDOW_UNDER_HOUSE, and
  where it runs into a terrace of the ground storey or another well it is WINDOW_WELL_BLOCKED. Both say where the well
  lies; move the window along its wall or to another.
- A living, kitchen, dining, bedroom or office room in a basement still needs a window (NO_WINDOW); a bedroom's, with
  its well, is also the way out in a fire. On a deeper basement, which gets no daylight, it needs a vent in one of its
  walls instead, its own or one rising past from a storey below. A vent in the wall between two rooms serves both:
    "vent":{"wall":"right","offset":1200,"width":300}
- A vent or chimney written in a basement rises through each storey over it and out of the roof. Where only the ground
  is over it, it comes out of the ground: a vent's stack stands ${VENT_ABOVE_ROOF}mm above the ground storey's floor.
- Drawings show each well as an outline outside its wall on the basement's plan. In 3D the ground covers the basement
  and its walls, level with the ground storey's floor where the basement reaches past the house, each well is a hole in
  it with its retaining walls, and the sun reaches the basement only through its windows.
- Errors: a plan of basements only, a terrace or a way "outside" in a
  basement, a window deeper than the storey under the ground storey, and a window whose well would be under the house.`,
    sources: [`Basements: ${BASEMENT_SOURCE}`]
  },

  openStairs: {
    heading: "EXTERIOR AND SPIRAL STAIRS",
    lines: [
      `"stair:<name>":{"x":[i,j],"y":[i,j],"up":side,"outside"?:true,"shape"?:"spiral","turn"?:"left|right"}`
    ],
    text: `- "outside":true puts a stair in the open air. Use the usual grid spans and "up". The stair has no walls
  or roof of its own and adds no indoor floor area. A wall against a room is an outer wall. Leave the foot open
  to the land on the ground storey, put a terrace at either end or use a door through an adjoining house wall.
  A high end needs a landing or doorway. Keep at least 600mm of the edge clear where a terrace joins it.
- "shape":"spiral" winds round a 130mm centre post in a square on the grid. Use equal spans, for example
  2200mm by 2200mm, at least 1000mm clear. Give "turn" as seen going up. Approach facing "up". Both ends
  meet that same wall, like a U. For "turn":"right", enter its left half and leave its right half. Reverse for
  "left". The going is measured two thirds of the way from the post to the rim. Leave out "winders", "width",
  "first" and "last". A spiral can also have "outside":true.`
  },

  roofs: {
    heading: "ROOFS",
    lines: [
      `"roof:<n>":{"type"?:"hip|gable|shed|flat","pitch"?:degrees,"overhang"?:length,"down"?:side,"gables"?:[Name.side,...],"covers"?:[terrace,...],"knee_wall"?:length}`
    ],
    text: `- Every part of a storey with nothing above it has a roof: its rooms, stairs and voids, less what the storey above
  stands on. Its edges are eaves where open air is outside; where a room or terrace of the storey above is, the roof
  stops at it and leans against that storey's wall, made flatter if need be to stay below the sills of its windows. A strip
  under 50mm wide between two walls nearly in line has none.
- A roof object describes that roof. Write it in its storey (in the plan when it has no storeys), at most one to a
  storey (DUPLICATE_ROOF). A storey without one has a hip roof at ${ROOF_PITCH} degrees with eaves ${ROOF_OVERHANG}mm out.
- "type":"hip" (the default) slopes up from every eave. "gable" ends some eaves in an upright gable: those "gables"
  names, or without "gables" the short ends of each wing, never two side by side. "shed" is one slope falling towards
  "down" (default "bottom"), its other sides gables. "flat" is flat behind a parapet, with no eaves.
- A "shed" roof has its eaves on the walls that face "down". A diagonal wall at the end of one cuts the slope off, like
  its other sides. Only a diagonal with no such wall at its low end, or with more of the house past its high end, as
  beside a bay, has eaves and a slope of its own.
- "pitch" is the slope in degrees, a number from ${ROOF_PITCH_MIN} to ${ROOF_PITCH_MAX} (ROOF_PITCH_RANGE); default ${ROOF_PITCH}, or ${ROOF_SHED_PITCH} for "shed".
  "overhang" is how far the eaves stand out past the outer walls, 0 to ${ROOF_OVERHANG_MAX / 1000}m (ROOF_OVERHANG_RANGE).
- "gables":["Living.left","Bed2.right"] names the walls whose eaves end in a gable, with "type" "gable" or "hip" (a hip
  roof with gable ends). Each must lie along an eave, an outer wall with open air above it (ROOF_GABLE_NOT_EAVE, which
  lists the walls that do), and no two may meet at a corner (ROOF_GABLES_ADJACENT). A wall stands for the whole
  straight edge of the roof it lies along. Each is on the roof's storey.
- "covers":["Terrace"] carries this roof on over terraces beside the house: see COVERED TERRACES.
- "flat" takes no "pitch", "overhang", "down" or "gables"; "shed" takes no "gables"; "hip" and "gable" take no "down".
- Errors: two roofs on one storey, a "pitch" or "overhang" out of range, parameters that do not fit the type, a wall in
  "gables" that is unknown, on another storey or not along an eave, and two gables meeting at a corner.
- For a habitable attic put "knee_wall":1100 on the top storey's pitched roof. The slope starts 1100mm
  above that floor at the outside wall face. The ceiling follows the roof. Use a positive length less than
  the storey's height, only above ground and without "over". The plan marks 2m headroom with dashed lines.
  Keep doors, windows and tall furniture where the slope leaves enough height. Floor area still counts the full floor.
- An attic gable window is five-sided if it spans the ridge and trapezoidal under one slope. Keep at
  least ${GABLE_MIN_HEIGHT}mm between sill and slope. The frame leaves ${GABLE_HEAD_CLEARANCE}mm above it for a curtain track. With
  "curtains":true the track follows the slope. A window around a door keeps its rectangular head.
- plandl orient turns "down" and the sides in "gables" with the plan.
- Each kind of roof, one of these to a storey: hipped at ${ROOF_PITCH} degrees, the same as no roof object; gables at the short
  ends of each wing; one slope falling towards the top; flat, behind a parapet:
    "roof":{}
    "roof":{"type":"gable"}
    "roof":{"type":"shed","pitch":12,"down":"top"}
    "roof":{"type":"flat"}
  and gables named wall by wall:
    "roof":{"type":"gable","pitch":40,"gables":["Bedroom.left","Kitchen.right"]}`
  },

  coveredTerraces: {
    heading: "COVERED TERRACES",
    lines: [
      `"roof:<n>":{"covers":[terrace,...], and the storey's roof parameters: "type", "pitch", "overhang", "down", "gables"}`,
      `"roof:<n>":{"over":terrace,"type"?:"shed|flat|hip|gable","pitch"?:degrees,"overhang"?:length,"down"?:side}`
    ],
    text: `- A terrace is covered in one of two ways: by the house's own roof, carried on over it ("covers"), or by a roof of
  its own, lower and leaning on the house or standing free ("over"). Use "covers" for a terrace in a notch of the
  house, between two wings or under the main roof along a side; use "over" for a veranda or porch built on, or a
  pavilion.
- "covers" is a parameter of the storey's roof: one roof over its rooms and the terraces it lists. "type", "pitch",
  "overhang", "down" and "gables" are that whole roof's, and "gables" may name a terrace's open side, such as
  "Terrace.bottom". The hip roof of the house, over the terrace as well, or a gable roof over two:
    "roof":{"covers":["Terrace"]}
    "roof":{"type":"gable","pitch":30,"covers":["Terrace","Porch"]}
  Each is a terrace on the roof's storey (UNKNOWN_ROOF_TERRACE, WRONG_STOREY), without a roof "over" it
  (DUPLICATE_ROOF), and beside a room this roof covers, or beside another terrace in "covers" that is
  (ROOF_TERRACE_APART). Where the storey above stands over part of it, the roof covers the rest; all of it is
  ROOF_NOTHING_TO_COVER.
- Both leave the terrace outdoor ground, not part of the net area, and cover every terrace merged with the one named.
- A roof with "over":"Terrace" is not the storey's roof but a roof on posts over a terrace: a veranda, a covered
  patio, a porch. "over" names a terrace on the roof's own storey (UNKNOWN_ROOF_TERRACE, WRONG_STOREY); it covers the
  terrace once (DUPLICATE_ROOF). A lean-to against the house, falling away from it, and a free-standing hipped roof:
    "terrace:Veranda":{"x":[1,3],"y":[2,3]},
    "roof:2":{"over":"Veranda"},
    "terrace:Pavilion":{"x":[3,4],"y":[0,1]},
    "roof:3":{"over":"Pavilion","type":"hip","pitch":30}
- "type":"shed" (the default) is a lean-to, one slope at ${ROOF_SHED_PITCH} degrees falling towards "down". Without "down" it falls
  away from the house: to the side opposite the one where most of the terrace meets the house wall, "bottom" if it
  meets none. A "down" whose side is all house wall is ROOF_DOWN_TO_WALL. "flat" is flat, with no parapet. "hip" and
  "gable" are at ${ROOF_PITCH} degrees. "pitch" and "overhang" as for the storey's roof; "overhang" is
  how far the roof reaches past the terrace's ground, ${TERRACE_ROOF_OVERHANG}mm by default, or 0 where the terrace meets another
  covered terrace. "flat" takes no "pitch", "overhang" or "down"; "hip" and "gable" no "down"; none
  takes "gables".
- A "gable" roof "over" a terrace against the house has its gable on the front, opposite the side where most of the
  terrace meets the house wall, and its ridge runs straight out from that wall. In a corner of the house it is half a
  gable, rising to the side wall. Between two house walls that face each other the ridge runs from wall to wall. Standing
  free it has gables at its short ends. A terrace with one open side or none has no place for a gable
  (ROOF_GABLE_NOT_EAVE): write "shed" or "flat". The wider the front, the flatter the roof is made to pass under the
  house's eaves, so over a wide, shallow terrace write "shed".
- Either roof covers the terrace's ground (see WALLS) and stands on ${CARPORT_POST}mm posts along its open edges, as a carport's: one at
  each end of an open edge, except where a wall of the house meets it and carries the roof, and more between them so no
  span is over ${TERRACE_POST_SPACING / 1000}m. Your own columns replace them: an open edge with a column on its grid line rests on its
  columns, however far apart, and gets a post only at an end with neither a column nor a wall. A solid "partition"
  along the edge or ending at it carries the roof too (OUTSIDE STEPS, RAILINGS AND WALLS). A small step
  in the edge, under ${2 * CARPORT_POST}mm, has one post, or none beside a column. So has the place where two terraces with
  roofs meet, in line or at such a step: they share it (a carport keeps its own). A corner of
  the pavilion on a column, and no post:
    "bearing":{"y":[0]},
    "column":{"x":4,"y":0}
  Drawings shade the covered ground, dash its open edges (or with a roof "over" it that overhangs, the roof's edge, out
  past the ground) and show the posts. A post is as solid as a wall for furniture, doors and their clearances: one in
  a door's landing or a furniture clearance is CLEARANCE_BLOCKED, which gives the "offset" that moves the door or the
  furniture so the post stands beside it.
- A roof "over" a terrace whose cells the storey above covers is ROOF_NOTHING_TO_COVER: that storey's floor is its
  roof.
- Errors: a roof "over" or "covers" that names no terrace on its storey, two roofs over one terrace, a terrace in
  "covers" apart from the rooms that roof covers, "covers" with "over", a lean-to falling towards the house wall, and a
  "gable" roof "over" a terrace with fewer than two open sides.
- plandl orient turns "down". A carport's roof is written in the carport (see BUILDINGS, CARPORTS AND POOLS).`,
    sources: [`Covered terraces: ${TERRACE_ROOF_SOURCE}`]
  },

  terraceEdges: {
    heading: "OUTSIDE STEPS, RAILINGS AND WALLS",
    lines: [
      `"steps:<n>":{"wall":side,"offset"?:length,"width"?:length,"treads"?:1-${MAX_OUTSIDE_TREADS}}   in a terrace`,
      `"railing:<n>":{"wall"?:side,"offset"?:length,"width"?:length,"type"?:"${choices(RAILING_TYPES)}"}   in a terrace`,
      `"partition:<n>":{"wall":side,"offset":length,"padding"?:length,"width"|"depth":length,"type"?:"${choices(PARTITION_TYPES)}","height"?:length}   in a terrace`,
      `"steps":treads|true   on a door or opening to "outside"`
    ],
    text: `- What stands along the edge of a terrace, porch or balcony: "steps" down to the ground and "railing", each on one side
  of it: "wall":"bottom", "top", "left" or "right". They take that whole side, or "width" of it from "offset", which
  counts along the terrace's edge from its left or bottom end; write both or neither. A plan without them has none. A
  porch with steps along its front and a railing on the sides that are left, and a terrace with steps in the middle of
  a parapet, a slatted screen and glass:
    "terrace:Porch":{"x":[1,2],"y":[0,1],"steps":{"wall":"bottom"},"railing":{}}
    "terrace:Deck":{"x":[0,1],"y":[0,1],
      "steps":{"wall":"bottom","offset":2600,"width":2500},
      "railing:1":{"wall":"left","type":"slats"},
      "railing:2":{"wall":"bottom","type":"solid"},
      "railing:3":{"wall":"right","type":"glass"}}
- "type":"open" is bars (the default), "solid" a parapet, "glass" panes and "slats" a slatted screen for privacy. Each is
  ${RAILING_HEIGHT / 1000}m high, slats ${SCREEN_HEIGHT / 1000}m. It stands just inside the edge, ${RAILING_DEPTHS.OPEN}mm thick (solid ${RAILING_DEPTHS.SOLID}mm, slats ${RAILING_DEPTHS.SLATS}mm), so the terrace
  keeps its area and furniture its offsets; give furniture against a solid one a "padding" of ${RAILING_DEPTHS.SOLID} (FURNITURE_IN_RAILING).
- A railing without "wall" takes every stretch open to the outside that no other railing has. A side against the house,
  another terrace or a carport gets one only when "wall" names it. Every railing leaves out the steps, the doors and
  openings in its edge, and the posts and columns, so a side with steps in it needs no sums.
- Steps lie outside the edge, ${OUTSIDE_TREAD}mm a tread, ${OUTSIDE_TREADS} treads unless "treads" says, and count in no area. They go down to the
  ground, so only a terrace of the ground storey has them (STEPS_NO_GROUND), on a side open to the outside
  (STEPS_NOT_OUTSIDE). Steps with as many treads on two sides that meet go on round the corner. A post of the
  terrace's roof that would stand in their way moves to their end.
- An outside door with no terrace before it has steps of its own, written as the number of treads. They
  are ${DOOR_STEPS_MARGIN}mm wider than the door on each side where there is room, and begin with a landing as deep as the leaf when it
  opens outward. A door to a terrace takes none: write them on the terrace.
    "door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":1000,"steps":2}
- Keep the ground they lie on free of the house, other terraces, window wells and ramps, and ${STEPS_WAY}mm of their top, or all of
  narrower steps, clear of furniture and plants, ${STEPS_CLEAR}mm deep (STEPS_BLOCKED).
- A balcony takes a railing too; without one, 3D still puts a guard along its open edges.
    "terrace:Balcony":{"x":[0,1],"y":[0,1],"railing":{"type":"solid"}}
- Nobody walks through a railing: a ground terrace with one along every open side, and no steps or gap in it, is closed
  like a courtyard, and a door to it is no way in (NO_ENTRANCE).
- A wall outside is a "partition" in its terrace, placed as one in a room is (PARTITIONS), from the edge of the
  terrace's ground: "width" long along an open edge, the closed side of a porch, or "depth" long out from the house or
  from an edge; with "padding" it stands free. Against the house it takes "depth", or a "padding".
    "terrace:Porch":{"x":[0,2],"y":[0,1],
      "partition:1":{"wall":"left","offset":0,"width":2500},
      "partition:2":{"wall":"top","offset":4200,"depth":1500},
      "partition:3":{"wall":"right","offset":0,"width":2500,"type":"slats"}}
  A solid one is ${OUTSIDE_PARTITION}mm thick, or the "inner_thickness" where that is more; "glass" and "slats" are as in a room. Without
  "height" it reaches the roof or the storey over it, and is ${OUTSIDE_WALL_HEIGHT / 1000}m high where the terrace is open to the sky. For what stands
  ${RAILING_HEIGHT / 1000}m high along an edge write a "railing".
- A solid one without "height" carries the terrace's roof where it stands along an open edge or ends at one: no post
  stands there, and the spans between posts begin at its ends. One of glass or slats, or with a "height", carries
  nothing and stands between the posts. None carries a storey or a balcony: write a "column" for that, which may stand
  in the wall.
- A railing leaves out a wall at least ${RAILING_HEIGHT / 1000}m high, and steps along a whole side leave out one along that edge; steps with an
  "offset" and "width" that go down where one stands are STEPS_BLOCKED. A ground terrace closed all round by walls and
  railings is closed like a courtyard. A wall keeps out of the clear floor of doors and furniture as in a room, and
  ${WINDOW_CLEARANCE}mm clear of a window outside it unless it is at most ${LOW_PARTITION}mm high and the window not "tall" (CLEARANCE_BLOCKED). It
  may run right across a terrace, and along the edge between two.
- On a plot, the path to a building ends at the foot of the steps of its front door, or of that door's terrace, and one
  to "House.Deck" at the foot of that terrace's (PLOTS). The steps stay inside the fence and clear of the other
  buildings, trees and garden furniture.
- In 3D a house alone stands ${SLAB_THICKNESS}mm above its land, so ${OUTSIDE_TREADS} treads make ${OUTSIDE_TREADS + 1} rises of ${Math.round(SLAB_THICKNESS / (OUTSIDE_TREADS + 1))}mm. On a plot, a building with outside
  steps is raised as much above the lawn; the others are level with it.`,
    sources: [`Walls on a terrace: ${OUTSIDE_PARTITION_SOURCE}`]
  },

  fireplaces: {
    heading: "FIREPLACES, CHIMNEYS AND VENT CHANNELS",
    lines: [
      `"fireplace:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length,"corner"?:"start|end" | "type"?:"freestanding","clearance"?:length}`,
      `"chimney:<n>":{"wall":side,"offset":length,"width":length,"depth"?:length}`,
      `"vent:<n>":{"wall":side,"offset":length,"width":length,"depth"?:length}`
    ],
    text: `- A fireplace is furniture, in its room: "width" along its wall from "offset", "depth" out into the room. It stands
  against its wall, its fire in the middle of its front. "corner":"start" or "end" stands it in the corner at that end
  of its wall, its front cut across the corner ("depth" defaults to "width"), its back and that end against walls
  (FIREPLACE_NOT_IN_CORNER). "type":"freestanding" is a metal stove on
  legs, ${STOVE_PADDING}mm off its wall unless "padding" says, its flue pipe rising from its top and running back into the wall. In
  the 3D view a click lights its fire. In Living, a fireplace, a corner one and a stove:
    "fireplace:1":{"wall":"top","offset":1600,"width":1200}
    "fireplace:2":{"wall":"left","offset":0,"width":900,"corner":"start"}
    "fireplace:3":{"wall":"right","offset":2000,"width":600,"depth":450,"type":"freestanding"}
- It keeps ${FIREPLACE_CLEARANCE}mm free in front ("clearance" to change it): the hearth, fireproof floor ${HEARTH_DEPTH}mm deep and ${HEARTH_SIDE}mm past each
  side, drawn in front of it, and room beyond so nothing that burns stands near the fire.
- A chimney and a vent are shafts in a wall: a chimney for a fireplace's smoke, a vent channel to draw stale air out of
  a kitchen, bathroom or WC. Each stands in its room's wall, "width" along it from "offset" as furniture does, through
  the whole wall and "depth" out from its inner face into the room, a chimney breast. Without "depth" it stands out as
  far as it needs to be ${SHAFT_SIZES.CHIMNEY.least}mm deep with its wall (a chimney, round a ${SHAFT_SIZES.CHIMNEY.flue}mm flue) or ${SHAFT_SIZES.VENT.least}mm (a vent, round a ${SHAFT_SIZES.VENT.flue}mm flue):
  ${SHAFT_SIZES.CHIMNEY.least - 100}mm out of a 100mm inner wall, not at all out of a 400mm outer wall. "width" is at least that size too. In
  Living, then in Kitchen:
    "chimney":{"wall":"top","offset":2000,"width":500}
    "vent":{"wall":"top","offset":0,"width":300}
- A shaft written in a storey rises from its floor through every storey above that stands over it, and out of the
  roof over the last, or out of the ground over a basement with nothing above it there. It is drawn on each of those storeys, a hatched block with its flue, and nothing there may use
  its place: furniture on it is FURNITURE_OVERLAP, a door, opening or window in it SHAFT_IN_OPENING, a stair through it
  SHAFT_IN_STAIR, and in a clearance it is CLEARANCE_BLOCKED; each gives the "offset" that clears it. Rooms above see
  it in their walls, so write it once, on the lowest storey it starts from.
- A fireplace's flue joins the chimney behind it, on its storey or rising from one below: behind the middle of a
  fireplace or a stove, behind the corner of a corner fireplace. One indoors without one is FIREPLACE_NO_CHIMNEY. A
  fireplace may stand into its chimney's breast. Each storey's fireplace may use the same chimney.
- Above the roof a chimney's stack rises ${STACK_ABOVE_EXIT}mm above where it leaves the roof and ${STACK_ABOVE_NEAR}mm above any roof within ${STACK_NEAR / 1000}m of it,
  whichever is higher; a vent's ${VENT_ABOVE_ROOF}mm. A chimney low on a slope, or beside the wall of a higher storey, needs a tall
  stack: over ${STACK_SLENDERNESS} times its least width is CHIMNEY_STACK_TALL, which says how high it must go. Put a chimney near
  the ridge, or make it wider.`,
    furniture: ["FIREPLACE"],
    sources: [`Fireplaces and chimneys: ${CHIMNEY_SOURCE}`]
  },

  apartments: {
    heading: "APARTMENTS",
    lines: [
      `"apartment":{"level"?:a whole number from 0}`
    ],
    text: `- "apartment" in a plan says it is one home in a building of many, such as a flat. New in PlanDL 1.1: the
  file says "version":"1.1" (VERSION_TOO_OLD otherwise). It has no name, and "apartment":{} alone is enough:
    {"version":"1.1","plan:Flat":{
      "apartment":{"level":6},
      "grid":{"lines_x":[1400,7400],"lines_y":[1500,6000]},
      "room:Hall":{"type":"circulation","x":[0,1],"y":[1,2]},
      "room:Studio":{"x":[1,2],"y":[1,2],
        "window":{"wall":"bottom","offset":500,"width":2400,"tall":true},
        "door":{"wall":"bottom","offset":500,"width":900,"glass":true,"opening":"outward"}},
      "terrace:Balcony":{"x":[1,2],"y":[0,1],"railing":{"type":"glass"}},
      "door:Front":{"between":["outside","Hall"],"side":"top","width":1000},
      "door:Hall-Studio":{"between":["Hall","Studio"],"width":900}}}
- "level" is how many storeys above the street its front door is: 0 at the street, at most ${APARTMENT_LEVEL_MAX}, ${APARTMENT_LEVEL} without it. It moves
  nothing in the plan. It is how high the view from the windows is.
- The front door is a solid door between "outside" and a room, as in a house, and opens onto the corridor the
  building's homes share; a second one is another way to it. Put no window in that wall: it would look into the
  corridor (CORRIDOR_WINDOW). The other outer walls may have windows; leave them out of a wall a neighbour is behind.
- A terrace is a balcony, or a loggia where rooms stand on both sides of it, with a glass door from a room and a railing
  along its open sides. It is never a way in, and nothing under it is asked for. It is paved: a lawn
  (BALCONY_GARDEN), trees, bushes and flower beds (MISPLACED_FIXTURE) need the ground, so only a terrace at "level":0
  has them, and a balcony has "plant" and "planter". A glazed loggia is a terrace with a glass partition along its edge.
- A glass door with no terrace outside it opens over a drop: a guard is drawn across it, and it opens inward
  (DOOR_OVER_DROP). It is no way in, unless it is the front door and says "entrance":true.
- An apartment on two floors has storeys: the one with its front door is "level":0, the other "level":1, and a
  stair joins them. Its upper floor may reach over a neighbour's rooms.
- Outer walls are ${DEFAULT_WALLS.outerThickness}mm, as a house's. Those shared with neighbours or the corridor are the building's too: write
  "default":{"outer_thickness":250} where all of them are thinner.
- Drawings show a short piece of the corridor outside the front door, whose size means nothing. 3D has no roof and no
  land: the city is outside the windows, and a walk starts in the corridor.
- Errors (APARTMENT_PART): a roof, a basement, a garage, outside steps or stairs, and a building of a plot
  built to an apartment's plan. The building itself, its stairs and its lift are not written.`
  },

  cars: {
    heading: "GARAGES AND CARS",
    lines: [
      `"room:<name>":{... "type":"garage"}`,
      `"door:<name>":{... "type":"sectional|roller|tilt"}   (a garage door: no "leaves", "hinge", "slide", "opening" or "glass")`,
      `"car:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length,"clearance"?:length}`
    ],
    text: `- A room with "type":"garage" is a garage: a room with walls, built into the house, where a car parks, entered by a
  garage door. It needs at least ${GARAGE_MIN_SIZE.narrow / 1000} x ${GARAGE_MIN_SIZE.long / 1000}m inside for one car (ROOM_TOO_SMALL) and a garage door to the outside
  (GARAGE_NO_DOOR). A carport is no part of a plan: it stands on the plot (see BUILDINGS, CARPORTS AND POOLS).
- A door with "type" "sectional", "roller" or "tilt" is a garage door. It opens overhead, so it has no "hinge",
  "opening" or swing: drawings show the shut door on the inside face and, dashed, where it lies open. A car may stand
  in its landing. It is at least ${GARAGE_DOOR_MIN_WIDTH}mm wide, for one car (GARAGE_DOOR_TOO_NARROW). Two side by side need one of
  4800mm or a door each, which check leaves to you. It joins a garage to the outside or a terrace
  (GARAGE_DOOR_MISPLACED).
    "door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":2500,"at":"center","type":"sectional"}
- A garage may be on the basement just below the ground storey, at least ${m(RAMP_MIN_HEIGHT)} high. Its garage door to "outside" comes
  with a ramp, which is not written: straight out from the door, open to the sky, ${1 / RAMP_SLOPE} times the storey's height and
  ${m(RAMP_LANDING + RAMP_EASE)} long (${m(rampLength(2700))} at 2.7m), and with its walls ${2 * (RAMP_CLEARANCE + RAMP_WALL)}mm wider than the door, at least ${m(RAMP_MIN_WIDTH + 2 * RAMP_WALL)}. It must run clear of the house,
  its terraces, window wells and front door (BASEMENT_RAMP), and stay on the plot (BUILDING_OUTSIDE_PLOT). There a path
  ${m(DRIVEWAY_GATE_MIN_WIDTH)} wide or more to the house is the drive, and ends at the ramp's top; a narrower one leads to the front door.
- A car is a car seen from above, parked nose to its wall in a garage (anywhere else is MISPLACED_FIXTURE): "width" is
  its width without mirrors (2000mm), "depth" its length. It drives in from the side away from the wall. Give it
  "padding" for the walk across its nose. In Garage:
    "car":{"wall":"top","offset":750,"padding":700,"width":2000}
- A car keeps ${FURNITURE_CLEARANCES.CAR.depth}mm across its nose and ${FURNITURE_CLEARANCES.CAR.depth}mm beside its doors: along each long side from ${CAR_DOOR_SPAN.from * 100}% to ${CAR_DOOR_SPAN.to * 100}% of
  its length back from the nose. These strips do not meet round its corners.`,
    furniture: ["CAR"],
    roomTypes: ["GARAGE"],
    doorTypes: ["SECTIONAL", "ROLLER", "TILT"],
    sources: [`Garages: ${GARAGE_SOURCE}`, `Garage ramps: ${RAMP_SOURCE}`]
  },

  indoorPlants: {
    heading: "INDOOR PLANTS AND FLOWERS",
    lines: [
      `"plant:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"type"?:"${choices(POTTED_PLANT_TYPES)}"}   (round: no "depth" or "rotate")`,
      `"planter:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length,"rotate"?:degrees}`,
      `"table:<n>" ... "flowers"?:true`
    ],
    text: `- A plant is a potted plant, in any room, on a terrace or on a balcony. It is round, "width" across its leaves,
  which is also how far it reaches from its wall. "type" says what it looks like: "leafy", the default, has broad
  leaves (ficus, monstera, rubber plant, fern), "palm" long arching fronds (kentia, areca, yucca), "upright" is stiff
  and narrow (snake plant, cactus, aloe), "flowering" low leaves under flowers (orchid, peace lily). Its height
  in 3D is its "width" times ${POTTED_PLANT_TYPES.map((type) => `${POTTED_PLANT_FORMS[type].ratio} for ${type.toLowerCase()} (at most ${POTTED_PLANT_FORMS[type].most}mm)`).join(", ")}.
- A planter is a long box of plants, ${PLANTER_BOX_HEIGHT}mm high: along a wall or a railing, or out in an open room as a low divider:
  with "padding" in line with its wall, or end-on to it with "width":300 and a long "depth".
- "flowers":true on a table, a dining, coffee or garden table of any shape, stands a vase of flowers in the middle of
  its top, ${TABLE_FLOWERS_HEIGHT}mm high. It is part of the table and takes no floor. No other furniture takes it.
- A plant or planter needs no clearance, and stands on its floor as any piece does: keep it off other pieces and the
  floor they, doors and openings need. It may stand in front of any window, a tall one too, but not where curtains
  hang. Corners, the ends of a sofa and the light by a window suit it. All stay green and in flower in every season.
- What grows in the ground, a tree, a bush or a bed of flowers, belongs on the plot or on a
  garden terrace (see PLOTS).
    "plant":{"wall":"left","offset":100,"padding":100,"width":800,"type":"palm"},
    "table":{"wall":"top","offset":1200,"padding":900,"width":1600,"flowers":true}`,
    furniture: ["PLANT", "PLANTER"],
    sources: [`Indoor plants: ${POTTED_PLANT_SOURCE}`]
  },

  plots: {
    heading: "PLOTS: THE LAND, ITS FENCE, PATHS AND GARDEN",
    lines: [
      `{"version":"1.0","plot:<name>":{plot},"plan:<name>":{plan},...}`,
      `"plot:<name>":{"points":[[x,y],[x,y],[x,y],...],"label"?:text,"fence"?:"${choices(FENCE_TYPES)}","beyond"?:"${choices(BEYOND_TYPES)}","north"?:degrees, and its parts}`,
      "In the plot:",
      `"fence:<n>":{"edge":n,"type"?:"${choices(FENCE_TYPES)}","beyond"?:"${choices(BEYOND_TYPES)}"}`,
      `"gate:<name>":{"edge":n,"width"?:length,"offset"?:length}`,
      `"path:<name>":{"from":end,"to":end,"width"?:length}   (end: a gate, a building or its terrace, House.Deck)`,
      `"tree:<n>":{"at":[x,y],"width":length,"type"?:"${choices(TREE_TYPES)}"}   (round: no "depth")`,
      `"bush:<n>":{"at":[x,y] | "wall":where,"offset":length,"padding"?:length,"width":length,"type"?:"${choices(BUSH_TYPES)}"}`,
      `"flowers:<n>":{"at":[x,y] | "wall":where,"offset":length,"padding"?:length,"width":length,"depth"?:length}`,
      `"barbecue:<n>", "lounger:<n>", "table:<n>", "bench:<n>":{"at":[x,y] | "wall":where,"offset":length,"padding"?:length,"width":length,"depth"?:length}`,
      "In a plan:",
      `"terrace:<name>":{"type":"garden", and a terrace's parameters}   (grass, not paving)`,
      `"tree:<n>", "bush:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"type"?:type}   (on a garden terrace)`,
      `"flowers:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length}   (on a garden terrace)`,
      `"barbecue:<n>":{"wall":side,"offset":length,"padding"?:length,"width":length,"depth"?:length,"clearance"?:length}   (on a terrace)`
    ],
    text: `- A plot is the land: its fence and gates, the paths across it, its trees, plants and garden furniture, and the
  buildings on it (see BUILDINGS, CARPORTS AND POOLS). It is under the key "plot:<name>", at the top of the file beside
  "version", and the plans its buildings are built to are beside it, each "plan:<name>", or kept in files of their own.
  A file holds one plot (SEVERAL_PLOTS); a file with several plans needs a plot to build them on (SEVERAL_PLANS). A
  plot has no grid: it is measured in millimetres from its origin, its bottom left. A plan holds the building alone, with
  its terraces, balconies and porches: a plot's fence, gates, paths and buildings in it are errors, as are a plan's
  kinds in the plot. Plants grow in both: on the plot's land, and on a plan's garden terraces.
- "points" lists the plot's corners in order round it, x right and y up, each 0 or more: a polygon of any shape, at
  least three corners, its edges meeting only at its corners (INVALID_PLOT_SHAPE).
- "north" binds the plot to the compass: the degrees, from 0 up to 360, that north points clockwise from the top of the
  drawing, 0 when the top faces north, 90 when north is to the right. The land is bound to the compass; a plan is not.
  It has no north of its own and turns with the building built to it ("rotate", "mirror"), and "north" in a plan is
  SCHEMA. A viewer takes its compass and the sun's path from the plot's "north"; without it, north is the viewer's.
- Its edges are numbered from the first corner: edge 1 runs from corner 1 to corner 2, the last edge back to corner 1
  (UNKNOWN_EDGE past them). The whole edge is a fence. "fence":"solid" (the default) is a close-boarded fence; "open"
  a see-through one of rails, pickets or mesh. A fence object sets one edge's "type" and what lies "beyond" it, over
  the plot's own (DUPLICATE_FENCE for a second one on an edge).
- "beyond" says what lies past the fence: "road" (a street cars drive on), "footpath" (a pavement or a walkway),
  "field", "forest", "cliff" (a drop outside the fence that leaves the plot level),
  "beach" (a sandy shore with water beyond it) or "neighbour" (a neighbour's garden).
  Drawings show it as a ${3}m band outside the edge. A gate opens
  onto a road or footpath where the plot meets one (PLOT_NO_STREET_GATE), and a drive comes from a road.
- A gate stands in the fence of edge "edge", where the path from it comes out of the fence: the compiler places it,
  on that edge, where its paths to the buildings are shortest with fewest turns, and moves it when a building brings
  its door elsewhere. "width" is its widest path's by default. A gate with no path is GATE_NO_PATH. "offset" fixes it
  instead, that far along the edge from its first corner (GATE_OUTSIDE_FENCE past its end, GATE_OVERLAP on another
  gate). A fence needs a gate (PLOT_NO_GATE). Drawings show the fence with posts every ${FENCE_POST_SPACING / 1000}m and each gate open into
  the plot, two leaves above 1.5m.
- A path is a paved path or drive from a gate, building or terrace to another, by name (UNKNOWN_PATH_END), "width"
  across (${1.2}m by default; a drive from a gate to a carport or a garage ${DRIVEWAY_GATE_MIN_WIDTH / 1000}m). It has no shape of its own: the compiler routes it, along x and y
  round the buildings, the trees' trunks and what stands on the land, inside the fence, the shortest way with few turns,
  square out of the gate and into the building's entrance. Place another house with its door elsewhere, and the path
  goes to the new door. No way through is PATH_NO_ROUTE. A path is at least ${WALKWAY_MIN_WIDTH}mm wide (PATH_TOO_NARROW) and
  has nothing standing on it (PATH_BLOCKED). Every building's front door, carport and pool is reached by paths from a
  gate (BUILDING_NO_PATH). Names are unique across the plot, its gates, buildings, carports, pools and paths
  (DUPLICATE_NAME); a path or gate may be numbered instead ("path:1"), or keyed bare when it is the plot's only one
  ("path").
- "House" is the building's front door. "House.Deck" is the terrace Deck of its plan, a back terrace or a porch: the path
  ends at the foot of its "steps", in their middle. Of several flights it takes the one with the shortest way and few
  turns; "House.Deck.left" is the steps on its left side, as the building stands on the plot, turned or mirrored. Of
  merged terraces each name reaches its own steps, or any of them where it has none.
    "path:Walk":{"from":"Front","to":"House"},
    "path:Garden":{"from":"Side","to":"House.Deck"},
    "path:Swim":{"from":"House.Deck","to":"Pool"}
  Without steps a terrace is reached in the middle of a free edge, ${WALKWAY_MIN_WIDTH}mm of it or more without a railing, wall or post,
  while its building is level with the lawn: one with outside steps anywhere stands ${SLAB_THICKNESS}mm above it, so there the
  terrace needs steps of its own. No path reaches one on an upper storey, in a closed courtyard, or with a railing all
  round and no steps (PATH_NO_ROUTE, which says what to change); a name that is no terrace of the building is
  UNKNOWN_PATH_END, which lists those a path reaches.
- A tree stands where it grows, "at" the middle of its trunk: a fixed point the buildings keep off (BUILDING_ON_TREE).
  "width" is how far its crown spreads; only its ${TREE_TRUNK}mm trunk stands on the ground.
- A bush, flowers and garden furniture (${outdoorFurniture}) stand "at" a point, the middle of the piece, or along
  something, with "wall", "offset" along it and "padding" out from it, as furniture stands along a wall;
  "rotate" turns flowers or garden furniture about its middle, in degrees clockwise as drawn. "wall" is:
  "wall":"edge2", the fence of edge 2: "offset" from its first corner, "padding" into the plot;
  "wall":"House.left", a side of a building, carport or pool: "offset" from its bottom or left end, "padding" away from it,
  and it moves with it;
  "wall":"Walk.left", a side of a named path, left or right walking it from "from" to "to": "offset" along it,
  "padding" out from its edge.
  Each stands inside the fence (OUTSIDE_PLOT), off the buildings, carports and pools (ON_BUILDING) and within what it
  stands along (FURNITURE_OUTSIDE_WALL, UNKNOWN_FURNITURE_WALL).
- Garden furniture keeps the clearances it keeps on a terrace. Another piece, a bush, flowers or a tree's trunk in one
  is CLEARANCE_BLOCKED, a building's wall CLEARANCE_INTO_WALL. A fence may stand in one. It takes no "clearance".
- Trees and bushes are round: "width" across, no "depth". "type" says what kind: "deciduous", the default, is a
  broadleaf that drops its leaves (oak, maple, rowan). A tree is "conifer" (pine, spruce, fir), "birch", "fruit"
  (apple, pear, cherry) or "palm"; a bush is "evergreen" (box, holly, laurel) or "flowering" (lilac, hydrangea, rose).
  Each is drawn as its kind, and in 3D stands its own height: ${TREE_TYPES.map((type) => `${type.toLowerCase()} ${TREE_FORMS[type].height / 1000}m`).join(", ")}. When the 3D view
  shows the sun, it shows the season of its date and place. Flowers are a bed or border: "width" along, "depth" out
  (default 1000mm).
- A courtyard, or any planted ground that belongs to the house, is a terrace of the plan with "type":"garden": grass in
  place of paving. Without "type" a terrace is paved. Trees, bushes and flowers stand on it as furniture does, along a
  side of it: "wall" (top, bottom, left, right), "offset" along it and "padding" out from it, never "at". They have
  their plot "type"s, a tree or bush no "depth", and the whole crown fits inside the garden: a 3000mm birch in the
  middle of a garden 5000mm wide has "offset":1000. In a room, on a paved terrace or a balcony, or under a roof or an upper floor, a
  plant is MISPLACED_FIXTURE. A garden and a paved terrace side by side lie open to each other: part grass, part patio.
  A terrace merged into a garden is garden too, unless it says otherwise; a paved terrace merges no garden.
    "terrace:Court":{"type":"garden","x":[1,2],"y":[1,2],
      "tree":{"wall":"left","offset":1000,"padding":800,"width":3000,"type":"birch"},
      "bush":{"wall":"right","offset":300,"padding":200,"width":900,"type":"flowering"},
      "flowers":{"wall":"top","offset":600,"width":2000,"depth":600}}
- A courtyard the house closes in on every side, garden or paved, is outdoors: its windows give daylight and its doors
  open onto it. It is no way in: a house needs a door to "outside", or to a terrace that lies open (NO_ENTRANCE), and
  on a plot the path comes to that door.
- A barbecue is a grill: below 900mm "width" a round kettle, wider a gas grill with side shelves. On a plot it stands
  ${BARBECUE_HOUSE_DISTANCE}mm from every building's outer walls (BARBECUE_NEAR_HOUSE); a terrace may be nearer. A plan may have one on an open terrace; indoors or under
  a roof "over" a terrace it is MISPLACED_FIXTURE. Anything that burns keeps ${BARBECUE_CLEARANCE}mm from it: a house wall is
  CLEARANCE_INTO_WALL, which says the "padding" to give it; on the terrace it stands ${BARBECUE_HOUSE_DISTANCE}mm from the outer walls
  (BARBECUE_NEAR_HOUSE). On Patio:
    "barbecue":{"wall":"bottom","offset":1000,"padding":3000,"width":1400}
- A plot with its house, a road along the bottom and a garden: the house is built to the file's plan.
    {
      "version":"1.0",
      "plot:Lot":{
        "points":[[0,0],[16000,0],[16000,18000],[0,18000]],
        "beyond":"neighbour",
        "north":20,
        "fence:1":{"edge":1,"type":"open","beyond":"road"},
        "fence:2":{"edge":2,"beyond":"beach"},
        "fence:3":{"edge":3,"beyond":"cliff"},
        "gate:Front":{"edge":1,"width":1200},
        "building:House":{"plan":"House","at":[4000,4000]},
        "path:Walk":{"from":"Front","to":"House","width":1200},
        "tree":{"at":[3000,15000],"width":5000,"type":"conifer"},
        "bush":{"wall":"Walk.left","offset":1000,"width":1000,"type":"flowering"},
        "flowers":{"wall":"edge3","offset":2000,"padding":300,"width":4000,"depth":1000},
        "barbecue":{"at":[13000,15000],"width":1400}
      },
      "plan:House":{...}
    }
- check prints each building, carport and pool, where it stands, what is in it and its way in, then the plot's area and
  the garden's, what the buildings, their surrounds and the paths leave. A plot cannot be turned (plandl orient): its
  corners are the land's.
- A patch (section changes) changes a plot as it does a plan: {"plot:Lot":{"tree":null}} removes the tree,
  {"plot:Lot":{"building:House":{"at":[5000,4000]}}} moves the house, and a patch may change the plot and its plans at
  once. --changes and --building go together.`,
    furniture: ["TREE", "BUSH", "FLOWERS", "BARBECUE"],
    sources: [`Plots: ${PLOT_SOURCE}`, `Gardens: ${GARDEN_SOURCE}`]
  },

  buildings: {
    heading: "BUILDINGS, CARPORTS AND POOLS ON A PLOT",
    lines: [
      `"building:<name>":{"plan":name | "hash":plan_id,"at":[x,y],"width"?:length,"depth"?:length,"label"?:text,"from"?:Name.corner,"anchor"?:"bottom_left|bottom_right|top_left|top_right","entrance"?:side,"entrance_offset"?:length,"surround"?:length,"rotate"?:0|90|180|270,"mirror"?:true}`,
      `"carport:<name>":{"width":length,"depth":length,"at":[x,y],"label"?:text,"from"?:...,"anchor"?:...,"entrance"?:side,"surround"?:length,"roof"?:{"type"?:"shed|flat|hip|gable","pitch"?:degrees,"overhang"?:length,"down"?:side}}`,
      `"pool:<name>":{"width":length,"depth":length,"at":[x,y],"label"?:text,"from"?:...,"anchor"?:...,"entrance"?:side,"surround"?:length,"steps"?:"start|end","deck"?:length}`
    ],
    text: `- A building stands on the plot: a house, a shed, a sauna, a garage. It is built to a plan: "plan":"House" builds
  it to the file's own "plan:House", beside the plot. Two buildings may be built to the same plan. A building's "plan"
  that names no plan of the file is UNKNOWN_PLAN, and a plan of the file that no building is built to is UNUSED_PLAN.
  A plan's errors and warnings are reported at its own objects, as they are in a file of its own.
- "hash" names a plan kept apart instead, a file of its own, by its plandl.com id, which plandl hash <file> prints.
  A building takes "plan" or "hash", not both. "width" (along x) and "depth" (along y) are its size until a plan is
  found for it; with "plan" they may be left out, and with only them it reserves the ground before a plan is chosen. With its
  plan, the building takes the plan's size, its outer walls and terraces, and its front door. A "width" and "depth" that
  are not the plan's are BUILDING_SIZE_MISMATCH. Where its "hash" is not found (PLAN_NOT_FOUND), it stands with them.
- A building's front door is the one its plan marks with "entrance":true, whatever side its own "entrance" names. In a
  plan without a mark it is one of the ground storey's doors to the outside or to an open terrace. A hall's comes
  first and a garage's last, a doorless opening only before a garage's. Of those as fitting it is the one on the side
  "entrance" names, then one to the outside before one to a terrace, then the widest, then the lowest and leftmost.
  Until a building has a plan, its way in is on the side "entrance" ("bottom" by default), "entrance_offset" along it
  from its bottom or left end (the middle by default).
    "building:House":{"hash":"CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W","width":10000,"depth":10000,"at":[8000,6000],"entrance":"bottom","surround":1000}
- "at" places its "anchor" corner ("bottom_left" by default): at a point of the plot, or, with "from", that far from a
  corner of another building, carport or pool, so it moves when that one grows or shrinks. One placed from another is
  placed after it (UNKNOWN_BUILDING, and BUILDING_CYCLE for two placed from each other).
    "building:Sauna":{"hash":"...","width":4000,"depth":3000,"from":"House.bottom_right","at":[3000,0],"entrance":"left"}
  Give House an 11 x 9m plan instead of its 10 x 10m one and the sauna moves a metre right with its corner, and the
  path to it follows. Its anchor corner's way matters: a building placed from "House.top_left" with "anchor":"bottom_left"
  sits on the house's top side whatever its depth.
- "surround" is paving all round it, that wide: a path round the house.
- A building takes the ground its ground storey's walls and terraces stand on, not the rectangle round it: plants,
  furniture and paths go into the recess of an L and under a balcony. Trees' trunks and other buildings keep off what
  its other storeys cover too. "at", "from", "surround" and a side as "wall" ("House.left") go by the rectangle.
- Each stands on the plot (BUILDING_OUTSIDE_PLOT, which gives its corners past the fence), off the others
  (BUILDING_OVERLAP, which says how far to move) and off the trees' trunks (BUILDING_ON_TREE).
- The plan is mirrored left to right ("mirror":true), then turned clockwise by "rotate" degrees, as plandl orient
  does, before the building is placed. A plot finds each "hash" in the .plandl.json files in its folder and the
  folders below, then in the plan cache (~/.cache/plandl/plans), then on plandl.com, checking every text against its
  hash; --offline skips plandl.com. Any edit to the plan gives it a new hash: write the new one in "hash". plandl
  check --building House=house.plandl.json builds the plot's building House to that file's plan instead of its "hash" or
  "plan", to try a house on the plot before it is saved. PLAN_NOT_FOUND says where it looked. A stored plan's errors are one PLAN_INVALID
  error, and its warnings one warning, PLAN_WARNINGS, each quoting the first with its line; a "hash" naming a plot is
  PLAN_NESTED.
    plandl hash <file>...   (a plan's id, for a building's "hash")
- plandl infer writes a building's "outer_dimensions" and "area", from its plan (net, all storeys), and infers the
  file's plans as it does any plan.
- A carport is a roof on ${CARPORT_POST}mm posts over "width" x "depth", open on every side, where a car parks nose to the side away
  from "entrance", the side it drives in from ("bottom" by default). One car needs at least ${CARPORT_MIN_SIZE.narrow / 1000}m across that side
  and ${CARPORT_MIN_SIZE.long / 1000}m deep from it (CARPORT_TOO_SMALL). One ${CARPORT_TWO_CARS.across / 1000}m or more across its entrance side and ${CARPORT_TWO_CARS.deep / 1000}m deep parks two, side by side, and never
  more. The cars are not written. No span between posts is over ${CARPORT_POST_SPACING / 1000}m, the posts keep clear of the cars' doors and ways,
  and ${CARPORT_MIN_ENTRY}mm stays clear between them to drive in (CARPORT_NO_ENTRY).
- A path from a gate to a carport is a drive, and so is one to a building whose front door is a garage door. It is at least ${DRIVEWAY_GATE_MIN_WIDTH}mm
  wide and starts at a gate as wide (PLOT_NO_DRIVEWAY), on a road (DRIVE_NOT_FROM_ROAD). One such drive is enough:
  other paths there may be walks. A walk, narrower than ${DRIVEWAY_GATE_MIN_WIDTH}mm, leaves a carport by whichever open side gives the
  shortest way, not where the car drives in: "path:Back":{"from":"Cars","to":"House.Deck"}. Name no side.
    "carport:Cars":{"width":3500,"depth":6000,"at":[11000,3000],"entrance":"bottom"},
    "path:Drive":{"from":"Gate","to":"Cars","width":3000}
- A carport's roof is flat. "roof" gives it another, with the parameters and defaults of a roof "over" a terrace (see
  COVERED TERRACES), so "roof":{} is a lean-to. That one falls away from a building less than 300mm from the carport, or else
  towards "bottom": beside a house further off, write "down". "overhang" is 0
  by default where the eaves would reach a building or another roof on posts, and written, one that reaches them is
  ROOF_OVERHANG_RANGE. The 3D view makes a roof under a building's eaves flatter, to pass below them.
    "carport:Guests":{"width":3500,"depth":6000,"at":[15000,3000],"roof":{"type":"hip","pitch":30}}
- A pool is a swimming pool: "width" x "depth" is the water, and a deck "deck" wide (${POOL_DECK}mm by default) is paved all round it.
  "steps":"start" or "end" draws entry steps across its left or right end; without "steps" it has a ladder. It takes
  up the water with its deck.
    "pool:Pool":{"width":8000,"depth":4000,"from":"House.top_left","at":[0,3000],"steps":"start"}`,
    furniture: ["POOL"],
    sources: [`Carports: ${CARPORT_SOURCE}`, `Pools: ${POOL_SOURCE}`]
  },

  options: {
    heading: "OPTIONS",
    lines: [
      `"<kind>:<name>:<group>:<option>":{...}   (any object but a plan, plot, storey, gridline or group, and "grid" and "default"; a pair more for each option it needs)`,
      `"group:<name>":{"label"?:text,"pick"?:"one|any","default"?:option|[option,...]}   (in the plan, a storey or the plot)`
    ],
    text: `- Options are alternatives within one plan that a reader picks: a bedroom furnished for a child or for a couple,
  a porch or none, a garage or a carport. An object whose key ends in :group:option is in the plan only when that
  option is picked; an object without one is in it whatever is picked. Objects of the same option come and go
  together, and an object's parts go with it. Two keys may differ only in their option: a room may be furnished once
  for each. In the bedroom, for a couple or for a child, and a porch:
    "group:Bedroom":{"label":"The bedroom","default":"Couple"},
    "group:Outside":{"label":"Outdoor spaces","pick":"any"},
    "room:Bedroom":{
      "bed:1:Bedroom:Couple":{"wall":"left","offset":900,"width":1600,"nightstands":"both"},
      "wardrobe:1:Bedroom:Couple":{"wall":"right","offset":0,"width":1600},
      "bed:1:Bedroom:Kid":{"wall":"left","offset":200,"width":900},
      "desk:1:Bedroom:Kid":{"wall":"right","offset":0,"width":1200}
    },
    "terrace:Porch:Outside:Porch":{"x":[1,2],"y":[0,1]},
    "roof:1:Outside:Porch:Outside:Porch_roof":{"over":"Porch"}
- The group in a key is the options a reader is offered together; an option is in one group, and every key that
  names it names that group (OPTION_GROUP otherwise). A group object says how its group is picked: "pick":"one" (the
  default) is radio buttons, which pick exactly one option, and "default" names the one a plan starts with
  (GROUP_DEFAULT without it); "pick":"any" is checkboxes, which pick any of them, none unless "default" lists them. "label" is the text a viewer shows for the group; an option is shown by its name, with _ as a
  space.
- A key with two pairs, as roof:1:Outside:Porch:Outside:Porch_roof, puts the object in the plan only when every option
  it names is picked: the porch's roof needs the porch.
- Options and groups are named as spaces are, apart from them. A space's name need only be unique among the objects
  picked together, so a room may be written once in each of a group's options. What is on its walls
  in all of them is then written beside it, with "wall":"Living.top".
- A plan, a plot, a storey, a gridline or a group has no option in its key, and nor have "grid" and "default":
  every option shares the grid and its gridlines, the storeys and the walls' thicknesses. A grid line, named or not,
  that only some options use is still used. A bare key takes no option either: a room's only bed is "bed", but one
  with an option is named, "bed:1:Bedroom:Kid".
- A plot's objects take options as a plan's do, all but the plot itself, whose corners every option shares, with
  its groups in the plot: a carport or a garage beside the house, a pool or none, an open fence or a closed one. Paths
  of different options may share a name, as a drive to the carport and one to the garage may.
    "group:Parking":{"default":"Carport"},
    "carport:Carport:Parking:Carport":{"width":3500,"depth":6000,"from":"House.top_left","anchor":"top_right","at":[-1000,0]},
    "building:Garage:Parking:Garage":{"plan":"Garage","from":"House.top_left","anchor":"top_right","at":[-1000,0]},
    "path:Drive:Parking:Carport":{"from":"Gate","to":"Carport","width":3000},
    "path:Drive:Parking:Garage":{"from":"Gate","to":"Garage","width":3000}
  A building takes its plan as the plan's own defaults pick its options; to offer those options on the plot, give
  each version a building of its own option.
- plandl check checks the plan as its defaults pick it, then once for each set of options a key names, with those
  picked and the rest as by default, so every object is checked. A problem only such a selection has begins "With
  option Kid picked:"; while the defaults have errors, only the other selections' errors are reported. plandl infer
  writes each object's facts as the first selection with the object has them, and "inferred" is held to them, also
  under --option.
    plandl check <file> --option Kid --option Porch   (check, compile, png, describe: --option picks an option, --no-option clears a checkbox, and the plan is read with that selection alone)
- Viewers offer each group as radio buttons or checkboxes and draw the plan as picked; a link keeps the selection
  (opt=Kid,Porch). plandl publish stores the whole plan; with --option its links open with those options picked.
- A patch (section changes) names an object of an option by its whole key: {"plan:House":{"room:Bedroom":
  {"bed:1:Bedroom:Kid":null}}}. --changes applies before --option, so --option may pick an option the patch adds.
- Errors: an option in two groups; a group described twice, or with no options; a "default" that is none of the
  group's options, or several for "pick":"one"; a key that needs two options of one "pick":"one" group, so is never
  in the plan.`
  }
};

const ids = Object.keys(ADDONS) as AddonId[];
const typesOf = <T>(field: (addon: Addon) => readonly T[] | undefined): readonly T[] => ids.flatMap((id) => field(ADDONS[id]) ?? []);

/** The types the add-ons add, which the main specification leaves out of its lists. */
export const ADDON_FURNITURE = typesOf((addon) => addon.furniture);
export const ADDON_ROOM_TYPES = typesOf((addon) => addon.roomTypes);
export const ADDON_DOOR_TYPES = typesOf((addon) => addon.doorTypes);
