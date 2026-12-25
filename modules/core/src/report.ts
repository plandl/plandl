// Plain-text reports of a plan, as plandl check prints them and plandl.com's MCP server returns them: diagnostics, one
// per line in source order, and the table of rooms (and of the plans a site places) with their sizes and areas.
import { coverageOf, overlapArea, summarizePlan } from "./analyze.js";
import type { Diagnostic, ResolvedPlan } from "./types.js";
import { formatArea, formatLength, formatSize } from "./units.js";
import type { Units } from "./units.js";

export interface RoomTableOptions {
  /**
   * What a site's table of placed plans shows for each: "file", where the plan was found (a path, the cache or
   * plandl.com), as plandl check prints it; or "hash", its id. "file" unless given.
   */
  placed?: "file" | "hash";
}

export function formatDiagnostic(file: string, diagnostic: Diagnostic): string {
  const location = diagnostic.location ? `:${diagnostic.location.line}:${diagnostic.location.column}` : "";
  // In a plan's JSON, the object it is about too: at /building:House/room:Living.
  const at = diagnostic.location?.pointer ? ` at ${diagnostic.location.pointer}:` : "";
  return `${file}${location}: ${diagnostic.severity} ${diagnostic.code}${at} ${diagnostic.message}`;
}

/** Diagnostics in source order, so they can be fixed top to bottom; ones without a line come first. */
export function diagnosticsByLine(diagnostics: Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort((a, b) => (a.location?.line ?? 0) - (b.location?.line ?? 0) || (a.location?.column ?? 0) - (b.location?.column ?? 0));
}

const SEVERITY_RANK = { error: 0, warning: 1, advice: 2 } as const;

/**
 * Diagnostics as plandl check prints and numbers them: the errors, then the warnings, then the advice, each in source
 * order. An unknown severity comes last.
 */
export function diagnosticsInOrder(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  const rank = (diagnostic: Diagnostic): number => SEVERITY_RANK[diagnostic.severity] ?? 3;
  return diagnosticsByLine([...diagnostics]).sort((a, b) => rank(a) - rank(b));
}

/** A valid plan's warnings and advice, in the order check prints them and --issues numbers them. */
export function issuesOf(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnosticsInOrder(diagnostics.filter((diagnostic) => diagnostic.severity === "warning" || diagnostic.severity === "advice"));
}

function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
}

/** The table of a valid plan's rooms (with a net area line), and for a site the table of the plans it places. */
/** Which families of checks ran, ran in part or were skipped, and why: one line when all ran, else "Coverage:" and a line each. */
export function coverageReport(plan: ResolvedPlan): string {
  const entries = coverageOf(plan);
  if (entries.every((entry) => entry.status === "ran")) return `Coverage: every check ran (${entries.map((entry) => entry.family).join(", ")}).`;
  const width = Math.max(...entries.map((entry) => entry.family.length));
  return ["Coverage:", ...entries.map((entry) => `  ${entry.family.padEnd(width)}  ${entry.status === "ran" ? "ran" : `${entry.status.padEnd(7)}  ${entry.reason}`}`)].join("\n");
}

export function roomTable(plan: ResolvedPlan, units: Units, options: RoomTableOptions = {}): string {
  const summary = summarizePlan(plan);
  if (summary.plot) return socketTable(summary, units, options);
  const storeys = summary.storeys !== undefined;
  const rows = summary.rooms.map((room) => [
    ...(storeys ? [room.storey ?? "-"] : []),
    room.label !== undefined && room.label !== room.name ? `${room.label} (${room.name})` : room.name,
    room.type?.toLowerCase() ?? "-",
    room.innerDimensions ? `${room.half ? "triangle " : ""}${formatSize(room.innerDimensions[0], room.innerDimensions[1], units)}` : "compound",
    formatArea(room.area, units),
    [...(room.partOf !== undefined ? [`part of ${room.partOf}`] : []), ...(room.over ? [`over ${room.over.join(" and ")}`] : []), ...room.access.map((name) => name === "OUTSIDE" ? "outside" : name)].join(", ") || "none",
    String(room.windows)
  ]);
  const header = [...(storeys ? ["STOREY"] : []), "ROOM", "TYPE", "INNER SIZE", "AREA", "ACCESS", "WINDOWS"];
  const widths = header.map((title, column) => Math.max(title.length, ...rows.map((row) => row[column]!.length)));
  const format = (row: string[]): string => row.map((cell, column) => cell.padEnd(widths[column]!)).join("  ").trimEnd();
  const lines = [format(header), ...rows.map(format)];
  const share = summary.circulationArea > 0 ? `, circulation ${Math.round(summary.circulationShare * 100)}%` : "";
  const perStorey = summary.storeys
    ? ` (${summary.storeys.map((storey) => `${storey.name} ${formatArea(storey.area, units)}`).join(", ")})`
    : "";
  lines.push(`Net area ${formatArea(summary.netArea, units)}${perStorey}${share}.`);
  if (!summary.plans) return lines.join("\n");
  // A site: its placed plans, after its own spaces (or instead of them, when it has none).
  const placed = summary.plans.map((entry) => [
    entry.label !== undefined && entry.label !== entry.name ? `${entry.label} (${entry.name})` : entry.name,
    options.placed === "hash" ? entry.hash : entry.source,
    `X=${entry.lines?.x ?? entry.x} Y=${entry.lines?.y ?? entry.y}`,
    [entry.mirror ? "mirrored" : "", entry.rotate ? `${entry.rotate}°` : ""].filter(Boolean).join(", ") || "-",
    formatSize(entry.outerDimensions[0], entry.outerDimensions[1], units),
    formatArea(entry.area, units),
    String(entry.storeys)
  ]);
  const placedHeader = ["PLAN", options.placed === "hash" ? "HASH" : "FILE", "AT", "TURN", "OUTER SIZE", "AREA", "STOREYS"];
  const placedWidths = placedHeader.map((title, column) => Math.max(title.length, ...placed.map((row) => row[column]!.length)));
  const formatPlaced = (row: string[]): string => row.map((cell, column) => cell.padEnd(placedWidths[column]!)).join("  ").trimEnd();
  const placedArea = summary.plans.reduce((sum, entry) => sum + entry.area, 0);
  const site = summary.rooms.length > 0 ? [...lines, ""] : [];
  return [
    ...site,
    formatPlaced(placedHeader),
    ...placed.map(formatPlaced),
    `${count(summary.plans.length, "placed plan")}, net area ${formatArea(placedArea, units)}.`
  ].join("\n");
}


/** A diagnostic as plandl check --json gives it: with its number on a drawing marked with them, and its problem. */
export type NumberedWarning = Diagnostic & { number: number; problem: number };

/**
 * Diagnostics in the order check prints them (warnings before advice, each in source order), each with the number it
 * has on a drawing marked with them (plandl png --issues) and
 * the problem it is part of, numbered from 1 in the same order. Those about the same line, or whose places overlap
 * on the same storey, are one problem: one thing to fix, however many rules it breaks. A valid plan's drawing marks
 * its warnings; an invalid plan's, its errors.
 */
export function numberWarnings(diagnostics: readonly Diagnostic[]): NumberedWarning[] {
  const warnings = diagnosticsInOrder(diagnostics);
  const parent = warnings.map((_, at) => at);
  const find = (at: number): number => (parent[at] === at ? at : (parent[at] = find(parent[at]!)));
  const shapes = warnings.map(({ place }) => [...(place?.areas ?? []), ...(place?.outlines ?? [])].filter((ring) => ring.length >= 3));
  for (let a = 0; a < warnings.length; a += 1) {
    for (let b = a + 1; b < warnings.length; b += 1) {
      const [first, second] = [warnings[a]!, warnings[b]!];
      // A warning and a piece of advice are never one problem: one fails --strict, the other does not.
      if (first.severity !== second.severity) continue;
      const sameLine = first.location !== undefined && first.location.line === second.location?.line;
      const sameStorey = first.place !== undefined && second.place !== undefined && first.place.storey === second.place.storey;
      const overlap = sameStorey && shapes[a]!.some((ring) => shapes[b]!.some((other) => overlapArea(ring, other) > 1 || overlapArea(other, ring) > 1));
      if (sameLine || overlap) parent[find(b)] = find(a);
    }
  }
  const problems = new Map<number, number>();
  return warnings.map((warning, at) => {
    const root = find(at);
    if (!problems.has(root)) problems.set(root, problems.size + 1);
    return { ...warning, number: at + 1, problem: problems.get(root)! };
  });
}

/**
 * "6 warnings in 5 places, 1 piece of advice": the warnings, and the advice counted apart; "" for neither. A
 * place is counted among the warnings only.
 */
export function countIssues(diagnostics: readonly Diagnostic[]): string {
  const warnings = diagnostics.filter((diagnostic) => diagnostic.severity === "warning").length;
  const advice = diagnostics.filter((diagnostic) => diagnostic.severity === "advice").length;
  return [warnings > 0 ? countWarnings(diagnostics) : "", advice > 0 ? countAdvice(advice) : ""].filter(Boolean).join(", ");
}

/** "1 piece of advice", "2 pieces of advice". */
export function countAdvice(amount: number): string {
  return `${amount} ${amount === 1 ? "piece" : "pieces"} of advice`;
}

/** "6 warnings in 5 places", or "6 warnings" when each is a place of its own. */
export function countWarnings(diagnostics: readonly Diagnostic[]): string {
  const numbered = numberWarnings(diagnostics.filter((diagnostic) => diagnostic.severity === "warning"));
  const places = new Set(numbered.map(({ problem }) => problem)).size;
  return `${count(numbered.length, "warning")}${places < numbered.length ? ` in ${count(places, "place")}` : ""}`;
}

/** A plot spec's table: each socket, where it stands and what is plugged in, then the plot's and its garden's areas. */
function socketTable(summary: ReturnType<typeof summarizePlan>, units: Units, options: RoomTableOptions): string {
  const plot = summary.plot!;
  const at = (value: number): string => formatLength(value, units).replace(/\s+/g, "");
  const rows = plot.sockets.map((socket) => [
    socket.label !== undefined && socket.label !== socket.name ? `${socket.label} (${socket.name})` : socket.name,
    socket.type.toLowerCase(),
    socket.source === undefined ? (socket.type === "BUILDING" ? "empty" : "-") : options.placed === "hash" ? socket.hash! : socket.source,
    `(${at(socket.x)},${at(socket.y)})`,
    formatSize(socket.size[0], socket.size[1], units),
    `${socket.entrance.toLowerCase()}${socket.door ? " (door)" : ""}`,
    socket.area !== undefined ? formatArea(socket.area, units) : "-",
    socket.storeys !== undefined ? String(socket.storeys) : "-"
  ]);
  const header = ["NAME", "TYPE", options.placed === "hash" ? "HASH" : "FILE", "AT", "SIZE", "ENTRANCE", "AREA", "STOREYS"];
  const widths = header.map((title, column) => Math.max(title.length, ...rows.map((row) => row[column]!.length)));
  const format = (row: string[]): string => row.map((cell, column) => cell.padEnd(widths[column]!)).join("  ").trimEnd();
  const built = plot.sockets.reduce((sum, socket) => sum + (socket.area ?? 0), 0);
  const name = plot.label !== undefined && plot.label !== plot.name ? `${plot.label} (${plot.name})` : plot.name;
  return [
    ...(rows.length > 0 ? [format(header), ...rows.map(format)] : []),
    `Plot ${name}: ${formatArea(plot.area, units)}, garden ${formatArea(plot.gardenArea, units)}${built > 0 ? `, buildings' net area ${formatArea(built, units)}` : ""}.`
  ].join("\n");
}
