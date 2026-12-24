import {
  partitionBox,
  partitionSlats,
  OUTSIDE_WALL_HEIGHT,
  givenUp,
  lowCeilings,
  lowestOver,
  openingOutline,
  wallInStair,
  flightsAcross,
  wallUnderFlight,
  takenCells,
  allSpaces,
  band,
  convexPieces,
  attachedParts,
  CURTAIN_DEPTH,
  DEFAULT_STOREY_HEIGHT,
  DOOR_LEAF_THICKNESS,
  doorFrame,
  openingLeaves,
  glassSpans,
  MIN_FANLIGHT,
  spanAlong,
  SLIDING_DOOR_REACH,
  slidingLeaves,
  FENCE_POST_SPACING,
  FURNITURE_HEIGHTS,
  HOOD_BOTTOM,
  BIDET,
  BIDET_BOTTOM,
  bidetFrame,
  HOOKS_HEM,
  HEIGHT_DEFINITIONS,
  isDiagonal,
  FOOT_BENCH_HEIGHT,
  NIGHTSTAND_HEIGHT,
  openingHeights,
  opensToCeiling,
  openingInward,
  POOL_WATER_DROP,
  spaceContains,
  furnitureHeight,
  GROUND_LEVEL,
  groundBank,
  groundCuts,
  groundHoles,
  groundOver,
  groundPits,
  RAMP_WALL,
  wellWalls,
  TREE_FORMS,
  TREE_TRUNK,
  treeType,
  enclosedCourtyards,
  WALL_CABINET_BOTTOM,
  RAILING_HEIGHT,
  railingOutlines,
  openCorners,
  voidRailings,
  stepRailings,
  flightRailings,
  undersideAt as stairUndersideAt,
  railingSlats,
  SLAB_THICKNESS,
  STAIR_DEPTH,
  freeDepth,
  stairFrame,
  spaceOutline,
  shaftStacks,
  storeyPlan,
  treadsPerFlight,
  wallPoints,
  windowGlass,
  defaultPitch,
  ROOF_OVERHANG,
  joinedTerraces,
  roofOutlines,
  terraceRoofs,
  VANITY_DESK,
  vanityMirror
} from "@plandl/core/internal";
import type { FurnitureType, LowCeiling, Point, ResolvedColumn, ResolvedFurniture, ResolvedOpening, ResolvedPartition, ResolvedPlan, ResolvedRailing, ResolvedRoom, ResolvedShaft, ResolvedWall, RoomType, TerraceRoofShape } from "@plandl/core/internal";
import { headlightPools } from "./car.js";
import { chairsOf, furnitureParts, LocalFrame, mirrorGlass, PLANT_HEADROOM, vanityGlass, vanityMirrorParts } from "./furniture.js";
import { anticlockwise, area, clipConvex, EPSILON, rectangle, subtractConvex, tidy } from "./geometry.js";
import { buildRoofs, buildTerraceRoof } from "./roof.js";
import type { RoofMaterial, RoofOptions, RoofRegion, RoofSurface } from "./roof.js";
import type { PlantTag } from "./season.js";
import { fitUnder, stepPieces, stepRailingPieces, wallOver, wallUnder } from "./under-stair.js";
import type { StairStep } from "./under-stair.js";

// The 3D model of a plan, as plain data: every solid is a floor polygon (plan millimetres, X right, Y up) raised
// between two heights (Z up, 0 at the first storey's floor). It is built from the resolved plan, never from the SVG,
// and every solid names the plan element it comes from. The three.js viewer turns it into meshes; tests read it as it is.
//
// Idea from @chanmeng666/archlang-3d (MIT): keep a plain scene description between the plan and the meshes, name each
// solid for its plan element, and list every height the plan does not state as an assumption.

/** What a solid's surfaces are made of; the viewer picks a colour, and for some a texture, for each. */
export type Material =
  | "wall-top"
  | "outer-wall"
  | "inner-wall"
  | "floor"
  | "tile"
  | "concrete"
  | "roof"
  | "roof-tile"
  | "fascia"
  | "soffit"
  | "terrace"
  | "carport"
  | "glass"
  | "door"
  | "frame"
  | "stair"
  | "railing"
  | "post"
  | "wood"
  | "soft"
  | "sanitary"
  | "appliance"
  | "car"
  | "water"
  | "foliage"
  | "leaf"
  | "bark"
  | "linen"
  | "lacquer"
  | "stone"
  | "metal"
  | "dark"
  | "brake"
  | "tint"
  | "trim"
  | "lens"
  | "lawn"
  | "ceiling"
  | "soil"
  | "pane"
  | "bloom"
  | "petal"
  | "evergreen"
  | "blossom"
  | "litter"
  | "birch"
  | "mirror"
  | "panel"
  | "duckboard"
  | "brick"
  | "flame"
  // The bristles of a doormat, coconut fibre.
  | "coir"
  // Plants in pots, and flowers in a vase: they keep their leaves and flowers all year, and no snow lies on them.
  | "potted"
  | "potted-light"
  | "pot"
  | "compost"
  | "flower"
  | "flower-eye"
  | "flower-light";

/**
 * How the viewer draws a part inside the box of its footprint and heights. Without one it is a plain prism. `rounded`:
 * a convex footprint with its edges rounded off by `radius`; `round`: a curved side, for a footprint that is a circle
 * or an oval in short pieces; `ellipsoid`: an ellipsoid filling the box, bumped in by up to `rough` of its radius;
 * `roller`: a cylinder lying along the footprint's first edge; `loft`: a skin through the cross-sections `sections`
 * (a car's body). `taper` scales a prism's top face about its middle.
 */
export interface Form {
  shape?: "rounded" | "round" | "ellipsoid" | "roller" | "loft";
  radius?: number;
  taper?: number;
  rough?: number;
  /** For `roller`: how many flat sides its curve is drawn with, 20 without it. */
  segments?: number;
  /** For `loft`: its cross-sections, along the footprint's second edge. */
  sections?: LoftSection[];
}

/**
 * One cross-section of a `loft`: at `v` along the footprint's second edge (0 at its first corner, 1 at its far end), a
 * closed ring of points `[u, w]`, u along the first edge and w up from bottom to top, each 0 to 1 of the box. Every
 * section of a loft has as many points, and the loft joins point k of each to point k of the next.
 */
export interface LoftSection {
  v: number;
  ring: Array<[number, number]>;
}

/** One piece of what a solid looks like: a footprint raised between two heights, of one material, in some form. */
export interface Part {
  material: Material;
  footprint: Point[];
  bottom: number;
  top: number;
  form?: Form;
  /**
   * A part of a plant that changes through the year (season.ts): leaves, blossom, flowers, fallen leaves. The viewer
   * grows it from and shrinks it back to the tag's point, and colours it, by the season.
   */
  plant?: PlantTag;
}

/**
 * Triangles drawn as they are, for a shape no footprint raised between two heights can give: a pitched roof. Three
 * values a corner, plan millimetres with Z up, each triangle anticlockwise seen from outside; `uvs`, two a corner in
 * metres, lay a texture along the faces (the rows of roof tiles along the eaves), or the viewer lays it flat.
 */
export interface Surface {
  material: Material;
  positions: number[];
  uvs?: number[];
}

export type SolidKind =
  | "wall"
  | "slab"
  | "roof"
  | "window"
  | "door"
  | "stair"
  | "furniture"
  | "railing"
  | "post"
  | "carport-roof"
  | "curtain"
  | "mat";

export interface Solid {
  /**
   * Names the plan element: wall:<storey>:<n>, window@<line>, curtains@<line>:<part>, furniture@<line>,
   * stair:<name>:<step>, steps@<line>:<n>:<tread>, slab:<level>:<n>, mat@<line of its door>.
   */
  id: string;
  kind: SolidKind;
  /** Top and bottom faces; also the sides unless `sides` is set. */
  material: Material;
  sides?: Material;
  /**
   * The side faces that look indoors, where they are not `sides`: the white plaster inside an outer wall. With it, only
   * the side faces whose middle is one of `outdoors` take `sides`.
   */
  inside?: Material;
  outdoors?: Point[];
  /**
   * The side faces lined with something other than paint, for the room they look into: the softwood boards of a
   * sauna. The side faces whose middle is one of `lined` take `lining`, before `sides` and `inside`.
   */
  lining?: Material;
  lined?: Point[];
  /** The bottom face, where it is not `material`: the ceiling under a floor slab. */
  under?: Material;
  /** Index of the storey it belongs to, lowest first (0 for a plan without STOREY). */
  storey: number;
  /** A roof or ceiling over its storey, with nothing above it: hidden unless the roof is shown (cut.ts). */
  ceiling?: boolean;
  /** Floor polygon, plan millimetres. */
  footprint: Point[];
  /** A roof's holes, open to the sky: the courtyards inside its outline, plan millimetres. */
  holes?: Point[][];
  /** Bottom and top, millimetres above the first storey's floor. */
  bottom: number;
  top: number;
  /** A floor's surface, where it is not `material`: tiles in a bathroom, concrete in a garage. */
  finish?: Material;
  /**
   * What the viewer draws in place of the plain block: a bed's frame, mattress and pillows, a window's frame and glass.
   * The block (footprint, bottom, top) stays the solid's extent; parts keep to it, except small fittings and the few
   * parts the furniture module names.
   */
  parts?: Part[];
  /**
   * A door's parts as they stand while someone walks through the model: a leaf swung open a quarter turn on its hinges,
   * with its handles, or a garage door rolled or tilted up under its head. A car's door, swung open on its front hinge.
   */
  open?: Part[];
  /**
   * A hinged door's swing: its parts, shut, turn `angle` radians anticlockwise about the upright through `pivot` to
   * stand as `open` has them. The viewer turns the leaf through it when a reader clicks the leaf or a handle.
   */
  hinge?: { pivot: Point; angle: number };
  /** A sliding or pocket door's way: its parts, shut, move by this along the wall, mm, to stand as `open` has them. */
  slide?: Point;
  /**
   * Where a click takes hold of a door that opens and shuts, as it stands shut, besides anywhere on its leaf: a box
   * round a hinged door's lever handles or a car door's handle, larger than they are so they are easy to hit, or a
   * garage door's panel.
   */
  grip?: { footprint: Point[]; bottom: number; top: number };
  /**
   * A ramp's surface, which is walked on in place of the block's flat top: from its foot at `from`, out along the unit
   * vector `out`, the height at each distance, mm, straight from each to the next.
   */
  slope?: { from: Point; out: Point; heights: Array<[number, number]> };
  /** What the viewer draws in place of the block, as triangles: a pitched roof, or a column's head cut to one. The block stays its extent. */
  surfaces?: Surface[];
  /**
   * A fireplace's fire: its flames, which the viewer shows only while it is lit, and where its light comes from, mm.
   * A click on the fireplace lights it or puts it out.
   */
  fire?: { flames: Part[]; light: { x: number; y: number; z: number } };
}

export interface SceneStorey {
  /** The STOREY name, or undefined for a plan without STOREY. */
  name?: string;
  label?: string;
  elevation: number;
  height: number;
  /** True for a basement, below the ground (STOREY BASEMENT=TRUE). */
  basement?: true;
}

/** A value the plan does not state, which the model assumes. */
export interface Assumption {
  name: string;
  value: string;
  description: string;
}

/** A lamp in a room, at night: a point of light below the middle of its ceiling, reaching about `reach` mm. */
export interface Lamp {
  x: number;
  y: number;
  z: number;
  reach: number;
  storey: number;
  /** The room it lights, for naming: the room's name. */
  room: string;
}

/**
 * Light from a window falling on the ground or terrace outside it, at night: a patch on the ground at height `z`,
 * its first edge along the wall under the window and the rest going out from it.
 */
export interface Glow {
  footprint: Point[];
  z: number;
  storey: number;
  /** The window it comes from, as its solid is named. */
  window: string;
}

/**
 * A car's headlight on the floor ahead of it, at night: a patch at height `z`, its first edge across the nose where the
 * light is brightest, the rest reaching towards the wall the car faces.
 */
export interface Beam {
  footprint: Point[];
  z: number;
  storey: number;
  /** The car it comes from, as its solid is named. */
  car: string;
}

/**
 * A way into a house from outside, on its first storey: a door or opening from a room to the outside or to a terrace
 * (a porch, a veranda), or on a site a gate in its own fence. Walking can start in front of it (WalkWorld.entrance).
 */
export interface Entrance {
  /** The door's solid as the scene names it (`door@12`; `gate@7` for a gate), with `NAME/` before it on a site. */
  id: string;
  /** The middle of the doorway, on its grid line, plan millimetres; and the height of its floor. */
  x: number;
  y: number;
  z: number;
  /** Which way is out of the house, through it: a unit vector. */
  out: Point;
  /** How wide it is, mm. */
  width: number;
  /**
   * How fitting it is as the way in, most first: a door a walkway or gate leads to before one nothing leads to, a door
   * from a hall before one from another room, a door before an opening, and a garage door or one onto a carport last.
   */
  rank: number;
}

/**
 * A mirror's glass: the face of the pane, from `start` to `end` along its wall at height `bottom` to `top`, facing
 * `normal` (a unit vector in plan, into the room), on a storey (index, lowest first).
 */
export interface MirrorGlass {
  start: Point;
  end: Point;
  normal: Point;
  bottom: number;
  top: number;
  storey: number;
  /** True for an oval pane, which fills the width and height above; omitted for a rectangular one. */
  oval?: true;
  /** The mirror it is the glass of, as its solid is named. */
  mirror: string;
}

/**
 * Christmas decorations, shown from 25 November to 25 January (season.ts festive): a string of lights under the eaves
 * of each roof, a garland with lights round the front door, lights spiralling up each conifer to a star, and on every
 * other tree, lights wound up its trunk and hung through its crown.
 */
export interface FestiveString {
  /** What it decorates: the eaves, the front door, a conifer (in many colours, with a star), another tree (warm white). */
  kind: "eaves" | "door" | "tree" | "garden";
  /** Where its bulbs are: three values a bulb, plan millimetres with Z up. */
  bulbs: number[];
  /** The door's garland, the bulbs on it: the line through its middle, three values a point; and how thick it is, mm. */
  garland?: { path: number[]; radius: number };
  /** A conifer's star, at its top. */
  star?: { x: number; y: number; z: number };
  storey: number;
  /** Under a roof's eaves: shown with the roof, as a roof is (cut.ts solidShown). */
  ceiling?: true;
}

export interface Scene3D {
  storeys: SceneStorey[];
  solids: Solid[];
  /** One lamp for each room, in its largest part, for the night. */
  lamps: Lamp[];
  /** Window light on the ground outside the first storey's windows, for the night. */
  glows: Glow[];
  /** The glass of every MIRROR and of every vanity desk's mirror, where the viewer shows its reflection. */
  mirrors: MirrorGlass[];
  /** The pools of light cars' headlights throw on the floor ahead of them, for the night. */
  beams: Beam[];
  /** The ground: a plane at this height, under the ground storey's floor slab. */
  ground: number;
  /**
   * The storey (index, lowest first) whose floor is at the ground, where the ground is walked on: the first storey
   * after the basements. Omitted when it is the first storey, as in a plan without basements.
   */
  groundStorey?: number;
  /** Where the ground is dug away, over the basement, its window wells and its ramps: rings, plan millimetres. Omitted when none. */
  groundHoles?: Point[][];
  /**
   * How far down the ground is taken away when the model is cut to a basement deeper than the one just below the ground
   * storey, and its hole there, for each of those from the first storey up: a height and rings, plan millimetres.
   */
  groundCuts?: Array<{ level: number; holes: Point[][] }>;
  /** The ways in from outside, the most fitting first (Entrance.rank), then in the order the plan writes them. */
  entrances: Entrance[];
  /** The Christmas lights and the front door's garland, which the viewer shows only in their season. */
  festive: FestiveString[];
  bounds: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
  assumptions: Assumption[];
}

const OUTSIDE_MATERIAL: Material = "outer-wall";

/** A gap between written railings, or past the end of one, that a balcony's guard leaves to the post standing in it, mm. */
const GUARD_GAP = 400;
/** The handrail along the top of a glass railing, and the rails that hold a screen's slats, how deep, mm. */
const HANDRAIL = 40;

/** A window well's concrete floor, how thick, and how far its walls stand up above the ground as a curb, mm. */
const WELL_FLOOR = 100;
const WELL_CURB = 100;
/**
 * The ground over a basement that reaches past the house: how far it goes past the walls' faces, so they never show
 * through its sides, how far under the ground storey's floor it lies, so a plot's lawn and paths lie over it, how far
 * under that floor the basement's walls end, deep enough in the ground not to flicker through it from afar, and how wide
 * the bank is that falls from its edge to the land round it, mm.
 */
const OVER_PAST = 20;
const OVER_DROP = 3;
const OVER_WALLS = 60;
const OVER_BANK = 1500;
/** The guard along a basement ramp's walls, where the ground is higher than this over the ramp, and how thick it is, mm. */
const RAMP_GUARD_FROM = 600;
const RAMP_GUARD = 40;

/**
 * A chimney's or vent channel's stack over the roof: its concrete cap, how far the cap stands out past the brick and
 * how thick it is; a vent's cap raised on corner posts so the air comes out under it; a chimney's clay pot, mm.
 */
const STACK_CAP = { over: 40, thickness: 70, raised: 150, pot: 240, potHeight: 400 };

/** A chimney's or vent channel's solids are named for its line: chimney@12, vent@14. */
function shaftId(shaft: ResolvedShaft): string {
  return `${shaft.type.toLowerCase()}@${shaft.location.line}`;
}

/** What each surface of a pitched roof is made of: tiles, a white fascia and soffit, gables and parapets rendered. */
const ROOF_MATERIALS: Readonly<Record<RoofMaterial, Material>> = {
  tiles: "roof-tile",
  soffit: "soffit",
  fascia: "fascia",
  gable: "outer-wall",
  flat: "roof",
  parapet: "outer-wall"
};
/** The surfaces whose texture runs along the eaves and up the slope; the rest are laid flat like the walls. */
const TEXTURED_ALONG: ReadonlySet<RoofMaterial> = new Set(["tiles", "soffit", "fascia"]);

/**
 * A roof over a terrace flatter than this is sheet (metal or polycarbonate), drawn as a flat roof is; steeper, it is
 * tiled like the house. Interlocking tiles ask at least 15° (BS 5534 and makers' minimums are 12.5-17.5°).
 */
const TILED_PITCH = 15;

/**
 * The carport's or covered terrace's roof over a column: the lowest point of its underside there, where the column's block
 * ends, and the pitched roofs whose slope its head is cut to above that. Undefined with none, or against a room.
 */
function roofOver(part: ResolvedPlan, shapes: readonly TerraceRoofShape[], storey: number, column: ResolvedColumn): { low: number; regions: RoofRegion[] } | undefined {
  const on = (space: ResolvedRoom): boolean => space.x[0] <= column.x && column.x <= space.x[1] && space.y[0] <= column.y && column.y <= space.y[1];
  if (part.rooms.some(on)) return undefined;
  const roots = new Set(part.terraces.filter(on).map((terrace) => terrace.compound));
  const over = shapes.filter((shape) => shape.storey === storey && roots.has(shape.terrace.name));
  if (over.length === 0) return undefined;
  const regions = over.map((shape) => shape.type === "FLAT" ? undefined : terraceRegion(shape)).filter((region) => region !== undefined);
  const heights = regions.flatMap((region) => [column.centre, ...column.outline].map((point) => undersideAt(region.surfaces, point)).filter((z) => z !== undefined));
  return { low: heights.length > 0 ? round(Math.min(...heights)) : Math.min(...over.map((shape) => shape.eaves)), regions };
}

/**
 * A partition on a terrace, in the parts that have different things over them: the storey above or the house's own roof
 * (`low` undefined: up to the ceiling), the terrace's roof (its lowest underside there, and its slopes), or the sky (no
 * `regions`).
 */
function overTerrace(partition: ResolvedPartition, part: ResolvedPlan, above: ResolvedPlan | undefined, shapes: readonly TerraceRoofShape[], reach: number): Array<{ footprint: Point[]; low?: number; regions?: RoofRegion[] }> {
  const root = part.terraces.find((terrace) => terrace.name === partition.room)?.compound;
  const upstairs = above ? allSpaces(above).filter((space) => space.type !== "VOID")
    .map(({ bounds }) => rectangle(bounds.minX - reach, bounds.minY - reach, bounds.maxX + reach, bounds.maxY + reach)) : [];
  const roof = part.terraces.find((terrace) => terrace.name === root)?.roof;
  // The posts and columns it stands between or runs into are drawn by themselves.
  let whole = [anticlockwise(partition.footprint)];
  for (const post of [...(roof?.posts ?? []), ...(part.columns ?? []).map((column) => column.outline)]) whole = whole.flatMap((piece) => subtractConvex(piece, anticlockwise(post))).filter((piece) => area(piece) > 100);
  let open = whole;
  const covered: Point[][] = [];
  for (const space of upstairs) {
    covered.push(...open.map((piece) => clipConvex(piece, space)).filter((piece) => area(piece) > 100));
    open = open.flatMap((piece) => subtractConvex(piece, space)).filter((piece) => area(piece) > 100);
  }
  const own = shapes.filter((shape) => shape.terrace.name === root);
  if (roof?.joined || (open.length === 0 && covered.length > 0)) return whole.map((footprint) => ({ footprint, regions: [] }));
  const under = own.map((shape) => shape.type === "FLAT" ? undefined : terraceRegion(shape)).filter((region) => region !== undefined);
  return [
    ...covered.map((footprint) => ({ footprint, regions: [] })),
    ...open.map((footprint) => {
      if (own.length === 0) return { footprint };
      const heights = under.flatMap((region) => footprint.map((point) => undersideAt(region.surfaces, point)).filter((z) => z !== undefined));
      return { footprint, low: heights.length > 0 ? round(Math.min(...heights)) : Math.min(...own.map((shape) => shape.eaves)), regions: under };
    })
  ];
}

/** The triangles of a roof's underside, each three points with their heights. */
function soffitTriangles(region: RoofRegion): Array<Array<Point & { z: number }>> {
  const p = region.surfaces.find((surface) => surface.material === "soffit")?.positions ?? [];
  return Array.from({ length: Math.floor(p.length / 9) }, (_, k) => [0, 3, 6].map((i) => ({ x: p[9 * k + i]!, y: p[9 * k + i + 1]!, z: p[9 * k + i + 2]! })))
    .filter((triangle) => area(triangle) > 1);
}

/** The height over any point of the plane through three points. */
function planeOver(triangle: ReadonlyArray<Point & { z: number }>): (at: Point) => number {
  const [a, b, c] = triangle as [Point & { z: number }, Point & { z: number }, Point & { z: number }];
  const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  return ({ x, y }) => {
    const u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / det;
    const v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / det;
    return a.z + u * (b.z - a.z) + v * (c.z - a.z);
  };
}

/** The part of a convex polygon where `value`, which changes evenly across it, is not negative. */
function keepWhere(polygon: readonly Point[], value: (at: Point) => number): Point[] {
  return polygon.flatMap((p, k) => {
    const q = polygon[(k + 1) % polygon.length]!;
    const [vp, vq] = [value(p), value(q)];
    const kept = vp >= 0 ? [p] : [];
    if ((vp >= 0) === (vq >= 0)) return kept;
    const t = vp / (vp - vq);
    return [...kept, { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }];
  });
}

/**
 * A column's head: what fills the wedge between its block, flat at `low`, and the sloping underside of the roof on it.
 * Where two roofs lie over it, it stops at the lower of them.
 */
function columnHead(footprint: Point[], low: number, regions: readonly RoofRegion[]): { sides: number[]; top: number[] } {
  const sides: number[] = [];
  const top: number[] = [];
  const soffits = regions.map((region) => soffitTriangles(region).map((triangle) => ({ triangle, heightAt: planeOver(triangle) })));
  soffits.forEach((own, index) => {
    for (const { triangle, heightAt } of own) {
      let pieces = [clipConvex(footprint, triangle)];
      soffits.forEach((others, other) => {
        if (other === index) return;
        for (const over of others) {
          pieces = pieces.flatMap((piece) => [
            ...subtractConvex(piece, over.triangle),
            // Where both roofs are over it, the part under this one; of two level roofs, the first.
            keepWhere(clipConvex(piece, over.triangle), (point) => over.heightAt(point) - heightAt(point) - (index < other ? 0 : 0.01))
          ]);
        }
      });
      for (const piece of pieces) {
        if (piece.length < 3 || area(piece) < 1) continue;
        const points = anticlockwise(piece).map((point) => ({ x: point.x, y: point.y, z: Math.max(low, heightAt(point)) }));
        points.forEach((p, k) => {
          const q = points[(k + 1) % points.length]!;
          sides.push(p.x, p.y, low, q.x, q.y, low, q.x, q.y, q.z, p.x, p.y, low, q.x, q.y, q.z, p.x, p.y, p.z);
          if (k > 0 && k < points.length - 1) top.push(points[0]!.x, points[0]!.y, points[0]!.z, p.x, p.y, p.z, q.x, q.y, q.z);
        });
      }
    }
  });
  return { sides: sides.map(round), top: top.map(round) };
}

/** A terrace's pitched roof, or none when the skeleton cannot roof its outline: it is then flat. */
function terraceRegion(shape: TerraceRoofShape): RoofRegion | undefined {
  try {
    const region = buildTerraceRoof(shape);
    return region.surfaces.length > 0 ? region : undefined;
  } catch {
    return undefined;
  }
}

/** The height of a roof's underside (its soffit) over a point, or undefined when the soffit is not over it. */
function undersideAt(surfaces: readonly RoofSurface[], at: Point): number | undefined {
  const soffit = surfaces.find((surface) => surface.material === "soffit");
  if (!soffit) return undefined;
  const p = soffit.positions;
  for (let k = 0; k + 8 < p.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(k, k + 9) as [number, number, number, number, number, number, number, number, number];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) continue;
    const u = ((by - cy) * (at.x - cx) + (cx - bx) * (at.y - cy)) / det;
    const v = ((cy - ay) * (at.x - cx) + (ax - cx) * (at.y - cy)) / det;
    const w = 1 - u - v;
    if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
    return u * az + v * bz + w * cz;
  }
  return undefined;
}

/** Rounds a height to a tenth of a millimetre, like tidy() does footprints. */
function round(value: number): number {
  return Math.round(value * 10) / 10 + 0;
}

function storeysOf(plan: ResolvedPlan): Array<SceneStorey & { part: ResolvedPlan }> {
  if (!plan.storeys) return [{ elevation: 0, height: DEFAULT_STOREY_HEIGHT, part: plan }];
  return plan.storeys.map((storey) => ({
    name: storey.name,
    ...(storey.label ? { label: storey.label } : {}),
    elevation: storey.elevation,
    height: storey.height,
    ...(storey.basement ? { basement: true as const } : {}),
    part: storeyPlan(plan, storey.name)
  }));
}

type CellKind = "room" | "stair-bottom" | "stair-top" | "void" | TerraceKind;
/** A terrace's ground, by its material: paving, a garden's grass or a carport's. */
type TerraceKind = "terrace" | "lawn" | "carport";

function lookup(values: readonly number[], value: number): number {
  return values.findIndex((candidate) => Math.abs(candidate - value) < 1e-6);
}

/**
 * What occupies one storey: each grid cell a whole space fills, and the triangles of the half rooms, which split the
 * cells of their rectangle along a diagonal (with another half room or with the outside).
 */
interface Occupancy {
  cells: Map<string, CellKind>;
  halves: Array<{ outline: Point[]; kind: CellKind; cells: string[]; lining?: Material }>;
  /** Cells whose floor is not boards: tiles in wet rooms, concrete in a garage. */
  finishes: Map<string, Material>;
  /** Cells whose walls and ceiling are lined, not painted: a sauna's boards. */
  linings: Map<string, Material>;
  /** Cells of terraces under the storey's own roof (ROOF COVERS): they have a ceiling as its rooms do. */
  covered: Set<string>;
}

/** The floor of a room of this type, where it is not boards: a sauna's is slatted duckboards over its tiles. */
function finishOf(type: RoomType | undefined): Material | undefined {
  if (type === "SAUNA") return "duckboard";
  if (type === "BATHROOM" || type === "WC" || type === "UTILITY") return "tile";
  if (type === "GARAGE") return "concrete";
  return undefined;
}

/** What lines the walls and ceiling of a room of this type, where they are not painted: a sauna's softwood boards. */
export function liningOf(type: RoomType | undefined): Material | undefined {
  return type === "SAUNA" ? "panel" : undefined;
}

function kindOf(space: ResolvedRoom): CellKind {
  return space.type === "ROOM" ? "room"
    : space.type === "VOID" ? "void"
    : space.type === "STAIR" ? (space.stair?.part === "TOP" ? "stair-top" : "stair-bottom")
    : terraceKind(space);
}

function terraceKind(terrace: ResolvedRoom): TerraceKind {
  return terrace.terraceType === "CARPORT" ? "carport" : terrace.terraceType === "GARDEN" ? "lawn" : "terrace";
}

function occupancyOf(plan: ResolvedPlan, part: ResolvedPlan): Occupancy {
  const grid = plan.grid!;
  const occupancy: Occupancy = { cells: new Map(), halves: [], finishes: new Map(), linings: new Map(), covered: new Set() };
  const joined = new Set(joinedTerraces(part));
  for (const space of allSpaces(part)) {
    const i0 = lookup(grid.x, space.bounds.minX);
    const i1 = lookup(grid.x, space.bounds.maxX);
    const j0 = lookup(grid.y, space.bounds.minY);
    const j1 = lookup(grid.y, space.bounds.maxY);
    if (i0 < 0 || i1 < 0 || j0 < 0 || j1 < 0) continue;
    const cells: string[] = [];
    // Floor a room takes under a stair is the room's.
    for (let i = i0; i < i1; i += 1) for (let j = j0; j < j1; j += 1) if (!givenUp(space, i, j)) cells.push(`${i},${j}`);
    const lining = space.type === "ROOM" ? liningOf(space.roomType) : undefined;
    if (space.half) occupancy.halves.push({ outline: spaceOutline(space), kind: kindOf(space), cells, ...(lining ? { lining } : {}) });
    else for (const cell of cells) occupancy.cells.set(cell, kindOf(space));
    const finish = space.type === "ROOM" && !space.half ? finishOf(space.roomType) : undefined;
    if (finish) for (const cell of cells) occupancy.finishes.set(cell, finish);
    if (joined.has(space)) for (const cell of cells) occupancy.covered.add(cell);
    if (lining && !space.half) for (const cell of cells) occupancy.linings.set(cell, lining);
  }
  return occupancy;
}

/** The pieces of one grid cell and what occupies each: the whole cell, or the triangles of half rooms in it. */
function cellPieces(occupancy: Occupancy | undefined, cell: string, rect: Point[]): Array<{ polygon: Point[]; kind: CellKind; lining?: Material }> {
  if (!occupancy) return [];
  const whole = occupancy.cells.get(cell);
  const lining = occupancy.linings.get(cell);
  if (whole) return [{ polygon: rect, kind: whole, ...(lining ? { lining } : {}) }];
  return occupancy.halves.filter((half) => half.cells.includes(cell))
    .map((half) => ({ polygon: clipConvex(rect, half.outline), kind: half.kind, ...(half.lining ? { lining: half.lining } : {}) }))
    .filter((piece) => piece.polygon.length >= 3);
}

type SlabBase = "floor" | TerraceKind | "roof" | "floor:tile" | "floor:concrete" | "floor:duckboard";
/** A slab's kind and floor finish, and after a bar what lines its underside when it is not the painted ceiling. */
type SlabKey = SlabBase | `${SlabBase}|${Material}`;

/** A slab key with the lining of the ceiling it makes over the storey below, if that is lined. */
function linedUnder(key: SlabBase, lining: Material | undefined): SlabKey {
  return lining ? `${key}|${lining}` : key;
}

/** The middles of a polygon's edges that lie along an edge of one of `outlines`, as a solid's `lined` takes them. */
function edgesAlong(polygon: readonly Point[], outlines: readonly (readonly Point[])[]): Point[] {
  const onEdge = (point: Point, a: Point, b: Point): boolean => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < EPSILON) return false;
    const along = ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length;
    const off = ((point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x)) / length;
    return Math.abs(off) < 1 && along > -1 && along < length + 1;
  };
  const middles: Point[] = [];
  polygon.forEach((p, index) => {
    const q = polygon[(index + 1) % polygon.length]!;
    const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    if (outlines.some((outline) => outline.some((a, k) => onEdge(middle, a, outline[(k + 1) % outline.length]!)))) middles.push(middle);
  });
  return middles;
}

/** The slab under a space of the storey above: its floor, or none for a stairwell or a void. */
function slabAbove(kind: CellKind | undefined): SlabBase | undefined {
  if (kind === "room" || kind === "stair-bottom") return "floor";
  if (kind === "terrace" || kind === "lawn" || kind === "carport") return kind;
  return undefined;
}

/** Whether a space of the storey below needs a roof when nothing stands over it. */
function roofed(kind: CellKind | undefined): boolean {
  return kind === "room" || kind === "stair-bottom" || kind === "stair-top" || kind === "void";
}

/** Groups grid cells with the same key into rectangles: runs along X, then runs of equal rows along Y. */
function cellRectangles<K extends string>(plan: ResolvedPlan, keyOf: (i: number, j: number) => K | undefined): Array<{ key: K; rect: Point[] }> {
  const grid = plan.grid!;
  const open: Array<{ key: K; i0: number; i1: number; j0: number; j1: number }> = [];
  const done: typeof open = [];
  for (let j = 0; j < grid.y.length - 1; j += 1) {
    const runs: typeof open = [];
    for (let i = 0; i < grid.x.length - 1; i += 1) {
      const key = keyOf(i, j);
      if (key === undefined) continue;
      const last = runs.at(-1);
      if (last && last.key === key && last.i1 === i) last.i1 = i + 1;
      else runs.push({ key, i0: i, i1: i + 1, j0: j, j1: j + 1 });
    }
    for (let index = open.length - 1; index >= 0; index -= 1) {
      const block = open[index]!;
      const same = runs.findIndex((run) => run.key === block.key && run.i0 === block.i0 && run.i1 === block.i1);
      if (same >= 0) {
        block.j1 = j + 1;
        runs.splice(same, 1);
      } else {
        done.push(block);
        open.splice(index, 1);
      }
    }
    open.push(...runs);
  }
  done.push(...open);
  done.sort((a, b) => a.j0 - b.j0 || a.i0 - b.i0);
  return done.map((block) => ({ key: block.key, rect: rectangle(grid.x[block.i0]!, grid.y[block.j0]!, grid.x[block.i1]!, grid.y[block.j1]!) }));
}

/**
 * The ground of a terrace or carport outside its grid rectangle: where it reaches past its grid lines as the outer
 * walls do. The rectangle itself is slabbed cell by cell with the rest of the storey.
 */
function groundPastGrid(space: ResolvedRoom): Point[][] {
  if (!space.outline) return [];
  const cells = rectangle(space.bounds.minX, space.bounds.minY, space.bounds.maxX, space.bounds.maxY);
  return space.outline.pieces.flatMap((piece) => subtractConvex(piece, cells)).filter((piece) => area(piece) > 1);
}

function horizontal(wall: { start: Point; end: Point }): boolean {
  return Math.abs(wall.start.y - wall.end.y) < EPSILON;
}

/** A wall's length and the unit vector from its start to its end. */
function direction(wall: { start: Point; end: Point }): { length: number; along: Point } {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dy) || 1;
  return { length, along: { x: dx / length, y: dy / length } };
}

function key(point: Point): string {
  return `${Math.round(point.x * 1000)}:${Math.round(point.y * 1000)}`;
}

/**
 * Where a diagonal meets other walls, as the 2D renderer draws it: each pair of neighbouring walls round the point is
 * mitred, the faces that look at each other carried on until they meet, and a very sharp corner is cut off square.
 */
function mitredJoin(at: Point, ends: Array<{ wall: ResolvedWall; corners: [Point, Point] }>): Point[] {
  const arms = ends.map(({ wall, corners }) => {
    const far = key(wall.start) === key(at) ? wall.end : wall.start;
    const span = Math.hypot(far.x - at.x, far.y - at.y);
    const along = { x: (far.x - at.x) / span, y: (far.y - at.y) / span };
    const left = (point: Point): number => along.x * (point.y - at.y) - along.y * (point.x - at.x);
    const [right, leftCorner] = left(corners[0]) > left(corners[1]) ? [corners[1], corners[0]] : corners;
    return { along, right, left: leftCorner, angle: Math.atan2(along.y, along.x), thickness: wall.thickness };
  }).sort((a, b) => a.angle - b.angle);
  const meet = (p: Point, d: Point, q: Point, e: Point): Point | undefined => {
    const cross = d.x * e.y - d.y * e.x;
    if (Math.abs(cross) < 1e-9) return undefined;
    const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / cross;
    return { x: p.x + d.x * t, y: p.y + d.y * t };
  };
  const points: Point[] = [];
  arms.forEach((arm, index) => {
    const next = arms[(index + 1) % arms.length]!;
    points.push(arm.right, arm.left);
    const mitre = meet(arm.left, arm.along, next.right, next.along);
    if (mitre && Math.hypot(mitre.x - at.x, mitre.y - at.y) <= 3 * Math.max(arm.thickness, next.thickness)) points.push(mitre);
  });
  return points;
}

/**
 * The squares where two or more walls meet, as the 2D renderer fills them, with whether an outer wall meets there.
 * Where a diagonal meets them the join is mitred instead.
 */
function wallJoins(walls: ResolvedWall[]): Array<{ square: Point[]; outer: boolean }> {
  const ends = new Map<string, { at: Point; count: number; outer: boolean; diagonal: boolean; points: Point[]; ends: Array<{ wall: ResolvedWall; corners: [Point, Point] }> }>();
  for (const wall of walls) {
    const points = wallPoints(wall);
    for (const [end, indices] of [[wall.start, [0, 3]], [wall.end, [1, 2]]] as const) {
      const join = ends.get(key(end)) ?? { at: end, count: 0, outer: false, diagonal: false, points: [], ends: [] };
      join.count += 1;
      join.outer ||= wall.type === "OUTER";
      join.diagonal ||= isDiagonal(wall);
      join.points.push(...indices.map((index) => points[index]!));
      join.ends.push({ wall, corners: [points[indices[0]]!, points[indices[1]]!] });
      ends.set(key(end), join);
    }
  }
  return [...ends.values()].filter((join) => join.count >= 2).flatMap((join) => {
    if (join.diagonal) {
      // The mitred outline runs back and forth across the walls' ends, which the 2D fill rule covers; here it is a fan
      // of triangles from the point the walls meet at.
      const outline = mitredJoin(join.at, join.ends);
      return outline.map((point, index) => [join.at, point, outline[(index + 1) % outline.length]!])
        .filter((triangle) => area(triangle) > 1)
        .map((square) => ({ square, outer: join.outer }));
    }
    const xs = join.points.map((point) => point.x);
    const ys = join.points.map((point) => point.y);
    return [{ square: rectangle(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), outer: join.outer }];
  });
}

/**
 * Openings in a wall, as distances from its start: on its line (a grid line, or a half room's grid diagonal) and
 * overlapping it. Mirrored copies of one door are merged.
 */
function openingsIn(wall: ResolvedWall, openings: ResolvedOpening[]): Array<{ from: number; to: number; opening: ResolvedOpening }> {
  const { length, along } = direction(wall);
  const at = (point: Point): number => (point.x - wall.start.x) * along.x + (point.y - wall.start.y) * along.y;
  const off = (point: Point): number => Math.abs((point.x - wall.start.x) * along.y - (point.y - wall.start.y) * along.x);
  const found: Array<{ from: number; to: number; opening: ResolvedOpening }> = [];
  for (const opening of openings) {
    if (off(opening.start) > 0.5 || off(opening.end) > 0.5) continue;
    const a = Math.max(Math.min(at(opening.start), at(opening.end)), 0);
    const b = Math.min(Math.max(at(opening.start), at(opening.end)), length);
    if (b - a <= EPSILON) continue;
    if (found.some((item) => Math.abs(item.from - a) < 1e-3 && Math.abs(item.to - b) < 1e-3)) continue;
    found.push({ from: a, to: b, opening });
  }
  return found.sort((x, y) => x.from - y.from);
}

/** One stretch of an opening, from `from` to `to` mm along it. */
function stretch(opening: ResolvedOpening, [from, to]: [number, number]): { start: Point; end: Point } {
  const { along } = direction(opening);
  const at = (a: number): Point => ({ x: opening.start.x + along.x * a, y: opening.start.y + along.y * a });
  return { start: at(from), end: at(to) };
}

/** A wall's polygon between two distances from its start. */
/**
 * For a wall piece or join with the outer walls' render on its sides: the inside plaster, and the middles of the side
 * faces that lie along an outer wall's outdoor face, the only ones that keep the render.
 */
function outerFaces(walls: ResolvedWall[]): (sides: Material, footprint: Point[]) => { inside?: Material; outdoors?: Point[] } {
  const reach = Math.max(0, ...walls.map((wall) => wall.thickness));
  const lines = walls.filter((wall) => wall.type === "OUTER").map((wall) => {
    const points = wallPoints(wall);
    const from = points[3]!;
    const { length, along } = direction({ start: from, end: points[2]! });
    return { from, length, along };
  });
  const on = ({ from, length, along }: (typeof lines)[number], point: Point): boolean => {
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const t = dx * along.x + dy * along.y;
    return Math.abs(dx * along.y - dy * along.x) < 1 && t > -reach && t < length + reach;
  };
  return (sides, footprint) => {
    if (sides !== "outer-wall") return {};
    const outdoors: Point[] = [];
    footprint.forEach((p, k) => {
      const q = footprint[(k + 1) % footprint.length]!;
      if (lines.some((line) => on(line, p) && on(line, q))) outdoors.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    });
    return { inside: "inner-wall", outdoors };
  };
}

/** How far past a wall's face the room it looks into is looked for, and how far inside that room it must be, mm. */
const LINING_PROBE = 20;
const LINING_MARGIN = 10;

/**
 * For a wall piece or join: the middles of its side faces that look into a room lined with boards (a sauna), and what
 * lines them. A face looks into a room when a point just past it lies well inside the room's outline, so the reveals
 * of an opening, whose faces look along the wall, keep their paint.
 */
function linedFaces(rooms: readonly ResolvedRoom[]): (footprint: Point[]) => { lining?: Material; lined?: Point[] } {
  const lined = rooms.flatMap((room) => {
    const lining = room.type === "ROOM" ? liningOf(room.roomType) : undefined;
    return lining ? [{ lining, outline: anticlockwise(spaceOutline(room)) }] : [];
  });
  // Whether a point lies at least `margin` inside an anticlockwise convex outline.
  const within = (outline: readonly Point[], point: Point, margin: number): boolean => outline.every((p, k) => {
    const q = outline[(k + 1) % outline.length]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    return length < EPSILON || ((q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x)) / length >= margin;
  });
  return (footprint) => {
    if (lined.length === 0) return {};
    const outline = anticlockwise(tidy(footprint));
    let lining: Material | undefined;
    const faces: Point[] = [];
    outline.forEach((p, k) => {
      const q = outline[(k + 1) % outline.length]!;
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      if (length < EPSILON) return;
      const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const probe = { x: middle.x + ((q.y - p.y) / length) * LINING_PROBE, y: middle.y - ((q.x - p.x) / length) * LINING_PROBE };
      const room = lined.find((candidate) => within(candidate.outline, probe, LINING_MARGIN));
      if (!room) return;
      lining ??= room.lining;
      if (room.lining === lining) faces.push(middle);
    });
    return lining ? { lining, lined: faces } : {};
  };
}

function wallSlice(wall: ResolvedWall, from: number, to: number): Point[] {
  const [p0, p1, p2, p3] = wallPoints(wall) as [Point, Point, Point, Point];
  const { length } = direction(wall);
  const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return [lerp(p0, p1, from / length), lerp(p0, p1, to / length), lerp(p3, p2, to / length), lerp(p3, p2, from / length)];
}

/**
 * An opening's own frame: `along` from its start to its end, `inward` into its named room (across a diagonal too),
 * and the middle of the wall's thickness. A rectangle a0..a1 along it and d0..d1 across, measured from its line.
 */
function openingFrame(opening: ResolvedOpening): (a0: number, a1: number, d0: number, d1: number) => Point[] {
  const inward = openingInward(opening);
  const origin = opening.start;
  const { along } = direction(opening);
  return (a0, a1, d0, d1) => {
    const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
    return [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)];
  };
}

const FURNITURE_MATERIALS: Readonly<Record<FurnitureType, Material>> = {
  BED: "soft",
  COT: "wood",
  DESK: "wood",
  CABINET: "wood",
  WALL_CABINET: "wood",
  MIRROR: "mirror",
  SINK: "sanitary",
  FRIDGE: "appliance",
  OVEN: "appliance",
  COOKTOP: "appliance",
  HOOD: "appliance",
  SOFA: "soft",
  ARMCHAIR: "soft",
  TV_STAND: "wood",
  TABLE: "wood",
  ISLAND: "wood",
  TOILET: "sanitary",
  BIDET: "sanitary",
  SHOWER: "glass",
  BATHTUB: "sanitary",
  WARDROBE: "wood",
  HOOKS: "wood",
  SHOE_BENCH: "wood",
  WASHER: "appliance",
  DISHWASHER: "appliance",
  LOUNGER: "soft",
  CAR: "car",
  BENCH: "wood",
  HEATER: "appliance",
  POOL: "water",
  TREE: "foliage",
  BUSH: "foliage",
  FLOWERS: "foliage",
  BARBECUE: "appliance",
  FIREPLACE: "stone",
  PLANT: "potted",
  PLANTER: "pot"
};

/** A round plant's outline: a 16-sided polygon inscribed in its square footprint. */
function roundOutline(footprint: readonly Point[]): Point[] {
  const xs = footprint.map((point) => point.x);
  const ys = footprint.map((point) => point.y);
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const radius = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  return Array.from({ length: 16 }, (_, k) => {
    const angle = (k * Math.PI) / 8;
    return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
  });
}

/** A garage door's panel, shut, mm thick. */
const GARAGE_DOOR_PANEL = 50;

/** A shower tray under its glass enclosure, mm. */
const SHOWER_TRAY = 100;

/** A room's lamp hangs this far below its ceiling, mm. */
const LAMP_DROP = 400;
/** A lamp hangs at least this far from a column, mm. */
const LAMP_CLEAR = 300;
/** Window light reaches this far out from the wall, and this far past each side of the window, mm. */
const GLOW_DEPTH = 1800;
const GLOW_SPREAD = 350;

/** A garage roller door's drum, rolled up under the head, mm across. */
const GARAGE_DOOR_DRUM = 300;

/** How finely clearSwing tries a leaf's swing, radians: 3 degrees. */
const SWING_STEP = Math.PI / 60;

/**
 * How far a hinged leaf swings, up to `angle` radians about its hinge, before it would run into one of `others`: a wall,
 * a post, a stair, a railing, a door's frame or a piece of furniture at its height. Tried every SWING_STEP; the last
 * angle clear of them all, 0 if the first step is not. Other furniture's doors and window glass are left out: they move,
 * or stand in a wall that stops the leaf first.
 */
export function clearSwing(leaf: Solid, angle: number, others: readonly Solid[]): number {
  const pivot = leaf.hinge?.pivot;
  if (!pivot) return 0;
  const reach = Math.max(...leaf.footprint.map((point) => Math.hypot(point.x - pivot.x, point.y - pivot.y))) + 1;
  const near = others.filter((other) => {
    if (other.top <= leaf.bottom + 1 || other.bottom >= leaf.top - 1) return false;
    if (other.kind === "furniture" ? other.id.includes(":door:") : !["wall", "post", "stair", "railing"].includes(other.kind) && !(other.kind === "door" && other.material === "frame")) return false;
    return Math.min(...other.footprint.map((p) => p.x)) < pivot.x + reach && Math.max(...other.footprint.map((p) => p.x)) > pivot.x - reach
      && Math.min(...other.footprint.map((p) => p.y)) < pivot.y + reach && Math.max(...other.footprint.map((p) => p.y)) > pivot.y - reach;
  });
  const steps = Math.ceil(Math.abs(angle) / SWING_STEP);
  let clear = 0;
  for (let step = 1; step <= steps; step += 1) {
    const turned = (angle * step) / steps;
    const footprint = leaf.footprint.map((point) => turn(point, pivot, turned));
    if (near.some((other) => area(clipConvex(other.footprint, footprint)) > 1)) break;
    clear = turned;
  }
  return clear;
}

/** A point turned `angle` radians anticlockwise about `pivot`. */
function turn(point: Point, pivot: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - pivot.x;
  const dy = point.y - pivot.y;
  return { x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos };
}

/** Whether a point is inside a polygon (even-odd rule). */
function inside(point: Point, polygon: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

/** A door handle's height above the floor, and how far round it a click still takes hold of it, mm. */
const HANDLE_HEIGHT = 1000;
const HANDLE_GRIP = 70;
/** A door's casing (architrave): its face width, how far it stands proud of the wall, and how much of the frame it leaves showing, mm. */
const CASING_WIDTH = 70;
const CASING_DEPTH = 18;
const CASING_REVEAL = 10;

/**
 * The faces of a wall a door's casing goes on, as +1 for the named room's face and -1 for the other: both faces of an
 * inner wall, only the inside face of an outer wall (the facade keeps its plain reveal).
 */
function casedFaces(opening: ResolvedOpening, walls: readonly ResolvedWall[]): number[] {
  const middle = { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 };
  const wall = walls.find((candidate) => {
    const { length, along } = direction(candidate);
    const at = (middle.x - candidate.start.x) * along.x + (middle.y - candidate.start.y) * along.y;
    const off = Math.abs((middle.x - candidate.start.x) * along.y - (middle.y - candidate.start.y) * along.x);
    return off < 0.5 && at >= -EPSILON && at <= length + EPSILON;
  });
  if (!wall || wall.type !== "OUTER" || !wall.interiorSide) return [1, -1];
  const { along } = direction(wall);
  const sign = wall.interiorSide === "LEFT" ? 1 : -1;
  const inward = openingInward(opening);
  return [(-along.y * inward.x + along.x * inward.y) * sign > 0 ? 1 : -1];
}

/**
 * A casing member on each cased face of a door: a0..a1 along the opening, z0..z1 from the floor, CASING_DEPTH proud of
 * the face. Where a wall stands in the way (a door hard by a corner), the member is cut back to the wall's face.
 */
function casing(
  frame: (a0: number, a1: number, d0: number, d1: number) => Point[],
  faces: { inside: number; outside: number },
  cased: readonly number[],
  obstacles: readonly Point[][],
  L: number,
  a0: number, a1: number, z0: number, z1: number
): Part[] {
  return cased.flatMap((out) => {
    const face = out > 0 ? faces.inside : -faces.outside;
    const [d0, d1] = [face, face + out * CASING_DEPTH].sort((x, y) => x - y) as [number, number];
    // Only walls the member really runs into: the door's own wall touches its back, which is no reason to cut it.
    const probe = frame(a0 + 1, a1 - 1, d0 + 1, d1 - 1);
    let pieces = [frame(a0, a1, d0, d1)];
    for (const obstacle of obstacles) {
      if (clipConvex(probe, obstacle).length === 0) continue;
      pieces = pieces.flatMap((piece) => subtractConvex(piece, obstacle));
    }
    return pieces.map((footprint): Part => ({ material: "frame", footprint, bottom: L + z0, top: L + z1 }));
  });
}
/** A window frame's members: their face width and their depth across the wall, mm. */
const WINDOW_BAR = 60;
const WINDOW_FRAME_DEPTH = 70;

/**
 * A window: its frame round the glass, upright glazing bars about every 900mm, a stone sill outside and a board inside.
 * `part` makes a box in the opening's frame: `a` along it, `d` from its grid line into the room, `z` from the floor.
 * `from` to `to` is the stretch of the opening it fills, all of it without a door set into it; `ends` says which of the
 * two is the window's own end, at the wall, and not a door's side. The glass over doors set into it names them in
 * `over`: its glazing bars carry on up from their sides, and it has no sill.
 */
function windowParts(
  part: (material: Material, a0: number, a1: number, d0: number, d1: number, z0: number, z1: number, form?: Form) => Part,
  [from, to]: [number, number],
  middle: number,
  faces: { inside: number; outside: number },
  heights: { sill: number; head: number },
  { ends = [true, true], over }: { ends?: [boolean, boolean]; over?: ReadonlyArray<[number, number]> } = {}
): Part[] {
  const { sill, head } = heights;
  const width = to - from;
  const bar = Math.min(WINDOW_BAR, width / 6, (head - sill) / 6);
  const half = Math.min(WINDOW_FRAME_DEPTH, faces.inside + faces.outside) / 2;
  const d0 = middle - half;
  const d1 = middle + half;
  const edges = [from, ...(over ?? []).flat().filter((a) => a > from + 1 && a < to - 1).sort((a, b) => a - b), to];
  const bars = edges.slice(1).flatMap((edge, k) => {
    const start = edges[k]!;
    const lights = Math.max(1, Math.round((edge - start) / 900));
    return Array.from({ length: lights }, (_, light) => start + (edge - start) * (light + 1) / lights);
  }).slice(0, -1);
  const parts: Part[] = [
    part("pane", from + bar, to - bar, middle - 4, middle + 4, sill + bar, head - bar),
    part("frame", from, to, d0, d1, sill, sill + bar),
    part("frame", from, to, d0, d1, head - bar, head),
    part("frame", from, from + bar, d0, d1, sill + bar, head - bar),
    part("frame", to - bar, to, d0, d1, sill + bar, head - bar)
  ];
  for (const a of bars) {
    parts.push(part("frame", a - bar / 2, a + bar / 2, d0, d1, sill + bar, head - bar));
  }
  if (sill > 0 && !over) {
    // At a door set into the window the sill and the board stop: they lap the wall only at the window's own ends.
    parts.push(part("stone", from - (ends[0] ? 30 : 0), to + (ends[1] ? 30 : 0), -faces.outside - 45, d0, sill - 30, sill + 5));
    parts.push(part("frame", from - (ends[0] ? 20 : 0), to + (ends[1] ? 20 : 0), d1, faces.inside + 25, sill - 20, sill + 15));
  }
  return parts;
}

/** A glass leaf: its frame's face width, a SLIDING one's, which laps the door's frame and carries its pull, and how thick its glass is, mm. */
const GLASS_LEAF_BAR = 70;
const GLASS_SLIDING_BAR = 120;
const GLASS_PANE = 8;

/**
 * A glass door's leaf (GLASS=TRUE): a frame round a pane one sees through and the sun shines through, with a deeper
 * rail at the bottom. It fills the box a solid leaf would.
 */
function glassLeaf(
  part: (material: Material, a0: number, a1: number, d0: number, d1: number, z0: number, z1: number, form?: Form) => Part,
  [a0, a1]: [number, number],
  [d0, d1]: [number, number],
  [z0, z1]: [number, number],
  face = GLASS_LEAF_BAR
): Part[] {
  const bar = Math.min(face, (a1 - a0) / 5);
  const middle = (d0 + d1) / 2;
  const kick = Math.max(bar, GLASS_LEAF_BAR * 1.6);
  return [
    part("pane", a0 + bar, a1 - bar, middle - GLASS_PANE / 2, middle + GLASS_PANE / 2, z0 + kick, z1 - bar),
    part("frame", a0, a1, d0, d1, z0, z0 + kick),
    part("frame", a0, a1, d0, d1, z1 - bar, z1),
    part("frame", a0, a0 + bar, d0, d1, z0 + kick, z1 - bar),
    part("frame", a1 - bar, a1, d0, d1, z0 + kick, z1 - bar)
  ];
}

/** How much of an open SLIDING or POCKET leaf still shows in the clear opening, so it can be pulled shut, mm. */
const SLIDING_LEAF_SHOWS = 40;
/** The rail a SLIDING door hangs from: its underside over the door's head, and how tall it is, mm. */
const SLIDING_RAIL = { over: 35, height: 40 };

/**
 * A SLIDING or POCKET door's leaves, each a `door` solid that slides along the wall to open, with a pull near its
 * leading edge; a pair is named `<id>:leaf:<n>` and opens together (doorGroup). A SLIDING leaf hangs from a rail on the
 * wall's face and laps the frame; a POCKET one runs in the middle of the wall, hidden in it when open.
 */
function slidingDoor(
  opening: ResolvedOpening,
  part: (material: Material, a0: number, a1: number, d0: number, d1: number, z0: number, z1: number, form?: Form) => Part,
  frame: (a0: number, a1: number, d0: number, d1: number) => Point[],
  jamb: number,
  head: number,
  ceiling: number,
  L: number,
  id: string
): Array<Omit<Solid, "storey">> {
  const pocket = opening.slide!.type === "POCKET";
  const out = opening.slide!.face === "OUTWARD" ? -1 : 1;
  const leaves = slidingLeaves(opening);
  const { along } = direction(opening);
  const solids: Array<Omit<Solid, "storey">> = [];
  // In a window's frame the leaf runs on tracks in it, under its head, and needs no rail on the wall.
  const railed = !pocket && !opening.slide!.inFrame && ceiling > head + SLIDING_RAIL.over + 5;
  const top = pocket ? head - jamb : opening.slide!.inFrame ? head - 5 : head;
  if (railed) {
    const ends = leaves.flatMap((leaf) => [...leaf.closed, ...leaf.open]);
    const face = out > 0 ? opening.faces.inside : -opening.faces.outside;
    const [d0, d1] = [face, face + out * SLIDING_DOOR_REACH].sort((a, b) => a - b) as [number, number];
    const z0 = head + SLIDING_RAIL.over;
    const z1 = Math.min(ceiling, z0 + SLIDING_RAIL.height);
    solids.push({ id: `${id}:rail`, kind: "door", material: "metal", footprint: frame(Math.min(...ends), Math.max(...ends), d0, d1), bottom: L + z0, top: L + z1 });
  }
  leaves.forEach((leaf, k) => {
    const way = leaf.to === "START" ? -1 : 1;
    const [a0, a1] = leaf.closed;
    const [d0, d1] = leaf.across;
    const parts: Part[] = opening.glass
      ? glassLeaf(part, [a0, a1], [d0, d1], [pocket ? 0 : 10, top], pocket ? GLASS_LEAF_BAR : GLASS_SLIDING_BAR)
      : [part("door", a0, a1, d0, d1, pocket ? 0 : 10, top, { shape: "rounded", radius: 4 })];
    if (railed) {
      // Two hangers up to the rail, on the face away from the wall.
      const face = out > 0 ? d1 : d0;
      const [h0, h1] = [face, face + out * 8].sort((a, b) => a - b) as [number, number];
      for (const at of [a0 + (a1 - a0) / 5, a1 - (a1 - a0) / 5]) parts.push(part("metal", at - 20, at + 20, h0, h1, top - 180, head + SLIDING_RAIL.over + SLIDING_RAIL.height - 5));
    }
    // A bar pull on the face of a SLIDING leaf, and a flush pull where the bar would strike the wall.
    const leading = leaf.to === "START" ? a1 : a0;
    const pull = leading + way * (pocket ? 25 : jamb + (opening.glass ? 35 : 60));
    for (const side of [-1, 1]) {
      const face = side > 0 ? d1 : d0;
      const bar = !pocket && side === out;
      const [p0, p1] = [face, face + side * (bar ? 40 : 3)].sort((a, b) => a - b) as [number, number];
      const half = bar ? 12 : 16;
      parts.push(part("metal", pull + (pocket ? way * 16 : 0) - half, pull + (pocket ? way * 16 : 0) + half, p0, p1, HANDLE_HEIGHT - 150, HANDLE_HEIGHT + 150, { shape: "rounded", radius: bar ? 10 : 2 }));
    }
    const travel = way * (a1 - a0 - jamb - SLIDING_LEAF_SHOWS);
    const slide = { x: along.x * travel, y: along.y * travel };
    const open = parts.map((piece) => ({ ...piece, footprint: piece.footprint.map((point) => ({ x: point.x + slide.x, y: point.y + slide.y })) }));
    const grip = {
      footprint: frame(pull - 40 - HANDLE_GRIP, pull + 40 + HANDLE_GRIP, d0 - 40, d1 + 40),
      bottom: L + HANDLE_HEIGHT - 150 - HANDLE_GRIP,
      top: L + HANDLE_HEIGHT + 150 + HANDLE_GRIP
    };
    solids.push({ id: `${id}${leaves.length > 1 ? `:leaf:${k}` : ""}`, kind: "door", material: "door", footprint: frame(a0, a1, d0, d1), bottom: L, top: L + top, parts, open, slide, grip });
  });
  return solids;
}

/** Curtains: the rod's middle stands this far above the window head, or CURTAIN_ROD_CEILING under the ceiling, mm. */
const CURTAIN_ROD_RISE = 150;
const CURTAIN_ROD_CEILING = 60;
const CURTAIN_ROD = 25;
/** The fabric hangs this far under the rod's middle, on its rings, and stops this far above the floor, mm. */
const CURTAIN_DROP = 25;
const CURTAIN_HEM = 15;
/**
 * Drawn open, as in the plan drawing, each stack laps this far over the window's frame, and is at least
 * CURTAIN_MIN_STACK wide where the wall stops close to the window, mm.
 */
const CURTAIN_OVERLAP = 60;
const CURTAIN_MIN_STACK = 120;
/** The gathered fabric: how thick, the depth of its folds either side of the rod's line, and one wave's length, mm. */
const CURTAIN_FABRIC = 14;
const CURTAIN_WAVE_DEPTH = 42;
const CURTAIN_WAVE = 90;

/**
 * A window's curtains, drawn open: a rod along the inside wall face over the window, a little above its head, from one
 * end of the curtains to the other; and at each side of the glass a stack of gathered fabric hanging from the rod to
 * just above the floor, folded in a wave along the wall. The curtains take the floor the plan gives them (`low` to
 * `high` along the opening, CURTAIN_DEPTH from the inside face), so they reach the floor for every window: that floor
 * is kept free of furniture (CURTAINS_BLOCKED), and a TALL window's glass reaches it too. `part` is the window's.
 */
function curtainParts(
  part: (material: Material, a0: number, a1: number, d0: number, d1: number, z0: number, z1: number, form?: Form) => Part,
  at: (a: number, d: number) => Point,
  floor: number,
  width: number,
  range: { low: number; high: number },
  face: number,
  heights: { head: number; ceiling: number }
): { rod: { parts: Part[]; bottom: number; top: number }; stacks: Array<{ side: "start" | "end"; parts: Part[]; a0: number; a1: number; bottom: number; top: number }> } {
  const { low, high } = range;
  const rod = Math.min(heights.head + CURTAIN_ROD_RISE, heights.ceiling - CURTAIN_ROD_CEILING);
  const line = face + CURTAIN_DEPTH / 2;
  const r = CURTAIN_ROD / 2;
  const rodParts: Part[] = [
    part("dark", low + 10, high - 10, line - r, line + r, rod - r, rod + r, { shape: "roller" }),
    // A round knob on each end, and a bracket to the wall near each end and every 1.5m or so between.
    part("dark", low + 10, low + 40, line - 18, line + 18, rod - 18, rod + 18, { shape: "ellipsoid" }),
    part("dark", high - 40, high - 10, line - 18, line + 18, rod - 18, rod + 18, { shape: "ellipsoid" })
  ];
  const brackets = Math.max(2, Math.round((high - low) / 1500) + 1);
  for (let k = 0; k < brackets; k += 1) {
    const a = low + 70 + (high - low - 140) * k / (brackets - 1);
    rodParts.push(part("dark", a - 8, a + 8, face, line, rod - 6, rod + 6));
  }
  const reach = Math.min(CURTAIN_MIN_STACK, (high - low) / 2);
  const overlap = Math.min(CURTAIN_OVERLAP, width / 4);
  const half = (low + high) / 2;
  const top = rod - CURTAIN_DROP;
  const sides = [
    ["start", low, Math.min(Math.max(overlap, low + reach), half)],
    ["end", Math.max(Math.min(width - overlap, high - reach), half), high]
  ] as const;
  const stacks = sides.map(([side, a0, a1]) => {
    const fabric: Part = { material: "linen", footprint: curtainWave(a0, a1, line).map((p) => at(p.a, p.d)), bottom: floor + CURTAIN_HEM, top: floor + top, form: { shape: "round" } };
    return { side, parts: [fabric], a0, a1, bottom: CURTAIN_HEM, top };
  });
  return { rod: { parts: rodParts, bottom: rod - 18, top: rod + 18 }, stacks };
}

/**
 * The outline of gathered fabric seen from above: CURTAIN_FABRIC thick, folded in waves along `a0`..`a1` about the line
 * `d` from the opening's grid line, in the opening's local (a, d) coordinates. Drawn with a smooth side, it shades as
 * soft folds, not a flat box.
 */
function curtainWave(a0: number, a1: number, d: number): Array<{ a: number; d: number }> {
  const waves = Math.max(2, Math.round((a1 - a0) / CURTAIN_WAVE));
  const samples = waves * 8;
  const front: Array<{ a: number; d: number }> = [];
  const back: Array<{ a: number; d: number }> = [];
  for (let k = 0; k <= samples; k += 1) {
    const t = k / samples;
    const a = a0 + (a1 - a0) * t;
    // The folds flatten towards the stack's ends, where the fabric turns back to the wall and onto the glass.
    const fold = CURTAIN_WAVE_DEPTH * Math.sin(2 * Math.PI * waves * t) * Math.min(1, Math.sin(Math.PI * t) * 3);
    front.push({ a, d: d + fold + CURTAIN_FABRIC / 2 });
    back.push({ a, d: d + fold - CURTAIN_FABRIC / 2 });
  }
  return [...front, ...back.reverse()];
}

/** A PLOT's fence: boards this high and thick, on square posts a little taller; a gate stands this far off the ground. */
const FENCE_HEIGHT = 1200;
const FENCE_THICKNESS = 40;
const FENCE_POST = 100;
const FENCE_POST_RISE = 100;
/** An open fence (FENCE=OPEN): a see-through panel of mesh or rails this thick, on metal posts. */
const OPEN_FENCE_THICKNESS = 20;
const GATE_CLEARANCE = 50;
/** A socket nothing is plugged into: a bare pad this high above the lawn, mm. */
const SOCKET_PAD = 100;
/** How far past a plot's fence what lies beyond it is drawn, mm. */
const BEYOND_DEPTH = 3000;

/** How much of the floor in front of a stair's first step is taken as its foot, mm: only to tell the step's riser. */
const FOOT_EDGE = 100;

/** A strip of the floor a stair keeps beside a room or void is left out when it is narrower than this, mm. */
const SLIVER = 100;

/** The frame and lining over a door made low to fit under a stair, mm. */
const DOOR_UNDER_STAIR = 60;

/**
 * The rectangles and wedges of a stair, in walking order, each one step up from the last, with the height of the
 * flight's underside over them; the floor inside an L or C and in front of a short flight; and the edge of the floor
 * the first step rises from.
 * The underside runs STAIR_DEPTH below the line through a flight's nosings and below a landing's top, and in a turn of
 * winders STAIR_DEPTH below the lowest step of each quarter, or over another stair (core stacked-stairs.ts) below each.
 * At the foot it runs on down into the floor.
 */
function stairSteps(stair: ResolvedRoom, inset: number): { steps: StairStep[]; floors: Point[][]; foot: Point[] } {
  const flight = stair.stair!;
  const frame = stairFrame(stair, inset);
  const { length, across, world } = frame;
  const local = (a0: number, a1: number, c0: number, c1: number): Point[] => rectangle(a0, c0, a1, c1);
  const counts = treadsPerFlight(flight, length, across);
  const steps: StairStep[] = [];
  /** How high the underside is below the nosing of the step `ahead` of the next one. */
  const depth = (ahead = 0): number => (steps.length + 1 + ahead) * flight.rise / flight.risers - STAIR_DEPTH;
  // A tread of a flight climbing along a, back along it, or across: its underside rises to that of the next nosing.
  const tread = (a0: number, a1: number, c0: number, c1: number, toward: "a" | "-a" | "c"): void => {
    const [low, high] = [depth(), depth(1)];
    const share = ({ a, c }: { a: number; c: number }): number => toward === "a" ? (a - a0) / (a1 - a0) : toward === "-a" ? (a1 - a) / (a1 - a0) : (c - c0) / (c1 - c0);
    steps.push({ outline: local(a0, a1, c0, c1), under: (point) => low + (high - low) * share(frame.local(point)) });
  };
  const level = (outline: Point[], under: number): void => void steps.push({ outline, under: () => under });
  // A turn: one flat landing, or its winders, fanning from (a0, c0) between two angles, 30 degrees each.
  const turn = (region: Point[], a0: number, c0: number, from: number, to: number): void => {
    let under = depth();
    if (flight.winders === 0) {
      level(region, under);
      return;
    }
    const reach = 1e7;
    const ray = (degrees: number): Point => {
      const angle = (degrees * Math.PI) / 180;
      return { x: a0 + Math.sin(angle) * reach, y: c0 - Math.cos(angle) * reach };
    };
    for (let angle = from; angle < to - EPSILON; angle += 30) {
      const wedge = clipConvex(region, [{ x: a0, y: c0 }, ray(angle), ray(angle + 30)]);
      if (angle % 90 === 0 || stair.stacked) under = depth();
      if (wedge.length > 0) level(wedge, under);
    }
  };
  const floors: Point[][] = [];
  const [footAt, headAt] = [freeDepth(flight, "FOOT"), freeDepth(flight, "HEAD")];
  // A flight along the stair's side, from its foot in to the turn, or from the turn back out to its head.
  const climb = (count: number, from: number, to: number, c0: number, c1: number): void => {
    const going = (to - from) / count;
    for (let k = 0; k < count; k += 1) tread(from + going * k, from + going * (k + 1), c0, c1, "a");
  };
  const back = (count: number, from: number, to: number, c0: number, c1: number): void => {
    const going = (from - to) / count;
    for (let k = 0; k < count; k += 1) tread(from - going * (k + 1), from - going * k, c0, c1, "-a");
  };
  if (flight.shape === "STRAIGHT") {
    const going = length / counts[0]!;
    for (let k = 0; k < counts[0]!; k += 1) tread(going * k, going * (k + 1), 0, across, "a");
  } else if (flight.shape === "U") {
    const half = across / 2;
    const run = length - half;
    const [first, second] = counts as [number, number];
    climb(first, footAt, run, 0, half);
    turn(local(run, length, 0, across), run, half, 0, 180);
    back(second, run, headAt, half, across);
    if (footAt > 0) floors.push(local(-inset, footAt, -inset, half));
    if (headAt > 0) floors.push(local(-inset, headAt, half, across + inset));
  } else if (flight.shape === "C") {
    const width = Math.min(flight.width, (across - EPSILON) / 2, length - EPSILON);
    const sideRun = length - width;
    const far = across - width;
    const [first, second, third] = counts as [number, number, number];
    climb(first, footAt, sideRun, 0, width);
    turn(local(sideRun, length, 0, width), sideRun, width, 0, 90);
    const middle = (far - width) / second;
    for (let k = 0; k < second; k += 1) tread(sideRun, length, width + middle * k, width + middle * (k + 1), "c");
    turn(local(sideRun, length, far, across), sideRun, far, 90, 180);
    back(third, sideRun, headAt, far, across);
    floors.push(local(-inset, sideRun, width, far));
    if (footAt > 0) floors.push(local(-inset, footAt, -inset, width));
    if (headAt > 0) floors.push(local(-inset, headAt, far, across + inset));
  } else {
    const width = Math.min(flight.width, across - EPSILON, length - EPSILON);
    const firstRun = length - width;
    const [first, second] = counts as [number, number];
    for (let k = 0; k < first; k += 1) tread(firstRun / first * k, firstRun / first * (k + 1), 0, width, "a");
    turn(local(firstRun, length, 0, width), firstRun, width, 0, 90);
    const secondGoing = (across - width) / second;
    for (let k = 0; k < second; k += 1) tread(firstRun, length, width + secondGoing * k, width + secondGoing * (k + 1), "c");
    floors.push(local(-inset, firstRun, width, across + inset));
  }
  const toWorld = (polygon: Point[]): Point[] => polygon.map((point) => world(point.x, point.y));
  return {
    steps: steps.map(({ outline, under }) => ({ outline: toWorld(outline), under })),
    floors: floors.map(toWorld),
    foot: toWorld(local(footAt - FOOT_EDGE, footAt, 0, footAt > 0 ? flight.width : across))
  };
}

/**
 * Builds the 3D model of a resolved plan without errors. Storeys stand at their elevations; each has a floor slab at
 * its bottom (SLAB_THICKNESS deep, inside its HEIGHT), walls up to the slab above, openings cut through them at the
 * fixed heights in @plandl/core (heights.ts), stairs as flights with an open underside, and furniture as blocks at their standard heights
 * with the shaped parts drawn in their place (furniture.ts).
 */
export interface SceneOptions {
  /** The pitched roofs: their type, pitch and overhang (roof.ts), or false for the flat roofs alone. Hipped by default. */
  roof?: RoofOptions | false;
}

/** The ranks Entrance.rank adds up. */
const ENTRANCE_RANK = { walkway: 4, gate: 2, hall: 1, opening: -1, carport: -2, garage: -4 } as const;

/**
 * The ways into a plan's house from outside, on its first storey (`part`, at `elevation`): each door and opening that
 * connects a room to the outside or to a terrace that lies open to it, the most fitting first (Entrance.rank).
 */
function entrancesOf(plan: ResolvedPlan, part: ResolvedPlan, elevation: number): Entrance[] {
  const rooms = new Map(part.rooms.filter((room) => room.type === "ROOM").map((room) => [room.name, room]));
  // A courtyard the house closes in is no way in from outside.
  const courtyards = enclosedCourtyards(plan);
  const terraces = new Map(part.terraces.filter((terrace) => !courtyards.has(terrace.compound)).map((terrace) => [terrace.name, terrace]));
  const found: Array<Entrance & { order: number }> = [];
  part.openings.forEach((opening, order) => {
    if (opening.type === "WINDOW") return;
    const connection = part.connections.find((candidate) => candidate.location.line === opening.location.line && candidate.type === opening.type);
    if (!connection) return;
    const [one, other] = connection.rooms;
    const indoor = rooms.get(one) ?? rooms.get(other);
    const outdoor = [one, other].find((name) => name === "OUTSIDE" || terraces.has(name));
    if (!indoor || !outdoor) return;
    // Out of the house: away from the room the opening is written on when that is indoors, into it when it is a terrace.
    const inward = openingInward(opening);
    const out = rooms.has(opening.room) || rooms.has(opening.component) ? { x: 0 - inward.x, y: 0 - inward.y } : { ...inward };
    const x = (opening.start.x + opening.end.x) / 2;
    const y = (opening.start.y + opening.end.y) / 2;
    const terrace = terraces.get(outdoor);
    const rank = (outdoor === "OUTSIDE" ? 0 : -1) + (indoor.roomType === "CIRCULATION" ? ENTRANCE_RANK.hall : 0)
      + (opening.type === "OPENING" ? ENTRANCE_RANK.opening : 0) + (terrace?.terraceType === "CARPORT" ? ENTRANCE_RANK.carport : 0)
      + (opening.overhead || indoor.roomType === "GARAGE" ? ENTRANCE_RANK.garage : 0);
    found.push({ id: `door@${opening.location.line}`, x, y, z: elevation, out, width: opening.width, rank, order });
  });
  return found.sort((a, b) => b.rank - a.rank || a.order - b.order).map(({ order: _order, ...entrance }) => entrance);
}

/**
 * A site's own gates as ways in: through each gate in its fence, out away from the plot's middle. A gate leads in, so
 * they come before the houses' doors.
 */
function gateEntrances(plan: ResolvedPlan): Entrance[] {
  const plot = plan.plot;
  if (!plot) return [];
  // A gate a path starts at comes first: it is the way in.
  const led = new Set((plan.paths ?? []).flatMap((path) => [path.from, path.to]));
  return plot.gates.map((gate) => {
    const x = (gate.start.x + gate.end.x) / 2;
    const y = (gate.start.y + gate.end.y) / 2;
    const rank = ENTRANCE_RANK.gate + (gate.name !== undefined && led.has(gate.name) ? ENTRANCE_RANK.walkway : 0);
    return { id: `gate@${gate.location.line}`, x, y, z: 0, out: { x: -gate.inward.x, y: -gate.inward.y }, width: gate.width, rank };
  }).sort((a, b) => b.rank - a.rank);
}

/** The Christmas lights: how far apart the bulbs are along the eaves and the door's garland, and round a conifer, mm. */
const BULB_SPACING = { eaves: 300, door: 160, tree: 260 } as const;
/** How far below the eaves' fascia the lights hang, mm. */
const EAVES_DROP = 40;
/** The door's garland: how thick, how far it reaches past the doorway each side and above it, mm. */
const GARLAND = { radius: 75, side: 150, above: 200, foot: 80 } as const;
/** How many times the lights wind round a conifer, top to bottom, and round another tree's trunk. */
const TREE_TURNS = 6;
const TRUNK_TURNS = 4;
/** Another tree's lights through its crown: about one for this many square millimetres of its outside, at least and at most so many. */
const CROWN_BULB_AREA = 500 * 500;
const CROWN_BULBS = { least: 24, most: 160 } as const;

/** Bulbs every `spacing` mm along a line through `points` (x, y, z), round to the start again if `closed`. */
function beads(points: ReadonlyArray<{ x: number; y: number; z: number }>, spacing: number, closed: boolean): number[] {
  const out: number[] = [];
  const legs = closed ? points.length : points.length - 1;
  let carry = 0;
  for (let i = 0; i < legs; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    let at = carry;
    for (; at < length; at += spacing) {
      const t = at / length;
      out.push(round(a.x + (b.x - a.x) * t), round(a.y + (b.y - a.y) * t), round(a.z + (b.z - a.z) * t));
    }
    carry = at - length;
  }
  if (!closed && points.length > 0) {
    const last = points.at(-1)!;
    out.push(round(last.x), round(last.y), round(last.z));
  }
  return out;
}

/** Lights under a roof region's eaves, hanging just below its fascia, or along the top of a flat roof's parapet. */
function eavesLights(region: RoofRegion, surfaces: RoofSurface[], storey: number): FestiveString[] {
  const zOf = (list: RoofSurface[]): number[] => list.flatMap((surface) => surface.positions.filter((_, k) => k % 3 === 2));
  const fascia = zOf(surfaces.filter((surface) => surface.material === "fascia"));
  const z = fascia.length > 0 ? Math.min(...fascia) - EAVES_DROP : Math.max(...zOf(surfaces)) + EAVES_DROP;
  if (!Number.isFinite(z)) return [];
  return region.eaves.filter((ring) => ring.length >= 3).map((ring) => ({
    kind: "eaves" as const,
    bulbs: beads(ring.map((point) => ({ ...point, z })), BULB_SPACING.eaves, true),
    storey,
    ceiling: true as const
  }));
}

/** A house's front door: the most fitting of its ways in (Entrance.rank) that is a door, not an opening or a garage door. */
function frontDoor(part: ResolvedPlan, entrances: readonly Entrance[]): { entrance: Entrance; opening: ResolvedOpening } | undefined {
  const rooms = new Map(part.rooms.map((room) => [room.name, room]));
  for (const entrance of entrances) {
    const line = Number(/^door@(\d+)$/.exec(entrance.id)?.[1]);
    const opening = part.openings.find((candidate) => candidate.location.line === line && candidate.type === "DOOR");
    if (opening && !opening.overhead && rooms.get(opening.room)?.roomType !== "GARAGE") return { entrance, opening };
  }
  return undefined;
}

/**
 * A garland round the front door, with lights on it: up from near the ground beside the doorway, over its head and down
 * the other side, on the wall's outside face.
 */
function doorGarland(front: ReturnType<typeof frontDoor>, elevation: number, storeyHeight: number, storey: number): FestiveString | undefined {
  if (!front) return undefined;
  const { entrance, opening } = front;
  const { out } = entrance;
  const along = { x: out.y, y: -out.x };
  const face = opening.wallThickness / 2 + GARLAND.radius;
  const half = opening.width / 2 + GARLAND.side;
  const head = elevation + openingHeights(storeyHeight).door + GARLAND.above;
  const at = (a: number, z: number, more = 0): { x: number; y: number; z: number } =>
    ({ x: entrance.x + along.x * a + out.x * (face + more), y: entrance.y + along.y * a + out.y * (face + more), z });
  // Its corners rounded, so it hangs as a rope of greenery does.
  const corner = GARLAND.side;
  const path = (more = 0): Array<{ x: number; y: number; z: number }> => [
    at(-half, elevation + GARLAND.foot, more), at(-half, head - corner, more), at(-half + corner * 0.3, head - corner * 0.3, more), at(-half + corner, head, more),
    at(half - corner, head, more), at(half - corner * 0.3, head - corner * 0.3, more), at(half, head - corner, more), at(half, elevation + GARLAND.foot, more)
  ];
  return {
    kind: "door",
    bulbs: beads(path(GARLAND.radius * 0.8), BULB_SPACING.door, false),
    garland: { path: path().flatMap((point) => [round(point.x), round(point.y), round(point.z)]), radius: GARLAND.radius },
    storey
  };
}

/**
 * The doormat inside the front door, mm: how much narrower than the doorway it is, its width at most and at least, the
 * depths it comes in, how far from the wall it lies, how high its bristles stand and its rubber edge, and how wide that is.
 */
const MAT = { narrower: 150, widest: 900, narrowest: 450, depths: [450, 350], gap: 60, height: 12, edge: 8, border: 35 } as const;

/**
 * A doormat on the floor just inside the front door, in the middle of the doorway: coir with a dark rubber edge. It
 * needs clear floor under all of it, so where furniture, a wall or a stair stands too near, a shallower one is laid, or none.
 */
function doorMat(front: ReturnType<typeof frontDoor>, elevation: number, storey: number, solids: readonly Solid[]): Solid | undefined {
  if (!front) return undefined;
  const { entrance: { x, y, out }, opening } = front;
  const width = Math.min(MAT.widest, opening.width - MAT.narrower);
  if (width < MAT.narrowest) return undefined;
  const inward = openingInward(opening);
  // The wall's face on the house's side: the named room's, or the other where the door is written on a porch.
  const near = (inward.x * out.x + inward.y * out.y < 0 ? opening.faces.inside : opening.faces.outside) + MAT.gap;
  const rectangleIn = (inset: number, depth: number): Point[] => {
    const at = (a: number, d: number): Point => ({ x: round(x + out.y * a - out.x * d), y: round(y - out.x * a - out.y * d) });
    const half = width / 2 - inset;
    return anticlockwise([at(-half, near + inset), at(half, near + inset), at(half, near + depth - inset), at(-half, near + depth - inset)]);
  };
  const here = solids.filter((solid) => solid.storey === storey);
  const floors = here.filter((solid) => solid.kind === "slab" && Math.abs(solid.top - elevation) < 1);
  const standing = here.filter((solid) => ["wall", "post", "stair", "furniture"].includes(solid.kind) && solid.top > elevation + 1 && solid.bottom < elevation + MAT.height);
  for (const depth of MAT.depths) {
    const footprint = rectangleIn(0, depth);
    if (!footprint.every((corner) => floors.some((floor) => inside(corner, floor.footprint)))) continue;
    if (standing.some((solid) => area(clipConvex(solid.footprint, footprint)) > 1)) continue;
    const part = (material: Material, inset: number, height: number): Part =>
      ({ material, footprint: rectangleIn(inset, depth), bottom: elevation, top: elevation + height, form: { shape: "rounded", radius: 4 } });
    return {
      id: `mat@${opening.location.line}`, kind: "mat", material: "coir", storey, footprint, bottom: elevation, top: elevation + MAT.height,
      parts: [part("dark", 0, MAT.edge), part("coir", MAT.border, MAT.height)]
    };
  }
  return undefined;
}

/** Lights winding up a conifer's crown, round its tiers of cones, from its foot to a star on its top. */
function treeLights(cx: number, cy: number, radius: number, bottom: number, top: number, storey: number): FestiveString {
  const height = top - bottom;
  const points: Array<{ x: number; y: number; z: number }> = [];
  const steps = TREE_TURNS * 24;
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    // On the outside of the cones (furniture.ts): each tier narrows from its foot, the whole from the bottom up.
    const r = radius * (1 - 0.85 * t) + 60;
    const angle = 2 * Math.PI * TREE_TURNS * t;
    points.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), z: bottom + height * (0.06 + 0.86 * t) });
  }
  return { kind: "tree", bulbs: beads(points, BULB_SPACING.tree, false), star: { x: round(cx), y: round(cy), z: round(top + 120) }, storey };
}

/**
 * Lights on a tree other than a conifer: wound up its trunk from near the ground to its crown, then hung through the
 * crown, evenly over a shell a little inside its outline (a Fibonacci sphere), where bare branches show them in winter.
 */
function gardenTreeLights(cx: number, cy: number, radius: number, ground: number, bottom: number, top: number, storey: number): FestiveString {
  const trunk: Array<{ x: number; y: number; z: number }> = [];
  const reach = TREE_TRUNK / 2 + 40;
  const steps = TRUNK_TURNS * 16;
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    const angle = 2 * Math.PI * TRUNK_TURNS * t;
    trunk.push({ x: cx + reach * Math.cos(angle), y: cy + reach * Math.sin(angle), z: ground + 400 + (bottom - ground - 400) * t });
  }
  const bulbs = bottom - ground > 600 ? beads(trunk, BULB_SPACING.tree * 0.6, false) : [];
  const across = radius * 0.82;
  const up = ((top - bottom) / 2) * 0.82;
  const middle = (bottom + top) / 2;
  const shell = 4 * Math.PI * ((across * across * 2 + up * up) / 3);
  const count = Math.round(Math.min(CROWN_BULBS.most, Math.max(CROWN_BULBS.least, shell / CROWN_BULB_AREA)));
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < count; k += 1) {
    const z = 1 - (2 * (k + 0.5)) / count;
    const ring = Math.sqrt(1 - z * z);
    bulbs.push(round(cx + across * ring * Math.cos(golden * k)), round(cy + across * ring * Math.sin(golden * k)), round(middle + up * z));
  }
  return { kind: "garden", bulbs, storey };
}

/** What a terrace's railing is made of: bars and glass are seen through, a parapet is a low wall, slats are wood. */
function railingLook(railing: ResolvedRailing, floor: number): Pick<Solid, "material" | "sides" | "parts"> {
  const top = floor + railing.height;
  // Not a wall cut open to look in: plaster on top as well, where snow lies.
  if (railing.type === "SOLID") return { material: OUTSIDE_MATERIAL };
  if (railing.type === "OPEN") return { material: "railing" };
  if (railing.type === "GLASS") {
    return {
      material: "glass",
      parts: [
        { material: "glass", footprint: railing.outline, bottom: floor, top: top - HANDRAIL },
        { material: "metal", footprint: railing.outline, bottom: top - HANDRAIL, top }
      ]
    };
  }
  const [a, b, c, d] = railing.outline as [Point, Point, Point, Point];
  const between = (p: Point, q: Point, at: number): Point => ({ x: p.x + (q.x - p.x) * at, y: p.y + (q.y - p.y) * at });
  // Two rails through the slats, in the middle third of their depth.
  const rail = [between(a, d, 1 / 3), between(b, c, 1 / 3), between(b, c, 2 / 3), between(a, d, 2 / 3)];
  return {
    material: "wood",
    parts: [
      ...railingSlats(railing).map((footprint): Part => ({ material: "wood", footprint, bottom: floor, top })),
      ...[200, railing.height - 200 - HANDRAIL].map((up): Part => ({ material: "wood", footprint: rail, bottom: floor + up, top: floor + up + HANDRAIL }))
    ]
  };
}

/** Whether a plan stands above a plot's lawn: one with outside steps, which go down to it. */
const isRaised = (plan: ResolvedPlan): boolean => (plan.steps ?? []).length > 0;

/** A model raised `by` mm, its ground with it. Its storeys keep their heights above its own floor. */
function lifted(scene: Scene3D, by: number): Scene3D {
  const box = <T extends { bottom: number; top: number }>(value: T): T => ({ ...value, bottom: round(value.bottom + by), top: round(value.top + by) });
  const part = (value: Part): Part => ({ ...box(value), ...(value.plant ? { plant: { ...value.plant, z: value.plant.z + by } } : {}) });
  const high = (values: number[]): number[] => values.map((value, k) => (k % 3 === 2 ? round(value + by) : value));
  return {
    ...scene,
    ground: scene.ground + by,
    solids: scene.solids.map((solid) => ({
      ...box(solid),
      ...(solid.parts ? { parts: solid.parts.map(part) } : {}),
      ...(solid.open ? { open: solid.open.map(part) } : {}),
      ...(solid.grip ? { grip: box(solid.grip) } : {}),
      ...(solid.slope ? { slope: { ...solid.slope, heights: solid.slope.heights.map(([at, height]): [number, number] => [at, round(height + by)]) } } : {}),
      ...(solid.surfaces ? { surfaces: solid.surfaces.map((surface) => ({ ...surface, positions: high(surface.positions) })) } : {}),
      ...(solid.fire ? { fire: { flames: solid.fire.flames.map(part), light: { ...solid.fire.light, z: solid.fire.light.z + by } } } : {})
    })),
    lamps: scene.lamps.map((lamp) => ({ ...lamp, z: lamp.z + by })),
    glows: scene.glows.map((glow) => ({ ...glow, z: glow.z + by })),
    beams: scene.beams.map((beam) => ({ ...beam, z: beam.z + by })),
    mirrors: scene.mirrors.map(box),
    entrances: scene.entrances.map((entrance) => ({ ...entrance, z: entrance.z + by })),
    festive: scene.festive.map((string) => ({
      ...string,
      bulbs: high(string.bulbs),
      ...(string.garland ? { garland: { ...string.garland, path: high(string.garland.path) } } : {}),
      ...(string.star ? { star: { ...string.star, z: string.star.z + by } } : {})
    }))
  };
}

export function buildScene(plan: ResolvedPlan, options: SceneOptions = {}): Scene3D {
  return sceneOn(plan, options, GROUND_LEVEL);
}

/** The model of a plan whose land lies at `land`: round a house alone the open ground, on a plot the lawn, level with its floor. */
function sceneOn(plan: ResolvedPlan, options: SceneOptions, land: number): Scene3D {
  if (plan.diagnostics.some((diagnostic) => diagnostic.severity === "error")) throw new Error("Cannot build a 3D model of a plan with errors.");
  if (!plan.grid) throw new Error("Cannot build a 3D model of a plan without a grid.");
  const storeys = storeysOf(plan);
  const occupancy = storeys.map((storey) => occupancyOf(plan, storey.part));
  // The storey at the ground, after the basements: where the plot, the window light outside and the ways in are.
  const groundIndex = Math.max(0, storeys.findIndex((storey) => !storey.basement));
  const grid = plan.grid;
  const levels = [...storeys.map((storey) => storey.elevation), storeys.at(-1)!.elevation + storeys.at(-1)!.height];
  const solids: Solid[] = [];
  const lamps: Lamp[] = [];
  const beams: Beam[] = [];
  const mirrors: MirrorGlass[] = [];
  const festive: FestiveString[] = [];
  /** The ids of the wardrobes' leaves, whose swing is cut down to what is clear once every solid is in. */
  const swingLeaves: string[] = [];
  /** The undersides of stairs over rooms, by storey. */
  const lowOver = new Map<number, LowCeiling[]>();
  // Window light outside the first storey, before it is known whether a terrace or the ground is under it.
  const spills: Array<{ footprint: Point[]; storey: number; window: string; floor: number }> = [];
  const addSolid = (solid: Solid): void => {
    if (solid.top - solid.bottom > EPSILON && solid.footprint.length >= 3 && area(solid.footprint) > 1) {
      const clean = (list: Part[]): Part[] => list.filter((part) => part.top - part.bottom > EPSILON && part.footprint.length >= 3 && area(part.footprint) > 1)
        .map((part) => ({ ...part, footprint: tidy(part.footprint), bottom: round(part.bottom), top: round(part.top) }));
      solids.push({
        ...solid,
        footprint: tidy(solid.footprint),
        ...(solid.parts ? { parts: clean(solid.parts) } : {}),
        ...(solid.open ? { open: clean(solid.open) } : {}),
        ...(solid.fire ? { fire: { ...solid.fire, flames: clean(solid.fire.flames) } } : {}),
        ...(solid.grip ? { grip: { ...solid.grip, footprint: tidy(solid.grip.footprint) } } : {})
      });
    }
  };
  const add = addSolid;
  const inset = plan.defaults.innerThickness / 2;

  // Slabs: one at each level, the floor of the storey above it and the roof of any part of the storey below that has
  // no floor over it. Stairwells and voids are holes in it.
  for (let level = 0; level < levels.length; level += 1) {
    const L = levels[level]!;
    const upper = level < storeys.length ? occupancy[level]! : undefined;
    const lower = level > 0 ? occupancy[level - 1]! : undefined;
    // Where a basement just below the ground storey reaches past the house, the ground lies over it, not a roof.
    const buried = groundIndex > 0 && level === groundIndex;
    // Cells a half room's diagonal crosses, on either storey, are worked out piece by piece; the rest in rectangles.
    const split = new Set([upper, lower].flatMap((storey) => storey?.halves.flatMap((half) => half.cells) ?? []));
    const pieces: Array<{ key: SlabKey; rect: Point[] }> = cellRectangles<SlabKey>(plan, (i, j) => {
      if (split.has(`${i},${j}`)) return undefined;
      const above = upper?.cells.get(`${i},${j}`);
      const finish = upper?.finishes.get(`${i},${j}`);
      const lining = lower?.linings.get(`${i},${j}`);
      if (above) {
        const kind = above === "room" && finish ? `floor:${finish}` as SlabBase : slabAbove(above);
        return kind && linedUnder(kind, lining);
      }
      if (buried) return undefined;
      if (lower?.covered.has(`${i},${j}`)) return linedUnder("roof", "soffit");
      return roofed(lower?.cells.get(`${i},${j}`)) ? linedUnder("roof", lining) : undefined;
    });
    for (const cell of [...split].sort()) {
      const [i, j] = cell.split(",").map(Number) as [number, number];
      const rect = rectangle(grid.x[i]!, grid.y[j]!, grid.x[i + 1]!, grid.y[j + 1]!);
      const above = cellPieces(upper, cell, rect);
      for (const piece of above) {
        const kind = slabAbove(piece.kind);
        if (kind) pieces.push({ key: linedUnder(kind, lower?.linings.get(cell)), rect: piece.polygon });
      }
      // A roof over what the storey below has here, less whatever the storey above stands on.
      for (const piece of cellPieces(lower, cell, rect)) {
        if (buried || !roofed(piece.kind)) continue;
        let open = [piece.polygon];
        for (const cover of above) open = open.flatMap((polygon) => subtractConvex(polygon, cover.polygon));
        for (const polygon of open) pieces.push({ key: linedUnder("roof", piece.lining), rect: polygon });
      }
    }
    // A terrace's ground past its grid lines, flush with the outer walls' faces.
    if (level < storeys.length) {
      for (const terrace of storeys[level]!.part.terraces) {
        for (const piece of groundPastGrid(terrace)) pieces.push({ key: terraceKind(terrace), rect: piece });
      }
    }
    // The ceiling of a terrace under the house's roof reaches as far as its ground, over its posts and columns, less
    // what the storey above stands on out to its walls' faces.
    if (level > 0) {
      const reach = plan.defaults.outerThickness - inset;
      const above = level < storeys.length ? allSpaces(storeys[level]!.part).map(({ bounds }) => rectangle(bounds.minX - reach, bounds.minY - reach, bounds.maxX + reach, bounds.maxY + reach)) : [];
      for (const terrace of joinedTerraces(storeys[level - 1]!.part)) {
        let open = groundPastGrid(terrace);
        for (const cover of above) open = open.flatMap((polygon) => subtractConvex(polygon, cover));
        for (const piece of open) pieces.push({ key: linedUnder("roof", "soffit"), rect: piece });
      }
    }
    // A pool's water lies in a hole in the floor or terrace it stands on.
    const pools = level < storeys.length ? storeys[level]!.part.furniture.filter((item) => item.type === "POOL").map((item) => item.outline ?? item.footprint) : [];
    const slabs = pools.length === 0 ? pieces : pieces.flatMap((piece) => {
      if (piece.key.startsWith("roof")) return [piece];
      let open = [piece.rect];
      for (const pool of pools) open = open.flatMap((polygon) => subtractConvex(polygon, pool));
      return open.map((rect) => ({ key: piece.key, rect }));
    });
    slabs.forEach(({ key, rect }, index) => {
      const [base, lining] = key.split("|") as [SlabBase, Material | undefined];
      const [kind, finish] = base.split(":") as ["floor" | TerraceKind | "roof", Material | undefined];
      const roof = kind === "roof";
      add({
        id: `slab:${level}:${index}`,
        kind: roof ? "roof" : "slab",
        material: kind,
        ...(finish ? { finish } : {}),
        // A garden's ground is grass to its edges, as the plot's lawn is.
        ...(kind === "lawn" ? {} : { sides: OUTSIDE_MATERIAL }),
        under: lining ?? "ceiling",
        storey: roof ? level - 1 : level,
        ...(roof ? { ceiling: true } : {}),
        footprint: rect,
        bottom: L - SLAB_THICKNESS,
        top: L
      });
    });
    // Under each wall of the storey above, and over each wall of the storey below: the slab's edge, 1mm under the
    // floor and 1mm above the ceiling, so it never fights either surface.
    for (const [from, ceiling] of [[level, false], [level - 1, true]] as const) {
      const storey = storeys[from];
      if (!storey) continue;
      // A wall under a stair's flight ends there, below the stairwell.
      const walls = storey.part.walls.filter((wall) => wall.thickness > 0 && !storey.part.stairs.some((stair) => wallUnderFlight(stair, wall)));
      // Beside the floor a stair leaves free, the top of a wall may lie open to a void: it is plastered.
      const inside = walls.map((wall) => storey.part.stairs.some((stair) => wallInStair(stair, wall)));
      const crossed = walls.map((wall) => ceiling ? storey.part.stairs.flatMap((stair) => flightsAcross(stair, wall)) : []);
      [...walls.map((wall) => wallPoints(wall)), ...wallJoins(walls).map((join) => join.square)].flatMap((footprint, index) => (crossed[index] ?? [])
        .reduce((left, { minX, maxX, minY, maxY }) => left.flatMap((piece) => subtractConvex(piece, rectangle(minX, minY, maxX, maxY))), [footprint])
        .map((piece, part) => ({ footprint: piece, index, part }))).forEach(({ footprint, index, part }) => {
        const plaster = inside[index] === true;
        add({
          id: `slab:${level}:${ceiling ? "over" : "under"}:${index}${part > 0 ? `~${part}` : ""}`,
          kind: ceiling ? "roof" : "slab",
          material: plaster ? "inner-wall" : "roof",
          sides: plaster ? "inner-wall" : OUTSIDE_MATERIAL,
          // Seen where no wall is below: at the edge of a void, or over an opening up to the ceiling.
          under: "ceiling",
          storey: from,
          ...(ceiling ? { ceiling: true } : {}),
          footprint,
          bottom: L - SLAB_THICKNESS + 1,
          top: L - (buried ? OVER_WALLS : 1)
        });
      });
    }
    // The floor inside an L or C stair, and in front of a short flight, is floor on both storeys: on the upper one it is
    // not part of the stairwell.
    if (upper) {
      for (const stair of storeys[level]!.part.stairs) {
        if (stair.stair?.part !== "TOP") continue;
        // Less what a room or a void takes of it, and no sliver left beside their edge.
        const taken = takenCells(stair).map(({ bounds: { minX, maxX, minY, maxY } }) => rectangle(minX, minY, maxX, maxY));
        const floors = stairSteps(stair, inset).floors.flatMap((floor) => taken.reduce((left, cut) => left.flatMap((piece) => subtractConvex(piece, cut)), [floor]));
        floors.filter((piece) => taken.length === 0 || Math.min(...(["x", "y"] as const).map((axis) => Math.max(...piece.map((point) => point[axis])) - Math.min(...piece.map((point) => point[axis])))) >= SLIVER).forEach((footprint, n) => add({
          id: `stair:${stair.name}:floor${n > 0 ? `~${n}` : ""}`, kind: "slab", material: "floor", sides: OUTSIDE_MATERIAL, under: "ceiling", storey: level, footprint, bottom: L - SLAB_THICKNESS, top: L
        }));
      }
    }
  }

  groundOver(plan, OVER_PAST).forEach(({ outline, space }, index) => add({
    id: `ground:over:${index}`, kind: "slab", material: "lawn", under: liningOf(space.roomType) ?? "ceiling", storey: groundIndex,
    footprint: outline, bottom: GROUND_LEVEL - OVER_DROP, top: -OVER_DROP
  }));
  // On a plot the land is level with the house's floor, so there is no bank.
  if (land < -OVER_DROP) groundBank(plan, OVER_PAST, OVER_BANK).forEach((footprint, index) => {
    const corners = footprint.map((point, k) => [point.x, point.y, k < 2 ? -OVER_DROP : land] as const);
    const triangles = [corners[0]!, corners[3]!, corners[1]!, corners[1]!, corners[3]!, corners[2]!];
    add({
      id: `ground:bank:${index}`, kind: "slab", material: "lawn", storey: groundIndex, footprint: [...footprint].reverse(), bottom: GROUND_LEVEL, top: -OVER_DROP,
      surfaces: [{ material: "lawn", positions: triangles.flat().map(round) }]
    });
  });

  // Pitched roofs over the flat ones (roof.ts): a hipped roof unless the options say otherwise, on each part of a
  // storey with nothing above it, out past the walls to the eaves. Each is a roof over its storey, shown with the roof.
  // A part the skeleton cannot roof keeps its flat roof alone.
  let roofs: ReturnType<typeof buildRoofs> | undefined;
  try {
    roofs = options.roof === false ? undefined : buildRoofs(plan, { ...options.roof, placed: false });
  } catch {
    roofs = undefined;
  }
  roofs?.regions.forEach((region, index) => {
    const surfaces: Surface[] = region.surfaces.map((surface) => ({
      material: ROOF_MATERIALS[surface.material],
      positions: surface.positions.map(round),
      ...(TEXTURED_ALONG.has(surface.material) ? { uvs: surface.uvs.map((value) => Math.round(value * 1e4) / 1e4 + 0) } : {})
    }));
    const zs = surfaces.flatMap((surface) => surface.positions.filter((_, k) => k % 3 === 2));
    if (zs.length === 0) return;
    festive.push(...eavesLights(region, region.surfaces, region.storey));
    add({
      id: `roof:${region.storey}:${index}`,
      kind: "roof",
      material: "roof-tile",
      storey: region.storey,
      ceiling: true,
      footprint: region.eaves[0]!,
      ...(region.eaves.length > 1 ? { holes: region.eaves.slice(1) } : {}),
      bottom: Math.min(...zs),
      top: Math.max(...zs),
      surfaces
    });
  });

  // The roofs over carports and covered terraces (ROOF OVER), with their heights (core terraceRoofs()).
  const coverShapes = terraceRoofs(plan);

  storeys.forEach((storey, index) => {
    const L = storey.elevation;
    const top = levels[index + 1]! - SLAB_THICKNESS;
    const usual = openingHeights(storey.height, storey.basement === true);
    const part = storey.part;
    const openings = part.openings;
    // Where rooms take the floor under a stair it is over them: a door there is made as low as it has to be.
    const ceilings = lowCeilings(part);
    if (ceilings.length > 0) lowOver.set(index, ceilings);
    const headsOf = (opening: ResolvedOpening): typeof usual => {
      // Beside a stair or a void an opening goes up to the ceiling.
      const own = opensToCeiling(part, opening) ? { ...usual, opening: usual.ceiling } : usual;
      const over = ceilings.length > 0 ? lowestOver(ceilings, openingOutline(opening)) : undefined;
      if (!over) return own;
      const head = Math.max(600, Math.floor((over.height - DOOR_UNDER_STAIR) / 10) * 10);
      return { ...own, door: Math.min(own.door, head), opening: Math.min(own.opening, head) };
    };
    const add = (solid: Solid): void => addSolid(ceilings.length > 0 && solid.kind === "furniture" ? fitUnder(solid, ceilings, L) : solid);
    /** A stair's surfaces, whose heights are above this storey's floor, in the model's. */
    const raised = (surfaces: Surface[]): Surface[] => surfaces.map((surface) => ({ ...surface, positions: surface.positions.map((value, at) => round(at % 3 === 2 ? value + L : value)) }));
    const flights = part.stairs.filter((stair) => stair.stair?.part === "BOTTOM").map((stair) => {
      const { steps, foot } = stairSteps(stair, inset);
      return { stair, pieces: steps.map((step, k) => stepPieces(stair, step, stair.stair!.rise / stair.stair!.risers * (k + 1), steps[k - 1]?.outline ?? foot)) };
    });
    const overRooms = flights.filter(({ stair }) => stair.under).map(({ stair, pieces }) => ({ stair, pieces: pieces.flat() }));

    // A lamp for each room, under the ceiling in the middle of its largest part, reaching its far corners and a little more.
    const compounds = new Map<string, typeof part.rooms>();
    for (const room of part.rooms) {
      if (room.type !== "ROOM") continue;
      compounds.set(room.compound, [...(compounds.get(room.compound) ?? []), room]);
    }
    for (const [name, rooms] of [...compounds.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      const largest = rooms.reduce((best, room) => (room.area > best.area ? room : best));
      const minX = Math.min(...rooms.map((room) => room.bounds.minX));
      const maxX = Math.max(...rooms.map((room) => room.bounds.maxX));
      const minY = Math.min(...rooms.map((room) => room.bounds.minY));
      const maxY = Math.max(...rooms.map((room) => room.bounds.maxY));
      // A column in the middle of the room would swallow the lamp: it hangs beside it.
      const centre = { x: (largest.bounds.minX + largest.bounds.maxX) / 2, y: (largest.bounds.minY + largest.bounds.maxY) / 2 };
      const lowest = lowestOver(ceilings, rectangle(centre.x - 50, centre.y - 50, centre.x + 50, centre.y + 50));
      const column = part.columns?.find(({ centre: at, width, depth }) => Math.abs(at.x - centre.x) < width / 2 + LAMP_CLEAR && Math.abs(at.y - centre.y) < depth / 2 + LAMP_CLEAR);
      if (column) centre.x = column.centre.x + column.width / 2 + LAMP_CLEAR;
      for (const { footprint } of (part.partitions ?? []).filter((partition) => !partition.outside)) {
        const [xs, ys] = [footprint.map(({ x }) => x), footprint.map(({ y }) => y)];
        const [x0, x1, y0, y1] = [Math.min(...xs) - LAMP_CLEAR, Math.max(...xs) + LAMP_CLEAR, Math.min(...ys) - LAMP_CLEAR, Math.max(...ys) + LAMP_CLEAR];
        if (centre.x <= x0 || centre.x >= x1 || centre.y <= y0 || centre.y >= y1) continue;
        if (x1 - x0 <= y1 - y0) centre.x = x1;
        else centre.y = y1;
      }
      lamps.push({
        x: round(centre.x),
        y: round(centre.y),
        z: round(Math.min(top, L + (lowest?.height ?? Infinity)) - LAMP_DROP),
        reach: round(Math.hypot(maxX - minX, maxY - minY) / 2 + 1500),
        storey: index,
        room: name
      });
    }

    // Along every open side of a stair a railing runs up its steps: beside a void in the floor above, between the
    // flights and beside the floor the stair keeps, and beside an opening in its walls, but where an opening to a room
    // under it has one already.
    for (const { stair } of flights) {
      const above = storeys[index + 1]?.part;
      const well = above?.stairs.find((candidate) => candidate.name === stair.name && candidate.stair?.part === "TOP");
      const { steps } = stairSteps(stair, inset);
      const taken = openings.flatMap((opening) => stepRailings(part, opening)).map(({ outline }) => outline);
      let count = 0;
      const rail = (outline: Point[], limit?: (point: Point) => number): void => {
        const pieces = taken.reduce((left, cut) => left.flatMap((piece) => subtractConvex(piece, cut)), [outline]);
        for (const piece of pieces.flatMap((free) => stepRailingPieces(stair, free, steps, limit))) {
          add({ id: `stair:${stair.name}:railing~${count}`, kind: "railing", material: "railing", storey: index, footprint: piece.footprint, bottom: L + piece.bottom, top: L + piece.top, surfaces: raised(piece.surfaces!) });
          count += 1;
        }
        taken.push(outline);
      };
      // Over another stair's well there may be a void beside the steps on this storey too: one railing for both.
      if (above && well) for (const outline of [...voidRailings(above, well), ...stair.stacked ? voidRailings(part, stair) : []]) rail(outline);
      for (const { outline, opening, ceiling, under } of flightRailings(part, stair, above)) {
        const closed = Math.min(opening ? headsOf(opening).opening : Infinity, ceiling ? top - L : Infinity);
        rail(outline, (point) => Math.min(closed, under ? stairUndersideAt(under, point) : Infinity));
      }
    }

    // Walls, cut where openings pass through them: below a window's sill and above every head the wall goes on.
    const walls = part.walls.filter((wall) => wall.thickness > 0);
    // Where walls meet, a join fills the corner. The walls run into it, so they are cut back to its edge: two tops in
    // one plane would fight in the shadow map and show the junction darker than the walls.
    const joins = wallJoins(walls);
    // In a corner open from every side nothing stands: the walls are cut back to it all the same.
    const corners = openCorners(part);
    const filled = joins.filter((join) => !corners.some(({ at }) => inside(at, join.square)));
    // An outer wall's render shows only on its faces outdoors; the rest are painted inside, as the inner walls are.
    const faces = outerFaces(walls);
    // The faces that look into a sauna are lined with boards; the other side of the same wall keeps its own finish.
    const lining = linedFaces(part.rooms);
    walls.forEach((wall, wallIndex) => {
      // Every wall's top is one colour, dark like the walls of the drawing, so walls running into each other show no seam.
      const sides: Material = wall.type === "OUTER" ? "outer-wall" : "inner-wall";
      const high = direction(wall).length;
      let cursor = 0;
      const piece = (suffix: string, from: number, to: number, bottom: number, height: number): void => {
        let footprints = [wallSlice(wall, from, to)];
        for (const { square } of [...joins, ...corners]) footprints = footprints.flatMap((footprint) => subtractConvex(footprint, square));
        const cut = footprints.flatMap((footprint) => overRooms.length > 0 ? wallUnder(overRooms, footprint, height - L, inset).map((piece) => ({ ...piece, top: piece.top + L })) : [{ footprint, top: height }]);
        cut.filter((piece) => piece.top > bottom).forEach(({ footprint, top: end }, part) => {
          // A head's underside is the plaster of the opening, not the cut.
          add({ id: `wall:${storey.name ?? ""}:${wallIndex}${suffix}${part > 0 ? `~${part}` : ""}`, kind: "wall", material: end < height ? "inner-wall" : "wall-top", sides, ...faces(sides, footprint), ...lining(footprint), ...(bottom > L ? { under: "inner-wall" as Material } : {}), storey: index, footprint, bottom, top: end });
        });
      };
      // A door set into a window is cut through by it: the window's head is over it, and no wall stands under it.
      for (const [cut, { from, to, opening }] of openingsIn(wall, openings.filter((candidate) => candidate.inWindow === undefined)).entries()) {
        if (from > cursor + EPSILON) piece(`:${cut}`, cursor, from, L, top);
        if (opening.type === "WINDOW" && !opening.tall) {
          const heights = headsOf(opening);
          if (opening.doors) {
            glassSpans(opening).forEach((span, k) => {
              const [low, high] = spanAlong(wall, stretch(opening, span))!;
              if (Math.min(to, high) - Math.max(from, low) > EPSILON) piece(`:${cut}:sill${k > 0 ? `~${k}` : ""}`, Math.max(from, low), Math.min(to, high), L, L + heights.sill);
            });
          } else piece(`:${cut}:sill`, from, to, L, L + heights.sill);
        }
        // Beside a stair's steps nothing stands: the opening goes up to the flight over it.
        if (opening.edge) {
          cursor = Math.max(cursor, to);
          continue;
        }
        const heights = headsOf(opening);
        const head = opening.type === "WINDOW" ? windowGlass(opening, heights).head : opening.type === "DOOR" ? heights.door : heights.opening;
        piece(`:${cut}:head`, from, to, L + head, top);
        cursor = Math.max(cursor, to);
      }
      if (high > cursor + EPSILON) piece(":end", cursor, high, L, top);
    });
    filled.forEach((join, joinIndex) => {
      const sides: Material = join.outer ? "outer-wall" : "inner-wall";
      const pieces = overRooms.length > 0 ? wallUnder(overRooms, join.square, top - L, inset) : [{ footprint: join.square, top: top - L }];
      pieces.forEach((piece, k) => {
        const { footprint } = piece;
        add({ id: `wall:${storey.name ?? ""}:join:${joinIndex}${k > 0 ? `~${k}` : ""}`, kind: "wall", material: L + piece.top < top ? "inner-wall" : "wall-top", sides, ...faces(sides, footprint), ...lining(footprint), storey: index, footprint, bottom: L, top: L + piece.top });
      });
    });

    // Columns, floor to ceiling. Only what stands clear of the walls is drawn, so a column in a wall shows no seam.
    const solidHere = [...walls.map((wall) => wallPoints(wall)), ...filled.map((join) => join.square)];
    for (const column of part.columns ?? []) {
      const crossed = (space: ResolvedRoom): boolean => space.x[0] <= column.x && column.x <= space.x[1] && space.y[0] <= column.y && column.y <= space.y[1];
      const within = (space: ResolvedRoom): boolean => space.x[0] < column.x && column.x < space.x[1] && space.y[0] < column.y && column.y < space.y[1];
      const indoors = part.rooms.some(crossed) || part.stairs.some(crossed) || part.voids.some(crossed);
      // In a double-height room it goes on through the void above, past where a ceiling would be.
      const open = storeys[index + 1]?.part.voids.some(within);
      const roof = roofOver(part, coverShapes, index, column);
      let footprints = [column.outline];
      for (const solid of solidHere) footprints = footprints.flatMap((footprint) => subtractConvex(footprint, solid));
      footprints.filter((footprint) => area(footprint) > 100).forEach((footprint, piece) => {
        const name = `${storey.name ?? ""}:${column.x}:${column.y}${piece > 0 ? `~${piece}` : ""}`;
        const sides: Material = indoors ? "inner-wall" : "outer-wall";
        add({ id: `column:${name}`, kind: "post", material: "wall-top", sides, storey: index, footprint, bottom: L, top: roof?.low ?? (open ? levels[index + 1]! : top) });
        if (!roof) return;
        // Under a sloping roof its head is cut to the slope, so no gap is left over its inner side.
        const head = columnHead(footprint, roof.low, roof.regions);
        const high = Math.max(roof.low, ...head.top.filter((_, k) => k % 3 === 2));
        if (high - roof.low < 1) return;
        add({ id: `column-head:${name}`, kind: "post", material: "wall-top", sides, storey: index, footprint, bottom: roof.low, top: high, surfaces: [{ material: sides, positions: head.sides }, { material: "wall-top", positions: head.top }] });
      });
    }

    // Chimneys and vent channels: on each storey they pass, what stands clear of the walls, floor to ceiling. Their
    // stacks over the roof are added once every storey is in.
    for (const shaft of part.shafts ?? []) {
      let footprints = [shaft.footprint];
      for (const solid of solidHere) footprints = footprints.flatMap((footprint) => subtractConvex(footprint, solid));
      footprints.filter((footprint) => area(footprint) > 100).forEach((footprint, piece) => {
        add({ id: `${shaftId(shaft)}:${storey.name ?? ""}${piece > 0 ? `~${piece}` : ""}`, kind: "post", material: "wall-top", sides: "inner-wall", storey: index, footprint, bottom: L, top });
      });
    }

    // Partitions: walls inside a room, floor to ceiling or as high as they are written. Glass is seen through, and light
    // comes between slats and over a low wall. On a terrace each part reaches what is over it.
    for (const partition of part.partitions ?? []) {
      if (partition.outside) {
        const over = storeys[index + 1]?.part;
        overTerrace(partition, part, over, coverShapes.filter((shape) => shape.storey === index), plan.defaults.outerThickness - inset).forEach(({ footprint, regions, low: under }, piece) => {
          const written = L + (partition.height ?? Infinity);
          const low = Math.min(under ?? top, written, regions === undefined ? L + (partition.height ?? OUTSIDE_WALL_HEIGHT) : Infinity);
          const place = { id: `partition@${partition.location.line}:outside:${piece}`, kind: "post" as const, storey: index, footprint, bottom: L, top: low };
          const slats = partition.type === "SLATS" ? partitionSlats(partition).map((slat) => clipConvex(anticlockwise(slat), anticlockwise(footprint))).filter((slat) => area(slat) > 1) : [];
          const sides: Material = partition.type === "GLASS" ? "glass" : partition.type === "SLATS" ? "wood" : "outer-wall";
          if (partition.type === "GLASS") add({ ...place, material: "glass" });
          else if (partition.type === "SLATS") add({ ...place, material: "wood", parts: slats.map((slat) => ({ material: "wood", footprint: slat, bottom: L, top: low })) });
          else add({ ...place, material: low < top - 1 ? "outer-wall" : "wall-top", sides });
          // Under a sloping roof its head is cut to the slope, as a column's is.
          if (!regions?.length || written <= low) return;
          const heads = (partition.type === "SLATS" ? slats : [footprint]).map((shape) => columnHead(shape, low, regions));
          const high = Math.max(low, ...heads.flatMap(({ top: points }) => points.filter((_, n) => n % 3 === 2)));
          if (high - low < 1) return;
          add({ id: `partition@${partition.location.line}:outside:${piece}:head`, kind: "post", material: sides, storey: index, footprint, bottom: low, top: high, surfaces: heads.flatMap((head) => [{ material: sides, positions: head.sides }, { material: sides, positions: head.top }]) });
        });
        continue;
      }
      const under = Math.min(top, L + (lowestOver(ceilings, partition.footprint)?.height ?? Infinity));
      const high = Math.min(under, L + (partition.height ?? Infinity));
      const place = { id: `partition@${partition.location.line}`, kind: "post" as const, storey: index, footprint: partition.footprint, bottom: L, top: high };
      if (partition.type === "GLASS") add({ ...place, material: "glass" });
      else if (partition.type === "SLATS") add({ ...place, material: "wood", parts: partitionSlats(partition).map((footprint) => ({ material: "wood", footprint, bottom: L, top: high })) });
      else add({ ...place, material: high < top - 1 ? "inner-wall" : "wall-top", sides: "inner-wall" });
    }

    // Windows as glass in the middle of the wall; doors closed, their leaf between two jambs.
    for (const opening of openings) {
      if (opening.inferred) continue;
      const heights = headsOf(opening);
      const frame = openingFrame(opening);
      const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
      const middle = (opening.faces.inside - opening.faces.outside) / 2;
      const thickness = Math.max(opening.faces.inside + opening.faces.outside, 2 * DOOR_LEAF_THICKNESS);
      const line = `@${opening.location.line}`;
      const part = (material: Material, a0: number, a1: number, d0: number, d1: number, z0: number, z1: number, form?: Form): Part =>
        ({ material, footprint: frame(a0, a1, d0, d1), bottom: L + z0, top: L + z1, ...(form ? { form } : {}) });
      // A doorless opening over a drop, onto a void or beside a stairwell, has a railing across it in its wall.
      railingOutlines(storey.part, opening, corners).forEach((footprint, k) => {
        add({ id: `opening${line}:railing${k > 0 ? `~${k}` : ""}`, kind: "railing", material: "railing", storey: index, footprint, bottom: L, top: L + RAILING_HEIGHT });
      });
      // Beside a stair's steps, where the wall is taken away, one runs along them, tread by tread.
      stepRailings(storey.part, opening).flatMap(({ stair, outline }) => stepRailingPieces(stair, outline, stairSteps(stair, inset).steps)).forEach((piece, k) => {
        add({ id: `opening${line}:railing${k > 0 ? `~${k}` : ""}`, kind: "railing", material: "railing", storey: index, footprint: piece.footprint, bottom: L + piece.bottom, top: L + piece.top, surfaces: raised(piece.surfaces!) });
      });
      if (opening.overhead) {
        // A garage door (sectional, roller or tilt) shown shut: one panel across the opening at its inside face, in
        // sections of a sectional door, slats of a roller door, or one sheet with ribs for a tilting door.
        const face = opening.faces.inside;
        const pitch = opening.overhead === "ROLLER" ? 100 : opening.overhead === "SECTIONAL" ? heights.door / Math.max(4, Math.round(heights.door / 550)) : 0;
        const parts: Part[] = [];
        if (pitch > 0) {
          for (let z = 0; z < heights.door - 1; z += pitch) parts.push(part("lacquer", 0, width, face - GARAGE_DOOR_PANEL, face, z + 3, Math.min(heights.door, z + pitch) - 3, { shape: "rounded", radius: 3 }));
          // A dark core in the middle shows through the joints between sections.
          parts.push(part("dark", 0, width, face - GARAGE_DOOR_PANEL / 2 - 3, face - GARAGE_DOOR_PANEL / 2 + 3, 0, heights.door));
        } else {
          parts.push(part("lacquer", 0, width, face - GARAGE_DOOR_PANEL, face, 0, heights.door));
          const ribs = Math.max(4, Math.round(width / 250));
          for (let k = 1; k < ribs; k += 1) parts.push(part("lacquer", width * k / ribs - 15, width * k / ribs + 15, face - GARAGE_DOOR_PANEL - 15, face - GARAGE_DOOR_PANEL, 40, heights.door - 40));
        }
        // Open, a roller door is a drum under its head; a sectional or tilting door lies flat under the ceiling inside.
        const open = opening.overhead === "ROLLER"
          ? [part("lacquer", 0, width, face - GARAGE_DOOR_PANEL, face + GARAGE_DOOR_DRUM, heights.door, heights.door + GARAGE_DOOR_DRUM + GARAGE_DOOR_PANEL, { shape: "roller" })]
          : [part("lacquer", 0, width, face, face + heights.door, heights.door + 20, heights.door + 20 + GARAGE_DOOR_PANEL)];
        add({
          id: `door${line}`, kind: "door", material: "door", storey: index, footprint: frame(0, width, face - GARAGE_DOOR_PANEL, face), bottom: L, top: L + heights.door, parts, open,
          grip: { footprint: frame(0, width, face - GARAGE_DOOR_PANEL - 30, face), bottom: L, top: L + heights.door }
        });
      } else if (opening.type === "WINDOW") {
        const glass = windowGlass(opening, heights);
        // Filled by its doors, it has glass only over them, if any.
        const filled = opening.doors !== undefined && glassSpans(opening).length === 0;
        const fanlight = opening.doors !== undefined && glass.head - heights.door >= MIN_FANLIGHT;
        if (index === groundIndex && (!filled || fanlight)) spills.push({ footprint: frame(width + GLOW_SPREAD, -GLOW_SPREAD, -opening.faces.outside - 20, -opening.faces.outside - 20 - GLOW_DEPTH), storey: index, window: `window${line}${filled ? ":over" : ""}`, floor: L });
        {
          const pane = (suffix: string, span: [number, number], sill: number, head: number): void =>
            add({ id: `window${line}${suffix}`, kind: "window", material: "glass", storey: index, footprint: frame(span[0], span[1], middle - 12, middle + 12), bottom: L + sill, top: L + head, parts: windowParts(part, span, middle, opening.faces, { sill, head }, suffix === ":over" ? { over: opening.doors! } : { ends: [span[0] <= 1, span[1] >= width - 1] }) });
          if (!opening.doors) pane("", [0, width], glass.sill, glass.head);
          else {
            // Beside the doors set into it, the glass as high as they are; over them, when it is higher, a row of its own.
            const over = fanlight ? heights.door : glass.head;
            glassSpans(opening).forEach((span, k) => pane(k > 0 ? `~${k}` : "", span, glass.sill, over));
            if (over < glass.head) pane(":over", [0, width], over, glass.head);
          }
        }
        if (opening.curtains) {
          // The curtains hang in the floor the plan gives them: their span along the opening, from the inside face.
          const { along } = direction(opening);
          const spans = opening.curtains.map((point) => (point.x - opening.start.x) * along.x + (point.y - opening.start.y) * along.y);
          const low = Math.min(...spans);
          const high = Math.max(...spans);
          const face = opening.faces.inside;
          const at = (a: number, d: number): Point => frame(a, a, d, d)[0]!;
          const curtains = curtainParts(part, at, L, width, { low, high }, face, { head: glass.head, ceiling: top - L });
          add({ id: `curtains${line}:rod`, kind: "curtain", material: "dark", storey: index, footprint: frame(low, high, face, face + CURTAIN_DEPTH), bottom: L + curtains.rod.bottom, top: L + curtains.rod.top, parts: curtains.rod.parts });
          curtains.stacks.forEach((stack) => {
            add({ id: `curtains${line}:${stack.side}`, kind: "curtain", material: "linen", storey: index, footprint: frame(stack.a0, stack.a1, face, face + CURTAIN_DEPTH), bottom: L + stack.bottom, top: L + stack.top, parts: stack.parts });
          });
        }
        // A tall window above the first storey with no floor outside it has a guard
        // across it outside, as high as a balcony's: a Juliet balcony.
        if (opening.tall && index > groundIndex) {
          const inward = openingInward(opening);
          const out = opening.faces.outside + 300;
          const probe = { x: (opening.start.x + opening.end.x) / 2 - inward.x * out, y: (opening.start.y + opening.end.y) / 2 - inward.y * out };
          if (!allSpaces(storey.part).some((space) => space.type !== "VOID" && spaceContains(space, probe))) {
            add({ id: `window${line}:guard`, kind: "railing", material: "railing", storey: index, footprint: frame(0, width, -opening.faces.outside - 45, -opening.faces.outside - 5), bottom: L, top: L + RAILING_HEIGHT });
          }
        }
      } else if (opening.type === "DOOR") {
        // The frame lines the reveal: a jamb each side and a head over the leaf, the wall's full thickness. A casing
        // covers the joint between frame and wall on each cased face, leaving a little of the frame showing. The jambs'
        // blocks stay the frame alone, so walking past a door meets what it met before; the casing is drawn as parts.
        const jamb = doorFrame(width);
        // Set into a window, its frame is the window's, as deep as that, and no casing laps the glass beside it.
        const deep = opening.inWindow === undefined ? thickness : Math.min(thickness, WINDOW_FRAME_DEPTH);
        const d0 = middle - deep / 2;
        const d1 = middle + deep / 2;
        const reveal = Math.min(CASING_REVEAL, jamb / 2);
        const spring = heights.door - jamb + reveal;
        const cased = opening.inWindow === undefined ? casedFaces(opening, walls) : [];
        const obstacles = [...walls.map((wall) => wallPoints(wall)), ...filled.map((join) => join.square)];
        const trim = (a0: number, a1: number, z0: number, z1: number): Part[] => casing(frame, opening.faces, cased, obstacles, L, a0, a1, z0, Math.min(z1, top - L));
        add({
          id: `door${line}:jamb:0`, kind: "door", material: "frame", storey: index, footprint: frame(0, jamb, d0, d1), bottom: L, top: L + heights.door,
          parts: [part("frame", 0, jamb, d0, d1, 0, heights.door), ...trim(jamb - reveal - CASING_WIDTH, jamb - reveal, 0, spring)]
        });
        add({
          id: `door${line}:jamb:1`, kind: "door", material: "frame", storey: index, footprint: frame(width - jamb, width, d0, d1), bottom: L, top: L + heights.door,
          parts: [part("frame", width - jamb, width, d0, d1, 0, heights.door), ...trim(width - jamb + reveal, width - jamb + reveal + CASING_WIDTH, 0, spring)]
        });
        add({
          id: `door${line}:head`, kind: "door", material: "frame", storey: index, footprint: frame(jamb, width - jamb, d0, d1), bottom: L + heights.door - jamb, top: L + heights.door,
          parts: [part("frame", jamb, width - jamb, d0, d1, heights.door - jamb, heights.door), ...trim(jamb - reveal - CASING_WIDTH, width - jamb + reveal + CASING_WIDTH, spring, spring + CASING_WIDTH)]
        });
        const window = opening.inWindow === undefined ? undefined : openings.find((candidate) => candidate.type === "WINDOW" && candidate.location.line === opening.inWindow);
        if (window?.ceiling) {
          // Too little glass over the door to glaze: its frame runs up to the ceiling.
          const rise = windowGlass(window, heights).head - heights.door;
          if (rise > 0 && rise < MIN_FANLIGHT) add({ id: `door${line}:over`, kind: "door", material: "frame", storey: index, footprint: frame(0, width, d0, d1), bottom: L + heights.door, top: L + heights.door + rise });
        }
        // A door over a drop has a guard across it outside, as a tall window has: the window's own, when it is in one.
        if (opening.drop && !window?.tall) {
          add({ id: `door${line}:guard`, kind: "railing", material: "railing", storey: index, footprint: frame(0, width, -opening.faces.outside - 45, -opening.faces.outside - 5), bottom: L, top: L + RAILING_HEIGHT });
        }
        // The house's light falls out through a glass door as through a window; one in a window shares the window's, unless
        // it fills the window.
        const shares = window !== undefined && (glassSpans(window).length > 0 || windowGlass(window, heights).head - heights.door >= MIN_FANLIGHT);
        if (opening.glass && index === groundIndex && !shares) {
          const { inside: near, outside: far } = opening.faces;
          const inward = openingInward(opening);
          const indoors = (d: number): boolean => allSpaces(storey.part).some((space) => space.type !== "TERRACE" && spaceContains(space, { x: (opening.start.x + opening.end.x) / 2 + inward.x * d, y: (opening.start.y + opening.end.y) / 2 + inward.y * d }));
          const [front, back] = [indoors(near + 300), indoors(-far - 300)];
          if (front && !back) spills.push({ footprint: frame(width + GLOW_SPREAD, -GLOW_SPREAD, -far - 20, -far - 20 - GLOW_DEPTH), storey: index, window: `door${line}`, floor: L });
          else if (back && !front) spills.push({ footprint: frame(-GLOW_SPREAD, width + GLOW_SPREAD, near + 20, near + 20 + GLOW_DEPTH), storey: index, window: `door${line}`, floor: L });
        }
        if (opening.slide) {
          for (const solid of slidingDoor(opening, part, frame, jamb, heights.door, top - L, L, `door${line}`)) add({ ...solid, storey: index });
          continue;
        }
        // The leaf, or each leaf of a pair, and a lever handle on each face at the end away from the hinges.
        const leaf = DOOR_LEAF_THICKNESS / 2;
        const leaves = openingLeaves(opening);
        const { along } = direction(opening);
        const opensTo = opening.swing === "OUTWARD" ? -1 : 1;
        leaves.forEach((hung, k) => {
          const hingeAtEnd = hung.closed.x * along.x + hung.closed.y * along.y < 0;
          const [a0, a1] = hingeAtEnd ? [width - jamb - hung.width, width - jamb] : [jamb, jamb + hung.width];
          // A lever stands on the leaf 70mm in from its edge; on a glass one, in the middle of its frame.
          const grasp = opening.glass ? Math.min(GLASS_LEAF_BAR, hung.width / 5) / 2 : 70;
          const handle = hingeAtEnd ? a0 + grasp : a1 - grasp;
          const toward = hingeAtEnd ? 1 : -1;
          const parts: Part[] = opening.glass
            ? glassLeaf(part, [a0, a1], [middle - leaf, middle + leaf], [0, heights.door - jamb])
            : [part("door", a0, a1, middle - leaf, middle + leaf, 0, heights.door - jamb, { shape: "rounded", radius: 4 })];
          for (const side of [-1, 1]) {
            const near = middle + side * leaf;
            const far = middle + side * (leaf + 12);
            const lever = middle + side * (leaf + 50);
            parts.push(part("metal", handle - 28, handle + 28, Math.min(near, far), Math.max(near, far), HANDLE_HEIGHT - 28, HANDLE_HEIGHT + 28, { shape: "rounded", radius: 5 }));
            parts.push(part("metal", Math.min(handle, handle + toward * 130), Math.max(handle, handle + toward * 130), Math.min(far, lever), Math.max(far, lever), HANDLE_HEIGHT - 10, HANDLE_HEIGHT + 10, { shape: "rounded", radius: 8 }));
          }
          // Open, the leaf and its handles turn a quarter turn about the hinge edge of the leaf's face on the side it
          // opens to, so the leaf stands square to the wall beside the hinge jamb.
          const [pivot] = frame(hingeAtEnd ? width - jamb : jamb, 0, middle + opensTo * leaf, 0);
          const angle = Math.atan2(hung.closed.x * hung.open.y - hung.closed.y * hung.open.x, hung.closed.x * hung.open.x + hung.closed.y * hung.open.y);
          const open = parts.map((piece) => ({ ...piece, footprint: piece.footprint.map((point) => turn(point, pivot!, angle)) }));
          // A click takes hold of the handles anywhere within HANDLE_GRIP of them, on either face.
          const reach = leaf + 50 + HANDLE_GRIP;
          const grip = {
            footprint: frame(Math.min(handle - 28, handle + toward * 130) - HANDLE_GRIP, Math.max(handle + 28, handle + toward * 130) + HANDLE_GRIP, middle - reach, middle + reach),
            bottom: L + HANDLE_HEIGHT - 28 - HANDLE_GRIP,
            top: L + HANDLE_HEIGHT + 28 + HANDLE_GRIP
          };
          add({ id: `door${line}${leaves.length > 1 ? `:leaf:${k}` : ""}`, kind: "door", material: "door", storey: index, footprint: frame(a0, a1, middle - leaf, middle + leaf), bottom: L, top: L + heights.door - jamb, parts, open, hinge: { pivot: pivot!, angle }, grip });
        });
      }
    }

    // Outside steps, on the ground: each tread a block as high as it stands, in equal rises from the ground up to the
    // floor, and a door's landing level with it.
    (part.steps ?? []).forEach((steps, n) => {
      const id = `steps@${steps.location.line}:${n}`;
      const rise = -GROUND_LEVEL / (steps.treads.length + 1);
      const block = (name: string, footprint: Point[], top: number): void => add({ id: `${id}:${name}`, kind: "slab", material: "terrace", storey: index, footprint, bottom: L + GROUND_LEVEL, top });
      if (steps.landing) block("landing", steps.landing, L);
      steps.treads.forEach((tread, k) => block(`${steps.treads.length - k}`, tread, round(L - (k + 1) * rise)));
    });

    // What the plan writes along the edges of its terraces, on any storey.
    (part.railings ?? []).forEach((railing, n) => add({
      id: `railing@${railing.location.line}:${n}`, kind: "railing", storey: index, footprint: railing.outline, bottom: L, top: L + railing.height, ...railingLook(railing, L)
    }));

    // Balconies: a guard on the open edges of a terrace above the ground storey, where the plan writes no railing.
    if (index > groundIndex) {
      // Along the edges of its ground that face the open or a walkway, past its grid lines where the outer walls'
      // faces are. The ground lies on the left of each edge (outlines run anticlockwise).
      for (const terrace of part.terraces) {
        if (terrace.terraceType === "CARPORT") continue;
        (terrace.outline?.edges ?? []).forEach((edge, edgeIndex) => {
          if (edge.beyond !== "OUTSIDE" && edge.beyond !== "WALKWAY") return;
          const alongX = horizontal(edge);
          const low = Math.min(alongX ? edge.start.x : edge.start.y, alongX ? edge.end.x : edge.end.y);
          const high = Math.max(alongX ? edge.start.x : edge.start.y, alongX ? edge.end.x : edge.end.y);
          const fixed = alongX ? edge.start.y : edge.start.x;
          // A post or column between two railings, or at the end of one, leaves no gap to guard.
          const written = (part.railings ?? [])
            .filter((railing) => horizontal(railing) === alongX && Math.abs((alongX ? railing.start.y : railing.start.x) - fixed) < 1)
            .map(({ start, end }) => alongX ? [start.x, end.x] : [start.y, end.y])
            .map(([a, b]) => [Math.min(a!, b!) - GUARD_GAP / 2, Math.max(a!, b!) + GUARD_GAP / 2] as const);
          const spans = written.reduce<Array<[number, number]>>((open, [from, to]) => open.flatMap(([a, b]): Array<[number, number]> => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]]))
            .filter(([a, b]) => b - a > EPSILON), [[low, high]]).filter(([a, b]) => written.length === 0 || b - a > GUARD_GAP / 2)
            .map(([a, b]): [number, number] => [a === low ? a : a - GUARD_GAP / 2, b === high ? b : b + GUARD_GAP / 2]);
          const into = alongX ? Math.sign(edge.end.x - edge.start.x) : -Math.sign(edge.end.y - edge.start.y);
          const near = fixed + into * 5;
          const far = fixed + into * 45;
          // A wall as high as the guard stands in its place.
          const walls = (part.partitions ?? []).filter((wall) => wall.outside && (wall.height ?? Infinity) >= RAILING_HEIGHT).map(partitionBox)
            .filter((box) => { const [a, b] = alongX ? [box.minY, box.maxY] : [box.minX, box.maxX]; return a < Math.max(near, far) && b > Math.min(near, far); })
            .map((box): [number, number] => alongX ? [box.minX, box.maxX] : [box.minY, box.maxY]);
          const guarded = walls.reduce<Array<[number, number]>>((open, [from, to]) => open.flatMap(([a, b]): Array<[number, number]> => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]])).filter(([a, b]) => b - a > EPSILON), spans);
          guarded.forEach(([from, to], k) => {
            const footprint = alongX ? rectangle(from, Math.min(near, far), to, Math.max(near, far)) : rectangle(Math.min(near, far), from, Math.max(near, far), to);
            add({ id: `railing:${storey.name ?? ""}:${terrace.name}:${edgeIndex}${k > 0 ? `~${k}` : ""}`, kind: "railing", material: "railing", storey: index, footprint, bottom: L, top: L + RAILING_HEIGHT });
          });
        });
      }
    }

    // Carports and covered terraces: a roof over the whole compound, on posts along its open edges. A flat roof is a
    // slab over the ground, which reaches past its grid lines as the outer walls do; a pitched one slopes up from the
    // eaves and stops against the house wall it leans on (roof.ts). Each post reaches up to the roof's underside.
    let carportPiece = 0;
    for (const root of part.terraces) {
      // Under the house's roof (ROOF COVERS) there is only the posts' part to do: they stand up to the ceiling there.
      if (root.roof?.joined) {
        root.roof.posts.forEach((post, postIndex) => add({ id: `terrace-roof:${root.name}:post:${postIndex}`, kind: "post", material: "post", storey: index, footprint: post, bottom: L, top }));
        continue;
      }
      const shapes = coverShapes.filter((shape) => shape.terrace.name === root.name && shape.storey === index);
      if (shapes.length === 0) continue;
      const carport = root.terraceType === "CARPORT";
      const prefix = carport ? "carport" : "terrace-roof";
      const regions: RoofRegion[] = [];
      for (const shape of shapes) {
        const region = shape.type === "FLAT" || options.roof === false ? undefined : terraceRegion(shape);
        if (region) {
          regions.push(region);
          const surfaces: Surface[] = region.surfaces.map((surface) => ({
            material: surface.material === "tiles" && shape.pitch < TILED_PITCH ? "roof" : ROOF_MATERIALS[surface.material],
            positions: surface.positions.map(round),
            ...(TEXTURED_ALONG.has(surface.material) ? { uvs: surface.uvs.map((value) => Math.round(value * 1e4) / 1e4 + 0) } : {})
          }));
          const zs = surfaces.flatMap((surface) => surface.positions.filter((_, k) => k % 3 === 2));
          add({
            id: `${prefix}:${root.name}:roof:${regions.length - 1}`,
            kind: "roof",
            material: shape.pitch < TILED_PITCH ? "roof" : "roof-tile",
            storey: index,
            ceiling: true,
            footprint: region.eaves[0]!,
            ...(region.eaves.length > 1 ? { holes: region.eaves.slice(1) } : {}),
            bottom: Math.min(...zs),
            top: Math.max(...zs),
            surfaces
          });
          continue;
        }
        const pieces = part.terraces.filter((terrace) => terrace.compound === root.name)
          .flatMap((terrace) => terrace.outline ? terrace.outline.pieces : [rectangle(terrace.bounds.minX, terrace.bounds.minY, terrace.bounds.maxX, terrace.bounds.maxY)]);
        pieces.forEach((rect, pieceIndex) => {
          const id = carport ? `carport:${storey.name ?? ""}:roof:${carportPiece++}` : `${prefix}:${root.name}:slab:${pieceIndex}`;
          add({ id, kind: "carport-roof", material: "roof", sides: "post", storey: index, ceiling: true, footprint: rect, bottom: shape.eaves, top: shape.eaves + shape.thickness });
        });
      }
      const eaves = Math.min(...shapes.map((shape) => shape.eaves));
      (root.roof?.posts ?? []).forEach((post, postIndex) => {
        const middle = { x: post.reduce((sum, p) => sum + p.x, 0) / post.length, y: post.reduce((sum, p) => sum + p.y, 0) / post.length };
        const under = regions.map((region) => undersideAt(region.surfaces, middle)).find((z) => z !== undefined);
        add({ id: `${prefix}:${root.name}:post:${postIndex}`, kind: "post", material: "post", storey: index, footprint: post, bottom: L, top: under ?? eaves });
      });
    }

    // Stairs: each tread a thin piece of its flight, one riser above the last, with the slope of its underside, over the
    // open floor; the head is the floor of the storey above. A room under it keeps its walls, up into the flight.
    for (const { stair, pieces } of flights) {
      pieces.forEach((step, stepIndex) => step.forEach(({ footprint, bottom, top, surfaces }, k) => {
        add({
          id: `stair:${stair.name}:${stepIndex + 1}${k > 0 ? `~${k}` : ""}`, kind: "stair", material: "stair", storey: index, footprint, bottom: L + bottom, top: L + top,
          ...(surfaces ? { surfaces: raised(surfaces) } : {})
        });
      }));
    }
    for (const { stair, pieces } of overRooms) {
      const standing = [...walls.filter((wall) => !wallInStair(stair, wall)).map((wall) => wallPoints(wall)), ...filled.map((join) => join.square)];
      wallOver(part, stair, pieces, top - L, inset, standing).forEach((piece, k) => {
        add({
          id: `stair:${stair.name}:wall:${k}`, kind: "wall", material: piece.surfaces ? "inner-wall" : "wall-top", sides: "inner-wall", storey: index, footprint: piece.footprint, bottom: L + piece.bottom, top: L + piece.top,
          ...(piece.surfaces ? { surfaces: raised(piece.surfaces) } : {})
        });
      });
    }

    /** A mirror's glass, where the viewer shows its reflection: a MIRROR's, or a vanity desk's. */
    const addGlass = (item: ResolvedFurniture, glass: ReturnType<typeof mirrorGlass>, mirror: string, oval = false): void => {
      const frame = LocalFrame.of(item, L);
      const start = frame.at(glass.a0, glass.d);
      const back = frame.at(glass.a0, 0);
      const normal = { x: (start.x - back.x) / glass.d, y: (start.y - back.y) / glass.d };
      mirrors.push({ start, end: frame.at(glass.a1, glass.d), normal, bottom: L + glass.z0, top: L + glass.z1, storey: index, ...(oval ? { oval: true as const } : {}), mirror });
    };
    // Furniture: each piece a block at its standard height, which the viewer draws as its parts (furniture.ts). A
    // shower is a tray under a glass enclosure; a table's chairs are pieces of their own.
    for (const item of part.furniture) {
      const line = `@${item.location.line}`;
      const footprint = item.outline ?? item.footprint;
      const ceiling = top - L;
      // A tall potted plant grows no higher than the ceiling lets it.
      const height = item.type === "PLANT" ? Math.min(furnitureHeight(item), ceiling - PLANT_HEADROOM) : furnitureHeight(item);
      const looks = furnitureParts(item, L, ceiling, ceilings.length > 0 ? (point) => lowestOver(ceilings, rectangle(point.x - 5, point.y - 5, point.x + 5, point.y + 5))?.height ?? Infinity : undefined, part.partitions);
      const parts = looks.main;
      if (item.type === "CAR") {
        for (const footprint of headlightPools(LocalFrame.of(item, L), FURNITURE_HEIGHTS.CAR, item.padding)) beams.push({ footprint, z: L, storey: index, car: `furniture${line}` });
      }
      // A car's or a wardrobe's doors: each a solid of its own, which the viewer swings open on its hinge when a reader
      // clicks its handle. A wardrobe's swing is cut down below to what the room leaves clear (clearSwing).
      (looks.doors ?? []).forEach((door, doorIndex) => {
        const id = `furniture${line}:door:${doorIndex}`;
        if (item.type === "WARDROBE") swingLeaves.push(id);
        const open = door.parts.map((piece) => ({ ...piece, footprint: piece.footprint.map((point) => turn(point, door.hinge.pivot, door.hinge.angle)) }));
        add({ id, kind: "furniture", material: item.type === "CAR" ? "car" : "lacquer", storey: index, footprint: door.footprint, bottom: door.bottom, top: door.top, parts: door.parts, open, hinge: door.hinge, grip: door.grip });
      });
      if (item.type === "POOL") {
        // The water, POOL_WATER_DROP below the deck, filling the hole in the slab down to the slab's underside.
        add({ id: `furniture${line}`, kind: "furniture", material: "water", storey: index, footprint, bottom: L - SLAB_THICKNESS, top: L - POOL_WATER_DROP, parts });
      } else if (item.type === "TREE") {
        // Its trunk, TREE_TRUNK square at the middle, under a round crown from its TYPE's crown base to its height.
        const base = TREE_FORMS[treeType(item)].crownBase;
        const crown = roundOutline(item.footprint);
        const xs = crown.map((point) => point.x);
        const ys = crown.map((point) => point.y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const half = TREE_TRUNK / 2;
        add({ id: `furniture${line}:trunk`, kind: "furniture", material: "wood", storey: index, footprint: rectangle(cx - half, cy - half, cx + half, cy + half), bottom: L, top: L + base, parts: looks.trunk ?? [] });
        add({ id: `furniture${line}`, kind: "furniture", material: "foliage", storey: index, footprint: crown, bottom: L + base, top: L + height, parts });
        const spread = (Math.max(...xs) - Math.min(...xs)) / 2;
        festive.push(treeType(item) === "CONIFER" ? treeLights(cx, cy, spread, L + base, L + height, index) : gardenTreeLights(cx, cy, spread, L, L + base, L + height, index));
      } else if (item.type === "BUSH") {
        add({ id: `furniture${line}`, kind: "furniture", material: "foliage", storey: index, footprint: roundOutline(item.footprint), bottom: L, top: L + height, parts });
      } else if (item.type === "HOOKS") {
        // Hung on the wall: the coats come down to HOOKS_HEM, and below them the floor is free for a bench.
        add({ id: `furniture${line}`, kind: "furniture", material: "wood", storey: index, footprint, bottom: L + HOOKS_HEM, top: L + height, parts });
      } else if (item.type === "MIRROR") {
        // Flat on the wall, its glass where the viewer shows the reflection.
        addGlass(item, mirrorGlass(item, ceiling), `furniture${line}`);
        add({ id: `furniture${line}`, kind: "furniture", material: "mirror", storey: index, footprint, bottom: Math.min(...parts.map((part) => part.bottom)), top: Math.max(...parts.map((part) => part.top)), parts });
      } else if (item.type === "TOILET" && item.toiletType === "SQUAT") {
        // A squat pan set in the floor, under its flush cistern high on the wall: the solid reaches up to the cistern.
        add({ id: `furniture${line}`, kind: "furniture", material: "sanitary", storey: index, footprint, bottom: L, top: Math.max(...parts.map((part) => part.top)), parts });
      } else if (item.type === "BIDET") {
        // On its foot, or hung just off the floor: light passes under that one, and nobody walks through it.
        const bottom = item.bidetType === "WALL_HUNG" ? L + BIDET_BOTTOM : L;
        if (item.boxed) {
          // Hung on a frame boxed in against the wall and finished like it.
          const frame = LocalFrame.of(item, L);
          const { a0, a1, depth } = bidetFrame(item.width, item.depth);
          add({ id: `furniture${line}:frame`, kind: "furniture", material: "inner-wall", storey: index, footprint: [frame.at(a0, 0), frame.at(a1, 0), frame.at(a1, depth), frame.at(a0, depth)], bottom: L, top: L + BIDET.frame.height });
          add({ id: `furniture${line}`, kind: "furniture", material: "sanitary", storey: index, footprint: [frame.at(0, depth), frame.at(item.width, depth), frame.at(item.width, item.depth), frame.at(0, item.depth)], bottom, top: L + height, parts });
        } else add({ id: `furniture${line}`, kind: "furniture", material: "sanitary", storey: index, footprint, bottom, top: L + height, parts });
      } else if (item.type === "WALL_CABINET") {
        // Hung on the wall over the worktop: the floor and the counter under it are free.
        add({ id: `furniture${line}`, kind: "furniture", material: "wood", storey: index, footprint, bottom: L + WALL_CABINET_BOTTOM, top: L + Math.min(height, ceiling), parts });
      } else if (item.type === "HOOD") {
        // Hung over the hob, its chimney up to the ceiling.
        add({ id: `furniture${line}`, kind: "furniture", material: "appliance", storey: index, footprint, bottom: L + HOOD_BOTTOM, top: L + Math.max(height, ceiling), parts });
      } else if (item.setInto) {
        // Let into a worktop: a cooktop's slab, or a sink as deep as its bowl. The unit round it is a solid of its own.
        add({ id: `furniture${line}`, kind: "furniture", material: FURNITURE_MATERIALS[item.type], storey: index, footprint, bottom: L + height - (item.type === "SINK" ? 200 : 40), top: L + height, parts });
      } else if (item.type === "SHOWER") {
        // The tray's block and the enclosure's: the enclosure's parts draw both.
        add({ id: `furniture${line}:tray`, kind: "furniture", material: "sanitary", storey: index, footprint, bottom: L, top: L + SHOWER_TRAY, parts: [] });
        add({ id: `furniture${line}`, kind: "furniture", material: "glass", storey: index, footprint, bottom: L + SHOWER_TRAY, top: L + height, parts });
      } else if (item.type === "FIREPLACE") {
        // Its hearth lies on the floor in front of it, and a stove's flue rises above it and runs back to the wall: the
        // solid takes them all in, so it is where the reader clicks to light the fire.
        const xs = parts.flatMap((part) => part.footprint.map((point) => point.x));
        const ys = parts.flatMap((part) => part.footprint.map((point) => point.y));
        const all = rectangle(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
        add({ id: `furniture${line}`, kind: "furniture", material: "stone", storey: index, footprint: all, bottom: L, top: Math.max(L + height, ...parts.map((part) => part.top)), parts, ...(looks.fire ? { fire: looks.fire } : {}) });
      } else {
        add({ id: `furniture${line}`, kind: "furniture", material: FURNITURE_MATERIALS[item.type], storey: index, footprint, bottom: L, top: L + height, parts });
      }
      if (item.deskType === "VANITY") {
        // Its mirror, standing on the desk at its back.
        const { a0, a1, d } = vanityMirror(item.width);
        const frame = LocalFrame.of(item, L);
        addGlass(item, vanityGlass(item), `furniture${line}:mirror`, true);
        add({ id: `furniture${line}:mirror`, kind: "furniture", material: "mirror", storey: index, footprint: [frame.at(a0, 0), frame.at(a1, 0), frame.at(a1, d), frame.at(a0, d)], bottom: L + height, top: L + VANITY_DESK.mirror.top, parts: vanityMirrorParts(item, L) });
      }
      const nightstands = item.nightstands?.length ?? 0;
      // A bidet's box is drawn whole above.
      (item.type === "BIDET" ? [] : attachedParts(item)).forEach((partFootprint, partIndex) => {
        const nightstand = partIndex < nightstands;
        const bench = !nightstand && item.footBench !== undefined;
        add({
          id: `furniture${line}:${nightstand ? "nightstand" : bench ? "bench" : "wing"}:${partIndex}`,
          kind: "furniture",
          material: nightstand ? "wood" : FURNITURE_MATERIALS[item.type],
          storey: index,
          footprint: partFootprint,
          bottom: L,
          top: L + (nightstand ? NIGHTSTAND_HEIGHT : bench ? FOOT_BENCH_HEIGHT : height),
          parts: looks.attached[partIndex] ?? []
        });
      });
      chairsOf(item, L).forEach((chair, chairIndex) => {
        add({ id: `furniture${line}:chair:${chairIndex}`, kind: "furniture", material: "wood", storey: index, footprint: chair.footprint, bottom: L, top: chair.top, parts: chair.parts });
      });
    }
  });

  // A window well outside each basement window: a pit floored at its sill, held by concrete walls up to a curb just above
  // the land; the ground is dug away over it (groundHoles). The plot's land goes round it.
  storeys.forEach((storey, index) => {
    for (const opening of storey.part.openings) {
      const well = opening.well;
      if (!well) continue;
      const line = `@${opening.location.line}`;
      add({ id: `well${line}`, kind: "slab", material: "concrete", storey: index, footprint: well.outline, bottom: well.floor - WELL_FLOOR, top: well.floor });
      wellWalls(opening).forEach((footprint, n) => add({ id: `well${line}:wall:${n}`, kind: "wall", material: "concrete", storey: index, footprint, bottom: well.floor - WELL_FLOOR, top: land + WELL_CURB }));
    }
  });

  // The ramp down to a garage in a basement: its sloping surface from the garage's floor up to the land, the drain in
  // front of the garage door, and the retaining walls along it, with a guard on them where it is a fall. It climbs to
  // the ground storey's floor, where a plot's land is; round a house alone the ground is lower, so there it is flatter.
  for (const ramp of plan.ramps ?? []) {
    const index = storeys.findIndex((storey) => storey.name === ramp.storey);
    const low = storeys[index]!.elevation;
    const heights = ramp.profile.map(([distance, height]): [number, number] => [distance, round(low + (height * (land - low)) / ramp.rise)]);
    const id = `ramp@${ramp.door}`;
    const at = (distance: number, aside: number): Point => ({ x: ramp.foot.x + ramp.out.x * distance - ramp.out.y * aside, y: ramp.foot.y + ramp.out.y * distance + ramp.out.x * aside });
    const box = (from: number, to: number, a: number, b: number): Point[] => anticlockwise([at(from, a), at(to, a), at(to, b), at(from, b)]);
    const half = ramp.width / 2;
    // Each triangle anticlockwise from above: `aside` runs to the left of the way out.
    const positions = heights.slice(1).flatMap(([d1, z1], k) => {
      const [d0, z0] = heights[k]!;
      const corners = [[d0, -half, z0], [d1, -half, z1], [d1, half, z1], [d0, half, z0]].map(([distance, aside, z]) => [at(distance!, aside!).x, at(distance!, aside!).y, z!]);
      return [0, 1, 2, 0, 2, 3].flatMap((corner) => corners[corner]!);
    });
    add({
      id, kind: "slab", material: "concrete", storey: index, footprint: ramp.outline, bottom: low - WELL_FLOOR, top: land,
      surfaces: [{ material: "concrete", positions }], slope: { from: ramp.foot, out: ramp.out, heights }
    });
    add({ id: `${id}:drain`, kind: "slab", material: "metal", storey: index, footprint: box(150, 300, -half, half), bottom: low - WELL_FLOOR, top: low + 3 });
    const guarded = ramp.length - (ramp.rise * RAMP_GUARD_FROM) / ((land - low) * ramp.slope);
    ramp.walls.forEach((footprint, n) => {
      const middle = (n === 0 ? -1 : 1) * (half + RAMP_WALL / 2);
      add({ id: `${id}:wall:${n}`, kind: "wall", material: "concrete", storey: index, footprint, bottom: low - WELL_FLOOR, top: land + WELL_CURB });
      add({ id: `${id}:guard:${n}`, kind: "railing", material: "railing", storey: index, footprint: box(0, guarded, middle - RAMP_GUARD / 2, middle + RAMP_GUARD / 2), bottom: land + WELL_CURB, top: land + WELL_CURB + RAILING_HEIGHT });
    });
  }

  // A plot spec's land: lawn inside the fence, with the paths and the paving round the sockets laid in it, and a bare
  // pad where a socket has nothing plugged in; past each edge what lies there (a road, a field, a forest, a neighbour's
  // garden); then the fence along its edges, with posts as in the drawing and each gate shut. The buildings plugged into
  // the sockets stand on their own ground, which the lawn goes round.
  const plot = plan.plot;
  if (plot) {
    const sockets = plan.sockets ?? [];
    const paved = [
      ...sockets.flatMap((socket) => socket.surround?.polygons ?? []),
      ...(plan.paths ?? []).flatMap((path) => path.polygons.flatMap((piece) => convexPieces(piece).flatMap((part) => clipToPlot(part))))
    ];
    // A raised building stands on the lawn, which goes on under it and into its corners, unless a basement is dug there.
    const onLawn = new Set((plan.plans ?? []).filter(({ plan: child }) => isRaised(child) && groundHoles(child).length === 0).map(({ name }) => name));
    const taken = sockets.filter((socket) => !onLawn.has(socket.name)).map((socket) => rectangle(socket.bounds.minX, socket.bounds.minY, socket.bounds.maxX, socket.bounds.maxY));
    function clipToPlot(piece: Point[]): Point[][] {
      return convexPieces(plot!.points).map((part) => clipConvex(piece, part)).filter((part) => part.length >= 3);
    }
    // The wells and ramps dug outside the buildings' basements.
    const dug = (plan.plans ?? []).flatMap(({ plan: child, offset }) => groundPits(child).map((pit) => pit.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y }))));
    let lawn = convexPieces(plot.points);
    for (const hole of [...taken, ...dug, ...paved]) lawn = lawn.flatMap((polygon) => subtractConvex(polygon, hole));
    lawn.forEach((rect, n) => add({ id: `plot:${plot.name}:${n}`, kind: "slab", material: "lawn", storey: groundIndex, footprint: tidy(rect), bottom: -SLAB_THICKNESS, top: 0 }));
    // Paving overlaps where paths cross and turn: each piece less the ones laid before it.
    const laid: Point[][] = [];
    paved.forEach((piece, n) => {
      let open = [piece];
      for (const earlier of [...laid, ...taken, ...dug]) open = open.flatMap((polygon) => subtractConvex(polygon, earlier));
      laid.push(piece);
      open.forEach((part, k) => add({ id: `path:${plot.name}:${n}:${k}`, kind: "slab", material: "terrace", storey: groundIndex, footprint: tidy(part), bottom: -SLAB_THICKNESS, top: 0 }));
    });
    for (const socket of sockets) {
      if (socket.filled) continue;
      add({ id: `socket:${socket.name}`, kind: "slab", material: "concrete", storey: groundIndex, footprint: rectangle(socket.bounds.minX, socket.bounds.minY, socket.bounds.maxX, socket.bounds.maxY), bottom: -SLAB_THICKNESS, top: SOCKET_PAD });
    }
    const beyondMaterial: Record<string, Material> = { ROAD: "concrete", FOOTPATH: "terrace", FIELD: "soil", FOREST: "evergreen", NEIGHBOUR: "lawn" };
    for (const edge of plot.edges) {
      if (!edge.beyond) continue;
      const out = { x: -edge.inward.x * BEYOND_DEPTH, y: -edge.inward.y * BEYOND_DEPTH };
      const strip = anticlockwise([edge.start, edge.end, { x: edge.end.x + out.x, y: edge.end.y + out.y }, { x: edge.start.x + out.x, y: edge.start.y + out.y }]);
      add({ id: `beyond:${plot.name}:${edge.index}`, kind: "slab", material: beyondMaterial[edge.beyond]!, storey: groundIndex, footprint: tidy(strip), bottom: -SLAB_THICKNESS - 20, top: -20 });
    }

    // An open fence is see-through and casts no shadow, like a balcony's guard, between metal posts.
    const square = (at: Point, half: number): Point[] => rectangle(at.x - half, at.y - half, at.x + half, at.y + half);
    plot.fence.forEach((piece, n) => {
      const open = piece.type === "OPEN";
      const thickness = open ? OPEN_FENCE_THICKNESS : FENCE_THICKNESS;
      add({ id: `fence:${plot.name}:${n}`, kind: "railing", material: open ? "railing" : "wood", storey: groundIndex, footprint: tidy(band(piece.start, piece.end, thickness / 2, thickness / 2)), bottom: 0, top: FENCE_HEIGHT });
      const posts = Math.max(1, Math.round(Math.hypot(piece.end.x - piece.start.x, piece.end.y - piece.start.y) / FENCE_POST_SPACING));
      for (let k = 0; k <= posts; k += 1) {
        const at = { x: piece.start.x + (piece.end.x - piece.start.x) * k / posts, y: piece.start.y + (piece.end.y - piece.start.y) * k / posts };
        add({ id: `fence:${plot.name}:${n}:post:${k}`, kind: "post", material: open ? "post" : "wood", storey: groundIndex, footprint: square(at, FENCE_POST / 2), bottom: 0, top: FENCE_HEIGHT + FENCE_POST_RISE });
      }
    });
    // A gate is a door one can walk through: shut in its gap in the fence.
    for (const gate of plot.gates) {
      add({ id: `gate@${gate.location.line}`, kind: "door", material: "door", storey: groundIndex, footprint: tidy(band(gate.start, gate.end, FENCE_THICKNESS / 2)), bottom: GATE_CLEARANCE, top: FENCE_HEIGHT });
    }
  }

  // Window light lands on a terrace or the plot's land where one is under it, on the ground otherwise; a window whose
  // outside is a room (a window in an inner wall) sheds none.
  const glows: Glow[] = [];
  for (const spill of spills) {
    const centre = {
      x: spill.footprint.reduce((sum, point) => sum + point.x, 0) / spill.footprint.length,
      y: spill.footprint.reduce((sum, point) => sum + point.y, 0) / spill.footprint.length
    };
    const indoors = plan.rooms.some((room) => room.type === "ROOM" && (room.storey === undefined || room.storey === storeys[groundIndex]!.name)
      && centre.x > room.bounds.minX && centre.x < room.bounds.maxX && centre.y > room.bounds.minY && centre.y < room.bounds.maxY);
    if (indoors) continue;
    const deck = solids.find((solid) => solid.kind === "slab" && solid.storey === spill.storey && Math.abs(solid.top - spill.floor) < 1
      && (solid.material === "terrace" || solid.material === "lawn" || solid.material === "carport") && inside(centre, solid.footprint));
    glows.push({ footprint: spill.footprint, z: deck ? deck.top : -SLAB_THICKNESS, storey: spill.storey, window: spill.window });
  }

  // Each chimney's and vent channel's stack: brick from the ceiling of the last storey it passes up through the roof to
  // the height the rules ask (core shaftStacks), a little wider than the shaft so its faces never meet a wall's, with a
  // concrete cap; a chimney's clay pot over its flue, a vent's cap raised on corner posts. Hidden with the roof. One
  // that ends in a basement comes up through the ground and stands on it, part of the ground storey, roof or no roof.
  for (const stack of shaftStacks(plan, options.roof === false ? false : options.roof ?? {})) {
    const { shaft } = stack;
    const last = shaft.storeys?.at(-1) ?? shaft.storey;
    const at = Math.max(0, storeys.findIndex((storey) => storey.name === last));
    const base = levels[at + 1]! - SLAB_THICKNESS;
    const place = storeys[at]!.basement ? { storey: groundIndex } : { storey: at, ceiling: true };
    const id = shaftId(shaft);
    const box = (grow: number): Point[] => {
      const xs = shaft.footprint.map((point) => point.x);
      const ys = shaft.footprint.map((point) => point.y);
      return rectangle(Math.min(...xs) - grow, Math.min(...ys) - grow, Math.max(...xs) + grow, Math.max(...ys) + grow);
    };
    const stackTop = shaft.type === "CHIMNEY" ? stack.top - STACK_CAP.thickness : stack.top - STACK_CAP.thickness - STACK_CAP.raised;
    add({ id: `${id}:stack`, kind: "post", material: "brick", ...place, footprint: box(10), bottom: base, top: stackTop });
    add({ id: `${id}:cap`, kind: "post", material: "concrete", ...place, footprint: box(STACK_CAP.over), bottom: stack.top - STACK_CAP.thickness, top: stack.top });
    const fx = shaft.flue.map((point) => point.x);
    const fy = shaft.flue.map((point) => point.y);
    const cx = (Math.min(...fx) + Math.max(...fx)) / 2;
    const cy = (Math.min(...fy) + Math.max(...fy)) / 2;
    if (shaft.type === "CHIMNEY") {
      const r = STACK_CAP.pot / 2;
      const pot = Array.from({ length: 16 }, (_, k) => ({ x: cx + r * Math.cos((k * Math.PI) / 8), y: cy + r * Math.sin((k * Math.PI) / 8) }));
      add({ id: `${id}:pot`, kind: "post", material: "brick", ...place, footprint: pot, bottom: stack.top, top: stack.top + STACK_CAP.potHeight, parts: [{ material: "brick", footprint: pot, bottom: stack.top, top: stack.top + STACK_CAP.potHeight, form: { shape: "round", taper: 0.8 } }] });
    } else {
      const corners = box(0);
      corners.forEach((corner, k) => {
        const sx = corner.x < cx ? 1 : -1;
        const sy = corner.y < cy ? 1 : -1;
        add({ id: `${id}:post:${k}`, kind: "post", material: "concrete", ...place, footprint: rectangle(Math.min(corner.x, corner.x + sx * 50), Math.min(corner.y, corner.y + sy * 50), Math.max(corner.x, corner.x + sx * 50), Math.max(corner.y, corner.y + sy * 50)), bottom: stackTop, top: stack.top - STACK_CAP.thickness });
      });
    }
  }

  // A wardrobe's leaves open as far as the walls and furniture in front of it let them.
  // Under a stair's flight a leaf hinged at its higher edge turns out from under it freely; hinged at the lower, it runs into it.
  const freeOfFlight = ({ storey, hinge, footprint }: Solid): boolean => {
    const over = (point: Point): number => lowestOver(lowOver.get(storey) ?? [], rectangle(point.x - 10, point.y - 10, point.x + 10, point.y + 10))?.height ?? Infinity;
    const heights = footprint.map(over);
    return hinge !== undefined && over(hinge.pivot) >= Math.max(...heights.filter(Number.isFinite), 0) - 1;
  };
  for (const id of swingLeaves) {
    const at = solids.findIndex((solid) => solid.id === id);
    const leaf = solids[at];
    if (!leaf?.hinge || !leaf.parts) continue;
    const owner = id.slice(0, id.indexOf(":door:"));
    const free = freeOfFlight(leaf);
    const angle = clearSwing(leaf, leaf.hinge.angle, solids.filter((solid) => solid.storey === leaf.storey && solid.id !== owner && !solid.id.startsWith(`${owner}:`) && !(free && (solid.kind === "stair" && solid.surfaces || /^stair:.*:wall:/.test(solid.id)))));
    // A leaf with no room to open at all stays shut, as a plain part of the wardrobe that a click does not take hold of.
    const { open: _open, hinge: _hinge, grip: _grip, ...shut } = leaf;
    const hinge = { pivot: leaf.hinge.pivot, angle };
    solids[at] = angle === 0 ? shut : { ...leaf, hinge, open: leaf.parts.map((piece) => ({ ...piece, footprint: piece.footprint.map((point) => turn(point, hinge.pivot, angle)) })) };
  }

  // A site's placed plans: each built as a model of its own, every storey, and moved onto the site. The site is one
  // level, so its storey list runs as high as its tallest placed plan, for cutting the houses away storey by storey.
  let sceneStoreys: SceneStorey[] = storeys.map(({ part: _part, ...storey }) => storey);
  const houseEntrances = entrancesOf(plan, storeys[groundIndex]!.part, storeys[groundIndex]!.elevation);
  const entrances = [...gateEntrances(plan), ...houseEntrances];
  const front = frontDoor(storeys[groundIndex]!.part, houseEntrances);
  const garland = doorGarland(front, storeys[groundIndex]!.elevation, storeys[groundIndex]!.height, groundIndex);
  if (garland) festive.push(garland);
  const mat = doorMat(front, storeys[groundIndex]!.elevation, groundIndex, solids);
  if (mat) solids.push(mat);
  const siteHoles: Point[][] = [];
  for (const placement of plan.plans ?? []) {
    // On a plot the lawn is level with a house's floor, but one with outside steps stands that much higher than it.
    const raised = plot !== undefined && isRaised(placement.plan);
    const house = sceneOn(placement.plan, options, plot && !raised ? 0 : GROUND_LEVEL);
    const child = raised ? lifted(house, -GROUND_LEVEL) : house;
    const { offset } = placement;
    // A placed plan's basements go below the site's first storey: its storeys count from its ground storey.
    const shift = child.groundStorey ?? 0;
    const move = (footprint: Point[]): Point[] => footprint.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y }));
    for (const solid of child.solids) {
      solids.push({
        ...solid,
        id: `${placement.name}/${solid.id}`,
        storey: solid.storey - shift,
        footprint: move(solid.footprint),
        ...(solid.holes ? { holes: solid.holes.map(move) } : {}),
        ...(solid.parts ? { parts: solid.parts.map((part) => ({ ...part, footprint: move(part.footprint) })) } : {}),
        ...(solid.open ? { open: solid.open.map((part) => ({ ...part, footprint: move(part.footprint) })) } : {}),
        ...(solid.hinge ? { hinge: { ...solid.hinge, pivot: move([solid.hinge.pivot])[0]! } } : {}),
        ...(solid.grip ? { grip: { ...solid.grip, footprint: move(solid.grip.footprint) } } : {}),
        ...(solid.fire ? { fire: { flames: solid.fire.flames.map((part) => ({ ...part, footprint: move(part.footprint) })), light: { ...solid.fire.light, x: solid.fire.light.x + offset.x, y: solid.fire.light.y + offset.y } } } : {}),
        ...(solid.slope ? { slope: { ...solid.slope, from: move([solid.slope.from])[0]! } } : {}),
        ...(solid.surfaces ? { surfaces: solid.surfaces.map((surface) => ({ ...surface, positions: surface.positions.map((value, k) => (k % 3 === 0 ? value + offset.x : k % 3 === 1 ? value + offset.y : value)) })) } : {})
      });
    }
    for (const ring of child.groundHoles ?? []) siteHoles.push(move(ring));
    for (const lamp of child.lamps) lamps.push({ ...lamp, storey: lamp.storey - shift, x: lamp.x + offset.x, y: lamp.y + offset.y, room: `${placement.name}/${lamp.room}` });
    for (const beam of child.beams) beams.push({ ...beam, storey: beam.storey - shift, footprint: move(beam.footprint), car: `${placement.name}/${beam.car}` });
    for (const glass of child.mirrors) mirrors.push({ ...glass, storey: glass.storey - shift, start: move([glass.start])[0]!, end: move([glass.end])[0]!, mirror: `${placement.name}/${glass.mirror}` });
    // A window's light that fell on the house's bare ground falls on the plot's lawn or path there, at its height.
    for (const glow of child.glows) {
      const footprint = move(glow.footprint);
      const centre = { x: footprint.reduce((sum, point) => sum + point.x, 0) / footprint.length, y: footprint.reduce((sum, point) => sum + point.y, 0) / footprint.length };
      const land = plan.plot && glow.z === child.ground
        ? solids.find((solid) => solid.kind === "slab" && solid.storey === groundIndex && (solid.material === "lawn" || solid.material === "terrace") && !solid.id.includes("/") && inside(centre, solid.footprint))
        : undefined;
      glows.push({ ...glow, ...(land ? { z: land.top } : {}), storey: glow.storey - shift, footprint, window: `${placement.name}/${glow.window}` });
    }
    const shifted = (values: number[]): number[] => values.map((value, k) => (k % 3 === 0 ? value + offset.x : k % 3 === 1 ? value + offset.y : value));
    for (const string of child.festive) {
      festive.push({
        ...string,
        storey: string.storey - shift,
        bulbs: shifted(string.bulbs),
        ...(string.garland ? { garland: { ...string.garland, path: shifted(string.garland.path) } } : {}),
        ...(string.star ? { star: { ...string.star, x: string.star.x + offset.x, y: string.star.y + offset.y } } : {})
      });
    }
    for (const entrance of child.entrances) entrances.push({ ...entrance, id: `${placement.name}/${entrance.id}`, x: entrance.x + offset.x, y: entrance.y + offset.y });
    if (child.storeys.length - shift > sceneStoreys.length) sceneStoreys = [sceneStoreys[0]!, ...child.storeys.slice(shift + 1)];
  }

  const xs = solids.flatMap((solid) => solid.footprint.map((point) => point.x));
  const ys = solids.flatMap((solid) => solid.footprint.map((point) => point.y));
  const zs = solids.flatMap((solid) => [solid.bottom, solid.top]);
  const holes = [...groundHoles(plan), ...siteHoles];
  return {
    storeys: sceneStoreys,
    solids,
    lamps,
    glows,
    mirrors,
    beams,
    ground: -SLAB_THICKNESS,
    ...(groundIndex > 0 ? { groundStorey: groundIndex } : {}),
    ...(holes.length > 0 ? { groundHoles: holes } : {}),
    ...(groundIndex > 1 ? { groundCuts: groundCuts(plan) } : {}),
    entrances,
    festive,
    bounds: {
      min: { x: Math.min(...xs), y: Math.min(...ys), z: Math.min(...zs) },
      max: { x: Math.max(...xs), y: Math.max(...ys), z: Math.max(...zs) }
    },
    assumptions: assumptions(plan, options)
  };
}

function assumptions(plan: ResolvedPlan, options: SceneOptions): Assumption[] {
  const list: Assumption[] = HEIGHT_DEFINITIONS
    .filter((entry) => entry.name !== "STOREY_HEIGHT" || !plan.storeys)
    .filter((entry) => entry.name !== "BASEMENT_WINDOW_SILL" || plan.storeys?.some((storey) => storey.basement))
    .map((entry) => ({ name: entry.name, value: `${entry.value}mm`, description: entry.description }));
  list.push({ name: "FURNITURE_HEIGHTS", value: "standard", description: "Furniture stands as tall as its type's standard height, drawn as a typical piece of that size" });
  list.push({ name: "DOORS", value: "closed", description: "Doors are shown closed, so they block sunlight" });
  if (options.roof !== false) {
    // The roof the plan does not state: that of every roofed storey without a ROOF line, or the one the options ask for.
    const override = options.roof?.type !== undefined || options.roof?.pitch !== undefined || options.roof?.overhang !== undefined;
    const unstated = roofOutlines(plan).some((outline) => !plan.roofs?.some((roof) => roof.storey === plan.storeys?.[outline.storey]?.name));
    if (override || unstated) {
      const type = options.roof?.type ?? "HIP";
      const pitch = options.roof?.pitch ?? defaultPitch(type);
      const overhang = type === "FLAT" ? 0 : options.roof?.overhang ?? ROOF_OVERHANG;
      list.push({
        name: "ROOF",
        value: type === "FLAT" ? "FLAT" : `${type} ${pitch}°, eaves ${overhang}mm`,
        description: override
          ? "The roof over every part of a storey with nothing above it, whatever the plan's ROOF lines say"
          : "The roof of a storey without a ROOF line: a hip roof over every part of it with nothing above it, its eaves out past the outer walls; flatter where it leans on a wall, to stay under the windows above"
      });
    }
  }
  return list;
}
