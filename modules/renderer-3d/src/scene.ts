import {
  allSpaces,
  attachedParts,
  CARPORT_HEIGHT,
  CARPORT_ROOF_THICKNESS,
  DEFAULT_STOREY_HEIGHT,
  DOOR_LEAF_THICKNESS,
  doorFrame,
  FURNITURE_HEIGHTS,
  HEIGHT_DEFINITIONS,
  inwardOf,
  NIGHTSTAND_HEIGHT,
  openingHeights,
  RAILING_HEIGHT,
  SLAB_THICKNESS,
  stairFrame,
  storeyPlan,
  treadsPerFlight,
  wallPoints
} from "@plandl/core";
import type { FurnitureType, Point, ResolvedOpening, ResolvedPlan, ResolvedRoom, ResolvedWall } from "@plandl/core";
import { area, clipConvex, EPSILON, rectangle, tidy } from "./geometry.js";

// The 3D model of a plan, as plain data: every solid is a floor polygon (plan millimetres, X right, Y up) raised
// between two heights (Z up, 0 at the first storey's floor). It is built from the resolved plan, never from the SVG,
// and every solid names the plan element it comes from. The three.js viewer turns it into meshes; tests read it as it is.
//
// Idea from @chanmeng666/archlang-3d (MIT): keep a plain scene description between the plan and the meshes, name each
// solid for its plan element, and list every height the plan does not state as an assumption.

/** What a solid's surfaces are made of; the viewer picks a colour for each. */
export type Material =
  | "wall-top"
  | "outer-wall"
  | "inner-wall"
  | "floor"
  | "roof"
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
  | "car";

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
  | "carport-roof";

export interface Solid {
  /** Names the plan element: wall:<storey>:<n>, window@<line>, furniture@<line>, stair:<name>:<step>, slab:<level>:<n>. */
  id: string;
  kind: SolidKind;
  /** Top and bottom faces; also the sides unless `sides` is set. */
  material: Material;
  sides?: Material;
  /** Index of the storey it belongs to, lowest first (0 for a plan without STOREY). */
  storey: number;
  /** A roof or ceiling over its storey: hidden when the storeys are cut away at that storey, unless the roof is shown. */
  ceiling?: boolean;
  /** Floor polygon, plan millimetres. */
  footprint: Point[];
  /** Bottom and top, millimetres above the first storey's floor. */
  bottom: number;
  top: number;
}

export interface SceneStorey {
  /** The STOREY name, or undefined for a plan without STOREY. */
  name?: string;
  label?: string;
  elevation: number;
  height: number;
}

/** A value the plan does not state, which the model assumes. */
export interface Assumption {
  name: string;
  value: string;
  description: string;
}

export interface Scene3D {
  storeys: SceneStorey[];
  solids: Solid[];
  /** The ground: a plane at this height, under the first storey's floor slab. */
  ground: number;
  bounds: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
  assumptions: Assumption[];
}

const OUTSIDE_MATERIAL: Material = "outer-wall";

function storeysOf(plan: ResolvedPlan): Array<SceneStorey & { part: ResolvedPlan }> {
  if (!plan.storeys) return [{ elevation: 0, height: DEFAULT_STOREY_HEIGHT, part: plan }];
  return plan.storeys.map((storey) => ({
    name: storey.name,
    ...(storey.label ? { label: storey.label } : {}),
    elevation: storey.elevation,
    height: storey.height,
    part: storeyPlan(plan, storey.name)
  }));
}

type CellKind = "room" | "stair-bottom" | "stair-top" | "void" | "terrace" | "carport";

function lookup(values: readonly number[], value: number): number {
  return values.findIndex((candidate) => Math.abs(candidate - value) < 1e-6);
}

/** What occupies each grid cell of one storey. */
function cellsOf(plan: ResolvedPlan, part: ResolvedPlan): Map<string, CellKind> {
  const grid = plan.grid!;
  const cells = new Map<string, CellKind>();
  for (const space of allSpaces(part)) {
    const kind: CellKind = space.type === "ROOM" ? "room"
      : space.type === "VOID" ? "void"
      : space.type === "STAIR" ? (space.stair?.part === "TOP" ? "stair-top" : "stair-bottom")
      : space.terraceType === "CARPORT" ? "carport" : "terrace";
    const i0 = lookup(grid.x, space.bounds.minX);
    const i1 = lookup(grid.x, space.bounds.maxX);
    const j0 = lookup(grid.y, space.bounds.minY);
    const j1 = lookup(grid.y, space.bounds.maxY);
    if (i0 < 0 || i1 < 0 || j0 < 0 || j1 < 0) continue;
    for (let i = i0; i < i1; i += 1) for (let j = j0; j < j1; j += 1) cells.set(`${i},${j}`, kind);
  }
  return cells;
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

function horizontal(wall: { start: Point; end: Point }): boolean {
  return Math.abs(wall.start.y - wall.end.y) < EPSILON;
}

function key(point: Point): string {
  return `${Math.round(point.x * 1000)}:${Math.round(point.y * 1000)}`;
}

/** The squares where two or more walls meet, as the 2D renderer fills them, with whether an outer wall meets there. */
function wallJoins(walls: ResolvedWall[]): Array<{ square: Point[]; outer: boolean }> {
  const ends = new Map<string, { count: number; outer: boolean; points: Point[] }>();
  for (const wall of walls) {
    const points = wallPoints(wall);
    for (const [end, indices] of [[wall.start, [0, 3]], [wall.end, [1, 2]]] as const) {
      const join = ends.get(key(end)) ?? { count: 0, outer: false, points: [] };
      join.count += 1;
      join.outer ||= wall.type === "OUTER";
      join.points.push(...indices.map((index) => points[index]!));
      ends.set(key(end), join);
    }
  }
  return [...ends.values()].filter((join) => join.count >= 2).map((join) => {
    const xs = join.points.map((point) => point.x);
    const ys = join.points.map((point) => point.y);
    return { square: rectangle(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), outer: join.outer };
  });
}

/** The interval an opening takes along its grid line. */
function span(opening: { start: Point; end: Point }, alongX: boolean): [number, number] {
  const a = alongX ? opening.start.x : opening.start.y;
  const b = alongX ? opening.end.x : opening.end.y;
  return [Math.min(a, b), Math.max(a, b)];
}

/** Openings in a wall: on its grid line and overlapping it. Mirrored copies of one door are merged. */
function openingsIn(wall: ResolvedWall, openings: ResolvedOpening[]): Array<{ from: number; to: number; opening: ResolvedOpening }> {
  const alongX = horizontal(wall);
  const fixed = alongX ? wall.start.y : wall.start.x;
  const [low, high] = span(wall, alongX);
  const found: Array<{ from: number; to: number; opening: ResolvedOpening }> = [];
  for (const opening of openings) {
    const openingAlongX = opening.side === "TOP" || opening.side === "BOTTOM";
    if (openingAlongX !== alongX) continue;
    if (Math.abs((alongX ? opening.start.y : opening.start.x) - fixed) > EPSILON) continue;
    const [from, to] = span(opening, alongX);
    const a = Math.max(from, low);
    const b = Math.min(to, high);
    if (b - a <= EPSILON) continue;
    if (found.some((item) => Math.abs(item.from - a) < EPSILON && Math.abs(item.to - b) < EPSILON)) continue;
    found.push({ from: a, to: b, opening });
  }
  return found.sort((x, y) => x.from - y.from);
}

/** A wall's polygon between two positions along it. */
function wallSlice(wall: ResolvedWall, from: number, to: number): Point[] {
  const points = wallPoints(wall);
  const alongX = horizontal(wall);
  const across = points.map((point) => alongX ? point.y : point.x);
  const low = Math.min(...across);
  const high = Math.max(...across);
  return alongX ? rectangle(from, low, to, high) : rectangle(low, from, high, to);
}

/**
 * An opening's own frame: `along` from its low end to its high end, `inward` into its named room, and the middle of
 * the wall's thickness. A rectangle a0..a1 along it and d0..d1 across, measured from the grid line.
 */
function openingFrame(opening: ResolvedOpening): (a0: number, a1: number, d0: number, d1: number) => Point[] {
  const alongX = opening.side === "TOP" || opening.side === "BOTTOM";
  const inward = inwardOf(opening.side);
  const [low] = span(opening, alongX);
  const origin = alongX ? { x: low, y: opening.start.y } : { x: opening.start.x, y: low };
  const along = alongX ? { x: 1, y: 0 } : { x: 0, y: 1 };
  return (a0, a1, d0, d1) => {
    const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
    return [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)];
  };
}

const FURNITURE_MATERIALS: Readonly<Record<FurnitureType, Material>> = {
  BED: "soft",
  DESK: "wood",
  CABINET: "wood",
  SINK: "sanitary",
  FRIDGE: "appliance",
  OVEN: "appliance",
  SOFA: "soft",
  ARMCHAIR: "soft",
  TV_STAND: "wood",
  TABLE: "wood",
  ISLAND: "wood",
  TOILET: "sanitary",
  SHOWER: "glass",
  BATHTUB: "sanitary",
  WARDROBE: "wood",
  WASHER: "appliance",
  DISHWASHER: "appliance",
  LOUNGER: "soft",
  CAR: "car"
};

/** A shower tray under its glass enclosure, mm. */
const SHOWER_TRAY = 100;

/** Local (a, c) rectangles and wedges of a stair, in walking order, each one step up from the last. */
function stairSteps(stair: ResolvedRoom, inset: number): { steps: Point[][]; floor: Point[] | undefined } {
  const flight = stair.stair!;
  const frame = stairFrame(stair, inset);
  const { length, across, world } = frame;
  const local = (a0: number, a1: number, c0: number, c1: number): Point[] => rectangle(a0, c0, a1, c1);
  const counts = treadsPerFlight(flight, length, across);
  const steps: Point[][] = [];
  // A turn: one flat landing, or its winders, fanning from (a0, c0) between two angles, 30 degrees each.
  const turn = (region: Point[], a0: number, c0: number, from: number, to: number): void => {
    if (flight.winders === 0) {
      steps.push(region);
      return;
    }
    const reach = 1e7;
    const ray = (degrees: number): Point => {
      const angle = (degrees * Math.PI) / 180;
      return { x: a0 + Math.sin(angle) * reach, y: c0 - Math.cos(angle) * reach };
    };
    for (let angle = from; angle < to - EPSILON; angle += 30) {
      const wedge = clipConvex(region, [{ x: a0, y: c0 }, ray(angle), ray(angle + 30)]);
      if (wedge.length > 0) steps.push(wedge);
    }
  };
  let floor: Point[] | undefined;
  if (flight.shape === "STRAIGHT") {
    const going = length / counts[0]!;
    for (let k = 0; k < counts[0]!; k += 1) steps.push(local(going * k, going * (k + 1), 0, across));
  } else if (flight.shape === "U") {
    const half = across / 2;
    const run = length - half;
    const [first, second] = counts as [number, number];
    for (let k = 0; k < first; k += 1) steps.push(local(run / first * k, run / first * (k + 1), 0, half));
    turn(local(run, length, 0, across), run, half, 0, 180);
    for (let k = 0; k < second; k += 1) steps.push(local(run - run / second * (k + 1), run - run / second * k, half, across));
  } else if (flight.shape === "C") {
    const width = Math.min(flight.width, (across - EPSILON) / 2, length - EPSILON);
    const sideRun = length - width;
    const far = across - width;
    const [first, second, third] = counts as [number, number, number];
    for (let k = 0; k < first; k += 1) steps.push(local(sideRun / first * k, sideRun / first * (k + 1), 0, width));
    turn(local(sideRun, length, 0, width), sideRun, width, 0, 90);
    const middle = (far - width) / second;
    for (let k = 0; k < second; k += 1) steps.push(local(sideRun, length, width + middle * k, width + middle * (k + 1)));
    turn(local(sideRun, length, far, across), sideRun, far, 90, 180);
    for (let k = 0; k < third; k += 1) steps.push(local(sideRun - sideRun / third * (k + 1), sideRun - sideRun / third * k, far, across));
    floor = local(-inset, sideRun, width, far);
  } else {
    const width = Math.min(flight.width, across - EPSILON, length - EPSILON);
    const firstRun = length - width;
    const [first, second] = counts as [number, number];
    for (let k = 0; k < first; k += 1) steps.push(local(firstRun / first * k, firstRun / first * (k + 1), 0, width));
    turn(local(firstRun, length, 0, width), firstRun, width, 0, 90);
    const secondGoing = (across - width) / second;
    for (let k = 0; k < second; k += 1) steps.push(local(firstRun, length, width + secondGoing * k, width + secondGoing * (k + 1)));
    floor = local(-inset, firstRun, width, across + inset);
  }
  const toWorld = (polygon: Point[]): Point[] => polygon.map((point) => world(point.x, point.y));
  return { steps: steps.map(toWorld), floor: floor ? toWorld(floor) : undefined };
}

/**
 * Builds the 3D model of a resolved plan without errors. Storeys stand at their elevations; each has a floor slab at
 * its bottom (SLAB_THICKNESS deep, inside its HEIGHT), walls up to the slab above, openings cut through them at the
 * fixed heights in @plandl/core (heights.ts), stairs as solid steps, and furniture as blocks.
 */
export function buildScene(plan: ResolvedPlan): Scene3D {
  if (plan.diagnostics.some((diagnostic) => diagnostic.severity === "error")) throw new Error("Cannot build a 3D model of a plan with errors.");
  if (!plan.grid) throw new Error("Cannot build a 3D model of a plan without a grid.");
  const storeys = storeysOf(plan);
  const cells = storeys.map((storey) => cellsOf(plan, storey.part));
  const levels = [...storeys.map((storey) => storey.elevation), storeys.at(-1)!.elevation + storeys.at(-1)!.height];
  const solids: Solid[] = [];
  const add = (solid: Solid): void => {
    if (solid.top - solid.bottom > EPSILON && solid.footprint.length >= 3 && area(solid.footprint) > 1) solids.push({ ...solid, footprint: tidy(solid.footprint) });
  };
  const inset = plan.defaults.innerThickness / 2;

  // Slabs: one at each level, the floor of the storey above it and the roof of any part of the storey below that has
  // no floor over it. Stairwells and voids are holes in it.
  for (let level = 0; level < levels.length; level += 1) {
    const L = levels[level]!;
    const upper = level < storeys.length ? cells[level]! : undefined;
    const lower = level > 0 ? cells[level - 1]! : undefined;
    type SlabKey = "floor" | "terrace" | "carport" | "roof";
    const pieces = cellRectangles<SlabKey>(plan, (i, j) => {
      const above = upper?.get(`${i},${j}`);
      const below = lower?.get(`${i},${j}`);
      if (above === "room" || above === "stair-bottom") return "floor";
      if (above === "terrace" || above === "carport") return above;
      if (above === "stair-top" || above === "void") return undefined;
      if (below === "room" || below === "stair-bottom" || below === "stair-top" || below === "void") return "roof";
      return undefined;
    });
    pieces.forEach(({ key: kind, rect }, index) => {
      const roof = kind === "roof";
      add({
        id: `slab:${level}:${index}`,
        kind: roof ? "roof" : "slab",
        material: kind,
        sides: OUTSIDE_MATERIAL,
        storey: roof ? level - 1 : level,
        ...(roof ? { ceiling: true } : {}),
        footprint: rect,
        bottom: L - SLAB_THICKNESS,
        top: L
      });
    });
    // Under each wall of the storey above, and over each wall of the storey below: the slab's edge, 1mm under the
    // floor so it never fights the floor's surface.
    for (const [from, ceiling] of [[level, false], [level - 1, true]] as const) {
      const storey = storeys[from];
      if (!storey) continue;
      const walls = storey.part.walls.filter((wall) => wall.thickness > 0);
      [...walls.map((wall) => wallPoints(wall)), ...wallJoins(walls).map((join) => join.square)].forEach((footprint, index) => {
        add({
          id: `slab:${level}:${ceiling ? "over" : "under"}:${index}`,
          kind: ceiling ? "roof" : "slab",
          material: "roof",
          sides: OUTSIDE_MATERIAL,
          storey: from,
          ...(ceiling ? { ceiling: true } : {}),
          footprint,
          bottom: L - SLAB_THICKNESS,
          top: L - 1
        });
      });
    }
    // The floor inside an L or C stair is floor on both storeys: on the upper one it is not part of the stairwell.
    if (upper) {
      for (const stair of storeys[level]!.part.stairs) {
        if (stair.stair?.part !== "TOP") continue;
        const { floor } = stairSteps(stair, inset);
        if (floor) add({ id: `stair:${stair.name}:floor`, kind: "slab", material: "floor", sides: OUTSIDE_MATERIAL, storey: level, footprint: floor, bottom: L - SLAB_THICKNESS, top: L });
      }
    }
  }

  storeys.forEach((storey, index) => {
    const L = storey.elevation;
    const top = levels[index + 1]! - SLAB_THICKNESS;
    const heights = openingHeights(storey.height);
    const part = storey.part;
    const openings = part.openings;

    // Walls, cut where openings pass through them: below a window's sill and above every head the wall goes on.
    const walls = part.walls.filter((wall) => wall.thickness > 0);
    walls.forEach((wall, wallIndex) => {
      // Every wall's top is one colour, dark like the walls of the drawing, so walls running into each other show no seam.
      const sides: Material = wall.type === "OUTER" ? "outer-wall" : "inner-wall";
      const alongX = horizontal(wall);
      const [low, high] = span(wall, alongX);
      let cursor = low;
      const piece = (suffix: string, from: number, to: number, bottom: number, height: number): void =>
        add({ id: `wall:${storey.name ?? ""}:${wallIndex}${suffix}`, kind: "wall", material: "wall-top", sides, storey: index, footprint: wallSlice(wall, from, to), bottom, top: height });
      for (const [cut, { from, to, opening }] of openingsIn(wall, openings).entries()) {
        if (from > cursor + EPSILON) piece(`:${cut}`, cursor, from, L, top);
        if (opening.type === "WINDOW") piece(`:${cut}:sill`, from, to, L, L + heights.sill);
        const head = opening.type === "WINDOW" ? heights.head : opening.type === "DOOR" ? heights.door : heights.opening;
        piece(`:${cut}:head`, from, to, L + head, top);
        cursor = Math.max(cursor, to);
      }
      if (high > cursor + EPSILON) piece(":end", cursor, high, L, top);
    });
    wallJoins(walls).forEach((join, joinIndex) => {
      add({ id: `wall:${storey.name ?? ""}:join:${joinIndex}`, kind: "wall", material: "wall-top", sides: join.outer ? "outer-wall" : "inner-wall", storey: index, footprint: join.square, bottom: L, top });
    });

    // Windows as glass in the middle of the wall; doors closed, their leaf between two jambs.
    for (const opening of openings) {
      if (opening.inferred) continue;
      const frame = openingFrame(opening);
      const width = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
      const middle = (opening.faces.inside - opening.faces.outside) / 2;
      const thickness = Math.max(opening.faces.inside + opening.faces.outside, 2 * DOOR_LEAF_THICKNESS);
      const line = `@${opening.location.line}`;
      if (opening.type === "WINDOW") {
        add({ id: `window${line}`, kind: "window", material: "glass", storey: index, footprint: frame(0, width, middle - 12, middle + 12), bottom: L + heights.sill, top: L + heights.head });
      } else if (opening.type === "DOOR") {
        const jamb = doorFrame(width);
        add({ id: `door${line}:jamb:0`, kind: "door", material: "frame", storey: index, footprint: frame(0, jamb, middle - thickness / 2, middle + thickness / 2), bottom: L, top: L + heights.door });
        add({ id: `door${line}:jamb:1`, kind: "door", material: "frame", storey: index, footprint: frame(width - jamb, width, middle - thickness / 2, middle + thickness / 2), bottom: L, top: L + heights.door });
        add({ id: `door${line}`, kind: "door", material: "door", storey: index, footprint: frame(jamb, width - jamb, middle - DOOR_LEAF_THICKNESS / 2, middle + DOOR_LEAF_THICKNESS / 2), bottom: L, top: L + heights.door - jamb });
      }
    }

    // Balconies: a guard on the open edges of a terrace above the first storey.
    if (index > 0) {
      const balconies = new Set(part.terraces.filter((terrace) => terrace.terraceType !== "CARPORT").map((terrace) => terrace.name));
      part.walls.forEach((wall, wallIndex) => {
        if (wall.type !== "TERRACE" || wall.rooms.length !== 1 || !balconies.has(wall.rooms[0]!)) return;
        const room = part.terraces.find((terrace) => terrace.name === wall.rooms[0])!;
        const alongX = horizontal(wall);
        const [low, high] = span(wall, alongX);
        const fixed = alongX ? wall.start.y : wall.start.x;
        const into = alongX ? (Math.abs(room.bounds.minY - fixed) < EPSILON ? 1 : -1) : (Math.abs(room.bounds.minX - fixed) < EPSILON ? 1 : -1);
        const near = fixed + into * 5;
        const far = fixed + into * 45;
        const footprint = alongX ? rectangle(low, Math.min(near, far), high, Math.max(near, far)) : rectangle(Math.min(near, far), low, Math.max(near, far), high);
        add({ id: `railing:${storey.name ?? ""}:${wallIndex}`, kind: "railing", material: "railing", storey: index, footprint, bottom: L, top: L + RAILING_HEIGHT });
      });
    }

    // Carports: posts, and a roof over the whole compound.
    for (const space of part.terraces) {
      space.carport?.posts.forEach((post, postIndex) => {
        add({ id: `carport:${space.name}:post:${postIndex}`, kind: "post", material: "post", storey: index, footprint: post, bottom: L, top: L + CARPORT_HEIGHT });
      });
    }
    const carportCells = cellRectangles<"carport">(plan, (i, j) => cells[index]!.get(`${i},${j}`) === "carport" ? "carport" : undefined);
    carportCells.forEach(({ rect }, roofIndex) => {
      add({ id: `carport:${storey.name ?? ""}:roof:${roofIndex}`, kind: "carport-roof", material: "roof", sides: "post", storey: index, ceiling: true, footprint: rect, bottom: L + CARPORT_HEIGHT, top: L + CARPORT_HEIGHT + CARPORT_ROOF_THICKNESS });
    });

    // Stairs: each tread a solid block, one riser above the last; the head is the floor of the storey above.
    for (const stair of part.stairs) {
      const flight = stair.stair;
      if (!flight || flight.part !== "BOTTOM") continue;
      const riser = flight.rise / flight.risers;
      stairSteps(stair, inset).steps.forEach((step, stepIndex) => {
        add({ id: `stair:${stair.name}:${stepIndex + 1}`, kind: "stair", material: "stair", storey: index, footprint: step, bottom: L, top: L + riser * (stepIndex + 1) });
      });
    }

    // Furniture: blocks at their standard heights. A shower is a tray under a glass enclosure.
    for (const item of part.furniture) {
      const line = `@${item.location.line}`;
      const footprint = item.outline ?? item.footprint;
      const height = FURNITURE_HEIGHTS[item.type];
      if (item.type === "SHOWER") {
        add({ id: `furniture${line}:tray`, kind: "furniture", material: "sanitary", storey: index, footprint, bottom: L, top: L + SHOWER_TRAY });
        add({ id: `furniture${line}`, kind: "furniture", material: "glass", storey: index, footprint, bottom: L + SHOWER_TRAY, top: L + height });
      } else {
        add({ id: `furniture${line}`, kind: "furniture", material: FURNITURE_MATERIALS[item.type], storey: index, footprint, bottom: L, top: L + height });
      }
      const nightstands = item.nightstands?.length ?? 0;
      attachedParts(item).forEach((partFootprint, partIndex) => {
        const nightstand = partIndex < nightstands;
        add({
          id: `furniture${line}:${nightstand ? "nightstand" : "wing"}:${partIndex}`,
          kind: "furniture",
          material: nightstand ? "wood" : FURNITURE_MATERIALS[item.type],
          storey: index,
          footprint: partFootprint,
          bottom: L,
          top: L + (nightstand ? NIGHTSTAND_HEIGHT : height)
        });
      });
    }
  });

  const xs = solids.flatMap((solid) => solid.footprint.map((point) => point.x));
  const ys = solids.flatMap((solid) => solid.footprint.map((point) => point.y));
  const zs = solids.flatMap((solid) => [solid.bottom, solid.top]);
  return {
    storeys: storeys.map(({ part: _part, ...storey }) => storey),
    solids,
    ground: -SLAB_THICKNESS,
    bounds: {
      min: { x: Math.min(...xs), y: Math.min(...ys), z: Math.min(...zs) },
      max: { x: Math.max(...xs), y: Math.max(...ys), z: Math.max(...zs) }
    },
    assumptions: assumptions(plan)
  };
}

function assumptions(plan: ResolvedPlan): Assumption[] {
  const list: Assumption[] = HEIGHT_DEFINITIONS
    .filter((entry) => entry.name !== "STOREY_HEIGHT" || !plan.storeys)
    .map((entry) => ({ name: entry.name, value: `${entry.value}mm`, description: entry.description }));
  list.push({ name: "FURNITURE_HEIGHTS", value: "standard", description: "Furniture is a block as tall as its type's standard height" });
  list.push({ name: "DOORS", value: "closed", description: "Doors are shown closed, so they block sunlight" });
  return list;
}
