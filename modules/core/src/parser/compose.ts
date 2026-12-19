import { resolvePlan } from "../resolve.js";
import type { PlacedPlanResult, ResolveOptions } from "../compose.js";
import type { ResolvedPlan, SocketDefinition } from "../types.js";
import { orientPlacedSource } from "./orient.js";
import { parsePlan } from "./parser.js";

/** A plan found for a socket: its text, and where it was found (a path, the cache, or plandl.com), for messages. */
export interface FoundPlan {
  source: string;
  origin: string;
}

/**
 * Finds the plan a socket takes: by its hash, or by the socket's name when the caller was given a plan for it (plandl
 * check --building House=house.plandl). Its text, where it looked when no plan has that hash, or undefined when the
 * socket has no HASH and no plan was given for it. The CLI looks in the plot's folder, its cache and plandl.com, and
 * checks every text against its hash before returning it.
 */
export type PlanFinder = (hash: string | undefined, socket: string) => FoundPlan | { missing: string } | undefined;

/**
 * ResolveOptions for resolvePlan that plug in the plans found by `find`: each one is resolved as written (for its own
 * diagnostics, on its own lines), then mirrored and turned as its BUILDING line says, by rewriting its source as plandl
 * orient does. A plan plugged in several times is read once.
 */
export function placementOptions(find: PlanFinder): ResolveOptions {
  const written = new Map<string, { found: FoundPlan; plan: ResolvedPlan; nested?: { line: number; column: number } } | { missing: string } | undefined>();
  return {
    placed(definition: SocketDefinition): PlacedPlanResult {
      const result = find(definition.hash, definition.name);
      if (result === undefined) return { found: false, empty: true };
      if ("missing" in result) return { found: false, searched: result.missing };
      let entry = written.get(result.source);
      if (!entry) {
        const parsed = parsePlan(result.source);
        const nested = parsed.document.plot ? parsed.document.definitions[0]?.location : undefined;
        entry = { found: result, plan: nested ? { ...emptyPlan(), diagnostics: parsed.diagnostics } : resolvePlan(parsed.document, parsed.diagnostics), ...(nested ? { nested } : {}) };
        written.set(result.source, entry);
      }
      if (!entry || "missing" in entry) return { found: false, empty: true };
      const base = { found: true as const, source: entry.found.origin, diagnostics: entry.plan.diagnostics };
      if (entry.nested) return { ...base, nested: entry.nested };
      if (entry.plan.diagnostics.some((diagnostic) => diagnostic.severity === "error")) return base;
      if (definition.rotate === 0 && !definition.mirror) return { ...base, plan: entry.plan };
      const turned = orientPlacedSource(entry.found.source, definition.rotate / 90, definition.mirror === true);
      if (turned === undefined) return base;
      const parsed = parsePlan(turned);
      const plan = resolvePlan(parsed.document, parsed.diagnostics);
      return plan.diagnostics.some((diagnostic) => diagnostic.severity === "error") ? base : { ...base, plan };
    }
  };
}

function emptyPlan(): ResolvedPlan {
  return { version: "", defaults: { innerThickness: 0, bearingThickness: 0, outerThickness: 0 }, rooms: [], terraces: [], stairs: [], voids: [], walls: [], furniture: [], openings: [], connections: [], diagnostics: [] };
}

/**
 * Parse and resolve a plan; a plot spec's sockets take the plans `find` finds. With `selection`, a plan with options
 * is resolved as those options pick it (see ResolveOptions.selection).
 */
export function resolveSource(source: string, find?: PlanFinder, selection?: readonly string[]): { plan: ResolvedPlan; document: ReturnType<typeof parsePlan>["document"] } {
  const parsed = parsePlan(source);
  const options = { ...(find ? placementOptions(find) : {}), ...(selection ? { selection } : {}) };
  return { plan: resolvePlan(parsed.document, parsed.diagnostics, options), document: parsed.document };
}
