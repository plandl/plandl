// node --test modules/core/test/*.test.mjs (after npm run build) — ROOF COVERS: the house's own roof carried on over a
// terrace: the joint outline, its columns and posts, the drawing, the checks, and each error.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines, summarizePlan, resolvePlan, roofOutlines, TERRACE_POST_SPACING, terraceRoofs } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source, { builtin: true });
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** A plan that must have no errors. */
function load(...lines) {
  const resolved = resolve(plan(...lines));
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved;
}

/** The errors of a plan, and its warnings about roofs, as [code, message] pairs. */
function found(...lines) {
  return resolve(plan(...lines)).diagnostics
    .filter((diagnostic) => diagnostic.severity === "error" || diagnostic.code.startsWith("ROOF"))
    .map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

const terrace = (resolved, name) => resolved.terraces.find((candidate) => candidate.name === name);
const centres = (posts) => posts.map((post) => [post.reduce((sum, p) => sum + p.x, 0) / 4, post.reduce((sum, p) => sum + p.y, 0) / 4]);
/** Each region of the roof as its corners, sorted, so a ring's starting point does not matter. */
const corners = (resolved) => roofOutlines(resolved).map((outline) => outline.rings.map((ring) => ring.map((p) => `${p.x},${p.y}`).sort()));
const rect = (x0, y0, x1, y1) => [`${x0},${y0}`, `${x0},${y1}`, `${x1},${y0}`, `${x1},${y1}`].sort();

const GRID = "GRID LINES_X=[4m,8m,12m] LINES_Y=[3m,7m,10m]";
const DOOR = "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m";
// A 12 x 7m house with a 3m deep terrace along its whole bottom side.
const SIDE = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "TERRACE NAME=Deck X=[0,3] Y=[0,1]", DOOR];
// The same with a room on each side of the terrace: it fills a notch.
const NOTCH = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "ROOM NAME=Bed1 TYPE=BEDROOM X=[0,1] Y=[0,1]", "ROOM NAME=Bed2 TYPE=BEDROOM X=[2,3] Y=[0,1]", "TERRACE NAME=Deck X=[1,2] Y=[0,1]", DOOR];
// And with one at its left: the terrace is the house's lower right corner.
const CORNER = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "ROOM NAME=Bed1 TYPE=BEDROOM X=[0,2] Y=[0,1]", "TERRACE NAME=Deck X=[2,3] Y=[0,1]", DOOR];

test("ROOF COVERS joins a terrace to the house's roof: in a notch, along a side, at a corner", () => {
  for (const house of [NOTCH, SIDE, CORNER]) {
    // Alone, the roof leaves the terrace out; with it, one roof over the whole rectangle, all eaves.
    assert.notDeepEqual(corners(load(...house)), [[rect(0, 0, 12000, 10000)]]);
    const resolved = load(...house, "ROOF COVERS=[Deck]");
    assert.deepEqual(corners(resolved), [[rect(0, 0, 12000, 10000)]]);
    assert.deepEqual(new Set(roofOutlines(resolved)[0].kinds.flat()), new Set(["eave"]));
    assert.deepEqual(resolved.roofs[0].covers, ["Deck"]);
    assert.equal(resolved.roofs[0].type, "HIP");
    // It has no roof of its own.
    assert.deepEqual(terraceRoofs(resolved), []);
    assert.equal(terrace(resolved, "Deck").roof.joined, true);
  }
});

test("The terrace stays outdoor ground: the same net area, outside doors and windows, and warnings", () => {
  const lines = [...NOTCH, "DOOR BETWEEN=[Living,Bed1] WIDTH=800mm", "DOOR BETWEEN=[Living,Bed2] WIDTH=800mm", "DOOR BETWEEN=[Deck,Living] WIDTH=900mm", "WINDOW WALL=Bed1_RIGHT OFFSET=800mm WIDTH=1m", "WINDOW WALL=Bed2_LEFT OFFSET=800mm WIDTH=1m"];
  const open = load(...lines);
  const covered = load(...lines, "ROOF COVERS=[Deck]");
  assert.deepEqual(summarizePlan(covered), summarizePlan(open));
  assert.deepEqual(covered.openings, open.openings);
  assert.deepEqual(covered.walls, open.walls);
  assert.deepEqual(covered.diagnostics.map((diagnostic) => diagnostic.message), open.diagnostics.map((diagnostic) => diagnostic.message));
  // The door from the terrace alone makes an entrance.
  const back = load(...lines.filter((line) => line !== DOOR), "ROOF COVERS=[Deck]");
  assert.deepEqual(back.diagnostics.filter((diagnostic) => /ENTRANCE|REACH/.test(diagnostic.code)), []);
});

test("The joined roof stands on the house walls, the plan's columns, and posts as a ROOF OVER does", () => {
  // Along a side: the same posts as a ROOF OVER, at the corners and no more than 4.5m apart.
  const side = terrace(load(...SIDE, "ROOF COVERS=[Deck]"), "Deck").roof.posts;
  assert.deepEqual(side, terrace(load(...SIDE, "ROOF OVER=Deck"), "Deck").roof.posts);
  assert.equal(side.length, 4);
  const xs = centres(side).map(([x]) => x).sort((a, b) => a - b);
  xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] - 120 <= TERRACE_POST_SPACING));
  // In a notch under 4.5m wide the walls carry it.
  assert.deepEqual(terrace(load(...NOTCH, "ROOF COVERS=[Deck]"), "Deck").roof.posts, []);
  // At a corner one post; a column there replaces it.
  assert.equal(terrace(load(...CORNER, "ROOF COVERS=[Deck]"), "Deck").roof.posts.length, 1);
  assert.deepEqual(terrace(load(...CORNER.map((line) => (line === GRID ? `${GRID}\nBEARING Y=[0]` : line)), "ROOF COVERS=[Deck]", "COLUMN X=3 Y=0"), "Deck").roof.posts, []);
});

test("The joined roof takes every type, and gables along the terrace's edge", () => {
  for (const [type, pitch, overhang] of [["HIP", 35, 400], ["GABLE", 35, 400], ["SHED", 10, 400], ["FLAT", 0, 0]]) {
    const roof = terrace(load(...SIDE, `ROOF TYPE=${type} COVERS=[Deck]`), "Deck").roof;
    assert.deepEqual([roof.type, roof.pitch, roof.overhang, roof.down], [type, pitch, overhang, type === "SHED" ? "BOTTOM" : undefined]);
  }
  // The terrace's open side is an eave, so a gable may stand over it; the house wall behind it is not.
  load(...SIDE, "ROOF TYPE=GABLE GABLES=[Deck_BOTTOM,Living_TOP] COVERS=[Deck]");
  const [[code, message]] = found(...SIDE, "ROOF GABLES=[Living_BOTTOM] COVERS=[Deck]");
  assert.equal(code, "ROOF_GABLE_NOT_EAVE");
  assert.match(message, /a room or a terrace under this roof on its other side/);
  assert.match(message, /: Deck_BOTTOM, Deck_LEFT, Deck_RIGHT, Living_LEFT, Living_RIGHT, Living_TOP\.$/);
});

test("Naming one terrace of a merged compound covers all of it", () => {
  const merged = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "TERRACE NAME=Deck X=[0,2] Y=[0,1]", "TERRACE NAME=End X=[2,3] Y=[0,1] MERGE=[Deck]", DOOR];
  for (const name of ["Deck", "End"]) {
    const resolved = load(...merged, `ROOF COVERS=[${name}]`);
    assert.equal(resolved.roofs[0].covers.length, 1);
    assert.deepEqual(corners(resolved), [[rect(0, 0, 12000, 10000)]]);
  }
  assert.deepEqual(found(...merged, "ROOF COVERS=[Deck,End]"), [["DUPLICATE_PARAMETER", "ROOF COVERS names Deck and End, which are merged: one of them covers both. Remove End."]]);
});

test("A carport may join the house's roof: its own posts stay, and its flat roof goes", () => {
  const lines = [GRID, "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,3]", "TERRACE NAME=Car TYPE=CARPORT X=[2,3] Y=[1,3]", DOOR];
  const own = load(...lines);
  const joined = load(...lines, "ROOF COVERS=[Car]");
  assert.equal(terraceRoofs(own).length, 1);
  assert.deepEqual(terraceRoofs(joined), []);
  assert.deepEqual(terrace(joined, "Car").carport, terrace(own, "Car").carport);
  assert.deepEqual(terrace(joined, "Car").roof.posts, terrace(own, "Car").carport.posts);
  assert.deepEqual(corners(joined), [[rect(0, 3000, 12000, 10000)]]);
});

const GROUND = "STOREY NAME=Ground HEIGHT=2.8m";
const UPPER = "STOREY NAME=Upper HEIGHT=2.8m";

test("On two storeys a roof covers its own storey's terraces, less what the storey above stands on", () => {
  // The storey above stands over the left two thirds of the house and the terrace: the roof is over the rest.
  const lines = [GROUND, "ROOF COVERS=[Deck]", ...SIDE.slice(1), UPPER, "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[0,3]"];
  const resolved = load(GRID, ...lines);
  const outlines = roofOutlines(resolved);
  assert.deepEqual(corners(resolved)[0], [rect(8000, 0, 12000, 10000)]);
  assert.deepEqual(outlines[0].kinds.flat().sort(), ["abut", "eave", "eave", "eave"]);
  assert.deepEqual(resolved.roofs.map((roof) => [roof.storey, roof.covers]), [["Ground", ["Deck"]]]);
  // A terrace of the upper storey under that storey's roof.
  const upper = load(GRID, GROUND, "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[0,3]", DOOR, UPPER, "ROOF COVERS=[Balcony]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[0,3]", "TERRACE NAME=Balcony X=[2,3] Y=[0,3]");
  assert.deepEqual(corners(upper), [[rect(0, 0, 12000, 10000)]]);
});

test("A terrace wholly under the storey above is under its floor: ROOF_NOTHING_TO_COVER, with its place", () => {
  const lines = [GRID, GROUND, "ROOF COVERS=[Deck]", "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,3]", "TERRACE NAME=Deck X=[0,2] Y=[0,1]", DOOR, UPPER, "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[0,3]"];
  assert.deepEqual(found(...lines), [["ROOF_NOTHING_TO_COVER", "ROOF COVERS names Deck, but STOREY Upper stands over all of it, and that storey's floor is the roof there. Take Deck out of COVERS."]]);
  const warning = resolve(plan(...lines)).diagnostics.find((diagnostic) => diagnostic.code === "ROOF_NOTHING_TO_COVER");
  assert.equal(warning.severity, "warning");
  assert.equal(warning.place.storey, "Ground");
  assert.equal(warning.place.outlines.length, 1);
});

test("Each mistake in COVERS is an error that says what to change", () => {
  const roof = (line, ...more) => found(...SIDE, ...more, line);
  assert.deepEqual(roof("ROOF COVERS=[Dek]"), [["UNKNOWN_ROOF_TERRACE", "ROOF COVERS names Dek. COVERS lists terraces, and there is no terrace Dek here. Did you mean Deck? Terraces: Deck."]]);
  assert.deepEqual(roof("ROOF COVERS=[Living]"), [["UNKNOWN_ROOF_TERRACE", "ROOF COVERS names Living. COVERS lists terraces, and Living is a room, which this roof covers already. Take it out of COVERS."]]);
  assert.deepEqual(found(GRID, SIDE[1], DOOR, "ROOF COVERS=[Deck]"), [["UNKNOWN_ROOF_TERRACE", "ROOF COVERS names Deck. COVERS lists terraces, and there is no terrace Deck here. Add the TERRACE first."]]);
  assert.deepEqual(roof("ROOF COVERS=[Deck,Deck]"), [["DUPLICATE_PARAMETER", "ROOF COVERS names Deck twice. Remove one."]]);
  assert.deepEqual(roof("ROOF COVERS=[Deck]", "ROOF OVER=Deck"), [["DUPLICATE_ROOF", "Deck has two roofs: the house's (COVERS on line 7) and one of its own (ROOF OVER on line 6). Remove the ROOF OVER line to put it under the house's roof, or take Deck out of COVERS."]]);
  assert.deepEqual(roof("ROOF OVER=Deck COVERS=[Deck]").map(([code]) => code), ["CONFLICTING_PARAMETERS"]);
  for (const value of ["[]", "Deck", "[1]"]) assert.equal(roof(`ROOF COVERS=${value}`)[0][0], "INVALID_PARAMETER");
  // On another storey.
  assert.deepEqual(found(GRID, GROUND, ...SIDE.slice(1), UPPER, "ROOM NAME=Bed TYPE=BEDROOM X=[0,3] Y=[1,3]", "ROOF COVERS=[Deck]"),
    [["WRONG_STOREY", "ROOF COVERS names Deck, which is on storey Ground, not Upper. A storey's roof covers its own terraces: name Deck in COVERS on the ROOF line under STOREY NAME=Ground."]]);
});

test("A terrace that touches no room the roof covers is ROOF_TERRACE_APART", () => {
  const apart = "ROOF COVERS names Deck, but Deck is not beside any room this roof covers";
  const small = "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[1,3]";
  // Across a gap, and touching at a corner only.
  for (const deck of ["TERRACE NAME=Deck X=[2,3] Y=[1,3]", "TERRACE NAME=Deck X=[1,2] Y=[0,1]"]) {
    assert.deepEqual(found(GRID, small, deck, DOOR, "ROOF COVERS=[Deck]"), [["ROOF_TERRACE_APART", `${apart}. Give Deck a roof of its own, ROOF OVER=Deck, and take it out of COVERS, or move it against the house.`]]);
  }
  // Beside a room under the storey above, whose roof is that storey's.
  assert.deepEqual(found(GRID, GROUND, "ROOF COVERS=[Deck]", ...SIDE.slice(1), UPPER, "ROOM NAME=Bed TYPE=BEDROOM X=[0,3] Y=[1,3]"),
    [["ROOF_TERRACE_APART", `${apart}: STOREY Upper stands over Living. Give Deck a roof of its own, ROOF OVER=Deck, and take it out of COVERS.`]]);
  // Beside a covered terrace that is beside the house: one roof over the three.
  load(GRID, small, "TERRACE NAME=Deck X=[1,2] Y=[1,3]", "TERRACE NAME=End X=[2,3] Y=[1,3]", DOOR, "ROOF COVERS=[Deck,End]");
});

test("A barbecue under the joined roof is as wrong as under a ROOF OVER", () => {
  const barbecue = "BARBECUE WALL=Deck_TOP OFFSET=5m WIDTH=1200mm";
  const message = (...lines) => resolve(plan(...lines)).diagnostics.find((diagnostic) => diagnostic.code === "MISPLACED_FIXTURE")?.message;
  assert.equal(message(...SIDE, barbecue), undefined);
  assert.equal(message(...SIDE, "ROOF COVERS=[Deck]", barbecue), "The barbecue stands on Deck, under the house's roof (COVERS, line 6). Its smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot, away from the house wall, or take Deck out of COVERS.");
});

test("The drawing shades the covered ground, dashes its open edges and shows the posts, as for a ROOF OVER", () => {
  const over = renderSvg(load(...SIDE, "ROOF OVER=Deck OVERHANG=0mm"));
  assert.equal(renderSvg(load(...SIDE, "ROOF COVERS=[Deck]")), over);
  assert.notEqual(renderSvg(load(...SIDE)), over);
  // The house's eaves are not drawn, however far they reach.
  assert.equal(renderSvg(load(...SIDE, "ROOF OVERHANG=800mm COVERS=[Deck]")), over);
  // A ROOF line without COVERS draws nothing.
  assert.equal(renderSvg(load(...SIDE, "ROOF TYPE=GABLE")), renderSvg(load(...SIDE)));
});

test("plandl orient turns a plan with COVERS: the same roof and posts, turned", () => {
  const source = plan(...CORNER, "ROOF TYPE=GABLE GABLES=[Deck_RIGHT] COVERS=[Deck]");
  for (const mirror of [false, true]) {
    for (const turns of [0, 1, 2, 3]) {
      const turned = orientSource(source, turns, mirror);
      assert.match(turned, /COVERS=\[Deck\]/);
      const resolved = resolve(turned);
      assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
      assert.deepEqual(corners(resolved), [[turns % 2 ? rect(0, 0, 10000, 12000) : rect(0, 0, 12000, 10000)]]);
      assert.equal(terrace(resolved, "Deck").roof.posts.length, 1);
    }
  }
});
