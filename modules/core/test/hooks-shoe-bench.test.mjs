// node --test modules/core/test/*.test.mjs (after npm run build) — coat HOOKS on the wall and a SHOE_BENCH under them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { FURNITURE_CLEARANCES, FURNITURE_DEPTHS, FURNITURE_HEIGHTS, HOOKS_HEM, resolvePlan, PLANDL_GUIDE, PLANDL_SPEC } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

const CODES = ["FURNITURE_OVERLAP", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_IN_DOOR_SWING"];

/** A 2.4 x 2 m hall entered from the left, with these furniture lines. */
const hall = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[2.4m] LINES_Y=[2m]",
  "ROOM NAME=Hall X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm AT=CENTER",
  "WINDOW WALL=Hall_BOTTOM OFFSET=1.3m WIDTH=800mm",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** The warnings with these codes, as [code, message]; the plan must have no errors. */
function warnings(source) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => CODES.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

test("HOOKS and SHOE_BENCH take their standard depths and are in the spec and guide", () => {
  const resolved = resolve(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "SHOE_BENCH WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m"));
  assert.deepEqual(resolved.furniture.map((item) => [item.type, item.depth]), [["HOOKS", 100], ["SHOE_BENCH", 350]]);
  assert.equal(FURNITURE_DEPTHS.HOOKS, 100);
  assert.equal(FURNITURE_CLEARANCES.HOOKS.depth, 700);
  assert.equal(FURNITURE_CLEARANCES.SHOE_BENCH.depth, 600);
  assert.match(PLANDL_SPEC, /^- Furniture kinds: .*\bhooks, shoe_bench\b/m);
  assert.match(PLANDL_GUIDE, /^ {2}hooks {8}depth {2}100mm/m);
  assert.match(PLANDL_GUIDE, /^ {2}shoe_bench {3}depth {2}350mm/m);
  assert.match(PLANDL_GUIDE, /tall furniture \(wardrobe, fridge, hooks\)/);
});

test("a shoe bench or a bench may stand under hooks on the same wall", () => {
  assert.deepEqual(warnings(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "SHOE_BENCH WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m")), []);
  assert.deepEqual(warnings(hall("SHOE_BENCH WALL=Hall_TOP OFFSET=400mm WIDTH=800mm DEPTH=400mm", "HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m")), []);
  assert.deepEqual(warnings(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "BENCH WALL=Hall_TOP OFFSET=300mm WIDTH=1m DEPTH=400mm")), []);
});

test("anything else under hooks overlaps them, and a bench elsewhere keeps out of their clearance", () => {
  const cabinet = warnings(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "CABINET WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m DEPTH=400mm"));
  assert.ok(cabinet.some(([code, message]) => code === "FURNITURE_OVERLAP" && message.startsWith("The cabinet in Hall overlaps the row of coat hooks")), JSON.stringify(cabinet));

  // On the wall beside the hooks, the bench's end stands in the floor kept free in front of them.
  const beside = warnings(hall("HOOKS WALL=Hall_TOP OFFSET=1.2m WIDTH=1m", "SHOE_BENCH WALL=Hall_RIGHT OFFSET=900mm WIDTH=600mm"));
  assert.deepEqual(beside.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(beside[0][1], /^The shoe bench in Hall is \d+mm from the front of the row of coat hooks\. Keep 700mm free there to reach the coats\./);
});

test("hooks keep clear of a window like tall furniture, and their clearance of the far wall", () => {
  const window = warnings(hall("HOOKS WALL=Hall_BOTTOM OFFSET=1.4m WIDTH=600mm"));
  assert.deepEqual(window.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(window[0][1], /^The row of coat hooks in Hall hangs in front of the window\. .* keep it 600mm away\./);

  const narrow = [
    "VERSION 1.0",
    "GRID LINES_X=[3m] LINES_Y=[750mm]",
    "ROOM NAME=Hall X=[0,1] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=800mm",
    "HOOKS WALL=Hall_TOP OFFSET=1.2m WIDTH=1m"
  ].join("\n") + "\n";
  const into = warnings(narrow).filter(([, message]) => message.includes("coat hooks"));
  assert.deepEqual(into.map(([code]) => code), ["CLEARANCE_INTO_WALL"]);
  assert.match(into[0][1], /700mm/);
});

test("the plan drawing draws hooks over the bench under them, and the 3D model hangs them on the wall", () => {
  const resolved = resolve(hall("HOOKS WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m", "SHOE_BENCH WALL=Hall_TOP OFFSET=200mm WIDTH=1.2m"));
  const svg = renderSvg(resolved);
  assert.ok(svg.indexOf('data-furniture="SHOE_BENCH"') < svg.indexOf('data-furniture="HOOKS"'), "hooks drawn after the bench");

  const solids = buildScene(resolved).solids.filter((solid) => solid.kind === "furniture");
  const [hooks, bench] = [solids.find((solid) => solid.id === "furniture@6"), solids.find((solid) => solid.id === "furniture@7")];
  assert.equal(hooks.bottom, HOOKS_HEM);
  assert.equal(hooks.top, FURNITURE_HEIGHTS.HOOKS);
  assert.ok(hooks.bottom > bench.top, "the bench fits under the coats");
  assert.equal(bench.bottom, 0);
  assert.equal(bench.top, FURNITURE_HEIGHTS.SHOE_BENCH);
  for (const part of [...hooks.parts, ...bench.parts]) assert.ok(part.top > part.bottom);
  assert.ok(hooks.parts.filter((part) => part.material === "metal").length >= 2 * 8, "a hook about every 150mm");
});
