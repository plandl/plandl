// Named grid lines: GRIDLINE NAME=Core X=-1.2m FROM=2 adds a line 1.2m before X line 2 without renumbering GRID's
// lines. The resolved grid holds every line in order, GRID's and the named ones together, so walls, rooms and the
// renderers need not know which is which; ResolvedGrid.names says which line came from GRIDLINE. Plans refer to a line
// by GRID's index or by the NAME, and this module turns either into an index of the resolved grid, and back for
// messages.

import { didYouMean } from "./names.js";
import type { Diagnostic, GridLineDefinition, GridLineRef, ResolvedGrid, Scalar, SourceLocation } from "./types.js";

type Axis = "X" | "Y";

/** Two lines closer than this stand on one spot. */
const SAME_SPOT = 0.5;

function report(diagnostics: Diagnostic[], code: string, message: string, location?: SourceLocation): void {
  diagnostics.push({ code, message, severity: "error", location });
}

const metres = (value: number): string => `${Number((value / 1000).toFixed(3))}m`;

/** The grid lines of one axis: positions in order, and the NAME of each that GRIDLINE added. */
export interface AxisLines {
  lines: number[];
  names: Array<string | undefined>;
}

/**
 * Adds the GRIDLINE lines to GRID's own, x and y, each in order. A line is placed at its distance from FROM (line 0
 * without FROM), which may itself be named, on its own axis. A GRIDLINE that cannot be placed (unknown FROM, a FROM on
 * the other axis, a loop of FROMs, or the spot of another line) is an error and left out.
 */
export function addGridLines(
  definitions: GridLineDefinition[],
  own: { x: number[]; y: number[] },
  diagnostics: Diagnostic[]
): { x: AxisLines; y: AxisLines } {
  const byName = new Map<string, GridLineDefinition>();
  for (const definition of definitions) {
    const first = byName.get(definition.name);
    if (first) {
      report(diagnostics, "DUPLICATE_GRID_LINE", `GRIDLINE ${definition.name} is already defined on line ${first.location.line}. Give each GRIDLINE its own NAME.`, definition.location);
      continue;
    }
    byName.set(definition.name, definition);
  }

  const placed = new Map<GridLineDefinition, number | undefined>();
  const placing = new Set<GridLineDefinition>();
  const place = (definition: GridLineDefinition): number | undefined => {
    if (placed.has(definition)) return placed.get(definition);
    if (placing.has(definition)) {
      const loop = [...placing].map((entry) => entry.name);
      const names = loop.slice(loop.indexOf(definition.name));
      report(diagnostics, "GRID_LINE_LOOP", `GRIDLINE ${names.join(", ")} ${names.length === 1 ? "is measured FROM itself" : "are each measured FROM another of them"}, so none can be placed. Measure one of them from line 0 or one of GRID's lines.`, definition.location);
      return undefined;
    }
    placing.add(definition);
    const { axis, from } = definition;
    const subject = `GRIDLINE ${definition.name}`;
    let base: number | undefined;
    if (from === undefined) {
      base = 0;
    } else if (typeof from !== "string") {
      const lines = axis === "X" ? own.x : own.y;
      if (from.unit !== undefined || !Number.isInteger(from.value) || from.value < 0 || from.value > lines.length - 1) {
        report(diagnostics, "INVALID_GRID_INDEX", `${subject} FROM must be a unitless integer from 0 to ${lines.length - 1}, one of GRID's ${axis} lines, or another GRIDLINE's NAME.`, definition.location);
      } else {
        base = lines[from.value]!;
      }
    } else {
      const other = byName.get(from);
      if (!other) {
        report(diagnostics, "UNKNOWN_GRID_LINE", `${subject} FROM=${from} names no grid line.${didYouMean(from, byName.keys())} FROM is one of GRID's ${axis} lines by its index, such as FROM=2, or another GRIDLINE's NAME.`, definition.location);
      } else if (other.axis !== axis) {
        report(diagnostics, "GRID_LINE_AXIS", `${subject} is an ${axis} line, but FROM=${from} is a ${other.axis} line (line ${other.location.line}). Measure it from an ${axis} line.`, definition.location);
      } else {
        base = place(other);
      }
    }
    placing.delete(definition);
    const offset = distance(definition.offset, `${subject} ${axis}`, diagnostics);
    const at = base === undefined || offset === undefined ? undefined : base + offset;
    placed.set(definition, at);
    return at;
  };

  const merge = (axis: Axis): AxisLines => {
    const entries: Array<{ at: number; name?: string; line?: number }> = (axis === "X" ? own.x : own.y).map((at) => ({ at }));
    for (const definition of byName.values()) {
      if (definition.axis !== axis) continue;
      const at = place(definition);
      if (at === undefined) continue;
      const taken = entries.find((entry) => Math.abs(entry.at - at) < SAME_SPOT);
      if (taken) {
        const index = (axis === "X" ? own.x : own.y).indexOf(taken.at);
        const what = taken.name === undefined ? `${axis} line ${index}` : `GRIDLINE ${taken.name} (line ${taken.line})`;
        report(
          diagnostics,
          "GRID_LINE_ON_LINE",
          `GRIDLINE ${definition.name} is at ${axis}=${metres(at)}, where ${what} already is. A grid line stands only once: write ${taken.name ?? index} in place of ${definition.name}, or move it.`,
          definition.location
        );
        continue;
      }
      entries.push({ at, name: definition.name, line: definition.location.line });
    }
    entries.sort((a, b) => a.at - b.at);
    return { lines: entries.map((entry) => entry.at), names: entries.map((entry) => entry.name) };
  };
  return { x: merge("X"), y: merge("Y") };
}

/** A signed distance, mm: + (or no sign) towards higher X or Y, - towards lower. */
function distance(scalar: Scalar, label: string, diagnostics: Diagnostic[]): number | undefined {
  if (scalar.unit === "sqm") {
    report(diagnostics, "INVALID_UNIT", `${label} must be a length, not an area.`, scalar.location);
    return undefined;
  }
  const value = scalar.value * (scalar.unit === "m" ? 1000 : scalar.unit === "cm" ? 10 : 1);
  return Number.isFinite(value) ? value : undefined;
}

type Grid = Pick<ResolvedGrid, "x" | "y" | "names">;

/** GRID's own lines of an axis, by GRID's index: the resolved grid's lines without the named ones. */
export function ownLines(grid: Grid, axis: Axis): number[] {
  const lines = axis === "X" ? grid.x : grid.y;
  const names = grid.names?.[axis === "X" ? "x" : "y"];
  return names ? lines.filter((_, index) => names[index] === undefined) : lines;
}

/** The resolved grid's index of a line as a plan refers to it, or why there is none. */
export function findLine(grid: Grid, axis: Axis, ref: GridLineRef): number | { problem: "range" | "unknown" | "axis"; count: number } {
  const key = axis === "X" ? "x" : "y";
  const names = grid.names?.[key];
  const count = ownLines(grid, axis).length - 1;
  if (typeof ref !== "string") {
    if (ref.unit !== undefined || !Number.isInteger(ref.value) || ref.value < 0 || ref.value > count) return { problem: "range", count };
    if (!names) return ref.value;
    let seen = -1;
    for (let index = 0; index < names.length; index += 1) {
      if (names[index] === undefined) seen += 1;
      if (seen === ref.value) return index;
    }
    return { problem: "range", count };
  }
  const index = names?.indexOf(ref) ?? -1;
  if (index >= 0) return index;
  return { problem: grid.names?.[axis === "X" ? "y" : "x"].includes(ref) ? "axis" : "unknown", count };
}

/** Every name a line of the axis goes by. */
export function lineNames(grid: Grid, axis: Axis): string[] {
  return (grid.names?.[axis === "X" ? "x" : "y"] ?? []).filter((name): name is string => name !== undefined);
}

/** How a plan writes the resolved grid's line `index`: GRID's index, or the NAME GRIDLINE gave it. */
export function lineLabel(grid: Grid, axis: Axis, index: number): string {
  const names = grid.names?.[axis === "X" ? "x" : "y"];
  if (!names) return String(index);
  return names[index] ?? String(names.slice(0, index).filter((name) => name === undefined).length);
}

/** A range of resolved indices as a plan writes it, such as [0,Core]. */
export function rangeLabel(grid: Grid, axis: Axis, range: readonly number[]): string {
  return `[${range.map((index) => lineLabel(grid, axis, index)).join(",")}]`;
}
