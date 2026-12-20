// node --test modules/viewer/test/*.test.mjs (after npm run build) — from a press on the drawing to the object in the
// plan's JSON (pick.ts), and a diagnostic as the viewers list it (diagnostic-text.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyPatch, parsePlan, resolvePlan, valueAt } from "@plandl/core/internal";

const { elementAt, jsonValueRange } = await import("../dist/pick.js");
const { diagnosticText } = await import("../dist/diagnostic-text.js");

const root = new URL("../../../", import.meta.url).pathname;
const source = readFileSync(`${root}examples/options.plandl.json`, "utf8");
const parsed = parsePlan(source);
const plan = resolvePlan(parsed.document, parsed.diagnostics);
const map = parsed.document.json;

/** The JSON Pointer of what a press at a plan point picks, and the text of its object. */
function pick(x, y) {
  const picked = elementAt(plan, { x, y });
  if (!picked) return undefined;
  const pointer = map.pointers[picked.location.line - 1];
  const { line, column } = map.positions.get(pointer);
  const [start, end] = jsonValueRange(source, line, column);
  return { kind: picked.kind, pointer, text: source.slice(start, end) };
}

const room = (name) => plan.rooms.find((candidate) => candidate.name === name);

test("a press in a room picks the room's object, and its text is the whole object, key and all", () => {
  const bath = room("Bath");
  const found = pick((bath.bounds.minX + bath.bounds.maxX) / 2, bath.bounds.minY + 1500);
  assert.equal(found.pointer, "/building:House/room:Bath");
  assert.ok(found.text.startsWith('"room:Bath":{'));
  assert.ok(found.text.endsWith("}"));
  assert.deepEqual(JSON.parse(`{${found.text}}`)["room:Bath"], valueAt(JSON.parse(source), found.pointer));
});

test("a press on a piece of furniture picks it, and one on a door picks the door", () => {
  const sofa = plan.furniture.find((piece) => piece.type === "SOFA");
  const centre = sofa.footprint.reduce((sum, point) => ({ x: sum.x + point.x / sofa.footprint.length, y: sum.y + point.y / sofa.footprint.length }), { x: 0, y: 0 });
  assert.deepEqual(pick(centre.x, centre.y), { kind: "furniture", pointer: "/building:House/room:Living/sofa:1", text: '"sofa:1":{"wall":"left","offset":"200mm","padding":"100mm","width":"2.2m"}' });
  const door = plan.openings.find((opening) => opening.type === "DOOR" && opening.room === "Hall" && opening.wall.endsWith("BOTTOM"));
  const found = pick((door.start.x + door.end.x) / 2, (door.start.y + door.end.y) / 2 + 40);
  assert.equal(found.kind, "opening");
  assert.equal(found.pointer, "/building:House/room:Hall/door:1");
});

test("a press off the plan picks nothing; a plot spec's buildings are other plans, so it picks nothing", () => {
  assert.equal(elementAt(plan, { x: -5000, y: -5000 }), undefined);
  assert.equal(elementAt({ ...plan, plot: {} }, { x: 1000, y: 1000 }), undefined);
});

test("a value's range: a member from its key, an item or the whole from the value; strings may hold braces", () => {
  const text = '{\n  "a":{"b":"}{\\"","c":[1,{"d":2}]},\n  "e": 12.5 ,\n  "f":"x"\n}';
  const slice = (line, column) => {
    const range = jsonValueRange(text, line, column);
    return range && text.slice(...range);
  };
  assert.equal(slice(1, 1), text);
  assert.equal(slice(2, 3), '"a":{"b":"}{\\"","c":[1,{"d":2}]}');
  assert.equal(slice(3, 3), '"e": 12.5');
  assert.equal(slice(4, 3), '"f":"x"');
  assert.equal(slice(9, 1), undefined);
});

test("a diagnostic's text has its line, column and JSON Pointer; one about the whole plan has neither", () => {
  const broken = applyPatch(source, '{"building:House":{"room:Bath":{"x":[2,9]}}}').source;
  const resolved = resolvePlan(parsePlan(broken).document, parsePlan(broken).diagnostics);
  const error = resolved.diagnostics.find((diagnostic) => diagnostic.severity === "error");
  assert.ok(error, "the patch breaks the plan");
  assert.match(diagnosticText(error), /^\d+:\d+ \/building:House\/room:Bath\S* [A-Z_]+ /);
  assert.equal(diagnosticText({ code: "X", message: "m.", severity: "error" }), "X m.");
});
