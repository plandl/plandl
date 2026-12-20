// Plans in the tests: the examples are JSON, as every PlanDL 1.0 plan is, and most tests write theirs as the compiler's
// lines, which are shorter to write. These read either.
import { readFileSync } from "node:fs";
import { formatPlan, parseLines, parsePlan, resolveLines, resolveSource } from "@plandl/core/internal";

export const isJson = (text) => /^\s*\{/.test(text);
export const parseAny = (text, options) => (isJson(text) ? parsePlan(text) : parseLines(text, options));
export const resolveAny = (text, find, selection) => (isJson(text) ? resolveSource(text, find, selection) : resolveLines(text, find, selection));

/** A building of a plot's file as a plan of its own. */
export function buildingOf(path, name = "House") {
  const json = JSON.parse(readFileSync(path, "utf8"));
  return formatPlan({ version: json.version ?? "1.0", [`building:${name}`]: json[`building:${name}`] });
}
