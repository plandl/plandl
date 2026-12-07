import { ShapeUtils, Vector2 } from "three";
import type { Point } from "@plandl/core";
import { anticlockwise } from "./geometry.js";
import type { Form } from "./scene.js";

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

/** The triangles of a simple polygon, as index triples. */
function triangulate(outline: readonly Point[]): Array<[number, number, number]> {
  return ShapeUtils.triangulateShape(outline.map((point) => new Vector2(point.x, point.y)), []) as Array<[number, number, number]>;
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
  const core = r > 0 ? insetConvex(footprint, r) : undefined;
  if (!core) {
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

/** Draws a footprint and its heights in the shape the form asks for: a plain prism without one. */
export function shaped(footprint: readonly Point[], bottom: number, top: number, form: Form | undefined, sink: MeshSink, seed = 0): void {
  switch (form?.shape) {
    case "rounded": rounded(footprint, bottom, top, form.radius ?? 20, sink); break;
    case "round": prism(footprint, bottom, top, { caps: sink, sides: sink }, true, form.taper ?? 1); break;
    case "ellipsoid": ellipsoid(footprint, bottom, top, sink, form.rough ?? 0, seed); break;
    case "roller": roller(footprint, bottom, top, sink); break;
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
