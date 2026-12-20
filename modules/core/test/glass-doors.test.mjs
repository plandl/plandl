// node --test modules/core/test/*.test.mjs (after npm run build) — GLASS=TRUE on a DOOR, a DOOR set into a WINDOW,
// WINDOW TALL=CEILING, and doors over a drop.
import assert from "node:assert/strict";
import { test } from "node:test";
import { glassSpans, highlightPlandl, inferSource, openingHeights, orientSource, parseLines, resolvePlan, slidingLeaves, tokenizePlandl, windowGlass } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const ENTRANCE = "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END";
const bare = (...lines) => ["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", ...lines].join("\n") + "\n";
const plan = (...lines) => bare(ENTRANCE, ...lines);

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => diagnostic.message);
function found(source, code) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
}
const codes = (source) => resolve(source).diagnostics.map((diagnostic) => diagnostic.code);
const openingOn = (source, type, wall = "Living_TOP") => resolve(source).openings.find((opening) => opening.type === type && opening.wall === wall);
const near = (actual, expected) => {
  assert.equal(actual.length, expected.length, JSON.stringify(actual));
  actual.forEach((span, k) => span.forEach((value, i) => assert.ok(Math.abs(value - expected[k][i]) < 0.01, JSON.stringify(actual))));
};

test("GLASS=TRUE goes on every door but a garage door", () => {
  for (const type of ["", "LEAVES=2", "TYPE=SLIDING"]) {
    const source = plan(`DOOR WALL=Living_TOP OFFSET=2m WIDTH=1.2m ${type} GLASS=TRUE`);
    assert.deepEqual(errors(source), []);
    assert.equal(openingOn(source, "DOOR").glass, true, type);
  }
  assert.equal("glass" in openingOn(plan("DOOR WALL=Living_TOP OFFSET=2m WIDTH=1m GLASS=FALSE"), "DOOR"), false);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=2m WIDTH=2.5m TYPE=SECTIONAL GLASS=TRUE"))[0], /garage door.*takes no GLASS.*Remove GLASS/);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=2m WIDTH=1m GLASS=YES"))[0], /TRUE or FALSE/);
});

test("what is written on the wrong line, or as a door's TYPE, is told where it goes", () => {
  assert.match(errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=1m GLASS=TRUE"))[0], /GLASS=TRUE goes on a DOOR/);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m CURTAINS=TRUE"))[0], /Curtains hang on a WINDOW.*The DOOR is set into it/);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m TALL=TRUE"))[0], /A DOOR keeps its height, 2100mm.*TALL=CEILING/);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m TYPE=GLASS")).join(" "), /GLASS=TRUE/);
  assert.match(errors(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=1.6m TYPE=FRENCH")).join(" "), /LEAVES=2 GLASS=TRUE/);
});

test("the highlighter knows GLASS and CEILING", () => {
  const kinds = (source) => tokenizePlandl(source).filter(({ kind }) => kind !== "text" && kind !== "punctuation").map(({ kind, text }) => `${kind}:${text}`);
  assert.deepEqual(kinds('"window:1":{"tall":"ceiling"}'), ["keyword:window", "name:1", 'attribute:"tall"', 'constant:"ceiling"']);
  assert.deepEqual(kinds('"door:1":{"glass":true}'), ["keyword:door", "name:1", 'attribute:"glass"', "constant:true"]);
  assert.ok(highlightPlandl('"door:1":{"glass":true}').includes("glass"));
});

test("TALL=CEILING glass runs from the floor to the ceiling, over the doors' heads", () => {
  const window = openingOn(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=CEILING"), "WINDOW");
  assert.deepEqual([window.tall, window.ceiling], [true, true]);
  const heights = openingHeights(3000);
  assert.deepEqual(windowGlass(window, heights), { sill: 0, head: 2750 });
  assert.equal(heights.door, 2100);
  assert.deepEqual(windowGlass({ tall: true }, heights), { sill: 0, head: 2100 });
});

test("a door inside a window is set into it, by its place alone, and the glass goes on beside it", () => {
  for (const window of ["", "TALL=TRUE", "TALL=CEILING"]) {
    const lines = [`WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m ${window}`, "DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE"];
    // The order of the two lines does not matter.
    for (const source of [plan(...lines), plan(...lines.reverse())]) {
      assert.deepEqual(codes(source), [], window);
      const glass = openingOn(source, "WINDOW");
      assert.equal(openingOn(source, "DOOR").inWindow, glass.location.line);
      near(glassSpans(glass), [[0, 500], [1500, 3000]]);
    }
  }
  // At one end, filling it, and two doors.
  near(glassSpans(openingOn(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m"), "WINDOW")), [[1000, 3000]]);
  near(glassSpans(openingOn(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=1m TALL=CEILING", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m"), "WINDOW")), []);
  const two = plan("WINDOW WALL=Living_TOP OFFSET=500mm WIDTH=4m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=700mm WIDTH=1m", "DOOR WALL=Living_TOP OFFSET=3m WIDTH=1m GLASS=TRUE");
  assert.deepEqual(codes(two), []);
  near(glassSpans(openingOn(two, "WINDOW")), [[0, 200], [1200, 2500], [3500, 4000]]);
});

test("a door named from the terrace is set into the window named from the room", () => {
  const source = ["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m,7m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "TERRACE NAME=Terrace X=[0,1] Y=[1,2]", ENTRANCE,
    "WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR BETWEEN=[Terrace,Living] WIDTH=1m AT=CENTER GLASS=TRUE"].join("\n") + "\n";
  assert.deepEqual(codes(source), []);
  const resolved = resolve(source);
  assert.equal(resolved.openings.find((opening) => opening.type === "WINDOW").doors.length, 1);
  assert.ok(resolved.connections.some(({ rooms }) => rooms.includes("Terrace") && rooms.includes("Living")));
});

test("a door that sticks out of a window overlaps it, and the warning gives the numbers that fit it", () => {
  const window = "WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE";
  const [high] = found(plan(window, "DOOR WALL=Living_TOP OFFSET=2.5m WIDTH=1m"), "OPENINGS_OVERLAP");
  assert.match(high, /by 500mm\. It sticks 500mm out of the window's right end\. To set it into the window, write OFFSET=2000mm, or WIDTH=2500mm on the window; to stand it beside the window, OFFSET=3000mm\./);
  assert.deepEqual(codes(plan(window, "DOOR WALL=Living_TOP OFFSET=2m WIDTH=1m")), []);
  assert.deepEqual(codes(plan(window.replace("WIDTH=2m", "WIDTH=2500mm"), "DOOR WALL=Living_TOP OFFSET=2.5m WIDTH=1m")), []);
  const [low] = found(plan(window, "DOOR WALL=Living_TOP OFFSET=700mm WIDTH=1m"), "OPENINGS_OVERLAP");
  assert.match(low, /300mm out of the window's left end.*write OFFSET=1000mm, or WIDTH=2300mm and OFFSET=700mm on the window/);
  // Two doors in one window still may not overlap each other.
  assert.equal(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m", "DOOR WALL=Living_TOP OFFSET=1.8m WIDTH=1m"), "OPENINGS_OVERLAP").length, 1);
});

test("a window's clearance is kept only in front of the glass beside its door", () => {
  const source = plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m OPENING=OUTWARD");
  const spans = openingOn(source, "WINDOW").clearance.map(({ area }) => [Math.min(...area.map(({ x }) => x)), Math.max(...area.map(({ x }) => x))]);
  near(spans, [[1150, 1650], [2650, 4150]].map((span) => span.map((x) => x - 1150 + openingOn(source, "WINDOW").start.x)));
  // A sofa in front of the glass is still in the way.
  assert.match(found(source + "SOFA WALL=Living_TOP OFFSET=2.6m WIDTH=1.4m DEPTH=900mm\n", "CLEARANCE_BLOCKED")[0], /The sofa in Living stands in front of the tall window\./);
});

test("a glass door in an outer wall is a room's daylight; a solid or an inner one is not", () => {
  assert.match(found(plan(), "NO_WINDOW")[0], /Or write GLASS=TRUE on its door on Living_BOTTOM\./);
  assert.deepEqual(found(bare(ENTRANCE + " GLASS=TRUE"), "NO_WINDOW"), []);
  const inner = ["VERSION 1.0", "GRID LINES_X=[4m,8m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m GLASS=TRUE", "DOOR BETWEEN=[Hall,Living] WIDTH=900mm GLASS=TRUE"].join("\n") + "\n";
  assert.equal(found(inner, "NO_WINDOW").length, 1);
  // From the terrace's side of the wall too.
  const terrace = ["VERSION 1.0", "GRID LINES_X=[6m] LINES_Y=[4m,7m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "TERRACE NAME=Terrace X=[0,1] Y=[1,2]", ENTRANCE, "DOOR WALL=Terrace_BOTTOM OFFSET=1m WIDTH=1m GLASS=TRUE"].join("\n") + "\n";
  assert.deepEqual(found(terrace, "NO_WINDOW"), []);
});

test("a sliding door in a tall window runs in its frame, beside the glass; else along the wall", () => {
  const door = "DOOR WALL=Living_TOP OFFSET=500mm WIDTH=1.5m TYPE=SLIDING GLASS=TRUE";
  const framed = plan("WINDOW WALL=Living_TOP OFFSET=500mm WIDTH=3m TALL=TRUE", door);
  assert.deepEqual(codes(framed), []);
  const leaf = openingOn(framed, "DOOR");
  assert.equal(leaf.slide.inFrame, true);
  const [from, to] = slidingLeaves(leaf)[0].across;
  assert.ok(from > -leaf.faces.outside && to < leaf.faces.inside, "inside the wall");
  // Furniture on the wall's face is not in its way there, as it is of a leaf on the wall.
  const shelf = "TV_STAND WALL=Living_TOP OFFSET=2.1m WIDTH=1m";
  assert.deepEqual(found(framed + shelf + "\n", "SLIDING_DOOR_BLOCKED"), []);
  assert.equal(found(plan(door, shelf), "SLIDING_DOOR_BLOCKED").length, 1);
  // A window with a sill, or one too short for the leaf, leaves it on the wall's face.
  for (const window of ["WIDTH=3m", "WIDTH=2.4m TALL=TRUE"]) assert.equal("inFrame" in openingOn(plan(`WINDOW WALL=Living_TOP OFFSET=500mm ${window}`, door), "DOOR").slide, false, window);
});

test("a pocket door has no wall to slide into in a window", () => {
  const [message] = found(plan("WINDOW WALL=Living_TOP OFFSET=500mm WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=900mm TYPE=POCKET"), "SLIDING_DOOR_NO_WALL");
  assert.match(message, /Write TYPE=SLIDING, whose leaf runs along the glass/);
});

const upstairs = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,7m] LINES_Y=[4m]",
  "STOREY NAME=Ground", "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm GLASS=TRUE",
  "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]", "TERRACE NAME=Balcony X=[1,2] Y=[0,1]", ...lines].join("\n") + "\n";

test("upstairs, a door with no floor outside is no way in and gets a guard; onto a balcony it is a door", () => {
  const source = upstairs("DOOR WALL=Bedroom_TOP OFFSET=1m WIDTH=1.4m LEAVES=2 GLASS=TRUE", "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm GLASS=TRUE");
  const resolved = resolve(source);
  const [juliet, balcony] = resolved.openings.filter((opening) => opening.storey === "Upper" && opening.type === "DOOR" && !opening.inferred);
  assert.equal(juliet.drop, true);
  assert.equal("drop" in balcony, false);
  assert.ok(!resolved.connections.some(({ rooms }) => rooms.includes("OUTSIDE") && rooms.includes("Bedroom")));
  assert.ok(resolved.connections.some(({ rooms }) => rooms.includes("Balcony") && rooms.includes("Bedroom")));
  assert.deepEqual(found(source, "DOOR_OVER_DROP"), []);
  // It gives daylight all the same.
  assert.deepEqual(found(upstairs("DOOR WALL=Bedroom_TOP OFFSET=1m WIDTH=1.4m LEAVES=2 GLASS=TRUE"), "NO_WINDOW"), []);
  const [out] = found(upstairs("DOOR WALL=Bedroom_TOP OFFSET=1m WIDTH=1m OPENING=OUTWARD"), "DOOR_OVER_DROP");
  assert.match(out, /opens outward over a drop: there is no floor outside it on Upper.*in the way of its leaf\. Write OPENING=INWARD/);
  // Downstairs the same door is an entrance.
  assert.equal("drop" in openingOn(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m"), "DOOR"), false);
});

test("the old French window is told the lines to write instead, and they check clean", () => {
  const [pair] = found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD CURTAINS=TRUE"), "FRENCH_WINDOW_REPLACED");
  const lines = /write two: (WINDOW .*) and (DOOR .*)\. A door is a way out, so keep its landing clear: 800mm deep on both sides, and 950mm where its leaves swing\.$/.exec(pair);
  assert.ok(lines, pair);
  assert.equal(lines[1], "WINDOW WALL=Living_TOP OFFSET=1000mm WIDTH=2000mm TALL=TRUE CURTAINS=TRUE");
  assert.equal(lines[2], "DOOR WALL=Living_TOP OFFSET=1000mm WIDTH=2000mm LEAVES=2 GLASS=TRUE");
  assert.deepEqual(codes(plan(lines[1], lines[2])), []);
  const [one] = found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=OUTWARD LEAVES=1 HINGE=RIGHT"), "FRENCH_WINDOW_REPLACED");
  assert.match(one, /write DOOR WALL=Living_TOP OFFSET=1000mm WIDTH=900mm HINGE=RIGHT OPENING=OUTWARD GLASS=TRUE\./);
  assert.equal(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE"), "FRENCH_WINDOW_REPLACED").length, 0);
});

test("turned and mirrored, the door stays in its window and keeps GLASS and CEILING", () => {
  const source = plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=CEILING", "DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE", "DOOR WALL=Living_LEFT OFFSET=1m WIDTH=1m GLASS=TRUE");
  for (const [rotate, mirror] of [[90, false], [180, false], [270, true], [0, true]]) {
    const turned = orientSource(source, rotate, mirror);
    assert.match(turned, /TALL=CEILING/);
    assert.equal(turned.match(/GLASS=TRUE/g).length, 2);
    assert.deepEqual(codes(turned), [], `${rotate} ${mirror}`);
    const widths = glassSpans(resolve(turned).openings.find((opening) => opening.type === "WINDOW")).map(([a, b]) => Math.round(b - a)).sort((a, b) => a - b);
    assert.deepEqual(widths, [500, 1500]);
  }
});

test("infer keeps the door's own parameters and writes a sliding one's SLIDE", () => {
  const source = plan("WINDOW WALL=Living_TOP OFFSET=500mm WIDTH=3m TALL=CEILING", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP AT=CENTER WIDTH=1.5m TYPE=SLIDING GLASS=TRUE");
  const { document, diagnostics } = parseLines(source);
  const text = inferSource(source, document, resolvePlan(document, diagnostics));
  assert.match(text, /WINDOW WALL=Living_TOP OFFSET=500mm WIDTH=3m TALL=CEILING\n/);
  assert.match(text, /DOOR BETWEEN=\[OUTSIDE,Living\] SIDE=TOP AT=CENTER WIDTH=1.5m TYPE=SLIDING GLASS=TRUE INFER WALL=Living_TOP .*SLIDE=/);
  assert.deepEqual(errors(text), []);
});

test("the drawing shows glass leaves in the window blue and a window only beside its door", () => {
  const svg = (...lines) => renderSvg(resolve(plan(...lines)));
  const blue = /fill="#3182ce" stroke="none"/g;
  const solid = svg("DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m");
  const glass = svg("DOOR WALL=Living_TOP OFFSET=1.5m WIDTH=1m GLASS=TRUE");
  assert.equal((solid.match(blue) ?? []).length, 0);
  assert.equal((glass.match(blue) ?? []).length, 1);
  assert.equal((glass.match(/stroke="#3182ce"[^>]*stroke-dasharray="40 30"/g) ?? []).length, 1, "its swing");
  // Jamb for jamb and leaf for leaf, only the colour differs.
  assert.equal(glass.replaceAll("#3182ce", "#2f855a"), solid.replaceAll("#3182ce", "#2f855a"));
  // The doubled glass of a tall window, two lines for each stretch.
  const panes = (text) => (text.match(/stroke="#3182ce" stroke-width="18"/g) ?? []).length;
  const whole = panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE"));
  assert.ok(whole > 0);
  assert.equal(panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=2m WIDTH=1m")), 2 * whole);
  assert.equal(panes(svg("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m TALL=TRUE", "DOOR WALL=Living_TOP OFFSET=1m WIDTH=1m")), whole);
});
