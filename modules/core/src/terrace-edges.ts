import { DOOR_STEPS_MARGIN, OUTSIDE_TREAD, OUTSIDE_TREADS, RAILING_DEPTHS, SLAT_SPACING, SLAT_WIDTH, doorLeafWidth } from "./defaults.js";
import { openingInward } from "./half.js";
import { RAILING_HEIGHT, SCREEN_HEIGHT } from "./heights.js";
import { partitionBox, runsWith } from "./partition.js";
import { anticlockwise, area, clipConvex } from "./polygons.js";
import type { OutlineBeyond, Point, RailingDefinition, RailingType, ResolvedOpening, ResolvedPartition, ResolvedRailing, ResolvedSteps, Scalar, SourceLocation, StepsDefinition, WallSide } from "./types.js";

// What stands along the edge of a terrace: outside steps down to the ground, and railings, parapets, glass and slatted
// screens. Steps lie outside the edge and a railing just inside it, so neither changes the terrace's ground. An outside
// door with no terrace may have steps of its own.

const EPSILON = 1e-6;
const SIDES: readonly WallSide[] = ["BOTTOM", "TOP", "LEFT", "RIGHT"];
/** A shorter end of a railing is left out, mm, as one across a stairwell's opening is. */
const SHORTEST_RAILING = 100;
/** A partition this close to a terrace's edge stands along it, mm: nobody walks between the two. */
const WALL_AT_EDGE = 300;
/** A stretch of a side too short to step off is not given steps, mm. */
const SHORTEST_STEPS = 300;

/** A straight stretch of a terrace's side with the same thing beyond it. `offset` is where it starts as OFFSET counts, mm. */
export interface TerraceEdge {
  side: WallSide;
  /** The line it lies on, and its span along it. */
  fixed: number;
  from: number;
  to: number;
  beyond: OutlineBeyond;
  offset: number;
}

/** What the resolver knows of a storey's terraces. */
export interface TerraceSides {
  /** Whether a name is a terrace's; false after reporting why not. */
  isTerrace: (wall: string, name: string, what: "STEPS" | "RAILING", location: SourceLocation) => boolean;
  /** The first terrace of those merged with one. */
  compound: (name: string) => string;
  edges: (name: string, side: WallSide) => TerraceEdge[];
  millimetres: (value: Scalar, label: string, allowZero: boolean) => number;
  report: (code: string, message: string, location: SourceLocation) => void;
  /** The partitions standing on the terraces: steps along a whole side leave out the ones along its edge. */
  walls?: readonly ResolvedPartition[];
}

const overlapArea = (a: readonly Point[], b: readonly Point[]): number => area(clipConvex(anticlockwise(a), anticlockwise(b)));
const mm = (value: number): string => `${Number(value.toFixed(1))}mm`;
const across = (side: WallSide): boolean => side === "BOTTOM" || side === "TOP";

/** Unit vector out of a terrace over one of its sides. */
export function outOf(side: WallSide): Point {
  return side === "BOTTOM" ? { x: 0, y: -1 } : side === "TOP" ? { x: 0, y: 1 } : side === "LEFT" ? { x: -1, y: 0 } : { x: 1, y: 0 };
}

/** What is left of a stretch of a side once some spans along it are taken out. */
export const without = <Edge extends TerraceEdge>(edge: Edge, cuts: ReadonlyArray<readonly [number, number]>): Edge[] => cuts.reduce<Edge[]>((pieces, [low, high]) => pieces.flatMap((piece) => {
  if (high <= piece.from + EPSILON || low >= piece.to - EPSILON) return [piece];
  return [{ ...piece, to: Math.min(piece.to, low) }, { ...piece, from: Math.max(piece.from, high), offset: piece.offset + Math.max(piece.from, high) - piece.from }].filter(({ from, to }) => to - from > EPSILON);
}), [edge]);

/** The spans of a side that partitions standing along its edge take, so nobody steps off it there. */
export function wallsAlong(edge: Pick<TerraceEdge, "side" | "fixed" | "from" | "to">, walls: readonly ResolvedPartition[]): Array<[number, number]> {
  const out = outOf(edge.side);
  return walls.filter((wall) => runsWith(wall, edge.side)).flatMap((wall): Array<[number, number]> => {
    const { minX, maxX, minY, maxY } = partitionBox(wall);
    const [low, high, near, far] = across(edge.side) ? [minX, maxX, minY, maxY] : [minY, maxY, minX, maxX];
    const inside = [near, far].map((value) => (edge.fixed - value) * (out.x + out.y));
    return Math.min(...inside) < WALL_AT_EDGE && Math.max(...inside) > 1 && high > edge.from && low < edge.to ? [[low, high]] : [];
  });
}

/** The ends of a stretch of a side, in the direction that keeps the terrace on its left. */
function ends(side: WallSide, fixed: number, from: number, to: number): { start: Point; end: Point } {
  const [a, b] = across(side) ? [{ x: from, y: fixed }, { x: to, y: fixed }] : [{ x: fixed, y: from }, { x: fixed, y: to }];
  return side === "BOTTOM" || side === "RIGHT" ? { start: a, end: b } : { start: b, end: a };
}

const touching = (a: Point, b: Point): boolean => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
/** Above zero where the edge turns left from one stretch into the next: a corner that points out of the terrace. */
const turn = (a: { start: Point; end: Point }, b: { start: Point; end: Point }): number => Math.sign((a.end.x - a.start.x) * (b.end.y - b.start.y) - (a.end.y - a.start.y) * (b.end.x - b.start.x));

const sideOf = (wall: string): { name: string; side: WallSide } | undefined => {
  const match = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/.exec(wall);
  return match?.[1] ? { name: match[1], side: match[2] as WallSide } : undefined;
};

/** The sides of a terrace with a stretch open to the outside, for a message's fix. */
export function openSides(sides: Pick<TerraceSides, "edges">, name: string): WallSide[] {
  return SIDES.filter((side) => sides.edges(name, side).some((edge) => edge.beyond === "OUTSIDE" && edge.to - edge.from >= SHORTEST_STEPS));
}

/**
 * The part of a side an OFFSET and WIDTH take: one straight stretch, whatever is beyond it. Undefined after reporting
 * that it does not fit.
 */
function partOf(sides: TerraceSides, definition: StepsDefinition | RailingDefinition, what: "STEPS" | "RAILING"): TerraceEdge[] | undefined {
  const { name, side } = sideOf(definition.wall)!;
  const edges = sides.edges(name, side);
  const offset = sides.millimetres(definition.offset!, `${what} OFFSET`, true);
  const width = sides.millimetres(definition.width!, `${what} WIDTH`, false);
  if (width <= 0) return undefined;
  // Stretches on one line, end to end, are one stretch to stand on.
  const lines: TerraceEdge[][] = [];
  for (const edge of edges) {
    const last = lines.at(-1)?.at(-1);
    if (last && Math.abs(last.fixed - edge.fixed) < EPSILON && Math.abs(last.to - edge.from) < 1) lines.at(-1)!.push(edge);
    else lines.push([edge]);
  }
  for (const line of lines) {
    const [first, last] = [line[0]!, line.at(-1)!];
    if (offset < first.offset - EPSILON || offset + width > last.offset + last.to - last.from + 0.5) continue;
    return line.flatMap((edge) => {
      const from = Math.max(edge.from, first.from + offset - first.offset);
      const to = Math.min(edge.to, first.from + offset - first.offset + width);
      return to - from > EPSILON ? [{ ...edge, from, to, offset: edge.offset + from - edge.from }] : [];
    });
  }
  const lengths = lines.map((line) => line.at(-1)!.to - line[0]!.from);
  sides.report(
    `${what}_OUTSIDE_EDGE`,
    `${what} do${what === "STEPS" ? "" : "es"} not fit on ${definition.wall} at OFFSET ${mm(offset)} with WIDTH ${mm(width)}: ${lengths.length === 0 ? `${name} has no edge on that side.`
      : lengths.length === 1 ? `that side is ${mm(lengths[0]!)} long. ${width <= lengths[0]! ? `Make OFFSET at most ${mm(lengths[0]! - width)}.` : `Make WIDTH at most ${mm(lengths[0]!)}, or remove OFFSET and WIDTH for the whole side.`}`
      : `that side runs in stretches ${lengths.map(mm).join(", ")} long, and ${what === "STEPS" ? "steps go" : "a railing goes"} on one of them.`}`,
    definition.location
  );
  return undefined;
}

interface Run {
  start: Point;
  end: Point;
  out: Point;
  count: number;
  landing: number;
}

/**
 * The landing and treads of steps along a line, the floor on its left. `turns` say how each end runs on: 0 straight out,
 * 1 out round a corner to meet the steps on the next side, -1 back from the ones in an inside corner.
 */
function flight({ start, end, out, count, landing }: Run, turns: [number, number] = [0, 0]): Pick<ResolvedSteps, "landing" | "treads" | "outline"> {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const along = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
  const at = (a: number, d: number): Point => ({ x: start.x + along.x * a + out.x * d, y: start.y + along.y * a + out.y * d });
  const strip = (near: number, far: number): Point[] => [at(-turns[0] * far, far), at(length + turns[1] * far, far), at(length + turns[1] * near, near), at(-turns[0] * near, near)];
  const treads = Array.from({ length: count }, (_, index) => strip(landing + index * OUTSIDE_TREAD, landing + (index + 1) * OUTSIDE_TREAD));
  return { ...(landing > 0 ? { landing: strip(0, landing) } : {}), treads, outline: strip(0, landing + count * OUTSIDE_TREAD) };
}

/** Whether a storey's terraces and doors have ground to step down to, or why not. */
export type StepsLevel = "GROUND" | "ABOVE" | "BELOW";

const noGround = (level: StepsLevel): string => level === "ABOVE"
  ? "stand above the ground: outside steps go down to the ground, from the ground storey only. Remove them, or write a STAIR."
  : "stand below the ground: outside steps go down to the ground, from the ground storey only. Remove them.";

/** The outside steps of a storey's terraces. */
export function terraceSteps(definitions: readonly StepsDefinition[], sides: TerraceSides, level: StepsLevel): ResolvedSteps[] {
  const found: Array<Run & { terrace: string; side: WallSide; location: SourceLocation }> = [];
  for (const definition of definitions) {
    const { location, wall } = definition;
    const place = sideOf(wall);
    if (!place) {
      sides.report("INVALID_WALL_REFERENCE", `STEPS go down from one side of a terrace, and ${wall} is no side. Write WALL=TOP, BOTTOM, LEFT or RIGHT.`, location);
      continue;
    }
    const { name, side } = place;
    if (!sides.isTerrace(wall, name, "STEPS", location)) continue;
    if (level !== "GROUND") {
      sides.report("STEPS_NO_GROUND", `The STEPS on ${wall} ${noGround(level)}`, location);
      continue;
    }
    const whole = !definition.offset;
    const taken = whole ? sides.edges(name, side) : partOf(sides, definition, "STEPS");
    if (!taken) continue;
    let open = taken.filter((edge) => edge.beyond === "OUTSIDE" && (!whole || edge.to - edge.from >= SHORTEST_STEPS));
    if (whole && sides.walls) {
      const past = open.flatMap((edge) => without(edge, wallsAlong(edge, sides.walls!))).filter((edge) => edge.to - edge.from >= SHORTEST_STEPS);
      if (past.length > 0) open = past;
    }
    if (open.length === 0 || (!whole && open.length < taken.length)) {
      const free = openSides(sides, name).filter((other) => other !== side);
      const against = taken.some((edge) => edge.beyond === "TERRACE") ? "another terrace" : "the house";
      const other = !whole && open.length > 0 ? ` Its open stretch is ${mm(open[0]!.to - open[0]!.from)} long from OFFSET ${mm(open[0]!.offset)}: keep the steps on that, or` : free.length > 0 ? ` Put them on its ${free.length > 1 ? `${free.slice(0, -1).join(", ")} or ` : ""}${free.at(-1)} side, or` : " There is no ground to go down to on any side:";
      sides.report("STEPS_NOT_OUTSIDE", taken.length === 0 ? `${name} has no edge on its ${side} side to put STEPS on.` : `The STEPS on ${wall} would go down into ${against}, which is beyond that side.${other} remove them.`, location);
      continue;
    }
    for (const edge of open) {
      const line = ends(side, edge.fixed, edge.from, edge.to);
      const run = { ...line, out: outOf(side), count: definition.treads ?? OUTSIDE_TREADS, landing: 0, terrace: name, side, location };
      const box = flight(run).outline;
      if (found.some((other) => other.side === side && overlapArea(flight(other).outline, box) > 1)) {
        sides.report("DUPLICATE_STEPS", `${wall} has STEPS there already, on line ${found.find((other) => other.side === side && overlapArea(flight(other).outline, box) > 1)!.location.line}. Remove one, or give each its own OFFSET and WIDTH.`, location);
        break;
      }
      found.push(run);
    }
  }
  return found.map((run) => {
    // Steps as many treads deep on the next side go on round the corner, their treads mitred together.
    const reach = run.count * OUTSIDE_TREAD;
    const fits = (other: Run): boolean => other.count === run.count && [run, other].every(({ start, end }) => Math.hypot(end.x - start.x, end.y - start.y) > reach);
    const before = found.find((other) => other !== run && touching(other.end, run.start) && fits(other));
    const after = found.find((other) => other !== run && touching(run.end, other.start) && fits(other));
    const { start, end, out, terrace, side, location } = run;
    return { terrace, side, start, end, out, ...flight(run, [before ? turn(before, run) : 0, after ? turn(run, after) : 0]), location };
  });
}

/**
 * The outside steps of a door or opening in an outer wall: a landing as deep as its leaf when it opens outward, then the
 * treads, a little wider than the door where nothing of the building stands beside it.
 */
export function doorSteps(opening: ResolvedOpening, count: number, building: readonly (readonly Point[])[]): ResolvedSteps {
  const inward = openingInward(opening);
  const out = { x: -inward.x, y: -inward.y };
  const face = (point: Point): Point => ({ x: point.x + out.x * opening.faces.outside, y: point.y + out.y * opening.faces.outside });
  // The floor on the left of the line: the way out is to its right.
  const right = (opening.end.y - opening.start.y) * out.x - (opening.end.x - opening.start.x) * out.y > 0;
  const [first, last] = right ? [opening.start, opening.end] : [opening.end, opening.start];
  const along = { x: (last.x - first.x) / opening.width, y: (last.y - first.y) / opening.width };
  const landing = opening.type === "DOOR" && opening.swing === "OUTWARD" ? doorLeafWidth(opening.width) / (opening.leaves ?? 1) : 0;
  const run = (before: number, after: number): Run => ({
    start: face({ x: first.x - along.x * before, y: first.y - along.y * before }),
    end: face({ x: last.x + along.x * after, y: last.y + along.y * after }),
    out,
    count,
    landing
  });
  // Past each side of the door as far as the margin goes before it meets a wall or a terrace.
  const clear = (margin: (amount: number) => [number, number]): number => {
    for (let amount = DOOR_STEPS_MARGIN; amount > 0; amount -= 10) {
      const [before, after] = margin(amount);
      const strip = run(before === 0 ? -opening.width : before, after === 0 ? -opening.width : after);
      if (!building.some((shape) => overlapArea(flight(strip).outline, shape) > 1)) return amount;
    }
    return 0;
  };
  const placed = run(clear((amount) => [amount, 0]), clear((amount) => [0, amount]));
  return { room: opening.component, side: opening.side, start: placed.start, end: placed.end, out, ...flight(placed), location: opening.location };
}

/** What a railing leaves out: a stretch of the plane along a line, such as an opening's or a flight of steps'. */
export interface EdgeGap {
  start: Point;
  end: Point;
}

/**
 * The railings along a storey's terraces. One with a side stands along it, or along the part its OFFSET and WIDTH take;
 * one without takes every stretch open to the outside no other railing has. Each leaves out the steps, the openings in
 * the edge (`gaps`, on the edge's line or `reach` in from it) and the posts and columns standing in its way.
 */
export function terraceRailings(definitions: readonly RailingDefinition[], sides: TerraceSides, gaps: readonly EdgeGap[], posts: readonly (readonly Point[])[], reach: number): ResolvedRailing[] {
  interface Stretch extends TerraceEdge { type: RailingType; terrace: string; compound: string; location: SourceLocation }
  const taken: Stretch[] = [];
  const same = (a: TerraceEdge, b: TerraceEdge): boolean => a.side === b.side && Math.abs(a.fixed - b.fixed) < 1;
  const add = (definition: RailingDefinition, name: string, edges: TerraceEdge[]): void => {
    const compound = sides.compound(name);
    for (const edge of edges) {
      const twin = taken.find((other) => other.compound === compound && same(other, edge) && Math.min(other.to, edge.to) - Math.max(other.from, edge.from) > 1);
      if (twin) {
        sides.report("DUPLICATE_RAILING", `The edge of ${name} on its ${edge.side} side has a RAILING already, on line ${twin.location.line}. Remove one, or give each its own OFFSET and WIDTH.`, definition.location);
        return;
      }
    }
    for (const edge of edges) taken.push({ ...edge, type: definition.type ?? "OPEN", terrace: name, compound, location: definition.location });
  };
  const everywhere: Array<{ definition: RailingDefinition; name: string }> = [];
  for (const definition of definitions) {
    const { wall, location } = definition;
    const place = sideOf(wall);
    const name = place?.name ?? wall;
    if (!sides.isTerrace(wall, name, "RAILING", location)) continue;
    if (!place) {
      everywhere.push({ definition, name });
      continue;
    }
    const edges = definition.offset ? partOf(sides, definition, "RAILING") : sides.edges(name, place.side);
    if (!edges) continue;
    // A wall of the house on part of the side needs no railing; named alone, or as a part, it gets one.
    const free = edges.filter((edge) => edge.beyond !== "BUILDING");
    if (edges.length === 0) sides.report("RAILING_OUTSIDE_EDGE", `${name} has no edge on its ${place.side} side to put a RAILING on. Remove it, or name another side.`, location);
    else add(definition, name, definition.offset || free.length === 0 ? edges : free);
  }
  for (const { definition, name } of everywhere) {
    const compound = sides.compound(name);
    const named = taken.filter((other) => other.compound === compound && other.location.line !== definition.location.line);
    const open = SIDES.flatMap((side) => sides.edges(name, side)).filter((edge) => edge.beyond === "OUTSIDE");
    if (open.length === 0) {
      sides.report("RAILING_OUTSIDE_EDGE", `${name} has no side open to the outside for a RAILING to stand along. Name the side it stands on with WALL, or remove it.`, definition.location);
      continue;
    }
    const twin = everywhere.find((other) => other.definition !== definition && sides.compound(other.name) === compound && other.definition.location.line < definition.location.line);
    if (twin) {
      sides.report("DUPLICATE_RAILING", `${name} has a RAILING on every open side already, on line ${twin.definition.location.line}. Remove one, or name the side of this one with WALL.`, definition.location);
      continue;
    }
    add(definition, name, open.flatMap((edge) => without(edge, named.filter((other) => same(other, edge)).map((other) => [other.from, other.to]))));
  }

  // Cut at the gaps and the posts.
  const cut = taken.flatMap((stretch) => {
    const flat = across(stretch.side);
    const inward = outOf(stretch.side);
    const span = (points: readonly Point[]): [number, number] => {
      const values = points.map((point) => (flat ? point.x : point.y));
      return [Math.min(...values), Math.max(...values)];
    };
    const depth = (point: Point): number => ((flat ? point.y : point.x) - stretch.fixed) * -(flat ? inward.y : inward.x);
    const cuts: Array<[number, number]> = [
      ...gaps.filter(({ start, end }) => Math.abs(depth(start) - depth(end)) < 1 && depth(start) > -1 && depth(start) < reach + 1).map(({ start, end }) => span([start, end])),
      ...posts.filter((post) => post.some((point) => depth(point) < RAILING_DEPTHS[stretch.type] - 1) && post.some((point) => depth(point) > 1)).map(span)
    ];
    return without(stretch, cuts);
  }).filter(({ from, to }) => to - from >= SHORTEST_RAILING);

  const lines = cut.map((stretch) => ({ stretch, thickness: RAILING_DEPTHS[stretch.type], ...ends(stretch.side, stretch.fixed, stretch.from, stretch.to) }));
  return lines.map((line) => {
    const { stretch, thickness, start, end } = line;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const along = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
    const out = outOf(stretch.side);
    // At a corner that points out, the next side's railing starts past this one's; at an inside corner this one fills it.
    const before = lines.find((other) => other !== line && touching(other.end, start) && turn(other, line) > 0);
    const after = lines.find((other) => other !== line && touching(end, other.start) && turn(line, other) < 0);
    const low = before ? before.thickness : 0;
    const high = length + (after ? after.thickness : 0);
    const at = (a: number, d: number): Point => ({ x: start.x + along.x * a - out.x * d, y: start.y + along.y * a - out.y * d });
    return {
      terrace: stretch.terrace,
      side: stretch.side,
      type: stretch.type,
      start,
      end,
      thickness,
      height: stretch.type === "SLATS" ? SCREEN_HEIGHT : RAILING_HEIGHT,
      outline: [at(low, 0), at(high, 0), at(high, thickness), at(low, thickness)],
      location: stretch.location
    };
  });
}

/** The slats of a slatted screen as they stand on the floor, evenly along it, one at each end. */
export function railingSlats(railing: Pick<ResolvedRailing, "outline">): Point[][] {
  const [a, b, c, d] = railing.outline as [Point, Point, Point, Point];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.max(1, Math.round((length - SLAT_WIDTH) / SLAT_SPACING));
  const mix = (p: Point, q: Point, at: number): Point => ({ x: p.x + (q.x - p.x) * at / length, y: p.y + (q.y - p.y) * at / length });
  return Array.from({ length: count + 1 }, (_, index) => {
    const from = Math.max(0, length - SLAT_WIDTH) * index / count;
    const to = Math.min(length, from + SLAT_WIDTH);
    return [mix(a, b, from), mix(a, b, to), mix(d, c, to), mix(d, c, from)];
  });
}
