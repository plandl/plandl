import {
  attachedParts,
  CHAIR_SEAT_HEIGHT,
  FURNITURE_HEIGHTS,
  islandStools,
  HOOD_BOTTOM,
  HOOKS_HEM,
  HOOKS_LINE,
  NIGHTSTAND_DEPTH,
  NIGHTSTAND_HEIGHT,
  NIGHTSTAND_WIDTH,
  outward,
  POOL_WATER_DROP,
  showerGeometry,
  SLAB_THICKNESS,
  STOOL_SEAT_HEIGHT,
  STOOL_SIZE,
  tableChairs,
  tableGeometry,
  TREE_CROWN_BASE,
  TREE_TRUNK,
  WALL_CABINET_BOTTOM
} from "@plandl/core";
import type { LocalPoint, Point, ResolvedFurniture } from "@plandl/core";
import { hash } from "./mesh.js";
import type { Form, Material, Part } from "./scene.js";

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

/** Seams between doors or drawers on a front at d: thin dark strips, and a bar handle by each door's edge. */
function fronts(frame: LocalFrame, a0: number, a1: number, d: number, z0: number, z1: number, count: number, handles: "top" | "edge" | "none"): Part[] {
  const parts: Part[] = [];
  const width = (a1 - a0) / count;
  for (let index = 1; index < count; index += 1) {
    const a = a0 + width * index;
    parts.push(frame.box("dark", a - 2, d - 1, a + 2, d + 2, z0 + 10, z1 - 10));
  }
  if (handles === "none") return parts;
  for (let index = 0; index < count; index += 1) {
    const left = a0 + width * index;
    if (handles === "top") {
      const middle = left + width / 2;
      const half = Math.min(120, width * 0.3);
      parts.push(frame.box("metal", middle - half, d, middle + half, d + 22, z1 - 70, z1 - 55, undefined));
    } else {
      // On the edge that meets the next door, or the right-hand edge of a single door.
      const edge = index % 2 === 0 && index + 1 < count ? left + width - 50 : index % 2 === 1 ? left + 35 : left + width - 50;
      const middle = (z0 + z1) / 2;
      parts.push(frame.box("metal", edge, d, edge + 15, d + 25, middle - 150, middle + 150));
    }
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
  const pillows = W >= 1200 ? 2 : 1;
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

/** The chairs round a TABLE, the one in front of a DESK, or the stools at an ISLAND, where the 2D drawing puts them. */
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
  return placed.map(({ centre, out }) => ({ ...chair(frame, centre, out), top: floor + CHAIR_BACK }));
}

function table(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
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

function desk(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const drawers = Math.min(420, W * 0.3);
  return [
    frame.box("wood", 0, 0, W, D, H - 28, H, rounded(6)),
    ...legs(frame, "metal", 0, 0, W - drawers, D, 40, 30, H - 28),
    frame.box("lacquer", W - drawers, 20, W - 20, D - 20, 0, H - 28, rounded(6)),
    ...[0.3, 0.62].map((share) => frame.box("dark", W - drawers + 10, D - 21, W - 30, D - 18, (H - 28) * share - 2, (H - 28) * share + 2)),
    ...[0.15, 0.47, 0.8].map((share) => frame.box("metal", W - drawers / 2 - 60 - 10, D - 20, W - drawers / 2 + 60 - 10, D - 5, (H - 28) * share + 20, (H - 28) * share + 30))
  ];
}

function wardrobe(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const doors = Math.max(2, Math.round(W / 500));
  const width = W / doors;
  const parts: Part[] = [
    frame.box("dark", 20, 0, W - 20, D - 60, 0, 70),
    frame.box("lacquer", 0, 0, W, D - 22, 70, H, rounded(6))
  ];
  for (let index = 0; index < doors; index += 1) {
    const a = index * width;
    parts.push(frame.box("lacquer", a + 2, D - 22, a + width - 2, D - 2, 72, H - 4, rounded(4)));
  }
  parts.push(...fronts(frame, 0, W, D - 2, 72, H - 4, doors, "edge").filter((part) => part.material === "metal"));
  return parts;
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

function oven(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const parts = baseUnit(frame, H, false);
  const top = H - WORKTOP;
  parts.push(frame.box("dark", 30, D - 22, W - 30, D - 6, PLINTH + 60, top - 170, rounded(6)));
  parts.push(frame.box("metal", 60, D - 6, W - 60, D + 22, top - 150, top - 132, rounded(6)));
  parts.push(frame.box("dark", 30, D - 22, W - 30, D - 10, top - 110, top - 20));
  for (let index = 0; index < 4; index += 1) parts.push(frame.box("metal", 60 + index * (W - 120) / 4 + 20, D - 10, 60 + index * (W - 120) / 4 + 50, D + 10, top - 75, top - 45, ROLLER, true));
  // The hob: black glass with four rings.
  parts.push(frame.box("dark", 40, 50, W - 40, D - 50, H - 2, H + 4));
  const hob = { a: (W - 80) / 4, d: (D - 100) / 4 };
  for (const [ca, cd] of [[1, 1], [3, 1], [1, 3], [3, 3]] as const) {
    const r = Math.min(hob.a, hob.d) * 0.62;
    parts.push(frame.ellipse("metal", 40 + hob.a * ca, 50 + hob.d * cd, r, r, H + 4, H + 7, ROUND, 24));
  }
  return parts;
}

function cabinet(frame: LocalFrame, H: number): Part[] {
  return baseUnit(frame, H, true);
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
  return [
    turned.box("dark", PLINTH_RECESS, back + PLINTH_RECESS, W - PLINTH_RECESS, D - PLINTH_RECESS, 0, PLINTH),
    turned.box("lacquer", 20, back + 20, W - 20, D - 20, PLINTH, H - WORKTOP),
    turned.box("stone", 0, 0, W, D, H - WORKTOP, H, rounded(6)),
    ...fronts(turned, 20, W - 20, D - 20, PLINTH, H - WORKTOP, Math.max(1, Math.round(W / 600)), "top")
  ];
}

function sink(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const hole = { a0: W * 0.18, d0: D * 0.3, a1: W * 0.82, d1: D * 0.84 };
  return [
    ...baseUnit(frame, H, true, hole),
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

function shower(item: ResolvedFurniture, floor: number, H: number): Part[] {
  const tray = 100;
  if (!item.enclosure) {
    const frame = LocalFrame.of(item, floor);
    const { width: W, depth: D } = frame;
    const inside = { a: W / 2, d: D / 2 };
    return [
      frame.box("sanitary", 0, 0, W, D, 0, tray, rounded(15)),
      frame.ellipse("metal", W / 2, D / 2, 45, 45, tray, tray + 2, ROUND, 16),
      glassAlong(frame, { a: 0, d: D }, { a: W, d: D }, inside, tray, H),
      glassAlong(frame, { a: W, d: D }, { a: W, d: 0 }, inside, tray, H),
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
      parts.push(glassAlong(frame, { a: 0, d: D }, { a: front, d: D }, inside, tray, H));
      continue;
    }
    parts.push(glassAlong(frame, p, q, inside, tray, H));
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

function car(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: L } = frame;
  const wheel = Math.min(660, H * 0.46);
  const tyre = Math.min(220, W * 0.13);
  const parts: Part[] = [
    frame.box("car", 0, L * 0.01, W, L * 0.99, wheel * 0.35, H * 0.58, rounded(Math.min(140, W * 0.08))),
    // The cabin: tinted windows all round under a roof in the body colour.
    frame.box("dark", W * 0.08, L * 0.3, W * 0.92, L * 0.76, H * 0.55, H * 0.94, { shape: "rounded", radius: 40, taper: 0.8 }),
    frame.box("car", W * 0.15, L * 0.38, W * 0.85, L * 0.7, H * 0.92, H, rounded(30)),
    // Headlights at the nose (d = 0), tail lights at the back.
    frame.box("linen", W * 0.1, L * 0.006, W * 0.3, L * 0.03, H * 0.42, H * 0.5),
    frame.box("linen", W * 0.7, L * 0.006, W * 0.9, L * 0.03, H * 0.42, H * 0.5),
    frame.box("brake", W * 0.08, L * 0.97, W * 0.3, L * 0.994, H * 0.44, H * 0.52),
    frame.box("brake", W * 0.7, L * 0.97, W * 0.92, L * 0.994, H * 0.44, H * 0.52),
    // Mirrors by the windscreen.
    frame.box("car", -60, L * 0.3, 10, L * 0.33, H * 0.58, H * 0.66, rounded(12)),
    frame.box("car", W - 10, L * 0.3, W + 60, L * 0.33, H * 0.58, H * 0.66, rounded(12))
  ];
  for (const d of [L * 0.18, L * 0.8]) {
    for (const [a0, a1] of [[-10, tyre - 10], [W - tyre + 10, W + 10]] as const) {
      parts.push(frame.box("dark", a0, d - wheel / 2, a1, d + wheel / 2, 0, wheel, ROLLER));
      const hub = a0 < W / 2 ? a0 - 4 : a1 - tyre * 0.3;
      parts.push(frame.box("metal", hub, d - wheel * 0.3, hub + tyre * 0.34, d + wheel * 0.3, wheel * 0.2, wheel * 0.8, ROLLER));
    }
  }
  return parts;
}

function bench(frame: LocalFrame, H: number): Part[] {
  const { width: W, depth: D } = frame;
  const slats = Math.max(2, Math.round(D / 120));
  const pitch = D / slats;
  const parts: Part[] = [];
  for (let index = 0; index < slats; index += 1) parts.push(frame.box("wood", 0, index * pitch + 6, W, (index + 1) * pitch - 6, H - 36, H, rounded(8)));
  // Bearers under the slats, and a slatted skirt down the front.
  const posts = Math.max(2, Math.round(W / 900) + 1);
  for (let index = 0; index < posts; index += 1) {
    const a = Math.min(W - 45, index * (W - 45) / (posts - 1));
    parts.push(frame.box("wood", a, 0, a + 45, D - 25, 0, H - 36));
  }
  for (let z = 40; z < H - 80; z += 110) parts.push(frame.box("wood", 0, D - 25, W, D - 3, z, z + 90, rounded(6)));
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
  if (!item.steps) {
    // A ladder hung on the front edge near the START end.
    const left = Math.min(600, W * 0.2);
    for (const a of [left, left + 500]) {
      parts.push(frame.box("metal", a - 20, D - 160, a + 20, D + 40, 20, 60, ROLLER, true));
      parts.push(frame.ellipse("metal", a, D - 140, 20, 20, -POOL_WATER_DROP - 80, 40, ROUND, 12));
    }
  }
  return parts;
}

/** A tree's trunk, tapering up into the crown, and its crown of leafy clumps. */
function tree(item: ResolvedFurniture, frame: LocalFrame, H: number): { trunk: Part[]; crown: Part[] } {
  const size = Math.min(item.width, item.depth);
  const middle = { a: item.width / 2, d: item.depth / 2 };
  const radius = size / 2;
  const trunk = [frame.ellipse("bark", middle.a, middle.d, TREE_TRUNK / 2 * 0.8, TREE_TRUNK / 2 * 0.8, 0, TREE_CROWN_BASE + (H - TREE_CROWN_BASE) * 0.35, { shape: "round", taper: 0.45 }, 14)];
  const crown = clumps(frame, middle, radius, TREE_CROWN_BASE, H, [
    [0, 0, 0.42, 0.62, 0.58],
    [0.42, 0.18, 0.3, 0.42, 0.55],
    [-0.38, 0.26, 0.32, 0.44, 0.52],
    [0.08, -0.42, 0.3, 0.44, 0.55],
    [-0.22, -0.2, 0.58, 0.42, 0.44],
    [0.2, 0.22, 0.62, 0.4, 0.4],
    [0, 0, 0.78, 0.22, 0.36]
  ]);
  return { trunk, crown };
}

/**
 * Leafy clumps in a round crown: each (x, y) a share of the radius from the middle, z a share of the crown's height
 * from its foot, then its radius across and up as shares of the crown's radius and height. They stay inside the crown.
 */
function clumps(frame: LocalFrame, middle: LocalPoint, radius: number, base: number, H: number, layout: ReadonlyArray<readonly [number, number, number, number, number]>): Part[] {
  const height = H - base;
  return layout.map(([x, y, z, across, up], index) => {
    const r = Math.min(radius * across, radius * (1 - Math.hypot(x, y)));
    const zc = base + height * z;
    const half = Math.min(height * up / 2, zc - base, H - zc);
    return frame.box(index % 2 === 0 ? "foliage" : "leaf", middle.a + x * radius - r, middle.d + y * radius - r, middle.a + x * radius + r, middle.d + y * radius + r, zc - half, zc + half, { shape: "ellipsoid", rough: 0.22 });
  });
}

function bush(item: ResolvedFurniture, frame: LocalFrame, H: number): Part[] {
  const radius = Math.min(item.width, item.depth) / 2;
  return clumps(frame, { a: item.width / 2, d: item.depth / 2 }, radius, 0, H, [
    [0, 0, 0.45, 0.95, 0.9],
    [0.32, -0.25, 0.4, 0.55, 0.7],
    [-0.3, 0.28, 0.42, 0.55, 0.65]
  ]);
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
      parts.push(frame.box(hash(i, j, 5) < 0.5 ? "foliage" : "leaf", a - r, d - r, a + r, d + r, 40, top * 0.8, { shape: "ellipsoid", rough: 0.25 }));
      const bloom = r * 0.55;
      parts.push(frame.box(hash(i, j, 6) < 0.5 ? "bloom" : "petal", a - bloom, d - bloom, a + bloom, d + bloom, top * 0.65, top, { shape: "ellipsoid", rough: 0.3 }));
    }
  }
  return parts;
}

/**
 * The parts of one piece: `main` for its WIDTH x DEPTH, and `attached` for each of its attachedParts in order (a bed's
 * nightstands, a sofa's wing). A tree's trunk is a solid of its own: `trunk`.
 */
export interface FurnitureParts {
  main: Part[];
  attached: Part[][];
  trunk?: Part[];
}

/** `ceiling`: how high the storey's ceiling is above `floor`, which a wall unit stops under and a hood's chimney reaches. */
export function furnitureParts(item: ResolvedFurniture, floor: number, ceiling = Infinity): FurnitureParts {
  const H = FURNITURE_HEIGHTS[item.type];
  const frame = LocalFrame.of(item, floor);
  const attached = attachedParts(item);
  const main = (parts: Part[]): FurnitureParts => ({ main: parts, attached: attached.map(() => []) });
  switch (item.type) {
    case "BED": {
      const stands = (item.nightstands ?? []).map((end) => {
        const a = end === "START" ? -NIGHTSTAND_WIDTH : item.width;
        return nightstand(new LocalFrame([frame.at(a, 0), frame.at(a + NIGHTSTAND_WIDTH, 0), frame.at(a + NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH), frame.at(a, NIGHTSTAND_DEPTH)], NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH, floor));
      });
      return { main: bed(frame, H), attached: stands };
    }
    case "SOFA": {
      const mirrored = item.wing?.at === "START";
      const parts = sofa(item, LocalFrame.of(item, floor, mirrored), H);
      return { main: parts.main, attached: attached.map(() => parts.wing) };
    }
    case "ARMCHAIR": return main(armchair(frame, H));
    case "TABLE": return main(table(item, frame, H));
    case "DESK": return main(desk(frame, H));
    case "CABINET": return main(cabinet(frame, H));
    case "WALL_CABINET": return main(wallCabinet(frame, Math.min(H, ceiling)));
    case "HOOD": return main(hood(frame, Math.min(H, ceiling), Number.isFinite(ceiling) ? ceiling : H));
    case "SINK": return main(sink(frame, H));
    case "OVEN": return main(oven(frame, H));
    case "ISLAND": return main(island(item, frame, H));
    case "FRIDGE": return main(fridge(frame, H));
    case "WARDROBE": return main(wardrobe(frame, H));
    case "HOOKS": return main(hooks(frame, H));
    case "SHOE_BENCH": return main(shoeBench(frame, H));
    case "WASHER": return main(washer(frame, H, true));
    case "DISHWASHER": return main(washer(frame, H, false));
    case "TV_STAND": return main(tvStand(frame, H));
    case "TOILET": return main(toilet(frame, H));
    case "BATHTUB": return main(bathtub(frame, H));
    case "SHOWER": return main(shower(item, floor, H));
    case "LOUNGER": return main(lounger(frame, H));
    case "CAR": return main(car(frame, H));
    case "BENCH": return main(bench(frame, H));
    case "HEATER": return main(heater(frame, H));
    case "BARBECUE": return main(barbecue(frame, H));
    case "POOL": return main(pool(item, frame));
    case "TREE": {
      const { trunk, crown } = tree(item, frame, H);
      return { main: crown, attached: attached.map(() => []), trunk };
    }
    case "BUSH": return main(bush(item, frame, H));
    case "FLOWERS": return main(flowers(frame, H));
  }
}
