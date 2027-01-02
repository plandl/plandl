// PlanDL 1.0 plans are JSON. This reads one (parsePlan), writes plandl infer's values into it (inferPlan), turns or
// mirrors it (orientPlan) and changes it with a JSON Merge Patch (applyPatch). Under them the compiler reads the plan as
// lines (lower.ts), and every diagnostic is given back at the JSON it is about (locate.ts).

import { inferSource } from "../infer.js";
import { parseLines, readLineWords } from "../parser/parser.js";
import { orientSource } from "../parser/orient.js";
import { resolvePlan } from "../resolve.js";
import type { ResolveOptions } from "../compose.js";
import type { Diagnostic, JsonSourceMap, ParseResult, ResolvedPlan } from "../types.js";
import { changesOf, formatPlan, mergePatch, type PlanChange } from "./format.js";
import { isChild, isObject, kindOf, nameOf, optionsOfKey, SPACES, valueAt, WALL_SIDE, type JsonObject } from "./keys.js";
import { locateDiagnostics } from "./locate.js";
import { lowerPlan } from "./lower.js";
import { inferredOf, objectOf, splitComment, type LineRecord } from "./raise.js";
import { readJson } from "./read.js";
import { capitals, jsonRules, planNames, spaceKinds } from "./rules.js";
import { validatePlan } from "./schema.js";
import { tooNew } from "./versions.js";
import { BASE_VERSION } from "../version.js";

const error = (code: string, message: string, at = "", line = 1, column = 1): Diagnostic => ({ code, message, severity: "error", location: { line, column, pointer: at } });

/**
 * Reads a plan's JSON: its syntax, keys written twice, the schema, the JSON's own rules, then the compiler's reading of
 * its lines. Every diagnostic is at the JSON it is about. While the JSON has errors of its own the compiler does not
 * read it, and the document is empty.
 */
export function parsePlan(source: string): ParseResult {
  const empty = { definitions: [], unread: true as const };
  if (!/^\s*[{[]/.test(source.replace(/^\uFEFF/, "")) && source.trim() !== "") {
    return { document: empty, diagnostics: [error("NOT_JSON", `A PlanDL plan is JSON, an object that starts with {: {"version":"${BASE_VERSION}","plan:House":{"grid":{...},"room:Living":{...}}}.`)] };
  }
  const read = readJson(source);
  if (read.json === undefined) return { document: empty, diagnostics: read.diagnostics };
  if (!isObject(read.json)) return { document: empty, diagnostics: [error("NOT_A_PLAN", 'A plan is a JSON object: {"version":"1.0","plan:House":{...}}.')] };
  const json = read.json;
  const own = jsonRules(json);
  const where = (diagnostic: Diagnostic): Diagnostic => {
    const at = diagnostic.location?.pointer ?? "";
    const position = read.positions.get(at) ?? read.positions.get(at.slice(0, at.lastIndexOf("/"))) ?? { line: 1, column: 1 };
    return { ...diagnostic, location: { line: position.line, column: position.column, pointer: at } };
  };
  // Where the JSON's own rules apply, they say more than the schema.
  const unknown = validatePlan(json);
  const schema = unknown
    .filter((problem) => !own.some((rule) => rule.code !== "WORD_CASE" && problem.pointer.startsWith(rule.location!.pointer!)))
    .map((problem) => error("SCHEMA", `${problem.pointer || "The plan"}: ${problem.message}`, problem.pointer));
  // Where a value should not be at all, how it is spelled is no matter.
  const spelled = own.filter((rule) => rule.code !== "WORD_CASE" || !unknown.some((problem) => rule.location!.pointer!.startsWith(problem.pointer)));
  const diagnostics = [...read.diagnostics, ...spelled.map(where), ...schema.map(where)];
  const newer = tooNew(json);
  if (newer) diagnostics.push(where(newer));
  else if (json.version === undefined) {
    diagnostics.push({ code: "MISSING_VERSION", message: `The plan has no "version", so it is read as PlanDL ${BASE_VERSION}. Start it with "version":"${BASE_VERSION}".`, severity: "warning", location: { line: 1, column: 1, pointer: "" } });
  }
  const lowered = lowerPlan(json);
  diagnostics.push(...lowered.diagnostics.map(where));
  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) return { document: empty, diagnostics };
  const map: JsonSourceMap = { text: lowered.text, pointers: lowered.pointers, positions: read.positions, spaceKinds: spaceKinds(json), names: new Set([...planNames(json), ...capitals(json)]) };
  const parsed = parseLines(lowered.text);
  return { document: { ...parsed.document, json: map }, diagnostics: [...diagnostics, ...locateDiagnostics(parsed.diagnostics, map)] };
}

/** The JSON of a plan's text, or undefined when it has errors as JSON. */
function jsonOf(source: string): JsonObject | undefined {
  const read = readJson(source);
  return isObject(read.json) && read.diagnostics.length === 0 ? read.json : undefined;
}

/** Writes values the compiler gives for its lines into the objects they came from. */
function writeBack(json: JsonObject, map: JsonSourceMap, lines: string, write: (object: JsonObject, record: LineRecord, at: string) => void): void {
  lines.split("\n").forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || /^(VERSION|PLAN)\s/.test(trimmed)) return;
    const at = map.pointers[index];
    if (at === undefined) return;
    const object = at === "" ? json : valueAt(json, at);
    if (!isObject(object)) return;
    const [code] = splitComment(trimmed);
    const read = readLineWords(code, index + 1, []);
    if (!read || read.words.length === 0) return;
    const keyword = read.words[0]!.text;
    write(object, { keyword, fields: read.fields as Record<string, unknown>, line: index + 1, ...(inferredOf(code, keyword) ? { inferred: inferredOf(code, keyword)! } : {}) }, at);
  });
}

/**
 * plandl infer: the plan with what the compiler computes for each object written in its "inferred" (areas, dimensions,
 * a door's rooms and its swing), which check then holds the plan to. Undefined when the plan has errors.
 */
export function inferPlan(source: string, options: ResolveOptions = {}): { source?: string; plan: ResolvedPlan } {
  const parsed = parsePlan(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics, options);
  const json = jsonOf(source);
  const map = parsed.document.json;
  if (!json || !map || plan.diagnostics.some((diagnostic) => diagnostic.severity === "error")) return { plan };
  const result = structuredClone(json);
  writeBack(result, map, inferSource(map.text, parsed.document, plan), (object, record) => {
    // Its inferred after its own parameters, before its parts.
    const entries = Object.entries(object).filter(([key]) => key !== "inferred");
    const own = entries.filter(([key, value]) => !isChild(key, value));
    for (const key of Object.keys(object)) delete object[key];
    Object.assign(object, Object.fromEntries(own), record.inferred ? { inferred: record.inferred } : {}, Object.fromEntries(entries.filter(([key, value]) => isChild(key, value))));
  });
  return { source: formatPlan(result), plan };
}

/** A door turned from between two spaces to a place on a wall goes into the space whose wall it is, its wall a side. */
function moveIntoSpaces(container: JsonObject): void {
  for (const [key, value] of Object.entries(container)) {
    if (!isChild(key, value) || !isObject(value)) continue;
    if (kindOf(key) === "plan" || kindOf(key) === "storey") moveIntoSpaces(value);
    const [, name, side] = typeof value.wall === "string" ? /^(.+)\.([a-z]+)$/.exec(value.wall) ?? [] : [];
    const space = name === undefined ? undefined : Object.entries(container).find(([other]) => SPACES.has(kindOf(other).toUpperCase()) && nameOf(other) === name && optionsOfKey(other).length === 0)?.[1];
    if (!isObject(space)) continue;
    delete container[key];
    let free = key;
    for (let n = 2; free in space; n += 1) free = key.includes(":") ? key.replace(/^([^:]+:[^:]+)/, `$1-${n}`) : `${key}:${n}`;
    space[free] = { ...value, wall: side };
  }
}

/**
 * The plan turned clockwise by quarter turns, after mirroring it left to right when `mirror`: every object's place,
 * walls and sides as the turned plan has them. Undefined when it cannot be turned (it has errors).
 */
export function orientPlan(source: string, quarterTurns: number, mirror = false): string | undefined {
  const json = jsonOf(source);
  const parsed = parsePlan(source);
  const map = parsed.document.json;
  if (!json || !map || parsed.diagnostics.some((diagnostic) => diagnostic.severity === "error")) return undefined;
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (turns === 0 && !mirror) return formatPlan(json);
  const turned = orientSource(map.text, turns, mirror);
  const result = structuredClone(json);
  writeBack(result, map, turned, (object, record, at) => {
    // An element on a space's wall keeps its wall a side of that space.
    const parentKey = at.split("/").slice(-2, -1)[0]?.replace(/~1/g, "/").replace(/~0/g, "~") ?? "";
    const inSpace = SPACES.has(kindOf(parentKey).toUpperCase());
    const wall = typeof record.fields.WALL === "string" ? WALL_SIDE.exec(record.fields.WALL) : null;
    const fresh = objectOf(record, inSpace && (wall || record.keyword === "RAILING") ? ["WALL"] : []);
    delete fresh.note;
    // A storey's level is no parameter of its line, whose place says it.
    if (record.keyword === "STOREY") {
      delete fresh.basement;
      if (object.level !== undefined) fresh.level = object.level;
    }
    const children = Object.entries(object).filter(([key, value]) => isChild(key, value) || key === "grid" || key === "default");
    const note = object.note;
    for (const key of Object.keys(object)) delete object[key];
    Object.assign(object, note !== undefined ? { note } : {}, inSpace && wall ? { wall: wall[2]!.toLowerCase() } : {}, fresh, Object.fromEntries(children));
  });
  moveIntoSpaces(result);
  return formatPlan(result);
}

/** A plan changed by a JSON Merge Patch (RFC 7396), and what the patch did to it, object by object. */
export function applyPatch(source: string, patch: string): { source?: string; changes: PlanChange[]; diagnostics: Diagnostic[] } {
  const plan = readJson(source);
  const change = readJson(patch);
  const diagnostics = [...plan.diagnostics, ...change.diagnostics.map((diagnostic) => ({ ...diagnostic, message: `In the patch: ${diagnostic.message}` }))];
  if (!isObject(plan.json) || !isObject(change.json) || diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    if (change.json !== undefined && !isObject(change.json)) diagnostics.push(error("NOT_A_PATCH", 'A patch is a JSON object, the part of the plan that changes: {"plan:House":{"room:Living":{"sofa":{"width":2600}}}}. null deletes.'));
    return { changes: [], diagnostics };
  }
  const changed = mergePatch(plan.json, change.json);
  return { source: formatPlan(changed), changes: changesOf(plan.json, changed), diagnostics };
}
