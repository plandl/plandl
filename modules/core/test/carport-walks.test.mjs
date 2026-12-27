// node --test modules/core/test/carport-walks.test.mjs (after npm run build) — a walk leaves a carport by whichever open
// side is nearest; the drive still ends where the car drives in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";

const house = {
  grid: { lines_x: [2000, 8000], lines_y: [3000, 8000] },
  "room:Hall": { type: "circulation", x: [0, 1], y: [1, 2] },
  "room:Living": { type: "living", x: [1, 2], y: [1, 2] },
  "terrace:Deck": { x: [0, 2], y: [0, 1], steps: { wall: "left" } },
  "door:outside-Hall": { between: ["outside", "Hall"], side: "top", width: 1000 },
  "door:Hall-Living": { between: ["Hall", "Living"], width: 900 },
  "door:Living-Deck": { between: ["Living", "Deck"], width: 1600, type: "sliding" }
};
/** A plot 30m square, the road along its top; the carport stands left of the house, higher up than its deck, and is driven into from the top. */
const lot = (more = {}, carport = {}) => ({
  version: "1.0",
  "plot:Lot": {
    points: [[0, 0], [30000, 0], [30000, 30000], [0, 30000]],
    "fence:1": { edge: 3, beyond: "road" },
    "gate:Drive": { edge: 3, width: 3500 },
    "gate:Front": { edge: 3 },
    "building:House": { plan: "House", at: [14000, 8000] },
    "carport:Cars": { width: 3500, depth: 6000, at: [8000, 14000], entrance: "top", ...carport },
    "path:Driveway": { from: "Drive", to: "Cars", width: 3000 },
    "path:Walk": { from: "Front", to: "House" },
    ...more
  },
  "plan:House": house
});
const resolve = (json) => resolveSource(JSON.stringify(json)).plan;
const path = (resolved, name) => resolved.paths?.find((candidate) => candidate.name === name);
const problems = (resolved) => resolved.diagnostics.filter(({ code, severity }) => severity === "error" || /PATH|DRIVE|GATE/.test(code)).map(({ code, message }) => [code, message]);
const routed = (json, name = "Back") => {
  const resolved = resolve(json);
  assert.deepEqual(problems(resolved), []);
  return path(resolved, name);
};

test("a walk leaves a carport by the open side nearest where it leads, in the middle of it", () => {
  const { points, width } = routed(lot({ "path:Back": { from: "Cars", to: "House.Deck" } }));
  assert.deepEqual(points[0], { x: 9750, y: 14000 });
  assert.equal(points[1].x, 9750);
  assert.equal(width, 1200);
  // Either way round, and as wide as it is written.
  assert.deepEqual(routed(lot({ "path:Back": { from: "House.Deck", to: "Cars", width: 1000 } })).points.at(-1), { x: 9750, y: 14000 });
});

test("the drive ends where the car drives in, and so does any path wide enough for one", () => {
  const plain = routed(lot(), "Driveway");
  assert.equal(plain.points.at(-1).y, 20000);
  assert.deepEqual(routed(lot({ "path:Back": { from: "Cars", to: "House.Deck" } }), "Driveway").points, plain.points);
  assert.deepEqual(routed(lot({ "path:Back": { from: "Cars", to: "House.Deck", width: 3000 } })).points[0], { x: 9750, y: 20000 });
  // Without a width a path from a gate is the drive.
  assert.equal(routed(lot({ "path:Driveway": { from: "Drive", to: "Cars" } }), "Driveway").width, 3000);
});

test("a walk keeps off a wide carport's posts, and off a side something stands before", () => {
  // Over 6m a side has a post in its middle: the walk goes through beside it.
  const carport = { width: 7000, at: [5000, 14000] };
  const resolved = resolve(lot({ "path:Back": { from: "Cars", to: "House.Deck" } }, carport));
  assert.deepEqual(problems(resolved), []);
  const [start] = path(resolved, "Back").points;
  const { plan, offset } = resolved.plans.find(({ name }) => name === "Cars");
  for (const post of plan.terraces[0].roof.posts) {
    const xs = post.map(({ x }) => x + offset.x);
    const ys = post.map(({ y }) => y + offset.y);
    const inside = start.x + 450 > Math.min(...xs) && start.x - 450 < Math.max(...xs) && Math.abs(start.y - Math.min(...ys)) < 300;
    assert.ok(!inside, `a post stands at ${JSON.stringify(start)}`);
  }
  // A pool right below the carport closes its bottom side: the walk takes another.
  const pool = routed(lot({ "path:Back": { from: "Cars", to: "House.Deck" }, "pool:Pool": { width: 3500, depth: 2000, deck: 600, at: [7400, 10600] }, "path:Swim": { from: "House.Deck", to: "Pool" } }));
  assert.notEqual(pool.points[0].y, 14000);
});

test("a walk from a carport is no drive, and check asks for one from a gate", () => {
  const json = lot({ "path:Back": { from: "Cars", to: "House.Deck" }, "gate:Drive": { edge: 3, width: 3500, offset: 18000 } });
  delete json["plot:Lot"]["path:Driveway"];
  const found = resolve(json).diagnostics.filter(({ code }) => code === "PLOT_NO_DRIVEWAY");
  assert.equal(found.length, 1);
  assert.match(found[0].message, /No drive leads from a gate to .*Cars.*is a walk\. Add "path:…":\{"from":"Drive","to":"Cars","width":3000\}/);
});

test("naming a carport's side is refused, without sending the reader to a terrace it has not", () => {
  const [[code, message]] = problems(resolve(lot({ "path:Back": { from: "Cars.bottom", to: "House.Deck" } })));
  assert.equal(code, "UNKNOWN_PATH_END");
  assert.match(message, /not at a side: write Cars\. A walk leaves a carport by whichever open side is nearest\.$/);
  assert.doesNotMatch(message, /Cars\.Cars/);
});
