import type { Point } from "@plandl/core/internal";
import { anticlockwise } from "./geometry.js";
import type { Form, LoftSection } from "./scene.js";
import { triangulate } from "./triangulate.js";

// Triangles for the viewer, in metres with Z up: a solid's footprint and heights become a plain prism, or one of the
// shapes its Form asks for, always inside the box the footprint and heights describe. Plain data in, plain arrays out,
// so the shapes can be tested without a browser. Every value comes from the plan: nothing here is random.

/** Where triangles go: three floats a corner for the position, three for the normal. */
export interface MeshSink {
  positions: number[];
  normals: number[];
}

const MM = 1 / 1000;

function push(sink: MeshSink, x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
  sink.positions.push(x * MM, y * MM, z * MM);
  sink.normals.push(nx, ny, nz);
}

/** A triangle with the normal of its own plane (flat shading). Corners anticlockwise seen from outside. */
function flat(sink: MeshSink, a: number[], b: number[], c: number[]): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
  const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-9) return;
  nx /= length; ny /= length; nz /= length;
  for (const p of [a, b, c]) push(sink, p[0]!, p[1]!, p[2]!, nx, ny, nz);
}

/**
 * Triangles given as they are, in plan millimetres (nine values each), each with its own plane's normal. Returns the
 * `uvs` (six values a triangle) of the triangles drawn: one too thin to have a plane is left out.
 */
export function triangles(sink: MeshSink, positions: readonly number[], uvs: readonly number[] = []): number[] {
  const kept: number[] = [];
  for (let t = 0; t + 9 <= positions.length; t += 9) {
    const before = sink.positions.length;
    flat(sink, positions.slice(t, t + 3), positions.slice(t + 3, t + 6), positions.slice(t + 6, t + 9));
    if (sink.positions.length > before) kept.push(...uvs.slice((t / 9) * 6, (t / 9) * 6 + 6));
  }
  return kept;
}

function centroid(outline: readonly Point[]): Point {
  const xs = outline.map((point) => point.x);
  const ys = outline.map((point) => point.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/**
 * A prism: the outline raised from `bottom` to `top`, its top face the outline scaled by `taper` about its middle.
 * Caps go to `caps` (the top to `top` and the bottom to `bottom` when given), sides to `sides`, or to the sink `sides`
 * picks for the side from p to q. A `smooth` side shades as one curve, for an outline that is a circle or an oval in
 * short pieces.
 */
export function prism(footprint: readonly Point[], bottom: number, top: number, sinks: { caps: MeshSink; top?: MeshSink; bottom?: MeshSink; sides: MeshSink | ((p: Point, q: Point) => MeshSink) }, smooth = false, taper = 1): void {
  const outline = anticlockwise(footprint);
  const middle = centroid(outline);
  const upper = outline.map((point) => ({ x: middle.x + (point.x - middle.x) * taper, y: middle.y + (point.y - middle.y) * taper }));
  for (const [a, b, c] of triangulate(outline)) {
    for (const index of [a, b, c]) push(sinks.top ?? sinks.caps, upper[index]!.x, upper[index]!.y, top, 0, 0, 1);
    for (const index of [a, c, b]) push(sinks.bottom ?? sinks.caps, outline[index]!.x, outline[index]!.y, bottom, 0, 0, -1);
  }
  const n = outline.length;
  const edgeNormal = (index: number): Point => {
    const p = outline[index % n]!;
    const q = outline[(index + 1) % n]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (q.y - p.y) / length, y: -(q.x - p.x) / length };
  };
  // A tapered side leans in: its normal tips up by the slope of the side.
  const rise = top - bottom;
  for (let index = 0; index < n; index += 1) {
    const p = outline[index]!;
    const q = outline[(index + 1) % n]!;
    if (Math.hypot(q.x - p.x, q.y - p.y) < 1e-6) continue;
    const side = typeof sinks.sides === "function" ? sinks.sides(p, q) : sinks.sides;
    const vertexNormal = (at: number): Point => {
      if (!smooth) return edgeNormal(index);
      const a = edgeNormal(at + n - 1);
      const b = edgeNormal(at);
      const length = Math.hypot(a.x + b.x, a.y + b.y) || 1;
      return { x: (a.x + b.x) / length, y: (a.y + b.y) / length };
    };
    const corner = (point: Point, at: number, z: number, raised: Point): void => {
      const normal = vertexNormal(at);
      const lean = taper === 1 ? 0 : (Math.hypot(point.x - middle.x, point.y - middle.y) * (1 - taper)) / rise;
      const length = Math.hypot(1, lean);
      push(side, raised.x, raised.y, z, normal.x / length, normal.y / length, lean / length);
    };
    const pu = upper[index]!;
    const qu = upper[(index + 1) % n]!;
    corner(p, index, bottom, p); corner(q, index + 1, bottom, q); corner(q, index + 1, top, qu);
    corner(p, index, bottom, p); corner(q, index + 1, top, qu); corner(p, index, top, pu);
  }
}

/** The convex polygon moved in by `distance` on every side. Undefined when it would vanish. */
export function insetConvex(polygon: readonly Point[], distance: number): Point[] | undefined {
  const outline = anticlockwise(polygon);
  const n = outline.length;
  const lines = outline.map((p, index) => {
    const q = outline[(index + 1) % n]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    const inward = { x: -(q.y - p.y) / length, y: (q.x - p.x) / length };
    return { p: { x: p.x + inward.x * distance, y: p.y + inward.y * distance }, d: { x: (q.x - p.x) / length, y: (q.y - p.y) / length } };
  });
  const result: Point[] = [];
  for (let index = 0; index < n; index += 1) {
    const a = lines[(index + n - 1) % n]!;
    const b = lines[index]!;
    const cross = a.d.x * b.d.y - a.d.y * b.d.x;
    if (Math.abs(cross) < 1e-9) return undefined;
    const t = ((b.p.x - a.p.x) * b.d.y - (b.p.y - a.p.y) * b.d.x) / cross;
    result.push({ x: a.p.x + a.d.x * t, y: a.p.y + a.d.y * t });
  }
  // Every corner must stay on the inner side of every edge, or the polygon turned inside out.
  for (const point of result) {
    for (const line of lines) {
      if ((line.d.x * (point.y - line.p.y) - line.d.y * (point.x - line.p.x)) < -1e-6) return undefined;
    }
  }
  return result;
}

/**
 * A convex block with its edges rounded off by `radius`: the inner block grown by a ball, so it fills the footprint and
 * heights exactly. Falls back to a plain prism when the footprint is too small for the radius.
 */
export function rounded(footprint: readonly Point[], bottom: number, top: number, radius: number, sink: MeshSink, segments = 3): void {
  const r = Math.min(radius, (top - bottom) / 2);
  // Where the radius is half the footprint's width, the inset block is a line: its corners meet in pairs, and an edge of
  // no length has no direction. Those corners are taken once, so a knob as wide as twice its radius is round at its ends.
  const core = (r > 0 ? insetConvex(footprint, r) : undefined)?.filter((p, index, all) => {
    const q = all[(index + 1) % all.length]!;
    return Math.hypot(q.x - p.x, q.y - p.y) > 1e-6;
  });
  if (!core || core.length < 2) {
    prism(footprint, bottom, top, { caps: sink, sides: sink });
    return;
  }
  const n = core.length;
  const normals = core.map((p, index) => {
    const q = core[(index + 1) % n]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    return Math.atan2(-(q.x - p.x) / length, (q.y - p.y) / length);
  });
  // Round each corner from the normal of the edge before it to the normal of the edge after it.
  const arcs: Array<{ x: number; y: number; angle: number }> = [];
  for (let index = 0; index < n; index += 1) {
    const from = normals[(index + n - 1) % n]!;
    let to = normals[index]!;
    while (to < from - 1e-9) to += 2 * Math.PI;
    for (let step = 0; step <= segments; step += 1) arcs.push({ ...core[index]!, angle: from + (to - from) * step / segments });
  }
  // Rings up the profile: a quarter circle at the bottom, a quarter circle at the top.
  const rings: Array<{ z: number; spread: number; up: number }> = [];
  for (let step = 0; step <= segments; step += 1) {
    const phi = -Math.PI / 2 + (Math.PI / 2) * step / segments;
    rings.push({ z: bottom + r + r * Math.sin(phi), spread: Math.cos(phi), up: Math.sin(phi) });
  }
  for (let step = 0; step <= segments; step += 1) {
    const phi = (Math.PI / 2) * step / segments;
    rings.push({ z: top - r + r * Math.sin(phi), spread: Math.cos(phi), up: Math.sin(phi) });
  }
  const m = arcs.length;
  const vertex = (ring: number, index: number): number[] => {
    const { z, spread, up } = rings[ring]!;
    const arc = arcs[index % m]!;
    const cx = Math.cos(arc.angle);
    const cy = Math.sin(arc.angle);
    return [arc.x + cx * r * spread, arc.y + cy * r * spread, z, cx * spread, cy * spread, up];
  };
  const emit = (v: number[]): void => push(sink, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!);
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    for (let index = 0; index < m; index += 1) {
      const a = vertex(ring, index), b = vertex(ring, index + 1), c = vertex(ring + 1, index + 1), d = vertex(ring + 1, index);
      emit(a); emit(b); emit(c);
      emit(a); emit(c); emit(d);
    }
  }
  for (let index = 1; index < n - 1; index += 1) {
    for (const k of [0, index, index + 1]) push(sink, core[k]!.x, core[k]!.y, top, 0, 0, 1);
    for (const k of [0, index + 1, index]) push(sink, core[k]!.x, core[k]!.y, bottom, 0, 0, -1);
  }
}

/** A fixed hash of whole numbers to [0, 1): the same bumps every time for the same seed. */
export function hash(...values: number[]): number {
  let h = 2166136261;
  for (const value of values) {
    h ^= Math.round(value) & 0xffffffff;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * An ellipsoid filling the box of its footprint and heights. With `rough`, its surface is bumped in by up to that
 * share of its radius, the same way for the same `seed`, and shaded in facets, like a clump of leaves.
 */
export function ellipsoid(footprint: readonly Point[], bottom: number, top: number, sink: MeshSink, rough = 0, seed = 0): void {
  const xs = footprint.map((point) => point.x);
  const ys = footprint.map((point) => point.y);
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, z: (bottom + top) / 2 };
  const radii = { x: (Math.max(...xs) - Math.min(...xs)) / 2, y: (Math.max(...ys) - Math.min(...ys)) / 2, z: (top - bottom) / 2 };
  const rows = rough > 0 ? 6 : 10;
  const columns = rough > 0 ? 9 : 20;
  const point = (row: number, column: number): number[] => {
    const theta = Math.PI * row / rows;
    const phi = 2 * Math.PI * (column % columns) / columns + (rough > 0 ? (row % 2) * Math.PI / columns : 0);
    const pole = row === 0 || row === rows;
    const scale = 1 - (rough > 0 && !pole ? rough * hash(seed, row, column % columns) : 0);
    const s = Math.sin(theta) * scale;
    return [centre.x + radii.x * s * Math.cos(phi), centre.y + radii.y * s * Math.sin(phi), centre.z + radii.z * Math.cos(theta) * (pole ? 1 : scale)];
  };
  const smoothNormal = (p: number[]): number[] => {
    const nx = (p[0]! - centre.x) / (radii.x * radii.x || 1);
    const ny = (p[1]! - centre.y) / (radii.y * radii.y || 1);
    const nz = (p[2]! - centre.z) / (radii.z * radii.z || 1);
    const length = Math.hypot(nx, ny, nz) || 1;
    return [nx / length, ny / length, nz / length];
  };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = point(row, column), b = point(row + 1, column), c = point(row + 1, column + 1), d = point(row, column + 1);
      const quads: Array<[number[], number[], number[]]> = [];
      if (row > 0) quads.push([a, b, d]);
      if (row < rows - 1) quads.push([b, c, d]);
      for (const [p, q, s] of quads) {
        if (rough > 0) flat(sink, p, q, s);
        else for (const v of [p, q, s]) { const n = smoothNormal(v); push(sink, v[0]!, v[1]!, v[2]!, n[0]!, n[1]!, n[2]!); }
      }
    }
  }
}

/**
 * A cylinder lying along the footprint's first edge (a wheel's axle, a bolster, a rail): as long as that edge, its
 * diameter the smaller of the footprint's other side and its height.
 */
export function roller(footprint: readonly Point[], bottom: number, top: number, sink: MeshSink, segments = 20): void {
  const [p, q, s] = footprint as [Point, Point, Point];
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  const across = Math.hypot(s.x - q.x, s.y - q.y);
  if (length < 1e-6 || across < 1e-6) return;
  const axis = { x: (q.x - p.x) / length, y: (q.y - p.y) / length };
  const side = { x: (s.x - q.x) / across, y: (s.y - q.y) / across };
  const radius = Math.min(across, top - bottom) / 2;
  const middle = { x: (p.x + s.x) / 2, y: (p.y + s.y) / 2, z: (bottom + top) / 2 };
  const ring = (k: number): { dx: number; dy: number; dz: number } => {
    const angle = 2 * Math.PI * k / segments;
    return { dx: side.x * Math.cos(angle), dy: side.y * Math.cos(angle), dz: Math.sin(angle) };
  };
  const at = (end: number, k: number): number[] => {
    const r = ring(k);
    const along = (end - 0.5) * length;
    return [middle.x + axis.x * along + r.dx * radius, middle.y + axis.y * along + r.dy * radius, middle.z + r.dz * radius];
  };
  // Which way round the ring runs, so the sides face out.
  const handed = Math.sign(axis.x * side.y - axis.y * side.x) || 1;
  for (let k = 0; k < segments; k += 1) {
    const a = at(0, k), b = at(1, k), c = at(1, k + 1), d = at(0, k + 1);
    const ra = ring(k), rb = ring(k + 1);
    const quad = handed > 0 ? [[a, ra], [d, rb], [c, rb], [a, ra], [c, rb], [b, ra]] : [[a, ra], [b, ra], [c, rb], [a, ra], [c, rb], [d, rb]];
    for (const [v, r] of quad as Array<[number[], { dx: number; dy: number; dz: number }]>) push(sink, v[0]!, v[1]!, v[2]!, r.dx, r.dy, r.dz);
    const capA = [middle.x - axis.x * length / 2, middle.y - axis.y * length / 2, middle.z];
    const capB = [middle.x + axis.x * length / 2, middle.y + axis.y * length / 2, middle.z];
    if (handed > 0) { flat(sink, capA, d, a); flat(sink, capB, b, c); } else { flat(sink, capA, a, d); flat(sink, capB, c, b); }
  }
}

type Vec = [number, number, number];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => { const length = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };

/**
 * A skin through cross-sections (a car's body, its glasshouse): each section a closed ring across the box of the
 * footprint and heights, at its place along the footprint's second edge; see LoftSection. Point k of each ring joins
 * point k of the next, and the first and last rings are closed with flat caps. It shades smooth where neighbouring faces
 * turn by less than `crease` degrees and sharp where they turn more, so a rounded shoulder reads as one curve and a
 * wheel arch's edge as an edge. Rings that shrink to a line or a point need no cap: a nose, the foot of a windscreen.
 */
export function loft(footprint: readonly Point[], bottom: number, top: number, sections: readonly LoftSection[], sink: MeshSink, crease = 50): void {
  const ordered = [...sections].sort((p, q) => p.v - q.v);
  const count = ordered[0]?.ring.length ?? 0;
  if (ordered.length < 2 || count < 3 || ordered.some((section) => section.ring.length !== count)) return;
  const [c0, c1, , c3] = footprint as [Point, Point, Point, Point];
  const e1 = { x: c1.x - c0.x, y: c1.y - c0.y };
  const e2 = { x: c3.x - c0.x, y: c3.y - c0.y };
  const at = (u: number, v: number, w: number): Vec => [c0.x + e1.x * u + e2.x * v, c0.y + e1.y * u + e2.y * v, bottom + (top - bottom) * w];
  const points = ordered.map((section) => section.ring.map(([u, w]) => at(u, section.v, w)));
  // Which way is out: the rings' turn in (u, w), and whether the footprint's corners run anticlockwise.
  const ringArea = (ring: ReadonlyArray<readonly [number, number]>): number => ring.reduce((sum, [u, w], k) => {
    const [nu, nw] = ring[(k + 1) % ring.length]!;
    return sum + u * nw - nu * w;
  }, 0);
  const widest = ordered.reduce((best, section) => Math.abs(ringArea(section.ring)) > Math.abs(ringArea(best.ring)) ? section : best);
  const handed = Math.sign(e1.x * e2.y - e1.y * e2.x) || 1;
  const outward = (Math.sign(ringArea(widest.ring)) || 1) * handed;
  // Each face's normal, out, as long as twice its area: zero for a face that has none.
  const sectionsCount = points.length;
  const faces: Vec[][] = [];
  for (let i = 0; i < sectionsCount - 1; i += 1) {
    const row: Vec[] = [];
    for (let j = 0; j < count; j += 1) {
      const a = points[i]![j]!, b = points[i]![(j + 1) % count]!, c = points[i + 1]![(j + 1) % count]!, d = points[i + 1]![j]!;
      const n = cross(sub(c, a), sub(d, b));
      row.push([-outward * n[0], -outward * n[1], -outward * n[2]]);
    }
    faces.push(row);
  }
  const cosine = Math.cos((crease * Math.PI) / 180);
  const smallest = 1e-6;
  const usable = (n: Vec): boolean => Math.hypot(n[0], n[1], n[2]) > smallest;
  // A corner's normal on one face: the faces round that corner that turn from it by less than the crease, together.
  const normalAt = (i: number, j: number, face: Vec): Vec => {
    const own = unit(face);
    let sum: Vec = [0, 0, 0];
    for (const fi of [i - 1, i]) {
      if (fi < 0 || fi >= sectionsCount - 1) continue;
      for (const fj of [(j + count - 1) % count, j]) {
        const other = faces[fi]![fj]!;
        if (!usable(other) || dot(unit(other), own) < cosine) continue;
        sum = [sum[0] + other[0], sum[1] + other[1], sum[2] + other[2]];
      }
    }
    return usable(sum) ? unit(sum) : own;
  };
  const corner = (i: number, j: number, face: Vec): void => {
    const p = points[i]![j % count]!;
    const n = normalAt(i, j % count, face);
    push(sink, p[0], p[1], p[2], n[0], n[1], n[2]);
  };
  const triangle = (corners: Array<[number, number]>, face: Vec): void => {
    const [a, b, c] = corners.map(([i, j]) => points[i]![j % count]!) as [Vec, Vec, Vec];
    const n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(n[0], n[1], n[2]) < smallest) return;
    const order = dot(n, face) >= 0 ? corners : [corners[0]!, corners[2]!, corners[1]!];
    for (const [i, j] of order) corner(i, j, face);
  };
  for (let i = 0; i < sectionsCount - 1; i += 1) {
    for (let j = 0; j < count; j += 1) {
      const face = faces[i]![j]!;
      if (!usable(face)) continue;
      triangle([[i, j], [i + 1, j], [i + 1, j + 1]], face);
      triangle([[i, j], [i + 1, j + 1], [i, j + 1]], face);
    }
  }
  // The caps, facing away from the loft, flat.
  const across = unit([e1.y, -e1.x, 0]);
  const along: Vec = [e2.x, e2.y, 0];
  for (const [index, sign] of [[0, -1], [sectionsCount - 1, 1]] as const) {
    const ring = ordered[index]!.ring.filter(([u, w], k, all) => {
      const [pu, pw] = all[(k + all.length - 1) % all.length]!;
      return Math.hypot(u - pu, w - pw) > 1e-9;
    });
    if (ring.length < 3 || Math.abs(ringArea(ring)) < 1e-9) continue;
    const normal: Vec = dot(across, along) * sign >= 0 ? across : [-across[0], -across[1], -across[2]];
    const v = ordered[index]!.v;
    for (const [a, b, c] of triangulate(ring.map(([u, w]) => ({ x: u, y: w })))) {
      const [pa, pb, pc] = [a, b, c].map((k) => at(ring[k]![0], v, ring[k]![1])) as [Vec, Vec, Vec];
      const n = cross(sub(pb, pa), sub(pc, pa));
      const order = dot(n, normal) >= 0 ? [pa, pb, pc] : [pa, pc, pb];
      for (const p of order) push(sink, p[0], p[1], p[2], normal[0], normal[1], normal[2]);
    }
  }
}

/** Draws a footprint and its heights in the shape the form asks for: a plain prism without one. */
export function shaped(footprint: readonly Point[], bottom: number, top: number, form: Form | undefined, sink: MeshSink, seed = 0): void {
  switch (form?.shape) {
    case "rounded": rounded(footprint, bottom, top, form.radius ?? 20, sink); break;
    case "round": prism(footprint, bottom, top, { caps: sink, sides: sink }, true, form.taper ?? 1); break;
    case "ellipsoid": ellipsoid(footprint, bottom, top, sink, form.rough ?? 0, seed); break;
    case "roller": roller(footprint, bottom, top, sink, form.segments); break;
    case "loft": loft(footprint, bottom, top, form.sections ?? [], sink); break;
    default: prism(footprint, bottom, top, { caps: sink, sides: sink }, false, form?.taper ?? 1);
  }
}

/**
 * Texture coordinates for triangles, in metres: each face takes the plane it faces most, the floor plan for tops and
 * bottoms, an elevation for sides, so boards, tiles and plaster keep their real size on every surface.
 */
export function planarUvs(positions: readonly number[], normals: readonly number[]): Float32Array {
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let corner = 0; corner < positions.length / 9; corner += 1) {
    // One axis for the whole triangle, from its first corner's normal, so a face's texture never tears.
    const base = corner * 9;
    const nx = Math.abs(normals[base]!), ny = Math.abs(normals[base + 1]!), nz = Math.abs(normals[base + 2]!);
    for (let k = 0; k < 3; k += 1) {
      const x = positions[base + k * 3]!, y = positions[base + k * 3 + 1]!, z = positions[base + k * 3 + 2]!;
      const at = (corner * 3 + k) * 2;
      if (nz >= nx && nz >= ny) { uvs[at] = x; uvs[at + 1] = y; }
      else if (nx >= ny) { uvs[at] = y; uvs[at + 1] = z; }
      else { uvs[at] = x; uvs[at + 1] = z; }
    }
  }
  return uvs;
}
