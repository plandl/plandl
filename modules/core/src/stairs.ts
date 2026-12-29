import { STAIR_DEPTH, STAIR_MAX_RISER, STAIR_MIN_GOING, STAIR_MIN_RISER, STAIR_STRIDE } from "./defaults.js";
import { SLAB_THICKNESS } from "./heights.js";
import type { Point, ResolvedRoom, ResolvedStairFlight, WallSide } from "./types.js";

// Stair geometry shared by the resolver, the checks and the renderer.
//
// A stair is one grid rectangle. Positions on it are written in local coordinates: `a` runs along UP from the end the
// stair starts at, `c` runs across from the side the first flight takes. A straight stair is one flight filling the
// rectangle. A U stair has two flights side by side, each half the width, and the turn across the far end. An L stair
// has its first flight along one side, the turn in the far corner, and its second flight along the far end; the rest
// of the rectangle, inside the L, is floor on both storeys. A C stair goes on round: a second turn in the other far
// corner, and a third flight back along the other side, so it ends at the same end it starts from, facing it. The
// floor inside the C is floor on both storeys.
//
// The first and last flights of a U or C lie side by side, and one of them may be short (FIRST or LAST). It ends at the
// turn like the other, so what it leaves of the rectangle is in front of its foot or head, at the end opposite UP: the
// free floor, floor on both storeys, which in a C runs on into the floor inside.

const EPSILON = 1e-6;
const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", RIGHT: "LEFT", LEFT: "RIGHT" };
const LEFT_OF: Readonly<Record<WallSide, WallSide>> = { RIGHT: "TOP", TOP: "LEFT", LEFT: "BOTTOM", BOTTOM: "RIGHT" };

/** The default clear width of each flight of an L or C stair, mm, when WIDTH is not given. */
export const STAIR_L_WIDTH = 900;

/** Winder steps that replace flat landings: three for each quarter turn. */
export function winderCount(shape: ResolvedStairFlight["shape"]): number {
  return shape === "L" ? 3 : shape === "U" || shape === "C" ? 6 : 0;
}

/** Steps taken in the turns: one for each flat landing (two in a C), or the winders. */
function turnSteps(flight: ResolvedStairFlight): number {
  if (flight.shape === "SPIRAL") return 2; // two end platforms
  if (flight.shape === "STRAIGHT") return 0;
  return flight.winders > 0 ? flight.winders : flight.shape === "C" ? 2 : 1;
}

/** The compass side the first flight takes: left of UP when you turn right, right of UP when you turn left. */
export function firstSide(flight: ResolvedStairFlight): WallSide {
  return flight.turn === "LEFT" ? OPPOSITE[LEFT_OF[flight.up]] : LEFT_OF[flight.up];
}

/**
 * Fills in a stair's flights from its clear length along UP and clear width across: flight width, turn depth, straight
 * run, and the riser count. The fewest risers (each at most STAIR_MAX_RISER) give the deepest treads; when the run
 * allows, risers are added while twice the riser plus the going comes closer to a comfortable stride.
 */
export function layOutFlights(flight: ResolvedStairFlight, length: number, across: number, requestedWidth?: number, short?: { flight: "FIRST" | "LAST"; length: number }): void {
  if (flight.shape === "SPIRAL") {
    const radius = Math.min(length, across) / 2;
    flight.width = radius - SPIRAL_POST;
    flight.run = 1.5 * Math.PI * (SPIRAL_POST + 2 * flight.width / 3);
  } else if (flight.shape === "STRAIGHT") {
    flight.width = across;
    flight.landing = 0;
    flight.run = length;
    flight.floor = 0;
  } else if (flight.shape === "U") {
    flight.width = across / 2;
    flight.landing = flight.width;
    flight.run = 2 * Math.max(0, length - flight.landing);
    flight.floor = 0;
  } else if (flight.shape === "C") {
    flight.width = requestedWidth ?? Math.min(STAIR_L_WIDTH, across / 3, length / 2);
    flight.landing = flight.width;
    flight.run = 2 * Math.max(0, length - flight.width) + Math.max(0, across - 2 * flight.width);
    flight.floor = Math.max(0, length - flight.width) * Math.max(0, across - 2 * flight.width);
  } else {
    flight.width = requestedWidth ?? Math.min(STAIR_L_WIDTH, across / 2, length / 2);
    flight.landing = flight.width;
    flight.run = Math.max(0, length - flight.width) + Math.max(0, across - flight.width);
    flight.floor = Math.max(0, length - flight.width) * Math.max(0, across - flight.width);
  }
  // Each flight ends with a step up onto a turn or the floor above, so straight treads number the risers less one,
  // less the steps taken in the turns: one for each flat landing, or the winders.
  const steps = turnSteps(flight);
  if (short) {
    layOutShortFlight(flight, length, across, steps, short);
    return;
  }
  const treads = (risers: number): number => Math.max(1, risers - 1 - steps);
  const goingFor = (risers: number): number => flight.run / treads(risers);
  const fewest = Math.max(steps + 2 * flight.flights, Math.ceil(flight.rise / STAIR_MAX_RISER - EPSILON));
  let risers = fewest;
  const stride = (count: number): number => Math.abs(2 * flight.rise / count + goingFor(count) - STAIR_STRIDE);
  for (let candidate = fewest; flight.rise / candidate >= STAIR_MIN_RISER - EPSILON; candidate += 1) {
    if (goingFor(candidate) + EPSILON < STAIR_MIN_GOING) break;
    if (stride(candidate) < stride(risers) - EPSILON) risers = candidate;
  }
  flight.risers = risers;
  flight.riser = flight.rise / risers;
  flight.going = goingFor(risers);
}

/**
 * A U or C with one short flight: its treads are as deep as the long one's, so it is rounded to whole treads, and the
 * riser count follows from the treads of the long flight.
 */
function layOutShortFlight(flight: ResolvedStairFlight, length: number, across: number, steps: number, short: { flight: "FIRST" | "LAST"; length: number }): void {
  const side = Math.max(1, length - flight.landing);
  const middle = flight.shape === "C" ? Math.max(0, across - 2 * flight.width) : 0;
  const lay = (long: number): { treads: number[]; risers: number; going: number; depth: number } => {
    const depth = side / long;
    const few = Math.min(long, Math.max(1, Math.round(short.length / depth)));
    const between = flight.shape === "C" ? [Math.max(1, Math.round(middle / depth))] : [];
    const treads = short.flight === "FIRST" ? [few, ...between, long] : [long, ...between, few];
    const count = treads.reduce((a, b) => a + b, 0);
    return { treads, risers: count + 1 + steps, going: (side + few * depth + middle) / count, depth };
  };
  const stride = ({ risers, going }: { risers: number; going: number }): number => Math.abs(2 * flight.rise / risers + going - STAIR_STRIDE);
  let long = 1;
  while (flight.rise / lay(long).risers > STAIR_MAX_RISER + EPSILON) long += 1;
  let best = lay(long);
  for (long += 1; ; long += 1) {
    const next = lay(long);
    if (flight.rise / next.risers < STAIR_MIN_RISER - EPSILON || next.depth + EPSILON < STAIR_MIN_GOING) break;
    if (stride(next) < stride(best) - EPSILON) best = next;
  }
  const own = best.treads[short.flight === "FIRST" ? 0 : best.treads.length - 1]! * best.depth;
  flight.short = { flight: short.flight, length: own, free: side - own, treads: best.treads };
  flight.run = side + own + middle;
  flight.floor += (side - own) * flight.width;
  flight.risers = best.risers;
  flight.riser = flight.rise / best.risers;
  flight.going = best.going;
}

/** How far in from the end opposite UP a stair's foot or head is, mm: the depth of the free floor in front of a short flight, else 0. */
export function freeDepth(flight: ResolvedStairFlight, end: "FOOT" | "HEAD"): number {
  return flight.short?.flight === (end === "FOOT" ? "FIRST" : "LAST") ? flight.short.free : 0;
}

/** The part of the grid edge through which an open flight meets the land or a terrace. */
export function stairPassage(stair: ResolvedRoom, inset: number) {
  const { world, across, length } = stairFrame(stair);
  const { shape, width, part } = stair.stair!;
  if (shape === "STRAIGHT") {
    const at = part === "BOTTOM" ? 0 : length;
    return { start: world(at, inset), end: world(at, across - inset) };
  }
  if (part === "BOTTOM") return { start: world(0, inset), end: world(0, inset + width) };
  if (shape === "L") return { start: world(length - inset - width, across), end: world(length - inset, across) };
  return { start: world(0, across - inset - width), end: world(0, across - inset) };
}

/** The lengths of a U or C stair's flights with a short one, first flight first, mm. */
export function flightLengths(flight: ResolvedStairFlight): number[] {
  const { length, free, flight: which } = flight.short!;
  const long = length + free;
  const middle = flight.shape === "C" ? [flight.run - length - long] : [];
  return which === "FIRST" ? [length, ...middle, long] : [long, ...middle, length];
}

/** Straight treads in all flights: risers less one, less the steps taken in the turns. */
export function straightTreads(flight: ResolvedStairFlight): number {
  return Math.max(1, flight.risers - 1 - turnSteps(flight));
}

/** Straight treads in each flight, first flight first, shared in proportion to the flights' lengths. */
export function treadsPerFlight(flight: ResolvedStairFlight, length: number, across: number): number[] {
  const total = straightTreads(flight);
  if (flight.shape === "STRAIGHT" || flight.shape === "SPIRAL") return [total];
  if (flight.short) return [...flight.short.treads];
  const runs = flight.shape === "U" ? [length - flight.landing, length - flight.landing]
    : flight.shape === "C" ? [length - flight.width, across - 2 * flight.width, length - flight.width]
    : [length - flight.width, across - flight.width];
  // At least one tread each, the rest by largest remainder.
  const sum = runs.reduce((a, b) => a + b, 0);
  const spare = Math.max(0, total - runs.length);
  const exact = runs.map((run) => sum > 0 ? spare * run / sum : spare / runs.length);
  const counts = exact.map((value) => 1 + Math.floor(value + EPSILON));
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value + EPSILON) })).sort((a, b) => b.rest - a.rest);
  for (let left = total - counts.reduce((a, b) => a + b, 0), next = 0; left > 0; left -= 1, next += 1) counts[order[next % order.length]!.index]! += 1;
  return counts;
}

/** Converts between world points and a stair's local (a, c) coordinates, over its rectangle shrunk by `inset`. */
export interface StairFrame {
  length: number;
  across: number;
  world: (a: number, c: number) => Point;
  local: (point: Point) => { a: number; c: number };
}

export function stairFrame(stair: ResolvedRoom, inset = 0): StairFrame {
  const flight = stair.stair!;
  const minX = stair.bounds.minX + inset;
  const maxX = stair.bounds.maxX - inset;
  const minY = stair.bounds.minY + inset;
  const maxY = stair.bounds.maxY - inset;
  const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
  const ascending = flight.up === "RIGHT" || flight.up === "TOP";
  const [alongLow, alongHigh] = alongX ? [minX, maxX] : [minY, maxY];
  const [acrossLow, acrossHigh] = alongX ? [minY, maxY] : [minX, maxX];
  // The first flight's side: TOP and RIGHT are the high end of the across axis.
  const side = firstSide(flight);
  const fromHigh = side === "TOP" || side === "RIGHT";
  const toAlong = (a: number): number => ascending ? alongLow + a : alongHigh - a;
  const toAcross = (c: number): number => fromHigh ? acrossHigh - c : acrossLow + c;
  return {
    length: alongHigh - alongLow,
    across: acrossHigh - acrossLow,
    world: (a, c) => alongX ? { x: toAlong(a), y: toAcross(c) } : { x: toAcross(c), y: toAlong(a) },
    local: (point) => {
      const along = alongX ? point.x : point.y;
      const acrossValue = alongX ? point.y : point.x;
      return {
        a: ascending ? along - alongLow : alongHigh - along,
        c: fromHigh ? acrossHigh - acrossValue : acrossValue - acrossLow
      };
    }
  };
}

type StairWall = "START" | "FAR" | "FIRST" | "OTHER";

/**
 * A point on a stair's edge: which wall it is in (the end the stair starts from, the far end, the first flight's side,
 * or the other side), and where it is on the clear rectangle inside the walls, where the flights are laid out.
 */
function onStairEdge(stair: ResolvedRoom, point: Point): { wall: StairWall; a: number; c: number; length: number; across: number } {
  const { up } = stair.stair!;
  const frame = stairFrame(stair);
  const raw = frame.local(point);
  const distances: Record<StairWall, number> = { START: Math.abs(raw.a), FAR: Math.abs(raw.a - frame.length), FIRST: Math.abs(raw.c), OTHER: Math.abs(raw.c - frame.across) };
  const wall = (Object.keys(distances) as StairWall[]).reduce((best, key) => distances[key] < distances[best] ? key : best, "START");
  const alongX = up === "RIGHT" || up === "LEFT";
  const [clearX, clearY] = stair.innerDimensions ?? [frame.length, frame.across];
  const length = alongX ? clearX : clearY;
  const across = alongX ? clearY : clearX;
  return { wall, a: raw.a - (frame.length - length) / 2, c: raw.c - (frame.across - across) / 2, length, across };
}

/**
 * Whether you can step off a stair onto the upper storey, or walk from the floor inside it, at this very point of its
 * edge: across the end of the last flight, beside the floor inside an L or C, or beside the free floor in front of a
 * short flight. Anywhere else on the edge is a drop.
 */
export function stairLevelAt(stair: ResolvedRoom, point: Point): boolean {
  const flight = stair.stair!;
  const { shape, width } = flight;
  const { wall, a, c, across } = onStairEdge(stair, point);
  if (shape === "STRAIGHT") return wall === "FAR";
  if (flight.short) {
    if (wall === "FIRST") return a < freeDepth(flight, "FOOT");
    if (wall === "OTHER") return a < freeDepth(flight, "HEAD");
    if (wall === "START" && freeDepth(flight, "FOOT") > 0) return true;
  }
  if (shape === "U" || shape === "SPIRAL") return wall === "START" && c >= across / 2;
  if (shape === "L") return wall === "OTHER" || wall === "START" && c >= width;
  return wall === "START" && c >= width;
}

/** The points of a stair's edge where `stairLevelAt` may change along a wall: the edges of its flights. */
export function stairEdgeBreaks(stair: ResolvedRoom): Point[] {
  const { shape, width, short } = stair.stair!;
  const frame = stairFrame(stair);
  const alongX = stair.stair!.up === "RIGHT" || stair.stair!.up === "LEFT";
  const [clearX, clearY] = stair.innerDimensions ?? [frame.length, frame.across];
  const across = alongX ? clearY : clearX;
  const length = alongX ? clearX : clearY;
  const beside = short ? [frame.world(short.free + (frame.length - length) / 2, short.flight === "FIRST" ? 0 : frame.across)] : [];
  const at = shape === "U" || shape === "SPIRAL" ? across / 2 : shape === "L" || shape === "C" ? width : undefined;
  // Beside the cells other spaces take, any part of the stair may begin or end.
  const inside = takenCells(stair).length > 0 ? stairUnderside(stair).flatMap(({ box }) => [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.maxY }]) : [];
  return [...at === undefined ? [] : [frame.world(0, at + (frame.across - across) / 2)], ...beside, ...inside];
}

/**
 * Whether a point on a stair's edge (the middle of an opening) reaches its foot, where you step on from the lower
 * storey, or its head, where you step off onto the upper one. An opening in the wall across the end of a flight faces
 * along it; one in the wall along a flight's side reaches it only beside its first or last tread, since further along
 * it opens onto steps already above the floor, or a drop to the one below. The floor inside an L or C is beside both;
 * freeAtStairEnd tells whether the end itself is at a wall.
 */
export function stairReaches(stair: ResolvedRoom, point: Point, end: "FOOT" | "HEAD"): boolean {
  const flight = stair.stair!;
  const { wall, a, c, length, across } = onStairEdge(stair, point);
  const going = flight.going + EPSILON;
  const foot = end === "FOOT";
  // The side of a flight counts beside its first or last tread, and beside the free floor in front of it.
  const beside = freeDepth(flight, end) + going;
  if (flight.shape === "STRAIGHT") {
    if (wall === "START") return foot;
    if (wall === "FAR") return !foot;
    return foot ? a <= going : a >= length - going;
  }
  if (flight.shape === "SPIRAL") return wall === "START" && (foot ? c <= across * 0.6 : c >= across * 0.4);
  if (flight.shape === "U") {
    // An opening across the middle line of the start end serves both flights; the far end is the landing at the turn.
    if (wall === "START") return foot ? c <= across * 0.6 : c >= across * 0.4;
    if (wall === "FAR") return false;
    return (wall === "FIRST") === foot && a <= beside;
  }
  const width = flight.width;
  if (flight.shape === "C") {
    const insideC = a <= length - width + EPSILON && c >= width - EPSILON && c <= across - width + EPSILON;
    if (insideC) return true;
    if (wall === "START") return foot ? c <= width + EPSILON : c >= across - width - EPSILON;
    if (wall === "FAR") return false;
    return (wall === "FIRST") === foot && a <= beside;
  }
  const insideL = a <= length - width + EPSILON && c >= width - EPSILON;
  if (insideL) return true;
  if (foot) return (wall === "START" && c <= width + EPSILON) || (wall === "FIRST" && a <= going);
  return (wall === "OTHER" && a >= length - width - EPSILON) || (wall === "FAR" && c >= across - going);
}

/**
 * How much of a flight's width an opening leaves free at the stair's foot or head, mm: the part of it in the wall
 * across that end. A flight runs right up to that wall, so where it is solid you step on or off sideways, on a single
 * tread, also where the floor inside an L or C lies beside it. An opening made in the wall along the flight's side,
 * with its middle beside the first or last tread, is a way on or off by design: it counts as the whole width.
 */
export function freeAtStairEnd(stair: ResolvedRoom, opening: { start: Point; end: Point }, end: "FOOT" | "HEAD"): number {
  const flight = stair.stair!;
  const { shape, width } = flight;
  const foot = end === "FOOT";
  const middle = onStairEdge(stair, { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 });
  const { wall, a, c, length, across } = middle;
  const [from, to] = [onStairEdge(stair, opening.start), onStairEdge(stair, opening.end)];
  const share = (one: number, other: number, low: number, high: number): number => Math.max(0, Math.min(Math.max(one, other), high) - Math.max(Math.min(one, other), low));
  // The wall across the end, and the flight's stretch of it. Only an L's head is along UP; the others are across it.
  if (shape === "L" && !foot) {
    if (wall === "OTHER") return share(from.a, to.a, length - width, length);
    return wall === "FAR" && c >= across - flight.going - EPSILON ? width : 0;
  }
  // Free floor as deep as the flight is wide is a landing: whatever opens onto it reaches the end, in a C also from
  // the floor inside, which it runs on into.
  const free = freeDepth(flight, end);
  const landing = free > 0 && free + EPSILON >= width;
  if (wall === (shape === "STRAIGHT" && !foot ? "FAR" : "START")) {
    const wide = landing && shape === "C" ? across - width : width;
    const [low, high] = shape === "STRAIGHT" ? [0, across] : foot ? [0, wide] : [across - wide, across];
    return share(from.c, to.c, low, high);
  }
  if (shape === "STRAIGHT") return (wall === "FIRST" || wall === "OTHER") && (foot ? a : length - a) <= flight.going + EPSILON ? width : 0;
  if (wall !== (foot ? "FIRST" : "OTHER")) return 0;
  if (a >= free - EPSILON && a <= free + flight.going + EPSILON) return width;
  return landing ? share(from.a, to.a, 0, free) : 0;
}

/** Whether a point of a stair's edge (the middle of an opening) is beside the free floor in front of its short flight. */
export function besideFreeFloor(stair: ResolvedRoom, point: Point): boolean {
  const flight = stair.stair!;
  if (!flight.short || flight.short.free <= EPSILON) return false;
  const { wall, a, c, across } = onStairEdge(stair, point);
  const first = flight.short.flight === "FIRST";
  if (wall === "START") return first ? c <= flight.width + EPSILON : c >= across - flight.width - EPSILON;
  return wall === (first ? "FIRST" : "OTHER") && a <= flight.short.free + EPSILON;
}

/** Where a stair's foot or head is, in words, for messages. */
export function describeStairEnd(stair: ResolvedRoom, end: "FOOT" | "HEAD"): string {
  const flight = stair.stair!;
  const start = OPPOSITE[flight.up];
  const first = firstSide(flight);
  if (flight.shape === "STRAIGHT") return `the ${end === "FOOT" ? start : flight.up} end`;
  const free = freeDepth(flight, end);
  const inward = free > 0 ? `, ${Math.round(free)}mm in from the wall` : "";
  if (flight.shape === "U" || flight.shape === "SPIRAL") return `the ${start} end of its ${end === "FOOT" ? first : OPPOSITE[first]} half${inward}`;
  if (flight.shape === "C") return `the ${start} end of the flight along its ${end === "FOOT" ? first : OPPOSITE[first]} side${inward}`;
  return end === "FOOT"
    ? `the ${start} end of the flight along its ${first} side`
    : `the ${OPPOSITE[first]} end of the flight along its ${flight.up} side`;
}

export interface StairDrawing {
  /** Tread edges. */
  treads: Array<[Point, Point]>;
  /** Edges where a flight meets the floor inside an L or C, or the other flight of a U: a handrail or a wall. */
  edges: Array<[Point, Point]>;
  /** The walking line from the foot to the head. */
  path: Point[];
  /** The average going, for sizing the arrow. */
  going: number;
}

/** A circular flight with two splayed platforms at the approach wall. The frame mirrors
 * the whole flight for a left turn, including the side used for each landing. */
const SPIRAL_POST = 65;
export function spiralGeometry(stair: ResolvedRoom, inset: number) {
  const frame = stairFrame(stair, inset);
  const { world, length, across } = frame;
  const a = length / 2, c = across / 2, radius = Math.min(a, c);
  const point = (t: number, r: number): Point => {
    const angle = Math.PI * (0.25 + 1.5 * t);
    return world(a - Math.cos(angle) * r, c - Math.sin(angle) * r);
  };
  const count = stair.stair!.risers - 3;
  const inner = (t: number) => point(t, SPIRAL_POST);
  const outer = (t: number) => point(t, radius);
  const walk = (t: number) => point(t, SPIRAL_POST + 2 * (radius - SPIRAL_POST) / 3);
  const steps: Point[][] = [];
  const treads: StairDrawing["treads"] = [];
  const edges: StairDrawing["edges"] = [];
  const path: Point[] = [world(0, c / 2)];
  const rail = [world(0, 0)];
  const end = (t: number, side: number) => [world(0, side), world(0, c), world(a - SPIRAL_POST, c), inner(t), outer(t)];
  steps.push(end(0, 0));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    treads.push([inner(t), outer(t)]);
    path.push(walk(t));
    rail.push(outer(t));
    if (i === count) break;
    const next = (i + 1) / count;
    steps.push([inner(t), outer(t), outer((t + next) / 2), outer(next), inner(next)]);
  }
  steps.push(end(1, across));
  rail.push(world(0, across));
  path.push(world(0, c * 1.5));
  const post = Array.from({ length: 24 }, (_, i) => point(i / 18, SPIRAL_POST));
  for (let i = 1; i < rail.length; i++) edges.push([rail[i - 1]!, rail[i]!]);
  for (let i = 0; i < post.length; i++) edges.push([post[i]!, post[(i + 1) % post.length]!]);
  edges.push([world(0, c), world(a - SPIRAL_POST, c)]);
  return { steps, post, rail, drawing: { edges, path, treads, going: stair.stair!.going } };
}

/** Lines that draw a stair, over its rectangle shrunk by `inset` (the half thickness of its walls). */
export function stairDrawing(stair: ResolvedRoom, inset: number): StairDrawing {
  const flight = stair.stair!;
  if (flight.shape === "SPIRAL") return spiralGeometry(stair, inset).drawing;
  const frame = stairFrame(stair, inset);
  const { length, across, world } = frame;
  const treads: Array<[Point, Point]> = [];
  const edges: Array<[Point, Point]> = [];
  const segment = (a1: number, c1: number, a2: number, c2: number): [Point, Point] => [world(a1, c1), world(a2, c2)];
  const counts = treadsPerFlight(flight, length, across);
  // Winders fan out from the inner corner of the turn, splitting each quarter turn into three steps.
  const fan = (a0: number, c0: number, from: number, to: number, aMax: number, cMin: number, cMax: number): void => {
    for (let step = 1; step < 3 * (to - from) / 90; step += 1) {
      const angle = ((from + step * 30) * Math.PI) / 180;
      const da = Math.sin(angle);
      const dc = -Math.cos(angle);
      const limits = [
        da > EPSILON ? (aMax - a0) / da : Infinity,
        dc < -EPSILON ? (cMin - c0) / dc : Infinity,
        dc > EPSILON ? (cMax - c0) / dc : Infinity
      ];
      const reach = Math.min(...limits);
      treads.push(segment(a0, c0, a0 + da * reach, c0 + dc * reach));
    }
  };
  let path: Array<[number, number]>;
  let going: number;
  // How far in the first and last flights start and end; there the first or last riser has no wall in front of it.
  const [footAt, headAt] = [freeDepth(flight, "FOOT"), freeDepth(flight, "HEAD")];
  if (flight.shape === "STRAIGHT") {
    const count = counts[0]!;
    going = length / count;
    for (let step = 1; step < count; step += 1) treads.push(segment(going * step, 0, going * step, across));
    path = [[going / 2, across / 2], [length - going / 2, across / 2]];
  } else if (flight.shape === "U") {
    const turn = across / 2;
    const run = length - turn;
    const [first, second] = counts as [number, number];
    const firstGoing = (run - footAt) / first;
    const secondGoing = (run - headAt) / second;
    going = (firstGoing + secondGoing) / 2;
    edges.push(segment(0, across / 2, run, across / 2));
    treads.push(segment(run, 0, run, across));
    for (let step = footAt > 0 ? 0 : 1; step < first; step += 1) treads.push(segment(footAt + firstGoing * step, 0, footAt + firstGoing * step, across / 2));
    for (let step = headAt > 0 ? 0 : 1; step < second; step += 1) treads.push(segment(headAt + secondGoing * step, across / 2, headAt + secondGoing * step, across));
    if (flight.winders > 0) fan(run, across / 2, 0, 180, length, 0, across);
    path = [[footAt + firstGoing / 2, across / 4], [run + turn / 2, across / 4], [run + turn / 2, across * 3 / 4], [headAt + secondGoing / 2, across * 3 / 4]];
  } else if (flight.shape === "C") {
    const width = Math.min(flight.width, (across - EPSILON) / 2, length - EPSILON);
    const [first, second, third] = counts as [number, number, number];
    const sideRun = length - width;
    const middleRun = across - 2 * width;
    const firstGoing = (sideRun - footAt) / first;
    const secondGoing = middleRun / second;
    const thirdGoing = (sideRun - headAt) / third;
    going = (firstGoing + secondGoing + thirdGoing) / 3;
    const far = across - width;
    edges.push(segment(footAt, width, sideRun, width), segment(sideRun, width, sideRun, far), segment(sideRun, far, headAt, far));
    // First flight toward UP, then its step onto the first turn.
    for (let step = footAt > 0 ? 0 : 1; step <= first; step += 1) treads.push(segment(footAt + firstGoing * step, 0, footAt + firstGoing * step, width));
    // Second flight across the UP end, from the first turn to the second.
    treads.push(segment(sideRun, width, length, width));
    for (let step = 1; step < second; step += 1) treads.push(segment(sideRun, width + secondGoing * step, length, width + secondGoing * step));
    treads.push(segment(sideRun, far, length, far));
    // Third flight back along the other side, to the head.
    treads.push(segment(sideRun, far, sideRun, across));
    for (let step = 1; step < third + (headAt > 0 ? 1 : 0); step += 1) treads.push(segment(sideRun - thirdGoing * step, far, sideRun - thirdGoing * step, across));
    if (flight.winders > 0) {
      fan(sideRun, width, 0, 90, length, 0, width);
      fan(sideRun, far, 90, 180, length, far, across);
    }
    path = [[footAt + firstGoing / 2, width / 2], [length - width / 2, width / 2], [length - width / 2, across - width / 2], [headAt + thirdGoing / 2, across - width / 2]];
  } else {
    const width = Math.min(flight.width, across - EPSILON, length - EPSILON);
    const [first, second] = counts as [number, number];
    const firstRun = length - width;
    const secondRun = across - width;
    const firstGoing = firstRun / first;
    const secondGoing = secondRun / second;
    going = (firstGoing + secondGoing) / 2;
    edges.push(segment(0, width, firstRun, width), segment(firstRun, width, firstRun, across));
    for (let step = 1; step <= first; step += 1) treads.push(segment(firstGoing * step, 0, firstGoing * step, width));
    treads.push(segment(firstRun, width, length, width));
    for (let step = 1; step < second; step += 1) treads.push(segment(firstRun, width + secondGoing * step, length, width + secondGoing * step));
    if (flight.winders > 0) fan(firstRun, width, 0, 90, length, 0, width);
    path = [[firstGoing / 2, width / 2], [length - width / 2, width / 2], [length - width / 2, across - secondGoing / 2]];
  }
  return { treads, edges, path: path.map(([a, c]) => world(a, c)), going };
}

/**
 * The underside of one part of a stair, a flight or a turn, over its rectangle of the plan: how high it is above the
 * floor the stair starts from. Under a flight it slopes, evenly from `low` to `high` toward the side `toward`; under a
 * turn it is level.
 */
export interface StairUnderside {
  part: "FLIGHT" | "TURN";
  /** Which flight or turn it is, from the foot: 1 for the first flight, and for the first turn. */
  number: number;
  /** Its rectangle, reaching to the stair's grid rectangle where the part ends at its walls. */
  box: { minX: number; maxX: number; minY: number; maxY: number };
  low: number;
  high: number;
  toward?: WallSide;
  /**
   * Where the slope starts and ends, along the axis of `toward`: `low` at the first and `high` at the second. Under a
   * first flight it starts where the underside comes out of the floor, past the flight's foot.
   */
  span?: [number, number];
  /** Where the flight itself starts and ends along that axis: at its foot and its head. */
  run?: [number, number];
}

/**
 * The underside of every flight and turn of a stair laid out (layOutFlights), in walking order. A flight's runs
 * STAIR_DEPTH below the line through its nosings, a landing's STAIR_DEPTH below its top, and a turn of winders is as low
 * as its lowest step in each quarter. The floor inside an L or C has none. A first flight's comes out of the floor a
 * little way up it, and is level with the floor before that; with `through`, for a stair over another one's well, it goes
 * on below the floor the stair starts from.
 */
export function stairUnderside(stair: ResolvedRoom, through = false): StairUnderside[] {
  const flight = stair.stair!;
  if (flight.shape === "SPIRAL" || flight.risers === 0 || !stair.innerDimensions) return [];
  const frame = stairFrame(stair);
  const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
  const [length, across] = alongX ? stair.innerDimensions : [stair.innerDimensions[1], stair.innerDimensions[0]];
  const [insetA, insetC] = [(frame.length - length) / 2, (frame.across - across) / 2];
  const first = firstSide(flight);
  const parts: StairUnderside[] = [];
  let step = 0;
  const count = { FLIGHT: 0, TURN: 0 };
  /** A rectangle in the clear local coordinates, out to the walls' grid lines where it reaches them. */
  const place = (a0: number, a1: number, c0: number, c1: number): StairUnderside["box"] => {
    const out = (value: number, size: number, inset: number): number => value <= EPSILON ? 0 : value >= size - EPSILON ? size + 2 * inset : value + inset;
    const p = frame.world(out(a0, length, insetA), out(c0, across, insetC));
    const q = frame.world(out(a1, length, insetA), out(c1, across, insetC));
    return { minX: Math.min(p.x, q.x), maxX: Math.max(p.x, q.x), minY: Math.min(p.y, q.y), maxY: Math.max(p.y, q.y) };
  };
  const climb = (treads: number, box: [number, number, number, number], toward: WallSide): void => {
    const [a0, a1, c0, c1] = box;
    const p = frame.world(a0 + insetA, c0 + insetC);
    const q = frame.world(a1 + insetA, c1 + insetC);
    const [from, to] = toward === "LEFT" || toward === "RIGHT" ? [p.x, q.x] : [p.y, q.y];
    const ascending = toward === "RIGHT" || toward === "TOP";
    const span: [number, number] = ascending ? [Math.min(from, to), Math.max(from, to)] : [Math.max(from, to), Math.min(from, to)];
    parts.push({ part: "FLIGHT", number: count.FLIGHT += 1, box: place(...box), low: (step + 1) * flight.riser - STAIR_DEPTH, high: (step + 1 + treads) * flight.riser - STAIR_DEPTH, toward, span, run: span });
    step += treads;
  };
  const turn = (box: [number, number, number, number], steps: number): void => {
    const height = (step + 1) * flight.riser - STAIR_DEPTH;
    parts.push({ part: "TURN", number: count.TURN, box: place(...box), low: height, high: height });
    step += steps;
  };
  const counts = treadsPerFlight(flight, length, across);
  const up = flight.up;
  const quarter = flight.winders > 0 ? 3 : 1;
  const [footAt, headAt] = [freeDepth(flight, "FOOT"), freeDepth(flight, "HEAD")];
  if (flight.shape === "STRAIGHT") {
    climb(counts[0]!, [0, length, 0, across], up);
  } else if (flight.shape === "U") {
    const run = length - across / 2;
    climb(counts[0]!, [footAt, run, 0, across / 2], up);
    count.TURN += 1;
    if (flight.winders > 0) {
      turn([run, length, 0, across / 2], quarter);
      turn([run, length, across / 2, across], quarter);
    } else turn([run, length, 0, across], 1);
    climb(counts[1]!, [headAt, run, across / 2, across], OPPOSITE[up]);
  } else {
    const width = flight.width;
    const run = length - width;
    const far = flight.shape === "C" ? across - width : across;
    climb(counts[0]!, [footAt, run, 0, width], up);
    count.TURN += 1;
    turn([run, length, 0, width], quarter);
    climb(counts[1]!, [run, length, width, far], OPPOSITE[first]);
    if (flight.shape === "C") {
      count.TURN += 1;
      turn([run, length, far, across], quarter);
      climb(counts[2]!, [headAt, run, far, across], OPPOSITE[up]);
    }
  }
  return through ? parts : parts.map(outOfFloor);
}

/** An underside from where it comes out of the floor: the slope keeps its pitch, and starts further on. */
function outOfFloor(part: StairUnderside): StairUnderside {
  if (part.low >= 0) return part;
  if (part.high <= 0 || !part.span) return { ...part, low: 0, high: Math.max(0, part.high) };
  const [from, to] = part.span;
  return { ...part, low: 0, span: [from + (to - from) * -part.low / (part.high - part.low), to] };
}

type Box = StairUnderside["box"];

/**
 * The floor a stair leaves free in its rectangle, on both storeys: inside an L or C, and in front of a short flight.
 * As the undersides beside it, it reaches out to the grid lines the stair's walls stand on; `clear` stops at the walls.
 */
export function freeFloors(stair: ResolvedRoom, clear = false): Box[] {
  const flight = stair.stair!;
  if (!stair.innerDimensions) return [];
  const frame = stairFrame(stair);
  const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
  const [length, across] = alongX ? stair.innerDimensions : [stair.innerDimensions[1], stair.innerDimensions[0]];
  const [insetA, insetC] = [(frame.length - length) / 2, (frame.across - across) / 2];
  const { width } = flight;
  const [footAt, headAt] = [freeDepth(flight, "FOOT"), freeDepth(flight, "HEAD")];
  const floors: Array<[number, number, number, number]> = [
    ...flight.shape === "L" ? [[0, length - width, width, across] as [number, number, number, number]] : flight.shape === "C" ? [[0, length - width, width, across - width] as [number, number, number, number]] : [],
    ...footAt > EPSILON ? [[0, footAt, 0, width] as [number, number, number, number]] : [],
    ...headAt > EPSILON ? [[0, headAt, across - width, across] as [number, number, number, number]] : []
  ];
  const out = (value: number, size: number, inset: number): number => clear ? value + inset : value <= EPSILON ? 0 : value >= size - EPSILON ? size + 2 * inset : value + inset;
  return floors.filter(([a0, a1, c0, c1]) => a1 - a0 > EPSILON && c1 - c0 > EPSILON).map(([a0, a1, c0, c1]) => {
    const p = frame.world(out(a0, length, insetA), out(c0, across, insetC));
    const q = frame.world(out(a1, length, insetA), out(c1, across, insetC));
    return { minX: Math.min(p.x, q.x), maxX: Math.max(p.x, q.x), minY: Math.min(p.y, q.y), maxY: Math.max(p.y, q.y) };
  });
}

/** The floor a stair leaves free, in words: "inside the L", "in front of its first flight"; undefined when it leaves none. */
export function describeFreeFloor(stair: ResolvedRoom): string | undefined {
  const { shape, short } = stair.stair!;
  const front = short && short.free > EPSILON ? `in front of its ${short.flight.toLowerCase()} flight` : undefined;
  const inside = shape === "L" || shape === "C" ? `inside the ${shape}` : undefined;
  return [inside, front].filter((part) => part !== undefined).join(" and ") || undefined;
}

/** How high a part of a stair's underside is over a point of its box, mm. */
export function undersideAt(part: StairUnderside, point: Point): number {
  if (!part.toward || !part.span) return part.low;
  const value = part.toward === "LEFT" || part.toward === "RIGHT" ? point.x : point.y;
  const share = (value - part.span[0]) / (part.span[1] - part.span[0]);
  return part.low + (part.high - part.low) * Math.min(1, Math.max(0, share));
}

/** The part of an underside's box at least `height` above the floor, or undefined when none is. */
export function undersideAbove(part: StairUnderside, height: number): Box | undefined {
  if (part.low >= height - EPSILON) return part.box;
  if (part.high < height + EPSILON || !part.toward || !part.span) return undefined;
  const at = part.span[0] + (part.span[1] - part.span[0]) * (height - part.low) / (part.high - part.low);
  return {
    ...part.box,
    ...(part.toward === "RIGHT" ? { minX: at } : part.toward === "LEFT" ? { maxX: at } : part.toward === "TOP" ? { minY: at } : { maxY: at })
  };
}

/** The cells of a stair's rectangle that other spaces of its storey take: under it where it starts, over it where it ends. */
export function takenCells(stair: Pick<ResolvedRoom, "under" | "given">): NonNullable<ResolvedRoom["under"]> {
  return stair.under ?? stair.given ?? [];
}

/** Whether a grid cell of a stair's rectangle is another space's (`takenCells`). */
export function givenUp(stair: Pick<ResolvedRoom, "under" | "given">, xIndex: number, yIndex: number): boolean {
  return takenCells(stair).some(({ x, y }) => x[0] <= xIndex && x[1] > xIndex && y[0] <= yIndex && y[1] > yIndex);
}

/**
 * Whether a wall stands inside a stair's rectangle: between a room that takes some of its cells and the
 * rest of the stair (stairBeside tells what is behind it).
 */
export function wallInStair(stair: ResolvedRoom, wall: { start: Point; end: Point }): boolean {
  const { minX, maxX, minY, maxY } = stair.bounds;
  const [x, y] = [(wall.start.x + wall.end.x) / 2, (wall.start.y + wall.end.y) / 2];
  return x > minX + EPSILON && x < maxX - EPSILON && y > minY + EPSILON && y < maxY - EPSILON;
}

/**
 * What is on the stair's side of a wall inside its rectangle, between the stair and a space that takes some of its
 * cells: its STEPS, their side or a drop, which nobody goes through to; the FLOOR it keeps, inside an L or C or in front
 * of a short flight; or its END, the foot on the storey it starts from and the head on the other. For an opening
 * (`doorway`) the END is also beside the first or last tread, as in the stair's outer walls. Undefined for any other wall.
 */
export function stairBeside(stair: ResolvedRoom, wall: { start: Point; end: Point }, doorway = false): "STEPS" | "FLOOR" | "END" | undefined {
  const flight = stair.stair;
  if (!flight || !wallInStair(stair, wall)) return undefined;
  const upright = Math.abs(wall.start.x - wall.end.x) <= EPSILON;
  const middle = { x: (wall.start.x + wall.end.x) / 2, y: (wall.start.y + wall.end.y) / 2 };
  const within = ({ x, y }: Point, { minX, maxX, minY, maxY }: Box): boolean => x > minX - EPSILON && x < maxX + EPSILON && y > minY - EPSILON && y < maxY + EPSILON;
  // A step's depth or so past the wall, so that a strip of floor left between the wall and the first tread is no floor.
  const beyond = ([[1, upright ? "RIGHT" : "TOP"], [-1, upright ? "LEFT" : "BOTTOM"]] as const)
    .map(([sign, way]) => ({ way: way as WallSide, point: upright ? { x: middle.x + sign * STAIR_DEPTH, y: middle.y } : { x: middle.x, y: middle.y + sign * STAIR_DEPTH } }))
    .filter(({ point }) => !takenCells(stair).some(({ bounds }) => within(point, bounds)));
  let found: "STEPS" | "FLOOR" | undefined;
  for (const { way, point } of beyond) {
    const part = stairUnderside(stair).find(({ box }) => within(point, box));
    if (!part) {
      found ??= "FLOOR";
      continue;
    }
    found = "STEPS";
    if (part.part !== "FLIGHT" || !part.run || !part.toward) continue;
    const foot = flight.part === "BOTTOM";
    if (part.number !== (foot ? 1 : flight.flights)) continue;
    const along = part.toward === "TOP" || part.toward === "BOTTOM" ? middle.y : middle.x;
    const away = Math.abs(along - part.run[foot ? 0 : 1]);
    if (way === (foot ? part.toward : OPPOSITE[part.toward]) ? away <= STAIR_DEPTH : doorway && upright === (part.toward === "TOP" || part.toward === "BOTTOM") && away <= flight.going + EPSILON) return "END";
  }
  return found;
}

/** Whether an opening reaches a stair's foot or head (stairReaches), also from a space that takes some of its cells. */
export function openingReaches(stair: ResolvedRoom, opening: { start: Point; end: Point }, end: "FOOT" | "HEAD"): boolean {
  const flight = stair.stair!;
  const beside = stairBeside(stair, opening, true);
  if (beside === undefined) return stairReaches(stair, { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 }, end);
  if (beside === "STEPS" || (end === "FOOT") !== (flight.part === "BOTTOM")) return false;
  // In a U the floor in front of the other flight is no way to this one.
  return beside === "END" || flight.shape !== "U" || freeDepth(flight, end) > 0;
}

/** How much of a flight's width an opening leaves free at the stair's foot or head (freeAtStairEnd), also from a space that takes some of its cells. */
export function freeAtEnd(stair: ResolvedRoom, opening: { start: Point; end: Point }, end: "FOOT" | "HEAD"): number {
  if (stairBeside(stair, opening, true) === undefined) return freeAtStairEnd(stair, opening, end);
  if (!openingReaches(stair, opening, end)) return 0;
  const flight = stair.stair!;
  const parts = stairUnderside(stair).filter(({ part }) => part === "FLIGHT");
  const { box, toward } = end === "FOOT" ? parts[0]! : parts.at(-1)!;
  const upright = Math.abs(opening.start.x - opening.end.x) <= EPSILON;
  const landing = freeDepth(flight, end) + EPSILON >= flight.width;
  // Along the flight: beside its first or last tread, or onto the floor beside it, which is a landing only in front of it.
  if (upright === (toward === "TOP" || toward === "BOTTOM")) return landing || stairBeside(stair, opening, true) === "END" ? flight.width : 0;
  const [from, to] = upright ? [opening.start.y, opening.end.y] : [opening.start.x, opening.end.x];
  const [low, high] = upright ? [box.minY, box.maxY] : [box.minX, box.maxX];
  const share = Math.max(0, Math.min(Math.max(from, to), high) - Math.max(Math.min(from, to), low));
  return landing && flight.shape === "C" ? flight.width : Math.min(flight.width, share);
}

/**
 * Whether an opening in a wall inside a stair's rectangle, to a space that takes some of its cells, is a way onto the
 * stair: at its foot or head, or onto the floor it keeps when that space has another way in. The door of a cupboard on
 * the floor inside an L is none. True for an opening in any other wall.
 */
export function wayOntoStair(plan: { connections: ReadonlyArray<{ rooms: readonly string[] }>; rooms: ReadonlyArray<{ name: string; compound: string }> }, stair: ResolvedRoom, opening: { start: Point; end: Point }, rooms: readonly string[]): boolean {
  const beside = stairBeside(stair, opening, true);
  if (beside !== "FLOOR") return beside !== "STEPS";
  const own = new Set(plan.rooms.filter(({ name, compound }) => rooms.some((room) => room !== stair.name && (room === name || room === compound))).map(({ compound }) => compound));
  const members = new Set(plan.rooms.filter(({ compound }) => own.has(compound)).map(({ name }) => name));
  return plan.connections.some((connection) => connection.rooms.some((room) => members.has(room)) && !connection.rooms.includes(stair.name));
}

/**
 * How far over a stair's steps a floor of the storey above may reach: the rectangles, out to the grid lines a room's
 * walls may stand on, where every step has `height` or more up to that floor's underside. `wall` is half the thickness of
 * a wall there, which stands over the steps past its grid line, and `floor` that floor's thickness.
 */
export function clearOver(stair: ResolvedRoom, height: number, wall: number, floor = SLAB_THICKNESS): Box[] {
  const flight = stair.stair!;
  const highest = Math.floor((flight.rise - floor - height) / flight.riser + EPSILON);
  if (highest < 1 || !stair.innerDimensions) return [];
  const [clearX, clearY] = stair.innerDimensions;
  const counts = treadsPerFlight(flight, ...(flight.up === "RIGHT" || flight.up === "LEFT" ? [clearX, clearY] : [clearY, clearX]) as [number, number]);
  const { bounds } = stair;
  // A wall on a flight's edge may stand to either side of it, but its floor ends over the last step high enough.
  const grown = (box: Box): Box => ({ minX: Math.max(bounds.minX, box.minX - wall), maxX: Math.min(bounds.maxX, box.maxX + wall), minY: Math.max(bounds.minY, box.minY - wall), maxY: Math.min(bounds.maxY, box.maxY + wall) });
  const boxes: Box[] = [];
  let below = 0;
  for (const part of stairUnderside(stair)) {
    if (part.part === "TURN") {
      below += flight.winders > 0 ? 3 : 1;
      if (below > highest) break;
      boxes.push(grown(part.box));
      continue;
    }
    const treads = counts[part.number - 1]!;
    const over = Math.min(treads, highest - below);
    if (over < 1) break;
    const [from, to] = part.run!;
    const at = from + (to - from) * over / treads;
    const box = grown(part.box);
    if (over < treads) box[part.toward === "RIGHT" ? "maxX" : part.toward === "LEFT" ? "minX" : part.toward === "TOP" ? "maxY" : "minY"] = at - Math.sign(to - from) * wall;
    boxes.push(box);
    if (over < treads) break;
    below += treads;
  }
  return boxes;
}

/** The least height left over the steps of a stair in a box, up to the underside of the floor above, mm; with none there, up from the floor below. */
export function heightOver(stair: ResolvedRoom, box: Box, floor = SLAB_THICKNESS): number {
  const flight = stair.stair!;
  const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
  const [clearX, clearY] = stair.innerDimensions!;
  const counts = treadsPerFlight(flight, alongX ? clearX : clearY, alongX ? clearY : clearX);
  let [below, highest] = [0, 0];
  for (const { part, number, box: whole, run, toward } of stairUnderside(stair)) {
    const steps = part === "FLIGHT" ? counts[number - 1]! : flight.winders > 0 ? 3 : 1;
    const [minX, maxX, minY, maxY] = [Math.max(whole.minX, box.minX), Math.min(whole.maxX, box.maxX), Math.max(whole.minY, box.minY), Math.min(whole.maxY, box.maxY)];
    if (maxX - minX > 1 && maxY - minY > 1) {
      // The furthest step up the flight in the box.
      const end = toward === "RIGHT" ? maxX : toward === "LEFT" ? minX : toward === "TOP" ? maxY : minY;
      const share = run ? Math.min(1, Math.max(0, (end - run[0]) / (run[1] - run[0]))) : 1;
      highest = Math.max(highest, below + Math.max(1, Math.ceil(share * steps - 1e-3)));
    }
    below += steps;
  }
  return flight.rise - floor - highest * flight.riser;
}
