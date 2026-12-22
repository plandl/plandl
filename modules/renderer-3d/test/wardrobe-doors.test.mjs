// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — a wardrobe's leaves, which a click opens and
// shuts, and what stands behind them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { area, buildScene, clipConvex, doorGroup, doorKey, opensForWalkers, WalkWorld } from "@plandl/3d";
import { wardrobeLeaves } from "../dist/furniture.js";
import { shaped } from "../dist/mesh.js";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

function load(source) {
  const parsed = parseAny(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const turn = (point, pivot, angle) => ({
  x: pivot.x + (point.x - pivot.x) * Math.cos(angle) - (point.y - pivot.y) * Math.sin(angle),
  y: pivot.y + (point.x - pivot.x) * Math.sin(angle) + (point.y - pivot.y) * Math.cos(angle)
});
const middle = (points) => ({ x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length });

/** A wardrobe's pieces in a scene, and its own frame: `a` along its wall from START, `d` out from its back. */
function wardrobeIn(plan, scene, index = 0) {
  const item = plan.furniture.filter((piece) => piece.type === "WARDROBE")[index];
  const id = `furniture@${item.location.line}`;
  const [p0, p1, , p3] = item.footprint;
  const along = { x: (p1.x - p0.x) / item.width, y: (p1.y - p0.y) / item.width };
  const inward = { x: (p3.x - p0.x) / item.depth, y: (p3.y - p0.y) / item.depth };
  return {
    item,
    body: scene.solids.find((solid) => solid.id === id),
    leaves: scene.solids.filter((solid) => solid.id.startsWith(`${id}:door:`)),
    a: (point) => (point.x - p0.x) * along.x + (point.y - p0.y) * along.y,
    d: (point) => (point.x - p0.x) * inward.x + (point.y - p0.y) * inward.y
  };
}

// A 3m x 3m bedroom with a 2m wardrobe against its top wall, nothing in front of it.
const ROOM = [
  "VERSION 1.0",
  "GRID LINES_X=[3m] LINES_Y=[3m]",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "DOOR WALL=Bedroom_BOTTOM OFFSET=1000mm WIDTH=900mm",
  "WARDROBE WALL=Bedroom_TOP OFFSET=0.5m WIDTH=2m DEPTH=600mm"
].join("\n") + "\n";
const plan = load(ROOM);
const scene = buildScene(plan);
const wardrobe = wardrobeIn(plan, scene);

test("a wardrobe's front is cut into leaves of about 450-600mm, in pairs where they fit, hinged on their outer sides", () => {
  const widths = (W) => wardrobeLeaves(W).map((leaf) => Math.round(leaf.a1 - leaf.a0));
  assert.deepEqual(widths(600), [600], "a narrow front is one leaf");
  assert.deepEqual(widths(1000), [500, 500]);
  assert.deepEqual(widths(1200), [600, 600]);
  assert.deepEqual(widths(1250), [625, 625], "two a little wide rather than three narrow");
  assert.deepEqual(widths(1500), [500, 500, 500]);
  assert.deepEqual(widths(1800), [450, 450, 450, 450], "an even count where both fit");
  assert.deepEqual(widths(2400), [600, 600, 600, 600]);
  for (const W of [600, 800, 1000, 1500, 1800, 2000, 2455, 2800]) {
    const leaves = wardrobeLeaves(W);
    assert.equal(leaves[0].a0, 0);
    assert.ok(Math.abs(leaves.at(-1).a1 - W) < 1e-6, `${W}: the leaves cover the front`);
    // Pairs meet in their middle; an odd last leaf hangs on the wardrobe's END side.
    for (let k = 0; k + 1 < leaves.length; k += 2) assert.deepEqual([leaves[k].hinge, leaves[k + 1].hinge], ["a0", "a1"], `${W}: pair ${k}`);
    if (leaves.length % 2 === 1 && leaves.length > 1) assert.equal(leaves.at(-1).hinge, "a1", `${W}: the single leaf`);
  }
});

test("a wardrobe has a leaf a door of its own, each turning a quarter turn about its outer edge, out into the room", () => {
  const { item, body, leaves, a, d } = wardrobe;
  assert.equal(leaves.length, 4);
  assert.ok(body && !body.open && !body.grip, "the carcass stays put");
  for (const [k, leaf] of leaves.entries()) {
    assert.ok(leaf.parts && leaf.open && leaf.hinge && leaf.grip, `${leaf.id}: parts, an open state, a hinge and a grip`);
    assert.ok(Math.abs(Math.abs(leaf.hinge.angle) - Math.PI / 2) < 1e-9, `${leaf.id}: nothing in front, so a quarter turn`);
    // Shut, the leaf stands on the wardrobe's front, inside its footprint.
    for (const point of leaf.footprint) {
      assert.ok(d(point) > item.depth - 30 && d(point) <= item.depth + 0.5 && a(point) >= -0.5 && a(point) <= item.width + 0.5, `${leaf.id}: on the front`);
    }
    // The hinge is on its front face, at the leaf's outer edge: the first of a pair at its START end, the second at END.
    const as = leaf.footprint.map(a);
    assert.ok(Math.abs(d(leaf.hinge.pivot) - (item.depth - 2)) < 1, `${leaf.id}: hinge on the front face`);
    assert.ok(Math.abs(a(leaf.hinge.pivot) - (k % 2 === 0 ? Math.min(...as) : Math.max(...as))) < 1, `${leaf.id}: hinge at its outer edge`);
    // Open, its parts are the shut ones turned about the hinge, and stand out in front of the wardrobe, square to it.
    leaf.parts.forEach((part, index) => {
      part.footprint.forEach((point, n) => {
        const turned = turn(point, leaf.hinge.pivot, leaf.hinge.angle);
        assert.ok(Math.hypot(turned.x - leaf.open[index].footprint[n].x, turned.y - leaf.open[index].footprint[n].y) < 0.5);
      });
    });
    const panel = leaf.open[0].footprint;
    const width = Math.max(...as) - Math.min(...as);
    assert.ok(Math.abs(Math.max(...panel.map(d)) - (item.depth - 2 + width)) < 1, `${leaf.id}: open, reaches a leaf's width out`);
    assert.ok(Math.max(...panel.map(a)) - Math.min(...panel.map(a)) < 25, `${leaf.id}: open, square to the front`);
    // A handle near its free edge, held in its grip.
    const handle = leaf.parts.find((part) => part.material === "metal");
    const at = a(middle(handle.footprint));
    assert.ok(Math.abs(at - a(leaf.hinge.pivot)) > width - 80, `${leaf.id}: the handle by the free edge`);
    const xs = leaf.grip.footprint.map((p) => p.x), ys = leaf.grip.footprint.map((p) => p.y);
    for (const point of handle.footprint) assert.ok(point.x >= Math.min(...xs) && point.x <= Math.max(...xs) && point.y >= Math.min(...ys) && point.y <= Math.max(...ys), `${leaf.id}: handle in its grip`);
    assert.ok(leaf.grip.bottom < handle.bottom && leaf.grip.top > handle.top);
  }
});

test("one click opens or shuts all of a wardrobe's leaves together, each with a place of its own", () => {
  const { body, leaves } = wardrobe;
  assert.deepEqual([...new Set(leaves.map(doorGroup))], [body.id]);
  assert.equal(new Set(leaves.map(doorKey)).size, leaves.length);
  // They start shut, from outside and walking too, until a reader opens them.
  assert.ok(leaves.every((leaf) => !opensForWalkers(leaf)));
});

test("behind the leaves the wardrobe is open: a white back, a hat shelf, a hanging rail and clothes, in few triangles", () => {
  const { item, body, leaves, d } = wardrobe;
  // Nothing of the carcass stands across its front where the leaves are.
  for (const part of body.parts) assert.ok(Math.max(...part.footprint.map(d)) <= item.depth - 21, `a ${part.material} part on the front`);
  assert.ok(body.parts.some((part) => part.material === "lacquer" && part.bottom > body.bottom + 50 && part.top - part.bottom > 1500 && Math.max(...part.footprint.map(d)) < 15), "a white back");
  assert.ok(body.parts.some((part) => part.material === "metal" && part.form?.shape === "roller"), "a rail");
  const clothes = body.parts.filter((part) => part.form?.shape === "loft");
  assert.ok(clothes.length >= 10, `${clothes.length} clothes`);
  let triangles = 0;
  for (const part of [...body.parts, ...leaves.flatMap((leaf) => leaf.parts)]) {
    const sink = { positions: [], normals: [] };
    shaped(part.footprint, part.bottom, part.top, part.form, sink, 1);
    triangles += sink.positions.length / 9;
  }
  assert.ok(triangles < 800, `${triangles} triangles`);
  // A three-leaf front keeps shelves behind its single leaf.
  const three = load(ROOM.replace("WIDTH=2m", "WIDTH=1.5m"));
  const shelves = wardrobeIn(three, buildScene(three)).body.parts.filter((part) => part.material === "lacquer" && part.top - part.bottom < 20);
  assert.ok(shelves.length >= 5, `${shelves.length} shelves`);
});

test("a leaf opens only as far as the wall or furniture in front of it lets it, and not at all with no room", () => {
  // A walk-in 1.2m deep: a 600mm wardrobe leaves about 500mm in front of it, less than a 600mm leaf's swing.
  const narrow = load(ROOM.replace("LINES_Y=[3m]", "LINES_Y=[1.2m]").replace("WIDTH=2m", "WIDTH=1.2m"));
  const narrowScene = buildScene(narrow);
  const { leaves } = wardrobeIn(narrow, narrowScene);
  const walls = narrowScene.solids.filter((solid) => solid.kind === "wall" && solid.storey === 0);
  assert.equal(leaves.length, 2);
  for (const leaf of leaves) {
    const degrees = (Math.abs(leaf.hinge.angle) * 180) / Math.PI;
    assert.ok(degrees > 20 && degrees < 90, `${leaf.id}: opens ${degrees} degrees`);
    // Neither open nor anywhere on its way does it cut into a wall.
    for (let t = 0; t <= 1; t += 0.05) {
      const at = leaf.footprint.map((point) => turn(point, leaf.hinge.pivot, leaf.hinge.angle * t));
      for (const wall of walls) assert.ok(area(clipConvex(wall.footprint, at)) <= 1, `${leaf.id} at ${t} cuts ${wall.id}`);
    }
  }
  // A bed at the foot of the wardrobe stops its leaves too.
  const bed = load(ROOM.replace("\nWARDROBE", "\nBED WALL=Bedroom_BOTTOM OFFSET=700mm WIDTH=1.6m DEPTH=2.0m\nWARDROBE"));
  const bedScene = buildScene(bed);
  for (const leaf of wardrobeIn(bed, bedScene).leaves) assert.ok(Math.abs(leaf.hinge.angle) < Math.PI / 2, `${leaf.id}: stopped by the bed`);
  // In the three-bedroom example's walk-in, the corner leaves of the top wardrobe run into the one on the right wall: they
  // stay shut, plain parts of the wardrobe that a click does not take hold of; the rest open a quarter turn.
  const example = load(readFileSync(new URL("../../../examples/three-bedroom-house.plandl.json", import.meta.url), "utf8"));
  const exampleScene = buildScene(example);
  const top = wardrobeIn(example, exampleScene, 3);
  assert.equal(top.item.width, 2455);
  const stuck = top.leaves.filter((leaf) => !leaf.hinge);
  assert.ok(stuck.length >= 1 && stuck.every((leaf) => !leaf.open && !leaf.grip), "the corner leaves stay shut");
  assert.ok(top.leaves.filter((leaf) => leaf.hinge).every((leaf) => Math.abs(Math.abs(leaf.hinge.angle) - Math.PI / 2) < 1e-9));
});

test("walking, an open wardrobe leaf stands in nobody's way, and the wardrobe itself stays in it", () => {
  const { item, leaves, body } = wardrobe;
  const world = new WalkWorld(scene, () => true);
  world.walking = "solid";
  assert.ok(leaves.every((leaf) => !world.doors.includes(leaf)), "not a door a walker opens or shuts");
  // Where a leaf stands open, a leaf's width out in front of the wardrobe, there is room to stand.
  const leaf = leaves[0];
  const open = middle(leaf.open[0].footprint);
  assert.equal(world.blocked(open.x, open.y, 0), false);
  // The wardrobe's middle is in the way.
  const centre = middle(item.footprint);
  assert.ok(world.blocked(centre.x, centre.y, 0));
  assert.ok(body.top > 2000);
});
