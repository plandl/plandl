// node --test modules/renderer-3d/test/over-stair.test.mjs (after npm run build) — an upper room over a stair's first steps, in 3D and as drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

const plan = resolveSource(JSON.stringify({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [1100, 5000], lines_y: [1600, 5600, 7600] },
    "gridline:OverFoot": { y: 2380 },
    "storey:Ground": {
      height: 2800,
      "room:Hall": { type: "circulation", x: [0, 2], y: [0, 1] },
      "stair:Stair": { x: [0, 1], y: [1, 2], up: "top" },
      "room:Living": { type: "living", x: [1, 2], y: [1, 3] },
      "room:Back": { x: [0, 1], y: [2, 3] },
      "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900 }
    },
    "storey:Upper": {
      height: 2700,
      "room:Study": { x: [0, 1], y: [0, "OverFoot"] },
      "room:Head": { type: "circulation", x: [0, 1], y: [2, 3] },
      "opening:Study-Stair": { between: ["Study", "Stair"], width: 900 },
      "opening:Head-Stair": { between: ["Head", "Stair"], width: 900 }
    }
  }
})).plan;
const inside = ({ footprint }, x, y) => {
  let within = false;
  footprint.forEach((p, k) => {
    const q = footprint[(k + 1) % footprint.length];
    if ((p.y > y) !== (q.y > y) && x < p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y)) within = !within;
  });
  return within;
};

test("the floor over the first steps is a slab, with 2m under it, and the stairwell beyond it is open", () => {
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  const scene = buildScene(plan);
  const slabs = (y) => scene.solids.filter((solid) => solid.kind === "slab" && solid.top === 2800 && inside(solid, 550, y));
  assert.equal(slabs(2200).length, 1);
  assert.equal(slabs(2200)[0].bottom, 2550);
  assert.deepEqual(slabs(3500), []);
  const steps = scene.solids.filter((solid) => solid.kind === "stair" && [1700, 2000, 2300].some((y) => inside(solid, 550, y)));
  assert.ok(steps.length >= 3 && steps.every(({ top }) => 2550 - top >= 2000), steps.map(({ top }) => top).join());
});

test("a railing stands across the opening onto the stairwell", () => {
  const railing = buildScene(plan).solids.filter(({ kind, footprint }) => kind === "railing" && footprint.every(({ y }) => Math.abs(y - 2380) < 60));
  assert.ok(railing.length > 0);
  assert.ok(railing.every(({ bottom, top }) => bottom >= 2800 && top <= 3801));
});

test("upstairs the drawing's steps stop at the room", () => {
  const treads = (storey) => {
    const lines = [...renderSvg(plan, { storey }).matchAll(/<line [^>]*>/g)].map(([line]) => Object.fromEntries([...line.matchAll(/(\w+)="([^"]*)"/g)].map(([, key, value]) => [key, Number(value)])));
    return lines.filter(({ x1, x2, y1, y2 }) => y1 === y2 && Math.abs(Math.abs(x2 - x1) - 1000) < 60).length;
  };
  const [ground, upper] = [treads("Ground"), treads("Upper")];
  assert.ok(ground - upper >= 2 && ground - upper <= 4, `${ground} ${upper}`);
});
