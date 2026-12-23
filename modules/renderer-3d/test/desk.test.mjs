// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): a desk to work at has an office chair, a laptop
// and some stationery in the 3D model; tables, vanity desks and armchairs keep what they had.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildScene } from "@plandl/3d";
import { resolveSource } from "@plandl/core/internal";
import { deskThings } from "../dist/desk.js";
import { LocalFrame } from "../dist/furniture.js";
import { shaped } from "../dist/mesh.js";

const SIZE = 8000;
const load = (furniture) => {
  const { plan } = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": { grid: { lines_x: [SIZE], lines_y: [SIZE] }, "room:Office": { type: "office", x: [0, 1], y: [0, 1], ...furniture }, "door:Entry": { wall: "Office.right", offset: 300, width: 900 } }
  }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, scene: buildScene(plan) };
};
const chairs = (scene) => scene.solids.filter((solid) => solid.id.includes(":chair:"));

/** A piece's parts in its own frame: `a` along its wall, `d` out from its back. */
const local = (item, parts) => {
  const [start, end, , last] = item.footprint;
  const along = (point, to, length) => ((point.x - start.x) * (to.x - start.x) + (point.y - start.y) * (to.y - start.y)) / length;
  return parts.map((part) => {
    const as = part.footprint.map((point) => along(point, end, item.width));
    const ds = part.footprint.map((point) => along(point, last, item.depth));
    return { material: part.material, shape: part.form?.shape, a0: Math.min(...as), a1: Math.max(...as), d0: Math.min(...ds), d1: Math.max(...ds), z0: part.bottom, z1: part.top };
  });
};
const desk = (width, depth, extra = {}) => {
  const { plan, scene } = load({ desk: { wall: "top", offset: 2000, padding: 1000, width, depth, ...extra } });
  const [item] = plan.furniture;
  const solid = scene.solids.find((entry) => entry.id === `furniture@${item.location.line}`);
  const parts = local(item, solid.parts);
  return { item, scene, solid, frame: parts.filter((part) => part.z0 < solid.top - 1), things: parts.filter((part) => part.z0 >= solid.top - 1), chair: local(item, chairs(scene)[0].parts) };
};
const meet = (p, q, by = 0) => p.a0 < q.a1 + by && p.a1 > q.a0 - by && p.d0 < q.d1 + by && p.d1 > q.d0 - by;
/** Parts that touch, or nearly, seen from above, gathered: one group for each thing on the desk. */
const groups = (parts) => {
  let all = [];
  for (const part of parts) {
    const touching = all.filter((group) => group.some((other) => meet(part, other, 5)));
    all = [...all.filter((group) => !touching.includes(group)), [part, ...touching.flat()]];
  }
  return all;
};
const LAPTOP = (group) => group.some((part) => part.material === "tint");
const NOTEBOOK = (group) => group.some((part) => part.shape === "roller");
const PEN_POT = (group) => group.some((part) => part.material === "flower-eye");
const LAMP = (group) => group.some((part) => part.shape === "loft") && !LAPTOP(group);
const kinds = (parts) => groups(parts).map((group) => ({ LAPTOP, NOTEBOOK, PEN_POT, LAMP }[["LAPTOP", "NOTEBOOK", "PEN_POT", "LAMP"].find((kind) => ({ LAPTOP, NOTEBOOK, PEN_POT, LAMP })[kind](group))]?.name ?? "BOOKS")).sort();

test("a desk's chair is an office chair on every wall: in the chair's own square, facing the desk", () => {
  const found = [...["top", "bottom", "left", "right"].map((wall) => desk(1400, 600, { wall })), desk(1400, 600, { rotate: 45 })];
  for (const { item, scene, solid, chair } of found) {
    const [drawn, ...more] = chairs(scene);
    assert.deepEqual(more, []);
    // The square the check keeps clear: 450mm, tucked 100mm under the middle of the desk's front.
    const [square] = local(item, [{ ...drawn, bottom: 0 }]);
    for (const [value, expected] of [[square.a0, 475], [square.a1, 925], [square.d0, 500], [square.d1, 950]]) if (!item.rotate) assert.ok(Math.abs(value - expected) < 0.5, `${value}, not ${expected}`);
    for (const part of chair) {
      assert.ok(part.a0 > 475 - 0.5 && part.a1 < 925 + 0.5 && part.d0 > 500 - 0.5 && part.d1 < 950 + 0.5, `${part.material} stays in the chair's square`);
      assert.ok(part.z0 >= -0.01 && part.z1 <= drawn.top + 0.01);
    }
    // Five castors on the floor, a round column, a padded seat, and a back on the side away from the desk.
    const castors = chair.filter((part) => part.shape === "roller");
    assert.equal(castors.length, 5);
    for (const castor of castors) assert.ok(Math.abs(castor.z0) < 0.01);
    assert.ok(chair.some((part) => part.material === "metal" && part.shape === "round"));
    const seat = chair.find((part) => part.material === "soft" && part.shape === "rounded");
    const back = chair.find((part) => part.material === "soft" && part.shape === "loft");
    assert.ok(back.z0 > seat.z1 && back.z1 > solid.top && (back.d0 + back.d1) / 2 > (seat.d0 + seat.d1) / 2 + 100);
    assert.ok(!chair.some((part) => part.material === "wood"));
  }
  // The same desk at each turn is the same desk: same parts at the same places in its own frame.
  for (const { chair, things } of found.slice(1, 4)) {
    for (const [mine, first] of [[chair, found[0].chair], [things, found[0].things]]) {
      assert.equal(mine.length, first.length);
      mine.forEach((part, k) => { for (const key of ["a0", "a1", "d0", "d1", "z0", "z1"]) assert.ok(Math.abs(part[key] - first[k][key]) < 0.5, `${part.material} ${key}`); });
    }
  }
});

test("a desk of an ordinary size carries a laptop facing the chair, a notebook and pen, a pen pot, books and a lamp", () => {
  const { item, things, solid } = desk(1400, 600);
  assert.deepEqual(kinds(things), ["BOOKS", "LAMP", "LAPTOP", "NOTEBOOK", "PEN_POT"]);
  const laptop = groups(things).find(LAPTOP);
  const base = laptop.find((part) => part.material === "metal" && part.shape === undefined);
  const screen = laptop.find((part) => part.material === "tint");
  assert.ok(Math.abs((base.a0 + base.a1) / 2 - item.width / 2) < 0.5, "in front of the chair");
  assert.ok(screen.d1 < base.d0 + 20 && screen.z1 > solid.top + 180, "its screen stands at the back of its keys");
});

test("on desks of every size nothing hangs over the edge, meets another thing or meets the chair", () => {
  for (let width = 400; width <= 2200; width += 100) for (const depth of [350, 400, 500, 600, 750, 900]) {
    const { frame, things, chair, solid } = desk(width, depth);
    const name = `${width} x ${depth}`;
    for (const part of things) {
      assert.ok(part.a0 > 29 && part.a1 < width - 29 && part.d0 > 44 && part.d1 < depth - 29, `${name}: ${part.material} from ${part.a0}, ${part.d0} to ${part.a1}, ${part.d1}`);
      assert.ok(part.z1 < solid.top + 430, `${name}: ${part.material} is ${part.z1 - solid.top} high`);
    }
    // Each thing apart from the rest: as many groups as things, each of one kind.
    const all = kinds(things);
    assert.equal(all.filter((kind) => kind === "LAPTOP").length, 1, `${name}: a laptop`);
    assert.equal(new Set(all).size, all.length, `${name}: ${all}`);
    for (const group of groups(things)) assert.equal([LAPTOP, NOTEBOOK, PEN_POT, LAMP].filter((is) => is(group)).length <= 1, true, name);
    for (const part of chair) for (const other of frame) {
      assert.ok(!(meet(part, other, -0.5) && part.z0 < other.z1 - 0.5 && part.z1 > other.z0 + 0.5), `${name}: the chair's ${part.material} runs into the desk's ${other.material}`);
    }
  }
});

test("a small desk has its laptop and leaves out what does not fit; a shelf too small for one stays bare", () => {
  assert.deepEqual(kinds(desk(400, 400).things), ["LAPTOP"]);
  assert.deepEqual(kinds(desk(800, 600).things), ["BOOKS", "LAPTOP", "NOTEBOOK", "PEN_POT"]);
  assert.deepEqual(desk(700, 250).things, []);
});

test("nothing on a desk under a stair reaches into the stair", () => {
  const frame = new LocalFrame([{ x: 0, y: 0 }, { x: 1400, y: 0 }, { x: 1400, y: 600 }, { x: 0, y: 600 }], 1400, 600, 0);
  // 250mm of room over the top at one end, plenty at the other.
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const slope = ({ x }) => 1000 + x;
    for (const part of deskThings(frame, 750, seed, slope)) assert.ok(part.top <= Math.min(...part.footprint.map(slope)) + 0.01, `${part.material} at ${part.top}`);
    assert.deepEqual(deskThings(frame, 750, seed, () => 900), deskThings(frame, 750, seed, () => 900));
  }
});

test("a dining table, a vanity desk and an armchair by a desk keep their ordinary chairs, with nothing on top", () => {
  const { plan, scene } = load({ table: { wall: "top", offset: 2500, padding: 1500, width: 1600, depth: 900 }, armchair: { wall: "left", offset: 500, width: 850 }, "desk:1": { wall: "bottom", offset: 500, width: 1000, type: "vanity" }, "desk:2": { wall: "bottom", offset: 4000, width: 1400 } });
  const of = (type, nth = 0) => plan.furniture.filter((item) => item.type === type)[nth];
  const chairsAt = (item) => chairs(scene).filter((solid) => solid.id.startsWith(`furniture@${item.location.line}:`));
  const ordinary = (solid) => solid.parts.filter((part) => part.material === "wood").length === 2 && solid.parts.filter((part) => part.material === "dark").length === 4 && solid.parts.length === 6;
  assert.ok(chairsAt(of("TABLE")).length >= 4 && chairsAt(of("TABLE")).every(ordinary));
  assert.equal(chairsAt(of("DESK")).length, 1);
  assert.ok(chairsAt(of("DESK")).every(ordinary));
  assert.ok(!chairsAt(of("DESK", 1)).some(ordinary));
  for (const item of [of("TABLE"), of("DESK"), of("ARMCHAIR")]) {
    const solid = scene.solids.find((entry) => entry.id === `furniture@${item.location.line}`);
    assert.ok(solid.parts.every((part) => part.top <= solid.top + 0.01 && part.material !== "tint"), item.type);
  }
});

test("a plan's desk is the same every time, and light: under 2,500 triangles with its chair", () => {
  const [first, second] = [desk(1600, 700), desk(1600, 700)];
  assert.deepEqual(first.scene.solids, second.scene.solids);
  const sink = { positions: [], normals: [] };
  for (const part of [...first.solid.parts, ...chairs(first.scene)[0].parts]) shaped(part.footprint, part.bottom, part.top, part.form, sink);
  assert.ok(sink.positions.every(Number.isFinite));
  assert.ok(sink.positions.length / 9 < 2500, `${sink.positions.length / 9} triangles`);
});
