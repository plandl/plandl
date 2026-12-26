import { outerBounds } from "./compose.js";
import { enclosedCourtyards } from "./courtyards.js";
import { WALKWAY_MIN_WIDTH } from "./defaults.js";
import { spaceOutline } from "./half.js";
import { SLAB_THICKNESS } from "./heights.js";
import { edgeSide } from "./outline.js";
import { anticlockwise, area, clipConvex } from "./polygons.js";
import { rampGround } from "./ramps.js";
import { allSpaces, groundStorey, storeyPlan } from "./storeys.js";
import { outOf, wallsAlong, without } from "./terrace-edges.js";
import type { Point, ResolvedPlan, ResolvedRoom, ResolvedSteps, WallSide } from "./types.js";

// Where a path from the plot comes up onto a terrace of a building: at the foot of its steps, or, where the building
// stands level with the lawn, at a free stretch of its edge.

const EPSILON = 1e-6;
/** How far in from a terrace's edge a post or column stands in the way of whoever steps over it, mm. */
const AT_EDGE = 300;

/** A stretch a path may end at, in the plan's coordinates: the foot of a flight of steps, or a free edge. */
export interface TerraceWay {
  side: WallSide;
  /** The line it lies on, and its span along it. */
  fixed: number;
  from: number;
  to: number;
  /** The edge of the building's rectangle straight out from it: `fixed` itself but in a recess. */
  exit: number;
  /** At the foot of steps, not at a free edge. */
  steps: boolean;
}

/** The ways onto a terrace, or why there is none, `why`, and what to change, `fix`. */
export type TerraceAccess = { ways: TerraceWay[] } | { ways?: undefined; why: string; fix?: string };

const flat = (side: WallSide): boolean => side === "BOTTOM" || side === "TOP";
const sign = (side: WallSide): number => (side === "TOP" || side === "RIGHT" ? 1 : -1);
const mm = (value: number): string => `${Math.round(value)}mm`;
const listed = (words: readonly string[], last = "and"): string => (words.length > 1 ? `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}` : words[0] ?? "");
const spanOf = (points: readonly Point[], side: WallSide): [number, number] => {
  const values = points.map((point) => (flat(side) ? point.x : point.y));
  return [Math.min(...values), Math.max(...values)];
};

type Stretch = Omit<TerraceWay, "exit" | "steps"> & { offset: number; beyond: "OUTSIDE" };

/** The stretches of some terraces' edges open to the outside, those that run on in one line as one. */
function openStretches(terraces: readonly ResolvedRoom[]): Stretch[] {
  const found = terraces.flatMap((terrace) => (terrace.outline?.edges ?? []).filter((edge) => edge.beyond === "OUTSIDE").map((edge): Stretch => {
    const side = edgeSide(edge);
    const [from, to] = spanOf([edge.start, edge.end], side);
    return { side, fixed: flat(side) ? edge.start.y : edge.start.x, from, to, offset: 0, beyond: "OUTSIDE" };
  })).sort((a, b) => a.side.localeCompare(b.side) || a.fixed - b.fixed || a.from - b.from);
  const joined: Stretch[] = [];
  for (const stretch of found) {
    const last = joined.at(-1);
    if (last && last.side === stretch.side && Math.abs(last.fixed - stretch.fixed) < 1 && stretch.from - last.to < 1) last.to = Math.max(last.to, stretch.to);
    else joined.push({ ...stretch });
  }
  return joined;
}

/**
 * The ways from the plot onto a terrace of a building's ground storey. `name` is the terrace's: of merged ones, the
 * steps or the free edge of the one named, or of all of them when it has none of its own. `only` keeps those on one
 * side. `written` gives the side a side of the placed plan has in the plan as it is written, for the fixes.
 */
export function terraceWays(plan: ResolvedPlan, name: string, only?: WallSide, written: (side: WallSide) => WallSide = (side) => side): TerraceAccess {
  const ground = groundStorey(plan);
  const part = ground ? storeyPlan(plan, ground.name) : plan;
  const terrace = part.terraces.find((candidate) => candidate.name === name)!;
  const members = part.terraces.filter((candidate) => candidate.compound === terrace.compound);
  const own = name === terrace.compound ? members : [terrace];
  const names = new Set(members.map((member) => member.name));
  const bounds = outerBounds(plan.grid!)!;

  // Closed in by the house itself, not by a railing or a wall somebody may open.
  const { railings: _, partitions, ...bare } = plan;
  if (enclosedCourtyards({ ...bare, ...(partitions ? { partitions: partitions.filter(({ outside }) => !outside) } : {}) }).has(terrace.compound)) {
    return { why: `the house closes ${name} in on every side, so nobody walks onto it from the plot` };
  }

  const exitOf = (side: WallSide, fixed: number): number => {
    const edge = side === "BOTTOM" ? bounds.minY : side === "TOP" ? bounds.maxY : side === "LEFT" ? bounds.minX : bounds.maxX;
    return sign(side) > 0 ? Math.max(fixed, edge) : Math.min(fixed, edge);
  };
  // What of the building stands between a line and the edge of its rectangle, along the line.
  const reach = plan.defaults.outerThickness - plan.defaults.innerThickness / 2;
  const grown = (points: readonly Point[]): Point[] => {
    const [x0, x1] = spanOf(points, "BOTTOM");
    const [y0, y1] = spanOf(points, "LEFT");
    return [{ x: x0 - reach, y: y0 - reach }, { x: x1 + reach, y: y0 - reach }, { x: x1 + reach, y: y1 + reach }, { x: x0 - reach, y: y1 + reach }];
  };
  const inTheWay = ({ side, fixed, from, to }: Pick<TerraceWay, "side" | "fixed" | "from" | "to">, flight?: ResolvedSteps): Array<[number, number]> => {
    const exit = exitOf(side, fixed);
    if (Math.abs(exit - fixed) < 1) return [];
    const [near, far] = [Math.min(exit, fixed), Math.max(exit, fixed)];
    const strip = flat(side) ? [{ x: from, y: near }, { x: to, y: near }, { x: to, y: far }, { x: from, y: far }] : [{ x: near, y: from }, { x: far, y: from }, { x: far, y: to }, { x: near, y: to }];
    const shapes = [
      ...allSpaces(part).filter((space) => space.type !== "TERRACE").map((space) => (space.half ? spaceOutline(space) : grown(spaceOutline(space)))),
      ...part.terraces.flatMap((other) => other.outline?.pieces ?? []),
      ...(part.steps ?? []).filter((other) => other !== flight).map(({ outline }) => outline),
      ...(plan.ramps ?? []).map(rampGround),
      ...plan.openings.flatMap(({ well }) => (well ? [well.outline] : []))
    ];
    return shapes.flatMap((shape) => {
      const inside = clipConvex(anticlockwise(shape), strip);
      if (inside.length < 3 || area(inside) < 1) return [];
      const [low, high] = spanOf(inside, side);
      return high - low > 1 ? [[low, high] as [number, number]] : [];
    });
  };
  const wide = ({ from, to }: { from: number; to: number }): boolean => to - from >= WALKWAY_MIN_WIDTH - EPSILON;
  const toWay = ({ side, fixed, from, to }: Pick<TerraceWay, "side" | "fixed" | "from" | "to">, steps: boolean): TerraceWay => ({ side, fixed, from, to, exit: exitOf(side, fixed), steps });

  // Where steps could go, for a fix: the longest stretch with open ground before it, one in no recess first.
  const recessed = ({ side, fixed }: Stretch): boolean => Math.abs(exitOf(side, fixed) - fixed) >= 1;
  const open = openStretches(members);
  const place = open.flatMap((edge) => without(edge, inTheWay(edge)).filter(wide)).sort((a, b) => Number(recessed(a)) - Number(recessed(b)) || b.to - b.from - (a.to - a.from))[0];
  const addSteps = place ? `Give it steps in the building's plan, STEPS WALL=${name}_${written(place.side)}` : undefined;
  const onSide = only ? ` on its ${only} side, as it stands on the plot` : "";

  const flights = (part.steps ?? []).filter((steps) => steps.terrace !== undefined && names.has(steps.terrace));
  if (flights.length > 0) {
    const feet = flights.map((steps) => {
      const depth = Math.max(...steps.outline.map((point) => (point.x - steps.start.x) * steps.out.x + (point.y - steps.start.y) * steps.out.y));
      const side = steps.side as WallSide;
      const [from, to] = spanOf([steps.start, steps.end], side);
      return { steps, side, fixed: (flat(side) ? steps.start.y : steps.start.x) + sign(side) * depth, from, to };
    });
    const there = feet.filter(({ side }) => only === undefined || side === only);
    const mine = there.filter(({ steps }) => own.some((member) => member.name === steps.terrace));
    const wanted = mine.length > 0 ? mine : there;
    if (wanted.length === 0) {
      const sides = [...new Set(feet.map(({ side }) => side))].sort();
      return { why: `${name} has no steps${onSide}, but on its ${listed(sides)}`, fix: `Name ${sides.length > 1 ? "one of those sides" : "that side"}, or leave the side out` };
    }
    // The middle of the flight, as wide as one walks, clear out to the edge of the building's rectangle.
    const clear = wanted.filter((foot) => {
      const middle = (foot.from + foot.to) / 2;
      const half = Math.min(WALKWAY_MIN_WIDTH, foot.to - foot.from) / 2;
      return !inTheWay(foot, foot.steps).some(([low, high]) => high > middle - half + 1 && low < middle + half - 1);
    });
    if (clear.length > 0) return { ways: clear.map((foot) => toWay(foot, true)) };
    const { side, fixed } = wanted[0]!;
    return {
      why: `the steps of ${name} on its ${listed([...new Set(wanted.map((foot) => foot.side))])} side go down into a corner of the building: within the ${mm(Math.abs(exitOf(side, fixed) - fixed))} from their foot to the building's edge another part of it stands in the way`,
      ...(place && !wanted.some((foot) => foot.side === place.side) ? { fix: `Put steps on a side with open ground before it, STEPS WALL=${name}_${written(place.side)}` } : { fix: "Put them on a side with open ground before it" })
    };
  }

  if (open.length === 0) return { why: `${name} has no steps, and every side of it meets the house or another terrace` };
  if ((plan.steps ?? []).length > 0) {
    return { why: `${name} has no steps and stands ${mm(SLAB_THICKNESS)} above the lawn, as all of a building with outside steps does`, ...(addSteps ? { fix: addSteps } : {}) };
  }
  // Level with the lawn: over the edge wherever no railing, wall or post stands and the ground before it is open.
  const railed = (part.railings ?? []).filter((railing) => names.has(railing.terrace));
  const posts = [...members.flatMap((member) => member.roof?.posts ?? []), ...(part.columns ?? []).map((column) => column.outline)];
  const free = (edge: Stretch): Stretch[] => {
    const out = outOf(edge.side);
    const inward = (point: Point): number => (edge.fixed - (flat(edge.side) ? point.y : point.x)) * (out.x + out.y);
    return without(edge, [
      ...railed.filter((railing) => railing.side === edge.side && Math.abs(inward(railing.start)) < 1).map((railing) => spanOf([railing.start, railing.end], edge.side)),
      ...wallsAlong(edge, (part.partitions ?? []).filter(({ outside }) => outside)),
      ...posts.filter((post) => post.some((point) => inward(point) > -AT_EDGE && inward(point) < AT_EDGE)).map((post) => spanOf(post, edge.side)),
      ...inTheWay(edge)
    ]);
  };
  const ofOwn = openStretches(own).flatMap(free);
  const all = open.flatMap(free);
  const wanted = (stretches: Stretch[]): Stretch[] => stretches.filter((stretch) => wide(stretch) && (only === undefined || stretch.side === only));
  const ways = wanted(ofOwn).length > 0 ? wanted(ofOwn) : wanted(all);
  if (ways.length > 0) return { ways: ways.map((stretch) => toWay(stretch, false)) };
  const others = [...new Set(all.filter(wide).map(({ side }) => side))].sort();
  if (only && others.length > 0) return { why: `${name} has no free edge ${mm(WALKWAY_MIN_WIDTH)} wide${onSide}, but on its ${listed(others)}`, fix: `Name ${others.length > 1 ? "one of those sides" : "that side"}, or leave the side out` };
  const widest = Math.max(0, ...all.map(({ from, to }) => to - from));
  const gap = widest >= 1 ? `the widest gap left along its open edge is ${mm(widest)}, and a path needs ${mm(WALKWAY_MIN_WIDTH)}` : "nothing of its open edge is left free";
  return {
    why: `${name} has no steps, and ${railed.length > 0 ? `with its railing ${gap}` : gap}`,
    fix: `${addSteps ?? "Leave a gap in it"}${addSteps ? `, or leave a gap at least ${mm(WALKWAY_MIN_WIDTH)} wide` : ` at least ${mm(WALKWAY_MIN_WIDTH)} wide`}`
  };
}
