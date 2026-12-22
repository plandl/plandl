import assert from "node:assert/strict";
import test from "node:test";
import { applyPatch, attachedParts, FIXED_FURNITURE, FURNITURE_TYPES, inferPlan, orientPlan, planSchema, resolveSource } from "../dist/internal.js";

// "rotate": furniture turned about its middle, by any whole number of degrees, clockwise as drawn.

const room = (furniture, size = [5000, 4000], extra = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [size[0]], lines_y: [size[1]] },
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], ...furniture },
    "door:Entry": { width: 900, wall: "Living.right", offset: 100 },
    ...extra
  }
});
const armchair = (properties) => ({ armchair: { wall: "left", offset: 1500, padding: 300, width: 850, ...properties } });
const resolved = (plan) => resolveSource(typeof plan === "string" ? plan : JSON.stringify(plan)).plan;
const said = (plan, code) => resolved(plan).diagnostics.filter((entry) => entry.code === code).map((entry) => entry.message);
const errors = (plan) => resolved(plan).diagnostics.filter((entry) => entry.severity === "error");
const piece = (plan, type = "ARMCHAIR") => {
  const result = resolved(plan);
  assert.deepEqual(result.diagnostics.filter((entry) => entry.severity === "error"), []);
  return result.furniture.find((item) => item.type === type);
};
const middle = (points) => ({ x: (points[0].x + points[2].x) / 2, y: (points[0].y + points[2].y) / 2 });
const near = (a, b, by = 0.01) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) <= by, `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);

test("a piece turns about its middle, clockwise as drawn", () => {
  const square = piece(room(armchair({})));
  assert.equal(square.rotate, undefined);
  for (const rotate of [15, 45, 90, 180, 270, 359]) {
    const turned = piece(room(armchair({ rotate })));
    assert.equal(turned.rotate, rotate);
    near(middle(turned.footprint), middle(square.footprint));
    assert.deepEqual([turned.offset, turned.padding, turned.width, turned.depth, turned.side], [1500, 300, 850, 850, "LEFT"]);
    // From its wall on the left it looks right; turned clockwise it looks down and to the right.
    const [origin, , , front] = turned.footprint;
    const angle = (rotate * Math.PI) / 180;
    near({ x: (front.x - origin.x) / 850, y: (front.y - origin.y) / 850 }, { x: Math.cos(angle), y: -Math.sin(angle) }, 1e-6);
  }
});

test("a quarter turn is exact, and 0 is no turn", () => {
  const square = piece(room(armchair({})));
  const quarter = piece(room(armchair({ rotate: 90 })));
  assert.deepEqual(quarter.footprint, [square.footprint[1], square.footprint[2], square.footprint[3], square.footprint[0]]);
  assert.deepEqual(piece(room(armchair({ rotate: 0 }))), square);
});

test("its clear floor turns with it", () => {
  const item = piece(room(armchair({ rotate: 45 })));
  const [front] = item.clearance;
  const out = { x: Math.SQRT1_2, y: -Math.SQRT1_2 };
  const at = middle(item.footprint);
  near(middle(front.area), { x: at.x + out.x * (425 + 300), y: at.y + out.y * (425 + 300) }, 0.5);
});

test("corners that swing into the wall behind are an error with the padding that clears them", () => {
  for (const [rotate, padding] of [[15, 100], [30, 160], [45, 180]]) {
    assert.deepEqual(errors(room(armchair({ padding: 0 }))), []);
    const [message] = said(room(armchair({ rotate, padding: 0 })), "FURNITURE_OUTSIDE_ROOM");
    assert.match(message, new RegExp(`"rotate":${rotate} .*Write "padding":${padding}\\.$`));
    assert.deepEqual(errors(room(armchair({ rotate, padding }))), []);
  }
  assert.deepEqual(errors(room(armchair({ rotate: 90, padding: 0 }))), []);
});

test("in a corner of the room the fix is an offset and a padding, on every wall", () => {
  const corners = {
    left: [["offset", 0, 180, 180], [3050, 2870, 180]],
    right: [["offset", 0, 180, 180], [3050, 2870, 180]],
    top: [["offset", 0, 180, 180], [4050, 3870, 180]],
    bottom: [["offset", 0, 180, 180], [4050, 3870, 180]]
  };
  for (const [wall, [[, start, startFix, padding], [end, endFix]]] of Object.entries(corners)) {
    for (const [offset, fixed] of [[start, startFix], [end, endFix]]) {
      const [message] = said(room(armchair({ wall, offset, padding: 0, rotate: 45 })), "FURNITURE_OUTSIDE_ROOM");
      assert.match(message, new RegExp(`Write "offset":${fixed},"padding":${padding}\\.$`));
      assert.deepEqual(errors(room(armchair({ wall, offset: fixed, padding, rotate: 45 }))), []);
    }
  }
});

test("past the end of its wall, the largest offset leaves room for the corners", () => {
  const [message] = said(room(armchair({ offset: 3500, rotate: 45 })), "FURNITURE_OUTSIDE_WALL");
  assert.match(message, /make "offset" at most 2870 mm, its corners swinging out with "rotate":45/);
  assert.deepEqual(errors(room(armchair({ offset: 2870, rotate: 45 }))), []);
});

test("a turned bed takes its nightstands, and a turned sofa its corner", () => {
  const bed = { bed: { wall: "top", offset: 1500, padding: 0, width: 1400, nightstands: "both", rotate: 20 } };
  const [message] = said(room(bed), "FURNITURE_OUTSIDE_ROOM");
  const padding = Number(/"padding":(\d+)/.exec(message)[1]);
  assert.deepEqual(errors(room({ bed: { ...bed.bed, padding } })), []);
  // The bed's own corners clear the wall sooner than those of its nightstands.
  assert.ok(padding > said(room({ bed: { ...bed.bed, nightstands: undefined } }), "FURNITURE_OUTSIDE_ROOM").map((text) => Number(/"padding":(\d+)/.exec(text)[1]))[0]);
  const sofa = (corner) => said(room({ sofa: { wall: "left", offset: 200, padding: 600, width: 2400, corner, rotate: 15 } }), "FURNITURE_OUTSIDE_ROOM");
  assert.deepEqual(sofa(undefined), []);
  assert.match(sofa("start")[0], /Write "offset":\d+\.$/);
});

test("\"rotate\" is whole degrees from 0 to 359, and the message gives the number meant", () => {
  for (const [rotate, meant] of [[-30, 330], [360, 0], [405, 45], [22.4, 22]]) {
    const [message] = errors(room(armchair({ rotate }))).map((entry) => entry.message);
    assert.match(message, new RegExp(`whole degrees from 0 to 359.*write "rotate":${meant}\\.$`), String(rotate));
  }
  const [string] = said(room(armchair({ rotate: "45" })), "LENGTH_AS_STRING");
  assert.match(string, /number of degrees, without a unit: write "rotate":45\.$/);
});

test("only loose furniture turns: the rest says why, and the schema says the same", () => {
  const schema = JSON.stringify(planSchema());
  assert.ok(schema.includes('"rotate"'));
  for (const type of FURNITURE_TYPES.filter((name) => !["POOL", "TREE", "BUSH", "FLOWERS"].includes(name))) {
    const kind = type === "MIRROR" ? "mirror:1" : type.toLowerCase();
    const extra = type === "FIREPLACE" ? {} : { width: 800 };
    const refused = said(room({ [kind]: { wall: "left", offset: 1500, padding: 600, ...extra, rotate: 45 } }), "INVALID_PARAMETER").filter((text) => text.includes("takes no"));
    assert.equal(refused.length, type in FIXED_FURNITURE ? 1 : 0, `${kind}: ${refused}`);
    if (refused.length > 0) assert.match(refused[0], /takes no "rotate"\. Remove "rotate"/);
  }
});

test("a turned piece that meets another is reported, one that clears it is not", () => {
  const beside = (rotate) => room({
    ...armchair({ offset: 1000, padding: 400, rotate }),
    cabinet: { wall: "left", offset: 1900, padding: 400, width: 800, depth: 850 }
  });
  assert.deepEqual(said(beside(0), "FURNITURE_OVERLAP"), []);
  const [message] = said(beside(45), "FURNITURE_OVERLAP");
  assert.match(message, /"offset":\d+|"padding":\d+/);
  const offset = Number(/"offset":(\d+)/.exec(message)[1]);
  const moved = beside(45);
  const name = message.indexOf("cabinet") < message.indexOf("armchair") ? "cabinet" : "armchair";
  moved["plan:House"]["room:Living"][name].offset = offset;
  assert.deepEqual(said(moved, "FURNITURE_OVERLAP"), []);
});

test("a door that opens into a turned piece's corner is reported", () => {
  const by = (rotate) => said(room(armchair({ wall: "right", offset: 1050, padding: 200, rotate }), [5000, 4000], { "door:Entry": { width: 900, wall: "Living.right", offset: 100, hinge: "left" } }), "FURNITURE_IN_DOOR_SWING").length;
  assert.equal(by(0), 0);
  assert.equal(by(45), 1);
});

test("facing a wall, a turned armchair is told how to move clear of it", () => {
  const [message] = said(room(armchair({ offset: 300, rotate: 45 })), "CLEARANCE_INTO_WALL");
  const offset = Number(/Move it: "offset":(\d+)/.exec(message)[1]);
  assert.deepEqual(said(room(armchair({ offset, rotate: 45 })), "CLEARANCE_INTO_WALL"), []);
});

/** The turns of plandl orient, as plan coordinates about the room's outside. */
const transform = (rotate, mirror, [w, h]) => ({ x, y }) => {
  let [px, py, pw, ph] = [mirror ? w - x : x, y, w, h];
  for (let turn = 0; turn < rotate; turn += 90) [px, py, pw, ph] = [py, pw - px, ph, pw];
  return { x: px, y: py };
};

test("turned or mirrored, a plan carries its turned furniture with it", () => {
  const size = [6000, 5000];
  const plan = room({
    ...armchair({ wall: "top", offset: 700, padding: 250, rotate: 30 }),
    sofa: { wall: "left", offset: 700, padding: 700, width: 2400, corner: "start", rotate: 15 },
    desk: { wall: "right", offset: 2800, padding: 500, width: 1200, rotate: 135 },
    table: { wall: "bottom", offset: 3500, padding: 900, width: 1100, depth: 700, type: "coffee", rotate: 200 }
  }, size);
  const before = resolved(plan).furniture;
  for (const rotate of [0, 90, 180, 270]) {
    for (const mirror of [false, true]) {
      const after = resolved(orientPlan(JSON.stringify(plan), rotate / 90, mirror));
      assert.deepEqual(after.diagnostics.filter((entry) => entry.severity === "error"), []);
      const to = transform(rotate, mirror, size);
      for (const item of before) {
        const turned = after.furniture.find((other) => other.type === item.type);
        assert.equal(turned.rotate, mirror ? 360 - item.rotate : item.rotate);
        for (const shape of ["footprint", "outline"]) {
          for (const point of item[shape] ?? []) {
            const expected = to(point);
            assert.ok(turned[shape].some((corner) => Math.hypot(corner.x - expected.x, corner.y - expected.y) < 0.01), `${item.type} ${rotate} ${mirror}: ${JSON.stringify(expected)} in ${JSON.stringify(turned[shape])}`);
          }
        }
        // Its front still looks the same way: from its middle to its first clear floor.
        const front = item.clearance.find((entry) => entry.where === "FRONT");
        if (front) near(middle(turned.clearance.find((entry) => entry.where === "FRONT").area), to(middle(front.area)));
      }
    }
  }
});

test("a merge patch turns a piece and turns it back, and infer leaves the turn alone", () => {
  const plan = JSON.stringify(room(armchair({})));
  const patch = (rotate) => JSON.stringify({ "plan:House": { "room:Living": { armchair: { rotate } } } });
  const text = applyPatch(plan, patch(45)).source;
  assert.equal(resolved(text).furniture[0].rotate, 45);
  assert.equal(resolved(applyPatch(text, patch(null)).source).furniture[0].rotate, undefined);
  assert.match(inferPlan(text).source, /"rotate":\s?45/);
});

test("garden furniture turns too, about the point it stands at", () => {
  const garden = (rotate) => ({
    version: "1.0",
    "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], bench: { at: [5000, 5000], width: 1600, depth: 600, rotate } }
  });
  const bench = resolved(garden(45)).furniture[0];
  near(middle(bench.footprint), { x: 5000, y: 5000 });
  assert.equal(bench.rotate, 45);
  const [message] = errors({ version: "1.0", "plot:Lot": { points: garden(0)["plot:Lot"].points, tree: { at: [5000, 5000], width: 3000, rotate: 45 } } }).map((entry) => entry.message);
  assert.match(message, /A tree is round.*takes no "rotate"\. Remove "rotate"\.$/);
});

test("a bed's foot bench and its clear floor turn with it", () => {
  const plan = (rotate, properties = {}) => room({ type: "bedroom", bed: { wall: "top", offset: 2000, padding: 1000, width: 1600, nightstands: "both", foot_bench: true, rotate, ...properties } }, [6000, 6000]);
  const [square, turned] = [piece(plan(0), "BED"), piece(plan(20), "BED")];
  const about = middle(square.footprint);
  const angle = (20 * Math.PI) / 180;
  const turn = ({ x, y }) => ({ x: about.x + (x - about.x) * Math.cos(angle) + (y - about.y) * Math.sin(angle), y: about.y - (x - about.x) * Math.sin(angle) + (y - about.y) * Math.cos(angle) });
  assert.deepEqual(turned.footBench, square.footBench);
  assert.equal(attachedParts(turned).length, 3);
  for (const [at, part] of attachedParts(square).entries()) for (const [corner, point] of part.entries()) near(attachedParts(turned)[at][corner], turn(point));
  const foot = (item) => item.clearance.find((entry) => entry.where === "FRONT");
  for (const [corner, point] of foot(square).area.entries()) near(foot(turned).area[corner], turn(point));
  // The bench swings into the far wall where the bed alone would not.
  assert.match(errors(plan(20, { padding: 3400, nightstands: undefined }))[0].message, /does not fit once turned.*Write "padding":\d+\.$/);
  const [into] = said(plan(20, { padding: 2850, nightstands: undefined }), "CLEARANCE_INTO_WALL");
  assert.match(into, /^The bench at the foot of the bed .*Move it: "padding":\d+.*, or leave out "foot_bench":true\.$/);
});

test("a cot turned to lie along the bed is a bedside cot, one at an angle to it is not", () => {
  const plan = (cot, bed = {}) => room({ type: "bedroom", bed: { wall: "top", offset: 2000, padding: 0, width: 1600, ...bed }, cot: { wall: "top", ...cot } }, [8000, 6000]);
  const clear = (made) => piece(made, "COT").clearance.length;
  assert.equal(clear(plan({ offset: 3600, width: 700, depth: 1250 })), 0);
  for (const rotate of [90, 270]) {
    const lying = plan({ offset: 3325, padding: 275, width: 1250, rotate });
    assert.equal(clear(lying), 0);
    assert.deepEqual(said(lying, "CLEARANCE_BLOCKED"), []);
  }
  const angled = plan({ offset: 3900, padding: 300, width: 700, depth: 1250, rotate: 20 });
  assert.ok(clear(angled) > 0);
  assert.ok(said(angled, "CLEARANCE_BLOCKED").length > 0);
  // The two turned alike, side by side: the cot's middle 1150 along the bed's width from the bed's, and 375 up it.
  const angle = (20 * Math.PI) / 180;
  const [x, y] = [1150 * Math.cos(angle) + 375 * Math.sin(angle), 1150 * Math.sin(angle) - 375 * Math.cos(angle)];
  assert.equal(clear(plan({ offset: Math.round(2800 + x - 350), padding: Math.round(1600 + y - 625), width: 700, depth: 1250, rotate: 20 }, { padding: 600, rotate: 20 })), 0);
});

test("a turned cot near a window is told how far to move along its wall", () => {
  const plan = (offset) => room({ type: "bedroom", cot: { wall: "right", offset, padding: 400, width: 1250, rotate: 30 }, "window:Sun": { wall: "right", offset: 2500, width: 1200 } }, [5000, 6000]);
  const [message] = said(plan(2500), "COT_AT_WINDOW");
  const offsets = [...message.matchAll(/"offset":(\d+)/g)].map((match) => Number(match[1]));
  assert.ok(offsets.length > 0, message);
  for (const offset of offsets) assert.deepEqual(said(plan(offset), "COT_AT_WINDOW"), []);
});
