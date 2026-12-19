// node --test modules/core/test/*.test.mjs (after npm run build) — GRIDLINE: named grid lines added without renumbering.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLine, lineLabel, orientSource, parsePlan, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => `${diagnostic.code} ${diagnostic.message}`);
const codes = (source) => resolve(source).diagnostics.map((diagnostic) => diagnostic.code);
const bounds = (resolved) => Object.fromEntries([...resolved.rooms, ...resolved.terraces].map((room) => [room.name, room.bounds]));

const house = [
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]",
  "GRIDLINE NAME=Core X=-1.5m FROM=2",
  "GRIDLINE NAME=Hall Y=+1.2m FROM=1",
  "GRIDLINE NAME=Bay X=+1m FROM=Core",
  "GRIDLINE NAME=Porch Y=-1.5m",
  "ROOM NAME=Living X=[0,1] Y=[0,2]",
  "ROOM NAME=Kitchen X=[1,Core] Y=[0,1]",
  "ROOM NAME=Bath X=[Core,Bay] Y=[0,1]",
  "ROOM NAME=Store X=[Bay,2] Y=[0,1]",
  "ROOM NAME=Corridor X=[1,2] Y=[1,Hall]",
  "ROOM NAME=Bed X=[1,2] Y=[Hall,2]",
  "TERRACE NAME=Deck X=[0,2] Y=[Porch,0]"
];

test("a GRIDLINE is placed from FROM, line 0 without it, and joins the grid in order of position", () => {
  const resolved = resolve(plan(...house));
  assert.deepEqual(errors(plan(...house)), []);
  assert.deepEqual(resolved.grid.x, [0, 4000, 6500, 7500, 8000]);
  assert.deepEqual(resolved.grid.y, [-1500, 0, 3000, 4200, 6000]);
  assert.deepEqual(resolved.grid.names, { x: [undefined, undefined, "Core", "Bay", undefined], y: ["Porch", undefined, undefined, "Hall", undefined] });
  assert.deepEqual(bounds(resolved).Bath, { minX: 6500, maxX: 7500, minY: 0, maxY: 3000 });
  assert.deepEqual(bounds(resolved).Deck.minY < 0, true);
});

test("adding a GRIDLINE leaves GRID's indices alone: the plan is the one a renumbered GRID gives", () => {
  const named = resolve(plan(...house));
  const renumbered = resolve(plan(
    "GRID LINES_X=[4m,6.5m,7.5m,8m] LINES_Y=[1.5m,4.5m,5.7m,7.5m]",
    "ROOM NAME=Living X=[0,1] Y=[1,4]",
    "ROOM NAME=Kitchen X=[1,2] Y=[1,2]",
    "ROOM NAME=Bath X=[2,3] Y=[1,2]",
    "ROOM NAME=Store X=[3,4] Y=[1,2]",
    "ROOM NAME=Corridor X=[1,4] Y=[2,3]",
    "ROOM NAME=Bed X=[1,4] Y=[3,4]",
    "TERRACE NAME=Deck X=[0,4] Y=[0,1]"
  ));
  const shifted = Object.fromEntries(Object.entries(bounds(renumbered)).map(([name, box]) => [name, { ...box, minY: box.minY - 1500, maxY: box.maxY - 1500 }]));
  assert.deepEqual(bounds(named), shifted);
  for (const room of named.rooms) assert.equal(room.area, renumbered.rooms.find((other) => other.name === room.name).area, room.name);
  assert.deepEqual(named.grid.outerDimensions, renumbered.grid.outerDimensions);
});

test("a plan without GRIDLINE resolves as before, with no names on its grid", () => {
  const resolved = resolve(plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=A X=[0,1] Y=[0,1]"));
  assert.equal("names" in resolved.grid, false);
  assert.equal(lineLabel(resolved.grid, "X", 1), "1");
});

test("findLine and lineLabel turn GRID's index or a NAME into the resolved grid's index, and back", () => {
  const { grid } = resolve(plan(...house));
  const index = (value) => ({ value, raw: String(value), location: { line: 1, column: 1 } });
  assert.equal(findLine(grid, "X", index(2)), 4);
  assert.equal(findLine(grid, "X", "Bay"), 3);
  assert.equal(findLine(grid, "Y", index(0)), 1);
  assert.deepEqual(findLine(grid, "X", "Hall"), { problem: "axis", count: 2 });
  assert.deepEqual(findLine(grid, "X", "Nope"), { problem: "unknown", count: 2 });
  assert.deepEqual(findLine(grid, "X", index(3)), { problem: "range", count: 2 });
  assert.deepEqual([0, 1, 2, 3, 4].map((at) => lineLabel(grid, "X", at)), ["0", "1", "Core", "Bay", "2"]);
  assert.deepEqual([0, 1, 2, 3, 4].map((at) => lineLabel(grid, "Y", at)), ["Porch", "0", "1", "Hall", "2"]);
});

test("BEARING and COLUMN name a GRIDLINE, and the messages about them name it too", () => {
  const source = plan(
    "GRID LINES_X=[8m] LINES_Y=[5m]",
    "GRIDLINE NAME=Beam X=4m",
    "BEARING X=[Beam]",
    "ROOM NAME=Open X=[0,1] Y=[0,1]",
    "COLUMN X=Beam Y=0",
    "COLUMN X=Beam Y=1"
  );
  const resolved = resolve(source);
  assert.deepEqual(errors(source), []);
  assert.deepEqual(resolved.columns.map((column) => column.at.x), [4000, 4000]);
  assert.match(errors(source.replace("BEARING X=[Beam]\n", ""))[0], /COLUMN_NOT_ON_BEARING_LINE COLUMN X=Beam Y=0 stands where X line Beam \(4m\) crosses Y line 0 \(0m\).*add BEARING X=\[Beam\] or BEARING Y=\[0\]/);
  assert.match(errors(source.replace("COLUMN X=Beam Y=1", "COLUMN X=Beam Y=0"))[0], /DUPLICATE_COLUMN A COLUMN already stands at X=Beam Y=0/);
});

test("errors: a NAME twice, a line on another's spot, an unknown line, the wrong axis, a loop of FROMs", () => {
  const grid = "GRID LINES_X=[4m,8m] LINES_Y=[3m]";
  const room = "ROOM NAME=A X=[0,2] Y=[0,1]";
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=2m", "GRIDLINE NAME=Core X=3m", room))[0], /^DUPLICATE_GRID_LINE GRIDLINE Core is already defined on line 3/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=-4m FROM=2", room))[0], /^GRID_LINE_ON_LINE GRIDLINE Core is at X=4m, where X line 1 already is\. A grid line stands only once: write 1 in place of Core, or move it\./);
  assert.match(errors(plan(grid, "GRIDLINE NAME=A1 X=2m", "GRIDLINE NAME=A2 X=0 FROM=A1", room))[0], /^GRID_LINE_ON_LINE GRIDLINE A2 is at X=2m, where GRIDLINE A1 \(line 3\) already is/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m FROM=Cor", room))[0], /^UNKNOWN_GRID_LINE GRIDLINE Core FROM=Cor names no grid line\./);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m", "ROOM NAME=A X=[0,Cor] Y=[0,1]", "ROOM NAME=B X=[Core,2] Y=[0,1]"))[0], /^UNKNOWN_GRID_LINE A X end Cor names no X grid line\. Did you mean Core\? Write one of GRID's X lines by its index, 0 to 2, or add a line with GRIDLINE NAME=Cor X=<distance from line 0>\./);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Hall Y=1m", "GRIDLINE NAME=Core X=1m FROM=Hall", room))[0], /^GRID_LINE_AXIS GRIDLINE Core is an X line, but FROM=Hall is a Y line \(line 3\)/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Hall Y=1m", "ROOM NAME=A X=[0,Hall] Y=[0,1]", "ROOM NAME=B X=[1,2] Y=[0,Hall]", "ROOM NAME=C X=[1,2] Y=[Hall,1]"))[0], /^GRID_LINE_AXIS A X end Hall is a Y line, but X takes X lines/);
  assert.deepEqual(errors(plan(grid, "GRIDLINE NAME=P X=1m FROM=Q", "GRIDLINE NAME=Q X=1m FROM=P", room)), [
    "GRID_LINE_LOOP GRIDLINE P, Q are each measured FROM another of them, so none can be placed. Measure one of them from line 0 or one of GRID's lines."
  ]);
  assert.match(errors(plan(grid, "GRIDLINE NAME=P X=1m FROM=P", room))[0], /^GRID_LINE_LOOP GRIDLINE P is measured FROM itself/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m FROM=5", room))[0], /^INVALID_GRID_INDEX GRIDLINE Core FROM must be a unitless integer from 0 to 2/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m", "ROOM NAME=A X=[0,3] Y=[0,1]"))[0], /^INVALID_GRID_INDEX A X end must be a unitless integer from 0 to 2, or the NAME of a GRIDLINE on X\./);
});

test("the GRIDLINE line itself: X or Y, a length, FROM a line, a bare NAME", () => {
  const grid = "GRID LINES_X=[4m] LINES_Y=[3m]";
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core"))[0], /^MISSING_PARAMETER GRIDLINE takes X or Y, not both/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m Y=1m"))[0], /^CONFLICTING_PARAMETERS GRIDLINE takes X or Y, not both/);
  assert.match(errors(plan(grid, "GRIDLINE X=1m"))[0], /^MISSING_PARAMETER GRIDLINE requires NAME/);
  assert.match(errors(plan(grid, 'GRIDLINE NAME="Core line" X=1m'))[0], /^INVALID_PARAMETER GRIDLINE NAME must be a bare word .* such as CoreLine/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=Wide"))[0], /^INVALID_PARAMETER GRIDLINE X must be a length from FROM/);
  assert.match(errors(plan(grid, "GRIDLINE NAME=Core X=1m FROM=1.5"))[0], /^INVALID_PARAMETER GRIDLINE FROM must be the grid line it is measured from/);
  assert.match(errors(plan(grid, "ROOM NAME=A X=[0,1] Y=[0,1]", "DOOR WALL=A_BOTTOM OFFSET=+1m WIDTH=900mm"))[0], /in GRID LINES_X and LINES_Y, and in GRIDLINE X and Y\./);
});

test("GRIDLINE is on every storey, and comes before the first STOREY", () => {
  const source = plan(
    "GRID LINES_X=[6m] LINES_Y=[4m]",
    "GRIDLINE NAME=Wall X=3m",
    "STOREY NAME=Ground",
    "ROOM NAME=A X=[0,Wall] Y=[0,1]",
    "ROOM NAME=B X=[Wall,1] Y=[0,1]",
    "STOREY NAME=Upper",
    "ROOM NAME=C X=[0,Wall] Y=[0,1]",
    "ROOM NAME=D X=[Wall,1] Y=[0,1]"
  );
  const resolved = resolve(source);
  assert.deepEqual(errors(source), []);
  assert.deepEqual(resolved.rooms.map((room) => `${room.name} ${room.bounds.maxX}`), ["A 3000", "B 6000", "C 3000", "D 6000"]);
  const late = source.replace("GRIDLINE NAME=Wall X=3m\nSTOREY NAME=Ground", "STOREY NAME=Ground\nGRIDLINE NAME=Wall X=3m");
  assert.match(errors(late)[0], /^GLOBAL_IN_STOREY GRIDLINE applies to every storey\. Move it above the first STOREY line\./);
});

test("an unused GRIDLINE: remove it; an unused GRID line among named ones keeps GRID's index", () => {
  const unused = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.code === "UNUSED_GRID_LINE");
  const [named] = unused(plan("GRID LINES_X=[4m] LINES_Y=[3m]", "GRIDLINE NAME=Spare X=2m", "ROOM NAME=A X=[0,1] Y=[0,1]"));
  assert.equal(named.message, "X line Spare at 2m (GRIDLINE Spare) is the edge of no ROOM, TERRACE, STAIR or VOID. Remove the GRIDLINE NAME=Spare line.");
  assert.deepEqual(named.location, { line: 3, column: 1 });
  const [measured] = unused(plan("GRID LINES_X=[4m,8m] LINES_Y=[3m]", "GRIDLINE NAME=Core X=-1m FROM=2", "ROOM NAME=A X=[0,Core] Y=[0,1]", "ROOM NAME=B X=[Core,2] Y=[0,1]"));
  assert.equal(measured.message, "X line 1 at 4m (4m in LINES_X) is the edge of no ROOM, TERRACE, STAIR or VOID. Drop it: write LINES_X=[8m], and lower every X index above 1 by one.");
  const [from] = unused(plan("GRID LINES_X=[4m,8m] LINES_Y=[3m]", "GRIDLINE NAME=Core X=+1m FROM=1", "ROOM NAME=A X=[0,Core] Y=[0,1]", "ROOM NAME=B X=[Core,2] Y=[0,1]"));
  assert.match(from.message, /^X line 1 at 4m .* Drop it: write LINES_X=\[8m\], and lower every X index above 1 by one, and measure GRIDLINE Core from another line\.$/);
});

test("messages that name grid cells write a GRIDLINE's NAME", () => {
  const source = plan(
    "GRID LINES_X=[3m,6m] LINES_Y=[3m,6m,9m]",
    "GRIDLINE NAME=Mid X=1.5m",
    "ROOM NAME=Left X=[0,Mid] Y=[0,3]",
    "ROOM NAME=Bottom X=[Mid,2] Y=[0,1]",
    "ROOM NAME=Right X=[1,2] Y=[1,2]",
    "ROOM NAME=Top X=[Mid,2] Y=[2,3]"
  );
  const message = resolve(source).diagnostics.find((diagnostic) => diagnostic.code === "ENCLOSED_EMPTY_CELL")?.message;
  assert.match(message, /grid cell X=\[Mid,1\] Y=\[1,2\]/);
});

test("turned and mirrored, a GRIDLINE keeps its NAME, is written from line 0 on its new axis, and the rooms keep their sizes", () => {
  const source = plan(...house);
  const areas = (text) => resolve(text).rooms.map((room) => `${room.name} ${Math.round(room.area)}`);
  const turned = orientSource(source, 1);
  assert.deepEqual(turned.split("\n").slice(1, 12), [
    "GRID LINES_X=[3m,6m] LINES_Y=[4m,8m]",
    "GRIDLINE NAME=Core Y=1.5m",
    "GRIDLINE NAME=Hall X=4.2m",
    "GRIDLINE NAME=Bay Y=0.5m",
    "GRIDLINE NAME=Porch X=-1.5m",
    "ROOM NAME=Living X=[0,2] Y=[1,2]",
    "ROOM NAME=Kitchen X=[0,1] Y=[Core,1]",
    "ROOM NAME=Bath X=[0,1] Y=[Bay,Core]",
    "ROOM NAME=Store X=[0,1] Y=[0,Bay]",
    "ROOM NAME=Corridor X=[1,Hall] Y=[0,1]",
    "ROOM NAME=Bed X=[Hall,2] Y=[0,1]"
  ]);
  assert.deepEqual(areas(turned), areas(source));
  const mirrored = orientSource(source, 0, true);
  assert.match(mirrored, /GRIDLINE NAME=Core X=1.5m\nGRIDLINE NAME=Hall Y=4.2m\nGRIDLINE NAME=Bay X=0.5m\nGRIDLINE NAME=Porch Y=-1.5m/);
  assert.deepEqual(areas(mirrored), areas(source));
  // Four quarter turns are the plan again, every line now written from line 0.
  const round = [1, 2, 3, 4].reduce((text) => orientSource(text, 1), source);
  assert.deepEqual(resolve(round).grid, resolve(source).grid);
  assert.deepEqual(bounds(resolve(round)), bounds(resolve(source)));
});

test("a GRIDLINE given an area in code, past the parser, is refused as a length that is not one", () => {
  const parsed = parsePlan(plan("GRID LINES_X=[4m] LINES_Y=[3m]", "GRIDLINE NAME=Core X=2m", "ROOM NAME=A X=[0,Core] Y=[0,1]", "ROOM NAME=B X=[Core,1] Y=[0,1]"));
  const gridline = parsed.document.definitions.find((definition) => definition.kind === "gridline");
  gridline.offset = { ...gridline.offset, unit: "sqm" };
  const [first] = resolvePlan(parsed.document, parsed.diagnostics).diagnostics;
  assert.deepEqual([first.code, first.message, first.location], ["INVALID_UNIT", "GRIDLINE Core X must be a length, not an area.", { line: 3, column: 22 }]);
  // Written in a plan, the parser refuses it first.
  assert.match(errors(plan("GRID LINES_X=[4m] LINES_Y=[3m]", "GRIDLINE NAME=Core X=2sqm"))[0], /^INVALID_PARAMETER GRIDLINE X must be a length from FROM/);
});

test("cells that are not one rectangle are listed one by one, a GRIDLINE by its NAME", () => {
  const source = plan(
    "GRID LINES_X=[6m] LINES_Y=[3m,6m]",
    "GRIDLINE NAME=Mid X=3m",
    "STOREY NAME=Ground",
    "ROOM NAME=A X=[0,Mid] Y=[0,1]",
    "ROOM NAME=B X=[Mid,1] Y=[1,2]",
    "STOREY NAME=Upper",
    "ROOM NAME=D X=[0,1] Y=[0,2]"
  );
  const overhang = resolve(source).diagnostics.find((diagnostic) => diagnostic.code === "UNSUPPORTED_ROOM");
  assert.match(overhang.message, /^18 m² of D on Upper has no room of Ground under it, at X=\[0,Mid\] Y=\[1,2\], X=\[Mid,1\] Y=\[0,1\]\./);
});

test("a walkway's messages name its GRIDLINE lines, and the plot's", () => {
  const outside = errors(plan(
    "GRID LINES_X=[2m,8m] LINES_Y=[2m,8m]",
    "GRIDLINE NAME=Fence X=1m",
    "ROOM NAME=Home TYPE=LIVING X=[1,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Home] SIDE=BOTTOM WIDTH=900mm",
    "PLOT NAME=Garden X=[Fence,2] Y=[0,2]",
    "WALKWAY X=[0,1] Y=[0,1]"
  ));
  assert.deepEqual(outside, ["OUTSIDE_PLOT WALKWAY X=[0,1] Y=[0,1] reaches outside PLOT Garden X=[Fence,2] Y=[0,2]. A walkway runs on the plot, inside its fence."]);

  // A basement window's well that runs into a walkway with no NAME: the walkway is named by its cells.
  const well = resolve(plan(
    "GRID LINES_X=[3m,8m,9.2m] LINES_Y=[1m,5m,6m]",
    "GRIDLINE NAME=Path X=1m",
    "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE",
    "ROOM NAME=Store X=[1,2] Y=[0,3]",
    "ROOM NAME=Lobby TYPE=CIRCULATION X=[2,3] Y=[0,1]",
    "STAIR NAME=Stair X=[2,3] Y=[1,2] UP=TOP",
    "ROOM NAME=Nook X=[2,3] Y=[2,3]",
    "DOOR BETWEEN=[Store,Lobby] WIDTH=800mm",
    "DOOR BETWEEN=[Store,Nook] WIDTH=800mm",
    "OPENING BETWEEN=[Lobby,Stair] WIDTH=900mm",
    "WINDOW WALL=Store_LEFT OFFSET=2m WIDTH=1.2m",
    "STOREY NAME=Ground HEIGHT=3m",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,3]",
    "ROOM NAME=Porch TYPE=CIRCULATION X=[2,3] Y=[0,1]",
    "ROOM NAME=Landing TYPE=CIRCULATION X=[2,3] Y=[2,3]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm",
    "OPENING BETWEEN=[Hall,Porch] WIDTH=900mm",
    "OPENING BETWEEN=[Hall,Landing] WIDTH=900mm",
    "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm",
    "PLOT NAME=Garden X=[0,3] Y=[0,3]",
    "WALKWAY X=[Path,1] Y=[0,3]"
  ));
  assert.deepEqual(well.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const blocked = well.diagnostics.find((diagnostic) => diagnostic.code === "WINDOW_WELL_BLOCKED");
  assert.match(blocked.message, /^The well of the window on Store_LEFT at OFFSET=2m runs into the walkway at X=\[Path,1\] Y=\[0,3\]\./);
});

test("an index past GRID's own lines is out of range, however many named lines the grid has", () => {
  const { grid } = resolve(plan(...house));
  const index = (value) => ({ value, raw: String(value), location: { line: 1, column: 1 } });
  // X has five lines, two of them named: GRID's own are 0 to 2.
  assert.deepEqual([0, 1, 2].map((at) => findLine(grid, "X", index(at))), [0, 1, 4]);
  assert.deepEqual(findLine(grid, "X", index(4)), { problem: "range", count: 2 });
  assert.deepEqual(findLine(grid, "X", { ...index(1), unit: "m" }), { problem: "range", count: 2 });
  assert.deepEqual(findLine(grid, "X", index(1.5)), { problem: "range", count: 2 });
});
