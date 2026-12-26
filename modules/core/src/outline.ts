import type { OutlineBeyond, OutlineEdge, Point, ResolvedOutline, WallSide } from "./types.js";

// The ground a terrace or a carport covers. Each stands on grid cells, as a room does, and reaches past its grid lines
// by the rule the outer walls follow: an outer wall stands on its line with its inner part inside (half
// INNER_THICKNESS, or half BEARING_THICKNESS on a BEARING line) and the rest, the outer part, outside. So where an
// edge faces the open, it lies that outer part past its grid line, flush with the outer faces of walls on the same
// line. Where it meets a wall of the building it stops at the wall's outer face; where it meets another terrace or a
// walkway (which keeps to its grid lines) it stays on the grid line they share, and of two terraces that would both
// reach into the same corner, the lower one keeps it, or the one further left of two that start at one line. Everything is rectilinear, so the work is done on the cells between
// all the coordinates.

export interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** One terrace member: its grid cells, and the compound it belongs to (members share the ground between them). */
export interface OutlineItem {
  i: [number, number];
  j: [number, number];
  compound: string;
}

/**
 * A space of the building on this storey, as grid index ranges. A half room is building only in its triangle and the
 * walls along its legs: `legs` names them, and `triangle` is the triangle itself.
 */
export interface OutlineIndoor {
  i: [number, number];
  j: [number, number];
  legs?: Array<"TOP" | "BOTTOM" | "LEFT" | "RIGHT">;
  triangle?: Point[];
}

export interface OutlineInput {
  /** Grid line positions, mm. */
  x: readonly number[];
  y: readonly number[];
  /** How far an outer wall on grid line `index` of this axis reaches past it: its outer part, mm (0 on a site). */
  outside: (axis: "X" | "Y", index: number) => number;
  /** The building on this storey: every room, stair and void. */
  indoor: OutlineIndoor[];
  /** Terrace members. */
  items: OutlineItem[];
  /** Walkways: paving on their grid cells, which terraces meet on the grid line. */
  walkways: Array<{ i: [number, number]; j: [number, number] }>;
  /** The plot: nothing reaches past its fence. */
  clip?: Box;
}

const NEAR = 1e-6;

function boxOf(minX: number, minY: number, maxX: number, maxY: number): Box {
  return { minX, minY, maxX, maxY };
}

function holds(box: Box, point: Point): boolean {
  return point.x > box.minX && point.x < box.maxX && point.y > box.minY && point.y < box.maxY;
}

/** The values in order, each once. */
export function sorted(values: number[]): number[] {
  const out: number[] = [];
  for (const value of [...values].sort((a, b) => a - b)) {
    if (out.length === 0 || value - out[out.length - 1]! > NEAR) out.push(value);
  }
  return out;
}

/** The cells of a compressed grid joined into rectangles: runs along X, then runs of equal rows along Y. */
export function rectanglesOf(xs: number[], ys: number[], filled: (a: number, b: number) => boolean): Box[] {
  const open: Array<{ a0: number; a1: number; b0: number; b1: number }> = [];
  const done: typeof open = [];
  for (let b = 0; b < ys.length - 1; b += 1) {
    const runs: typeof open = [];
    for (let a = 0; a < xs.length - 1; a += 1) {
      if (!filled(a, b)) continue;
      const last = runs.at(-1);
      if (last && last.a1 === a) last.a1 = a + 1;
      else runs.push({ a0: a, a1: a + 1, b0: b, b1: b + 1 });
    }
    for (let index = open.length - 1; index >= 0; index -= 1) {
      const block = open[index]!;
      const same = runs.findIndex((run) => run.a0 === block.a0 && run.a1 === block.a1);
      if (same >= 0) {
        block.b1 = b + 1;
        runs.splice(same, 1);
      } else {
        done.push(block);
        open.splice(index, 1);
      }
    }
    open.push(...runs);
  }
  done.push(...open);
  done.sort((p, q) => p.b0 - q.b0 || p.a0 - q.a0);
  return done.map((block) => boxOf(xs[block.a0]!, ys[block.b0]!, xs[block.a1]!, ys[block.b1]!));
}

/** A box as a polygon, anticlockwise from its low corner. */
export function boxPolygon(box: Box): Point[] {
  return [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];
}

/**
 * The boundary of the filled cells as anticlockwise polygons, the filled side on the left, and each stretch of it with
 * what lies beyond. Where two filled cells touch only at a corner, the loops turn left there and stay apart.
 */
function trace(xs: number[], ys: number[], filled: (a: number, b: number) => boolean, beyondAt: (point: Point) => OutlineBeyond): { polygons: Point[][]; edges: OutlineEdge[] } {
  interface Step { from: [number, number]; to: [number, number]; used: boolean }
  const steps: Step[] = [];
  const at = (a: number, b: number): boolean => a >= 0 && b >= 0 && a < xs.length - 1 && b < ys.length - 1 && filled(a, b);
  for (let b = 0; b < ys.length - 1; b += 1) {
    for (let a = 0; a < xs.length - 1; a += 1) {
      if (!at(a, b)) continue;
      if (!at(a, b - 1)) steps.push({ from: [a, b], to: [a + 1, b], used: false });
      if (!at(a + 1, b)) steps.push({ from: [a + 1, b], to: [a + 1, b + 1], used: false });
      if (!at(a, b + 1)) steps.push({ from: [a + 1, b + 1], to: [a, b + 1], used: false });
      if (!at(a - 1, b)) steps.push({ from: [a, b + 1], to: [a, b], used: false });
    }
  }
  const leaving = new Map<string, Step[]>();
  for (const step of steps) {
    const key = `${step.from[0]},${step.from[1]}`;
    leaving.set(key, [...(leaving.get(key) ?? []), step]);
  }
  const point = ([a, b]: [number, number]): Point => ({ x: xs[a]!, y: ys[b]! });
  const polygons: Point[][] = [];
  const edges: OutlineEdge[] = [];
  for (const first of steps) {
    if (first.used) continue;
    const loop: Step[] = [];
    let step: Step | undefined = first;
    while (step && !step.used) {
      step.used = true;
      loop.push(step);
      const direction = [step.to[0] - step.from[0], step.to[1] - step.from[1]];
      const next: Step[] = (leaving.get(`${step.to[0]},${step.to[1]}`) ?? []).filter((candidate) => !candidate.used);
      // Turn left where there is a choice: the cross product of the two directions is positive.
      next.sort((p, q) => {
        const turn = (s: Step): number => direction[0]! * (s.to[1] - s.from[1]) - direction[1]! * (s.to[0] - s.from[0]);
        return turn(q) - turn(p);
      });
      step = next[0];
    }
    // Each unit step with what lies just beyond its middle, then joined along straight runs of the same kind.
    const pieces = loop.map((s) => {
      const from = point(s.from);
      const to = point(s.to);
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      const outward = { x: (to.y - from.y) / length, y: -(to.x - from.x) / length };
      const probe = { x: (from.x + to.x) / 2 + outward.x * 0.5, y: (from.y + to.y) / 2 + outward.y * 0.5 };
      return { from, to, direction: `${Math.sign(to.x - from.x)},${Math.sign(to.y - from.y)}`, beyond: beyondAt(probe) };
    });
    // Start the loop where the direction or the kind changes, so no run is split across its start.
    const changes = (index: number): boolean => {
      const previous = pieces[(index + pieces.length - 1) % pieces.length]!;
      const current = pieces[index]!;
      return previous.direction !== current.direction || previous.beyond !== current.beyond;
    };
    const start = Math.max(0, pieces.findIndex((_, index) => changes(index)));
    const ordered = [...pieces.slice(start), ...pieces.slice(0, start)];
    const runs: OutlineEdge[] = [];
    let direction = "";
    for (const piece of ordered) {
      const last = runs.at(-1);
      if (last && direction === piece.direction && last.beyond === piece.beyond) last.end = piece.to;
      else runs.push({ start: piece.from, end: piece.to, beyond: piece.beyond });
      direction = piece.direction;
    }
    edges.push(...runs);
    // The polygon's corners: where the direction changes.
    const corners: Point[] = [];
    for (let index = 0; index < ordered.length; index += 1) {
      const previous = ordered[(index + ordered.length - 1) % ordered.length]!;
      if (previous.direction !== ordered[index]!.direction) corners.push(ordered[index]!.from);
    }
    if (corners.length >= 3) polygons.push(corners);
  }
  return { polygons, edges };
}

function inTriangle(point: Point, triangle: readonly Point[]): boolean {
  const [a, b, c] = triangle as [Point, Point, Point];
  const side = (p: Point, q: Point): number => (q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x);
  const [d1, d2, d3] = [side(a, b), side(b, c), side(c, a)];
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/**
 * The outline of every item, in the order given. Each is its grid rectangle, pushed out on every stretch of edge that
 * faces neither another terrace nor a walkway, less the building with the outer parts of its walls, less every other
 * item's and walkway's cells and the ground a lower item (or one further left) already claimed, and within the plot.
 */
export function outlines(input: OutlineInput): ResolvedOutline[] {
  const { x, y } = input;
  const countX = x.length - 1;
  const countY = y.length - 1;
  const cellOwner = new Map<string, number>();
  [...input.items, ...input.walkways].forEach((item, index) => {
    for (let i = item.i[0]; i < item.i[1]; i += 1) for (let j = item.j[0]; j < item.j[1]; j += 1) cellOwner.set(`${i},${j}`, index);
  });
  // A half room's rectangle is shaped by its diagonal wall: nothing grows toward it, as nothing grows toward another
  // terrace or a walkway.
  const halves = new Set<string>();
  for (const space of input.indoor) {
    if (!space.triangle) continue;
    for (let i = space.i[0]; i < space.i[1]; i += 1) for (let j = space.j[0]; j < space.j[1]; j += 1) halves.add(`${i},${j}`);
  }
  const outdoor = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < countX && j < countY && (cellOwner.has(`${i},${j}`) || halves.has(`${i},${j}`));
  const gridBox = (range: { i: [number, number]; j: [number, number] }): Box => boxOf(x[range.i[0]]!, y[range.j[0]]!, x[range.i[1]]!, y[range.j[1]]!);
  // The building: each indoor space's cells grown by the outer parts of the walls on its grid lines. A half room's
  // rectangle grows only past its legs; inside it, only its triangle is building, the rest open air.
  const grows = (space: OutlineIndoor, side: "TOP" | "BOTTOM" | "LEFT" | "RIGHT"): boolean => !space.legs || space.legs.includes(side);
  const building = input.indoor.map((space) => boxOf(
    x[space.i[0]]! - (grows(space, "LEFT") ? input.outside("X", space.i[0]) : 0),
    y[space.j[0]]! - (grows(space, "BOTTOM") ? input.outside("Y", space.j[0]) : 0),
    x[space.i[1]]! + (grows(space, "RIGHT") ? input.outside("X", space.i[1]) : 0),
    y[space.j[1]]! + (grows(space, "TOP") ? input.outside("Y", space.j[1]) : 0)
  ));
  // The walls along a half room's legs run on past its sharp corners, where they meet its diagonal wall, by as much.
  const tips = input.indoor.flatMap((space) => {
    if (!space.legs) return [];
    const box = gridBox(space);
    const [left, right, bottom, top] = [input.outside("X", space.i[0]), input.outside("X", space.i[1]), input.outside("Y", space.j[0]), input.outside("Y", space.j[1])];
    const flat = space.legs.includes("BOTTOM") ? [box.minY - bottom, box.minY] as const : [box.maxY, box.maxY + top] as const;
    const upright = space.legs.includes("LEFT") ? [box.minX - left, box.minX] as const : [box.maxX, box.maxX + right] as const;
    return [
      space.legs.includes("LEFT") ? boxOf(box.maxX, flat[0], box.maxX + right, flat[1]) : boxOf(box.minX - left, flat[0], box.minX, flat[1]),
      space.legs.includes("BOTTOM") ? boxOf(upright[0], box.maxY, upright[1], box.maxY + top) : boxOf(upright[0], box.minY - bottom, upright[1], box.minY)
    ];
  });
  const isBuilding = (point: Point): boolean => tips.some((tip) => holds(tip, point)) || input.indoor.some((space, index) => {
    if (!holds(building[index]!, point)) return false;
    if (!space.triangle) return true;
    return !holds(gridBox(space), point) || inTriangle(point, space.triangle);
  });
  const grids = input.items.map(gridBox);
  const paths = input.walkways.map(gridBox);

  // What each item reaches over before anything is taken off: its cells, a strip along each stretch of its edge that
  // faces neither another terrace, a walkway nor a half room, and a square at each corner where both edges grow.
  const reaches = input.items.map((item, index) => {
    const boxes: Box[] = [grids[index]!];
    const [i0, i1] = item.i;
    const [j0, j1] = item.j;
    const left = input.outside("X", i0);
    const right = input.outside("X", i1);
    const bottom = input.outside("Y", j0);
    const top = input.outside("Y", j1);
    for (let j = j0; j < j1; j += 1) {
      if (!outdoor(i0 - 1, j)) boxes.push(boxOf(x[i0]! - left, y[j]!, x[i0]!, y[j + 1]!));
      if (!outdoor(i1, j)) boxes.push(boxOf(x[i1]!, y[j]!, x[i1]! + right, y[j + 1]!));
    }
    for (let i = i0; i < i1; i += 1) {
      if (!outdoor(i, j0 - 1)) boxes.push(boxOf(x[i]!, y[j0]! - bottom, x[i + 1]!, y[j0]!));
      if (!outdoor(i, j1)) boxes.push(boxOf(x[i]!, y[j1]!, x[i + 1]!, y[j1]! + top));
    }
    if (!outdoor(i0 - 1, j0) && !outdoor(i0, j0 - 1)) boxes.push(boxOf(x[i0]! - left, y[j0]! - bottom, x[i0]!, y[j0]!));
    if (!outdoor(i1, j0) && !outdoor(i1 - 1, j0 - 1)) boxes.push(boxOf(x[i1]!, y[j0]! - bottom, x[i1]! + right, y[j0]!));
    if (!outdoor(i1, j1 - 1) && !outdoor(i1 - 1, j1)) boxes.push(boxOf(x[i1]!, y[j1]!, x[i1]! + right, y[j1]! + top));
    if (!outdoor(i0 - 1, j1 - 1) && !outdoor(i0, j1)) boxes.push(boxOf(x[i0]! - left, y[j1]!, x[i0]!, y[j1]! + top));
    return boxes.filter((box) => box.maxX - box.minX > NEAR && box.maxY - box.minY > NEAR);
  });

  // One compressed grid over every coordinate that matters, so each cell is wholly in or out of every box.
  const all = [...reaches.flat(), ...building, ...tips, ...grids, ...paths, ...(input.clip ? [input.clip] : [])];
  const xs = sorted([...x, ...all.flatMap((box) => [box.minX, box.maxX])]);
  const ys = sorted([...y, ...all.flatMap((box) => [box.minY, box.maxY])]);
  const centre = (a: number, b: number): Point => ({ x: (xs[a]! + xs[a + 1]!) / 2, y: (ys[b]! + ys[b + 1]!) / 2 });

  const claimed: Array<Set<string>> = input.items.map(() => new Set<string>());
  const inOrder = input.items.map((_, index) => index).sort((a, b) => input.items[a]!.j[0] - input.items[b]!.j[0] || input.items[a]!.i[0] - input.items[b]!.i[0]);
  for (const index of inOrder) {
    const own = new Set<string>();
    for (let b = 0; b < ys.length - 1; b += 1) {
      for (let a = 0; a < xs.length - 1; a += 1) {
        const middle = centre(a, b);
        if (!reaches[index]!.some((box) => holds(box, middle))) continue;
        if (input.clip && !holds(input.clip, middle)) continue;
        // Surfaces never reach into a half room's rectangle: its open half is shaped by the diagonal wall.
        if (building.some((box) => holds(box, middle)) || tips.some((tip) => holds(tip, middle))) continue;
        if (grids.some((box, other) => other !== index && holds(box, middle)) || paths.some((box) => holds(box, middle))) continue;
        if (claimed.some((cells) => cells.has(`${a},${b}`))) continue;
        own.add(`${a},${b}`);
      }
    }
    claimed[index] = own;
  }

  const cellAt = (point: Point): string | undefined => {
    const a = xs.findIndex((value, k) => k < xs.length - 1 && point.x > value && point.x < xs[k + 1]!);
    const b = ys.findIndex((value, k) => k < ys.length - 1 && point.y > value && point.y < ys[k + 1]!);
    return a < 0 || b < 0 ? undefined : `${a},${b}`;
  };
  return input.items.map((item, index) => {
    const own = claimed[index]!;
    const filled = (a: number, b: number): boolean => own.has(`${a},${b}`);
    const beyondAt = (point: Point): OutlineBeyond => {
      const cell = cellAt(point);
      const owner = (other: number): boolean => (cell !== undefined && claimed[other]!.has(cell)) || holds(grids[other]!, point);
      const others = input.items.map((_, other) => other).filter((other) => other !== index && owner(other));
      const found = others[0];
      if (found !== undefined) return input.items[found]!.compound === item.compound ? "MEMBER" : "TERRACE";
      if (paths.some((box) => holds(box, point))) return "WALKWAY";
      if (isBuilding(point)) return "BUILDING";
      return "OUTSIDE";
    };
    const pieces = rectanglesOf(xs, ys, filled);
    const { polygons, edges } = trace(xs, ys, filled, beyondAt);
    const area = pieces.reduce((sum, box) => sum + (box.maxX - box.minX) * (box.maxY - box.minY), 0);
    const bounds = pieces.length === 0
      ? gridBox(item)
      : boxOf(Math.min(...pieces.map((box) => box.minX)), Math.min(...pieces.map((box) => box.minY)), Math.max(...pieces.map((box) => box.maxX)), Math.max(...pieces.map((box) => box.maxY)));
    return { polygons, edges, pieces: pieces.map(boxPolygon), bounds, area };
  });
}

/** Whether a point lies on the ground an outline covers (its edges included). */
export function outlineHolds(outline: ResolvedOutline, point: Point, tolerance = NEAR): boolean {
  return outline.pieces.some((piece) => {
    const [low, , high] = piece as [Point, Point, Point, Point];
    return point.x > low.x - tolerance && point.x < high.x + tolerance && point.y > low.y - tolerance && point.y < high.y + tolerance;
  });
}

/** The side of a terrace compound's ground an edge of its outline is on, by the way the ground faces out across it. */
export function edgeSide(edge: OutlineEdge): WallSide {
  // Outlines run anticlockwise, the ground on their left, so the outside is on the right.
  const dx = edge.end.x - edge.start.x;
  const dy = edge.end.y - edge.start.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "BOTTOM" : "TOP";
  return dy > 0 ? "RIGHT" : "LEFT";
}
