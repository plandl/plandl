import { openingInward, spaceContains } from "./half.js";
import { STAIR_DEPTH } from "./defaults.js";
import { freeAtEnd, openingReaches, stairBeside, stairEdgeBreaks, stairLevelAt, stairUnderside, takenCells } from "./stairs.js";
import type { StairUnderside } from "./stairs.js";
import { footBox } from "./stacked-stairs.js";
import { rectangle } from "./polygons.js";
import { allSpaces } from "./storeys.js";
import type { Point, ResolvedOpening, ResolvedPlan, ResolvedRoom, ResolvedWall } from "./types.js";

// Doorless openings beside a stair or a void. There is no room to close off there, so the opening goes up to the
// ceiling, and above a drop a railing stands across it: the plan says only that the wall is open.

/** How thick the railing in an opening is, in the middle of its wall, mm. */
export const RAILING_THICKNESS = 40;
/** The way off a stair is never closed by a railing to less than this, mm. */
const WAY_OFF = 600;
/** A shorter end of a railing is left out, mm. */
const SHORTEST_RAILING = 100;
/** How far to each side of the opening's grid line the space is looked up, mm. */
const BESIDE = 1;

type Spaces = Pick<ResolvedPlan, "rooms" | "terraces" | "stairs" | "voids">;

function besides(plan: Spaces, opening: ResolvedOpening): { spaces: ResolvedRoom[]; width: number; at: (along: number) => Point; sides: (along: number) => Array<ResolvedRoom | undefined> } {
  // Of a stair over another one, the well first: it is the drop.
  const well = (space: ResolvedRoom): number => space.stacked && space.stair!.part === "TOP" ? 0 : 1;
  const spaces = allSpaces(plan as ResolvedPlan).filter((space) => space.storey === opening.storey).sort((a, b) => well(a) - well(b));
  const inward = openingInward(opening);
  const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const at = (along: number): Point => ({
    x: opening.start.x + (opening.end.x - opening.start.x) * along / width,
    y: opening.start.y + (opening.end.y - opening.start.y) * along / width
  });
  const sides = (along: number): Array<ResolvedRoom | undefined> => [BESIDE, -BESIDE].map((out) => {
    const point = at(along);
    return spaces.find((space) => spaceContains(space, { x: point.x + inward.x * out, y: point.y + inward.y * out }));
  });
  return { spaces, width, at, sides };
}

/** Where along the opening (mm from its start) the spaces beside it, or a flight of a stair there, begin and end. */
function stretches(opening: ResolvedOpening, spaces: ResolvedRoom[], width: number): Array<[number, number]> {
  const alongX = (opening.end.x - opening.start.x) / width;
  const alongY = (opening.end.y - opening.start.y) / width;
  const points = spaces.flatMap((space) => [
    { x: space.bounds.minX, y: space.bounds.minY },
    { x: space.bounds.maxX, y: space.bounds.maxY },
    ...(space.stair ? stairEdgeBreaks(space) : []),
    ...(space.stacked && space.stair!.part === "BOTTOM" ? [footBox(space)].flatMap((box) => box ? [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.maxY }] : []) : [])
  ]);
  const cuts = [0, width, ...points.map((point) => (point.x - opening.start.x) * alongX + (point.y - opening.start.y) * alongY).filter((along) => along > 0 && along < width)].sort((a, b) => a - b);
  return cuts.slice(1).map((to, k): [number, number] => [cuts[k]!, to]).filter(([from, to]) => to - from > 1e-6);
}

/** Whether a doorless OPENING goes up to the ceiling: it opens onto a stair or a void, from indoors. */
export function opensToCeiling(plan: Spaces, opening: ResolvedOpening): boolean {
  if (opening.type !== "OPENING") return false;
  const { spaces, width, sides } = besides(plan, opening);
  return stretches(opening, spaces, width).some(([from, to]) => {
    const beside = sides((from + to) / 2);
    return beside.every((space) => space !== undefined && space.type !== "TERRACE") && beside.some((space) => space!.type === "STAIR" || space!.type === "VOID");
  });
}

/**
 * The stretches of a doorless OPENING with a railing across them, mm along it from its start: where there is floor on
 * one side and a drop on the other, a void or the stairwell of a stair from below. The head of that stair, where you
 * step off it, and the floor inside an L or C stay open.
 */
export function openingRailings(plan: Spaces, opening: ResolvedOpening): Array<[number, number]> {
  if (opening.type !== "OPENING") return [];
  const { spaces, width, at, sides } = besides(plan, opening);
  const well = (space: ResolvedRoom | undefined): space is ResolvedRoom => space?.stair?.part === "TOP";
  const level = (space: ResolvedRoom, along: number): boolean => {
    const beside = stairBeside(space, { start: at(along - 1), end: at(along + 1) });
    return beside === undefined ? stairLevelAt(space, at(along)) : beside !== "STEPS";
  };
  // The first steps of a stair that goes on up from here close the edge of the well under it.
  const feet = spaces.flatMap((space) => space.stacked && space.stair!.part === "BOTTOM" ? footBox(space) ?? [] : []);
  const closed = (point: Point): boolean => feet.some(({ minX, maxX, minY, maxY }) => point.x > minX - 1 && point.x < maxX + 1 && point.y > minY - 1 && point.y < maxY + 1);
  const drops = (space: ResolvedRoom, along: number): boolean => space.type === "VOID" || well(space) && !level(space, along) && !(space.stacked && closed(at(along)));
  const railings: Array<[number, number]> = [];
  for (const [from, to] of stretches(opening, spaces, width)) {
    const middle = (from + to) / 2;
    const [one, other] = sides(middle);
    if (!one || !other || drops(one, middle) === drops(other, middle)) continue;
    const last = railings.at(-1);
    if (last && from - last[1] < 1e-6) last[1] = to;
    else railings.push([from, to]);
  }
  // The way off a stair stays wide enough to walk through, also in the side of a flight, beside its last tread.
  if (sides(width / 2).some((space) => well(space) && openingReaches(space, opening, "HEAD"))) {
    const wanted = Math.min(width, WAY_OFF) - (width - railings.reduce((sum, [from, to]) => sum + to - from, 0));
    const railing = railings[0];
    if (railing && wanted > 0) {
      if (railing[0] > 0) railing[0] += wanted;
      else railing[1] -= wanted;
    }
  }
  return railings.filter(([from, to]) => to - from >= SHORTEST_RAILING);
}

/** Whether a railing closes the whole width of an opening, so nobody walks through it. */
export function railedAcross(plan: Spaces, opening: ResolvedOpening): boolean {
  const [railing] = openingRailings(plan, opening);
  return railing !== undefined && railing[0] < 1 && railing[1] > Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) - 1;
}

type Corners = Spaces & Pick<ResolvedPlan, "walls" | "openings" | "columns">;

/** A corner of the walls with nothing left standing in it, and which ways its walls run. */
export interface OpenCorner {
  at: Point;
  storey?: string;
  /** What stands there otherwise, over the walls' thickness. */
  square: Point[];
  /** The openings that run up to it, each with the end that does and the way its wall runs from the corner. */
  ends: Array<{ opening: ResolvedOpening; end: "start" | "end"; way: Point }>;
}

/**
 * The corners where every wall that meets there is open right up to the corner, and up to the ceiling: beside a stair or
 * a void. No post is left in them, and their railings meet at the corner. A bearing wall, an outer one, a diagonal and a
 * column each keep theirs.
 */
export function openCorners(plan: Corners): OpenCorner[] {
  const open = plan.openings.filter((opening) => !opening.inferred && opening.type === "OPENING" && (opening.edge || opensToCeiling(plan, opening)));
  if (open.length < 2) return [];
  const corners = new Map<string, { at: Point; storey?: string; walls: Array<{ wall: ResolvedWall; way: Point }> }>();
  for (const wall of plan.walls) {
    if (wall.thickness <= 0) continue;
    const run = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
    const along = { x: (wall.end.x - wall.start.x) / run, y: (wall.end.y - wall.start.y) / run };
    for (const [at, sign] of [[wall.start, 1], [wall.end, -1]] as const) {
      const key = `${wall.storey ?? ""}|${Math.round(at.x)}|${Math.round(at.y)}`;
      const corner = corners.get(key) ?? { at, ...(wall.storey !== undefined ? { storey: wall.storey } : {}), walls: [] };
      corner.walls.push({ wall, way: { x: along.x * sign, y: along.y * sign } });
      corners.set(key, corner);
    }
  }
  const upright = ({ x }: Point): boolean => Math.abs(x) < 1e-6;
  const level = ({ y }: Point): boolean => Math.abs(y) < 1e-6;
  return [...corners.values()].flatMap(({ at, storey, walls }) => {
    if (walls.some(({ wall, way }) => wall.type !== "INNER" || wall.bearing || !upright(way) && !level(way))) return [];
    // Along one wall it is a corner only between a stair and a void with no wall between them.
    const crossed = walls.some(({ way }) => upright(way)) && walls.some(({ way }) => level(way));
    if (!crossed && (walls.length !== 2 || walls[0]!.wall.rooms.every((room) => walls[1]!.wall.rooms.includes(room)))) return [];
    if (plan.columns?.some((column) => column.storey === storey && Math.hypot(column.at.x - at.x, column.at.y - at.y) < 1)) return [];
    const ends: OpenCorner["ends"] = [];
    // From the corner to the faces of the walls that run this way, or of the others where none does.
    const half = (standing: boolean): number => Math.max(...walls.filter(({ way }) => !crossed || upright(way) === standing).map(({ wall }) => wall.thickness / 2));
    for (const { way } of walls) {
      const reach = half(!upright(way)) + 1;
      const found = open.flatMap((opening) => {
        if (opening.storey !== storey) return [];
        const [a, b] = [opening.start, opening.end].map((point) => ({ along: (point.x - at.x) * way.x + (point.y - at.y) * way.y, off: Math.abs((point.x - at.x) * way.y - (point.y - at.y) * way.x) })) as [{ along: number; off: number }, { along: number; off: number }];
        if (a.off > 0.5 || b.off > 0.5 || Math.max(a.along, b.along) <= reach || Math.min(a.along, b.along) > reach) return [];
        return [{ opening, end: a.along < b.along ? "start" as const : "end" as const, way }];
      })[0];
      if (!found) return [];
      ends.push(found);
    }
    return [{ at, ...(storey !== undefined ? { storey } : {}), square: rectangle(at.x - half(true), at.y - half(false), at.x + half(true), at.y + half(false)), ends }];
  });
}

/** How much further a railing reaches past each end of an opening that runs up to an open corner, mm: to meet the next one there. */
function toCorners(corners: readonly OpenCorner[], opening: ResolvedOpening): Record<"start" | "end", number> {
  const past = { start: 0, end: 0 };
  for (const { at, ends } of corners) for (const { end, way, opening: own } of ends) {
    if (own !== opening) continue;
    const from = opening[end];
    const distance = (from.x - at.x) * way.x + (from.y - at.y) * way.y;
    if (distance <= 0) continue;
    // One of the two that meet takes the corner itself, and the other stops at its face.
    const level = Math.abs(way.y) < 1e-6;
    const facing = ends.some((other) => other.way.x * way.x + other.way.y * way.y < -0.5);
    past[end] = distance + (level ? facing ? 0 : RAILING_THICKNESS / 2 : -RAILING_THICKNESS / 2);
  }
  return past;
}

/** The railings across an opening as they stand on the floor, in the middle of its wall. `corners` are the plan's open corners, where they meet. */
export function railingOutlines(plan: Spaces, opening: ResolvedOpening, corners: readonly OpenCorner[] = []): Point[][] {
  const inward = openingInward(opening);
  const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
  const along = { x: (opening.end.x - opening.start.x) / width, y: (opening.end.y - opening.start.y) / width };
  const middle = (opening.faces.inside - opening.faces.outside) / 2;
  const point = (a: number, d: number): Point => ({ x: opening.start.x + along.x * a + inward.x * d, y: opening.start.y + along.y * a + inward.y * d });
  const [near, far] = [middle - RAILING_THICKNESS / 2, middle + RAILING_THICKNESS / 2];
  const past = toCorners(corners, opening);
  return openingRailings(plan, opening).map(([from, to]) => [from < 1 ? from - past.start : from, to > width - 1 ? to + past.end : to])
    .map(([from, to]) => [point(from!, near), point(to!, near), point(to!, far), point(from!, far)]);
}

/** One stretch of a railing along a stair's steps, on the edge of a flight: its outline, on the steps. */
export interface StepRailing {
  stair: ResolvedRoom;
  outline: Point[];
}

/**
 * The railings along a stair's steps where an opening takes the wall beside them away (`edge`): on the edge of each
 * flight that runs along the opening, as far as the opening goes. A turn has none here: it goes on past the opening.
 */
export function stepRailings(plan: Pick<ResolvedPlan, "stairs">, opening: ResolvedOpening): StepRailing[] {
  if (!opening.edge) return [];
  const stair = plan.stairs.find((candidate) => candidate.storey === opening.storey && candidate.stair?.part === "BOTTOM" && stairBeside(candidate, opening) !== undefined);
  if (!stair) return [];
  const upright = Math.abs(opening.start.x - opening.end.x) < 1;
  const reach = opening.faces.inside + opening.faces.outside + 1;
  const [line, low, high] = upright ? [opening.start.x, opening.start.y, opening.end.y] : [opening.start.y, opening.start.x, opening.end.x];
  return stairUnderside(stair).flatMap(({ part, toward, run, box }) => {
    if (part !== "FLIGHT" || !toward || !run || upright !== (toward === "TOP" || toward === "BOTTOM")) return [];
    // Not the flight over the room, which lies on the other side of the opening.
    const middle = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    if (stair.under!.some(({ bounds }) => middle.x > bounds.minX && middle.x < bounds.maxX && middle.y > bounds.minY && middle.y < bounds.maxY)) return [];
    const [near, far] = upright ? [box.minX, box.maxX] : [box.minY, box.maxY];
    const edge = Math.abs(near - line) <= Math.abs(far - line) ? { at: near, into: 1 } : { at: far, into: -1 };
    if (Math.abs(edge.at - line) > reach) return [];
    const [from, to] = [Math.max(Math.min(low, high), Math.min(...run)), Math.min(Math.max(low, high), Math.max(...run))];
    if (to - from < SHORTEST_RAILING) return [];
    const [a, b] = [edge.at, edge.at + edge.into * RAILING_THICKNESS].sort((p, q) => p - q) as [number, number];
    return [{ stair, outline: upright ? rectangle(a, from, b, to) : rectangle(from, a, to, b) }];
  });
}

/**
 * The railings along a stair's steps beside a void cut in the floor the stair leaves free: no wall stands between the
 * two, so one runs along the edge of each flight there, as far as the void goes. `well` is the stair on the storey it
 * rises to, or on the one it starts from, over another stair's well.
 */
export function voidRailings(plan: Pick<ResolvedPlan, "voids">, well: ResolvedRoom): Point[][] {
  const holes = takenCells(well).filter(({ room }) => plan.voids.some((space) => space.name === room && space.storey === well.storey));
  return holes.flatMap(({ bounds }) => stairUnderside(well).flatMap(({ part, toward, run, box }) => {
    if (part !== "FLIGHT" || !toward || !run) return [];
    const upright = toward === "TOP" || toward === "BOTTOM";
    const [near, far, holeNear, holeFar] = upright ? [box.minX, box.maxX, bounds.minX, bounds.maxX] : [box.minY, box.maxY, bounds.minY, bounds.maxY];
    const [low, high] = upright ? [bounds.minY, bounds.maxY] : [bounds.minX, bounds.maxX];
    const edge = Math.abs(far - holeNear) < SHORTEST_RAILING ? { at: far, into: -1 } : Math.abs(near - holeFar) < SHORTEST_RAILING ? { at: near, into: 1 } : undefined;
    const [from, to] = [Math.max(low, Math.min(...run)), Math.min(high, Math.max(...run))];
    if (!edge || to - from < SHORTEST_RAILING) return [];
    const [a, b] = [edge.at, edge.at + edge.into * RAILING_THICKNESS].sort((p, q) => p - q) as [number, number];
    return [upright ? rectangle(a, from, b, to) : rectangle(from, a, to, b)];
  }));
}

/** A railing along an open side of a stair, on the edge of its steps, and what closes that side higher up. */
export interface FlightRailing {
  outline: Point[];
  /** The opening beside the stair that bares the side: the wall goes on over its head. */
  opening?: ResolvedOpening;
  /** Up to the ceiling only: a room of the storey above has its wall there. */
  ceiling?: true;
  /** The flight over the floor beside it, whose underside it ends at. */
  under?: StairUnderside;
}

type Stretch = [number, number];
const without = (stretches: Stretch[], [low, high]: Stretch): Stretch[] =>
  stretches.flatMap(([from, to]): Stretch[] => [[from, Math.min(to, low)], [Math.max(from, high), to]]).filter(([from, to]) => to - from > 1e-6);

/**
 * The railings along a stair's steps on every side where nothing stands and someone could fall: beside an opening in the
 * walls round the stair, along a flight or its turn; between the two flights of a U; and beside the floor inside an L
 * or C. The way onto the first step and off the last stays open. `plan` is the storey the stair starts from and `above`
 * the one it rises to. Not beside a room that takes the floor there, which has a wall or stepRailings, and it leaves
 * voidRailings to the caller, since both run along the same edge.
 */
export function flightRailings(plan: Pick<ResolvedPlan, "openings">, stair: ResolvedRoom, above?: Pick<ResolvedPlan, "stairs" | "voids" | "openings">): FlightRailing[] {
  const flight = stair.stair!;
  const parts = stairUnderside(stair);
  if (parts.length === 0) return [];
  const { bounds } = stair;
  const [insetX, insetY] = [(bounds.maxX - bounds.minX - stair.innerDimensions![0]) / 2, (bounds.maxY - bounds.minY - stair.innerDimensions![1]) / 2];
  const well = above?.stairs.find((candidate) => candidate.name === stair.name && candidate.stair?.part === "TOP");
  const roomsOver = (well?.given ?? []).filter(({ room }) => !above!.voids.some((space) => space.name === room));
  const last = parts.findLast(({ part }) => part === "FLIGHT")!;
  // Doors and openings elsewhere in the house may line up with the stair's end: only those in its own walls count.
  const own = (openings: readonly ResolvedOpening[] = []): ResolvedOpening[] => openings.filter(({ start, end }) => {
    const [x, y] = [(start.x + end.x) / 2, (start.y + end.y) / 2];
    return x > bounds.minX - 1 && x < bounds.maxX + 1 && y > bounds.minY - 1 && y < bounds.maxY + 1;
  });
  const [here, there] = [own(plan.openings), own(above?.openings)];
  // Whether you step on or off straight along the flight; else sideways, from the floor inside an L or C.
  const straightOn = here.some((opening) => openingReaches(stair, opening, "FOOT") && freeAtEnd(stair, opening, "FOOT") >= WAY_OFF);
  /** Whether an opening beside the first flight is the way on: beside its first step, or the only one near it. */
  const wayOn = (opening: ResolvedOpening, near: number): boolean => openingReaches(stair, opening, "FOOT")
    || near <= flight.going && !here.some((other) => openingReaches(stair, other, "FOOT"));
  const straightOff = !well || there.some((opening) => openingReaches(well, opening, "HEAD") && freeAtEnd(well, opening, "HEAD") >= WAY_OFF);
  const railings: FlightRailing[] = [];
  for (const part of parts) for (const side of ["LEFT", "RIGHT", "BOTTOM", "TOP"] as const) {
    const upright = side === "LEFT" || side === "RIGHT";
    if (part.toward && upright !== (part.toward === "TOP" || part.toward === "BOTTOM")) continue;
    const out = side === "RIGHT" || side === "TOP" ? 1 : -1;
    const edgeOf = (box: StairUnderside["box"]): number => side === "LEFT" ? box.minX : side === "RIGHT" ? box.maxX : side === "BOTTOM" ? box.minY : box.maxY;
    const line = edgeOf(part.box);
    const outer = Math.abs(line - edgeOf(bounds)) < 1;
    // Inside the stair a turn has only its flights beside it.
    if (!outer && !part.run) continue;
    const [boxLow, boxHigh] = upright ? [part.box.minY, part.box.maxY] : [part.box.minX, part.box.maxX];
    const clear: Stretch = upright ? [bounds.minY + insetY, bounds.maxY - insetY] : [bounds.minX + insetX, bounds.maxX - insetX];
    const whole: Stretch = part.run ? [Math.min(...part.run), Math.max(...part.run)] : [Math.max(boxLow, clear[0]), Math.min(boxHigh, clear[1])];
    /** The stretches of this side with one of the cells `past` its edge, mm: on the stair where that is less than 0. */
    const beside = (cells: NonNullable<ResolvedRoom["under"]>, past: number): Stretch[] => cells
      .filter(({ bounds: { minX, maxX, minY, maxY } }) => line + out * past > (upright ? minX : minY) && line + out * past < (upright ? maxX : maxY))
      .map(({ bounds: { minX, maxX, minY, maxY } }) => upright ? [minY, maxY] : [minX, maxX]);
    const add = ([from, to]: Stretch, more: Omit<FlightRailing, "outline">): void => {
      if (to - from < SHORTEST_RAILING) return;
      const edge = outer ? line - out * (upright ? insetX : insetY) : line;
      const [a, b] = [edge, edge - out * RAILING_THICKNESS].sort((p, q) => p - q) as [number, number];
      railings.push({ outline: upright ? rectangle(a, from, b, to) : rectangle(from, a, to, b), ...more });
    };
    /** A stretch without the first or last WAY_OFF of the flight's side, where you step on or off over it. */
    const leaving = ([from, to]: Stretch, end: "FOOT" | "HEAD", start: number): Stretch => {
      const rising = part.run![0] < part.run![1];
      return rising === (end === "FOOT") ? [Math.max(from, start + WAY_OFF), to] : [from, Math.min(to, start - WAY_OFF)];
    };
    if (outer) {
      if (flight.outside) {
        add(whole, {});
        continue;
      }
      for (const opening of here) {
        const [start, end] = upright ? [opening.start.y, opening.end.y] : [opening.start.x, opening.end.x];
        const lines = upright ? [opening.start.x, opening.end.x] : [opening.start.y, opening.end.y];
        if (opening.type !== "OPENING" || opening.inferred || opening.storey !== stair.storey || lines.some((at) => Math.abs(at - line) > 1)) continue;
        let bared: Stretch = [Math.max(whole[0], Math.min(start, end)), Math.min(whole[1], Math.max(start, end))];
        if (part.number === 1 && part.run) {
          const near = part.run[0] < part.run[1] ? Math.min(start, end) : Math.max(start, end);
          if (wayOn(opening, Math.abs(near - part.run[0]))) bared = leaving(bared, "FOOT", near);
        }
        // Under a flight over a room the opening is that room's, with the wall over its head.
        for (const stretch of beside(stair.under ?? [], -1).reduce(without, [bared])) add(stretch, { opening });
      }
      continue;
    }
    const lower = flight.shape === "U" && part.number === 1;
    // Between the flights of a U nothing stands over the lower one.
    let open = flight.shape === "U" && !lower ? [whole] : beside(stair.under ?? [], STAIR_DEPTH).reduce(without, [whole]);
    if (flight.shape !== "U" && part.number === 1 && !straightOn) open = open.map((stretch) => leaving(stretch, "FOOT", part.run![0]));
    if (flight.shape !== "U" && part === last && !straightOff) open = open.map((stretch) => leaving(stretch, "HEAD", part.run![1]));
    const over = [...beside(roomsOver, STAIR_DEPTH), ...beside(roomsOver, -STAIR_DEPTH)];
    const uncovered = over.reduce(without, open);
    const covered = uncovered.reduce(without, open);
    const more = lower ? { under: last } : {};
    for (const stretch of uncovered) add(stretch, more);
    for (const stretch of covered) add(stretch, { ...more, ceiling: true });
  }
  return railings;
}
