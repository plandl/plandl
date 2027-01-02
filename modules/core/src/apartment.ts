// An apartment: a plan that is one home in a building of many, "apartment":{}. Its outer walls stand as a house's do,
// but what is outside them differs: its front door opens onto a corridor the building's homes share, a terrace is a
// balcony or a loggia with no way down to the ground, and there are neighbours above and below rather than a roof and
// land. This file holds what that changes: what such a plan may not have, which doors lead where, the piece of corridor
// drawings show outside its front door, and the warnings that are its own.

import { APARTMENT_LEVEL, CORRIDOR_LENGTH, CORRIDOR_WIDTH } from "./defaults.js";
import { groundStorey } from "./storeys.js";
import { OUTSIDE, type Definition, type Diagnostic, type Point, type ResolvedOpening, type ResolvedPlan, type ResolvedRoom, type WallSide } from "./types.js";

const error = (message: string, location: Definition["location"]): Diagnostic => ({ code: "APARTMENT_PART", message, severity: "error", location });

/** What an apartment's plan may not have: the parts of a building of its own, and of its land. */
function notInApartment(definition: Definition): string | undefined {
  switch (definition.kind) {
    case "roof":
      return "An apartment has no ROOF: there are other homes over it. Remove this ROOF. A balcony is covered by the one above it, with nothing written for it.";
    case "storey":
      return definition.basement ? `An apartment has no basement. Storey ${definition.name} is below the one its front door is on: make that one the lowest, and remove ${definition.name}.` : undefined;
    case "steps":
      return "An apartment has no outside STEPS: there is no ground outside it to step down to. Remove them.";
    case "opening":
      return definition.steps !== undefined ? `An apartment's doors have no outside steps: there is no ground outside it to step down to. Remove STEPS=${definition.steps}.` : undefined;
    case "stair":
      return definition.outside ? `An apartment has no outside stairs: nobody comes up to it from the ground. Write STAIR ${definition.name} inside, without OUTSIDE, or remove it.` : undefined;
    case "room":
      return definition.roomType === "GARAGE" ? `An apartment has no garage: ${definition.name} has nowhere for a car to drive in. Remove it, or give it another TYPE, such as TYPE=UTILITY for a store.` : undefined;
    default:
      return undefined;
  }
}

/** The apartment a plan's lines describe, with an error for each part an apartment does not have; undefined for a house. */
export function readApartment(definitions: readonly Definition[], diagnostics: Diagnostic[]): ResolvedPlan["apartment"] {
  const own = definitions.find((definition) => definition.kind === "apartment");
  if (!own) return undefined;
  for (const definition of definitions) {
    const message = notInApartment(definition);
    if (message !== undefined) diagnostics.push(error(message, definition.location));
  }
  return { level: own.level ?? APARTMENT_LEVEL, location: own.location };
}

/** Whether a storey's terraces are ground people walk onto from outside. An apartment's are balconies, on any storey. */
export function onLand(plan: ResolvedPlan): (storey: string | undefined) => boolean {
  if (plan.apartment) return () => false;
  const ground = groundStorey(plan)?.name;
  return (storey) => storey === ground;
}

/**
 * An apartment's glass doors with no terrace outside them open on the air, not on the corridor: no way in, and above
 * street level with a guard across them, as upstairs in a house. One marked "entrance":true is its front door.
 */
export function markGlassDoors(plan: ResolvedPlan): void {
  if (!plan.apartment) return;
  const first = groundStorey(plan)?.name;
  plan.connections = plan.connections.filter((connection) => {
    if (connection.type !== "DOOR" || connection.storey !== first || !connection.rooms.includes(OUTSIDE)) return true;
    const doors = plan.openings.filter((opening) => opening.type === "DOOR" && opening.storey === first && opening.location.line === connection.location.line);
    if (doors.length === 0 || !doors.every((door) => door.glass && !door.entrance)) return true;
    if (plan.apartment!.level > 0) for (const door of doors) door.drop = true;
    return false;
  });
}

const flat = (side: ResolvedOpening["side"]): boolean => side === "TOP" || side === "BOTTOM";
/** How far out an opening's wall is: the line it stands on. */
const lineOf = (opening: ResolvedOpening): number => (flat(opening.side) ? opening.start.y : opening.start.x);

/** The doors and openings of an apartment that lead to the building's corridor, its front door first. */
export function corridorDoors(plan: ResolvedPlan): ResolvedOpening[] {
  if (!plan.apartment) return [];
  const first = groundStorey(plan)?.name;
  const lines = new Set(plan.connections.filter((connection) => connection.storey === first && connection.rooms.includes(OUTSIDE)).map((connection) => connection.location.line));
  return plan.openings
    .filter((opening) => opening.type !== "WINDOW" && !opening.inferred && opening.storey === first && lines.has(opening.location.line))
    .sort((a, b) => Number(b.entrance ?? false) - Number(a.entrance ?? false));
}

/** A piece of the building's corridor outside an apartment's door: a strip of floor along the wall the door is in. */
export interface Corridor {
  storey?: string;
  /** The wall of the apartment it runs along, a side of the plan. */
  side: WallSide;
  /** The doors that open onto it. */
  doors: ResolvedOpening[];
  /** The floor, counter-clockwise: from the outer face of the apartment's wall to the far wall, with no walls of its own. */
  outline: Point[];
  /** Along the wall, its ends: x for a corridor above or below the plan, y for one beside it. */
  from: number;
  to: number;
  /** Across it: the apartment's outer face, and the face of the far wall. */
  near: number;
  far: number;
}

/**
 * The pieces of corridor outside an apartment's doors, for drawings: CORRIDOR_WIDTH wide and CORRIDOR_LENGTH past each
 * side of the door, less where the apartment itself stands in the way. Their size says nothing about the building: a
 * plan does not describe it. A door in a diagonal wall has none.
 */
export function apartmentCorridors(plan: ResolvedPlan): Corridor[] {
  const beyond = plan.defaults.outerThickness - plan.defaults.innerThickness / 2;
  const found: Corridor[] = [];
  for (const door of corridorDoors(plan)) {
    if (door.side === "DIAGONAL") continue;
    const side = door.side as WallSide;
    const along = flat(side) ? [door.start.x, door.end.x] : [door.start.y, door.end.y];
    const [low, high] = [Math.min(...along), Math.max(...along)];
    const out = side === "TOP" || side === "RIGHT" ? 1 : -1;
    const near = lineOf(door) + out * beyond;
    let [from, to, far] = [low - CORRIDOR_LENGTH, high + CORRIDOR_LENGTH, near + out * CORRIDOR_WIDTH];
    // Each of the apartment's own spaces that stands out past the door's wall: beside the door it ends the corridor.
    for (const space of [...plan.rooms, ...plan.stairs, ...plan.voids, ...plan.terraces]) {
      if (space.storey !== door.storey) continue;
      const { minX, maxX, minY, maxY } = space.bounds;
      const [a, b, c, d] = flat(side) ? [minX, maxX, minY, maxY] : [minY, maxY, minX, maxX];
      const [start, end] = [a - beyond, b + beyond];
      const [front, back] = out > 0 ? [c - beyond, d + beyond] : [-(d + beyond), -(c - beyond)];
      if (back <= out * near + 1 || front >= out * far - 1 || end <= from || start >= to) continue;
      if (end <= (low + high) / 2) from = Math.max(from, end);
      else if (start >= (low + high) / 2) to = Math.min(to, start);
      else if (front > out * near + 1) far = out * front;
    }
    const same = found.find((other) => other.side === side && other.storey === door.storey && Math.abs(other.near - near) < 1 && Math.abs(other.far - far) < 1 && from <= other.to && to >= other.from);
    if (same) {
      same.doors.push(door);
      [same.from, same.to] = [Math.min(same.from, from), Math.max(same.to, to)];
    } else {
      found.push({ ...(door.storey !== undefined ? { storey: door.storey } : {}), side, doors: [door], outline: [], from, to, near, far });
    }
  }
  for (const corridor of found) {
    const [c0, c1] = [Math.min(corridor.near, corridor.far), Math.max(corridor.near, corridor.far)];
    const box = flat(corridor.side) ? [corridor.from, c0, corridor.to, c1] : [c0, corridor.from, c1, corridor.to];
    const [x0, y0, x1, y1] = box as [number, number, number, number];
    corridor.outline = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  }
  return found;
}

/** What is outside the windows of a wall the front door is in: a dark corridor, and a neighbour who looks in. */
export function corridorWindows(plan: ResolvedPlan): ResolvedOpening[] {
  const doors = corridorDoors(plan).filter((door) => door.side !== "DIAGONAL");
  const shared = new Set(doors.map((door) => door.location.line));
  const terraces = new Set(plan.terraces.map((terrace) => terrace.name));
  return plan.openings.filter((opening) => {
    if (opening.inferred || shared.has(opening.location.line) || (opening.type !== "WINDOW" && !opening.glass)) return false;
    if (!doors.some((door) => door.side === opening.side && door.storey === opening.storey && Math.abs(lineOf(door) - lineOf(opening)) < 1)) return false;
    // Onto a balcony beside the corridor it has daylight.
    const middle = { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 };
    return !plan.walls.some((wall) => wall.storey === opening.storey && wall.rooms.includes(opening.component) && wall.rooms.some((name) => terraces.has(name))
      && Math.min(wall.start.x, wall.end.x) - 1 <= middle.x && middle.x <= Math.max(wall.start.x, wall.end.x) + 1
      && Math.min(wall.start.y, wall.end.y) - 1 <= middle.y && middle.y <= Math.max(wall.start.y, wall.end.y) + 1);
  });
}

/** An apartment's balconies above street level written as a garden: grass grows on the ground. */
export function gardensInTheAir(plan: ResolvedPlan): ResolvedRoom[] {
  if (!plan.apartment || plan.apartment.level === 0) return [];
  return plan.terraces.filter((terrace) => terrace.compound === terrace.name && terrace.terraceType === "GARDEN");
}
