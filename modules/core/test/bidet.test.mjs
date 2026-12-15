// node --test modules/core/test/*.test.mjs (after npm run build) — BIDET, a ceramic bidet on its own foot, or hung on its wall with TYPE=WALL_HUNG.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BIDET as FORM,
  attachedParts,
  BIDET_BOTTOM,
  BIDET_TYPES,
  bidetFrame,
  bidetGeometry,
  defaultDepth,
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
const HUNG = `${BIDET} TYPE=WALL_HUNG`;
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

test("BIDET stands on the floor, 570mm deep, and TYPE=WALL_HUNG hangs it in front of its boxed-in frame, 690mm deep in all, unless DEPTH says otherwise", () => {
  const item = bidetOf(bathroom(BIDET));
  assert.deepEqual([item.wall, item.side, item.offset, item.width, item.depth], ["Bath_TOP", "TOP", 1500, 360, 570]);
  assert.deepEqual(box(item.footprint), [1550, 1910, 3780, 4350]);
  assert.equal("bidetType" in item, false);
  // The default may be written out, and is the same bidet.
  const written = bidetOf(bathroom(`${BIDET} TYPE=FLOOR_STANDING`));
  assert.deepEqual([written.depth, "bidetType" in written], [570, false]);
  const hung = bidetOf(bathroom(HUNG));
  assert.deepEqual([hung.bidetType, hung.width, hung.depth, ...box(hung.footprint)], ["WALL_HUNG", 360, 690, 1550, 1910, 3660, 4350]);
  for (const line of [BIDET, HUNG]) assert.equal(bidetOf(bathroom(`${line} DEPTH=640mm`)).depth, 640);
  assert.equal(errors(bathroom("BIDET WALL=Bath_TOP OFFSET=1.5m"))[0][0], "MISSING_PARAMETER");
});

test("plandl infer writes each kind's own depth and keeps its TYPE", () => {
  for (const [type, depth] of [["", 570], [" TYPE=WALL_HUNG", 690]]) {
    const source = bathroom(`${BIDET}${type}`);
    const parsed = parsePlan(source);
    assert.match(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)), new RegExp(`^BIDET WALL=Bath_TOP OFFSET=1\\.5m WIDTH=360mm${type} INFER DEPTH=${depth}mm$`, "m"));
  }
});

test("other names for either kind say what to write", () => {
  for (const name of ["WALL_BIDET", "WALL_HUNG_BIDET", "WALL_MOUNTED_BIDET", "HUNG_BIDET"]) {
    assert.deepEqual(errors(bathroom(BIDET.replace("BIDET", name))), [["UNKNOWN_COMMAND", `Unknown command ${name}. Write BIDET ... TYPE=WALL_HUNG for a bidet hung on its wall.`]]);
  }
  for (const name of ["FLOOR_BIDET", "FLOOR_STANDING_BIDET", "FLOOR_MOUNTED_BIDET", "PEDESTAL_BIDET"]) {
    assert.deepEqual(errors(bathroom(BIDET.replace("BIDET", name))), [["UNKNOWN_COMMAND", `Unknown command ${name}. Write BIDET for a bidet that stands on the floor.`]]);
  }
  assert.match(errors(bathroom(BIDET.replace("BIDET", "BIDETT")))[0][1], /Did you mean BIDET\?$/);
  assert.match(errors(bathroom(`${TOILET} TYPE=BIDET`))[0][1], /A bidet is a piece of its own: write BIDET WALL=\.\.\. OFFSET=\.\.\. WIDTH=360mm beside the TOILET\.$/);
});

test("a wrong TYPE names the right one", () => {
  const says = (type) => {
    const [[code, message]] = errors(bathroom(`${BIDET} TYPE=${type}`));
    assert.equal(code, "INVALID_PARAMETER");
    assert.match(message, /^BIDET TYPE must be FLOOR_STANDING or WALL_HUNG: /);
    return message;
  };
  for (const type of ["WALL_MOUNTED", "HUNG", "WALL", "FLOATING"]) assert.match(says(type), /Write TYPE=WALL_HUNG for a bidet hung on its wall\.$/);
  for (const type of ["PEDESTAL", "FLOOR", "BACK_TO_WALL", "FLOOR_MOUNTED"]) assert.match(says(type), /Write TYPE=FLOOR_STANDING for a bidet that stands on the floor, or leave TYPE out\.$/);
  assert.match(says("WALL_HANG"), /Did you mean WALL_HUNG\?$/);
});

test("the highlighter marks BIDET as furniture", () => {
  assert.match(highlightPlandl(BIDET), /^<span class="kt">BIDET<\/span>/);
  // Its TYPE is coloured as a toilet's is.
  const value = (line, word) => new RegExp(`<span class="(\\w+)">${word}</span>`).exec(highlightPlandl(line))?.[1];
  for (const type of BIDET_TYPES) assert.equal(value(`${BIDET} TYPE=${type}`, type), value(`${TOILET} TYPE=SQUAT`, "SQUAT"));
});

test("their sizes are the makers': 360mm wide, 570 or 150 + 540mm deep, the rim 400mm up, the hung one 100mm clear of the floor", () => {
  assert.deepEqual([FURNITURE_DEFAULT_WIDTHS.BIDET, FURNITURE_DEPTHS.BIDET, defaultDepth("BIDET"), defaultDepth("BIDET", 1, "WALL_HUNG")], [360, 570, 570, 690]);
  assert.deepEqual([FORM.frame, FORM.hungDepth, FORM.hungMin], [{ width: 540, depth: 150, height: 840 }, 540, 480]);
  assert.deepEqual(bidetFrame(360, 690), { a0: -90, a1: 450, depth: 150 });
  assert.deepEqual([furnitureHeight({ type: "BIDET" }), BIDET_BOTTOM, FORM.foot.width, FORM.foot.length], [400, 100, 230, 430]);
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
    ["START", 220, 1330, 1550, 3780, 4350],
    ["END", 220, 1910, 2130, 3780, 4350],
    ["FRONT", 600, 1330, 2130, 3180, 3780]
  ]);
  // A wall-hung one keeps the same, from its own front.
  assert.deepEqual(areas(bathroom(HUNG)), [
    ["START", 220, 1330, 1550, 3660, 4350],
    ["END", 220, 1910, 2130, 3660, 4350],
    ["FRONT", 600, 1330, 2130, 3060, 3660]
  ]);
  assert.deepEqual(areas(bathroom(`${BIDET} CLEARANCE=0`)), []);
});

test("a bidet and a toilet side by side: their clear floors may overlap, the fixtures keep 220mm apart", () => {
  const source = bathroom(BIDET, TOILET);
  for (const line of [BIDET, HUNG]) assert.deepEqual(warnings(bathroom(line, TOILET)), []);
  const [bidet, toilet] = ["BIDET", "TOILET"].map((type) => resolve(source).furniture.find((item) => item.type === type));
  const front = (item) => box(item.clearance.find((clearance) => clearance.where === "FRONT").area);
  assert.ok(front(bidet)[1] > front(toilet)[0], "the two overlap in this plan");

  assert.deepEqual(warnings(bathroom(BIDET, "TOILET WALL=Bath_TOP OFFSET=1.96m WIDTH=500mm")), [[
    "CLEARANCE_BLOCKED",
    "TOILET on Bath_TOP (OFFSET 1960mm, WIDTH 500mm) stands by 0.08 m² in the 220mm clearance beside the high-OFFSET end of BIDET on Bath_TOP (OFFSET 1500mm, WIDTH 360mm). A bidet needs 800mm clear, centred on it, to sit astride it: keep TOILET 220mm away from its side, with TOILET OFFSET at least 2080mm."
  ]]);
  assert.deepEqual(warnings(bathroom(BIDET, "TOILET WALL=Bath_TOP OFFSET=2.08m WIDTH=500mm")), []);
  // The wall-hung one is as strict, and is called by its kind.
  const hung = warnings(bathroom(HUNG, "TOILET WALL=Bath_TOP OFFSET=1.96m WIDTH=500mm"));
  assert.deepEqual(hung.map(([code]) => code), ["CLEARANCE_BLOCKED"]);
  assert.match(hung[0][1], /end of WALL_HUNG BIDET on Bath_TOP .* with TOILET OFFSET at least 2080mm\.$/);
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

test("a wall-hung bidet's frame takes floor: its DEPTH counts it, and nothing stands in it", () => {
  // The ends of the box, 90mm past the bidet on each side.
  assert.deepEqual(attachedParts(bidetOf(bathroom(HUNG))).map(box), [[1460, 1550, 4200, 4350], [1910, 2000, 4200, 4350]]);
  assert.deepEqual(attachedParts(bidetOf(bathroom(BIDET))), []);
  // A DEPTH off a maker's sheet leaves the frame out.
  assert.deepEqual(warnings(bathroom(`${HUNG} DEPTH=540mm`)), [[
    "BIDET_TOO_SHALLOW",
    "WALL_HUNG BIDET on Bath_TOP is 540mm deep, but DEPTH counts the boxed-in frame it hangs on, 150mm, as well as the bidet, at least 480mm. Make DEPTH at least 630mm, or leave it out for the usual 690mm."
  ]]);
  assert.deepEqual(warnings(bathroom(`${HUNG} DEPTH=630mm`)), []);
  assert.deepEqual(warnings(bathroom(`${BIDET} DEPTH=530mm`)), []);
  // A cabinet just clear of the bidet itself stands in the box beside it.
  const beside = (line) => warnings(bathroom(`${line} CLEARANCE=0`, "CABINET WALL=Bath_TOP OFFSET=1.86m WIDTH=600mm DEPTH=400mm CLEARANCE=0")).map(([code]) => code);
  assert.deepEqual(beside(HUNG), ["FURNITURE_OVERLAP"]);
  assert.deepEqual(beside(BIDET), []);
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
  assert.ok(warnings(bathroom(HUNG).replace("TYPE=BATHROOM", "TYPE=WC")).some(([code]) => code === "MISSING_FIXTURE"));
  assert.ok(warnings(bathroom("BIDET WALL=Hall_LEFT OFFSET=500mm WIDTH=360mm TYPE=WALL_HUNG")).some(([code]) => code === "MISPLACED_FIXTURE"));
});

test("it takes its floor: no door swings into it, nothing overlaps it, and it may go under a window but not a tall one", () => {
  const codes = (...lines) => warnings(bathroom(...lines)).map(([code]) => code);
  for (const [line, type] of [[BIDET, ""], [HUNG, " TYPE=WALL_HUNG"]]) {
    assert.ok(codes(`BIDET WALL=Bath_BOTTOM OFFSET=2.3m WIDTH=360mm${type}`).includes("FURNITURE_IN_DOOR_SWING"));
    assert.ok(codes(line, "TOILET WALL=Bath_TOP OFFSET=1.7m WIDTH=500mm").includes("FURNITURE_OVERLAP"));
    assert.deepEqual(codes(line, "WINDOW WALL=Bath_TOP OFFSET=1.4m WIDTH=600mm"), []);
    assert.ok(codes(line, "WINDOW WALL=Bath_TOP OFFSET=1.4m WIDTH=600mm TALL=TRUE").includes("CLEARANCE_BLOCKED"));
  }
});

test("its pipes cannot be in the wall a pocket door slides into", () => {
  for (const type of ["", " TYPE=WALL_HUNG"]) {
    const source = bathroom(`BIDET WALL=Bath_BOTTOM OFFSET=1.3m WIDTH=360mm${type}`).replace("DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END", "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END TYPE=POCKET SLIDE=START");
    const found = warnings(source).filter(([code]) => code === "POCKET_WALL_FIXTURE");
    assert.equal(found.length, 1, JSON.stringify(warnings(source)));
    assert.match(found[0][1], /^(WALL_HUNG )?BIDET on Bath_BOTTOM .* has its pipes in the wall/);
  }
});

test("turned and mirrored plans keep it on its wall, at its size and as clear", () => {
  for (const [line, depth, type] of [[BIDET, 570, undefined], [HUNG, 690, "WALL_HUNG"]]) {
    const source = bathroom(line, TOILET);
    for (const [turns, mirror, side] of [[1, false, "RIGHT"], [2, false, "BOTTOM"], [3, false, "LEFT"], [0, true, "TOP"], [1, true, "RIGHT"]]) {
      const turned = orientSource(source, turns, mirror);
      const item = bidetOf(turned);
      assert.deepEqual([item.side, item.width, item.depth, item.bidetType], [side, 360, depth, type], `${turns} ${mirror}`);
      assert.deepEqual(warnings(turned), []);
    }
  }
  assert.match(orientSource(bathroom(HUNG), 0, true), /^BIDET WALL=Bath_TOP OFFSET=1240mm WIDTH=360mm TYPE=WALL_HUNG/m);
});

test("BIDET is in the spec's core, its furniture section, the clearances and the sources", () => {
  assert.match(PLANDL_CORE, /TOILET, BIDET, SHOWER/);
  assert.ok(new TextEncoder().encode(PLANDL_CORE).length <= 15000);
  assert.match(PLANDL_CORE, /^BIDET \.\.\. \[TYPE=FLOOR_STANDING\|WALL_HUNG\]$/m);
  assert.match(specSection("furniture").text, /^- BIDET is a ceramic bidet on its own foot/m);
  assert.match(specSection("furniture").text, /unless written, is 570mm, or 690mm for a wall-hung one/);
  assert.match(specSection("furniture").text, /least 220mm from a side wall \(CLEARANCE_INTO_WALL\)/);
  assert.match(specSection("clearances").text, /BIDET +600mm +in front and beside it, 800mm wide/);
  assert.match(PLANDL_GUIDE, /^- Bidets: .*A floor-standing one .*Duravit.*A wall-hung one .*Duravit.*NKBA/m);
});

test("the 2D plan draws a round-fronted bowl with its tap and drain, not a toilet", () => {
  const bodies = (svg) => Object.fromEntries([...svg.matchAll(/<g data-furniture="(BIDET|TOILET)" transform="([^"]*)">(.*?)<\/g>/g)].map((match) => [match[1], { transform: match[2], body: match[3] }]));
  const source = bathroom(BIDET, TOILET);
  const drawn = bodies(renderSvg(resolve(source)));
  // The body and the bowl are paths, the drain an ellipse, the tap a bar and a spout.
  const count = (body, tag) => (body.match(new RegExp(`<${tag} `, "g")) ?? []).length;
  // A wall-hung one is the same drawing in front of the box round its frame, 540mm wide and 150mm deep against the wall.
  const svg = renderSvg(resolve(bathroom(`${HUNG} DEPTH=720mm`, TOILET)));
  const hung = /<g data-furniture="BIDET" data-type="WALL_HUNG"[^>]*>(<rect x="-90" y="0" width="540" height="150" [^>]*>)<g transform="translate\(0 150\)">(.*?)<\/g><\/g>/.exec(svg);
  assert.ok(hung, "the box, then the bidet");
  assert.equal(hung[2], drawn.BIDET.body);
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

test("the 3D models: one stands on a narrower foot, the other hangs off the floor; both white ceramic with a metal tap", () => {
  for (const [line, hung, depth] of [[BIDET, false, 570], [HUNG, true, 690]]) {
    for (const [turns, mirror] of [[0, false], [1, false], [2, true]]) {
      const plan = resolve(orientSource(bathroom(line), turns, mirror));
      const item = plan.furniture.find((candidate) => candidate.type === "BIDET");
      const scene = buildScene(plan);
      const solid = scene.solids.find((candidate) => candidate.id === `furniture@${item.location.line}`);
      assert.deepEqual([solid.material, solid.bottom, solid.top], ["sanitary", hung ? BIDET_BOTTOM : 0, 400]);
      const ceramic = solid.parts.filter((part) => part.material === "sanitary");
      assert.equal(Math.min(...ceramic.map((part) => part.bottom)), hung ? BIDET_BOTTOM : 0);
      assert.equal(Math.max(...ceramic.map((part) => part.top)), 400);
      // Only the foot is on the floor: 230mm wide and 430mm out from the wall, under the body, whose underside is 215mm up.
      const down = ceramic.filter((part) => part.bottom < BIDET_BOTTOM);
      assert.equal(down.length, hung ? 0 : 1);
      if (!hung) {
        const [x0, x1, y0, y1] = box(down[0].footprint);
        assert.deepEqual([x1 - x0, y1 - y0].sort((a, b) => a - b), [230, 430]);
        assert.equal(Math.min(...ceramic.filter((part) => part !== down[0]).map((part) => part.bottom)), 215);
      }
      // The tap stands on the ledge, the drain lies in the bowl below the rim.
      const metal = solid.parts.filter((part) => part.material === "metal");
      assert.ok(metal.some((part) => part.bottom === 400 && part.top > 480) && metal.some((part) => part.top < 300));
      // The box round the frame stands on the floor against the wall, under any window; a floor-standing one has none.
      const frame = scene.solids.find((candidate) => candidate.id === `furniture@${item.location.line}:frame`);
      assert.deepEqual(frame && [frame.bottom, frame.top], hung ? [0, 840] : undefined);
      if (hung) {
        const [x0, x1, y0, y1] = box(frame.footprint);
        assert.deepEqual([x1 - x0, y1 - y0].sort((a, b) => a - b), [150, 540]);
        const body = box(solid.footprint);
        assert.deepEqual([body[1] - body[0], body[3] - body[2]].sort((a, b) => a - b), [360, 540]);
      }
      // Everything stays inside the footprint.
      const [x0, x1, y0, y1] = box(item.footprint);
      const [a0, a1, b0, b1] = box(solid.parts.flatMap((part) => part.footprint));
      assert.ok(a0 >= x0 - 1 && a1 <= x1 + 1 && b0 >= y0 - 1 && b1 <= y1 + 1, JSON.stringify([[x0, x1, y0, y1], [a0, a1, b0, b1]]));
    }
    // Walking up the room toward it, you stop in front of it, not under it, where a toilet as deep would stop you too.
    const walk = (piece) => {
      const world = new WalkWorld(buildScene(resolve(bathroom(piece))));
      return world.move({ ...world.start(), x: 1730, y: 2900, z: 0 }, 0, 3000).y;
    };
    assert.ok(walk(line) < 4350 - depth, `stopped at ${walk(line)}`);
    assert.equal(walk(line), walk(`TOILET WALL=Bath_TOP OFFSET=1.5m WIDTH=360mm DEPTH=${depth}mm`));
  }
});
