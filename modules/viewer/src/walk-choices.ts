import type { ResolvedPlan } from "@plandl/core/internal";

// What Walk offers to walk into (stage.ts): on a plot spec with two or more buildings, the buildings, and the storeys of
// the one chosen, or of the plan, when it has two or more. With nothing to choose, Walk walks in at once.

export interface WalkHouse {
  /** The BUILDING line's NAME, which PlanViewer3D.startWalk takes. */
  name: string;
  /** Its LABEL, or its NAME. */
  label: string;
}

export interface WalkStorey {
  /** The storey's index, lowest first, which PlanViewer3D.startWalk takes. */
  index: number;
  label: string;
}

/** The buildings plugged into a plot spec's sockets: not the carports and pools core builds, which have no hash. */
function buildings(plan: ResolvedPlan): NonNullable<ResolvedPlan["plans"]> {
  return (plan.plans ?? []).filter((placement) => placement.hash !== "");
}

/** The buildings of a plot spec with two or more, by LABEL or NAME, in the order its BUILDING lines place them; else none. */
export function walkHouses(plan: ResolvedPlan): WalkHouse[] {
  const houses = buildings(plan).map((placement) => ({ name: placement.name, label: placement.label ?? placement.name }));
  return houses.length > 1 ? houses : [];
}

/**
 * The house walked into when nothing else names one: on a plot spec with one building, that one; else undefined (a
 * building plan, or a plot spec whose building the reader picks).
 */
export function onlyHouse(plan: ResolvedPlan): string | undefined {
  const placed = buildings(plan);
  return placed.length === 1 ? placed[0]!.name : undefined;
}

/**
 * The storeys to walk on, lowest first, by their labels: of the building named on a plot spec (or its only one), or of
 * the plan itself. None when there are fewer than two, or on a plot spec whose building is not named. On a plot a
 * building's storeys count from its ground storey, as the plot's model has them, and its basements are left out.
 */
export function walkStoreys(plan: ResolvedPlan, house?: string): WalkStorey[] {
  const placed = plan.plans ?? [];
  const child = placed.length > 0 ? placed.find((placement) => placement.name === (house ?? onlyHouse(plan)))?.plan : undefined;
  const storeys = child?.storeys ?? (placed.length > 0 ? [] : plan.storeys ?? []);
  const shift = child ? groundIndex(child) : 0;
  const choices = storeys.map((storey, index) => ({ index: index - shift, label: storey.label ?? storey.name })).filter((choice) => choice.index >= 0);
  return choices.length > 1 ? choices : [];
}

/** The index of a plan's ground storey, the first after its basements; 0 on a site, whose houses stand on its ground. */
export function groundIndex(plan: ResolvedPlan): number {
  if ((plan.plans ?? []).length > 0) return 0;
  return Math.max(0, (plan.storeys ?? []).findIndex((storey) => !storey.basement));
}

/** Whether Walk asks first: there are houses, or storeys, to choose from. */
export function walkAsks(plan: ResolvedPlan): boolean {
  return walkHouses(plan).length > 0 || walkStoreys(plan).length > 0;
}
