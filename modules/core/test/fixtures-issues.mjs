// Small plans that bring out each warning `check` has, by its code: used by place.test.mjs and, drawn, by
// modules/renderer/test/issues.test.mjs.
const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";
// A bedroom over a living room, its ensuite to the right, and their doors.
const flat = (...lines) => plan("GRID LINES_X=[4m,6.2m] LINES_Y=[3m,6.6m]",
  "ROOM NAME=Living X=[0,2] Y=[0,1]", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "ROOM NAME=Ensuite X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=LEFT WIDTH=900mm AT=CENTER", ...lines);
const doors = ["DOOR BETWEEN=[Living,Bedroom] WIDTH=900mm AT=END HINGE=RIGHT", "DOOR WALL=Ensuite_BOTTOM OFFSET=1m WIDTH=800mm"];
const pocket = "DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START TYPE=POCKET SLIDE=END";
const sliding = "DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START TYPE=SLIDING SLIDE=END";
// One room, 5m x 4m, with a door at the left.
const room = (type, ...lines) => plan("GRID LINES_X=[5m] LINES_Y=[4m]", `ROOM NAME=Room${type ? ` TYPE=${type}` : ""} X=[0,1] Y=[0,1]`,
  "DOOR BETWEEN=[OUTSIDE,Room] SIDE=LEFT WIDTH=900mm AT=START", ...lines);
// Two storeys joined by a straight stair on the right, its foot at the bottom.
const storeys = ({ stair = "STAIR NAME=Stair X=[1,2] Y=[0,1] UP=TOP", down = "OPENING BETWEEN=[Ground,Stair] WIDTH=900mm AT=START", up = "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=END", lines = "GRID LINES_X=[5m,6.2m,9m] LINES_Y=[5m,8m]", head = [], ground = [], upper = [], upperRoom = "ROOM NAME=Landing X=[0,1] Y=[0,1]" } = {}) => plan(
  lines, ...head, "STOREY NAME=Ground1 HEIGHT=3m", "ROOM NAME=Ground X=[0,1] Y=[0,1]", stair, "DOOR BETWEEN=[OUTSIDE,Ground] SIDE=LEFT WIDTH=900mm", down, ...ground,
  "STOREY NAME=Upper HEIGHT=3m", upperRoom, up, ...upper);
// A plot spec: a 20m square plot, a road along its bottom, and an empty socket for a house in its middle.
const lot = (...lines) => plan("PLOT NAME=Lot POINTS=[(0m,0m),(20m,0m),(20m,20m),(0m,20m)]", "FENCE EDGE=1 BEYOND=ROAD", "BUILDING NAME=House WIDTH=8m DEPTH=8m AT=(6m,8m)", ...lines);
const front = ["GATE NAME=Front EDGE=1", "PATH FROM=Front TO=House"];
// A basement under a one-room house: a store, and a stair up into the hall above.
const basement = ({ height = "2.7m", below = [], above = [] } = {}) => plan("GRID LINES_X=[5m,6.2m] LINES_Y=[4m]",
  `STOREY NAME=Basement HEIGHT=${height} BASEMENT=TRUE`, "ROOM NAME=Store X=[0,1] Y=[0,1]", "STAIR NAME=Stair X=[1,2] Y=[0,1] UP=TOP", "OPENING BETWEEN=[Store,Stair] WIDTH=900mm AT=START", ...below,
  "STOREY NAME=Ground HEIGHT=3m", "ROOM NAME=Hall X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm", "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm AT=END", ...above);
// A two-storey house with a bearing line down its middle.
const columns = (ground, upper, stair = "STAIR NAME=Stair X=[0,2] Y=[2,3] UP=RIGHT") => plan("GRID LINES_X=[4m,8m] LINES_Y=[4m,8m,8500mm,9m]", "BEARING X=[1] Y=[3]", "STOREY NAME=Ground",
  "ROOM NAME=Open X=[0,2] Y=[0,2]", stair, "DOOR BETWEEN=[OUTSIDE,Open] SIDE=BOTTOM WIDTH=1m", "OPENING WALL=Open_TOP OFFSET=100mm WIDTH=900mm", ...ground, "STOREY NAME=Upper", ...upper);

/** A room under the second flight of a U stair. */
const underStair = (...under) => plan("GRID LINES_X=[4m,5.25m,6.5m] LINES_Y=[1.2m,4.8m]", "STOREY NAME=Ground", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,3] Y=[0,1]", "STAIR NAME=Stair X=[1,3] Y=[1,2] UP=TOP SHAPE=U TURN=RIGHT",
  "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm", ...under, "STOREY NAME=Upper", "ROOM NAME=Landing X=[0,3] Y=[0,1]", "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=END");

/** Warnings with no single place. */
export const UNPLACED = {
  // Advice: one bedroom, a kitchen and no toilet anywhere.
  NO_BATHROOM: plan("GRID LINES_X=[4m,8m] LINES_Y=[4m]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm"),
  MISSING_VERSION: room("").replace("VERSION 1.0\n", ""),
  // A building's plan written in the plot spec that no BUILDING places.
  UNUSED_PLAN: lot(...front, "PLAN NAME=Spare", "GRID LINES_X=[3m] LINES_Y=[3m]", "ROOM NAME=Store TYPE=STORAGE X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Store] SIDE=BOTTOM WIDTH=900mm"),
  NO_ENTRANCE: room("").replace(/DOOR.*\n/, ""),
  CIRCULATION_SHARE: room("CIRCULATION"),
  // The storey above covers a whole storey, and a storey no stair comes to.
  ROOF_NOTHING_TO_COVER: storeys({ stair: "ROOM NAME=Side X=[1,2] Y=[0,1]", down: "OPENING BETWEEN=[Ground,Side] WIDTH=900mm", up: "", ground: ["ROOF TYPE=FLAT"], upperRoom: "ROOM NAME=Landing X=[0,2] Y=[0,1]" })
};

/** An apartment of one room, its front door on top. */
const apartment = (...lines) => ["VERSION 1.1", "APARTMENT LEVEL=3", "GRID LINES_X=[6m] LINES_Y=[1.5m,6m]", "ROOM NAME=Room X=[0,1] Y=[1,2]", "DOOR WALL=Room_TOP OFFSET=500mm WIDTH=1m", ...lines].join("\n");

/** A plan for every warning that has a place. */
export const PLACED = {
  ENTRANCE_NOT_OUTSIDE: storeys({ upper: ["DOOR WALL=Landing_LEFT OFFSET=1m WIDTH=900mm ENTRANCE=TRUE"] }),
  // A building placed by a plan of another size than it says.
  BUILDING_SIZE_MISMATCH: lot("BUILDING NAME=Shed WIDTH=9m DEPTH=9m AT=(3m,3m) PLAN=Store", "PLAN NAME=Store", "GRID LINES_X=[3m] LINES_Y=[3m]", "ROOM NAME=Store TYPE=STORAGE X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Store] SIDE=BOTTOM WIDTH=900mm"),
  // A radio group of one option: the wardrobe is always there, and outlined.
  OPTION_ALWAYS_PICKED: room("", "WARDROBE WALL=Room_TOP OFFSET=1m WIDTH=1.6m OPTION=Wardrobe GROUP=Storage"),
  UNREACHABLE_ROOM: flat(doors[1]),
  ACCESS_THROUGH_ROOM: flat(doors[0], pocket).replace("NAME=Bedroom", "NAME=Bedroom TYPE=BATHROOM").replace("NAME=Ensuite", "NAME=Ensuite TYPE=BEDROOM"),
  // Advice, not a warning: the plan has nothing else.
  // Advice: a double bed in 10.89 m².
  BEDROOM_SMALL_FOR_BED: plan("GRID LINES_X=[3.4m,6.4m] LINES_Y=[3.4m]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1400mm"),
  PRIVATE_THROUGH_DAY_ROOM: plan("GRID LINES_X=[2m,6m,9m,11m] LINES_Y=[4m,8m]", "ROOM NAME=Porch TYPE=CIRCULATION X=[0,1] Y=[0,1]", "ROOM NAME=Living TYPE=LIVING X=[1,3] Y=[0,1]",
    "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[1,2]", "ROOM NAME=Bed2 TYPE=BEDROOM X=[2,3] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Porch] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[Porch,Living] WIDTH=900mm", "DOOR BETWEEN=[Living,Bed2] WIDTH=800mm", "DOOR BETWEEN=[Porch,Bed] WIDTH=800mm",
    "WINDOW WALL=Living_BOTTOM OFFSET=1m WIDTH=1200mm", "WINDOW WALL=Bed_TOP OFFSET=1m WIDTH=1200mm", "WINDOW WALL=Bed2_TOP OFFSET=1m WIDTH=1200mm",
    "BED WALL=Bed_LEFT OFFSET=1m WIDTH=1600mm", "BED WALL=Bed2_RIGHT OFFSET=1m WIDTH=900mm",
    "ROOM NAME=Wc TYPE=WC X=[3,4] Y=[0,1]", "DOOR BETWEEN=[Living,Wc] WIDTH=700mm AT=START", "TOILET WALL=Wc_TOP OFFSET=700mm WIDTH=400mm", "SINK WALL=Wc_RIGHT OFFSET=1.5m WIDTH=400mm DEPTH=300mm"),
  ROOM_ONLY_FROM_OUTSIDE: plan("GRID LINES_X=[3m,6m] LINES_Y=[4m]", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]", "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[OUTSIDE,Study] SIDE=BOTTOM WIDTH=900mm"),
  DAY_ROOM_DEEPER: plan("GRID LINES_X=[3m,6m,9m] LINES_Y=[4m,8m]", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[1,2] Y=[0,1]",
    "ROOM NAME=Corridor TYPE=CIRCULATION X=[0,1] Y=[1,2]", "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[1,2]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[0,2]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[Hall,Bed] WIDTH=800mm", "DOOR BETWEEN=[Hall,Corridor] WIDTH=900mm",
    "DOOR BETWEEN=[Corridor,Living] WIDTH=900mm", "OPENING BETWEEN=[Living,Kitchen] WIDTH=900mm"),
  NO_DINING_PLACE: plan("GRID LINES_X=[3m,6m] LINES_Y=[4m,8m]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]", "ROOM NAME=Bed1 TYPE=BEDROOM X=[1,2] Y=[0,1]",
    "ROOM NAME=Bed2 TYPE=BEDROOM X=[0,1] Y=[1,2]", "ROOM NAME=Bed3 TYPE=BEDROOM X=[1,2] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm",
    "SINK WALL=Kitchen_LEFT OFFSET=1m WIDTH=600mm"),
  FEW_BATHROOMS: plan("GRID LINES_X=[3m,6m] LINES_Y=[4m,8m]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,2] Y=[0,1]", "ROOM NAME=Bed1 TYPE=BEDROOM X=[0,1] Y=[1,2]",
    "ROOM NAME=Bed2 TYPE=BEDROOM X=[1,2] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm"),
  WET_ROOM_NOT_STACKED: plan("GRID LINES_X=[3m,6m,9m,12m] LINES_Y=[4m]", "STOREY NAME=Ground", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]", "ROOM NAME=Living TYPE=LIVING X=[1,4] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm", "STOREY NAME=Upper", "ROOM NAME=Bath TYPE=BATHROOM X=[3,4] Y=[0,1]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,3] Y=[0,1]"),
  WET_ROOM_OFF_KITCHEN: flat(...doors).replace("NAME=Living", "NAME=Living TYPE=KITCHEN").replace("NAME=Ensuite", "NAME=Ensuite TYPE=BATHROOM"),
  DOOR_INTO_CORRIDOR: flat("DOOR BETWEEN=[Bedroom,Living] WIDTH=900mm").replace("NAME=Living", "NAME=Living TYPE=CIRCULATION").replace("NAME=Bedroom", "NAME=Bedroom TYPE=BEDROOM"),
  // The hall 1.2m deep before the stair: the front door's leaf, straight ahead of the first step, comes within 400mm of it.
  DOOR_AT_STAIR: storeys({ lines: "GRID LINES_X=[5m,6.2m] LINES_Y=[1.2m,6m]", stair: "ROOM NAME=Hall X=[1,2] Y=[0,1]\nSTAIR NAME=Stair X=[1,2] Y=[1,2] UP=TOP", down: "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm AT=CENTER\nOPENING BETWEEN=[Ground,Hall] WIDTH=900mm\nDOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER", ground: [], upperRoom: "ROOM NAME=Landing X=[0,1] Y=[1,2]" }).replace("NAME=Ground X=[0,1] Y=[0,1]", "NAME=Ground X=[0,1] Y=[0,2]"),
  // Advice: a bathroom 1.3m wide, large enough.
  BATHROOM_NARROW: plan("GRID LINES_X=[1.4m,5m] LINES_Y=[3m]", "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1]", "ROOM NAME=Hall X=[1,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm",
    "TOILET WALL=Bath_TOP OFFSET=300mm WIDTH=520mm", "SHOWER WALL=Bath_BOTTOM OFFSET=0mm WIDTH=900mm", "SINK WALL=Bath_LEFT OFFSET=1.2m WIDTH=500mm DEPTH=400mm"),
  DEAD_END_CORRIDOR: flat("DOOR BETWEEN=[Living,Bedroom] WIDTH=900mm AT=START").replace("NAME=Living", "NAME=Living TYPE=CIRCULATION"),
  NO_WINDOW: room("LIVING"),
  WINDOW_IN_INNER_WALL: flat(...doors, "WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=1m"),
  MISSING_FIXTURE: room("BEDROOM"),
  MISPLACED_FIXTURE: room("BEDROOM", "TOILET WALL=Room_RIGHT OFFSET=1m WIDTH=400mm"),
  ROOM_TOO_SMALL: flat(...doors).replace("NAME=Ensuite", "NAME=Ensuite TYPE=LIVING"),
  CARPORT_TOO_SMALL: lot(...front, "CARPORT NAME=Port WIDTH=2.2m DEPTH=5m AT=(1m,1m)"),
  CARPORT_NO_ENTRY: lot(...front, "CARPORT NAME=Port WIDTH=2.3m DEPTH=2.3m AT=(1m,1m)"),
  SAUNA_DOOR_OPENS_IN: flat("DOOR BETWEEN=[Living,Ensuite] WIDTH=800mm").replace("NAME=Ensuite", "NAME=Ensuite TYPE=SAUNA"),
  SAUNA_NO_SHOWER: flat("DOOR BETWEEN=[Ensuite,Living] WIDTH=800mm").replace("NAME=Ensuite", "NAME=Ensuite TYPE=SAUNA"),
  GARAGE_NO_DOOR: room("GARAGE"),
  GARAGE_DOOR_TOO_NARROW: room("GARAGE", "DOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=2m TYPE=SECTIONAL"),
  GARAGE_DOOR_MISPLACED: room("LIVING", "DOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=2500mm TYPE=SECTIONAL"),
  PLOT_NO_GATE: lot(),
  PLOT_NO_DRIVEWAY: lot(...front, "GATE NAME=Drive EDGE=1 OFFSET=1m WIDTH=1m", "CARPORT NAME=Port WIDTH=3.5m DEPTH=6m AT=(1m,8m)", "PATH FROM=Drive TO=Port"),
  PLOT_NO_STREET_GATE: lot("GATE NAME=Back EDGE=3", "PATH FROM=Back TO=House"),
  BUILDING_NO_PATH: lot("GATE NAME=Front EDGE=1 OFFSET=5m WIDTH=1m"),
  DRIVE_NOT_FROM_ROAD: lot(...front, "FENCE EDGE=4 BEYOND=FIELD", "GATE NAME=Drive EDGE=4 WIDTH=3.5m", "CARPORT NAME=Port WIDTH=3.5m DEPTH=6m AT=(4m,1m) ENTRANCE=LEFT", "PATH FROM=Drive TO=Port"),
  PATH_TOO_NARROW: lot("GATE NAME=Front EDGE=1", "PATH FROM=Front TO=House WIDTH=800mm"),
  PATH_BLOCKED: lot(...front, "GATE NAME=Side EDGE=2", "PATH NAME=Walk FROM=Side TO=House", "BUSH WALL=Walk_LEFT OFFSET=9.2m WIDTH=1m"),
  BARBECUE_NEAR_HOUSE: lot(...front, "BARBECUE AT=(16m,12m) WIDTH=1.4m"),
  WAY_BLOCKED: room("", "TABLE WALL=Room_TOP OFFSET=2400mm WIDTH=1m DEPTH=1800mm CHAIRS=[START,END]", "CABINET WALL=Room_RIGHT OFFSET=1300mm WIDTH=600mm DEPTH=1500mm"),
  PARTITION_DIVIDES_ROOM: room("", "PARTITION WALL=Room_TOP OFFSET=2m DEPTH=3.5m"),
  FURNITURE_OVERLAP: room("", "BED WALL=Room_TOP OFFSET=1m WIDTH=1.6m", "WARDROBE WALL=Room_TOP OFFSET=2.2m WIDTH=1.5m"),
  FURNITURE_IN_DOOR_SWING: room("", "ARMCHAIR WALL=Room_BOTTOM OFFSET=300mm WIDTH=800mm"),
  BIDET_TOO_SHALLOW: room("BATHROOM", "BIDET WALL=Room_TOP OFFSET=1m WIDTH=360mm DEPTH=540mm TYPE=WALL_HUNG BOXED=TRUE"),
  WARDROBE_TOO_SHALLOW: room("", "WARDROBE WALL=Room_TOP OFFSET=1m WIDTH=1.5m DEPTH=400mm"),
  ISLAND_TOO_MANY_STOOLS: room("", "ISLAND WALL=Room_TOP OFFSET=1.5m PADDING=1.2m WIDTH=1.6m STOOLS=FRONT SEATS=4"),
  ISLAND_TOO_SHALLOW: room("", "ISLAND WALL=Room_TOP OFFSET=1.5m PADDING=1.2m WIDTH=1.6m DEPTH=500mm STOOLS=FRONT"),
  BENCH_TOO_SHALLOW: room("SAUNA", "BENCH WALL=Room_TOP OFFSET=1m WIDTH=2m DEPTH=700mm TIERS=2"),
  HANGS_OVER_WINDOW: room("", "WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1.5m", "WALL_CABINET WALL=Room_TOP OFFSET=2m WIDTH=1m"),
  HANGS_OVER_DOOR: room("", "MIRROR WALL=Room_LEFT OFFSET=600mm WIDTH=600mm"),
  HOOD_NOT_OVER_OVEN: room("", "OVEN WALL=Room_TOP OFFSET=1m WIDTH=600mm", "HOOD WALL=Room_TOP OFFSET=1.3m WIDTH=600mm"),
  COOKTOP_NO_LANDING: room("", "CABINET WALL=Room_TOP OFFSET=1m WIDTH=1m", "COOKTOP WALL=Room_TOP OFFSET=1.2m WIDTH=600mm"),
  // Advice: a bed's head against a window.
  BED_HEAD_AT_WINDOW: plan("GRID LINES_X=[4m] LINES_Y=[4m]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]", "DOOR WALL=Bed_BOTTOM OFFSET=200mm WIDTH=900mm",
    "WINDOW WALL=Bed_TOP OFFSET=1.4m WIDTH=1.2m", "BED WALL=Bed_TOP OFFSET=1.2m WIDTH=1.6m NIGHTSTANDS=BOTH"),
  // Advice: a cot under a window.
  COT_AT_WINDOW: plan("GRID LINES_X=[4m] LINES_Y=[4m]", "ROOM NAME=Nursery TYPE=BEDROOM X=[0,1] Y=[0,1]", "DOOR WALL=Nursery_BOTTOM OFFSET=200mm WIDTH=900mm",
    "WINDOW WALL=Nursery_TOP OFFSET=1.4m WIDTH=1.2m", "COT WALL=Nursery_TOP OFFSET=1.2m WIDTH=1.25m"),
  COOKTOP_UNDER_WINDOW: room("", "CABINET WALL=Room_TOP OFFSET=1m WIDTH=2.4m", "COOKTOP WALL=Room_TOP OFFSET=1.8m WIDTH=600mm", "WINDOW WALL=Room_TOP OFFSET=1.5m WIDTH=1.2m"),
  WARDROBE_WALL_GAP: room("", "WARDROBE WALL=Room_TOP OFFSET=60mm WIDTH=1.5m"),
  UNIT_GAP: room("KITCHEN", "OVEN WALL=Room_TOP OFFSET=1m WIDTH=600mm", "CABINET WALL=Room_TOP OFFSET=80mm WIDTH=920mm"),
  // Advice: a coffee table too near its sofa.
  COFFEE_TABLE_CLOSE: room("", "SOFA WALL=Room_TOP OFFSET=1m WIDTH=2m", "TABLE WALL=Room_TOP OFFSET=1.4m PADDING=1.1m WIDTH=1.2m TYPE=COFFEE"),
  SHOWER_NOT_IN_CORNER: room("", "SHOWER WALL=Room_TOP OFFSET=1m WIDTH=900mm DEPTH=900mm SHAPE=QUADRANT CORNER=START"),
  BATH_NOT_IN_CORNER: room("", "BATHTUB WALL=Room_TOP OFFSET=1m WIDTH=1400mm DEPTH=1400mm SHAPE=QUADRANT CORNER=START"),
  CABINET_NOT_IN_CORNER: room("", "CABINET WALL=Room_TOP OFFSET=1m WIDTH=900mm CORNER=START"),
  SINK_NOT_IN_CORNER: room("", "SINK WALL=Room_TOP OFFSET=1m WIDTH=900mm CORNER=START"),
  DESK_NOT_IN_CORNER: room("", "DESK WALL=Room_TOP OFFSET=1m WIDTH=1200mm CORNER=START"),
  FIREPLACE_NOT_IN_CORNER: room("", "FIREPLACE WALL=Room_TOP OFFSET=1m WIDTH=1m CORNER=START", "CHIMNEY WALL=Room_TOP OFFSET=1m WIDTH=400mm"),
  CORRIDOR_WINDOW: apartment("WINDOW WALL=Room_TOP OFFSET=3m WIDTH=1m"),
  BALCONY_GARDEN: apartment("TERRACE NAME=Balcony TYPE=GARDEN X=[0,1] Y=[0,1]"),
  DOOR_OVER_DROP: storeys({ upper: ["DOOR WALL=Landing_LEFT OFFSET=1m WIDTH=1.2m LEAVES=2 OPENING=OUTWARD GLASS=TRUE"] }),
  SLIDING_DOOR_NO_WALL: flat(doors[0], sliding.replace("SLIDE=END", "SLIDE=START")),
  SLIDING_DOOR_BLOCKED: flat(doors[0], sliding, "WARDROBE WALL=Bedroom_RIGHT OFFSET=1.5m WIDTH=1.9m"),
  POCKET_WALL_TOO_THIN: flat(doors[0], pocket).replace("ROOM", "DEFAULT INNER_THICKNESS=80mm\nROOM"),
  POCKET_IN_BEARING_WALL: flat(doors[0], pocket).replace("ROOM", "BEARING X=[1]\nROOM"),
  POCKET_WALL_FIXTURE: flat(doors[0], pocket, "SINK WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=700mm"),
  DOOR_SWINGS_COLLIDE: flat(doors[0].replace("RIGHT", "LEFT"), "DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START HINGE=RIGHT"),
  DOOR_BLOCKS_DOORWAY: flat(doors[0].replace("RIGHT", "LEFT"), pocket),
  // A balcony 2m deep along the front of a two-storey house, over a porch, with nothing under its outer edge.
  BALCONY_UNSUPPORTED: plan("GRID LINES_X=[3m,6m] LINES_Y=[2m,7m]", "STOREY NAME=Ground HEIGHT=3m", "TERRACE NAME=Porch X=[0,2] Y=[0,1]",
    "ROOM NAME=Living X=[0,1] Y=[1,2]", "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=TOP", "DOOR BETWEEN=[Porch,Living] WIDTH=900mm AT=CENTER", "OPENING BETWEEN=[Living,Stair] WIDTH=900mm",
    "STOREY NAME=Upper HEIGHT=3m", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "TERRACE NAME=Balcony X=[0,2] Y=[0,1]",
    "OPENING BETWEEN=[Bedroom,Stair] WIDTH=900mm AT=END", "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm AT=CENTER GLASS=TRUE"),
  DOOR_HINGE_SIDE: flat(doors[0].replace("AT=END HINGE=RIGHT", "AT=START HINGE=LEFT"), doors[1]),
  CLEARANCE_BLOCKED: room("", "BED WALL=Room_TOP OFFSET=1.5m WIDTH=1.6m", "ARMCHAIR WALL=Room_BOTTOM OFFSET=2m WIDTH=800mm PADDING=500mm"),
  CLEARANCE_INTO_WALL: room("", "TABLE WALL=Room_TOP OFFSET=3.2m WIDTH=1.4m DEPTH=800mm PADDING=1m"),
  CURTAINS_BLOCKED: room("", "WINDOW WALL=Room_TOP OFFSET=1.5m WIDTH=1.5m CURTAINS=TRUE", "SOFA WALL=Room_TOP OFFSET=1.2m WIDTH=2m"),
  OPENINGS_OVERLAP: room("", "WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1.5m", "WINDOW WALL=Room_TOP OFFSET=2m WIDTH=1.5m"),
  OPENING_SPANS_ROOMS: flat(...doors, "OPENING WALL=Living_TOP OFFSET=3.5m WIDTH=900mm"),
  ENCLOSED_EMPTY_CELL: plan("GRID LINES_X=[3m,5m,8m] LINES_Y=[3m,5m,8m]", "ROOM NAME=A X=[0,3] Y=[0,1]", "ROOM NAME=B X=[0,1] Y=[1,2]", "ROOM NAME=C X=[2,3] Y=[1,2]", "ROOM NAME=D X=[0,3] Y=[2,3]",
    "DOOR BETWEEN=[OUTSIDE,A] WIDTH=900mm SIDE=BOTTOM", "DOOR BETWEEN=[A,B] WIDTH=900mm", "DOOR BETWEEN=[A,C] WIDTH=900mm", "DOOR BETWEEN=[B,D] WIDTH=900mm"),
  UNUSED_GRID_LINE: room("").replace("[5m]", "[2m,5m]").replace("X=[0,1]", "X=[0,2]"),
  STOREY_NOT_REACHED: storeys({ up: "" }),
  STAIR_NOT_CONNECTED: storeys({ up: "" }),
  STAIR_WRONG_END: storeys({ down: "OPENING BETWEEN=[Ground,Stair] WIDTH=900mm AT=END" }),
  // An L in a corner of the house, left by the floor inside it.
  STAIR_ENDS_AT_WALL: plan("GRID LINES_X=[3.2m,6m] LINES_Y=[2.2m,5m]", "STOREY NAME=Ground HEIGHT=3m", "ROOM NAME=Hall X=[1,2] Y=[0,2]", "ROOM NAME=Store X=[0,1] Y=[1,2]",
    "STAIR NAME=Stair X=[0,1] Y=[0,1] UP=LEFT SHAPE=L TURN=LEFT", "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm AT=END",
    "STOREY NAME=Upper HEIGHT=3m", "ROOM NAME=Landing X=[1,2] Y=[0,2]", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=START"),
  STAIR_TOO_STEEP: storeys({ lines: "GRID LINES_X=[5m,6.2m] LINES_Y=[3m]" }),
  STAIR_TOO_NARROW: storeys({ lines: "GRID LINES_X=[5m,5.7m] LINES_Y=[5m]" }),
  ATTIC_HEADROOM: storeys({ upper: ["ROOF TYPE=HIP KNEE_WALL=1100mm", "WINDOW WALL=Landing_LEFT OFFSET=1000mm WIDTH=1000mm"] }),
  LOW_HEADROOM: underStair("ROOM NAME=Under TYPE=WC X=[2,3] Y=[1,2]", "TOILET WALL=Under_RIGHT OFFSET=2.8m WIDTH=450mm"),
  LOW_FLOOR_EMPTY: underStair("ROOM NAME=Under TYPE=UTILITY X=[2,3] Y=[1,2]"),
  STEPS_BLOCKED: plan("GRID LINES_X=[4m,8m] LINES_Y=[2m,6m]", "ROOM NAME=Hall X=[0,2] Y=[1,2]", "ROOM NAME=Wing X=[1,2] Y=[0,1]", "DOOR WALL=Wing_BOTTOM OFFSET=1m WIDTH=900mm",
    "DOOR BETWEEN=[Hall,Wing] WIDTH=900mm", "DOOR WALL=Hall_BOTTOM OFFSET=1m WIDTH=1m STEPS=2", "DOOR WALL=Wing_LEFT OFFSET=1m WIDTH=900mm STEPS=7"),
  FURNITURE_IN_RAILING: plan("GRID LINES_X=[5m] LINES_Y=[2m,6m]", "ROOM NAME=Hall X=[0,1] Y=[1,2]", "TERRACE NAME=Deck X=[0,1] Y=[0,1]", "DOOR BETWEEN=[Hall,Deck] WIDTH=900mm",
    "STEPS WALL=Deck_BOTTOM", "RAILING WALL=Deck_LEFT TYPE=SOLID", "LOUNGER WALL=Deck_LEFT OFFSET=200mm WIDTH=700mm"),
  WINDOW_WELL_TOO_DEEP: basement({ height: "3.5m", below: ["WINDOW WALL=Store_BOTTOM OFFSET=1m WIDTH=1.2m"] }),
  WINDOW_WELL_BLOCKED: basement({ below: ["WINDOW WALL=Store_BOTTOM OFFSET=500mm WIDTH=1m", "WINDOW WALL=Store_BOTTOM OFFSET=1.8m WIDTH=1m"] }),
  UNSUPPORTED_ROOM: storeys({ upper: ["ROOM NAME=Loose X=[2,3] Y=[0,1]", "DOOR BETWEEN=[Stair,Loose] WIDTH=800mm AT=END"] }),
  VOID_NOT_OVER_ROOM: storeys({ upper: ["VOID NAME=Open X=[2,3] Y=[0,1]"] }),
  BEARING_NOT_STACKED: columns([], ["ROOM NAME=West X=[0,1] Y=[0,2]", "ROOM NAME=East X=[1,2] Y=[0,2]", "DOOR BETWEEN=[East,West] WIDTH=800mm"]),
  COLUMN_NOT_STACKED: columns([], ["ROOM NAME=East X=[0,2] Y=[0,2]", "COLUMN X=1 Y=1"]),
  FIREPLACE_NO_CHIMNEY: room("", "FIREPLACE WALL=Room_TOP OFFSET=1m WIDTH=1.2m"),
  SHAFT_IN_OPENING: room("", "CHIMNEY WALL=Room_TOP OFFSET=1m WIDTH=500mm", "WINDOW WALL=Room_TOP OFFSET=1.2m WIDTH=1m"),
  // A chimney standing out of the ground floor's wall rises through the stair on the storey above.
  SHAFT_IN_STAIR: plan("GRID LINES_X=[4m,5.2m] LINES_Y=[5m]", "STOREY NAME=Ground", "ROOM NAME=Hall X=[0,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm",
    "CHIMNEY WALL=Hall_TOP OFFSET=4.2m WIDTH=600mm DEPTH=300mm", "STOREY NAME=Upper", "ROOM NAME=Landing X=[0,1] Y=[0,1]", "STAIR NAME=Stair X=[1,2] Y=[0,1] UP=TOP",
    "STOREY NAME=Top", "ROOM NAME=Attic X=[0,1] Y=[0,1]"),
  // A chimney in the outer wall leaves the roof at the eaves, with the ridge rising beside it.
  CHIMNEY_STACK_TALL: storeys({ ground: ["CHIMNEY WALL=Ground_TOP OFFSET=1m WIDTH=400mm"] }),
  COLUMN_IN_OPENING: room("", "BEARING X=[1]", "COLUMN X=1 Y=0 WIDTH=300mm", "WINDOW WALL=Room_BOTTOM OFFSET=1800mm WIDTH=1m").replace("[5m]", "[2m,5m]").replace("X=[0,1]", "X=[0,2]"),
  COLUMN_IN_STAIR: columns(["COLUMN X=1 Y=3"], ["ROOM NAME=East X=[0,2] Y=[0,2]"], "STAIR NAME=Stair X=[0,2] Y=[2,4] UP=RIGHT"),
  COLUMN_OUTSIDE: room("", "BEARING X=[2]", "COLUMN X=2 Y=0").replace("LINES_X=[5m]", "LINES_X=[5m,7m]"),
  INFER_MISMATCH: room("", "INFER").replace(/(ROOM.*)\n([^]*)INFER\n/, "$1 INFER AREA=50sqm\n$2")
};
