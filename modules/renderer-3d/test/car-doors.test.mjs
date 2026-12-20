// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a car's doors, which a click opens and shuts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { CAR_DOOR_SPAN, FURNITURE_CLEARANCES, resolvePlan, resolveLines } from "@plandl/core/internal";
import { buildScene, doorGroup, doorKey, DoorStates, opensForWalkers, swing, WalkWorld } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const EXAMPLES = new URL("../../../examples/", import.meta.url);
// The carport core builds for the example plot's CARPORT, in its own coordinates.
const house = buildingOf(new URL("carport.plandl.json", EXAMPLES));
const plot = resolveAny(readFileSync(new URL("carport.plandl.json", EXAMPLES), "utf8"), (hash) => (hash ? { source: house, origin: "house.plandl" } : undefined)).plan;
const plan = plot.plans.find((placement) => placement.name === "Carport").plan;
const scene = buildScene(plan);
// The house the plot's carport stands by, for its doors.
const houseParsed = parseAny(house);
const houseScene = buildScene(resolvePlan(houseParsed.document, houseParsed.diagnostics));
const item = plan.furniture.find((piece) => piece.type === "CAR");
const carId = `furniture@${item.location.line}`;
const body = scene.solids.find((solid) => solid.id === carId);
const doors = scene.solids.filter((solid) => solid.id.startsWith(`${carId}:door:`));

const turn = (point, pivot, angle) => ({
  x: pivot.x + (point.x - pivot.x) * Math.cos(angle) - (point.y - pivot.y) * Math.sin(angle),
  y: pivot.y + (point.x - pivot.x) * Math.sin(angle) + (point.y - pivot.y) * Math.cos(angle)
});
const middle = (points) => ({ x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length });

// The car's own frame: its footprint's first edge across its nose, the second along its length.
const [n0, n1, , n3] = item.footprint;
const acrossUnit = { x: (n1.x - n0.x) / item.width, y: (n1.y - n0.y) / item.width };
const alongUnit = { x: (n3.x - n0.x) / item.depth, y: (n3.y - n0.y) / item.depth };
const centre = middle(item.footprint);
/** How far a point stands out from the car's middle line, and how far back from its nose. */
const out = (point) => Math.abs((point.x - centre.x) * acrossUnit.x + (point.y - centre.y) * acrossUnit.y);
const back = (point) => (point.x - n0.x) * alongUnit.x + (point.y - n0.y) * alongUnit.y;

test("a car has four doors that open and shut, each turning about a hinge at its front", () => {
  assert.equal(doors.length, 4);
  assert.ok(body && !body.open, "the body stays put");
  for (const door of doors) {
    assert.ok(door.parts && door.open && door.hinge && door.grip, `${door.id}: parts, an open state, a hinge and a grip`);
    const degrees = (Math.abs(door.hinge.angle) * 180) / Math.PI;
    assert.ok(degrees >= 15 && degrees <= 75, `${door.id}: opens ${degrees} degrees`);
    // The hinge stands on the car's side at the front of the door.
    assert.ok(Math.abs(out(door.hinge.pivot) - item.width / 2) < 2, `${door.id}: hinge ${out(door.hinge.pivot)} out from the middle`);
    const backs = door.footprint.map(back);
    assert.ok(Math.abs(back(door.hinge.pivot) - Math.min(...backs)) < 2, `${door.id}: hinge at the front of the door`);
    // Its parts, turned about the hinge by its angle, stand as the open door does.
    assert.equal(door.open.length, door.parts.length);
    door.parts.forEach((part, index) => {
      const open = door.open[index];
      assert.equal(open.material, part.material);
      assert.equal(open.bottom, part.bottom);
      assert.equal(open.top, part.top);
      part.footprint.forEach((point, k) => {
        const turned = turn(point, door.hinge.pivot, door.hinge.angle);
        assert.ok(Math.hypot(turned.x - open.footprint[k].x, turned.y - open.footprint[k].y) < 0.5, `${door.id}: part ${index} turns about the hinge`);
      });
    });
  }
  // Two on each side, a front door and a rear one, the rear one's hinge at the front door's back.
  const hinges = doors.map((door) => back(door.hinge.pivot)).sort((p, q) => p - q);
  assert.ok(Math.abs(hinges[0] - hinges[1]) < 1 && Math.abs(hinges[2] - hinges[3]) < 1 && hinges[2] - hinges[0] > 1000, `hinges ${hinges}`);
});

test("a car's doors stand over the stretch its clearance keeps beside them, and open as far out as it reaches", () => {
  const L = item.depth;
  const depth = item.clearance.find((clearance) => clearance.where === "END").depth;
  assert.equal(depth, FURNITURE_CLEARANCES.CAR.depth);
  // The front doors hinge where the stretch starts, and the rear doors end where it ends.
  const fronts = doors.map((door) => Math.min(...door.footprint.map(back)));
  const backs = doors.map((door) => Math.max(...door.footprint.map(back)));
  assert.ok(Math.abs(Math.min(...fronts) - CAR_DOOR_SPAN.from * L) < 1, `doors start ${Math.min(...fronts)}mm back`);
  assert.ok(Math.abs(Math.max(...backs) - CAR_DOOR_SPAN.to * L) < 1, `doors end ${Math.max(...backs)}mm back`);
  const areas = item.clearance.filter((clearance) => clearance.where === "START" || clearance.where === "END").map((clearance) => clearance.area);
  for (const door of doors) {
    // Open, its skin's back edge stands as far out from the side as the clearance reaches.
    const skin = door.open[0];
    const reach = Math.max(...skin.footprint.map(out)) - item.width / 2;
    assert.ok(Math.abs(reach - depth) < 2, `${door.id}: open, reaches ${reach}mm out`);
    // Every part of it, open, stands on the car or in its door clearance (its handle 12mm proud of the skin).
    for (const part of door.open) {
      for (const point of part.footprint) {
        const onCar = out(point) <= item.width / 2 + 1 && back(point) >= 0 && back(point) <= L;
        const inClearance = areas.some((area) => {
          const xs = area.map((p) => p.x), ys = area.map((p) => p.y);
          return point.x >= Math.min(...xs) - 15 && point.x <= Math.max(...xs) + 15 && point.y >= Math.min(...ys) - 15 && point.y <= Math.max(...ys) + 15;
        });
        assert.ok(onCar || inClearance, `${door.id}: a ${part.material} part, open, at ${JSON.stringify(point)}, outside the car and its clearance`);
      }
    }
  }
});

test("a car door swings out from the car: its handle, open, stands well out from the side", () => {
  for (const door of doors) {
    const handles = door.parts.filter((part) => part.material === "metal");
    assert.equal(handles.length, 1, `${door.id}: one handle`);
    const shut = middle(handles[0].footprint);
    const open = middle(door.open[door.parts.indexOf(handles[0])].footprint);
    assert.ok(out(open) - out(shut) > 500, `${door.id}: the handle swings ${out(open) - out(shut)}mm out`);
    assert.ok(back(open) < back(shut), `${door.id}: and round towards the hinge`);
    // The grip holds the handle, with room round it, and stays by it.
    const grip = door.grip;
    for (const point of handles[0].footprint) {
      const x = point.x, y = point.y;
      const xs = grip.footprint.map((p) => p.x), ys = grip.footprint.map((p) => p.y);
      assert.ok(x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys), `${door.id}: the handle in its grip`);
    }
    assert.ok(handles[0].bottom - grip.bottom >= 50 && grip.top - handles[0].top >= 50);
    assert.ok(Math.abs(back(middle(grip.footprint)) - back(shut)) < 100);
  }
});

test("a car's doors stand shut, walking too, until a reader opens one; a click opens it and another shuts it", () => {
  const states = new DoorStates();
  for (const door of doors) {
    assert.equal(opensForWalkers(door), false);
    assert.equal(states.isOpen(doorKey(door), opensForWalkers(door) && true), false, "shut while walking");
    assert.equal(states.isOpen(doorKey(door), false), false, "shut from outside");
  }
  // A house's doors open for walkers.
  const houseDoor = houseScene.solids.find((solid) => solid.kind === "door" && solid.hinge);
  assert.equal(opensForWalkers(houseDoor), true);
  // A click opens one, swinging it open; another shuts it again.
  const [door] = doors;
  const key = doorKey(door);
  states.set(key, true);
  assert.equal(states.isOpen(key, false), true);
  let openness = 0;
  for (let ms = 0; ms < 2000 && openness < 1; ms += 16) openness = swing(openness, 1, 16);
  assert.equal(openness, 1);
  states.set(key, false);
  assert.equal(states.isOpen(key, true), false);
  assert.equal(new Set(doors.map(doorKey)).size, 4, "each door its own key");
});

test("walking, a car stands in the way, its doors shut or open", () => {
  const world = new WalkWorld(scene, () => true);
  assert.ok(doors.every((door) => !world.doors.includes(door)), "no car door is a door a walker opens");
  const floor = world.floorAt(centre.x, centre.y, 0);
  assert.ok(world.blocked(centre.x, centre.y, floor), "the car's middle is in the way");
  const side = { x: centre.x + acrossUnit.x * (item.width / 2 - 100), y: centre.y + acrossUnit.y * (item.width / 2 - 100) };
  assert.ok(world.blocked(side.x, side.y, floor), "and its side");
});

test("a car's doors are as long as a family car's, and open to the clearance at a usual stop", () => {
  // On the 4.7m car: a front door about 1.1m long, from behind the front wheel arch, and a rear one about 1.0m, ending
  // ahead of the rear one.
  assert.equal(item.depth, 4700);
  const lengths = (side) => doors
    .filter((door) => Math.sign((middle(door.footprint).x - centre.x) * acrossUnit.x + (middle(door.footprint).y - centre.y) * acrossUnit.y) === side)
    .map((door) => ({ from: Math.min(...door.footprint.map(back)), length: Math.max(...door.footprint.map(back)) - Math.min(...door.footprint.map(back)), degrees: (Math.abs(door.hinge.angle) * 180) / Math.PI }))
    .sort((p, q) => p.from - q.from);
  for (const side of [1, -1]) {
    const [front, rear] = lengths(side);
    assert.ok(front.from > 1200 && front.from < 1350, `front door starts ${front.from}mm back`);
    assert.ok(front.length > 1050 && front.length < 1250, `front door ${front.length}mm long`);
    assert.ok(rear.length > 900 && rear.length < 1100, `rear door ${rear.length}mm long`);
    // Standing 700mm out takes the front door to its first or second stop, 30-45 degrees, not barely ajar.
    assert.ok(front.degrees > 30 && front.degrees < 45, `front door opens ${front.degrees} degrees`);
    assert.ok(rear.degrees > 35 && rear.degrees < 55, `rear door opens ${rear.degrees} degrees`);
  }
});

test("a click on any of a car's doors opens or shuts all four together; a house's doors go one by one", () => {
  assert.equal(new Set(doors.map(doorGroup)).size, 1);
  assert.equal(doorGroup(doors[0]), carId);
  const houseDoors = houseScene.solids.filter((solid) => solid.kind === "door" && solid.grip);
  assert.ok(houseDoors.length > 1);
  assert.equal(new Set(houseDoors.map(doorGroup)).size, houseDoors.length);
});
