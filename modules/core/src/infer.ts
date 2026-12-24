import { accessOf } from "./analyze.js";
import { ROUND_PLANTS } from "./defaults.js";
import { formatString, maskQuoted, splitComment } from "./names.js";
import { planFor } from "./options.js";
import { parseLines } from "./parser/parser.js";
import { resolvePlan } from "./resolve.js";
import { flightLengths } from "./stairs.js";
import { allSpaces } from "./storeys.js";
import { OUTSIDE } from "./types.js";
import type { Definition, PlanDocument, ResolvedPlan } from "./types.js";

// `plandl infer` rewrites each definition line with the facts the compiler computed, after INFER.
// Existing INFER values on those lines are replaced; everything before INFER is kept as written.
// Lines that start with INFER (generated counterparts) and comments are left untouched.

function metres(value: number): string {
  return `${Number((value / 1000).toFixed(3))}m`;
}

function squareMetres(value: number): string {
  return `${Number((value / 1e6).toFixed(2))}sqm`;
}

function millimetres(value: number): string {
  return `${Math.round(value)}mm`;
}

function list(values: string[]): string {
  return `[${values.join(",")}]`;
}

/** Room names and wall references, quoted when they are not bare words. */
function names(values: string[]): string {
  return list(values.map(formatString));
}

function facts(definition: Definition, plan: ResolvedPlan): string[] {
  if (definition.kind === "grid" && plan.grid) {
    const grid = plan.grid;
    return [
      `OUTER_DIMENSIONS=${list(grid.outerDimensions.map(metres))}`,
      `OUTER_AREA=${squareMetres(grid.outerArea)}`,
      `PERIMETER=${metres(grid.perimeter)}`,
      ...(plan.totalArea !== undefined ? [`TOTAL_AREA=${squareMetres(plan.totalArea)}`] : [])
    ];
  }
  if (definition.kind === "storey") {
    const storey = plan.storeys?.find((candidate) => candidate.name === definition.name);
    return storey ? [`ELEVATION=${metres(storey.elevation)}`, `AREA=${squareMetres(storey.area)}`] : [];
  }
  if (definition.kind === "room" || definition.kind === "terrace" || definition.kind === "stair" || definition.kind === "void") {
    const room = allSpaces(plan).find((candidate) => candidate.name === definition.name && candidate.stair?.part !== "TOP");
    if (!room) return [];
    const result: string[] = [];
    if (room.innerDimensions) result.push(`INNER_DIMENSIONS=${list(room.innerDimensions.map(metres))}`);
    if (room.stair) {
      result.push(`RISERS=${room.stair.risers}`, `RISER=${millimetres(room.stair.riser)}`, `GOING=${millimetres(room.stair.going)}`);
      if (room.stair.short) result.push(`FLIGHTS=${list(flightLengths(room.stair).map(millimetres))}`);
      result.push(`ACCESS=${names(accessOf(plan, room.name))}`);
      return result;
    }
    result.push(`AREA=${squareMetres(room.area)}`);
    if (room.type !== "VOID") result.push(`ACCESS=${names(accessOf(plan, room.name))}`);
    return result;
  }
  if (definition.kind === "socket") {
    // A carport and a pool take nothing after INFER: their SIZE is what they are.
    if (definition.socketType !== "BUILDING") return [];
    const placement = plan.plans?.find((candidate) => candidate.name === definition.name);
    return placement ? [`OUTER_DIMENSIONS=${list(placement.outerDimensions.map(metres))}`, `AREA=${squareMetres(placement.area)}`] : [];
  }
  if (definition.kind === "column") {
    const column = plan.columns?.find((candidate) => candidate.location.line === definition.location.line);
    if (!column) return [];
    return [...(definition.width ? [] : [`WIDTH=${millimetres(column.width)}`]), ...(definition.depth || definition.shape ? [] : [`DEPTH=${millimetres(column.depth)}`])];
  }
  if (definition.kind === "partition") {
    const partition = plan.partitions?.find((candidate) => candidate.location.line === definition.location.line);
    if (!partition) return [];
    return [...(definition.width ? [] : [`WIDTH=${millimetres(partition.width)}`]), ...(definition.depth ? [] : [`DEPTH=${millimetres(partition.depth)}`])];
  }
  if (definition.kind === "furniture") {
    // A TREE or BUSH is round: it has no DEPTH to write.
    if (definition.depth || ROUND_PLANTS.includes(definition.furnitureType)) return [];
    const furniture = plan.furniture.find((candidate) => candidate.location.line === definition.location.line);
    return furniture ? [`DEPTH=${millimetres(furniture.depth)}`] : [];
  }
  if (definition.kind === "opening" && !definition.isInferred && definition.openingType !== "WINDOW") {
    const opening = plan.openings.find((candidate) => !candidate.inferred && candidate.location.line === definition.location.line);
    const connection = plan.connections.find((candidate) => candidate.location.line === definition.location.line);
    if (!opening) return [];
    const result: string[] = [];
    if (definition.between) {
      result.push(`WALL=${formatString(opening.wall)}`, `OFFSET=${millimetres(opening.offset)}`);
      // Only what the author left out: a parameter both written and inferred is an error (DUPLICATE_PARAMETER).
      if (opening.hinge && !definition.hinge) result.push(`HINGE=${opening.hinge}`);
      const way = opening.swing ?? opening.slide?.face;
      if (way && !definition.swing) result.push(`OPENING=${way}`);
      if (opening.slide && opening.slide.to !== "BOTH" && !definition.slide) result.push(`SLIDE=${opening.slide.to}`);
    }
    if (connection) {
      result.push(`CONNECTS=${names(connection.rooms)}`);
      if (connection.swingsInto) result.push(`SWINGS_INTO=${connection.swingsInto === OUTSIDE ? OUTSIDE : formatString(connection.swingsInto)}`);
    }
    return result;
  }
  return [];
}

/** Remove an existing INFER modifier (not a leading INFER, not a key named INFER) and everything after it. */
function stripInferred(content: string): string {
  const pattern = /\sINFER(?=\s|$)(?!\s*=)/g;
  const leading = content.trimStart().startsWith("INFER");
  // Search outside quoted strings, so a LABEL that mentions INFER is kept.
  const masked = maskQuoted(content);
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(masked)) !== null) {
    if (leading && content.slice(0, match.index).trim() === "") continue;
    return content.slice(0, match.index);
  }
  return content;
}

export function inferSource(source: string, document: PlanDocument, plan: ResolvedPlan): string {
  const lines = source.split(/\r?\n/);
  for (const definition of document.definitions) {
    if (definition.kind === "opening" && definition.isInferred) continue;
    // A line of an option takes its facts from a selection that picks it.
    const computed = facts(definition, planFor(plan, definition));
    if (computed.length === 0) continue;
    const lineIndex = definition.location.line - 1;
    const [content, comment] = splitComment(lines[lineIndex] ?? "");
    const base = stripInferred(content).trimEnd();
    lines[lineIndex] = `${base} INFER ${computed.join(" ")}${comment ? ` ${comment.trim()}` : ""}`;
  }
  // A plot spec's PLAN sections are building plans: each is inferred as one, on the file's own lines.
  for (const section of document.plans ?? []) {
    const parsed = parseLines(section.padded);
    if (parsed.document.plot) continue;
    const inferred = inferSource(section.padded, parsed.document, resolvePlan(parsed.document, parsed.diagnostics)).split("\n");
    for (let index = section.location.line; index < section.endLine; index += 1) lines[index] = inferred[index] ?? lines[index]!;
  }
  return lines.join("\n");
}
