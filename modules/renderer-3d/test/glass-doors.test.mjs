// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — glass doors, doors set into windows and
// TALL=CEILING glass in 3D: their solids, the sun through them, and walking through them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openingHeights, parseLines, RAILING_HEIGHT, resolvePlan } from "@plandl/core/internal";
import { buildScene, doorGroup, opensForWalkers, sunPatches, WalkWorld, area } from "@plandl/3d";

function planOf(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
}
/** One 6 x 4m room with a door in its bottom wall; its top wall, 5.7m long inside, holds what is asked. */
const source = (...lines) => ["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m]", "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=900mm AT=END", ...lines].join("\n") + "\n";
const room = (...lines) => planOf(source(...lines));
const { door: DOOR, head: HEAD, sill: SILL, ceiling: CEILING } = openingHeights(3000);
const xs = (solid) => { const all = solid.footprint.map(({ x }) => x); return [Math.round(Math.min(...all)), Math.round(Math.max(...all))]; };
const ofLine = (scene, id) => scene.solids.filter((solid) => solid.id === id || solid.id.startsWith(`${id}:`) || solid.id.startsWith(`${id}~`));
const materials = (solid) => new Set(solid.parts.map((part) => part.material));
const named = (scene, id) => scene.solids.find((solid) => solid.id === id);

test("a glass door's leaf is a pane in a frame that turns as a solid one does, its handle on the frame", () => {
  const glass = named(buildScene(room("DOOR WALL=Room_TOP OFFSET=2m WIDTH=1m GLASS=TRUE")), "door@5");
  const solid = named(buildScene(room("DOOR WALL=Room_TOP OFFSET=2m WIDTH=1m")), "door@5");
  assert.deepEqual([...materials(glass)].sort(), ["frame", "metal", "pane"]);
  assert.ok(!materials(solid).has("pane"));
  // It fills the box the solid leaf does and turns about the same hinge.
  for (const key of ["kind", "material", "footprint", "bottom", "top", "hinge"]) assert.deepEqual(glass[key], solid[key], key);
  assert.equal(glass.open.length, glass.parts.length);
  // The handles' roses stand on the 70mm frame, not over the glass.
  const pane = glass.parts.find((part) => part.material === "pane");
  const [from, to] = xs(pane);
  const roses = glass.parts.filter((part) => part.material === "metal" && part.bottom > 800);
  assert.ok(roses.length > 0);
  assert.ok(roses.some((part) => { const [a, b] = xs(part); return b <= from || a >= to; }), "a rose on the frame");
});

test("every kind of glass door has glass, and a pair's leaves go together", () => {
  for (const [type, leaves] of [["LEAVES=2", 2], ["TYPE=SLIDING", 1], ["TYPE=SLIDING LEAVES=2", 2]]) {
    const scene = buildScene(room(`DOOR WALL=Room_TOP OFFSET=2m WIDTH=1.6m ${type} GLASS=TRUE`));
    const doors = ofLine(scene, "door@5").filter((solid) => (solid.hinge || solid.slide) && opensForWalkers(solid));
    assert.equal(doors.length, leaves, type);
    for (const leaf of doors) assert.ok(materials(leaf).has("pane"), type);
    assert.equal(new Set(doors.map(doorGroup)).size, 1, type);
  }
});

test("a door in a TALL=CEILING window: glass on both sides as high as the door, and a row over it to the ceiling", () => {
  const scene = buildScene(room("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=CEILING", "DOOR WALL=Room_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE"));
  const start = xs(named(scene, "window@5:over"))[0];
  const glass = ofLine(scene, "window@5").map((solid) => [solid.id, xs(solid).map((x) => x - start), solid.bottom, solid.top]);
  assert.deepEqual(glass, [
    ["window@5", [0, 500], 0, DOOR], ["window@5~1", [1500, 3000], 0, DOOR], ["window@5:over", [0, 3000], DOOR, CEILING]
  ]);
  // The row's bars carry on up from the door's sides, and it has no sill or board.
  const over = named(scene, "window@5:over");
  const bars = over.parts.filter((part) => part.material === "frame").map((part) => { const [a, b] = xs(part); return (a + b) / 2 - start; });
  for (const side of [500, 1500]) assert.ok(bars.some((bar) => Math.abs(bar - side) < 1), `a bar at ${side}`);
  assert.ok(!materials(over).has("stone"));
  // No wall is left in the window, under it, beside the door or over it.
  for (const wall of scene.solids.filter((solid) => solid.kind === "wall" && solid.footprint.some(({ y }) => y > 3900) && solid.bottom < CEILING)) {
    const [a, b] = xs(wall);
    assert.ok(b <= start + 1 || a >= start + 2999, wall.id);
  }
});

test("a door in a TALL=TRUE window has glass beside it only, with the wall over both", () => {
  const scene = buildScene(room("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m"));
  assert.deepEqual(ofLine(scene, "window@5").map((solid) => [solid.id, solid.bottom, solid.top]), [["window@5", 0, HEAD]]);
});

test("a balcony door in a window with a sill leaves the sill and its wall beside the door", () => {
  const scene = buildScene(room("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m", "DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m GLASS=TRUE"));
  const [glass, ...rest] = ofLine(scene, "window@5");
  assert.deepEqual([rest.length, glass.bottom, glass.top], [0, SILL, HEAD]);
  const [from, to] = xs(glass);
  const sills = scene.solids.filter((solid) => solid.kind === "wall" && solid.id.includes(":sill"));
  assert.deepEqual(sills.map((solid) => [...xs(solid), solid.bottom, solid.top]), [[from, to, 0, SILL]]);
  // The stone sill stops at the door and laps the wall at the window's own end.
  const stone = glass.parts.find((part) => part.material === "stone");
  assert.deepEqual(xs(stone), [from, to + 30]);
});

test("under a low ceiling there is no sliver of glass over the door", () => {
  const low = source("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=CEILING", "DOOR WALL=Room_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE")
    .replace("ROOM", "STOREY NAME=Ground HEIGHT=2450mm\nROOM");
  const scene = buildScene(planOf(low));
  assert.equal(named(scene, "window@6:over"), undefined);
  const fill = named(scene, "door@7:over");
  assert.deepEqual([fill.bottom, fill.top], [2100, 2200]);
  assert.equal(named(scene, "window@6").top, 2200);
});

test("a sliding door in a tall window has no rail on the wall: its leaf runs inside it", () => {
  const door = "DOOR WALL=Room_TOP OFFSET=1m WIDTH=1.5m TYPE=SLIDING GLASS=TRUE";
  const framed = buildScene(room("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=TRUE", door));
  const leaf = ofLine(framed, "door@6").find((solid) => solid.slide);
  assert.ok(leaf.slide);
  // The wall's inside face is at y = 3850.
  assert.ok(Math.min(...leaf.footprint.map(({ y }) => y)) >= 3850 - 1, "in the wall");
  const rails = (scene, id) => ofLine(scene, id).filter((solid) => solid.id.includes("rail")).length;
  assert.equal(rails(framed, "door@6"), 0);
  assert.ok(rails(buildScene(room(door)), "door@5") > 0);
});

test("the sun comes in through a glass door and the glass round it, not through a solid door", () => {
  const sun = { azimuth: 0, altitude: 35 };
  const lit = (...lines) => sunPatches(room(...lines), sun, 0).reduce((sum, patch) => sum + Math.abs(area(patch.polygon)), 0);
  const solid = "DOOR WALL=Room_TOP OFFSET=1.5m WIDTH=1m";
  const glass = `${solid} GLASS=TRUE`;
  const window = "WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=CEILING";
  assert.equal(lit(solid), 0);
  assert.ok(lit(glass) > 0);
  const whole = lit(window);
  const beside = lit(window, solid);
  assert.ok(beside > 0 && beside < whole, `${beside} of ${whole}`);
  assert.ok(lit(window, glass) > beside, "more with a glass door");
});

test("shut, a glass door stops you; open, you walk out through it, and never through the glass beside it", () => {
  const scene = buildScene(room("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=3m TALL=CEILING", "DOOR WALL=Room_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE"));
  const start = xs(named(scene, "window@5:over"))[0];
  const at = (x) => ({ x: start + x, y: 2000, z: 0, heading: Math.PI / 2, pitch: 0 });
  const open = new WalkWorld(scene);
  assert.ok(open.move(at(1000), 0, 4000).y > 4500, "out through the door");
  assert.ok(open.move(at(2300), 0, 4000).y < 4000, "stopped by the glass");
  const shut = new WalkWorld(scene, (solid) => solid.id === "door@6");
  assert.ok(shut.move(at(1000), 0, 4000).y < 4000, "stopped by the leaf");
});

test("upstairs, a door with no floor outside has a glass guard, the window's own when it is in a tall one", () => {
  const upstairs = (...lines) => buildScene(planOf(["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m]", "STOREY NAME=Ground", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "STOREY NAME=Upper", "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]", ...lines].join("\n") + "\n"));
  const guards = (scene) => scene.solids.filter((solid) => solid.kind === "railing");
  const alone = guards(upstairs("DOOR WALL=Bed_TOP OFFSET=1m WIDTH=1.4m LEAVES=2 GLASS=TRUE"));
  assert.equal(alone.length, 1);
  assert.equal(alone[0].top - alone[0].bottom, RAILING_HEIGHT);
  assert.equal(xs(alone[0])[1] - xs(alone[0])[0], 1400);
  const inWindow = guards(upstairs("WINDOW WALL=Bed_TOP OFFSET=1m WIDTH=3m TALL=CEILING", "DOOR WALL=Bed_TOP OFFSET=1.5m WIDTH=1.4m LEAVES=2 GLASS=TRUE"));
  assert.equal(inWindow.length, 1);
  assert.ok(xs(inWindow[0])[1] - xs(inWindow[0])[0] >= 3000);
  assert.equal(guards(upstairs("WINDOW WALL=Bed_TOP OFFSET=1m WIDTH=3m", "DOOR WALL=Bed_TOP OFFSET=1m WIDTH=1m GLASS=TRUE")).length, 1);
});

test("at night the house's light falls out through a glass door, not through a solid one", () => {
  const glow = (line) => buildScene(room(line)).glows.map((each) => each.window);
  assert.deepEqual(glow("DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m GLASS=TRUE"), ["door@5"]);
  assert.deepEqual(glow("DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m"), []);
  // In a window it shares the window's light; filling one, it has its own.
  const inWindow = (window, door) => buildScene(room(window, door)).glows.map((each) => each.window);
  const door = "DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m GLASS=TRUE";
  assert.deepEqual(inWindow("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=2m TALL=TRUE", door), ["window@5"]);
  assert.deepEqual(inWindow("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1m TALL=TRUE", door), ["door@6"]);
  assert.deepEqual(inWindow("WINDOW WALL=Room_TOP OFFSET=1m WIDTH=1m TALL=CEILING", door), ["window@5:over"]);
  const [patch] = buildScene(room("DOOR WALL=Room_TOP OFFSET=1m WIDTH=1m GLASS=TRUE")).glows;
  assert.ok(patch.footprint.every(({ y }) => y > 4000), "outside the house");
});
