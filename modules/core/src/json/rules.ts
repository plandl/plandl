// The JSON's own rules, which no line has: an option's key names its group, and a door or opening between two rooms
// is the building's (or its storey's), written once, not in one of the rooms.

import { FIXED_FURNITURE } from "../defaults.js";
import { cannotTurn } from "../turn.js";
import type { Diagnostic, FurnitureType } from "../types.js";
import { isChild, isObject, keyFor, kindOf, nameOf, optionsOfKey, pairsOfKey, pointer, SPACES, type JsonObject } from "./keys.js";
import { jsonMessage } from "./messages.js";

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
