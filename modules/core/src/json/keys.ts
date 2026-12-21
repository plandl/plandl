// A PlanDL 1.0 plan is JSON: named objects nested in each other. This file holds what reading and writing it share:
// keys, the language's words, and values.
//
// Keys are "kind:name" for what there may be several of, "kind:name:group:option" (one group:option pair for each option
// it needs) for what is in the plan only when its options are picked, and a bare kind for what a building has once
// (grid, default). The compiler reads a plan as lines (parser/parser.ts): lower.ts writes the JSON as those lines, and
// raise.ts reads lines back into JSON.

import { COMMANDS, PLOT_COMMANDS, VALUE_WORDS } from "../parser/parser.js";

/** A JSON object of a plan. */
export type JsonObject = Record<string, any>;

/** Kinds a building has once: keyed bare, "grid". */
export const UNIQUE = new Set(["GRID", "DEFAULT"]);
/** Kinds whose NAME is their key's name. */
export const NAMED = new Set(["ROOM", "TERRACE", "STAIR", "VOID", "STOREY", "GRIDLINE", "GROUP", "GATE", "PATH", "CARPORT", "POOL", "PLOT", "BUILDING"]);
/** Of those, the ones that may go unnamed: a key name of digits is no NAME. */
export const OPTIONAL_NAME = new Set(["PATH", "GATE"]);
/** Spaces: what a wall's name names, and what holds the elements on its walls. */
export const SPACES = new Set(["ROOM", "TERRACE", "STAIR", "VOID"]);
export const WALL_SIDE = /^(.+)_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/;
/** The order a building's parts are written in. */
export const ORDER = ["note", "grid", "gridline", "default", "bearing", "group", "room", "terrace", "stair", "void", "door", "opening", "column", "roof", "chimney", "vent"];

/**
 * Kinds whose name is free, so an object holding just one of them may key it bare, "bed" for "bed:1": every kind but
 * the named ones (a room is keyed by its name), what a plan has once, and the kinds whose word is a parameter's too
 * (a building's "mirror", a window's "opening", a plot's "fence", a group's "default"). A bare key takes no options.
 */
export const BARE = new Set(
  [...COMMANDS, ...PLOT_COMMANDS]
    .filter((kind) => (!NAMED.has(kind) || OPTIONAL_NAME.has(kind)) && !UNIQUE.has(kind) && !["VERSION", "GROUP", "OPENING", "MIRROR", "FENCE"].includes(kind))
    .map((kind) => kind.toLowerCase())
);
/** The name a bare key's object has: "bed" is "bed:__default". It is never written: keyFor gives the bare key back. */
export const DEFAULT_NAME = "__default";
export const isBare = (key: string): boolean => BARE.has(key);
export const kindOf = (key: string): string => (key.includes(":") ? key.slice(0, key.indexOf(":")) : key);
export const nameOf = (key: string): string => (isBare(key) ? DEFAULT_NAME : (key.split(":")[1] ?? ""));
/** A key's group:option pairs, after its kind and name. */
export function pairsOfKey(key: string): Array<[string, string]> {
  const parts = key.split(":").slice(2);
  const pairs: Array<[string, string]> = [];
  for (let index = 0; index + 1 < parts.length; index += 2) pairs.push([parts[index]!, parts[index + 1]!]);
  return pairs;
}
export const optionsOfKey = (key: string): string[] => pairsOfKey(key).map(([, option]) => option);
/** kind:name, then group:option for each option the object needs; an option with no group in `groupOf` is its own. */
export function keyFor(kind: string, name: string | number, options: readonly string[] = [], groupOf: ReadonlyMap<string, string> = new Map()): string {
  // A bare key takes no options: with them, the object is the kind's first.
  if (name === DEFAULT_NAME) return options.length === 0 ? kind : keyFor(kind, 1, options, groupOf);
  return `${kind}:${name}${options.map((option) => `:${groupOf.get(option) ?? option}:${option}`).join("")}`;
}
/** The key of a kind's object with a name, whatever its options. */
export const findKey = (container: JsonObject, kind: string, name: string): string | undefined => Object.keys(container).find((key) => kindOf(key) === kind && nameOf(key) === name);
/** A part of an object, rather than one of its parameters: "room:Hall". */
export const isChild = (key: string): boolean => key.includes(":") || isBare(key);
/** A JSON Pointer (RFC 6901) to the keys. */
export const pointer = (...keys: Array<string | number>): string => keys.map((key) => `/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`).join("");
/** The value a JSON Pointer names. */
export function valueAt(json: unknown, path: string): unknown {
  return path
    .split("/")
    .slice(1)
    .map((key) => key.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((object, key) => (object !== null && typeof object === "object" ? (object as JsonObject)[key] : undefined), json);
}
export const isObject = (value: unknown): value is JsonObject => value !== null && typeof value === "object" && !Array.isArray(value);

/** Parameters whose values are names, or a name with a side or corner: there only the language's own words change case. */
const NAME_FIELDS = new Set(["label", "wall", "merge", "between", "from", "to", "over", "x", "y", "gables", "covers", "building", "plan", "hash", "default", "access", "connects", "swings_into", "in", "name"]);
const WORDS = new Set<string>(VALUE_WORDS);
export const SIDES = "TOP_LEFT|TOP_RIGHT|BOTTOM_LEFT|BOTTOM_RIGHT|TOP|BOTTOM|LEFT|RIGHT|DIAGONAL";
const NAME_SIDE = new RegExp(`^(.+?)_(${SIDES})$`);
const NAME_SIDE_JSON = new RegExp(`^(.+)\\.(${SIDES.toLowerCase()})$`);

/** A word of the compiler's lines as JSON writes it: the language's words lowercase, names as written, Living_TOP as Living.top. */
export function wordToJson(field: string, text: string): string {
  if (NAME_FIELDS.has(field)) {
    if (WORDS.has(text) || /^EDGE\d+$/.test(text)) return text.toLowerCase();
    const side = NAME_SIDE.exec(text);
    return side ? `${side[1]}.${side[2]!.toLowerCase()}` : text;
  }
  return /^[A-Z][A-Z0-9_]*$/.test(text) ? text.toLowerCase() : text;
}

/** A JSON word as the compiler's lines write it. */
export function wordToLine(field: string, text: string): string {
  if (NAME_FIELDS.has(field)) {
    if ((text === text.toLowerCase() && WORDS.has(text.toUpperCase())) || /^edge\d+$/.test(text)) return text.toUpperCase();
    const side = NAME_SIDE_JSON.exec(text);
    return side ? `${side[1]}_${side[2]!.toUpperCase()}` : text;
  }
  return /^[a-z][a-z0-9_]*$/.test(text) ? text.toUpperCase() : text;
}

/** A word, a length or a point as the line reader gives it. */
interface RawValue {
  raw?: string;
  value?: number;
  unit?: string;
  sign?: "+" | "-";
  x?: RawValue;
  y?: RawValue;
}

/** Millimetres in each unit of a length the compiler's lines write. */
const MILLIMETRES: Record<string, number> = { mm: 1, cm: 10, m: 1000 };

/** A number with no float noise: 4.2 m is 4200, not 4200.000000000001. */
const tidy = (value: number): number => Number(value.toFixed(3));

/**
 * A parameter's value as JSON: a length as a number of millimetres (3.4m is 3400), an area, which only infer writes, as a
 * number of square metres, plain numbers as numbers, points as [x, y], TRUE as true.
 */
export function jsonValue(value: unknown, field: string): unknown {
  const scalar = (entry: RawValue): unknown => {
    if (typeof entry.value !== "number") return entry.raw;
    if (entry.unit === undefined || entry.unit === "sqm") return tidy(entry.value);
    const unit = MILLIMETRES[entry.unit];
    return unit === undefined ? entry.raw : tidy(entry.value * unit);
  };
  const one = (entry: unknown): unknown => {
    if (typeof entry === "string") return entry === "TRUE" ? true : entry === "FALSE" ? false : wordToJson(field, entry);
    if (entry !== null && typeof entry === "object" && "x" in entry && "y" in entry && !("raw" in entry)) return [scalar((entry as RawValue).x!), scalar((entry as RawValue).y!)];
    return entry !== null && typeof entry === "object" ? scalar(entry as RawValue) : entry;
  };
  if ((field === "lines_x" || field === "lines_y") && Array.isArray(value)) return absoluteLines(value.map(one), value as RawValue[]);
  return Array.isArray(value) ? value.map(one) : one(value);
}

/**
 * The base grid's lines as positions from line 0: a line written relative to the one before (+3m) or back from the
 * one after (-1.2m), as lines could be before 1.0, becomes where it lies. One that cannot be placed is left as it was.
 */
function absoluteLines(values: unknown[], raw: RawValue[]): unknown[] {
  const lines: Array<number | undefined> = values.map((value, index) => (raw[index]?.sign === undefined && typeof value === "number" ? value : undefined));
  for (let index = 0; index < values.length; index += 1) {
    const previous = index === 0 ? 0 : lines[index - 1];
    if (raw[index]?.sign === "+" && previous !== undefined && typeof values[index] === "number") lines[index] = tidy(previous + (values[index] as number));
  }
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const next = lines[index + 1];
    if (raw[index]?.sign === "-" && next !== undefined && typeof values[index] === "number") lines[index] = tidy(next + (values[index] as number));
  }
  return values.map((value, index) => lines[index] ?? value);
}

/** A JSON value as a line's parameter value: AT's pair is a point, as is each of POINTS's. */
export function lineValue(value: unknown, field: string): string {
  const one = (entry: unknown): string => {
    if (entry === true) return "TRUE";
    if (entry === false) return "FALSE";
    if (typeof entry === "number") return String(entry);
    if (Array.isArray(entry)) return `(${one(entry[0])},${one(entry[1])})`;
    const text = wordToLine(field, String(entry));
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(text) || /^[+-]?\d+(\.\d+)?[a-z]*$/.test(text) ? text : JSON.stringify(text);
  };
  if (field === "at" && Array.isArray(value)) return one(value);
  return Array.isArray(value) ? `[${value.map(one).join(",")}]` : one(value);
}
