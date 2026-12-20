// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): the Christmas decorations, from 25 November to
// 25 January: lights under the eaves, a garland round the front door, and lights on every tree in the garden.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { hashOf } from "@plandl/cli";
import { parseLines, resolvePlan, resolveLines } from "@plandl/core/internal";
import { buildScene, FESTIVE, festiveDay, seasonAt, SUMMER } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

/** An example, a plot spec with the buildings in its folder plugged into its sockets. */
const scene = (name) => {
  const folder = `examples/${name}`;
  const buildings = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(".plandl.json")).map((file) => readFileSync(`${folder}/${file}`, "utf8")) : [];
  const find = (hash) => {
    if (!hash) return undefined;
    const text = buildings.find((building) => hashOf(building) === hash);
    return text ? { source: text, origin: name } : { missing: `in ${folder}` };
  };
  return buildScene(resolveAny(readFileSync(`examples/${name}.plandl.json`, "utf8"), find).plan);
};
const bulbs = (string) => string.bulbs.length / 3;

test("the decorations are up from 25 November to 25 January, north and south of the equator alike", () => {
  assert.deepEqual(FESTIVE, { from: 329, to: 25 });
  // 24 and 25 November, 25 and 26 January, Christmas, New Year's Day.
  assert.equal(festiveDay(328), false);
  assert.equal(festiveDay(329), true);
  assert.equal(festiveDay(25), true);
  assert.equal(festiveDay(26), false);
  assert.equal(festiveDay(359), true);
  assert.equal(festiveDay(1), true);
  assert.equal(festiveDay(196), false);
  for (const latitude of [51.5, -33.9, 1.35]) {
    assert.equal(seasonAt(359, latitude).festive, true, `Christmas at ${latitude}`);
    assert.equal(seasonAt(196, latitude).festive, false, `July at ${latitude}`);
  }
  assert.equal(SUMMER.festive, false);
});

test("lights hang under the eaves all round the roof, and a garland with lights goes round the front door", () => {
  const model = scene("three-bedroom-house");
  const eaves = model.festive.filter((string) => string.kind === "eaves");
  assert.ok(eaves.length >= 1, "lights under the eaves");
  for (const string of eaves) {
    assert.equal(string.ceiling, true, "shown with the roof");
    assert.ok(bulbs(string) > 40, `${bulbs(string)} bulbs round the eaves`);
    const zs = string.bulbs.filter((_, k) => k % 3 === 2);
    assert.equal(Math.min(...zs), Math.max(...zs), "level, under the fascia");
  }
  const doors = model.festive.filter((string) => string.kind === "door");
  assert.equal(doors.length, 1, "one garland, on the front door");
  const [door] = doors;
  assert.ok(door.garland && door.garland.path.length >= 6 * 3);
  // Round the way in the scene walks in by, and off the ground up past the door's head.
  const entrance = model.entrances[0];
  const xs = door.bulbs.filter((_, k) => k % 3 === 0);
  const ys = door.bulbs.filter((_, k) => k % 3 === 1);
  const zs = door.bulbs.filter((_, k) => k % 3 === 2);
  const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  assert.ok(Math.hypot(middle.x - entrance.x, middle.y - entrance.y) < 600, "centred on the doorway, just outside it");
  assert.ok(Math.min(...zs) < entrance.z + 200 && Math.max(...zs) > entrance.z + 2100);
});

test("every tree on the plot has lights: a conifer in colours up to a star, the others up the trunk and through the crown", () => {
  const model = scene("garden-plants");
  const trees = model.festive.filter((string) => string.kind === "tree");
  const others = model.festive.filter((string) => string.kind === "garden");
  assert.ok(trees.length >= 1, "a conifer");
  assert.ok(others.length >= 3, "the broadleaf trees, the birch, the fruit tree and the palm");
  for (const tree of trees) {
    assert.ok(tree.star, "a star on top");
    const zs = tree.bulbs.filter((_, k) => k % 3 === 2);
    assert.ok(tree.star.z > Math.max(...zs), "above its lights");
  }
  for (const tree of others) {
    assert.equal(tree.star, undefined);
    assert.ok(bulbs(tree) >= 24, `${bulbs(tree)} bulbs`);
  }
});

test("a room with no door to the outside and no trees has only its roof's lights: no garland, no tree lights", () => {
  const parsed = parseAny("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[3m]\nROOM NAME=A TYPE=LIVING X=[0,1] Y=[0,1]\n");
  const model = buildScene(resolvePlan(parsed.document, parsed.diagnostics));
  assert.deepEqual(model.festive.map((string) => string.kind), ["eaves"]);
});
