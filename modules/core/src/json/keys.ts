// A PlanDL 1.0 plan is JSON: named objects nested in each other. This file holds what reading and writing it share:
// keys, the language's words, and values.
//
// Keys are "kind:name" for what there may be several of, "kind:name:group:option" (one group:option pair for each option
// it needs) for what is in the plan only when its options are picked, and a bare kind for what a building has once
// (grid, default, apartment). The compiler reads a plan as lines (parser/parser.ts): lower.ts writes the JSON as those lines, and
// raise.ts reads lines back into JSON.

import { COMMANDS, PLOT_COMMANDS, VALUE_WORDS } from "../parser/parser.js";

/** A JSON object of a plan. */
export type JsonObject = Record<string, any>;

/** Kinds a building has once: keyed bare, "grid". */
export const UNIQUE = new Set(["APARTMENT", "GRID", "DEFAULT"]);
/** Kinds whose NAME is their key's name. */
export const NAMED = new Set(["ROOM", "TERRACE", "STAIR", "VOID", "STOREY", "GRIDLINE", "GROUP", "GATE", "PATH", "CARPORT", "POOL", "PLOT", "BUILDING"]);
/** Of those, the ones that may go unnamed: a key name of digits is no NAME. */
export const OPTIONAL_NAME = new Set(["PATH", "GATE"]);
/** Spaces: what a wall's name names, and what holds the elements on its walls. */
export const SPACES = new Set(["ROOM", "TERRACE", "STAIR", "VOID"]);
export const WALL_SIDE = /^(.+)_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/;
/** The order a building's parts are written in. */
export const ORDER = ["note", "apartment", "grid", "gridline", "default", "bearing", "group", "room", "terrace", "stair", "void", "door", "opening", "partition", "column", "roof", "chimney", "vent", "steps", "railing"];

/**
 * Kinds whose name is free, so an object holding just one of them may key it bare, "bed" for "bed:1": every kind but
 * the named ones (a room is keyed by its name) and what a plan has once. Where a kind's word is a parameter's too (a
 * building's "mirror", a door's "opening", a plot's "fence"), an object is the part and any other value the parameter.
 * A bare key takes no options.
 */
export const BARE = new Set(
  [...COMMANDS, ...PLOT_COMMANDS]
    .filter((kind) => (!NAMED.has(kind) || OPTIONAL_NAME.has(kind)) && !UNIQUE.has(kind) && !["VERSION", "GROUP"].includes(kind))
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
/**
 * A part of an object, rather than one of its parameters: "room:Hall". A bare key is a part when it holds an object: a
 * plot's "flowers":{...} is a flower bed, a table's "flowers":true a parameter.
 */
export const isChild = (key: string, value: unknown): boolean => key.includes(":") || (isBare(key) && isObject(value));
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
// One-letter words (a stair's "l", "u" and "c") are the value of no parameter that takes a name, so C may be a name.
const WORDS = new Set<string>(VALUE_WORDS.filter((word) => word.length > 1));
export const SIDES = "TOP_LEFT|TOP_RIGHT|BOTTOM_LEFT|BOTTOM_RIGHT|TOP|BOTTOM|LEFT|RIGHT|DIAGONAL";
const NAME_SIDE = new RegExp(`^(.+?)_(${SIDES})$`);
const NAME_SIDE_JSON = new RegExp(`^(.+)\\.(${SIDES.toLowerCase()})$`);

/** A name other objects point at: a capital letter, then letters, digits, _ and dashes, so no word of the language is one. */
const NAME = /^[A-Z][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*$/;
/** What of a name is the language's: OUTSIDE, or the ending of Hall_LEFT, which the compiler's lines read as a wall. */
export const wordInName = (name: string): string | undefined =>
  WORDS.has(name) || /^EDGE\d+$/.test(name) ? name : NAME_SIDE.exec(name)?.[2];
/** Whether a space, storey, plan, building, grid line, gate, group or option may have this name. */
export const isName = (name: string): boolean => NAME.test(name) && wordInName(name) === undefined;
/** A name like the one given that may be used: "main bedroom" is MainBedroom, OUTSIDE is Outside. */
export function suggestName(name: string): string {
  const plain = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const words = plain.split(/[^A-Za-z0-9]+/).filter(Boolean);
  let joined = words.map((word) => word[0]!.toUpperCase() + word.slice(1)).join("").replace(/^\d+/, "");
  if (wordInName(joined) !== undefined) joined = joined[0]! + joined.slice(1).toLowerCase();
  joined = joined.replace(/^./, (letter) => letter.toUpperCase());
  return isName(joined) ? joined : "";
}
/** A word written in capitals, as the lines before 1.0 had them, and as JSON has it: OUTSIDE is outside, Hall.TOP and Hall_TOP Hall.top. */
export function lowercaseWord(field: string, text: string): string | undefined {
  if (!NAME_FIELDS.has(field)) return /[A-Z]/.test(text) ? text.toLowerCase() : undefined;
  // Front may be a gate the plan lacks: only a side, an edge and outside stand where a name does.
  if (text !== text.toLowerCase() && new RegExp(`^(${SIDES}|OUTSIDE|EDGE\\d+)$`, "i").test(text)) return text.toLowerCase();
  const side = new RegExp(`^(.+?)(?:\\.(${SIDES})|_(${SIDES}))$`, "i").exec(text);
  const word = side?.[2] ?? side?.[3];
  return word !== undefined && (side![3] !== undefined ? word === word.toUpperCase() : word !== word.toLowerCase()) ? `${side![1]}.${word.toLowerCase()}` : undefined;
}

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
  return Array.isArray(value) ? value.map(one) : one(value);
}

/** A JSON value as a line's parameter value: AT's pair is a point, as is each of POINTS's. */
export function lineValue(value: unknown, field: string): string {
  const one = (entry: unknown): string => {
    if (entry === true) return "TRUE";
    if (entry === false) return "FALSE";
    if (typeof entry === "number") return String(entry);
    if (Array.isArray(entry)) return `(${one(entry[0])},${one(entry[1])})`;
    // A label is text on one line, whatever it says: "900" is no number, and a line break is a space.
    if (field === "label") return JSON.stringify(String(entry).replace(/[\s\u0000-\u001f]+/g, " ").trim());
    const text = wordToLine(field, String(entry));
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(text) || /^[+-]?\d+(\.\d+)?[a-z]*$/.test(text) ? text : JSON.stringify(text);
  };
  if (field === "at" && Array.isArray(value)) return one(value);
  return Array.isArray(value) ? `[${value.map(one).join(",")}]` : one(value);
}

/** The object that says how a group is picked, and its JSON Pointer: in the plan or the plot, or in one of a plan's storeys. */
export function groupObject(container: JsonObject, group: string, at = ""): { object: JsonObject; at: string } | undefined {
  const key = `group:${group}`;
  if (isObject(container[key])) return { object: container[key], at: `${at}${pointer(key)}` };
  for (const [storey, value] of Object.entries(container)) {
    if (kindOf(storey) === "storey" && isObject(value) && isObject(value[key])) return { object: value[key], at: `${at}${pointer(storey)}${pointer(key)}` };
  }
  return undefined;
}
