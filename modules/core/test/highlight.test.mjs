// node --test modules/core/test/*.test.mjs (after npm run build) — PlanDL syntax highlighting (modules/core/src/parser/highlight.ts).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DESK_TYPES, DOOR_TYPES, FENCE_TYPES, FURNITURE_TYPES, HALF_CORNERS, ROOF_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES, TERRACE_TYPES, TREE_TYPES, BIDET_TYPES, BUSH_TYPES, TOILET_TYPES } from "@plandl/core/internal";
import { COMMANDS, highlightGrammar, highlightPlandl, parameterNames, tokenizePlandl, VALUE_WORDS } from "@plandl/core/internal";

const root = new URL("../../../", import.meta.url).pathname;
const pairs = (source) => tokenizePlandl(source).filter(({ kind }) => kind !== "text").map(({ kind, text }) => `${kind}:${text}`);

function plans(directory) {
  return readdirSync(`${root}${directory}`, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return plans(`${directory}/${entry.name}`);
    return entry.name.endsWith(".plandl") ? [`${directory}/${entry.name}`] : [];
  });
}

test("a line's command, parameters, ranges, lengths and names each get their kind", () => {
  assert.deepEqual(pairs("GRID LINES_X=[+2m, +0.75m] INFER OUTER_AREA=20.91sqm"), [
    "keyword:GRID", "attribute:LINES_X=", "range:[+2m, +0.75m]", "infer:INFER", "attribute:OUTER_AREA=", "number:20.91sqm"
  ]);
  assert.deepEqual(pairs('ROOM NAME=En-suite LABEL="Main \\"bed\\" # not a comment" TYPE=BATHROOM X=[0,2] # a comment'), [
    "keyword:ROOM", "attribute:NAME=", "name:En-suite", "attribute:LABEL=", 'string:"Main \\"bed\\" # not a comment"',
    "attribute:TYPE=", "constant:BATHROOM", "attribute:X=", "range:[0,2]", "comment:# a comment"
  ]);
  assert.deepEqual(pairs("SOFA WALL=Living_TOP OFFSET=.5m CORNER=END"), [
    "furniture:SOFA", "attribute:WALL=", "name:Living", "wall-side:_TOP", "attribute:OFFSET=", "number:.5m", "attribute:CORNER=", "constant:END"
  ]);
  // A list of names is read word by word; a lone sign is an operator.
  assert.deepEqual(pairs("ROOM MERGE=[Hall,WC] ACCESS=[] X=-1"), [
    "keyword:ROOM", "attribute:MERGE=", "punctuation:[", "name:Hall", "punctuation:,", "constant:WC", "punctuation:]",
    "attribute:ACCESS=", "punctuation:[", "punctuation:]", "attribute:X=", "operator:-", "number:1"
  ]);
});

test("a wall is a name and a side, whatever the name looks like", () => {
  assert.deepEqual(pairs("WALL=En-suite_LEFT"), ["attribute:WALL=", "name:En-suite", "wall-side:_LEFT"]);
  // WC is a room type, but WC_BOTTOM is the bottom wall of the room named WC.
  assert.deepEqual(pairs("WALL=WC_BOTTOM"), ["attribute:WALL=", "name:WC", "wall-side:_BOTTOM"]);
  assert.deepEqual(pairs("WALL=Hall_East_RIGHT"), ["attribute:WALL=", "name:Hall_East", "wall-side:_RIGHT"]);
  // A constant with an underscore is one word; a name with a dash is never a keyword, though it starts like one.
  assert.deepEqual(pairs("HALF=TOP_LEFT MERGE=[BATH-2,Hall]"), [
    "attribute:HALF=", "constant:TOP_LEFT", "attribute:MERGE=", "punctuation:[", "name:BATH-2",
    "punctuation:,", "name:Hall", "punctuation:]"
  ]);
  // A parameter named like a wall, such as FENCE_TOP, is a parameter.
  assert.deepEqual(pairs("PLOT FENCE_TOP=OPEN"), ["keyword:PLOT", "attribute:FENCE_TOP=", "constant:OPEN"]);
});

test("a command is a keyword only where it starts the line; a plan's hash is read whole", () => {
  assert.deepEqual(pairs("  DOOR OPENING=INWARD"), ["keyword:DOOR", "attribute:OPENING=", "constant:INWARD"]);
  assert.deepEqual(pairs("ROOM NAME=Pool"), ["keyword:ROOM", "attribute:NAME=", "name:Pool"]);
  assert.deepEqual(pairs("BUILDING HASH=5Kd3qZ AT=(1m,2m)"), ["keyword:BUILDING", "attribute:HASH=", "hash:5Kd3qZ", "attribute:AT=", "range:(1m,2m)"]);
  assert.deepEqual(pairs("PLOT POINTS=[(0m,0m),(20m,-1.5m)] BEYOND=ROAD"), ["keyword:PLOT", "attribute:POINTS=", "punctuation:[", "range:(0m,0m)", "punctuation:,", "range:(20m,-1.5m)", "punctuation:]", "attribute:BEYOND=", "constant:ROAD"]);
  assert.deepEqual(pairs("PLAN HASH=5Kd3qZ X=[0,1]").slice(0, 3), ["name:PLAN", "attribute:HASH=", "hash:5Kd3qZ"]);
  for (const command of COMMANDS) {
    const [first] = tokenizePlandl(`${command} X=[0,1]`);
    assert.deepEqual(first, { kind: FURNITURE_TYPES.includes(command) ? "furniture" : "keyword", text: command });
  }
});

test("every value word of the language is a constant", () => {
  for (const word of new Set([...VALUE_WORDS, ...ROOM_TYPES, ...TERRACE_TYPES, ...DOOR_TYPES, ...FENCE_TYPES, ...ROOF_TYPES, ...HALF_CORNERS, ...BIDET_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TABLE_TYPES, ...DESK_TYPES, ...TOILET_TYPES])) {
    assert.deepEqual(pairs(`TYPE=${word}`), ["attribute:TYPE=", `constant:${word}`], word);
  }
});

test("the parser compares values only with words the highlighter knows", () => {
  // A new value word in a check of parser.ts must join VALUE_WORDS (or a list in core), so it is highlighted too.
  const parser = readFileSync(`${root}modules/core/src/parser/parser.ts`, "utf8");
  const known = new Set([...COMMANDS, ...parameterNames(), ...VALUE_WORDS, ...ROOM_TYPES, ...TERRACE_TYPES, ...DOOR_TYPES, ...FENCE_TYPES, ...ROOF_TYPES, ...HALF_CORNERS, ...BIDET_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TABLE_TYPES, ...DESK_TYPES, ...TREE_TYPES, ...BUSH_TYPES, ...TOILET_TYPES, "INFER", "STEPS_X", "STEPS_Y", "NORTH", "SOUTH", "EAST", "WEST"]);
  const compared = [...parser.matchAll(/[!=]== "([A-Z][A-Z_]*)"/g)].map((match) => match[1]);
  const listed = [...parser.matchAll(/\[((?:"[A-Z][A-Z_]*",? ?)+)\]\.includes/g)].flatMap((match) => match[1].match(/[A-Z][A-Z_]*/g));
  assert.ok(compared.length > 20 && listed.length > 4);
  for (const word of [...compared, ...listed]) assert.ok(known.has(word), `${word} is compared in parser.ts but is not in VALUE_WORDS`);
});

test("every example and tutorial step comes back whole, with no character left plain but spaces", () => {
  for (const path of plans("examples")) {
    const source = readFileSync(`${root}${path}`, "utf8");
    const tokens = tokenizePlandl(source);
    assert.equal(tokens.map(({ text }) => text).join(""), source, path);
    for (const { kind, text } of tokens) {
      if (kind === "text") assert.match(text, /^\s+$/, `${path}: ${JSON.stringify(text)}`);
    }
  }
});

test("any text comes back whole, and the HTML is escaped", () => {
  for (const source of ["", "\n", 'ROOM <b>&"x', 'LABEL="open', "x y\r\n# é → ²", "[..] 3 x 4 ... :)"]) {
    assert.equal(tokenizePlandl(source).map(({ text }) => text).join(""), source);
  }
  // A name is drawn in the text's colour, without a span.
  assert.equal(highlightPlandl('ROOM NAME=Hall LABEL="<b>&"'), '<span class="k">ROOM</span> <span class="na">NAME=</span>Hall <span class="na">LABEL=</span><span class="s2">"&lt;b&gt;&amp;"</span>');
});

test("the grammar Hugo reads is the same expression, in syntax Go accepts", () => {
  const { pattern, classes } = highlightGrammar();
  assert.ok(pattern.startsWith("(?m)"));
  // Go's RE2 has no lookarounds or backreferences.
  assert.doesNotMatch(pattern, /\(\?[=!<]|\\[1-9]/);
  const expression = new RegExp(pattern.slice(4), "gm");
  // One class per capturing group.
  assert.equal(new RegExp(`${expression.source}|`).exec("").length - 1, classes.length);
  assert.ok(classes.includes("k") && classes.includes("na") && classes.includes("c1"));
});
