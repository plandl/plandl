import { STACK_ABOVE_EXIT, STACK_ABOVE_NEAR, STACK_NEAR, STACK_SLENDERNESS, VENT_ABOVE_ROOF, DEFAULT_STOREY_HEIGHT } from "./defaults.js";
import { clipConvex } from "./polygons.js";
import { ROOF_BUILD, roofShapes } from "./roof-shape.js";
import type { RoofOptions, RoofShape } from "./roof-shape.js";
import type { Point3 } from "./skeleton.js";
import type { Point, ResolvedPlan, ResolvedShaft } from "./types.js";

// How high a chimney or a vent channel rises: from the floor of its storey up through the storeys above it, out of the
// roof, or of the ground over a basement, and on as a stack above it as high as the rules ask (defaults.ts, STACK_*).

/** A flat piece of the roof's top surface, mm, z up. */
type Face = Point3[];

/** The top of each roof: the tiles' upper face of every slope and flat top, a flat roof at its parapet. */
function roofFaces(shape: RoofShape): Face[] {
  if (shape.settings.type === "FLAT") {
    const top = shape.base + ROOF_BUILD.parapet;
    return shape.wallRings.map((ring) => ring.points.map((p) => ({ ...p, z: top })));
  }
  const faces: Face[] = [];
  const skeleton = shape.skeleton!;
  for (const facet of skeleton.facets) {
    if (shape.weights![facet.ring]![facet.edge]! <= 0) continue;
    faces.push(facet.points.map((p) => ({ x: p.x, y: p.y, z: shape.eaveHeight + p.z + shape.lift })));
  }
  for (const top of skeleton.tops) faces.push(top.map((p) => ({ ...p, z: shape.eaveHeight + skeleton.height + shape.lift })));
  return faces;
}

/** The height of a face's plane over a point, or undefined for an upright face. */
function planeAt(face: Face, point: Point): number | undefined {
  let nx = 0, ny = 0, nz = 0;
  face.forEach((a, i) => {
    const b = face[(i + 1) % face.length]!;
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  });
  if (Math.abs(nz) < 1e-9) return undefined;
  const o = face[0]!;
  return o.z - (nx * (point.x - o.x) + ny * (point.y - o.y)) / nz;
}

/** The highest point of the roof over a convex region of the plan, or undefined where no roof is over it. */
function highestOver(faces: readonly Face[], region: readonly Point[]): number | undefined {
  let best: number | undefined;
  for (const face of faces) {
    const part = clipConvex(face, region);
    for (const point of part) {
      const z = planeAt(face, point);
      if (z !== undefined && (best === undefined || z > best)) best = z;
    }
  }
  return best;
}

/** A rectangle grown by `by` on every side, its corners cut as an octagon: the floor within about `by` of it. */
function grown(rectangle: readonly Point[], by: number): Point[] {
  const xs = rectangle.map((p) => p.x);
  const ys = rectangle.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cut = by * (1 - Math.SQRT1_2);
  return [
    { x: minX - by + cut, y: minY - by }, { x: maxX + by - cut, y: minY - by }, { x: maxX + by, y: minY - by + cut }, { x: maxX + by, y: maxY + by - cut },
    { x: maxX + by - cut, y: maxY + by }, { x: minX - by + cut, y: maxY + by }, { x: minX - by, y: maxY + by - cut }, { x: minX - by, y: minY - by + cut }
  ];
}

export interface ShaftStack {
  shaft: ResolvedShaft;
  /** Its foot: the floor of the storey it starts on, mm above the first storey's floor. */
  bottom: number;
  /**
   * Where it leaves the roof: the highest point of the roof over it, or the top of its last storey with no roof found;
   * the ground storey's floor for one that ends in a basement and comes out of the ground.
   */
  exit: number;
  /** The highest roof within STACK_NEAR of it (a chimney's). */
  near: number;
  /** The top of its stack, mm. */
  top: number;
  /** Its least width, its wall counted, mm. */
  least: number;
}

/**
 * Each chimney and vent channel of a resolved plan without errors, and how high it rises: over the roofs as the plan
 * writes them, or as `roof` changes them (the 3D view's), or with `false` over flat roofs at its storeys' tops.
 */
export function shaftStacks(plan: ResolvedPlan, roof: RoofOptions | false = {}): ShaftStack[] {
  const shafts = plan.shafts ?? [];
  if (shafts.length === 0) return [];
  const faces = roof === false ? [] : roofShapes(plan, roof).flatMap((built) => ("shape" in built ? roofFaces(built.shape) : []));
  const storeys = plan.storeys ?? [];
  return shafts.map((shaft) => {
    const own = storeys.find((storey) => storey.name === shaft.storey);
    const last = storeys.find((storey) => storey.name === shaft.storeys?.at(-1));
    const bottom = own?.elevation ?? 0;
    const roofBase = last ? (last.basement ? 0 : last.elevation + last.height) : DEFAULT_STOREY_HEIGHT;
    const exit = Math.max(roofBase, highestOver(faces, shaft.footprint) ?? roofBase);
    const near = Math.max(exit, highestOver(faces, grown(shaft.footprint, STACK_NEAR)) ?? exit);
    // Over an apartment it goes on up through the other homes: what is drawn stops at the ceiling.
    const top = plan.apartment ? exit : shaft.type === "CHIMNEY" ? Math.max(exit + STACK_ABOVE_EXIT, near + STACK_ABOVE_NEAR) : exit + VENT_ABOVE_ROOF;
    const least = Math.min(shaft.width, shaft.wallThickness + shaft.depth);
    return { shaft, bottom, exit, near, top, least };
  });
}

/** The least width a stack of this height needs to stand without stays, mm, rounded up to 10mm. */
export function leastStackWidth(rise: number): number {
  return Math.ceil(rise / STACK_SLENDERNESS / 10) * 10;
}

