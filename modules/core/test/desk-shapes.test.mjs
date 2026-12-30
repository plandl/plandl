// node --test modules/core/test/*.test.mjs (after npm run build) — DESK CORNER=START|END with RETURN, an L; CORNER alone, a desk across a
// room's corner; SHAPE=CURVED, the edge one sits at hollowed toward the chair.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deskGeometry, signedArea } from "@plandl/core/geometry";
import { bodyParts, DESK_SHAPES, deskChair, formatPlan, inferPlan, orientPlan, planSchema, PLANDL_GUIDE, PLANDL_SPEC, resolveSource } from "@plandl/core/internal";

const L = { wall: "top", offset: 0, width: 1600, corner: "start", return: 1400 };
const CORNER = { wall: "top", offset: 0, width: 1200, corner: "start" };
const CURVED = { wall: "top", offset: 500, width: 1400, shape: "curved" };
// A study 4 x 3.5m inside, its inner faces at 50 and 4050mm, 50 and 3550mm; its door opens outward.
const study = (pieces, plan = {}) => JSON.stringify({ version: "1.0", "plan:Home": {
  grid: { lines_x: [4100], lines_y: [3600] },
  "door:outside-Study": { between: ["outside", "Study"], side: "bottom", at: "end", width: 900, opening: "outward" },
  "room:Study": { x: [0, 1], y: [0, 1], ...pieces },
  ...plan
} });
const resolve = (source) => resolveSource(source).plan;
const found = (source) => resolve(source).diagnostics.map(({ severity, code, message }) => `${severity} ${code} ${message}`);
const codes = (source) => resolve(source).diagnostics.map(({ code }) => code);
const deskOf = (source) => resolve(source).furniture.find((item) => item.type === "DESK");
const rounded = (points) => points.map(({ x, y }) => [Math.round(x), Math.round(y)]);
const same = (points) => rounded(points).map(String).sort();
/** Whether the ring turns one way all round. */
const convex = (ring) => new Set(ring.map((p, i) => {
  const q = ring[(i + 1) % ring.length], r = ring[(i + 2) % ring.length];
  return Math.sign(Math.round((q.a - p.a) * (r.d - q.d) - (q.d - p.d) * (r.a - q.a)));
}).filter(Boolean)).size === 1;
const areaOf = (points) => Math.abs(signedArea(points.map(({ a, d, x = a, y = d }) => ({ x, y }))));

test("an L is its top on the wall and a second one 500mm deep, RETURN long from the wall", () => {
  const source = study({ desk: L });
  assert.deepEqual(found(source), []);
  const desk = deskOf(source);
  assert.deepEqual([desk.width, desk.depth, desk.desktop], [1600, 600, { at: "START", reach: 1400 }]);
  assert.deepEqual(same(desk.outline), same([{ x: 50, y: 3550 }, { x: 1650, y: 3550 }, { x: 1650, y: 2950 }, { x: 550, y: 2950 }, { x: 550, y: 2150 }, { x: 50, y: 2150 }]));
  // The chair is at the long top, in the middle of what the second one leaves of it, and the clearance before that.
  assert.deepEqual(same(deskChair(desk)), same([{ x: 875, y: 2950 }, { x: 1325, y: 2950 }, { x: 1325, y: 2600 }, { x: 875, y: 2600 }]));
  const [front] = desk.clearance;
  assert.deepEqual([desk.clearance.length, front.where, front.depth], [1, "FRONT", 900]);
  assert.deepEqual(same(front.area), same([{ x: 550, y: 2950 }, { x: 1650, y: 2950 }, { x: 1650, y: 2050 }, { x: 550, y: 2050 }]));
});

test("CORNER=END is the mirror image, for each sort", () => {
  for (const desk of [L, CORNER, { ...L, shape: "curved" }, { ...CORNER, shape: "curved" }, { ...CORNER, depth: 900 }]) {
    const start = deskOf(study({ desk }));
    const end = deskOf(study({ desk: { ...desk, offset: 4000 - desk.width, corner: "end" } }));
    const over = ({ x, y }) => ({ x: 4100 - x, y });
    assert.deepEqual(same(end.outline), same(start.outline.map(over)), JSON.stringify(desk));
    assert.deepEqual(same(end.clearance[0].area), same(start.clearance[0].area.map(over)));
    assert.deepEqual(same(deskChair(end)), same(deskChair(start).map(over)));
  }
});

test("a corner desk is cut across the inner corner, and its chair faces the corner", () => {
  const source = study({ desk: CORNER });
  assert.deepEqual(found(source), []);
  const desk = deskOf(source);
  assert.deepEqual([desk.width, desk.depth, desk.desktop], [1200, 1200, { at: "START" }]);
  assert.deepEqual(same(desk.outline), same([{ x: 50, y: 3550 }, { x: 1250, y: 3550 }, { x: 1250, y: 2950 }, { x: 650, y: 2350 }, { x: 50, y: 2350 }]));
  const [p, q, r] = deskChair(desk);
  assert.deepEqual(rounded([{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }]), [[950, 2650]], "at the middle of the cut");
  assert.ok(Math.abs((r.x - q.x) / 350 - Math.SQRT1_2) < 1e-6 && Math.abs((r.y - q.y) / 350 + Math.SQRT1_2) < 1e-6, "straight out from the corner");
  // DEPTH is WIDTH unless written; the cut stays at 45 degrees.
  assert.deepEqual(same(deskOf(study({ desk: { ...CORNER, depth: 1000 } })).outline), same([{ x: 50, y: 3550 }, { x: 1250, y: 3550 }, { x: 1250, y: 3050 }, { x: 1050, y: 3050 }, { x: 550, y: 2550 }, { x: 50, y: 2550 }]));
});

test("SHAPE=CURVED takes the curve out of the top, on the chair's side, and moves nothing else", () => {
  for (const [width, depth, desktop] of [[1400, 600, {}], [1000, 450, {}], [1200, 1200, { at: "START" }], [1600, 600, { at: "END", reach: 1400 }]]) {
    const plain = deskGeometry(width, depth, desktop), curved = deskGeometry(width, depth, { ...desktop, curved: true });
    const name = JSON.stringify([width, depth, desktop]);
    assert.deepEqual(curved.front, plain.front, name);
    if (desktop.reach) assert.ok(areaOf(curved.outline) > areaOf(plain.outline), "an L's inner corner is filled round");
    else assert.ok(areaOf(curved.outline) < areaOf(plain.outline), name);
    // The convex parts are the outline, cut up.
    for (const { outline, parts } of [plain, curved]) {
      assert.ok(parts.every(convex), name);
      assert.ok(Math.abs(parts.reduce((sum, part) => sum + areaOf(part), 0) - areaOf(outline)) < 1, name);
    }
  }
  // A straight front dips 80mm at its middle, where the chair stands, and keeps its corners.
  const { chair, outline } = deskGeometry(1400, 600, { curved: true });
  assert.deepEqual([Math.round(chair.at.a), Math.round(chair.at.d)], [700, 520]);
  assert.ok(outline.some(({ a, d }) => a === 0 && d === 600) && outline.some(({ a, d }) => a === 1400 && d === 600));
  assert.deepEqual(found(study({ desk: CURVED })), []);
});

test("a desk without the new keys, or SHAPE=RECTANGLE, is what it was", () => {
  const plain = deskOf(study({ desk: { wall: "top", offset: 500, width: 1400 } }));
  assert.deepEqual([plain.depth, plain.outline, "desktop" in plain], [600, undefined, false]);
  assert.deepEqual(deskOf(study({ desk: { ...CURVED, shape: "rectangle" } })).footprint, plain.footprint);
  assert.equal("desktop" in deskOf(study({ desk: { ...CURVED, shape: "rectangle" } })), false);
  assert.deepEqual(bodyParts(plain), [plain.footprint]);
});

test("a vanity desk may be curved, and takes no corner", () => {
  const vanity = { ...CURVED, width: 1000, type: "vanity" };
  assert.deepEqual(found(study({ desk: vanity })), []);
  const desk = deskOf(study({ desk: vanity }));
  assert.deepEqual([desk.deskType, desk.depth, desk.desktop], ["VANITY", 450, { curved: true }]);
  assert.match(found(study({ desk: { ...CORNER, type: "vanity" } }))[0], /^error CONFLICTING_PARAMETERS A vanity desk stands against one wall, .* Remove "corner", or remove "type":"vanity"/);
});

test("furniture may stand on the floor inside an L and not on either top, nor where a chair is", () => {
  // A bed's head end under nothing: it lies along the left wall below the second top.
  assert.deepEqual(codes(study({ desk: L, bed: { wall: "left", offset: 0, width: 900 } })), []);
  // Past the chair, and inside the rectangle round both tops.
  const overlaps = (pieces) => codes(study(pieces)).filter((code) => code === "FURNITURE_OVERLAP").length;
  assert.equal(overlaps({ desk: { ...L, width: 2400, return: 2400 }, armchair: { wall: "top", offset: 1500, padding: 1300, width: 800 } }), 0);
  assert.equal(overlaps({ desk: CORNER, plant: { wall: "top", offset: 800, padding: 800, width: 250 } }), 1, "the chair's place");
  assert.equal(overlaps({ desk: CORNER, plant: { wall: "top", offset: 300, padding: 300, width: 250 } }), 1);
  assert.equal(overlaps({ desk: L, plant: { wall: "top", offset: 100, padding: 1000, width: 250 } }), 1);
});

test("what an L's second top runs into says where it would stop short", () => {
  const [line] = found(study({ desk: L, wardrobe: { wall: "left", offset: 1500, width: 1000 } })).filter((text) => text.includes("FURNITURE_OVERLAP"));
  assert.match(line, /The wardrobe in Study overlaps the L-shaped desk by 500 x 400 mm\. .*Or stop the second top of the L-shaped desk before it: "return":1000\.$/);
  assert.deepEqual(codes(study({ desk: { ...L, return: 1000 }, wardrobe: { wall: "left", offset: 1500, width: 1000 } })), []);
});

test("the chair's floor is kept: a piece before it is warned about with the numbers that clear it", () => {
  const blocked = (desk, piece) => found(study({ desk, ...piece })).filter((line) => line.includes("CLEARANCE_BLOCKED"));
  assert.match(blocked(L, { armchair: { wall: "top", offset: 700, padding: 1200, width: 850 } })[0], /front of the L-shaped desk\. Keep 900 mm free there to pull out the chair/);
  assert.match(blocked(CURVED, { armchair: { wall: "top", offset: 800, padding: 1000, width: 850 } })[0], /front of the curved desk/);
  // A corner desk is left along either wall: a bed right beside it leaves the other way out; closed in on both, it warns.
  const bed = { bed: { wall: "top", offset: 1250, width: 900 } };
  assert.deepEqual(blocked(CORNER, bed), []);
  assert.match(blocked(CORNER, { ...bed, wardrobe: { wall: "left", offset: 1000, width: 1200 } })[0], /front of the corner desk\. .*over a width of at least 700 mm/);
});

test("DESK_NOT_IN_CORNER says how to put a corner desk there; an L may run out into the room", () => {
  const off = (desk) => found(study({ desk })).filter((line) => line.includes("DESK_NOT_IN_CORNER"));
  assert.match(off({ ...CORNER, offset: 300 })[0], /^warning DESK_NOT_IN_CORNER The corner desk in Study .*its left end stops 300 mm short of the wall beside it; use "offset":0\./);
  assert.match(off({ ...CORNER, wall: "left", offset: 1000, padding: 100, corner: "end" })[0], /stands 100 mm off its wall; remove "padding", and its upper end stops 1300 mm short .*use "offset":2300/);
  assert.match(off({ ...CORNER, rotate: 90 })[0], /with "rotate":90 .*remove "rotate"/);
  assert.match(off({ ...CORNER, offset: 300, shape: "curved" })[0], /The curved corner desk in Study/);
  assert.deepEqual(off({ ...CORNER, wall: "left", offset: 2300, corner: "end" }), []);
  assert.deepEqual(codes(study({ desk: { ...L, offset: 900 } })), []);
});

test("sizes that cannot be are errors that give the ones that can", () => {
  const first = (desk) => found(study({ desk }))[0];
  assert.match(first({ ...CORNER, width: 700 }), /^error INVALID_PARAMETER A corner desk's "width" 700 mm is too small: .*at least 800 mm/);
  assert.match(first({ ...CORNER, depth: 600 }), /^error INVALID_PARAMETER A corner desk's "depth" 600 mm is too small: .*write "return"/);
  assert.match(first({ ...L, width: 1000 }), /^error INVALID_PARAMETER .*leaves 500 mm to sit at .*Make "width" at least 1100 mm\.$/);
  assert.match(first({ ...L, return: 600 }), /^error INVALID_PARAMETER An L-shaped desk's "return" 600 mm must be more than its "depth" 600 mm/);
  assert.match(first({ wall: "top", offset: 0, width: 1400, return: 1400 }), /^error CONFLICTING_PARAMETERS .*write "corner":"start" or "corner":"end" too/);
  assert.match(first({ ...CORNER, corner: "left" }), /"corner" must be start or end/);
  assert.match(first({ ...CURVED, shape: "l" }), /An L-shaped desk is written "corner":"start" or "corner":"end" with "return"/);
  assert.match(first({ ...L, return: 3700 }), /^error FURNITURE_OUTSIDE_ROOM .*Make "return" at most 3500 mm/);
  assert.match(first({ ...L, return: 3000, padding: 600 }), /^error FURNITURE_OUTSIDE_ROOM .*Make "padding" at most 500 mm/);
});

test("windows, curtains and a door's swing: each top of an L counts, and the floor between them does not", () => {
  const window = (extra) => ({ "window:1": { wall: "left", offset: 2000, width: 1000, ...extra } });
  assert.deepEqual(codes(study({ desk: L, ...window({}) })), [], "a desk may stand under a window");
  assert.deepEqual(codes(study({ desk: L, ...window({ curtains: true }) })), ["CURTAINS_BLOCKED"], "the second top stands where they hang");
  assert.deepEqual(codes(study({ desk: { ...L, return: 700 }, "window:1": { wall: "left", offset: 700, width: 1000, curtains: true } })), []);
  // A door in the left wall that swings into the room: across the second top, and clear of a shorter one.
  const door = { door: { wall: "left", offset: 1500, width: 800 } };
  assert.ok(codes(study({ desk: L, ...door })).includes("FURNITURE_IN_DOOR_SWING"));
  assert.ok(!codes(study({ desk: { ...L, return: 900 }, ...door })).includes("FURNITURE_IN_DOOR_SWING"));
});

test("turned and mirrored plans keep each desk's shape and what check says", () => {
  const plans = [{ desk: L }, { desk: { ...L, offset: 900, shape: "curved" } }, { desk: { ...CORNER, depth: 900 } }, { desk: { ...CORNER, offset: 200, shape: "curved" } }, { desk: CURVED },
    { desk: L, wardrobe: { wall: "left", offset: 1500, width: 1000 } }];
  for (const pieces of plans) {
    const source = study(pieces), desk = deskOf(source);
    for (const [turns, mirror] of [[0, true], [1, false], [2, false], [3, false], [1, true], [2, true], [3, true]]) {
      const turned = orientPlan(source, turns, mirror), item = deskOf(turned), name = `${JSON.stringify(pieces.desk)} ${turns} ${mirror}`;
      assert.deepEqual([item.width, item.depth, item.desktop.reach, item.desktop.curved], [desk.width, desk.depth, desk.desktop.reach, desk.desktop.curved], name);
      assert.ok(Math.abs(areaOf(item.outline) - areaOf(desk.outline)) < 1, name);
      assert.deepEqual(codes(turned), codes(source), name);
    }
    assert.deepEqual(same(deskOf(orientPlan(orientPlan(source, 0, true), 0, true)).outline), same(desk.outline));
  }
});

test("under a stair, the ceiling over the tops and over the chair counts", () => {
  // The study takes the floor under a U stair's second flight, 1.4m up at the far end, and a strip beside it.
  const low = (space, desk) => codes(JSON.stringify({ version: "1.0", "plan:House": {
    grid: { lines_x: [4000, 5050, 6100, 9000], lines_y: [1200, 4800, 6000] },
    "storey:Ground": { level: 0, height: 3000,
      "room:Hall": { type: "circulation", x: [0, 4], y: [0, 1] },
      "stair:Stair": { x: [1, 3], y: [1, 2], up: "top", turn: "right", shape: "u" },
      "door:outside-Hall": { between: ["outside", "Hall"], side: "left", width: 900 },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 800, at: "start" },
      "room:Under": { x: [2, 3], y: [1, 2], ...(space === "Under" && { desk }) },
      "room:Study": { x: [3, 4], y: [1, 2], merge: ["Under"], ...(space === "Study" && { desk }) },
      "door:Hall-Study": { between: ["Hall", "Study"], width: 800 } },
    "storey:Upper": { level: 1, height: 2700,
      "room:Landing": { type: "circulation", x: [0, 4], y: [0, 1] },
      "opening:Landing-Stair": { between: ["Landing", "Stair"], width: 800, at: "end" } }
  } })).filter((code) => code === "LOW_HEADROOM").length;
  // Along the flight, the underside falls away from the hall: over 2m at the near end, 1.2m at the far one.
  assert.equal(low("Under", { ...L, wall: "left", width: 1100, return: 900 }), 0);
  assert.equal(low("Under", { ...L, wall: "left", width: 1100, offset: 2400, corner: "end", return: 900 }), 1);
  // The compound's top wall starts at the stair: 1000mm along it the desk stands clear.
  assert.deepEqual([low("Study", { ...L, return: 1200 }), low("Study", { ...L, offset: 1000, return: 1200 })], [1, 0]);
  assert.deepEqual([low("Study", CORNER), low("Study", { ...CORNER, offset: 1650, corner: "end" })], [1, 0]);
});

test("infer writes a corner desk's depth, and leaves an L's to the standard one", () => {
  const depth = (desk) => JSON.parse(inferPlan(study({ desk })).source)["plan:Home"]["room:Study"].desk.inferred;
  assert.deepEqual([depth(CORNER), depth(L), depth(CURVED)], [{ depth: 1200 }, { depth: 600 }, { depth: 600 }]);
});

test("the schema, the specification and formatting know the keys", () => {
  const schema = JSON.stringify(planSchema());
  assert.match(schema, /"wall-desk":\{[^}]*(\}[^}]*)*?"shape":[^}]*\},"corner":[^}]*\},"return":/);
  assert.deepEqual(DESK_SHAPES, ["CURVED"]);
  assert.match(PLANDL_SPEC, /"type"\?:"vanity","shape"\?:"curved","corner"\?:"start\|end","return"\?:length/);
  assert.match(PLANDL_SPEC, /A desk with "corner" and "return" is L-shaped/);
  assert.match(PLANDL_GUIDE, /"corner" cabinet, sink or desk \(not an L\)/);
  const once = formatPlan(JSON.parse(study({ desk: { ...L, shape: "curved" } })));
  assert.equal(formatPlan(JSON.parse(once)), once);
});
