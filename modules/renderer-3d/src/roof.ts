import { anticlockwise, defaultPitch, gableEdges, joinedGroundEdges, ringGroups, offsetRings, offsetRingsWithSources, ROOF_OVERHANG, roofOf, roofOutlines, storeyPlan, straightSkeleton, DEFAULT_STOREY_HEIGHT, WINDOW_SILL } from "@plandl/core/internal";
import type { GableWall, OffsetRing, Point, Point3, ResolvedPlan, ResolvedWall, RoofEdgeKind, RoofType, TerraceRoofShape, WallSide } from "@plandl/core/internal";
import { triangulate } from "./triangulate.js";

// Pitched roofs for any footprint, from the straight skeleton (core skeleton.ts), on the outlines core works out for
// each storey (core roofs.ts): the part of a storey with nothing above it, each edge an eave, or where the roof abuts
// the storey above or one of its terraces. Each storey's roof is as its ROOF line says, or a hip roof with the
// defaults. A roof that leans against a wall is made flatter if it would rise past the sills of the windows above.
// See docs/notes/roofs.md.

export type { RoofType };

/**
 * What to build. Each field given overrides the plan's ROOF lines for every storey (the dev page tries types this
 * way); a TYPE given drops the plan's GABLES too, and its pitch and overhang default for that type.
 */
export interface RoofOptions {
  type?: RoofType;
  /** Degrees from horizontal. */
  pitch?: number;
  /** How far the eaves stand out past the walls' outer faces, mm. */
  overhang?: number;
  /** The roof's build-up, rafters to tiles, measured square to its slope, mm. */
  thickness?: number;
  /** For SHED: the side the single slope falls towards. */
  down?: WallSide;
  /** Walls that end in a gable, as ROOF GABLES names them. */
  gables?: GableWall[];
  /** How high a roof leaning on a wall may rise above its eaves' storey top, mm. */
  leanToRise?: number;
  /** Whether to roof the plans a site places too (default true). The scene builds each placed plan's own. */
  placed?: boolean;
}

export const ROOF_DEFAULTS = { thickness: 250, parapet: 300, parapetWidth: 200 };

/** One storey's roof, every value settled: the plan's ROOF line or the defaults, less what the options override. */
interface RoofSettings {
  type: RoofType;
  pitch: number;
  overhang: number;
  thickness: number;
  down: WallSide;
  gables: GableWall[];
  leanToRise: number;
  /** A roof on posts over a terrace: no gable walls under its gables and the sides of a lean-to, which are open. */
  open?: boolean;
}

function settings(plan: ResolvedPlan, storey: string | undefined, options: RoofOptions): RoofSettings {
  const written = roofOf(plan, storey);
  const override = options.type !== undefined;
  const type = options.type ?? written.type;
  return {
    type,
    pitch: options.pitch ?? (override ? defaultPitch(type) : written.pitch),
    overhang: options.overhang ?? (override ? (type === "FLAT" ? 0 : ROOF_OVERHANG) : written.overhang),
    thickness: options.thickness ?? ROOF_DEFAULTS.thickness,
    down: options.down ?? written.down ?? "BOTTOM",
    gables: options.gables ?? (override ? [] : written.gables),
    leanToRise: options.leanToRise ?? WINDOW_SILL - 150
  };
}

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

function storeysOf(plan: ResolvedPlan): Array<{ name?: string; part: ResolvedPlan; top: number }> {
  if (!plan.storeys) return [{ part: plan, top: DEFAULT_STOREY_HEIGHT }];
  return plan.storeys.map((storey) => ({ name: storey.name, part: storeyPlan(plan, storey.name), top: storey.elevation + storey.height }));
}

/** An outer wall, or the edge of a covered terrace's ground, on the grid, and how far it stands out past its line. */
type OuterEdge = Pick<ResolvedWall, "start" | "end" | "outside">;

/** How far the outer wall on a stretch of the outline stands out past it: the wall overlapping it most, or the default. */
function wallOutside(walls: readonly OuterEdge[], a: Point, b: Point, fallback: number): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  let best = 0;
  let outside = fallback;
  for (const wall of walls) {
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
  const region = roofRegion(shape.rings, shape.kinds, [], [], 0, shape.storey, shape.eaves, roof, new Set(), own.sink);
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
  const storeys = storeysOf(plan);
  const fallback = plan.defaults.outerThickness - plan.defaults.innerThickness / 2;
  const shift = (p: Point): Point => ({ x: p.x + offset.x, y: p.y + offset.y });
  const movedWalls = (walls: readonly ResolvedWall[]): ResolvedWall[] => walls.map((wall) => ({ ...wall, start: shift(wall.start), end: shift(wall.end) }));
  for (const outline of roofOutlines(plan)) {
    const index = outline.storey;
    const storey = storeys[index]!;
    const roof = settings(plan, storey.name, options);
    // The outline edges the named gables lie along, matched before the outline moves onto a site.
    const named = new Set(roof.gables.flatMap((gable) => gableEdges(outline, gable, storey.part).eaves));
    // A terrace under this roof has no walls: its eaves stand out from the edge of its ground instead.
    const ground = joinedGroundEdges(storey.part).map((edge) => ({ ...edge, start: shift(edge.start), end: shift(edge.end) }));
    const walls = [...movedWalls(storey.part.walls).filter((wall) => wall.type === "OUTER" && wall.thickness > 0), ...ground];
    const upperWalls = index + 1 < storeys.length ? movedWalls(storeys[index + 1]!.part.walls).filter((wall) => wall.type === "OUTER" && wall.thickness > 0) : [];
    try {
      // A region's triangles are kept apart until it is done, so a failed region adds none.
      const own = sinkOf();
      const rings = outline.rings.map((ring) => ring.map(shift));
      const region = roofRegion(rings, outline.kinds, walls, upperWalls, fallback, index, storey.top, roof, named, own.sink);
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
  if (options.placed === false) return;
  for (const placement of plan.plans ?? []) roofsOf(placement.plan, options, { x: offset.x + placement.offset.x, y: offset.y + placement.offset.y }, model, all);
}

function roofRegion(
  outline: Point[][],
  kinds: EdgeKind[][],
  walls: readonly OuterEdge[],
  upperWalls: readonly OuterEdge[],
  fallback: number,
  storey: number,
  base: number,
  options: RoofSettings,
  named: ReadonlySet<string>,
  sink: Sink
): RoofRegion {
  const { type, overhang, thickness } = options;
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
  const region: RoofRegion = { storey, base, outline, kinds, eaves, walls: wallFaces, pitch: options.pitch, ridge: base, gables: [], surfaces: [] };

  if (flat) {
    flatRoof(wallFaces, base, sink);
    region.ridge = base + ROOF_DEFAULTS.parapet;
    return region;
  }

  let pitch = options.pitch;
  const leans = kinds.some((ring) => ring.some((kind) => kind !== "eave"));
  const down = options.down;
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
  // The gables: those the ROOF line names, or for a GABLE roof without them, the ends chosen here. A shed roof's
  // sides are gables already.
  let gables: ReadonlySet<string> = none;
  if (type !== "SHED" && named.size > 0) gables = named;
  else if (type === "GABLE") gables = chooseGables(eaveRings, eaveKinds, probe.ends);
  region.gables = [...gables].sort().map((key) => key.split(":").map(Number) as [number, number]);
  const run = (gables.size > 0 ? straightSkeleton(eaves, { weights: weightsFor(eaveRings, gables, 1) }) : probe).height;
  if (leans) {
    // Leaning on a wall: no higher than the sills above it. The rise above the storey top is (run - overhang) * tan.
    const cap = options.leanToRise;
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
  for (const group of ringGroups(roof.tops)) flatPolygon(sink.get("flat"), group, eaveHeight + roof.height + lift);
  // Gable walls: the same roof over the walls' outer faces, whose vertical faces over an eave are the gables.
  if ((gables.size > 0 || type === "SHED") && !options.open) {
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
