// node --test modules/core/test/*.test.mjs (after npm run build) — TABLE TYPE=COFFEE, a low table for a sofa, without chairs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COFFEE_TABLE, defaultDepth, highlightPlandl, inferSource, orientSource, OVAL_TABLE_DEPTH, parseLines, PLANDL_GUIDE, resolvePlan, specSection } from "@plandl/core/internal";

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
  return diagnostics.filter((diagnostic) => diagnostic.code.startsWith("CLEARANCE") || diagnostic.code === "COFFEE_TABLE_CLOSE" || diagnostic.code === "FURNITURE_OVERLAP").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}
const tableOf = (source) => resolve(source).furniture.find((item) => item.type === "TABLE");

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
  assert.deepEqual(errors(living(`${ROUND} CHAIRS=[BACK]`)), [["CONFLICTING_PARAMETERS", says("BACK")]]);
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

test("it stands between a sofa and its TV, at least 300mm from the seat, and messages call it a coffee table", () => {
  for (const line of [COFFEE, ROUND, OVAL]) assert.deepEqual(warnings(living(SOFA, line, TV)), [], line);
  assert.deepEqual(warnings(living(SOFA, at(1200, " TYPE=COFFEE"), TV)), []);
  assert.deepEqual(warnings(living(SOFA, at(1100, " TYPE=COFFEE"), TV)), [["COFFEE_TABLE_CLOSE", "The coffee table in Living is 200mm from the front of the sofa. Leave at least 300mm between a coffee table and the seat."]]);
  assert.equal(warnings(living(SOFA, ROUND.replace("1.3m", "1.1m"), TV))[0][1], "The coffee table in Living is 200mm from the front of the sofa. Leave at least 300mm between a coffee table and the seat.");
  assert.match(warnings(living("ARMCHAIR WALL=Living_BOTTOM OFFSET=2.6m WIDTH=850mm", at(1050, " TYPE=COFFEE")))[0][1], /^The coffee table in Living is 200mm from the front of the armchair\. Leave at least 300mm/);
  // With chairs it is a dining table, in the way of both.
  assert.ok(warnings(living(SOFA, at(1300, " CHAIRS=[FRONT,BACK]"), TV)).length >= 2);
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
