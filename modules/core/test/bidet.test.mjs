// node --test modules/core/test/*.test.mjs (after npm run build) — BIDET, a ceramic bidet hung on the bathroom wall.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BIDET_BOTTOM,
  bidetGeometry,
  FURNITURE_CLEARANCES,
  FURNITURE_DEFAULT_WIDTHS,
  FURNITURE_DEPTHS,
  furnitureHeight,
  highlightPlandl,
  inferSource,
  orientSource,
  parsePlan,
  PLANDL_CORE,
  PLANDL_GUIDE,
  resolvePlan,
  specSection,
  WALL_HUNG
} from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A bathroom 3.1 x 2.7m inside, its inner faces at x 50 to 3150 and y 1650 to 4350, entered from a hall below it. */
const bathroom = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[3.2m] LINES_Y=[1.6m,4.4m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER",
  "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END",
  "SHOWER WALL=Bath_LEFT OFFSET=0mm WIDTH=900mm",
  "SINK WALL=Bath_LEFT OFFSET=1.9m WIDTH=600mm DEPTH=450mm",
  ...lines
].join("\n") + "\n";

const BIDET = "BIDET WALL=Bath_TOP OFFSET=1.5m WIDTH=360mm";
const TOILET = "TOILET WALL=Bath_TOP OFFSET=2.2m WIDTH=500mm";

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
const bidetOf = (source) => resolve(source).furniture.find((item) => item.type === "BIDET");

const box = (points) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round);
};

test("BIDET parses as any piece on a wall, 540mm deep unless DEPTH says otherwise", () => {
  const item = bidetOf(bathroom(BIDET));
  assert.deepEqual([item.wall, item.side, item.offset, item.width, item.depth], ["Bath_TOP", "TOP", 1500, 360, 540]);
  assert.deepEqual(box(item.footprint), [1550, 1910, 3810, 4350]);
  assert.equal(bidetOf(bathroom(`${BIDET} DEPTH=560mm`)).depth, 560);
  assert.equal(errors(bathroom("BIDET WALL=Bath_TOP OFFSET=1.5m"))[0][0], "MISSING_PARAMETER");
  // It always hangs on the wall, so it takes no TYPE.
  assert.equal(errors(bathroom(`${BIDET} TYPE=WALL_HUNG`))[0][0], "UNKNOWN_PARAMETER");
  // plandl infer leaves it alone.
  const source = bathroom(BIDET);
  const parsed = parsePlan(source);
  assert.match(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)), /^BIDET WALL=Bath_TOP OFFSET=1\.5m WIDTH=360mm/m);
});

test("other names for it, and a toilet's TYPE=BIDET, say to write BIDET", () => {
  for (const name of ["WALL_BIDET", "WALL_HUNG_BIDET", "WALL_MOUNTED_BIDET", "HUNG_BIDET"]) {
    assert.deepEqual(errors(bathroom(BIDET.replace("BIDET", name))), [["UNKNOWN_COMMAND", `Unknown command ${name}. Write BIDET: a BIDET always hangs on its wall.`]]);
  }
  assert.match(errors(bathroom(BIDET.replace("BIDET", "BIDETT")))[0][1], /Did you mean BIDET\?$/);
  assert.match(errors(bathroom(`${TOILET} TYPE=BIDET`))[0][1], /A bidet is a piece of its own: write BIDET WALL=\.\.\. OFFSET=\.\.\. WIDTH=360mm beside the TOILET\.$/);
});

test("the highlighter marks BIDET as furniture", () => {
  assert.match(highlightPlandl(BIDET), /^<span class="kt">BIDET<\/span>/);
});

test("its sizes are the makers': 360 x 540mm, its rim 400mm up, 100mm clear of the floor", () => {
  assert.deepEqual([FURNITURE_DEFAULT_WIDTHS.BIDET, FURNITURE_DEPTHS.BIDET, furnitureHeight({ type: "BIDET" }), BIDET_BOTTOM], [360, 540, 400, 100]);
  const geometry = bidetGeometry(360, 540);
  assert.deepEqual(geometry, { front: 360, bowl: { a0: 40, d0: 150, a1: 320, d1: 500, front: 360 }, tap: 70, drain: 220 });
  // Hung low, it takes its floor: it is not one of the pieces that hang over others.
  assert.equal(WALL_HUNG.includes("BIDET"), false);
});

test("it keeps 800mm clear, centred, from its wall to 600mm in front of it", () => {
  const { depth, minWidth, beside } = FURNITURE_CLEARANCES.BIDET;
  assert.deepEqual([depth, minWidth, beside], [600, 800, true]);
  // At least what US code asks from its centreline (381mm) and in front (533mm).
  assert.ok(minWidth / 2 >= 381 && depth >= 533);
  const areas = (source) => bidetOf(source).clearance.map((clearance) => [clearance.where, clearance.depth, ...box(clearance.area)]);
  assert.deepEqual(areas(bathroom(BIDET)), [
    ["START", 220, 1330, 1550, 3810, 4350],
    ["END", 220, 1910, 2130, 3810, 4350],
    ["FRONT", 600, 1330, 2130, 3210, 3810]
  ]);
  assert.deepEqual(areas(bathroom(`${BIDET} CLEARANCE=0`)), []);
});

test("a bidet and a toilet side by side: their clear floors may overlap, the fixtures keep 220mm apart", () => {
  const source = bathroom(BIDET, TOILET);
  assert.deepEqual(warnings(source), []);
  const [bidet, toilet] = ["BIDET", "TOILET"].map((type) => resolve(source).furniture.find((item) => item.type === type));
  const front = (item) => box(item.clearance.find((clearance) => clearance.where === "FRONT").area);
  assert.ok(front(bidet)[1] > front(toilet)[0], "the two overlap in this plan");

  assert.deepEqual(warnings(bathroom(BIDET, "TOILET WALL=Bath_TOP OFFSET=1.96m WIDTH=500mm")), [[
    "CLEARANCE_BLOCKED",
    "TOILET on Bath_TOP (OFFSET 1960mm, WIDTH 500mm) stands by 0.08 m² in the 220mm clearance beside the high-OFFSET end of BIDET on Bath_TOP (OFFSET 1500mm, WIDTH 360mm). A bidet needs 800mm clear, centred on it, to sit astride it: keep TOILET 220mm away from its side, with TOILET OFFSET at least 2080mm."
  ]]);
  assert.deepEqual(warnings(bathroom(BIDET, "TOILET WALL=Bath_TOP OFFSET=2.08m WIDTH=500mm")), []);
  // The other way round, the bidet is the one to move along.
  const swapped = warnings(bathroom("TOILET WALL=Bath_TOP OFFSET=1.2m WIDTH=500mm", "BIDET WALL=Bath_TOP OFFSET=1.8m WIDTH=360mm"));
  assert.deepEqual(swapped.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(swapped[0][1], /beside the low-OFFSET end of BIDET .* with BIDET OFFSET at least 1920mm\.$/);
  assert.deepEqual(warnings(bathroom("TOILET WALL=Bath_TOP OFFSET=1.2m WIDTH=500mm", "BIDET WALL=Bath_TOP OFFSET=1.92m WIDTH=360mm")), []);
});

test("a piece on another wall in the floor beside it is told how far away to stay", () => {
  const found = warnings(bathroom("BIDET WALL=Bath_TOP OFFSET=2.5m WIDTH=360mm", "WASHER WALL=Bath_RIGHT OFFSET=2.1m WIDTH=600mm DEPTH=200mm CLEARANCE=0")).filter(([code]) => code === "CLEARANCE_BLOCKED");
  assert.equal(found.length, 1, JSON.stringify(found));
  assert.match(found[0][1], /^WASHER on Bath_RIGHT .* keep WASHER 220mm away from its side\.$/);
});

test("a side wall in its floor gives the OFFSET that clears it", () => {
  assert.deepEqual(warnings(bathroom("BIDET WALL=Bath_TOP OFFSET=2.7m WIDTH=360mm")), [[
    "CLEARANCE_INTO_WALL",
    "BIDET on Bath_TOP (OFFSET 2700mm, WIDTH 360mm) needs 220mm clear beside its high-OFFSET end, but a wall is 40mm away. A bidet needs room on both sides to sit astride it, 800mm wide in all, centred on it: make OFFSET at most 2520mm."
  ]]);
  assert.deepEqual(warnings(bathroom("BIDET WALL=Bath_TOP OFFSET=2.52m WIDTH=360mm")), []);
});

test("it goes in a wet room, is never needed, and is not the toilet a WC needs", () => {
  const hall = warnings(bathroom("BIDET WALL=Hall_LEFT OFFSET=500mm WIDTH=360mm"));
  assert.ok(hall.some(([code, message]) => code === "MISPLACED_FIXTURE" && message === "BIDET on Hall_LEFT stands in Hall (CIRCULATION)."), JSON.stringify(hall));
  assert.deepEqual(warnings(bathroom()), []);
  const wc = warnings(bathroom(BIDET).replace("TYPE=BATHROOM", "TYPE=WC"));
  assert.ok(wc.some(([code, message]) => code === "MISSING_FIXTURE" && /needs TOILET/.test(message)), JSON.stringify(wc));
  assert.deepEqual(warnings(bathroom(BIDET, TOILET).replace("TYPE=BATHROOM", "TYPE=WC")), []);
});

test("it takes its floor: no door swings into it, nothing overlaps it, and it may hang under a window but not a tall one", () => {
  const codes = (...lines) => warnings(bathroom(...lines)).map(([code]) => code);
  assert.ok(codes("BIDET WALL=Bath_BOTTOM OFFSET=2.3m WIDTH=360mm").includes("FURNITURE_IN_DOOR_SWING"));
  assert.ok(codes(BIDET, "TOILET WALL=Bath_TOP OFFSET=1.7m WIDTH=500mm").includes("FURNITURE_OVERLAP"));
  assert.deepEqual(codes(BIDET, "WINDOW WALL=Bath_TOP OFFSET=1.4m WIDTH=600mm"), []);
  assert.ok(codes(BIDET, "WINDOW WALL=Bath_TOP OFFSET=1.4m WIDTH=600mm TALL=TRUE").includes("CLEARANCE_BLOCKED"));
});

test("its pipes cannot be in the wall a pocket door slides into", () => {
  const source = bathroom("BIDET WALL=Bath_BOTTOM OFFSET=1.3m WIDTH=360mm").replace("DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END", "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END TYPE=POCKET SLIDE=START");
  const found = warnings(source).filter(([code]) => code === "POCKET_WALL_FIXTURE");
  assert.equal(found.length, 1, JSON.stringify(warnings(source)));
  assert.match(found[0][1], /^BIDET on Bath_BOTTOM .* has its pipes in the wall/);
});

test("turned and mirrored plans keep it on its wall, at its size and as clear", () => {
  const source = bathroom(BIDET, TOILET);
  for (const [turns, mirror, side] of [[1, false, "RIGHT"], [2, false, "BOTTOM"], [3, false, "LEFT"], [0, true, "TOP"], [1, true, "RIGHT"]]) {
    const turned = orientSource(source, turns, mirror);
    const item = bidetOf(turned);
    assert.deepEqual([item.side, item.width, item.depth], [side, 360, 540], `${turns} ${mirror}`);
    assert.deepEqual(warnings(turned), []);
  }
  assert.match(orientSource(source, 0, true), /^BIDET WALL=Bath_TOP OFFSET=1240mm WIDTH=360mm/m);
});

test("BIDET is in the spec's core, its furniture section, the clearances and the sources", () => {
  assert.match(PLANDL_CORE, /TOILET, BIDET, SHOWER/);
  assert.ok(new TextEncoder().encode(PLANDL_CORE).length <= 15000);
  assert.match(specSection("furniture").text, /^- BIDET is a ceramic bidet hung on the bathroom wall/m);
  assert.match(specSection("furniture").text, /least 220mm from a side wall \(CLEARANCE_INTO_WALL\)/);
  assert.match(specSection("clearances").text, /BIDET +600mm +in front and beside it, 800mm wide/);
  assert.match(PLANDL_GUIDE, /^- Bidets: a wall-hung bidet .*Duravit.*NKBA/m);
});

test("the 2D plan draws a round-fronted bowl with its tap and drain, not a toilet", () => {
  const bodies = (svg) => Object.fromEntries([...svg.matchAll(/<g data-furniture="(BIDET|TOILET)" transform="([^"]*)">(.*?)<\/g>/g)].map((match) => [match[1], { transform: match[2], body: match[3] }]));
  const source = bathroom(BIDET, TOILET);
  const drawn = bodies(renderSvg(resolve(source)));
  // The body and the bowl are paths, the drain an ellipse, the tap a bar and a spout.
  const count = (body, tag) => (body.match(new RegExp(`<${tag} `, "g")) ?? []).length;
  assert.deepEqual(["path", "ellipse", "line", "rect"].map((tag) => count(drawn.BIDET.body, tag)), [2, 1, 2, 0]);
  // A toilet's cistern is a box.
  assert.equal(count(drawn.TOILET.body, "rect"), 1);
  // Drawn in its own frame, so units change nothing in it, and turning or mirroring only its place and direction.
  assert.equal(bodies(renderSvg(resolve(source), { units: "us" })).BIDET.body, drawn.BIDET.body);
  for (const [turns, mirror] of [[1, false], [0, true]]) {
    const turned = bodies(renderSvg(resolve(orientSource(source, turns, mirror)))).BIDET;
    assert.equal(turned.body, drawn.BIDET.body);
    assert.notEqual(turned.transform, drawn.BIDET.transform);
  }
});

test("the 3D model hangs off the floor, in white ceramic with a metal tap, and stops a walker", () => {
  for (const [turns, mirror] of [[0, false], [1, false], [2, true]]) {
    const plan = resolve(orientSource(bathroom(BIDET), turns, mirror));
    const item = plan.furniture.find((candidate) => candidate.type === "BIDET");
    const scene = buildScene(plan);
    const solid = scene.solids.find((candidate) => candidate.id === `furniture@${item.location.line}`);
    assert.deepEqual([solid.material, solid.bottom, solid.top], ["sanitary", BIDET_BOTTOM, 400]);
    const ceramic = solid.parts.filter((part) => part.material === "sanitary");
    assert.equal(Math.min(...ceramic.map((part) => part.bottom)), BIDET_BOTTOM);
    assert.equal(Math.max(...ceramic.map((part) => part.top)), 400);
    // The tap stands on the ledge, the drain lies in the bowl below the rim.
    const metal = solid.parts.filter((part) => part.material === "metal");
    assert.ok(metal.some((part) => part.bottom === 400 && part.top > 480) && metal.some((part) => part.top < 300));
    // Everything stays inside the footprint.
    const [x0, x1, y0, y1] = box(item.footprint);
    const [a0, a1, b0, b1] = box(solid.parts.flatMap((part) => part.footprint));
    assert.ok(a0 >= x0 - 1 && a1 <= x1 + 1 && b0 >= y0 - 1 && b1 <= y1 + 1, JSON.stringify([[x0, x1, y0, y1], [a0, a1, b0, b1]]));
  }
  // Walking up the room toward it, you stop in front of it, not under it, where a toilet as deep would stop you too.
  const walk = (line) => {
    const world = new WalkWorld(buildScene(resolve(bathroom(line))));
    return world.move({ ...world.start(), x: 1730, y: 2900, z: 0 }, 0, 3000).y;
  };
  assert.ok(walk(BIDET) < 3810, `stopped at ${walk(BIDET)}`);
  assert.equal(walk(BIDET), walk("TOILET WALL=Bath_TOP OFFSET=1.5m WIDTH=360mm DEPTH=540mm"));
});
