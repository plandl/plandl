// node --test modules/core/test/*.test.mjs (after npm run build) — COLUMN: where two grid lines cross, one of them bearing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inferSource, orientSource, parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// An open room 8 x 8m over a bearing line at X = 4m, and two rooms beside it whose wall is on Y = 4m.
const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,8m,12m] LINES_Y=[4m,8m]", "BEARING X=[1] Y=[1]", "ROOM NAME=Open X=[0,2] Y=[0,2]",
  "ROOM NAME=Low X=[2,3] Y=[0,1]", "ROOM NAME=High X=[2,3] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Open] SIDE=BOTTOM WIDTH=1m",
  "DOOR BETWEEN=[Open,Low] WIDTH=800mm AT=CENTER", "DOOR BETWEEN=[Open,High] WIDTH=800mm AT=CENTER", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const found = (source, severity) => resolve(source).diagnostics.filter((entry) => entry.severity === severity).map((entry) => `${entry.code} ${entry.message}`);
const warnings = (source) => found(source, "warning");
const errors = (source) => found(source, "error");

test("a column is 250mm square on the crossing, and changes no room", () => {
  const source = plan("COLUMN X=1 Y=1");
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics, []);
  const { outline, ...column } = resolved.columns[0];
  assert.deepEqual(column, { x: 1, y: 1, at: { x: 4000, y: 4000 }, centre: { x: 4000, y: 4000 }, width: 250, depth: 250, location: column.location });
  assert.deepEqual(outline, [{ x: 3875, y: 3875 }, { x: 4125, y: 3875 }, { x: 4125, y: 4125 }, { x: 3875, y: 4125 }]);
  const bare = resolve(plan().replace("BEARING X=[1] Y=[1]", "BEARING Y=[1]"));
  assert.equal(bare.columns, undefined);
  assert.deepEqual(resolved.rooms.map((room) => room.area), bare.rooms.map((room) => room.area));
  const parsed = parseLines(source);
  assert.match(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)), /COLUMN X=1 Y=1 INFER WIDTH=250mm DEPTH=250mm/);
  assert.match(warnings(plan("COLUMN X=1 Y=1 INFER WIDTH=300mm"))[0], /INFER_MISMATCH COLUMN X=1 Y=1: "inferred" says WIDTH=300mm, but the compiler computes 250mm/);
});

test("DEPTH is WIDTH unless written, and a round one is WIDTH across", () => {
  const { columns } = resolve(plan("COLUMN X=1 Y=0 WIDTH=300mm", "COLUMN X=1 Y=1 WIDTH=300mm DEPTH=500mm", "COLUMN X=1 Y=2 SHAPE=ROUND WIDTH=400mm"));
  assert.deepEqual(columns.map(({ width, depth, shape }) => [width, depth, shape]), [[300, 300, undefined], [300, 500, undefined], [400, 400, "ROUND"]]);
  for (const point of columns[2].outline) assert.ok(Math.abs(Math.hypot(point.x - columns[2].centre.x, point.y - columns[2].centre.y) - 200) < 1e-6);
});

test("neither line bearing is an error that names both lines and says what to add", () => {
  const source = plan("COLUMN X=2 Y=1").replace("BEARING X=[1] Y=[1]", "BEARING X=[1]");
  assert.deepEqual(errors(source), [
    "COLUMN_NOT_ON_BEARING_LINE COLUMN X=2 Y=1 stands where X line 2 (8m) crosses Y line 1 (4m), and neither line is in BEARING. A column carries a bearing line: add BEARING X=[2] or BEARING Y=[1]."
  ]);
  for (const line of ["BEARING X=[2]", "BEARING Y=[1]"]) assert.deepEqual(errors(source.replace("ROOM NAME=Open", `${line}\nROOM NAME=Open`)), [], line);
});

test("other errors: the index, the parameters, two on one crossing", () => {
  assert.match(errors(plan("COLUMN X=9 Y=1"))[0], /INVALID_GRID_INDEX COLUMN X must be a unitless integer from 0 to 3/);
  assert.match(errors(plan("COLUMN X=[1,2] Y=1"))[0], /X must be one grid line, an index or a GRIDLINE's NAME; write a COLUMN for each/);
  assert.match(errors(plan("COLUMN X=1"))[0], /MISSING_PARAMETER.*Y/);
  assert.match(errors(plan("COLUMN X=1 Y=1 SHAPE=ROUND DEPTH=300mm"))[0], /is WIDTH across, so it takes no DEPTH/);
  assert.match(errors(plan("COLUMN X=1 Y=1 SHAPE=OVAL"))[0], /SHAPE must be RECTANGLE or ROUND/);
  assert.match(errors(plan("COLUMN X=1 Y=1", "COLUMN X=1 Y=1 WIDTH=300mm"))[0], /DUPLICATE_COLUMN A COLUMN already stands at X=1 Y=1, on line 10/);
});

test("furniture on a column, and one in a clearance, get the OFFSET that clears it", () => {
  // Low's top-left corner: the column reaches 225mm from its line, 175mm out of the 100mm wall.
  const corner = (offset) => warnings(plan("COLUMN X=2 Y=1 WIDTH=450mm", `CABINET WALL=Low_TOP OFFSET=${offset}mm WIDTH=1m`)).filter((entry) => entry.includes("column"));
  const [on] = corner(0);
  assert.match(on, /FURNITURE_OVERLAP The cabinet in Low stands on the column at X line 2, Y line 1 \(8m, 4m\)\. Move it along its wall: OFFSET=175mm\.$/);
  assert.deepEqual(corner(175), []);
  // A sofa whose front faces the column.
  const sofa = (offset) => warnings(plan("COLUMN X=1 Y=1", `SOFA WALL=Open_LEFT OFFSET=${offset}mm PADDING=2.6m WIDTH=2m`));
  assert.match(sofa(3000)[0], /CLEARANCE_BLOCKED The column at X line 1, Y line 1 \(4m, 4m\) .* the sofa in \w+\. .*Move it along its wall: OFFSET=4075mm or OFFSET=1825mm\.$/);
  assert.deepEqual([...sofa(4075), ...sofa(1825)], []);
});

test("a column in an opening, where a French window swings, and where a leaf slides", () => {
  const door = (offset) => warnings(plan("COLUMN X=1 Y=0 WIDTH=300mm", `WINDOW WALL=Open_BOTTOM OFFSET=${offset}mm WIDTH=1m`)).filter((entry) => entry.includes("COLUMN"));
  assert.match(door(3500)[0], /COLUMN_IN_OPENING The column at X line 1, Y line 0 \(4m, 0m\) stands in the window in Open\. Move it along its wall: OFFSET=4100mm or OFFSET=2800mm\. Or make it narrower\.$/);
  assert.deepEqual([...door(4100), ...door(2800)], []);
  const sliding = (slide, type = "SLIDING") => warnings(plan("COLUMN X=2 Y=1 WIDTH=300mm", `DOOR WALL=Low_LEFT OFFSET=2.7m WIDTH=900mm TYPE=${type} SLIDE=${slide}`).replace("DOOR BETWEEN=[Open,Low] WIDTH=800mm AT=CENTER\n", "")).filter((entry) => entry.includes("column"));
  assert.match(sliding("END")[0], /SLIDING_DOOR_BLOCKED The column at X line 2, Y line 1 .*leaf runs 900mm along the wall past the end of the door, within 60mm of its face\. Write SLIDE=START\. Or move/);
  assert.match(sliding("END", "POCKET")[0], /inside the wall\./);
  assert.deepEqual(sliding("START"), []);
});

test("a door's landing covers its swing; with a shallower CLEARANCE its leaf is checked, and a pair moves clear as one", () => {
  const door = (offset, rest) => warnings(`VERSION 1.0\nGRID LINES_X=[4m,8m] LINES_Y=[700mm,8m]\nBEARING X=[1]\nROOM NAME=A X=[0,2] Y=[0,2]\nCOLUMN X=1 Y=1\nDOOR WALL=A_BOTTOM OFFSET=${offset}mm ${rest}`);
  const landing = door(3500, "WIDTH=1m");
  assert.deepEqual(door(3800, "WIDTH=1m"), []);
  assert.equal(landing.length, 1);
  assert.match(landing[0], /CLEARANCE_BLOCKED The column .* in front of the door from A to the outside.*OFFSET=4025mm or OFFSET=2875mm\.$/);
  assert.deepEqual([...door(4025, "WIDTH=1m"), ...door(2875, "WIDTH=1m")], []);
  for (const [width, less] of [["WIDTH=1m", 975], ["WIDTH=1.6m LEAVES=2", 1575]]) {
    const leaf = door(3800, `${width} CLEARANCE=0mm`);
    assert.equal(leaf.length, 1, width);
    assert.match(leaf[0], new RegExp(`COLUMN_IN_OPENING The column at X line 1, Y line 1 \\(4m, 0\\.7m\\) stands where the (double )?door from A to the outside swings open\\. Move it along its wall: OFFSET=4075mm or OFFSET=${3800 - less}mm\\.$`));
    assert.deepEqual([...door(4075, `${width} CLEARANCE=0mm`), ...door(3800 - less, `${width} CLEARANCE=0mm`)], []);
  }
});

test("a column stands in or on the edge of a space, and not in a stair", () => {
  const yard = ["VERSION 1.0", "GRID LINES_X=[4m,8m] LINES_Y=[4m,8m]", "BEARING X=[2]", "ROOM NAME=A X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,A] SIDE=BOTTOM WIDTH=1m", "COLUMN X=2 Y=2"].join("\n");
  assert.match(warnings(yard).find((entry) => entry.startsWith("COLUMN_OUTSIDE")), /The column at X line 2, Y line 2 \(8m, 8m\) stands outside every ROOM, TERRACE and VOID\./);
  // A column's lines count as used grid lines.
  assert.deepEqual(warnings(yard).filter((entry) => entry.startsWith("UNUSED")), []);
});

const house = (ground, upper) => `VERSION 1.0
GRID LINES_X=[4m,8m] LINES_Y=[4m,8m,9m]
BEARING X=[1]
STOREY NAME=Ground
ROOM NAME=Open X=[0,2] Y=[0,2]
STAIR NAME=Stair X=[0,2] Y=[2,3] UP=RIGHT
DOOR BETWEEN=[OUTSIDE,Open] SIDE=BOTTOM WIDTH=1m
OPENING WALL=Open_TOP OFFSET=100mm WIDTH=900mm
${ground}
STOREY NAME=Upper
${upper}
OPENING WALL=East_TOP OFFSET=2.8m WIDTH=900mm
`;
const WALLED = "ROOM NAME=West X=[0,1] Y=[0,2]\nROOM NAME=East X=[1,2] Y=[0,2]\nDOOR BETWEEN=[East,West] WIDTH=800mm";

test("upstairs it needs a column, a bearing wall or an outer wall under it", () => {
  const stacked = (ground, upper) => [...warnings(house(ground, upper)), ...found(house(ground, upper), "advice")].filter((entry) => /STACKED/.test(entry));
  const open = "ROOM NAME=East X=[0,2] Y=[0,2]";
  assert.deepEqual(stacked("", `${open}\nCOLUMN X=1 Y=1`), [
    "COLUMN_NOT_STACKED The column at X line 1, Y line 1 (4m, 4m) on Upper has no column, bearing wall or outer wall under it on Ground. Write COLUMN X=1 Y=1 under STOREY NAME=Ground too, or move it over one."
  ]);
  assert.deepEqual(stacked("COLUMN X=1 Y=1", `${open}\nCOLUMN X=1 Y=1`), []);
  // On the outer wall.
  assert.deepEqual(stacked("", `${open}\nCOLUMN X=1 Y=0`), []);
  // A bearing wall upstairs over an open room: carried once a column stands under its run, whose ends are on the outer walls.
  assert.match(stacked("", WALLED)[0], /BEARING_NOT_STACKED .*stand a COLUMN under it where it starts and ends/);
  assert.equal(stacked("COLUMN X=1 Y=1", WALLED).length, stacked("COLUMN X=1 Y=1\nCOLUMN X=1 Y=2", WALLED).length + 1);
  assert.deepEqual(stacked("COLUMN X=1 Y=1\nCOLUMN X=1 Y=2", WALLED), []);
});

test("COLUMN belongs to its STOREY, and never stands in a stair", () => {
  assert.match(errors(house("", WALLED).replace("STOREY NAME=Ground", "COLUMN X=1 Y=1\nSTOREY NAME=Ground"))[0], /DEFINITION_BEFORE_STOREY/);
  const plan = resolve(house("COLUMN X=1 Y=1", `${WALLED}\nCOLUMN X=1 Y=0 WIDTH=300mm`));
  assert.deepEqual(plan.columns.map(({ storey, y }) => [storey, y]), [["Ground", 1], ["Upper", 0]]);
  const stairs = house("", WALLED).replace("LINES_Y=[4m,8m,9m]", "LINES_Y=[4m,8m,9m,10m]").replace("Y=[2,3] UP", "Y=[2,4] UP").replace("BEARING X=[1]", "BEARING X=[1] Y=[3]").replace("STOREY NAME=Upper", "COLUMN X=1 Y=3\nSTOREY NAME=Upper");
  assert.match(warnings(stairs).find((entry) => entry.startsWith("COLUMN_IN_STAIR")), /stands inside Stair\. Put it on one of the stair's edges, X line 0 or 2, or Y line 2 or 4/);
});

test("turned and mirrored, a column keeps its crossing and its sides", () => {
  const source = plan("COLUMN X=1 Y=0 WIDTH=300mm DEPTH=500mm", "COLUMN X=2 Y=1");
  const line = (text) => text.split("\n").filter((entry) => entry.startsWith("COLUMN"));
  // The grid has 3 X cells and 2 Y cells.
  assert.deepEqual(line(orientSource(source, 0, true)), ["COLUMN X=2 Y=0 WIDTH=300mm DEPTH=500mm", "COLUMN X=1 Y=1"]);
  assert.deepEqual(line(orientSource(source, 1)), ["COLUMN X=0 Y=2 WIDTH=500mm DEPTH=300mm", "COLUMN X=1 Y=1"]);
  for (const [turns, mirror] of [[0, true], [1, false], [2, false], [3, true]]) assert.deepEqual(errors(orientSource(source, turns, mirror)), []);
});

test("drawn filled like the walls' joins, and a room's label moves off one under it", () => {
  const svg = renderSvg(resolve(plan("COLUMN X=1 Y=1")));
  assert.equal(svg.match(/<polygon points="[^"]*" fill="#2d3748" stroke="none"\/>/g).length, renderSvg(resolve(plan())).match(/<polygon points="[^"]*" fill="#2d3748" stroke="none"\/>/g).length + 1);
  const at = (text) => /x="([\d.]+)" y="([\d.]+)"[^>]*>Open</.exec(text).slice(1).map(Number);
  const [from, to] = [at(renderSvg(resolve(plan()))), at(svg)];
  // Its name and area reach about 450mm down from the name's line and 200mm up, and the column 125mm from its middle.
  assert.ok(Math.hypot(to[0] - from[0], to[1] - from[1]) >= 300, `${from} ${to}`);
});
