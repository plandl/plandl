// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — doors that a click shuts and opens again.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan, resolveLines } from "@plandl/core/internal";
import { buildScene, DOOR_SWING, doorKey, DoorStates, swing, swingEase, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

function sceneOf(source) {
  const parsed = parseAny(source);
  return buildScene(resolvePlan(parsed.document, parsed.diagnostics));
}

function inside(point, polygon) {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

const turn = (point, pivot, angle) => ({
  x: pivot.x + (point.x - pivot.x) * Math.cos(angle) - (point.y - pivot.y) * Math.sin(angle),
  y: pivot.y + (point.x - pivot.x) * Math.sin(angle) + (point.y - pivot.y) * Math.cos(angle)
});

// One 4 x 3m room with a 900mm door to the outside in the middle of its bottom wall.
const ROOM = [
  "VERSION 1.0",
  "GRID LINES_X=[4m] LINES_Y=[3m]",
  "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Room] WIDTH=900mm AT=CENTER"
].join("\n") + "\n";

const leafOf = (scene) => scene.solids.find((solid) => solid.kind === "door" && solid.material === "door");

test("a hinged door turns about its hinge: its parts, turned by the hinge's angle, stand as the open door does", () => {
  const door = leafOf(sceneOf(ROOM));
  assert.ok(door.hinge, "a hinge");
  assert.ok(Math.abs(Math.abs(door.hinge.angle) - Math.PI / 2) < 1e-9, `a quarter turn, not ${door.hinge.angle}`);
  assert.equal(door.parts.length, door.open.length);
  door.parts.forEach((part, index) => {
    const open = door.open[index];
    assert.equal(part.material, open.material);
    part.footprint.forEach((point, k) => {
      const turned = turn(point, door.hinge.pivot, door.hinge.angle);
      assert.ok(Math.hypot(turned.x - open.footprint[k].x, turned.y - open.footprint[k].y) < 0.01, `part ${index} corner ${k}`);
    });
  });
});

test("a click takes hold of a door's handles anywhere in a box round both of them, larger than they are", () => {
  const door = leafOf(sceneOf(ROOM));
  const handles = door.parts.filter((part) => part.material === "metal");
  assert.equal(handles.length, 4, "a rose and a lever on each face");
  for (const part of handles) {
    assert.ok(part.bottom > door.grip.bottom + 50 && part.top < door.grip.top - 50, "the grip reaches 50mm and more above and below");
    for (const point of part.footprint) assert.ok(inside(point, door.grip.footprint), `${JSON.stringify(point)} in the grip`);
  }
  // It stays near the handles: well clear of the hinge side of the 800mm leaf.
  const xs = door.grip.footprint.map((point) => point.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 400, `${Math.min(...xs)}..${Math.max(...xs)}`);
});

test("a garage door is taken hold of by its panel; a gate is not a door that shuts", () => {
  // The plot spec with its house plugged into its socket.
  const house = buildingOf("examples/sauna-pool-garage.plandl.json");
  const scene = buildScene(resolveAny(readFileSync("examples/sauna-pool-garage.plandl.json", "utf8"), (hash) => (hash ? { source: house, origin: "house.plandl" } : undefined)).plan);
  const garage = scene.solids.find((solid) => solid.id === "House/door@59");
  assert.ok(garage.open && garage.grip && !garage.hinge);
  // The grip covers the panel, and stands 30mm proud of it on its inside.
  const box = (points) => [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
  const [x0, x1, y0, y1] = box(garage.footprint);
  const [gx0, gx1, gy0, gy1] = box(garage.grip.footprint);
  assert.ok(gx0 <= x0 && gx1 >= x1 && gy0 <= y0 && gy1 >= y1);
  assert.equal(Math.round((gy1 - gy0) - (y1 - y0) + (gx1 - gx0) - (x1 - x0)), 30);
  assert.equal(garage.grip.top, garage.top);
  const gates = scene.solids.filter((solid) => solid.id.startsWith("gate@"));
  assert.ok(gates.length > 0 && gates.every((gate) => !gate.open && !gate.grip));
  // Walking, every door that shuts is one the world knows; the gates are walked through whatever.
  const world = new WalkWorld(scene);
  assert.ok(world.doors.includes(garage));
  assert.ok(!gates.some((gate) => world.doors.includes(gate)));
});

test("a shut door stops you in its doorway; open, you walk out through it", () => {
  const scene = sceneOf(ROOM);
  const door = leafOf(scene);
  const open = new WalkWorld(scene);
  const from = { x: 2000, y: 1500, z: 0, heading: -Math.PI / 2, pitch: 0 };
  assert.ok(open.move(from, 0, -3000).y < -500);
  const shut = new WalkWorld(scene, (solid) => solid === door);
  assert.ok(shut.isShut(door));
  const stopped = shut.move(from, 0, -3000);
  // Stopped with the body against the leaf, in the middle of the 300mm outer wall (y = -150), 20mm either side of it.
  assert.ok(Math.abs(stopped.y - (-150 + 20 + 150)) < 30, `stopped at ${stopped.y}`);
  // Opened again, the way out is clear.
  shut.shut(door, false);
  assert.ok(!shut.isShut(door));
  assert.ok(shut.move(from, 0, -3000).y < -500);
});

test("a door is not shut on someone standing in its doorway", () => {
  const scene = sceneOf(ROOM);
  const door = leafOf(scene);
  const world = new WalkWorld(scene);
  // The leaf stands in the middle of the 300mm outer wall, at y = -150.
  assert.ok(world.inTheWay(door, 2000, -150, 0), "in the doorway");
  assert.ok(world.inTheWay(door, 2000, 0, 0), "half in it");
  assert.ok(!world.inTheWay(door, 2000, 600, 0), "clear of it");
  // On the floor above it, it is not in the way.
  assert.ok(!world.inTheWay(door, 2000, -150, 3000));
});

test("each door stands shut from outside and open while walking, until it is clicked: then it keeps its state", () => {
  const states = new DoorStates();
  assert.equal(states.isOpen("0:2000:0", false), false);
  assert.equal(states.isOpen("0:2000:0", true), true);
  states.set("0:2000:0", false);
  assert.equal(states.isOpen("0:2000:0", true), false, "shut while walking, it stays shut");
  assert.equal(states.isOpen("0:2000:0", false), false);
  assert.equal(states.isOpen("0:3000:0", true), true, "the other doors are as they were");
  states.set("0:2000:0", true);
  assert.equal(states.isOpen("0:2000:0", false), true, "opened, it stays open from outside");
  states.clear();
  assert.equal(states.isOpen("0:2000:0", false), false);
});

test("a door keeps its key when an edit moves its line in the file but not the door", () => {
  const before = leafOf(sceneOf(ROOM));
  const after = leafOf(sceneOf(ROOM.replace("ROOM NAME", "# The only room\nROOM NAME")));
  assert.notEqual(before.id, after.id);
  assert.equal(doorKey(before), doorKey(after));
  assert.equal(doorKey(before), "0:2000:-150");
});

test("a door swings at a steady rate, easing in and out, and at once with no duration", () => {
  assert.equal(swing(0, 1, DOOR_SWING / 2), 0.5);
  assert.equal(swing(0.5, 1, DOOR_SWING), 1, "never past where it is heading");
  assert.equal(swing(1, 0, DOOR_SWING / 4), 0.75);
  assert.equal(swing(0.2, 0, DOOR_SWING), 0);
  assert.equal(swing(0, 1, 16, 0), 1);
  assert.equal(swingEase(0), 0);
  assert.equal(swingEase(1), 1);
  assert.equal(swingEase(0.5), 0.5);
  assert.ok(swingEase(0.1) < 0.1 && swingEase(0.9) > 0.9, "gentle at both ends");
  for (let t = 0; t < 1; t += 0.05) assert.ok(swingEase(t + 0.05) >= swingEase(t));
});
