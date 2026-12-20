// A plan's JSON as the compiler's lines, and the JSON Pointer of each line, so every diagnostic the compiler gives
// about a line is given at the object it came from.
//
// A building alone is a building's lines. A plot with buildings is the plot's lines, each spot a BUILDING line, then
// each building of the file as a PLAN section (PLAN NAME=House and its lines), which a spot's BUILDING ... PLAN=House
// places: the compiler resolves the sections and places them as plans of their own.

import type { Diagnostic } from "../types.js";
import { isChild, isObject, kindOf, lineValue, nameOf, NAMED, OPTIONAL_NAME, optionsOfKey, pairsOfKey, pointer, SPACES, type JsonObject } from "./keys.js";

/** The compiler's lines for a plan, and what each is about. */
export interface LoweredPlan {
  text: string;
  /** The JSON Pointer of each line, by its index (line number - 1). */
  pointers: string[];
  /** What the JSON's shape gets wrong before any line is read: no building, or several without a plot. */
  diagnostics: Diagnostic[];
}

/** A note as comment lines, at most 118 characters wide, its paragraphs apart by an empty comment line. */
function commentLines(note: unknown): string[] {
  const lines: string[] = [];
  String(note)
    .split("\n\n")
    .forEach((paragraph, index) => {
      if (index > 0) lines.push("#");
      let current = "#";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (current.length + word.length + 1 > 118 && current !== "#") {
          lines.push(current);
          current = "#";
        }
        current += ` ${word}`;
      }
      if (current !== "#") lines.push(current);
    });
  return lines;
}

/** Writes lines and remembers the JSON Pointer of each. */
class Writer {
  readonly lines: string[] = [];
  readonly pointers: string[] = [];
  /** Each option's group, from the keys: kind:name:group:option. */
  private groups = new Map<string, string>();
  /** Groups that are an option's checkbox: named after their one option, picking any, saying nothing else. */
  private checkboxes = new Set<string>();
  /** Options whose GROUP= is written: on the first line naming the option alone. */
  private grouped = new Set<string>();

  /** Starts on a container's options: a building's or a plot's. */
  use(container: JsonObject): void {
    this.groups = new Map();
    this.checkboxes = new Set();
    this.grouped = new Set();
    const visit = (object: JsonObject): void => {
      for (const [key, value] of Object.entries(object)) {
        if (!isChild(key)) continue;
        for (const [group, option] of pairsOfKey(key)) if (!this.groups.has(option)) this.groups.set(option, group);
        if (isObject(value)) visit(value);
      }
    };
    visit(container);
    for (const [option, group] of this.groups) {
      const object = container[`group:${group}`] as JsonObject | undefined;
      const members = [...this.groups.values()].filter((other) => other === group).length;
      if (group === option && members === 1 && isObject(object) && Object.keys(object).every((field) => field === "pick") && object.pick === "any") this.checkboxes.add(group);
    }
  }

  push(text: string, at: string): void {
    this.lines.push(text);
    this.pointers.push(at);
  }

  note(note: unknown, at: string): void {
    if (note !== undefined) for (const line of commentLines(note)) this.push(line, at);
  }

  /**
   * One element's line: its kind, NAME and OPTION from its key, and its parameters; `space` the space whose wall a
   * side is on, whose options it has too.
   */
  element(key: string, object: unknown, at: string, space?: string, inherited: readonly string[] = [], extra: Record<string, unknown> = {}): void {
    const kind = kindOf(key).toUpperCase();
    if (kind === "GROUP" && this.checkboxes.has(nameOf(key))) return;
    const own: JsonObject = isObject(object) ? object : {};
    const parts = [kind];
    if (NAMED.has(kind) && key.includes(":") && !(OPTIONAL_NAME.has(kind) && /^\d+$/.test(nameOf(key)))) parts.push(`NAME=${lineValue(own.name ?? nameOf(key), "name")}`);
    for (const [field, value] of Object.entries({ ...own, ...extra })) {
      if (field === "note" || field === "name" || field === "inferred" || isChild(field)) continue;
      if (field === "wall" && space !== undefined && typeof value === "string" && /^[a-z]+$/.test(value)) parts.push(`WALL=${space}_${value.toUpperCase()}`);
      else parts.push(`${field.toUpperCase()}=${lineValue(value, field)}`);
    }
    const options = [...inherited, ...optionsOfKey(key).filter((option) => !inherited.includes(option))];
    if (options.length > 0) parts.push(`OPTION=${options.length === 1 ? options[0] : `[${options.join(",")}]`}`);
    const group = options.length === 1 ? this.groups.get(options[0]!) : undefined;
    if (group !== undefined && !this.checkboxes.has(group) && !this.grouped.has(options[0]!)) {
      parts.push(`GROUP=${group}`);
      this.grouped.add(options[0]!);
    }
    if (isObject(own.inferred)) parts.push("INFER", ...Object.entries(own.inferred).map(([field, value]) => `${field.toUpperCase()}=${lineValue(value, field)}`));
    this.note(own.note, at);
    this.push(parts.join(" "), at);
  }

  /** A building's lines: grid and defaults, its parts, each space's walls' parts, then its storeys. */
  building(building: JsonObject, root: string): void {
    this.use(building);
    for (const key of ["grid", "default"]) if (building[key] !== undefined) this.element(key, building[key], `${root}${pointer(key)}`);
    const contents = (object: JsonObject, at: string): void => {
      for (const [key, value] of Object.entries(object)) {
        if (!isChild(key) || kindOf(key) === "storey") continue;
        const here = `${at}${pointer(key)}`;
        this.element(key, value, here);
        if (SPACES.has(kindOf(key).toUpperCase()) && isObject(value)) {
          for (const [child, part] of Object.entries(value)) if (isChild(child)) this.element(child, part, `${here}${pointer(child)}`, nameOf(key), optionsOfKey(key));
        }
      }
    };
    contents(building, root);
    for (const [key, storey] of Object.entries(building)) {
      if (kindOf(key) !== "storey" || !isObject(storey)) continue;
      const here = `${root}${pointer(key)}`;
      this.element(key, storey, here);
      contents(storey, here);
    }
  }
}

/** The compiler's lines for a plan's JSON. */
export function lowerPlan(json: JsonObject): LoweredPlan {
  const writer = new Writer();
  const diagnostics: Diagnostic[] = [];
  const version = typeof json.version === "string" ? json.version : "1.0";
  const plots = Object.keys(json).filter((key) => kindOf(key) === "plot");
  const buildings = Object.keys(json).filter((key) => kindOf(key) === "building");
  writer.push(`VERSION ${version}`, "");
  if (plots.length === 0) {
    if (buildings.length === 0) {
      diagnostics.push({ code: "NO_BUILDING", message: 'The plan has no building: write one as "building:House":{"grid":{...},"room:Living":{...}}, or a plot with its buildings.', severity: "error", location: { line: 1, column: 1, pointer: "" } });
      return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics };
    }
    for (const extra of buildings.slice(1)) {
      diagnostics.push({ code: "SEVERAL_BUILDINGS", message: `A plan holds one building, or a plot that places its buildings: ${extra} is a second building with no plot. Add a "plot:..." with a "spot:..." for each building, or keep ${extra} in a file of its own.`, severity: "error", location: { line: 1, column: 1, pointer: pointer(extra) } });
    }
    const key = buildings[0]!;
    const building = isObject(json[key]) ? json[key] : {};
    writer.note(building.note, pointer(key));
    writer.building(building, pointer(key));
    return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics };
  }
  for (const extra of plots.slice(1)) {
    diagnostics.push({ code: "SEVERAL_PLOTS", message: `A plan has one plot: ${extra} is a second. Put it in a file of its own.`, severity: "error", location: { line: 1, column: 1, pointer: pointer(extra) } });
  }
  const plotKey = plots[0]!;
  const plot = isObject(json[plotKey]) ? json[plotKey] : {};
  const root = pointer(plotKey);
  writer.note(json.note, "");
  writer.use(plot);
  writer.element(plotKey, plot, root);
  for (const [key, value] of Object.entries(plot)) {
    if (!isChild(key)) continue;
    const here = `${root}${pointer(key)}`;
    if (kindOf(key) === "spot" && isObject(value)) {
      // A spot names a building of the file, whose PLAN section the BUILDING line places, or a plan of the store by its hash.
      const { building, ...spot } = value;
      writer.element(`building:${key.split(":").slice(1).join(":")}`, spot, here, undefined, [], building !== undefined ? { plan: building } : {});
    } else {
      writer.element(key, value, here);
    }
  }
  for (const key of buildings) {
    const building = isObject(json[key]) ? json[key] : {};
    writer.push(`PLAN NAME=${lineValue(nameOf(key), "name")}`, pointer(key));
    writer.note(building.note, pointer(key));
    writer.building(building, pointer(key));
  }
  return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics };
}
