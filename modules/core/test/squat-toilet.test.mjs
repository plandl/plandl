// node --test modules/core/test/*.test.mjs (after npm run build) — TOILET TYPE=SQUAT, a squat pan set in the floor.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FURNITURE_CLEARANCES,
  FURNITURE_DEPTHS,
  PLANDL_CORE,
  PLANDL_GUIDE,
  PLANDL_SPEC,
  SQUAT_TOILET,
  SQUAT_TOILET_CLEARANCE,
  TOILET_TYPES,
  clearanceRule,
  furnitureHeight,
  parsePlan,
  resolvePlan,
  specSection
} from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/**
 * A WC 1.8m wide and 1.5m deep inside (grid 1.9 x 1.6m), entered from a hall below through a door that opens out of
 * it, with its toilet on the top wall.
 */
const wc = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[1.9m] LINES_Y=[1.6m,3.2m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=WC TYPE=WC X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "DOOR WALL=WC_BOTTOM OFFSET=950mm WIDTH=800mm OPENING=OUTWARD",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);

/** The warnings but the hall's share of the floor, as [code, message]; the plan must have no errors. */
function warnings(source) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "warning" && diagnostic.code !== "CIRCULATION_SHARE").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

test("TOILET TYPE=SQUAT parses; SEATED is the default and may be written", () => {
  const resolved = resolve(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=SQUAT", "TOILET WALL=WC_TOP OFFSET=1.1m WIDTH=500mm TYPE=SEATED"));
  assert.deepEqual(resolved.furniture.map((item) => [item.width, item.depth, item.toiletType ?? "SEATED"]), [[450, 700, "SQUAT"], [500, 700, "SEATED"]]);
  assert.equal("toiletType" in resolved.furniture[1], false);
  assert.deepEqual(TOILET_TYPES, ["SEATED", "SQUAT"]);
});

test("a wrong TOILET TYPE is an error that names the right one", () => {
  assert.deepEqual(errors(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=TURKISH")), [[
    "INVALID_PARAMETER",
    "TOILET TYPE must be SEATED or SQUAT: SEATED is a toilet with a seat (the default), SQUAT a squat pan set in the floor. Write TYPE=SQUAT for a squat pan in the floor."
  ]]);
  assert.match(errors(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=WESTERN"))[0][1], /Write TYPE=SEATED for a toilet with a seat\.$/);
  // A misspelling gets the closest name.
  assert.match(errors(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=SQAT"))[0][1], /Did you mean SQUAT\?$/);
  // TYPE belongs to TOILET, TREE and BUSH among the furniture.
  assert.equal(errors(wc("SINK WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=SQUAT"))[0]?.[0], "UNKNOWN_PARAMETER");
});

test("a squat toilet keeps 800mm clear, centred, from its wall to 500mm in front of it", () => {
  assert.equal(FURNITURE_DEPTHS.TOILET, 700);
  assert.deepEqual([SQUAT_TOILET_CLEARANCE.depth, SQUAT_TOILET_CLEARANCE.minWidth, SQUAT_TOILET_CLEARANCE.beside], [500, 800, true]);
  assert.equal(clearanceRule({ type: "TOILET", toiletType: "SQUAT" }), SQUAT_TOILET_CLEARANCE);
  assert.equal(clearanceRule({ type: "TOILET" }), FURNITURE_CLEARANCES.TOILET);
  assert.ok(SQUAT_TOILET.width >= 400 && SQUAT_TOILET.width <= 500 && SQUAT_TOILET.pan >= 530 && SQUAT_TOILET.pan <= 650);
  assert.ok(SQUAT_TOILET.cistern.bottom >= 1200);

  // On WC_TOP the wall is at the top: y falls into the room. The WC's inner faces are at x 50 to 1850, y 1650 to 3150.
  const [item] = resolve(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT")).furniture;
  const box = (clearance) => {
    const xs = clearance.area.map((point) => point.x);
    const ys = clearance.area.map((point) => point.y);
    return [clearance.where, Math.round(Math.min(...xs)), Math.round(Math.max(...xs)), Math.round(Math.min(...ys)), Math.round(Math.max(...ys))];
  };
  assert.deepEqual(item.clearance.map(box), [
    ["START", 550, 725, 2450, 3150],
    ["END", 1175, 1350, 2450, 3150],
    ["FRONT", 550, 1350, 1950, 2450]
  ]);
  // CLEARANCE= sets the depth in front; the width beside the pan stays. CLEARANCE=0 keeps none.
  const deeper = resolve(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT CLEARANCE=700mm")).furniture[0];
  assert.deepEqual(deeper.clearance.map((clearance) => [clearance.where, clearance.depth]), [["START", 175], ["END", 175], ["FRONT", 700]]);
  assert.deepEqual(resolve(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT CLEARANCE=0")).furniture[0].clearance, []);
});

test("a squat toilet is the toilet a WC needs, and a wet fixture", () => {
  assert.deepEqual(warnings(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT")), []);
  assert.ok(warnings(wc()).some(([code]) => code === "MISSING_FIXTURE"));
  const hall = warnings(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT", "TOILET WALL=Hall_LEFT OFFSET=100mm WIDTH=450mm TYPE=SQUAT"));
  assert.ok(hall.some(([code, message]) => code === "MISPLACED_FIXTURE" && /^TOILET on Hall_LEFT/.test(message)), JSON.stringify(hall));
});

test("a side wall in a squat toilet's room to squat gives the OFFSET that centres it", () => {
  assert.deepEqual(warnings(wc("TOILET WALL=WC_TOP OFFSET=0mm WIDTH=450mm TYPE=SQUAT")), [[
    "CLEARANCE_INTO_WALL",
    "SQUAT TOILET on WC_TOP (OFFSET 0mm, WIDTH 450mm) needs 175mm clear beside its low-OFFSET end, but a wall is 0mm away. A squat toilet needs room beside it to squat, 800mm wide in all, centred on it: make OFFSET at least 175mm."
  ]]);
  assert.deepEqual(warnings(wc("TOILET WALL=WC_TOP OFFSET=1.3m WIDTH=450mm TYPE=SQUAT")), [[
    "CLEARANCE_INTO_WALL",
    "SQUAT TOILET on WC_TOP (OFFSET 1300mm, WIDTH 450mm) needs 175mm clear beside its high-OFFSET end, but a wall is 50mm away. A squat toilet needs room beside it to squat, 800mm wide in all, centred on it: make OFFSET at most 1175mm."
  ]]);
  assert.deepEqual(warnings(wc("TOILET WALL=WC_TOP OFFSET=175mm WIDTH=450mm TYPE=SQUAT")), []);
  // A seated toilet's activity space is told the same way.
  assert.deepEqual(warnings(wc("TOILET WALL=WC_TOP OFFSET=0mm WIDTH=500mm")), [[
    "CLEARANCE_INTO_WALL",
    "TOILET on WC_TOP (OFFSET 0mm, WIDTH 500mm) needs 600mm clear in front of it, 800mm wide, but a wall cuts 150mm off its side. Its activity space is 800mm wide, centred on it: make OFFSET at least 150mm."
  ]]);
});

test("TOILET TYPE is in the syntax, the furniture section, the clearances and the sources", () => {
  assert.match(PLANDL_CORE, /^TOILET \.\.\. \[TYPE=SEATED\|SQUAT\]$/m);
  assert.match(PLANDL_SPEC, /^- TOILET TYPE=SQUAT is a squat pan/m);
  assert.match(specSection("furniture").text, /TOILET WALL=WC_TOP OFFSET=175mm WIDTH=450mm TYPE=SQUAT/);
  assert.match(specSection("furniture").text, /A squat toilet \(TYPE=SQUAT\) keeps that width beside the\n  pan too/);
  assert.match(specSection("clearances").text, /TYPE=SQUAT 500mm in front/);
  assert.match(PLANDL_GUIDE, /^- Squat toilets: a squat pan .*IS 2556-3/m);
});

test("the 2D plan draws a squat pan, not a seated toilet", () => {
  const svg = renderSvg(resolve(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=SQUAT", "TOILET WALL=WC_TOP OFFSET=1.1m WIDTH=500mm")));
  const groups = [...svg.matchAll(/<g data-furniture="TOILET"(?: data-type="([A-Z]+)")? transform="[^"]*">(.*?)<\/g>/g)].map((match) => ({ type: match[1] ?? "SEATED", body: match[2] }));
  assert.deepEqual(groups.map((group) => group.type), ["SQUAT", "SEATED"]);
  const [squat, seated] = groups;
  // The cistern hangs on the wall, dashed; a seated toilet's stands on the floor.
  assert.match(squat.body, /stroke-dasharray/);
  assert.doesNotMatch(seated.body, /stroke-dasharray/);
  // The bowl and hood are paths, and a footrest each side has three ridges.
  assert.equal((squat.body.match(/<path /g) ?? []).length, 2);
  assert.equal((squat.body.match(/<line /g) ?? []).length, 7);
  assert.notEqual(squat.body, seated.body);
});

test("the 3D model sets the pan in the floor under a cistern high on the wall", () => {
  const plan = resolve(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT"));
  assert.equal(furnitureHeight(plan.furniture[0]), 20);
  assert.equal(furnitureHeight({ type: "TOILET" }), 400);
  const solid = buildScene(plan).solids.find((candidate) => candidate.id.startsWith("furniture@") && candidate.material === "sanitary");
  assert.ok(solid, "the toilet is in the scene");
  // Its solid reaches up to the cistern.
  assert.equal(solid.top - solid.bottom, SQUAT_TOILET.cistern.top);
  const parts = solid.parts;
  assert.ok(parts.length <= 10, `${parts.length} parts`);
  // The pan stays below 120mm: plate, rim, hood and footrests.
  const low = parts.filter((part) => part.top - solid.bottom <= 120 && part.material !== "metal");
  assert.ok(low.length >= 6 && low.every((part) => part.material === "sanitary" || part.material === "dark"), JSON.stringify(low.map((part) => part.material)));
  // The cistern: white, 1.5 to 1.85m up.
  assert.ok(parts.some((part) => part.material === "sanitary" && part.bottom - solid.bottom === SQUAT_TOILET.cistern.bottom && part.top - solid.bottom === SQUAT_TOILET.cistern.top));
  // Everything stays inside the footprint, 450 x 700mm on the wall.
  const xs = parts.flatMap((part) => part.footprint.map((point) => point.x));
  const ys = parts.flatMap((part) => part.footprint.map((point) => point.y));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  assert.ok(x0 >= 725 - 1 && x1 <= 1175 + 1 && y0 >= 2450 - 1 && y1 <= 3150 + 1, JSON.stringify([x0, x1, y0, y1]));
});
