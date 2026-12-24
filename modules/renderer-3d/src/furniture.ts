import {
  edgeWithoutPartitions,
  attachedParts,
  CHAIR_SEAT_HEIGHT,
  DOUBLE_BED_WIDTH,
  FURNITURE_DEFAULT_WIDTHS,
  FURNITURE_DEPTHS,
  FURNITURE_HEIGHTS,
  bathGeometry,
  benchTierLayout,
  cooktopGlass,
  cooktopZones,
  BIDET,
  BIDET_BOTTOM,
  bidetFrame,
  bidetGeometry,
  cornerFireplace,
  facingBox,
  FOOT_BENCH_HEIGHT,
  FIREBOX_BOTTOM,
  FIREBOX_HEIGHT,
  HEARTH_DEPTH,
  HEARTH_SIDE,
  furnitureHeight,
  islandStools,
  HOOD_BOTTOM,
  MIRROR_BOTTOM,
  MIRROR_TALL_BOTTOM,
  MIRROR_TALL_TOP,
  HOOKS_HEM,
  HOOKS_LINE,
  NIGHTSTAND_DEPTH,
  NIGHTSTAND_HEIGHT,
  NIGHTSTAND_WIDTH,
  outward,
  POOL_STEP,
  POOL_STEP_RISE,
  POOL_STEPS,
  POOL_WATER_DROP,
  showerGeometry,
  sinkBowl,
  SLAB_THICKNESS,
  SQUAT_TOILET,
  STOOL_SEAT_HEIGHT,
  STOOL_SIZE,
  tableChairs,
  tableGeometry,
  TREE_FORMS,
  TREE_TRUNK,
  treeType,
  VANITY_DESK,
  vanityMirror,
  WALL_CABINET_BOTTOM,
  PLANTER_BOX_HEIGHT,
  pottedPlantType,
  tableFlowers,
  TABLE_FLOWERS_HEIGHT
} from "@plandl/core/internal";
import type { BushType, LocalBox, LocalPoint, Point, ResolvedFurniture, ResolvedPartition } from "@plandl/core/internal";
import { type FurnitureDoor, carParts } from "./car.js";
import { deskThings, OFFICE_CHAIR_BACK, OFFICE_CHAIR_KNEES, officeChair } from "./desk.js";
import { hash } from "./mesh.js";
import type { Form, LoftSection, Material, Part } from "./scene.js";
import { PLANT_KINDS, plantSeed } from "./season.js";

/** A cross-section in a piece's frame: `a` along its wall, `z` up from its floor. */
export type LocalRing = Array<{ a: number; z: number }>;

// How each piece of furniture looks in 3D: parts (a frame, a mattress, cushions, legs, doors, a worktop...) built in the
// piece's own frame, `a` along its wall from its START end, `d` into the room from its back, `z` up from its floor. Every
// part comes from the piece's WIDTH, DEPTH and standard height and stays inside its footprint, so a 2.4m sofa and a
// 1.6m one are the same sofa at two lengths. Small fittings (handles, a tap, a window sill) may stand a few centimetres
// proud of it, a bed's headboard and a TV rise above the piece's standard height, and a table's chairs are pieces of
// their own beside it.

/** A chair's seat and its back, mm square. Matches the 2D drawing's chairs. */
const CHAIR = 450;
/** How far a chair tucks under the table top. */
const CHAIR_TUCK = 100;
/** The top of a chair's back. */
const CHAIR_BACK = 880;
/** A plinth under kitchen units, its recess behind their fronts, and a worktop's thickness. */
const PLINTH = 100;
const PLINTH_RECESS = 60;
const WORKTOP = 40;

/** How far below the ceiling a tall potted plant ends, mm. */
export const PLANT_HEADROOM = 100;

/** A piece's own frame: plan points from (a, d), and boxes and polygons in it as parts. */
export class LocalFrame {
  private readonly start: Point;
  private readonly along: Point;
  private readonly inward: Point;

  constructor(footprint: readonly Point[], readonly width: number, readonly depth: number, readonly floor: number, private readonly mirrored = false) {
    const [start, end, , last] = footprint as [Point, Point, Point, Point];
    this.start = start;
    this.along = { x: (end.x - start.x) / width, y: (end.y - start.y) / width };
    this.inward = { x: (last.x - start.x) / depth, y: (last.y - start.y) / depth };
  }

  static of(item: ResolvedFurniture, floor: number, mirrored = false): LocalFrame {
    return new LocalFrame(item.footprint, item.width, item.depth, floor, mirrored);
  }

  at(a: number, d: number): Point {
    const along = this.mirrored ? this.width - a : a;
    return { x: this.start.x + this.along.x * along + this.inward.x * d, y: this.start.y + this.along.y * along + this.inward.y * d };
  }

  /** A box from (a0, d0) to (a1, d1), z0 to z1 above the floor. A roller lies along a; `alongD` turns it to lie along d. */
  box(material: Material, a0: number, d0: number, a1: number, d1: number, z0: number, z1: number, form?: Form, alongD = false): Part {
    const corners = alongD
      ? [this.at(a0, d0), this.at(a0, d1), this.at(a1, d1), this.at(a1, d0)]
      : [this.at(a0, d0), this.at(a1, d0), this.at(a1, d1), this.at(a0, d1)];
    return { material, footprint: corners, bottom: this.floor + z0, top: this.floor + z1, ...(form ? { form } : {}) };
  }

  polygon(material: Material, points: readonly LocalPoint[], z0: number, z1: number, form?: Form): Part {
    return { material, footprint: points.map((point) => this.at(point.a, point.d)), bottom: this.floor + z0, top: this.floor + z1, ...(form ? { form } : {}) };
  }

  /**
   * A loft through cross-sections across the piece, each a ring at its `d` (see the loft form): a car's body. Its part's
   * footprint and heights are the box round all the rings.
   */
  loft(material: Material, sections: ReadonlyArray<{ d: number; ring: LocalRing }>): Part {
    const as = sections.flatMap((section) => section.ring.map((point) => point.a));
    const zs = sections.flatMap((section) => section.ring.map((point) => point.z));
    const ds = sections.map((section) => section.d);
    const [a0, a1, d0, d1, z0, z1] = [Math.min(...as), Math.max(...as), Math.min(...ds), Math.max(...ds), Math.min(...zs), Math.max(...zs)];
    const across = a1 - a0 || 1, along = d1 - d0 || 1, up = z1 - z0 || 1;
    const form: Form = {
      shape: "loft",
      sections: sections.map((section) => ({ v: (section.d - d0) / along, ring: section.ring.map((point) => [(point.a - a0) / across, (point.z - z0) / up] as [number, number]) }))
    };
    return this.box(material, a0, d0, a1, d1, z0, z1, form);
  }

  /** An ellipse round (a, d), in `segments` straight pieces. */
  ellipse(material: Material, a: number, d: number, ra: number, rd: number, z0: number, z1: number, form: Form = { shape: "round" }, segments = 32): Part {
    const points = Array.from({ length: segments }, (_, k) => {
      const angle = (2 * Math.PI * k) / segments;
      return { a: a + ra * Math.cos(angle), d: d + rd * Math.sin(angle) };
    });
    return this.polygon(material, points, z0, z1, form);
  }
}

const rounded = (radius: number): Form => ({ shape: "rounded", radius });
const ROUND: Form = { shape: "round" };
const ROLLER: Form = { shape: "roller" };

/** Four square legs `size` across, inset from the corners of a WIDTH x DEPTH box. */
function legs(frame: LocalFrame, material: Material, a0: number, d0: number, a1: number, d1: number, size: number, inset: number, height: number, z0 = 0): Part[] {
  const as = [a0 + inset, a1 - inset - size];
  const ds = [d0 + inset, d1 - inset - size];
  return as.flatMap((a) => ds.map((d) => frame.box(material, a, d, a + size, d + size, z0, z0 + height)));
}

/** Seams between doors or drawers on a front at d: thin dark strips, and a bar handle at the top of each. */
function fronts(frame: LocalFrame, a0: number, a1: number, d: number, z0: number, z1: number, count: number, handles: "top" | "none"): Part[] {
  const parts: Part[] = [];
  const width = (a1 - a0) / count;
  for (let index = 1; index < count; index += 1) {
    const a = a0 + width * index;
    parts.push(frame.box("dark", a - 2, d - 1, a + 2, d + 2, z0 + 10, z1 - 10));
  }
  if (handles === "none") return parts;
  for (let index = 0; index < count; index += 1) {
    const middle = a0 + width * index + width / 2;
    const half = Math.min(120, width * 0.3);
    parts.push(frame.box("metal", middle - half, d, middle + half, d + 22, z1 - 70, z1 - 55, undefined));
  }
  return parts;
}

/** A kitchen base unit: plinth, carcass, doors and a worktop. `hole` keeps the worktop and carcass clear of a basin. */
function baseUnit(frame: LocalFrame, height: number, doors: boolean, hole?: { a0: number; d0: number; a1: number; d1: number }): Part[] {
  const { width: W, depth: D } = frame;
  const parts: Part[] = [frame.box("dark", 0, 0, W, D - PLINTH_RECESS, 0, PLINTH)];
  const carcassTop = height - WORKTOP;
  const around = (material: Material, z0: number, z1: number, a0: number, d0: number, a1: number, d1: number): void => {
    if (!hole) {
      parts.push(frame.box(material, a0, d0, a1, d1, z0, z1));
      return;
    }
    // The four pieces round the hole.
    parts.push(frame.box(material, a0, d0, a1, hole.d0, z0, z1));
    parts.push(frame.box(material, a0, hole.d1, a1, d1, z0, z1));
    parts.push(frame.box(material, a0, hole.d0, hole.a0, hole.d1, z0, z1));
    parts.push(frame.box(material, hole.a1, hole.d0, a1, hole.d1, z0, z1));
  };
  around("lacquer", PLINTH, carcassTop, 2, 0, W - 2, D - 20);
  around("stone", carcassTop, height, 0, 0, W, D);
  if (doors) parts.push(...fronts(frame, 2, W - 2, D - 20, PLINTH, carcassTop, Math.max(1, Math.round(W / 600)), "top"));
  return parts;
}

/** A basin let into a worktop at `height`: its walls and floor, `deep` down. */
function basin(frame: LocalFrame, hole: { a0: number; d0: number; a1: number; d1: number }, height: number, deep: number, material: Material): Part[] {
  const wall = 12;
  const bottom = height - deep;
  return [
    frame.box(material, hole.a0, hole.d0, hole.a1, hole.d1, bottom - 20, bottom),
    frame.box(material, hole.a0, hole.d0, hole.a1, hole.d0 + wall, bottom, height - 2),
    frame.box(material, hole.a0, hole.d1 - wall, hole.a1, hole.d1, bottom, height - 2),
    frame.box(material, hole.a0, hole.d0, hole.a0 + wall, hole.d1, bottom, height - 2),
    frame.box(material, hole.a1 - wall, hole.d0, hole.a1, hole.d1, bottom, height - 2)
  ];
}

/** A tap at the back of a basin: a column and a spout reaching over it. */
function tap(frame: LocalFrame, a: number, d: number, z: number, reach: number): Part[] {
  return [
    frame.ellipse("metal", a, d, 22, 22, z, z + 230, ROUND, 16),
    frame.box("metal", a - 14, d, a + 14, d + reach, z + 200, z + 228, rounded(10))
  ];
}

function bed(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const parts: Part[] = [
    ...legs(frame, "dark", 0, 0, W, D, 60, 40, 120),
    frame.box("wood", 0, 0, W, D, 120, 300, rounded(20)),
    frame.box("linen", 25, 25, W - 25, D - 25, 290, H - 40, rounded(70)),
    // The duvet over the lower two thirds, hanging a little over the sides.
    frame.box("soft", -12, D * 0.34, W + 12, D + 12, H - 110, H, rounded(45)),
    frame.box("wood", 0, 0, W, 60, 120, 950, rounded(20))
  ];
  const pillows = W >= DOUBLE_BED_WIDTH ? 2 : 1;
  const gap = 60;
  const pillow = (W - 2 * 90 - (pillows - 1) * gap) / pillows;
  for (let index = 0; index < pillows; index += 1) {
    const a = 90 + index * (pillow + gap);
    parts.push(frame.box("linen", a, 80, a + pillow, 80 + Math.min(420, D * 0.2), H - 60, H + 90, rounded(55)));
  }
  return parts;
}

function nightstand(frame: LocalFrame): Part[] {
  const { width: W, depth: D } = frame;
  return [
    frame.box("wood", 0, 0, W, D, 0, NIGHTSTAND_HEIGHT, rounded(12)),
    frame.box("dark", 20, D - 1, W - 20, D + 2, NIGHTSTAND_HEIGHT - 170, NIGHTSTAND_HEIGHT - 166),
    frame.box("metal", W / 2 - 50, D, W / 2 + 50, D + 18, NIGHTSTAND_HEIGHT - 110, NIGHTSTAND_HEIGHT - 98),
    // A lamp: its foot, its stem and its shade.
    frame.ellipse("dark", W / 2, D * 0.45, 70, 70, NIGHTSTAND_HEIGHT, NIGHTSTAND_HEIGHT + 20, ROUND, 20),
    frame.ellipse("metal", W / 2, D * 0.45, 10, 10, NIGHTSTAND_HEIGHT + 20, NIGHTSTAND_HEIGHT + 260, ROUND, 10),
    frame.ellipse("linen", W / 2, D * 0.45, 120, 120, NIGHTSTAND_HEIGHT + 200, NIGHTSTAND_HEIGHT + 400, { shape: "round", taper: 0.7 }, 24)
  ];
}

/** The bench at the foot of a bed: a padded seat on a wooden frame. The duvet hangs over the foot, so it stands clear of that. */
function footBench(frame: LocalFrame): Part[] {
  const { width: W, depth: D } = frame;
  const H = FOOT_BENCH_HEIGHT;
  const back = 15;
  return [
    ...legs(frame, "wood", 0, back, W, D, 55, 25, H - 150),
    frame.box("wood", 0, back, W, D, H - 160, H - 90, rounded(10)),
    frame.box("linen", 5, back + 5, W - 5, D - 5, H - 95, H, rounded(35))
  ];
}

/** A cot: a post at each corner, solid ends, bars down both long sides and a mattress on a raised base, with no pillow. */
function cot(item: ResolvedFurniture, floor: number, H: number): Part[] {
  // Drawn along its length: end-on to its wall, the frame is turned, its head at the wall.
  const [p0, p1, p2, p3] = item.footprint as [Point, Point, Point, Point];
  const frame = item.width >= item.depth ? LocalFrame.of(item, floor) : new LocalFrame([p0, p3, p2, p1], item.depth, item.width, floor);
  const { width: L, depth: S } = frame;
  const post = 45;
  const rail = 28;
  const parts: Part[] = [];
  for (const a of [0, L - post]) {
    for (const d of [0, S - post]) parts.push(frame.box("wood", a, d, a + post, d + post, 0, H, rounded(10)));
    parts.push(frame.box("wood", a + 10, post, a + post - 10, S - post, 150, H - 20));
  }
  const bars = Math.max(6, Math.round((L - 2 * post) / 80));
  for (const d of [8, S - 8 - rail]) {
    parts.push(frame.box("wood", post, d, L - post, d + rail, H - 40, H, rounded(8)));
    parts.push(frame.box("wood", post, d, L - post, d + rail, 150, 200, rounded(8)));
    for (let index = 1; index < bars; index += 1) {
      const a = post + (L - 2 * post) * index / bars;
      parts.push(frame.box("wood", a - 9, d + 5, a + 9, d + rail - 5, 190, H - 30));
    }
  }
  parts.push(
    frame.box("wood", post, 40, L - post, S - 40, 250, 280),
    frame.box("linen", post + 5, 42, L - post - 5, S - 42, 280, 390, rounded(30)),
    frame.box("soft", L * 0.45, 40, L - post - 3, S - 40, 340, 410, rounded(20))
  );
  return parts;
}

/** Upholstery shared by sofas and armchairs. */
const SEAT = 430;
const ARM = 620;

/** A straight seat between two arms, with seat and back cushions. `arms` says which ends have one. */
function seating(frame: LocalFrame, a0: number, a1: number, H: number, arms: { start: boolean; end: boolean }, cushions: number): Part[] {
  const { depth: D } = frame;
  const back = Math.min(220, D * 0.24);
  const arm = Math.min(200, (a1 - a0) * 0.14);
  const parts: Part[] = [
    ...legs(frame, "dark", a0, 0, a1, D, 45, 40, 70),
    frame.box("soft", a0, 0, a1, D, 70, SEAT - 120, rounded(40)),
    frame.box("soft", a0, 0, a1, back, 70, H, rounded(70))
  ];
  if (arms.start) parts.push(frame.box("soft", a0, 0, a0 + arm, D, 70, ARM, rounded(70)));
  if (arms.end) parts.push(frame.box("soft", a1 - arm, 0, a1, D, 70, ARM, rounded(70)));
  const from = a0 + (arms.start ? arm : 0);
  const to = a1 - (arms.end ? arm : 0);
  const length = (to - from) / cushions;
  for (let index = 0; index < cushions; index += 1) {
    const a = from + index * length;
    parts.push(frame.box("soft", a + 6, back - 10, a + length - 6, D - 8, SEAT - 130, SEAT, rounded(55)));
    parts.push(frame.box("soft", a + 10, back - 110, a + length - 10, back + 20, SEAT - 10, H - 50, rounded(75)));
  }
  return parts;
}

function sofa(item: ResolvedFurniture, frame: LocalFrame, H: number): { main: Part[]; wing: Part[] } {
  const { width: W, depth: D } = frame;
  if (!item.wing) return { main: seating(frame, 0, W, H, { start: true, end: true }, W > 2200 ? 3 : 2), wing: [] };
  // Drawn with the deeper end at END: the main seat runs up to the wing, which carries on round the corner.
  const main = seating(frame, 0, W - D, H, { start: true, end: false }, Math.max(1, Math.round((W - D) / 700)));
  const reach = item.wing.reach;
  const back = Math.min(220, D * 0.24);
  const arm = Math.min(200, D * 0.2);
  const wing: Part[] = [
    ...legs(frame, "dark", W - D, 0, W, reach, 45, 40, 70),
    frame.box("soft", W - D, 0, W, reach, 70, SEAT - 120, rounded(40)),
    frame.box("soft", W - D, 0, W, back, 70, H, rounded(70))
  ];
  if (item.wing.shape === "CORNER") {
    wing.push(frame.box("soft", W - back, 0, W, reach, 70, H, rounded(70)));
    wing.push(frame.box("soft", W - D, reach - arm, W, reach, 70, ARM, rounded(70)));
    const length = reach - arm - back;
    const count = Math.max(1, Math.round(length / 700));
    for (let index = 0; index < count; index += 1) {
      const d = back + index * length / count;
      wing.push(frame.box("soft", W - D + 6, d + 6, W - back + 10, d + length / count - 6, SEAT - 130, SEAT, rounded(55)));
      if (d > back + 1) wing.push(frame.box("soft", W - back - 20, d + 10, W - back + 110, d + length / count - 10, SEAT - 10, H - 50, rounded(75)));
    }
    wing.push(frame.box("soft", W - D + 6, back - 10, W - back + 10, back + D * 0.5, SEAT - 130, SEAT, rounded(55)));
    wing.push(frame.box("soft", W - D + 10, back - 110, W - back - 10, back + 20, SEAT - 10, H - 50, rounded(75)));
  } else {
    // A chaise: a low arm down its outside and an open foot; the seat runs out in one long cushion.
    const low = arm * 0.6;
    wing.push(frame.box("soft", W - low, 0, W, reach, 70, SEAT + 80, rounded(45)));
    wing.push(frame.box("soft", W - D + 6, back - 10, W - low + 10, reach - 8, SEAT - 130, SEAT, rounded(55)));
    wing.push(frame.box("soft", W - D + 10, back - 110, W - low - 10, back + 20, SEAT - 10, H - 50, rounded(75)));
  }
  return { main, wing };
}

function armchair(frame: LocalFrame, H: number): Part[] {
  return seating(frame, 0, frame.width, H, { start: true, end: true }, 1);
}

/** A chair facing in from `out`: its seat, legs and a back on the side away from the table. */
function chair(frame: LocalFrame, centre: LocalPoint, out: LocalPoint): { footprint: Point[]; parts: Part[] } {
  // The chair's own axes: x across it, y toward its back.
  const across = { a: out.d, d: -out.a };
  const at = (x: number, y: number): LocalPoint => ({ a: centre.a + across.a * x + out.a * y, d: centre.d + across.d * x + out.d * y });
  const square = (x0: number, y0: number, x1: number, y1: number): LocalPoint[] => [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];
  const half = CHAIR / 2;
  const parts: Part[] = [frame.polygon("wood", square(-half + 15, -half + 15, half - 15, half - 15), CHAIR_SEAT_HEIGHT - 35, CHAIR_SEAT_HEIGHT, rounded(14))];
  for (const [x, y] of [[-half + 25, -half + 25], [half - 55, -half + 25], [-half + 25, half - 55], [half - 55, half - 55]] as const) {
    parts.push(frame.polygon("dark", square(x, y, x + 30, y + 30), 0, CHAIR_SEAT_HEIGHT - 35));
  }
  parts.push(frame.polygon("wood", square(-half + 20, half - 45, half - 20, half - 20), CHAIR_SEAT_HEIGHT, CHAIR_BACK, rounded(12)));
  return { footprint: square(-half, -half, half, half).map((point) => frame.at(point.a, point.d)), parts };
}

/** A backless counter stool: a round seat on a post, a footrest ring and a round foot. */
function stool(frame: LocalFrame, centre: LocalPoint): { footprint: Point[]; parts: Part[]; top: number } {
  const { a, d } = centre;
  const half = STOOL_SIZE / 2;
  const seat = STOOL_SEAT_HEIGHT;
  const parts: Part[] = [
    frame.ellipse("dark", a, d, half * 0.8, half * 0.8, 0, 15, { shape: "round", taper: 0.9 }, 24),
    frame.ellipse("metal", a, d, 22, 22, 15, seat - 50, ROUND, 12),
    frame.ellipse("metal", a, d, half * 0.72, half * 0.72, 260, 275, ROUND, 24),
    frame.ellipse("dark", a, d, 60, 60, seat - 70, seat - 50, ROUND, 16),
    frame.ellipse("wood", a, d, half - 10, half - 10, seat - 50, seat, { shape: "round", taper: 0.92 }, 28)
  ];
  const footprint = [frame.at(a - half, d - half), frame.at(a + half, d - half), frame.at(a + half, d + half), frame.at(a - half, d + half)];
  return { footprint, parts, top: frame.floor + seat };
}

/**
 * The chairs round a TABLE, the one in front of a DESK, or the stools at an ISLAND, where the 2D drawing puts them. The
 * chair of a desk to work at is an office chair, on the same square as any other; a vanity desk (TYPE=VANITY), like a
 * table, has an ordinary one. A plan cannot write a chair by itself, and an ARMCHAIR beside a desk stays an armchair.
 */
export function chairsOf(item: ResolvedFurniture, floor: number): Array<{ footprint: Point[]; parts: Part[]; top: number }> {
  const frame = LocalFrame.of(item, floor);
  const { width: W, depth: D } = item;
  if (item.type === "ISLAND") return item.stools ? islandStools(W, D, item.stools).stools.map((centre) => stool(frame, centre)) : [];
  const reach = CHAIR / 2 - CHAIR_TUCK;
  const placed: Array<{ centre: LocalPoint; out: LocalPoint }> = [];
  if (item.type === "DESK") {
    placed.push({ centre: { a: W / 2, d: D + reach }, out: { a: 0, d: 1 } });
  } else if (item.type === "TABLE" && item.shape) {
    for (const { at, angle } of tableGeometry(W, D, item.shape, item.chairs ?? []).chairs) {
      const out = outward(angle);
      placed.push({ centre: { a: at.a + out.a * reach, d: at.d + out.d * reach }, out });
    }
  } else if (item.type === "TABLE") {
    const chairs = tableChairs(W, D, item.chairs);
    const has = (face: string): boolean => chairs.sides.includes(face as never);
    for (let index = 0; index < chairs.perSide; index += 1) {
      const a = W * (index + 0.5) / chairs.perSide;
      if (has("BACK")) placed.push({ centre: { a, d: -reach }, out: { a: 0, d: -1 } });
      if (has("FRONT")) placed.push({ centre: { a, d: D + reach }, out: { a: 0, d: 1 } });
    }
    if (has("START")) placed.push({ centre: { a: -reach, d: D / 2 }, out: { a: -1, d: 0 } });
    if (has("END")) placed.push({ centre: { a: W + reach, d: D / 2 }, out: { a: 1, d: 0 } });
  }
  if (item.type === "DESK" && !item.deskType) {
    return placed.map(({ centre }) => {
      const half = CHAIR / 2;
      const footprint = [frame.at(centre.a - half, centre.d - half), frame.at(centre.a + half, centre.d - half), frame.at(centre.a + half, centre.d + half), frame.at(centre.a - half, centre.d + half)];
      return { footprint, parts: officeChair(new LocalFrame(footprint, CHAIR, CHAIR, floor), CHAIR_SEAT_HEIGHT), top: floor + OFFICE_CHAIR_BACK };
    });
  }
  return placed.map(({ centre, out }) => ({ ...chair(frame, centre, out), top: floor + CHAIR_BACK }));
}

/**
 * A coffee table, H high: a slim top on four legs near its edge. Under a rectangular top the legs are square, with a
 * shallow apron between them; under a round or oval one they are round, on the diagonals of its curved ends. On a small
 * top the legs and their insets shrink with it.
 */
function coffeeTable(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const under = H - 28;
  const short = Math.min(W, D);
  const leg = Math.min(45, short * 0.09);
  if (item.shape) {
    const radius = D / 2;
    const out = (radius - leg - Math.min(50, radius * 0.16)) * Math.SQRT1_2;
    const legsAt = [radius - out, W - radius + out].flatMap((a) => [radius - out, radius + out].map((d) => ({ a, d })));
    return [
      frame.polygon("wood", tableGeometry(W, D, item.shape, []).outline, under, H, ROUND),
      ...legsAt.map(({ a, d }) => frame.ellipse("wood", a, d, leg / 2, leg / 2, 0, under, ROUND, 16))
    ];
  }
  const inset = Math.min(30, short * 0.06);
  const edge = inset + leg * 0.25;
  return [
    frame.box("wood", 0, 0, W, D, under, H, rounded(8)),
    frame.box("wood", edge, edge, W - edge, D - edge, under - 45, under),
    ...legs(frame, "wood", 0, 0, W, D, leg, inset, under)
  ];
}

function table(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  if (item.tableType === "COFFEE") return coffeeTable(item, frame, H);
  const { width: W, depth: D } = frame;
  if (item.shape) {
    const outline = tableGeometry(W, D, item.shape, item.chairs ?? []).outline;
    const radius = D / 2;
    const parts: Part[] = [frame.polygon("wood", outline, H - 32, H, ROUND)];
    // One pedestal under a round top, one under each end of an oval.
    const centres = item.shape === "ROUND" || W - D < 200 ? [W / 2] : [radius, W - radius];
    for (const a of centres) {
      parts.push(frame.ellipse("dark", a, radius, 45, 45, 30, H - 32, ROUND, 20));
      parts.push(frame.ellipse("dark", a, radius, radius * 0.5, radius * 0.5, 0, 30, { shape: "round", taper: 0.8 }, 32));
    }
    return parts;
  }
  return [
    frame.box("wood", 0, 0, W, D, H - 32, H, rounded(8)),
    frame.box("wood", 70, 70, W - 70, D - 70, H - 110, H - 32),
    ...legs(frame, "wood", 0, 0, W, D, 60, 50, H - 32)
  ];
}

/** A desk's legs, mm square, and the narrowest drawers worth drawing under its top. */
const DESK_LEG = 40;
const DESK_DRAWERS_NARROWEST = 200;

/**
 * A desk to work at: a top on metal legs, with drawers under one end. They leave the chair, in the middle, its room;
 * a desk too narrow for both has four legs and no drawers.
 */
function desk(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const drawers = Math.min(420, W * 0.3, W / 2 - OFFICE_CHAIR_KNEES - DESK_LEG - 5);
  const top = frame.box("wood", 0, 0, W, D, H - 28, H, rounded(6));
  // Where the seat does not fit between the front legs either, they stand back behind it.
  const front = W / 2 - OFFICE_CHAIR_KNEES < 30 + DESK_LEG ? D - CHAIR_TUCK + 30 : D;
  if (drawers < DESK_DRAWERS_NARROWEST) return [top, ...legs(frame, "metal", 0, 0, W, front, DESK_LEG, 30, H - 28)];
  return [
    top,
    // At the drawers' end the legs stand against them.
    ...[30, W - drawers - DESK_LEG].flatMap((a) => [30, D - 30 - DESK_LEG].map((d) => frame.box("metal", a, d, a + DESK_LEG, d + DESK_LEG, 0, H - 28))),
    frame.box("lacquer", W - drawers, 20, W - 20, D - 20, 0, H - 28, rounded(6)),
    ...[0.3, 0.62].map((share) => frame.box("dark", W - drawers + 10, D - 21, W - 30, D - 18, (H - 28) * share - 2, (H - 28) * share + 2)),
    ...[0.15, 0.47, 0.8].map((share) => frame.box("metal", W - drawers / 2 - 60 - 10, D - 20, W - drawers / 2 + 60 - 10, D - 5, (H - 28) * share + 20, (H - 28) * share + 30))
  ];
}

/** How far a vanity desk's top overhangs its frame, how deep its drawers are, and how wide its legs are, mm. */
const VANITY_OVERHANG = 15;
const VANITY_DRAWER = 100;
const VANITY_LEG = 40;

/**
 * A vanity desk, its top H high: two shallow drawers side by side under the top, with room for knees below them, on
 * four legs. Its mirror is a solid of its own (vanityMirrorParts).
 */
function vanityDesk(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const under = H - 22;
  const [e, f] = [VANITY_OVERHANG, D - VANITY_OVERHANG];
  const z = under - VANITY_DRAWER;
  const front = W / 2 - e - 4;
  return [
    frame.box("wood", 0, 0, W, D, under, H, rounded(6)),
    frame.box("lacquer", e, e, W - e, f - 18, z, under),
    ...[e, W / 2 + 4].flatMap((a) => [
      frame.box("lacquer", a, f - 18, a + front, f, z, under - 4, rounded(4)),
      frame.box("metal", a + front / 2 - 12, f, a + front / 2 + 12, f + 16, z + VANITY_DRAWER / 2 - 12, z + VANITY_DRAWER / 2 + 12, rounded(8))
    ]),
    ...legs(frame, "wood", 0, 0, W, D, VANITY_LEG, VANITY_OVERHANG, z)
  ];
}

/** Where the glass of a vanity desk's oval mirror is, `floor` up, as mirrorGlass says it: the box round it, inside its frame. */
export function vanityGlass(item: ResolvedFurniture): { a0: number; a1: number; d: number; z0: number; z1: number } {
  const { a0, a1, d } = vanityMirror(item.width);
  const { bottom, top } = VANITY_DESK.mirror;
  const edge = Math.min(MIRROR_FRAME, (a1 - a0) / 6);
  return { a0: a0 + edge, a1: a1 - edge, d: d - MIRROR_RECESS, z0: bottom + edge, z1: top - edge };
}

/** How many straight pieces an oval mirror's edge is drawn in, an even number: the viewer's reflection has as many. */
export const OVAL_MIRROR_SEGMENTS = 64;

/** A vanity desk's mirror, facing who sits there: an oval pane in a thin metal frame, on a post from the desk's top. */
export function vanityMirrorParts(item: ResolvedFurniture, floor: number): Part[] {
  const frame = LocalFrame.of(item, floor);
  const H = furnitureHeight(item);
  const { a0, a1, d } = vanityMirror(item.width);
  const { bottom, top } = VANITY_DESK.mirror;
  const centre = (a0 + a1) / 2;
  const foot = Math.min(110, (a1 - a0) * 0.3);
  return [
    ...ovalGlass(frame, vanityGlass(item), a0, a1, d, bottom, top),
    frame.ellipse("metal", centre, d / 2, 10, 10, H, bottom + 4, ROUND, 16),
    frame.polygon("metal", Array.from({ length: 33 }, (_, k) => {
      const angle = (Math.PI * k) / 32;
      return { a: centre + foot * Math.cos(angle), d: foot * Math.sin(angle) };
    }), H, H + 10)
  ];
}

/** A wardrobe leaf's widest, mm: wider than this, a front takes one more leaf. Pairs are kept down to the narrowest. */
const WARDROBE_LEAF_WIDEST = 600;
const WARDROBE_LEAF_NARROWEST = 450;
/** A front this narrow or narrower is one leaf. */
const WARDROBE_ONE_LEAF = 700;
/** The carcass's boards, the leaves' thickness, and the plinth under it all, mm. */
const WARDROBE_BOARD = 18;
const WARDROBE_LEAF = 20;
const WARDROBE_PLINTH = 70;
/** A section lower than this has shelves behind a pair of leaves too: a shirt on a rail would touch its floor. */
const WARDROBE_RAIL_LEAST = 1350;
/** A garment on a hanger, seen from its front: straight sides, sloping shoulders and a collar. */
const GARMENT: LoftSection[] = [0, 1].map((v) => ({ v, ring: [[0.06, 0], [0.94, 0], [1, 0.86], [0.62, 1], [0.38, 1], [0, 0.86]] }));

/**
 * A wardrobe's leaves along its front, from its START end: each from `a0` to `a1`, hinged at its `hinge` end. As many
 * equal leaves as keep them WARDROBE_LEAF_NARROWEST to WARDROBE_LEAF_WIDEST wide, or nearest that; an even count where
 * both fit. They go in pairs, each pair hinged on its outer sides and meeting in its middle; with an odd count the last
 * leaf is single, hinged at the wardrobe's END. A front of WARDROBE_ONE_LEAF or less is one leaf, hinged at START.
 */
export function wardrobeLeaves(width: number): Array<{ a0: number; a1: number; hinge: "a0" | "a1" }> {
  const off = (n: number): number => Math.max(0, WARDROBE_LEAF_NARROWEST - width / n, width / n - WARDROBE_LEAF_WIDEST);
  let count = 1;
  if (width > WARDROBE_ONE_LEAF) {
    count = 2;
    for (let n = 3; n <= Math.ceil(width / WARDROBE_LEAF_NARROWEST) + 1; n += 1) {
      if (off(n) < off(count) || (off(n) === off(count) && n % 2 === 0)) count = n;
    }
  }
  const leaf = width / count;
  return Array.from({ length: count }, (_, index) => ({
    a0: leaf * index,
    a1: leaf * (index + 1),
    hinge: count === 1 || index % 2 === 0 && index + 1 < count ? "a0" as const : "a1" as const
  }));
}

/**
 * A wardrobe: a carcass open at the front on a dark plinth, and its leaves, each a door of its own that a click swings
 * open on its hinge (scene.ts limits the swing to what the room leaves clear). Behind each pair of leaves a hanging
 * rail under a hat shelf, with clothes on it edge on, as they hang; behind a single leaf shelves with folded clothes.
 * Sections are divided by a board where a pair meets a single leaf or the next pair.
 * Under a stair, where `over` gives the height there is at a point, it is built to the slope: each section is fitted
 * out for its own height, with shelves where clothes would not hang, and each leaf hangs from its higher edge, so it
 * opens clear of the flight. scene.ts cuts its boards and leaves to the slope.
 */
function wardrobe(frame: LocalFrame, H: number, over?: (point: Point) => number): { body: Part[]; doors: FurnitureDoor[] } {
  const { width: W, depth: D } = frame;
  const b = WARDROBE_BOARD;
  const front = D - WARDROBE_LEAF - 2;
  const z0 = WARDROBE_PLINTH;
  const parts: Part[] = [
    frame.box("dark", 20, 0, W - 20, D - 60, 0, z0),
    frame.box("lacquer", 0, 0, W, front, z0, z0 + b),
    frame.box("lacquer", 0, 0, W, front, H - b, H),
    frame.box("lacquer", 0, 0, b, front, z0 + b, H - b),
    frame.box("lacquer", W - b, 0, W, front, z0 + b, H - b),
    frame.box("lacquer", b, 0, W - b, 12, z0 + b, H - b)
  ];
  // How high it is at `a` along its front, over its whole depth or at its front only.
  const heightAt = (a: number, depths: readonly number[] = [0, D]): number => over ? Math.min(H, ...depths.map((d) => over(frame.at(a, d)))) : H;
  const leaves = wardrobeLeaves(W);
  // Sections: a pair of leaves, or a single one.
  const sections: Array<{ a0: number; a1: number; rail: boolean }> = [];
  for (let index = 0; index < leaves.length; index += 1) {
    const leaf = leaves[index]!;
    const pair = leaf.hinge === "a0" && index + 1 < leaves.length;
    sections.push({ a0: leaf.a0, a1: pair ? leaves[index + 1]!.a1 : leaf.a1, rail: pair || leaves.length === 1 });
    if (pair) index += 1;
  }
  sections.forEach((section, index) => {
    const s0 = index === 0 ? b : section.a0 + b / 2;
    const s1 = index === sections.length - 1 ? W - b : section.a1 - b / 2;
    if (index > 0) parts.push(frame.box("lacquer", section.a0 - b / 2, 12, section.a0 + b / 2, front, z0 + b, H - b));
    const high = Math.min(heightAt(s0), heightAt(s1));
    const shelf = high - (high < H ? 120 : 380);
    if (section.rail && high >= WARDROBE_RAIL_LEAST) {
      parts.push(frame.box("lacquer", s0, 12, s1, front - 20, shelf, shelf + b));
      const rail = shelf - 70;
      const middle = (12 + front) / 2;
      parts.push(frame.box("metal", s0, middle - 12, s1, middle + 12, rail - 12, rail + 12, { shape: "roller", segments: 8 }));
      // Clothes on hangers, edge on, every 90mm or so, of a few lengths and colours.
      const half = Math.min(220, (front - 12) / 2 - 30);
      const count = Math.max(1, Math.floor((s1 - s0 - 120) / 90) + 1);
      const pitch = count > 1 ? (s1 - s0 - 120) / (count - 1) : 0;
      for (let k = 0; k < count; k += 1) {
        const a = count > 1 ? s0 + 60 + pitch * k : (s0 + s1) / 2;
        const long = hash(index, k, 1);
        const hem = Math.max(z0 + b + 80, rail - (long < 0.3 ? 1150 : long < 0.7 ? 900 : 650));
        const material: Material = (["linen", "soft", "wood", "linen", "dark", "soft"] as const)[Math.floor(hash(index, k, 2) * 6)]!;
        const thick = 14 + 10 * hash(index, k, 4);
        parts.push(frame.box(material, a - thick, middle - half, a + thick, middle + half, hem, rail - 20, { shape: "loft", sections: GARMENT }, true));
      }
    } else {
      // Shelves about every 350mm, a stack or two of folded clothes on each.
      const count = Math.max(1, Math.floor((high - b - z0) / 350) - 1);
      const pitch = (high - b - z0 - b) / (count + 1);
      for (let k = 0; k <= count; k += 1) {
        const z = z0 + b + pitch * k;
        if (k > 0) parts.push(frame.box("lacquer", s0, 12, s1, front - 20, z, z + b));
        const stacks = Math.max(1, Math.floor((s1 - s0 - 40) / 220));
        const width = (s1 - s0 - 40) / stacks;
        for (let j = 0; j < stacks; j += 1) {
          const a = s0 + 20 + width * j;
          const material: Material = (["linen", "soft", "wood", "linen"] as const)[Math.floor(hash(index, k, j + 3) * 4)]!;
          parts.push(frame.box(material, a + 10, 60, a + width - 10, Math.min(front - 40, 360), z + (k > 0 ? b : 0), z + (k > 0 ? b : 0) + 80 + 100 * hash(index, k, j + 7)));
        }
      }
    }
  });
  // The leaves: each turns about the upright at its hinge edge, on its front face, out into the room; a bar handle near
  // its other edge.
  const top = H - 4;
  const doors = leaves.map((leaf): FurnitureDoor => {
    const [a0, a1] = [leaf.a0 + 2, leaf.a1 - 2];
    const [h0, h1] = [heightAt(a0, [D]), heightAt(a1, [D])];
    const hinge = Math.abs(h0 - h1) < 1 ? leaf.hinge : h0 > h1 ? "a0" : "a1";
    const [hingeA, freeA] = hinge === "a0" ? [a0, a1] : [a1, a0];
    const toFree = Math.sign(freeA - hingeA);
    const handle = freeA - toFree * 50;
    // Under a slope the handle stays below the leaf's low corner.
    const middle = Math.min(1100, (z0 + top) / 2, heightAt(freeA, [D]) - 230);
    const panel = frame.box("lacquer", a0, front, a1, D - 2, z0 + 2, top);
    const bar = frame.box("metal", handle - 8, D - 2, handle + 8, D + 23, middle - 150, middle + 150);
    const pivot = frame.at(hingeA, D - 2), free = frame.at(freeA, D - 2), out = frame.at(hingeA, D + 100);
    const turn = (free.x - pivot.x) * (out.y - pivot.y) - (free.y - pivot.y) * (out.x - pivot.x);
    const grip = frame.box("metal", Math.min(handle - 45, handle + toFree * 45), D - 2, Math.max(handle + 45, handle + toFree * 45), D + 70, middle - 260, middle + 260);
    return { parts: [panel, bar], hinge: { pivot, angle: Math.sign(turn) * Math.PI / 2 }, grip: { footprint: grip.footprint, bottom: grip.bottom, top: grip.top }, footprint: panel.footprint, bottom: panel.bottom, top: panel.top };
  });
  return { body: parts, doors };
}

function fridge(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const split = H * 0.62;
  return [
    frame.box("lacquer", 0, 0, W, D - 30, 0, H, rounded(15)),
    frame.box("lacquer", 4, D - 30, W - 4, D - 4, 20, split - 6, rounded(8)),
    frame.box("lacquer", 4, D - 30, W - 4, D - 4, split + 6, H - 4, rounded(8)),
    frame.box("metal", W - 70, D - 4, W - 52, D + 26, split - 420, split - 90, rounded(6)),
    frame.box("metal", W - 70, D - 4, W - 52, D + 26, split + 60, split + 320, rounded(6))
  ];
}

function oven(frame: LocalFrame, H: number, hasHob: boolean): Part[] {
  const { width: W, depth: D } = frame;
  const parts = baseUnit(frame, H, false);
  const top = H - WORKTOP;
  parts.push(frame.box("dark", 30, D - 22, W - 30, D - 6, PLINTH + 60, top - 170, rounded(6)));
  parts.push(frame.box("metal", 60, D - 6, W - 60, D + 22, top - 150, top - 132, rounded(6)));
  parts.push(frame.box("dark", 30, D - 22, W - 30, D - 10, top - 110, top - 20));
  for (let index = 0; index < 4; index += 1) parts.push(frame.box("metal", 60 + index * (W - 120) / 4 + 20, D - 10, 60 + index * (W - 120) / 4 + 50, D + 10, top - 75, top - 45, ROLLER, true));
  // Built in apart from a COOKTOP, it has a plain worktop over it.
  if (!hasHob) return parts;
  // The hob: black glass with four rings.
  parts.push(frame.box("dark", 40, 50, W - 40, D - 50, H - 2, H + 4));
  const hob = { a: (W - 80) / 4, d: (D - 100) / 4 };
  for (const [ca, cd] of [[1, 1], [3, 1], [1, 3], [3, 3]] as const) {
    const r = Math.min(hob.a, hob.d) * 0.62;
    parts.push(frame.ellipse("metal", 40 + hob.a * ca, 50 + hob.d * cd, r, r, H + 4, H + 7, ROUND, 24));
  }
  return parts;
}

function cabinet(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const bowls = bowlsIn(item, false);
  if (bowls.length === 0) return baseUnit(frame, H, true);
  const { width: W, depth: D } = frame;
  return [
    frame.box("dark", 0, 0, W, D - PLINTH_RECESS, 0, PLINTH),
    ...holed(frame, "lacquer", { a0: 2, d0: 0, a1: W - 2, d1: D - 20 }, PLINTH, H - WORKTOP, bowls),
    ...holed(frame, "stone", { a0: 0, d0: 0, a1: W, d1: D }, H - WORKTOP, H, bowls),
    ...fronts(frame, 2, W - 2, D - 20, PLINTH, H - WORKTOP, Math.max(1, Math.round(W / 600)), "top")
  ];
}

/** The bowls of the sinks set into a CABINET or ISLAND, in its frame, or in that frame turned half round. */
function bowlsIn(item: ResolvedFurniture, turned: boolean): LocalBox[] {
  return (item.insets ?? []).filter((inset) => inset.type === "SINK").map((inset) => {
    const deep = inset.d1 - inset.d0;
    const bowl = facingBox(sinkBowl(inset.a1 - inset.a0, deep), deep, inset.facing);
    const box = { a0: inset.a0 + bowl.a0, d0: inset.d0 + bowl.d0, a1: inset.a0 + bowl.a1, d1: inset.d0 + bowl.d1 };
    return turned ? { a0: item.width - box.a1, d0: item.depth - box.d1, a1: item.width - box.a0, d1: item.depth - box.d0 } : box;
  }).sort((a, b) => a.a0 - b.a0);
}

/** A slab with holes let through it, side by side: the stretches between the holes, and what is left behind and in front of each. */
function holed(frame: LocalFrame, material: Material, slab: LocalBox, z0: number, z1: number, holes: readonly LocalBox[]): Part[] {
  const parts: Part[] = [];
  let from = slab.a0;
  for (const hole of holes) {
    if (hole.a0 > from) parts.push(frame.box(material, from, slab.d0, hole.a0, slab.d1, z0, z1));
    const start = Math.max(from, hole.a0);
    if (hole.d0 > slab.d0) parts.push(frame.box(material, start, slab.d0, hole.a1, hole.d0, z0, z1));
    if (hole.d1 < slab.d1) parts.push(frame.box(material, start, hole.d1, hole.a1, slab.d1, z0, z1));
    from = hole.a1;
  }
  if (from < slab.a1) parts.push(frame.box(material, from, slab.d0, slab.a1, slab.d1, z0, z1));
  return parts;
}

/** A COOKTOP: black glass with a ring for each zone, in a unit of its own unless it is set into a worktop. */
function cooktop(frame: LocalFrame, H: number, setIn: boolean): Part[] {
  const { width: W, depth: D } = frame;
  const glass = cooktopGlass(W, D);
  return [
    ...(setIn ? [] : baseUnit(frame, H, true)),
    frame.box("dark", glass.a0, glass.d0, glass.a1, glass.d1, H - 2, H + 4),
    ...cooktopZones(W, D).map(({ a, d, r }) => frame.ellipse("metal", a, d, r, r, H + 4, H + 6, ROUND, 24))
  ];
}

/**
 * Kitchen wall units, hung from WALL_CABINET_BOTTOM up to H: a carcass against the wall, a door about every 600mm
 * with a bar handle near its lower edge, where it is reached from below.
 */
function wallCabinet(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const z0 = WALL_CABINET_BOTTOM;
  const doors = Math.max(1, Math.round(W / 600));
  const door = W / doors;
  const parts: Part[] = [
    frame.box("lacquer", 0, 0, W, D - 20, z0, H),
    frame.box("lacquer", 2, D - 20, W - 2, D - 2, z0 + 2, H - 2, rounded(4))
  ];
  for (let index = 1; index < doors; index += 1) parts.push(frame.box("dark", door * index - 2, D - 3, door * index + 2, D, z0 + 10, H - 10));
  for (let index = 0; index < doors; index += 1) {
    const middle = door * (index + 0.5);
    const half = Math.min(110, door * 0.3);
    parts.push(frame.box("metal", middle - half, D - 2, middle + half, D + 20, z0 + 45, z0 + 60, rounded(6)));
  }
  return parts;
}

/**
 * A chimney cooker hood: the grease filters under a slim steel canopy at HOOD_BOTTOM, a light at each end, the hood's
 * body narrowing up to H, and its chimney from the middle of the back up to the ceiling.
 */
function hood(frame: LocalFrame, H: number, ceiling: number): Part[] {
  const { width: W, depth: D } = frame;
  const z0 = HOOD_BOTTOM;
  const rim = Math.min(H, z0 + 60);
  const chimney = Math.min(300, W * 0.5);
  const back = Math.min(250, D * 0.6);
  const parts: Part[] = [
    frame.box("dark", 40, 30, W - 40, D - 40, z0 + 2, z0 + 6),
    frame.box("metal", 0, 0, W, D, z0 + 6, rim, rounded(6)),
    ...[W * 0.2, W * 0.8].map((a) => frame.ellipse("linen", a, D * 0.75, 22, 22, z0, z0 + 2, ROUND, 16))
  ];
  if (H > rim) parts.push(frame.box("metal", 0, 0, W, D, rim, H, { shape: "rounded", radius: 4, taper: 0.45 }));
  if (ceiling > H) parts.push(frame.box("metal", (W - chimney) / 2, 0, (W + chimney) / 2, back, H, ceiling));
  return parts;
}

/**
 * A kitchen island: plinth, carcass with drawers on its front, and a stone worktop. With STOOLS the carcass stops
 * short of the stools' side, where the worktop overhangs it for knees, and the drawers face the other side, the
 * cook's. It is built in a frame turned so the stools are at its back, and the drawers on its front.
 */
function island(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const layout = item.stools ? islandStools(W, D, item.stools) : undefined;
  const [p0, p1, p2, p3] = item.footprint as [Point, Point, Point, Point];
  const turned = item.stools?.side === "FRONT" ? new LocalFrame([p2, p3, p0, p1], W, D, frame.floor) : frame;
  // The carcass, from its back in the turned frame: behind the overhang when there are stools.
  const back = layout ? D - (layout.base.d1 - layout.base.d0) : 0;
  const bowls = bowlsIn(item, turned !== frame);
  return [
    turned.box("dark", PLINTH_RECESS, back + PLINTH_RECESS, W - PLINTH_RECESS, D - PLINTH_RECESS, 0, PLINTH),
    ...(bowls.length > 0
      ? [
          ...holed(turned, "lacquer", { a0: 20, d0: back + 20, a1: W - 20, d1: D - 20 }, PLINTH, H - WORKTOP, bowls),
          ...holed(turned, "stone", { a0: 0, d0: 0, a1: W, d1: D }, H - WORKTOP, H, bowls)
        ]
      : [
          turned.box("lacquer", 20, back + 20, W - 20, D - 20, PLINTH, H - WORKTOP),
          turned.box("stone", 0, 0, W, D, H - WORKTOP, H, rounded(6))
        ]),
    ...fronts(turned, 20, W - 20, D - 20, PLINTH, H - WORKTOP, Math.max(1, Math.round(W / 600)), "top")
  ];
}

function sink(frame: LocalFrame, H: number, setIn: boolean): Part[] {
  const { width: W, depth: D } = frame;
  const hole = sinkBowl(W, D);
  return [
    ...(setIn ? [] : baseUnit(frame, H, true, hole)),
    ...basin(frame, hole, H, Math.min(180, H - PLINTH - 40), "metal"),
    ...tap(frame, W / 2, D * 0.16, H, D * 0.2)
  ];
}

function washer(frame: LocalFrame, H: number, porthole: boolean): Part[] {
  const { width: W, depth: D } = frame;
  const parts: Part[] = [frame.box("lacquer", 0, 0, W, D - 10, 0, H, rounded(14)), frame.box("dark", 20, D - 12, W - 20, D - 4, H - 110, H - 30)];
  if (porthole) {
    const diameter = Math.min(W, H) * 0.56;
    const middle = H * 0.46;
    parts.push(frame.box("metal", W / 2 - diameter / 2, D - 12, W / 2 + diameter / 2, D + 4, middle - diameter / 2, middle + diameter / 2, ROLLER, true));
    parts.push(frame.box("dark", W / 2 - diameter * 0.36, D - 12, W / 2 + diameter * 0.36, D + 10, middle - diameter * 0.36, middle + diameter * 0.36, ROLLER, true));
  } else {
    parts.push(frame.box("metal", W * 0.25, D - 10, W * 0.75, D + 18, H - 170, H - 152, rounded(6)));
  }
  return parts;
}

function tvStand(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const screen = Math.min(W * 0.8, 1450);
  const tall = screen * 9 / 16;
  return [
    frame.box("dark", 30, 30, W - 30, D - 30, 0, 60),
    frame.box("wood", 0, 0, W, D, 60, H, rounded(10)),
    ...fronts(frame, 0, W, D, 70, H - 10, Math.max(2, Math.round(W / 600)), "none"),
    frame.box("dark", W / 2 - 120, D * 0.25, W / 2 + 120, D * 0.55, H, H + 15, rounded(5)),
    frame.box("dark", W / 2 - 25, D * 0.18, W / 2 + 25, D * 0.24, H, H + 120),
    frame.box("dark", (W - screen) / 2, D * 0.12, (W + screen) / 2, D * 0.18, H + 80, H + 80 + tall, rounded(8))
  ];
}

function toilet(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const cistern = D * 0.25;
  return [
    frame.box("sanitary", W * 0.14, 0, W * 0.86, cistern, 0, 780, rounded(30)),
    frame.box("metal", W * 0.44, cistern - 8, W * 0.56, cistern + 4, 735, 742),
    // The bowl: a pedestal flaring to the rim, and the seat and lid over it.
    frame.ellipse("sanitary", W / 2, D * 0.56, W * 0.22, D * 0.27, 0, H - 30, { shape: "round", taper: 1.55 }, 28),
    frame.ellipse("sanitary", W / 2, D * 0.6, W * 0.37, D * 0.38, H - 30, H, ROUND, 28)
  ];
}

/**
 * A squat pan (TOILET TYPE=SQUAT), set in the floor with its rim `H` proud of it: a white ceramic plate, a raised rim
 * round the bowl, a hood over the bowl's end toward the wall, a footrest each side toward the open end and the drain at
 * the bottom of the bowl. The flush cistern hangs high on the wall behind it, its pipe down the wall and into the hood.
 */
function squatToilet(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const pan = Math.min(D, D * SQUAT_TOILET.pan / 700);
  const top = D - pan;
  const d = (share: number): number => top + pan * share;
  const middle = W / 2;
  const plate = H * 0.5;
  const r = W * 0.2;
  const rim = 28;
  const bowl = { top: d(0.12), bottom: d(0.9) };
  // Half of the stadium round the bowl: out along the rim on one side, back along the bowl's edge.
  const half = (side: 1 | -1): LocalPoint[] => {
    const arc = (radius: number, from: number, to: number, centre: number): LocalPoint[] =>
      Array.from({ length: 7 }, (_, k) => {
        const angle = from + (to - from) * k / 6;
        return { a: middle + side * radius * Math.sin(angle), d: centre - radius * Math.cos(angle) };
      });
    const outer = [...arc(r + rim, 0, Math.PI / 2, bowl.top + r), ...arc(r + rim, Math.PI / 2, Math.PI, bowl.bottom - r)];
    const inner = [...arc(r, 0, Math.PI / 2, bowl.top + r), ...arc(r, Math.PI / 2, Math.PI, bowl.bottom - r)].reverse();
    return [...outer, ...inner];
  };
  const hood = Array.from({ length: 9 }, (_, k) => {
    const angle = Math.PI * k / 8;
    return { a: middle - (r + rim) * Math.cos(angle), d: bowl.top + r - (r + rim) * Math.sin(angle) };
  });
  const cistern = SQUAT_TOILET.cistern;
  const across = Math.min(W * 0.45, 200);
  const foot = { width: W * 0.17, d0: d(0.46), d1: d(0.86) };
  return [
    frame.box("sanitary", 0, top, W, D, 0, plate, rounded(Math.min(90, W * 0.2))),
    frame.polygon("sanitary", half(-1), plate, H + 8),
    frame.polygon("sanitary", half(1), plate, H + 8),
    frame.polygon("sanitary", hood, plate, 110, { shape: "round", taper: 0.6 }),
    frame.box("sanitary", W * 0.04, foot.d0, W * 0.04 + foot.width, foot.d1, plate, H + 4, rounded(15)),
    frame.box("sanitary", W * 0.96 - foot.width, foot.d0, W * 0.96, foot.d1, plate, H + 4, rounded(15)),
    frame.ellipse("dark", middle, d(0.78), r * 0.45, r * 0.45, plate, plate + 1, ROUND, 16),
    frame.box("sanitary", middle - across, 0, middle + across, cistern.depth, cistern.bottom, cistern.top, rounded(20)),
    frame.box("metal", middle - 16, 20, middle + 16, 52, 40, cistern.bottom),
    frame.box("metal", middle - 16, 20, middle + 16, bowl.top + 20, 40, 72)
  ];
}

/**
 * An outline for a ROUND side that has corners as well as curves: a point 1mm to each side of every corner sharper than
 * 45 degrees, so that only the curves shade as curves.
 */
function crisp(points: readonly LocalPoint[]): LocalPoint[] {
  return points.flatMap((point, index) => {
    const before = points[(index + points.length - 1) % points.length]!;
    const after = points[(index + 1) % points.length]!;
    const back = Math.hypot(before.a - point.a, before.d - point.d);
    const on = Math.hypot(after.a - point.a, after.d - point.d);
    const along = ((point.a - before.a) * (after.a - point.a) + (point.d - before.d) * (after.d - point.d)) / (back * on);
    if (along > Math.SQRT1_2) return [point];
    const toward = (end: LocalPoint, length: number): LocalPoint => ({ a: point.a + (end.a - point.a) / length, d: point.d + (end.d - point.d) / length });
    return [toward(before, back), point, toward(after, on)];
  });
}

/**
 * A bidet: a white ceramic body, its underside sweeping up to the round front, the bowl open in its top with the drain
 * at the bottom, and a short mixer tap on the ledge behind it. Hung, the body is BIDET_BOTTOM off the floor;
 * otherwise it is shallower, on a narrower foot with a round front that reaches from the wall to short of its own.
 */
function bidet(frame: LocalFrame, H: number, hung: boolean): Part[] {
  const { width: W, depth: D } = frame;
  const { front, bowl, tap: tapAt, drain } = bidetGeometry(W, D);
  const middle = W / 2;
  // The bowl's floor. The body below it is solid, and the rim above it runs round the bowl in two halves.
  const floor = H - 120;
  const steps = Array.from({ length: 9 }, (_, k) => Math.PI / 2 * k / 8);
  const outer = steps.map((angle) => ({ half: middle * Math.cos(angle), d: front + (D - front) * Math.sin(angle) }));
  const inner = steps.map((angle) => ({ half: (bowl.a1 - bowl.a0) / 2 * Math.cos(angle), d: bowl.front + (bowl.d1 - bowl.front) * Math.sin(angle) }));
  const rim = (side: 1 | -1): LocalPoint[] => crisp([
    { a: middle, d: 0 },
    { a: middle + side * middle, d: 0 },
    ...outer.map((point) => ({ a: middle + side * point.half, d: point.d })),
    ...[...inner].reverse().map((point) => ({ a: middle + side * point.half, d: point.d })),
    { a: side > 0 ? bowl.a1 : bowl.a0, d: bowl.d0 },
    { a: middle, d: bowl.d0 }
  ]);
  // Each cross-section of the body: flat on top, round below, and lifted off `underside` toward the front.
  const underside = hung ? BIDET_BOTTOM : BIDET.foot.top;
  const section = (half: number, d: number): { d: number; ring: LocalRing } => {
    const out = Math.max(0, (d / D - 0.55) / 0.45);
    const deep = (floor - underside) * (1 - 0.94 * out ** 2.2);
    return { d, ring: Array.from({ length: 13 }, (_, k) => {
      const angle = Math.PI * k / 12;
      return { a: middle - half * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.55, z: floor - deep * Math.sin(angle) ** 0.55 };
    }) };
  };
  const body = [0, 0.5, 0.8].map((share) => section(middle, front * share));
  // The foot runs up into the body, short of the bowl's floor.
  const half = BIDET.foot.width / 2 * W / FURNITURE_DEFAULT_WIDTHS.BIDET;
  const length = BIDET.foot.length * D / FURNITURE_DEPTHS.BIDET;
  const foot = (): LocalPoint[] => crisp([
    { a: middle - half, d: 0 },
    { a: middle + half, d: 0 },
    ...steps.map((angle) => ({ a: middle + half * Math.cos(angle), d: length - half * (1 - Math.sin(angle)) })),
    ...steps.slice(0, -1).reverse().map((angle) => ({ a: middle - half * Math.cos(angle), d: length - half * (1 - Math.sin(angle)) }))
  ]);
  return [
    ...(hung ? [] : [frame.polygon("sanitary", foot(), 0, floor - 10, ROUND)]),
    frame.loft("sanitary", [...body, ...outer.map((point) => section(Math.max(point.half, 4), point.d))]),
    frame.polygon("sanitary", rim(-1), floor, H, ROUND),
    frame.polygon("sanitary", rim(1), floor, H, ROUND),
    frame.ellipse("metal", middle, drain, 32, 32, floor, floor + 5, ROUND, 16),
    frame.ellipse("metal", middle, tapAt, 21, 21, H, H + 105, ROUND, 16),
    frame.box("metal", middle - 12, tapAt, middle + 12, tapAt + D * 0.2, H + 62, H + 84, rounded(9)),
    frame.box("metal", middle - 9, tapAt - 15, middle + 9, tapAt + D * 0.14, H + 108, H + 120, rounded(5))
  ];
}

/** A corner bath: a rim and a panel down to the floor round its outline, the bowl's floor inside, and a tap by the wall. */
function cornerBath(item: ResolvedFurniture, floor: number, H: number): Part[] {
  const { width: W, depth: D } = item;
  const geometry = bathGeometry(W, D, item.corner!.shape, item.corner!.at);
  const frame = LocalFrame.of(item, floor, geometry.mirrored);
  const rim = Math.min(110, Math.min(W, D) * 0.1);
  const outer = geometry.outline;
  const bowl = geometry.bowl(rim);
  const at = W * 0.42;
  return [
    ...outer.map((point, index) => {
      const next = (index + 1) % outer.length;
      return frame.polygon("sanitary", [point, outer[next]!, bowl[next]!, bowl[index]!], 0, H);
    }),
    frame.polygon("sanitary", bowl, 0, 170),
    frame.ellipse("metal", at, D * 0.42, 35, 35, 170, 174, ROUND, 16),
    ...tap(frame, at, rim / 2, H, rim / 2 + 90)
  ];
}

function bathtub(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const rim = Math.min(90, D * 0.12);
  const hole = { a0: rim, d0: rim, a1: W - rim, d1: D - rim };
  return [
    frame.box("sanitary", 0, 0, W, hole.d0, 0, H, rounded(20)),
    frame.box("sanitary", 0, hole.d1, W, D, 0, H, rounded(20)),
    frame.box("sanitary", 0, hole.d0 - 5, hole.a0, hole.d1 + 5, 0, H, rounded(20)),
    frame.box("sanitary", hole.a1, hole.d0 - 5, W, hole.d1 + 5, 0, H, rounded(20)),
    frame.box("sanitary", hole.a0 - 5, hole.d0 - 5, hole.a1 + 5, hole.d1 + 5, 0, 170, rounded(60)),
    ...tap(frame, W - rim / 2, D / 2, H, 0).slice(0, 1),
    frame.box("metal", W - rim - 120, D / 2 - 14, W - rim / 2, D / 2 + 14, H + 170, H + 198, rounded(10))
  ];
}

/** Glass along the edge from p to q (local points), set in by `inset` toward the inside of the tray. */
function glassAlong(frame: LocalFrame, p: LocalPoint, q: LocalPoint, inside: LocalPoint, z0: number, z1: number): Part {
  const length = Math.hypot(q.a - p.a, q.d - p.d);
  let n = { a: -(q.d - p.d) / length, d: (q.a - p.a) / length };
  // Point the normal at the inside of the tray.
  const mid = { a: (p.a + q.a) / 2, d: (p.d + q.d) / 2 };
  if ((inside.a - mid.a) * n.a + (inside.d - mid.d) * n.d < 0) n = { a: -n.a, d: -n.d };
  const near = 6;
  const far = 14;
  const points = [
    { a: p.a + n.a * near, d: p.d + n.d * near },
    { a: q.a + n.a * near, d: q.d + n.d * near },
    { a: q.a + n.a * far, d: q.d + n.d * far },
    { a: p.a + n.a * far, d: p.d + n.d * far }
  ];
  return frame.polygon("glass", points, z0, z1);
}

/** A shower's glass along one edge of its tray, left out where a partition stands along it. */
function showerGlass(frame: LocalFrame, p: LocalPoint, q: LocalPoint, inside: LocalPoint, z0: number, z1: number, partitions: readonly ResolvedPartition[]): Part[] {
  const [from, to] = [frame.at(p.a, p.d), frame.at(q.a, q.d)];
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const local = (point: Point): LocalPoint => {
    const share = Math.hypot(point.x - from.x, point.y - from.y) / length;
    return { a: p.a + (q.a - p.a) * share, d: p.d + (q.d - p.d) * share };
  };
  return edgeWithoutPartitions(from, to, partitions).map(([a, b]) => glassAlong(frame, local(a), local(b), inside, z0, z1));
}

function shower(item: ResolvedFurniture, floor: number, H: number, partitions: readonly ResolvedPartition[]): Part[] {
  const tray = 100;
  if (!item.enclosure) {
    const frame = LocalFrame.of(item, floor);
    const { width: W, depth: D } = frame;
    const inside = { a: W / 2, d: D / 2 };
    return [
      frame.box("sanitary", 0, 0, W, D, 0, tray, rounded(15)),
      frame.ellipse("metal", W / 2, D / 2, 45, 45, tray, tray + 2, ROUND, 16),
      ...showerGlass(frame, { a: 0, d: D }, { a: W, d: D }, inside, tray, H, partitions),
      ...showerGlass(frame, { a: W, d: D }, { a: W, d: 0 }, inside, tray, H, partitions),
      ...showerHead(frame, W / 2, H)
    ];
  }
  const geometry = showerGeometry(item.width, item.depth, item.enclosure.shape, item.enclosure.at);
  const frame = LocalFrame.of(item, floor, geometry.mirrored);
  const { width: W, depth: D } = frame;
  const inside = { a: W * 0.35, d: D * 0.35 };
  const parts: Part[] = [frame.polygon("sanitary", geometry.outline, 0, tray)];
  parts.push(frame.ellipse("metal", W * 0.4, D * 0.4, 45, 45, tray, tray + 2, ROUND, 16));
  // Glass on every edge of the tray that is not against a wall: not the back (d = 0) and not the closed end (a = 0).
  const outline = geometry.outline;
  const front = item.enclosure.shape === "WALK_IN" ? W - (geometry.entry ?? 0) : W;
  for (let index = 0; index < outline.length; index += 1) {
    const p = outline[index]!;
    const q = outline[(index + 1) % outline.length]!;
    const onWall = (Math.abs(p.d) < 1 && Math.abs(q.d) < 1) || (Math.abs(p.a) < 1 && Math.abs(q.a) < 1);
    if (onWall) continue;
    if (item.enclosure.shape === "WALK_IN") {
      // Only the fixed screen along the front, from the closed end to the entry.
      if (!(Math.abs(p.d - D) < 1 && Math.abs(q.d - D) < 1)) continue;
      parts.push(...showerGlass(frame, { a: 0, d: D }, { a: front, d: D }, inside, tray, H, partitions));
      continue;
    }
    parts.push(...showerGlass(frame, p, q, inside, tray, H, partitions));
  }
  parts.push(...showerHead(frame, W * 0.4, H));
  return parts;
}

function showerHead(frame: LocalFrame, a: number, H: number): Part[] {
  return [
    frame.box("metal", a - 10, 0, a + 10, 30, 1000, H - 80),
    frame.box("metal", a - 10, 0, a + 10, 220, H - 100, H - 80),
    frame.ellipse("metal", a, 220, 100, 100, H - 120, H - 100, ROUND, 24)
  ];
}

function lounger(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const head = D * 0.3;
  return [
    ...legs(frame, "metal", 0, 0, W, D, 35, 20, H - 160),
    frame.box("wood", 0, 0, W, D, H - 160, H - 110, rounded(12)),
    frame.box("linen", 20, head, W - 20, D - 10, H - 110, H, rounded(35)),
    // The raised backrest at the head.
    frame.box("linen", 20, 10, W - 20, head + 20, H - 110, H + 330, { shape: "rounded", radius: 35, taper: 1 })
  ];
}

/** A bench in a hall or on a terrace: a seat of slats, H high, on open legs, with nothing but the floor under it. */
function bench(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const slats = Math.max(2, Math.round(D / 120));
  const pitch = D / slats;
  const under = H - 36;
  const parts: Part[] = [];
  for (let index = 0; index < slats; index += 1) parts.push(frame.box("wood", 0, index * pitch + 6, W, (index + 1) * pitch - 6, under, H, rounded(8)));
  // A pair of legs near each end, and more under a long one, each pair joined by a bearer the slats lie on.
  const size = Math.min(55, W / 6, D / 4);
  const side = Math.min(60, W * 0.08);
  const inset = Math.min(30, D * 0.08);
  const pairs = Math.max(2, Math.round(W / 1400) + 1);
  for (let index = 0; index < pairs; index += 1) {
    const a = side + index * (W - 2 * side - size) / (pairs - 1);
    parts.push(frame.box("wood", a, inset, a + size, inset + size, 0, under));
    parts.push(frame.box("wood", a, D - inset - size, a + size, D - inset, 0, under));
    parts.push(frame.box("wood", a + size * 0.15, inset + size, a + size * 0.85, D - inset - size, under - 60, under));
  }
  return parts;
}

/**
 * A sauna's benches in tiers (benchTierLayout), stepping down from the wall: each tier's slats on bearers that stand on
 * the floor, a slatted riser under the front of each tier down to the tier in front of it (to the floor under the
 * lowest), and two backrest boards on the wall above the upper bench. TIERS=1 is a single high bench, without the boards.
 */
function saunaBench(frame: LocalFrame, tiers: number): Part[] {
  const { width: W, depth: D } = frame;
  const layout = benchTierLayout(D, tiers);
  const posts = Math.max(2, Math.round(W / 900) + 1);
  const parts: Part[] = [];
  for (const [index, tier] of layout.entries()) {
    const { d0, d1, top } = tier;
    const slats = Math.max(2, Math.round((d1 - d0) / 120));
    const pitch = (d1 - d0) / slats;
    for (let slat = 0; slat < slats; slat += 1) parts.push(frame.box("wood", 0, d0 + slat * pitch + 6, W, d0 + (slat + 1) * pitch - 6, top - 36, top, rounded(8)));
    for (let post = 0; post < posts; post += 1) {
      const a = Math.min(W - 45, post * (W - 45) / (posts - 1));
      parts.push(frame.box("wood", a, d0, a + 45, d1 - 25, 0, top - 36));
    }
    // The riser: from the tier in front's slats, or the floor, up to under this tier's front.
    const below = layout[index + 1]?.top ?? 0;
    for (let z = below + 40; z < top - 80; z += 110) parts.push(frame.box("wood", 0, d1 - 25, W, d1 - 3, z, Math.min(z + 90, top - 46), rounded(6)));
  }
  // The backrest: two boards on the wall, at the small of the back and the shoulders of a bather on the upper bench.
  if (tiers === 1) return parts;
  const upper = layout[0]!.top;
  for (const z of [upper + 180, upper + 380]) parts.push(frame.box("wood", 0, 0, W, 24, z, z + 90, rounded(6)));
  return parts;
}

/**
 * A row of coat hooks on the wall: a board up to H, a hook every 150mm or so at HOOKS_LINE, and a coat hanging down to
 * HOOKS_HEM from some of them, at least 450mm apart and clear of the ends. All of it stays within its DEPTH.
 */
function hooks(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const board = Math.min(22, D * 0.25);
  const parts: Part[] = [frame.box("wood", 0, 0, W, board, HOOKS_LINE - 80, H, rounded(4))];
  const count = Math.max(2, Math.round(W / 150));
  const at = Array.from({ length: count }, (_, index) => W * (index + 0.5) / count);
  for (const a of at) {
    // The stem out from the board, and its tip turned up.
    parts.push(frame.box("metal", a - 8, board, a + 8, D - 12, HOOKS_LINE - 10, HOOKS_LINE + 6, rounded(4)));
    parts.push(frame.box("metal", a - 8, D - 24, a + 8, D - 6, HOOKS_LINE - 10, HOOKS_LINE + 40, rounded(4)));
  }
  let last = -Infinity;
  let coats = 0;
  for (const a of at) {
    if (a < 200 || a > W - 200 || a - last < 450) continue;
    last = a;
    // Every other one a long coat and a shorter jacket, in two colours.
    parts.push(...coat(frame, a, board + 4, D - 6, coats % 2 === 0 ? "soft" : "linen", HOOKS_HEM + (coats % 2) * 200));
    coats += 1;
  }
  return parts;
}

/** A mirror's frame: how wide its edge is, and how far the glass sits back from the frame's front. */
const MIRROR_FRAME = 18;
const MIRROR_RECESS = 4;

/**
 * Where a MIRROR's glass is, `floor` up: its bottom and top, and its face, `d` from the wall. One over a basin or a chest
 * runs from MIRROR_BOTTOM to H, a full-length (TALL) one from MIRROR_TALL_BOTTOM to MIRROR_TALL_TOP, both under the
 * ceiling. The viewer hangs its reflection there.
 */
export function mirrorGlass(item: ResolvedFurniture, ceiling = Infinity): { a0: number; a1: number; d: number; z0: number; z1: number } {
  const z0 = item.tall ? MIRROR_TALL_BOTTOM : MIRROR_BOTTOM;
  const top = Math.min(item.tall ? MIRROR_TALL_TOP : FURNITURE_HEIGHTS.MIRROR, ceiling - 50);
  const edge = Math.min(MIRROR_FRAME, item.width / 6);
  return { a0: edge, a1: item.width - edge, d: Math.max(2, item.depth - MIRROR_RECESS), z0: z0 + edge, z1: Math.max(z0 + 3 * edge, top) - edge };
}

/** A mirror: a thin metal frame on the wall round a pane of mirror glass, set back a little in it. */
function mirror(item: ResolvedFurniture, frame: LocalFrame, ceiling: number): Part[] {
  const { width: W, depth: D } = frame;
  const glass = mirrorGlass(item, ceiling);
  return framedGlass(frame, glass, 0, W, D, glass.z0 - glass.a0, glass.z1 + glass.a0);
}

/** A pane of mirror glass in a metal frame from a0 to a1, D deep, z0 to z1 up, with a dark back. */
function framedGlass(frame: LocalFrame, glass: ReturnType<typeof mirrorGlass>, a0: number, a1: number, D: number, z0: number, z1: number): Part[] {
  return [
    frame.box("dark", glass.a0, 0, glass.a1, glass.d - 6, glass.z0, glass.z1),
    frame.box("mirror", glass.a0, glass.d - 6, glass.a1, glass.d, glass.z0, glass.z1),
    frame.box("metal", a0, 0, a1, D, z0, glass.z0),
    frame.box("metal", a0, 0, a1, D, glass.z1, z1),
    frame.box("metal", a0, 0, glass.a0, D, glass.z0, glass.z1),
    frame.box("metal", glass.a1, 0, a1, D, glass.z0, glass.z1)
  ];
}

/** The same, oval: as high and as wide as the box from a0 to a1 and z0 to z1. Its frame is two halves, left and right. */
function ovalGlass(frame: LocalFrame, glass: ReturnType<typeof mirrorGlass>, a0: number, a1: number, D: number, z0: number, z1: number): Part[] {
  const [a, z] = [(a0 + a1) / 2, (z0 + z1) / 2];
  const arc = (ra: number, rz: number, from: number, pieces: number): LocalRing => Array.from({ length: pieces + 1 }, (_, k) => {
    const angle = from + (2 * Math.PI * k) / OVAL_MIRROR_SEGMENTS;
    return { a: a + ra * Math.cos(angle), z: z + rz * Math.sin(angle) };
  });
  const [ra, rz] = [(glass.a1 - glass.a0) / 2, (glass.z1 - glass.z0) / 2];
  const slab = (material: Material, ring: LocalRing, d0: number, d1: number): Part => frame.loft(material, [{ d: d0, ring }, { d: d1, ring }]);
  const pane = arc(ra, rz, 0, OVAL_MIRROR_SEGMENTS - 1);
  return [
    slab("dark", pane, 0, glass.d - 6),
    slab("mirror", pane, glass.d - 6, glass.d),
    ...[-Math.PI / 2, Math.PI / 2].map((from) => {
      const half = OVAL_MIRROR_SEGMENTS / 2;
      return slab("metal", [...arc((a1 - a0) / 2, (z1 - z0) / 2, from, half), ...arc(ra, rz, from, half).reverse()], 0, D);
    })
  ];
}

/**
 * A coat hung by its collar from the hook at `a`, flat against the wall between d0 and d1: a collar round the hook,
 * rounded shoulders, a body oval in plan that flares out to its hem, and a sleeve down each side.
 */
function coat(frame: LocalFrame, a: number, d0: number, d1: number, material: Material, hem: number): Part[] {
  const d = (d0 + d1) / 2;
  const half = (d1 - d0) / 2;
  const top = HOOKS_LINE - 30;
  const shoulders = top - 150;
  const cuff = Math.max(hem + 60, shoulders - 430);
  return [
    frame.box(material, a - 70, d0 + 8, a + 70, d1, top - 90, top + 10, { shape: "ellipsoid" }),
    frame.box(material, a - 165, d0, a + 165, d1, shoulders - 90, top - 40, { shape: "ellipsoid" }),
    frame.ellipse(material, a, d, 180, half, hem, shoulders, { shape: "round", taper: 0.8 }),
    ...[-1, 1].map((side) => frame.ellipse(material, a + side * 168, d + half * 0.15, 42, half * 0.7, cuff, shoulders - 20, { shape: "round", taper: 1.15 }, 16))
  ];
}

/**
 * A shoe bench: two sides, a padded seat at H, and open shelves under it, divided into bays about 400mm wide with a
 * pair of shoes in each.
 */
function shoeBench(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const side = 18;
  const cushion = 40;
  const seat = H - cushion;
  const shelf = (seat - 25) / 2;
  const parts: Part[] = [
    frame.box("wood", 0, 0, side, D, 0, seat - 20),
    frame.box("wood", W - side, 0, W, D, 0, seat - 20),
    frame.box("wood", 0, 0, W, D, seat - 20, seat, rounded(4)),
    frame.box("soft", 10, 10, W - 10, D - 10, seat, H, rounded(15)),
    frame.box("wood", side, 0, W - side, 12, 30, seat - 20),
    frame.box("wood", side, 0, W - side, D - 10, 30, 48),
    frame.box("wood", side, 0, W - side, D - 10, shelf, shelf + 18)
  ];
  const bays = Math.max(2, Math.round(W / 400));
  const bay = (W - 2 * side) / bays;
  for (let index = 1; index < bays; index += 1) {
    const a = side + bay * index;
    parts.push(frame.box("wood", a - 8, 12, a + 8, D - 10, 48, seat - 20));
  }
  // A pair of shoes in each bay, on the lower shelf and on the upper one, toes out.
  const length = Math.min(260, D - 50);
  for (let index = 0; index < bays; index += 1) {
    const middle = side + bay * (index + 0.5);
    const shoe = Math.min(95, bay / 2 - 20);
    for (const [z, material] of [[48, "dark"], [shelf + 18, index % 2 === 0 ? "linen" : "dark"]] as const) {
      for (const a of [middle - shoe - 6, middle + 6]) {
        parts.push(frame.box(material, a, D - 20 - length, a + shoe, D - 20, z, z + Math.min(90, shelf - 70), rounded(30)));
      }
    }
  }
  return parts;
}

function heater(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const casing = H * 0.78;
  const parts: Part[] = [
    ...legs(frame, "dark", 0, 0, W, D, 40, 20, 80),
    frame.box("dark", 0, 0, W, D, 80, casing, rounded(25)),
    frame.box("metal", W * 0.1, D * 0.1, W * 0.9, D * 0.9, casing - 10, casing + 5)
  ];
  // A heap of stones.
  const stone = Math.min(W, D) * 0.2;
  [[0.3, 0.3], [0.62, 0.28], [0.75, 0.55], [0.4, 0.58], [0.58, 0.75], [0.28, 0.76], [0.5, 0.48]].forEach(([x, y], index) => {
    const a = W * x!;
    const d = D * y!;
    const z = casing + (index === 6 ? stone * 0.6 : 0);
    parts.push({ ...frame.box("stone", a - stone / 2, d - stone / 2, a + stone / 2, d + stone / 2, z, Math.min(H, z + stone * 0.8), { shape: "ellipsoid", rough: 0.15 }) });
  });
  return parts;
}

/** A fire's flames in the firebox, shown when a reader lights it, and the point its light comes from. */
export interface Fire {
  flames: Part[];
  /** On the plan, mm, and up from the first storey's floor. */
  light: { x: number; y: number; z: number };
}

const lightAt = (frame: LocalFrame, a: number, d: number, z: number): Fire["light"] => ({ ...frame.at(a, d), z: frame.floor + z });

/** Logs on the firebox's floor and flames over them, round (a, d) and `across` wide, from `z` up. */
function logsAndFlames(frame: LocalFrame, a: number, d: number, across: number, z: number, tall: number): { logs: Part[]; flames: Part[] } {
  const log = Math.min(110, across * 0.2);
  const logs = [-0.22, 0.22].map((shift) => frame.box("bark", a - across / 2, d + shift * log * 2 - log / 2, a + across / 2, d + shift * log * 2 + log / 2, z, z + log, ROLLER));
  logs.push(frame.box("bark", a - across * 0.35, d - log / 2, a + across * 0.35, d + log / 2, z + log * 0.8, z + log * 1.8, ROLLER));
  const flames = [-0.28, 0, 0.28].map((shift, index) => {
    const height = tall * (index === 1 ? 1 : 0.72);
    const r = across * (index === 1 ? 0.2 : 0.15);
    return frame.box("flame", a + shift * across - r, d - r * 0.7, a + shift * across + r, d + r * 0.7, z + log, z + log + height, { shape: "ellipsoid", rough: 0.2 });
  });
  return { logs, flames };
}

/**
 * A fireplace: against its wall a stone surround with a dark firebox in the middle of its front and a mantel shelf on
 * top, on a stone hearth that reaches HEARTH_DEPTH out in front; CORNER=START|END the same across its corner; and
 * TYPE=FREESTANDING a black metal stove on a hearth plate, with a glass door, its flue pipe rising from its top and
 * running back to its wall. Its logs lie in the firebox; the flames are the fire's, shown only once it is lit.
 */
function fireplace(item: ResolvedFurniture, floor: number, H: number): { parts: Part[]; fire: Fire } {
  const W = item.width;
  const D = item.depth;
  const kind = item.fireplace?.type;
  if (kind === "FREESTANDING") {
    const frame = LocalFrame.of(item, floor);
    const back = Math.max(-item.padding, -HEARTH_SIDE);
    const wall = 60;
    const bottom = 160;
    const door = { a0: W * 0.18, a1: W * 0.82, z0: bottom + 120, z1: H - 200 };
    const parts: Part[] = [
      frame.box("stone", -HEARTH_SIDE, back, W + HEARTH_SIDE, D + HEARTH_DEPTH, 0, 20),
      ...legs(frame, "dark", wall, wall, W - wall, D - wall, 40, 20, bottom),
      frame.box("dark", 0, 0, W, D * 0.35, bottom, H, rounded(15)),
      frame.box("dark", 0, 0, wall, D, bottom, H),
      frame.box("dark", W - wall, 0, W, D, bottom, H),
      frame.box("dark", 0, 0, W, D, bottom, door.z0),
      frame.box("dark", 0, 0, W, D, door.z1, H, rounded(15)),
      frame.box("dark", wall, D - 30, door.a0, D, door.z0, door.z1),
      frame.box("dark", door.a1, D - 30, W - wall, D, door.z0, door.z1),
      frame.box("glass", door.a0, D - 20, door.a1, D - 12, door.z0, door.z1),
      frame.box("metal", door.a1 - 50, D, door.a1 - 30, D + 30, (door.z0 + door.z1) / 2 - 60, (door.z0 + door.z1) / 2 + 60),
      // The flue pipe: up from the top, then back into the wall behind.
      frame.ellipse("dark", W / 2, D * 0.35, 75, 75, H, H + 650, ROUND, 20),
      frame.box("dark", W / 2 - 75, -item.padding, W / 2 + 75, D * 0.35 + 75, H + 500, H + 650, ROLLER, true)
    ];
    const { logs, flames } = logsAndFlames(frame, W / 2, D * 0.62, (door.a1 - door.a0) * 0.8, door.z0 - 100, (door.z1 - door.z0) * 0.6);
    return { parts: [...parts, ...logs], fire: { flames, light: lightAt(frame, W / 2, D + 200, (door.z0 + door.z1) / 2) } };
  }
  const opening = { z0: FIREBOX_BOTTOM, z1: FIREBOX_BOTTOM + FIREBOX_HEIGHT };
  const shelf = 70;
  if (kind === "CORNER") {
    const geometry = cornerFireplace(W, D, item.fireplace!.type === "CORNER" ? item.fireplace!.at : "START");
    const frame = LocalFrame.of(item, floor, geometry.mirrored);
    const [p, q] = geometry.front;
    const toward = (from: LocalPoint, to: LocalPoint, share: number): LocalPoint => ({ a: from.a + (to.a - from.a) * share, d: from.d + (to.d - from.d) * share });
    const corner = { a: 0, d: 0 };
    // The firebox: the middle of the front, set back halfway to the corner.
    const left = toward(p, q, 0.22);
    const right = toward(p, q, 0.78);
    const leftBack = toward(left, corner, 0.5);
    const rightBack = toward(right, corner, 0.5);
    const middle = toward(toward(p, q, 0.5), corner, 0.25);
    const across = Math.hypot(right.a - left.a, right.d - left.d);
    const parts: Part[] = [
      frame.polygon("stone", geometry.hearth, 0, 30),
      frame.polygon("stone", geometry.outline, 0, opening.z0),
      frame.polygon("stone", [corner, { a: W, d: 0 }, p, left, leftBack], opening.z0, opening.z1),
      frame.polygon("stone", [corner, rightBack, right, q, { a: 0, d: D }], opening.z0, opening.z1),
      frame.polygon("dark", [corner, leftBack, rightBack], opening.z0, opening.z1),
      frame.polygon("stone", geometry.outline, opening.z1, H - shelf),
      frame.polygon("wood", geometry.outline, H - shelf, H)
    ];
    const { logs, flames } = logsAndFlames(frame, middle.a, middle.d, across * 0.6, opening.z0, FIREBOX_HEIGHT * 0.55);
    const front = toward(p, q, 0.5);
    const out = toward(front, middle, -1);
    return { parts: [...parts, ...logs], fire: { flames, light: lightAt(frame, out.a, out.d, opening.z0 + FIREBOX_HEIGHT * 0.45) } };
  }
  const frame = LocalFrame.of(item, floor);
  const jamb = Math.min(W * 0.2, 250);
  const back = D * 0.35;
  const parts: Part[] = [
    frame.box("stone", -HEARTH_SIDE, D, W + HEARTH_SIDE, D + HEARTH_DEPTH, 0, 30),
    frame.box("stone", 0, 0, W, D, 0, opening.z0),
    frame.box("stone", 0, 0, jamb, D, opening.z0, opening.z1),
    frame.box("stone", W - jamb, 0, W, D, opening.z0, opening.z1),
    frame.box("dark", jamb, 0, W - jamb, back, opening.z0, opening.z1),
    frame.box("stone", 0, 0, W, D, opening.z1, H - shelf),
    frame.box("wood", -40, 0, W + 40, D + 40, H - shelf, H)
  ];
  const { logs, flames } = logsAndFlames(frame, W / 2, (back + D) / 2, (W - 2 * jamb) * 0.6, opening.z0, FIREBOX_HEIGHT * 0.55);
  return { parts: [...parts, ...logs], fire: { flames, light: lightAt(frame, W / 2, D + 250, opening.z0 + FIREBOX_HEIGHT * 0.45) } };
}

function barbecue(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  if (W < 900) {
    const radius = Math.min(W, D) / 2;
    const middle = { a: W / 2, d: D / 2 };
    const parts: Part[] = [];
    for (let index = 0; index < 3; index += 1) {
      const angle = Math.PI / 2 + index * 2 * Math.PI / 3;
      const a = middle.a + Math.cos(angle) * radius * 0.6;
      const d = middle.d + Math.sin(angle) * radius * 0.6;
      parts.push(frame.box("metal", a - 14, d - 14, a + 14, d + 14, 0, H * 0.62));
    }
    parts.push(frame.ellipse("dark", middle.a, middle.d, radius, radius, H * 0.5, H - 40, { shape: "ellipsoid" }, 24));
    parts.push(frame.box("metal", middle.a - 70, middle.d - 15, middle.a + 70, middle.d + 15, H - 40, H, rounded(10)));
    return parts;
  }
  const shelf = Math.min(400, W * 0.2);
  const cart = H * 0.78;
  const parts: Part[] = [
    frame.box("dark", shelf, 0, W - shelf, D, 120, cart, rounded(12)),
    ...legs(frame, "metal", shelf, 0, W - shelf, D, 40, 10, 120),
    frame.box("metal", 0, 0, shelf, D * 0.8, cart - 30, cart, rounded(8)),
    frame.box("metal", W - shelf, 0, W, D * 0.8, cart - 30, cart, rounded(8)),
    frame.box("dark", shelf + 20, 30, W - shelf - 20, D * 0.8, cart, H, ROLLER),
    frame.box("metal", shelf + 80, D * 0.8 + 10, W - shelf - 80, D * 0.8 + 40, H * 0.86, H * 0.89, ROLLER)
  ];
  const knobs = Math.max(2, Math.round((W - 2 * shelf) / 250));
  for (let index = 0; index < knobs; index += 1) {
    const a = shelf + (W - 2 * shelf) * (index + 0.5) / knobs;
    parts.push(frame.box("metal", a - 25, D - 2, a + 25, D + 25, cart - 110, cart - 60, ROLLER, true));
  }
  return parts;
}

function pool(item: ResolvedFurniture, frame: LocalFrame): Part[] {
  const { width: W, depth: D } = frame;
  const floor = frame.floor;
  const coping = 150;
  const parts: Part[] = [{ material: "water", footprint: (item.outline ?? item.footprint).map((point) => ({ ...point })), bottom: floor - SLAB_THICKNESS, top: floor - POOL_WATER_DROP }];
  // Coping stones round the edge, on the deck.
  parts.push(frame.box("stone", -coping, -coping, W + coping, 0, -20, 20));
  parts.push(frame.box("stone", -coping, D, W + coping, D + coping, -20, 20));
  parts.push(frame.box("stone", -coping, 0, 0, D, -20, 20));
  parts.push(frame.box("stone", W, 0, W + coping, D, -20, 20));
  if (item.steps) {
    // Entry steps across the named end, as the plan draws them: POOL_STEPS treads POOL_STEP wide (all of them in a
    // third of a short pool), the whole depth of the water, each POOL_STEP_RISE below the last, from the deck down.
    const stair = Math.min(POOL_STEP * POOL_STEPS, W / 3);
    const tread = stair / POOL_STEPS;
    for (let index = 0; index < POOL_STEPS; index += 1) {
      const near = index * tread;
      const [a0, a1] = item.steps === "END" ? [W - near - tread, W - near] : [near, near + tread];
      parts.push(frame.box("stone", a0, 0, a1, D, -SLAB_THICKNESS, -POOL_STEP_RISE * (index + 1)));
    }
  } else {
    // A ladder hung on the front edge near the START end.
    const left = Math.min(600, W * 0.2);
    for (const a of [left, left + 500]) {
      parts.push(frame.box("metal", a - 20, D - 160, a + 20, D + 40, 20, 60, ROLLER, true));
      parts.push(frame.ellipse("metal", a, D - 140, 20, 20, -POOL_WATER_DROP - 80, 40, ROUND, 12));
    }
  }
  return parts;
}

/** A point in a piece's frame with its height: `a` along its wall, `d` into the room, `z` up from its floor. */
interface LocalPoint3 {
  a: number;
  d: number;
  z: number;
}

/**
 * A limb from one point to another, in the piece's frame: a branch, a twig, a palm frond. Its cross-section is a ring
 * `flat` times as wide as it is thick, of the radius `radii` gives at each share `v` of the way along, its middle
 * raised by `lift(v)` above the straight line between the ends (a frond's arch and droop). A limb that goes nowhere
 * across is drawn as an upright post instead.
 */
function limb(frame: LocalFrame, material: Material, from: LocalPoint3, to: LocalPoint3, radii: ReadonlyArray<readonly [number, number]>, flat = 1, lift: (v: number) => number = () => 0): Part {
  const p0 = frame.at(from.a, from.d);
  const p1 = frame.at(to.a, to.d);
  const length = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const widest = Math.max(...radii.map(([, r]) => r)) * flat;
  if (length < 1) {
    const r = Math.max(...radii.map(([, radius]) => radius));
    return frame.ellipse(material, from.a, from.d, r, r, Math.min(from.z, to.z), Math.max(from.z, to.z), { shape: "round", taper: 0.5 }, 8);
  }
  const along = { x: (p1.x - p0.x) / length, y: (p1.y - p0.y) / length };
  const side = { x: -along.y, y: along.x };
  const footprint = [
    { x: p0.x - side.x * widest, y: p0.y - side.y * widest },
    { x: p0.x + side.x * widest, y: p0.y + side.y * widest },
    { x: p1.x + side.x * widest, y: p1.y + side.y * widest },
    { x: p1.x - side.x * widest, y: p1.y - side.y * widest }
  ];
  const middle = (v: number): number => frame.floor + from.z + (to.z - from.z) * v + lift(v);
  const zs = radii.flatMap(([v, r]) => [middle(v) - r, middle(v) + r]);
  const bottom = Math.min(...zs);
  const top = Math.max(...zs);
  const sides = 6;
  const sections = radii.map(([v, r]) => ({
    v,
    ring: Array.from({ length: sides }, (_, k) => {
      const angle = (2 * Math.PI * k) / sides;
      return [0.5 + (r * flat * Math.cos(angle)) / (2 * widest), (middle(v) + r * Math.sin(angle) - bottom) / (top - bottom || 1)] as [number, number];
    })
  }));
  return { material, footprint, bottom, top, form: { shape: "loft", sections } };
}

/** Tags a plant's part with the point it grows from (its middle), its kind, and a seed from its place. */
function tagged(part: Part, kind: number, index: number): Part {
  const xs = part.footprint.map((point) => point.x);
  const ys = part.footprint.map((point) => point.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { ...part, plant: { x, y, z: (part.bottom + part.top) / 2, kind, seed: plantSeed(x, y, index) } };
}

/**
 * Branches spreading from the trunk: `count` limbs from heights round `foot` up and out to `reach` of the radius at
 * `rise`, each with a twig on to the edge of the crown. Hidden in the leaves in summer, they are what a bare tree shows.
 */
function branches(frame: LocalFrame, material: Material, middle: LocalPoint, radius: number, count: number, foot: number, rise: number, top: number, thickness: number, reach = 0.6, turn = 0): Part[] {
  const parts: Part[] = [];
  for (let k = 0; k < count; k += 1) {
    const angle = (2 * Math.PI * (k + turn)) / count + (hash(k, 7) - 0.5) * 0.5;
    const out = (share: number): { a: number; d: number } => ({ a: middle.a + radius * share * Math.cos(angle), d: middle.d + radius * share * Math.sin(angle) });
    const z0 = foot + (rise - foot) * 0.25 * hash(k, 3);
    const z1 = rise + (top - rise) * 0.3 * hash(k, 5);
    const elbow = { ...out(reach * (0.85 + 0.3 * hash(k, 11))), z: z1 };
    parts.push(limb(frame, material, { a: middle.a, d: middle.d, z: z0 }, elbow, [[0, thickness], [1, thickness * 0.45]]));
    parts.push(limb(frame, material, elbow, { ...out(Math.min(0.92, reach + 0.3)), z: z1 + (top - z1) * 0.55 }, [[0, thickness * 0.45], [1, thickness * 0.12]]));
  }
  return parts;
}

/**
 * A tree by its TYPE: a trunk up to its crown (its own solid), and its crown: branches, and leaves that come and go
 * with the seasons, or an evergreen's needles or fronds. A deciduous tree also drops leaves on the ground under it in
 * autumn, part of its trunk, which stands on the ground.
 */
function tree(item: ResolvedFurniture, frame: LocalFrame, H: number): { trunk: Part[]; crown: Part[] } {
  const size = Math.min(item.width, item.depth);
  const middle = { a: item.width / 2, d: item.depth / 2 };
  const radius = size / 2;
  const type = treeType(item);
  const base = TREE_FORMS[type].crownBase;
  const height = H - base;
  const fallen = (kind: number): Part => tagged(frame.ellipse("litter", middle.a, middle.d, radius * 0.8, radius * 0.8, 4, 14, { shape: "round" }, 18), kind, 99);
  switch (type) {
    case "CONIFER": {
      // A tall straight trunk inside tiers of cones, widest at the foot, of needles that stay green all year.
      const trunk = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.35, TREE_TRUNK * 0.35, 0, base, ROUND, 10)];
      const crown: Part[] = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.35, TREE_TRUNK * 0.35, base, base + height * 0.8, { shape: "round", taper: 0.3 }, 10)];
      const tiers = 5;
      for (let k = 0; k < tiers; k += 1) {
        const foot = base + height * (k * 0.19);
        const r = radius * (1 - k * 0.17);
        const top = k === tiers - 1 ? H : foot + height * 0.34;
        crown.push(frame.ellipse("evergreen", middle.a, middle.d, r, r, foot, top, { shape: "round", taper: 0 }, 14));
      }
      return { trunk, crown };
    }
    case "BIRCH": {
      // A slender white trunk up into a tall, narrow crown of small clumps, its branches thin and reaching up.
      const trunk = [frame.ellipse("birch", middle.a, middle.d, TREE_TRUNK * 0.32, TREE_TRUNK * 0.32, 0, base, ROUND, 12)];
      const crown: Part[] = [
        frame.ellipse("birch", middle.a, middle.d, TREE_TRUNK * 0.32, TREE_TRUNK * 0.32, base, base + height * 0.75, { shape: "round", taper: 0.35 }, 12),
        ...branches(frame, "bark", middle, radius, 6, base + height * 0.05, base + height * 0.55, H - 200, 45, 0.55, 0.3)
      ];
      crown.push(...clumps(frame, middle, radius, base, H, [
        [0, 0, 0.5, 0.55, 0.75],
        [0.35, 0.15, 0.38, 0.4, 0.45],
        [-0.3, 0.25, 0.42, 0.4, 0.5],
        [0.05, -0.38, 0.4, 0.4, 0.5],
        [-0.15, -0.1, 0.72, 0.42, 0.4],
        [0.1, 0.12, 0.85, 0.3, 0.3]
      ], PLANT_KINDS.birch));
      return { trunk, crown };
    }
    case "FRUIT": {
      // A short trunk under a low, wide dome, its branches spreading; blossom on the outside of the crown in spring,
      // and the same clumps red with fruit in late summer.
      const trunk = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.4, TREE_TRUNK * 0.4, 0, base, ROUND, 12), fallen(PLANT_KINDS.fruit)];
      const crown: Part[] = [
        frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.4, TREE_TRUNK * 0.4, base, base + height * 0.25, { shape: "round", taper: 0.6 }, 12),
        ...branches(frame, "bark", middle, radius, 5, base + height * 0.1, base + height * 0.45, H - 150, 70, 0.65)
      ];
      crown.push(...clumps(frame, middle, radius, base, H, [
        [0, 0, 0.5, 0.55, 0.7],
        [0.45, 0.15, 0.4, 0.38, 0.55],
        [-0.42, 0.22, 0.42, 0.4, 0.5],
        [0.1, -0.45, 0.4, 0.4, 0.55],
        [-0.25, -0.25, 0.65, 0.45, 0.5],
        [0.22, 0.25, 0.7, 0.42, 0.45]
      ], PLANT_KINDS.fruit));
      for (let k = 0; k < 12; k += 1) {
        const angle = (2 * Math.PI * k) / 12 + hash(k, 13) * 0.4;
        const out = radius * (0.55 + 0.25 * hash(k, 17));
        const z = base + height * (0.35 + 0.45 * hash(k, 19));
        const r = radius * 0.13;
        crown.push(tagged(frame.box("blossom", middle.a + out * Math.cos(angle) - r, middle.d + out * Math.sin(angle) - r, middle.a + out * Math.cos(angle) + r, middle.d + out * Math.sin(angle) + r, z - r * 0.8, z + r * 0.8, { shape: "ellipsoid", rough: 0.3 }), PLANT_KINDS.blossom, k));
      }
      return { trunk, crown };
    }
    case "PALM": {
      // A bare, ringed trunk, and a head of fronds that arch out and droop, green all year. The head sits low enough
      // that a young frond's arch, which rises about 900mm above it, ends at the palm's height.
      const crownTop = H - 950;
      const trunk = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.42, TREE_TRUNK * 0.42, 0, base, { shape: "round", taper: 0.85 }, 10)];
      const crown: Part[] = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK * 0.36, TREE_TRUNK * 0.36, base, crownTop, { shape: "round", taper: 0.8 }, 10)];
      const fronds = 10;
      for (let k = 0; k < fronds; k += 1) {
        const angle = (2 * Math.PI * k) / fronds + (hash(k, 23) - 0.5) * 0.3;
        const young = k % 3 === 0;
        const reach = radius * (young ? 0.6 : 0.95);
        const drop = young ? -200 : Math.min(H - base - 300, 1500);
        const arch = young ? 700 : 450;
        crown.push(limb(frame, "evergreen", { a: middle.a, d: middle.d, z: crownTop },
          { a: middle.a + reach * Math.cos(angle), d: middle.d + reach * Math.sin(angle), z: crownTop - drop },
          [[0, 45], [0.3, 110], [0.75, 80], [1, 0]], 3.2, (v) => arch * Math.sin(Math.PI * v * 0.8)));
      }
      return { trunk, crown };
    }
    default: {
      const trunk = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK / 2 * 0.8, TREE_TRUNK / 2 * 0.8, 0, base + height * 0.35, { shape: "round", taper: 0.45 }, 14), fallen(PLANT_KINDS.tree)];
      const crown = [
        ...branches(frame, "bark", middle, radius, 6, base + height * 0.15, base + height * 0.5, H - 300, 95),
        frame.ellipse("bark", middle.a, middle.d, 70, 70, base + height * 0.3, base + height * 0.8, { shape: "round", taper: 0.3 }, 8),
        ...clumps(frame, middle, radius, base, H, [
          [0, 0, 0.42, 0.62, 0.58],
          [0.42, 0.18, 0.3, 0.42, 0.55],
          [-0.38, 0.26, 0.32, 0.44, 0.52],
          [0.08, -0.42, 0.3, 0.44, 0.55],
          [-0.22, -0.2, 0.58, 0.42, 0.44],
          [0.2, 0.22, 0.62, 0.4, 0.4],
          [0, 0, 0.78, 0.22, 0.36]
        ], PLANT_KINDS.tree)
      ];
      return { trunk, crown };
    }
  }
}

/**
 * Leafy clumps in a round crown: each (x, y) a share of the radius from the middle, z a share of the crown's height
 * from its foot, then its radius across and up as shares of the crown's radius and height. They stay inside the crown.
 * Each is tagged as a plant's leaves of `kind`, which come and go with the seasons; `material` makes them evergreen.
 */
function clumps(frame: LocalFrame, middle: LocalPoint, radius: number, base: number, H: number, layout: ReadonlyArray<readonly [number, number, number, number, number]>, kind: number, material?: Material): Part[] {
  const height = H - base;
  return layout.map(([x, y, z, across, up], index) => {
    const r = Math.min(radius * across, radius * (1 - Math.hypot(x, y)));
    const zc = base + height * z;
    const half = Math.min(height * up / 2, zc - base, H - zc);
    const part = frame.box(material ?? (index % 2 === 0 ? "foliage" : "leaf"), middle.a + x * radius - r, middle.d + y * radius - r, middle.a + x * radius + r, middle.d + y * radius + r, zc - half, zc + half, { shape: "ellipsoid", rough: 0.22 });
    return material ? part : tagged(part, kind, index);
  });
}

/**
 * A bush by its TYPE: leafy clumps on a few twigs, bare in winter; an evergreen's darker clumps, green all year; a
 * flowering bush's clumps with flowers on them in spring and early summer.
 */
function bush(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const radius = Math.min(item.width, item.depth) / 2;
  const middle = { a: item.width / 2, d: item.depth / 2 };
  const type = (item.plantType ?? "DECIDUOUS") as BushType;
  const layout = [
    [0, 0, 0.45, 0.95, 0.9],
    [0.32, -0.25, 0.4, 0.55, 0.7],
    [-0.3, 0.28, 0.42, 0.55, 0.65]
  ] as const;
  if (type === "EVERGREEN") return clumps(frame, middle, radius, 0, H, layout, PLANT_KINDS.bush, "evergreen");
  const parts = [
    ...branches(frame, "bark", middle, radius, 5, 30, H * 0.55, H * 0.95, 22, 0.55),
    ...clumps(frame, middle, radius, 0, H, layout, PLANT_KINDS.bush)
  ];
  if (type === "FLOWERING") {
    for (let k = 0; k < 9; k += 1) {
      const angle = (2 * Math.PI * k) / 9 + hash(k, 29) * 0.5;
      const out = radius * (0.35 + 0.35 * hash(k, 31));
      const z = H * (0.45 + 0.4 * hash(k, 37));
      const r = radius * 0.2;
      parts.push(tagged(frame.box("blossom", middle.a + out * Math.cos(angle) - r, middle.d + out * Math.sin(angle) - r, middle.a + out * Math.cos(angle) + r, middle.d + out * Math.sin(angle) + r, z - r * 0.7, z + r * 0.7, { shape: "ellipsoid", rough: 0.3 }), PLANT_KINDS.flower, k));
    }
  }
  return parts;
}

/**
 * A flower bed: dark soil, and low clumps of leaves in rows with blooms on top, placed and coloured from a fixed hash
 * so a bed looks the same every time.
 */
function flowers(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const parts: Part[] = [frame.box("soil", 0, 0, W, D, 0, 60, rounded(40))];
  const pitch = 300;
  const across = Math.max(1, Math.round(W / pitch));
  const rows = Math.max(1, Math.round(D / pitch));
  for (let i = 0; i < across; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const jitter = (k: number): number => (hash(i, j, k) - 0.5) * 0.35;
      const a = (i + 0.5 + jitter(1)) * W / across;
      const d = (j + 0.5 + jitter(2)) * D / rows;
      const r = Math.min(W / across, D / rows) * (0.34 + 0.12 * hash(i, j, 3));
      const top = H * (0.6 + 0.3 * hash(i, j, 4));
      parts.push(tagged(frame.box(hash(i, j, 5) < 0.5 ? "foliage" : "leaf", a - r, d - r, a + r, d + r, 40, top * 0.8, { shape: "ellipsoid", rough: 0.25 }), PLANT_KINDS.tree, i * 31 + j));
      const bloom = r * 0.55;
      parts.push(tagged(frame.box(hash(i, j, 6) < 0.5 ? "bloom" : "petal", a - bloom, d - bloom, a + bloom, d + bloom, top * 0.65, top, { shape: "ellipsoid", rough: 0.3 }), 0, i * 31 + j));
    }
  }
  return parts;
}

/** A leaf or frond from `from`, `reach` out at `angle` and `rise` up, `wide` across, arching `arch` above the straight line. */
function leafOf(frame: LocalFrame, material: Material, from: LocalPoint3, angle: number, reach: number, rise: number, wide: number, arch: number): Part {
  const to = { a: from.a + reach * Math.cos(angle), d: from.d + reach * Math.sin(angle), z: from.z + rise };
  // Thin, and widest a little past its middle.
  const thick = Math.min(7, wide * 0.12);
  return limb(frame, material, from, to, [[0, thick * 0.12], [0.14, thick * 0.55], [0.32, thick * 0.9], [0.52, thick], [0.72, thick * 0.84], [0.88, thick * 0.46], [1, thick * 0.02]], wide / 2 / thick, (v) => arch * Math.sin(Math.PI * v));
}

/** A round stem from `from` to `to`, `r0` thick at its foot and `r1` at its end, however steep. */
function stemOf(frame: LocalFrame, material: Material, from: LocalPoint3, to: LocalPoint3, r0: number, r1: number, arch = 0): Part {
  const out = Math.hypot(to.a - from.a, to.d - from.d);
  if (out < 1) return frame.ellipse(material, from.a, from.d, r0, r0, from.z, to.z, { shape: "round", taper: r1 / r0 }, 8);
  // A limb's cross-sections stand upright, so a steep one is as much taller across as it is steeper.
  const steep = Math.hypot(1, (to.z - from.z) / out);
  return limb(frame, material, from, to, [0, 0.25, 0.5, 0.75, 1].map((v) => [v, (r0 + (r1 - r0) * v) * steep] as const), 1 / steep, (v) => arch * Math.sin(Math.PI * v));
}

/** A round pot from the floor to `top`, `radius` across at its rim, and the earth in it. */
function pot(frame: LocalFrame, middle: LocalPoint, radius: number, top: number): Part[] {
  return [
    // Widening from its foot to its rim.
    frame.ellipse("pot", middle.a, middle.d, radius * 0.74, radius * 0.74, 0, top - 40, { shape: "round", taper: 1.27 }, 28),
    frame.ellipse("pot", middle.a, middle.d, radius, radius, top - 40, top, ROUND, 28),
    frame.ellipse("compost", middle.a, middle.d, radius * 0.86, radius * 0.86, top, top + 3, ROUND, 24)
  ];
}

/** An open flower: petals round its eye, `r` out, facing up. */
function openFlower(frame: LocalFrame, material: Material, at: LocalPoint3, r: number, turn: number): Part[] {
  const ball = (kind: Material, a: number, d: number, z: number, half: number, up: number): Part => frame.box(kind, a - half, d - half, a + half, d + half, z - up, z + up, { shape: "ellipsoid" });
  const petals = Array.from({ length: 5 }, (_, k) => {
    const angle = turn + (2 * Math.PI * k) / 5;
    return ball(material, at.a + r * 0.52 * Math.cos(angle), at.d + r * 0.52 * Math.sin(angle), at.z, r * 0.48, r * 0.3);
  });
  return [...petals, ball("flower-eye", at.a, at.d, at.z + r * 0.12, r * 0.26, r * 0.26)];
}

/**
 * A potted plant H high by its TYPE, all of it within its WIDTH: LEAFY, broad leaves up a few stems; PALM, fronds with
 * their leaflets arching out from the pot; UPRIGHT, stiff blades; FLOWERING, low leaves under open flowers.
 */
function pottedPlant(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const radius = item.width / 2;
  const middle = { a: radius, d: radius };
  const type = pottedPlantType(item);
  const green = (k: number): Material => (hash(k, 41) < 0.55 ? "potted" : "potted-light");
  const around = (out: number, angle: number, z: number): LocalPoint3 => ({ a: middle.a + out * Math.cos(angle), d: middle.d + out * Math.sin(angle), z });
  switch (type) {
    case "PALM": {
      const rim = Math.min(380, H * 0.2);
      const parts = pot(frame, middle, Math.min(210, radius * 0.42), rim);
      const fronds = 11;
      for (let k = 0; k < fronds; k += 1) {
        // The young fronds stand up in the middle, the old ones arch out low.
        const young = k % 3 === 0;
        const angle = (2 * Math.PI * k) / fronds + (hash(k, 43) - 0.5) * 0.3;
        const reach = radius * (young ? 0.55 : 0.86);
        const rise = (H - rim) * (young ? 0.86 : 0.4 + 0.2 * hash(k, 47));
        const arch = (H - rim) * (young ? 0.12 : 0.3);
        const root = around(radius * 0.05, angle, rim);
        const stalk = (v: number): LocalPoint3 => ({ ...around(radius * 0.05 + reach * v, angle, 0), z: rim + rise * v + arch * Math.sin(Math.PI * v) });
        parts.push(stemOf(frame, "potted-light", root, stalk(1), 8, 2, arch));
        const pairs = 11;
        for (let pair = 0; pair < pairs; pair += 1) {
          const v = 0.24 + 0.75 * pair / (pairs - 1);
          const from = stalk(v);
          const long = radius * 0.56 * Math.sin(Math.PI * (0.22 + 0.6 * pair / (pairs - 1)));
          for (const side of [-1, 1]) {
            const way = angle + side * (1.05 - 0.55 * v);
            // No leaflet reaches past the plant's width.
            const a = from.a - middle.a, d = from.d - middle.d;
            const b = a * Math.cos(way) + d * Math.sin(way);
            const room = -b + Math.sqrt(Math.max(0, b * b - (a * a + d * d - (radius * 0.99) ** 2)));
            parts.push(leafOf(frame, green(k), from, way, Math.min(long, room), -long * 0.3, long * 0.2, long * 0.1));
          }
        }
      }
      return parts;
    }
    case "UPRIGHT": {
      const rim = H * 0.28;
      const parts = pot(frame, middle, radius * 0.8, rim);
      const blades = 13;
      for (let k = 0; k < blades; k += 1) {
        const angle = k * 2.4;
        const out = radius * 0.5 * Math.sqrt((k + 0.4) / blades);
        const tall = (H - rim) * (k === 0 ? 1 : 0.62 + 0.36 * hash(k, 53));
        const wide = Math.min(75, radius * 0.4);
        parts.push(limb(frame, green(k), around(out, angle, rim), around(out + radius * (0.12 + 0.24 * hash(k, 59)), angle, rim + tall), [[0, 14], [0.4, 18], [0.75, 14], [1, 0.5]], wide / 2 / 18));
      }
      return parts;
    }
    case "FLOWERING": {
      const rim = H * 0.34;
      const parts = pot(frame, middle, radius * 0.55, rim);
      for (let k = 0; k < 14; k += 1) {
        const angle = k * 2.4;
        const low = k < 8;
        parts.push(leafOf(frame, green(k), around(radius * 0.08, angle, rim), angle, radius * (low ? 0.88 : 0.6), (H - rim) * (low ? 0.12 : 0.4), radius * 0.38, (H - rim) * 0.2));
      }
      for (let k = 0; k < 6; k += 1) {
        const angle = (2 * Math.PI * k) / 5 + 0.3;
        const r = radius * 0.24;
        const top = around(k === 5 ? 0 : radius * 0.5, angle, k === 5 ? H - r * 0.4 : H - r * 0.4 - (H - rim) * (0.12 + 0.2 * hash(k, 61)));
        parts.push(stemOf(frame, "potted-light", around(k === 5 ? 0 : radius * 0.08, angle, rim), top, 5, 3, k === 5 ? 0 : (H - rim) * 0.12));
        parts.push(...openFlower(frame, k % 2 === 0 ? "flower" : "flower-light", top, r, k));
      }
      return parts;
    }
    default: {
      const rim = Math.min(360, H * 0.26);
      const parts = pot(frame, middle, Math.min(200, radius * 0.5), rim);
      const stems = 3;
      const leaves = 30;
      const stem = (k: number, share: number): LocalPoint3 => around(radius * (0.05 + 0.24 * share), (2 * Math.PI * k) / stems + 0.4, rim + (H - rim) * (0.84 + 0.05 * k) * share);
      for (let k = 0; k < stems; k += 1) parts.push(stemOf(frame, "bark", stem(k, 0), stem(k, 0.97), 13, 5));
      for (let k = 0; k < leaves; k += 1) {
        const share = 0.22 + 0.76 * (k + 0.5) / leaves;
        const from = stem(k % stems, share);
        const angle = k * 2.4;
        // The leaves are longest low down, and those at the top stand up; none reaches past the plant's width.
        const a = from.a - middle.a, d = from.d - middle.d;
        const b = a * Math.cos(angle) + d * Math.sin(angle);
        const room = -b + Math.sqrt(Math.max(0, b * b - (a * a + d * d - (radius * 0.97) ** 2)));
        const long = Math.min(room, radius * (0.95 - 0.35 * share));
        const rise = share > 0.85 ? Math.min(long * 0.5, H - from.z - long * 0.2) : -long * 0.12;
        parts.push(leafOf(frame, green(k), from, angle, long, rise, long * 0.62, long * 0.16));
      }
      return parts;
    }
  }
}

/** A planter H high to the top of its plants: a long box with a row of leafy plants along its longer side. */
function planter(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const rim = PLANTER_BOX_HEIGHT;
  const wall = Math.min(30, Math.min(W, D) * 0.1);
  const parts: Part[] = [
    frame.box("pot", 0, 0, W, D, 0, rim - 25),
    ...[[0, 0, W, wall], [0, D - wall, W, D], [0, wall, wall, D - wall], [W - wall, wall, W, D - wall]].map(([a0, d0, a1, d1]) => frame.box("pot", a0!, d0!, a1!, d1!, rim - 25, rim)),
    frame.box("compost", wall, wall, W - wall, D - wall, rim - 25, rim - 12)
  ];
  const long = Math.max(W, D);
  const short = Math.min(W, D);
  const count = Math.max(1, Math.round(long / (short * 0.7)));
  for (let index = 0; index < count; index += 1) {
    const along = short / 2 + (long - short) * (count === 1 ? 0.5 : index / (count - 1));
    const middle = W >= D ? { a: along, d: short / 2 } : { a: short / 2, d: along };
    const top = (H - rim) * (0.78 + 0.2 * hash(index, 67));
    for (let k = 0; k < 14; k += 1) {
      const angle = k * 2.4 + index;
      const upright = k / 14;
      parts.push(leafOf(frame, hash(index, k, 71) < 0.55 ? "potted" : "potted-light", { ...middle, z: rim - 12 }, angle, short / 2 * (0.95 - 0.6 * upright), top * (0.35 + 0.6 * upright), 52, top * 0.16 * (1 - upright)));
    }
  }
  return parts;
}

/** TABLE FLOWERS=TRUE: a vase in the middle of the top, H up, and the flowers in it. */
function vaseOfFlowers(frame: LocalFrame, H: number): Part[] {
  const across = tableFlowers(frame.width, frame.depth) / 2;
  const scale = across / 150;
  const middle = { a: frame.width / 2, d: frame.depth / 2 };
  const neck = H + 125 * scale;
  const top = H + TABLE_FLOWERS_HEIGHT * scale;
  const parts: Part[] = [
    frame.ellipse("pot", middle.a, middle.d, 40 * scale, 40 * scale, H, H + 12 * scale, ROUND, 24),
    frame.box("pot", middle.a - 58 * scale, middle.d - 58 * scale, middle.a + 58 * scale, middle.d + 58 * scale, H + 4 * scale, H + 108 * scale, { shape: "ellipsoid" }),
    frame.ellipse("pot", middle.a, middle.d, 32 * scale, 32 * scale, H + 90 * scale, neck, ROUND, 24)
  ];
  const stems = 8;
  for (let k = 0; k < stems; k += 1) {
    const inner = k >= 6;
    const angle = inner ? k * Math.PI + 0.5 : (2 * Math.PI * k) / 6;
    const r = 36 * scale;
    const out = inner ? 28 * scale : across - r - 6 * scale;
    const z = inner ? top - r * 0.45 : top - r * 0.45 - (45 + 30 * hash(k, 73)) * scale;
    const head = { a: middle.a + out * Math.cos(angle), d: middle.d + out * Math.sin(angle), z };
    parts.push(stemOf(frame, "potted", { a: middle.a, d: middle.d, z: neck - 5 }, head, 4 * scale, 3 * scale, 14 * scale));
    parts.push(...openFlower(frame, k % 2 === 0 ? "flower" : "flower-light", head, r, k));
    if (!inner) parts.push(leafOf(frame, k % 2 === 0 ? "potted-light" : "potted", { a: middle.a, d: middle.d, z: neck - 5 }, angle + 0.5, across * 0.92, 25 * scale, 46 * scale, 35 * scale));
  }
  return parts;
}

/**
 * The parts of one piece: `main` for its WIDTH x DEPTH, and `attached` for each of its attachedParts in order (a bed's
 * nightstands and its bench, a sofa's wing). A tree's trunk is a solid of its own: `trunk`; so is each of a car's or a wardrobe's
 * `doors`, shut.
 */
export interface FurnitureParts {
  main: Part[];
  attached: Part[][];
  trunk?: Part[];
  doors?: FurnitureDoor[];
  /** A fireplace's fire, unlit until a reader clicks it. */
  fire?: Fire;
}

/** `ceiling`: how high the storey's ceiling is above `floor`, which a wall unit stops under and a hood's chimney reaches. `over`: how high a stair is over a point there, for a wardrobe built to its slope. `partitions`: those of its storey, where a shower has no glass of its own. */
export function furnitureParts(item: ResolvedFurniture, floor: number, ceiling = Infinity, over?: (point: Point) => number, partitions: readonly ResolvedPartition[] = []): FurnitureParts {
  const H = item.type === "PLANT" ? Math.min(furnitureHeight(item), ceiling - PLANT_HEADROOM) : furnitureHeight(item);
  const frame = LocalFrame.of(item, floor);
  // Set into an island, a sink or a cooktop may be used from the side toward the island's wall.
  const [p0, p1, p2, p3] = item.footprint as [Point, Point, Point, Point];
  const used = item.setInto?.facing === "BACK" ? new LocalFrame([p2, p3, p0, p1], item.width, item.depth, floor) : frame;
  const attached = attachedParts(item);
  const main = (parts: Part[]): FurnitureParts => ({ main: parts, attached: attached.map(() => []) });
  switch (item.type) {
    case "BED": {
      const stands = (item.nightstands ?? []).map((end) => {
        const a = end === "START" ? -NIGHTSTAND_WIDTH : item.width;
        return nightstand(new LocalFrame([frame.at(a, 0), frame.at(a + NIGHTSTAND_WIDTH, 0), frame.at(a + NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH), frame.at(a, NIGHTSTAND_DEPTH)], NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH, floor));
      });
      const bench = item.footBench && attached[stands.length] ? [footBench(new LocalFrame(attached[stands.length]!, item.footBench.width, item.footBench.depth, floor))] : [];
      return { main: bed(frame, H), attached: [...stands, ...bench] };
    }
    case "COT": return main(cot(item, floor, H));
    case "SOFA": {
      const mirrored = item.wing?.at === "START";
      const parts = sofa(item, LocalFrame.of(item, floor, mirrored), H);
      return { main: parts.main, attached: attached.map(() => parts.wing) };
    }
    case "ARMCHAIR": return main(armchair(frame, H));
    case "TABLE": return main(item.flowers ? [...table(item, frame, H), ...vaseOfFlowers(frame, H)] : table(item, frame, H));
    case "DESK": {
      if (item.deskType) return main(vanityDesk(frame, H));
      const seed = Math.round(item.width + 3 * item.depth + 7 * item.offset);
      return main([...desk(frame, H), ...deskThings(frame, H, seed, (point) => Math.min(ceiling, over?.(point) ?? Infinity))]);
    }
    case "CABINET": return main(cabinet(item, frame, H));
    case "WALL_CABINET": return main(wallCabinet(frame, Math.min(H, ceiling)));
    case "HOOD": return main(hood(frame, Math.min(H, ceiling), Number.isFinite(ceiling) ? ceiling : H));
    case "SINK": return main(sink(used, H, item.setInto !== undefined));
    case "COOKTOP": return main(cooktop(used, H, item.setInto !== undefined));
    case "OVEN": return main(oven(frame, H, item.hob !== false));
    case "ISLAND": return main(island(item, frame, H));
    case "FRIDGE": return main(fridge(frame, H));
    case "WARDROBE": {
      const { body, doors } = wardrobe(frame, H, over);
      return { main: body, attached: attached.map(() => []), doors };
    }
    case "HOOKS": return main(hooks(frame, H));
    case "MIRROR": return main(mirror(item, frame, ceiling));
    case "SHOE_BENCH": return main(shoeBench(frame, H));
    case "WASHER": return main(washer(frame, H, true));
    case "DISHWASHER": return main(washer(frame, H, false));
    case "TV_STAND": return main(tvStand(frame, H));
    case "TOILET": return main(item.toiletType === "SQUAT" ? squatToilet(frame, H) : toilet(frame, H));
    case "BIDET": {
      if (!item.boxed) return main(bidet(frame, H, item.bidetType === "WALL_HUNG"));
      // In front of the box round its frame, which is a solid of its own (scene.ts).
      const { depth } = bidetFrame(item.width, item.depth);
      const W = item.width;
      return main(bidet(new LocalFrame([frame.at(0, depth), frame.at(W, depth), p2, p3], W, item.depth - depth, floor), H, true));
    }
    case "BATHTUB": return main(item.corner ? cornerBath(item, floor, H) : bathtub(frame, H));
    case "SHOWER": return main(shower(item, floor, H, partitions));
    case "LOUNGER": return main(lounger(frame, H));
    case "CAR": {
      // Its doors open as far as its clearance beside them reaches.
      const reach = item.clearance.find((clearance) => clearance.where === "START" || clearance.where === "END")?.depth;
      const { body, doors } = carParts(frame, H, reach);
      return { main: body, attached: attached.map(() => []), doors };
    }
    case "BENCH": return main(item.tiers ? saunaBench(frame, item.tiers) : bench(frame, H));
    case "HEATER": return main(heater(frame, H));
    case "FIREPLACE": {
      const { parts, fire } = fireplace(item, floor, H);
      return { ...main(parts), fire };
    }
    case "BARBECUE": return main(barbecue(frame, H));
    case "POOL": return main(pool(item, frame));
    case "TREE": {
      const { trunk, crown } = tree(item, frame, H);
      return { main: crown, attached: attached.map(() => []), trunk };
    }
    case "BUSH": return main(bush(item, frame, H));
    case "FLOWERS": return main(flowers(frame, H));
    case "PLANT": return main(pottedPlant(item, frame, H));
    case "PLANTER": return main(planter(frame, H));
  }
}
