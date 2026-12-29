// node --test scripts/trace-floor-plan.test.mjs: skills/trace-floor-plan on pictures whose plan is known. trace-score.mjs scores many more.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { resolveSource } from "@plandl/core";
import { build } from "../skills/trace-floor-plan/scripts/lib/build.mjs";
import { measure } from "../skills/trace-floor-plan/scripts/lib/measure.mjs";
import { placeOf, scaleOf } from "../skills/trace-floor-plan/scripts/lib/scale.mjs";
import { pluginVersion } from "./gen-manifests.mjs";
import { pictureOf, pngOf, storeysOf, VARIANTS } from "./trace-pictures.mjs";
import { score, trip } from "./trace-score.mjs";

const SKILL = "skills/trace-floor-plan", PLANS = "modules/core/test/plans";
const folder = mkdtempSync(join(tmpdir(), "trace-"));
after(() => rmSync(folder, { recursive: true, force: true }));
const run = (...args) => { const { status, stdout, stderr } = spawnSync(process.execPath, [`${SKILL}/scripts/trace.mjs`, ...args], { encoding: "utf8" }); return { status, out: stdout + stderr }; };
const errorsOf = (plan) => resolveSource(JSON.stringify(plan)).plan.diagnostics.filter(({ severity }) => severity === "error").map(({ message }) => message);

test("walls, doors, windows and rooms are found in pictures of several kinds", () => {
  for (const name of ["as drawn", "800 px JPEG", "grey walls", "with dimensions", "draughtsman", "draughtsman, grey"]) {
    const { walls, rooms, kinds, problem } = score(pictureOf(`${PLANS}/bedroom-furniture.plandl.json`, 0, VARIANTS[name]));
    assert.equal(problem, undefined, name);
    assert.ok(walls > 0.88, `${name}: walls ${walls}`);
    assert.equal(rooms.found, rooms.total, `${name}: ${rooms.missed}`);
    assert.ok(Math.max(...rooms.errors.map(Math.abs)) < 0.03, `${name}: areas ${rooms.errors}`);
    for (const kind of ["door", "window"]) assert.equal(kinds[kind].named, kinds[kind].total, `${name}: ${kind}s`);
    assert.equal(kinds.door.swing, kinds.door.total, `${name}: swings`);
  }
});

test("two storeys go to one plan without errors, their walls over each other", () => {
  const file = `${PLANS}/two-storey.plandl.json`, floors = storeysOf(resolveSource(readFileSync(file, "utf8")).plan).length;
  const made = trip(Array.from({ length: floors }, (_, i) => pictureOf(file, i, VARIANTS["as drawn"])));
  assert.equal(made.clean, 1, made.notes.join("\n"));
  assert.ok(made.rooms[0] >= made.rooms[1] - 1, made.notes.join("\n"));
  assert.ok(made.openings[0] >= made.openings[1] * 0.85, made.notes.join("\n"));
});

test("the worked example goes from its picture to a plan that checks and lies on it", () => {
  cpSync(`${SKILL}/example`, folder, { recursive: true });
  const measured = run("measure", join(folder, "flat.png"));
  assert.equal(measured.status, 0, measured.out);
  assert.match(measured.out, /G1 door .* hinge right/);
  const drafted = run("draft", join(folder, "flat-trace"), "-o", join(folder, "first.trace.json"), "--width", "8200", "--height", "6700");
  assert.equal(drafted.status, 0, drafted.out);
  const lines = (name) => JSON.parse(readFileSync(join(folder, name), "utf8")).lines;
  assert.deepEqual(lines("flat.trace.json"), lines("first.trace.json"), "the example's lines are what draft writes");
  assert.match(run("draft", join(folder, "flat-trace"), "-o", join(folder, "first.trace.json"), "--width", "8200").out, /exists/);
  const built = run("build", join(folder, "flat.trace.json"));
  assert.equal(built.status, 0, built.out);
  assert.match(built.out, /0 errors, 0 warnings/);
  assert.ok(Number(/Walls agree (\d+)%/.exec(built.out)[1]) >= 95, built.out);
  assert.doesNotMatch(built.out, /look here|has no door|none in the/);
  // What the picture was drawn from is the plan in the plandl skill: the trace gives it back.
  const source = /^\{\n {2}"version"[\s\S]*?^\}/m.exec(readFileSync("skills/plandl/SKILL.md", "utf8"))[0];
  const plan = resolveSource(readFileSync(join(folder, "flat.plandl.json"), "utf8")).plan, drawn = resolveSource(source).plan;
  const places = (p) => Object.fromEntries(p.furniture.map((f) => [`${f.room}.${f.name}`.replace(/:1$/, ""), f.footprint.map(({ x, y }) => [x, y])]));
  const mine = places(plan), theirs = places(drawn);
  assert.equal(Object.keys(mine).length, Object.keys(theirs).length);
  const near = (a, b) => a.every(([x, y]) => b.some(([u, v]) => Math.hypot(x - u, y - v) < 60));
  // A toilet drawn narrower than the place it takes is traced as drawn.
  for (const [name, points] of Object.entries(mine)) if (!name.includes("toilet")) assert.ok(theirs[name] && near(points, theirs[name]), `${name} ${points} ${theirs[name]}`);
});

test("a picture with no walls to measure is said to have none, with what to try", () => {
  const blank = { width: 400, height: 300, pixels: new Uint8Array(400 * 300 * 4).fill(255) };
  writeFileSync(join(folder, "blank.png"), pngOf(blank));
  const { status, out } = run("measure", join(folder, "blank.png"));
  assert.equal(status, 3, out);
  assert.match(out, /could not be made out[\s\S]*--walls/);
  assert.equal(measure(new Uint8Array(200 * 200).fill(255), 200, 200).problem, "no straight walls");
});

test("mistakes are said in a line, without a stack", () => {
  writeFileSync(join(folder, "text.png"), "not a picture");
  for (const args of [["measure", join(folder, "none.png")], ["measure", join(folder, "text.png")], ["draft", folder, "-o", "x.json"], ["build", join(folder, "none.json")], ["look", folder, "1,2"], ["measure", join(folder, "flat.png"), "--crop", "0,0,9999,10"]]) {
    const { status, out } = run(...args);
    assert.equal(status, 2, `${args}: ${out}`);
    assert.doesNotMatch(out, /\n\s+at /, out);
  }
});

const TRACE = {
  pictures: { Plan: { file: ".", x: [[100, 0], [900, 8000]], y: [[700, 0], [100, 6000]] } },
  walls: { inner: 100, outer: 400 },
  lines: { x: { A: { faces: [100, 140], outside: "left" }, B: [495, 505], C: { edge: 900, outside: "right" } }, y: { 1: { faces: [100, 140], outside: "top" }, 2: { mm: 3000 }, 3: { faces: [660, 700], outside: "bottom" } } },
  "plan:House": {
    "room:Living": { type: "living", x: ["A", "B"], y: ["1", "3"], "window:1": { box: [200, 100, 300, 140] }, "sofa:1": { wall: "left", box: [140, 300, 230, 500] } },
    "room:Bedroom": { type: "bedroom", x: ["B", "C"], y: ["1", "2"], merge: ["Nook"], area: 14.2 },
    "room:Nook": { x: ["B", "C"], y: ["2", "3"] },
    "door:Living-Bedroom": { between: ["Living", "Bedroom"], box: [495, 500, 505, 580], hinge_side: "bottom" },
    "door:outside-Living": { between: ["outside", "Living"], box: [200, 660, 290, 700], hinge_side: "left" }
  }
};

test("a trace turns into a plan: rows of the picture to y up, hinges as seen to left and right", () => {
  const { problems, plan, areas } = build(TRACE), house = plan["plan:House"];
  assert.deepEqual(problems, []);
  assert.deepEqual(errorsOf(plan), []);
  assert.deepEqual(house.grid, { lines_x: [3650, 7300], lines_y: [2650, 5300] });
  assert.deepEqual(house["room:Living"]["window:1"], { wall: "top", offset: 600, width: 1000 });
  assert.deepEqual(house["room:Living"]["sofa:1"], { wall: "left", offset: 1600, width: 2000, depth: 900 });
  // The bottom of the picture is the low end of a wall that stands upright, which is its left as seen from inside, on the left wall.
  assert.deepEqual(house["room:Bedroom"]["door:1"] ?? house["room:Nook"]["door:1"], { wall: "left", offset: 800, width: 800, hinge: "left" });
  assert.deepEqual(house["room:Living"]["door:1"], { wall: "bottom", offset: 600, width: 900, hinge: "right" });
  assert.deepEqual(areas, [{ storey: "Plan", name: "Bedroom", area: 14.2 }]);
});

test("upstairs, an opening and a window beside the stair from below have boxes too", () => {
  const { problems, plan } = build({
    pictures: { Ground: { file: ".", x: [[100, 0], [1000, 9000]], y: [[700, 0], [100, 6000]] }, Upper: { file: ".", x: [[100, 0], [1000, 9000]], y: [[700, 0], [100, 6000]] } },
    walls: { inner: 100, outer: 400 },
    lines: { x: { A: { edge: 100, outside: "left" }, B: { mm: 6150 }, C: { edge: 1000, outside: "right" } }, y: { 1: { edge: 100, outside: "top" }, 2: { edge: 700, outside: "bottom" } } },
    "plan:House": {
      "storey:Ground": { level: 0, "room:Hall": { type: "circulation", x: ["A", "B"], y: ["1", "2"], "plant:1": { wall: "left", box: [140, 400, 180, 440] } }, "stair:Stair": { x: ["B", "C"], y: ["1", "2"], up: "top" }, "door:outside-Hall": { between: ["outside", "Hall"], box: [100, 250, 140, 350], hinge_side: "top" }, "opening:Hall-Stair": { between: ["Hall", "Stair"], box: [710, 560, 720, 650] } },
      "storey:Upper": { level: 1, "room:Landing": { type: "circulation", x: ["A", "B"], y: ["1", "2"] }, "opening:Landing-Stair": { between: ["Landing", "Stair"], box: [710, 150, 720, 240] }, "window:1": { wall: "Stair.right", box: [960, 300, 1000, 400] } }
    }
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(errorsOf(plan), []);
  const { "storey:Ground": ground, "storey:Upper": upper } = plan["plan:House"];
  assert.deepEqual(ground["room:Hall"]["plant:1"], { wall: "left", offset: 2200, width: 400 });
  assert.deepEqual(upper["window:1"], { wall: "Stair.right", offset: 2600, width: 1000 });
  assert.deepEqual(upper["room:Landing"]["opening:1"], { wall: "right", offset: 4200, width: 900 });
});

test("furniture on a terrace stands where it is drawn, by the house, at the open edge and in the corners", () => {
  // Ten mm to a pixel, the outer walls' grid at 100 and 1000. The terrace has the house below it and, for a part, on its right.
  const box = (x0, y0, x1, y1) => [100 + x0 / 10, 1000 - y1 / 10, 100 + x1 / 10, 1000 - y0 / 10];
  const pots = { "planter:1": ["bottom", 3000, 4350, 3700, 5150], "planter:2": ["top", 3500, 8550, 4200, 9350], "planter:3": ["left", 2650, 6000, 3450, 6700], "planter:4": ["right", 4850, 5050, 5650, 5750], "planter:5": ["right", 5550, 8000, 6350, 8700], "planter:6": ["bottom", 4000, 5000, 4700, 5800] };
  const { problems, plan } = build({
    pictures: { Plan: { file: ".", x: [[100, 0], [1100, 10000]], y: [[1000, 0], [0, 10000]] } },
    walls: { inner: 100, outer: 400 },
    lines: { x: { A: { mm: 0 }, B: { mm: 3000 }, C: { mm: 6000 }, D: { mm: 9000 } }, y: { 1: { mm: 9000 }, 2: { mm: 7000 }, 3: { mm: 4000 }, 4: { mm: 0 } } },
    "plan:House": {
      "room:Hall": { x: ["A", "C"], y: ["3", "4"] }, "room:Study": { x: ["C", "D"], y: ["2", "4"] },
      "terrace:Terrace": { x: ["B", "C"], y: ["1", "3"], ...Object.fromEntries(Object.entries(pots).map(([key, [wall, ...at]]) => [key, { wall, box: box(...at) }])) }
    }
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(errorsOf(plan), []);
  const placed = resolveSource(JSON.stringify(plan)).plan.furniture.map(({ footprint }) => { const xs = footprint.map(({ x }) => x), ys = footprint.map(({ y }) => y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  assert.deepEqual(placed, Object.values(pots).map(([, ...at]) => at));
});

test("what cannot be built is said with where and what to change", () => {
  const wrong = (change) => { const trace = structuredClone(TRACE); change(trace, trace["plan:House"]); return build(trace).problems.join("\n"); };
  assert.match(wrong((_, h) => { h["room:Living"].x = ["A", "Q"]; }), /room:Living: there is no x line Q; the lines are A, B, C/);
  assert.match(wrong((_, h) => { h["door:Living-Bedroom"].box = [300, 300, 310, 380]; }), /no wall of Bedroom passes through its box 300,300,310,380/);
  assert.match(wrong((_, h) => { h["door:Living-Bedroom"].hinge_side = "left"; }), /"hinge_side" is bottom or top/);
  assert.match(wrong((_, h) => { h["room:Living"]["window:1"].box = [150, 100, 700, 140]; }), /it is 5500 mm wide/);
  assert.match(wrong((_, h) => { delete h["room:Living"]["sofa:1"].wall; }), /Living\.sofa:1: say which "wall"/);
  assert.match(wrong((t) => { t.lines.x.D = [505, 508]; }), /x lines B and D are \d+ mm apart/);
});

test("a scale comes from outer sizes, one length, areas, or a guess that says so", () => {
  const measured = { box: [100, 100, 900, 700], door: 90, gaps: [{ kind: "door" }, { kind: "door" }], rooms: [{ id: "R1", area: 160000 }, { id: "R2", area: 40000 }] };
  assert.deepEqual(scaleOf(measured, { width: 8000, height: 6000 }), { kx: 10, ky: 10, notes: [] });
  assert.equal(scaleOf(measured, { length: [100, 50, 500, 50, 4000] }).ky, 10);
  assert.equal(scaleOf(measured, { areas: { R1: 16, R2: 4 } }).kx, 10);
  assert.match(scaleOf(measured, { width: 8000, areas: { R2: 5 } }).notes[0], /R2: its printed 5 m² does not fit/);
  assert.match(scaleOf(measured, {}).notes[0], /guess/);
  assert.throws(() => scaleOf({ ...measured, gaps: [] }, {}), /no scale/);
  assert.throws(() => placeOf("Plan", { x: [[0, 0], [10, 100]], y: [[0, 0], [10, 100]] }), /y must grow up/);
});

test("the skills name one version of plandl, the package's", () => {
  for (const file of ["skills/plandl/SKILL.md", `${SKILL}/SKILL.md`, `${SKILL}/scripts/lib/runtime.mjs`]) {
    const found = [...readFileSync(file, "utf8").matchAll(/plandl@(\d[\w.-]*\w)/g)].map(([, version]) => version);
    assert.ok(found.length > 0, file);
    assert.deepEqual([...new Set(found)], [pluginVersion()], file);
  }
});
