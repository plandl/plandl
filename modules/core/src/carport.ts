import { CARPORT_MIN_ENTRY, CARPORT_POST, CARPORT_POST_SPACING } from "./defaults.js";
import { outlineHolds } from "./outline.js";
import type { Point, ResolvedCarport, ResolvedColumn, ResolvedFurniture, ResolvedRoom } from "./types.js";

const EPSILON = 1e-7;
/** An open edge shorter than this is a step in the ground's outline, and posts at both its ends would all but touch, mm. */
const STEP_LENGTH = 2 * CARPORT_POST;

/** A straight piece of a carport's edge: `fixed` is the line it lies on, `from`-`to` its span along it. */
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

/** A COLUMN on the storey, and how far the ground reaches past its two grid lines (an outer wall's outer part), mm. */
export interface FrameColumn {
  column: ResolvedColumn;
  reach: { x: number; y: number };
}

function point(edge: { horizontal: boolean; fixed: number }, along: number): Point {
  return edge.horizontal ? { x: along, y: edge.fixed } : { x: edge.fixed, y: along };
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON;
}

/**
 * The stretches of a carport's edges its cars need free of posts: beside their doors, and CARPORT_MIN_ENTRY across each
 * car, to drive in at its tail and to walk past its nose.
 */
export function carWays(members: readonly ResolvedRoom[], cars: readonly ResolvedFurniture[]): Array<{ start: Point; end: Point }> {
  const ground = members.flatMap((member) => member.outline?.pieces.flat() ?? []);
  if (ground.length === 0) return [];
  const span = (points: readonly Point[], axis: "x" | "y"): [number, number] => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];
  return cars.flatMap((car) => {
    // A footprint's first edge is the nose, along the wall the car parks at.
    const lengthwise = Math.abs(car.footprint[0]!.y - car.footprint[1]!.y) < EPSILON ? "y" : "x";
    const across = lengthwise === "y" ? "x" : "y";
    const [low, high] = span(car.footprint, across);
    const lane: [number, number] = [(low + high - CARPORT_MIN_ENTRY) / 2, (low + high + CARPORT_MIN_ENTRY) / 2];
    const nose = car.clearance.filter((clearance) => clearance.where === "BACK").flatMap((clearance) => clearance.area);
    const doors = car.clearance.filter((clearance) => clearance.where !== "BACK");
    const [from, to] = span([...car.footprint, ...nose], lengthwise);
    const noseLow = nose.length > 0 && Math.min(...nose.map((point) => point[lengthwise])) < span(car.footprint, lengthwise)[0] - EPSILON;
    const [near, far] = span(ground, lengthwise);
    const way = (axis: "x" | "y", fixed: number, [a, b]: [number, number]): { start: Point; end: Point } =>
      axis === "x" ? { start: { x: a, y: fixed }, end: { x: b, y: fixed } } : { start: { x: fixed, y: a }, end: { x: fixed, y: b } };
    return [
      // It drives in over all of the edge at its tail; past its nose only where a post there would be in the way.
      ...(!noseLow || from < near + CARPORT_POST - EPSILON ? [way(across, near, lane)] : []),
      ...(noseLow || to > far - CARPORT_POST + EPSILON ? [way(across, far, lane)] : []),
      ...doors.flatMap((door) => {
        const [first, last] = span(door.area, across);
        const [start, end] = span(ground, across);
        const beside = span(door.area, lengthwise);
        return [
          ...(first < start + CARPORT_POST - EPSILON ? [way(lengthwise, start, beside)] : []),
          ...(last > end - CARPORT_POST + EPSILON ? [way(lengthwise, end, beside)] : [])
        ];
      })
    ];
  });
}

/**
 * The posts of a carport compound, or of a terrace a ROOF OVER covers, and its widest way in. Its edges are the edges
 * of its members' ground (their outlines, which reach past the grid lines as the outer walls do), less those between
 * two members. An open edge, one not against a wall of the building, carries posts: at each end, unless a wall of the
 * building meets it there and carries the roof, and evenly between, so no span is longer than `spacing`
 * (CARPORT_POST_SPACING for a carport, TERRACE_POST_SPACING for a covered terrace). The plan's own COLUMNs come first:
 * an edge with a column on its grid line rests on its columns, with no posts between, and a column at a corner stands
 * there in place of the post. A post never stands in the way of outside steps (`ways`, the stretches of edge they go
 * down from, or its cars need, carWays): it moves to their nearer end, and one stands at the other end too where the span would be too long. Steps
 * wider than a span keep their posts. A solid partition that reaches the roof (`walls`, their outlines) carries it where
 * it stands along an open edge or ends at one: no post stands there, and the spans are counted from its ends.
 *
 * A small step in the edge (STEP_LENGTH), as where two terraces reach out differently past their grid lines, has one
 * post, at the corner that points out, and none beside a column.
 */
export function carportFrame(members: ResolvedRoom[], spacing: number = CARPORT_POST_SPACING, columns: FrameColumn[] = [], ways: ReadonlyArray<{ start: Point; end: Point }> = [], walls: readonly (readonly Point[])[] = []): ResolvedCarport {
  const { posts, entry } = frameOf(members, spacing, columns, ways, walls);
  return { posts, entry };
}

/** Less than a gap, a post's width unless given, between two things standing on a terrace: one is enough there. */
function beside(a: readonly Point[], b: readonly Point[], gap: number = CARPORT_POST): boolean {
  return (["x", "y"] as const).every((axis) => {
    const [p, q] = [a.map((point) => point[axis]), b.map((point) => point[axis])];
    return Math.max(...p) + gap > Math.min(...q) + EPSILON && Math.max(...q) + gap > Math.min(...p) + EPSILON;
  });
}

/** Two posts side by side: a face of one against a face of the other. */
function touching(a: readonly Point[], b: readonly Point[]): boolean {
  // Below 0, how far they overlap along the axis.
  const gap = (axis: "x" | "y"): number => {
    const [p, q] = [a.map((point) => point[axis]), b.map((point) => point[axis])];
    return Math.max(Math.min(...p), Math.min(...q)) - Math.min(Math.max(...p), Math.max(...q));
  };
  const [x, y] = [gap("x"), gap("y")];
  return Math.max(x, y) < 1 && Math.min(x, y) < -1;
}

/** The longest stretch of an open edge clear of what stands along it, a small step off its line at most, mm. */
function clearSpan(run: Edge, standing: ReadonlyArray<readonly Point[]>): number {
  const along = standing.flatMap((body) => {
    const [at, off] = [body.map((point) => (run.horizontal ? point.x : point.y)), body.map((point) => (run.horizontal ? point.y : point.x) - run.fixed)];
    return Math.min(...off) < STEP_LENGTH && Math.max(...off) > -STEP_LENGTH ? [[Math.min(...at), Math.max(...at)] as const] : [];
  }).sort((p, q) => p[0] - q[0]);
  let [longest, cursor] = [0, run.from];
  // The last body may stand past the end of the edge, as another roof's post at a step does.
  for (const [low, high] of along) {
    if (high < run.from - STEP_LENGTH || low > run.to + STEP_LENGTH) continue;
    longest = Math.max(longest, low - cursor);
    cursor = Math.max(cursor, high);
  }
  return Math.max(longest, run.to - cursor);
}

/**
 * A roof on posts to frame: its terrace's members, the longest span, whether the storey's own roof covers it, and how
 * high its underside is over a post, mm (none for a carport, which shares no post with a terrace in line with it).
 */
export interface FramedRoof {
  members: ResolvedRoom[];
  spacing: number;
  joined?: boolean;
  heightOver?: (post: readonly Point[]) => number;
}

/**
 * How high a roof stands beside others: one that leans on the house comes down under its eaves (roofs.ts), one that
 * stands free does not, and a terrace under the house's roof has the storey's ceiling.
 */
function standsHigh({ members, joined }: FramedRoof): number {
  if (joined) return 2;
  return members.some((member) => member.outline?.edges.some((edge) => edge.beyond === "BUILDING")) ? 0 : 1;
}

/**
 * The frames of a storey's roofs on posts (carportFrame), in their order. A roof whose edge has a small step needs no
 * post of its own there beside another: where two roofs meet the higher one's stays, which passes the lower one's edge
 * on its way up, or the other one's of two as high; and at two steps in a row its own next one does. A post stays all
 * the same where a span would be longer than `spacing` without it.
 *
 * Where two covered terraces meet in line, their edges running on with no step, each has a post at the end of its own,
 * side by side. One is enough there too, again the one that reaches higher.
 */
export function carportFrames(roofs: readonly FramedRoof[], columns: FrameColumn[] = [], ways: ReadonlyArray<{ start: Point; end: Point }> = [], walls: readonly (readonly Point[])[] = []): ResolvedCarport[] {
  const frames = roofs.map((roof) => ({ ...frameOf(roof.members, roof.spacing, columns, ways, walls), high: standsHigh(roof), spacing: roof.spacing }));
  const others = [...columns.map(({ column }) => column.outline), ...walls];
  /** Takes a post away, unless a span would be too long without it: of its own roof, or of another resting on it. */
  const drop = (frame: typeof frames[number], post: Point[]): void => {
    const now = [...others, ...frames.flatMap(({ posts }) => posts)];
    const without = now.filter((body) => body !== post);
    if (frames.some(({ runs, spacing }) => runs.some((run) => clearSpan(run, without) > spacing + EPSILON && clearSpan(run, now) <= spacing + EPSILON))) return;
    frame.posts = frame.posts.filter((own) => own !== post);
  };
  // From the lower left, so the order the terraces are written in does not matter.
  const stepped = frames.flatMap((frame) => frame.stepped.map((post) => ({ frame, post })))
    .sort((p, q) => p.post[0]!.x - q.post[0]!.x || p.post[0]!.y - q.post[0]!.y);
  for (const { frame, post } of stepped) {
    // One that has gone already takes no other with it.
    if (!frame.posts.includes(post)) continue;
    const near = (standing: Point[]): boolean => standing !== post && beside(standing, post);
    for (const lower of frames.filter(({ high }) => high < frame.high)) for (const standing of lower.posts.filter(near)) drop(lower, standing);
    if (frames.some(({ high, posts }) => high >= frame.high && posts.some(near))) drop(frame, post);
  }
  // Two in line: the posts that stand beside another roof's, the lowest first, then from the lower left.
  const all = frames.flatMap((frame, index) => frame.posts.map((post) => ({ frame, post, heightOver: roofs[index]!.heightOver })));
  const sideBySide = all.flatMap(({ frame, post, heightOver }) => {
    const others = all.filter((other) => other.frame !== frame && other.heightOver && touching(other.post, post));
    return heightOver && others.length > 0 ? [{ frame, post, others, height: Math.round(heightOver(post)) }] : [];
  }).sort((p, q) => p.height - q.height || p.post[0]!.x - q.post[0]!.x || p.post[0]!.y - q.post[0]!.y);
  const heights = new Map(sideBySide.map(({ post, height }) => [post, height]));
  const share = ({ frame, post, others, height }: typeof sideBySide[number]): void => {
    if (others.some((other) => other.frame.posts.includes(other.post) && heights.get(other.post)! >= height)) drop(frame, post);
  };
  sideBySide.forEach(share);
  // Of two as high, the other one where a span needed the first.
  sideBySide.toReversed().forEach(share);
  return frames.map(({ posts, entry }) => ({ posts, entry }));
}

/** carportFrame, which of its posts stand at a small step, and the open edges they stand along. */
function frameOf(members: readonly ResolvedRoom[], spacing: number, columns: readonly FrameColumn[], ways: ReadonlyArray<{ start: Point; end: Point }>, walls: readonly (readonly Point[])[]): ResolvedCarport & { stepped: Point[][]; runs: Edge[] } {
  const edges: Edge[] = [];
  for (const member of members) {
    for (const edge of member.outline?.edges ?? []) {
      if (edge.beyond === "MEMBER") continue;
      const horizontal = Math.abs(edge.start.y - edge.end.y) < EPSILON;
      const fixed = horizontal ? edge.start.y : edge.start.x;
      const a = horizontal ? edge.start.x : edge.start.y;
      const b = horizontal ? edge.end.x : edge.end.y;
      // Outlines run anticlockwise, the ground on their left: above an edge running along +X, left of one along +Y.
      const inward = horizontal ? Math.sign(b - a) : -Math.sign(b - a);
      edges.push({
        horizontal,
        fixed,
        from: Math.min(a, b),
        to: Math.max(a, b),
        inward,
        open: edge.beyond !== "BUILDING",
        outside: edge.beyond === "OUTSIDE" || edge.beyond === "WALKWAY"
      });
    }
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

  // The columns on a run's grid line, which the run lies on or, facing the open, a little outside: each by the crossing
  // it is written at, and the stretch of the edge it takes.
  const columnsOn = (run: Run): Array<{ at: number; low: number; high: number; reach: number }> => columns.flatMap(({ column, reach }) => {
    const { x, y } = column.at;
    const [at, across, middle, half, along, past] = run.horizontal
      ? [x, y, column.centre.x, column.width / 2, reach.x, reach.y]
      : [y, x, column.centre.y, column.depth / 2, reach.y, reach.x];
    const inside = (across - run.fixed) * run.inward;
    if (inside < -EPSILON || inside > past + EPSILON || at < run.from - along - EPSILON || at > run.to + along + EPSILON) return [];
    // Past an end the house wall holds, it stands in that wall and carries nothing here.
    if ((at < run.from - EPSILON && held(run, run.from)) || (at > run.to + EPSILON && held(run, run.to))) return [];
    return [{ at, low: middle - half, high: middle + half, reach: along }];
  });

  // The stretches of a run a wall carries the roof along.
  const wallsOn = (run: Run): Array<{ low: number; high: number }> => {
    const found = walls.flatMap((wall) => {
      const along = wall.map((point) => (run.horizontal ? point.x : point.y));
      const inside = wall.map((point) => ((run.horizontal ? point.y : point.x) - run.fixed) * run.inward);
      const [low, high] = [Math.max(run.from, Math.min(...along)), Math.min(run.to, Math.max(...along))];
      return Math.min(...inside) < CARPORT_POST - EPSILON && Math.max(...inside) > -1 && high - low > EPSILON ? [{ low, high }] : [];
    }).sort((p, q) => p.low - q.low);
    return found.reduce<Array<{ low: number; high: number }>>((joined, wall) => {
      const last = joined.at(-1);
      if (last && wall.low <= last.high + EPSILON) last.high = Math.max(last.high, wall.high);
      else joined.push(wall);
      return joined;
    }, []);
  };
  const covered = (at: Point): boolean => members.some((member) => member.outline !== undefined && outlineHolds(member.outline, at, -EPSILON));
  // A corner post stands in the corner's one quadrant on the carport's floor, or at an inside corner (an L-shaped
  // compound) in the quadrant diagonally opposite the notch, so it touches both edges whichever way the plan is turned.
  const cornerAt = (at: Point): { x: number; y: number; inside: boolean } | undefined => {
    const quadrants = [{ x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }];
    const floor = quadrants.filter((quadrant) => covered({ x: at.x + quadrant.x, y: at.y + quadrant.y }));
    if (floor.length === 1) return { ...floor[0]!, inside: false };
    const notch = quadrants.find((quadrant) => !floor.includes(quadrant));
    return floor.length === 3 && notch ? { x: -notch.x, y: -notch.y, inside: true } : undefined;
  };
  // The small steps: a short edge between a corner that points out and an inside one. The post at the first carries the
  // roof at both, or a column beside the step does.
  const steps = runs.filter((run) => run.to - run.from < STEP_LENGTH - EPSILON).flatMap((run) => {
    const ends = [point(run, run.from), point(run, run.to)];
    const [out, inner] = [false, true].map((inside) => ends.find((end) => cornerAt(end)?.inside === inside));
    if (!out || !inner || wallEnds.some((end) => samePoint(end, out))) return [];
    return [{ out, inner, column: columns.some(({ column }) => beside(column.outline, ends, CARPORT_POST / 2)) }];
  });
  const noPost = steps.flatMap(({ out, inner, column }) => (column ? [out, inner] : [inner]));
  // Posts along a run, their middles, moved out of the way of the steps going down from it.
  const offTheWays = (run: Run, middles: number[], size: number, spacing: number): number[] => {
    let placed = middles;
    for (const { start, end } of ways) {
      const [a, b] = run.horizontal ? [start, end] : [{ x: start.y, y: start.x }, { x: end.y, y: end.x }];
      if (Math.abs(a.y - run.fixed) > 1 || Math.abs(b.y - run.fixed) > 1) continue;
      const [low, high] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      if (high - low > spacing + EPSILON) continue;
      const inWay = (along: number): boolean => along - run.from > EPSILON && run.to - along > EPSILON && along + size / 2 > low + EPSILON && along - size / 2 < high - EPSILON;
      const moved = placed.filter(inWay);
      if (moved.length === 0) continue;
      // Beside the steps: past an end of them, or the run's own end post when they reach it.
      const beside = [Math.max(run.from, low - size / 2), Math.min(run.to, high + size / 2)] as const;
      const near = moved.map((along) => (along - low <= high - along ? beside[0] : beside[1]));
      let next = [...new Set([...placed.filter((along) => !inWay(along)), ...near])].sort((p, q) => p - q);
      if (next.some((along, index) => index > 0 && along - next[index - 1]! > spacing + size)) next = [...new Set([...next, ...beside])].sort((p, q) => p - q);
      placed = next;
    }
    return placed;
  };
  const posts: Point[][] = [];
  const stepped: Point[][] = [];
  const spans: Array<{ run: Run; low: number; high: number }> = [];
  for (const run of runs) {
    const length = run.to - run.from;
    const carrying = columnsOn(run);
    const stands = (along: number): boolean => carrying.some(({ at, reach }) => Math.abs(at - along) <= reach + EPSILON);
    for (const { low, high } of carrying) {
      if (Math.min(high, run.to) - Math.max(low, run.from) > EPSILON) spans.push({ run, low, high });
    }
    const thin = Math.min(CARPORT_POST, length);
    const standing = wallsOn(run);
    spans.push(...standing.map((wall) => ({ run, ...wall })));
    // Between the walls that carry it, or along all of it: a post at each end no wall takes, and evenly between.
    const middles = [...standing, undefined].flatMap((wall, index) => {
      const before = standing[index - 1];
      const from = before?.high ?? run.from;
      const stretch = (wall?.low ?? run.to) - from;
      if (standing.length > 0 && stretch < thin) return [];
      const count = carrying.length > 0 ? 1 : Math.max(1, Math.ceil(stretch / spacing - EPSILON));
      return Array.from({ length: count + 1 }, (_, k) => from + stretch * k / count).slice(before ? 1 : 0, wall ? count : count + 1);
    });
    for (const along of offTheWays(run, middles, thin, spacing)) {
      if (standing.some(({ low, high }) => along > low - thin / 2 && along < high + thin / 2)) continue;
      const [first, last] = [along - run.from < EPSILON, run.to - along < EPSILON];
      if (first && held(run, run.from)) continue;
      if (last && held(run, run.to)) continue;
      if (stands(along)) continue;
      const end = first || last;
      if (end && noPost.some((corner) => samePoint(corner, point(run, along)))) continue;
      const quadrant = end ? cornerAt(point(run, along)) : undefined;
      // The post at a corner is the one the longer of the two edges there gives it.
      const size = quadrant ? Math.min(CARPORT_POST, Math.max(...runs.filter((other) => [other.from, other.to].some((at) => samePoint(point(other, at), point(run, along)))).map((other) => other.to - other.from))) : thin;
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
      const post = [
        { x: square.minX, y: square.minY },
        { x: square.minX + size, y: square.minY },
        { x: square.minX + size, y: square.minY + size },
        { x: square.minX, y: square.minY + size }
      ];
      posts.push(post);
      if (end && steps.some(({ out }) => samePoint(out, point(run, along)))) stepped.push(post);
    }
  }
  // The way in: the longest clear gap between posts and columns, or one and the end of its run, along an edge to the outside.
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
  return { posts, entry: Math.max(0, entry), stepped, runs };
}
