// How the drawings show what modules/core/test/partitions.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeWithoutPartitions, partitionSlats, resolveSource } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** One room, 4.9 x 3.9m inside, its inner faces at x 50 to 4950 and y 50 to 3950, with a door at the left of its bottom wall. */
const house = (room = {}, door = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [5000], lines_y: [4000] },
    "room:Room": { x: [0, 1], y: [0, 1], ...room },
    "door:Entrance": { between: ["outside", "Room"], side: "bottom", width: 1000, at: "start", ...door }
  }
});
const text = (value) => JSON.stringify(value, null, 2);
const resolve = (value) => resolveSource(text(value)).plan;
const placed = (partition, room = {}) => {
  const plan = resolve(house({ ...room, partition }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan.partitions[0];
};
const OUT = { wall: "top", offset: 2000, depth: 1500 };

test("the plan draws a solid partition filled, a low one in outline, glass as a line and slats one by one", () => {
  const drawn = (more) => /<g data-partition="(\w+)">(.*?)<\/g>/.exec(renderSvg(resolve(house({ partition: { ...OUT, ...more } }))));
  assert.deepEqual([drawn({})[1], drawn({ type: "glass" })[1], drawn({ type: "slats" })[1]], ["SOLID", "GLASS", "SLATS"]);
  assert.match(drawn({})[2], /fill="#4a5568"/);
  assert.match(drawn({ height: 1100 })[2], /fill="white" stroke="#4a5568"/);
  assert.match(drawn({ type: "glass" })[2], /^<line .*stroke="#3182ce"/);
  assert.equal(drawn({ type: "slats" })[2].match(/<polygon/g).length, partitionSlats(placed({ ...OUT, type: "slats" })).length);
});

test("in 3D it reaches the ceiling or its height, is walked round, and glass is see-through", () => {
  const scene = (more) => buildScene(resolve(house({ partition: { ...OUT, ...more } })));
  const solid = (more) => scene(more).solids.find(({ id }) => id.startsWith("partition@"));
  const wall = scene({}).solids.filter(({ kind }) => kind === "wall").reduce((top, { top: each }) => Math.max(top, each), 0);
  assert.deepEqual([solid({}).bottom, solid({}).top], [0, wall]);
  assert.equal(solid({ height: 1100 }).top, 1100);
  assert.equal(solid({ type: "glass" }).material, "glass");
  assert.equal(solid({ type: "slats" }).parts.length, partitionSlats(placed({ ...OUT, type: "slats" })).length);
  for (const more of [{}, { type: "glass" }, { type: "slats" }, { height: 1100 }]) assert.ok(new WalkWorld(scene(more)).blocked(2100, 3200, 0), JSON.stringify(more));
  assert.ok(!new WalkWorld(scene({})).blocked(2100, 1500, 0));
});

test("a shower has no glass of its own along a partition", () => {
  const glass = (partition) => {
    const plan = resolve(house({ shower: { wall: "top", offset: 0, width: 1000, depth: 1000 }, ...(partition ? { partition } : {}) }));
    const solid = buildScene(plan).solids.find(({ kind, parts }) => kind === "furniture" && parts?.some(({ material }) => material === "glass"));
    return solid.parts.filter(({ material }) => material === "glass").length;
  };
  const beside = { wall: "top", offset: 1000, depth: 1000, type: "glass" };
  assert.equal(glass(), 2);
  assert.equal(glass(beside), 1);
  assert.equal(glass({ ...beside, depth: 500 }), 2);
  assert.equal(glass({ ...beside, type: "slats" }), 2);
  const along = placed(beside);
  assert.deepEqual(edgeWithoutPartitions({ x: 1050, y: 3950 }, { x: 1050, y: 2950 }, [along]), []);
  assert.deepEqual(edgeWithoutPartitions({ x: 50, y: 2950 }, { x: 1050, y: 2950 }, [along]).length, 1);
});
