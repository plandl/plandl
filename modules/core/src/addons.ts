import {
  BARBECUE_CLEARANCE,
  BASEMENT_SOURCE,
  CAR_DOOR_SPAN,
  CARPORT_MIN_ENTRY,
  CARPORT_MIN_SIZE,
  CARPORT_POST,
  CARPORT_POST_SPACING,
  CARPORT_SOURCE,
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
  TREE_TRUNK,
  WALKWAY_MIN_WIDTH,
  WELL_MARGIN,
  WELL_MAX_DEPTH,
  WELL_PROJECTION
} from "./defaults.js";
import { BASEMENT_WINDOW_SILL, SLAB_THICKNESS, TREE_FORMS } from "./heights.js";
import { BEYOND_TYPES, BUSH_TYPES, FENCE_TYPES, TREE_TYPES, type DOOR_TYPES, type FurnitureType, type RoomType } from "./types.js";

// PlanDL's add-ons: the features an ordinary home does without, kept out of the main specification (spec.txt and
// guide.txt) and published as a specification of their own, addons.txt. The compiler reads them like any other line.
//
// Each add-on below is one chapter, complete in itself on top of the main specification: its lines, what they mean, and
// the rules check holds them to. spec.ts adds its sizes, clearances and warnings from the compiler's own tables, and
// leaves its types out of the main specification's lists. To add one, add an entry here, give its warnings its id in
// WARNINGS (analyze.ts), and name it in a section of SPEC_SECTIONS (spec.ts).

export type AddonId = "basements" | "roofs" | "coveredTerraces" | "fireplaces" | "cars" | "plots" | "buildings" | "options";

export interface Addon {
  readonly heading: string;
  /** The lines and parameters it adds, as in the main specification's DEFINITIONS. */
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
const outdoorFurniture = GARDEN_FURNITURE.filter((type) => !GARDEN_PLANTS.includes(type) && type !== "POOL").join(", ");

export const ADDONS: Readonly<Record<AddonId, Addon>> = {
  basements: {
    heading: "BASEMENTS",
    lines: [
      `STOREY NAME=name [LABEL="text"] [HEIGHT=length] BASEMENT=TRUE`
    ],
    text: `- BASEMENT=TRUE marks a storey below the ground. Basements come first, the deepest first, then the ground storey
  (the first STOREY without it) and the storeys above it (BASEMENT_ORDER). The ground storey's floor is at elevation 0
  and a basement's below it: plandl infer writes its ELEVATION=-2.7m. The ground is ${SLAB_THICKNESS}mm below the ground
  storey's floor, under its slab, so the ceiling of a basement just under it is at the ground.
    STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE
    ROOM NAME=Utility TYPE=UTILITY X=[0,1] Y=[0,1]
    STAIR NAME=Stair X=[1,2] Y=[0,1] UP=TOP
    STOREY NAME=Ground HEIGHT=3m
- A basement is reached by a STAIR written under it, rising to the storey above like any stair, with an opening at its
  foot and its head (STOREY_NOT_REACHED otherwise). It has no TERRACE and no door or opening to OUTSIDE
  (BASEMENT_OUTDOORS), and lies under the house: each space of it under rooms, stairs, voids or terraces of the storey
  above (BASEMENT_PAST_HOUSE). The ground storey stands on the ground, so it needs nothing under its rooms; its plot,
  terraces and entrances are a first storey's.
- Only the storey just below the ground storey has windows; one on a storey deeper down is BASEMENT_WINDOW_TOO_DEEP.
  A WINDOW in an outer wall there gets a window well: a pit in the ground outside it, open to the sky, ${m(WELL_PROJECTION)} out from
  the wall's outer face and ${WELL_MARGIN}mm past each end of the window, with retaining walls round it. Its floor is at the
  sill, which is ${BASEMENT_WINDOW_SILL}mm up in a basement (a TALL window's is the floor), so a basement of HEIGHT=2.7m has wells
  2.7 - ${SLAB_THICKNESS / 1000} - ${BASEMENT_WINDOW_SILL / 1000} = 1.35m deep. Deeper than ${m(WELL_MAX_DEPTH)} is WINDOW_WELL_TOO_DEEP: make the basement lower.
- A well must be out in the open: under a room or stair of the storey above it is BASEMENT_WINDOW_UNDER_HOUSE, and
  where it runs into a terrace of the ground storey or another well it is
  WINDOW_WELL_BLOCKED. Both say where the well lies; move the window along its wall or to another.
- A LIVING, KITCHEN, DINING, BEDROOM or OFFICE room in a basement still needs a window (NO_WINDOW); a bedroom's, with
  its well, is also the way out in a fire. A room on a deeper basement gets no daylight: make it a store or a utility.
- Drawings show each well as an outline outside its wall on the basement's plan. In 3D the ground covers the basement's
  walls, each well is a hole in it with its retaining walls, and the sun reaches the basement only through its windows.
- Errors: a basement above a storey that is not one, a plan of basements only, a terrace or a way OUTSIDE in a
  basement, a basement reaching past the storey above, a window deeper than the storey under the ground storey, and a
  window whose well would be under the house.`,
    sources: [`Basements: ${BASEMENT_SOURCE}`]
  },

  roofs: {
    heading: "ROOFS",
    lines: [
      "ROOF [TYPE=HIP|GABLE|SHED|FLAT] [PITCH=degrees] [OVERHANG=length] [DOWN=TOP|BOTTOM|LEFT|RIGHT] [GABLES=[RoomName_SIDE,...]] [COVERS=[TerraceName,...]]"
    ],
    text: `- Every part of a storey with nothing above it has a roof: its rooms, stairs and voids, less what the storey above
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
  straight edge of the roof it lies along. Each is on the roof's storey.
- COVERS=[Terrace] carries this roof on over terraces beside the house: see COVERED TERRACES.
- FLAT takes no PITCH, OVERHANG, DOWN or GABLES; SHED takes no GABLES; HIP and GABLE take no DOWN.
- Errors: two ROOF lines on one storey, a PITCH or OVERHANG out of range, parameters that do not fit the TYPE, a wall in
  GABLES that is unknown, on another storey or not along an eave, and two gables meeting at a corner.
- The roof is drawn in 3D only. plandl orient turns DOWN and the sides in GABLES with the plan.
- Each kind of roof (one of these per storey), then gables named wall by wall:
    ROOF                                # hipped at ${ROOF_PITCH} degrees: the same as no ROOF line
    ROOF TYPE=GABLE                     # gables at the short ends of each wing
    ROOF TYPE=SHED PITCH=12 DOWN=TOP    # one slope, falling towards the top
    ROOF TYPE=FLAT                      # flat, behind a parapet
    STOREY NAME=Upper HEIGHT=2.8m
    ROOF TYPE=GABLE PITCH=40 GABLES=[Bed1_LEFT,Bed2_RIGHT]`
  },

  coveredTerraces: {
    heading: "COVERED TERRACES",
    lines: [
      "ROOF COVERS=[TerraceName,...] [the storey's ROOF parameters: TYPE, PITCH, OVERHANG, DOWN, GABLES]",
      "ROOF OVER=TerraceName [TYPE=SHED|FLAT|HIP|GABLE] [PITCH=degrees] [OVERHANG=length] [DOWN=TOP|BOTTOM|LEFT|RIGHT]"
    ],
    text: `- A terrace is covered in one of two ways: by the house's own roof, carried on over it (COVERS), or by a roof of its
  own, lower and leaning on the house or standing free (OVER). Use COVERS for a terrace in a notch of the house, between
  two wings or under the main roof along a side; use OVER for a veranda or porch built on, or a pavilion.
- COVERS is a parameter of the storey's ROOF line: one roof over its rooms and the terraces it lists. TYPE, PITCH,
  OVERHANG, DOWN and GABLES are that whole roof's, and GABLES may name a terrace's open side, such as Terrace_BOTTOM.
    ROOF COVERS=[Terrace]                      # the hip roof of the house, over the terrace as well
    ROOF TYPE=GABLE PITCH=30 COVERS=[Terrace,Porch]
  Each is a terrace on the ROOF line's storey (UNKNOWN_ROOF_TERRACE, WRONG_STOREY), without a ROOF OVER (DUPLICATE_ROOF),
  and beside a room this roof covers, or beside another terrace in COVERS that is (ROOF_TERRACE_APART). Where the storey
  above stands over part of it, the roof covers the rest; all of it is ROOF_NOTHING_TO_COVER.
- Both leave the terrace outdoor ground, not part of the net area, and cover every terrace merged with the one named.
- ROOF OVER=Terrace is not the storey's roof but a roof on posts over a TERRACE: a veranda, a covered patio, a porch.
  OVER names a terrace on the line's own storey (UNKNOWN_ROOF_TERRACE, WRONG_STOREY); it covers the terrace
  once (DUPLICATE_ROOF).
    TERRACE NAME=Veranda X=[1,3] Y=[2,3]
    ROOF OVER=Veranda                          # a lean-to against the house, falling away from it
    TERRACE NAME=Pavilion X=[2,3] Y=[0,1]
    ROOF OVER=Pavilion TYPE=HIP PITCH=30       # a free-standing hipped roof
- TYPE=SHED (the default) is a lean-to, one slope at ${ROOF_SHED_PITCH} degrees falling towards DOWN. Without DOWN it falls away from the
  house: to the side opposite the one where most of the terrace meets the house wall, BOTTOM if it meets none. A DOWN
  whose side is all house wall is ROOF_DOWN_TO_WALL. TYPE=FLAT is flat, with no parapet. TYPE=HIP and TYPE=GABLE (gables
  at the short ends) are at ${ROOF_PITCH} degrees. PITCH and OVERHANG as for ROOF; OVERHANG is how far the roof reaches past
  the terrace's ground, ${TERRACE_ROOF_OVERHANG}mm by default, or 0 where the terrace meets another covered terrace or a carport. FLAT takes no PITCH, OVERHANG or DOWN; HIP and GABLE no DOWN; none takes GABLES.
- Either roof covers the terrace's ground (see WALLS) and stands on ${CARPORT_POST}mm posts along its open edges, as a carport's: one at each
  end of an open edge, except where a wall of the house meets it and carries the roof, and more between them so no
  span is over ${TERRACE_POST_SPACING / 1000}m. Your own columns replace them: an open edge with a COLUMN on its grid line rests on its columns,
  however far apart, and gets a post only at an end with neither a column nor a wall:
    BEARING Y=[0]
    COLUMN X=2 Y=0                             # a corner of the Pavilion: a column, and no post
  Drawings shade the covered ground, dash its open edges (or with a ROOF OVER that overhangs, the roof's edge, out
  past the ground) and show the posts. A post is as solid as a wall for furniture, doors and their clearances: one in a door's landing or
  a furniture clearance is CLEARANCE_BLOCKED, which gives the OFFSET that moves the door or the furniture so the post
  stands beside it.
- A ROOF OVER a terrace whose cells the storey above covers is ROOF_NOTHING_TO_COVER: that storey's floor is its roof.
- Errors: a ROOF OVER or COVERS that names no terrace on its storey, two roofs over one terrace, a terrace in COVERS
  apart from the rooms that roof covers, COVERS with OVER, and a lean-to falling towards the house wall.
- A carport has a flat roof without a ROOF line; ROOF OVER=Carport gives it another. plandl orient turns DOWN.`,
    sources: [`Covered terraces: ${TERRACE_ROOF_SOURCE}`]
  },

  fireplaces: {
    heading: "FIREPLACES, CHIMNEYS AND VENT CHANNELS",
    lines: [
      "FIREPLACE WALL=Room_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length] [CORNER=START|END | TYPE=FREESTANDING] [CLEARANCE=length]",
      "CHIMNEY WALL=Room_SIDE OFFSET=length WIDTH=length [DEPTH=length]",
      "VENT WALL=Room_SIDE OFFSET=length WIDTH=length [DEPTH=length]"
    ],
    text: `- FIREPLACE is furniture: WIDTH along its wall from OFFSET, DEPTH out into the room. It stands against its wall, its fire
  in the middle of its front. CORNER=START|END stands it in the corner at that end of its wall, its front cut across
  the corner (DEPTH defaults to WIDTH). TYPE=FREESTANDING is a metal stove on legs, ${STOVE_PADDING}mm off its wall unless PADDING says,
  its flue pipe rising from its top and running back into the wall. In the 3D view a click lights its fire.
    FIREPLACE WALL=Living_TOP OFFSET=1.6m WIDTH=1.2m
    FIREPLACE WALL=Den_LEFT OFFSET=0mm WIDTH=900mm CORNER=START
    FIREPLACE WALL=Studio_RIGHT OFFSET=2m WIDTH=600mm DEPTH=450mm TYPE=FREESTANDING
- It keeps ${FIREPLACE_CLEARANCE}mm free in front (CLEARANCE= to change it): the hearth, fireproof floor ${HEARTH_DEPTH}mm deep and ${HEARTH_SIDE}mm past each side,
  drawn in front of it, and room beyond so nothing that burns stands near the fire.
- CHIMNEY and VENT are shafts in a wall: a chimney for a fireplace's smoke, a vent channel to draw stale air out of a
  kitchen, bathroom or WC. Each stands in WALL, WIDTH along it from OFFSET as furniture does, through the whole wall
  and DEPTH out from its inner face into the room, a chimney breast. Without DEPTH it stands out as far as it needs to
  be ${SHAFT_SIZES.CHIMNEY.least}mm deep with its wall (a chimney, round a ${SHAFT_SIZES.CHIMNEY.flue}mm flue) or ${SHAFT_SIZES.VENT.least}mm (a vent, round a ${SHAFT_SIZES.VENT.flue}mm flue): ${SHAFT_SIZES.CHIMNEY.least - 100}mm out of a 100mm inner wall,
  not at all out of a 400mm outer wall. WIDTH is at least that size too.
    CHIMNEY WALL=Living_TOP OFFSET=2m WIDTH=500mm
    VENT WALL=Kitchen_TOP OFFSET=0mm WIDTH=300mm
- A shaft written under a STOREY rises from its floor through every storey above that stands over it, and out of the
  roof over the last. It is drawn on each of those storeys, a hatched block with its flue, and nothing there may use
  its place: furniture on it is FURNITURE_OVERLAP, a door, opening or window in it SHAFT_IN_OPENING, a stair through it
  SHAFT_IN_STAIR, and in a clearance it is CLEARANCE_BLOCKED; each gives the OFFSET that clears it. Rooms above see
  it in their walls, so write it once, on the lowest storey it starts from.
- A fireplace's flue joins the CHIMNEY behind it, on its storey or rising from one below: behind the middle of a
  fireplace or a stove, behind the corner of a corner fireplace. One indoors without one is FIREPLACE_NO_CHIMNEY. A
  fireplace may stand into its chimney's breast. Each storey's fireplace may use the same chimney.
- Above the roof a chimney's stack rises ${STACK_ABOVE_EXIT}mm above where it leaves the roof and ${STACK_ABOVE_NEAR}mm above any roof within ${STACK_NEAR / 1000}m of it,
  whichever is higher; a vent's ${VENT_ABOVE_ROOF}mm. A chimney low on a slope, or beside the wall of a higher storey, needs a tall
  stack: over ${STACK_SLENDERNESS} times its least width is CHIMNEY_STACK_TALL, which says how high it must go. Put a chimney near
  the ridge, or make it wider.`,
    furniture: ["FIREPLACE"],
    sources: [`Fireplaces and chimneys: ${CHIMNEY_SOURCE}`]
  },

  cars: {
    heading: "GARAGES AND CARS",
    lines: [
      "ROOM ... TYPE=GARAGE",
      "DOOR ... TYPE=SECTIONAL|ROLLER|TILT   (a garage door: no LEAVES, HINGE, SLIDE, OPENING or GLASS)",
      "CAR WALL=Name_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length] [CLEARANCE=length]"
    ],
    text: `- ROOM ... TYPE=GARAGE is a garage: a room with walls, built into the house, where a CAR parks, entered by a garage
  door. It needs at least ${GARAGE_MIN_SIZE.narrow / 1000} x ${GARAGE_MIN_SIZE.long / 1000}m inside for one car (ROOM_TOO_SMALL) and a garage door to the outside (GARAGE_NO_DOOR).
  A carport is no part of a building: it stands on the plot, a CARPORT line of the plot spec (see BUILDINGS, CARPORTS AND POOLS).
- DOOR ... TYPE=SECTIONAL|ROLLER|TILT is a garage door. It opens overhead, so it has no HINGE, OPENING or swing:
  drawings show the shut door on the inside face and, dashed, where it lies open. A car may stand in its landing. It is
  at least ${GARAGE_DOOR_MIN_WIDTH}mm wide for one car, 4800mm for two (GARAGE_DOOR_TOO_NARROW), and joins a GARAGE to the
  outside or a terrace (GARAGE_DOOR_MISPLACED).
    DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL
- CAR is a car seen from above, parked nose to its wall in a garage (anywhere else is MISPLACED_FIXTURE): WIDTH is its
  width without mirrors (1800mm), DEPTH its length. It drives in from the side away from the wall. Give it PADDING for
  the walk across its nose.
    CAR WALL=Garage_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm
- A CAR keeps ${FURNITURE_CLEARANCES.CAR.depth}mm across its nose and ${FURNITURE_CLEARANCES.CAR.depth}mm beside its doors: along each long side from ${CAR_DOOR_SPAN.from * 100}% to ${CAR_DOOR_SPAN.to * 100}% of
  its length back from the nose. These strips do not meet round its corners.`,
    furniture: ["CAR"],
    roomTypes: ["GARAGE"],
    doorTypes: ["SECTIONAL", "ROLLER", "TILT"],
    sources: [`Garages: ${GARAGE_SOURCE}`]
  },

  plots: {
    heading: "PLOT SPECS: THE LAND, ITS FENCE, PATHS AND GARDEN",
    lines: [
      `PLOT NAME=name [LABEL="text"] POINTS=[(x,y),(x,y),(x,y),...] [FENCE=${FENCE_TYPES.join("|")}] [BEYOND=${BEYOND_TYPES.join("|")}]`,
      `FENCE EDGE=n [TYPE=${FENCE_TYPES.join("|")}] [BEYOND=${BEYOND_TYPES.join("|")}]`,
      "GATE NAME=name EDGE=n [WIDTH=length] [OFFSET=length]",
      "PATH [NAME=name] FROM=GateOrBuilding TO=GateOrBuilding [WIDTH=length]",
      `TREE AT=(x,y) WIDTH=length [TYPE=${TREE_TYPES.join("|")}]   (round: no DEPTH)`,
      `BUSH AT=(x,y)|WALL=Where OFFSET=length [PADDING=length] WIDTH=length [TYPE=${BUSH_TYPES.join("|")}]`,
      "FLOWERS AT=(x,y)|WALL=Where OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length]",
      "BARBECUE|LOUNGER|TABLE|BENCH AT=(x,y)|WALL=Where OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length]",
      "BARBECUE WALL=TerraceName_SIDE OFFSET=length [PADDING=length] WIDTH=length [DEPTH=length] [CLEARANCE=length]   (in a building, on a terrace)"
    ],
    text: `- A plot spec is a file of its own, apart from the buildings: the land, its fence and gates, the paths across it,
  its trees, plants and garden furniture, and the BUILDING lines that place the buildings on it (see BUILDINGS, CARPORTS AND POOLS). It starts with its
  PLOT line, after VERSION, and has no GRID: it is measured in metres from the plot's origin, its bottom left. A
  building plan (a file that starts with GRID) holds the building alone, with its terraces, balconies and porches;
  a plot's lines in it, or a building's in a plot spec, are errors that say which file each belongs in.
- POINTS lists the plot's corners in order round it, x right and y up, each 0 or more: a polygon of any shape, at
  least three corners, its edges meeting only at its corners (INVALID_PLOT_SHAPE).
    VERSION 1.0
    PLOT NAME=Lot12 POINTS=[(0m,0m),(32m,0m),(34m,28m),(0m,25m)] BEYOND=NEIGHBOUR
- Its edges are numbered from the first corner: edge 1 runs from corner 1 to corner 2, the last edge back to corner 1
  (UNKNOWN_EDGE past them). The whole edge is a fence. FENCE=SOLID (the default) is a close-boarded fence; FENCE=OPEN
  a see-through one of rails, pickets or mesh. A FENCE line sets one edge's TYPE and what lies BEYOND it, over
  PLOT's own (DUPLICATE_FENCE for a second line on an edge).
    FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD
- BEYOND says what lies past the fence: ROAD (a street cars drive on), FOOTPATH (a pavement or a walkway), FIELD,
  FOREST, or NEIGHBOUR (a neighbour's garden). Drawings show it as a ${3}m band outside the edge. A gate opens onto a road
  or footpath where the plot meets one (PLOT_NO_STREET_GATE), and a drive comes from a road.
- GATE stands in the fence of edge EDGE, where the PATH from it comes out of the fence: the compiler places it, on
  that edge, where its paths to the buildings are shortest with fewest turns, and moves it when a building
  brings its door elsewhere. WIDTH is its widest path's by default. A gate with no path is GATE_NO_PATH. OFFSET fixes it
  instead, that far along the edge from its first corner (GATE_OUTSIDE_FENCE past its end, GATE_OVERLAP on another
  gate). A fence needs a gate (PLOT_NO_GATE). Drawings show the fence with posts every ${FENCE_POST_SPACING / 1000}m and each gate open into
  the plot, two leaves above 1.5m.
    GATE NAME=Front EDGE=1 WIDTH=1m
    GATE NAME=Back EDGE=3 OFFSET=6m WIDTH=1m
- PATH is a paved path or drive from a named gate or building to another (UNKNOWN_PATH_END), WIDTH across (${1.2}m by
  default; a drive to a carport ${DRIVEWAY_GATE_MIN_WIDTH / 1000}m). It has no shape of its own: the compiler routes it, along X and Y round the
  buildings, the trees' trunks and what stands on the land, inside the fence, the shortest way with few turns, square
  out of the gate and into the building's entrance. Plug in another house with its door elsewhere, and the path goes to
  the new door. No way through is PATH_NO_ROUTE. A path is at least ${WALKWAY_MIN_WIDTH}mm wide (PATH_TOO_NARROW) and
  has nothing standing on it (PATH_BLOCKED). Every building, carport and pool is reached by paths from a gate
  (BUILDING_NO_PATH). Names are unique across the plot, its gates, buildings, carports, pools and paths (DUPLICATE_NAME).
    PATH NAME=Walk FROM=Front TO=House WIDTH=1.2m
    PATH FROM=House TO=Sauna WIDTH=1m
- TREE stands where it grows, AT the middle of its trunk: a fixed point the buildings keep off (BUILDING_ON_TREE). WIDTH
  is how far its crown spreads; only its ${TREE_TRUNK}mm trunk stands on the ground.
    TREE AT=(5m,20m) WIDTH=6m TYPE=CONIFER
- BUSH, FLOWERS and garden furniture (${outdoorFurniture}) stand AT a point, the middle of the piece, or along
  something, with WALL, OFFSET along it and PADDING out from it, as furniture stands along a wall:
    WALL=EDGE2          the fence of edge 2: OFFSET from its first corner, PADDING into the plot;
    WALL=House_LEFT     a side of a building, carport or pool: OFFSET from its bottom or left end, PADDING away from it; it moves with it;
    WALL=Walk_LEFT      a side of a named path, LEFT or RIGHT walking it from FROM to TO: OFFSET along it, PADDING out from its edge.
  Each stands inside the fence (OUTSIDE_PLOT), off the buildings, carports and pools (ON_BUILDING) and within what it stands along
  (FURNITURE_OUTSIDE_WALL, UNKNOWN_FURNITURE_WALL).
    BUSH WALL=Walk_LEFT OFFSET=1m WIDTH=1m TYPE=FLOWERING
    FLOWERS WALL=EDGE4 OFFSET=2m PADDING=300mm WIDTH=4m DEPTH=1m
    BARBECUE AT=(14m,22m) WIDTH=1.4m
- TREE and BUSH are round: WIDTH across, no DEPTH. TYPE says what kind: DECIDUOUS, the default, is a broadleaf that
  drops its leaves (oak, maple, rowan). A tree is CONIFER (pine, spruce, fir), BIRCH, FRUIT (apple, pear, cherry) or
  PALM; a bush is EVERGREEN (box, holly, laurel) or FLOWERING (lilac, hydrangea, rose). Each is drawn as its kind, and
  in 3D stands its own height: ${TREE_TYPES.map((type) => `${type} ${TREE_FORMS[type].height / 1000}m`).join(", ")}. When the 3D view shows the sun, it
  shows the season of its date and place. FLOWERS is a bed or border: WIDTH along, DEPTH out (default 1000mm).
- BARBECUE is a grill: below 900mm WIDTH a round kettle, wider a gas grill with side shelves. On a plot it stands
  ${BARBECUE_HOUSE_DISTANCE}mm from every building (BARBECUE_NEAR_HOUSE). A building may have one on an open TERRACE; indoors or under
  a ROOF OVER a terrace it is MISPLACED_FIXTURE. Anything that burns keeps ${BARBECUE_CLEARANCE}mm from it: a house wall is
  CLEARANCE_INTO_WALL, which says the PADDING to give it; on the terrace it stands ${BARBECUE_HOUSE_DISTANCE}mm from the outer walls
  (BARBECUE_NEAR_HOUSE).
    BARBECUE WALL=Patio_BOTTOM OFFSET=1m PADDING=3m WIDTH=1.4m
- check prints each building, carport and pool, where it stands, what is plugged in and its way in, then the plot's area and the garden's,
  what the buildings, their surrounds and the paths leave. A plot spec cannot be turned (plandl orient): its corners are
  the land's.
- A changeset (section changes) changes a plot spec as it does a plan. IN= names the plot or a building, carport, pool,
  path or gate, and keeps to the lines about it: its own, a PATH to or from it, a line placed FROM its corner, a plant
  along its side; a fence edge (FENCE EDGE=3, WALL=EDGE3) is the plot's. A point matches in any unit: DELETE TREE
  AT=(4000mm,20m) picks TREE AT=(4m,20m). A line added without APPEND goes after the last line about what its WALL,
  FROM or TO names, else at the end; APPEND IN=<the plot> adds at the end. --changes and --building go together.
    REPLACE BUILDING NAME=House
    BUILDING NAME=House SIZE=[10m,10m] AT=(9m,6m) HASH=CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W
    APPEND IN=House
    BUSH WALL=House_LEFT OFFSET=1m PADDING=500mm WIDTH=1m`,
    furniture: ["TREE", "BUSH", "FLOWERS", "BARBECUE"],
    sources: [`Plots: ${PLOT_SOURCE}`, `Gardens: ${GARDEN_SOURCE}`]
  },

  buildings: {
    heading: "BUILDINGS, CARPORTS AND POOLS ON A PLOT",
    lines: [
      `BUILDING NAME=name [LABEL="text"] SIZE=[length,length] AT=(x,y) [FROM=Name_CORNER] [ANCHOR=BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT] [ENTRANCE=BOTTOM|TOP|LEFT|RIGHT] [ENTRANCE_OFFSET=length] [SURROUND=length] [HASH=plan_id] [ROTATE=0|90|180|270] [MIRROR=TRUE] [INFER OUTER_DIMENSIONS=[length,length] AREA=area]`,
      "CARPORT NAME=name SIZE=[length,length] AT=(x,y) [FROM=...] [ANCHOR=...] [ENTRANCE=SIDE] [SURROUND=length]",
      "POOL NAME=name SIZE=[length,length] AT=(x,y) [FROM=...] [ANCHOR=...] [ENTRANCE=SIDE] [SURROUND=length] [STEPS=START|END] [DECK=length]"
    ],
    text: `- A BUILDING is a building on the plot: a house, a shed, a sauna, a garage. HASH names its plan, a file of its own, by
  its plandl.com id, which plandl hash <file> prints. SIZE is its width (X) and depth (Y) until a plan is found for
  it. With its plan, the BUILDING takes the plan's size, its outer walls and terraces, and its
  front door: the door to the outside from a hall first, a garage door last. ENTRANCE (the side, BOTTOM by default) and
  ENTRANCE_OFFSET (along it from its bottom or left end, the middle by default) stand in for the door while it has no plan.
    BUILDING NAME=House SIZE=[10m,10m] AT=(8m,6m) ENTRANCE=BOTTOM SURROUND=1m HASH=CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W
- AT places its ANCHOR corner (BOTTOM_LEFT by default): at a point of the plot, or, with FROM, that far from a corner of
  another building, carport or pool, so it moves when that one grows or shrinks. One placed FROM another is placed after it
  (UNKNOWN_BUILDING, and BUILDING_CYCLE for two placed from each other).
    BUILDING NAME=Sauna SIZE=[4m,3m] FROM=House_BOTTOM_RIGHT AT=(3m,0m) ENTRANCE=LEFT
  Give House an 11 x 9m plan instead of its 10 x 10m SIZE and the sauna moves a metre right with its corner, and the path to
  it follows. Its anchor corner's way matters: a building placed FROM House_TOP_LEFT with ANCHOR=BOTTOM_LEFT sits on the
  house's top side whatever its depth.
- SURROUND is paving all round it, that wide: a path round the house.
- Each stands on the plot (BUILDING_OUTSIDE_PLOT, which gives its corners past the fence), off the others
  (BUILDING_OVERLAP, which says how far to move) and off the trees' trunks (BUILDING_ON_TREE).
- The building is mirrored left to right (MIRROR=TRUE), then turned clockwise by ROTATE degrees, as plandl orient does,
  before it is placed. A plot spec finds each building by its hash: in the .plandl files in its folder and the
  folders below, then in the plan cache (~/.cache/plandl/plans), then on plandl.com, checking every text against its
  hash; --offline skips plandl.com. Any edit to the building gives it a new hash: write the new one in HASH. plandl check
  --building House=house.plandl takes that file for the BUILDING named House instead, to try a house on the plot before
  it is saved. PLAN_NOT_FOUND says where it looked. A building's errors are one PLAN_INVALID error, and its warnings are
  one warning, PLAN_WARNINGS, each quoting the first with its line; a plot spec named in a BUILDING is PLAN_NESTED.
    plandl hash <file>...   (a building's id, for BUILDING HASH=...)
- plandl infer writes a BUILDING's OUTER_DIMENSIONS and AREA, from its plan, (net, all storeys).
- CARPORT is a carport: a roof on ${CARPORT_POST}mm posts over SIZE, open on every side, where one car parks nose to the side away
  from ENTRANCE, the side it drives in from (BOTTOM by default). One car needs at least ${CARPORT_MIN_SIZE.narrow / 1000} x ${CARPORT_MIN_SIZE.long / 1000}m
  (CARPORT_TOO_SMALL); no span between posts is over ${CARPORT_POST_SPACING / 1000}m, and ${CARPORT_MIN_ENTRY}mm stays clear between them to drive in
  (CARPORT_NO_ENTRY). A drive to it, a PATH, is at least ${DRIVEWAY_GATE_MIN_WIDTH}mm wide and starts at a gate as wide
  (PLOT_NO_DRIVEWAY), on a road (DRIVE_NOT_FROM_ROAD).
    CARPORT NAME=Cars SIZE=[3.5m,6m] AT=(26m,3m) ENTRANCE=BOTTOM
    PATH FROM=Drive TO=Cars
- POOL is a swimming pool: SIZE is the water, and a deck DECK wide (${POOL_DECK}mm by default) is paved all round it.
  STEPS=START|END draws entry steps across its left or right end; without STEPS it has a ladder. It takes up the
  water with its deck.
    POOL NAME=Pool SIZE=[8m,4m] FROM=House_TOP_LEFT AT=(0m,3m) STEPS=START`,
    furniture: ["POOL"],
    sources: [`Carports: ${CARPORT_SOURCE}`, `Pools: ${POOL_SOURCE}`]
  },
  options: {
    heading: "OPTIONS",
    lines: [
      `any line but GRID, GRIDLINE, STOREY, DEFAULT, PLOT and GROUP ... OPTION=option|[option,option] [GROUP=group]`,
      `GROUP NAME=group [LABEL="text"] [PICK=ONE|ANY] [DEFAULT=option|[option,option]]`
    ],
    text: `- Options are alternatives within one plan that a reader picks: a bedroom furnished for a child or for a couple,
  a porch or none, a garage or a carport. A line that ends with OPTION=name is in the plan only when that option is
  picked; a line without OPTION is in it whatever is picked. Lines with the same OPTION come and go together.
    GROUP NAME=Bedroom LABEL="The bedroom"
    BED WALL=Bedroom_LEFT OFFSET=900mm WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Bedroom
    WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m OPTION=Couple
    BED WALL=Bedroom_LEFT OFFSET=200mm WIDTH=900mm OPTION=Kid GROUP=Bedroom
    DESK WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.2m OPTION=Kid
    GROUP NAME=Outside LABEL="Outdoor spaces" PICK=ANY
    TERRACE NAME=Porch X=[1,2] Y=[0,1] OPTION=Porch GROUP=Outside
    ROOF OVER=Porch OPTION=[Porch,Porch_roof]
- GROUP=name puts the line's option in a group, the options a reader is offered together; one line naming the option
  is enough. A GROUP line says how its group is picked: PICK=ONE (the default) is radio buttons, which pick exactly
  one option, the first the plan names unless DEFAULT names another; PICK=ANY is checkboxes, which pick any of them,
  none unless DEFAULT lists them. A group with no GROUP line is PICK=ONE. An option in no group is a checkbox of its
  own, off until picked. LABEL is the text a viewer shows for the group; an option is shown by its name, with _ as a
  space.
- OPTION=[Porch,Porch_roof] puts a line in the plan only when every option it names is picked: the porch's roof needs
  the porch. Such a line takes no GROUP: give each option its GROUP on a line that names it alone.
- Options and groups are named as spaces are, apart from them. A space's NAME need only be unique among the lines
  picked together, so a room may be written once in each of a group's options.
- GRID, GRIDLINE, STOREY, DEFAULT and GROUP lines take no OPTION: every option shares the grid and its named lines,
  the storeys and the walls' thicknesses. A grid line, named or not, that only some options use is still used.
- A plot spec's lines take OPTION and GROUP as a plan's do, all but PLOT, whose corners every option shares: a carport
  or a garage beside the house, a pool or none, an open fence or a closed one. Lines of different options may share a
  NAME, as a path to the carport and one to the garage may.
    GROUP NAME=Parking DEFAULT=Carport
    CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) OPTION=Carport GROUP=Parking
    BUILDING NAME=Garage SIZE=[4.3m,7.2m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) HASH=... OPTION=Garage GROUP=Parking
    PATH NAME=Drive FROM=Gate TO=Carport WIDTH=3m OPTION=Carport
    PATH NAME=Drive FROM=Gate TO=Garage WIDTH=3m OPTION=Garage
  A BUILDING takes its plan as the plan's own defaults pick its options; to offer those options on the plot, give
  each version a BUILDING of its own option.
- plandl check checks the plan as its defaults pick it, then once for each set of options a line names, with those
  picked and the rest as by default, so every line is checked. A problem only such a selection has begins "With
  option Kid picked:"; while the defaults have errors, only the other selections' errors are reported. plandl infer
  writes each line's facts as the first selection with the line has them, and INFER on the line is held to them, also
  under --option.
    plandl check <file> --option Kid --option Porch   (check, compile, png, describe: --option picks an option, --no-option clears a checkbox, and the plan is read with that selection alone)
- Viewers offer each group as radio buttons or checkboxes and draw the plan as picked; a link keeps the selection
  (opt=Kid,Porch). plandl publish stores the whole plan; with --option its links open with those options picked.
- A changeset (section changes) tells an option's line from the others' by OPTION: DELETE BED IN=Bedroom OPTION=Kid.
  DELETE GROUP NAME=Outside picks a group's line. A line it adds with OPTION goes after the other lines of its option,
  and --changes applies before --option, so --option may pick an option the changeset adds.
- Errors: OPTION on GRID, GRIDLINE, STOREY, DEFAULT, PLOT or GROUP; GROUP without OPTION, or with several; an option in two
  groups; a group described twice, or with no options; a DEFAULT that is none of the group's options, or several for
  PICK=ONE; a line that needs two options of one PICK=ONE group, so is never in the plan.`
  }
};

const ids = Object.keys(ADDONS) as AddonId[];
const typesOf = <T>(field: (addon: Addon) => readonly T[] | undefined): readonly T[] => ids.flatMap((id) => field(ADDONS[id]) ?? []);

/** The types the add-ons add, which the main specification leaves out of its lists. */
export const ADDON_FURNITURE = typesOf((addon) => addon.furniture);
export const ADDON_ROOM_TYPES = typesOf((addon) => addon.roomTypes);
export const ADDON_DOOR_TYPES = typesOf((addon) => addon.doorTypes);
