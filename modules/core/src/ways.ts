// The ways a person walks round the furniture of a storey: what has to be reached in a room, such as the chairs on one
// side of a table, and a gap on the way there too narrow to get through. The clear floor beside each piece is checked
// piece by piece (checkCollisions in analyze.ts); this follows someone from the front door, or from the stairs.
//
// The narrowest gap that counts as a way is kept exactly, whatever the sampling: every two things on the floor that stand
// nearer to each other than that are joined by a line across the gap, at its narrowest, which nobody crosses. What is left
// of the floor falls into parts. A grid of points only says which part is which, and no way left is finer than the grid.

import { attachedParts } from "./analyze.js";
import { bodyParts } from "./desk.js";
import { COFFEE_TABLE_GAP, POTTED_PLANTS, WALL_HUNG } from "./defaults.js";
import { openingInward, spaceContains } from "./half.js";
import { furnitureHeight } from "./heights.js";
import { area, subtractConvex } from "./polygons.js";
import { wallPoints } from "./resolve.js";
import type { FurnitureType, Point, ResolvedClearance, ResolvedFurniture, ResolvedOpening, ResolvedPlan } from "./types.js";
import { isCoffeeTable } from "./wording.js";

/**
 * The narrowest gap one person gets through, turned sideways past a corner, mm. The FAA's Human Factors Design Standard,
 * appendix B: clothed, at the 95th percentile, a man's belly is 371mm deep and a woman's 343mm, shoulders 584 and 542mm wide.
 */
export const EDGE_PAST = 400;
/**
 * The narrowest gap past a piece no higher than LOW_PIECE, mm: only the legs go between, and the body leans over it, as
 * between a sofa and its coffee table (COFFEE_TABLE_GAP).
 */
export const EDGE_PAST_LOW = COFFEE_TABLE_GAP;
/** A bed, a bath, a toilet, a bench: lower than the hips, mm. A sofa or an armchair counts as one: its arms are, and only its back is higher. */
export const LOW_PIECE = 600;
/** The narrowest way one person walks through facing ahead, which a plan should leave, mm. */
export const WALK_THROUGH = 600;
export const WAYS_SOURCE = "a clothed man at the 95th percentile is 371mm deep at the belly and 584mm wide at the shoulders (FAA), so he gets through 400mm sideways; one person walks through 600mm (Neufert; ASR A1.8)";

/** How far apart the points are that say which part of the floor is which, mm: finer than any way. */
const STEP = 100;
/** The points start this far past the edge of the floor, mm: no line of a plan runs exactly through one. */
const START = 41.37;
/** How near the edge of a clearance a person stands to use the piece: half of EDGE_PAST, mm. */
const STAND = EDGE_PAST / 2;
/** How far round a gap, and past the two things beside it, its ends are looked for, mm. */
const ROUND_GAP = 900;
/** Less than this is rounding, mm. */
const ROUNDING = 0.5;

type Box = { x0: number; x1: number; y0: number; y1: number };
/** Something that stands on the floor, as a convex shape: a part of a piece of furniture, or what is built in. */
interface Solid { shape: Point[]; box: Box; item?: ResolvedFurniture; built?: Built; low: boolean }
/** What is built in: a wall, or a partition, a column or a chimney, which the checks name. */
export interface Built { shape: Point[]; describe: string }

/** A place someone has to get to: a side of a piece, or a door, from inside a room. */
export interface Place { item?: ResolvedFurniture; opening?: ResolvedOpening; where: ResolvedClearance["where"]; points: Point[] }
/** A gap too narrow to get through between two things, and the places that are cut off behind it. */
export interface BlockedWay {
  /** The things on both sides of the gap: one is always a piece of furniture, and comes first. */
  between: [ResolvedFurniture, ResolvedFurniture | Built];
  gap: number;
  /** The gap at its narrowest, from one thing to the other. */
  across: [Point, Point];
  places: Place[];
}

const boxOf = (shape: readonly Point[]): Box => {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y } of shape) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x0, x1, y0, y1 };
};
const apart = (a: Box, b: Box): number => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);

/** The direction two convex shapes are furthest apart in, and by how much: below 0 they overlap. */
function separation(a: readonly Point[], b: readonly Point[]): { by: number; along: Point } {
  let best = { by: -Infinity, along: { x: 1, y: 0 } };
  for (const shape of [a, b]) {
    for (let k = 0; k < shape.length; k += 1) {
      const [p, q] = [shape[k]!, shape[(k + 1) % shape.length]!];
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      if (length < 1e-6) continue;
      for (const turn of [1, -1]) {
        const along = { x: turn * (q.y - p.y) / length, y: -turn * (q.x - p.x) / length };
        let [low, high] = [Infinity, -Infinity];
        for (const point of b) low = Math.min(low, point.x * along.x + point.y * along.y);
        for (const point of a) high = Math.max(high, point.x * along.x + point.y * along.y);
        const by = low - high;
        if (by > best.by + 1e-9) best = { by, along };
      }
    }
  }
  return best;
}

/** Where two convex shapes come nearest to each other: the middle of the stretch, where they run side by side. */
function nearest(a: readonly Point[], b: readonly Point[]): { gap: number; from: Point; to: Point } {
  let gap = Infinity;
  let found: Array<[Point, Point]> = [];
  const look = (points: readonly Point[], edges: readonly Point[], swap: boolean): void => {
    for (const point of points) {
      for (let k = 0; k < edges.length; k += 1) {
        const [p, q] = [edges[k]!, edges[(k + 1) % edges.length]!];
        const [dx, dy] = [q.x - p.x, q.y - p.y];
        const t = Math.max(0, Math.min(1, ((point.x - p.x) * dx + (point.y - p.y) * dy) / (dx * dx + dy * dy || 1)));
        const on = { x: p.x + dx * t, y: p.y + dy * t };
        const far = Math.hypot(on.x - point.x, on.y - point.y);
        if (far < gap - 0.01) { gap = far; found = []; }
        if (far <= gap + 0.01) found.push(swap ? [on, point] : [point, on]);
      }
    }
  };
  look(a, b, false);
  look(b, a, true);
  const middle = (at: 0 | 1): Point => {
    const points = found.map((pair) => pair[at]);
    return { x: (Math.min(...points.map(({ x }) => x)) + Math.max(...points.map(({ x }) => x))) / 2, y: (Math.min(...points.map(({ y }) => y)) + Math.max(...points.map(({ y }) => y))) / 2 };
  };
  return { gap, from: middle(0), to: middle(1) };
}

/** Whether the line from p to q meets a convex shape (or a line, a shape of two points). */
function meets(p: Point, q: Point, shape: readonly Point[]): boolean {
  let [low, high] = [0, 1];
  if (shape.length === 2) {
    const side = (a: Point, b: Point, c: Point): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const [a, b] = shape as [Point, Point];
    return side(a, b, p) * side(a, b, q) <= 0 && side(p, q, a) * side(p, q, b) <= 0;
  }
  const turn = area2(shape) < 0 ? -1 : 1;
  for (let k = 0; k < shape.length; k += 1) {
    const [a, b] = [shape[k]!, shape[(k + 1) % shape.length]!];
    const [dx, dy] = [turn * (b.x - a.x), turn * (b.y - a.y)];
    const from = dx * (p.y - a.y) - dy * (p.x - a.x);
    const to = dx * (q.y - a.y) - dy * (q.x - a.x);
    if (from < 0 && to < 0) return false;
    if (from < 0) low = Math.max(low, from / (from - to));
    else if (to < 0) high = Math.min(high, from / (from - to));
    if (low > high) return false;
  }
  return true;
}
function area2(shape: readonly Point[]): number {
  let sum = 0;
  let a = shape.at(-1)!;
  for (const b of shape) {
    sum += a.x * b.y - b.x * a.y;
    a = b;
  }
  return sum;
}

/** How far a point is from a convex shape, mm: 0 inside it. */
function distance(point: Point, shape: readonly Point[]): number {
  const turn = area2(shape) < 0 ? -1 : 1;
  let [far, inside] = [Infinity, true];
  for (let k = 0; k < shape.length; k += 1) {
    const [a, b] = [shape[k]!, shape[(k + 1) % shape.length]!];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    if (turn * (dx * (point.y - a.y) - dy * (point.x - a.x)) < 0) inside = false;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    far = Math.min(far, Math.hypot(a.x + dx * t - point.x, a.y + dy * t - point.y));
  }
  return inside ? 0 : far;
}

/**
 * Whether a piece stands in a walker's way. What hangs on the wall takes no floor, a squat pan and the
 * level tray of a walk-in shower are walked over, and a coffee table or a plant in its pot is low or light, and moved aside. Chairs are pushed in, so a table is its top.
 */
export function inTheWay(item: ResolvedFurniture): boolean {
  return !item.setInto && !WALL_HUNG.includes(item.type) && item.type !== "HOOKS" && item.toiletType === undefined && item.enclosure?.shape !== "WALK_IN" && !isCoffeeTable(item) && !POTTED_PLANTS.includes(item.type);
}

const isLow = (item: ResolvedFurniture): boolean => item.type === "SOFA" || item.type === "ARMCHAIR" || (!item.boxed && furnitureHeight(item) <= LOW_PIECE);
/** The narrowest gap one person gets through beside a piece, past the other thing where that is given, mm. */
export const leastGap = (item: ResolvedFurniture, other?: ResolvedFurniture): number => isLow(item) || (other && isLow(other)) ? EDGE_PAST_LOW : EDGE_PAST;

/** Pieces nobody has to walk up to in order to live with them: a screen is watched from across the room. */
const NOT_VISITED: readonly FurnitureType[] = ["TV_STAND", "HEATER", "FIREPLACE", "CAR", "POOL", "BARBECUE", "PLANT", "PLANTER"];

/** A storey's floor with nothing standing on it: its points, and the steps between them that no wall is in the way of. */
interface Bare { x: number; y: number; columns: number; rows: number; floor: Uint8Array; right: Uint8Array; up: Uint8Array; built: Solid[] }
/** The floor with its furniture: the part each point is in, and what closes one part from another. */
interface Parts { bare: Bare; floor: Uint8Array; part: Int32Array; solids: Solid[]; lines: Array<{ shape: Point[]; box: Box }>; pairs: Array<{ a: Solid; b: Solid; gap: number; from: Point; to: Point }> }

/** Marks the steps between points that a shape is in the way of, and the points in it as no floor. */
function close({ x, y, columns, rows }: Bare, floor: Uint8Array, right: Uint8Array, up: Uint8Array, shape: readonly Point[], box: Box): void {
  const spans = (at: number, axis: "x" | "y"): [number, number] => {
    const other = axis === "x" ? "y" : "x";
    let [low, high] = [Infinity, -Infinity];
    for (let k = 0; k < shape.length; k += 1) {
      const [p, q] = [shape[k]!, shape[(k + 1) % shape.length]!];
      if ((p[axis] < at) === (q[axis] < at)) continue;
      const value = p[other] + (q[other] - p[other]) * (at - p[axis]) / (q[axis] - p[axis]);
      if (value < low) low = value;
      if (value > high) high = value;
    }
    return [low, high];
  };
  for (let j = Math.max(0, Math.ceil((box.y0 - y) / STEP)); j <= Math.min(rows - 1, Math.floor((box.y1 - y) / STEP)); j += 1) {
    const [low, high] = spans(y + j * STEP, "y");
    for (let i = Math.max(0, Math.floor((low - x) / STEP)); i <= Math.min(columns - 1, Math.floor((high - x) / STEP)); i += 1) {
      right[i * rows + j] = 1;
      if (x + i * STEP >= low) floor[i * rows + j] = 0;
    }
  }
  for (let i = Math.max(0, Math.ceil((box.x0 - x) / STEP)); i <= Math.min(columns - 1, Math.floor((box.x1 - x) / STEP)); i += 1) {
    const [low, high] = spans(x + i * STEP, "x");
    for (let j = Math.max(0, Math.floor((low - y) / STEP)); j <= Math.min(rows - 1, Math.floor((high - y) / STEP)); j += 1) up[i * rows + j] = 1;
  }
}

/** Whether someone goes through an opening: not a window, a door over a drop or the open side of a flight. */
const passable = (opening: ResolvedOpening): boolean => opening.type !== "WINDOW" && !opening.drop && !opening.edge;

function bareFloor(plan: ResolvedPlan, openings: readonly ResolvedOpening[], built: readonly Built[]): Bare | undefined {
  if (plan.rooms.length === 0) return undefined;
  const [minX, maxX] = [Math.min(...plan.rooms.map(({ bounds }) => bounds.minX)), Math.max(...plan.rooms.map(({ bounds }) => bounds.maxX))];
  const [minY, maxY] = [Math.min(...plan.rooms.map(({ bounds }) => bounds.minY)), Math.max(...plan.rooms.map(({ bounds }) => bounds.maxY))];
  const columns = Math.ceil((maxX - minX) / STEP);
  const rows = Math.ceil((maxY - minY) / STEP);
  // A wall is solid but for the doors and openings in it.
  const cuts = openings.filter(passable).map((opening) => {
    const inward = openingInward(opening);
    const reach = Math.max(opening.faces.inside, opening.faces.outside, opening.wallThickness) + 10;
    const at = ({ x, y }: Point, by: number): Point => ({ x: x + inward.x * by, y: y + inward.y * by });
    const shape = [at(opening.start, -reach), at(opening.end, -reach), at(opening.end, reach), at(opening.start, reach)];
    return { shape, box: boxOf(shape) };
  });
  const walls = plan.walls.filter((wall) => wall.thickness > 0).flatMap((wall) => {
    let pieces = [wallPoints(wall)];
    for (const cut of cuts) pieces = pieces.flatMap((piece) => apart(boxOf(piece), cut.box) < 0 ? subtractConvex(piece, cut.shape) : [piece]);
    return pieces;
  }).filter((piece) => area(piece) > 1);
  const bare: Bare = {
    x: minX + START, y: minY + START, columns, rows, floor: new Uint8Array(columns * rows), right: new Uint8Array(columns * rows), up: new Uint8Array(columns * rows),
    built: [...walls.map((shape) => ({ shape, describe: "the wall" })), ...built].map((thing) => ({ shape: thing.shape, box: boxOf(thing.shape), built: thing, low: false }))
  };
  for (const room of plan.rooms) {
    const { bounds } = room;
    for (let i = Math.max(0, Math.ceil((bounds.minX - bare.x) / STEP)); i < columns && bare.x + i * STEP <= bounds.maxX; i += 1) {
      for (let j = Math.max(0, Math.ceil((bounds.minY - bare.y) / STEP)); j < rows && bare.y + j * STEP <= bounds.maxY; j += 1) {
        if (!room.half || spaceContains(room, { x: bare.x + i * STEP, y: bare.y + j * STEP })) bare.floor[i * rows + j] = 1;
      }
    }
  }
  for (const { shape, box } of bare.built) close(bare, bare.floor, bare.right, bare.up, shape, box);
  return bare;
}

function partsOf(bare: Bare, furniture: readonly ResolvedFurniture[]): Parts {
  const { columns, rows } = bare;
  const [floor, right, up] = [bare.floor.slice(), bare.right.slice(), bare.up.slice()];
  const pieces = furniture.filter(inTheWay).flatMap((item) => [...bodyParts(item), ...attachedParts(item)].map((shape): Solid => ({ shape, box: boxOf(shape), item, low: isLow(item) })));
  const solids = [...pieces, ...bare.built];
  const lines: Parts["lines"] = [];
  const pairs: Parts["pairs"] = [];
  for (const { shape, box } of pieces) close(bare, floor, right, up, shape, box);
  for (let first = 0; first < pieces.length; first += 1) {
    const a = pieces[first]!;
    for (let second = first + 1; second < solids.length; second += 1) {
      const b = solids[second]!;
      if (a.item === b.item || apart(a.box, b.box) >= leastGap(a.item!, b.item) - ROUNDING) continue;
      const { gap, from, to } = separation(a.shape, b.shape).by <= 0 ? { gap: 0, from: a.shape[0]!, to: a.shape[0]! } : nearest(a.shape, b.shape);
      if (gap >= leastGap(a.item!, b.item) - ROUNDING) continue;
      pairs.push({ a, b, gap, from, to });
      if (gap <= 0.01) continue;
      const line = { shape: [from, to], box: boxOf([from, to]) };
      lines.push(line);
      close(bare, floor, right, up, line.shape, line.box);
    }
  }
  const part = new Int32Array(columns * rows);
  const pending: number[] = [];
  let count = 0;
  for (let from = 0; from < part.length; from += 1) {
    if (!floor[from] || part[from]) continue;
    count += 1;
    part[from] = count;
    pending.push(from);
    while (pending.length > 0) {
      const at = pending.pop()!;
      const j = at % rows;
      const visit = (to: number): void => { if (floor[to] && !part[to]) { part[to] = count; pending.push(to); } };
      if (at + rows < part.length && !right[at]) visit(at + rows);
      if (at >= rows && !right[at - rows]) visit(at - rows);
      if (j + 1 < rows && !up[at]) visit(at + 1);
      if (j > 0 && !up[at - 1]) visit(at - 1);
    }
  }
  return { bare, floor, part, solids, lines, pairs };
}

/** The part of the floor a point is in, by the nearest of the points round it with nothing between. */
function partAt({ bare: { x, y, columns, rows }, floor, part, solids, lines }: Parts, point: Point): number {
  const [i, j] = [Math.floor((point.x - x) / STEP), Math.floor((point.y - y) / STEP)];
  const near = { x0: point.x - STEP, x1: point.x + STEP, y0: point.y - STEP, y1: point.y + STEP };
  const between = [...solids, ...lines].filter(({ box }) => apart(box, near) <= 0);
  return [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]
    .filter(([a, b]) => a! >= 0 && b! >= 0 && a! < columns && b! < rows && floor[a! * rows + b!])
    .map(([a, b]) => ({ at: a! * rows + b!, to: { x: x + a! * STEP, y: y + b! * STEP } }))
    .sort((p, q) => Math.hypot(p.to.x - point.x, p.to.y - point.y) - Math.hypot(q.to.x - point.x, q.to.y - point.y))
    .filter(({ to }) => between.every(({ shape }) => !meets(point, to, shape)))
    .map(({ at }) => part[at]!)[0] ?? 0;
}

/** Where someone stands at the near edge of a clearance: every 100mm along it or nearer, half of EDGE_PAST out from it. */
function standing({ area: shape }: ResolvedClearance): Point[] {
  const [a, b] = shape as [Point, Point];
  const far = shape.at(-1)!;
  const [width, depth] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(far.x - a.x, far.y - a.y) || 1];
  const out = { x: (far.x - a.x) / depth * STAND, y: (far.y - a.y) / depth * STAND };
  const count = Math.max(1, Math.ceil(width / STEP));
  return Array.from({ length: count }, (_, k) => {
    const t = (k + 0.5) / count;
    return { x: a.x + (b.x - a.x) * t + out.x, y: a.y + (b.y - a.y) * t + out.y };
  });
}

/** What has to be reached: the side of each piece it is used from, each side of a table people sit at, and every door. */
function placesOf(furniture: readonly ResolvedFurniture[], openings: readonly ResolvedOpening[]): Place[] {
  const places: Place[] = [];
  for (const item of furniture) {
    if (item.setInto || NOT_VISITED.includes(item.type) || isCoffeeTable(item)) continue;
    const seats: readonly string[] | undefined = item.type === "TABLE" ? item.chairs : undefined;
    const sides = new Map<Place["where"], Point[]>();
    for (const clearance of item.clearance) {
      if (clearance.where.includes("_") || (seats && !seats.includes(clearance.where)) || (item.type === "BED" && clearance.where === "FRONT")) continue;
      sides.set(clearance.where, [...sides.get(clearance.where) ?? [], ...standing(clearance)]);
    }
    for (const [where, points] of sides) places.push({ item, where, points });
  }
  for (const opening of openings) {
    if (!passable(opening)) continue;
    for (const clearance of opening.clearance) places.push({ opening, where: clearance.where, points: standing(clearance) });
  }
  return places;
}

/** The parts of the floor a person stands in at a place, with room to stand: none where there is none at all. */
function partsAt(all: Parts, { points }: Place): Set<number> {
  const found = new Set<number>();
  const round = boxOf(points);
  const nearby = ({ box }: { box: Box }): boolean => apart(box, round) <= EDGE_PAST;
  const parts = { ...all, solids: all.solids.filter(nearby), lines: all.lines.filter(nearby) };
  for (const point of points) {
    const near = { x0: point.x - STAND, x1: point.x + STAND, y0: point.y - STAND, y1: point.y + STAND };
    if (parts.solids.some(({ shape, box, low }) => apart(box, near) < 0 && distance(point, shape) < (low ? EDGE_PAST_LOW - STAND : STAND) - ROUNDING)) continue;
    const part = partAt(parts, point);
    if (part) found.add(part);
  }
  return found;
}

/** Whether the floor round a gap is in more than one part, as it is wherever the gap closes a way. */
function parting({ bare: { x, y, columns, rows }, part }: Parts, { a, b }: Parts["pairs"][number]): boolean {
  let one = 0;
  const [x0, x1] = [Math.max(a.box.x0, b.box.x0) - ROUND_GAP, Math.min(a.box.x1, b.box.x1) + ROUND_GAP];
  const [y0, y1] = [Math.max(a.box.y0, b.box.y0) - ROUND_GAP, Math.min(a.box.y1, b.box.y1) + ROUND_GAP];
  for (let i = Math.max(0, Math.floor((x0 - x) / STEP)); i < columns && x + i * STEP <= x1; i += 1) {
    for (let j = Math.max(0, Math.floor((y0 - y) / STEP)); j < rows && y + j * STEP <= y1; j += 1) {
      const at = part[i * rows + j]!;
      if (at && at !== one) {
        if (one) return true;
        one = at;
      }
    }
  }
  return false;
}

/** The parts of the floor on the two sides of a gap: where someone comes out at either end of it. */
function sidesOf(parts: Parts, { a, b }: Parts["pairs"][number]): [number, number] | undefined {
  const { by, along: u } = separation(a.shape, b.shape);
  // Overlapping pieces are a fault of their own.
  if (by < -ROUNDING * 2) return undefined;
  const { gap, from, to } = by <= 0.01 ? { gap: 0, from: undefined, to: undefined } : nearest(a.shape, b.shape);
  const across = from && to ? { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap } : u;
  const along = { x: -across.y, y: across.x };
  const dot = (p: Point, q: Point): number => p.x * q.x + p.y * q.y;
  const faceA = Math.max(...a.shape.map((point) => dot(point, across)));
  const faceB = Math.min(...b.shape.map((point) => dot(point, across)));
  const span = (shape: Point[], face: number): [number, number] => {
    const on = shape.filter((point) => Math.abs(dot(point, across) - face) <= 1).map((point) => dot(point, along));
    return [Math.min(...on), Math.max(...on)];
  };
  const [[a0, a1], [b0, b1]] = [span(a.shape, faceA), span(b.shape, faceB)];
  const [low, high] = [Math.max(a0, b0), Math.min(a1, b1)];
  const middle = (faceA + faceB) / 2;
  const at = (s: number, t: number): Point => ({ x: along.x * s + across.x * t, y: along.y * s + across.y * t });
  // A wall between the two is what closes the way there, not the gap.
  const others = parts.solids.filter((solid) => solid !== a && solid !== b && apart(solid.box, a.box) < EDGE_PAST && apart(solid.box, b.box) < EDGE_PAST);
  if (from && to && others.some(({ shape }) => meets(from, to, shape))) return undefined;
  const outside = (edge: number, way: number): number => {
    for (const by of [30, 80, 130, 200, 300]) {
      // Past the end of the gap, in the middle of it, or beside whichever of the two goes on.
      for (const aside of [0, -60, 60, -150, 150]) {
        const point = at(edge + way * by, middle + aside);
        const turn = at(edge + way * by, middle);
        const start = at(edge + way, middle);
        const near = boxOf([start, turn, point]);
        if (parts.solids.some(({ shape, box }) => apart(box, near) <= 0 && (meets(start, turn, shape) || meets(turn, point, shape)))) continue;
        const part = partAt(parts, point);
        if (part) return part;
      }
    }
    return 0;
  };
  const ends: [number, number] = [outside(Math.min(low, high), -1), outside(Math.max(low, high), 1)];
  return ends[0] && ends[1] && ends[0] !== ends[1] ? ends : undefined;
}

/** What blockedWays is given: the doors someone comes in by, and what else is built on the storey. */
export interface WaysOptions { openings: readonly ResolvedOpening[]; from: readonly ResolvedOpening[]; built: readonly Built[] }

/** The ways of a storey: what is cut off on it as it is, and with a piece moved. */
export interface Ways {
  blocked: BlockedWay[];
  /** Whether, with `piece` standing as `moved` instead, everything in `places` is reached and nothing else is cut off. */
  opens: (piece: ResolvedFurniture, moved: ResolvedFurniture, places: readonly Place[]) => boolean;
}

export function waysOf(plan: ResolvedPlan, { openings, from, built }: WaysOptions): Ways {
  const rooms = new Set(plan.rooms.map(({ name }) => name));
  // In an order of their own: that of the plan's keys means nothing.
  const at = (item: ResolvedFurniture): Point => item.footprint[0]!;
  const indoors = plan.furniture.filter((item) => rooms.has(item.room)).sort((a, b) => a.type < b.type ? -1 : a.type > b.type ? 1 : at(a).x - at(b).x || at(a).y - at(b).y);
  const ways = [...openings].sort((a, b) => a.start.x - b.start.x || a.start.y - b.start.y);
  const bare = indoors.length > 0 ? bareFloor(plan, openings, built) : undefined;
  if (!bare) return { blocked: [], opens: () => true };
  const look = (furniture: readonly ResolvedFurniture[]): { blocked: BlockedWay[]; cut: Place[] } => {
    const parts = partsOf(bare, furniture);
    const places = placesOf(furniture, ways).map((place) => ({ place, at: partsAt(parts, place) })).filter(({ at }) => at.size > 0);
    const reached = new Set<number>();
    const doors = places.filter(({ place }) => place.opening);
    for (const { place, at } of doors) if (from.includes(place.opening!)) for (const part of at) reached.add(part);
    const waiting = (): typeof places => places.filter(({ at }) => ![...at].some((part) => reached.has(part)));
    if (reached.size > 0 && waiting().length === 0) return { blocked: [], cut: [] };
    const gaps = parts.pairs.flatMap((pair) => {
      const sides = parting(parts, pair) ? sidesOf(parts, pair) : undefined;
      return sides ? [{ pair, sides }] : [];
    }).sort(({ pair: p }, { pair: q }) => q.gap - p.gap || p.from.x - q.from.x || p.from.y - q.from.y);
    const narrowest = new Map<number, (typeof gaps)[number]>();
    const found = new Map<(typeof gaps)[number], Place[]>();
    const cut: Place[] = [];
    for (let left = waiting(); left.length > 0; left = waiting()) {
      // The widest gap that leads on from where one can get to: through it, and through what it opens, in turn.
      const next = gaps.find(({ sides }) => reached.has(sides[0]) !== reached.has(sides[1]));
      if (!next) {
        // No way in at all but by a door of its own, or none: that is for the checks of doors.
        const own = doors.find((door) => left.includes(door)) ?? left[0]!;
        for (const part of own.at) reached.add(part);
        continue;
      }
      const [to, back] = reached.has(next.sides[0]) ? [next.sides[1], next.sides[0]] : [next.sides[0], next.sides[1]];
      const before = narrowest.get(back);
      const least = before && before.pair.gap <= next.pair.gap ? before : next;
      narrowest.set(to, least);
      reached.add(to);
      for (const { place, at } of left) {
        if (!at.has(to)) continue;
        found.set(least, [...found.get(least) ?? [], place]);
        cut.push(place);
      }
    }
    return {
      cut,
      blocked: [...found].map(([{ pair: { a, b, gap, from: p, to: q } }, behind]) => ({
        // The piece that is cut off first, where only the other is not.
        between: b.item && behind.some(({ item }) => item === b.item) && !behind.some(({ item }) => item === a.item) ? [b.item, a.item!] : [a.item!, b.item ?? b.built!],
        gap, across: [p, q], places: behind
      }))
    };
  };
  const now = look(indoors);
  const same = (a: Place, b: Place): boolean => (a.item ?? a.opening) === (b.item ?? b.opening) && a.where === b.where;
  return {
    blocked: now.blocked,
    opens: (piece, moved, places) => {
      const { cut } = look(indoors.map((item) => item === piece ? moved : item));
      const was = cut.map((place) => place.item === moved ? { ...place, item: piece } : place);
      return !was.some((place) => places.some((wanted) => same(place, wanted)) || !now.cut.some((before) => same(place, before)));
    }
  };
}
