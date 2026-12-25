// node --test modules/core/test/*.test.mjs (after npm run build) — a door beside a corner hangs from the corner's side:
// without HINGE it is hung so, and a HINGE written the other way is DOOR_HINGE_SIDE.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { inferPlan, openingLeaves, parseLines, resolvePlan, resolveSource } from "@plandl/core/internal";

// A bedroom over a living room, its ensuite to the right; the bedroom's door is on its BOTTOM wall, 3.9m long inside.
const plan = (door, ...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,6.2m] LINES_Y=[3m,6.6m]",
  "ROOM NAME=Living X=[0,2] Y=[0,1]", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "ROOM NAME=Ensuite X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=LEFT WIDTH=900mm AT=CENTER", "DOOR WALL=Ensuite_BOTTOM OFFSET=1m WIDTH=800mm", door, ...lines].join("\n") + "\n";
const near = { START: "OFFSET=100mm", END: "OFFSET=2900mm", MIDDLE: "OFFSET=1500mm" };
const door = (at, hinge) => `DOOR WALL=Bedroom_BOTTOM ${near[at]} WIDTH=900mm${hinge ? ` HINGE=${hinge}` : ""}`;

function resolved(source) {
  const parsed = parseLines(source);
  const result = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(result.diagnostics.filter((entry) => entry.severity === "error"), []);
  return {
    hinge: result.openings.find((opening) => opening.wall === "Bedroom_BOTTOM").hinge,
    warnings: result.diagnostics.filter((entry) => entry.code === "DOOR_HINGE_SIDE").map((entry) => entry.message)
  };
}
const other = (hinge) => (hinge === "LEFT" ? "RIGHT" : "LEFT");

test("a door beside a corner with no HINGE is hung from the corner's side, at either end of its wall", () => {
  const start = resolved(plan(door("START")));
  const end = resolved(plan(door("END")));
  // LEFT was the default everywhere; now the hinge goes to whichever end has the corner.
  assert.notEqual(start.hinge, end.hinge);
  assert.deepEqual([...start.warnings, ...end.warnings], []);
  assert.deepEqual(resolved(plan(door("START", start.hinge))), start);
  assert.deepEqual(resolved(plan(door("END", end.hinge))), end);
  // In the middle of its wall it keeps the default.
  assert.deepEqual(resolved(plan(door("MIDDLE"))), { hinge: "LEFT", warnings: [] });
});

test("DOOR_HINGE_SIDE: a HINGE written on the side away from the corner, and the HINGE that folds it back", () => {
  for (const at of ["START", "END"]) {
    const right = resolved(plan(door(at))).hinge;
    const { hinge, warnings } = resolved(plan(door(at, other(right))));
    assert.equal(hinge, other(right), at);
    assert.equal(warnings.length, 1, at);
    assert.match(warnings[0], new RegExp(`^The door between Bedroom and Living has its handle \\d+mm from the wall beside it, so when it stands open its leaf sticks out into Bedroom, with a pocket behind it that nobody can use\\. Write HINGE=${right} to hang it from the side by that wall, where it folds back flat against it\\.$`), at);
  }
});

test("a door whose leaf could not fold back by the corner keeps its hinge, with no warning", () => {
  // A wardrobe in the corner, where the leaf would stand open.
  const wardrobe = "WARDROBE WALL=Bedroom_LEFT OFFSET=0mm WIDTH=1m";
  const free = resolved(plan(door("START"))).hinge;
  assert.notEqual(free, "LEFT");
  assert.deepEqual(resolved(plan(door("START"), wardrobe)), { hinge: "LEFT", warnings: [] });
  assert.deepEqual(resolved(plan(door("START", "LEFT"), wardrobe)).warnings, []);
});

// A door between two rooms is in the plan twice, once on each room's wall, and the drawing draws both: they must be one
// leaf. A bedroom and a hall beside it, with a door by the corner they share.
const flat = (door, between) => ({
  grid: { lines_x: [4000, 7000], lines_y: [4000] },
  "room:Bed": { type: "bedroom", x: [0, 1], y: [0, 1], ...(door ? { door: { wall: "right", offset: 200, width: 800, ...door } } : {}) },
  "room:Hall": { type: "circulation", x: [1, 2], y: [0, 1], door: { wall: "bottom", offset: 1000, width: 900 } },
  ...(between ? { door: { width: 800, at: "start", ...between } } : {})
});
const resolve = (plan) => {
  const { plan: result } = resolveSource(JSON.stringify({ version: "1.0", "plan:Flat": plan }));
  assert.deepEqual(result.diagnostics.filter(({ severity }) => severity === "error"), []);
  return result;
};
/** The hinged doors of a plan, each with the openings that stand for it: one, or one on each side of its wall. */
const doorsOf = (plan) => Object.values(Object.groupBy(plan.openings.filter(({ type, slide, overhead }) => type === "DOOR" && !slide && !overhead),
  ({ storey, start, end }) => [storey, start.x, start.y, end.x, end.y].map((value) => typeof value === "number" ? Math.round(value) : value).join()));
const leavesOf = (opening) => openingLeaves(opening).map(({ jamb, closed, open }) => [jamb, closed, open].map(({ x, y }) => [Math.round(x * 100) + 0, Math.round(y * 100) + 0].join()).join(" ")).sort();
const oneLeaf = (sides, message) => { for (const side of sides) assert.deepEqual(leavesOf(side), leavesOf(sides[0]), message); };

test("a door hung from the corner's side is one leaf, seen from either of its rooms", () => {
  const cases = {
    "in a room": flat({}),
    "in a room, outward": flat({ opening: "outward" }),
    "between, into the bedroom": flat(undefined, { between: ["Hall", "Bed"] }),
    "between, into the hall": flat(undefined, { between: ["Bed", "Hall"] })
  };
  for (const [name, plan] of Object.entries(cases)) {
    const sides = doorsOf(resolve(plan)).find((door) => door.length === 2);
    oneLeaf(sides, name);
    // By the corner, whose wall the leaf folds back against.
    assert.equal(openingLeaves(sides[0])[0].jamb.y, Math.min(sides[0].start.y, sides[0].end.y), name);
    assert.deepEqual(sides.map(({ hinge }) => hinge).sort(), ["LEFT", "RIGHT"], name);
  }
});

test("the same on each storey, whose doors stand over each other", () => {
  const { grid, ...rooms } = flat({});
  const { door, ...hall } = rooms["room:Hall"];
  const house = { grid, "storey:Ground": { level: 0, ...rooms }, "storey:Upper": { level: 1, "room:Bed2": rooms["room:Bed"], "room:Hall2": hall } };
  const plan = resolve(house);
  const inner = doorsOf(plan).filter((sides) => sides.length === 2);
  assert.deepEqual(inner.map(([side]) => side.storey).sort(), ["Ground", "Upper"]);
  for (const sides of inner) {
    oneLeaf(sides, sides[0].storey);
    assert.equal(openingLeaves(sides[0])[0].jamb.y, Math.min(sides[0].start.y, sides[0].end.y), sides[0].storey);
  }
});

test("a warning marks the floor the leaf sweeps as it is hung", () => {
  const plan = resolve(flat({ opening: "outward" }));
  const [area] = plan.diagnostics.find(({ code }) => code === "DOOR_INTO_CORRIDOR").place.areas;
  const door = plan.openings.find(({ wall }) => wall === "Bed_RIGHT");
  // Open, the leaf stands square to the wall by the corner: the mark reaches its free end there.
  const [{ jamb, frame, width }] = openingLeaves(door);
  const end = { x: jamb.x + door.faces.outside + width, y: jamb.y + frame };
  assert.ok(area.some(({ x, y }) => Math.abs(x - end.x) < 1 && Math.abs(y - end.y) < 1), JSON.stringify({ end, area }));
});

test("a door BETWEEN two rooms infers the hinge it is drawn with", () => {
  const plan = { version: "1.0", "plan:Flat": flat(undefined, { between: ["Hall", "Bed"] }) };
  const { door } = JSON.parse(inferPlan(JSON.stringify(plan)).source)["plan:Flat"];
  assert.equal(door.inferred.hinge.toUpperCase(), resolve(plan["plan:Flat"]).openings.find(({ wall }) => wall === "Bed_RIGHT").hinge);
});

test("every door of the test plans is the same leaves from both its sides", () => {
  const folder = new URL("plans/", import.meta.url);
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".plandl.json"))) {
    for (const sides of doorsOf(resolveSource(readFileSync(new URL(file, folder), "utf8")).plan)) oneLeaf(sides, `${file}: ${sides[0].wall}`);
  }
});
