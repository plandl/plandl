import { CARPORT_POST, CARPORT_POST_SPACING } from "./defaults.js";
import type { Point, ResolvedCarport, ResolvedRoom, ResolvedWall } from "./types.js";

const EPSILON = 1e-7;

/** A straight piece of a carport's edge: `fixed` is its grid line, `from`-`to` its span along it. */
interface Edge {
  horizontal: boolean;
  fixed: number;
  from: number;
  to: number;
  /** +1 when the carport lies on the high side of the line, -1 on the low side. */
  inward: number;
  /** No wall of the building here: the edge is open, and the roof needs posts along it. */
  open: boolean;
  /** Open to the outside (not to another terrace), so a car can drive in here. */
  outside: boolean;
}

interface Run extends Edge {
  pieces: Edge[];
}

function point(edge: { horizontal: boolean; fixed: number }, along: number): Point {
  return edge.horizontal ? { x: along, y: edge.fixed } : { x: edge.fixed, y: along };
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON;
}

/**
 * The posts of a carport compound and its widest way in. Its edges are the walls of the layout with one of its
 * members on one side and anything else on the other. An open edge (a terrace wall, no thickness) carries posts:
 * at each end, unless a wall of the building meets it there and carries the roof, and evenly between, so no span is
 * longer than CARPORT_POST_SPACING.
 */
export function carportFrame(members: ResolvedRoom[], walls: ResolvedWall[]): ResolvedCarport {
  const names = new Set(members.map((member) => member.name));
  const edges: Edge[] = [];
  for (const wall of walls) {
    const own = wall.rooms.filter((name) => names.has(name));
    if (own.length !== 1) continue;
    const member = members.find((candidate) => candidate.name === own[0])!;
    const horizontal = Math.abs(wall.start.y - wall.end.y) < EPSILON;
    const fixed = horizontal ? wall.start.y : wall.start.x;
    const low = horizontal ? member.bounds.minY : member.bounds.minX;
    const a = horizontal ? wall.start.x : wall.start.y;
    const b = horizontal ? wall.end.x : wall.end.y;
    edges.push({
      horizontal,
      fixed,
      from: Math.min(a, b),
      to: Math.max(a, b),
      inward: Math.abs(fixed - low) < EPSILON ? 1 : -1,
      open: wall.thickness <= 0,
      outside: wall.rooms.length === 1
    });
  }
  // Join the open pieces along one line into runs.
  const runs: Run[] = [];
  const open = edges.filter((edge) => edge.open)
    .sort((p, q) => Number(p.horizontal) - Number(q.horizontal) || p.fixed - q.fixed || p.inward - q.inward || p.from - q.from);
  for (const edge of open) {
    const last = runs.at(-1);
    if (last && last.horizontal === edge.horizontal && Math.abs(last.fixed - edge.fixed) < EPSILON && last.inward === edge.inward && Math.abs(last.to - edge.from) < EPSILON) {
      last.to = edge.to;
      last.outside ||= edge.outside;
      last.pieces.push(edge);
    } else {
      runs.push({ ...edge, pieces: [edge] });
    }
  }
  // A run's end is held where a wall of the building ends at it, as where a carport's side meets the house.
  const wallEnds = edges.filter((edge) => !edge.open).flatMap((edge) => [point(edge, edge.from), point(edge, edge.to)]);
  const held = (run: Run, along: number): boolean => wallEnds.some((end) => samePoint(end, point(run, along)));

  const covered = (at: Point): boolean => members.some((member) =>
    at.x > member.bounds.minX && at.x < member.bounds.maxX && at.y > member.bounds.minY && at.y < member.bounds.maxY);
  // A corner post stands in the corner's one quadrant on the carport's floor, or at an inside corner (an L-shaped
  // compound) in the quadrant diagonally opposite the notch, so it touches both edges whichever way the plan is turned.
  const cornerQuadrant = (at: Point): Point | undefined => {
    const quadrants = [{ x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }];
    const floor = quadrants.filter((quadrant) => covered({ x: at.x + quadrant.x, y: at.y + quadrant.y }));
    if (floor.length === 1) return floor[0];
    const notch = quadrants.find((quadrant) => !floor.includes(quadrant));
    return floor.length === 3 && notch ? { x: -notch.x, y: -notch.y } : undefined;
  };
  const posts: Point[][] = [];
  const spans: Array<{ run: Run; low: number; high: number }> = [];
  for (const run of runs) {
    const length = run.to - run.from;
    const count = Math.max(1, Math.ceil(length / CARPORT_POST_SPACING - EPSILON));
    const size = Math.min(CARPORT_POST, length);
    for (let index = 0; index <= count; index += 1) {
      if (index === 0 && held(run, run.from)) continue;
      if (index === count && held(run, run.to)) continue;
      const along = run.from + length * index / count;
      const end = index === 0 || index === count;
      const quadrant = end ? cornerQuadrant(point(run, along)) : undefined;
      // A post along an edge is centred on its place and stands inside it; one at a corner fills the corner.
      let square: { minX: number; minY: number };
      if (quadrant) {
        const corner = point(run, along);
        square = { minX: quadrant.x > 0 ? corner.x : corner.x - size, minY: quadrant.y > 0 ? corner.y : corner.y - size };
      } else {
        const low = Math.min(Math.max(along - size / 2, run.from), run.to - size);
        const across = run.inward > 0 ? run.fixed : run.fixed - size;
        square = run.horizontal ? { minX: low, minY: across } : { minX: across, minY: low };
      }
      // How much of this edge the post takes, for the way in.
      const [low, high] = run.horizontal ? [square.minX, square.minX + size] : [square.minY, square.minY + size];
      if (Math.min(high, run.to) - Math.max(low, run.from) > EPSILON) spans.push({ run, low, high });
      // Where two runs meet at a corner they share its post.
      if (posts.some((post) => Math.abs(post[0]!.x - square.minX) < 1 && Math.abs(post[0]!.y - square.minY) < 1)) continue;
      posts.push([
        { x: square.minX, y: square.minY },
        { x: square.minX + size, y: square.minY },
        { x: square.minX + size, y: square.minY + size },
        { x: square.minX, y: square.minY + size }
      ]);
    }
  }
  // The way in: the longest clear gap between posts, or a post and the end of its run, along an edge to the outside.
  let entry = 0;
  for (const run of runs) {
    if (!run.outside) continue;
    const blocked = spans.filter((span) => span.run === run).sort((p, q) => p.low - q.low);
    let cursor = run.from;
    const gaps: Array<[number, number]> = [];
    for (const span of blocked) {
      if (span.low > cursor) gaps.push([cursor, span.low]);
      cursor = Math.max(cursor, span.high);
    }
    if (run.to > cursor) gaps.push([cursor, run.to]);
    // The stretches of the run that face the outside, rather than another terrace.
    const stretches: Array<[number, number]> = [];
    for (const piece of run.pieces) {
      if (!piece.outside) continue;
      const last = stretches.at(-1);
      if (last && Math.abs(last[1] - piece.from) < EPSILON) last[1] = piece.to;
      else stretches.push([piece.from, piece.to]);
    }
    for (const [low, high] of gaps) {
      for (const [start, end] of stretches) entry = Math.max(entry, Math.min(high, end) - Math.max(low, start));
    }
  }
  return { posts, entry: Math.max(0, entry) };
}
