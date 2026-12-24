// node --test modules/renderer-3d/test/free-floor.test.mjs (after npm run build) — rooms and voids on the floor a stair leaves free, in 3D and as drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

const plan = (ground, upper, stair = {}, grid = { lines_x: [950, 2800, 6000], lines_y: [1600, 3700, 4700] }) => {
  const resolved = resolveSource(JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid,
      "storey:Ground": {
        height: 2800,
        "room:Hall": { type: "circulation", x: [0, 3], y: [0, 1], merge: ["Nook"] },
        "room:Nook": { x: [1, 2], y: [1, 2] },
        "room:Living": { type: "living", x: [2, 3], y: [1, 3] },
        "stair:Stair": { x: [0, 2], y: [1, 3], up: "top", shape: "l", turn: "right", width: 900, ...stair },
        "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
        "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 850, at: "start" },
        ...ground
      },
      "storey:Upper": {
        height: 2700,
        "room:Landing": { type: "circulation", x: [2, 3], y: [0, 3] },
        "room:Bed": { x: [0, 2], y: [0, 1] },
        "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 850, at: "end" },
        ...upper
      }
    }
  })).plan;
  assert.deepEqual(resolved.diagnostics.filter(({ severity }) => severity === "error"), []);
  return resolved;
};
const CLOSET = { "room:Closet": { type: "storage", x: [1, 2], y: [1, 2] } };
const WELL = { "void:Well": { x: [1, 2], y: [1, 2] } };
const inside = ({ footprint }, x, y) => {
  let within = false;
  footprint.forEach((p, k) => {
    const q = footprint[(k + 1) % footprint.length];
    if ((p.y > y) !== (q.y > y) && x < p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y)) within = !within;
  });
  return within;
};
const at = (resolved, x, y) => buildScene(resolved).solids.filter((solid) => inside(solid, x, y));
const floors = (resolved) => at(resolved, 1900, 2600).filter(({ kind, top }) => kind === "slab" && top === 2800).length;

test("the floor inside an L is one slab upstairs, the stair's or the closet's, and none under a void", () => {
  assert.equal(floors(plan({}, {})), 1);
  assert.equal(floors(plan({}, CLOSET)), 1);
  assert.equal(floors(plan({}, WELL)), 0);
});

test("downstairs the walls between it and the flights stand up to the ceiling", () => {
  const walls = at(plan({}, CLOSET), 1900, 3720).filter(({ kind, storey }) => kind === "wall" && storey === 0);
  assert.deepEqual(walls.map(({ bottom, top }) => [bottom, top]), [[0, 2550]]);
});

test("beside a void a railing follows the steps, once where an opening bares them too", () => {
  const railings = (resolved) => buildScene(resolved).solids.filter(({ kind }) => kind === "railing");
  const along = railings(plan({}, WELL));
  assert.ok(along.length >= 12 && Math.max(...along.map(({ top }) => top)) > 3500);
  const both = railings(plan({ "opening:Nook-Stair": { between: ["Nook", "Stair"], side: "right", width: 1500 } }, WELL));
  const middle = both.filter((solid) => [2400, 2500, 2600, 2700, 2800].some((y) => inside(solid, 930, y)));
  for (const y of [2410, 2610, 2810]) assert.ok(middle.filter((solid) => inside(solid, 930, y)).length <= 1);
  assert.deepEqual(railings(plan({}, CLOSET)), []);
});

test("the walking line starts in the doorway at a short flight's foot, in front of the hall's floor", () => {
  const resolved = plan({ "opening:Hall-Stair": undefined, "room:Nook": { x: [0, 1], y: [1, 2] }, "opening:Nook-Stair": { between: ["Nook", "Stair"], side: "bottom", width: 900 } },
    { "room:Landing": { type: "circulation", x: [0, 3], y: [0, 1] }, "room:Bed": undefined }, { shape: "u", width: undefined, first: 1500 }, { lines_x: [1000, 2000, 6000], lines_y: [1600, 2560, 5300] });
  const svg = renderSvg(resolved, { storey: "Ground" });
  const symbol = /<g class="plandl-stair">.*?<\/g>/s.exec(svg)[0];
  const [line] = [...symbol.matchAll(/<polyline points="([^"]*)"/g)].map(([, points]) => points.trim().split(/\s+/).length);
  assert.ok(line >= 4, `${line} points`);
});
