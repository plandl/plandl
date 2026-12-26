import type { Diagnostic, SocketDefinition, ResolvedPlan, SourceLocation } from "./types.js";

// Composition: a plot spec plugs building plans into its sockets. A BUILDING line names a plan by its hash (its
// plandl.com id), and the caller (the CLI) finds that plan and resolves it, mirrored and turned, through
// ResolveOptions.placed: core never reads files or the network, so it stays synchronous and deterministic. plot.ts puts
// each plan in its socket and checks it against the plot and the other sockets.

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** What the caller found for a socket's plan. */
export type PlacedPlanResult =
  | {
      found: true;
      /** Where it was found: a path relative to the plot's folder, the cache, or plandl.com. */
      source: string;
      /** The placed plan's own diagnostics, as written (not turned), so their lines are the lines of its file. */
      diagnostics: Diagnostic[];
      /** Its PLOT line, when it is a plot spec itself, which no socket can take. */
      nested?: SourceLocation;
      /** The caller's own plan for this building, whatever the file names: plandl check --building House=house.plandl.json. */
      given?: true;
      /** The placed plan mirrored and turned as the BUILDING line says. Present when it has no errors and is not nested. */
      plan?: ResolvedPlan;
    }
  | {
      found: false;
      /** Where the caller looked, as a phrase: "in the 4 .plandl files under examples/, in the plan cache, or on plandl.com". */
      searched: string;
    }
  /** Nothing is plugged into the socket: it has no HASH, and the caller has no plan for it. */
  | { found: false; empty: true };

export interface ResolveOptions {
  /** Finds and resolves the plan plugged into a socket. Without it, a socket with HASH is PLAN_NOT_FOUND. */
  placed?: (definition: SocketDefinition) => PlacedPlanResult;
  /**
   * In a plan with options, the options to pick (radio groups not named keep their default, checkboxes not named are
   * off): the plan is resolved and checked as they pick it alone. Without it, the plan is resolved as its defaults pick
   * it and checked in every selection that tries each option.
   */
  selection?: readonly string[];
}

const outerBoundsOf = new WeakMap<object, Bounds>();

/** Record a grid's outer rectangle, terraces included: the ground a plugged-in plan takes up. resolveLayout calls this. */
export function recordOuterBounds(grid: object, bounds: Bounds): void {
  outerBoundsOf.set(grid, bounds);
}

/** The ground a resolved plan takes up, terraces included, in its own coordinates. */
export function outerBounds(grid: object): Bounds | undefined {
  return outerBoundsOf.get(grid);
}
