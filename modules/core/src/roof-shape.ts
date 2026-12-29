import { DEFAULT_STOREY_HEIGHT, ROOF_OVERHANG } from "./defaults.js";
import { WINDOW_SILL } from "./heights.js";
import { defaultPitch, gableEdges, joinedGroundEdges, roofOf, roofOutlines, shedEaves, terraceGables } from "./roofs.js";
import type { RoofEdgeKind } from "./roofs.js";
import { offsetRingsWithSources, straightSkeleton } from "./skeleton.js";
import type { OffsetRing, SkeletonResult } from "./skeleton.js";
import { storeyPlan } from "./storeys.js";
import type { GableWall, Point, ResolvedPlan, ResolvedWall, RoofType, WallSide } from "./types.js";

// The shape of a pitched roof, for any footprint, from the straight skeleton (skeleton.ts), on the outlines roofs.ts
// works out for each storey: its eaves, gables and slopes, and how high each part of it stands. The 3D view draws
// it (renderer-3d roof.ts), and the chimney check reads the heights of the roof round a chimney (shafts.ts).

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

/** The roof's build-up, a flat roof's parapet above the storey top and how thick it is, mm. */
export const ROOF_BUILD = { thickness: 250, parapet: 300, parapetWidth: 200 };

/** One storey's roof, every value settled: the plan's ROOF line or the defaults, less what the options override. */
export interface RoofSettings {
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

export function roofSettings(plan: ResolvedPlan, storey: string | undefined, options: RoofOptions): RoofSettings {
  const written = roofOf(plan, storey);
  const override = options.type !== undefined;
  const type = options.type ?? written.type;
  return {
    type,
    pitch: options.pitch ?? (override ? defaultPitch(type) : written.pitch),
    overhang: options.overhang ?? (override ? (type === "FLAT" ? 0 : ROOF_OVERHANG) : written.overhang),
    thickness: options.thickness ?? ROOF_BUILD.thickness,
    down: options.down ?? written.down ?? "BOTTOM",
    gables: options.gables ?? (override ? [] : written.gables),
    leanToRise: options.leanToRise ?? WINDOW_SILL - 150
  };
}

export function roofStoreys(plan: ResolvedPlan): Array<{ name?: string; part: ResolvedPlan; top: number }> {
  if (!plan.storeys) return [{ part: plan, top: DEFAULT_STOREY_HEIGHT }];
  return plan.storeys.map((storey) => ({ name: storey.name, part: storeyPlan(plan, storey.name), top: storey.elevation + (roofOf(plan, storey.name).kneeWall ?? storey.height) }));
}

/** An outer wall, or the edge of a covered terrace's ground, on the grid, and how far it stands out past its line. */
export type OuterEdge = Pick<ResolvedWall, "start" | "end" | "outside">;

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

/** The shape of one roof: its outline moved out to the walls and the eaves, its gables, and its slopes' skeleton. */
export interface RoofShape {
  settings: RoofSettings;
  /** The height of the storey top it stands on, mm. */
  base: number;
  outline: Point[][];
  kinds: RoofEdgeKind[][];
  /** The eaves' outline, and the walls' outer faces, each edge knowing the outline edge it came from. */
  eaveRings: OffsetRing[];
  wallRings: OffsetRing[];
  eaveKinds: RoofEdgeKind[][];
  /** The pitch it is built at: flatter than written where it leans on a wall. */
  pitch: number;
  /** The gable edges of the eaves' outline, as "ring:edge" of the outline edge each comes from. */
  gables: ReadonlySet<string>;
  /** For a pitched roof: each eave edge's weight in the skeleton (cot of the pitch, 0 for a gable), the skeleton, and the eaves' height. */
  weights?: number[][];
  /** The same weights for other rings offset from the outline, such as the walls' outer faces (wallRings). */
  weightsOf?: (rings: OffsetRing[]) => number[][];
  skeleton?: SkeletonResult;
  eaveHeight: number;
  /** The top of its rafters at the ridge, or a flat roof's parapet, mm. */
  ridge: number;
  /** How much higher the tiles' top is than the rafters' along a plumb line: thickness x sqrt(1 + tan²). */
  lift: number;
}

/** The kind of the outline edge an edge of an offset ring comes from. */
function kindOfRing(kinds: RoofEdgeKind[][]): (source: [number, number]) => RoofEdgeKind {
  return (source) => kinds[source[0]]![source[1]]!;
}

/**
 * The shape of a roof over an outline: each edge an eave, or where it leans on the storey above (abut) or on a covered
 * terrace (terrace). `walls` are the storey's outer walls, `upperWalls` the next storey's.
 */
export function roofShape(
  outline: Point[][],
  kinds: RoofEdgeKind[][],
  walls: readonly OuterEdge[],
  upperWalls: readonly OuterEdge[],
  fallback: number,
  base: number,
  options: RoofSettings,
  named: ReadonlySet<string>
): RoofShape {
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
  const kindOf = kindOfRing(kinds);
  const eaveKinds = eaveRings.map((ring) => ring.sources.map(kindOf));
  const shape: RoofShape = { settings: options, base, outline, kinds, eaveRings, wallRings, eaveKinds, pitch: options.pitch, gables: new Set(), eaveHeight: base, ridge: base, lift: thickness };
  if (flat) {
    shape.ridge = base + ROOF_BUILD.parapet;
    return shape;
  }
  const eaves = eaveRings.map((ring) => ring.points);
  let pitch = options.pitch;
  const leans = kinds.some((ring) => ring.some((kind) => kind !== "eave"));
  // For a shed, the outline's edges its slope rises from, as "ring:edge".
  const low = new Set<string>();
  if (type === "SHED") shedEaves(outline, kinds, options.down).forEach((ring, r) => ring.forEach((slope, i) => slope && low.add(`${r}:${i}`)));
  /** Whether an edge of an offset ring slopes: an eave, not a gable, and for a shed only where its slope begins. */
  const slopes = (ring: OffsetRing, i: number, gables: ReadonlySet<string>): boolean => {
    const source = ring.sources[i]!;
    const key = source.join(":");
    return kindOf(source) === "eave" && !gables.has(key) && (type !== "SHED" || low.has(key));
  };
  const weightsFor = (rings: OffsetRing[], gables: ReadonlySet<string>, cot: number): number[][] =>
    rings.map((ring) => ring.points.map((_, i) => (slopes(ring, i, gables) ? cot : 0)));
  const none = new Set<string>();
  // First with a 45° slope (rise = run), to see the shape: its height is the deepest run from any eave.
  const probe = straightSkeleton(eaves, { weights: weightsFor(eaveRings, none, 1) });
  // The gables: those the ROOF line names, or for a GABLE roof without them, the ends chosen here, and over a terrace
  // against the house its front. A shed roof's sides are gables already.
  let gables: ReadonlySet<string> = none;
  if (type !== "SHED" && named.size > 0) gables = named;
  else if (type === "GABLE") {
    const front = options.open ? terraceGables(outline, kinds) : none;
    gables = front.size > 0 ? front : chooseGables(eaveRings, eaveKinds, probe.ends);
  }
  shape.gables = gables;
  const run = (gables.size > 0 ? straightSkeleton(eaves, { weights: weightsFor(eaveRings, gables, 1) }) : probe).height;
  if (leans) {
    // Leaning on a wall: no higher than the sills above it. The rise above the storey top is (run - overhang) * tan.
    const cap = options.leanToRise;
    const rise = Math.max(run - overhang, 1);
    pitch = Math.min(pitch, (Math.atan(cap / rise) * 180) / Math.PI);
  }
  shape.pitch = Math.round(pitch * 10) / 10;
  const tan = Math.tan((pitch * Math.PI) / 180);
  const cot = 1 / tan;
  shape.eaveHeight = base - overhang * tan;
  shape.weights = weightsFor(eaveRings, gables, cot);
  shape.weightsOf = (rings) => weightsFor(rings, gables, cot);
  shape.skeleton = straightSkeleton(eaves, { weights: shape.weights });
  shape.ridge = shape.eaveHeight + shape.skeleton.height;
  shape.lift = thickness * Math.sqrt(1 + tan * tan);
  return shape;
}

/**
 * Gable ends: an eave whose hip face would be a triangle (it closes at a point, as a rectangle's short ends do) between
 * two other eaves. Shortest first, upright (LEFT, RIGHT) before level on a tie, and never two side by side.
 */
function chooseGables(eaves: OffsetRing[], kinds: RoofEdgeKind[][], ends: Array<Array<"point" | "ridge" | "split" | "open">>): Set<string> {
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

/** A roof of a plan, on the storey it stands on, or why it could not be built. */
export type PlanRoof = { storey: number; shape: RoofShape } | { storey: number; failure: string };

/** The roofs of a resolved plan without errors, moved by `offset` (a placed plan's place on its site). */
export function roofShapes(plan: ResolvedPlan, options: RoofOptions = {}, offset: Point = { x: 0, y: 0 }): PlanRoof[] {
  const storeys = roofStoreys(plan);
  const fallback = plan.defaults.outerThickness - plan.defaults.innerThickness / 2;
  const shift = (p: Point): Point => ({ x: p.x + offset.x, y: p.y + offset.y });
  const movedWalls = (walls: readonly ResolvedWall[]): ResolvedWall[] => walls.map((wall) => ({ ...wall, start: shift(wall.start), end: shift(wall.end) }));
  const roofs: PlanRoof[] = [];
  for (const outline of roofOutlines(plan)) {
    const index = outline.storey;
    const storey = storeys[index]!;
    const settings = roofSettings(plan, storey.name, options);
    // The outline edges the named gables lie along, matched before the outline moves onto a site.
    const named = new Set(settings.gables.flatMap((gable) => gableEdges(outline, gable, storey.part).eaves));
    // A terrace under this roof has no walls: its eaves stand out from the edge of its ground instead.
    const ground = joinedGroundEdges(storey.part).map((edge) => ({ ...edge, start: shift(edge.start), end: shift(edge.end) }));
    const walls = [...movedWalls(storey.part.walls).filter((wall) => wall.type === "OUTER" && wall.thickness > 0), ...ground];
    const upperWalls = index + 1 < storeys.length ? movedWalls(storeys[index + 1]!.part.walls).filter((wall) => wall.type === "OUTER" && wall.thickness > 0) : [];
    try {
      const rings = outline.rings.map((ring) => ring.map(shift));
      roofs.push({ storey: index, shape: roofShape(rings, outline.kinds, walls, upperWalls, fallback, storey.top, settings, named) });
    } catch (error) {
      roofs.push({ storey: index, failure: error instanceof Error ? error.message : String(error) });
    }
  }
  return roofs;
}
