// node --test modules/core/test/over-stair.test.mjs (after npm run build) — rooms of the upper storey over a stair's first steps.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { openingRailings, orientPlan, resolveSource } from "@plandl/core/internal";

// A straight stair up from a hall at the bottom to a landing at the top. Upstairs, a study over the hall reaches out over
// its first steps, as far as the grid line OverFoot.
const plan = (at, { upper = {}, height = 2800, stair = { x: [0, 1], y: [1, 2], up: "top" }, x = [1100, 5000], y = [1600, 5600, 7600], cells = { x: [0, 1], y: [0, "OverFoot"] }, head = { x: [0, 1], y: [2, 3] }, foot = {}, line } = {}) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: x, lines_y: y },
    ...(at === undefined ? {} : { "gridline:OverFoot": { y: at } }),
    ...(line ? { "gridline:OverStair": line } : {}),
    "storey:Ground": { level: 0,
      height,
      "room:Hall": { type: "circulation", x: [0, x.length], y: [0, 1] },
      "stair:Stair": stair,
      "door:outside-Hall": { between: ["outside", "Hall"], side: "bottom", width: 900 },
      "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 900, ...foot },
      ...(x.length > stair.x[1] ? { "room:Living": { type: "living", x: [stair.x[1], x.length], y: [1, y.length] }, "opening:Hall-Living": { between: ["Hall", "Living"], width: 900 } } : {}),
      "room:Back": { x: [0, stair.x[1]], y: [2, 3], overhang: true }
    },
    "storey:Upper": { level: 1, height: 2700, "room:Study": { ...cells }, "room:Head": { type: "circulation", ...head }, "opening:Head-Stair": { between: ["Head", "Stair"], width: 900 }, ...upper }
  }
});
const resolve = (json) => resolveSource(typeof json === "string" ? json : JSON.stringify(json, null, 1)).plan;
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`);
const clean = (json) => {
  const resolved = resolve(json);
  assert.deepEqual(errors(resolved), []);
  return resolved;
};
const spaceOf = (resolved, name, storey) => [...resolved.rooms, ...resolved.stairs].find((space) => space.name === name && space.storey === storey);

test("a room of the upper storey takes the cells over the first steps, and counts their floor", () => {
  const resolved = clean(plan(2380));
  const [well, room] = [spaceOf(resolved, "Stair", "Upper"), spaceOf(resolved, "Study", "Upper")];
  assert.deepEqual(well.given, [{ room: "Study", x: [0, 1], y: [0, 2], bounds: { minX: 0, maxX: 1100, minY: 0, maxY: 2380 } }].map((claim) => ({ ...claim, y: [1, 2], bounds: { ...claim.bounds, minY: 1600 } })));
  assert.equal(room.area, 1000 * (2380 - 100));
  // The stair climbs as before, and keeps its whole rectangle downstairs.
  const plain = clean(plan(undefined, { cells: { x: [0, 1], y: [0, 1] } }));
  for (const key of ["risers", "going", "run"]) assert.equal(spaceOf(resolved, "Stair", "Ground").stair[key], spaceOf(plain, "Stair", "Ground").stair[key]);
  assert.equal(spaceOf(resolved, "Stair", "Ground").area, spaceOf(plain, "Stair", "Ground").area);
  assert.equal(resolved.storeys[0].area, plain.storeys[0].area);
  // A wall stands between it and the stairwell.
  assert.equal(resolved.walls.filter(({ storey, rooms }) => storey === "Upper" && rooms.includes("Study") && rooms.includes("Stair")).length, 1);
});

test("too far in, the message says how much height is left and the grid line to add, which then holds the room", () => {
  // 16 risers of 175mm: after three treads of 260mm, 2025mm is left under a floor 250mm thick.
  const [message] = errors(resolve(plan(2600)));
  assert.match(message, /^ROOM_OVERLAP Study and Stair overlap: Stair rises from Ground there, and leaves only 1850 ?mm over its steps\. .*2000 ?mm or more.*250 ?mm thick: over Stair, x 0–1100 ?mm, y 1600–2380 ?mm\. .*add "gridline:OverStair":\{"y":2380\} to the plan, and end Study on it/);
  clean(plan(undefined, { line: { y: 2380 }, cells: { x: [0, 1], y: [0, "OverStair"] } }));
  assert.equal(errors(resolve(plan(2390))).length, 1);
  assert.match(errors(resolve(plan(undefined, { cells: { x: [0, 1], y: [0, 2] } })))[0], /comes up through the floor/);
});

test("a higher storey leaves room over more steps, and a low one over none", () => {
  const limit = (height) => /y 1600–(\d+) ?mm/.exec(errors(resolve(plan(3400, { height })))[0])?.[1];
  assert.ok(Number(limit(3200)) > Number(limit(2800)));
  assert.match(errors(resolve(plan(2000, { height: 2400 })))[0], /Stair has no such step\. Move Study off its cells/);
});

test("in a U only the first flight has room over it, not the head beside it", () => {
  const U = { stair: { x: [0, 2], y: [1, 2], up: "top", shape: "u", turn: "right" }, x: [1100, 2200], cells: { x: [0, 1], y: [0, "OverFoot"] }, head: { x: [1, 2], y: [0, 1] }, foot: { at: "start" } };
  assert.equal(spaceOf(clean(plan(2300, U)), "Stair", "Upper").given.length, 1);
  assert.match(errors(resolve(plan(2300, { ...U, cells: { x: [0, 2], y: [1, "OverFoot"] } })))[0], /comes up through the floor.*take only "x":\[0,1\],"y":\[1,"OverFoot"\]/);
});

test("an opening onto the stairwell gets a railing and is no way through; a door is an error", () => {
  const open = clean(plan(2380, { upper: { "opening:Study-Stair": { between: ["Study", "Stair"], width: 900 } } }));
  const opening = open.openings.find(({ component }) => component === "Study");
  assert.deepEqual([opening.edge, openingRailings(open, opening), opening.clearance], [true, [[0, 900]], []]);
  assert.ok(!open.connections.some(({ rooms }) => rooms.includes("Study")));
  assert.match(errors(resolve(plan(2380, { upper: { "door:Study-Stair": { between: ["Study", "Stair"], width: 800 } } })))[0], /^ROOMS_NOT_ADJACENT Study stands over the first steps of Stair: .*the drop to the stair.*a railing stands across it/);
  // Without a door it is told of one elsewhere, never onto the stair.
  assert.ok(resolve(plan(2380)).diagnostics.filter(({ code }) => code === "UNREACHABLE_ROOM").every(({ message }) => !/Stair-Study/.test(message)));
});

test("a void has nothing to take over the steps, and the stair's checks go on as before", () => {
  const voided = plan(2380, { upper: { "void:Well": { x: [0, 1], y: [1, "OverFoot"] } }, cells: { x: [0, 1], y: [0, 1] } });
  assert.match(errors(resolve(voided))[0], /^ROOM_OVERLAP Well and Stair overlap: .*over its steps the floor is open already\. End Well beside the stair\./);
  const stairs = (json) => resolve(json).diagnostics.filter(({ code }) => code.startsWith("STAIR")).map(({ code }) => code);
  assert.deepEqual(stairs(plan(2380)), stairs(plan(undefined, { cells: { x: [0, 1], y: [0, 1] } })));
});

test("turned and mirrored, the room keeps its floor", () => {
  const source = JSON.stringify(plan(2380, { upper: { "opening:Study-Stair": { between: ["Study", "Stair"], width: 900 } } }));
  for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
    const turned = clean(orientPlan(source, rotate, mirror));
    assert.equal(Math.round(spaceOf(turned, "Study", "Upper").area), 2280000, `${rotate} ${mirror}`);
    assert.equal(turned.openings.filter(({ edge }) => edge).length, 1);
  }
});

test("a room too far over the steps is given a grid line there, not the free cells beside them", () => {
  const source = readFileSync(new URL("./plans/open-stair.plandl.json", import.meta.url), "utf8");
  const far = JSON.parse(source);
  far["plan:House"]["gridline:OverSteps"].y = 4000;
  const errors = resolveSource(JSON.stringify(far)).plan.diagnostics.filter(({ severity }) => severity === "error");
  assert.deepEqual(errors.map(({ code }) => code), ["ROOM_OVERLAP"]);
  assert.match(errors[0].message, /add "gridline:BesideStair":\{"y":3800\} to the plan, and end Closet on it, or move Closet off the stair\.$/);
  far["plan:House"]["gridline:OverSteps"].y = 3800;
  assert.deepEqual(resolveSource(JSON.stringify(far)).plan.diagnostics.filter(({ severity }) => severity === "error"), []);
});

test("a balcony over the first steps is measured from the house's wall there, not from the stair under it", () => {
  // The stair starts at the front of the house, entered from the hall beside it; the balcony runs out past the front.
  const balcony = (out) => ({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [1100, 5000], lines_y: [out, out + 4000, out + 6000] },
      "gridline:OverFoot": { y: out + 500 },
      "storey:Ground": { level: 0, height: 2800, "room:Hall": { type: "circulation", x: [1, 2], y: [1, 3] }, "room:Back": { x: [0, 1], y: [2, 3] }, "stair:Stair": { x: [0, 1], y: [1, 2], up: "top" } },
      "storey:Upper": { level: 1, height: 2700, "room:Main": { x: [1, 2], y: ["OverFoot", 3] }, "room:Head": { x: [0, 1], y: [2, 3] }, "terrace:Balcony": { x: [0, 2], y: [0, "OverFoot"] } }
    }
  });
  const found = (out) => resolve(balcony(out)).diagnostics.filter(({ code }) => code === "BALCONY_UNSUPPORTED").map(({ message }) => message);
  assert.deepEqual(errors(resolve(balcony(1000))), []);
  assert.deepEqual(found(1000), []);
  assert.match(found(1200)[0], /reaches 1700 ?mm out from the house/);
});
