import { attachedParts } from "./analyze.js";
import { bodyParts } from "./desk.js";
import { openingInward, spaceOutline } from "./half.js";
import { anticlockwise, area, rectangle, subtractConvex, tidy } from "./polygons.js";
import { wallPoints } from "./resolve.js";
import { offsetRings, unionOutline } from "./skeleton.js";
import { allSpaces, groundStorey } from "./storeys.js";
import type { Diagnostic, DiagnosticPlace, PlanRotation, Point, ResolvedFurniture, ResolvedOpening, ResolvedPlan, ResolvedRoom, ResolvedWall } from "./types.js";

// Where on the plan a warning is (Diagnostic.place): the shapes of the things a warning names, and the place of a
// warning that gave none of its own, found from its source line. The checks (analyze.ts, roofs.ts) give exact areas;
// the renderer's `issues` option draws both.

/** An opening in a wall without thickness (a terrace's edge) is outlined this deep on each side, mm. */
const THIN_OPENING = 60;

export type Placed = Omit<DiagnosticPlace, "storey"> & { storey?: string | undefined };

/** Convex polygons that may touch or overlap as the rings round what they cover: holes run clockwise. */
export function mergeAreas(polygons: readonly (readonly Point[])[]): Point[][] {
  const pieces: Point[][] = [];
  for (const polygon of polygons) {
    if (area(polygon) < 1) continue;
    let rest = [anticlockwise(polygon)];
    for (const piece of pieces) rest = rest.flatMap((part) => subtractConvex(part, piece));
    pieces.push(...rest);
  }
  if (pieces.length < 2) return pieces.map((piece) => [...piece]);
  return unionOutline(pieces);
}

/** A place, rounded to a tenth of a millimetre and without empty shapes; undefined when nothing is left of it. */
export function tidyPlace(place: Placed | undefined): DiagnosticPlace | undefined {
  if (!place) return undefined;
  const areas = (place.areas ?? []).filter((ring) => area(ring) >= 1).map(tidy);
  const outlines = (place.outlines ?? []).filter((ring) => ring.length >= 2).map(tidy);
  if (areas.length + outlines.length === 0) return undefined;
  return {
    ...(place.storey !== undefined ? { storey: place.storey } : {}),
    ...(areas.length > 0 ? { areas } : {}),
    ...(outlines.length > 0 ? { outlines } : {})
  };
}

/** The floor a piece covers with the parts its line adds: a bed with its nightstands, a sofa with its corner, an L-shaped desk whole. */
export function pieceOutline(item: ResolvedFurniture): Point[][] {
  return mergeAreas([...bodyParts(item), ...attachedParts(item)]);
}

/** The cut an opening makes through its wall, from face to face. */
export function openingOutline(opening: ResolvedOpening): Point[] {
  const inward = openingInward(opening);
  const { inside, outside } = opening.faces.inside + opening.faces.outside > 0 ? opening.faces : { inside: THIN_OPENING, outside: THIN_OPENING };
  const at = (point: Point, depth: number): Point => ({ x: point.x + inward.x * depth, y: point.y + inward.y * depth });
  return anticlockwise([at(opening.start, -outside), at(opening.end, -outside), at(opening.end, inside), at(opening.start, inside)]);
}

/** A space with everything merged into it: a room's floor inside its walls, or a terrace's ground. */
export function spaceOutlines(plan: ResolvedPlan, space: ResolvedRoom): Point[][] {
  const members = [space];
  if (space.type === "ROOM" || space.type === "TERRACE") {
    const byName = new Map(allSpaces(plan).map((other) => [other.name, other]));
    for (const member of members) {
      for (const name of member.merge) {
        const merged = byName.get(name);
        if (merged && !members.includes(merged)) members.push(merged);
      }
    }
  }
  if (space.type === "TERRACE") return unionOutline(members.flatMap((member) => member.outline?.polygons ?? [spaceOutline(member)]));
  const rings = unionOutline(members.map(spaceOutline));
  const inset = plan.defaults.innerThickness / 2;
  const floor = offsetRings(rings, rings.map((ring) => ring.map(() => -inset)));
  return floor.length > 0 ? floor : rings;
}

export function piecePlace(...items: ResolvedFurniture[]): Placed {
  return { storey: items[0]?.storey, outlines: items.flatMap(pieceOutline) };
}

export function openingPlace(...openings: ResolvedOpening[]): Placed {
  return { storey: openings[0]?.storey, outlines: openings.map(openingOutline) };
}

export function spacePlace(plan: ResolvedPlan, space: ResolvedRoom): Placed {
  return { storey: space.storey, outlines: spaceOutlines(plan, space) };
}

export function wallPlace(wall: ResolvedWall): Placed {
  return { storey: wall.storey, outlines: [anticlockwise(wallPoints(wall))] };
}

const box = (bounds: { minX: number; maxX: number; minY: number; maxY: number }): Point[] => rectangle(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY);

/**
 * The thing a source line defines, as a place: its piece, opening, column, space, walkway, gate, plot or placed plan,
 * or the terrace its ROOF covers. None for a line about the whole plan or a whole storey (GRID, STOREY, its ROOF).
 */
function placeOfLine(plan: ResolvedPlan, line: number): Placed | undefined {
  const on = (item: { location: { line: number } }): boolean => item.location.line === line;
  const piece = plan.furniture.find(on);
  if (piece) return piecePlace(piece);
  const opening = plan.openings.find((candidate) => on(candidate) && !candidate.inferred) ?? plan.openings.find(on);
  if (opening) return openingPlace(opening);
  const column = plan.columns?.find(on);
  if (column) return { storey: column.storey, outlines: [column.outline] };
  const steps = plan.steps?.filter((candidate) => on(candidate) && candidate.terrace !== undefined) ?? [];
  if (steps.length > 0) return { storey: steps[0]!.storey, outlines: steps.map(({ outline }) => outline) };
  const railings = plan.railings?.filter(on) ?? [];
  if (railings.length > 0) return { storey: railings[0]!.storey, outlines: railings.map(({ outline }) => outline) };
  const partition = plan.partitions?.find(on);
  if (partition) return { storey: partition.storey, outlines: mergeAreas([partition.footprint]) };
  // A stair is on two storeys: its line is about the one it starts from.
  const space = allSpaces(plan).find((candidate) => on(candidate) && candidate.stair?.part !== "TOP");
  if (space) return spacePlace(plan, space);
  const covered = plan.terraces.find((terrace) => !terrace.roof?.joined && terrace.roof?.location?.line === line);
  if (covered) return spacePlace(plan, covered);
  const placement = plan.plans?.find(on);
  if (placement) return { outlines: [box(placement.bounds)] };
  const socket = plan.sockets?.find(on);
  if (socket) return { outlines: [box(socket.bounds)] };
  const path = plan.paths?.find(on);
  if (path) return { outlines: path.polygons };
  const gate = plan.plot?.gates.find(on);
  if (gate) {
    const across = { x: gate.inward.x * THIN_OPENING, y: gate.inward.y * THIN_OPENING };
    return { outlines: [[{ x: gate.start.x - across.x, y: gate.start.y - across.y }, { x: gate.end.x - across.x, y: gate.end.y - across.y }, { x: gate.end.x + across.x, y: gate.end.y + across.y }, { x: gate.start.x + across.x, y: gate.start.y + across.y }]] };
  }
  if (plan.plot && on(plan.plot)) return { outlines: [plan.plot.points] };
  return undefined;
}

/** Gives every warning (and piece of advice) without a place of its own the place of the thing on its source line, where there is one. */
export function placeByLine(plan: ResolvedPlan): void {
  plan.diagnostics.forEach((diagnostic, index) => {
    if (diagnostic.severity === "error" || diagnostic.place || !diagnostic.location) return;
    const place = tidyPlace(placeOfLine(plan, diagnostic.location.compiledLine ?? diagnostic.location.line));
    if (place) plan.diagnostics[index] = { ...diagnostic, place };
  });
}

/**
 * The errors of a plan that did resolve, each placed at the thing its line defines, as placeByLine places warnings: a
 * drawing of the plan can then mark them. A piece that sticks out of its room is drawn where it was written.
 */
export function placedErrors(plan: ResolvedPlan): Diagnostic[] {
  return plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => {
    const place = diagnostic.place ?? (diagnostic.location ? tidyPlace(placeOfLine(plan, diagnostic.location.compiledLine ?? diagnostic.location.line)) : undefined);
    return place ? { ...diagnostic, place } : diagnostic;
  });
}

/**
 * A warning of a plan, moved to where it is once the plan is mirrored left to right and then turned clockwise by
 * quarter turns, as orientSource rewrites it: its place turns, its message and line stay those of the plan as written.
 */
export function orientDiagnostic(diagnostic: Diagnostic, plan: ResolvedPlan, rotate: PlanRotation, mirror: boolean): Diagnostic {
  const { place } = diagnostic;
  if (!place || !plan.grid || (rotate === 0 && !mirror)) return diagnostic;
  const size = { x: plan.grid.x.at(-1)!, y: plan.grid.y.at(-1)! };
  const move = (point: Point): Point => {
    let { x, y } = mirror ? { x: size.x - point.x, y: point.y } : point;
    let [width, height] = [size.x, size.y];
    for (let turn = 0; turn < rotate / 90; turn += 1) {
      [x, y] = [y, width - x];
      [width, height] = [height, width];
    }
    return { x, y };
  };
  // Mirrored, a ring runs the other way round: turn it back, so holes stay clockwise.
  const ring = (points: Point[]): Point[] => tidy(mirror ? points.map(move).reverse() : points.map(move));
  return {
    ...diagnostic,
    place: {
      ...place,
      ...(place.areas ? { areas: place.areas.map(ring) } : {}),
      ...(place.outlines ? { outlines: place.outlines.map(ring) } : {})
    }
  };
}
