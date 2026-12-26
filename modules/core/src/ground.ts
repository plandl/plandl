import { boxPolygon, rectanglesOf, sorted } from "./outline.js";
import type { Box } from "./outline.js";
import { anticlockwise, area, clipConvex, subtractConvex } from "./polygons.js";
import type { HalfCorner, Point, ResolvedPlan } from "./types.js";
import { groundStorey } from "./storeys.js";
import { halfTriangle } from "./half.js";

// The ground a building takes up on a plot: its own outline, not the rectangle round it. Each storey's part of it is
// recorded while the storey is laid out, where the grid lines and the walls on them are at hand, and put together here
// for the plot (plot.ts). Everything is given as convex pieces that do not overlap.

/** A storey's building, each space with the outer parts of its walls: rectangles, and half rooms cut along their diagonal. */
interface StoreyGround {
  boxes: Box[];
  cut: Point[][];
}

/** The ground a building takes up, in its plan's coordinates. */
export interface BuildingGround {
  /** The rooms of its ground storey, with their walls. */
  indoor: Point[][];
  /** Those and the ground storey's terraces: what stands on the land. A basement past the house lies under the land. */
  ground: Point[][];
  /** Every storey with its walls, terraces and balconies, from the basements up: where no tree or other building fits. */
  whole: Point[][];
}

const recorded = new WeakMap<object, StoreyGround>();

/** A half room with its walls: its rectangle grown by them, `grown`, up to the outer face of its diagonal. */
export function halfGround(bounds: Box, half: HalfCorner, grown: Box, outside: number): Point[] {
  const [corner, a, b] = halfTriangle(bounds, half) as [Point, Point, Point];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
  const out = normal.x * (corner.x - a.x) + normal.y * (corner.y - a.y) > 0 ? { x: -normal.x, y: -normal.y } : normal;
  const reach = 2 * (length + outside);
  const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const at = (run: number, past: number): Point => ({ x: a.x + along.x * run + out.x * past, y: a.y + along.y * run + out.y * past });
  return clipConvex(boxPolygon(grown), anticlockwise([at(-reach, outside), at(length + reach, outside), at(length + reach, -reach), at(-reach, -reach)]));
}

/** Records a storey's building by its grid, which each storey has one of. resolveLayout calls this. */
export function recordGround(grid: object, ground: StoreyGround): void {
  recorded.set(grid, ground);
}

const storeyGrids = new WeakMap<object, Map<string, object>>();
/** Records the grid each storey of a plan was laid out on, by the grid the whole plan has. */
export function recordStoreyGrids(grid: object, storeys: Map<string, object>): void {
  storeyGrids.set(grid, storeys);
}

/** Rectangles and convex polygons that may overlap, as convex pieces that do not. */
export function apart(boxes: readonly Box[], polygons: readonly Point[][]): Point[][] {
  const xs = sorted(boxes.flatMap((box) => [box.minX, box.maxX]));
  const ys = sorted(boxes.flatMap((box) => [box.minY, box.maxY]));
  const filled = (a: number, b: number): boolean => {
    const [x, y] = [(xs[a]! + xs[a + 1]!) / 2, (ys[b]! + ys[b + 1]!) / 2];
    return boxes.some((box) => x > box.minX && x < box.maxX && y > box.minY && y < box.maxY);
  };
  const pieces = rectanglesOf(xs, ys, filled).map(boxPolygon);
  for (const polygon of polygons) pieces.push(...lessAll([anticlockwise(polygon)], pieces));
  return pieces;
}

/** Convex pieces less others. */
export function lessAll(pieces: readonly Point[][], holes: readonly Point[][]): Point[][] {
  let rest = pieces.map((piece) => [...piece]);
  for (const hole of holes) rest = rest.flatMap((piece) => subtractConvex(piece, hole));
  return rest.filter((piece) => piece.length >= 3 && area(piece) > 1);
}

/** The area convex pieces cover together, each place once. */
export function coveredArea(pieces: readonly Point[][]): number {
  const laid: Point[][] = [];
  for (const piece of pieces) laid.push(...lessAll([anticlockwise(piece)], laid));
  return laid.reduce((sum, piece) => sum + area(piece), 0);
}

/** The box round a convex piece. */
export const boxed = (piece: readonly Point[]): Box => ({
  minX: Math.min(...piece.map((point) => point.x)), maxX: Math.max(...piece.map((point) => point.x)),
  minY: Math.min(...piece.map((point) => point.y)), maxY: Math.max(...piece.map((point) => point.y))
});

/** The ground a resolved plan of a building takes up; undefined for a plan that was not laid out. */
export function buildingGround(plan: ResolvedPlan): BuildingGround | undefined {
  if (!plan.grid) return undefined;
  const first = groundStorey(plan)?.name;
  const grids = storeyGrids.get(plan.grid) ?? new Map([["", plan.grid as object]]);
  const own = { boxes: [] as Box[], cut: [] as Point[][] };
  const over = { boxes: [] as Box[], cut: [] as Point[][] };
  for (const [name, grid] of grids) {
    const storey = recorded.get(grid);
    if (!storey) return undefined;
    const into = first === undefined || name === first ? own : over;
    into.boxes.push(...storey.boxes);
    into.cut.push(...storey.cut);
  }
  const terraces = (on: (storey: string | undefined) => boolean): Box[] => plan.terraces.filter((terrace) => on(terrace.storey)).flatMap((terrace) => terrace.outline?.pieces ?? []).map(boxed);
  const decks = terraces((storey) => first === undefined || storey === first);
  return {
    indoor: apart(own.boxes, own.cut),
    ground: apart([...own.boxes, ...decks], own.cut),
    whole: apart([...own.boxes, ...over.boxes, ...terraces(() => true)], [...own.cut, ...over.cut])
  };
}
