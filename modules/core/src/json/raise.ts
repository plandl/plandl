// The compiler's lines as a plan's JSON: what plandl infer and orient write back, and how the tests write their
// fixtures, written as the compiler's lines, as JSON.

import { BASE_VERSION } from "../version.js";
import { readLineWords } from "../parser/parser.js";
import { BARE, isObject, jsonValue, keyFor, NAMED, ORDER, SPACES, UNIQUE, WALL_SIDE, kindOf, nameOf, optionsOfKey, wordToJson, findKey, type JsonObject } from "./keys.js";

/** One line read: its command, parameters, comment, the comment lines above it and its INFER values. */
export interface LineRecord {
  keyword: string;
  fields: Record<string, unknown>;
  line: number;
  note?: string;
  inferred?: JsonObject;
}

/** Comment lines as a note: their lines joined, an empty comment line a paragraph break. */
const joinNote = (lines: readonly string[]): string => lines.join(" ").replace(/[ \t]+/g, " ").replace(/ ?\u0000 ?/g, "\n\n").trim();

/** A line's code and its comment, apart; a # in quotes is the code's. */
export function splitComment(line: string): [string, string] {
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === '"' && line[index - 1] !== "\\") quoted = !quoted;
    if (line[index] === "#" && !quoted) return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  }
  return [line, ""];
}

/** The values a line gives after INFER, as JSON. */
export function inferredOf(code: string, keyword: string): JsonObject | undefined {
  const masked = code.replace(/"(?:[^"\\]|\\.)*"/g, (quoted) => "_".repeat(quoted.length));
  const at = masked.search(/\sINFER(\s|$)/);
  if (at === -1) return undefined;
  const read = readLineWords(`${keyword} ${code.slice(at).replace(/^\s*INFER/, "")}`, 1, []);
  if (!read || Object.keys(read.fields).length === 0) return undefined;
  return Object.fromEntries(Object.entries(read.fields).map(([field, value]) => [field.toLowerCase(), jsonValue(value, field.toLowerCase())]));
}

/** A file's lines as records. */
export function readRecords(text: string): { version?: string; header?: string; records: LineRecord[] } {
  const result: LineRecord[] = [];
  let version: string | undefined;
  let pending: string[] = [];
  let header: string | undefined;
  let seen = false;
  for (const [index, raw] of text.replace(/^\uFEFF/, "").split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) {
      // A comment block above the first line, apart from it, is the file's note.
      if (!seen && pending.length > 0 && header === undefined) {
        header = joinNote(pending);
        pending = [];
      }
      continue;
    }
    if (line.startsWith("#")) {
      const comment = line.replace(/^#+\s?/, "");
      pending.push(comment.trim() ? comment : "\u0000");
      continue;
    }
    if (/^VERSION\s/.test(line)) {
      version = line.split(/\s+/)[1];
      if (pending.length > 0) header = joinNote(pending);
      pending = [];
      continue;
    }
    const [code, comment] = splitComment(line);
    const read = readLineWords(code, index + 1, []);
    if (!read || read.words.length === 0) continue;
    const keyword = read.words[0]!.text;
    const inferred = inferredOf(code, keyword);
    const notes = [...pending, ...(comment ? [comment] : [])];
    if (!seen && header === undefined && pending.length > 0 && result.length === 0) {
      // The first comment block, right above the first line, is the file's note.
      header = joinNote(pending);
      notes.splice(0, pending.length);
    }
    seen = true;
    pending = [];
    result.push({ keyword, fields: read.fields as Record<string, unknown>, line: index + 1, ...(notes.length > 0 ? { note: joinNote(notes) } : {}), ...(inferred ? { inferred } : {}) });
  }
  return { ...(version !== undefined ? { version } : {}), ...(header !== undefined ? { header } : {}), records: result };
}

/** A line's options: OPTION=name or OPTION=[name,name]. */
export const optionList = (fields: Record<string, unknown>): string[] => (fields.OPTION === undefined ? [] : (Array.isArray(fields.OPTION) ? fields.OPTION : [fields.OPTION]).map(String));

/** One line as a JSON object, without NAME (its key's name), OPTION and GROUP (its key's) and the parameters in `omit`. */
export function objectOf(record: LineRecord, omit: readonly string[] = []): JsonObject {
  const object: JsonObject = {};
  if (record.note) object.note = record.note;
  if (record.inferred) object.inferred = record.inferred;
  for (const [field, value] of Object.entries(record.fields)) {
    if (field === "NAME" && NAMED.has(record.keyword)) continue;
    if (field === "OPTION" || field === "GROUP" || omit.includes(field)) continue;
    object[field.toLowerCase()] = jsonValue(value, field.toLowerCase());
  }
  return object;
}

/** A free key in a container: kind:1, kind:2, ... or the name, with -2, -3 when taken. */
function freeKey(container: JsonObject, kind: string, name: string | undefined, options: readonly string[], groupOf: ReadonlyMap<string, string>): string {
  if (name !== undefined) {
    let key = keyFor(kind, name, options, groupOf);
    for (let n = 2; key in container; n += 1) key = keyFor(kind, `${name}-${n}`, options, groupOf);
    return key;
  }
  let n = 1;
  while (keyFor(kind, n, options, groupOf) in container) n += 1;
  return keyFor(kind, n, options, groupOf);
}

/** Each option's group: a line's GROUP=name says which group its option is in. */
function groupsOf(lines: readonly LineRecord[]): Map<string, string> {
  const groupOf = new Map<string, string>();
  for (const { fields } of lines) {
    if (fields.GROUP === undefined) continue;
    const groups = [fields.GROUP].flat();
    for (const [index, option] of optionList(fields).entries()) if (typeof groups[index] === "string" && groups[index]) groupOf.set(option, groups[index]);
  }
  return groupOf;
}

/** An option in no group, a checkbox of its own, gets a group named after it that picks any. */
function addCheckboxes(lines: readonly LineRecord[], target: JsonObject, groupOf: ReadonlyMap<string, string>): void {
  for (const record of lines) {
    for (const option of optionList(record.fields)) {
      if (groupOf.has(option) || `group:${option}` in target) continue;
      target[`group:${option}`] = { pick: "any" };
    }
  }
}

/** A group that picks one names the option it starts with: in the lines, the first they name. */
function addDefaults(lines: readonly LineRecord[], target: JsonObject, groupOf: ReadonlyMap<string, string>): void {
  for (const record of lines) {
    for (const option of optionList(record.fields)) {
      const group = groupOf.get(option);
      if (group === undefined) continue;
      const object = (target[`group:${group}`] ??= {}) as JsonObject;
      if (object.pick !== "any" && object.default === undefined) object.default = option;
    }
  }
}

/** A building's or storey's parts in a fixed order: parameters, then grid, rooms, doors and the rest, storeys last. */
/**
 * The object with the only one of a kind keyed bare: "bed:1" alone in its room is "bed". A second of the kind, a name of
 * its own or options keep the key as it is. Its parts are done alike.
 */
export function bareSingles(object: JsonObject): JsonObject {
  const count = new Map<string, number>();
  for (const key of Object.keys(object)) if (key.includes(":")) count.set(kindOf(key), (count.get(kindOf(key)) ?? 0) + 1);
  return Object.fromEntries(
    Object.entries(object).map(([key, value]) => {
      const kind = kindOf(key);
      const bare = key === `${kind}:1` && BARE.has(kind) && count.get(kind) === 1 && !(kind in object);
      return [bare ? kind : key, isObject(value) && key.includes(":") ? bareSingles(value) : value];
    })
  );
}

function sortParts(object: JsonObject): JsonObject {
  const rank = (key: string): number => {
    if (!key.includes(":") && !UNIQUE.has(key.toUpperCase())) return key === "note" ? -2 : -1;
    const kind = kindOf(key);
    if (kind === "storey") return 1000;
    const at = ORDER.indexOf(kind);
    return at === -1 ? 500 : at;
  };
  const sorted: JsonObject = {};
  const keys = Object.keys(object)
    .map((key, index) => [key, index] as const)
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([key]) => key);
  for (const key of keys) sorted[key] = kindOf(key) === "storey" ? sortParts(object[key] as JsonObject) : object[key];
  return sorted;
}

/** A building's lines as a building object: its grid, storeys, spaces with what is on their walls, and the rest. */
export function linesToBuilding(text: string): { version?: string; building: JsonObject } {
  const { version, header, records: lines } = readRecords(text);
  const groupOf = groupsOf(lines);
  const building: JsonObject = {};
  if (header) building.note = header;
  // Sections: the lines before the first STOREY are the building's, then each storey's.
  const containers: JsonObject[] = [building];
  const sectionOf: number[] = [];
  for (const record of lines) {
    if (record.keyword === "STOREY") {
      const storey = objectOf(record);
      building[`storey:${String(record.fields.NAME)}`] = storey;
      containers.push(storey);
    }
    sectionOf.push(containers.length - 1);
  }
  // The spaces first, so a line may name one written after it. A name may be used once in each of a group's options.
  const spaces = new Map<string, Array<{ object: JsonObject; section: number; options: string[] }>>();
  lines.forEach((record, index) => {
    if (!SPACES.has(record.keyword)) return;
    const container = containers[sectionOf[index]!]!;
    const object = objectOf(record);
    const options = optionList(record.fields);
    const name = String(record.fields.NAME);
    container[keyFor(record.keyword.toLowerCase(), name, options, groupOf)] = object;
    if (!spaces.has(name)) spaces.set(name, []);
    spaces.get(name)!.push({ object, section: sectionOf[index]!, options });
  });
  lines.forEach((record, index) => {
    if (SPACES.has(record.keyword) || record.keyword === "STOREY") return;
    const container = containers[sectionOf[index]!]!;
    const kind = record.keyword.toLowerCase();
    const options = optionList(record.fields);
    if (UNIQUE.has(record.keyword)) {
      building[kind] = objectOf(record);
      return;
    }
    if (NAMED.has(record.keyword) && typeof record.fields.NAME === "string") {
      const target = record.keyword === "GRIDLINE" || record.keyword === "GROUP" ? building : container;
      const key = freeKey(target, kind, record.fields.NAME, options, groupOf);
      target[key] = { ...(key !== keyFor(kind, record.fields.NAME, options, groupOf) ? { name: record.fields.NAME } : {}), ...objectOf(record) };
      return;
    }
    // On the wall of a space on its storey: in the space, its wall a side, and in the plan when the space is and its
    // own options are picked. (An opening on a stair's wall on the storey the stair rises to stays on that storey.)
    const wall = typeof record.fields.WALL === "string" ? WALL_SIDE.exec(record.fields.WALL) : null;
    // A RAILING may name its terrace alone, for every open side of it.
    const spaceName = wall ? wall[1]! : record.keyword === "RAILING" ? String(record.fields.WALL) : undefined;
    const space = spaceName !== undefined
      ? (spaces.get(spaceName) ?? [])
          .filter((candidate) => candidate.section === sectionOf[index] && candidate.options.every((option) => options.includes(option)))
          .sort((a, b) => b.options.length - a.options.length)[0]
      : undefined;
    if (space) {
      const own = objectOf(record, ["WALL"]);
      const object = { ...(own.note !== undefined ? { note: own.note } : {}), ...(wall ? { wall: wall[2]!.toLowerCase() } : {}), ...own };
      space.object[freeKey(space.object, kind, undefined, options.filter((option) => !space.options.includes(option)), groupOf)] = object;
      return;
    }
    // A door or opening between two spaces: named by them.
    const between = record.fields.BETWEEN;
    if (Array.isArray(between) && between.every((entry) => typeof entry === "string")) {
      container[freeKey(container, kind, between.map((entry) => wordToJson("between", entry)).join("-"), options, groupOf)] = objectOf(record);
      return;
    }
    container[freeKey(container, kind, undefined, options, groupOf)] = objectOf(record);
  });
  addCheckboxes(lines, building, groupOf);
  addDefaults(lines, building, groupOf);
  // The lines write the storeys lowest first, the basements marked; JSON gives each its level, 0 the first that is none.
  const storeys = Object.keys(building).filter((key) => kindOf(key) === "storey");
  const ground = Math.max(0, storeys.findIndex((key) => building[key].basement !== true));
  storeys.forEach((key, index) => {
    const { note, basement: _, ...rest } = building[key] as JsonObject;
    building[key] = { ...(note !== undefined ? { note } : {}), level: index - ground, ...rest };
  });
  return { ...(version !== undefined ? { version } : {}), building: bareSingles(sortParts(building)) };
}

/**
 * A plot's lines as JSON: the plot, its buildings, and the plan each is built to, found by `find(hash)`, as a plan of
 * the file. Two buildings built to one plan name it both; one not found keeps its hash.
 */
export function linesToPlot(text: string, find: (hash: string) => { source: string } | undefined = () => undefined): JsonObject {
  // The plans written in the file, PLAN NAME=House and its lines, are plans of the file.
  const all = text.split(/\r?\n/);
  const starts = all.map((line, index) => (/^\s*PLAN\s/.test(line) ? index : -1)).filter((index) => index !== -1);
  const sections = starts.map((start, at) => ({ name: /NAME=("[^"]*"|\S+)/.exec(all[start]!)?.[1]?.replace(/^"|"$/g, "") ?? `Plan${at + 1}`, text: all.slice(start + 1, starts[at + 1] ?? all.length).join("\n") }));
  const { version, header, records: lines } = readRecords(starts.length > 0 ? all.slice(0, starts[0]).join("\n") : text);
  const plotRecord = lines.find((record) => record.keyword === "PLOT");
  if (!plotRecord) throw new Error("The lines have no PLOT line.");
  const groupOf = groupsOf(lines);
  const plot = objectOf(plotRecord);
  const json: JsonObject = { version: version ?? BASE_VERSION, ...(header ? { note: header } : {}), [`plot:${String(plotRecord.fields.NAME)}`]: plot };
  for (const section of sections) json[`plan:${section.name}`] = linesToBuilding(section.text).building;
  const byHash = new Map<string, string>();
  for (const record of lines) {
    if (record === plotRecord) continue;
    const kind = record.keyword.toLowerCase();
    if (record.keyword === "BUILDING") {
      const buildingKey = keyFor("building", String(record.fields.NAME), optionList(record.fields), groupOf);
      const spot = objectOf(record, ["HASH", "PLAN"]);
      const hash = typeof record.fields.HASH === "string" ? record.fields.HASH : undefined;
      const found = hash ? find(hash) : undefined;
      if (typeof record.fields.PLAN === "string") {
        delete spot.size;
        const { note, ...rest } = spot;
        plot[buildingKey] = { ...(note !== undefined ? { note } : {}), plan: record.fields.PLAN, ...rest };
      } else if (hash && found) {
        let name = byHash.get(hash);
        if (!name) {
          const base = String(record.fields.NAME);
          name = base;
          for (let n = 2; `plan:${name}` in json; n += 1) name = `${base}${n}`;
          byHash.set(hash, name);
          json[`plan:${name}`] = found.source.trimStart().startsWith("{")
            ? Object.entries(JSON.parse(found.source) as JsonObject).find(([key]) => kindOf(key) === "plan")?.[1]
            : linesToBuilding(found.source).building;
        }
        // The plan's size comes with it.
        delete spot.size;
        const { note, ...rest } = spot;
        plot[buildingKey] = { ...(note !== undefined ? { note } : {}), plan: name, ...rest };
      } else {
        plot[buildingKey] = { ...(hash ? { hash } : {}), ...spot };
      }
      continue;
    }
    const name = NAMED.has(record.keyword) && typeof record.fields.NAME === "string" ? record.fields.NAME : undefined;
    const options = optionList(record.fields);
    // A carport's roof, ROOF OVER=Cars, goes in the carport, whose options it has.
    if (record.keyword === "ROOF") {
      const [carportKey, carport] = Object.entries(plot).find(([other]) => kindOf(other) === "carport" && nameOf(other) === record.fields.OVER && optionsOfKey(other).every((option) => options.includes(option))) ?? [];
      if (carportKey === undefined) throw new Error(`ROOF OVER=${String(record.fields.OVER)} comes after the CARPORT it is over.`);
      carport[freeKey(carport, kind, undefined, options.filter((option) => !optionsOfKey(carportKey).includes(option)), groupOf)] = objectOf(record, ["OVER"]);
      continue;
    }
    const key = freeKey(plot, kind, name, options, groupOf);
    plot[key] = { ...(name !== undefined && key !== keyFor(kind, name, options, groupOf) ? { name } : {}), ...objectOf(record) };
  }
  addCheckboxes(lines, plot, groupOf);
  addDefaults(lines, plot, groupOf);
  const plotKey = `plot:${String(plotRecord.fields.NAME)}`;
  json[plotKey] = bareSingles(plot);
  return json;
}

/** A plan written as lines, a building's or a plot's, as JSON; a building is named `name`. */
export function linesToJson(text: string, { name = "House", find }: { name?: string; find?: (hash: string) => { source: string } | undefined } = {}): JsonObject {
  const first = text.split(/\r?\n/).find((line) => line.trim() && !line.trim().startsWith("#") && !/^\s*VERSION\s/.test(line));
  if (first?.trim().startsWith("PLOT")) return linesToPlot(text, find);
  const { version, building } = linesToBuilding(text);
  return { version: version ?? BASE_VERSION, [`plan:${name}`]: building };
}

/** A plot's building, by its name. */
export const buildingOf = (plot: JsonObject, name: string): JsonObject | undefined => {
  const key = findKey(plot, "building", name);
  return key !== undefined && isObject(plot[key]) ? (plot[key] as JsonObject) : undefined;
};
