import { HEADROOM_STANDING, STAIR_DEPTH } from "./defaults.js";
import { clipConvex, rectangle } from "./polygons.js";
import { describeStairEnd, freeDepth, freeFloors, layOutFlights, stairFrame, stairUnderside, treadsPerFlight, undersideAt } from "./stairs.js";
import type { StairUnderside } from "./stairs.js";
import type { Point, ResolvedGrid, ResolvedPlan, ResolvedRoom, ResolvedWall, StairClaim } from "./types.js";

// A stair over a stair. On a storey between two others, the stair going up may take the cells of the one that arrives
// there, as stairwells are usually built: the lower one's well is under the upper one's flights. Nothing marks it but
// the cells of the two. It takes HEADROOM_STANDING between the steps of the lower stair and the underside of the upper
// one everywhere, measured up from the line through the nosings as building codes do, and a floor for whoever steps off
// the one and onto the other.
//
// Both spaces keep all their cells. On the storey between, a wall beside them names one of the two in `rooms`, the well,
// and the other in `stacked`.

type Box = StairUnderside["box"];

/** Less than this in either direction, mm, two parts of stairs that touch do not overlap. */
const SLIVER = 20;

const EPSILON = 1e-6;
const corners = ({ minX, maxX, minY, maxY }: Box): Point[] => rectangle(minX, minY, maxX, maxY);
const slim = (polygon: readonly Point[]): boolean => polygon.length < 3 || (["x", "y"] as const).some((axis) => Math.max(...polygon.map((point) => point[axis])) - Math.min(...polygon.map((point) => point[axis])) < SLIVER);

type Sides = Pick<ResolvedWall, "rooms" | "stacked">;

/** The spaces on both sides of a wall: also the second of two stairs in the same cells. */
export function wallRooms(wall: Sides): readonly string[] {
  return wall.stacked ? wall.rooms.flatMap((room) => wall.stacked![room] ? [room, wall.stacked![room]] : [room]) : wall.rooms;
}

/** A wall as one of the spaces beside it sees it: `rooms` names that one, not the other stair in its cells. */
export function wallFrom<T extends Sides>(wall: T, own: (room: string) => boolean): T {
  if (!wall.stacked || wall.rooms.some(own)) return wall;
  const swapped = wall.rooms.find((room) => wall.stacked![room] !== undefined && own(wall.stacked![room]));
  if (swapped === undefined) return wall;
  const { [swapped]: up, ...rest } = wall.stacked;
  return { ...wall, rooms: wall.rooms.map((room) => room === swapped ? up! : room), stacked: { ...rest, [up!]: swapped } };
}

/** What is across a wall from a space, `own` its members: both stairs, where two are in the same cells. */
export function acrossWall(wall: Sides, own: (room: string) => boolean): string[] {
  const { rooms, stacked } = wallFrom(wall, own);
  return rooms.filter((room) => !own(room)).flatMap((room) => stacked?.[room] ? [room, stacked[room]] : [room]);
}

/** The other stairs in the same cells of a storey as this one, with those cells. */
export function stackedWith(plan: Pick<ResolvedPlan, "stairs">, stair: ResolvedRoom): Array<{ stair: ResolvedRoom; bounds: Box }> {
  return (stair.stacked ?? []).flatMap(({ room, bounds }) => {
    const other = plan.stairs.find((candidate) => candidate.name === room && candidate.storey === stair.storey);
    return other ? [{ stair: other, bounds }] : [];
  });
}

/** Three steps of 30 degrees in each quarter turn, as sectors round the turn's inner corner. */
function winders(stair: ResolvedRoom, parts: readonly StairUnderside[]): Array<{ polygon: Point[]; step: number; turn: number }> {
  const flight = stair.stair!;
  if (flight.winders === 0) return [];
  const frame = stairFrame(stair);
  const middle = frame.across / 2;
  let turns = 0;
  return parts.flatMap(({ part, box }) => {
    if (part !== "TURN") return [];
    const local = corners(box).map(frame.local);
    const [a0, c] = [Math.min(...local.map(({ a }) => a)), local.map((point) => point.c)];
    const [c0, c1] = [Math.min(...c), Math.max(...c)];
    // The first quarter turns round its high corner, the second round its low one.
    const second = turns === 1;
    const at = { x: a0, y: second ? c0 : c1 };
    const turn = turns;
    turns += 1;
    const reach = 4 * Math.max(frame.length, frame.across, middle);
    const ray = (degrees: number): Point => {
      const angle = (degrees + (second ? 90 : 0)) * Math.PI / 180;
      return { x: at.x + Math.sin(angle) * reach, y: at.y - Math.cos(angle) * reach };
    };
    const square = local.map(({ a, c: across }) => ({ x: a, y: across }));
    return [0, 1, 2].map((step) => ({ polygon: clipConvex(square, [at, ray(30 * step), ray(30 * (step + 1))]).map(({ x, y }) => frame.world(x, y)), step, turn }));
  });
}

/** Convex pieces of a stair in plan, each with a height that is level or slopes evenly over it. */
interface Slope {
  polygon: Point[];
  height: (point: Point) => number;
  /** Which step it is, for a winder, a landing; for a flight, the first of its steps. */
  part: StairUnderside;
}

/**
 * The underside of each part of a stair as the 3D view builds it over another stair: under winders it follows each of
 * them, STAIR_DEPTH below its top. Below the floor it starts from it goes on down: there is no floor there.
 */
function undersides(stair: ResolvedRoom): Slope[] {
  const flight = stair.stair!;
  const parts = stairUnderside(stair, true);
  const fans = winders(stair, parts);
  let turns = 0;
  return parts.flatMap((part): Slope[] => {
    if (part.part === "FLIGHT" || flight.winders === 0) return [{ polygon: corners(part.box), height: (point) => undersideAt(part, point), part }];
    const turn = turns;
    turns += 1;
    return fans.filter((fan) => fan.turn === turn).map(({ polygon, step }) => ({ polygon, height: () => part.low + step * flight.riser, part }));
  });
}

/** The line through a stair's nosings, and the tops of its landings and winders: what headroom is measured up from. */
function walked(stair: ResolvedRoom): Slope[] {
  return undersides(stair).map((slope) => ({ ...slope, height: (point) => slope.height(point) + STAIR_DEPTH }));
}

/** Where two stairs in the same cells come closest: the height left between them, over the lower one's step there. */
interface Closest {
  left: number;
  at: Point;
  /** How high the step is over the floor the lower stair starts from. */
  height: number;
}

function closest(lower: ResolvedRoom, upper: ResolvedRoom): Closest | undefined {
  const over = undersides(upper);
  const storey = lower.stair!.rise;
  // Whoever steps off onto the floor in front of a short last flight walks on over it.
  const landing = freeDepth(lower.stair!, "HEAD") > EPSILON ? freeFloors(lower).slice(-1).map((box): Slope => ({ polygon: corners(box), height: () => storey, part: { part: "TURN", number: 1, box, low: storey, high: storey } })) : [];
  let found: Closest | undefined;
  for (const step of [...walked(lower), ...landing]) for (const above of over) {
    const both = clipConvex(step.polygon, above.polygon);
    if (slim(both)) continue;
    for (const at of both) {
      const height = step.height(at);
      const left = storey + above.height(at) - height;
      if (!found || left < found.left) found = { left, at, height };
    }
  }
  return found;
}

const sameCells = (a: ResolvedRoom, b: ResolvedRoom): boolean => a.x[0] === b.x[0] && a.x[1] === b.x[1] && a.y[0] === b.y[0] && a.y[1] === b.y[1];

/** "SHAPE=U UP=TOP TURN=LEFT", as a stair writes it. */
function written(stair: ResolvedRoom, short: { flight: string; length: number } | undefined = stair.stair!.short): string {
  const { shape, up, turn, width } = stair.stair!;
  const wide = shape === "L" || shape === "C" ? ` WIDTH=${Math.round(width)}mm` : "";
  return `${shape === "STRAIGHT" ? "" : `SHAPE=${shape} `}UP=${up}${turn ? ` TURN=${turn}` : ""}${wide}${short ? ` ${short.flight}=${Math.round(short.length)}mm` : ""}`;
}

/**
 * The shorter flight to write for a stair over `lower`, so that the two climb alike: undefined where both flights come
 * out equally long. A flight is rounded to whole treads, which in a storey of another height are not the same, so it is
 * the first length from the lower one's on whose foot is no further in.
 */
function shortOver(lower: ResolvedRoom, upper: ResolvedRoom): { flight: "FIRST" | "LAST"; length: number } | undefined {
  const flight = lower.stair!;
  const { short, shape, up, width } = flight;
  if (!short) return undefined;
  const [clearX, clearY] = lower.innerDimensions!;
  const [run, across] = up === "RIGHT" || up === "LEFT" ? [clearX, clearY] : [clearY, clearX];
  for (let length = Math.round(short.length); length < run - flight.landing - 1; length += 10 - length % 10) {
    const trial = { ...flight, rise: upper.stair!.rise };
    layOutFlights(trial, run, across, shape === "C" ? width : undefined, { flight: short.flight, length });
    if (short.flight === "LAST" || trial.short!.free <= short.free + SLIVER) return { flight: short.flight, length };
  }
  return undefined;
}

/** Whether two stairs climb alike, over the same cells. */
function alike(lower: ResolvedRoom, upper: ResolvedRoom): boolean {
  return sameCells(lower, upper) && written(lower) === written(upper);
}

/** Whether two stairs climb alike, over the same cells, but for the length of a shorter flight. */
function nearlyAlike(lower: ResolvedRoom, upper: ResolvedRoom): boolean {
  return sameCells(lower, upper) && upper.stair!.short?.flight === "FIRST" && lower.stair!.short?.flight !== "LAST"
    && written(lower, { flight: "", length: 0 }) === written(upper, { flight: "", length: 0 });
}

/** The cells two stairs share. */
export function stackedCells(lower: ResolvedRoom, upper: ResolvedRoom, grid: Pick<ResolvedGrid, "x" | "y">): StairClaim {
  const x: [number, number] = [Math.max(lower.x[0], upper.x[0]), Math.min(lower.x[1], upper.x[1])];
  const y: [number, number] = [Math.max(lower.y[0], upper.y[0]), Math.min(lower.y[1], upper.y[1])];
  return { room: upper.name, x, y, bounds: { minX: grid.x[x[0]]!, maxX: grid.x[x[1]]!, minY: grid.y[y[0]]!, maxY: grid.y[y[1]]! } };
}

/**
 * Why a stair cannot go on up over the one that arrives on its storey, `lower` (its well there), and what to change:
 * the two are too close, or nobody could step onto the upper one. Undefined where it can.
 */
export function stackProblem(lower: ResolvedRoom, upper: ResolvedRoom): string | undefined {
  const { from, to } = lower.stair!;
  const lead = `${upper.name} starts on ${to} over ${lower.name}, which rises there from ${from}`;
  const short = shortOver(lower, upper);
  const copy = alike(lower, upper) ? undefined
    : `Give ${upper.name} the cells and the shape of ${lower.name}${sameCells(lower, upper) ? "" : `, its X and Y`}, ${written({ ...lower, stair: { ...lower.stair!, short: undefined } }, short)}: a stair right over its like keeps the same height all the way up. Or move ${upper.name} off the cells of ${lower.name}`;
  const near = closest(lower, upper);
  if (near && near.left < HEADROOM_STANDING - 0.5) {
    const short = Math.ceil((HEADROOM_STANDING - near.left) / 10) * 10;
    return `${lead}, and leaves only ${Math.max(0, Math.floor(near.left))}mm between the steps of ${lower.name} and its own underside, at x ${Math.round(near.at.x)}mm, y ${Math.round(near.at.y)}mm. It needs ${HEADROOM_STANDING}mm there to walk under. ${copy ?? `Make storey ${from} at least ${short}mm higher, or move ${upper.name} off the cells of ${lower.name}`}.`;
  }
  // The floor in front of a short first flight is walked on: over the lower stair's steps there is none.
  if (freeDepth(upper.stair!, "FOOT") > EPSILON) {
    const [inside, ...front] = freeFloors(upper);
    const floor = front.length > 0 && upper.stair!.shape === "C" ? front[0]! : inside!;
    const steps = undersides(lower).map(({ polygon }) => clipConvex(polygon, corners(floor))).filter((piece) => !slim(piece));
    if (steps.length > 0) return `${lead}, and the floor in front of its first flight, ${describeStairEnd(upper, "FOOT")}, would lie over the steps of ${lower.name}, where ${to} has no floor. ${nearlyAlike(lower, upper) ? short ? `Make its first flight reach out as far as that of ${lower.name}: FIRST=${short.length}mm` : "Leave FIRST out of it" : copy ?? `Move ${upper.name} off the cells of ${lower.name}`}.`;
  }
  return undefined;
}

/**
 * The first steps of a stair over another one's well, where its underside is still below the floor: they close the edge
 * of the well, so no railing stands in front of the stair's foot.
 */
export function footBox(upper: ResolvedRoom): Box | undefined {
  const [first] = stairUnderside(upper, true);
  if (!first || !first.span || first.low >= 0) return undefined;
  const [from, to] = first.span;
  const at = from + (to - from) * Math.min(1, -first.low / (first.high - first.low));
  return { ...first.box, [first.toward === "RIGHT" ? "maxX" : first.toward === "LEFT" ? "minX" : first.toward === "TOP" ? "maxY" : "minY"]: at };
}

/** How high over the floor a plan of a storey is cut, mm: a stair going up is drawn as far as that, and its well beyond. */
const CUT_HEIGHT = 1200;
/** A flight shorter than this many treads before the turn is too short to end the drawn part of a stair in. */
const LEAST_DRAWN = 3;

/** Where the drawing of a stair over another one passes from the steps going up to those coming from below. */
export interface StairCut {
  /** The upper stair's flight it is in, and the break line across it. */
  line: Point[];
  /** The upper stair's steps over the lower one that are drawn, and those that are not: the well shows there. */
  shown: Box[];
  hidden: Box[];
  /** The strip the break line stands in, which neither of them is drawn in. */
  gap: Box[];
}

/**
 * How two stairs in the same cells share their drawing: the upper one from its foot up to where the plan is cut, at
 * whole treads, and past the break line the lower one. `inset` is the half thickness of the walls round them.
 */
export function stairCut(upper: ResolvedRoom, lower: ResolvedRoom, inset: number): StairCut {
  const flight = upper.stair!;
  const frame = stairFrame(upper, inset);
  const counts = treadsPerFlight(flight, frame.length, frame.across);
  const parts = stairUnderside(upper);
  const { bounds: over } = lower;
  const meets = (box: Box): boolean => Math.min(box.maxX, over.maxX) - Math.max(box.minX, over.minX) > SLIVER && Math.min(box.maxY, over.maxY) - Math.max(box.minY, over.minY) > SLIVER;
  const shown: Box[] = [];
  const hidden: Box[] = [];
  const gap: Box[] = [];
  let line: Point[] = [];
  let steps = 0;
  let cut = false;
  for (const part of parts) {
    if (cut) {
      hidden.push(part.box);
      continue;
    }
    if (part.part === "TURN") {
      steps += flight.winders > 0 ? 3 : 1;
      shown.push(part.box);
      continue;
    }
    const treads = counts[part.number - 1]!;
    const wanted = Math.round(CUT_HEIGHT / flight.riser) - steps;
    // Past this flight, where the next is reached and this one is long enough to show, it ends just before the turn.
    const last = part.number === flight.flights || treads >= LEAST_DRAWN;
    if (wanted >= treads && !last) {
      steps += treads;
      shown.push(part.box);
      continue;
    }
    // One tread of white holds the break line.
    const at = Math.max(1, Math.min(wanted, treads - 1));
    const [from, to] = part.span!;
    const along = part.toward === "LEFT" || part.toward === "RIGHT";
    const place = (tread: number): number => from + (to - from) * tread / treads;
    const slice = (a: number, b: number): Box => along ? { ...part.box, minX: Math.min(a, b), maxX: Math.max(a, b) } : { ...part.box, minY: Math.min(a, b), maxY: Math.max(a, b) };
    // Out to the walls at the ends, where the flight's box reaches them.
    const [outer, inner] = along ? (to > from ? [part.box.minX, part.box.maxX] : [part.box.maxX, part.box.minX]) : (to > from ? [part.box.minY, part.box.maxY] : [part.box.maxY, part.box.minY]);
    if (!meets(slice(place(at), inner)) && part.number !== flight.flights) {
      steps += treads;
      shown.push(part.box);
      continue;
    }
    cut = true;
    const [near, far] = [place(at), place(Math.min(treads, at + 1))];
    shown.push(slice(outer, near));
    hidden.push(slice(near, inner));
    gap.push(slice(near, far));
    // Across the flight, from the last step drawn to the next, with the zigzag of a break in its middle.
    const [low, high] = along ? [part.box.minY, part.box.maxY] : [part.box.minX, part.box.maxX];
    const [c0, c1] = [Math.max(low, (along ? upper.bounds.minY : upper.bounds.minX) + inset), Math.min(high, (along ? upper.bounds.maxY : upper.bounds.maxX) - inset)];
    const point = (share: number, shift: number): Point => {
      const [p, c] = [near + (far - near) * shift, c0 + (c1 - c0) * share];
      return along ? { x: p, y: c } : { x: c, y: p };
    };
    line = [point(0, 0.1), point(0.42, 0.44), point(0.47, 0.05), point(0.53, 0.95), point(0.58, 0.56), point(1, 0.9)];
  }
  return { line, shown, hidden, gap };
}
