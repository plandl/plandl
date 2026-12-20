// Diagnostics the compiler gives about its lines, given at the JSON they came from: the line and column where the
// object starts, its JSON Pointer, and the message in JSON.

import type { Diagnostic, JsonSourceMap, SourceLocation } from "../types.js";
import { jsonMessage } from "./messages.js";

/** Errors of a plan's JSON itself: while it has one, the compiler does not read the plan, and has nothing to add. */
export const JSON_ERRORS = new Set(["NOT_JSON", "JSON_SYNTAX", "NOT_A_PLAN", "DUPLICATE_KEY", "SCHEMA", "OPTION_GROUP", "DOOR_IN_ROOM", "NO_BUILDING", "SEVERAL_BUILDINGS", "SEVERAL_PLOTS"]);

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
    const message = jsonMessage(diagnostic.message, map.spaceKinds)// A source line, "on line 12" or "(line 12", not a grid line: "X line 2", "the grid's line 0".
    .replace(/(?<![XY] |[a-z]'s |across |grid |GRID's )\blines? (\d+)\b/g, (whole, line: string) => {
      const at = pointerOf(Number(line));
      return at === undefined ? whole : at || "the plan";
    });
    const at = diagnostic.location ? pointerOf(diagnostic.location.line) : undefined;
    const { location, ...rest } = diagnostic;
    return { ...rest, message, ...(location && at !== undefined ? { location: { ...positionOf(map, at), compiledLine: location.line } } : {}) };
  });
}
