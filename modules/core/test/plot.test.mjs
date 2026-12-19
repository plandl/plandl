// node --test modules/core/test/*.test.mjs (after npm run build) — plot specs: the land, its fence and gates, the
// sockets the buildings plug into, the paths routed between them, and the plants and garden furniture.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { hashOf, planFinder } from "@plandl/cli";
import { applyChanges } from "@plandl/core";
import { orientSource, parsePlan, placementOptions, resolvePlan, resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

// An 8 x 5m house, 8.7 x 5.7m outside its 350mm outer walls, its front door in its bottom wall, with no warnings.
const house = readFileSync("examples/open-plan.plandl", "utf8");
const houseHash = hashOf(house);
// A studio with no door: valid, with warnings.
const studio = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio TYPE=LIVING X=[0,1] Y=[0,1]");
// A plan with an error on its line 3.
const broken = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio X=[0,5] Y=[0,1]");
// A plot spec, which may not be plugged into a socket.
const nested = plan("PLOT NAME=Inner POINTS=[(0m,0m),(10m,0m),(10m,10m)]");

const library = new Map([house, studio, broken, nested].map((text, index) => [hashOf(text), { source: text, origin: `house-${index}.plandl` }]));
const find = (hash) => (hash === undefined ? undefined : library.get(hash) ?? { missing: "in the test library" });

/** A 30 x 24m plot with a road along its bottom; the lines after it. */
const lot = (...lines) => plan("PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,24m),(0m,24m)] BEYOND=NEIGHBOUR", "FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD", ...lines);

function resolve(source, finder = find) {
  return resolveSource(source, finder).plan;
}
const codes = (resolved, severity) => resolved.diagnostics.filter((diagnostic) => !severity || diagnostic.severity === severity).map((diagnostic) => diagnostic.code);
const messages = (resolved, code) => resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
const errors = (resolved) => resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
const socket = (resolved, name) => resolved.sockets.find((candidate) => candidate.name === name);
const box = ({ minX, minY, maxX, maxY }) => [minX, minY, maxX, maxY];

test("a plot is a polygon in metres: its edges are numbered from the first corner, each a fence with what lies beyond", () => {
  const resolved = resolve(plan("PLOT NAME=Lot POINTS=[(0m,0m),(20m,0m),(22m,15m),(0m,12m)] FENCE=OPEN BEYOND=FIELD", "FENCE EDGE=1 TYPE=SOLID BEYOND=ROAD", "FENCE EDGE=3 BEYOND=FOREST"));
  assert.deepEqual(errors(resolved), []);
  const edges = resolved.plot.edges.map((edge) => [edge.index, edge.fence, edge.beyond]);
  assert.deepEqual(edges, [[1, "SOLID", "ROAD"], [2, "OPEN", "FIELD"], [3, "OPEN", "FOREST"], [4, "OPEN", "FIELD"]]);
  // The shoelace area of the four corners.
  assert.equal(resolved.plot.area, (20000 * 15000 + 22000 * 12000) / 2);
  // Each edge's inward normal points into the plot.
  assert.deepEqual(resolved.plot.edges[0].inward, { x: 0, y: 1 });
  assert.deepEqual(resolved.plot.edges[3].inward, { x: 1, y: 0 });
});

test("a plot's shape, edges and fences are checked, and the errors say what to write", () => {
  assert.deepEqual(codes(resolve(plan("PLOT NAME=Lot POINTS=[(0m,0m),(10m,10m),(10m,0m),(0m,10m)]")), "error"), ["INVALID_PLOT_SHAPE"]);
  assert.deepEqual(codes(resolve(lot("FENCE EDGE=5 TYPE=OPEN")), "error"), ["UNKNOWN_EDGE"]);
  assert.deepEqual(codes(resolve(lot("FENCE EDGE=1 TYPE=SOLID")), "error"), ["DUPLICATE_FENCE"]);
  assert.match(errors(resolve(lot("FENCE EDGE=2 BEYOND=NEIGHBOR")))[0][1], /Write BEYOND=NEIGHBOUR\./);
  assert.deepEqual(codes(resolve(plan("PLOT NAME=Lot POINTS=[(0m,0m),(10m,0m),(10m,10m)]", "PLOT NAME=Other POINTS=[(0m,0m),(10m,0m),(10m,10m)]")), "error"), ["DUPLICATE_PLOT"]);
});

test("a plot spec holds no building, and a building plan no plot: each error says which file the line belongs in", () => {
  const [[code, message]] = errors(resolve(lot("ROOM NAME=Hall X=[0,1] Y=[0,1]")));
  assert.equal(code, "BUILDING_LINE_IN_PLOT");
  assert.match(message, /name it in a BUILDING line with HASH=/);
  for (const line of ["PLOT NAME=Garden POINTS=[(0m,0m),(9m,0m),(9m,9m)]", "TREE AT=(1m,1m) WIDTH=3m", "GATE NAME=Front EDGE=1", "BUILDING NAME=Shed SIZE=[3m,3m] AT=(1m,1m)", "POOL NAME=Pool SIZE=[6m,3m] AT=(1m,1m)"]) {
    const parsed = parsePlan(plan("GRID LINES_X=[4m] LINES_Y=[4m]", "ROOM NAME=Hall X=[0,1] Y=[0,1]", line));
    assert.deepEqual(parsed.diagnostics.map((diagnostic) => diagnostic.code), ["PLOT_LINE_IN_BUILDING"], line);
  }
  // A carport terrace is a plot's CARPORT now; the old PLAN and WALKWAY lines say what replaced them.
  const carport = parsePlan(plan("GRID LINES_X=[4m] LINES_Y=[6m]", "TERRACE NAME=Port TYPE=CARPORT X=[0,1] Y=[0,1]"));
  assert.match(carport.diagnostics[0].message, /CARPORT NAME=Carport SIZE=\[3m,5.5m\] AT=\(x,y\)/);
  const site = parsePlan(plan("GRID LINES_X=[20m] LINES_Y=[20m]", `PLAN NAME=Home HASH=${houseHash} X=0 Y=0`, "WALKWAY X=[0,1] Y=[0,1]"));
  assert.match(site.diagnostics[0].message, /PLAN lines were replaced by plot specs/);
  assert.match(site.diagnostics[1].message, /PATH FROM=<gate> TO=<building>/);
  // SOCKET, as 0.10.0 called BUILDING, says what it is called now, in a plot spec and in a building plan.
  for (const parsed of [parsePlan(lot("SOCKET NAME=House SIZE=[10m,8m] AT=(5m,6m)")), parsePlan(plan("GRID LINES_X=[4m] LINES_Y=[4m]", "ROOM NAME=Hall X=[0,1] Y=[0,1]", "SOCKET NAME=Shed SIZE=[3m,3m] AT=(1m,1m)"))]) {
    assert.deepEqual(parsed.diagnostics.map((diagnostic) => diagnostic.code), ["UNKNOWN_COMMAND"]);
    assert.match(parsed.diagnostics[0].message, /SOCKET is called BUILDING since plandl 0\.10\.1: write BUILDING with the same parameters/);
  }
});

test("an empty socket stands in for its building: SIZE, its corner AT a point, and its entrance in the middle of a side", () => {
  const resolved = resolve(lot("BUILDING NAME=House SIZE=[10m,8m] AT=(5m,6m)", "BUILDING NAME=Shed SIZE=[3m,2m] AT=(20m,6m) ENTRANCE=LEFT ENTRANCE_OFFSET=500mm"));
  assert.deepEqual(box(socket(resolved, "House").bounds), [5000, 6000, 15000, 14000]);
  assert.deepEqual(socket(resolved, "House").entrance, { side: "BOTTOM", point: { x: 10000, y: 6000 }, door: false });
  assert.deepEqual(socket(resolved, "Shed").entrance, { side: "LEFT", point: { x: 20000, y: 6500 }, door: false });
  assert.equal(socket(resolved, "House").filled, false);
});

test("a socket placed FROM another's corner moves when a bigger building is plugged into that one", () => {
  const lines = (hash) => lot(`BUILDING NAME=House SIZE=[10m,10m] AT=(4m,4m)${hash ? ` HASH=${hash}` : ""}`, "BUILDING NAME=Sauna SIZE=[4m,3m] FROM=House_BOTTOM_RIGHT AT=(3m,0m) ENTRANCE=LEFT", "BUILDING NAME=Shed SIZE=[2m,2m] FROM=House_TOP_LEFT ANCHOR=BOTTOM_RIGHT AT=(-1m,1m)");
  const empty = resolve(lines());
  assert.deepEqual(box(socket(empty, "Sauna").bounds), [17000, 4000, 21000, 7000]);
  assert.deepEqual(box(socket(empty, "Shed").bounds), [1000, 15000, 3000, 17000]);
  // The 8.7 x 5.7m house takes the House socket's place: the sauna follows its right side, the shed its top.
  const filled = resolve(lines(houseHash));
  assert.deepEqual(errors(filled), []);
  assert.deepEqual(box(socket(filled, "House").bounds), [4000, 4000, 12700, 9700]);
  assert.equal(socket(filled, "House").filled, true);
  assert.deepEqual(box(socket(filled, "Sauna").bounds), [15700, 4000, 19700, 7000]);
  assert.deepEqual(box(socket(filled, "Shed").bounds), [1000, 10700, 3000, 12700]);
  // Its front door is the socket's entrance now.
  assert.equal(socket(filled, "House").entrance.door, true);
  assert.equal(filled.plans[0].hash, houseHash);
});

test("sockets placed from each other, from a socket not there, or past the fence are errors with the fix", () => {
  assert.deepEqual(codes(resolve(lot("BUILDING NAME=A SIZE=[3m,3m] FROM=B_TOP_LEFT AT=(0m,1m)", "BUILDING NAME=B SIZE=[3m,3m] FROM=A_TOP_LEFT AT=(0m,1m)")), "error"), ["BUILDING_CYCLE"]);
  assert.deepEqual(codes(resolve(lot("BUILDING NAME=A SIZE=[3m,3m] FROM=Hose_TOP_LEFT AT=(0m,1m)")), "error"), ["UNKNOWN_BUILDING"]);
  const [[code, message]] = errors(resolve(lot("BUILDING NAME=House SIZE=[10m,10m] AT=(25m,2m)")));
  assert.equal(code, "BUILDING_OUTSIDE_PLOT");
  assert.match(message, /\(35m,2m\), \(35m,12m\) are past the fence/);
  const [[overlap, says]] = errors(resolve(lot("BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m)", "BUILDING NAME=Shed SIZE=[3m,3m] AT=(14m,6m)")));
  assert.equal(overlap, "BUILDING_OVERLAP");
  assert.match(says, /Move one of them 1m apart on X or 3m on Y/);
  assert.deepEqual(codes(resolve(lot("TREE AT=(10m,10m) WIDTH=4m", "BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m)")), "error"), ["BUILDING_ON_TREE"]);
});

test("a building that cannot be found, has errors or is a plot spec is an error; its warnings are one warning", () => {
  assert.match(messages(resolve(lot("BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m) HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9")), "PLAN_NOT_FOUND")[0], /in the test library/);
  assert.match(messages(resolve(lot(`BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m) HASH=${hashOf(broken)}`)), "PLAN_INVALID")[0], /line 3/);
  assert.deepEqual(codes(resolve(lot(`BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m) HASH=${hashOf(nested)}`)), "error"), ["PLAN_NESTED"]);
  const warned = resolve(lot("GATE NAME=Front EDGE=1", `BUILDING NAME=House SIZE=[10m,10m] AT=(5m,5m) HASH=${hashOf(studio)}`, "PATH FROM=Front TO=House"));
  assert.deepEqual(codes(warned, "error"), []);
  assert.equal(messages(warned, "PLAN_WARNINGS").length, 1);
});

test("ROTATE turns the building clockwise and MIRROR flips it first, as plandl orient does", () => {
  const turned = resolve(lot(`BUILDING NAME=House SIZE=[10m,10m] AT=(4m,4m) ROTATE=90 HASH=${houseHash}`));
  assert.deepEqual(box(socket(turned, "House").bounds), [4000, 4000, 9700, 12700]);
  assert.deepEqual(turned.plans[0].rotate, 90);
  const mirrored = resolve(lot(`BUILDING NAME=House SIZE=[10m,10m] AT=(4m,4m) MIRROR=TRUE HASH=${houseHash}`));
  assert.equal(mirrored.plans[0].mirror, true);
  // A plot spec itself is the land, and is never turned.
  assert.throws(() => orientSource(lot("BUILDING NAME=House SIZE=[10m,10m] AT=(4m,4m)"), 1), /a plot spec cannot be turned or mirrored/);
});

test("a path is routed along X and Y round what stands in the way, square out of its gate and into the entrance", () => {
  const resolved = resolve(lot("GATE NAME=Front EDGE=1 OFFSET=2m WIDTH=1m", "BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m)", "TREE AT=(3m,6m) WIDTH=4m", "PATH NAME=Walk FROM=Front TO=House"));
  assert.deepEqual(errors(resolved), []);
  const [walk] = resolved.paths;
  assert.equal(walk.width, 1200);
  assert.deepEqual(walk.points[0], { x: 2500, y: 0 });
  assert.deepEqual(walk.points.at(-1), { x: 15000, y: 8000 });
  for (let index = 1; index < walk.points.length; index += 1) {
    const [a, b] = [walk.points[index - 1], walk.points[index]];
    assert.ok(a.x === b.x || a.y === b.y, "each stretch runs along X or Y");
  }
  // Closed off by sockets, there is no route.
  const closed = resolve(lot("GATE NAME=Front EDGE=1 OFFSET=2m WIDTH=1m", "BUILDING NAME=Wall SIZE=[30m,2m] AT=(0m,4m)", "BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m)", "PATH FROM=Front TO=House"));
  assert.deepEqual(codes(closed, "error"), ["PATH_NO_ROUTE"]);
  assert.deepEqual(codes(resolve(lot("GATE NAME=Front EDGE=1 OFFSET=2m WIDTH=1m", "PATH FROM=Front TO=Hose")), "error"), ["UNKNOWN_PATH_END"]);
});

test("a gate with no OFFSET stands where its path meets the fence, and moves with the door of the building plugged in", () => {
  const lines = (hash) => lot("GATE NAME=Front EDGE=1", `BUILDING NAME=House SIZE=[10m,8m] AT=(12m,6m)${hash ? ` HASH=${hash}` : ""}`, "PATH FROM=Front TO=House");
  const empty = resolve(lines());
  const [gate] = empty.plot.gates;
  // Straight across from the empty socket's entrance, the middle of its bottom side, as wide as its path.
  assert.deepEqual([gate.offset, gate.width, gate.routed], [16400, 1200, true]);
  assert.equal(empty.paths[0].points.length, 2);
  const filled = resolve(lines(houseHash));
  const door = socket(filled, "House").entrance.point.x;
  assert.equal(filled.plot.gates[0].offset + filled.plot.gates[0].width / 2, door);
  assert.notEqual(door, 17000);
  // The fence leaves a gap where the gate stands.
  const gaps = filled.plot.fence.filter((part) => part.edge === 1).map((part) => [part.start.x, part.end.x]);
  assert.deepEqual(gaps, [[0, door - 600], [door + 600, 30000]]);
  // A gate with no OFFSET and no path has nowhere to stand.
  assert.deepEqual(codes(resolve(lot("GATE NAME=Front EDGE=1")), "error"), ["GATE_NO_PATH"]);
  assert.deepEqual(parsePlan(lot("GATE EDGE=1")).diagnostics.map((diagnostic) => diagnostic.code), ["MISSING_PARAMETER"]);
});

test("a fixed gate stays on its edge and off the other gates", () => {
  assert.deepEqual(codes(resolve(lot("GATE EDGE=1 OFFSET=29.5m WIDTH=1m")), "error"), ["GATE_OUTSIDE_FENCE"]);
  assert.deepEqual(codes(resolve(lot("GATE EDGE=1 OFFSET=2m WIDTH=1m", "GATE EDGE=1 OFFSET=2.5m WIDTH=1m")), "error"), ["GATE_OVERLAP"]);
});

test("the plot's warnings: a gate, a gate on the street, a path to each socket, a drive from the road wide enough", () => {
  const house = "BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m)";
  assert.match(messages(resolve(lot(house)), "PLOT_NO_GATE")[0], /Add GATE NAME=Front EDGE=1, and PATH FROM=Front TO=House/);
  assert.match(messages(resolve(lot(house, "GATE NAME=Back EDGE=3", "PATH FROM=Back TO=House")), "PLOT_NO_STREET_GATE")[0], /Move a gate to EDGE=1/);
  assert.match(messages(resolve(lot(house, "GATE NAME=Front EDGE=1 OFFSET=2m WIDTH=1m")), "BUILDING_NO_PATH")[0], /Add PATH FROM=Front TO=House/);
  const drive = (...lines) => resolve(lot(house, "GATE NAME=Front EDGE=1", "PATH FROM=Front TO=House", "CARPORT NAME=Port SIZE=[3.5m,6m] AT=(2m,8m)", ...lines));
  assert.match(messages(drive("GATE NAME=Drive EDGE=1 WIDTH=1m", "PATH FROM=Drive TO=Port"), "PLOT_NO_DRIVEWAY")[0], /make its WIDTH at least 3m/);
  assert.match(messages(drive("GATE NAME=Drive EDGE=1", "PATH FROM=Drive TO=Port WIDTH=2m"), "PLOT_NO_DRIVEWAY")[0], /is 2m wide/);
  assert.deepEqual(codes(drive("GATE NAME=Drive EDGE=1", "PATH FROM=Drive TO=Port"), "warning"), []);
  assert.match(messages(resolve(lot(house, "GATE NAME=Front EDGE=1", "PATH FROM=Front TO=House WIDTH=800mm")), "PATH_TOO_NARROW")[0], /make its WIDTH 900mm or more/);
});

test("a carport and a pool are sockets core fills itself: a car under a roof on posts, and water with a deck round it", () => {
  const resolved = resolve(lot("CARPORT NAME=Port SIZE=[3.5m,6m] AT=(2m,2m)", "POOL NAME=Pool SIZE=[8m,4m] AT=(10m,10m) STEPS=START"));
  assert.deepEqual(errors(resolved), []);
  assert.deepEqual(box(socket(resolved, "Port").bounds), [2000, 2000, 5500, 8000]);
  // The pool's socket is the water with its 1.2m deck.
  assert.deepEqual(box(socket(resolved, "Pool").bounds), [10000, 10000, 20400, 16400]);
  // Their furniture is the built-in plans', in their own coordinates: offset moves them onto the plot.
  const onPlot = (name, type) => {
    const placement = resolved.plans.find((candidate) => candidate.name === name);
    const item = placement.plan.furniture.find((candidate) => candidate.type === type);
    return { item, points: item.footprint.map(({ x, y }) => ({ x: x + placement.offset.x, y: y + placement.offset.y })) };
  };
  const pool = onPlot("Pool", "POOL");
  assert.deepEqual([pool.item.steps, Math.min(...pool.points.map(({ x }) => x)), Math.min(...pool.points.map(({ y }) => y))], ["START", 11200, 11200]);
  const car = onPlot("Port", "CAR");
  assert.ok(car.points.every(({ x, y }) => x > 2000 && x < 5500 && y > 2000 && y < 8000));
  assert.match(messages(resolve(lot("CARPORT NAME=Port SIZE=[2.4m,5m] AT=(2m,2m)")), "CARPORT_TOO_SMALL")[0], /2.4m x 5m/);
  assert.deepEqual(codes(resolve(lot("POOL NAME=Pool SIZE=[300mm,300mm] AT=(10m,10m) DECK=0")), "error"), ["INVALID_SIZE"]);
});

test("plants and garden furniture stand AT a point, or along an edge, a socket's side or a path's, and move with it", () => {
  const lines = (hash) => lot(
    "GATE NAME=Front EDGE=1",
    `BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m)${hash ? ` HASH=${hash}` : ""}`,
    "PATH NAME=Walk FROM=Front TO=House",
    "TREE AT=(3m,20m) WIDTH=5m TYPE=CONIFER",
    "FLOWERS WALL=EDGE3 OFFSET=2m PADDING=300mm WIDTH=4m DEPTH=1m",
    "BUSH WALL=House_RIGHT OFFSET=1m PADDING=500mm WIDTH=1m",
    "BENCH WALL=Walk_LEFT OFFSET=1m PADDING=300mm WIDTH=1.6m DEPTH=450mm"
  );
  const empty = resolve(lines());
  assert.deepEqual(errors(empty), []);
  const [tree, flowers, bush, bench] = empty.furniture;
  const center = (item) => [Math.round((Math.min(...item.footprint.map(({ x }) => x)) + Math.max(...item.footprint.map(({ x }) => x))) / 2), Math.round((Math.min(...item.footprint.map(({ y }) => y)) + Math.max(...item.footprint.map(({ y }) => y))) / 2)];
  assert.deepEqual(center(tree), [3000, 20000]);
  assert.equal(tree.plantType, "CONIFER");
  // Edge 3 runs from the top-right corner leftwards: 2m to 6m from x=30m, 300mm down from the fence.
  assert.deepEqual(center(flowers), [26000, 23200]);
  // 500mm right of the socket's right side, 1m to 2m up it.
  assert.deepEqual(center(bush), [20500 + 500, 9500]);
  assert.ok(Math.max(...bench.footprint.map(({ x }) => x)) <= empty.paths[0].points[0].x - 600 - 300 + 1);
  // A smaller house plugged in: the bush follows its right side.
  const filled = resolve(lines(houseHash));
  assert.deepEqual(center(filled.furniture[2]), [18700 + 500 + 500, 9500]);
  assert.deepEqual(center(filled.furniture[0]), [3000, 20000]);
  // Plants and furniture stay inside the fence and off the sockets, and keep to what they stand along.
  assert.deepEqual(codes(resolve(lot("TREE AT=(31m,23m) WIDTH=5m")), "error"), ["OUTSIDE_PLOT"]);
  assert.deepEqual(codes(resolve(lot("BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m)", "BUSH AT=(12m,10m) WIDTH=1m")), "error"), ["ON_BUILDING"]);
  assert.deepEqual(codes(resolve(lot("BUSH WALL=EDGE9 OFFSET=1m WIDTH=1m")), "error"), ["UNKNOWN_FURNITURE_WALL"]);
  assert.deepEqual(codes(resolve(lot("FLOWERS WALL=EDGE4 OFFSET=22m WIDTH=4m")), "error"), ["FURNITURE_OUTSIDE_WALL"]);
});

test("TREE TYPE and BUSH TYPE say what kind of plant; DECIDUOUS is the default and is not kept", () => {
  const resolved = resolve(lot("TREE AT=(3m,3m) WIDTH=4m", "TREE AT=(10m,3m) WIDTH=3m TYPE=PALM", "BUSH AT=(20m,3m) WIDTH=1m TYPE=FLOWERING", "BUSH AT=(25m,3m) WIDTH=1m TYPE=DECIDUOUS"));
  assert.deepEqual(resolved.furniture.map((item) => [item.type, item.plantType]), [["TREE", undefined], ["TREE", "PALM"], ["BUSH", "FLOWERING"], ["BUSH", undefined]]);
  const error = (line) => parsePlan(lot(line)).diagnostics.map((diagnostic) => diagnostic.message);
  assert.deepEqual(error("TREE AT=(3m,3m) WIDTH=4m TYPE=PINE"), ["TREE TYPE must be DECIDUOUS, CONIFER, BIRCH, FRUIT or PALM; DECIDUOUS is the default. Write TYPE=CONIFER for a pine."]);
  assert.deepEqual(error("BUSH AT=(3m,3m) WIDTH=1m TYPE=LILAC"), ["BUSH TYPE must be DECIDUOUS, EVERGREEN or FLOWERING; DECIDUOUS is the default. Write TYPE=FLOWERING for a lilac."]);
  // A tree or a bush is round: WIDTH across, no DEPTH.
  assert.equal(parsePlan(lot("TREE AT=(3m,3m) WIDTH=4m DEPTH=2m")).diagnostics[0].code, "UNKNOWN_PARAMETER");
});

test("what stands on a path, a barbecue by a building, and two pieces on one spot are warned of", () => {
  const blocked = resolve(lot("GATE NAME=Front EDGE=1", "BUILDING NAME=House SIZE=[8m,8m] AT=(6m,8m)", "PATH FROM=Front TO=House", "GATE NAME=Side EDGE=2", "PATH NAME=Walk FROM=Side TO=House", "BUSH WALL=Walk_LEFT OFFSET=19.2m WIDTH=1m"));
  assert.match(messages(blocked, "PATH_BLOCKED")[0], /The bush on line 9 stands on PATH from Front to House/);
  const near = resolve(lot("GATE NAME=Front EDGE=1", "BUILDING NAME=House SIZE=[8m,8m] AT=(6m,8m)", "PATH FROM=Front TO=House", "BARBECUE AT=(16m,12m) WIDTH=1.4m"));
  assert.deepEqual(messages(near, "BARBECUE_NEAR_HOUSE"), ["The barbecue on line 7 stands 1.3m from House, and its smoke and heat should stay 3m from a building: move it 1.7m further away."]);
  const together = resolve(lot("LOUNGER AT=(10m,10m) WIDTH=700mm", "TABLE AT=(10.5m,10.5m) WIDTH=1.2m DEPTH=800mm"));
  assert.match(messages(together, "FURNITURE_OVERLAP")[0], /The lounger on line 4 and the table on line 5 overlap by 450mm x 800mm/);
});

test("check reports the sockets and the plot's area, and the garden's: the land less the sockets and the paths", () => {
  const resolved = resolve(lot("GATE NAME=Front EDGE=1", `BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m) HASH=${houseHash}`, "PATH FROM=Front TO=House"));
  assert.equal(resolved.plot.area, 720_000_000);
  const pathArea = resolved.paths[0].length * 1200;
  assert.ok(Math.abs(resolved.plot.gardenArea - (720_000_000 - 8700 * 5700 - pathArea)) < 1_000_000);
});

test("a plot spec is drawn: its land, the fence with its gates, the paths, empty sockets dashed with their size, and each building", () => {
  const svg = renderSvg(resolve(lot("GATE NAME=Front EDGE=1", `BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m) HASH=${houseHash}`, "BUILDING NAME=Shed SIZE=[3m,2m] AT=(24m,16m)", "PATH FROM=Front TO=House", "PATH FROM=Front TO=Shed", "TREE AT=(3m,20m) WIDTH=4m")));
  assert.match(svg, /<svg/);
  assert.match(svg, /3 m × 2 m/);
  assert.doesNotMatch(svg, /NaN/);
});

test("the CLI finds a socket's building in a folder below the plot, or a file given for it, and says where it looked when it cannot", async () => {
  const folder = mkdtempSync(join(tmpdir(), "plandl-plot-"));
  const cache = mkdtempSync(join(tmpdir(), "plandl-cache-"));
  process.env.PLANDL_CACHE_DIR = cache;
  try {
    mkdirSync(join(folder, "houses"));
    writeFileSync(join(folder, "houses", "home.plandl"), house);
    writeFileSync(join(folder, "notes.plandl"), studio);
    const source = lot(`BUILDING NAME=Home SIZE=[10m,10m] AT=(2m,2m) HASH=${houseHash}`, "BUILDING NAME=Gone SIZE=[5m,5m] AT=(20m,2m) HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9", "BUILDING NAME=Empty SIZE=[3m,3m] AT=(20m,15m)");
    writeFileSync(join(folder, "plot.plandl"), source);
    const parsed = parsePlan(source);
    const finder = await planFinder(join(folder, "plot.plandl"), parsed.document, { offline: true });
    assert.deepEqual(finder(houseHash, "Home"), { source: house, origin: "houses/home.plandl" });
    assert.match(finder("5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9", "Gone").missing, /in the 2 \.plandl files in .*\/ and the folders below it, and in the plan cache; plandl\.com was not asked \(--offline\)/);
    assert.equal(finder(undefined, "Empty"), undefined);
    const resolved = resolvePlan(parsed.document, parsed.diagnostics, placementOptions(finder));
    assert.deepEqual(codes(resolved, "error"), ["PLAN_NOT_FOUND"]);
    // --building plugs a file into a socket by name, whatever its HASH.
    const given = await planFinder(join(folder, "plot.plandl"), parsed.document, { offline: true, sockets: { Gone: join(folder, "notes.plandl"), Empty: join(folder, "houses", "home.plandl") } });
    assert.equal(given("5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9", "Gone").source, studio);
    assert.equal(given(undefined, "Empty").source, house);
    await assert.rejects(planFinder(join(folder, "plot.plandl"), parsed.document, { sockets: { Garage: "x.plandl" } }), /has no BUILDING named Garage; its BUILDING lines are Home, Gone, Empty/);
  } finally {
    delete process.env.PLANDL_CACHE_DIR;
  }
});

test("the CLI fetches a building it cannot find from plandl.com, checks it against its hash, and keeps it in the cache", async () => {
  const { createServer } = await import("node:http");
  const served = new Map([[houseHash, house], [hashOf(studio), "VERSION 1.0\n# not the studio\n"]]);
  const server = createServer((request, response) => {
    const text = served.get(request.url.slice("/p/".length));
    response.writeHead(text === undefined ? 404 : 200, { "content-type": "text/plain" });
    response.end(text ?? "not found");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const cache = mkdtempSync(join(tmpdir(), "plandl-cache-"));
  process.env.PLANDL_CACHE_DIR = cache;
  process.env.PLANDL_COM_PLAN_URL = `http://127.0.0.1:${server.address().port}/p/`;
  try {
    const empty = mkdtempSync(join(tmpdir(), "plandl-empty-"));
    const source = lot(
      `BUILDING NAME=Home SIZE=[10m,10m] AT=(2m,2m) HASH=${houseHash}`,
      `BUILDING NAME=Wrong SIZE=[5m,5m] AT=(20m,2m) HASH=${hashOf(studio)}`,
      "BUILDING NAME=Gone SIZE=[5m,5m] AT=(20m,12m) HASH=5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9"
    );
    const finder = await planFinder(join(empty, "plot.plandl"), parsePlan(source).document);
    assert.deepEqual(finder(houseHash, "Home"), { source: house, origin: "plandl.com" });
    assert.equal(readFileSync(join(cache, `${houseHash}.plandl`), "utf8"), house);
    assert.match(finder(hashOf(studio), "Wrong").missing, /plandl\.com sent a plan whose bytes do not hash to that id/);
    assert.match(finder("5Kd3NBUAdUnhyzenEwVLy9pBKxSwXvE9FMPyEfEApjX9", "Gone").missing, /plandl\.com has no plan with that id/);
  } finally {
    server.close();
    delete process.env.PLANDL_CACHE_DIR;
    delete process.env.PLANDL_COM_PLAN_URL;
  }
});

// A lot with a house, a choice of carport or a shed beside it, and paths: what options and changesets work on.
const parking = lot(
  `BUILDING NAME=House SIZE=[9m,6m] AT=(10m,6m) HASH=${houseHash}`,
  "GROUP NAME=Parking LABEL=\"Parking\" DEFAULT=Carport",
  "CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_BOTTOM_LEFT ANCHOR=BOTTOM_RIGHT AT=(-1m,0m) OPTION=Carport GROUP=Parking",
  "BUILDING NAME=Shed SIZE=[3m,4m] FROM=House_BOTTOM_LEFT ANCHOR=BOTTOM_RIGHT AT=(-1m,0m) OPTION=Shed GROUP=Parking",
  "GATE NAME=Front EDGE=1 WIDTH=1.2m",
  "GATE NAME=Drive EDGE=1 WIDTH=3.5m OPTION=Carport",
  "PATH NAME=Walk FROM=Front TO=House",
  "PATH NAME=Way FROM=Drive TO=Carport WIDTH=3m OPTION=Carport",
  "PATH NAME=Way FROM=Front TO=Shed OPTION=Shed",
  "TREE AT=(4m,20m) WIDTH=4m",
  "BUSH WALL=Walk_LEFT OFFSET=1m PADDING=300mm WIDTH=1m"
);

test("a plot spec's lines take OPTION and GROUP: the plot is resolved as picked, and check tries every option", () => {
  const resolved = resolve(parking);
  assert.deepEqual(errors(resolved), []);
  assert.deepEqual(resolved.options.picked, ["Carport"]);
  assert.deepEqual(resolved.options.groups.map(({ name, pick, options }) => [name, pick, options]), [["Parking", "ONE", ["Carport", "Shed"]]]);
  assert.deepEqual(resolved.sockets.map(({ name }) => name), ["House", "Carport"]);
  const shed = resolveSource(parking, find, ["Shed"]).plan;
  assert.deepEqual(shed.sockets.map(({ name }) => name), ["House", "Shed"]);
  assert.deepEqual(shed.options.picked, ["Shed"]);
  // The path named Way leads to the carport or to the shed, whichever is picked.
  const way = (picked) => picked.paths.find((path) => path.name === "Way");
  assert.equal(way(resolved).to, "Carport");
  assert.equal(way(shed).to, "Shed");
  // A problem only one option has is reported with it, on its line.
  const narrow = resolve(parking.replace("PATH NAME=Way FROM=Front TO=Shed OPTION=Shed", "PATH NAME=Way FROM=Front TO=Shed WIDTH=700mm OPTION=Shed"));
  const [warning] = narrow.diagnostics.filter((diagnostic) => diagnostic.code === "PATH_TOO_NARROW");
  assert.match(warning.message, /^With option Shed picked: PATH Way /);
  assert.deepEqual(warning.options, ["Shed"]);
  // The plot is the same in every option: PLOT takes no OPTION, but a FENCE may.
  const parsed = parsePlan(plan("PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,24m)] OPTION=Big"));
  assert.deepEqual(parsed.diagnostics.map((diagnostic) => diagnostic.code), ["OPTION_NOT_ALLOWED"]);
  assert.match(parsed.diagnostics[0].message, /^PLOT takes no OPTION: every option shares the plot's land/);
  const open = resolveSource(lot("FENCE EDGE=3 TYPE=OPEN OPTION=Open_back"), find, ["Open_back"]).plan;
  assert.equal(open.plot.edges[2].fence, "OPEN");
  assert.equal(resolve(lot("FENCE EDGE=3 TYPE=OPEN OPTION=Open_back")).plot.edges[2].fence, "SOLID");
});

test("a changeset picks a plot spec's lines by what they say, and adds lines after what they name", () => {
  const apply = (...changes) => applyChanges(parking, changes.join("\n") + "\n");
  const lines = (text) => text.split("\n");
  // DELETE and REPLACE pick by NAME, by FROM and TO, by OPTION, and by a point however its lengths are written.
  const moved = apply("REPLACE BUILDING NAME=House", `BUILDING NAME=House SIZE=[9m,6m] AT=(11m,6m) HASH=${houseHash}`, "DELETE TREE AT=(4000mm,20m)", "DELETE PATH NAME=Way OPTION=Shed");
  assert.deepEqual(moved.diagnostics, []);
  assert.ok(lines(moved.source).includes(`BUILDING NAME=House SIZE=[9m,6m] AT=(11m,6m) HASH=${houseHash}`));
  assert.ok(!moved.source.includes("TREE") && !moved.source.includes("TO=Shed"));
  assert.equal(resolve(moved.source).sockets.find(({ name }) => name === "Carport").bounds.maxX, 10000);
  // Two GATE lines: the error names what tells them apart.
  const [ambiguous] = apply("DELETE GATE EDGE=1").diagnostics;
  assert.equal(ambiguous.code, "CHANGE_AMBIGUOUS");
  assert.match(ambiguous.message, /such as DELETE GATE NAME=Front for line \d+/);
  // IN= a socket picks the lines about it: its own, a path to it, plants along its sides.
  const inShed = apply("DELETE PATH IN=Shed");
  assert.deepEqual(inShed.diagnostics, []);
  assert.ok(!inShed.source.includes("TO=Shed"));
  assert.match(apply("DELETE BUSH IN=Hous").diagnostics[0].message, /^IN=Hous names no plot, building, carport, pool, path or gate of the plot spec\. Did you mean House\?/);
  // A line added without APPEND goes after the last line about what it names; APPEND IN= the plot puts it at the end.
  const added = apply("FLOWERS WALL=House_RIGHT OFFSET=1m PADDING=500mm WIDTH=3m DEPTH=800mm", "APPEND IN=Lot", "TREE AT=(26m,20m) WIDTH=3m TYPE=BIRCH");
  assert.deepEqual(added.diagnostics, []);
  const after = lines(added.source);
  assert.equal(after.indexOf("FLOWERS WALL=House_RIGHT OFFSET=1m PADDING=500mm WIDTH=3m DEPTH=800mm"), after.indexOf("PATH NAME=Walk FROM=Front TO=House") + 1);
  assert.equal(after.at(-2), "TREE AT=(26m,20m) WIDTH=3m TYPE=BIRCH");
  assert.deepEqual(errors(resolve(added.source)), []);
  // APPEND IN= a socket puts the lines after the last line about it; a plot line in a building is still an error there.
  const appended = apply("APPEND IN=Shed", "BUSH WALL=Shed_LEFT OFFSET=1m PADDING=300mm WIDTH=1m OPTION=Shed");
  assert.deepEqual(appended.diagnostics, []);
  assert.equal(lines(appended.source).indexOf("BUSH WALL=Shed_LEFT OFFSET=1m PADDING=300mm WIDTH=1m OPTION=Shed"), lines(appended.source).indexOf("PATH NAME=Way FROM=Front TO=Shed OPTION=Shed") + 1);
  assert.equal(apply("ROOM NAME=Hall X=[0,1] Y=[0,1]").diagnostics[0].code, "BUILDING_LINE_IN_PLOT");
});

test("a building plugged into a socket keeps its named grid lines and its own default options", () => {
  const withLines = plan(
    "GRID LINES_X=[8m] LINES_Y=[5m]",
    "GRIDLINE NAME=Split X=3m",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,Split] Y=[0,1]",
    "ROOM NAME=Living TYPE=LIVING X=[Split,1] Y=[0,1] OPTION=Open GROUP=Layout",
    "ROOM NAME=Den TYPE=OFFICE X=[Split,1] Y=[0,1] OPTION=Den GROUP=Layout",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m",
    "DOOR BETWEEN=[Hall,Living] WIDTH=900mm OPTION=Open",
    "DOOR BETWEEN=[Hall,Den] WIDTH=900mm OPTION=Den"
  );
  const lines = new Map([[hashOf(withLines), { source: withLines, origin: "split.plandl" }]]);
  const resolved = resolve(lot(`BUILDING NAME=Home SIZE=[9m,6m] AT=(10m,6m) ROTATE=90 HASH=${hashOf(withLines)}`), (hash) => (hash ? lines.get(hash) ?? { missing: "here" } : undefined));
  assert.deepEqual(errors(resolved), []);
  const [home] = resolved.plans;
  assert.ok(home.plan.grid.names.y.includes("Split"), "turned a quarter, the X line Split is a Y line");
  assert.deepEqual(home.plan.options.picked, ["Open"]);
  assert.deepEqual(home.plan.rooms.map(({ name }) => name).sort(), ["Hall", "Living"]);
});
