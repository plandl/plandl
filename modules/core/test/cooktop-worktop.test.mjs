// node --test modules/core/test/*.test.mjs (after npm run build) — COOKTOP, and a SINK or COOKTOP set into a worktop.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// A kitchen 4.9 x 4.4m inside, its door at the bottom.
const kitchen = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4.5m]", "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm AT=END", "WINDOW WALL=Kitchen_LEFT OFFSET=1m WIDTH=1m", ...lines].join("\n") + "\n";
function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
function found(source, code) {
  const { diagnostics } = resolve(source);
  assert.deepEqual(diagnostics.filter((entry) => entry.severity === "error"), []);
  return diagnostics.filter((entry) => !code || entry.code === code).map((entry) => entry.message);
}
const piece = (plan, type) => plan.furniture.find((item) => item.type === type);
const COUNTER = "CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=3.2m";
const FRIDGE = "FRIDGE WALL=Kitchen_TOP OFFSET=3.2m WIDTH=700mm";

test("a sink and a cooktop inside a CABINET are set into its worktop, and the plan is clean", () => {
  const source = kitchen(COUNTER, "SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm", "COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm", FRIDGE, "HOOD WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm");
  assert.deepEqual(found(source), []);
  const plan = resolve(source);
  assert.deepEqual(piece(plan, "COOKTOP").setInto, { type: "CABINET", facing: "FRONT" });
  assert.deepEqual(piece(plan, "COOKTOP").clearance, [], "the cabinet's aisle serves it");
  assert.deepEqual(piece(plan, "CABINET").insets, [
    { type: "SINK", a0: 300, d0: 0, a1: 1100, d1: 600, facing: "FRONT" },
    { type: "COOKTOP", a0: 2000, d0: 0, a1: 2600, d1: 600, facing: "FRONT" }
  ]);
  // With no aisle of its own the cabinet leaves the cooktop its own, from the worktop's edge.
  const bare = resolve(source.replace("WIDTH=3.2m", "WIDTH=3.2m DEPTH=700mm CLEARANCE=0"));
  const [strip] = piece(bare, "COOKTOP").clearance;
  assert.equal(strip.depth, 1000);
  assert.deepEqual(strip.area.map(({ y }) => y), [3750, 3750, 2750, 2750]);
});

test("on its own a cooktop is a base unit, and a KITCHEN needs an OVEN or a COOKTOP", () => {
  const plan = resolve(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=1m WIDTH=600mm"));
  assert.equal(piece(plan, "COOKTOP").depth, 600);
  assert.equal(piece(plan, "COOKTOP").setInto, undefined);
  assert.equal(piece(plan, "COOKTOP").clearance[0].depth, 1000);
  assert.match(found(kitchen(), "MISSING_FIXTURE")[0], /has no sink, no oven or cooktop and no fridge\./);
  assert.match(found(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=1m WIDTH=600mm"), "MISSING_FIXTURE")[0], /has no sink and no fridge\./);
});

test("people's names for it are told COOKTOP", () => {
  const message = (line) => resolve(kitchen(line)).diagnostics.find((entry) => entry.code === "UNKNOWN_COMMAND").message;
  assert.equal(message("HOB WALL=Kitchen_TOP OFFSET=1m WIDTH=600mm"), "Unknown command HOB. Write COOKTOP for a hob.");
  assert.match(message("STOVE WALL=Kitchen_TOP OFFSET=1m WIDTH=600mm"), /Write OVEN for a stove with its oven under the hob, or COOKTOP for a hob alone\./);
});

test("in an island it is used from the side away from the stools, or the side it is nearer to", () => {
  const facing = (island, padding) => piece(resolve(kitchen(`ISLAND WALL=Kitchen_TOP OFFSET=1m PADDING=1.6m WIDTH=2.4m ${island}`, `COOKTOP WALL=Kitchen_TOP OFFSET=1.8m PADDING=${padding}mm WIDTH=600mm`)), "COOKTOP").setInto?.facing;
  assert.equal(facing("STOOLS=FRONT", 1600), "BACK");
  assert.equal(facing("STOOLS=BACK", 1900), "FRONT");
  assert.equal(facing("", 1600), "BACK");
  assert.equal(facing("", 1750), "FRONT", "in the middle");
  assert.equal(facing("", 1500), undefined, "half out of the island");
});

test("one half in a worktop overlaps it, and the message says where it fits", () => {
  const [out] = found(kitchen(COUNTER, "SINK WALL=Kitchen_TOP OFFSET=2.8m WIDTH=800mm"), "FURNITURE_OVERLAP");
  assert.match(out, /The sink in Kitchen overlaps the cabinet by 400 x 600mm\. .*keep it wholly inside: OFFSET 0mm-2400mm for the sink\.$/);
  const [deep] = found(kitchen("ISLAND WALL=Kitchen_TOP OFFSET=1m PADDING=1.6m WIDTH=2.4m", "COOKTOP WALL=Kitchen_TOP OFFSET=1.8m PADDING=1.4m WIDTH=600mm"), "FURNITURE_OVERLAP");
  assert.match(deep, /keep it wholly inside: PADDING 1600mm-1900mm for the cooktop\.$/);
  const [wide] = found(kitchen("CABINET WALL=Kitchen_TOP OFFSET=1m WIDTH=600mm", "SINK WALL=Kitchen_TOP OFFSET=1m WIDTH=800mm"), "FURNITURE_OVERLAP");
  assert.match(wide, /make the cabinet at least 800mm wide, or write the units beside each other as one CABINET/);
  // Two in one worktop.
  const [both] = found(kitchen(COUNTER, "SINK WALL=Kitchen_TOP OFFSET=1m WIDTH=800mm", "COOKTOP WALL=Kitchen_TOP OFFSET=1.5m WIDTH=600mm"), "FURNITURE_OVERLAP");
  assert.match(both, /The cooktop .* overlaps the sink by 300 x 600mm\. Both are set into the worktop of the cabinet: move them apart\.$/);
  // Any other piece on the worktop overlaps the cabinet, once.
  assert.equal(found(kitchen(COUNTER, "COOKTOP WALL=Kitchen_TOP OFFSET=1.5m WIDTH=600mm", "FRIDGE WALL=Kitchen_TOP OFFSET=1.6m WIDTH=600mm"), "FURNITURE_OVERLAP").length, 1);
});

test("COOKTOP_NO_LANDING: 300mm of worktop on one side, 380mm on the other, and the OFFSET that gives it", () => {
  const at = (offset, ...more) => found(kitchen(COUNTER, `COOKTOP WALL=Kitchen_TOP OFFSET=${offset}mm WIDTH=600mm`, ...more), "COOKTOP_NO_LANDING");
  const [corner] = at(100);
  assert.match(corner, /has too little worktop beside it .*: 100mm on its left side and 2500mm on its right side\./);
  assert.match(corner, /at least 300mm on one side and 380mm on the other.* Move it to OFFSET=300mm\.$/);
  assert.deepEqual(at(300), []);
  assert.deepEqual(at(2300), [], "300mm at the high end");
  assert.match(at(2400)[0], /Move it to OFFSET=2300mm/);
  // A sink ends the worktop: 1200 - 1100 = 100mm.
  assert.match(at(1200, "SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm")[0], /: 100mm on its left side and 1400mm on its right side\..*Move it to OFFSET=1400mm/);
  // Units that touch are one worktop, the corner of an L too; a fridge, a gap and the wall end it.
  const own = (...more) => found(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=600mm WIDTH=600mm", ...more), "COOKTOP_NO_LANDING");
  assert.match(own()[0], /: 0mm on its left side and 0mm on its right side\..*Put a CABINET at least 300mm wide on one side of it and 380mm on the other, or set it into one CABINET at least 1280mm wide/);
  assert.deepEqual(own("CABINET WALL=Kitchen_LEFT OFFSET=2.5m WIDTH=1.9m", "DISHWASHER WALL=Kitchen_TOP OFFSET=1.2m WIDTH=450mm"), []);
  assert.equal(own("CABINET WALL=Kitchen_LEFT OFFSET=2.5m WIDTH=1.9m", "FRIDGE WALL=Kitchen_TOP OFFSET=1.2m WIDTH=700mm").length, 1);
  assert.equal(own("CABINET WALL=Kitchen_LEFT OFFSET=2.5m WIDTH=1.9m", "CABINET WALL=Kitchen_TOP OFFSET=1.3m WIDTH=700mm").length, 1);
});

test("on an island it keeps 230mm of worktop behind its glass", () => {
  const island = (depth, padding = 1600, extra = "") => found(kitchen(`ISLAND WALL=Kitchen_TOP OFFSET=1m PADDING=1.6m WIDTH=2.4m DEPTH=${depth}mm ${extra}`, `COOKTOP WALL=Kitchen_TOP OFFSET=1.8m PADDING=${padding}mm WIDTH=600mm`), "COOKTOP_NO_LANDING");
  assert.deepEqual(island(900), []);
  // The glass stops 40mm short of the COOKTOP's front and back: 700 - 560 = 140mm behind it.
  assert.match(island(700)[0], /too near the far edge of the island: 140mm of worktop is behind its glass\..*at least 230mm.*Make the island at least 790mm deep/);
  assert.deepEqual(island(790), []);
  assert.match(island(900, 1800, "STOOLS=FRONT")[0], /: 140mm of worktop is .* Write PADDING=1710mm to move it toward the cook/);
  assert.deepEqual(island(900, 1710, "STOOLS=FRONT"), []);
});

test("COOKTOP_UNDER_WINDOW: not under a window on its wall, unless the glass is fixed", () => {
  const source = kitchen("CABINET WALL=Kitchen_LEFT OFFSET=0mm WIDTH=3.5m", "COOKTOP WALL=Kitchen_LEFT OFFSET=1.2m WIDTH=600mm");
  const [message] = found(source, "COOKTOP_UNDER_WINDOW");
  assert.match(message, /The cooktop in Kitchen is under the window\./);
  assert.match(message, /OFFSET=400mm or OFFSET=2000mm/);
  assert.deepEqual(found(source.replace("OFFSET=1.2m", "OFFSET=2m"), "COOKTOP_UNDER_WINDOW"), []);
  assert.deepEqual(found(source.replace("WIDTH=1m\n", "WIDTH=1m CLEARANCE=0\n"), "COOKTOP_UNDER_WINDOW"), []);
  // An island in front of the window is not under it.
  assert.deepEqual(found(kitchen("ISLAND WALL=Kitchen_LEFT OFFSET=800mm PADDING=1.6m WIDTH=2m", "COOKTOP WALL=Kitchen_LEFT OFFSET=1.4m PADDING=1.6m WIDTH=600mm"), "COOKTOP_UNDER_WINDOW"), []);
});

test("a hood hangs over a cooktop, and an oven beside one has no hob", () => {
  const lines = [COUNTER, "COOKTOP WALL=Kitchen_TOP OFFSET=1.5m WIDTH=600mm", "OVEN WALL=Kitchen_RIGHT OFFSET=1.5m WIDTH=600mm"];
  assert.equal(piece(resolve(kitchen(...lines)), "OVEN").hob, false);
  assert.equal("hob" in piece(resolve(kitchen(lines[2])), "OVEN"), false);
  assert.deepEqual(found(kitchen(...lines, "HOOD WALL=Kitchen_TOP OFFSET=1.35m WIDTH=900mm"), "HOOD_NOT_OVER_OVEN"), []);
  assert.match(found(kitchen(...lines, "HOOD WALL=Kitchen_TOP OFFSET=1.8m WIDTH=600mm"), "HOOD_NOT_OVER_OVEN")[0], /covers only 300mm of the 600mm width of the cooktop\. .*: OFFSET=1500mm WIDTH=600mm/);
  assert.match(found(kitchen(...lines, "HOOD WALL=Kitchen_RIGHT OFFSET=1.5m WIDTH=600mm"), "HOOD_NOT_OVER_OVEN")[0], /Hang it over the cooktop: HOOD WALL=Kitchen_TOP OFFSET=1500mm WIDTH=600mm/);
});

test("turned and mirrored, the worktop keeps what it holds", () => {
  const source = kitchen(COUNTER, "SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm", "ISLAND WALL=Kitchen_TOP OFFSET=1m PADDING=1.6m WIDTH=2.4m STOOLS=FRONT", "COOKTOP WALL=Kitchen_TOP OFFSET=1.8m PADDING=1.6m WIDTH=600mm");
  for (const [turns, mirror] of [[1, false], [2, true], [3, false]]) {
    const plan = resolve(orientSource(source, turns, mirror));
    assert.equal(piece(plan, "SINK").setInto.type, "CABINET");
    assert.deepEqual(piece(plan, "COOKTOP").setInto, { type: "ISLAND", facing: "BACK" });
  }
});

test("drawings: one plain worktop, with the sink's bowl and the cooktop's zones drawn over it", () => {
  const svg = renderSvg(resolve(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm", "SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm", COUNTER)), { labels: false });
  const order = [...svg.matchAll(/data-furniture="(\w+)"/g)].map((match) => match[1]);
  assert.deepEqual(order, ["CABINET", "COOKTOP", "SINK"], "whatever order they are written in");
  const body = (type) => svg.match(new RegExp(`<g data-furniture="${type}"[^>]*>(.*?)</g>`))[1];
  assert.equal((body("CABINET").match(/<line/g) ?? []).length, 0, "no doors or diagonal");
  assert.equal((body("COOKTOP").match(/<ellipse/g) ?? []).length, 8, "four zones, each with its inner ring");
  assert.equal((body("COOKTOP").match(/<rect/g) ?? []).length, 1, "the glass alone");
  const alone = renderSvg(resolve(kitchen("COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=800mm")), { labels: false });
  assert.equal((alone.match(/<g data-furniture="COOKTOP".*?<\/g>/)[0].match(/<ellipse/g) ?? []).length, 10, "five zones from 750mm");
});
