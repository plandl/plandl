import { wallRooms } from "./stacked-stairs.js";
import { WELL_MARGIN, WELL_PROJECTION, WELL_WALL } from "./defaults.js";
import { GROUND_LEVEL, openingHeights, windowGlass } from "./heights.js";
import { isDiagonal, openingInward, spaceOutline } from "./half.js";
import { anticlockwise, area, clipConvex, subtractConvex } from "./polygons.js";
import { rampGround, resolveRamps, wayOutProblem } from "./ramps.js";
import { offsetRings, offsetRingsWithSources, unionOutline } from "./skeleton.js";
import { allSpaces, groundStorey, storeyPlan } from "./storeys.js";
import { OUTSIDE } from "./types.js";
import type { Diagnostic, Point, ResolvedOpening, ResolvedPlan, ResolvedRoom, ResolvedStorey, ResolvedWall, StoreyDefinition } from "./types.js";

// Basements: storeys below the ground (STOREY BASEMENT=TRUE). They come first, the deepest first, and the storey after
// them is the ground storey, whose floor is at elevation 0. A basement may reach past the house, under the ground
// (groundOver); nothing of it is open to the air, so it has no terrace and no door to the outside but a garage's, at the
// foot of a ramp (ramps.ts), and the storey just below the ground storey takes its daylight through windows in wells dug
// out of the ground outside them.

/** How far a well may reach under the house before it counts, mm². */
const SLIVER = 1e4;

function error(diagnostics: Diagnostic[], code: string, message: string, location: Diagnostic["location"]): void {
  diagnostics.push({ code, message, severity: "error", location });
}

function m(value: number): string {
  return `${Number((value / 1000).toFixed(2))}m`;
}

/** Basements come first, the deepest first, and at least one storey stands above them. */
export function checkBasementOrder(storeys: readonly StoreyDefinition[], diagnostics: Diagnostic[]): void {
  if (storeys.length > 0 && storeys.every((storey) => storey.basement)) {
    error(diagnostics, "BASEMENT_ORDER", `Every STOREY has BASEMENT=TRUE, so the house has no storey at ground level. Drop BASEMENT=TRUE from the storey whose floor is at the ground, STOREY NAME=${storeys.at(-1)!.name}.`, storeys.at(-1)!.location);
    return;
  }
  storeys.forEach((storey, index) => {
    const above = storeys.slice(0, index).find((candidate) => !candidate.basement);
    if (!storey.basement || !above) return;
    error(diagnostics, "BASEMENT_ORDER", `STOREY ${storey.name} has BASEMENT=TRUE but comes after ${above.name}, which is not below the ground. Storeys go lowest first: put the basements first, the deepest first, then the ground storey.`, storey.location);
  });
}

/** The walls a window is set in, on its own storey. */
function hostWalls(plan: ResolvedPlan, opening: ResolvedOpening): ResolvedWall[] {
  if (opening.side === "DIAGONAL") return plan.walls.filter((wall) => isDiagonal(wall) && wall.rooms.includes(opening.component) && wall.storey === opening.storey);
  const horizontal = opening.side === "TOP" || opening.side === "BOTTOM";
  const along = (point: Point): number => horizontal ? point.x : point.y;
  const fixed = (point: Point): number => horizontal ? point.y : point.x;
  return plan.walls.filter((wall) => wall.storey === opening.storey && wallRooms(wall).includes(opening.component) && !isDiagonal(wall)
    && Math.abs(fixed(wall.start) - fixed(opening.start)) < 1
    && Math.min(along(wall.end), along(opening.end)) - Math.max(along(wall.start), along(opening.start)) > 1);
}

/**
 * A window's well: from the outer face of its wall out WELL_PROJECTION, WELL_MARGIN wider than the window at each end.
 * Its floor is at the sill, the storey's floor for a TALL window.
 */
export function wellOf(opening: ResolvedOpening, storey: { elevation: number; height: number }): { outline: Point[]; floor: number; depth: number } {
  const { at, length, face } = wellFrame(opening);
  const outline = anticlockwise([
    at(-WELL_MARGIN, face),
    at(length + WELL_MARGIN, face),
    at(length + WELL_MARGIN, face + WELL_PROJECTION),
    at(-WELL_MARGIN, face + WELL_PROJECTION)
  ]);
  const floor = storey.elevation + windowGlass(opening, openingHeights(storey.height, true)).sill;
  return { outline, floor, depth: GROUND_LEVEL - floor };
}

/**
 * The retaining walls round a window's well, WELL_WALL thick, outside its pit: one at each end, from the wall's face,
 * and one across the far side, the full width. Each anticlockwise. Empty for a window without a well.
 */
export function wellWalls(opening: ResolvedOpening): Point[][] {
  if (!opening.well) return [];
  const { at, length, face } = wellFrame(opening);
  const far = face + WELL_PROJECTION;
  const box = (a: number, b: number, c: number, d: number): Point[] => anticlockwise([at(a, c), at(b, c), at(b, d), at(a, d)]);
  return [
    box(-WELL_MARGIN - WELL_WALL, -WELL_MARGIN, face, far),
    box(length + WELL_MARGIN, length + WELL_MARGIN + WELL_WALL, face, far),
    box(-WELL_MARGIN - WELL_WALL, length + WELL_MARGIN + WELL_WALL, far, far + WELL_WALL)
  ];
}

/** Points by a window: `past` along its wall from its start, `outward` out from the wall's grid line. */
function wellFrame(opening: ResolvedOpening): { at: (past: number, outward: number) => Point; length: number; face: number } {
  const inward = openingInward(opening);
  const length = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const along = { x: (opening.end.x - opening.start.x) / length, y: (opening.end.y - opening.start.y) / length };
  const at = (past: number, outward: number): Point => ({
    x: Math.round(opening.start.x + along.x * past - inward.x * outward),
    y: Math.round(opening.start.y + along.y * past - inward.y * outward)
  });
  return { at, length, face: opening.faces.outside };
}

/** How far the outer walls of a storey stand out past their grid lines, mm. */
function wallReach(part: ResolvedPlan): number {
  return Math.max(0, ...part.walls.filter((wall) => wall.type === "OUTER").map((wall) => wall.outside));
}

/** The storeys below the ground storey, the deepest first; none for a plan without basements. */
function basementsOf(plan: ResolvedPlan): ResolvedStorey[] {
  const ground = groundStorey(plan);
  return ground ? plan.storeys!.slice(0, plan.storeys!.indexOf(ground)) : [];
}

/** A storey out to its outer walls' faces: anticlockwise rings, plan millimetres. */
function storeyFootprint(part: ResolvedPlan): Point[][] {
  const rings = unionOutline(allSpaces(part).filter((space) => space.type !== "TERRACE").map(spaceOutline));
  const reach = wallReach(part);
  return offsetRings(rings, rings.map((ring) => ring.map(() => reach)));
}

/**
 * The pits dug outside a plan's basements: each window well and each ramp, with its retaining walls, from `gap` out from
 * the wall's face. Anticlockwise rectangles, plan millimetres.
 */
export function groundPits(plan: ResolvedPlan, gap = 0): Point[][] {
  const wells = plan.openings.filter((opening) => opening.well).map((opening) => {
    const { at, length, face } = wellFrame(opening);
    const far = face + WELL_PROJECTION + WELL_WALL;
    const [a, b] = [-WELL_MARGIN - WELL_WALL, length + WELL_MARGIN + WELL_WALL];
    return anticlockwise([at(a, face + gap), at(b, face + gap), at(b, far), at(a, far)]);
  });
  const ramps = (plan.ramps ?? []).map((ramp) => rampGround(ramp).map((point) => {
    const past = (point.x - ramp.foot.x) * ramp.out.x + (point.y - ramp.foot.y) * ramp.out.y;
    return past < 1 ? { x: point.x + ramp.out.x * gap, y: point.y + ramp.out.y * gap } : point;
  }));
  return [...wells, ...ramps];
}

/**
 * Where the ground is dug away over a plan's basements, for the 3D model: the storey just below the ground storey out
 * to its outer walls' faces, and the pits outside it (groundPits), from `gap` out from the wall's face so the holes do
 * not touch. Anticlockwise rings, plan millimetres; none for a plan without basements.
 */
export function groundHoles(plan: ResolvedPlan, gap = 5): Point[][] {
  const top = basementsOf(plan).at(-1);
  if (!top) return [];
  const part = storeyPlan(plan, top.name);
  return [...storeyFootprint(part), ...groundPits(plan, gap)];
}

/**
 * The ground dug down to look into a basement deeper than the one just below the ground storey, for each of them, the
 * deepest first: level with its ceiling, with a hole over the storey itself.
 */
export function groundCuts(plan: ResolvedPlan): Array<{ level: number; holes: Point[][] }> {
  return basementsOf(plan).slice(0, -1).map((storey) => ({
    level: storey.elevation + storey.height + GROUND_LEVEL,
    holes: storeyFootprint(storeyPlan(plan, storey.name))
  }));
}

/**
 * The ground lying over the storey just below the ground storey where that reaches past the house: over its spaces out
 * to `past` beyond its outer walls' faces, less the ground storey out to its own. Convex pieces that do not overlap,
 * each with the space it lies over; none where the house covers it all.
 */
export function groundOver(plan: ResolvedPlan, past = 0): Array<{ outline: Point[]; space: ResolvedRoom }> {
  const top = basementsOf(plan).at(-1);
  if (!top) return [];
  const part = storeyPlan(plan, top.name);
  const above = storeyPlan(plan, groundStorey(plan)!.name);
  const grown = (space: ResolvedRoom, by: number): Point[] => {
    const outline = anticlockwise(spaceOutline(space));
    return offsetRings([outline], [outline.map(() => by)])[0]!;
  };
  const taken = allSpaces(above).map((space) => grown(space, wallReach(part)));
  return allSpaces(part).flatMap((space) => {
    const own = grown(space, wallReach(part) + past);
    let open = [own];
    for (const cover of taken) open = open.flatMap((piece) => subtractConvex(piece, cover));
    taken.push(own);
    return open.filter((piece) => area(piece) > SLIVER / 100).map((outline) => ({ outline, space }));
  });
}

/**
 * The bank at the edge of the ground over a basement: along each edge of the storey, `past` beyond its walls' faces, and
 * from there `width` out, where the ground is as low as the land round it. The first two corners of each piece are at
 * the top. None along a wall with a window well or a ramp, which needs the ground as low as its curb, and none where the
 * house covers the whole basement.
 */
export function groundBank(plan: ResolvedPlan, past: number, width: number): Point[][] {
  const top = basementsOf(plan).at(-1);
  if (!top || groundOver(plan).length === 0) return [];
  const part = storeyPlan(plan, top.name);
  const footprint = storeyFootprint(part);
  const crest = offsetRings(footprint, footprint.map((ring) => ring.map(() => past)));
  const pits = [
    ...part.openings.filter((opening) => opening.well).map((opening) => {
      const { at, length, face } = wellFrame(opening);
      return at(length / 2, face + past);
    }),
    ...(plan.ramps ?? []).map(({ foot, out }) => ({ x: foot.x + out.x * past, y: foot.y + out.y * past }))
  ];
  const along = (point: Point, a: Point, b: Point): boolean => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const t = ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length;
    return t > 0 && t < length && Math.abs((point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x)) / length < 5;
  };
  const widths = crest.map((ring) => ring.map((a, index) => (pits.some((pit) => along(pit, a, ring[(index + 1) % ring.length]!)) ? 0 : width)));
  return offsetRingsWithSources(crest, widths).flatMap(({ points, sources }) => points.flatMap((start, index) => {
    const [ring, edge] = sources[index]!;
    if (widths[ring]![edge] === 0) return [];
    const from = crest[ring]!;
    return [[from[edge]!, from[(edge + 1) % from.length]!, points[(index + 1) % points.length]!, start]];
  }));
}

/** How much of a convex polygon lies in a space, mm². */
function overlapIn(polygon: Point[], space: ResolvedRoom): number {
  const clipped = clipConvex(polygon, spaceOutline(space));
  return clipped.length < 3 ? 0 : area(clipped);
}

/**
 * The rules a basement keeps, its windows' wells and its garage doors' ramps. A basement has no terrace and no way out
 * to OUTSIDE but a garage door at the foot of a ramp; only the storey just below the ground storey has windows, each in
 * a well that is out in the open, not under the house. Each window in an outer wall there gets its `well`.
 */
export function resolveBasements(plan: ResolvedPlan, diagnostics: Diagnostic[]): void {
  const storeys = plan.storeys ?? [];
  const ground = groundStorey(plan);
  if (!ground || !storeys.some((storey) => storey.basement)) return;
  const groundIndex = storeys.indexOf(ground);
  for (let index = 0; index < groundIndex; index += 1) {
    const storey = storeys[index]!;
    const part = storeyPlan(plan, storey.name);
    const above = storeyPlan(plan, storeys[index + 1]!.name);
    for (const terrace of part.terraces) {
      if (terrace.compound !== terrace.name) continue;
      error(diagnostics, "BASEMENT_OUTDOORS", `TERRACE ${terrace.name} is on ${storey.name}, a basement below the ground, where there is no open air. Make it a ROOM, or move it under STOREY NAME=${ground.name}.`, terrace.location);
    }
    const garageDoors: ResolvedOpening[] = [];
    for (const connection of part.connections) {
      if (!connection.rooms.includes(OUTSIDE)) continue;
      const opening = part.openings.find((candidate) => !candidate.inferred && candidate.type === connection.type && candidate.location.line === connection.location.line);
      const garage = part.rooms.some((room) => connection.rooms.includes(room.name) && room.roomType === "GARAGE");
      const problem = wayOutProblem(opening, garage, storey, storeys[groundIndex - 1]!, ground);
      if (problem === undefined) garageDoors.push(opening!);
      else error(diagnostics, "BASEMENT_OUTDOORS", `The ${connection.type === "DOOR" ? "door" : "opening"} on ${connection.wall} leads OUTSIDE from ${storey.name}, a basement below the ground. ${problem}`, connection.location);
    }
    // Windows: in wells on the storey just below the ground storey, none deeper down.
    const houseAbove = [...above.rooms, ...above.stairs, ...above.voids];
    for (const opening of part.openings) {
      if (opening.type !== "WINDOW") continue;
      const outer = hostWalls(part, opening).some((wall) => wall.type === "OUTER");
      if (!outer) continue;
      if (index < groundIndex - 1) {
        error(diagnostics, "BASEMENT_WINDOW_TOO_DEEP", `The window on ${opening.wall} is on ${storey.name}, ${m(GROUND_LEVEL - storey.elevation - storey.height)} or more below the ground, under ${storeys[index + 1]!.name}: only the storey just below ${ground.name} can have windows, in window wells; a well cannot reach down to a storey under it. Remove the window, or move the room up to ${storeys[groundIndex - 1]!.name}.`, opening.location);
        continue;
      }
      const well = wellOf(opening, storey);
      const under = houseAbove.filter((space) => overlapIn(well.outline, space) > SLIVER);
      if (under.length > 0) {
        error(diagnostics, "BASEMENT_WINDOW_UNDER_HOUSE", `The window on ${opening.wall} looks out under ${under.map((space) => space.name).join(", ")} on ${above.storeys![0]!.name}: its window well, ${m(WELL_PROJECTION)} out from the wall, would be dug under the house, where no daylight comes. Put the window in a wall at the edge of the house, where the ground is open outside it.`, opening.location);
        continue;
      }
      opening.well = well;
    }
    if (garageDoors.length > 0) resolveRamps(plan, garageDoors, part, above, diagnostics);
  }
}
