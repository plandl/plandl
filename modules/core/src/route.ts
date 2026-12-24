import type { Point } from "./types.js";
import { anticlockwise, area, signedArea } from "./polygons.js";

// The plot's geometry: its polygon, what lies inside it, and the paths routed across it. A path runs from one end to
// the other in straight pieces along X and Y, round the sockets and the trees, the shortest way with few turns; its
// first and last pieces run square out of the gate or the entrance it starts or ends at.

export interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const EPSILON = 1e-6;

export function boxOf(points: readonly Point[]): Box {
  return {
    minX: Math.min(...points.map((point) => point.x)),
    maxX: Math.max(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxY: Math.max(...points.map((point) => point.y))
  };
}

export function boxPoints(box: Box): Point[] {
  return [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];
}

/** How much two boxes overlap, mm²: 0 when they only touch. */
export function boxOverlap(a: Box, b: Box): number {
  return Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)) * Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));
}

/** Whether a point lies inside a polygon (on its edge counts as inside). */
export function insidePolygon(point: Point, polygon: readonly Point[]): boolean {
  for (let index = 0; index < polygon.length; index += 1) {
    if (onSegment(point, polygon[index]!, polygon[(index + 1) % polygon.length]!)) return true;
  }
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const a = polygon[index]!;
    const b = polygon[previous]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function onSegment(point: Point, a: Point, b: Point): boolean {
  const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
  const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (Math.abs(cross) > 0.5 * Math.sqrt(lengthSquared)) return false;
  const dot = (point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y);
  return dot >= -0.5 && dot <= lengthSquared + 0.5;
}

/** Whether the open segments ab and cd cross each other (not just touch). */
export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return ((d1 > EPSILON && d2 < -EPSILON) || (d1 < -EPSILON && d2 > EPSILON)) && ((d3 > EPSILON && d4 < -EPSILON) || (d3 < -EPSILON && d4 > EPSILON));
}

/** Whether a polygon's edges cross one another: two edges that are not neighbours meeting or crossing. */
export function selfCrossing(polygon: readonly Point[]): [number, number] | undefined {
  const count = polygon.length;
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 2; j < count; j += 1) {
      if (i === 0 && j === count - 1) continue;
      if (segmentsCross(polygon[i]!, polygon[(i + 1) % count]!, polygon[j]!, polygon[(j + 1) % count]!)) return [i + 1, j + 1];
    }
  }
  return undefined;
}

/** Whether a convex polygon lies wholly inside `polygon`: its corners inside, and no edge of `polygon` cutting through it. */
export function convexInside(piece: readonly Point[], polygon: readonly Point[]): boolean {
  if (!piece.every((point) => insidePolygon(point, polygon))) return false;
  const ring = anticlockwise(piece);
  // A corner of the polygon strictly inside the piece, or an edge of the polygon crossing an edge of the piece.
  const strictlyInside = (point: Point): boolean => ring.every((a, index) => {
    const b = ring[(index + 1) % ring.length]!;
    return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 1;
  });
  if (polygon.some(strictlyInside)) return false;
  for (let i = 0; i < polygon.length; i += 1) {
    for (let j = 0; j < ring.length; j += 1) {
      if (segmentsCross(polygon[i]!, polygon[(i + 1) % polygon.length]!, ring[j]!, ring[(j + 1) % ring.length]!)) return false;
    }
  }
  return true;
}

/** The polygon as triangles (ear clipping), anticlockwise. Each triangle is convex, for clipping. */
export function triangles(polygon: readonly Point[]): Point[][] {
  const ring = anticlockwise(polygon);
  const indices = ring.map((_, index) => index);
  const output: Point[][] = [];
  const cross = (a: Point, b: Point, c: Point): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let guard = 0;
  while (indices.length > 3 && guard < 10000) {
    guard += 1;
    let clipped = false;
    for (let k = 0; k < indices.length; k += 1) {
      const a = ring[indices[(k + indices.length - 1) % indices.length]!]!;
      const b = ring[indices[k]!]!;
      const c = ring[indices[(k + 1) % indices.length]!]!;
      if (cross(a, b, c) <= EPSILON) continue;
      const others = indices.filter((index) => ring[index] !== a && ring[index] !== b && ring[index] !== c);
      if (others.some((index) => {
        const p = ring[index]!;
        return cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
      })) continue;
      output.push([a, b, c]);
      indices.splice(k, 1);
      clipped = true;
      break;
    }
    // A run of points in a line: drop the middle one.
    if (!clipped) indices.splice(0, 1);
  }
  if (indices.length === 3) {
    const piece = indices.map((index) => ring[index]!);
    if (area(piece) > EPSILON) output.push(piece);
  }
  return output;
}

/** Convex pieces that make up the polygon: its triangles, joined into larger convex pieces where they can be. */
export function convexPieces(polygon: readonly Point[]): Point[][] {
  const pieces = triangles(polygon);
  const convex = (ring: Point[]): boolean => ring.every((a, index) => {
    const b = ring[(index + 1) % ring.length]!;
    const c = ring[(index + 2) % ring.length]!;
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) >= -EPSILON;
  });
  const same = (p: Point, q: Point): boolean => Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6;
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < pieces.length; i += 1) {
      for (let j = i + 1; j < pieces.length; j += 1) {
        const a = pieces[i]!;
        const b = pieces[j]!;
        // A shared edge: a runs p→q and b runs q→p.
        for (let k = 0; k < a.length; k += 1) {
          const p = a[k]!;
          const q = a[(k + 1) % a.length]!;
          const m = b.findIndex((point, n) => same(point, q) && same(b[(n + 1) % b.length]!, p));
          if (m < 0) continue;
          const joined = [...a.slice(0, k + 1), ...[...b.slice(m + 2), ...b.slice(0, m)].filter(Boolean), ...a.slice(k + 1)];
          const ring = joined.filter((point, n) => !same(point, joined[(n + 1) % joined.length]!));
          if (ring.length >= 3 && convex(ring) && signedArea(ring) > 0) {
            pieces.splice(j, 1);
            pieces[i] = ring;
            merged = true;
            break outer;
          }
        }
      }
    }
  }
  return pieces;
}

/** A rectangle `half` either side of the straight piece from `a` to `b`, reaching `endHalf` past each end. */
export function band(a: Point, b: Point, half: number, endHalf = 0): Point[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < EPSILON) return boxPoints({ minX: a.x - half, maxX: a.x + half, minY: a.y - half, maxY: a.y + half });
  const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const n = { x: -u.y, y: u.x };
  const start = { x: a.x - u.x * endHalf, y: a.y - u.y * endHalf };
  const end = { x: b.x + u.x * endHalf, y: b.y + u.y * endHalf };
  return anticlockwise([
    { x: start.x + n.x * half, y: start.y + n.y * half },
    { x: start.x - n.x * half, y: start.y - n.y * half },
    { x: end.x - n.x * half, y: end.y - n.y * half },
    { x: end.x + n.x * half, y: end.y + n.y * half }
  ]);
}

export interface RouteEnd {
  /** Where the path ends: the middle of a gate, or a socket's entrance. */
  point: Point;
  /** Out from there into the open, square to the fence or the socket's side. */
  out: Point;
}

export interface RouteInput {
  from: RouteEnd;
  to: RouteEnd;
  width: number;
  /** What the path goes round: the sockets, the trees' trunks, plants and furniture. */
  obstacles: Box[];
  /** The plot's land. */
  polygon: readonly Point[];
}

/** A turn costs as much as this much more length, mm: of two routes nearly as long, the one with fewer turns wins. */
/** What a turn costs a path, in mm of length: few turns over a slightly shorter way. */
export const TURN_COST = 2000;

/**
 * The middle line of a path from one end to the other: out of the first end square to it, then along X and Y round
 * the obstacles, inside the plot, and square into the last end. Undefined when there is no way through.
 */
export function routePath(input: RouteInput): Point[] | undefined {
  const { from, to, width, obstacles, polygon } = input;
  const half = width / 2;
  // Two ends that face each other, too near for a turn between them: straight across.
  const across = { x: to.point.x - from.point.x, y: to.point.y - from.point.y };
  const gap = across.x * from.out.x + across.y * from.out.y;
  if (gap >= 0 && gap < width && from.out.x * to.out.x + from.out.y * to.out.y < -1 + EPSILON && Math.hypot(across.x, across.y) - gap < 1) return [from.point, to.point];
  const start = { x: from.point.x + from.out.x * half, y: from.point.y + from.out.y * half };
  const end = { x: to.point.x + to.out.x * half, y: to.point.y + to.out.y * half };
  const free = (box: Box): boolean => obstacles.every((obstacle) => boxOverlap(obstacle, box) < 1) && convexInside(boxPoints(box), polygon);

  // Where the path may run: through the ends, and just clear of each obstacle and of the plot's edges.
  const plot = boxOf(polygon);
  const xs = new Set<number>([start.x, end.x]);
  const ys = new Set<number>([start.y, end.y]);
  for (const obstacle of obstacles) {
    xs.add(obstacle.minX - half);
    xs.add(obstacle.maxX + half);
    ys.add(obstacle.minY - half);
    ys.add(obstacle.maxY + half);
  }
  for (const point of polygon) {
    xs.add(point.x + half);
    xs.add(point.x - half);
    ys.add(point.y + half);
    ys.add(point.y - half);
  }
  const round = (value: number): number => Math.round(value * 10) / 10;
  const columns = [...new Set([...xs].map(round))].filter((value) => value >= plot.minX + half - EPSILON && value <= plot.maxX - half + EPSILON).sort((a, b) => a - b);
  const rows = [...new Set([...ys].map(round))].filter((value) => value >= plot.minY + half - EPSILON && value <= plot.maxY - half + EPSILON).sort((a, b) => a - b);
  const startAt = [columns.indexOf(round(start.x)), rows.indexOf(round(start.y))];
  const endAt = [columns.indexOf(round(end.x)), rows.indexOf(round(end.y))];
  if (startAt.includes(-1) || endAt.includes(-1)) return undefined;

  const square = (i: number, j: number): Box => ({ minX: columns[i]! - half, maxX: columns[i]! + half, minY: rows[j]! - half, maxY: rows[j]! + half });
  const nodeFree = new Map<string, boolean>();
  const isFree = (i: number, j: number): boolean => {
    const key = `${i},${j}`;
    let value = nodeFree.get(key);
    if (value === undefined) {
      value = free(square(i, j));
      nodeFree.set(key, value);
    }
    return value;
  };
  // The ends may lie in the plot's corner or against an obstacle: they are free if their own stretch is.
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const fromDirection = Math.abs(from.out.x) > Math.abs(from.out.y) ? (from.out.x > 0 ? 0 : 1) : from.out.y > 0 ? 2 : 3;
  const intoDirection = (() => {
    const into = { x: -to.out.x, y: -to.out.y };
    return Math.abs(into.x) > Math.abs(into.y) ? (into.x > 0 ? 0 : 1) : into.y > 0 ? 2 : 3;
  })();
  const axisAligned = (out: Point): boolean => Math.abs(out.x) < EPSILON || Math.abs(out.y) < EPSILON;

  // Dijkstra over (column, row, direction of the last step), cost = length + turns.
  type State = { i: number; j: number; d: number };
  const key = (state: State): string => `${state.i},${state.j},${state.d}`;
  const best = new Map<string, number>();
  const previous = new Map<string, string>();
  const states = new Map<string, State>();
  const queue: Array<{ state: State; cost: number; order: number }> = [];
  let order = 0;
  const push = (state: State, cost: number, from?: string): void => {
    const k = key(state);
    if ((best.get(k) ?? Infinity) <= cost + EPSILON) return;
    best.set(k, cost);
    states.set(k, state);
    if (from !== undefined) previous.set(k, from);
    queue.push({ state, cost, order: order++ });
  };
  const initial: State = { i: startAt[0]!, j: startAt[1]!, d: axisAligned(from.out) ? fromDirection : -1 };
  push(initial, 0);
  let found: string | undefined;
  while (queue.length > 0) {
    let pick = 0;
    for (let index = 1; index < queue.length; index += 1) {
      const a = queue[index]!;
      const b = queue[pick]!;
      if (a.cost < b.cost - EPSILON || (Math.abs(a.cost - b.cost) <= EPSILON && a.order < b.order)) pick = index;
    }
    const { state, cost } = queue.splice(pick, 1)[0]!;
    const k = key(state);
    if ((best.get(k) ?? Infinity) < cost - EPSILON) continue;
    if (state.i === endAt[0] && state.j === endAt[1]) {
      found = k;
      break;
    }
    steps.forEach(([di, dj], d) => {
      const i = state.i + di;
      const j = state.j + dj;
      if (i < 0 || j < 0 || i >= columns.length || j >= rows.length) return;
      if (!isFree(i, j) && !(i === endAt[0] && j === endAt[1])) return;
      const a = { x: columns[state.i]!, y: rows[state.j]! };
      const b = { x: columns[i]!, y: rows[j]! };
      // The stretch swept, but not round an end, whose square may lean on a slanting fence or on its socket.
      const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      const trimStart = state === initial ? Math.min(half, length / 2) : 0;
      const trimEnd = i === endAt[0] && j === endAt[1] ? Math.min(half, length / 2) : 0;
      const ux = Math.sign(b.x - a.x);
      const uy = Math.sign(b.y - a.y);
      const a2 = { x: a.x + ux * trimStart, y: a.y + uy * trimStart };
      const b2 = { x: b.x - ux * trimEnd, y: b.y - uy * trimEnd };
      const reach = { x: ux === 0 ? half : 0, y: uy === 0 ? half : 0 };
      const ends = { x: ux === 0 ? 0 : half, y: uy === 0 ? 0 : half };
      const stretch: Box = {
        minX: Math.min(a2.x, b2.x) - reach.x - (ux !== 0 && trimStart === 0 && ux > 0 ? ends.x : 0) - (ux < 0 && trimEnd === 0 ? ends.x : 0),
        maxX: Math.max(a2.x, b2.x) + reach.x + (ux < 0 && trimStart === 0 ? ends.x : 0) + (ux > 0 && trimEnd === 0 ? ends.x : 0),
        minY: Math.min(a2.y, b2.y) - reach.y - (uy > 0 && trimStart === 0 ? ends.y : 0) - (uy < 0 && trimEnd === 0 ? ends.y : 0),
        maxY: Math.max(a2.y, b2.y) + reach.y + (uy < 0 && trimStart === 0 ? ends.y : 0) + (uy > 0 && trimEnd === 0 ? ends.y : 0)
      };
      if (!free(stretch)) return;
      let step = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      if (state.d >= 0 && state.d !== d) step += TURN_COST;
      if (i === endAt[0] && j === endAt[1] && axisAligned(to.out) && d !== intoDirection) step += TURN_COST;
      push({ i, j, d }, cost + step, k);
    });
  }
  if (!found) return undefined;
  const route: Point[] = [];
  for (let k: string | undefined = found; k !== undefined; k = previous.get(k)) {
    const state = states.get(k)!;
    route.unshift({ x: columns[state.i]!, y: rows[state.j]! });
  }
  const points = [from.point, ...route, to.point];
  // Drop repeated points and the middle of three in a line.
  const kept: Point[] = [];
  for (const point of points) {
    const last = kept.at(-1);
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 1) continue;
    const before = kept.at(-2);
    if (before && last && Math.abs((last.x - before.x) * (point.y - last.y) - (last.y - before.y) * (point.x - last.x)) < 1) kept.pop();
    kept.push(point);
  }
  return kept;
}

/** The paving of a path along its middle line: a band along each piece, and a square at each turn. */
export function pathPolygons(points: readonly Point[], width: number): Point[][] {
  const half = width / 2;
  const output: Point[][] = [];
  for (let index = 0; index + 1 < points.length; index += 1) output.push(band(points[index]!, points[index + 1]!, half));
  for (let index = 1; index + 1 < points.length; index += 1) {
    const at = points[index]!;
    output.push(boxPoints({ minX: at.x - half, maxX: at.x + half, minY: at.y - half, maxY: at.y + half }));
  }
  return output;
}

/** The point `distance` along a line of points from its start, and the way it runs there. */
export function alongLine(points: readonly Point[], distance: number): { point: Point; direction: Point } | undefined {
  let left = distance;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < EPSILON) continue;
    const direction = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    if (left <= length + EPSILON) return { point: { x: a.x + direction.x * left, y: a.y + direction.y * left }, direction };
    left -= length;
  }
  return undefined;
}

export function lineLength(points: readonly Point[]): number {
  let total = 0;
  for (let index = 0; index + 1 < points.length; index += 1) total += Math.hypot(points[index + 1]!.x - points[index]!.x, points[index + 1]!.y - points[index]!.y);
  return total;
}

/** What a route costs: its length and its turns. */
export function routeCost(points: readonly Point[]): number {
  return lineLength(points) + TURN_COST * Math.max(0, points.length - 2);
}
