import type { PartitionType, Point, ResolvedOpening, ResolvedPartition, WallSide } from "./types.js";

// PARTITION: a wall that stands inside a room without dividing it: the end of a wardrobe, the glass between a shower
// and a toilet, a screen, a low wall. It takes no grid line, and the room stays one room with one area. On a terrace it
// is a wall outside: along an edge, out from the house, or standing free.

/** PARTITION TYPE=GLASS without its thickness, mm: the toughened glass of a shower screen (8-10mm). */
export const GLASS_PARTITION = 10;
/** PARTITION TYPE=SLATS without its thickness, mm: upright battens, usually 40x40mm. */
export const SLATS_PARTITION = 40;
/**
 * A solid PARTITION on a terrace without its thickness, mm. A wall that stands outside by itself is a brick or a block
 * thick: thicker than an inner wall, and without the insulation of an outer one.
 */
export const OUTSIDE_PARTITION = 200;
export const OUTSIDE_PARTITION_SOURCE = "a garden wall half a brick (100mm) thick may stand only 525mm high without piers in the mildest wind zone, one a brick (215mm) thick 1450mm (UK government, Your garden walls: better to be safe); a wall or fence up to 2m high needs no planning permission in England, away from a road (GPDO 2015, Schedule 2, Part 2, Class A)";
/** The gap between the slats of a TYPE=SLATS partition, mm: about as wide as a slat. */
export const SLAT_GAP = 40;
/** A partition no higher than this is a low one, mm: it may stand before a window, as a worktop does. */
export const LOW_PARTITION = 1200;
/** A partition at least this high stands as a wall beside a shower or a bath, mm: a shower screen's usual height. */
export const PARTITION_WALL_HEIGHT = 2000;
/** The narrowest way past a partition from one part of its room to another, mm: one person edging through. */
export const PARTITION_WAY = 600;
export const PARTITION_SOURCE = "shower screens are 8-10mm toughened glass, 2000mm high; slatted screens are usually 40x40mm battens; one person walks through 600mm (Neufert)";

/** How thick a partition is when its line gives only the length it runs, mm. */
export function partitionThickness(type: PartitionType | undefined, inner: number, outside = false): number {
  return type === "GLASS" ? GLASS_PARTITION : type === "SLATS" ? SLATS_PARTITION : outside ? Math.max(OUTSIDE_PARTITION, inner) : inner;
}

/** Whether a partition on a terrace carries the terrace's roof where it stands under the roof's edge: solid, and as high as the roof. */
export function carriesRoof(partition: Pick<ResolvedPartition, "type" | "height" | "outside">): boolean {
  return partition.outside === true && partition.type === undefined && partition.height === undefined;
}

/** The box round a partition: they are all square to the grid. */
export function partitionBox(partition: Pick<ResolvedPartition, "footprint">): { minX: number; maxX: number; minY: number; maxY: number } {
  const [xs, ys] = [partition.footprint.map(({ x }) => x), partition.footprint.map(({ y }) => y)];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** Whether a partition runs the way a terrace's side does, rather than out from it. */
export function runsWith(partition: Pick<ResolvedPartition, "footprint">, side: WallSide): boolean {
  const { minX, maxX, minY, maxY } = partitionBox(partition);
  return side === "TOP" || side === "BOTTOM" ? maxX - minX > maxY - minY : maxY - minY > maxX - minX;
}

/** Whether a partition's length runs out from its wall, rather than along it. */
export function runsOut(partition: Pick<ResolvedPartition, "width" | "depth">): boolean {
  return partition.depth > partition.width;
}

/** Whether a partition closes a side of a shower or a bath as a wall does: solid or glass, and high enough. */
export function standsAsWall(partition: Pick<ResolvedPartition, "type" | "height">): boolean {
  return partition.type !== "SLATS" && (partition.height ?? Infinity) >= PARTITION_WALL_HEIGHT;
}

/** The slats of a TYPE=SLATS partition, each as thick as it, evenly spaced from end to end about SLAT_GAP apart. */
export function partitionSlats(partition: Pick<ResolvedPartition, "footprint" | "width" | "depth">): Point[][] {
  const [origin, alongEnd, , outEnd] = partition.footprint as [Point, Point, Point, Point];
  const out = runsOut(partition);
  const [length, thickness] = out ? [partition.depth, partition.width] : [partition.width, partition.depth];
  const [end, side] = out ? [outEnd, alongEnd] : [alongEnd, outEnd];
  const slat = Math.min(thickness, length);
  const gaps = Math.max(0, Math.round((length - slat) / (slat + SLAT_GAP)));
  const step = gaps > 0 ? (length - slat) / gaps : 0;
  const at = (a: number, b: number): Point => ({
    x: origin.x + (end.x - origin.x) * a / length + (side.x - origin.x) * b,
    y: origin.y + (end.y - origin.y) * a / length + (side.y - origin.y) * b
  });
  return Array.from({ length: gaps + 1 }, (_, k) => [at(k * step, 0), at(k * step + slat, 0), at(k * step + slat, 1), at(k * step, 1)]);
}

/** How far from a shower's edge a partition still stands along it, mm. */
const PARTITION_BESIDE = 30;

/**
 * What of an edge from p to q has no partition standing along it as a wall: a shower's glass, which it draws only
 * there. From p to q, each stretch as its two ends.
 */
export function edgeWithoutPartitions(p: Point, q: Point, partitions: readonly ResolvedPartition[]): Array<[Point, Point]> {
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  const along = { x: (q.x - p.x) / length, y: (q.y - p.y) / length };
  let free: Array<[number, number]> = [[0, length]];
  for (const partition of partitions.filter(standsAsWall)) {
    const local = partition.footprint.map((point) => ({
      s: (point.x - p.x) * along.x + (point.y - p.y) * along.y,
      t: (point.x - p.x) * -along.y + (point.y - p.y) * along.x
    }));
    const [s0, s1] = [Math.min(...local.map(({ s }) => s)), Math.max(...local.map(({ s }) => s))];
    const [t0, t1] = [Math.min(...local.map(({ t }) => t)), Math.max(...local.map(({ t }) => t))];
    // One that meets the edge end-on stands across it, not along it.
    if (t0 > PARTITION_BESIDE || t1 < -PARTITION_BESIDE || t1 - t0 > s1 - s0) continue;
    free = free.flatMap(([from, to]): Array<[number, number]> => [[from, Math.min(to, s0)], [Math.max(from, s1), to]]).filter(([from, to]) => to - from > PARTITION_BESIDE);
  }
  const at = (s: number): Point => ({ x: p.x + along.x * s, y: p.y + along.y * s });
  return free.map(([from, to]) => [at(from), at(to)]);
}

/** "the glass partition on Bath_TOP at 1000mm": by its wall and its offset, since a room may have several. */
export function describePartition(partition: Pick<ResolvedPartition, "wall" | "offset" | "type" | "height">): string {
  const kind = partition.type === "GLASS" ? "glass " : partition.type === "SLATS" ? "slatted " : partition.height !== undefined && partition.height <= LOW_PARTITION ? "low " : "";
  return `the ${kind}partition on ${partition.wall} at ${Number(partition.offset.toFixed(1))}mm`;
}

/** Whether a partition may stand before a window: a low one, where the window's glass does not reach the floor. */
export function clearsWindow(partition: Pick<ResolvedPartition, "height">, window: Pick<ResolvedOpening, "tall">): boolean {
  return !window.tall && (partition.height ?? Infinity) <= LOW_PARTITION;
}

/** How finely a room's floor is looked at for the ways past its partitions, mm. */
const WAY_STEP = 50;
/** A part of a room this small, along either axis, is the inside of a niche, not a part to walk to, mm. */
const WAY_PART = 100;

/** How far a point is from a convex polygon, mm: 0 inside it. */
function away(point: Point, polygon: readonly Point[]): number {
  let nearest = Infinity;
  let [left, right] = [false, false];
  for (let index = 0; index < polygon.length; index += 1) {
    const [a, b] = [polygon[index]!, polygon[(index + 1) % polygon.length]!];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const turn = dx * (point.y - a.y) - dy * (point.x - a.x);
    if (turn > 0) left = true;
    if (turn < 0) right = true;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(a.x + dx * t - point.x, a.y + dy * t - point.y));
  }
  return left && right ? nearest : 0;
}

/** A room's floor for the ways past its partitions: whether a point is on it, its extent, and what else is solid there. */
export interface WayFloor {
  holds: (point: Point) => boolean;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  solids: readonly (readonly Point[])[];
}

/**
 * How many parts a room falls into for someone who needs PARTITION_WAY to pass, given its partitions. The floor is
 * sampled every WAY_STEP, and along the middle of every gap that is just PARTITION_WAY wide, so one is a way.
 */
export function partsOfFloor(floor: WayFloor, partitions: readonly (readonly Point[])[]): number {
  const { minX, maxX, minY, maxY } = floor.bounds;
  const half = PARTITION_WAY / 2;
  const box = (polygon: readonly Point[]): [number, number, number, number] => [
    Math.min(...polygon.map(({ x }) => x)), Math.max(...polygon.map(({ x }) => x)), Math.min(...polygon.map(({ y }) => y)), Math.max(...polygon.map(({ y }) => y))
  ];
  const solids = [...floor.solids, ...partitions].map((polygon) => ({ polygon, box: box(polygon) }))
    .filter(({ box: [x0, x1, y0, y1] }) => x1 > minX - half && x0 < maxX + half && y1 > minY - half && y0 < maxY + half);
  const samples = (low: number, high: number, edges: number[]): number[] => {
    const values = [...edges.flatMap((edge) => [edge - half, edge + half]).filter((value) => value > low && value < high)];
    for (let value = low; value <= high; value += WAY_STEP) values.push(value);
    return values.sort((a, b) => a - b).filter((value, index, all) => index === 0 || value - all[index - 1]! > 0.01);
  };
  const xs = samples(minX, maxX, solids.flatMap(({ box: [x0, x1] }) => [x0, x1]));
  const ys = samples(minY, maxY, solids.flatMap(({ box: [, , y0, y1] }) => [y0, y1]));
  const free = xs.map((x) => ys.map((y) => floor.holds({ x, y }) && solids.every(({ polygon, box: [x0, x1, y0, y1] }) =>
    x <= x0 - half || x >= x1 + half || y <= y0 - half || y >= y1 + half || away({ x, y }, polygon) >= half - 0.1)));
  let parts = 0;
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = 0; j < ys.length; j += 1) {
      if (!free[i]![j]) continue;
      free[i]![j] = false;
      const reached: Array<[number, number]> = [[i, j]];
      let [i0, i1, j0, j1] = [i, i, j, j];
      while (reached.length > 0) {
        const [a, b] = reached.pop()!;
        [i0, i1, j0, j1] = [Math.min(i0, a), Math.max(i1, a), Math.min(j0, b), Math.max(j1, b)];
        for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]] as const) {
          if (!free[c]?.[d]) continue;
          free[c]![d] = false;
          reached.push([c, d]);
        }
      }
      if (xs[i1]! - xs[i0]! >= WAY_PART && ys[j1]! - ys[j0]! >= WAY_PART) parts += 1;
    }
  }
  return parts;
}

/** The clear floor past each end of a partition, along the way it runs, to the first thing solid: at its low end and its high end, mm. */
export function gapsPast(partition: Pick<ResolvedPartition, "footprint" | "width" | "depth">, solids: readonly (readonly Point[])[]): { near: number; far: number } {
  const [origin, alongEnd, , outEnd] = partition.footprint as [Point, Point, Point, Point];
  const out = runsOut(partition);
  const [end, length] = out ? [outEnd, partition.depth] : [alongEnd, partition.width];
  const [side, thickness] = out ? [alongEnd, partition.width] : [outEnd, partition.depth];
  const along = { x: (end.x - origin.x) / length, y: (end.y - origin.y) / length };
  const across = { x: (side.x - origin.x) / thickness, y: (side.y - origin.y) / thickness };
  let [near, far] = [Infinity, Infinity];
  for (const solid of solids) {
    const local = solid.map((point) => ({ s: (point.x - origin.x) * along.x + (point.y - origin.y) * along.y, t: (point.x - origin.x) * across.x + (point.y - origin.y) * across.y }));
    if (Math.max(...local.map(({ t }) => t)) <= 0.1 || Math.min(...local.map(({ t }) => t)) >= thickness - 0.1) continue;
    const [low, high] = [Math.min(...local.map(({ s }) => s)), Math.max(...local.map(({ s }) => s))];
    if (low >= length - 1) far = Math.min(far, Math.max(0, low - length));
    else if (high <= 1) near = Math.min(near, Math.max(0, -high));
  }
  return { near, far };
}
