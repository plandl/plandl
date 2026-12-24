// node --test modules/core/test/*.test.mjs (after npm run build) — "partition": a wall inside a room that does not divide it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeWithoutPartitions, inferPlan, orientPlan, partitionSlats, PLANDL_CORE, PLANDL_GUIDE, resolveSource, specSection } from "@plandl/core/internal";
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
const found = (value) => resolve(value).diagnostics.map(({ code, message }) => [code, message]);
const codes = (value) => found(value).map(([code]) => code);
const box = (footprint) => [Math.min(...footprint.map(({ x }) => x)), Math.min(...footprint.map(({ y }) => y)), Math.max(...footprint.map(({ x }) => x)), Math.max(...footprint.map(({ y }) => y))];
const placed = (partition, room = {}) => {
  const plan = resolve(house({ ...room, partition }));
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return plan.partitions[0];
};
const OUT = { wall: "top", offset: 2000, depth: 1500 };
const WINDOW = { wall: "right", offset: 1000, width: 1500 };

test("a partition stands out from its wall by \"depth\", as thick as an inner wall, glass 10mm and slats 40mm", () => {
  assert.deepEqual(box(placed(OUT).footprint), [2050, 2450, 2150, 3950]);
  assert.deepEqual(box(placed({ ...OUT, type: "glass" }).footprint), [2050, 2450, 2060, 3950]);
  assert.deepEqual(box(placed({ ...OUT, type: "slats" }).footprint), [2050, 2450, 2090, 3950]);
  assert.deepEqual(box(placed({ ...OUT, width: 150 }).footprint), [2050, 2450, 2200, 3950]);
  const thin = house({ partition: OUT });
  thin["plan:House"].default = { inner_thickness: 80 };
  assert.equal(resolve(thin).partitions[0].width, 80);
});

test("one along its wall is \"width\" long, held off the wall by \"padding\"", () => {
  assert.deepEqual(box(placed({ wall: "top", offset: 900, padding: 1500, width: 2400 }).footprint), [950, 2350, 3350, 2450]);
  const [[code, message]] = found(house({ partition: { wall: "top", offset: 900, width: 2400 } }));
  assert.notEqual(code, undefined);
  assert.match(message, /"depth"/);
  assert.match(message, /"padding"/);
});

test("the room stays one room with the area it had, and needs no grid line for the partition", () => {
  const [bare, divided] = [resolve(house()), resolve(house({ partition: OUT }))];
  assert.equal(divided.rooms.length, 1);
  assert.equal(divided.rooms[0].area, bare.rooms[0].area);
  assert.deepEqual(divided.walls, bare.walls);
  assert.deepEqual(codes(house({ partition: OUT })), []);
});

test("a partition belongs in a room, on a straight wall it fits, and takes no parameter of furniture's", () => {
  const terrace = house();
  terrace["plan:House"]["terrace:Patio"] = { x: [0, 1], y: [1, 2], partition: OUT };
  terrace["plan:House"].grid.lines_y = [4000, 7000];
  const refused = (value, pattern) => {
    const errors = resolve(value).diagnostics.filter(({ severity }) => severity === "error");
    assert.ok(errors.length > 0, String(pattern));
    assert.ok(errors.some(({ message }) => pattern.test(message)), errors.map(({ message }) => message).join("\n"));
  };
  refused(terrace, /partition/);
  refused(house({ partition: { ...OUT, wall: "diagonal" } }), /diagonal/);
  refused(house({ partition: { ...OUT, offset: 4850 } }), /at most 4800 mm/);
  refused(house({ partition: { ...OUT, depth: 4200 } }), /3900 mm/);
  refused(house({ partition: { ...OUT, rotate: 45 } }), /rotate is not allowed here/);
  refused(house({ partition: { ...OUT, clearance: 100 } }), /clearance is not allowed here/);
  refused(house({ partition: { ...OUT, type: "glazed" } }), /one of glass, slats/);
  refused(house({ partition: { wall: "top", offset: 2000 } }), /"depth"/);
  refused(house({ half_wall: OUT }), /partition/);
});

test("it leaves a way 600mm wide between the parts of its room", () => {
  const long = (depth) => house({ partition: { ...OUT, depth } });
  assert.deepEqual(codes(long(3300)), []);
  const [[code, message], ...rest] = found(long(3500));
  assert.equal(code, "PARTITION_DIVIDES_ROOM");
  assert.match(message, /leaves only 400 mm past its end in Room/);
  assert.match(message, /"depth" at most 3300 mm/);
  assert.deepEqual(rest, []);
  assert.match(found(long(3900))[0][1], /runs right across Room/);
  // The advice holds: one as long as the message says passes. Free of both walls, there is a way at either end.
  assert.deepEqual(codes(house({ partition: { ...OUT, padding: 600, depth: 3300 } })), []);
  // Two partitions from facing walls leave a way between them, or none.
  const two = (depth) => house({ "partition:1": OUT, "partition:2": { wall: "bottom", offset: 2000, depth } });
  assert.deepEqual(codes(two(1800)), []);
  assert.deepEqual(codes(two(2000)), ["PARTITION_DIVIDES_ROOM"]);
});

test("furniture may touch a partition, not overlap it, and the warning's numbers clear it", () => {
  const sofa = (more) => house({ partition: { ...OUT, depth: 1000 }, sofa: { wall: "top", offset: 1900, width: 2000, ...more } });
  const [[code, message]] = found(sofa({}));
  assert.equal(code, "FURNITURE_OVERLAP");
  assert.match(message, /"offset":2100/);
  assert.match(message, /"padding":1000/);
  assert.deepEqual(codes(sofa({ offset: 2100 })), []);
  // Back to back with a partition along the wall.
  assert.deepEqual(codes(house({ partition: { wall: "top", offset: 1500, padding: 1200, width: 2400 }, sofa: { wall: "top", offset: 1700, padding: 1300, width: 2000 } })), []);
});

test("none stands in the floor a piece, a door or a window needs, whatever it is made of", () => {
  for (const type of [undefined, "glass", "slats"]) {
    const partition = (more) => ({ wall: "top", ...(type ? { type } : {}), ...more });
    const sofa = found(house({ sofa: { wall: "top", offset: 1500, width: 2000 }, partition: partition({ offset: 1500, padding: 1300, width: 2000 }) }));
    assert.deepEqual(sofa.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
    assert.match(sofa[0][1], /400 mm from the front of the sofa in Room.*partition or make it shorter\.$/);
    assert.deepEqual(codes(house({ partition: partition({ wall: "bottom", offset: 100, padding: 500, width: 900 }) })), ["CLEARANCE_BLOCKED"]);
    assert.deepEqual(codes(house({ window: WINDOW, partition: partition({ wall: "right", offset: 1000, padding: 300, width: 1500 }) })), ["CLEARANCE_BLOCKED"]);
  }
  // With no landing asked for, the leaf still needs its swing.
  const swing = found(house({ partition: { wall: "bottom", offset: 900, padding: 200, depth: 400 } }, { clearance: 0 }));
  assert.deepEqual(swing.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(swing[0][1], /swings open/);
  // Nor is a way 600mm wide past it enough where the leaf swings into it; a narrower one is said of the landing, once.
  const lane = found(house({ partition: { wall: "bottom", offset: 900, depth: 500 } }));
  assert.deepEqual(lane.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(lane[0][1], /swings open/);
  const narrow = found(house({ partition: { wall: "bottom", offset: 700, depth: 500 } }));
  assert.deepEqual(narrow.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(narrow[0][1], /stands in front of the door/);
});

test("a partition in a hall leaves room past a bathroom's door that opens into it", () => {
  const hall = (padding) => {
    const bare = found(plan());
    return found(plan({ wall: "top", offset: 1700, padding, width: 1500 })).filter(([, message]) => !bare.some(([, other]) => other === message));
  };
  const plan = (partition) => ({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [5000], lines_y: [3000, 5000] },
      "room:Bath": { x: [0, 1], y: [0, 1], type: "bathroom" },
      "room:Hall": { x: [0, 1], y: [1, 2], type: "circulation", ...(partition ? { partition } : {}) },
      "door:Bath": { between: ["Bath", "Hall"], width: 800, at: "center" },
      "door:Entrance": { between: ["Hall", "outside"], side: "left", width: 1000 }
    }
  });
  assert.deepEqual(hall(100), []);
  const [[code, message], ...rest] = hall(500);
  assert.deepEqual([code, rest], ["DOOR_INTO_CORRIDOR", []]);
  assert.match(message, /to walk past when it stands open/);
});

test("what stands behind a partition is not in the clearance before it", () => {
  const room = { sofa: { wall: "top", offset: 1500, width: 2000, clearance: 1500 }, desk: { wall: "top", offset: 1700, padding: 1700, width: 1200, clearance: 0 } };
  const partition = { wall: "top", offset: 1500, padding: 1500, width: 2000 };
  assert.match(found(house(room))[0][1], /^The desk .*sofa/);
  const behind = found(house({ ...room, partition }));
  assert.deepEqual(behind.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(behind[0][1], /^The partition /);
});

test("a low partition may stand before a window, but not a tall one", () => {
  const before = (window, height) => codes(house({ window: { ...WINDOW, ...window }, partition: { wall: "right", offset: 1000, padding: 300, width: 1500, height } }));
  assert.deepEqual(before({}, 1100), []);
  assert.deepEqual(before({}, 1300), ["CLEARANCE_BLOCKED"]);
  assert.deepEqual(before({ tall: true }, 1100), ["CLEARANCE_BLOCKED"]);
});

test("a sliding leaf, a curtain and a wardrobe's end meet a partition as they meet a wall", () => {
  assert.deepEqual(codes(house({ partition: { wall: "bottom", offset: 1800, depth: 700 } }, { type: "sliding", slide: "end" })), ["SLIDING_DOOR_BLOCKED"]);
  assert.deepEqual(codes(house({ window: { ...WINDOW, curtains: true }, partition: { wall: "right", offset: 2600, depth: 700 } })), ["CURTAINS_BLOCKED"]);
  const gap = (offset) => codes(house({ wardrobe: { wall: "top", offset: 0, width: 1500 }, partition: { wall: "top", offset, depth: 700 } }));
  assert.deepEqual(gap(1500), []);
  assert.deepEqual(gap(1600), ["WARDROBE_WALL_GAP"]);
});

test("a solid or glass partition makes the corner a corner shower stands in; slats or a low one do not", () => {
  const corner = (more) => codes(house({ shower: { wall: "top", offset: 1100, width: 900, quadrant: "end" }, partition: { ...OUT, depth: 1000, ...more } }));
  assert.deepEqual(corner({}), []);
  assert.deepEqual(corner({ type: "glass" }), []);
  assert.deepEqual(corner({ type: "glass", height: 2000 }), []);
  assert.equal(corner({ type: "slats" }).length, 1);
  assert.equal(corner({ height: 1100 }).length, 1);
});

test("infer writes the thickness, and turning or mirroring a plan turns its partitions", () => {
  const source = text(house({ "partition:1": OUT, "partition:2": { wall: "top", offset: 3200, padding: 1500, width: 1500, type: "glass" } }));
  const inferred = JSON.parse(inferPlan(source).source)["plan:House"]["room:Room"];
  assert.deepEqual([inferred["partition:1"].inferred, inferred["partition:2"].inferred], [{ width: 100 }, { depth: 10 }]);
  const mirrored = JSON.parse(orientPlan(source, 0, true))["plan:House"]["room:Room"];
  assert.deepEqual([mirrored["partition:1"].offset, mirrored["partition:2"].offset], [4900 - 2000 - 100, 4900 - 3200 - 1500]);
  const turned = JSON.parse(orientPlan(source, 1))["plan:House"]["room:Room"]["partition:1"];
  assert.deepEqual([turned.wall, turned.offset, turned.depth], ["right", 4900 - 2000 - 100, 1500]);
});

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

test("the main specification and the core say how a partition is written", () => {
  assert.match(PLANDL_CORE, /^"partition:<n>":\{"wall":side,"offset":length,"padding"\?:length,"width"\|"depth":length,"type"\?:"glass\|slats","height"\?:length\}/m);
  assert.match(specSection("walls").text, /^PARTITIONS$/m);
  assert.match(PLANDL_GUIDE, /leaves a way 600mm wide or more/);
});
