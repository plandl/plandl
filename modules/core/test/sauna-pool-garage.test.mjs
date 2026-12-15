// node --test modules/core/test/*.test.mjs (after npm run build) — saunas, pools, garages and garage doors.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parsePlan } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** The diagnostics with these codes, as [code, message] pairs; the plan must have no errors. */
function diagnostics(source, ...codes) {
  const resolved = resolve(source);
  const errors = resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, []);
  return resolved.diagnostics.filter((diagnostic) => codes.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

function errors(source) {
  return resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

// ---------- saunas ----------

const SAUNA_CODES = ["SAUNA_DOOR_OPENS_IN", "SAUNA_NO_SHOWER", "MISSING_FIXTURE", "ROOM_TOO_SMALL", "MISPLACED_FIXTURE", "DOOR_INTO_CORRIDOR", "CLEARANCE_BLOCKED"];

/** A washroom with a shower, and a sauna beside it entered from it. */
const sauna = ({ door = "DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm", shower = true, heater = "HEATER WALL=Sauna_LEFT OFFSET=1.8m PADDING=100mm WIDTH=450mm", bench = "BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2.9m", grid = "GRID LINES_X=[2.5m,5.2m] LINES_Y=[3m]" } = {}) => plan(
  grid,
  "ROOM NAME=Washroom TYPE=BATHROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Sauna TYPE=SAUNA X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Washroom] SIDE=BOTTOM WIDTH=900mm AT=END",
  door,
  "SINK WALL=Washroom_LEFT OFFSET=1m WIDTH=600mm DEPTH=500mm",
  ...(shower ? ["SHOWER WALL=Washroom_LEFT OFFSET=2m WIDTH=900mm"] : []),
  bench,
  heater
);

test("a sauna with its bench, heater, outward door and a shower next door passes", () => {
  assert.deepEqual(diagnostics(sauna(), ...SAUNA_CODES), []);
});

test("a sauna door that swings in: both ways to fix it", () => {
  assert.deepEqual(diagnostics(sauna({ door: "DOOR BETWEEN=[Washroom,Sauna] WIDTH=700mm" }), "SAUNA_DOOR_OPENS_IN"), [[
    "SAUNA_DOOR_OPENS_IN",
    "The door between Washroom and Sauna swings into Sauna (SAUNA). A sauna door opens outward, so a bather who faints against it cannot block it: write DOOR BETWEEN=[Sauna,Washroom], or set OPENING=OUTWARD on Sauna_LEFT."
  ]]);
});

test("a sauna door may swing into a hall without DOOR_INTO_CORRIDOR", () => {
  const source = plan(
    "GRID LINES_X=[2.5m,4.7m] LINES_Y=[3m]",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
    "ROOM NAME=Sauna TYPE=SAUNA X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=END",
    "DOOR BETWEEN=[Sauna,Hall] WIDTH=700mm",
    "SHOWER WALL=Hall_LEFT OFFSET=2m WIDTH=900mm",
    "BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2.9m",
    "HEATER WALL=Sauna_LEFT OFFSET=1.8m PADDING=100mm WIDTH=450mm"
  );
  assert.deepEqual(diagnostics(source, "DOOR_INTO_CORRIDOR", "SAUNA_DOOR_OPENS_IN", "SAUNA_NO_SHOWER"), []);
});

test("no shower next to the sauna: name the rooms it opens onto and where to add one", () => {
  assert.deepEqual(diagnostics(sauna({ shower: false }), "SAUNA_NO_SHOWER"), [[
    "SAUNA_NO_SHOWER",
    "Sauna (SAUNA) opens onto Washroom (BATHROOM), and none has a SHOWER. Bathers shower before and after the sauna: add a SHOWER in Washroom (BATHROOM), or a door from the sauna to a room with one."
  ]]);
});

test("a sauna needs a bench and a heater, and its size", () => {
  assert.deepEqual(diagnostics(sauna({ heater: "", bench: "" }), "MISSING_FIXTURE"), [[
    "MISSING_FIXTURE",
    "Sauna (SAUNA) needs BENCH and HEATER. Standard depths: BENCH 1050mm (2 tiers), HEATER 450mm."
  ]]);
  const small = sauna({ grid: "GRID LINES_X=[2.5m,3.6m] LINES_Y=[3m]", bench: "BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=1m", heater: "HEATER WALL=Sauna_BOTTOM OFFSET=400mm WIDTH=450mm", door: "DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm AT=CENTER" });
  assert.deepEqual(diagnostics(small, "ROOM_TOO_SMALL"), [[
    "ROOM_TOO_SMALL",
    "Sauna (SAUNA) is too small for its type: its narrow side is 1m (minimum 1.2m)."
  ]]);
});

test("the heater's safety distance keeps the bench away", () => {
  // This heater's manual asks 1.5m in front of it: it reaches the lower of the bench's two tiers.
  const close = sauna({ heater: "HEATER WALL=Sauna_LEFT OFFSET=1.8m PADDING=100mm WIDTH=450mm CLEARANCE=1500mm" });
  assert.deepEqual(diagnostics(close, "CLEARANCE_BLOCKED"), [[
    "CLEARANCE_BLOCKED",
    "BENCH in 2 tiers on Sauna_RIGHT (OFFSET 0mm, WIDTH 2900mm) stands by 0.23 m² in the 1500mm clearance in front of HEATER on Sauna_LEFT (OFFSET 1800mm, WIDTH 450mm)."
  ]]);
});

test("a heater outside a sauna is misplaced", () => {
  const source = plan(
    "GRID LINES_X=[4m] LINES_Y=[3m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "HEATER WALL=Living_TOP OFFSET=1m WIDTH=450mm"
  );
  assert.deepEqual(diagnostics(source, "MISPLACED_FIXTURE"), [[
    "MISPLACED_FIXTURE",
    "HEATER on Living_TOP stands in Living (LIVING). A HEATER is a sauna heater (stove): put it in a ROOM TYPE=SAUNA, or leave it out."
  ]]);
});

// ---------- pools ----------

const terrace = (...lines) => plan(
  "GRID LINES_X=[12m] LINES_Y=[4m,11m]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
  "TERRACE NAME=Terrace X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Living,Terrace] WIDTH=900mm",
  "WINDOW WALL=Living_BOTTOM OFFSET=3m WIDTH=2m",
  ...lines
);

test("a pool on a terrace with its deck clear passes, steps or ladder", () => {
  for (const steps of [" STEPS=START", " STEPS=END", ""]) {
    assert.deepEqual(diagnostics(terrace(`POOL WALL=Terrace_TOP OFFSET=2m PADDING=1m WIDTH=8m${steps}`), "CLEARANCE_BLOCKED", "MISPLACED_FIXTURE", "CLEARANCE_INTO_WALL"), []);
  }
  const resolved = resolve(terrace("POOL WALL=Terrace_TOP OFFSET=2m WIDTH=8m STEPS=END"));
  const pool = resolved.furniture.find((item) => item.type === "POOL");
  assert.equal(pool.depth, 4000);
  assert.equal(pool.steps, "END");
  assert.deepEqual(pool.clearance.map((clearance) => [clearance.where, clearance.depth]), [["FRONT", 1200], ["START", 1200], ["END", 1200], ["FRONT_START", 1200], ["FRONT_END", 1200]]);
});

test("a lounger on the pool deck blocks it", () => {
  const source = terrace("POOL WALL=Terrace_TOP OFFSET=2m WIDTH=8m", "LOUNGER WALL=Terrace_LEFT OFFSET=3m WIDTH=700mm DEPTH=1900mm");
  assert.deepEqual(diagnostics(source, "CLEARANCE_BLOCKED"), [[
    "CLEARANCE_BLOCKED",
    "LOUNGER on Terrace_LEFT (OFFSET 3000mm, WIDTH 700mm) stands by 0.77 m² in the 1200mm clearance beside the low-OFFSET end of POOL on Terrace_TOP (OFFSET 2000mm, WIDTH 8000mm)."
  ]]);
});

test("an indoor pool goes in an untyped room; a typed room or a carport is misplaced", () => {
  const room = (type) => plan(
    "GRID LINES_X=[12m] LINES_Y=[8m]",
    `ROOM NAME=Hall${type} X=[0,1] Y=[0,1]`,
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "POOL WALL=Hall_TOP OFFSET=2m PADDING=1.2m WIDTH=8m"
  );
  assert.deepEqual(diagnostics(room(""), "MISPLACED_FIXTURE"), []);
  assert.deepEqual(diagnostics(room(" TYPE=LIVING"), "MISPLACED_FIXTURE"), [[
    "MISPLACED_FIXTURE",
    "POOL on Hall_TOP stands in Hall (LIVING). A pool goes on a TERRACE outdoors, or indoors in a ROOM without TYPE (a pool hall)."
  ]]);
});

test("a pool's deck may not run into a wall", () => {
  const source = plan(
    "GRID LINES_X=[10m] LINES_Y=[6m]",
    "ROOM NAME=Hall X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "POOL WALL=Hall_TOP OFFSET=500mm WIDTH=8m"
  );
  assert.deepEqual(diagnostics(source, "CLEARANCE_INTO_WALL").map(([, message]) => message), [
    "POOL on Hall_TOP (OFFSET 500mm, WIDTH 8000mm) needs 1200mm clear beside its low-OFFSET end, but a wall is 500mm away."
  ]);
});

test("POOL STEPS takes START or END, and turns with the plan", () => {
  assert.deepEqual(errors(terrace("POOL WALL=Terrace_TOP OFFSET=2m WIDTH=8m STEPS=LEFT")), [[
    "INVALID_PARAMETER", "POOL STEPS must be START or END, the end of the pool with the entry steps."
  ]]);
  const mirrored = orientSource(terrace("POOL WALL=Terrace_TOP OFFSET=2m WIDTH=8m STEPS=START"), 0, true);
  assert.match(mirrored, /POOL WALL=Terrace_TOP OFFSET=\S+ WIDTH=8m STEPS=END/);
});

// ---------- garages and garage doors ----------

const GARAGE_CODES = ["GARAGE_NO_DOOR", "GARAGE_DOOR_TOO_NARROW", "GARAGE_DOOR_MISPLACED", "ROOM_TOO_SMALL", "MISPLACED_FIXTURE", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_IN_DOOR_SWING"];

const garage = ({ door = "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL", grid = "GRID LINES_X=[3.4m,6m] LINES_Y=[6.5m]", car = "CAR WALL=Garage_TOP OFFSET=750mm PADDING=700mm WIDTH=1800mm" } = {}) => plan(
  grid,
  "ROOM NAME=Garage TYPE=GARAGE X=[0,1] Y=[0,1]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m",
  "DOOR BETWEEN=[Hall,Garage] WIDTH=900mm",
  door,
  car
);

test("a garage with a car and a sectional door to the street passes", () => {
  assert.deepEqual(diagnostics(garage(), ...GARAGE_CODES), []);
  for (const type of ["ROLLER", "TILT"]) {
    assert.deepEqual(diagnostics(garage({ door: `DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=${type}` }), ...GARAGE_CODES), []);
  }
});

test("a garage door opens overhead: no hinge, no swing, and the car may stand behind it", () => {
  const resolved = resolve(garage({ car: "CAR WALL=Garage_TOP OFFSET=750mm PADDING=1.5m WIDTH=1800mm" }));
  const door = resolved.openings.find((opening) => opening.overhead);
  assert.equal(door.overhead, "SECTIONAL");
  assert.equal(door.hinge, undefined);
  assert.equal(door.swing, undefined);
  assert.deepEqual(door.clearance.map((clearance) => [clearance.where, clearance.depth]), [["FRONT", 800]]);
  const connection = resolved.connections.find((candidate) => candidate.rooms.includes("Garage") && candidate.rooms.includes("OUTSIDE"));
  assert.equal(connection.swingsInto, undefined);
  // The car's tail stands 250mm from the door, in its 800mm landing: it drove in through it.
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.message.includes("garage door")), []);
});

test("a garage door narrower than a car", () => {
  assert.deepEqual(diagnostics(garage({ door: "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2200mm AT=CENTER TYPE=ROLLER" }), "GARAGE_DOOR_TOO_NARROW"), [[
    "GARAGE_DOOR_TOO_NARROW",
    "The ROLLER garage door on Garage_BOTTOM (OFFSET 550mm, WIDTH 2200mm) is too narrow for a car: make WIDTH at least 2400mm for one car, or 4800mm for two."
  ]]);
});

test("a garage with no garage door, or only a hinged one", () => {
  assert.deepEqual(diagnostics(garage({ door: "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=900mm" }), "GARAGE_NO_DOOR"), [[
    "GARAGE_NO_DOOR",
    "Garage (GARAGE) has no garage door to the outside, so no car can drive in. Add for example DOOR BETWEEN=[OUTSIDE,Garage] SIDE=LEFT WIDTH=2500mm TYPE=SECTIONAL."
  ]]);
});

test("a garage door between two rooms is misplaced", () => {
  const source = plan(
    "GRID LINES_X=[3.4m,6.4m] LINES_Y=[6.5m]",
    "ROOM NAME=Garage TYPE=GARAGE X=[0,1] Y=[0,1]",
    "ROOM NAME=Workshop X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL",
    "DOOR BETWEEN=[Garage,Workshop] WIDTH=2500mm AT=CENTER TYPE=SECTIONAL"
  );
  assert.deepEqual(diagnostics(source, "GARAGE_DOOR_MISPLACED"), [[
    "GARAGE_DOOR_MISPLACED",
    "The SECTIONAL garage door on Workshop_LEFT (OFFSET 1950mm, WIDTH 2500mm) joins Workshop and Garage (GARAGE). A garage door lets a car into a GARAGE (or a carport) from the outside or a terrace: move it to an outer wall of a ROOM TYPE=GARAGE, or make it a hinged DOOR (leave out TYPE)."
  ]]);
});

test("a garage too short for a car, and a car parked in a living room", () => {
  const short = garage({ grid: "GRID LINES_X=[3.4m,6m] LINES_Y=[5.5m]", car: "CAR WALL=Garage_TOP OFFSET=750mm PADDING=300mm WIDTH=1800mm" });
  assert.deepEqual(diagnostics(short, "ROOM_TOO_SMALL"), [[
    "ROOM_TOO_SMALL",
    "Garage (GARAGE) is too small for its type: its area is 17.82 m² (minimum 19.2 m²) and its long side is 5.4m (minimum 6m)."
  ]]);
  const living = plan(
    "GRID LINES_X=[4m] LINES_Y=[7m]",
    "ROOM NAME=Living X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "CAR WALL=Living_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm"
  );
  assert.deepEqual(diagnostics(living, "MISPLACED_FIXTURE"), [[
    "MISPLACED_FIXTURE",
    "CAR on Living_TOP stands in Living. A car parks in a carport or a garage: make it ROOM NAME=Living TYPE=GARAGE with a garage door to the outside, or park it in a TERRACE TYPE=CARPORT."
  ]]);
});

test("DOOR TYPE: one of six, and an overhead door takes no HINGE or OPENING", () => {
  assert.deepEqual(errors(garage({ door: "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm TYPE=UP" })), [[
    "INVALID_PARAMETER",
    "DOOR TYPE must be HINGED, SLIDING, POCKET, SECTIONAL, ROLLER or TILT: HINGED swings on hinges (the default), SLIDING slides along the wall, POCKET into it, and SECTIONAL, ROLLER and TILT are garage doors that open overhead."
  ]]);
  assert.deepEqual(errors(garage({ door: "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm TYPE=TILT OPENING=OUTWARD" })), [[
    "CONFLICTING_PARAMETERS",
    "DOOR TYPE=TILT opens overhead and has no leaf to swing, so it takes no OPENING. Remove OPENING, or write TYPE=HINGED for a swinging door."
  ]]);
  const hinged = resolve(garage({ door: "DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=900mm TYPE=HINGED" }));
  const door = hinged.openings.find((opening) => opening.wall === "Garage_BOTTOM");
  assert.equal(door.overhead, undefined);
  assert.equal(door.swing, "INWARD");
});
