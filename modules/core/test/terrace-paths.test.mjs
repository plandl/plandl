// node --test modules/core/test/terrace-paths.test.mjs (after npm run build) — a plot's path to a terrace of a building,
// "to":"House.Deck": the foot of its steps, or a free edge where the building stands level with the lawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, linesToJson, lowerPlan, planIdSync, resolveSource } from "@plandl/core/internal";

/** An 8 x 5m house, its front door in its bottom wall, and a deck 4m wide and 3m deep in the middle of its back. */
const house = (deck = {}, more = {}) => ({
  grid: { lines_x: [2000, 6000, 8000], lines_y: [5000, 8000] },
  "room:Hall": { type: "circulation", x: [0, 1], y: [0, 1] },
  "room:Living": { type: "living", x: [1, 3], y: [0, 1] },
  "terrace:Deck": { x: [1, 2], y: [1, 2], ...deck },
  "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 },
  "door:Hall-Living": { between: ["Hall", "Living"], width: 900 },
  "door:Living-Deck": { between: ["Living", "Deck"], width: 1600, type: "sliding" },
  ...more
});
/** A plot 24m square, a road along its bottom, the house in it and a path to its front door. */
const lot = (plan, plot = {}, building = {}, plans = {}) => ({
  version: "1.0",
  "plot:Lot": {
    points: [[0, 0], [24000, 0], [24000, 24000], [0, 24000]],
    "fence:1": { edge: 1, beyond: "road" },
    "gate:Front": { edge: 1 },
    "gate:Side": { edge: 2, offset: 18000 },
    "building:House": { plan: "House", at: [7000, 6000], ...building },
    "path:Walk": { from: "Front", to: "House" },
    ...plot
  },
  ...(plan ? { "plan:House": plan } : {}),
  ...plans
});
const back = (to = "House.Deck", from = "Side") => ({ "path:Back": { from, to } });
const resolve = (json, find) => resolveSource(JSON.stringify(json), find).plan;
const path = (resolved, name = "Back") => resolved.paths?.find((candidate) => candidate.name === name);
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => [code, message]);
const problems = (resolved) => resolved.diagnostics.filter(({ code }) => /PATH|BUILDING|GATE/.test(code)).map(({ code, message }) => [code, message]);
/** Where the path Back ends, with nothing wrong on the plot. */
const end = (json, find) => {
  const resolved = resolve(json, find);
  assert.deepEqual(errors(resolved), []);
  assert.deepEqual(problems(resolved), []);
  const { x, y } = path(resolved).points.at(-1);
  return [x, y];
};
const refusal = (json, find) => {
  const found = errors(resolve(json, find));
  assert.equal(found.length, 1, JSON.stringify(found));
  return found[0];
};
const steps = (...walls) => Object.fromEntries(walls.map((wall, index) => [`steps:${index + 1}`, { wall }]));

test("a path to a terrace ends at the foot of its steps, in their middle, square to them", () => {
  const resolved = resolve(lot(house(steps("top")), back()));
  assert.deepEqual(errors(resolved), []);
  const { points, from, to } = path(resolved);
  // The deck runs from 9000 to 13700 on the plot, to 14700; two treads reach 600 past it.
  assert.deepEqual(points.at(-1), { x: 11350, y: 15300 });
  assert.equal(points.at(-2).x, 11350);
  assert.deepEqual([from, to], ["Side", "House.Deck"]);
  // Steps on a part of the side are met in the middle of that part.
  assert.deepEqual(end(lot(house({ steps: { wall: "top", offset: 0, width: 1500 } }), back())), [9750, 15300]);
});

test('"to":"House" is the front door, as it is without paths to the terraces', () => {
  for (const deck of [{}, steps("top"), steps("top", "right")]) {
    const alone = path(resolve(lot(house(deck))), "Walk");
    assert.deepEqual(path(resolve(lot(house(deck), back())), "Walk").points, alone.points);
    assert.equal(alone.points.at(-1).y, 6000);
  }
});

test("of several flights the path takes the one with the cheapest route, whatever order they are written in", () => {
  const both = (gate, ...walls) => end(lot(house(steps(...walls)), { "gate:Side": gate, ...back() }));
  const [left, right] = [{ edge: 4, offset: 10000 }, { edge: 2, offset: 12600 }];
  for (const walls of [["left", "right"], ["right", "left"]]) {
    assert.equal(both(left, ...walls)[0], 8400);
    assert.equal(both(right, ...walls)[0], 14300);
  }
  // From straight behind, both cost the same: the leftmost.
  const behind = { edge: 3, offset: 24000 - 11350 - 600 };
  for (const walls of [["left", "right"], ["right", "left"]]) assert.equal(both(behind, ...walls)[0], 8400);
});

test('"House.Deck.left" is the steps on one side, as the building stands on the plot', () => {
  const deck = house(steps("top", "left"));
  assert.deepEqual(end(lot(deck, back("House.Deck.left"))), [8400, 13200]);
  assert.deepEqual(end(lot(deck, back("House.Deck.top"))), [11350, 15300]);
  // Turned a quarter clockwise, the plan's left is the plot's top.
  assert.deepEqual(end(lot(deck, back("House.Deck.top"), { rotate: 90 }))[1], end(lot(house(steps("left")), back(), { rotate: 90 }))[1]);
  const [code, message] = refusal(lot(deck, back("House.Deck.right")));
  assert.equal(code, "PATH_NO_ROUTE");
  assert.match(message, /Deck has no steps on its right side, as it stands on the plot, but on its left and top\. Name one of those sides, or leave the side out\./);
});

test("steps beside the house, inside its rectangle, are paved up to, and the garden loses that ground once", () => {
  const resolved = resolve(lot(house(steps("right")), back()));
  assert.deepEqual(errors(resolved), []);
  const { points, polygons } = path(resolved);
  assert.deepEqual(points.at(-1), { x: 14300, y: 13200 });
  assert.equal(points.at(-2).y, 13200);
  assert.ok(polygons.some((ring) => Math.min(...ring.map(({ x }) => x)) === 14300));
  // From a gate straight across, all of it is taken from the garden, the part in the rectangle's corner too.
  const gate = { "gate:Side": { edge: 2, offset: 12600 } };
  const [without, straight] = [gate, { ...gate, ...back() }].map((plot) => resolve(lot(house(steps("right")), plot)));
  assert.deepEqual(path(straight).points, [{ x: 24000, y: 13200 }, { x: 14300, y: 13200 }]);
  assert.equal(path(straight).length, 9700);
  assert.equal(Math.round(without.plot.gardenArea - straight.plot.gardenArea), (24000 - 14300) * 1200);
});

test("a building turned or mirrored has its terraces where they stand", () => {
  // The house is 8.7 x 8.7m, so every turn keeps its rectangle, from (7000, 6000) to (15700, 14700).
  const at = (building) => end(lot(house(steps("top")), back(), building));
  assert.deepEqual(at({ rotate: 90 }), [16300, 10350]);
  assert.deepEqual(at({ rotate: 180 }), [11350, 5400]);
  assert.deepEqual(at({ rotate: 270 }), [6400, 10350]);
  const aside = (building) => end(lot(house({ x: [2, 3], ...steps("top") }), back(), building));
  assert.deepEqual(aside({}), [14350, 15300]);
  assert.deepEqual(aside({ mirror: true }), [8350, 15300]);
  assert.deepEqual(aside({ mirror: true, rotate: 90 }), [16300, 13350]);
});

test("a building's plan from the store, by its hash, has its terraces too", () => {
  const source = formatPlan({ version: "1.0", "plan:House": house(steps("top")) });
  const hash = planIdSync(source);
  const find = (wanted) => (wanted === hash ? { source, origin: "house.plandl.json" } : wanted === undefined ? undefined : { missing: "here" });
  const json = lot(undefined, back(), { plan: undefined, hash, width: 8700, depth: 8700 });
  assert.deepEqual(end(json, find), [11350, 15300]);
  // One that is not found has its own error, and the path no second one.
  assert.deepEqual(errors(resolve(json, () => ({ missing: "here" }))).map(([code]) => code), ["PLAN_NOT_FOUND"]);
});

test("without steps, a terrace level with the lawn is reached at the middle of a free edge", () => {
  assert.deepEqual(end(lot(house(), back())), [11350, 14700]);
  assert.deepEqual(end(lot(house(), back("House.Deck.right"))), [13700, 13200]);
  // Past a railing, and between the posts of its roof.
  assert.deepEqual(end(lot(house({ "railing:1": { wall: "left" }, "railing:2": { wall: "right" }, "railing:3": { wall: "top", offset: 0, width: 2700 } }), back())), [12700, 14700]);
  const covered = resolve(lot(house({}, { roof: { over: "Deck", type: "flat" } }), back()));
  assert.deepEqual(errors(covered), []);
  const { x } = path(covered).points.at(-1);
  const posts = covered.plans[0].plan.terraces[0].roof.posts.map((post) => post.map((point) => point.x + covered.plans[0].offset.x));
  assert.ok(posts.length > 0 && posts.every((xs) => Math.max(...xs) <= x - 450 || Math.min(...xs) >= x + 450), `${x} between ${JSON.stringify(posts)}`);
});

test("a pool against a part of the free edge leaves the rest of it to the path", () => {
  const pool = { "pool:Pool": { width: 2000, depth: 2000, deck: 500, at: [6400, 14700], entrance: "top" }, "path:Swim": { from: "Side", to: "Pool" } };
  const [x, y] = end(lot(house(), { ...pool, ...back("House.Deck.top") }));
  assert.deepEqual([x, y], [(9400 + 13700) / 2, 14700]);
  const [code, message] = refusal(lot(house(), { ...pool, "pool:Pool": { width: 6000, depth: 2000, deck: 500, at: [7000, 14700], entrance: "top" }, ...back("House.Deck.top") }));
  assert.equal(code, "PATH_NO_ROUTE");
  assert.match(message, /leaves no 900 mm of the free edge of House\.Deck\.top open/);
});

test("a terrace without steps that no path reaches says why, with numbers, and what to change", () => {
  const raised = { "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000, steps: 2 } };
  const [code, message] = refusal(lot(house({}, raised), back()));
  assert.equal(code, "PATH_NO_ROUTE");
  assert.match(message, /Deck has no steps and stands 250 mm above the lawn, as all of a building with outside steps does\. Give it steps in the building's plan, "terrace:Deck":\{"steps":\{"wall":"top"\}\}\./);
  assert.match(refusal(lot(house({ railing: {} }), back()))[1], /with its railing nothing of its open edge is left free\. Give it steps in the building's plan, "terrace:Deck":\{"steps":\{"wall":"top"\}\}, or leave a gap at least 900 mm wide\./);
  const gap = { "railing:1": { wall: "left" }, "railing:2": { wall: "right" }, "railing:3": { wall: "top", offset: 0, width: 4000 } };
  assert.match(refusal(lot(house(gap), back()))[1], /the widest gap left along its open edge is 700 mm, and a path needs 900 mm/);
  // What the message says to write does it, in the plan's own directions, however the building is turned.
  for (const building of [{}, { rotate: 90 }, { rotate: 180, mirror: true }, { rotate: 270 }, { mirror: true }, { rotate: 90, mirror: true }]) {
    for (const deck of [{}, { x: [2, 3] }]) {
      const said = /"steps":\{"wall":"(\w+)"\}/.exec(refusal(lot(house(deck, raised), back(), building))[1])[1];
      // In the middle of the back only the top has open ground straight before it.
      if (!deck.x) assert.equal(said, "top", JSON.stringify(building));
      end(lot(house({ ...deck, ...steps(said) }, raised), back(), building));
    }
  }
});

test("a terrace on an upper storey, in a closed courtyard or between the house and another terrace is no end of a path", () => {
  const storeys = {
    grid: { lines_x: [4000, 8000], lines_y: [5000, 7000] },
    "storey:Ground": { level: 0, height: 3000, "room:Hall": { type: "circulation", x: [0, 2], y: [0, 1] }, "terrace:Deck": { x: [0, 1], y: [1, 2] }, "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 }, "stair:Stair": undefined },
    "storey:Upper": { level: 1, height: 3000, "room:Bed": { type: "bedroom", x: [0, 2], y: [0, 1] }, "terrace:Balcony": { x: [0, 1], y: [1, 2] } }
  };
  const upstairs = errors(resolve(lot(storeys, back("House.Balcony")))).find(([, message]) => /Balcony is on/.test(message));
  assert.equal(upstairs?.[0], "PATH_NO_ROUTE");
  assert.match(upstairs[1], /Balcony is on the storey Upper of House, 3000 mm above the ground, and a path stays on the ground\. A path reaches House\.Deck and House, its front door\./);

  const court = {
    grid: { lines_x: [3000, 6000, 9000], lines_y: [3000, 6000, 9000] },
    "room:Hall": { type: "circulation", x: [0, 3], y: [0, 1] },
    "room:West": { type: "living", x: [0, 1], y: [1, 2] },
    "room:East": { type: "office", x: [2, 3], y: [1, 2] },
    "room:North": { type: "bedroom", x: [0, 3], y: [2, 3] },
    "terrace:Court": { x: [1, 2], y: [1, 2] },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 },
    "door:Hall-West": { between: ["Hall", "West"], width: 900 },
    "door:Hall-East": { between: ["Hall", "East"], width: 900 },
    "door:West-North": { between: ["West", "North"], width: 900 },
    "door:Hall-Court": { between: ["Hall", "Court"], width: 900 }
  };
  const [code, message] = refusal(lot(court, back("House.Court")));
  assert.equal(code, "PATH_NO_ROUTE");
  assert.match(message, /the house closes Court in on every side, so nobody walks onto it from the plot\. Or lead the path to House, its front door\./);

  // A strip between the house and a deck in front of it, all along.
  const inner = house({ x: [1, 2], y: [1, 2] }, {
    grid: { lines_x: [2000, 6000, 8000], lines_y: [5000, 6500, 8000] },
    "room:Store": { type: "storage", x: [0, 1], y: [1, 2] }, "room:Bath": { type: "wc", x: [2, 3], y: [1, 2] },
    "door:Hall-Store": { between: ["Hall", "Store"], width: 800 }, "door:Living-Bath": { between: ["Living", "Bath"], width: 800 },
    "terrace:Outer": { x: [0, 3], y: [2, 3] }
  });
  assert.match(refusal(lot(inner, back()))[1], /Deck has no steps, and every side of it meets the house or another terrace\. A path reaches House\.Outer and House, its front door\./);
});

test("steps that go down into a corner of the building are reached round it, where there is room before them", () => {
  // A house in a U, open to the top, its terrace at the bottom of it with steps to the side.
  const u = (deck, gap = 3000) => ({
    grid: { lines_x: [3000, 6000, 6000 + gap, 9000 + gap], lines_y: [4000, 7000, 10000] },
    "room:Hall": { type: "circulation", x: [0, 4], y: [0, 1] },
    "room:West": { type: "living", x: [0, 1], y: [1, 3] },
    "room:East": { type: "bedroom", x: [3, 4], y: [1, 3] },
    "terrace:Deck": { x: [1, 2], y: [1, 2], ...deck },
    "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 1000 },
    "door:Hall-West": { between: ["Hall", "West"], width: 900 },
    "door:Hall-East": { between: ["Hall", "East"], width: 900 }
  });
  // In at the top of the U, down beside the terrace and across to its steps.
  const open = resolve(lot(u(steps("right")), back()));
  assert.deepEqual(errors(open), []);
  const { points } = path(open);
  const [last, turn] = [points.at(-1), points.at(-2)];
  assert.equal(last.y, turn.y);
  assert.ok(turn.x > last.x && turn.x < last.x + 3000, `${turn.x}`);
  const [code, message] = refusal(lot(u(steps("right"), 1500), back()));
  assert.equal(code, "PATH_NO_ROUTE");
  assert.match(message, /the steps of Deck on its right side go down into a corner of the building: another part of it stands less than 900 mm before their foot\. Put steps on a side with open ground before it, "terrace:Deck":\{"steps":\{"wall":"top"\}\}\./);
  assert.equal(end(lot(u(steps("top")), back()))[1], 14300);
});

test("merged terraces are one: each name reaches the steps of its own, or any where it has none", () => {
  const merged = (parts) => house({ x: [0, 2], merge: ["Corner"], ...parts.Deck }, { "terrace:Corner": { x: [2, 3], y: [1, 2], ...parts.Corner } });
  const split = merged({ Deck: {}, Corner: steps("right") });
  assert.deepEqual(end(lot(split, back("House.Deck"))), [16300, 13200]);
  assert.deepEqual(end(lot(split, back("House.Corner"))), [16300, 13200]);
  // With nothing to go down, a free edge of the part named.
  assert.equal(end(lot(merged({}), back("House.Corner.top")))[0], (13350 + 15700) / 2);
  assert.equal(end(lot(merged({}), back("House.Deck.top")))[0], 11350);
});

test("a porch before the front door is a terrace as any other", () => {
  const porch = {
    ...house(),
    grid: { lines_x: [2000, 6000, 8000], lines_y: [1500, 6500, 9500] },
    "room:Hall": { type: "circulation", x: [0, 1], y: [1, 2] },
    "room:Living": { type: "living", x: [1, 3], y: [1, 2] },
    "terrace:Deck": { x: [1, 2], y: [2, 3], steps: { wall: "top" } },
    "terrace:Porch": { x: [0, 1], y: [0, 1], steps: { wall: "bottom" } },
    "door:outside-Hall": undefined,
    "door:Hall-Porch": { between: ["Hall", "Porch"], width: 1000 }
  };
  const plot = { "path:Walk": undefined, "path:Up": { from: "Front", to: "House.Porch" }, ...back() };
  // The front door is on the porch, so a path to the porch leads to it.
  assert.equal(end(lot(porch, plot))[1], 6000 + 9500 + 700 + 600);
  assert.deepEqual(path(resolve(lot(porch, plot)), "Up").points.at(-1).y, 5400);
  // From the front door round to the deck.
  const round = path(resolve(lot(porch, { "path:Round": { from: "House", to: "House.Deck" } })), "Round");
  assert.deepEqual([round.points[0].y, round.points.at(-1).y], [5400, 16800]);
  const [code, message] = refusal(lot(porch, { "path:Round": { from: "House", to: "House.Porch" } }));
  assert.equal(code, "UNKNOWN_PATH_END");
  assert.match(message, /starts and ends at the same place/);
});

test("paths join two buildings' terraces, and a pool and a terrace; a gate stands where the path to a terrace comes out", () => {
  const cabin = { ...house(steps("top")) };
  const two = resolve(lot(house(steps("top")), { "building:House": { plan: "House", at: [2000, 2000] }, "building:Cabin": { plan: "Cabin", at: [13000, 12000], rotate: 180 }, "path:Way": { from: "Front", to: "Cabin" }, ...back("Cabin.Deck", "House.Deck") }, {}, { "plan:Cabin": cabin }));
  assert.deepEqual(errors(two), []);
  const { points } = path(two);
  assert.deepEqual([points[0], points.at(-1)], [{ x: 6350, y: 11300 }, { x: 17350, y: 11400 }]);

  const pool = resolve(lot(house(steps("top")), { "pool:Pool": { width: 6000, depth: 3000, at: [3000, 18500] }, "path:Swim": { from: "Pool", to: "House.Deck" } }));
  assert.deepEqual(problems(pool), []);
  assert.deepEqual(path(pool, "Swim").points.at(-1), { x: 11350, y: 15300 });

  const gate = resolve(lot(house(steps("top")), { "gate:Side": undefined, "gate:Rear": { edge: 3 }, ...back("House.Deck", "Rear") }));
  assert.deepEqual(path(gate).points, [{ x: 11350, y: 24000 }, { x: 11350, y: 15300 }]);
});

test("a name that is no terrace is an error that lists the ones a path reaches", () => {
  const plan = house(steps("top"));
  const said = (to, plot = {}) => {
    const [code, message] = refusal(lot(plan, { ...plot, ...back(to) }));
    assert.equal(code, "UNKNOWN_PATH_END", to);
    return message;
  };
  assert.match(said("House.Dek"), /House has no terrace Dek\. Did you mean Deck\? A path reaches House\.Deck and House, its front door\./);
  assert.match(said("House.Living"), /Living is a room of House, not a terrace\. A path reaches House\.Deck/);
  assert.match(said("House.left"), /not at a side: write House, or one of its terraces, House\.Deck\./);
  assert.match(said("Hose.Deck"), /Did you mean House\?/);
  assert.match(said("Side.Deck"), /Side is a gate and has no terraces/);
  assert.match(said("Pool.Pool", { "pool:Pool": { width: 3000, depth: 2000, at: [2000, 18500] } }), /Pool is a pool and has no terraces to name\. Write Pool alone\./);
  assert.match(said("Shed.Deck", { "building:Shed": { width: 3000, depth: 3000, at: [1000, 1000] } }), /Shed has no plan yet, so it has no terrace Deck\. Give it a "plan"/);
});

test("a building takes its plan's own options, and a terrace of another is said to be one", () => {
  const plan = (first) => ({ ...house(), "group:Outside": { default: first }, "terrace:Deck": undefined, "door:Living-Deck": undefined, "terrace:Deck:Outside:Large": { x: [1, 2], y: [1, 2], steps: { wall: "top" } }, "terrace:Patio:Outside:Small": { x: [2, 3], y: [1, 2] } });
  assert.deepEqual(end(lot(plan("Large"), back())), [11350, 15300]);
  const [code, message] = refusal(lot(plan("Small"), back()));
  assert.equal(code, "UNKNOWN_PATH_END");
  assert.match(message, /House has the terrace Deck only with option Large picked, and a building takes its plan with the plan's own defaults\. A path reaches House\.Patio/);
});

test("names: a terrace called Left is no side, and one with _ or a dash is read whole", () => {
  for (const name of ["Left", "Top_Left", "Back_Deck", "Deck-2", "Terrace"]) {
    const plan = { ...house(), "terrace:Deck": undefined, "door:Living-Deck": undefined, [`terrace:${name}`]: { x: [1, 2], y: [1, 2], ...steps("top", "left") } };
    assert.deepEqual(end(lot(plan, back(`House.${name}`))), [11350, 15300], name);
    assert.deepEqual(end(lot(plan, back(`House.${name}.left`))), [8400, 13200], name);
  }
  assert.match(refusal(lot(house(), back("House.Deck.Left")))[1], /write "House\.Deck\.left"/);
  // Read as lines and back, the JSON is the same.
  const json = lot(house(steps("top")), back("House.Deck.top"));
  assert.equal(linesToJson(lowerPlan(json).text)["plot:Lot"]["path:Back"].to, "House.Deck.top");
});

test("paths to the terraces alone leave the front door without one, and what is past the house is reached through it", () => {
  const alone = resolve(lot(house(steps("top")), { "path:Walk": { from: "Side", to: "House.Deck" }, "gate:Front": undefined }));
  assert.deepEqual(problems(alone).filter(([code]) => code === "BUILDING_NO_PATH"), [["BUILDING_NO_PATH", 'The paths to "building:House" lead to its terrace House.Deck, and none to its front door. Add "path:…":{"from":"Side","to":"House"}.']]);
  const through = resolve(lot(house(steps("top")), { "gate:Side": undefined, "pool:Pool": { width: 6000, depth: 3000, at: [3000, 18500] }, "path:Swim": { from: "House.Deck", to: "Pool" } }));
  assert.deepEqual(problems(through), []);
});
