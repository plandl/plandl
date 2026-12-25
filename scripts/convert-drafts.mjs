// node scripts/convert-drafts.mjs <file.plandl.json>... — plans written before PlanDL 1.0 was final, as 1.0 has them:
// each storey's "level" in place of its order and "basement", a shower's or bath's "shape" in place of "quadrant",
// "pentagon", "corner" and "walk_in", "width" and "depth" on a plot in place of "size", and the option a group starts
// with. Nothing moves. A plan's id changes with its text: a plot that names a plan by "hash" is given the new ones by
// the map a caller passes, or keeps the old.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatPlan } from "@plandl/core";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const kindOf = (key) => key.split(":")[0];

/** The object with some of its fields replaced where they stand: change(field, value) gives the fields in its place. */
const replaceFields = (object, change) => Object.fromEntries(Object.entries(object).flatMap(([field, value]) => change(field, value) ?? [[field, value]]));

function convertFixture(kind, fixture) {
  const shapes = { quadrant: "corner", pentagon: "corner", ...(kind === "shower" ? { corner: "corner", walk_in: "entry" } : {}) };
  if ("shape" in fixture) return fixture;
  return replaceFields(fixture, (field, value) => (field in shapes ? [["shape", field === "corner" ? "corner_entry" : field], [shapes[field], value]] : undefined));
}

function convertStoreys(plan) {
  const storeys = Object.entries(plan).filter(([key, value]) => kindOf(key) === "storey" && isObject(value));
  if (storeys.length === 0 || storeys.some(([, storey]) => "level" in storey)) return plan;
  const ground = Math.max(0, storeys.findIndex(([, storey]) => storey.basement !== true));
  return replaceFields(plan, (key, value) => {
    const index = storeys.findIndex(([each]) => each === key);
    if (index === -1) return undefined;
    const { note, label, basement: _, ...rest } = value;
    return [[key, { ...(note !== undefined ? { note } : {}), ...(label !== undefined ? { label } : {}), level: index - ground, ...rest }]];
  });
}

/** A group that picks one starts with the option the plan named first. */
function convertGroups(container) {
  const options = new Map();
  const visit = (object) => {
    for (const [key, value] of Object.entries(object)) {
      const pairs = key.split(":").slice(2);
      for (let index = 0; index + 1 < pairs.length; index += 2) if (!options.has(pairs[index])) options.set(pairs[index], pairs[index + 1]);
      if (isObject(value)) visit(value);
    }
  };
  visit(container);
  const result = { ...container };
  for (const [group, first] of options) {
    const key = `group:${group}`;
    // The group's object is in the plan or in one of its storeys, and stays there.
    const storey = key in result ? undefined : Object.keys(result).find((other) => kindOf(other) === "storey" && isObject(result[other]) && key in result[other]);
    const object = (storey === undefined ? result : result[storey])[key] ?? {};
    if (object.pick === "any" || object.default !== undefined) continue;
    const started = { ...object, default: first };
    if (storey === undefined) result[key] = started;
    else result[storey] = { ...result[storey], [key]: started };
  }
  return result;
}

/** A plan's or plot's JSON as PlanDL 1.0 has it; `hashes` maps an old plan's id to its new one. */
export function convertDraft(json, hashes = new Map()) {
  const visit = (object, inPlot) => Object.fromEntries(Object.entries(object).flatMap(([key, value]) => {
    if (!isObject(value)) return [[key, value]];
    const kind = kindOf(key);
    let next = visit(value, inPlot || kind === "plot");
    if (kind === "shower" || kind === "bathtub") next = convertFixture(kind, next);
    if (inPlot && ["pool", "carport", "building"].includes(kind)) {
      next = replaceFields(next, (field, entry) => (field === "size" && Array.isArray(entry) ? [["width", entry[0]], ["depth", entry[1]]] : field === "hash" && hashes.has(entry) ? [["hash", hashes.get(entry)]] : undefined));
    }
    if (kind === "plan") next = convertStoreys(next);
    if (kind === "plan" || kind === "plot") next = convertGroups(next);
    return [[key, next]];
  }));
  return visit(json, false);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const file of process.argv.slice(2)) {
    const text = readFileSync(file, "utf8");
    const json = JSON.parse(text);
    const converted = convertDraft(json);
    if (JSON.stringify(converted) === JSON.stringify(json)) continue;
    writeFileSync(file, formatPlan(converted));
    console.log(file);
  }
}
