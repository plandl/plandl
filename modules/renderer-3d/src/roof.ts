import { allSpaces, DEFAULT_STOREY_HEIGHT, spaceOutline, storeyPlan, WINDOW_SILL } from "@plandl/core";
import type { Point, ResolvedPlan, ResolvedRoom, ResolvedWall } from "@plandl/core";
import { ShapeUtils, Vector2 } from "three";
import { anticlockwise, subtractConvex } from "./geometry.js";
import { offsetRings, offsetRingsWithSources, straightSkeleton, unionOutline } from "./roof-skeleton.js";
import type { OffsetRing, Point3 } from "./roof-skeleton.js";

// Pitched roofs for any footprint, from the straight skeleton (roof-skeleton.ts). The scene (scene.ts) puts a hipped
// roof on every plan; the dev page (modules/renderer-3d/dev) tries the other types. See docs/notes/roofs.md.
//
// Over each storey, the part with nothing above it gets a roof: its rooms, stairs and voids, less whatever the storey
// above stands on. Its outline runs on the grid; each edge is one of three kinds, by what lies just outside it:
// - eave: the open air. The roof runs out past the wall's outer face by the overhang, sloping down.
// - abut: a room of the storey above. The roof stops at that storey's wall and leans against it (a vertical face).
// - terrace: a terrace or balcony of the storey above, on this roof's level. The roof stops at its edge, vertical too.
// A roof that leans against a wall is made flatter if it would rise past the sills of the windows above.

export type RoofType = "HIP" | "GABLE" | "SHED" | "FLAT";

export interface RoofOptions {
  type?: RoofType;
  /** Degrees from horizontal. */
  pitch?: number;
  /** How far the eaves stand out past the walls' outer faces, mm. */
  overhang?: number;
  /** The roof's build-up, rafters to tiles, measured square to its slope, mm. */
  thickness?: number;
  /** For SHED: the side the single slope falls towards. */
  down?: "TOP" | "BOTTOM" | "LEFT" | "RIGHT";
  /** How high a roof leaning on a wall may rise above its eaves' storey top, mm. */
  leanToRise?: number;
  /** Whether to roof the plans a site places too (default true). The scene builds each placed plan's own. */
  placed?: boolean;
}

/** A shed roof's pitch unless one is given: a mono-pitch roof is usually shallow. */
export const SHED_PITCH = 10;

export const ROOF_DEFAULTS = { type: "HIP" as RoofType, pitch: 35, overhang: 400, thickness: 250, parapet: 300, parapetWidth: 200 };

export type RoofMaterial = "tiles" | "soffit" | "fascia" | "gable" | "flat" | "parapet";

/** Triangles of one material, mm, Z up; uvs in metres, the tiles' rows along the eaves. */
export interface RoofSurface {
  material: RoofMaterial;
  positions: number[];
  uvs: number[];
}

export type EdgeKind = "eave" | "abut" | "terrace";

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

function storeysOf(plan: ResolvedPlan): Array<{ part: ResolvedPlan; top: number }> {
  if (!plan.storeys) return [{ part: plan, top: DEFAULT_STOREY_HEIGHT }];
  return plan.storeys.map((storey) => ({ part: storeyPlan(plan, storey.name), top: storey.elevation + storey.height }));
}

const ROOFED: ReadonlySet<string> = new Set(["ROOM", "STAIR", "VOID"]);

/** Where on the storey above a point lies. */
function coverAt(spaces: readonly ResolvedRoom[], point: Point): EdgeKind | undefined {
  for (const space of spaces) {
    if (!containsStrictly(spaceOutline(space), point)) continue;
    return space.type === "TERRACE" ? "terrace" : "abut";
  }
  return undefined;
}

function containsStrictly(polygon: readonly Point[], point: Point): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** How far the outer wall on a stretch of the outline stands out past it: the wall overlapping it most, or the default. */
function wallOutside(walls: readonly ResolvedWall[], a: Point, b: Point, fallback: number): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  let best = 0;
  let outside = fallback;
  for (const wall of walls) {
    if (wall.type !== "OUTER" || wall.thickness <= 0) continue;
    const off = (p: Point): number => Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux);
    if (off(wall.start) > 1 || off(wall.end) > 1) continue;
    const s0 = (wall.start.x - a.x) * ux + (wall.start.y - a.y) * uy;
    const s1 = (wall.end.x - a.x) * ux + (wall.end.y - a.y) * uy;
    const overlap = Math.min(Math.max(s0, s1), length) - Math.max(Math.min(s0, s1), 0);
    if (overlap > best + 1e-6) {
      best = overlap;
      outside = wall.outside;
    }
  }
  return outside;
}

/** Splits each ring edge where what lies outside it changes, and labels the pieces; runs of one kind join again. */
function classify(rings: Point[][], above: readonly ResolvedRoom[]): { rings: Point[][]; kinds: EdgeKind[][] } {
  const cuts = above.flatMap((space) => spaceOutline(space));
  const outRings: Point[][] = [];
  const outKinds: EdgeKind[][] = [];
  for (const ring of rings) {
    const points: Point[] = [];
    const kinds: EdgeKind[] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      const stops = [0, length, ...cuts.map((p) => ({ s: (p.x - a.x) * ux + (p.y - a.y) * uy, off: (p.x - a.x) * uy - (p.y - a.y) * ux }))
        .filter(({ s, off }) => Math.abs(off) < 1 && s > 1 && s < length - 1).map(({ s }) => s)];
      const sorted = [...new Set(stops.map((s) => Math.round(s * 1000) / 1000))].sort((p, q) => p - q);
      for (let k = 0; k + 1 < sorted.length; k += 1) {
        const mid = (sorted[k]! + sorted[k + 1]!) / 2;
        // Just outside: to the right of the edge.
        const probe = { x: a.x + ux * mid + uy * 5, y: a.y + uy * mid - ux * 5 };
        const kind = coverAt(above, probe) ?? "eave";
        const start = { x: a.x + ux * sorted[k]!, y: a.y + uy * sorted[k]! };
        if (kinds.length > 0 && kinds.at(-1) === kind && collinear(points.at(-1)!, start, ux, uy)) continue;
        points.push(start);
        kinds.push(kind);
      }
    });
    // The first and last runs may be one.
    if (kinds.length > 1 && kinds[0] === kinds.at(-1)) {
      const last = points.at(-1)!;
      const first = points[0]!;
      const second = points[1]!;
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      if (Math.abs((first.x - last.x) * uy - (first.y - last.y) * ux) < 1e-6 * Math.hypot(ux, uy) * Math.hypot(first.x - last.x, first.y - last.y)) {
        points.shift();
        kinds.shift();
      }
    }
    outRings.push(points);
    outKinds.push(kinds);
  }
  return { rings: outRings, kinds: outKinds };
}

function collinear(from: Point, to: Point, ux: number, uy: number): boolean {
  return Math.abs((to.x - from.x) * uy - (to.y - from.y) * ux) < 1e-6;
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
  const storeys = storeysOf(plan);
  const fallback = plan.defaults.outerThickness - plan.defaults.innerThickness / 2;
  storeys.forEach((storey, index) => {
    const above = index + 1 < storeys.length ? allSpaces(storeys[index + 1]!.part) : [];
    const pieces: Point[][] = [];
    for (const space of allSpaces(storey.part)) {
      if (!ROOFED.has(space.type)) continue;
      let open = [anticlockwise(spaceOutline(space))];
      for (const cover of above) open = open.flatMap((polygon) => subtractConvex(polygon, anticlockwise(spaceOutline(cover))));
      pieces.push(...open);
    }
    if (pieces.length === 0) return;
    const outline = unionOutline(pieces.map((piece) => piece.map((p) => ({ x: p.x + offset.x, y: p.y + offset.y }))));
    // Each ring on its own: an outer ring with the holes inside it.
    const shifted = (spaces: readonly ResolvedRoom[]): ResolvedRoom[] => spaces.map((space) => ({
      ...space,
      bounds: { minX: space.bounds.minX + offset.x, maxX: space.bounds.maxX + offset.x, minY: space.bounds.minY + offset.y, maxY: space.bounds.maxY + offset.y }
    }));
    const movedWalls = (walls: readonly ResolvedWall[]): ResolvedWall[] => walls.map((wall) => ({
      ...wall,
      start: { x: wall.start.x + offset.x, y: wall.start.y + offset.y },
      end: { x: wall.end.x + offset.x, y: wall.end.y + offset.y }
    }));
    const upper = shifted(above);
    const walls = movedWalls(storey.part.walls);
    const upperWalls = index + 1 < storeys.length ? movedWalls(storeys[index + 1]!.part.walls) : [];
    for (const group of groups(outline)) {
      try {
        // A region's triangles are kept apart until it is done, so a failed region adds none.
        const own = sinkOf();
        const region = roofRegion(group, upper, walls, upperWalls, fallback, index, storey.top, options, own.sink);
        region.surfaces = own.surfaces();
        model.regions.push(region);
        for (const surface of region.surfaces) {
          const into = all.get(surface.material);
          into.positions.push(...surface.positions);
          into.uvs.push(...surface.uvs);
        }
      } catch (error) {
        model.failures.push(`storey ${index}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  });
  if (options.placed === false) return;
  for (const placement of plan.plans ?? []) roofsOf(placement.plan, options, { x: offset.x + placement.offset.x, y: offset.y + placement.offset.y }, model, all);
}

/** Sorts rings into outlines, each with the holes that lie in it. */
function groups(rings: Point[][]): Point[][][] {
  const area = (ring: Point[]): number => ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return sum + a.x * b.y - b.x * a.y;
  }, 0) / 2;
  const outers = rings.filter((ring) => area(ring) > 0);
  const holes = rings.filter((ring) => area(ring) < 0);
  // Each hole goes to the smallest outline round it: a building standing in a courtyard does not get the courtyard.
  const owner = holes.map((hole) => {
    let best = -1;
    outers.forEach((outer, index) => {
      if (!containsStrictly(outer, hole[0]!) && !containsStrictly(outer, centreOf(hole))) return;
      if (area(outer) <= Math.abs(area(hole))) return;
      if (best < 0 || area(outer) < area(outers[best]!)) best = index;
    });
    return best;
  });
  return outers.map((outer, index) => [outer, ...holes.filter((_, hole) => owner[hole] === index)]);
}

function centreOf(ring: Point[]): Point {
  return { x: ring.reduce((s, p) => s + p.x, 0) / ring.length, y: ring.reduce((s, p) => s + p.y, 0) / ring.length };
}

function roofRegion(
  rings: Point[][],
  upper: readonly ResolvedRoom[],
  walls: readonly ResolvedWall[],
  upperWalls: readonly ResolvedWall[],
  fallback: number,
  storey: number,
  base: number,
  options: RoofOptions,
  sink: Sink
): RoofRegion {
  const type = options.type ?? ROOF_DEFAULTS.type;
  const overhang = options.overhang ?? ROOF_DEFAULTS.overhang;
  const thickness = options.thickness ?? ROOF_DEFAULTS.thickness;
  const { rings: outline, kinds } = classify(rings, upper);
  // How far each edge moves out to the walls' outer faces, and on to the eaves.
  const toWall = outline.map((ring, r) => ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const kind = kinds[r]![i]!;
    if (kind === "abut") return -wallOutside(upperWalls, a, b, fallback);
    if (kind === "terrace") return 0;
    return wallOutside(walls, a, b, fallback);
  }));
  const flat = type === "FLAT";
  const toEave = outline.map((ring, r) => ring.map((_, i) => toWall[r]![i]! + (kinds[r]![i] === "eave" && !flat ? overhang : 0)));
  // Offset by the wavefront, so a notch narrower than two overhangs closes up; each new edge knows its source edge.
  const eaveRings = offsetRingsWithSources(outline, toEave);
  const wallRings = offsetRingsWithSources(outline, toWall);
  const eaves = eaveRings.map((ring) => ring.points);
  const wallFaces = wallRings.map((ring) => ring.points);
  const kindOf = (source: [number, number]): EdgeKind => kinds[source[0]]![source[1]]!;
  const eaveKinds = eaveRings.map((ring) => ring.sources.map(kindOf));
  const region: RoofRegion = { storey, base, outline, kinds, eaves, walls: wallFaces, pitch: options.pitch ?? ROOF_DEFAULTS.pitch, ridge: base, gables: [], surfaces: [] };

  if (flat) {
    flatRoof(wallFaces, base, sink);
    region.ridge = base + ROOF_DEFAULTS.parapet;
    return region;
  }

  let pitch = options.pitch ?? (type === "SHED" ? SHED_PITCH : ROOF_DEFAULTS.pitch);
  const leans = kinds.some((ring) => ring.some((kind) => kind !== "eave"));
  const down = options.down ?? "BOTTOM";
  const want = down === "BOTTOM" ? { x: 0, y: -1 } : down === "TOP" ? { x: 0, y: 1 } : down === "LEFT" ? { x: -1, y: 0 } : { x: 1, y: 0 };
  /** Whether an edge of an offset ring slopes: an eave, not a gable, and for a shed only on the side it falls to. */
  const slopes = (ring: OffsetRing, i: number, gables: ReadonlySet<string>): boolean => {
    const source = ring.sources[i]!;
    if (kindOf(source) !== "eave" || gables.has(source.join(":"))) return false;
    if (type !== "SHED") return true;
    const a = ring.points[i]!;
    const b = ring.points[(i + 1) % ring.points.length]!;
    const outward = { x: b.y - a.y, y: -(b.x - a.x) };
    return outward.x * want.x + outward.y * want.y > 1e-6 * Math.hypot(outward.x, outward.y);
  };
  const weightsFor = (rings: OffsetRing[], gables: ReadonlySet<string>, cot: number): number[][] =>
    rings.map((ring) => ring.points.map((_, i) => (slopes(ring, i, gables) ? cot : 0)));
  const none = new Set<string>();
  // First with a 45° slope (rise = run), to see the shape: its height is the deepest run from any eave.
  const probe = straightSkeleton(eaves, { weights: weightsFor(eaveRings, none, 1) });
  let gables = none;
  if (type === "GABLE") {
    gables = chooseGables(eaveRings, eaveKinds, probe.ends);
    region.gables = [...gables].map((key) => key.split(":").map(Number) as [number, number]);
  }
  const run = (type === "GABLE" ? straightSkeleton(eaves, { weights: weightsFor(eaveRings, gables, 1) }) : probe).height;
  if (leans) {
    // Leaning on a wall: no higher than the sills above it. The rise above the storey top is (run - overhang) * tan.
    const cap = options.leanToRise ?? WINDOW_SILL - 150;
    const rise = Math.max(run - overhang, 1);
    pitch = Math.min(pitch, (Math.atan(cap / rise) * 180) / Math.PI);
  }
  region.pitch = Math.round(pitch * 10) / 10;
  const tan = Math.tan((pitch * Math.PI) / 180);
  const cot = 1 / tan;
  const eaveHeight = base - overhang * tan;
  const weights = weightsFor(eaveRings, gables, cot);
  const roof = straightSkeleton(eaves, { weights });
  region.ridge = eaveHeight + roof.height;
  const slope = Math.sqrt(1 + tan * tan);
  const lift = thickness * slope;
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
  for (const group of groups(roof.tops)) flatPolygon(sink.get("flat"), group, eaveHeight + roof.height + lift);
  // Gable walls: the same roof over the walls' outer faces, whose vertical faces over an eave are the gables.
  if (gables.size > 0 || type === "SHED") {
    const wallWeights = weightsFor(wallRings, gables, cot);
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

/**
 * Gable ends: an eave whose hip face would be a triangle (it closes at a point, as a rectangle's short ends do) between
 * two other eaves. Shortest first, upright (LEFT, RIGHT) before level on a tie, and never two side by side.
 */
function chooseGables(eaves: OffsetRing[], kinds: EdgeKind[][], ends: Array<Array<"point" | "ridge" | "split" | "open">>): Set<string> {
  const candidates: Array<{ key: string; neighbours: [string, string]; length: number; upright: boolean; order: number }> = [];
  eaves.forEach((ring, r) => ring.points.forEach((a, i) => {
    const n = ring.points.length;
    if (kinds[r]![i] !== "eave" || ends[r]![i] !== "point") return;
    if (kinds[r]![(i + n - 1) % n] !== "eave" || kinds[r]![(i + 1) % n] !== "eave") return;
    const b = ring.points[(i + 1) % n]!;
    const key = (k: number): string => ring.sources[k]!.join(":");
    candidates.push({
      key: key(i),
      neighbours: [key((i + n - 1) % n), key((i + 1) % n)],
      length: Math.round(Math.hypot(b.x - a.x, b.y - a.y)),
      upright: Math.abs(b.y - a.y) > Math.abs(b.x - a.x) + 1e-6,
      order: candidates.length
    });
  }));
  candidates.sort((p, q) => p.length - q.length || Number(q.upright) - Number(p.upright) || p.order - q.order);
  const chosen = new Set<string>();
  for (const { key, neighbours } of candidates) {
    if (neighbours.some((neighbour) => chosen.has(neighbour))) continue;
    chosen.add(key);
  }
  return chosen;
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
  const triangles = ShapeUtils.triangulateShape(contour.map((p) => new Vector2(p.x, p.y)), holeRings.map((hole) => hole.map((p) => new Vector2(p.x, p.y))));
  const all = [...contour, ...holeRings.flat()];
  for (const triangle of triangles) {
    for (const index of triangle) {
      const p = all[index]!;
      surface.positions.push(p.x, p.y, z);
      surface.uvs.push(p.x / 1000, p.y / 1000);
    }
  }
}

/** A flat roof: a membrane a little above the storey top, inside a parapet round the walls' outer faces. */
function flatRoof(wallFaces: Point[][], base: number, sink: Sink): void {
  const width = ROOF_DEFAULTS.parapetWidth;
  const inner = offsetRings(wallFaces, wallFaces.map((ring) => ring.map(() => -width)));
  const top = base + ROOF_DEFAULTS.parapet;
  flatPolygon(sink.get("flat"), [wallFaces[0]!, ...inner.filter((ring) => ring.length > 0)], top);
  for (const ring of inner) flatPolygon(sink.get("flat"), [ring], base + 60);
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
