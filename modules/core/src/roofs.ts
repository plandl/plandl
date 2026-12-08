import { DEFAULT_STOREY_HEIGHT, ROOF_OVERHANG, ROOF_PITCH, ROOF_SHED_PITCH } from "./defaults.js";
import { CARPORT_HEIGHT, TERRACE_ROOF_GAP, TERRACE_ROOF_HEIGHT, TERRACE_ROOF_MIN_HEIGHT, TERRACE_ROOF_THICKNESS, WINDOW_SILL } from "./heights.js";
import { spaceOutline } from "./half.js";
import { anticlockwise, area as polygonArea, subtractConvex } from "./polygons.js";
import { straightSkeleton, unionOutline } from "./skeleton.js";
import { allSpaces, storeyPlan } from "./storeys.js";
import type { Diagnostic, GableWall, Point, ResolvedPlan, ResolvedRoof, ResolvedRoom, RoofType, WallName, WallSide } from "./types.js";

// Where the roofs go, and the ROOF checks that need their shape. Over each storey, the part with nothing above it is
// roofed: its rooms, stairs and voids, less whatever the storey above stands on. Its outline runs on the grid, and
// each edge is one of three kinds, by what lies just outside it:
// - eave: the open air. The roof runs out past the wall to its eaves there, sloping down (or ends in a gable).
// - abut: a room of the storey above. The roof stops at that storey's wall and leans against it.
// - terrace: a terrace or balcony of the storey above, on this roof's level. The roof stops at its edge.
// The 3D roof (renderer-3d roof.ts) is built on these outlines, so the checks and the drawing agree.

export type RoofEdgeKind = "eave" | "abut" | "terrace";

export interface RoofOutline {
  /** The storey it roofs (its index, lowest first; 0 for a plan without STOREY), and the height of that storey's top. */
  storey: number;
  top: number;
  /** The outer ring anticlockwise, then the holes clockwise: the inside is always on the left. Plan millimetres. */
  rings: Point[][];
  /** Each ring edge's kind: kinds[r][i] is the edge from rings[r][i] to the next point. */
  kinds: RoofEdgeKind[][];
}

const ROOFED: ReadonlySet<string> = new Set(["ROOM", "STAIR", "VOID"]);

/** The storeys of a plan, each as a plan of its own, with the height of its top. */
function storeysOf(plan: ResolvedPlan): Array<{ name?: string; part: ResolvedPlan; top: number }> {
  if (!plan.storeys) return [{ part: plan, top: DEFAULT_STOREY_HEIGHT }];
  return plan.storeys.map((storey) => ({ name: storey.name, part: storeyPlan(plan, storey.name), top: storey.elevation + storey.height }));
}

/** A storey's ROOF with its defaults filled in, or a hip roof with the defaults when it has none. */
export function roofOf(plan: ResolvedPlan, storey?: string): ResolvedRoof {
  const written = plan.roofs?.find((roof) => roof.storey === storey);
  if (written) return written;
  return { type: "HIP", pitch: ROOF_PITCH, overhang: ROOF_OVERHANG, gables: [], ...(storey !== undefined ? { storey } : {}), location: { line: 0, column: 0 } };
}

/** The default pitch of a roof type, degrees. */
export function defaultPitch(type: ResolvedRoof["type"]): number {
  return type === "SHED" ? ROOF_SHED_PITCH : type === "FLAT" ? 0 : ROOF_PITCH;
}

/** The roofs' outlines, storey by storey, each outline one roof. The plans a site places are not included. */
export function roofOutlines(plan: ResolvedPlan): RoofOutline[] {
  const storeys = storeysOf(plan);
  const outlines: RoofOutline[] = [];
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
    for (const group of ringGroups(unionOutline(pieces))) {
      const { rings, kinds } = classify(group, above);
      outlines.push({ storey: index, top: storey.top, rings, kinds });
    }
  });
  return outlines;
}

/** Where on the storey above a point lies. */
function coverAt(spaces: readonly ResolvedRoom[], point: Point): RoofEdgeKind | undefined {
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

/** Splits each ring edge where what lies outside it changes, and labels the pieces; runs of one kind join again. */
function classify(rings: Point[][], above: readonly ResolvedRoom[]): { rings: Point[][]; kinds: RoofEdgeKind[][] } {
  const cuts = above.flatMap((space) => spaceOutline(space));
  const outRings: Point[][] = [];
  const outKinds: RoofEdgeKind[][] = [];
  for (const ring of rings) {
    const points: Point[] = [];
    const kinds: RoofEdgeKind[] = [];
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

function ringArea(ring: readonly Point[]): number {
  return ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return sum + a.x * b.y - b.x * a.y;
  }, 0) / 2;
}

/** Sorts rings into outlines, each with the holes that lie in it (anticlockwise outlines, clockwise holes). */
export function ringGroups(rings: Point[][]): Point[][][] {
  const outers = rings.filter((ring) => ringArea(ring) > 0);
  const holes = rings.filter((ring) => ringArea(ring) < 0);
  // Each hole goes to the smallest outline round it: a building standing in a courtyard does not get the courtyard.
  const owner = holes.map((hole) => {
    let best = -1;
    outers.forEach((outer, index) => {
      if (!containsStrictly(outer, hole[0]!) && !containsStrictly(outer, centreOf(hole))) return;
      if (ringArea(outer) <= Math.abs(ringArea(hole))) return;
      if (best < 0 || ringArea(outer) < ringArea(outers[best]!)) best = index;
    });
    return best;
  });
  return outers.map((outer, index) => [outer, ...holes.filter((_, hole) => owner[hole] === index)]);
}

function centreOf(ring: Point[]): Point {
  return { x: ring.reduce((s, p) => s + p.x, 0) / ring.length, y: ring.reduce((s, p) => s + p.y, 0) / ring.length };
}

/** The side of a space an edge of its outline is on, by the way it faces. */
function sideOf(a: Point, b: Point): WallName {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = (b.y - a.y) / length;
  const ny = -(b.x - a.x) / length;
  if (ny < -0.999) return "BOTTOM";
  if (ny > 0.999) return "TOP";
  if (nx < -0.999) return "LEFT";
  if (nx > 0.999) return "RIGHT";
  return "DIAGONAL";
}

/** The edges of a space's (or a compound's) outline on one side, each running with the inside on its left. */
function sideEdges(part: ResolvedPlan, room: string, side: WallName): Array<[Point, Point]> {
  const edges: Array<[Point, Point]> = [];
  for (const space of allSpaces(part)) {
    if (space.name !== room && space.compound !== room) continue;
    const outline = anticlockwise(spaceOutline(space));
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      if (sideOf(a, b) === side) edges.push([a, b]);
    });
  }
  return edges;
}

/** The outline edges ("ring:edge") a stretch of wall lies along, facing the same way and overlapping it. */
function edgesAlong(outline: RoofOutline, [p, q]: [Point, Point]): string[] {
  const keys: string[] = [];
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  const ux = (q.x - p.x) / length;
  const uy = (q.y - p.y) / length;
  outline.rings.forEach((ring, r) => ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const off = (point: Point): number => Math.abs((point.x - p.x) * uy - (point.y - p.y) * ux);
    if (off(a) > 1 || off(b) > 1) return;
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    if ((((b.x - a.x) * ux + (b.y - a.y) * uy) / span) < 0.999) return;
    const s0 = (a.x - p.x) * ux + (a.y - p.y) * uy;
    const s1 = (b.x - p.x) * ux + (b.y - p.y) * uy;
    if (Math.min(s1, length) - Math.max(s0, 0) > 1) keys.push(`${r}:${i}`);
  }));
  return keys;
}

/** Where a named gable wall meets the roof's outline: the eaves it lies along, and what else it touches. */
export function gableEdges(outline: RoofOutline, gable: GableWall, part: ResolvedPlan): { eaves: string[]; touches: RoofEdgeKind[] } {
  const eaves = new Set<string>();
  const touches = new Set<RoofEdgeKind>();
  for (const edge of sideEdges(part, gable.room, gable.side)) {
    for (const key of edgesAlong(outline, edge)) {
      const [r, i] = key.split(":").map(Number) as [number, number];
      const kind = outline.kinds[r]![i]!;
      touches.add(kind);
      if (kind === "eave") eaves.add(key);
    }
  }
  return { eaves: [...eaves].sort(), touches: [...touches].sort() };
}

/** The walls of a storey's roofed spaces that lie along an eave, as they would be named in GABLES. */
function eaveWalls(outlines: readonly RoofOutline[], part: ResolvedPlan): string[] {
  const names = new Set<string>();
  for (const space of allSpaces(part)) {
    if (!ROOFED.has(space.type)) continue;
    const room = space.compound;
    for (const side of ["TOP", "BOTTOM", "LEFT", "RIGHT", "DIAGONAL"] as const) {
      if (outlines.some((outline) => gableEdges(outline, { wall: "", room, side }, part).eaves.length > 0)) names.add(`${room}_${side}`);
    }
  }
  return [...names].sort();
}

/**
 * The ROOF checks that need the roof's shape: every wall in GABLES lies along an eave, no two gables meet at a
 * corner, and a ROOF has something to roof.
 */
export function checkRoofs(plan: ResolvedPlan): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (!plan.roofs?.length) return diagnostics;
  const storeys = storeysOf(plan);
  const outlines = roofOutlines(plan);
  for (const roof of plan.roofs) {
    const index = roof.storey === undefined ? 0 : storeys.findIndex((storey) => storey.name === roof.storey);
    const storey = storeys[index];
    if (!storey) continue;
    const own = outlines.filter((outline) => outline.storey === index);
    const where = roof.storey === undefined ? "the plan" : `STOREY ${roof.storey}`;
    if (own.length === 0) {
      const above = storeys[index + 1]?.name;
      diagnostics.push({
        code: "ROOF_NOTHING_TO_COVER",
        message: above
          ? `ROOF on ${where} covers nothing: STOREY ${above} stands over all of it. Move the ROOF line under STOREY ${above}, or remove it.`
          : `ROOF on ${where} covers nothing: it has no rooms, stairs or voids. Remove the ROOF line.`,
        severity: "warning",
        location: roof.location
      });
      continue;
    }
    if (roof.gables.length === 0) continue;
    const chosen = own.map(() => new Map<string, string>());
    for (const gable of roof.gables) {
      const found = own.map((outline) => gableEdges(outline, gable, storey.part));
      if (found.some((match) => match.eaves.length > 0)) {
        found.forEach((match, k) => {
          for (const key of match.eaves) if (!chosen[k]!.has(key)) chosen[k]!.set(key, gable.wall);
        });
        continue;
      }
      const touches = new Set(found.flatMap((match) => match.touches));
      const why = touches.has("abut")
        ? `the storey above stands on it, so the roof leans against that storey's wall there`
        : touches.has("terrace")
          ? `a terrace of the storey above is there, so the roof stops at its edge`
          : `it is not on the edge of the roof: there is a room on its other side, or the storey above stands over it`;
      const eaves = eaveWalls(own, storey.part);
      diagnostics.push({
        code: "ROOF_GABLE_NOT_EAVE",
        message: `ROOF GABLES names ${gable.wall}, but a gable stands over an eave, an outer wall with open air above it, and ${why}. Name one of the walls along the eaves: ${eaves.join(", ")}.`,
        severity: "error",
        location: roof.location
      });
    }
    own.forEach((outline, k) => {
      const gables = chosen[k]!;
      outline.rings.forEach((ring, r) => ring.forEach((corner, i) => {
        const before = gables.get(`${r}:${(i + ring.length - 1) % ring.length}`);
        const after = gables.get(`${r}:${i}`);
        if (!before || !after) return;
        diagnostics.push({
          code: "ROOF_GABLES_ADJACENT",
          message: `ROOF GABLES ${before} and ${after} meet at the corner at (${m(corner.x)}, ${m(corner.y)}), and two gables side by side leave that corner of the roof standing up to its full height. Remove one of them from GABLES, so its eave slopes as a hip.`,
          severity: "error",
          location: roof.location
        });
      }));
    });
  }
  return diagnostics;
}

function m(value: number): string {
  return `${Number((value / 1000).toFixed(2))}m`;
}

/**
 * A roof over a terrace compound (a carport's, or one a ROOF OVER line puts over a terrace), with its heights. The
 * language says nothing about heights, so these are for the 3D view: the roof's eaves, over the posts on its open
 * edges, are TERRACE_ROOF_HEIGHT up (a carport's CARPORT_HEIGHT), and it rises from them at its pitch. Where it leans on
 * a wall of the house its top stays TERRACE_ROOF_GAP under the house's eaves, or 150mm under the sills of the windows
 * of the storey above where that storey's wall stands on it: first its eaves come down, to TERRACE_ROOF_MIN_HEIGHT at
 * the lowest, then it is made flatter.
 */
export interface TerraceRoofShape {
  /** The compound's root. */
  terrace: ResolvedRoom;
  /** The storey it stands on (its index, lowest first), and that storey's floor level, mm. */
  storey: number;
  floor: number;
  /** The ground's outline: the outer ring anticlockwise, then any holes clockwise, the ground on the left. */
  rings: Point[][];
  /** Each edge's kind: abut where a wall of the house carries the roof, eave where it is open. */
  kinds: RoofEdgeKind[][];
  type: RoofType;
  /** Degrees, after any flattening; 0 for FLAT. */
  pitch: number;
  overhang: number;
  down: WallSide;
  thickness: number;
  /** The underside of the roof at the edge of the ground's open edges, over the posts: a level, mm. */
  eaves: number;
  /** The top of the roof at its highest, mm. */
  top: number;
  /** The most the top may reach where the roof leans on the house; absent for a roof standing on its own. */
  limit?: number;
}

const ROOF_GROUND_SIDES: ReadonlyArray<[WallSide, Point]> = [["TOP", { x: 0, y: 1 }], ["BOTTOM", { x: 0, y: -1 }], ["LEFT", { x: -1, y: 0 }], ["RIGHT", { x: 1, y: 0 }]];

/** Every roofed terrace compound of a plan (not the plans a site places), with its shape and heights. */
export function terraceRoofs(plan: ResolvedPlan): TerraceRoofShape[] {
  const storeys = plan.storeys
    ? plan.storeys.map((storey) => ({ name: storey.name as string | undefined, part: storeyPlan(plan, storey.name), floor: storey.elevation, top: storey.elevation + storey.height }))
    : [{ name: undefined as string | undefined, part: plan, floor: 0, top: DEFAULT_STOREY_HEIGHT }];
  const shapes: TerraceRoofShape[] = [];
  storeys.forEach((storey, index) => {
    const above = index + 1 < storeys.length ? allSpaces(storeys[index + 1]!.part) : [];
    for (const root of storey.part.terraces) {
      if (!root.roof || root.compound !== root.name) continue;
      const members = storey.part.terraces.filter((space) => space.compound === root.name);
      const pieces = members.flatMap((member) => member.outline?.pieces ?? []);
      if (pieces.length === 0) continue;
      const edges = members.flatMap((member) => (member.outline?.edges ?? []).filter((edge) => edge.beyond !== "MEMBER"));
      for (const group of ringGroups(unionOutline(pieces))) {
        const { rings, kinds } = groundKinds(group, edges);
        shapes.push(fitTerraceRoof(plan, root, index, storey, above, rings, kinds));
      }
    }
  });
  return shapes;
}

/** Splits the ground's outline where what lies beyond it changes: a wall of the house (abut), or open (eave). */
function groundKinds(rings: Point[][], edges: ReadonlyArray<{ start: Point; end: Point; beyond: string }>): { rings: Point[][]; kinds: RoofEdgeKind[][] } {
  const outRings: Point[][] = [];
  const outKinds: RoofEdgeKind[][] = [];
  const kindAt = (point: Point): RoofEdgeKind => {
    for (const edge of edges) {
      const length = Math.hypot(edge.end.x - edge.start.x, edge.end.y - edge.start.y);
      if (length < 1e-6) continue;
      const ux = (edge.end.x - edge.start.x) / length;
      const uy = (edge.end.y - edge.start.y) / length;
      const along = (point.x - edge.start.x) * ux + (point.y - edge.start.y) * uy;
      const off = Math.abs((point.x - edge.start.x) * uy - (point.y - edge.start.y) * ux);
      if (off < 1 && along > -1 && along < length + 1) return edge.beyond === "BUILDING" ? "abut" : "eave";
    }
    return "eave";
  };
  const stops = edges.flatMap((edge) => [edge.start, edge.end]);
  for (const ring of rings) {
    const points: Point[] = [];
    const kinds: RoofEdgeKind[] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      const cuts = [0, length, ...stops.map((p) => ({ s: (p.x - a.x) * ux + (p.y - a.y) * uy, off: (p.x - a.x) * uy - (p.y - a.y) * ux }))
        .filter(({ s, off }) => Math.abs(off) < 1 && s > 1 && s < length - 1).map(({ s }) => s)];
      const sorted = [...new Set(cuts.map((s) => Math.round(s * 1000) / 1000))].sort((p, q) => p - q);
      for (let k = 0; k + 1 < sorted.length; k += 1) {
        const mid = (sorted[k]! + sorted[k + 1]!) / 2;
        const kind = kindAt({ x: a.x + ux * mid, y: a.y + uy * mid });
        const start = { x: a.x + ux * sorted[k]!, y: a.y + uy * sorted[k]! };
        if (kinds.length > 0 && kinds.at(-1) === kind && collinear(points.at(-1)!, start, ux, uy)) continue;
        points.push(start);
        kinds.push(kind);
      }
    });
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

/** Which edges of a terrace roof slope up from their eave: every open edge, or for a lean-to the open edges facing DOWN. */
export function terraceRoofSlopes(rings: Point[][], kinds: RoofEdgeKind[][], type: RoofType, down: WallSide): boolean[][] {
  const want = ROOF_GROUND_SIDES.find(([side]) => side === down)![1];
  return rings.map((ring, r) => ring.map((a, i) => {
    if (type === "FLAT" || kinds[r]![i] !== "eave") return false;
    if (type !== "SHED") return true;
    const b = ring[(i + 1) % ring.length]!;
    const outward = { x: b.y - a.y, y: -(b.x - a.x) };
    return outward.x * want.x + outward.y * want.y > 1e-6 * Math.hypot(outward.x, outward.y);
  }));
}

function fitTerraceRoof(
  plan: ResolvedPlan,
  root: ResolvedRoom,
  index: number,
  storey: { name?: string; part: ResolvedPlan; floor: number; top: number },
  above: readonly ResolvedRoom[],
  rings: Point[][],
  kinds: RoofEdgeKind[][]
): TerraceRoofShape {
  const written = root.roof!;
  const down = written.down ?? "BOTTOM";
  const thickness = TERRACE_ROOF_THICKNESS;
  let type = written.type;
  // How far the roof runs up from its eaves to its highest point, at 45°: the skeleton of the edges that slope.
  let run = 0;
  if (type !== "FLAT") {
    const slopes = terraceRoofSlopes(rings, kinds, type, down);
    if (!slopes.some((ring) => ring.some(Boolean))) type = "FLAT";
    else {
      try {
        run = straightSkeleton(rings, { weights: slopes.map((ring) => ring.map((slope) => (slope ? 1 : 0))) }).height;
      } catch {
        type = "FLAT";
      }
    }
  }
  // The highest the top may reach where the roof leans on the house: under the eaves of the house's roof, or under the
  // sills of the storey above where its wall stands on the wall the roof leans on.
  let limit: number | undefined;
  const house = roofOf(plan, storey.name);
  const reach = plan.defaults.outerThickness + 100;
  rings.forEach((ring, r) => ring.forEach((a, i) => {
    if (kinds[r]![i] !== "abut") return;
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    // Just inside the house, beyond the edge (the ground is on the edge's left).
    const probe = { x: (a.x + b.x) / 2 + ((b.y - a.y) / length) * reach, y: (a.y + b.y) / 2 - ((b.x - a.x) / length) * reach };
    const over = above.find((space) => containsStrictly(spaceOutline(space), probe));
    const cap = over && over.type !== "TERRACE"
      ? storey.top + WINDOW_SILL - 150
      : over || house.type === "FLAT" ? storey.top - TERRACE_ROOF_GAP
        : storey.top - house.overhang * Math.tan((house.pitch * Math.PI) / 180) - TERRACE_ROOF_GAP;
    limit = limit === undefined ? cap : Math.min(limit, cap);
  }));
  const highest = (eaves: number, pitch: number): number => {
    const radians = (pitch * Math.PI) / 180;
    return eaves + run * Math.tan(radians) + thickness / Math.cos(radians);
  };
  let pitch = type === "FLAT" ? 0 : written.pitch;
  let eaves = storey.floor + (root.terraceType === "CARPORT" ? CARPORT_HEIGHT : TERRACE_ROOF_HEIGHT);
  if (limit !== undefined && highest(eaves, pitch) > limit + 1e-6) {
    // First the eaves come down, then the roof flattens.
    eaves = Math.max(storey.floor + TERRACE_ROOF_MIN_HEIGHT, eaves - (highest(eaves, pitch) - limit));
    if (highest(eaves, pitch) > limit + 1e-6 && pitch > 0) {
      let low = 0;
      let high = pitch;
      for (let step = 0; step < 50; step += 1) {
        const middle = (low + high) / 2;
        if (highest(eaves, middle) <= limit) low = middle;
        else high = middle;
      }
      pitch = Math.floor(low * 10) / 10;
    }
    eaves = Math.floor(eaves);
  }
  return {
    terrace: root,
    storey: index,
    floor: storey.floor,
    rings,
    kinds,
    type,
    pitch,
    overhang: written.overhang,
    down,
    thickness,
    eaves,
    top: highest(eaves, pitch),
    ...(limit !== undefined ? { limit } : {})
  };
}

/**
 * The checks on roofs over terraces that need the storeys: a ROOF OVER a terrace whose cells the storey above
 * stands over completely, whose floor is its roof already.
 */
export function checkTerraceRoofs(plan: ResolvedPlan): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (!plan.storeys) return diagnostics;
  plan.storeys.forEach((storey, index) => {
    const upper = plan.storeys![index + 1];
    if (!upper) return;
    const part = storeyPlan(plan, storey.name);
    const above = allSpaces(storeyPlan(plan, upper.name));
    for (const root of part.terraces) {
      if (!root.roof?.location || root.compound !== root.name) continue;
      // Its cells, not the 350mm its ground reaches past them: a storey over the cells leaves only that lip outside.
      let open = part.terraces.filter((space) => space.compound === root.name).map((member) => anticlockwise(spaceOutline(member)));
      for (const cover of above) open = open.flatMap((polygon) => subtractConvex(polygon, anticlockwise(spaceOutline(cover))));
      if (open.reduce((sum, polygon) => sum + polygonArea(polygon), 0) > 1e4) continue;
      diagnostics.push({
        code: "ROOF_NOTHING_TO_COVER",
        message: `ROOF OVER=${root.name} covers nothing: STOREY ${upper.name} stands over all of ${root.name}, and its floor is the roof there. Remove the ROOF line.`,
        severity: "warning",
        location: root.roof.location
      });
    }
  });
  return diagnostics;
}
