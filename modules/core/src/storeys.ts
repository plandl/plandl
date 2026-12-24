import type { ResolvedPlan, ResolvedRoom, ResolvedStorey } from "./types.js";

/** Every space on the plan: rooms, terraces, stairs (both parts) and voids. */
export function allSpaces(plan: ResolvedPlan): ResolvedRoom[] {
  return [...plan.rooms, ...plan.terraces, ...plan.stairs, ...plan.voids];
}

/** The storey names, lowest first. Empty when the plan declares no STOREY. */
export function storeyNames(plan: ResolvedPlan): string[] {
  return plan.storeys?.map((storey) => storey.name) ?? [];
}

/**
 * The ground storey: the first that is not a basement, whose floor is at elevation 0 and where the plot, the entrances
 * and the outdoor terraces are. Undefined for a plan without STOREY.
 */
export function groundStorey(plan: { storeys?: ResolvedStorey[] }): ResolvedStorey | undefined {
  return plan.storeys?.find((storey) => !storey.basement) ?? plan.storeys?.[0];
}

/**
 * One storey of a multi-storey plan as a plan of its own: its spaces, walls, openings, furniture and connections.
 * The grid, defaults and diagnostics are shared with the whole plan. A plan without storeys is returned unchanged.
 */
export function storeyPlan(plan: ResolvedPlan, storey: string): ResolvedPlan {
  if (!plan.storeys) return plan;
  const resolved = plan.storeys.find((candidate) => candidate.name === storey);
  if (!resolved) throw new Error(`Unknown storey ${storey}. Storeys: ${storeyNames(plan).join(", ")}.`);
  const on = <T extends { storey?: string }>(items: T[]): T[] => items.filter((item) => item.storey === storey);
  const { roofs, columns, shafts, partitions, steps, railings, ramps, ...shared } = plan;
  const roof = roofs ? on(roofs) : [];
  const standing = columns ? on(columns) : [];
  const outside = steps ? on(steps) : [];
  const edges = railings ? on(railings) : [];
  const inside = partitions ? on(partitions) : [];
  // A chimney or vent rises through the storeys above its own: it is on each of them.
  const rising = (shafts ?? []).filter((shaft) => (shaft.storeys ?? [shaft.storey]).includes(storey));
  // A ramp down to a basement is seen from the ground storey too.
  const sloping = (ramps ?? []).filter((ramp) => ramp.storey === storey || resolved === groundStorey(plan));
  return {
    ...shared,
    storeys: [resolved],
    totalArea: resolved.area,
    rooms: on(plan.rooms),
    terraces: on(plan.terraces),
    stairs: on(plan.stairs),
    voids: on(plan.voids),
    walls: on(plan.walls),
    ...(standing.length > 0 ? { columns: standing } : {}),
    ...(rising.length > 0 ? { shafts: rising } : {}),
    ...(outside.length > 0 ? { steps: outside } : {}),
    ...(edges.length > 0 ? { railings: edges } : {}),
    ...(inside.length > 0 ? { partitions: inside } : {}),
    furniture: on(plan.furniture),
    openings: on(plan.openings),
    connections: on(plan.connections),
    ...(sloping.length > 0 ? { ramps: sloping } : {}),
    ...(roof.length > 0 ? { roofs: roof } : {})
  };
}
