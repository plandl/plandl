// node --test modules/core/test/*.test.mjs (after npm run build) — TABLE TYPE=COFFEE, a low table for a sofa, without chairs.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COFFEE_TABLE,
  COFFEE_TABLE_HEIGHT,
  defaultDepth,
  FURNITURE_HEIGHTS,
  furnitureHeight,
  highlightPlandl,
  inferSource,
  orientSource,
  OVAL_TABLE_DEPTH,
  parseLines,
  PLANDL_GUIDE,
  resolvePlan,
  specSection
} from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A living room 7.9 x 5.9m inside, its inner faces at x 50 to 7950 and y 50 to 5950. */
const living = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[8m] LINES_Y=[6m]",
  "ROOM NAME=Living X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=RIGHT WIDTH=900mm AT=END",
  ...lines
].join("\n") + "\n";

const SOFA = "SOFA WALL=Living_BOTTOM OFFSET=2m WIDTH=2.2m";
const TV = "TV_STAND WALL=Living_TOP OFFSET=2m WIDTH=2m PADDING=2.2m DEPTH=400mm";
const at = (padding, rest = "") => `TABLE WALL=Living_BOTTOM OFFSET=2.5m PADDING=${padding}mm WIDTH=1.2m${rest}`;
const COFFEE = at(1300, " TYPE=COFFEE");
const ROUND = "TABLE WALL=Living_BOTTOM OFFSET=2.7m PADDING=1.3m WIDTH=750mm TYPE=COFFEE SHAPE=ROUND";
const OVAL = `${COFFEE} SHAPE=OVAL`;

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
function warnings(source) {
  const { diagnostics } = resolve(source);
  assert.deepEqual(diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return diagnostics.filter((diagnostic) => diagnostic.code.startsWith("CLEARANCE") || diagnostic.code === "FURNITURE_OVERLAP").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}
const tableOf = (source) => resolve(source).furniture.find((item) => item.type === "TABLE");
const solidsOf = (source) => buildScene(resolve(source)).solids.filter((solid) => solid.id.startsWith(`furniture@${tableOf(source).location.line}`));

test("TYPE=COFFEE has no chairs, and is 600mm deep in every shape but a round one, unless DEPTH says otherwise", () => {
  const item = tableOf(living(COFFEE));
  assert.deepEqual([item.tableType, item.chairs, item.width, item.depth, "shape" in item], ["COFFEE", [], 1200, 600, false]);
  const round = tableOf(living(ROUND));
  assert.deepEqual([round.tableType, round.chairs, round.width, round.depth, round.shape], ["COFFEE", [], 750, 750, "ROUND"]);
  const oval = tableOf(living(OVAL));
  assert.deepEqual([oval.tableType, oval.chairs, oval.width, oval.depth, oval.shape], ["COFFEE", [], 1200, 600, "OVAL"]);
  for (const line of [COFFEE, OVAL]) assert.equal(tableOf(living(`${line} DEPTH=650mm`)).depth, 650);
  // CHAIRS=[] says it again, and changes nothing.
  for (const line of [COFFEE, ROUND, OVAL]) assert.deepEqual(tableOf(living(`${line} CHAIRS=[]`)), tableOf(living(line)));
  assert.deepEqual([defaultDepth("TABLE"), defaultDepth("TABLE", 1, { shape: "OVAL" }), defaultDepth("TABLE", 1, { tableType: "COFFEE", shape: "OVAL" })], [900, OVAL_TABLE_DEPTH, COFFEE_TABLE.depth]);
});

test("chairs at a coffee table are an error that says what to change", () => {
  const says = (sides) => `A coffee table (TABLE TYPE=COFFEE) is 420mm high, too low to sit at, so it takes no chairs. Remove CHAIRS=[${sides}], or remove TYPE=COFFEE for a table 750mm high with chairs.`;
  assert.deepEqual(errors(living(`${COFFEE} CHAIRS=[FRONT,END]`)), [["CONFLICTING_PARAMETERS", says("FRONT,END")]]);
  assert.deepEqual(errors(living(`${ROUND} CHAIRS=BACK`)), [["CONFLICTING_PARAMETERS", says("BACK")]]);
});

test("a wrong TYPE, and other names for a coffee table, say what to write", () => {
  const says = (type) => {
    const [[code, message]] = errors(living(at(1300, ` TYPE=${type}`)));
    assert.equal(code, "INVALID_PARAMETER");
    assert.match(message, /^TABLE TYPE takes one value, COFFEE: a low table for a sofa, 420mm high and without chairs\./);
    return message;
  };
  for (const type of ["LOW", "COCKTAIL", "COFFEE_TABLE"]) assert.match(says(type), /chairs\. Write TYPE=COFFEE\.$/);
  for (const type of ["DINING", "KITCHEN"]) assert.match(says(type), /Leave TYPE out for a table to sit at, 750mm high\.$/);
  for (const type of ["ROUND", "OVAL", "RECTANGLE"]) assert.match(says(type), new RegExp(`${type} is a shape: write SHAPE=${type}\\.$`));
  assert.match(says("COFEE"), /Did you mean COFFEE\?$/);
  for (const name of ["COFFEE_TABLE", "LOW_TABLE", "COCKTAIL_TABLE"]) {
    assert.deepEqual(errors(living(COFFEE.replace("TABLE", name))), [["UNKNOWN_COMMAND", `Unknown command ${name}. Write TABLE ... TYPE=COFFEE for a low table at a sofa.`]]);
  }
  assert.match(errors(living(`${OVAL} DEPTH=1.2m`))[0][1], /Write SHAPE=ROUND/);
  assert.match(errors(living(OVAL.replace("WIDTH=1.2m", "WIDTH=500mm")))[0][1], /longer than its DEPTH 600mm \(the default for an OVAL coffee table\)/);
});

test("it is 420mm high in the 3D model in every shape, with a top, legs under it and no chairs", () => {
  assert.deepEqual([COFFEE_TABLE_HEIGHT, furnitureHeight({ type: "TABLE", tableType: "COFFEE" }), furnitureHeight({ type: "TABLE" })], [420, 420, 750]);
  const small = [COFFEE.replace("WIDTH=1.2m", "WIDTH=400mm DEPTH=300mm"), ROUND.replace("WIDTH=750mm", "WIDTH=350mm"), OVAL.replace("WIDTH=1.2m", "WIDTH=500mm DEPTH=300mm")];
  for (const line of [COFFEE, ROUND, OVAL, ...small]) {
    const solids = solidsOf(living(line));
    assert.equal(solids.length, 1, "no chairs");
    const [{ bottom, top, footprint, parts }] = solids;
    assert.deepEqual([bottom, top], [0, COFFEE_TABLE_HEIGHT]);
    assert.equal(Math.max(...parts.map((part) => part.top)), COFFEE_TABLE_HEIGHT);
    const legs = parts.filter((part) => part.bottom === 0);
    assert.equal(legs.length, 4, line);
    const range = (points, axis) => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];
    const top4 = parts.find((part) => part.top === COFFEE_TABLE_HEIGHT);
    for (const axis of ["x", "y"]) {
      const [low, high] = range(footprint, axis);
      for (const part of parts) {
        const [a, b] = range(part.footprint, axis);
        assert.ok(a >= low - 1 && b <= high + 1, `${line}: a part stays under the top`);
      }
      // The legs stand apart, near both edges, and reach the underside of the top.
      const starts = new Set(legs.map((leg) => Math.round(range(leg.footprint, axis)[0])));
      assert.ok(Math.max(...starts) - Math.min(...starts) > (high - low) * 0.4, line);
    }
    for (const leg of legs) assert.equal(leg.top, top4.bottom);
  }
});

test("it stands between a sofa and its TV, at least 300mm from the seat, and messages call it a coffee table", () => {
  for (const line of [COFFEE, ROUND, OVAL]) assert.deepEqual(warnings(living(SOFA, line, TV)), [], line);
  assert.deepEqual(warnings(living(SOFA, at(1200, " TYPE=COFFEE"), TV)), []);
  assert.deepEqual(warnings(living(SOFA, at(1100, " TYPE=COFFEE"), TV)), [["CLEARANCE_BLOCKED", "The coffee table in Living is 200mm from the front of the sofa. Leave at least 300mm between a coffee table and the seat."]]);
  assert.equal(warnings(living(SOFA, ROUND.replace("1.3m", "1.1m"), TV))[0][1], "The coffee table in Living is 200mm from the front of the sofa. Leave at least 300mm between a coffee table and the seat.");
  assert.match(warnings(living("ARMCHAIR WALL=Living_BOTTOM OFFSET=2.6m WIDTH=850mm", at(1050, " TYPE=COFFEE")))[0][1], /^The coffee table in Living is 200mm from the front of the armchair\. Leave at least 300mm/);
  // With chairs it is a dining table, in the way of both.
  assert.ok(warnings(living(SOFA, at(1300, " CHAIRS=[FRONT,BACK]"), TV)).length >= 2);
});

test("a table with CHAIRS=[] and no TYPE keeps its checks, its height and its drawing", () => {
  const plain = at(1300, " DEPTH=600mm CHAIRS=[]");
  const item = tableOf(living(plain));
  assert.deepEqual(["tableType" in item, item.chairs, furnitureHeight(item)], [false, [], 750]);
  assert.deepEqual(warnings(living(SOFA, plain, TV)), []);
  assert.match(warnings(living(SOFA, at(1100, " DEPTH=600mm CHAIRS=[]"), TV))[0][1], /^The coffee table in Living is 200mm/);
  assert.equal(tableOf(living(at(1300, " CHAIRS=[]"))).depth, 900);
  const [solid] = solidsOf(living(plain));
  assert.equal(solid.top, FURNITURE_HEIGHTS.TABLE);
  // On the plan both are the same top; only the coffee table's group says its TYPE.
  const drawn = (line) => /<g data-furniture="TABLE".*?<\/g>/.exec(renderSvg(resolve(living(line))))[0];
  assert.doesNotMatch(drawn(plain), /data-type/);
  assert.equal(drawn(COFFEE), drawn(plain).replace('data-furniture="TABLE"', 'data-furniture="TABLE" data-type="COFFEE"'));
  assert.match(drawn(ROUND), /^<g data-furniture="TABLE" data-shape="ROUND" data-type="COFFEE" [^>]*><ellipse [^>]*\/><\/g>$/);
  assert.match(drawn(OVAL), /^<g data-furniture="TABLE" data-shape="OVAL" data-type="COFFEE" [^>]*><path [^>]*\/><\/g>$/);
});

test("plandl infer writes its depth, and plandl orient keeps its TYPE", () => {
  for (const [line, depth] of [[COFFEE, 600], [ROUND, 750], [OVAL, 600]]) {
    const source = living(line);
    const parsed = parseLines(source);
    assert.ok(inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)).includes(`${line} INFER DEPTH=${depth}mm\n`));
    const turned = tableOf(orientSource(source, 1, true));
    assert.deepEqual([turned.wall, turned.tableType, turned.shape, turned.width, turned.depth, turned.chairs], ["Living_LEFT", "COFFEE", tableOf(source).shape, tableOf(source).width, depth, []]);
  }
});

test("the highlighter colours COFFEE as it does other TYPEs, and the specification describes it", () => {
  const value = (json, word) => new RegExp(`<span class="(\\w+)">"${word}"</span>`).exec(highlightPlandl(json))?.[1];
  assert.ok(value('"table:1":{"type":"coffee"}', "coffee"));
  assert.equal(value('"table:1":{"type":"coffee"}', "coffee"), value('"toilet:1":{"type":"squat"}', "squat"));
  assert.match(specSection("furniture").text, /A table with "type":"coffee" is a coffee table, a low one for a sofa: 420mm high/);
  assert.match(PLANDL_GUIDE, /A coffee table may stand in front of a tv_stand/);
});
