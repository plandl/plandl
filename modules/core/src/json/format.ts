// A plan's JSON as PlanDL writes it: two spaces an indent; a list, a point, and an element with no parts and no note
// that fits in 120 characters on one line, as a line of the language once was; and no space after a comma or colon,
// which costs a model more tokens than every quote and brace (a fifth of the whole). `spaced` puts them back.

import { isChild, isObject, pointer } from "./keys.js";

export function formatPlan(json: unknown, { spaced = false }: { spaced?: boolean } = {}): string {
  const comma = spaced ? ", " : ",";
  const colon = spaced ? ": " : ":";
  const inline = (value: unknown): string => {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(inline).join(comma)}]`;
    return `{${Object.entries(value)
      .map(([key, entry]) => `${JSON.stringify(key)}${colon}${inline(entry)}`)
      .join(comma)}}`;
  };
  const plain = (value: unknown): boolean => value === null || typeof value !== "object" || (Array.isArray(value) && value.every(plain));
  const leaf = (value: object): boolean =>
    !Array.isArray(value) && Object.entries(value).every(([key, entry]) => key !== "note" && (plain(entry) || (key === "inferred" && isObject(entry) && Object.values(entry).every(plain))));
  const write = (value: unknown, indent: string, prefix: number): string => {
    if (plain(value)) return inline(value);
    const object = value as object;
    if (leaf(object) && prefix + inline(object).length <= 120) return inline(object);
    const inner = `${indent}  `;
    if (Array.isArray(object)) return `[\n${object.map((entry) => `${inner}${write(entry, inner, inner.length)}`).join(",\n")}\n${indent}]`;
    const entries = Object.entries(object);
    if (entries.length === 0) return "{}";
    return `{\n${entries.map(([key, entry]) => `${inner}${JSON.stringify(key)}${colon}${write(entry, inner, inner.length + JSON.stringify(key).length + colon.length)}`).join(",\n")}\n${indent}}`;
  };
  return `${write(json, "", 0)}\n`;
}

/** JSON Merge Patch (RFC 7386): the patch's values replace the target's, objects merge, null deletes. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isObject(patch)) return patch;
  const result: Record<string, unknown> = isObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key];
    else result[key] = mergePatch(result[key], value);
  }
  return result;
}

/** One object a change added, removed or changed, with the parameters it changed. */
export interface PlanChange {
  change: "added" | "removed" | "changed";
  pointer: string;
  fields?: string[];
}

/**
 * What a change did to a plan, object by object. A Merge Patch that writes a key already taken changes that object
 * rather than adding one: this says so.
 */
export function changesOf(before: unknown, after: unknown, at = ""): PlanChange[] {
  const changes: PlanChange[] = [];
  const from = isObject(before) ? before : {};
  const to = isObject(after) ? after : {};
  const isPart = (key: string): boolean => isChild(key, from[key]) || isChild(key, to[key]) || key === "grid" || key === "default";
  const keys = [...new Set([...Object.keys(from), ...Object.keys(to)])];
  const fields = keys.filter((key) => !isPart(key) && JSON.stringify(from[key]) !== JSON.stringify(to[key]));
  if (at !== "" && isObject(before) && isObject(after) && fields.length > 0) changes.push({ change: "changed", pointer: at, fields });
  for (const key of keys.filter(isPart)) {
    const here = `${at}${pointer(key)}`;
    if (!(key in from)) changes.push({ change: "added", pointer: here });
    else if (!(key in to)) changes.push({ change: "removed", pointer: here });
    else changes.push(...changesOf(from[key], to[key], here));
  }
  return changes;
}
