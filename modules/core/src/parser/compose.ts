import { resolvePlan } from "../resolve.js";
import type { PlacedPlanResult, ResolveOptions } from "../compose.js";
import type { PlacementDefinition, ResolvedPlan } from "../types.js";
import { orientPlacedSource } from "./orient.js";
import { parsePlan } from "./parser.js";

/** A plan found by its hash: its text, and where it was found (a path, the cache, or plandl.com), for messages. */
export interface FoundPlan {
  source: string;
  origin: string;
}

/**
 * Finds the plan with a hash: its text, or where it looked when no plan has that hash. The CLI looks in the placing
 * plan's folder, its cache and plandl.com, and checks every text against its hash before returning it.
 */
export type PlanFinder = (hash: string) => FoundPlan | { missing: string };

/**
 * ResolveOptions for resolvePlan that place plans found by `find`: each one is resolved as written (for its own
 * diagnostics, on its own lines), then mirrored and turned as its PLAN line says, by rewriting its source as plandl
 * orient does. A plan placed several times is read once.
 */
export function placementOptions(find: PlanFinder): ResolveOptions {
  const written = new Map<string, { found: FoundPlan; plan: ResolvedPlan; nested?: { line: number; column: number } } | { missing: string }>();
  return {
    placed(definition: PlacementDefinition): PlacedPlanResult {
      let entry = written.get(definition.hash);
      if (!entry) {
        const result = find(definition.hash);
        if ("missing" in result) entry = result;
        else {
          const parsed = parsePlan(result.source);
          const nested = parsed.document.definitions.find((candidate) => candidate.kind === "plan")?.location;
          entry = { found: result, plan: resolvePlan(parsed.document, parsed.diagnostics), ...(nested ? { nested } : {}) };
        }
        written.set(definition.hash, entry);
      }
      if ("missing" in entry) return { found: false, searched: entry.missing };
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

/**
 * Parse and resolve a plan, placing the plans its PLAN lines name with `find`. With `selection`, a plan with options
 * is resolved as those options pick it (see ResolveOptions.selection).
 */
export function resolveSource(source: string, find?: PlanFinder, selection?: readonly string[]): { plan: ResolvedPlan; document: ReturnType<typeof parsePlan>["document"] } {
  const parsed = parsePlan(source);
  const options = { ...(find ? placementOptions(find) : {}), ...(selection ? { selection } : {}) };
  return { plan: resolvePlan(parsed.document, parsed.diagnostics, options), document: parsed.document };
}
