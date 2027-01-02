// A plan's JSON as the compiler's lines, and the JSON Pointer of each line, so every diagnostic the compiler gives
// about a line is given at the object it came from.
//
// A plan alone is its lines. A plot is the plot's lines, each of its buildings a BUILDING line, then each plan of the
// file as a PLAN section (PLAN NAME=House and its lines), which a building's BUILDING ... PLAN=House places: the
// compiler resolves the sections and places them as plans of their own.

import type { Diagnostic } from "../types.js";
import { BASE_VERSION } from "../version.js";

/** A length or an area written as a string, with or without a unit: "900mm", "3.4m", "+2m", "12sqm", "900". */
const UNIT_STRING = /^([+-]?)(\d+(?:\.\d+)?|\.\d+)(mm|cm|m|sqm)?$/;

/** What a length written as a string is, as a number of millimetres: "3.4m" is 3400. */
function millimetresOf(text: string): string {
  const [, sign, number, unit] = UNIT_STRING.exec(text.trim())!;
  const factor = unit === "m" ? 1000 : unit === "cm" ? 10 : 1;
  return String(Number((Number(number) * factor * (sign === "-" ? -1 : 1)).toFixed(3)));
}
import { groupObject, isChild, isObject, kindOf, lineValue, nameOf, NAMED, OPTIONAL_NAME, optionsOfKey, pairsOfKey, pointer, SPACES, type JsonObject } from "./keys.js";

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
  /** Options whose GROUP= is written: on the first line naming the option. */
  private grouped = new Set<string>();
  /** Lengths written as strings, and grid lines that are not positions. */
  readonly diagnostics: Diagnostic[] = [];

  /** Refuses a length written as a string: every length is a number of millimetres. */
  private numbers(field: string, value: unknown, at: string): void {
    if (field === "inferred" || field === "note" || field === "label" || field === "version" || field === "hash") return;
    const strings = (entry: unknown): string[] => (Array.isArray(entry) ? entry.flatMap(strings) : typeof entry === "string" && UNIT_STRING.test(entry.trim()) ? [entry] : []);
    const found = strings(value);
    if (found.length === 0) return;
    const fixed = (entry: unknown): unknown => (Array.isArray(entry) ? entry.map(fixed) : typeof entry === "string" && UNIT_STRING.test(entry.trim()) ? Number(millimetresOf(entry)) : entry);
    const area = found.some((entry) => entry.trim().endsWith("sqm"));
    this.diagnostics.push({
      code: "LENGTH_AS_STRING",
      message: area
        ? `"${field}" is ${JSON.stringify(found[0])}, a string. Areas are only written by plandl infer, in "inferred", as numbers of square metres: remove "${field}".`
        : field === "rotate"
          ? `"rotate" is ${JSON.stringify(value)}, a string. It is a number of degrees, without a unit: write "rotate":${JSON.stringify(fixed(value))}.`
        : `"${field}" is ${JSON.stringify(value)}, with ${found.length === 1 ? "a length as a string" : "lengths as strings"}. Every length is a number of millimetres, without a unit: write "${field}":${JSON.stringify(fixed(value))}.`,
      severity: "error",
      location: { line: 1, column: 1, pointer: `${at}/${field}` }
    });
  }

  /** The base grid's lines are positions from line 0, ascending, in millimetres; a gridline is an offset from another. */
  private gridLines(field: string, value: unknown, at: string): void {
    if (!Array.isArray(value)) return;
    const numbers = value.filter((entry): entry is number => typeof entry === "number");
    if (numbers.length !== value.length) return;
    const bad = numbers.findIndex((entry, index) => entry <= (index === 0 ? 0 : numbers[index - 1]!));
    if (bad < 0) return;
    const axis = field.endsWith("x") ? "x" : "y";
    this.diagnostics.push({
      code: "GRID_LINE_ORDER",
      message: `"${field}" is ${JSON.stringify(value)}: the base grid's lines are where each lies from line 0, in millimetres, greater than 0 and each greater than the one before, such as [4000,7500]. ${numbers[bad]} is not. A line measured from another is a "gridline:…" of its own, such as "gridline:Hall":{"${axis}":-1200,"from":1}.`,
      severity: "error",
      location: { line: 1, column: 1, pointer: `${at}/${field}/${bad}` }
    });
  }

  /** Starts on a container's options: a building's or a plot's. */
  use(container: JsonObject): void {
    this.groups = new Map();
    this.checkboxes = new Set();
    this.grouped = new Set();
    const visit = (object: JsonObject): void => {
      for (const [key, value] of Object.entries(object)) {
        if (!isChild(key, value)) continue;
        for (const [group, option] of pairsOfKey(key)) if (!this.groups.has(option)) this.groups.set(option, group);
        if (isObject(value)) visit(value);
      }
    };
    visit(container);
    for (const [option, group] of this.groups) {
      const object = groupObject(container, group)?.object;
      const members = [...this.groups.values()].filter((other) => other === group).length;
      if (group === option && members === 1 && object !== undefined && Object.keys(object).every((field) => field === "pick") && object.pick === "any") this.checkboxes.add(group);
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
    // A storey's place is its level: building() writes the storeys lowest first, and a level below 0 is a basement.
    if (kind === "STOREY" && typeof own.level === "number" && own.level < 0) extra = { ...extra, basement: true };
    if (NAMED.has(kind) && key.includes(":") && !(OPTIONAL_NAME.has(kind) && /^\d+$/.test(nameOf(key)))) parts.push(`NAME=${lineValue(own.name ?? nameOf(key), "name")}`);
    for (const [field, value] of Object.entries({ ...own, ...extra })) {
      if (field === "note" || field === "name" || field === "inferred" || (kind === "STOREY" && field === "level") || isChild(field, value)) continue;
      // An apartment's level counts storeys.
      if (kind !== "APARTMENT") this.numbers(field, value, at);
      if (kind === "GRID" && (field === "lines_x" || field === "lines_y")) this.gridLines(field, value, at);
      if (field === "wall" && space !== undefined && typeof value === "string" && /^[a-z]+$/.test(value)) parts.push(`WALL=${space}_${value.toUpperCase()}`);
      else parts.push(`${field.toUpperCase()}=${lineValue(value, field)}`);
    }
    // A railing on no side of its terrace stands along every open one.
    if (kind === "RAILING" && space !== undefined && own.wall === undefined) parts.splice(1, 0, `WALL=${space}`);
    const options = [...inherited, ...optionsOfKey(key).filter((option) => !inherited.includes(option))];
    if (options.length > 0) parts.push(`OPTION=${options.length === 1 ? options[0] : `[${options.join(",")}]`}`);
    // Of several options each says its group, "" for one that is a checkbox of its own.
    const groups = options.map((option) => this.groups.get(option)).map((group) => (group === undefined || this.checkboxes.has(group) ? '""' : group));
    if (options.some((option, index) => groups[index] !== '""' && !this.grouped.has(option))) {
      parts.push(`GROUP=${groups.length === 1 ? groups[0] : `[${groups.join(",")}]`}`);
      for (const option of options) this.grouped.add(option);
    }
    // An area in "inferred" is a number of square metres; every length a number of millimetres.
    if (isObject(own.inferred)) parts.push("INFER", ...Object.entries(own.inferred).map(([field, value]) => `${field.toUpperCase()}=${lineValue(value, field)}${/area$/.test(field) && typeof value === "number" ? "sqm" : ""}`));
    this.note(own.note, at);
    this.push(parts.join(" "), at);
  }

  /** A building's lines: grid and defaults, its parts, each space's walls' parts, then its storeys. */
  building(building: JsonObject, root: string): void {
    this.use(building);
    for (const key of ["apartment", "grid", "default"]) if (building[key] !== undefined) this.element(key, building[key], `${root}${pointer(key)}`);
    const contents = (object: JsonObject, at: string): void => {
      for (const [key, value] of Object.entries(object)) {
        if (!isChild(key, value) || kindOf(key) === "storey") continue;
        const here = `${at}${pointer(key)}`;
        this.element(key, value, here);
        if (SPACES.has(kindOf(key).toUpperCase()) && isObject(value)) {
          for (const [child, part] of Object.entries(value)) if (isChild(child, part)) this.element(child, part, `${here}${pointer(child)}`, nameOf(key), optionsOfKey(key));
        }
      }
    };
    contents(building, root);
    // Lowest first, by their levels: where a storey is written says nothing.
    const storeys = Object.entries(building).filter(([key, storey]) => kindOf(key) === "storey" && isObject(storey)).sort(([, a], [, b]) => Number(a.level ?? 0) - Number(b.level ?? 0));
    for (const [key, storey] of storeys) {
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
  const version = typeof json.version === "string" ? json.version : BASE_VERSION;
  const plots = Object.keys(json).filter((key) => kindOf(key) === "plot");
  const buildings = Object.keys(json).filter((key) => kindOf(key) === "plan");
  writer.push(`VERSION ${version}`, "");
  if (plots.length === 0) {
    if (buildings.length === 0) {
      diagnostics.push({ code: "NO_PLAN", message: 'The file has no plan: write one as "plan:House":{"grid":{...},"room:Living":{...}}, or a plot with its plans.', severity: "error", location: { line: 1, column: 1, pointer: "" } });
      return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics: [...diagnostics, ...writer.diagnostics] };
    }
    for (const extra of buildings.slice(1)) {
      diagnostics.push({ code: "SEVERAL_PLANS", message: `A file holds one plan, or a plot and the plans its buildings are built to: ${extra} is a second plan with no plot. Add a "plot:..." with a "building:..." for each, or keep ${extra} in a file of its own.`, severity: "error", location: { line: 1, column: 1, pointer: pointer(extra) } });
    }
    const key = buildings[0]!;
    const building = isObject(json[key]) ? json[key] : {};
    writer.note(building.note, pointer(key));
    writer.building(building, pointer(key));
    return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics: [...diagnostics, ...writer.diagnostics] };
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
    if (!isChild(key, value)) continue;
    const here = `${root}${pointer(key)}`;
    // A building names a plan of the file, whose PLAN section its BUILDING line places, or a plan of the store by its hash.
    writer.element(key, value, here);
    // A carport's roof, with the carport's options: ROOF OVER=Cars.
    if (kindOf(key) !== "carport" || !isObject(value)) continue;
    for (const [child, part] of Object.entries(value)) {
      if (isChild(child, part)) writer.element(child, part, `${here}${pointer(child)}`, undefined, optionsOfKey(key), { over: nameOf(key) });
    }
  }
  for (const key of buildings) {
    const building = isObject(json[key]) ? json[key] : {};
    writer.push(`PLAN NAME=${lineValue(nameOf(key), "name")}`, pointer(key));
    writer.note(building.note, pointer(key));
    writer.building(building, pointer(key));
  }
  return { text: writer.lines.join("\n") + "\n", pointers: writer.pointers, diagnostics: [...diagnostics, ...writer.diagnostics] };
}
