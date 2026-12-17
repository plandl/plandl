// node --test modules/core/test/*.test.mjs (after npm run build) — where a COLUMN stands: on an outer edge its outer face
// lines up with the outer walls', elsewhere it is centred on its grid line, each axis on its own.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parsePlan, resolvePlan } from "@plandl/core/internal";

const GRID = "GRID LINES_X=[4m,8m] LINES_Y=[4m,8m]";
function resolve(...lines) {
  const parsed = parsePlan(["VERSION 1.0", ...lines].join("\n") + "\n");
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((entry) => entry.severity === "error"), []);
  return plan;
}
const box = ({ outline }) => {
  const [xs, ys] = [outline.map((point) => point.x), outline.map((point) => point.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((value) => Math.round(value));
};
/** Each column's low X, high X, low Y and high Y, mm. */
const boxes = (...lines) => resolve(...lines).columns.map(box);
const around = (x, y, size = 250) => [x - size / 2, x + size / 2, y - size / 2, y + size / 2];

// By default an outer wall is 400mm: 50mm inside its grid line and 350mm outside, or 125mm and 275mm on a bearing line.

test("in an outer wall the column's outer face is the wall's, whatever its size; along the wall it is centred", () => {
  const room = [GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[0,2]"];
  for (const size of [250, 400, 600]) {
    assert.deepEqual(boxes(...room, `COLUMN X=1 Y=0 WIDTH=300mm DEPTH=${size}mm`, `COLUMN X=1 Y=2 WIDTH=300mm DEPTH=${size}mm`), [[3850, 4150, -350, size - 350], [3850, 4150, 8350 - size, 8350]]);
  }
  // A bearing outer wall reaches 275mm out, and a 400mm column fills it.
  assert.deepEqual(boxes(GRID, "BEARING X=[0,2]", "ROOM NAME=A X=[0,2] Y=[0,2]", "COLUMN X=0 Y=1 WIDTH=400mm", "COLUMN X=2 Y=1 WIDTH=400mm"), [[-275, 125, 3800, 4200], [7875, 8275, 3800, 4200]]);
  // SHAPE=ROUND touches the outer face with its diameter.
  const [[, , low, high]] = boxes(...room, "COLUMN X=1 Y=0 SHAPE=ROUND WIDTH=300mm");
  assert.deepEqual([low, high], [-350, -50]);
});

test("at an outside corner both faces line up; in the middle of a room neither moves", () => {
  const plan = resolve(GRID, "BEARING X=[0,1,2]", "ROOM NAME=A X=[0,2] Y=[0,2]", "COLUMN X=0 Y=0", "COLUMN X=2 Y=0", "COLUMN X=2 Y=2", "COLUMN X=0 Y=2", "COLUMN X=1 Y=1");
  assert.deepEqual(plan.columns.map(box), [[-275, -25, -350, -100], [8025, 8275, -350, -100], [8025, 8275, 8100, 8350], [-275, -25, 8100, 8350], around(4000, 4000)]);
  // `at` stays the crossing, which the messages name; `centre` is the column's own middle.
  assert.deepEqual([plan.columns[0].at, plan.columns[0].centre], [{ x: 0, y: 0 }, { x: -150, y: -225 }]);
  assert.deepEqual([plan.columns[4].at, plan.columns[4].centre], [{ x: 4000, y: 4000 }, { x: 4000, y: 4000 }]);
});

test("where an inner wall meets an outer one, the column is centred on the inner wall", () => {
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,2]", "ROOM NAME=B X=[1,2] Y=[0,2]", "COLUMN X=1 Y=0", "COLUMN X=1 Y=1"), [[3875, 4125, -350, -100], around(4000, 4000)]);
});

test("at an inside corner both faces line up with the two outer walls, with or without inner walls on the same lines", () => {
  const expected = [[4025, 4275, 3650, 3900]];
  // The notch is the low-Y, high-X quarter.
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,2] MERGE=[B]", "ROOM NAME=B X=[1,2] Y=[1,2]", "COLUMN X=1 Y=1"), expected);
  // Line X=1 is an outer wall below the crossing and an inner wall above it.
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,2]", "ROOM NAME=B X=[1,2] Y=[1,2]", "COLUMN X=1 Y=1"), expected);
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,1]", "ROOM NAME=C X=[0,1] Y=[1,2]", "ROOM NAME=B X=[1,2] Y=[1,2]", "COLUMN X=1 Y=1"), expected);
});

test("two rooms that only touch at a corner face opposite ways: centred", () => {
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,1]", "ROOM NAME=B X=[1,2] Y=[1,2]", "COLUMN X=1 Y=1"), [around(4000, 4000)]);
});

const PORCH = [GRID, "ROOM NAME=House X=[0,2] Y=[1,2]", "TERRACE NAME=Porch X=[0,2] Y=[0,1]"];

test("on a terrace's open edge it stands flush with the ground, and in its middle it is centred", () => {
  const plan = resolve(...PORCH, "BEARING X=[1]", "COLUMN X=1 Y=0");
  assert.deepEqual(plan.columns.map(box), [[3875, 4125, -350, -100]]);
  assert.equal(plan.terraces[0].outline.bounds.minY, -350);
  // At its corners, on both axes.
  assert.deepEqual(boxes(...PORCH, "BEARING Y=[0]", "COLUMN X=0 Y=0 WIDTH=400mm", "COLUMN X=2 Y=0 WIDTH=400mm"), [[-350, 50, -275, 125], [7950, 8350, -275, 125]]);
  // A carport's edge is the same, and so is a terrace's under the house's roof.
  for (const [type, ...roof] of [[" TYPE=CARPORT"], ["", "ROOF COVERS=[Porch]"]]) {
    assert.deepEqual(boxes(...PORCH.map((line) => line.replace("NAME=Porch", `NAME=Porch${type}`)), ...roof, "BEARING X=[1]", "COLUMN X=1 Y=0"), [[3875, 4125, -350, -100]]);
  }
  assert.deepEqual(boxes(GRID, "BEARING X=[1]", "TERRACE NAME=Deck X=[0,2] Y=[0,2]", "COLUMN X=1 Y=1"), [around(4000, 4000)]);
});

test("the house wall behind a terrace is an outer wall: its outer face is the terrace's side", () => {
  // In the middle of that wall, and at the house's corners, where the terrace's open side meets the wall.
  assert.deepEqual(boxes(...PORCH, "BEARING Y=[1]", "COLUMN X=1 Y=1", "COLUMN X=0 Y=1"), [[3875, 4125, 3725, 3975], [-350, -100, 3725, 3975]]);
  // A terrace that ends partway along the wall: line X=1 is its open edge below the crossing.
  assert.deepEqual(boxes(GRID, "BEARING Y=[1]", "ROOM NAME=House X=[0,2] Y=[1,2]", "TERRACE NAME=Porch X=[0,1] Y=[0,1]", "COLUMN X=1 Y=1"), [[4100, 4350, 3725, 3975]]);
  // The same where an inner wall goes on inside: the outer edge decides.
  assert.deepEqual(boxes(GRID, "BEARING Y=[1]", "ROOM NAME=Left X=[0,1] Y=[1,2]", "ROOM NAME=Right X=[1,2] Y=[1,2]", "TERRACE NAME=Porch X=[0,1] Y=[0,1]", "COLUMN X=1 Y=1"), [[4100, 4350, 3725, 3975]]);
  // A terrace between two wings: at a wing's corner the outer side of its wall faces the terrace.
  assert.deepEqual(boxes("GRID LINES_X=[4m,8m,12m] LINES_Y=[3m,7m]", "BEARING Y=[0]", "ROOM NAME=House X=[0,3] Y=[1,2]", "ROOM NAME=West X=[0,1] Y=[0,1]", "ROOM NAME=East X=[2,3] Y=[0,1]", "TERRACE NAME=Deck X=[1,2] Y=[0,1]", "COLUMN X=1 Y=0", "COLUMN X=2 Y=0"),
    [[4100, 4350, -275, -25], [7650, 7900, -275, -25]]);
});

test("two terraces side by side, merged or not: centred between them, flush with the edge they share", () => {
  for (const merge of ["", " MERGE=[East]"]) {
    const decks = [GRID, "BEARING X=[1]", `TERRACE NAME=West X=[0,1] Y=[0,2]${merge}`, "TERRACE NAME=East X=[1,2] Y=[0,2]"];
    assert.deepEqual(boxes(...decks, "COLUMN X=1 Y=0", "COLUMN X=1 Y=1"), [[3875, 4125, -350, -100], around(4000, 4000)], merge);
  }
  // At an L's inside corner both edges count, and the column stands on the ground.
  const ell = resolve(GRID, "BEARING X=[1]", "TERRACE NAME=Deck X=[0,2] Y=[0,1] MERGE=[Wing]", "TERRACE NAME=Wing X=[0,1] Y=[1,2]", "COLUMN X=1 Y=1");
  assert.deepEqual(ell.columns.map(box), [[4025, 4275, 4100, 4350]]);
});

test("where the ground keeps to its grid line, so does the column: at a walkway and at the plot's fence", () => {
  const yard = ["GRID LINES_X=[2m,4m,6m,8m] LINES_Y=[2m,5m,9m]", "BEARING X=[2]", "ROOM NAME=House X=[0,4] Y=[2,3]", "TERRACE NAME=Deck X=[0,4] Y=[1,2]", "PLOT NAME=Garden X=[0,4] Y=[0,3]"];
  const at = (...lines) => boxes(...yard, ...lines, "COLUMN X=2 Y=1")[0].slice(2);
  assert.deepEqual(at(), [1650, 1900]);
  assert.deepEqual(at("WALKWAY X=[1,3] Y=[0,1]"), [2000, 2250]);
  // A walkway on one side only: the ground beside it still reaches out.
  assert.deepEqual(at("WALKWAY X=[2,3] Y=[0,1]"), [1650, 1900]);
  const fenced = resolve("GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]", "BEARING X=[1]", "ROOM NAME=House X=[0,2] Y=[1,2]", "TERRACE NAME=Deck X=[0,2] Y=[0,1]", "PLOT NAME=Garden X=[0,2] Y=[0,2]", "COLUMN X=1 Y=0");
  assert.equal(fenced.terraces[0].outline.bounds.minY, 0);
  assert.deepEqual(box(fenced.columns[0]).slice(2), [0, 250]);
});

test("a diagonal wall moves nothing: the straight walls at the crossing decide", () => {
  // Its right-angle corner is an outside corner. Its other end on X line 0 has only the LEFT wall, so it is centred on Y.
  assert.deepEqual(boxes("GRID LINES_X=[4m,8m] LINES_Y=[4m]", "BEARING X=[0]", "ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT", "COLUMN X=0 Y=0", "COLUMN X=0 Y=1"), [[-275, -25, -350, -100], [-275, -25, 3875, 4125]]);
  // Between two rooms, a diagonal is an inner wall, and the corner it runs to is still the house's corner.
  assert.deepEqual(boxes("GRID LINES_X=[4m] LINES_Y=[4m]", "BEARING X=[0]", "ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT", "ROOM NAME=B X=[0,1] Y=[0,1] HALF=TOP_RIGHT", "COLUMN X=0 Y=1"), [[-275, -25, 4100, 4350]]);
});

test("DEFAULT thicknesses move the outer face", () => {
  const thick = ["DEFAULT INNER_THICKNESS=120mm BEARING_THICKNESS=300mm OUTER_THICKNESS=500mm", "ROOM NAME=A X=[0,2] Y=[0,2]"];
  assert.deepEqual(boxes(GRID, ...thick, "BEARING Y=[1]", "COLUMN X=0 Y=1"), [[-440, -190, 3875, 4125]]);
  assert.deepEqual(boxes(GRID, ...thick, "BEARING X=[0]", "COLUMN X=0 Y=1"), [[-350, -100, 3875, 4125]]);
});

test("a site's terraces keep to their grid lines, and so does a column on their edge", () => {
  const parsed = parsePlan(`VERSION 1.0\nGRID LINES_X=[4m,8m,30m] LINES_Y=[4m,20m]\nBEARING X=[1]\nTERRACE NAME=Deck X=[0,2] Y=[0,1]\nCOLUMN X=1 Y=0\nPLAN NAME=House HASH=${"1".repeat(43)} X=2 Y=1\n`);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.terraces[0].outline.bounds, { minX: 0, minY: 0, maxX: 8000, maxY: 4000 });
  assert.deepEqual(box(plan.columns[0]), [3875, 4125, 0, 250]);
});

test("each storey decides for itself, and columns stack by their crossing", () => {
  // Ground: a room under the whole balcony. Upper: the balcony's edge is on Y line 1.
  const house = (...upper) => resolve("GRID LINES_X=[4m,8m] LINES_Y=[2m,4m,8m]", "BEARING X=[1]", "STOREY NAME=Ground", "ROOM NAME=Hall X=[0,2] Y=[0,3]", "COLUMN X=1 Y=1",
    "STOREY NAME=Upper", ...upper);
  const balcony = house("ROOM NAME=Bed X=[0,2] Y=[2,3]", "TERRACE NAME=Balcony X=[0,2] Y=[1,2]", "COLUMN X=1 Y=1");
  assert.deepEqual(balcony.columns.map(box), [around(4000, 2000), [3875, 4125, 1650, 1900]]);
  assert.deepEqual(balcony.diagnostics.filter((entry) => entry.code === "COLUMN_NOT_STACKED"), []);
  // Through a double-height void both storeys' columns stand in one line, in its middle and on the outer wall.
  const tall = resolve("GRID LINES_X=[4m,8m] LINES_Y=[2m,4m,8m]", "BEARING X=[1]", "STOREY NAME=Ground", "ROOM NAME=Hall X=[0,2] Y=[0,3]", "COLUMN X=1 Y=1", "COLUMN X=1 Y=0",
    "STOREY NAME=Upper", "ROOM NAME=Bed X=[0,2] Y=[2,3]", "VOID NAME=Open X=[0,2] Y=[0,2]", "COLUMN X=1 Y=1", "COLUMN X=1 Y=0");
  const [a, b, c, d] = tall.columns.map(box);
  assert.deepEqual([a, b], [c, d]);
  assert.deepEqual([a, b], [around(4000, 2000), [3875, 4125, -350, -100]]);
  assert.deepEqual(tall.diagnostics.filter((entry) => entry.code === "COLUMN_NOT_STACKED"), []);
});

test("turned and mirrored, a column stands at the same place in the plan", () => {
  const source = ["VERSION 1.0", GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,1] Y=[0,2]", "TERRACE NAME=Deck X=[1,2] Y=[1,2]", "COLUMN X=1 Y=0 WIDTH=300mm DEPTH=500mm", "COLUMN X=1 Y=2 WIDTH=300mm", ""].join("\n");
  const area = (text) => {
    const parsed = parsePlan(text);
    const plan = resolvePlan(parsed.document, parsed.diagnostics);
    // How far each column's nearest faces are from the four sides of everything built, in any order.
    return plan.columns.map((column) => {
      const [minX, maxX, minY, maxY] = box(column);
      return [minX, 8000 - maxX, minY, 8000 - maxY].sort((p, q) => p - q);
    });
  };
  const expected = area(source);
  for (const turns of [0, 1, 2, 3]) for (const mirror of [false, true]) assert.deepEqual(area(orientSource(source, turns, mirror)), expected, `${turns} ${mirror}`);
});

test("the checks use where the column stands", () => {
  const warnings = (...lines) => resolve(GRID, "BEARING X=[1]", "ROOM NAME=A X=[0,2] Y=[0,2]", ...lines).diagnostics.filter((entry) => /column/.test(entry.message)).map((entry) => `${entry.code} ${entry.message}`);
  // No deeper than the wall, it is out of the way of furniture; 600mm deep, it stands 200mm out into the room.
  const cabinet = "CABINET WALL=A_BOTTOM OFFSET=3.5m WIDTH=1m";
  assert.deepEqual(warnings("COLUMN X=1 Y=0 WIDTH=400mm", cabinet), []);
  assert.match(warnings("COLUMN X=1 Y=0 WIDTH=400mm DEPTH=600mm", cabinet)[0], /^FURNITURE_OVERLAP .*the column at X line 1, Y line 0 \(4m, 0m\)\. Move it along its wall: OFFSET=4150mm/);
  // A sliding leaf runs on the wall's inner face, which a column in the wall does not reach.
  const door = "DOOR WALL=A_BOTTOM OFFSET=2.6m WIDTH=1m TYPE=SLIDING SLIDE=END";
  assert.deepEqual(warnings("COLUMN X=1 Y=0 WIDTH=400mm", door), []);
  assert.match(warnings("COLUMN X=1 Y=0 WIDTH=400mm DEPTH=600mm", door).join("\n"), /SLIDING_DOOR_BLOCKED/);
});

test("a carport's way in is measured between the columns where they stand", () => {
  // Columns 1m wide and 2.5m deep, flush in all four corners of 5.7 x 6.55m of ground: 3.7m is left between them at either
  // end, and 1.55m at the sides.
  const port = resolve("GRID LINES_X=[5m] LINES_Y=[6m]", "BEARING Y=[0,1]", "TERRACE NAME=Port TYPE=CARPORT X=[0,1] Y=[0,1]",
    ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => `COLUMN X=${x} Y=${y} WIDTH=1m DEPTH=2.5m`)).terraces[0].carport;
  assert.deepEqual(port, { posts: [], entry: 3700 });
});
