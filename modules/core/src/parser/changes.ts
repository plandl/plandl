import { didYouMean } from "../names.js";
import type { Diagnostic, ParameterValue, PointValue, Scalar } from "../types.js";
import { COMMANDS, parseLine, readLineWords } from "./parser.js";

// Changesets: a few lines that change a plan, instead of the whole plan written again. An agent writes them as plain
// text, and applyChanges turns the plan's text into the changed plan's.
//
//   DELETE SOFA IN=Bedroom                      removes the one line the words and parameters pick out
//   REPLACE DOOR BETWEEN=[Hall,Bath]            removes the line it picks out and puts the lines after it in its place
//   DOOR BETWEEN=[Hall,Bath] WIDTH=900mm AT=END
//   APPEND IN=Upper                             adds the lines after it at the end of storey Upper (or after the last
//   WINDOW WALL=Study_TOP OFFSET=1m WIDTH=1m    line about a room, when IN names one)
//
// A plan line with no APPEND above it is added where it belongs: after the last line about the room it names, on that
// room's storey. A plot spec (a file that starts with PLOT) is changed the same way: its sockets, carports, pools,
// paths and gates are what IN= and a line's WALL, FROM and TO name, and IN= the plot is its end. Lines are picked out by what they say, never by their number, and every DELETE and REPLACE must pick
// out exactly one line of the plan as given; the changes all apply, or none does. The plan's other lines are kept as
// written, comments and all.

/** The commands only a changeset has. */
export const CHANGE_COMMANDS = ["DELETE", "REPLACE", "APPEND"] as const;

/** What applyChanges returns. */
export interface ChangesResult {
  /** The changed plan's text. Undefined when the changeset has errors: then nothing is changed. */
  source?: string;
  /** The changeset's errors, at its own lines. The changed plan is checked as any plan is, by resolvePlan. */
  diagnostics: Diagnostic[];
  /** Each line the changeset added: its line in the changed plan, and the changeset's line it came from. */
  added: Array<{ line: number; from: number }>;
  /** The lines of the plan as given that the changeset deleted or replaced. */
  removed: number[];
  /** Where each line of the changed plan came from, in order: a line of the plan as given, or of the changeset. */
  lines: Array<{ plan: number } | { changes: number }>;
}

/** Lines that apply to every storey, so they go above the first STOREY line. */
const GLOBAL_COMMANDS = new Set(["VERSION", "GRID", "GRIDLINE", "DEFAULT", "BEARING", "GROUP"]);
/** Lines whose NAME names a space: what IN= and the other lines' WALL and BETWEEN name. */
const NAMED_SPACES = new Set(["ROOM", "TERRACE", "STAIR", "VOID"]);
/** In a plot spec, the lines whose NAME the others name: in WALL (House_LEFT, Walk_RIGHT), FROM and TO. */
const NAMED_PLOT_PLACES = new Set(["PLOT", "SOCKET", "CARPORT", "POOL", "PATH", "GATE"]);
/** Parameters that name spaces, and those that name walls (Name_SIDE). */
const SPACE_LISTS = ["BETWEEN", "MERGE", "COVERS", "OVER"];
const WALL_LISTS = ["WALL", "GABLES"];
const WALL_SIDE = /_(?:TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/;
/** A socket's corner, as FROM names it in a plot spec: House_TOP_LEFT. */
const CORNER = /_(?:BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT)$/;
/** Parameters worth naming first when two lines must be told apart. */
const TELLING = ["NAME", "OPTION", "WALL", "OFFSET", "BETWEEN", "AT", "SIDE", "X", "Y", "OVER", "WIDTH"];

interface PlanLine {
  text: string;
  /** The command, when the line has one. */
  keyword?: string;
  fields: Record<string, ParameterValue>;
  /** 0 for the lines above the first STOREY (all of them in a plan without storeys), then 1, 2, ... per STOREY. */
  section: number;
}

interface Insertion {
  /** The plan line it goes after: -1 is the top. */
  after: number;
  /** Replacing lines come before appended ones after the same line. */
  phase: 0 | 1;
  text: string;
  from: number;
}

/** Lengths in mm, so 650mm, 65cm and 0.65m are one length; areas apart. */
function measure(value: Scalar): { value: number; area: boolean } {
  const factor = value.unit === "m" ? 1000 : value.unit === "cm" ? 10 : 1;
  return { value: value.value * factor, area: value.unit === "sqm" };
}

function isPoint(value: string | Scalar | PointValue): value is PointValue {
  return typeof value === "object" && "x" in value;
}

function sameValue(a: string | Scalar | PointValue, b: string | Scalar | PointValue): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (isPoint(a) || isPoint(b)) return isPoint(a) && isPoint(b) && sameValue(a.x, b.x) && sameValue(a.y, b.y);
  const [x, y] = [measure(a), measure(b)];
  return x.area === y.area && Math.abs(x.value - y.value) < 1e-6;
}

/** Whether a line's value is the one a DELETE or REPLACE wrote. BETWEEN matches in either order. */
function sameParameter(field: string, line: ParameterValue, wanted: ParameterValue): boolean {
  const list = (value: ParameterValue): Array<string | Scalar | PointValue> => (Array.isArray(value) ? value : [value]);
  const [have, want] = [list(line), list(wanted)];
  if (have.length !== want.length) return false;
  if (have.every((value, index) => sameValue(value, want[index]!))) return true;
  return field === "BETWEEN" && have.length === 2 && sameValue(have[0]!, want[1]!) && sameValue(have[1]!, want[0]!);
}

/**
 * The names a line's parameters refer to: spaces in BETWEEN and the like, and the space of each wall it names. In a
 * plot spec, the socket or path whose side WALL names, the socket whose corner FROM names, the gates and sockets a
 * PATH runs between, and the plot for a fence edge (WALL=EDGE3, FENCE EDGE=3).
 */
function references(fields: Record<string, ParameterValue>, plot?: string): string[] {
  const names: string[] = [];
  const strings = (value: ParameterValue | undefined): string[] => (value === undefined ? [] : (Array.isArray(value) ? value : [value]).filter((entry): entry is string => typeof entry === "string"));
  if (plot !== undefined) {
    for (const wall of strings(fields.WALL)) names.push(/^EDGE\d+$/.test(wall) ? plot : wall.replace(WALL_SIDE, ""));
    for (const field of ["FROM", "TO"]) names.push(...strings(fields[field]).map((name) => name.replace(CORNER, "")));
    if (fields.EDGE !== undefined) names.push(plot);
    return names;
  }
  for (const field of SPACE_LISTS) names.push(...strings(fields[field]).filter((name) => name !== "OUTSIDE"));
  for (const field of WALL_LISTS) names.push(...strings(fields[field]).filter((wall) => WALL_SIDE.test(wall)).map((wall) => wall.replace(WALL_SIDE, "")));
  return names;
}

const keywordOf = (words: Array<{ text: string }>): string | undefined => (words[0]?.text === "INFER" ? words[1]?.text : words[0]?.text);

/** The text of a line without its comment, for messages. */
const shown = (text: string): string => text.replace(/\s+#.*$/, "").trim();

/** Whether text is a changeset: some line starts with DELETE, REPLACE or APPEND. */
export function isChangeset(text: string): boolean {
  return text.split(/\r?\n/).some((line) => /^\s*(?:DELETE|REPLACE|APPEND)(?=[\s#]|$)/.test(line));
}

/**
 * Applies a changeset to a plan's text. Returns the changed plan's text, or, when a line of the changeset cannot be
 * applied as written, no text and an error at that line saying what to write instead.
 */
export function applyChanges(base: string, changes: string): ChangesResult {
  const eol = base.includes("\r\n") ? "\r\n" : "\n";
  const lines: PlanLine[] = [];
  let section = 0;
  const storeys: Array<{ name: string; section: number; line: number; basement: boolean }> = [];
  for (const [index, text] of base.split(/\r?\n/).entries()) {
    const read = readLineWords(text, index + 1, []);
    const keyword = read ? keywordOf(read.words) : /^\s*(?:INFER\s+)?([A-Z][A-Z0-9_]*)/.exec(text.replace(/^\uFEFF/, ""))?.[1];
    if (keyword === "STOREY") {
      section += 1;
      const name = read?.fields.NAME;
      if (typeof name === "string") storeys.push({ name, section, line: index, basement: read!.fields.BASEMENT === "TRUE" });
    }
    lines.push({ text, ...(keyword && !text.trimStart().startsWith("#") ? { keyword } : {}), fields: read?.fields ?? {}, section });
  }

  // A plot spec starts with PLOT: its sockets, paths and gates are named as a plan's spaces are.
  const first = lines.find((line) => line.keyword !== undefined && line.keyword !== "VERSION");
  const plotName = first?.keyword === "PLOT" ? (typeof first.fields.NAME === "string" ? first.fields.NAME : "") : undefined;
  const named = plotName !== undefined ? NAMED_PLOT_PLACES : NAMED_SPACES;
  const refs = (fields: Record<string, ParameterValue>): string[] => references(fields, plotName);
  /** What IN= may name, for messages. */
  const places = plotName !== undefined ? "the plot or a socket, carport, pool, path or gate of the plot spec" : "storey or room of the plan";

  // The plan's spaces by NAME, with their storey, and what each merges: a piece on a merged part's wall is in the room.
  const spaces = new Map<string, number>();
  const merged = new Map<string, string[]>();
  for (const line of lines) {
    const name = line.fields.NAME;
    if (!line.keyword || !named.has(line.keyword) || typeof name !== "string") continue;
    spaces.set(name, line.section);
    const parts = line.fields.MERGE;
    if (Array.isArray(parts)) merged.set(name, parts.filter((part): part is string => typeof part === "string"));
  }
  const inRoom = (name: string): Set<string> => {
    const all = new Set([name]);
    for (const member of all) for (const part of merged.get(member) ?? []) all.add(part);
    return all;
  };
  /** Whether the line is about the space: the space's own line, or one naming it or one of its merged parts. */
  const about = (line: PlanLine, names: Set<string>): boolean =>
    (line.keyword !== undefined && named.has(line.keyword) && names.has(line.fields.NAME as string)) || refs(line.fields).some((name) => names.has(name));
  const defined = (index: number): boolean => lines[index]!.keyword !== undefined;
  /** The last line with a command up to the end of a section: its own last, or the last before it when it has none. */
  const sectionEnd = (wanted: number): number => {
    let last = -1;
    for (const [index, line] of lines.entries()) {
      if (line.section > wanted) break;
      if (defined(index)) last = index;
    }
    return last;
  };
  /** After the last line about a space, on its storey. */
  const afterSpace = (name: string): number => {
    // Every line of a plot spec is about its plot: IN= the plot is its end.
    if (name === plotName) return sectionEnd(0);
    const names = inRoom(name);
    const at = spaces.get(name)!;
    let last = sectionEnd(at);
    for (const [index, line] of lines.entries()) if (line.section === at && about(line, names)) last = index;
    return last;
  };
  const storeyList = (): string => storeys.map((storey) => storey.name).join(", ");

  const diagnostics: Diagnostic[] = [];
  const error = (code: string, message: string, line: number, column = 1): void => {
    diagnostics.push({ code, message, severity: "error", location: { line, column } });
  };
  const removed = new Map<number, number>();
  const insertions: Insertion[] = [];
  /** Names of the spaces the changeset adds, and the line each went after. */
  const addedSpaces = new Map<string, number>();

  /** The one plan line a DELETE or REPLACE picks out, or undefined after an error. */
  const pick = (directive: string, words: Array<{ text: string; column: number }>, fields: Record<string, ParameterValue>, lineNumber: number, written: string): number | undefined => {
    const target = words[1];
    if (!target || words.length > 2) {
      const extra = words[2];
      error("CHANGE_SYNTAX", extra
        ? `${directive} takes one command, then the parameters that pick out its line: write ${extra.text} as KEY=value, as in ${directive} ${target!.text} NAME=${extra.text}.`
        : `${directive} needs the command of the line to ${directive === "DELETE" ? "delete" : "replace"}, then parameters that pick it out, such as ${directive} SOFA IN=Living or ${directive} DOOR BETWEEN=[Hall,Bath].`, lineNumber, (extra ?? words[0]!).column);
      return undefined;
    }
    const keyword = target.text;
    if (!(COMMANDS as readonly string[]).includes(keyword) || keyword === "VERSION") {
      error("CHANGE_SYNTAX", `${directive} ${keyword}: ${keyword} is not a command of a plan line.${didYouMean(keyword, COMMANDS)}`, lineNumber, target.column);
      return undefined;
    }
    const { IN: inValue, ...wanted } = fields;
    let candidates = [...lines.keys()].filter((index) => lines[index]!.keyword === keyword);
    if (inValue !== undefined) {
      if (typeof inValue !== "string") {
        error("CHANGE_SYNTAX", plotName !== undefined ? "IN takes one name: the plot, or a socket, carport, pool, path or gate, such as IN=House." : "IN takes one name: a storey or a room, such as IN=Bedroom.", lineNumber);
        return undefined;
      }
      const storey = storeys.find((entry) => entry.name === inValue);
      if (storey && keyword !== "STOREY") candidates = candidates.filter((index) => lines[index]!.section === storey.section);
      else if (inValue === plotName) {
        // Every line of a plot spec is on its plot.
      }
      else if (spaces.has(inValue)) candidates = candidates.filter((index) => about(lines[index]!, inRoom(inValue)));
      else {
        error("CHANGE_NOT_FOUND", `IN=${inValue} names no ${places}.${didYouMean(inValue, [...spaces.keys(), ...storeys.map((entry) => entry.name)])}`, lineNumber);
        return undefined;
      }
    }
    const fits = (index: number): number => Object.entries(wanted).filter(([field, value]) => lines[index]!.fields[field] !== undefined && sameParameter(field, lines[index]!.fields[field]!, value)).length;
    const matches = candidates.filter((index) => fits(index) === Object.keys(wanted).length);
    const listed = (indices: number[]): string => {
      const some = indices.slice(0, 5).map((index) => `line ${index + 1} (${shown(lines[index]!.text)})`);
      return `${some.join(", ")}${indices.length > 5 ? `, and ${indices.length - 5} more` : ""}`;
    };
    if (matches.length === 1) return matches[0];
    if (matches.length === 0) {
      const all = [...lines.keys()].filter((index) => lines[index]!.keyword === keyword);
      const near = [...candidates.length > 0 ? candidates : all].sort((a, b) => fits(b) - fits(a) || a - b);
      error("CHANGE_NOT_FOUND", all.length === 0
        ? `${written} picks out no line: the plan has no ${keyword} line.`
        : `${written} picks out no line of the plan. Its ${keyword} lines${candidates.length > 0 && inValue !== undefined ? ` in ${inValue}` : ""}: ${listed(near)}. Copy the parameters of the one you mean.`, lineNumber);
      return undefined;
    }
    // Several: say which parameters tell them apart, with the first one's values.
    const differing = [...new Set(matches.flatMap((index) => Object.keys(lines[index]!.fields)))]
      .filter((field) => !(field in wanted) && matches.some((index) => {
        const value = lines[index]!.fields[field];
        const first = lines[matches[0]!]!.fields[field];
        return value === undefined || first === undefined || !sameParameter(field, value, first);
      }))
      .sort((a, b) => (TELLING.indexOf(a) + 1 || 99) - (TELLING.indexOf(b) + 1 || 99));
    const first = lines[matches[0]!]!;
    // One parameter when it alone picks out the first line, else two.
    const own = differing.filter((field) => first.fields[field] !== undefined);
    const alone = own.find((field) => matches.filter((index) => {
      const value = lines[index]!.fields[field];
      return value !== undefined && sameParameter(field, value, first.fields[field]!);
    }).length === 1);
    const example = (alone ? [alone] : own.slice(0, 2)).map((field) => `${field}=${formatValue(first.fields[field]!)}`).join(" ");
    error("CHANGE_AMBIGUOUS", `${written} picks out ${matches.length} lines: ${listed(matches)}. Add parameters that pick out one${example ? `, such as ${directive} ${keyword}${inValue !== undefined ? ` IN=${inValue}` : ""} ${example} for line ${matches[0]! + 1}` : ""}, or copy its whole line after ${directive}.`, lineNumber);
    return undefined;
  };

  type Mode = { kind: "add"; after?: number; directive?: number; count: number } | { kind: "replace"; at: number; directive: number; count: number; written: string };
  let mode: Mode = { kind: "add", count: 0 };
  const close = (): void => {
    if (mode.kind === "replace" && mode.count === 0) {
      error("CHANGE_EMPTY", `${mode.written} has no line after it to put in its place. Write the new line below it, or write DELETE to remove the line.`, mode.directive);
    } else if (mode.kind === "add" && mode.directive !== undefined && mode.count === 0) {
      error("CHANGE_EMPTY", "APPEND has no lines after it. Write the lines to add below it, or remove it.", mode.directive);
    }
  };
  const remove = (index: number, lineNumber: number): void => {
    const earlier = removed.get(index);
    if (earlier !== undefined) error("CHANGE_CONFLICT", `Line ${index + 1} of the plan is already deleted or replaced by line ${earlier} of the changes. Change each line once.`, lineNumber);
    else removed.set(index, lineNumber);
  };

  const changeLines = changes.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const [position, raw] of changeLines.entries()) {
    const lineNumber = position + 1;
    if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
    if (/^\s*VERSION(?=[\s#]|$)/.test(raw)) {
      mode.count += 1;
      error("CHANGE_SYNTAX", "A changeset has no VERSION line: the plan it changes has its own. Remove it.", lineNumber);
      continue;
    }
    const before = diagnostics.length;
    const read = readLineWords(raw, lineNumber, diagnostics);
    const directive = read?.words[0]?.text;
    if (directive === "DELETE" || directive === "REPLACE" || directive === "APPEND") {
      close();
      const written = shown(raw);
      if (directive === "APPEND") {
        const { IN: target, ...rest } = read!.fields;
        mode = { kind: "add", directive: lineNumber, count: 0 };
        if (read!.words.length > 1 || Object.keys(rest).length > 0) {
          error("CHANGE_SYNTAX", plotName !== undefined ? "APPEND takes only IN, the plot or the socket, path or gate to add to, such as APPEND IN=House; the lines to add go on the lines below it." : "APPEND takes only IN, the storey or room to add to, such as APPEND IN=Upper; the lines to add go on the lines below it.", lineNumber);
        } else if (target !== undefined) {
          const storey = typeof target === "string" ? storeys.find((entry) => entry.name === target) : undefined;
          if (storey) mode.after = sectionEnd(storey.section);
          else if (typeof target === "string" && spaces.has(target)) mode.after = afterSpace(target);
          else error("CHANGE_NOT_FOUND", `APPEND IN=${typeof target === "string" ? target : "[...]"} names no ${places}.${typeof target === "string" ? didYouMean(target, [...spaces.keys(), ...storeys.map((entry) => entry.name)]) : ""}${storeys.length > 0 ? ` Its storeys: ${storeyList()}.` : ""}`, lineNumber);
        }
        continue;
      }
      const index = pick(directive, read!.words, read!.fields, lineNumber, written);
      mode = { kind: "add", count: 0 };
      if (index === undefined) continue;
      if (directive === "REPLACE") {
        remove(index, lineNumber);
        mode = { kind: "replace", at: index, directive: lineNumber, count: 0, written };
        continue;
      }
      remove(index, lineNumber);
      // A storey is deleted with every line on it, up to its last line; comments after that are the next storey's.
      if (lines[index]!.keyword === "STOREY") {
        const end = sectionEnd(lines[index]!.section);
        for (let line = index + 1; line <= end; line += 1) if (!removed.has(line)) removed.set(line, lineNumber);
      }
      continue;
    }
    // A plan line, to add.
    mode.count += 1;
    if (diagnostics.length > before) continue;
    const text = raw.trim();
    const keyword = read ? keywordOf(read.words) : undefined;
    const definition = parseLine(text, lineNumber, diagnostics, plotName !== undefined);
    if (!definition || !read || !keyword) continue;
    let after: number | undefined;
    let phase: 0 | 1 = 1;
    if (mode.kind === "replace") {
      after = mode.at;
      phase = 0;
    } else if (mode.after !== undefined) after = mode.after;
    else if (mode.directive !== undefined) continue; // an APPEND whose IN was wrong, reported above
    else if (keyword === "STOREY") after = sectionEnd(section);
    else if (keyword === "GRIDLINE") after = [...lines.keys()].filter((index) => lines[index]!.keyword === "GRID" || lines[index]!.keyword === "GRIDLINE").at(-1) ?? sectionEnd(0);
    else if (GLOBAL_COMMANDS.has(keyword)) after = sectionEnd(0);
    else {
      const target = refs(read.fields).find((name) => name !== plotName && (spaces.has(name) || addedSpaces.has(name)));
      // A line of an option goes with the option's other lines, on the storey of the room it names.
      const option = read.fields.OPTION;
      const storey = target === undefined ? undefined : spaces.has(target) ? spaces.get(target) : lines[addedSpaces.get(target)!]?.section ?? 0;
      const sameOption = option === undefined ? [] : [...lines.keys()].filter((index) => {
        const theirs = lines[index]!.fields.OPTION;
        return theirs !== undefined && sameParameter("OPTION", theirs, option) && (storey === undefined || lines[index]!.section === storey);
      });
      if (sameOption.length > 0 && (target === undefined || spaces.has(target))) after = sameOption.at(-1)!;
      else if (target !== undefined) after = spaces.has(target) ? afterSpace(target) : addedSpaces.get(target)!;
      else if (storeys.length === 0) after = sectionEnd(0);
      else if (storeys.length === 1) after = sectionEnd(storeys[0]!.section);
      else {
        error("CHANGE_WHERE", `${shown(text)} names no room of the plan, so it does not say which storey it goes on. Write APPEND IN=<storey> on the line above it; the plan's storeys are ${storeyList()}.`, lineNumber);
        continue;
      }
    }
    insertions.push({ after, phase, text, from: lineNumber });
    const name = read.fields.NAME;
    if (named.has(keyword) && typeof name === "string") addedSpaces.set(name, after);
  }
  close();

  const result: ChangesResult = { diagnostics, added: [], removed: [...removed.keys()].sort((a, b) => a - b).map((index) => index + 1), lines: [] };
  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) return { ...result, removed: [] };
  if (insertions.length === 0 && removed.size === 0) {
    error("CHANGE_EMPTY", "The changes change nothing: write DELETE, REPLACE or APPEND lines, or plan lines to add.", 1);
    return { ...result, removed: [] };
  }
  const output: string[] = [];
  const insertAfter = (index: number): void => {
    const here = insertions.filter((insertion) => insertion.after === index).sort((a, b) => a.phase - b.phase);
    for (const insertion of here) {
      output.push(insertion.text);
      result.added.push({ line: output.length, from: insertion.from });
      result.lines.push({ changes: insertion.from });
    }
  };
  insertAfter(-1);
  for (const [index, line] of lines.entries()) {
    if (!removed.has(index)) {
      output.push(line.text);
      result.lines.push({ plan: index + 1 });
    }
    insertAfter(index);
  }
  return { ...result, source: output.join(eol) };
}

/** A parameter's value written as a plan writes it. */
function formatValue(value: ParameterValue): string {
  const one = (entry: string | Scalar | PointValue): string => (typeof entry === "string" ? (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(entry) ? entry : JSON.stringify(entry)) : isPoint(entry) ? `(${entry.x.raw},${entry.y.raw})` : entry.raw);
  return Array.isArray(value) ? `[${value.map(one).join(",")}]` : one(value);
}

/**
 * The changed plan's diagnostics at the lines they came from: a line of the plan as given keeps its own number, and a
 * line the changeset added is given at its line of the changeset, with `file` set to changesFile. So plandl check
 * --changes names lines an agent can find in the files it has.
 */
export function locateChanged(diagnostics: readonly Diagnostic[], result: ChangesResult, changesFile: string): Diagnostic[] {
  return diagnostics.map((diagnostic) => {
    const origin = diagnostic.location ? result.lines[diagnostic.location.line - 1] : undefined;
    if (!origin || !diagnostic.location) return diagnostic;
    return "plan" in origin
      ? { ...diagnostic, location: { ...diagnostic.location, line: origin.plan } }
      : { ...diagnostic, location: { ...diagnostic.location, line: origin.changes }, file: changesFile };
  });
}
