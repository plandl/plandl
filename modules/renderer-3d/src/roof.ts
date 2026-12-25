import type { Point, ResolvedPlan, RoofType } from "@plandl/core";
import { anticlockwise, ringGroups, offsetRings, ROOF_BUILD, roofShape, roofShapes, straightSkeleton } from "@plandl/core/geometry";
import type { Point3, RoofEdgeKind, RoofOptions, RoofSettings, RoofShape, TerraceRoofShape } from "@plandl/core/geometry";
import { triangulate } from "./triangulate.js";

// Pitched roofs for any footprint, from the straight skeleton (core skeleton.ts), on the outlines core works out for
// each storey (core roofs.ts): the part of a storey with nothing above it, each edge an eave, or where the roof abuts
// the storey above or one of its terraces. Each storey's roof is as its ROOF line says, or a hip roof with the
// defaults. A roof that leans against a wall is made flatter if it would rise past the sills of the windows above.
// See docs/notes/roofs.md.

export type { RoofType };

export type { RoofOptions };

export const ROOF_DEFAULTS = ROOF_BUILD;

export type RoofMaterial = "tiles" | "soffit" | "fascia" | "gable" | "flat" | "parapet";

/** Triangles of one material, mm, Z up; uvs in metres, the tiles' rows along the eaves. */
export interface RoofSurface {
  material: RoofMaterial;
  positions: number[];
  uvs: number[];
}

export type EdgeKind = RoofEdgeKind;

export interface RoofRegion {
  /** Storey index the roof stands on, and the height of that storey's top. */
  storey: number;
  base: number;
  /** The outline on the grid, and each edge's kind. */
  outline: Point[][];
  kinds: EdgeKind[][];
  /** The eaves' outline, and the walls' outer faces. */
  eaves: Point[][];
  walls: Point[][];
  pitch: number;
  ridge: number;
  gables: Array<[number, number]>;
  /** This region's triangles, one surface a material. */
  surfaces: RoofSurface[];
}

export interface RoofModel {
  regions: RoofRegion[];
  surfaces: RoofSurface[];
  /** What went wrong, region by region; a failed region gets no roof. */
  failures: string[];
}

const UP: Point3 = { x: 0, y: 0, z: 1 };
const DOWN: Point3 = { x: 0, y: 0, z: -1 };

/** Out of the footprint from an edge with the inside on its left. */
function outwardOf(line: { dx: number; dy: number }): Point3 {
  return { x: line.dy, y: -line.dx, z: 0 };
}

interface Sink {
  get(material: RoofMaterial): RoofSurface;
}

/**
 * The pitched roof over a terrace (core terraceRoofs()): from its ground's outline, sloping up from its open edges at
 * the pitch worked out there, its underside at `eaves` over the edge of the ground, out to its overhang. Its gables and
 * a lean-to's sides are open, edged with barge boards, and it stops against the house wall where it leans on it. A FLAT
 * one is a slab the scene builds itself.
 */
export function buildTerraceRoof(shape: TerraceRoofShape): RoofRegion {
  const own = sinkOf();
  const roof: RoofSettings = {
    type: shape.type,
    pitch: shape.pitch,
    overhang: shape.overhang,
    thickness: shape.thickness,
    down: shape.down,
    gables: [],
    leanToRise: Number.POSITIVE_INFINITY,
    open: true
  };
  const region = roofRegion(roofShape(shape.rings, shape.kinds, [], [], 0, shape.eaves, roof, new Set()), shape.storey, own.sink);
  region.surfaces = own.surfaces();
  return region;
}

/** The roof of a resolved plan without errors (and of the plans a site places). */
export function buildRoofs(plan: ResolvedPlan, options: RoofOptions = {}): RoofModel {
  const model: RoofModel = { regions: [], surfaces: [], failures: [] };
  const all = sinkOf();
  roofsOf(plan, options, { x: 0, y: 0 }, model, all.sink);
  model.surfaces = all.surfaces();
  return model;
}

/** A sink that keeps one surface a material, in the order they are first asked for. */
function sinkOf(): { sink: Sink; surfaces: () => RoofSurface[] } {
  const surfaces = new Map<RoofMaterial, RoofSurface>();
  return {
    sink: {
      get(material) {
        let surface = surfaces.get(material);
        if (!surface) {
          surface = { material, positions: [], uvs: [] };
          surfaces.set(material, surface);
        }
        return surface;
      }
    },
    surfaces: () => [...surfaces.values()].filter((surface) => surface.positions.length > 0)
  };
}

function roofsOf(plan: ResolvedPlan, options: RoofOptions, offset: Point, model: RoofModel, all: Sink): void {
  for (const roof of roofShapes(plan, options, offset)) {
    if ("failure" in roof) {
      model.failures.push(`storey ${roof.storey}: ${roof.failure}`);
      continue;
    }
    try {
      // A region's triangles are kept apart until it is done, so a failed region adds none.
      const own = sinkOf();
      const region = roofRegion(roof.shape, roof.storey, own.sink);
      region.surfaces = own.surfaces();
      model.regions.push(region);
      for (const surface of region.surfaces) {
        const into = all.get(surface.material);
        into.positions.push(...surface.positions);
        into.uvs.push(...surface.uvs);
      }
    } catch (error) {
      model.failures.push(`storey ${roof.storey}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (options.placed === false) return;
  for (const placement of plan.plans ?? []) roofsOf(placement.plan, options, { x: offset.x + placement.offset.x, y: offset.y + placement.offset.y }, model, all);
}

function roofRegion(shape: RoofShape, storey: number, sink: Sink): RoofRegion {
  const { settings: options, base, outline, kinds, eaveRings, wallRings, eaveKinds, gables } = shape;
  const { type, overhang } = options;
  const eaves = eaveRings.map((ring) => ring.points);
  const wallFaces = wallRings.map((ring) => ring.points);
  const kindOf = (source: [number, number]): EdgeKind => kinds[source[0]]![source[1]]!;
  const region: RoofRegion = { storey, base, outline, kinds, eaves, walls: wallFaces, pitch: shape.pitch, ridge: shape.ridge, gables: [], surfaces: [] };

  if (type === "FLAT") {
    flatRoof(wallFaces, base, sink);
    return region;
  }

  region.gables = [...gables].sort().map((key) => key.split(":").map(Number) as [number, number]);
  const tan = Math.tan((shape.pitch * Math.PI) / 180);
  const eaveHeight = shape.eaveHeight;
  const weights = shape.weights!;
  const roof = shape.skeleton!;
  const slope = Math.sqrt(1 + tan * tan);
  const lift = shape.lift;
  void overhang;
  const linesOf = (rings: Point[][]): Array<Array<{ a: Point; dx: number; dy: number }>> => rings.map((ring) => ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return { a, dx: (b.x - a.x) / length, dy: (b.y - a.y) / length };
  }));
  const lines = linesOf(eaves);
  const alongAndUp = (line: { dx: number; dy: number }) => (p: Point3): [number, number] => [(p.x * line.dx + p.y * line.dy) / 1000, p.z / 1000];
  for (const facet of roof.facets) {
    const weight = weights[facet.ring]![facet.edge]!;
    const line = lines[facet.ring]![facet.edge]!;
    const raised = facet.points.map((p) => ({ x: p.x, y: p.y, z: eaveHeight + p.z }));
    if (weight > 0) {
      // Tiles on top, the soffit underneath; uv: along the eave, and up the slope.
      const uv = (p: Point3): [number, number] => [(p.x * line.dx + p.y * line.dy) / 1000, ((p.x - line.a.x) * -line.dy + (p.y - line.a.y) * line.dx) * slope / 1000];
      polygon(sink.get("tiles"), raised.map((p) => ({ ...p, z: p.z + lift })), uv, UP);
      polygon(sink.get("soffit"), raised, uv, DOWN);
    } else if (eaveKinds[facet.ring]![facet.edge] === "eave") {
      // A vertical face over an eave (a gable): its barge board is the band between the soffit and the tiles, along
      // its sloping sides.
      raised.forEach((p, k) => {
        const q = raised[(k + 1) % raised.length]!;
        if (Math.abs(p.z - q.z) < 1e-6) return;
        polygon(sink.get("fascia"), [p, q, { ...q, z: q.z + lift }, { ...p, z: p.z + lift }], alongAndUp(line), outwardOf(line));
      });
    }
  }
  // Fascia along the eaves.
  eaves.forEach((ring, r) => ring.forEach((a, i) => {
    if (weights[r]![i]! <= 0) return;
    const b = ring[(i + 1) % ring.length]!;
    const line = lines[r]![i]!;
    polygon(sink.get("fascia"), [{ ...a, z: eaveHeight }, { ...b, z: eaveHeight }, { ...b, z: eaveHeight + lift }, { ...a, z: eaveHeight + lift }], alongAndUp(line), outwardOf(line));
  }));
  // A flat top where nothing slopes any more.
  for (const group of ringGroups(roof.tops)) flatPolygon(sink.get("flat"), group, eaveHeight + roof.height + lift);
  // Gable walls: the same roof over the walls' outer faces, whose vertical faces over an eave are the gables.
  if ((gables.size > 0 || type === "SHED") && !options.open) {
    const wallWeights = shape.weightsOf!(wallRings);
    const wallLines = linesOf(wallFaces);
    const wallRoof = straightSkeleton(wallFaces, { weights: wallWeights });
    for (const facet of wallRoof.facets) {
      if (wallWeights[facet.ring]![facet.edge]! > 0 || kindOf(wallRings[facet.ring]!.sources[facet.edge]!) !== "eave") continue;
      const line = wallLines[facet.ring]![facet.edge]!;
      polygon(sink.get("gable"), facet.points.map((p) => ({ x: p.x, y: p.y, z: base + p.z })), alongAndUp(line), outwardOf(line));
    }
  }
  return region;
}

/** A flat polygon as a fan of triangles, turned round if need be so it faces `facing`. */
function polygon(surface: RoofSurface, points: Point3[], uv: (p: Point3) => [number, number], facing?: Point3): void {
  let list = points;
  if (facing) {
    // Newell's normal of the polygon.
    let nx = 0, ny = 0, nz = 0;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]!;
      nx += (a.y - b.y) * (a.z + b.z);
      ny += (a.z - b.z) * (a.x + b.x);
      nz += (a.x - b.x) * (a.y + b.y);
    });
    if (nx * facing.x + ny * facing.y + nz * facing.z < 0) list = [...points].reverse();
  }
  for (let k = 1; k + 1 < list.length; k += 1) {
    for (const p of [list[0]!, list[k]!, list[k + 1]!]) {
      surface.positions.push(p.x, p.y, p.z);
      surface.uvs.push(...uv(p));
    }
  }
}

/** A flat face over rings (an outline and its holes), facing up. */
function flatPolygon(surface: RoofSurface, rings: Point[][], z: number): void {
  const [outer, ...holes] = rings;
  if (!outer || outer.length < 3) return;
  const contour = anticlockwise(outer);
  const holeRings = holes.map((hole) => [...anticlockwise(hole)].reverse());
  const triangles = triangulate(contour, holeRings);
  const all = [...contour, ...holeRings.flat()];
  for (const triangle of triangles) {
    for (const index of triangle) {
      const p = all[index]!;
      surface.positions.push(p.x, p.y, z);
      surface.uvs.push(p.x / 1000, p.y / 1000);
    }
  }
}

/**
 * A flat roof: a membrane a little above the storey top, inside a parapet on the walls' outer faces: round the outline,
 * and round each courtyard, which stays open to the sky.
 */
function flatRoof(wallFaces: Point[][], base: number, sink: Sink): void {
  const width = ROOF_DEFAULTS.parapetWidth;
  const inner = offsetRings(wallFaces, wallFaces.map((ring) => ring.map(() => -width)));
  const top = base + ROOF_DEFAULTS.parapet;
  // The parapet's top lies between the walls' faces and the inner ones, turned round to be its other edge.
  for (const group of ringGroups([...wallFaces, ...inner.map((ring) => [...ring].reverse())])) flatPolygon(sink.get("flat"), group, top);
  for (const group of ringGroups(inner)) flatPolygon(sink.get("flat"), group, base + 60);
  // The parapet's outer and inner faces.
  const side = (ring: Point[], outward: boolean, from: number, to: number): void => ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const quad = [{ ...a, z: from }, { ...b, z: from }, { ...b, z: to }, { ...a, z: to }];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const out = { x: (b.y - a.y) / length, y: -(b.x - a.x) / length, z: 0 };
    polygon(sink.get("parapet"), quad, (p) => [(p.x + p.y) / 1000, p.z / 1000], outward ? out : { x: -out.x, y: -out.y, z: 0 });
  });
  for (const ring of wallFaces) side(ring, true, base - 1, top);
  for (const ring of inner) side(ring, false, base + 60, top);
}
