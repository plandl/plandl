import { GARAGE_DOOR_HEIGHT, RAMP_CLEARANCE, RAMP_EASE, RAMP_LANDING, RAMP_MIN_WIDTH, RAMP_SLOPE, RAMP_WALL } from "./defaults.js";
import { openingInward, spaceOutline } from "./half.js";
import { SLAB_THICKNESS } from "./heights.js";
import { anticlockwise, area, clipConvex } from "./polygons.js";
import { OUTSIDE } from "./types.js";
import type { Diagnostic, Point, ResolvedOpening, ResolvedPlan, ResolvedRamp, ResolvedRoom, ResolvedStorey } from "./types.js";

// The ramp down to a garage in a basement. It is not written: a garage door from the outside into a garage on the storey
// just below the ground storey has one, straight out from the door. From the door it runs level, so a car stands clear of
// the door and the water runs into a drain across it, eases into its slope over RAMP_EASE at half of it, climbs at
// RAMP_SLOPE, and eases out again at the top, so no car grounds. It climbs the whole height of the storey, to the level
// of the ground storey's floor, where a plot's land and paths lie.

/** How much a ramp may overlap what it must keep clear of before it counts, mm². */
const SLIVER = 1e4;
/** The floor just outside a door of the ground storey, which a ramp may not cut away, mm. */
const DOORSTEP = 900;

/** How long a ramp is for a storey this high, mm. */
export function rampLength(height: number): number {
  return RAMP_LANDING + 2 * RAMP_EASE + Math.max(0, height - RAMP_EASE * RAMP_SLOPE) / RAMP_SLOPE;
}

/** The least height, floor to floor, of a basement a car drives into, mm: a garage door under the storey above's floor. */
export const RAMP_MIN_HEIGHT = GARAGE_DOOR_HEIGHT + SLAB_THICKNESS;

function rampOf(opening: ResolvedOpening, storey: ResolvedStorey): ResolvedRamp {
  const inward = openingInward(opening);
  const doorWidth = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const along = { x: (opening.end.x - opening.start.x) / doorWidth, y: (opening.end.y - opening.start.y) / doorWidth };
  const out = { x: 0 - inward.x, y: 0 - inward.y };
  const face = opening.faces.outside;
  const width = Math.max(RAMP_MIN_WIDTH, doorWidth + 2 * RAMP_CLEARANCE);
  const length = Math.round(rampLength(storey.height));
  const at = (past: number, outward: number): Point => ({
    x: Math.round(opening.start.x + along.x * (doorWidth / 2 + past) + out.x * outward) + 0,
    y: Math.round(opening.start.y + along.y * (doorWidth / 2 + past) + out.y * outward) + 0
  });
  const box = (a: number, b: number): Point[] => anticlockwise([at(a, face), at(b, face), at(b, face + length), at(a, face + length)]);
  const half = width / 2;
  const eased = (RAMP_EASE * RAMP_SLOPE) / 2;
  return {
    door: opening.location.line,
    wall: opening.wall,
    ...(opening.storey !== undefined ? { storey: opening.storey } : {}),
    outline: box(-half, half),
    walls: [box(-half - RAMP_WALL, -half), box(half, half + RAMP_WALL)],
    foot: at(0, face),
    top: at(0, face + length),
    out: { x: Math.round(out.x) + 0, y: Math.round(out.y) + 0 },
    width,
    length,
    rise: storey.height,
    slope: RAMP_SLOPE,
    profile: [[0, 0], [RAMP_LANDING, 0], [RAMP_LANDING + RAMP_EASE, eased], [length - RAMP_EASE, storey.height - eased], [length, storey.height]],
    location: opening.location
  };
}

/** The ground a ramp takes, its retaining walls with it: a rectangle, anticlockwise. */
export function rampGround(ramp: ResolvedRamp): Point[] {
  const points = [...ramp.outline, ...ramp.walls.flat()];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
}

/** How far a ramp has climbed `distance` out from its foot, mm. */
export function rampHeight(profile: ReadonlyArray<readonly [number, number]>, distance: number): number {
  for (let index = 1; index < profile.length; index += 1) {
    const [d0, h0] = profile[index - 1]!;
    const [d1, h1] = profile[index]!;
    if (distance <= d1) return h0 + ((h1 - h0) * Math.max(0, distance - d0)) / (d1 - d0 || 1);
  }
  return profile.at(-1)![1];
}

const metres = (value: number): string => `${Number((value / 1000).toFixed(2))}m`;

/**
 * Why a way outside from a basement is none, and what to change; undefined for the one kind there is, a garage door into
 * a garage just below the ground storey (`nearest`), in a straight wall.
 */
export function wayOutProblem(opening: ResolvedOpening | undefined, garage: boolean, storey: ResolvedStorey, nearest: ResolvedStorey, ground: ResolvedStorey): string | undefined {
  const usual = `Reach a basement by a STAIR from the storey above, and light it with windows.`;
  if (!garage && !opening?.overhead) return usual;
  if (storey !== nearest) return `Only ${nearest.name}, the storey just below ${ground.name}, can have a garage, since a ramp reaches no deeper: move the garage and its door there.`;
  if (!garage) return `Only a garage has a ramp down to it: give the room TYPE=GARAGE, or remove the door.`;
  if (!opening?.overhead) return `A garage in a basement opens onto its ramp through a garage door: give this one TYPE=SECTIONAL and WIDTH=2500mm.`;
  if (opening.side === "DIAGONAL") return `A ramp runs straight out from its garage door: put the door in a straight wall.`;
  return undefined;
}

/** The ramps of a basement's garage doors (`doors`), checked against the house over and round them, on `plan.ramps`. */
export function resolveRamps(plan: ResolvedPlan, doors: readonly ResolvedOpening[], part: ResolvedPlan, above: ResolvedPlan, diagnostics: Diagnostic[]): void {
  const storey = part.storeys![0]!;
  const upper = above.storeys![0]!.name;
  const ramps: ResolvedRamp[] = [];
  const report = (message: string, opening: ResolvedOpening): void => {
    diagnostics.push({ code: "BASEMENT_RAMP", message, severity: "error", location: opening.location });
  };
  for (const opening of doors) {
    if (storey.height < RAMP_MIN_HEIGHT) {
      report(`${storey.name} is ${metres(storey.height)} high, too low for the garage door on ${opening.wall}: a garage door is ${metres(GARAGE_DOOR_HEIGHT)} high, under a floor ${SLAB_THICKNESS}mm thick. Make its HEIGHT at least ${metres(RAMP_MIN_HEIGHT)}.`, opening);
      continue;
    }
    const ramp = rampOf(opening, storey);
    const ground = rampGround(ramp);
    const overlaps = (polygon: Point[]): boolean => {
      const shared = clipConvex(ground, polygon);
      return shared.length >= 3 && area(shared) > SLIVER;
    };
    const hit = (spaces: ResolvedRoom[]): string[] => [...new Set(spaces.filter((space) => overlaps(spaceOutline(space))).map((space) => space.compound))];
    const blockers = [
      ...hit([...above.rooms, ...above.stairs, ...above.voids]).map((name) => `${name} on ${upper}, which would stand over it`),
      ...hit(above.terraces).map((name) => `the terrace ${name}`),
      ...hit([...part.rooms, ...part.stairs]).map((name) => `${name} on ${storey.name}`),
      ...part.openings.filter((other) => other.well && overlaps(other.well.outline)).map((other) => `the well of the window on ${other.wall}`),
      ...above.openings.filter((other) => other.type !== "WINDOW" && above.connections.some((connection) => connection.location.line === other.location.line && connection.rooms.includes(OUTSIDE)) && overlaps(doorstep(other))).map((other) => `the doorstep of the door on ${other.wall} above it`)
    ];
    if (blockers.length > 0) {
      const xs = ground.map((point) => point.x);
      const ys = ground.map((point) => point.y);
      report(
        `The ramp down to the garage door on ${opening.wall} runs into ${blockers.join(", and ")}. It is dug open to the sky, ${metres(ramp.length)} straight out from the door and ${metres(ramp.width + 2 * RAMP_WALL)} wide with its walls: X ${metres(Math.min(...xs))} to ${metres(Math.max(...xs))}, Y ${metres(Math.min(...ys))} to ${metres(Math.max(...ys))}. Put the garage door in another wall (SIDE) or further along this one, or move what is in the way.`,
        opening
      );
      continue;
    }
    const beside = ramps.find((other) => overlaps(rampGround(other)));
    if (beside) {
      report(`The ramp down to the garage door on ${opening.wall} runs into the ramp of the garage door on ${beside.wall}, line ${beside.door}. For two cars write one door, WIDTH=4800mm, with one ramp; or put the doors in different walls.`, opening);
      continue;
    }
    ramps.push(ramp);
  }
  if (ramps.length > 0) plan.ramps = ramps;
}

/** The ground just outside a door, from its wall's outer face. */
function doorstep(opening: ResolvedOpening): Point[] {
  const inward = openingInward(opening);
  const at = (point: Point, out: number): Point => ({ x: point.x - inward.x * out, y: point.y - inward.y * out });
  const face = opening.faces.outside;
  return anticlockwise([at(opening.start, face), at(opening.end, face), at(opening.end, face + DOORSTEP), at(opening.start, face + DOORSTEP)]);
}
