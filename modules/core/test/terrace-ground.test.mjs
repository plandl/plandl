// node --test modules/core/test/*.test.mjs (after npm run build) — a terrace's or carport's ground reaches past its
// grid lines as the outer walls do, stops at a house wall's outer face, and stays on a grid line it shares with
// another terrace or a walkway.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved;
}

const warnings = (resolved, code) => resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
const space = (resolved, name) => [...resolved.terraces, ...resolved.rooms].find((candidate) => candidate.name === name);
const bounds = (resolved, name) => space(resolved, name).outline.bounds;
/** The ground's corners, each polygon from its lowest-then-leftmost corner. */
const corners = (resolved, name) => space(resolved, name).outline.polygons.map((polygon) => {
  const start = polygon.reduce((best, point, index) => point.y < polygon[best].y || (point.y === polygon[best].y && point.x < polygon[best].x) ? index : best, 0);
  return [...polygon.slice(start), ...polygon.slice(0, start)].map((point) => [point.x, point.y]);
});
const edges = (resolved, name) => space(resolved, name).outline.edges.map((edge) => [edge.start.x, edge.start.y, edge.end.x, edge.end.y, edge.beyond]);
const box = (minX, minY, maxX, maxY) => ({ minX, minY, maxX, maxY });

test("a terrace on its own reaches the outer part of an outer wall past each grid line: the grid's outer dimensions", () => {
  const resolved = resolve(plan("GRID LINES_X=[6m] LINES_Y=[4m]", "TERRACE NAME=Patio X=[0,1] Y=[0,1]"));
  assert.deepEqual(bounds(resolved, "Patio"), box(-350, -350, 6350, 4350));
  assert.deepEqual(space(resolved, "Patio").innerDimensions, [6700, 4700]);
  assert.equal(space(resolved, "Patio").area, 6700 * 4700);
  assert.deepEqual(resolved.grid.outerDimensions, [6700, 4700]);
  assert.ok(edges(resolved, "Patio").every((edge) => edge[4] === "OUTSIDE"));
});

test("beside the house it stops at the wall's outer face, and its open edges are flush with the house's outer faces", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[4m,7m] LINES_Y=[3m]",
    "ROOM NAME=Hall X=[0,1] Y=[0,1]",
    "TERRACE NAME=Patio X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[Hall,Patio] WIDTH=900mm"
  ));
  // The wall on X=4m stands 50mm into the hall and 350mm into the patio's cells; the hall's walls reach to Y -350mm and 3350mm.
  assert.deepEqual(bounds(resolved, "Patio"), box(4350, -350, 7350, 3350));
  assert.deepEqual(edges(resolved, "Patio"), [
    [4350, -350, 7350, -350, "OUTSIDE"],
    [7350, -350, 7350, 3350, "OUTSIDE"],
    [7350, 3350, 4350, 3350, "OUTSIDE"],
    [4350, 3350, 4350, -350, "BUILDING"]
  ]);
  assert.deepEqual(space(resolved, "Patio").innerDimensions, [3000, 3700]);
});

test("on a BEARING line it reaches the bearing wall's outer part, half BEARING_THICKNESS less than OUTER_THICKNESS", () => {
  const resolved = resolve(plan("GRID LINES_X=[6m] LINES_Y=[4m]", "BEARING X=[1]", "TERRACE NAME=Patio X=[0,1] Y=[0,1]"));
  assert.deepEqual(bounds(resolved, "Patio"), box(-350, -350, 6000 + 400 - 125, 4350));
});

test("where a terrace runs on past the house's corner it wraps round the corner, against both outer faces", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]",
    "ROOM NAME=Hall X=[0,1] Y=[1,2]",
    "TERRACE NAME=Patio X=[0,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm",
    "DOOR BETWEEN=[Hall,Patio] WIDTH=900mm"
  ));
  // Under the hall it stops at the hall's outer face, 350mm below Y 3m; past the hall's corner at X 4350mm it reaches
  // 350mm above Y 3m, beside the hall's right wall.
  assert.deepEqual(corners(resolved, "Patio"), [[[-350, -350], [7350, -350], [7350, 3350], [4350, 3350], [4350, 2650], [-350, 2650]]]);
  // Its TOP side is both stretches: OFFSET runs along the one under the hall, then on along the one past it.
  assert.deepEqual(space(resolved, "Patio").wallLengths.TOP, 4700 + 3000);
});

test("two terraces side by side meet on their grid line, each reaching out past the others' open edges alike", () => {
  const resolved = resolve(plan("GRID LINES_X=[3m,6m] LINES_Y=[3m]", "TERRACE NAME=East X=[1,2] Y=[0,1]", "TERRACE NAME=West X=[0,1] Y=[0,1]"));
  assert.deepEqual(bounds(resolved, "West"), box(-350, -350, 3000, 3350));
  assert.deepEqual(bounds(resolved, "East"), box(3000, -350, 6350, 3350));
  assert.deepEqual(edges(resolved, "West").find((edge) => edge[0] === 3000), [3000, -350, 3000, 3350, "TERRACE"]);
});

test("terraces touching only at a corner: the first in the plan keeps the corner both would reach into", () => {
  const resolved = resolve(plan("GRID LINES_X=[3m,6m] LINES_Y=[3m,6m]", "TERRACE NAME=A X=[0,1] Y=[0,1]", "TERRACE NAME=B X=[1,2] Y=[1,2]"));
  assert.deepEqual(bounds(resolved, "A"), box(-350, -350, 3350, 3350));
  // A's strips run on past the corner they share, so B's strips start 350mm on; B's cells keep the corner square.
  assert.deepEqual(corners(resolved, "B"), [[[3350, 2650], [6350, 2650], [6350, 6350], [2650, 6350], [2650, 3350], [3000, 3350], [3000, 3000], [3350, 3000]]]);
  // Together they cover both grown squares, where they overlap (700 x 700mm) once.
  assert.equal(space(resolved, "A").outline.area + space(resolved, "B").outline.area, 2 * 3700 * 3700 - 700 * 700);
});

test("an L of merged terraces: the members tile its ground, the inside corner once, and no edge between them", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[3m,6m] LINES_Y=[3m,6m]",
    "TERRACE NAME=Deck X=[0,2] Y=[0,1] MERGE=[Nook]",
    "TERRACE NAME=Nook X=[0,1] Y=[1,2]"
  ));
  const total = space(resolved, "Deck").outline.area + space(resolved, "Nook").outline.area;
  // The L grown by 350mm all round: its two arms, 6.7 x 3.7m and 3.7 x 3m, with the inside corner's square once.
  assert.equal(total, 6700 * 3700 + 3700 * 3000);
  assert.ok(edges(resolved, "Deck").some((edge) => edge[4] === "MEMBER"));
  assert.equal(space(resolved, "Deck").area, total);
});

test("a terrace meets a walkway on their grid line; the walkway keeps to its grid lines", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[3m,6m,9m] LINES_Y=[2m,5m,8m]",
    "PLOT NAME=Garden X=[0,3] Y=[0,3]",
    "TERRACE NAME=Patio X=[0,3] Y=[1,2]",
    "WALKWAY NAME=Path X=[1,2] Y=[0,1]"
  ));
  // Its bottom edge reaches 350mm down beside the path, and stays on Y 2m along it.
  assert.deepEqual(corners(resolved, "Patio"), [[[0, 1650], [3000, 1650], [3000, 2000], [6000, 2000], [6000, 1650], [9000, 1650], [9000, 5350], [0, 5350]]]);
  assert.ok(edges(resolved, "Patio").some((edge) => edge[4] === "WALKWAY" && edge[1] === 2000));
  assert.deepEqual(resolved.walkways[0].bounds, box(3000, 0, 6000, 2000));
  assert.equal(resolved.walkways[0].outline, undefined);
});

test("nothing reaches past the plot's fence", () => {
  const resolved = resolve(plan("GRID LINES_X=[3m,6m] LINES_Y=[3m]", "PLOT NAME=Garden X=[0,2] Y=[0,1]", "TERRACE NAME=Patio X=[0,1] Y=[0,1]"));
  assert.deepEqual(bounds(resolved, "Patio"), box(0, 0, 3350, 3000));
});

test("beside the open half of a half room it stays on the grid line, and that edge is open", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[4m,7m] LINES_Y=[4m]",
    "ROOM NAME=Nook X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT",
    "TERRACE NAME=Patio X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Nook] SIDE=LEFT WIDTH=900mm"
  ));
  assert.deepEqual(bounds(resolved, "Patio"), box(4000, -350, 7350, 4350));
  assert.deepEqual(edges(resolved, "Patio").find((edge) => edge[0] === 4000 && edge[2] === 4000)?.[4], "OUTSIDE");
});

test("upstairs a balcony reaches past its grid lines too, flush with the outer faces of the walls below", () => {
  const upstairs = resolve(plan(
    "GRID LINES_X=[4m,6m] LINES_Y=[4m]",
    "STOREY NAME=Ground",
    "ROOM NAME=Hall X=[0,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "STOREY NAME=Upper",
    "ROOM NAME=Bed X=[0,1] Y=[0,1]",
    "TERRACE NAME=Balcony X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[Bed,Balcony] WIDTH=900mm"
  ));
  assert.deepEqual(bounds(upstairs, "Balcony"), box(4350, -350, 6350, 4350));
});

test("furniture on a terrace stands from the edge of its ground: OFFSET from its corner, PADDING from its edge", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[4m,7m] LINES_Y=[6.5m]",
    "TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[0,1]",
    "ROOM NAME=Hall X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=RIGHT WIDTH=900mm",
    "CAR WALL=Carport_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm",
    "LOUNGER WALL=Carport_RIGHT OFFSET=0 WIDTH=700mm"
  ));
  const car = resolved.furniture.find((item) => item.type === "CAR");
  const xs = car.footprint.map((point) => point.x);
  const ys = car.footprint.map((point) => point.y);
  // The carport's ground runs from X -350mm to the house wall's face at 3650mm, and up to Y 6850mm.
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.max(...ys)], [-350 + 1000, -350 + 1000 + 1800, 6850 - 700]);
  // Against the house wall the edge is the wall's outer face: a piece with no PADDING stands against it.
  const lounger = resolved.furniture.find((item) => item.type === "LOUNGER");
  assert.equal(Math.max(...lounger.footprint.map((point) => point.x)), 3650);
  assert.equal(Math.min(...lounger.footprint.map((point) => point.y)), -350);
});

test("a carport's posts stand at the edges of its ground, and its inside size is its ground's", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[2.4m,6m] LINES_Y=[5m]",
    "TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[0,1]",
    "ROOM NAME=Hall X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=RIGHT WIDTH=900mm"
  ));
  const carport = space(resolved, "Carport");
  assert.deepEqual(carport.carport.posts.map((post) => [post[0].x, post[0].y]), [[-350, -350], [-350, 5230]]);
  assert.deepEqual(carport.innerDimensions, [2400, 5700]);
  // 2.4m between its grid lines, 2.4m of ground: 350mm past its open left edge, 350mm lost to the house wall.
  assert.deepEqual(warnings(resolved, "CARPORT_TOO_SMALL"), [
    "Carport is too small for a car: it is 2.4m x 5.7m inside, and one car needs at least 3m x 5.5m: a 1.8m car with room to open its doors, and 4.7m long with room to walk round it."
  ]);
});

test("the house's size is its outer walls', without its terraces: OUTER_DIMENSIONS, OUTER_AREA and PERIMETER", () => {
  const house = ["ROOM NAME=Hall X=[1,2] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm"];
  const resolved = resolve(plan(
    "GRID LINES_X=[2m,6m,9m] LINES_Y=[2m,5m,8m]",
    ...house,
    "TERRACE NAME=Patio X=[0,3] Y=[2,3]",
    "TERRACE NAME=Porch X=[1,2] Y=[0,1]",
    "TERRACE NAME=Shelter TYPE=CARPORT X=[2,3] Y=[1,2]"
  ));
  assert.deepEqual(resolved.grid.outerDimensions, [4700, 3700]);
  assert.deepEqual(resolved.grid.outerBounds, box(1650, 1650, 6350, 5350));
  assert.equal(resolved.grid.outerArea, 4700 * 3700);
  assert.equal(resolved.grid.perimeter, 2 * (4700 + 3700));
});

test("with storeys, the house's size takes in the outer walls of every storey, an overhang included", () => {
  const resolved = resolve(plan(
    "GRID LINES_X=[4m,5m,7m] LINES_Y=[3m]",
    "STOREY NAME=Ground",
    "ROOM NAME=Hall X=[0,1] Y=[0,1]",
    "TERRACE NAME=Porch X=[1,3] Y=[0,1]",
    "STOREY NAME=Upper",
    "ROOM NAME=Loft X=[0,2] Y=[0,1]"
  ));
  assert.deepEqual(resolved.grid.outerBounds, box(-350, -350, 5350, 3350));
});
