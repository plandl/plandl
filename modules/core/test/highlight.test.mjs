// node --test modules/core/test/*.test.mjs (after npm run build) — highlighting a plan's JSON (modules/core/src/parser/highlight.ts).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DESK_TYPES, DOOR_TYPES, FENCE_TYPES, FURNITURE_TYPES, HALF_CORNERS, ROOF_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES, TERRACE_TYPES, BIDET_TYPES, TOILET_TYPES } from "@plandl/core/internal";
import { COMMANDS, highlightGrammar, highlightPlandl, tokenizePlandl, VALUE_WORDS } from "@plandl/core/internal";

const root = new URL("../../../", import.meta.url).pathname;
const pairs = (source) => tokenizePlandl(source).filter(({ kind }) => kind !== "text" && kind !== "punctuation").map(({ kind, text }) => `${kind}:${text}`);

function plans(directory) {
  return readdirSync(`${root}${directory}`, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return plans(`${directory}/${entry.name}`);
    return entry.name.endsWith(".plandl.json") ? [`${directory}/${entry.name}`] : [];
  });
}

test("a part's key shows its kind, its name and its options; a bare key is a parameter", () => {
  assert.deepEqual(pairs('"room:Living":{"type":"living","x":[0,2]}'), ["keyword:room", "name:Living", "attribute:\"type\"", "constant:\"living\"", "attribute:\"x\"", "number:0", "number:2"]);
  assert.deepEqual(pairs('"sofa:1":{"wall":"left","offset":".5m"}'), ["furniture:sofa", "name:1", "attribute:\"wall\"", "constant:\"left\"", "attribute:\"offset\"", "number:\".5m\""]);
  assert.deepEqual(pairs('"bed:1:Bedroom:Kid" : {}'), ["furniture:bed", "name:1", "option::Bedroom:Kid"]);
  assert.deepEqual(pairs('"grid":{"lines_x":["4.1m","+2m"]}'), ["attribute:\"grid\"", "attribute:\"lines_x\"", "number:\"4.1m\"", "number:\"+2m\""]);
  // A kind the language does not have is read as a parameter, as the checker reads it.
  assert.deepEqual(pairs('"thing:1":{}'), ["attribute:\"thing:1\""]);
  for (const command of COMMANDS) {
    const [, kind] = tokenizePlandl(`"${command.toLowerCase()}:A":1`);
    assert.deepEqual(kind, { kind: FURNITURE_TYPES.includes(command) ? "furniture" : "keyword", text: command.toLowerCase() });
  }
  for (const kind of ["building", "plot", "storey", "group", "gridline"]) assert.equal(tokenizePlandl(`"${kind}:A":{}`)[1].kind, "keyword", kind);
});

test("a note is a comment, inferred values are inferred, a wall is a wall, a hash is read whole", () => {
  assert.deepEqual(pairs('"note":"The \\"big\\" room: \\"x\\":1","label":"Main bed"'), ['comment:"note":"The \\"big\\" room: \\"x\\":1"', "attribute:\"label\"", "string:\"Main bed\""]);
  assert.deepEqual(pairs('"inferred":{"area":"20.91sqm"}'), ["infer:\"inferred\"", "attribute:\"area\"", "number:\"20.91sqm\""]);
  assert.deepEqual(pairs('"wall":"En-suite.top","from":"Living.bottom_left","between":["Hall","WC"]'), [
    "attribute:\"wall\"", "wall-side:\"En-suite.top\"", "attribute:\"from\"", "wall-side:\"Living.bottom_left\"", "attribute:\"between\"", "string:\"Hall\"", "string:\"WC\""
  ]);
  assert.deepEqual(pairs('"hash":"5Kd3qZ","glass":true,"x":-1.5e3,"y":null'), ["attribute:\"hash\":", "hash:\"5Kd3qZ\"", "attribute:\"glass\"", "constant:true", "attribute:\"x\"", "number:-1.5e3", "attribute:\"y\"", "constant:null"]);
});

test("every value word of the language is a constant", () => {
  for (const word of new Set([...VALUE_WORDS, ...ROOM_TYPES, ...TERRACE_TYPES, ...DOOR_TYPES, ...FENCE_TYPES, ...ROOF_TYPES, ...HALF_CORNERS, ...BIDET_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TABLE_TYPES, ...DESK_TYPES, ...TOILET_TYPES])) {
    const expected = word === "TRUE" || word === "FALSE" ? "string" : "constant";
    assert.deepEqual(pairs(`"type":"${word.toLowerCase()}"`), ["attribute:\"type\"", `${expected}:"${word.toLowerCase()}"`], word);
  }
});

test("every example and tutorial step comes back whole, with no character left plain but spaces", () => {
  const files = plans("examples");
  assert.ok(files.length > 10);
  for (const path of files) {
    const source = readFileSync(`${root}${path}`, "utf8");
    const tokens = tokenizePlandl(source);
    assert.equal(tokens.map(({ text }) => text).join(""), source, path);
    for (const { kind, text } of tokens) {
      if (kind === "text") assert.match(text, /^\s+$/, `${path}: ${JSON.stringify(text)}`);
    }
  }
});

test("any text comes back whole, and the HTML is escaped", () => {
  for (const source of ["", "\n", '{"a":"<b>&"', '"open', "x y\r\n# é → ²", "[..] 3 x 4 ... :)", 'ROOM NAME=Hall X=[0,1]']) {
    assert.equal(tokenizePlandl(source).map(({ text }) => text).join(""), source);
  }
  // A name is drawn in the text's colour, without a span.
  assert.equal(highlightPlandl('{"room:Hall":{"label":"<b>&"}}'), '<span class="p">{</span><span class="p">"</span><span class="k">room</span><span class="p">:</span>Hall<span class="p">"</span><span class="p">:</span><span class="p">{</span><span class="na">"label"</span><span class="p">:</span><span class="s2">"&lt;b&gt;&amp;"</span><span class="p">}</span><span class="p">}</span>');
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
