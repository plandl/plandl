// node --test modules/core/test/*.test.mjs (after npm run build) — a MIRROR on the wall, over a basin or full length.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { FURNITURE_CLEARANCES, FURNITURE_DEPTHS, FURNITURE_HEIGHTS, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, WALL_HUNG, resolvePlan, PLANDL_CORE, PLANDL_GUIDE, PLANDL_SPEC } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

const CODES = ["FURNITURE_OVERLAP", "CLEARANCE_BLOCKED", "CLEARANCE_INTO_WALL", "FURNITURE_IN_DOOR_SWING", "HANGS_OVER_WINDOW", "HANGS_OVER_DOOR", "MISPLACED_FIXTURE"];

/**
 * A 3 x 2.5 m bathroom (2.9 x 2.4 m inside) entered from a hall on its left, a window on its top wall at 1.5-2.3m, its
 * basin on the bottom wall, and a terrace beside the hall.
 */
const bathroom = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[2m,5m] LINES_Y=[2.5m,4.5m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Bathroom TYPE=BATHROOM X=[1,2] Y=[0,1]",
  "TERRACE NAME=Deck X=[0,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "DOOR BETWEEN=[Hall,Bathroom] WIDTH=800mm AT=END",
  "WINDOW WALL=Bathroom_TOP OFFSET=1.5m WIDTH=800mm",
  "SINK WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm DEPTH=450mm",
  "BATHTUB WALL=Bathroom_RIGHT OFFSET=0mm WIDTH=1.7m",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** The warnings with these codes, as [code, message]; the plan must have no errors. */
function warnings(source) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => CODES.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

test("MIRROR parses, with TALL=TRUE for a full-length one, and takes its standard depth and no clearance", () => {
  const resolved = resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=300mm WIDTH=500mm TALL=TRUE"));
  const mirrors = resolved.furniture.filter((item) => item.type === "MIRROR");
  assert.deepEqual(mirrors.map((item) => [item.wall, item.depth, item.clearance.length, item.tall ?? false]), [["Bathroom_BOTTOM", 25, 0, false], ["Hall_TOP", 25, 0, true]]);
  assert.equal(FURNITURE_DEPTHS.MIRROR, 25);
  assert.equal(FURNITURE_CLEARANCES.MIRROR.depth, 0);
  assert.ok(WALL_HUNG.includes("MIRROR"));
  // A bathroom mirror's glass at about eye height over the basin; a full-length one from near the floor.
  assert.ok(MIRROR_BOTTOM > FURNITURE_HEIGHTS.SINK + 200 && MIRROR_BOTTOM <= 1200);
  assert.equal(FURNITURE_HEIGHTS.MIRROR - MIRROR_BOTTOM, 800);
  assert.ok(MIRROR_TALL_BOTTOM <= 350 && MIRROR_TALL_TOP - MIRROR_TALL_BOTTOM >= 1600);

  const wrong = parsePlan(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm TALL=YES"));
  assert.ok(wrong.diagnostics.some((diagnostic) => diagnostic.severity === "error" && /TALL/.test(diagnostic.message)), JSON.stringify(wrong.diagnostics));
  const elsewhere = parsePlan(bathroom("CABINET WALL=Bathroom_BOTTOM OFFSET=0mm WIDTH=600mm TALL=TRUE"));
  assert.ok(elsewhere.diagnostics.some((diagnostic) => diagnostic.severity === "error"), "TALL belongs to MIRROR");
});

test("MIRROR is in the spec, the guide and the core's furniture list", () => {
  assert.match(PLANDL_SPEC, /^- Furniture types: .*\bMIRROR\b/m);
  assert.match(PLANDL_SPEC, /^MIRROR \.\.\. \[TALL=TRUE\]$/m);
  assert.match(PLANDL_SPEC, /^- MIRROR is a mirror on the wall/m);
  assert.match(PLANDL_GUIDE, /^ {2}MIRROR {7}depth {3}25mm/m);
  assert.match(PLANDL_GUIDE, /HANGS_OVER_DOOR/);
  assert.match(PLANDL_GUIDE, /^- Mirrors: /m);
  assert.match(PLANDL_CORE, /^Furniture types: .*\bMIRROR\b/m);
  assert.ok(new TextEncoder().encode(PLANDL_CORE).length <= 15000);
});

test("a mirror hangs over the basin and the bath, and blocks no clearance", () => {
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm")), []);
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Bathroom_RIGHT OFFSET=300mm WIDTH=1m")), []);
  // In the bath's clearance, in front of it: still nothing.
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=1.5m WIDTH=500mm")), []);
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Bathroom_TOP OFFSET=100mm WIDTH=500mm")), []);
});

test("a full-length mirror overlaps whatever stands in front of it, and a mirror overlaps tall furniture", () => {
  const tall = warnings(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=600mm WIDTH=500mm TALL=TRUE"));
  assert.deepEqual(tall.map(([code]) => code), ["FURNITURE_OVERLAP"]);
  assert.match(tall[0][1], /^TALL MIRROR on Bathroom_BOTTOM \(OFFSET 600mm, WIDTH 500mm\) overlaps SINK on Bathroom_BOTTOM/);
  const wardrobe = warnings(bathroom("WARDROBE WALL=Hall_TOP OFFSET=0mm WIDTH=1m DEPTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=500mm WIDTH=500mm"));
  assert.ok(wardrobe.some(([code, message]) => code === "FURNITURE_OVERLAP" && /MIRROR on Hall_TOP .* overlaps WARDROBE/.test(message)), JSON.stringify(wardrobe));
});

test("a mirror in front of a window or across a doorway on its wall warns, with the OFFSETs that clear it", () => {
  const window = warnings(bathroom("MIRROR WALL=Bathroom_TOP OFFSET=1.2m WIDTH=600mm"));
  assert.deepEqual(window.map(([code]) => code), ["HANGS_OVER_WINDOW"]);
  assert.match(window[0][1], /^MIRROR on Bathroom_TOP \(OFFSET 1200mm, WIDTH 600mm\) hangs in front of the window on Bathroom_TOP \(OFFSET 1500mm-2300mm\) for 300mm\. A mirror would cover its glass: move it along the wall clear of it, OFFSET=900mm or OFFSET=2300mm, or hang it on another wall\.$/);

  // The hall door is in the wall the bathroom shares with the hall, at its END: 1.5-2.3m up the bathroom's left wall.
  const door = warnings(bathroom("MIRROR WALL=Bathroom_LEFT OFFSET=1.2m WIDTH=500mm"));
  assert.deepEqual(door.map(([code]) => code), ["HANGS_OVER_DOOR"]);
  assert.match(door[0][1], /^MIRROR on Bathroom_LEFT \(OFFSET 1200mm, WIDTH 500mm\) hangs across the door on Bathroom_LEFT \(OFFSET 1500mm-2300mm\) for 200mm\. Nobody can hang a mirror across a doorway: move it along the wall clear of it, OFFSET=1000mm or OFFSET=2300mm, or hang it on another wall\.$/);
  // From the hall's side of the same wall, too.
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Hall_RIGHT OFFSET=1.6m WIDTH=500mm TALL=TRUE")).map(([code]) => code), ["HANGS_OVER_DOOR"]);
  assert.deepEqual(warnings(bathroom("MIRROR WALL=Bathroom_LEFT OFFSET=500mm WIDTH=900mm")), []);
});

test("a mirror hangs indoors, and fits on its wall", () => {
  const deck = warnings(bathroom("MIRROR WALL=Deck_TOP OFFSET=1m WIDTH=600mm"));
  assert.deepEqual(deck.map(([code]) => code), ["MISPLACED_FIXTURE"]);
  assert.match(deck[0][1], /^MIRROR on Deck_TOP hangs in Deck, a terrace, outdoors\. .* hang it on a wall of a ROOM\.$/);

  const wide = resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=0mm WIDTH=3m"));
  const error = wide.diagnostics.find((diagnostic) => diagnostic.code === "FURNITURE_OUTSIDE_WALL");
  assert.match(error?.message ?? "", /^MIRROR does not fit on Bathroom_BOTTOM at OFFSET 0mm\. Bathroom_BOTTOM is 2900mm long: make WIDTH at most 2900mm with OFFSET 0\.$/);
  const along = resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=2.6m WIDTH=600mm"));
  assert.match(along.diagnostics.find((diagnostic) => diagnostic.code === "FURNITURE_OUTSIDE_WALL")?.message ?? "", /Bathroom_BOTTOM is 2900mm long: make OFFSET at most 2300mm\.$/);
});

test("the plan drawing draws a mirror as hatched glass on the wall, dashed over the basin and solid at full length", () => {
  const svg = renderSvg(resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=300mm WIDTH=500mm TALL=TRUE")));
  const group = (from) => svg.slice(from, svg.indexOf("</g>", from));
  const hung = svg.indexOf('data-furniture="MIRROR"');
  const full = svg.indexOf('data-furniture="MIRROR" data-shape="TALL"');
  assert.ok(hung > svg.lastIndexOf('data-furniture="SINK"'), "drawn over the basin");
  assert.ok(full > 0 && full !== hung);
  assert.match(group(hung), /fill="#dcebf6"/);
  assert.match(group(hung), /stroke-dasharray/);
  assert.equal((group(hung).match(/<line /g) ?? []).length, 4, "a hatch stroke about every 150mm");
  assert.doesNotMatch(group(full), /stroke-dasharray/);
});

test("the 3D model hangs a mirror's frame and glass on the wall, and lists its glass for the reflection", () => {
  const scene = buildScene(resolve(bathroom("MIRROR WALL=Bathroom_BOTTOM OFFSET=500mm WIDTH=600mm", "MIRROR WALL=Hall_TOP OFFSET=300mm WIDTH=500mm TALL=TRUE")));
  const [basin, full] = scene.mirrors;
  assert.equal(scene.mirrors.length, 2);
  // The bathroom's bottom wall faces up the drawing: the glass faces +Y, a few mm short of the mirror's 25mm.
  assert.deepEqual(basin.normal, { x: 0, y: 1 });
  assert.ok(basin.start.y - 50 > 0 && basin.start.y - 50 < 25, JSON.stringify(basin));
  assert.ok(basin.bottom >= MIRROR_BOTTOM && basin.top <= FURNITURE_HEIGHTS.MIRROR);
  assert.ok(full.bottom >= MIRROR_TALL_BOTTOM && full.bottom < 400 && full.top <= MIRROR_TALL_TOP && full.top > 1900);
  assert.deepEqual(full.normal, { x: 0, y: -1 });
  const solid = scene.solids.find((entry) => entry.id === basin.mirror);
  assert.equal(solid.kind, "furniture");
  assert.ok(solid.parts.some((part) => part.material === "mirror"));
  assert.ok(solid.bottom >= MIRROR_BOTTOM - 1 && solid.top <= FURNITURE_HEIGHTS.MIRROR + 1);
});
