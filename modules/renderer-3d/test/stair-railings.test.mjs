// node --test modules/renderer-3d/test/stair-railings.test.mjs (after npm run build) — a railing along every open side of a stair.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";

// A stair in the left column, a hall in front of it that runs on along its right side, and a landing over the hall.
const sceneOf = ({ stair, width, ground = {}, upper = {} }) => {
  const { plan } = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [width, 6000], lines_y: [1600, 5400] },
      "storey:Ground": {
        height: 2800,
        "room:Hall": { type: "circulation", x: [0, 2], y: [0, 1], merge: ["Side"] },
        "room:Side": { x: [1, 2], y: [1, 2] },
        "stair:Stair": { x: [0, 1], y: [1, 2], up: "top", ...stair },
        "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
        "opening:Foot": { between: ["Hall", "Stair"], side: "bottom", width: 900, at: "start" },
        ...ground
      },
      "storey:Upper": {
        height: 2700,
        "room:Landing": { type: "circulation", x: [0, 2], y: [0, 1], merge: ["Gallery"] },
        "room:Gallery": { x: [1, 2], y: [1, 2] },
        "opening:Head": { between: ["Landing", "Stair"], side: "bottom", width: 900, at: "end" },
        ...upper
      }
    }
  }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return buildScene(plan);
};
const U = { stair: { shape: "u", turn: "right" }, width: 2300 };
const L = { stair: { shape: "l", turn: "right", width: 900 }, width: 2800, upper: { "opening:Head": { between: ["Landing", "Stair"], side: "right", width: 850, at: "end" } } };
const STRAIGHT = { stair: {}, width: 1100, upper: { "opening:Head": { between: ["Landing", "Stair"], side: "right", width: 450, at: "end" } } };
const SIDE = { "opening:Side": { between: ["Side", "Stair"], width: 3700 } };

const box = ({ footprint }) => ({ minX: Math.min(...footprint.map(({ x }) => x)), maxX: Math.max(...footprint.map(({ x }) => x)), minY: Math.min(...footprint.map(({ y }) => y)), maxY: Math.max(...footprint.map(({ y }) => y)) });
const railings = (scene) => scene.solids.filter(({ kind, storey }) => kind === "railing" && storey === 0);
/** The railing pieces between two x lines, up the plan, and how far they run. */
const along = (scene, x0, x1) => railings(scene).filter((piece) => box(piece).minX >= x0 && box(piece).maxX <= x1).sort((a, b) => box(a).minY - box(b).minY);
const run = (pieces) => [Math.round(box(pieces[0]).minY), Math.round(box(pieces.at(-1)).maxY)];
const stepUnder = (scene, piece) => {
  const { minX, maxX, minY, maxY } = box(piece);
  const [x, y] = [(minX + maxX) / 2, (minY + maxY) / 2];
  return scene.solids.find((solid) => solid.kind === "stair" && x > box(solid).minX && x < box(solid).maxX && y > box(solid).minY && y < box(solid).maxY);
};
const walk = (scene, from, ...moves) => {
  const world = new WalkWorld(scene);
  assert.ok(world.clear(from.x, from.y, from.z));
  return moves.reduce((walker, [dx, dy]) => world.move(walker, dx, dy), { heading: 0, pitch: 0, ...from });
};

test("a flight between walls has no railing", () => {
  assert.deepEqual(railings(sceneOf(STRAIGHT)), []);
});

test("a flight open to the hall beside it has a railing up its steps, as far as the ceiling", () => {
  const scene = sceneOf({ ...STRAIGHT, ground: SIDE });
  const pieces = along(scene, 1009, 1051);
  assert.equal(pieces.length, railings(scene).length);
  assert.equal(run(pieces)[0], 1650);
  for (const piece of pieces) {
    assert.equal(piece.material, "railing");
    assert.equal(piece.bottom, stepUnder(scene, piece).top, "it stands on its tread");
    // 900mm over the nosings, whose line rises one riser over a tread; the floor above closes the side from 2550 up.
    assert.ok(piece.top === 2550 || piece.top - piece.bottom > 1050 && piece.top - piece.bottom < 1100, `${piece.bottom}–${piece.top}`);
    assert.ok(piece.top <= 2550);
  }
  // Up the steps from the hall in front, and not through the railing from the hall beside them.
  assert.ok(walk(scene, { x: 550, y: 1000, z: 0 }, [0, 1500]).z > 400);
  assert.ok(walk(scene, { x: 2000, y: 1800, z: 0 }, [-1500, 0]).x > 1100);
});

test("only the part of the side an opening bares has one", () => {
  const scene = sceneOf({ ...STRAIGHT, ground: { "opening:Side": { between: ["Side", "Stair"], width: 1200, at: "start" } } });
  const [from, to] = run(railings(scene));
  assert.deepEqual([from, to], [1750, 2950]);
});

test("an opening beside the first step that is the way in stays open", () => {
  const foot = (width) => sceneOf({ ...STRAIGHT, ground: { "opening:Foot": { between: ["Hall", "Stair"], side: "right", width, at: "start" } } });
  assert.deepEqual(railings(foot(500)), []);
  assert.ok(walk(foot(500), { x: 2000, y: 1905, z: 0 }, [-1450, 0]).z > 0);
  // A long one leaves 600mm to walk through, and is railed beyond it.
  assert.deepEqual(run(railings(foot(2000))), [2350, 3750]);
  assert.ok(walk(foot(2000), { x: 2000, y: 1905, z: 0 }, [-1450, 0]).z > 0);
});

test("the landing of a U has one too where it is open to the room beside it", () => {
  const scene = sceneOf({ ...U, ground: SIDE });
  const landing = along(scene, 2209, 2251).at(-1);
  assert.equal(landing.top - landing.bottom, 900);
  assert.equal(Math.round(box(landing).minY), 4250);
});

test("between the flights of a U the upper one has a railing over the lower one, up past the floor above", () => {
  const scene = sceneOf(U);
  const upper = along(scene, 1149, 1191);
  assert.deepEqual(run(upper), [1650, 4250]);
  for (const piece of upper) {
    assert.equal(piece.bottom, stepUnder(scene, piece).top);
    assert.ok(piece.top - piece.bottom > 1050 && piece.top - piece.bottom < 1100);
  }
  assert.ok(upper[0].top > 2800 + 850, "beside the last step it reaches over the upper floor");
  // The lower flight is open to the floor under the upper one: its railing ends at that flight's underside.
  const lower = along(scene, 1109, 1151);
  assert.equal(run(lower)[0], 1650);
  assert.ok(Math.max(...lower.map(({ top }) => top)) < 1800);
  assert.equal(railings(scene).length, upper.length + lower.length);
  // From the upper flight nobody steps over onto the lower one.
  const step = scene.solids.filter(({ kind }) => kind === "stair").at(-4);
  const { minY, maxY } = box(step);
  assert.ok(walk(scene, { x: 1700, y: (minY + maxY) / 2, z: step.top }, [-1200, 0]).x > 1190);
});

test("a room under the upper flight has its wall beside the lower one, and the upper one keeps its railing", () => {
  const cells = { "room:Store": { type: "storage", x: [1, 2], y: [1, 2] } };
  const { plan } = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [1150, 2300, 6000], lines_y: [1600, 5400] },
      "storey:Ground": {
        height: 2800, "room:Hall": { type: "circulation", x: [0, 3], y: [0, 1] }, ...cells, "room:Living": { type: "living", x: [2, 3], y: [1, 2] },
        "stair:Stair": { x: [0, 2], y: [1, 2], up: "top", ...U.stair },
        "opening:Foot": { between: ["Hall", "Stair"], width: 900, at: "start" }
      },
      "storey:Upper": { height: 2700, "room:Landing": { type: "circulation", x: [0, 3], y: [0, 1] }, "opening:Head": { between: ["Landing", "Stair"], width: 900, at: "end" } }
    }
  }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  const scene = buildScene(plan);
  assert.deepEqual(run(along(scene, 1149, 1191)), [1650, 4250]);
  assert.deepEqual(along(scene, 1109, 1151), []);
});

test("beside the floor inside an L both flights have one, but for a way on over the side of the first steps", () => {
  const first = (scene) => run(along(scene, 909, 951));
  const direct = sceneOf(L);
  assert.deepEqual(first(direct), [1650, 4450]);
  assert.ok(walk(direct, { x: 500, y: 1000, z: 0 }, [0, 1500]).z > 400);
  // The opening is onto the floor inside: the first step is taken from its side.
  const sideways = sceneOf({ ...L, ground: { "opening:Foot": { between: ["Hall", "Stair"], side: "bottom", width: 900, at: "end" } } });
  assert.deepEqual(first(sideways), [2250, 4450]);
  assert.ok(walk(sideways, { x: 2000, y: 1000, z: 0 }, [0, 830], [-1500, 0]).z > 0);
});

test("a door elsewhere in line with the foot of an L is no way onto it", () => {
  const door = { "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900, at: "start" }, "opening:Foot": { between: ["Hall", "Stair"], side: "bottom", width: 900, at: "end" } };
  assert.deepEqual(run(along(sceneOf({ ...L, ground: door }), 909, 951)), [2250, 4450]);
});
