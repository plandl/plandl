import type { ResolvedPlan } from "@plandl/core/internal";

// What Walk offers to walk into (stage.ts): on a site with two or more houses, the houses, and the storeys of the house
// chosen, or of the plan, when it has two or more. With nothing to choose, Walk walks in at once.

export interface WalkHouse {
  /** The PLAN line's NAME, which PlanViewer3D.startWalk takes. */
  name: string;
  /** Its LABEL, or its NAME. */
  label: string;
}

export interface WalkStorey {
  /** The storey's index, lowest first, which PlanViewer3D.startWalk takes. */
  index: number;
  label: string;
}

/** The houses of a site with two or more, by LABEL or NAME, in the order its PLAN lines place them; else none. */
export function walkHouses(plan: ResolvedPlan): WalkHouse[] {
  const houses = (plan.plans ?? []).map((placement) => ({ name: placement.name, label: placement.label ?? placement.name }));
  return houses.length > 1 ? houses : [];
}

/**
 * The house walked into when nothing else names one: on a site that places one house, that house; else undefined (a
 * plan that is not a site, or a site whose house the reader picks).
 */
export function onlyHouse(plan: ResolvedPlan): string | undefined {
  const placed = plan.plans ?? [];
  return placed.length === 1 ? placed[0]!.name : undefined;
}

/**
 * The storeys to walk on, lowest first, by their labels: of the house named on a site (or its only house), or of the
 * plan itself. None when there are fewer than two, or on a site whose house is not named.
 */
export function walkStoreys(plan: ResolvedPlan, house?: string): WalkStorey[] {
  const placed = plan.plans ?? [];
  const storeys = placed.length > 0 ? placed.find((placement) => placement.name === (house ?? onlyHouse(plan)))?.plan.storeys ?? [] : plan.storeys ?? [];
  return storeys.length > 1 ? storeys.map((storey, index) => ({ index, label: storey.label ?? storey.name })) : [];
}

/** Whether Walk asks first: there are houses, or storeys, to choose from. */
export function walkAsks(plan: ResolvedPlan): boolean {
  return walkHouses(plan).length > 0 || walkStoreys(plan).length > 0;
}
