// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — WINDOW TALL=TRUE in 3D.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { openingHeights, RAILING_HEIGHT, resolvePlan, WINDOW_HEAD } from "@plandl/core/internal";
import { BODY_RADIUS, buildScene, sunPatches, WalkWorld } from "@plandl/3d";

function load(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return plan;
}

/** One 4 x 3m room with a door out of its bottom wall and a window in its top wall. */
const room = (window) => [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  `WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm ${window}`,
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER"
].join("\n") + "\n";

/** Two storeys; upstairs a bedroom with a tall window to the outside, and one onto a balcony. */
const UPSTAIRS = [
  "VERSION 1.0",
  "GRID LINES_X=[4m,7m] LINES_Y=[3m]",
  "STOREY NAME=Ground",
  "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "WINDOW WALL=Living_TOP OFFSET=1m WIDTH=1200mm",
  "STOREY NAME=Upper",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "TERRACE NAME=Balcony X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm",
  "WINDOW WALL=Bedroom_TOP OFFSET=1000mm WIDTH=1200mm TALL=TRUE",
  "WINDOW WALL=Bedroom_RIGHT OFFSET=1500mm WIDTH=1200mm TALL=TRUE"
].join("\n") + "\n";

test("a tall window's glass reaches the floor, with no wall and no sill under it", () => {
  const tall = buildScene(load(room("TALL=TRUE")));
  const plain = buildScene(load(room("")));
  const glass = (scene) => scene.solids.find((solid) => solid.kind === "window");
  assert.equal(glass(tall).bottom, 0);
  assert.equal(glass(tall).top, WINDOW_HEAD);
  assert.equal(glass(plain).bottom, openingHeights(3000).sill);
  const under = (scene) => scene.solids.filter((solid) => solid.kind === "wall" && solid.id.endsWith(":sill"));
  assert.equal(under(plain).length, 1);
  assert.equal(under(tall).length, 0);
  // No stone sill outside and no board inside: every part of the window lies within the wall.
  assert.ok(glass(plain).parts.some((part) => part.material === "stone"));
  assert.ok(!glass(tall).parts.some((part) => part.material === "stone"));
  // On the first storey there is no guard: the ground is right outside.
  assert.ok(!tall.solids.some((solid) => solid.id.endsWith(":guard")));
});

test("walking into a tall window, the glass stops you", () => {
  const scene = buildScene(load(room("TALL=TRUE")));
  const glass = scene.solids.find((solid) => solid.kind === "window");
  const inner = Math.min(...glass.footprint.map((point) => point.y));
  const world = new WalkWorld(scene);
  const start = world.start();
  const up = world.move({ ...start, x: 1600 }, 0, 5000);
  assert.ok(up.y <= inner - BODY_RADIUS + 1 && up.y > inner - BODY_RADIUS - 30, `stopped at ${up.y}, glass at ${inner}`);
  // Without the glass there would be nothing in the way: you would walk out onto the ground.
  const open = new WalkWorld({ ...scene, solids: scene.solids.filter((solid) => solid !== glass) });
  assert.ok(open.move({ ...start, x: 1600 }, 0, 5000).y > 4000);
});

test("upstairs, a tall window with a drop outside gets a guard; one onto a balcony does not", () => {
  const scene = buildScene(load(UPSTAIRS));
  const guards = scene.solids.filter((solid) => solid.id.endsWith(":guard"));
  assert.equal(guards.length, 1);
  const [guard] = guards;
  assert.equal(guard.kind, "railing");
  assert.equal(guard.material, "railing");
  const upper = scene.storeys[1].elevation;
  assert.equal(guard.bottom, upper);
  assert.equal(guard.top, upper + RAILING_HEIGHT);
  // Outside the top wall, as wide as the window.
  const ys = guard.footprint.map((point) => point.y);
  const xs = guard.footprint.map((point) => point.x);
  assert.ok(Math.min(...ys) > 3000);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [1050, 2250]);
});

test("low sun shines in through a tall window further than through a plain one", () => {
  const position = { azimuth: 0, altitude: 30 };
  const patch = (window) => sunPatches(load(room(window)), position).find((piece) => piece.line === 4);
  const depth = (piece) => Math.max(...piece.polygon.map((point) => point.y)) - Math.min(...piece.polygon.map((point) => point.y));
  const tall = patch("TALL=TRUE");
  const plain = patch("");
  assert.ok(tall && plain);
  // The glass is 2100mm tall, not 1200mm: at 30 degrees the light runs that much more across the floor.
  assert.ok(depth(tall) > depth(plain) + 1000, `${depth(tall)} vs ${depth(plain)}`);
});
