// The compiler's messages, written for lines, as a JSON plan's: a fix a message gives as a line, DOOR
// BETWEEN=[OUTSIDE,Living] WIDTH=900mm, or a parameter, OFFSET=900mm, it gives as JSON,
// "door:outside-Living":{"between":["outside","Living"],"width":900} and "offset":900; a wall, Living_BOTTOM, as
// Living.bottom; a command or parameter named alone, BED and DEPTH, as "bed:…" and "depth".

import { COMMANDS, PLOT_COMMANDS, VALUE_WORDS, parameterNames, readLineWords } from "../parser/parser.js";
import { ROOM_TYPES } from "../types.js";
import { jsonValue, SIDES } from "./keys.js";

// A number with its unit, not the start of a word such as a hash, 28H4YMn...
const VALUE = String.raw`(?:\.\.\.|\[[^\]]*\]|\([^)]*\)|"[^"]*"|[+-]?\d+(?:\.\d+)?[a-z]*(?![A-Za-z0-9_])|[A-Za-z0-9_]+)`;
const RUN = new RegExp(String.raw`\b(?:([A-Z][A-Z_]*) )?((?:[A-Z][A-Z0-9_]*=${VALUE})(?: [A-Z][A-Z0-9_]*=${VALUE})*)`, "g");
// The values of "type" and the like that a message names alone: a HIP roof, SLIDING, an OVAL table.
const TYPE_WORDS = ["HIP", "GABLE", "SHED", "FLAT", "HINGED", "SLIDING", "POCKET", "SECTIONAL", "ROLLER", "TILT", "COFFEE", "VANITY", "SEATED", "SQUAT", "SOLID", "OPEN", "SLATS", "DECIDUOUS", "CONIFER", "BIRCH", "FRUIT", "PALM", "EVERGREEN", "FLOWERING", "LEAFY", "UPRIGHT", "GARDEN", "ROUND", "OVAL", "GLASS"];
const WORDS = new Set<string>([...VALUE_WORDS, ...ROOM_TYPES, ...TYPE_WORDS]);
/** The kinds named by their word alone, "grid", not "grid:…": what a plan has one of, and what a terrace mostly has one of. */
const SINGLE = new Set(["grid", "default", "apartment", "version", "steps", "railing"]);
const keyOf = (kind: string, name = "…"): string => (SINGLE.has(kind) ? `"${kind}"` : `"${kind}:${name}"`);
/** Capitals that are no word of the language. */
const KEPT = new Set(["LED", "JSON", "SVG", "PNG"]);
const ALL_COMMANDS = new Set<string>([...COMMANDS, ...PLOT_COMMANDS]);
let parameters: Set<string> | undefined;

/** A message as a JSON plan's. `spaceKinds` tells, by a space's name, its kind: what a fix on
 * Living_LEFT is in. `names` are the plan's own names, which stay as they are: LIVING is a room, not the word. */
export function jsonMessage(message: string, spaceKinds: ReadonlyMap<string, string> = new Map(), names: ReadonlySet<string> = new Set()): string {
  parameters ??= new Set(parameterNames());
  const known = parameters;
  return message
    // A point a message leaves to the reader: AT=(x,y) is "at":[x,y].
    .replace(/\bAT=\(x,y\)/g, "AT=...")
    // A list of words a parameter takes, room types among them: "type" must be one of living, kitchen, ....
    .replace(/\bone of ((?:[A-Z][A-Z0-9_]*, )+(?:or )?[A-Z][A-Z0-9_]*)/g, (whole, list: string) => `one of ${list.toLowerCase()}`)
    .replace(/\bVERSION (\d+\.\d+)\b/g, '"version":"$1"')
    .replace(/\bevery space, opening, furniture, COLUMN and ROOF line belongs under a STOREY line\. Move this line below STOREY NAME=(\w+)/g,
      (whole, storey: string) => `every space, opening, piece of furniture, "column:…" and "roof:…" belongs in a "storey:…". Move this one into "storey:${storey}"`)
    .replace(RUN, (whole, command: string | undefined, run: string) => {
      const isCommand = command === "INFER" || (command !== undefined && ALL_COMMANDS.has(command));
      // "..." stands for a name the message leaves to the reader.
      const read = readLineWords(`ROOM ${run.replace(/\.\.\./g, "ELIDED_")}`, 1, []);
      if (!read) return whole;
      const elided = (value: unknown): unknown => (Array.isArray(value) ? value.map(elided) : typeof value === "string" && value.toUpperCase() === "ELIDED_" ? "…" : value);
      const fields: Record<string, unknown> = Object.fromEntries(Object.entries(read.fields).map(([field, value]) => [field.toLowerCase(), elided(jsonValue(value, field.toLowerCase()))]));
      const loose = Object.entries(fields)
        .map(([field, value]) => `"${field}":${JSON.stringify(value)}`)
        .join(",");
      if (!isCommand) return `${command ? `${command} ` : ""}${loose}`;
      if (command === "INFER") return `"inferred":{${loose}}`;
      const kind = command!.toLowerCase();
      const { name, wall, ...rest } = fields;
      const side = typeof wall === "string" ? /^(.+)\.(top|bottom|left|right|diagonal)$/.exec(wall) : null;
      if (side && spaceKinds.has(side[1]!)) return `"${spaceKinds.get(side[1]!)}:${side[1]}":{${keyOf(kind)}:${JSON.stringify({ wall: side[2], ...rest })}}`;
      const key = name ?? (Array.isArray(fields.between) ? fields.between.join("-") : "…");
      if (name !== undefined && Object.keys(rest).length === 0 && wall === undefined) return `"${kind}:${String(name)}"`;
      return `${keyOf(kind, String(key))}:${JSON.stringify(name === undefined ? fields : { ...(wall !== undefined ? { wall } : {}), ...rest })}`;
    })
    // A plot's building by its name: BUILDING Home.
    .replace(/\bBUILDING ([A-Z][A-Za-z0-9_]*)\b(?!=)/g, (whole, name: string) => (/^[A-Z][A-Z_]+$/.test(name) ? whole : `"building:${name}"`))
    .replace(/\b[A-Z][A-Z_]+\b(?!=)/g, (word) => names.has(word) ? word : (ALL_COMMANDS.has(word) ? keyOf(word.toLowerCase()) : known.has(word) ? `"${word.toLowerCase()}"` : WORDS.has(word) ? word.toLowerCase() : word))
    .replace(new RegExp(`\\b([A-Z][A-Za-z0-9_-]*?)_(${SIDES})\\b`, "g"), (whole, name: string, side: string) => `${name}.${side.toLowerCase()}`)
    // What is left in capitals is a word of the language: "shape" must be rectangle, quadrant or pentagon.
    .replace(/(?<![A-Za-z0-9_.:-])[A-Z][A-Z_]*[A-Z](?![A-Za-z0-9_-])/g, (word) => (names.has(word) || word.length < 3 || KEPT.has(word) ? word : word.toLowerCase()))
    .replace(/(requires|takes) ([XY])\b/g, (whole, verb: string, axis: string) => `${verb} "${axis.toLowerCase()}"`)
    .replace(/\b([XY])(?= (?:start|end|must|is)\b)|(?<=: )[XY] and [XY](?= each)/g, (axes) => axes.toLowerCase().replace(/[xy]/g, (axis) => `"${axis}"`))
    .replace(/"at":"…"/g, '"at":[x,y]')
    .replace(/\bEDGE(?=\d)/g, "edge")
    // Lengths in the prose as the plan writes them, in millimetres, and areas in square metres: 1.2m is 1200 mm.
    .replace(/(?<![\w.])(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)(mm|cm|m)\b/g, (whole, low: string, high: string, unit: string) => `${millimetres(low, unit)}–${millimetres(high, unit)} mm`)
    .replace(/(?<![\w.])([+-]?\d+(?:\.\d+)?)(mm|cm|m)\b/g, (whole, value: string, unit: string) => `${millimetres(value, unit)} mm`)
    .replace(/(?<![\w.])(\d+(?:\.\d+)?)sqm\b/g, "$1 m²");
}

/** A length in a unit as millimetres, without float noise. */
function millimetres(value: string, unit: string): string {
  return String(Number((Number(value) * (unit === "m" ? 1000 : unit === "cm" ? 10 : 1)).toFixed(3)));
}
