import { allSpaces, storeyPlan } from "@plandl/core";
import type { Point, ResolvedOpening, ResolvedPlan, ResolvedRoom } from "@plandl/core";
import { glassSpans, MIN_FANLIGHT, openingHeights, openingInward, spaceContains, spaceOutline, windowGlass, DEFAULT_STOREY_HEIGHT } from "@plandl/core/geometry";
import { clipConvex, EPSILON, tidy } from "./geometry.js";
import { sunVector } from "./sun.js";

// Where direct sunlight reaches the floor through windows and doorless openings in walls to the outside, drawn on
// the 2D plan. Light passes an opening if it gets through both faces of the wall, so the patch is the overlap of the
// opening's outer and inner faces cast onto the floor along the sun's rays, kept to the room it falls in. Doors are
// closed. Shade from other parts of the building (an overhang, a storey above, a carport roof) and from furniture is
// not drawn here: the 3D view casts every shadow.

export interface SunPatch {
  /** The storey the patch is on, or undefined for a plan without STOREY. */
  storey?: string;
  /** The room the light falls in, and the line of the window or opening it comes through. */
  room: string;
  line: number;
  polygon: Point[];
  /** For a site, the placed plan the patch is in, in that plan's own coordinates; undefined on the site itself. */
  plan?: string;
}

const INTERIOR = new Set(["ROOM", "STAIR", "VOID"]);

function isHole(space: ResolvedRoom): boolean {
  return space.type === "VOID" || space.stair?.part === "TOP";
}

/** Whether a point lies inside a space: its rectangle, for a half room its side of the diagonal, and for a stair not the floor a room takes under it. */
function contains(space: ResolvedRoom, point: Point): boolean {
  const { minX, maxX, minY, maxY } = space.bounds;
  const inBox = point.x > minX + EPSILON && point.x < maxX - EPSILON && point.y > minY + EPSILON && point.y < maxY - EPSILON;
  return inBox && (!space.half && !space.under && !space.given || spaceContains(space, point));
}

/**
 * The sunlit floor patches of a plan for the sun at `position` (azimuth and altitude, degrees), with north `north`
 * degrees clockwise from the top of the drawing. Empty when the sun is at or below the horizon.
 */
export function sunPatches(plan: ResolvedPlan, position: { azimuth: number; altitude: number }, north = 0): SunPatch[] {
  if (position.altitude <= 0 || !plan.grid) return [];
  const sun = sunVector(position, north);
  // Light travels away from the sun: across the floor by this much for every millimetre it drops.
  const reach = 1 / Math.tan((position.altitude * Math.PI) / 180);
  const flat = Math.hypot(sun.x, sun.y);
  const travel = flat > EPSILON ? { x: -sun.x / flat, y: -sun.y / flat } : { x: 0, y: 0 };
  const parts = plan.storeys ? plan.storeys.map((storey) => ({ name: storey.name as string | undefined, height: storey.height, basement: storey.basement === true, part: storeyPlan(plan, storey.name) })) : [{ name: undefined, height: DEFAULT_STOREY_HEIGHT, basement: false, part: plan }];
  const patches: SunPatch[] = [];
  for (const { name, height, basement, part } of parts) {
    const heights = openingHeights(height, basement);
    const interior = allSpaces(part).filter((space) => INTERIOR.has(space.type));
    const seen = new Set<string>();
    for (const opening of part.openings) {
      if (opening.type === "DOOR" && !opening.glass) continue;
      const id = `${opening.type}:${Math.round(opening.start.x)},${Math.round(opening.start.y)},${Math.round(opening.end.x)},${Math.round(opening.end.y)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const glass = windowGlass(opening, heights);
      // A window with doors set into it lets the sun in beside them and, where it is higher, over them; a glass door
      // through its own glass, a solid one not at all.
      const lights: Array<[ResolvedOpening, [number, number]]> = opening.type === "DOOR" ? [[opening, [0, heights.door]]]
        : opening.type === "OPENING" ? [[opening, [0, heights.opening]]]
          : !opening.doors ? [[opening, [glass.sill, glass.head]]]
            : [
              ...glassSpans(opening).map((span): [ResolvedOpening, [number, number]] => [stretch(opening, span), [glass.sill, glass.head]]),
              ...(glass.head - heights.door >= MIN_FANLIGHT ? opening.doors.map((span): [ResolvedOpening, [number, number]] => [stretch(opening, span), [heights.door, glass.head]]) : [])
            ];
      const patch = lights.flatMap(([light, range]) => throughOpening(light, interior, travel, reach, range));
      for (const piece of patch) patches.push({ ...(name !== undefined ? { storey: name } : {}), ...piece, line: opening.location.line });
    }
  }
  // A site's placed plans light their own floors, each in its own coordinates, named after its PLAN line.
  for (const placement of plan.plans ?? []) {
    for (const patch of sunPatches(placement.plan, position, north)) patches.push({ ...patch, plan: placement.name });
  }
  return patches;
}

/** One stretch of an opening, from `from` to `to` mm along it, as an opening of its own. */
function stretch(opening: ResolvedOpening, [from, to]: [number, number]): ResolvedOpening {
  const at = (a: number): Point => ({ x: opening.start.x + (opening.end.x - opening.start.x) * a / opening.width, y: opening.start.y + (opening.end.y - opening.start.y) * a / opening.width });
  return { ...opening, start: at(from), end: at(to), width: to - from };
}

function throughOpening(
  opening: ResolvedOpening,
  interior: ResolvedRoom[],
  travel: Point,
  reach: number,
  [low, high]: [number, number]
): Array<{ room: string; polygon: Point[] }> {
  const named = openingInward(opening);
  const middle = { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 };
  const probe = (sign: number, face: number): Point => ({ x: middle.x + named.x * sign * (face + 50), y: middle.y + named.y * sign * (face + 50) });
  const inside = interior.find((space) => contains(space, probe(1, opening.faces.inside)));
  const outside = interior.find((space) => contains(space, probe(-1, opening.faces.outside)));
  // Only an opening between the outside (or a terrace) and an interior space lets the sun in.
  if (inside && outside) return [];
  const room = inside ?? outside;
  // Light into a void or a stairwell on this storey falls to the floor below it, which this drawing does not show.
  if (!room || isHole(room)) return [];
  const sign = inside ? 1 : -1;
  const inward = { x: named.x * sign, y: named.y * sign };
  if (travel.x * inward.x + travel.y * inward.y <= EPSILON) return [];
  const innerFace = sign > 0 ? opening.faces.inside : opening.faces.outside;
  const outerFace = sign > 0 ? opening.faces.outside : opening.faces.inside;
  const cast = (point: Point, height: number): Point => ({ x: point.x + travel.x * height * reach, y: point.y + travel.y * height * reach });
  const face = (offset: number): Point[] => {
    const a = { x: opening.start.x + inward.x * offset, y: opening.start.y + inward.y * offset };
    const b = { x: opening.end.x + inward.x * offset, y: opening.end.y + inward.y * offset };
    return [cast(a, low), cast(b, low), cast(b, high), cast(a, high)];
  };
  // Light must pass both faces of the wall: the overlap of the two faces cast on the floor.
  const lit = clipConvex(face(-outerFace), face(innerFace));
  if (lit.length === 0) return [];
  const members = interior.filter((space) => space.compound === room.compound && !isHole(space));
  const pieces: Array<{ room: string; polygon: Point[] }> = [];
  for (const member of members) {
    const piece = clipConvex(lit, spaceOutline(member));
    if (piece.length === 0) continue;
    pieces.push({ room: member.compound, polygon: tidy(piece) });
  }
  return pieces;
}
