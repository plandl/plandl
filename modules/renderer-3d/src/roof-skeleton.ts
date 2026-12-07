import type { Point } from "@plandl/core";

// A weighted straight skeleton, as a roof: every edge of a footprint moves inwards, parallel to itself, as the roof
// rises, and the faces it sweeps are the roof's planes. An edge's weight is how far it moves for each unit it rises:
// cot(pitch) for a sloping face, 0 for a vertical one (a gable, or a wall the roof leans against). Time is height.
//
// It simulates the wavefront from event to event. Between two events every vertex moves in a straight line, so each
// wavefront edge sweeps one flat trapezoid (a "facet"); those are the roof. At each event the wavefront is not patched
// case by case: its edges are taken as a soup of directed segments, cut where any vertex touches them, overlapping
// opposite pairs cancelled, and relinked into rings by angle at every point. Grid footprints are full of events that
// happen at once (a rectangle's ridge, the four corners of a square, two wings closing on each other), and this one
// step handles them all the same way. Polygons here have tens of edges, so every event is found by checking every
// pair: simple, and fast enough. Vertices are always rebuilt from the edges' own lines, so errors do not pile up.
// Everything runs in a fixed order with no randomness: the same footprint gives the same roof.

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** One flat piece of a roof face: what edge `edge` of ring `ring` swept between two events, in its plane. */
export interface Facet {
  ring: number;
  edge: number;
  /** Which step of the simulation swept it, from 0. */
  step: number;
  /** Anticlockwise seen from above for a sloping face; z is the height risen. */
  points: Point3[];
}

export interface SkeletonOptions {
  /** For each ring, each edge (from point i to i + 1): run per unit of rise, cot(pitch); 0 for a vertical face. */
  weights: readonly (readonly number[])[];
  /** Stop at this height: what is left of the footprint there is a flat top. */
  maxHeight?: number;
}

export interface SkeletonResult {
  facets: Facet[];
  /** Flat tops left at `maxHeight`, or where nothing moves any more: rings with the inside on their left. */
  tops: Point[][];
  /** The height the roof reaches. */
  height: number;
  /** How each edge's face ended: at a point (a hip end), or along a ridge or a valley. */
  ends: Array<Array<"point" | "ridge" | "split" | "open">>;
}

/** Two points closer than this (mm) are one point when the wavefront is relinked. */
const SNAP = 1e-3;
/** An event this soon after the last one (mm of rise) has already happened. */
const SOON = 1e-7;
const MAX_STEPS = 20000;

interface Line {
  px: number;
  py: number;
  dx: number;
  dy: number;
  /** Unit normal to the left, into the footprint. */
  nx: number;
  ny: number;
  w: number;
  ring: number;
  index: number;
}

interface Vertex {
  ox: number;
  oy: number;
  t0: number;
  vx: number;
  vy: number;
}

/** A ring of the wavefront: edge i runs along line lines[i] from verts[i] to verts[i + 1]. */
interface Ring {
  lines: number[];
  verts: Vertex[];
}

function at(vertex: Vertex, t: number): Point {
  return { x: vertex.ox + vertex.vx * (t - vertex.t0), y: vertex.oy + vertex.vy * (t - vertex.t0) };
}

/** The vertex between line a (coming in) and line b (going out), at `point` at time t. */
function vertexOf(lines: readonly Line[], a: number, b: number, point: Point, t: number): Vertex {
  const la = lines[a]!;
  const lb = lines[b]!;
  const det = la.nx * lb.ny - la.ny * lb.nx;
  if (Math.abs(det) > 1e-9) {
    const ca = la.px * la.nx + la.py * la.ny + la.w * t;
    const cb = lb.px * lb.nx + lb.py * lb.ny + lb.w * t;
    return {
      ox: (ca * lb.ny - cb * la.ny) / det,
      oy: (la.nx * cb - lb.nx * ca) / det,
      t0: t,
      vx: (la.w * lb.ny - lb.w * la.ny) / det,
      vy: (la.nx * lb.w - lb.nx * la.w) / det
    };
  }
  // Parallel lines. Running on in the same direction, the vertex moves straight in with them (at the mean speed when
  // their weights differ, which the footprints here avoid); facing each other, they have met and it stays put.
  const same = la.nx * lb.nx + la.ny * lb.ny > 0;
  const speed = same ? (la.w + lb.w) / 2 : 0;
  return { ox: point.x, oy: point.y, t0: t, vx: la.nx * speed, vy: la.ny * speed };
}

/**
 * Pseudo-angle of a direction, 0 to 4 anticlockwise from +X: in the same order as atan2, from divisions only, so the
 * same on every platform.
 */
function pseudoAngle(dx: number, dy: number): number {
  const p = dx / (Math.abs(dx) + Math.abs(dy));
  return dy >= 0 ? 1 - p : 3 + p;
}

export interface Segment {
  from: Point;
  to: Point;
  label: number;
}

export interface LinkedRing {
  points: Point[];
  /** labels[i] is the label of the edge from points[i] to points[i + 1]. */
  labels: number[];
}

/**
 * Relinks a soup of directed segments, each with the inside on its left, into rings: points closer than SNAP are one,
 * a segment is cut where another's end lies on it, opposite overlapping pieces cancel (the region between them has no
 * width), and at every point each incoming segment goes on along the outgoing one whose inside wedge it closes.
 * Consecutive pieces with one label become one edge.
 */
export function relink(segments: readonly Segment[], snap = SNAP): LinkedRing[] {
  const nodes: Point[] = [];
  const node = (point: Point): number => {
    for (let index = 0; index < nodes.length; index += 1) {
      const other = nodes[index]!;
      if (Math.abs(other.x - point.x) <= snap && Math.abs(other.y - point.y) <= snap) return index;
    }
    nodes.push({ x: point.x, y: point.y });
    return nodes.length - 1;
  };
  const ends = segments.map((segment) => ({ a: node(segment.from), b: node(segment.to), label: segment.label }));
  // Cut each segment where a point of another lies on it.
  const pieces: Array<{ a: number; b: number; label: number }> = [];
  for (const { a, b, label } of ends) {
    if (a === b) continue;
    const pa = nodes[a]!;
    const pb = nodes[b]!;
    const length = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const ux = (pb.x - pa.x) / length;
    const uy = (pb.y - pa.y) / length;
    const cuts: Array<{ s: number; node: number }> = [];
    nodes.forEach((point, index) => {
      if (index === a || index === b) return;
      const s = (point.x - pa.x) * ux + (point.y - pa.y) * uy;
      const off = (point.x - pa.x) * uy - (point.y - pa.y) * ux;
      if (s > snap && s < length - snap && Math.abs(off) <= snap) cuts.push({ s, node: index });
    });
    cuts.sort((p, q) => p.s - q.s || p.node - q.node);
    let from = a;
    for (const cut of cuts) {
      pieces.push({ a: from, b: cut.node, label });
      from = cut.node;
    }
    pieces.push({ a: from, b, label });
  }
  // Cancel opposite pairs.
  const alive = pieces.map(() => true);
  const open = new Map<string, number[]>();
  pieces.forEach((piece, index) => {
    const reverse = open.get(`${piece.b}>${piece.a}`);
    if (reverse && reverse.length > 0) {
      alive[reverse.shift()!] = false;
      alive[index] = false;
      return;
    }
    const key = `${piece.a}>${piece.b}`;
    open.set(key, [...(open.get(key) ?? []), index]);
  });
  const live = pieces.map((piece, index) => ({ ...piece, index })).filter((piece) => alive[piece.index]);
  // At each point, pair every outgoing segment with the incoming one that bounds the inside wedge on its left: the first
  // incoming segment met turning anticlockwise from it.
  const outgoing = new Map<number, typeof live>();
  const incoming = new Map<number, typeof live>();
  for (const piece of live) {
    outgoing.set(piece.a, [...(outgoing.get(piece.a) ?? []), piece]);
    incoming.set(piece.b, [...(incoming.get(piece.b) ?? []), piece]);
  }
  const next = new Map<number, (typeof live)[number]>();
  for (const [at, outs] of outgoing) {
    const ins = [...(incoming.get(at) ?? [])];
    const origin = nodes[at]!;
    const angleOf = (to: number): number => pseudoAngle(nodes[to]!.x - origin.x, nodes[to]!.y - origin.y);
    const sorted = outs.map((piece) => ({ piece, angle: angleOf(piece.b) })).sort((p, q) => p.angle - q.angle || p.piece.index - q.piece.index);
    for (const { piece, angle } of sorted) {
      let best = -1;
      let bestTurn = Infinity;
      ins.forEach((candidate, index) => {
        let turn = angleOf(candidate.a) - angle;
        if (turn < -1e-12) turn += 4;
        if (turn < bestTurn - 1e-12) {
          bestTurn = turn;
          best = index;
        }
      });
      if (best < 0) continue;
      next.set(ins[best]!.index, piece);
      ins.splice(best, 1);
    }
  }
  // Walk the rings.
  const seen = new Set<number>();
  const rings: LinkedRing[] = [];
  for (const start of live) {
    if (seen.has(start.index)) continue;
    const chain: typeof live = [];
    let current: (typeof live)[number] | undefined = start;
    while (current && !seen.has(current.index)) {
      seen.add(current.index);
      chain.push(current);
      current = next.get(current.index);
    }
    if (current !== start || chain.length < 2) continue;
    // One edge per run of a label.
    const merged: typeof live = [];
    for (const piece of chain) {
      const last = merged.at(-1);
      if (last && last.label === piece.label) merged[merged.length - 1] = { ...last, b: piece.b };
      else merged.push(piece);
    }
    if (merged.length > 1 && merged[0]!.label === merged.at(-1)!.label) {
      const last = merged.pop()!;
      merged[0] = { ...merged[0]!, a: last.a };
    }
    if (merged.length < 3) continue;
    const points = merged.map((piece) => nodes[piece.a]!);
    if (Math.abs(signedArea(points)) < snap * snap * 100) continue;
    rings.push({ points, labels: merged.map((piece) => piece.label) });
  }
  return rings;
}

export function signedArea(polygon: readonly Point[]): number {
  let sum = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!;
    const b = polygon[(index + 1) % polygon.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/** The lines of a footprint's edges; footprint rings have the inside on their left. */
function linesOf(rings: readonly (readonly Point[])[], weights: readonly (readonly number[])[]): Line[] {
  const lines: Line[] = [];
  rings.forEach((ring, r) => {
    ring.forEach((point, i) => {
      const next = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(next.x - point.x, next.y - point.y);
      const dx = (next.x - point.x) / length;
      const dy = (next.y - point.y) / length;
      lines.push({ px: point.x, py: point.y, dx, dy, nx: -dy, ny: dx, w: weights[r]?.[i] ?? 1, ring: r, index: i });
    });
  });
  return lines;
}

function ringsFrom(lines: readonly Line[], linked: readonly LinkedRing[], t: number): Ring[] {
  return linked.map(({ points, labels }) => ({
    lines: [...labels],
    verts: labels.map((label, i) => vertexOf(lines, labels[(i + labels.length - 1) % labels.length]!, label, points[i]!, t))
  }));
}

/** The time of the next event after t, or Infinity. */
function nextEvent(lines: readonly Line[], rings: readonly Ring[], t: number): number {
  let best = Infinity;
  // An edge shrinking to nothing.
  for (const ring of rings) {
    const n = ring.lines.length;
    for (let i = 0; i < n; i += 1) {
      const line = lines[ring.lines[i]!]!;
      const a = ring.verts[i]!;
      const b = ring.verts[(i + 1) % n]!;
      const pa = at(a, t);
      const pb = at(b, t);
      const length = (pb.x - pa.x) * line.dx + (pb.y - pa.y) * line.dy;
      const rate = (b.vx - a.vx) * line.dx + (b.vy - a.vy) * line.dy;
      if (rate < -1e-12) {
        const when = t + Math.max(length, 0) / -rate;
        if (when > t + SOON && when < best) best = when;
      }
    }
  }
  // A reflex vertex running into an edge.
  rings.forEach((ring) => {
    const n = ring.lines.length;
    for (let k = 0; k < n; k += 1) {
      const into = lines[ring.lines[(k + n - 1) % n]!]!;
      const out = lines[ring.lines[k]!]!;
      if (into.dx * out.dy - into.dy * out.dx > -1e-9) continue;
      const vertex = ring.verts[k]!;
      const p = at(vertex, t);
      rings.forEach((other) => {
        const m = other.lines.length;
        for (let i = 0; i < m; i += 1) {
          if (other === ring && (i === k || (i + 1) % m === k)) continue;
          const line = lines[other.lines[i]!]!;
          const distance = (p.x - line.px) * line.nx + (p.y - line.py) * line.ny - line.w * t;
          const rate = vertex.vx * line.nx + vertex.vy * line.ny - line.w;
          if (distance < -SNAP || rate > -1e-12) continue;
          const when = t + Math.max(distance, 0) / -rate;
          if (when <= t + SOON || when >= best) continue;
          const hit = at(vertex, when);
          const a = at(other.verts[i]!, when);
          const b = at(other.verts[(i + 1) % m]!, when);
          const s = (hit.x - a.x) * line.dx + (hit.y - a.y) * line.dy;
          const length = (b.x - a.x) * line.dx + (b.y - a.y) * line.dy;
          if (s >= -SNAP && s <= length + SNAP) best = when;
        }
      });
    }
  });
  return best;
}

/**
 * Raises a roof over `rings`: the outline first, anticlockwise, then any holes (courtyards) clockwise, so the inside
 * is always on an edge's left. Heights in the result are rise above the eaves, in the units of the points.
 */
export function straightSkeleton(rings: readonly (readonly Point[])[], options: SkeletonOptions): SkeletonResult {
  const lines = linesOf(rings, options.weights);
  const segments: Segment[] = lines.map((line, index) => {
    const ring = rings[line.ring]!;
    return { from: ring[line.index]!, to: ring[(line.index + 1) % ring.length]!, label: index };
  });
  let wave = ringsFrom(lines, relink(segments), 0);
  const facets: Facet[] = [];
  const ends: SkeletonResult["ends"] = rings.map((ring) => ring.map(() => "open" as const));
  const pieces = new Map<number, number>();
  let t = 0;
  let tops: Point[][] = [];
  for (let step = 0; wave.length > 0; step += 1) {
    if (step > MAX_STEPS) throw new Error("The roof did not close: too many events.");
    let t1 = nextEvent(lines, wave, t);
    const capped = options.maxHeight !== undefined && t1 >= options.maxHeight;
    if (capped) t1 = options.maxHeight!;
    if (!Number.isFinite(t1)) {
      // Nothing moves any more (every edge left is vertical): a flat top here.
      tops = wave.map((ring) => ring.verts.map((vertex) => at(vertex, t)));
      break;
    }
    const next: Segment[] = [];
    pieces.clear();
    for (const ring of wave) {
      const n = ring.lines.length;
      for (let i = 0; i < n; i += 1) {
        const label = ring.lines[i]!;
        const line = lines[label]!;
        const a0 = at(ring.verts[i]!, t);
        const b0 = at(ring.verts[(i + 1) % n]!, t);
        const a1 = at(ring.verts[i]!, t1);
        const b1 = at(ring.verts[(i + 1) % n]!, t1);
        const points = dedupe([{ ...a0, z: t }, { ...b0, z: t }, { ...b1, z: t1 }, { ...a1, z: t1 }]);
        if (points.length >= 3) facets.push({ ring: line.ring, edge: line.index, step, points });
        next.push({ from: a1, to: b1, label });
        pieces.set(label, (pieces.get(label) ?? 0) + 1);
      }
    }
    for (const [label, number] of pieces) {
      if (number > 1) ends[lines[label]!.ring]![lines[label]!.index] = "split";
    }
    t = t1;
    if (capped) {
      tops = relink(next).map((ring) => ring.points);
      break;
    }
    const linked = relink(next);
    // An edge that is gone now ended at a point if it shrank to one, along a ridge if it met another edge.
    const left = new Set(linked.flatMap((ring) => ring.labels));
    for (const segment of next) {
      if (left.has(segment.label)) continue;
      const line = lines[segment.label]!;
      const end = ends[line.ring]![line.index]!;
      if (end !== "open") continue;
      const point = Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) <= SNAP * 10;
      ends[line.ring]![line.index] = point ? "point" : "ridge";
    }
    wave = ringsFrom(lines, linked, t);
  }
  return { facets, tops, height: t, ends };
}

function dedupe(points: Point3[]): Point3[] {
  const out: Point3[] = [];
  for (const point of points) {
    const last = out.at(-1);
    if (last && Math.hypot(last.x - point.x, last.y - point.y, last.z - point.z) <= SNAP) continue;
    out.push(point);
  }
  while (out.length > 1 && Math.hypot(out[0]!.x - out.at(-1)!.x, out[0]!.y - out.at(-1)!.y, out[0]!.z - out.at(-1)!.z) <= SNAP) out.pop();
  return out;
}

/** A ring of an offset outline, with the edge of the original each of its edges comes from: [ring, edge]. */
export interface OffsetRing {
  points: Point[];
  sources: Array<[number, number]>;
}

/**
 * Moves every edge of `rings` out by its own distance (in by a negative one), as a wavefront does: a notch narrower than
 * twice the distance closes, and a courtyard can close up. Rings have the inside on their left; so does the result.
 */
export function offsetRings(rings: readonly (readonly Point[])[], distances: readonly (readonly number[])[]): Point[][] {
  return offsetRingsWithSources(rings, distances).map((ring) => ring.points);
}

/** offsetRings, saying for each edge of the result which edge of `rings` it comes from. */
export function offsetRingsWithSources(rings: readonly (readonly Point[])[], distances: readonly (readonly number[])[]): OffsetRing[] {
  // Outwards is the wavefront of the outside: turn every ring round and move its edges in.
  const reversed = rings.map((ring) => [...ring].reverse());
  // Reversed, edge i runs along edge n - 2 - i of the original (mod n), the other way.
  const original = (n: number, i: number): number => (2 * n - 2 - i) % n;
  const weights = distances.map((list) => list.map((_, i) => list[original(list.length, i)]!));
  const lines = linesOf(reversed, weights);
  const segments: Segment[] = lines.map((line, index) => {
    const ring = reversed[line.ring]!;
    return { from: ring[line.index]!, to: ring[(line.index + 1) % ring.length]!, label: index };
  });
  let wave = ringsFrom(lines, relink(segments), 0);
  let t = 0;
  for (let step = 0; wave.length > 0; step += 1) {
    if (step > MAX_STEPS) throw new Error("The offset did not finish: too many events.");
    const t1 = Math.min(nextEvent(lines, wave, t), 1);
    const next: Segment[] = wave.flatMap((ring) => ring.lines.map((label, i) => ({
      from: at(ring.verts[i]!, t1),
      to: at(ring.verts[(i + 1) % ring.lines.length]!, t1),
      label
    })));
    t = t1;
    const linked = relink(next);
    if (t >= 1) {
      // Back the right way round: point i of the reversed ring starts edge i, which ends at point i + 1.
      return linked.map(({ points, labels }) => {
        const n = points.length;
        const back = [...points].reverse();
        const sources = back.map((_, k) => {
          const line = lines[labels[(2 * n - 2 - k) % n]!]!;
          return [line.ring, original(rings[line.ring]!.length, line.index)] as [number, number];
        });
        return { points: back, sources };
      });
    }
    wave = ringsFrom(lines, linked, t);
  }
  return [];
}

/** The outline of pieces that tile without overlapping (grid cells, half cells): rings with the inside on their left. */
export function unionOutline(pieces: readonly (readonly Point[])[]): Point[][] {
  const segments: Segment[] = [];
  for (const piece of pieces) {
    const ring = signedArea(piece) < 0 ? [...piece].reverse() : piece;
    ring.forEach((point, i) => segments.push({ from: point, to: ring[(i + 1) % ring.length]!, label: segments.length }));
  }
  // Then drop the corners where the outline runs straight on.
  return relink(segments, 0.05).map((ring) => straighten(ring.points)).filter((ring) => ring.length >= 3);
}

/** Drops points where the outline runs straight on. */
export function straighten(ring: readonly Point[]): Point[] {
  let points = [...ring];
  let changed = true;
  while (changed && points.length > 3) {
    changed = false;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[(i + points.length - 1) % points.length]!;
      const b = points[i]!;
      const c = points[(i + 1) % points.length]!;
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      const scale = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y);
      if (scale === 0 || (Math.abs(cross) <= 1e-9 * scale && dot > 0)) {
        points.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return points;
}
