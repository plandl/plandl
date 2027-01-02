import { spaceContains } from "./half.js";
import { allSpaces, groundStorey, storeyPlan } from "./storeys.js";
import { partitionBox, runsWith } from "./partition.js";
import type { Point, ResolvedPlan } from "./types.js";

// Enclosed courtyards: ground-storey terraces the building, a railing or a wall closes in on every side. They are open to the sky but not to
// the land round the house, so a door onto one is no way in from outside, and one is walked through as a room is.

/** How far either side of a grid line a point is looked at, mm, and where along it: a half room's diagonal may end part way. */
const STEP = 1;
const ALONG = [0.05, 0.25, 0.5, 0.75, 0.95];
/** The least gap in a terrace's railing somebody walks through, mm. */
const WAY_THROUGH = 500;

/**
 * The terraces of the ground storey that no open ground joins to the outside, by compound name, each with its
 * courtyard's name: the first terrace written of those that lie open to one another. Open ground is every grid cell
 * without a room, stair or void: a terrace, or ground the plan leaves empty. Nobody walks through a railing, so one
 * along the whole of a terrace's edge closes it as a wall does, and steps or a gap in it leave it open.
 */
export function enclosedCourtyards(plan: ResolvedPlan): ReadonlyMap<string, string> {
  const enclosed = new Map<string, string>();
  // An apartment's terraces are balconies, in the air.
  if (plan.apartment) return enclosed;
  const grid = plan.grid;
  const ground = groundStorey(plan)?.name;
  const part = ground === undefined ? plan : storeyPlan(plan, ground);
  if (!grid || part.terraces.length === 0) return enclosed;
  const indoor = allSpaces(part).filter((space) => space.type !== "TERRACE");
  const open = (point: Point): boolean => !indoor.some((space) => spaceContains(space, point));
  const fenced = part.railings !== undefined || (part.partitions ?? []).some(({ outside }) => outside);
  const [columns, rows] = [grid.x.length - 1, grid.y.length - 1];
  /** Whether railings leave no way through across a cell's side: `at` on the line it lies on, from `low` to `high`. */
  const railed = (vertical: boolean, at: number, low: number, high: number): boolean => {
    const beside = part.defaults.outerThickness;
    const spans = (part.railings ?? []).flatMap(({ side, start, end }) => {
      if ((side === "LEFT" || side === "RIGHT") !== vertical || Math.abs((vertical ? start.x : start.y) - at) > beside + STEP) return [];
      const [a, b] = vertical ? [start.y, end.y] : [start.x, end.x];
      return [[Math.min(a, b), Math.max(a, b)] as const];
    }).concat((part.partitions ?? []).flatMap((wall) => {
      // A wall along the edge of a terrace closes it too.
      if (!wall.outside || !runsWith(wall, vertical ? "LEFT" : "BOTTOM")) return [];
      const { minX, maxX, minY, maxY } = partitionBox(wall);
      const [near, far, from, to] = vertical ? [minX, maxX, minY, maxY] : [minY, maxY, minX, maxX];
      return near <= at + beside + STEP && far >= at - beside - STEP ? [[from, to] as const] : [];
    })).sort((a, b) => a[0] - b[0]);
    if (!spans.some(([from, to]) => Math.min(to, high) - Math.max(from, low) > STEP)) return false;
    // The gaps between the railings, and past the first and the last, where they stop at the house's face.
    const gaps: Array<readonly [number, number]> = [];
    let covered = -Infinity;
    for (const [from, to] of spans) {
      if (from > covered) gaps.push([covered, from]);
      covered = Math.max(covered, to);
    }
    gaps.push([covered, Infinity]);
    return !gaps.some(([from, to]) => {
      const free = Math.min(to, high) - Math.max(from, low);
      return Number.isFinite(to - from) ? to - from >= WAY_THROUGH && free > STEP : free >= Math.max(WAY_THROUGH, beside + STEP);
    });
  };
  /** The cells open ground runs on to from a cell; undefined when it runs off the grid, out to the land. */
  const next = (i: number, j: number): Array<[number, number]> | undefined => {
    const [x0, x1, y0, y1] = [grid.x[i]!, grid.x[i + 1]!, grid.y[j]!, grid.y[j + 1]!];
    const found: Array<[number, number]> = [];
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const at = (t: number, out: number): Point => di !== 0
        ? { x: (di < 0 ? x0 : x1) + di * out, y: y0 + (y1 - y0) * t }
        : { x: x0 + (x1 - x0) * t, y: (dj < 0 ? y0 : y1) + dj * out };
      if (!ALONG.some((t) => open(at(t, -STEP)) && open(at(t, STEP)))) continue;
      if (fenced && (di !== 0 ? railed(true, di < 0 ? x0 : x1, y0, y1) : railed(false, dj < 0 ? y0 : y1, x0, x1))) continue;
      if (i + di < 0 || i + di >= columns || j + dj < 0 || j + dj >= rows) return undefined;
      found.push([i + di, j + dj]);
    }
    return found;
  };
  for (const terrace of part.terraces) {
    if (enclosed.has(terrace.compound)) continue;
    const i = grid.x.findIndex((x) => Math.abs(x - terrace.bounds.minX) < STEP);
    const j = grid.y.findIndex((y) => Math.abs(y - terrace.bounds.minY) < STEP);
    if (i < 0 || j < 0) continue;
    const seen = new Set([`${i},${j}`]);
    const queue: Array<[number, number]> = [[i, j]];
    let out = false;
    for (let at = queue.shift(); at && !out; at = queue.shift()) {
      const beyond = next(...at);
      if (!beyond) out = true;
      for (const cell of beyond ?? []) {
        if (seen.has(cell.join(","))) continue;
        seen.add(cell.join(","));
        queue.push(cell);
      }
    }
    if (out) continue;
    for (const other of part.terraces) {
      const middle = { x: (other.bounds.minX + other.bounds.maxX) / 2, y: (other.bounds.minY + other.bounds.maxY) / 2 };
      const a = grid.x.findIndex((x, k) => x <= middle.x && middle.x < (grid.x[k + 1] ?? x));
      const b = grid.y.findIndex((y, k) => y <= middle.y && middle.y < (grid.y[k + 1] ?? y));
      if (seen.has(`${a},${b}`) && !enclosed.has(other.compound)) enclosed.set(other.compound, terrace.compound);
    }
  }
  return enclosed;
}
