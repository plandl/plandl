// node --test modules/core/test/*.test.mjs (after npm run build) — DESK TYPE=VANITY, a make-up desk with its own mirror.
import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultDepth, DESK_TYPES, FURNITURE_HEIGHTS, highlightPlandl, inferSource, parseLines, PLANDL_CORE, PLANDL_GUIDE, PLANDL_SPEC, resolvePlan, specSection, VANITY_DESK, vanityMirror } from "@plandl/core/internal";

/** A room 5.9 x 3.9m inside, its inner faces at x 50 to 5950 and y 50 to 3950, with a window 2 to 3.2m along its top wall. */
const room = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[6m] LINES_Y=[4m]",
  "ROOM NAME=Bedroom X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Bedroom] SIDE=BOTTOM WIDTH=900mm AT=END",
  "WINDOW WALL=Bedroom_TOP OFFSET=2m WIDTH=1.2m",
  ...lines
].join("\n") + "\n";

const PLAIN = "DESK WALL=Bedroom_TOP OFFSET=4m WIDTH=1m DEPTH=450mm";
const VANITY = "DESK WALL=Bedroom_TOP OFFSET=4m WIDTH=1m TYPE=VANITY";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
function warnings(source) {
  const { diagnostics } = resolve(source);
  assert.deepEqual(diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return diagnostics.map((diagnostic) => [diagnostic.code, diagnostic.message]);
}
const deskOf = (source) => resolve(source).furniture.find((item) => item.type === "DESK");

test("TYPE=VANITY is 450mm deep unless DEPTH says otherwise, and a desk without TYPE is unchanged", () => {
  const item = deskOf(room(VANITY));
  assert.deepEqual([item.deskType, item.width, item.depth, item.clearance.map(({ where, depth }) => [where, depth])], ["VANITY", 1000, 450, [["FRONT", 900]]]);
  assert.equal(deskOf(room(`${VANITY} DEPTH=500mm`)).depth, 500);
  assert.deepEqual([defaultDepth("DESK"), defaultDepth("DESK", 1, { deskType: "VANITY" })], [600, VANITY_DESK.depth]);
  const plain = deskOf(room("DESK WALL=Bedroom_TOP OFFSET=4m WIDTH=1m"));
  assert.deepEqual(["deskType" in plain, plain.depth], [false, 600]);
  assert.deepEqual(DESK_TYPES, ["VANITY"]);
});

test("the mirror stands in the middle of the desk's back, 400mm wide or 60% of a narrow desk, under a wall unit", () => {
  assert.deepEqual(vanityMirror(1000), { a0: 300, a1: 700, d: 25 });
  assert.deepEqual(vanityMirror(600), { a0: 120, a1: 480, d: 25 });
  const { bottom, top } = VANITY_DESK.mirror;
  assert.ok(bottom - FURNITURE_HEIGHTS.DESK >= 150 && bottom - FURNITURE_HEIGHTS.DESK <= 250, "clear of what stands on the desk");
  assert.ok((bottom + top) / 2 >= 1150 && (bottom + top) / 2 <= 1250, "its middle at a seated person's eyes");
});

test("a wrong TYPE, and other names for a vanity desk, say what to write", () => {
  const says = (type) => {
    const [[code, message]] = errors(room(`${PLAIN} TYPE=${type}`));
    assert.equal(code, "INVALID_PARAMETER");
    assert.match(message, /^DESK TYPE takes one value, VANITY: a small desk with its own mirror, for make-up\./);
    return message;
  };
  for (const type of ["MAKEUP", "MAKE_UP", "DRESSING_TABLE"]) assert.match(says(type), /make-up\. Write TYPE=VANITY\.$/);
  for (const type of ["OFFICE", "WRITING"]) assert.match(says(type), /Leave TYPE out for a desk to work at\.$/);
  assert.match(says("VANTY"), /Did you mean VANITY\?$/);
  assert.match(says("ROUND"), /make-up\.$/);
  for (const name of ["VANITY", "VANITY_DESK", "DRESSING_TABLE", "MAKEUP_TABLE", "MAKEUP_DESK"]) {
    assert.deepEqual(errors(room(VANITY.replace("DESK", name))), [["UNKNOWN_COMMAND", `Unknown command ${name}. Write DESK ... TYPE=VANITY for a make-up desk with its mirror. The vanity in a bathroom is a SINK.`]]);
  }
  for (const type of ["VANITY", "DRESSING"]) assert.match(errors(room(`TABLE WALL=Bedroom_TOP OFFSET=4m WIDTH=1m TYPE=${type}`))[0][1], /A dressing table is a DESK: write DESK \.\.\. TYPE=VANITY\.$/);
});

test("its chair keeps 900mm in front, as at any desk", () => {
  const bed = (offset) => `BED WALL=Bedroom_RIGHT OFFSET=${offset}mm WIDTH=900mm`;
  for (const [offset, count] of [[2200, 1], [1300, 0]]) {
    const found = (desk) => warnings(room(desk, bed(offset))).filter(([code]) => code === "CLEARANCE_BLOCKED");
    assert.deepEqual([found(PLAIN).length, found(VANITY).length], [count, count]);
    assert.deepEqual(found(VANITY).map(([, message]) => message.replaceAll("vanity desk", "desk")), found(PLAIN).map(([, message]) => message));
  }
});

test("a MIRROR on the wall behind the desk's own mirror is hidden by it; one beside it, or over a plain desk, is not", () => {
  const mirror = (offset, rest = "") => `MIRROR WALL=Bedroom_TOP OFFSET=${offset}mm WIDTH=500mm${rest}`;
  const hidden = [["FURNITURE_OVERLAP", "The mirror in Bedroom hangs behind the mirror of the vanity desk. A DESK TYPE=VANITY has its own mirror: remove the MIRROR, or take TYPE=VANITY off the DESK."]];
  assert.deepEqual(warnings(room(VANITY, mirror(4250))), hidden);
  assert.deepEqual(warnings(room(mirror(4250), VANITY)), hidden, "in either order");
  assert.deepEqual(warnings(room(`${VANITY} PADDING=100mm`, mirror(4250))), hidden);
  assert.equal(warnings(room(VANITY, mirror(4250, " TALL=TRUE"))).length, 1);
  assert.deepEqual(warnings(room(`${VANITY} PADDING=1m`, mirror(4250))), [], "the desk stands out in the room");
  assert.deepEqual(warnings(room(VANITY, mirror(5000))), [], "beside it");
  assert.deepEqual(warnings(room(PLAIN, mirror(4250))), []);
  // A mirror on the wall round the corner, past the desk's end.
  assert.deepEqual(warnings(room("DESK WALL=Bedroom_TOP OFFSET=4.9m WIDTH=1m TYPE=VANITY", "MIRROR WALL=Bedroom_RIGHT OFFSET=3.3m WIDTH=500mm")), []);
});

test("its mirror covers the glass of a window behind it, where a plain desk may stand", () => {
  const at = (offset, rest = " TYPE=VANITY") => `DESK WALL=Bedroom_TOP OFFSET=${offset}mm WIDTH=1m${rest}`;
  assert.deepEqual(warnings(room(at(2100, ""))), []);
  assert.deepEqual(warnings(room(at(2100))), [["HANGS_OVER_WINDOW", "The mirror of the vanity desk in Bedroom stands in front of the window, over 400mm of its glass. Move it along its wall: OFFSET=2900mm or OFFSET=1300mm."]]);
  // Both OFFSETs it gives are clear, and only the mirror counts: the desk's end may stand under the window.
  for (const offset of [1300, 2900, 1350]) assert.equal(warnings(room(at(offset))).length, offset === 1350 ? 1 : 0, offset);
  assert.equal(warnings(room(at(2100, " TYPE=VANITY PADDING=200mm"))).length, 1);
  assert.deepEqual(warnings(room(at(2100, " TYPE=VANITY PADDING=400mm"))), []);
  // Where neither OFFSET fits, it says so; on a wall at right angles to the window's, the mirror stands edge on.
  assert.match(warnings(room(at(2100), "WARDROBE WALL=Bedroom_TOP OFFSET=0mm WIDTH=2m", "WARDROBE WALL=Bedroom_TOP OFFSET=3.2m WIDTH=2m")).find(([code]) => code === "HANGS_OVER_WINDOW")[1], /Stand the desk beside the window or against another wall\.$/);
  assert.deepEqual(warnings(room("WINDOW WALL=Bedroom_TOP OFFSET=100mm WIDTH=1m", "DESK WALL=Bedroom_LEFT OFFSET=3.1m WIDTH=800mm TYPE=VANITY")), []);
  // In front of a tall window too.
  const tall = warnings(room(at(2100)).replace("WIDTH=1.2m", "WIDTH=1.2m TALL=TRUE")).map(([code]) => code);
  assert.deepEqual(tall, ["HANGS_OVER_WINDOW"]);
});

test("on a terrace it is a misplaced mirror", () => {
  const source = room("TERRACE NAME=Deck X=[1,2] Y=[0,1]", "DESK WALL=Deck_LEFT OFFSET=1m WIDTH=1m TYPE=VANITY").replace("LINES_X=[6m]", "LINES_X=[6m,9m]");
  assert.deepEqual(warnings(source).filter(([code]) => code === "MISPLACED_FIXTURE"), [["MISPLACED_FIXTURE", "A vanity desk stands outdoors on Deck, a terrace, where sun and rain spoil its mirror. Put it in a ROOM."]]);
  assert.deepEqual(warnings(source.replace(" TYPE=VANITY", "")).filter(([code]) => code === "MISPLACED_FIXTURE"), []);
});

test("plandl infer writes its depth", () => {
  const source = room(VANITY);
  const parsed = parseLines(source);
  assert.ok(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)).includes(`${VANITY} INFER DEPTH=450mm\n`));
});

test("the highlighter colours VANITY as it does other TYPEs, and the specification describes it within its budget", () => {
  const value = (json, word) => new RegExp(`<span class="(\\w+)">"${word}"</span>`).exec(highlightPlandl(json))?.[1];
  assert.ok(value('"desk:1":{"type":"vanity"}', "vanity"));
  assert.equal(value('"desk:1":{"type":"vanity"}', "vanity"), value('"toilet:1":{"type":"squat"}', "squat"));
  assert.match(PLANDL_SPEC, /^"desk:<n>" \.\.\. "type"\?:"vanity"$/m);
  assert.match(PLANDL_CORE, /^"desk:<n>" \.\.\. "type"\?:"vanity"$/m);
  assert.match(specSection("furniture").text, /A desk with "type":"vanity" is a vanity desk \(a make-up desk, a dressing table\), for a bedroom or a dressing room.*\n.*"depth", unless written,\s+450mm/);
  assert.match(specSection("furniture").text, /400mm wide \(at most\s+60% of "width"\) and 900 to\s+1450mm up/);
  assert.match(PLANDL_CORE, /a bathroom vanity is a sink/);
  assert.match(PLANDL_GUIDE, /The mirror of a vanity desk hides a mirror on the wall behind it/);
  assert.ok(new TextEncoder().encode(PLANDL_CORE).length <= 15000);
});
