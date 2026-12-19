import { summarizePlan } from "./analyze.js";
import { wallPoints } from "./resolve.js";
import { allSpaces } from "./storeys.js";
import { didYouMean } from "./names.js";
import { findLine, lineLabel, lineNames } from "./gridlines.js";
import type { Diagnostic, GridLineRef, PlacementDefinition, PlanDocument, ResolvedPlacement, ResolvedPlan, ResolvedRoom, SourceLocation } from "./types.js";

// Composition: a plan that places other plans. A PLAN line names another plan by its hash (its plandl.com id), and the
// caller (the CLI) finds that plan and resolves it, mirrored and turned, through ResolveOptions.placed: core never reads
// files or the network, so it stays synchronous and deterministic. Here each placed plan is put on the grid and checked
// against the grid, the plan's own spaces and the other placed plans.

const EPSILON = 1e-6;

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** What the caller found for a PLAN line's hash. */
export type PlacedPlanResult =
  | {
      found: true;
      /** Where it was found: a path relative to the placing plan's folder, the cache, or plandl.com. */
      source: string;
      /** The placed plan's own diagnostics, as written (not turned), so their lines are the lines of its file. */
      diagnostics: Diagnostic[];
      /** Its first PLAN line, when it places plans itself (one level only). */
      nested?: SourceLocation;
      /** The placed plan mirrored and turned as the PLAN line says. Present when it has no errors and is not nested. */
      plan?: ResolvedPlan;
    }
  | {
      found: false;
      /** Where the caller looked, as a phrase: "in the 4 .plandl files under examples/, in the plan cache, or on plandl.com". */
      searched: string;
    };

export interface ResolveOptions {
  /** Finds and resolves the plan a PLAN line places. Without it, every PLAN line is PLAN_NOT_FOUND. */
  placed?: (definition: PlacementDefinition) => PlacedPlanResult;
  /**
   * In a plan with options, the options to pick (radio groups not named keep their default, checkboxes not named are
   * off): the plan is resolved and checked as they pick it alone. Without it, the plan is resolved as its defaults pick
   * it and checked in every selection that tries each option.
   */
  selection?: readonly string[];
}

const outerBoundsOf = new WeakMap<object, Bounds>();

/** Record a grid's outer rectangle, terraces and plot included: the ground a placed plan takes up. resolveLayout calls this. */
export function recordOuterBounds(grid: object, bounds: Bounds): void {
  outerBoundsOf.set(grid, bounds);
}

function m(value: number): string {
  return `${Number((value / 1000).toFixed(2))}m`;
}

function error(diagnostics: Diagnostic[], code: string, message: string, location: SourceLocation): void {
  diagnostics.push({ code, message, severity: "error", location });
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function overlap(a: Bounds, b: Bounds): { width: number; height: number; box: Bounds } | undefined {
  const box = { minX: Math.max(a.minX, b.minX), maxX: Math.min(a.maxX, b.maxX), minY: Math.max(a.minY, b.minY), maxY: Math.min(a.maxY, b.maxY) };
  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;
  return width > EPSILON && height > EPSILON ? { width, height, box } : undefined;
}

function spaceKind(space: ResolvedRoom): string {
  return space.type === "TERRACE" ? "TERRACE" : space.type;
}

/** The first diagnostic of a placed plan, with its line, for a message about the PLAN line. */
function firstOf(diagnostics: Diagnostic[]): string {
  const first = [...diagnostics].sort((a, b) => (a.location?.line ?? 0) - (b.location?.line ?? 0))[0]!;
  return `${first.location ? `line ${first.location.line}: ` : ""}${first.code} ${first.message}`;
}

/**
 * Resolves the PLAN lines of a single-storey plan into plan.plans, with their errors and warnings. Placed plans may not
 * overlap each other or the plan's own spaces (with their walls), and must lie inside the grid's outer lines, which
 * are the edge of the site.
 */
export function placePlans(plan: ResolvedPlan, document: PlanDocument, diagnostics: Diagnostic[], options: ResolveOptions): void {
  const definitions = document.definitions.filter((definition): definition is PlacementDefinition => definition.kind === "plan");
  if (definitions.length === 0 || !plan.grid) return;
  const grid = plan.grid;
  const lastX = grid.x[grid.x.length - 1]!;
  const lastY = grid.y[grid.y.length - 1]!;
  const spaces = allSpaces(plan);
  const names = new Set(spaces.map((space) => space.name));
  plan.plans = [];
  // A space's extent includes its own walls, which reach past its grid lines.
  const extents = spaces.map((space) => {
    const box: Bounds = { ...space.bounds };
    for (const wall of plan.walls) {
      if (wall.type === "TERRACE" || !wall.rooms.includes(space.name)) continue;
      for (const point of wallPoints(wall)) {
        box.minX = Math.min(box.minX, point.x);
        box.maxX = Math.max(box.maxX, point.x);
        box.minY = Math.min(box.minY, point.y);
        box.maxY = Math.max(box.maxY, point.y);
      }
    }
    return { space, box };
  });

  for (const definition of definitions) {
    const subject = `PLAN ${definition.name}`;
    if (names.has(definition.name)) {
      const what = spaces.some((space) => space.name === definition.name) ? "a space" : "another PLAN";
      error(diagnostics, "DUPLICATE_PLAN", `${subject}: ${definition.name} is already the name of ${what}. Names are unique across spaces and placed plans; rename one of them.`, definition.location);
      continue;
    }
    names.add(definition.name);
    const index = (ref: GridLineRef, axis: "X" | "Y"): number | undefined => {
      const found = findLine(grid, axis, ref);
      if (typeof found === "number") return found;
      const named = typeof ref === "string" ? ` ${ref} names no ${axis} grid line.${didYouMean(ref, lineNames(grid, axis))} It` : "";
      error(diagnostics, typeof ref === "string" ? "UNKNOWN_GRID_LINE" : "INVALID_GRID_INDEX", `${subject} ${axis}${named} must be a unitless grid line index from 0 to ${found.count}${grid.names ? ", or a GRIDLINE's NAME" : ""}: the line its outer ${axis === "X" ? "left" : "bottom"} side lies on.`, definition.location);
      return undefined;
    };
    const ix = index(definition.x, "X");
    const iy = index(definition.y, "Y");
    if (ix === undefined || iy === undefined) continue;

    if (!options.placed) {
      error(diagnostics, "PLAN_NOT_FOUND", `${subject}: the plan with HASH=${definition.hash} cannot be looked up here, since this tool reads one plan on its own. Check the plan with the plandl CLI (plandl check), which finds placed plans by their hash.`, definition.location);
      continue;
    }
    const found = options.placed(definition);
    if (!found.found) {
      error(diagnostics, "PLAN_NOT_FOUND", `${subject}: no plan has HASH=${definition.hash}. Looked ${found.searched}. A plan's hash changes with every edit to it: run plandl hash on the placed plan's file and write what it prints in HASH.`, definition.location);
      continue;
    }
    const where = `${definition.name} (${found.source})`;
    if (found.nested) {
      error(diagnostics, "PLAN_NESTED", `${subject}: ${where} places plans itself, on its line ${found.nested.line}. A placed plan may not place plans: place those plans here instead, each with its own PLAN line.`, definition.location);
      continue;
    }
    const childErrors = found.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
    if (childErrors.length > 0 || !found.plan) {
      error(
        diagnostics,
        "PLAN_INVALID",
        childErrors.length > 0
          ? `${subject}: ${where} has ${plural(childErrors.length, "error")}, so it cannot be placed. The first is ${firstOf(childErrors)} Run plandl check on it and fix them; the fixed plan has a new hash, so update HASH.`
          : `${subject}: ${where} could not be mirrored or turned as written. Check it with plandl orient on its file; place it unturned meanwhile.`,
        definition.location
      );
      continue;
    }
    const childWarnings = found.diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
    if (childWarnings.length > 0) {
      diagnostics.push({
        code: "PLAN_WARNINGS",
        message: `${subject}: ${where} has ${plural(childWarnings.length, "warning")}. The first is ${firstOf(childWarnings)} Run plandl check on it to see them all; the fixed plan has a new hash, so update HASH.`,
        severity: "warning",
        location: definition.location
      });
    }

    const child = found.plan;
    const outer = child.grid ? outerBoundsOf.get(child.grid) : undefined;
    if (!child.grid || !outer) continue;
    const width = outer.maxX - outer.minX;
    const height = outer.maxY - outer.minY;
    const offset = { x: grid.x[ix]! - outer.minX, y: grid.y[iy]! - outer.minY };
    const bounds: Bounds = { minX: grid.x[ix]!, maxX: grid.x[ix]! + width, minY: grid.y[iy]!, maxY: grid.y[iy]! + height };
    const turned = `${[definition.mirror ? "MIRROR=TRUE" : "", definition.rotate ? `ROTATE=${definition.rotate}` : ""].filter(Boolean).join(" ") || "unturned"}`;
    const size = `${m(width)} × ${m(height)}`;

    // The grid's outer lines are the edge of the site.
    const overX = bounds.maxX - lastX;
    const overY = bounds.maxY - lastY;
    if (overX > EPSILON || overY > EPSILON) {
      const fits = (lines: number[], extent: number, last: number): number => {
        let best = -1;
        lines.forEach((line, candidate) => {
          if (line + extent <= last + EPSILON) best = candidate;
        });
        return best;
      };
      const fixes: string[] = [];
      if (overX > EPSILON) {
        const lower = fits(grid.x, width, lastX);
        fixes.push(`it reaches ${m(bounds.maxX)} on X, ${m(overX)} past the last X line at ${m(lastX)}: ${lower >= 0 ? `move it to X=${lineLabel(grid, "X", lower)} or lower, or ` : ""}put the last LINES_X line at ${m(bounds.maxX)} or more`);
      }
      if (overY > EPSILON) {
        const lower = fits(grid.y, height, lastY);
        fixes.push(`it reaches ${m(bounds.maxY)} on Y, ${m(overY)} past the last Y line at ${m(lastY)}: ${lower >= 0 ? `move it to Y=${lineLabel(grid, "Y", lower)} or lower, or ` : ""}put the last LINES_Y line at ${m(bounds.maxY)} or more`);
      }
      error(diagnostics, "PLAN_OUTSIDE_GRID", `${subject}: ${where} is ${size} outside (${turned}). From X=${lineLabel(grid, "X", ix)} (${m(grid.x[ix]!)}), Y=${lineLabel(grid, "Y", iy)} (${m(grid.y[iy]!)}) ${fixes.join("; and ")}.`, definition.location);
      continue;
    }

    let clash = false;
    for (const { space, box } of extents) {
      const shared = overlap(bounds, box);
      if (!shared) continue;
      error(
        diagnostics,
        "PLAN_OVERLAP",
        `${subject}: ${where} (${size}, from ${m(bounds.minX)}, ${m(bounds.minY)} to ${m(bounds.maxX)}, ${m(bounds.maxY)}) overlaps ${spaceKind(space)} ${space.name}${space.type === "TERRACE" ? "" : " with its walls"} by ${m(shared.width)} × ${m(shared.height)}, from ${m(shared.box.minX)}, ${m(shared.box.minY)} to ${m(shared.box.maxX)}, ${m(shared.box.maxY)}. Move one of them, or make ${space.name} smaller.`,
        definition.location
      );
      clash = true;
      break;
    }
    if (clash) continue;
    for (const other of plan.plans) {
      const shared = overlap(bounds, other.bounds);
      if (!shared) continue;
      error(
        diagnostics,
        "PLAN_OVERLAP",
        `${subject}: ${where} (${size}, from ${m(bounds.minX)}, ${m(bounds.minY)} to ${m(bounds.maxX)}, ${m(bounds.maxY)}) overlaps PLAN ${other.name} (line ${other.location.line}) by ${m(shared.width)} × ${m(shared.height)}. Move one of them ${m(shared.width)} apart on X or ${m(shared.height)} on Y.`,
        definition.location
      );
      clash = true;
      break;
    }
    if (clash) continue;

    plan.plans.push({
      name: definition.name,
      ...(definition.label !== undefined ? { label: definition.label } : {}),
      hash: definition.hash,
      source: found.source,
      x: ix,
      y: iy,
      rotate: definition.rotate,
      mirror: definition.mirror === true,
      offset,
      bounds,
      outerDimensions: child.grid.outerDimensions,
      area: child.totalArea ?? summarizePlan(child).netArea,
      plan: child,
      location: definition.location
    });
  }
}

/** For a plan with storeys: PLAN lines are reported, since a site is one level. */
export function rejectPlacementsWithStoreys(document: PlanDocument, diagnostics: Diagnostic[]): void {
  for (const definition of document.definitions) {
    if (definition.kind !== "plan") continue;
    error(diagnostics, "PLAN_WITH_STOREYS", `PLAN ${definition.name}: a plan that places other plans is a site, on one level, so it has no STOREY lines. Remove the STOREY lines, or make the building with storeys a plan of its own and place it with PLAN. A placed plan may have storeys.`, definition.location);
  }
}
