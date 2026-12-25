// Diagnostics the compiler gives about its lines, given at the JSON they came from: the line and column where the
// object starts, its JSON Pointer, and the message in JSON.

import type { Diagnostic, JsonSourceMap, SourceLocation } from "../types.js";
import { kindOf, nameOf, SPACES } from "./keys.js";
import { jsonMessage } from "./messages.js";

/** Errors of the compiler's own reading of a line: in JSON each is a value the field does not take. */
const LINE_ERRORS = new Set(["EXPECTED_TOKEN", "EXPECTED_IDENTIFIER", "EXPECTED_COMMA", "EXPECTED_SCALAR", "EXPECTED_VALUE", "UNEXPECTED_CHARACTER", "UNEXPECTED_SIGN", "UNTERMINATED_STRING", "INVALID_ESCAPE", "INVALID_SYNTAX", "INVALID_UNIT", "DUPLICATE_PARAMETER", "DUPLICATE_MODIFIER", "UNKNOWN_COMMAND", "INVALID_INFERRED_DEFINITION"]);

/**
 * The diagnostics without the echoes of an object that is in the plan but could not be read: that there is no grid, when
 * the grid has an error of its own, or no room Living, when room:Living has one.
 */
export function withoutEchoes(diagnostics: readonly Diagnostic[], reading: readonly Diagnostic[]): Diagnostic[] {
  const key = (path: string): string => path.slice(path.lastIndexOf("/") + 1).replace(/~1/g, "/").replace(/~0/g, "~");
  const wrong = (found: readonly Diagnostic[]): string[] => found.filter((diagnostic) => diagnostic.severity === "error" && diagnostic.location?.pointer).map((diagnostic) => diagnostic.location!.pointer!);
  // Nothing in a plan can be placed without its grid, or in a storey without the storey.
  if (wrong(reading).some((path) => /^(grid|storey:.*)$/.test(key(path)))) return [...reading];
  const failed = wrong(diagnostics).filter((path) => kindOf(key(path)) === "gridline" || SPACES.has(kindOf(key(path)).toUpperCase()));
  if (failed.length === 0) return [...diagnostics];
  const names = failed.map((path) => new RegExp(`(?<![A-Za-z0-9_-])${nameOf(key(path))}(?![A-Za-z0-9_-])`));
  const offGrid = new Set(diagnostics.filter(({ code }) => /^(UNKNOWN_GRID_LINE|INVALID_GRID_INDEX|GRID_LINE_AXIS)$/.test(code)).map(({ location }) => location?.pointer));
  return diagnostics.filter((diagnostic) => {
    const at = diagnostic.location?.pointer;
    // A room whose line is not found has no cells, which is no second error.
    if (diagnostic.code === "INVALID_ROOM_RANGE") return !offGrid.has(at);
    if (!/^(UNKNOWN_|ROOMS_NOT_ADJACENT)/.test(diagnostic.code) || (at !== undefined && failed.includes(at) && diagnostic.code !== "UNKNOWN_ROOM")) return true;
    const message = diagnostic.message.replace(/^With options? .*? picked: /, "");
    return !names.some((name) => name.test(message));
  });
}

/** Where a JSON Pointer's value starts, or the nearest object around it that has a place. */
export function positionOf(map: Pick<JsonSourceMap, "positions">, path: string): SourceLocation {
  for (let here = path; ; here = here.slice(0, here.lastIndexOf("/"))) {
    const position = map.positions.get(here);
    if (position) return { line: position.line, column: position.column, pointer: path };
    if (here === "") return { line: 1, column: 1, pointer: path };
  }
}

/** The diagnostics at their JSON; one already there (with a pointer) is kept as it is. */
export function locateDiagnostics(diagnostics: readonly Diagnostic[], map: JsonSourceMap): Diagnostic[] {
  const pointerOf = (line: number): string | undefined => map.pointers[line - 1];
  return diagnostics.map((diagnostic) => {
    if (diagnostic.location?.pointer !== undefined) return diagnostic;
    if (LINE_ERRORS.has(diagnostic.code) && diagnostic.location) {
      const at = pointerOf(diagnostic.location.line) ?? "";
      const field = [...(map.text.split("\n")[diagnostic.location.line - 1] ?? "").slice(0, diagnostic.location.column).matchAll(/\b([A-Z][A-Z_0-9]*)=/g)].at(-1)?.[1]?.toLowerCase();
      return { ...diagnostic, code: "INVALID_PARAMETER", message: `${field ? `"${field}"` : "A field"} has a value it does not take. A value is a number, a word, true or false, or a list of numbers or words, and a point is a list of two numbers, such as [4000,2500].`, location: { ...positionOf(map, at), compiledLine: diagnostic.location.line } };
    }
    const message = jsonMessage(diagnostic.message, map.spaceKinds, map.names)// A source line, "on line 12" or "(line 12", not a grid line: "X line 2", "the grid's line 0".
    .replace(/(?<![XY] |[a-z]'s |across |grid |GRID's )\blines? (\d+)\b/g, (whole, line: string) => {
      const at = pointerOf(Number(line));
      return at === undefined ? whole : at || "the plan";
    });
    const at = diagnostic.location ? pointerOf(diagnostic.location.line) : undefined;
    const { location, ...rest } = diagnostic;
    return { ...rest, message, ...(location && at !== undefined ? { location: { ...positionOf(map, at), compiledLine: location.line } } : {}) };
  });
}
