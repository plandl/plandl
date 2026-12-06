import { STAIR_MAX_RISER, STAIR_MIN_GOING, STAIR_MIN_RISER, STAIR_STRIDE } from "./defaults.js";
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
export function layOutFlights(flight: ResolvedStairFlight, length: number, across: number, requestedWidth?: number): void {
  if (flight.shape === "STRAIGHT") {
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

/** Straight treads in all flights: risers less one, less the steps taken in the turns. */
export function straightTreads(flight: ResolvedStairFlight): number {
  return Math.max(1, flight.risers - 1 - turnSteps(flight));
}

/** Straight treads in each flight, first flight first, shared in proportion to the flights' lengths. */
export function treadsPerFlight(flight: ResolvedStairFlight, length: number, across: number): number[] {
  const total = straightTreads(flight);
  if (flight.shape === "STRAIGHT") return [total];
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

/**
 * Whether a point on a stair's edge (the middle of an opening) reaches its foot, where you step on from the lower
 * storey, or its head, where you step off onto the upper one. An opening in the wall across the end of a flight faces
 * along it; one in the wall along a flight's side reaches it only beside its first or last tread, since further along
 * it opens onto steps already above the floor, or a drop to the one below. The floor inside an L or C reaches both.
 */
export function stairReaches(stair: ResolvedRoom, point: Point, end: "FOOT" | "HEAD"): boolean {
  const flight = stair.stair!;
  const frame = stairFrame(stair);
  const raw = frame.local(point);
  // Which wall the point is in: the end the stair starts from, the far end, the first flight's side, or the other side.
  const distances = { START: Math.abs(raw.a), FAR: Math.abs(raw.a - frame.length), FIRST: Math.abs(raw.c), OTHER: Math.abs(raw.c - frame.across) };
  const wall = (Object.keys(distances) as Array<keyof typeof distances>).reduce((best, key) => distances[key] < distances[best] ? key : best, "START");
  // Positions on the clear rectangle inside the walls, where the flights are laid out.
  const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
  const [clearX, clearY] = stair.innerDimensions ?? [frame.length, frame.across];
  const length = alongX ? clearX : clearY;
  const across = alongX ? clearY : clearX;
  const a = raw.a - (frame.length - length) / 2;
  const c = raw.c - (frame.across - across) / 2;
  const going = flight.going + EPSILON;
  const foot = end === "FOOT";
  if (flight.shape === "STRAIGHT") {
    if (wall === "START") return foot;
    if (wall === "FAR") return !foot;
    return foot ? a <= going : a >= length - going;
  }
  if (flight.shape === "U") {
    // An opening across the middle line of the start end serves both flights; the far end is the landing at the turn.
    if (wall === "START") return foot ? c <= across * 0.6 : c >= across * 0.4;
    if (wall === "FAR") return false;
    return (wall === "FIRST") === foot && a <= going;
  }
  const width = flight.width;
  if (flight.shape === "C") {
    const insideC = a <= length - width + EPSILON && c >= width - EPSILON && c <= across - width + EPSILON;
    if (insideC) return true;
    if (wall === "START") return foot ? c <= width + EPSILON : c >= across - width - EPSILON;
    if (wall === "FAR") return false;
    return (wall === "FIRST") === foot && a <= going;
  }
  const insideL = a <= length - width + EPSILON && c >= width - EPSILON;
  if (insideL) return true;
  if (foot) return (wall === "START" && c <= width + EPSILON) || (wall === "FIRST" && a <= going);
  return (wall === "OTHER" && a >= length - width - EPSILON) || (wall === "FAR" && c >= across - going);
}

/** Where a stair's foot or head is, in words, for messages. */
export function describeStairEnd(stair: ResolvedRoom, end: "FOOT" | "HEAD"): string {
  const flight = stair.stair!;
  const start = OPPOSITE[flight.up];
  const first = firstSide(flight);
  if (flight.shape === "STRAIGHT") return `the ${end === "FOOT" ? start : flight.up} end`;
  if (flight.shape === "U") return `the ${start} end of its ${end === "FOOT" ? first : OPPOSITE[first]} half`;
  if (flight.shape === "C") return `the ${start} end of the flight along its ${end === "FOOT" ? first : OPPOSITE[first]} side, or the floor inside the C`;
  return end === "FOOT"
    ? `the ${start} end of the flight along its ${first} side, or the floor inside the L`
    : `the ${OPPOSITE[first]} end of the flight along its ${flight.up} side, or the floor inside the L`;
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

/** Lines that draw a stair, over its rectangle shrunk by `inset` (the half thickness of its walls). */
export function stairDrawing(stair: ResolvedRoom, inset: number): StairDrawing {
  const flight = stair.stair!;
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
  if (flight.shape === "STRAIGHT") {
    const count = counts[0]!;
    going = length / count;
    for (let step = 1; step < count; step += 1) treads.push(segment(going * step, 0, going * step, across));
    path = [[going / 2, across / 2], [length - going / 2, across / 2]];
  } else if (flight.shape === "U") {
    const turn = across / 2;
    const run = length - turn;
    const [first, second] = counts as [number, number];
    const firstGoing = run / first;
    const secondGoing = run / second;
    going = (firstGoing + secondGoing) / 2;
    edges.push(segment(0, across / 2, run, across / 2));
    treads.push(segment(run, 0, run, across));
    for (let step = 1; step < first; step += 1) treads.push(segment(firstGoing * step, 0, firstGoing * step, across / 2));
    for (let step = 1; step < second; step += 1) treads.push(segment(secondGoing * step, across / 2, secondGoing * step, across));
    if (flight.winders > 0) fan(run, across / 2, 0, 180, length, 0, across);
    path = [[firstGoing / 2, across / 4], [run + turn / 2, across / 4], [run + turn / 2, across * 3 / 4], [secondGoing / 2, across * 3 / 4]];
  } else if (flight.shape === "C") {
    const width = Math.min(flight.width, (across - EPSILON) / 2, length - EPSILON);
    const [first, second, third] = counts as [number, number, number];
    const sideRun = length - width;
    const middleRun = across - 2 * width;
    const firstGoing = sideRun / first;
    const secondGoing = middleRun / second;
    const thirdGoing = sideRun / third;
    going = (firstGoing + secondGoing + thirdGoing) / 3;
    const far = across - width;
    edges.push(segment(0, width, sideRun, width), segment(sideRun, width, sideRun, far), segment(sideRun, far, 0, far));
    // First flight toward UP, then its step onto the first turn.
    for (let step = 1; step <= first; step += 1) treads.push(segment(firstGoing * step, 0, firstGoing * step, width));
    // Second flight across the UP end, from the first turn to the second.
    treads.push(segment(sideRun, width, length, width));
    for (let step = 1; step < second; step += 1) treads.push(segment(sideRun, width + secondGoing * step, length, width + secondGoing * step));
    treads.push(segment(sideRun, far, length, far));
    // Third flight back along the other side, to the head.
    treads.push(segment(sideRun, far, sideRun, across));
    for (let step = 1; step < third; step += 1) treads.push(segment(sideRun - thirdGoing * step, far, sideRun - thirdGoing * step, across));
    if (flight.winders > 0) {
      fan(sideRun, width, 0, 90, length, 0, width);
      fan(sideRun, far, 90, 180, length, far, across);
    }
    path = [[firstGoing / 2, width / 2], [length - width / 2, width / 2], [length - width / 2, across - width / 2], [thirdGoing / 2, across - width / 2]];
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
