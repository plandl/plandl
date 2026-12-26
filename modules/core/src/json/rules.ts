// The JSON's own rules, which no line has: how names and words are written, each storey's level, the option a group
// starts with, an option's key names its group, and a door or opening between two rooms is the building's (or its
// storey's), written once, not in one of the rooms.

import { FIXED_FURNITURE } from "../defaults.js";
import { cannotTurn } from "../turn.js";
import type { Diagnostic, FurnitureType } from "../types.js";
import { groupObject, isBare, isChild, isName, isObject, keyFor, kindOf, lowercaseWord, nameOf, NAMED, OPTIONAL_NAME, optionsOfKey, pairsOfKey, pointer, SPACES, suggestName, wordInName, type JsonObject } from "./keys.js";
import { jsonMessage } from "./messages.js";

type Report = (at: string, code: string, message: string) => void;

/** Every name other objects point at starts with a capital letter, so none is a word of the language, now or later. */
function names(json: JsonObject, error: Report): void {
  const visit = (object: JsonObject, at: string): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value)) continue;
      const here = `${at}${pointer(key)}`;
      const kind = kindOf(key).toUpperCase();
      const [, name = "", ...pairs] = key.split(":");
      const named = NAMED.has(kind) && !isBare(key) && !(OPTIONAL_NAME.has(kind) && /^\d+$/.test(name));
      for (const [index, part] of [...(named ? [name] : [""]), ...pairs].entries()) {
        if (part === "" || isName(part)) continue;
        const what = index === 0 ? kindOf(key).replace("gridline", "grid line") : index % 2 === 1 ? "group" : "option";
        const better = suggestName(part);
        const word = wordInName(part);
        const rule = word === undefined
          ? "A name starts with a capital letter and has only the letters A to Z, digits, _ and dashes between them"
          : `${word === part ? `${part} is a word of the language` : `The ending _${word} is a side's`} in capitals, so it cannot be ${word === part ? "a name" : "a name's"}`;
        error(here, "INVALID_NAME", `${JSON.stringify(part)} is no name for a ${what}. ${rule}: ${better ? `write "${key.split(":").map((each) => (each === part ? better : each)).join(":")}"` : `write one such as "${kindOf(key)}:${index === 0 ? "Main" : `${name || "1"}:Beds:Double`}"`}${index === 0 && !["gridline", "gate", "group"].includes(kindOf(key)) ? `, and draw any other text with "label":${JSON.stringify(part)}` : ""}. Change it wherever it is named too.`);
        break;
      }
      if (isObject(value)) visit(value, here);
    }
  };
  visit(json, "");
}

/** Values that are text or a plan's id, not words of the language. */
const TEXT_FIELDS = new Set(["note", "label", "version", "hash", "$schema"]);

/** A path's end that is a terrace of a building, "House.Left": a terrace may be named Left, as no side is. */
const isTerraceEnd = (value: string, at: string): boolean => /\/path(:[^/]*)?\/(from|to)$/.test(at) && value.split(".").length === 2 && isName(value.split(".")[1]!);

/** The language's words are lowercase: "sliding", "outside", "Living.top". */
function words(value: unknown, at: string, known: ReadonlySet<string>, error: Report, field = ""): void {
  if (Array.isArray(value)) value.forEach((entry, index) => words(entry, `${at}/${index}`, known, error, field));
  else if (isObject(value)) for (const [key, entry] of Object.entries(value)) {
    if (!TEXT_FIELDS.has(key)) words(entry, `${at}${pointer(key)}`, known, error, key);
  } else if (typeof value === "string" && !known.has(value) && !isTerraceEnd(value, at)) {
    const lower = lowercaseWord(field, value);
    if (lower !== undefined) error(at, "WORD_CASE", `"${field}" has ${JSON.stringify(value)}. The language's words are lowercase${lower.includes(".") ? ", a side after a dot" : ""}: write ${JSON.stringify(lower)}.`);
  }
}

/** Each storey says its level: 0 the ground storey, 1 the one above it, -1 a basement. */
function storeyLevels(plan: JsonObject, at: string, error: Report): void {
  const storeys = Object.entries(plan).filter((entry): entry is [string, JsonObject] => kindOf(entry[0]) === "storey" && isObject(entry[1]));
  if (storeys.length === 0) return;
  const meaning = "0 is the storey at ground level, 1 the one above it, and -1 a basement under it";
  const known = new Map<number, string>();
  // Plans before 1.0 had no levels, and wrote their storeys lowest first: what a message suggests when none has one.
  const numbered = storeys.some(([, storey]) => storey.level !== undefined);
  const ground = Math.max(0, storeys.findIndex(([, storey]) => storey.basement !== true));
  let whole = true;
  for (const [key, storey] of storeys) {
    const here = `${at}${pointer(key)}`;
    const { level } = storey;
    if ("basement" in storey) {
      error(`${here}/basement`, "STOREY_LEVEL", `A basement is a storey with a level below 0: ${storey.basement === true ? `write "level":${numbered || ground === 0 ? -1 : storeys.findIndex(([each]) => each === key) - ground}` : 'write the storey\'s "level"'} instead of "basement":${JSON.stringify(storey.basement)}.`);
      whole = false;
    }
    if (level === undefined) {
      if (!("basement" in storey)) error(here, "STOREY_LEVEL", `${key} does not say its level: ${meaning}. Write ${numbered ? 'its "level"' : `"level":${storeys.findIndex(([each]) => each === key) - ground}`} in it.`);
      whole = false;
    } else if (typeof level !== "number" || !Number.isInteger(level)) {
      error(`${here}/level`, "STOREY_LEVEL", `"level" is ${JSON.stringify(level)}. It is a whole number: ${meaning}.`);
      whole = false;
    } else if (known.has(level)) {
      error(`${here}/level`, "STOREY_LEVEL", `${known.get(level)} and ${key} are both at level ${level}. Each storey has a level of its own: ${meaning}. To put a storey between two, raise the "level" of every storey above it by 1.`);
      whole = false;
    } else known.set(level, key);
  }
  if (!whole) return;
  const levels = [...known.keys()].sort((a, b) => a - b);
  if (!known.has(0)) {
    const nearest = levels[0]! > 0 ? levels[0]! : levels.at(-1)!;
    error(`${at}${pointer(known.get(nearest)!)}/level`, "STOREY_LEVEL", `No storey is at ground level: ${meaning}. Write "level":0 for the storey at the ground${levels.length > 1 ? ", and count the others from it" : ""}.`);
    return;
  }
  const gap = levels.findIndex((level, index) => index > 0 && level !== levels[index - 1]! + 1);
  if (gap > 0) {
    const [below, above] = [levels[gap - 1]!, levels[gap]!];
    // The one farther from the ground is the one out of step.
    const [wrong, right] = above > 0 ? [above, below + 1] : [below, above - 1];
    error(`${at}${pointer(known.get(wrong)!)}/level`, "STOREY_LEVEL", `${known.get(wrong)} is at level ${wrong}, and no storey is at level ${right}. Levels go up one by one: write "level":${right}, or add the storey between.`);
  }
}

/** A group that picks one says which option it starts with: the order of keys says nothing. */
function groupDefaults(container: JsonObject, at: string, error: Report): void {
  const options = new Map<string, Set<string>>();
  const visit = (object: JsonObject): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value)) continue;
      for (const [group, option] of pairsOfKey(key)) options.set(group, (options.get(group) ?? new Set()).add(option));
      if (isObject(value)) visit(value);
    }
  };
  visit(container);
  for (const [group, of] of options) {
    const said = groupObject(container, group, at);
    if (said && (said.object.default !== undefined || said.object.pick === "any")) continue;
    const list = [...of];
    const written = JSON.stringify({ ...said?.object, default: list[0] });
    const holder = said ? said.at.slice(1, said.at.lastIndexOf("/")) : at.slice(1);
    error(said?.at ?? at, "GROUP_DEFAULT", `Group ${group} does not say which option it starts with: ${list.join(", ")}. Write "group:${group}":${written} in ${holder}, with the one you want${list.length === 1 ? ', or "pick":"any" if it may be left out' : ', or "pick":"any" if a reader may pick several or none'}.`);
  }
}

/** The words in capitals the plan's values have, a name such as WC among them: no word of the language is in capitals. */
export function capitals(value: unknown): string[] {
  if (typeof value === "string") return value.match(/[A-Z][A-Z0-9_]*[A-Z0-9]/g) ?? [];
  if (Array.isArray(value)) return value.flatMap(capitals);
  return isObject(value) ? Object.values(value).flatMap(capitals) : [];
}

/** Every name the plan gives: of its spaces, storeys, plans, buildings, grid lines, gates, groups and options. */
export function planNames(json: JsonObject): Set<string> {
  const found = new Set<string>();
  const visit = (object: JsonObject): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value)) continue;
      if (NAMED.has(kindOf(key).toUpperCase()) && !isBare(key)) found.add(nameOf(key));
      for (const pair of pairsOfKey(key)) for (const name of pair) found.add(name);
      if (isObject(value)) visit(value);
    }
  };
  visit(json);
  return found;
}

export function jsonRules(json: JsonObject): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const error = (at: string, code: string, message: string): void => {
    diagnostics.push({ code, message, severity: "error", location: { line: 1, column: 1, pointer: at } });
  };
  // An option is in one group: every key that names it names that group.
  const groupOf = new Map<string, { group: string; at: string }>();
  const keys = (object: JsonObject, at: string): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value)) continue;
      const here = `${at}${pointer(key)}`;
      if (key.includes(":") && key.split(":").length % 2 === 1) error(here, "OPTION_GROUP", `${key}: after its kind and name a key names each option as group:option, such as ${kindOf(key)}:${nameOf(key)}:Parking:Garage; a key with options needs a name, ${kindOf(key)}:1:Parking:Garage.`);
      for (const [group, option] of pairsOfKey(key)) {
        const known = groupOf.get(option);
        if (known === undefined) groupOf.set(option, { group, at: here });
        else if (known.group !== group) error(here, "OPTION_GROUP", `Option ${option} is in group ${known.group} (${known.at}), so a key names it ${known.group}:${option}, not ${group}:${option}.`);
      }
      // A piece fixed to its wall does not turn.
      const type = kindOf(key).toUpperCase() as FurnitureType;
      if (isObject(value) && "rotate" in value && type in FIXED_FURNITURE) error(`${here}/rotate`, "INVALID_PARAMETER", jsonMessage(cannotTurn(type)));
      if (isObject(value)) keys(value, here);
    }
  };
  keys(json, "");
  names(json, error);
  words(json, "", new Set(planNames(json)), error);
  const inGroups = !diagnostics.some(({ code }) => code === "OPTION_GROUP");
  for (const [key, value] of Object.entries(json)) {
    if (!isObject(value)) continue;
    if (kindOf(key) === "plan") storeyLevels(value, pointer(key), error);
    if (inGroups && (kindOf(key) === "plan" || kindOf(key) === "plot")) groupDefaults(value, pointer(key), error);
  }
  const doors = (object: JsonObject, at: string): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value) || !isObject(value)) continue;
      const here = `${at}${pointer(key)}`;
      const kind = kindOf(key);
      if (SPACES.has(kind.toUpperCase())) {
        for (const [child, part] of Object.entries(value)) {
          const childKind = kindOf(child);
          if ((childKind === "door" || childKind === "opening") && isObject(part) && "between" in part) {
            const between = Array.isArray(part.between) ? part.between.join("-") : String(part.between);
            error(`${here}${pointer(child)}`, "DOOR_IN_ROOM", `A ${childKind} between two rooms belongs to the building, not to ${nameOf(key)}: move it to ${at}${pointer(keyFor(childKind, between, optionsOfKey(child)))}. A ${childKind} in a room is on its wall: "wall":"top" and an "offset".`);
          }
        }
      }
      const wall = (at !== "" && !SPACES.has(kind.toUpperCase()) && typeof value.wall === "string" ? /^(.+)\.([a-z]+)$/.exec(value.wall) : null);
      const space = wall ? Object.keys(object).find((other) => SPACES.has(kindOf(other).toUpperCase()) && nameOf(other) === wall[1] && optionsOfKey(other).length === 0) : undefined;
      if (space !== undefined) {
        error(here, "PART_OUTSIDE_SPACE", `${key} is on the ${wall![2]} wall of ${wall![1]}, so it belongs in ${space}: move it to ${at}${pointer(space)}${pointer(key)}, with "wall":"${wall![2]}". Only what is on a wall of a stair from the storey below, or of a room written once for each option, is written outside it.`);
      }
      if (kind === "plan" || kind === "storey") doors(value, here);
    }
  };
  doors(json, "");
  return diagnostics;
}

/** Every space's kind by its name, in every plan: what a message's fix on Living_LEFT is in. */
export function spaceKinds(json: JsonObject): Map<string, string> {
  const kinds = new Map<string, string>();
  const visit = (object: JsonObject): void => {
    for (const [key, value] of Object.entries(object)) {
      if (!isChild(key, value) || !isObject(value)) continue;
      if (SPACES.has(kindOf(key).toUpperCase())) kinds.set(nameOf(key), kindOf(key));
      if (kindOf(key) === "plan" || kindOf(key) === "storey") visit(value);
    }
  };
  visit(json);
  return kinds;
}
