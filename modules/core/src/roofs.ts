import { DEFAULT_STOREY_HEIGHT, ROOF_OVERHANG, ROOF_PITCH, ROOF_SHED_PITCH } from "./defaults.js";
import { CARPORT_HEIGHT, TERRACE_ROOF_GAP, TERRACE_ROOF_HEIGHT, TERRACE_ROOF_MIN_HEIGHT, TERRACE_ROOF_THICKNESS, WINDOW_SILL } from "./heights.js";
import { spaceOutline } from "./half.js";
import { anticlockwise, area as polygonArea, subtractConvex } from "./polygons.js";
import { straightSkeleton, unionOutline } from "./skeleton.js";
import { allSpaces, storeyPlan } from "./storeys.js";
import { stairFloor } from "./under-stair.js";
import type { Diagnostic, GableWall, Point, ResolvedPlan, ResolvedRoof, ResolvedRoom, ResolvedTerraceRoof, RoofType, WallName, WallSide } from "./types.js";

// Where the roofs go, and the ROOF checks that need their shape. Over each storey, the part with nothing above it is
// roofed: its rooms, stairs and voids, and the terraces its ROOF line's COVERS names, less whatever the storey above
// stands on. Its outline runs on the grid, and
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

type Bounds = ResolvedRoom["bounds"];

const ROOFED: ReadonlySet<string> = new Set(["ROOM", "STAIR", "VOID"]);

/** The terraces under their storey's own roof (ROOF COVERS): every member of each compound it names. */
export function joinedTerraces(part: ResolvedPlan): ResolvedRoom[] {
  const roots = new Set(part.terraces.filter((terrace) => terrace.roof?.joined).map((terrace) => terrace.name));
  return part.terraces.filter((terrace) => roots.has(terrace.compound));
}

/** What a storey's roof covers: its rooms, stairs and voids, and the terraces it carries on over. */
function roofedSpaces(part: ResolvedPlan): ResolvedRoom[] {
  return [...allSpaces(part).filter((space) => ROOFED.has(space.type) && !space.stair?.outside), ...joinedTerraces(part)];
}

/** What a space holds on the grid, as convex pieces: its outline, or for a stair the cells no other space has taken. */
function heldParts(space: ResolvedRoom): Point[][] {
  return space.type === "STAIR" ? stairFloor(space) : [anticlockwise(spaceOutline(space))];
}

/** What is left of what a space holds outside the storey above. */
function openParts(space: ResolvedRoom, above: readonly ResolvedRoom[]): Point[][] {
  let open = heldParts(space);
  for (const cover of above.flatMap(heldParts)) open = open.flatMap((polygon) => subtractConvex(polygon, cover));
  return open;
}

/** Whether a point lies in what a space holds. */
function holds(space: ResolvedRoom, point: Point): boolean {
  return heldParts(space).some((part) => containsStrictly(part, point));
}

/**
 * The open edges of the terraces under their storey's roof, on their grid lines, with how far the ground reaches past
 * each: the roof's eaves stand out from there as they do from an outer wall's face.
 */
export function joinedGroundEdges(part: ResolvedPlan): Array<{ start: Point; end: Point; outside: number }> {
  return joinedTerraces(part).flatMap((terrace) => (terrace.outline?.edges ?? []).flatMap((edge) => {
    if (edge.beyond !== "OUTSIDE" && edge.beyond !== "WALKWAY") return [];
    const { minX, maxX, minY, maxY } = terrace.bounds;
    if (Math.abs(edge.start.y - edge.end.y) < 1e-6) {
      const line = edge.end.x > edge.start.x ? minY : maxY;
      return [{ start: { x: edge.start.x, y: line }, end: { x: edge.end.x, y: line }, outside: Math.abs(edge.start.y - line) }];
    }
    const line = edge.end.y > edge.start.y ? maxX : minX;
    return [{ start: { x: line, y: edge.start.y }, end: { x: line, y: edge.end.y }, outside: Math.abs(edge.start.x - line) }];
  }));
}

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
  // Over an apartment are other homes.
  if (plan.apartment) return outlines;
  storeys.forEach((storey, index) => {
    // A basement has no roof: the storey above covers it, or the ground.
    if (plan.storeys?.[index]?.basement) return;
    const above = index + 1 < storeys.length ? allSpaces(storeys[index + 1]!.part) : [];
    const pieces = roofedSpaces(storey.part).flatMap((space) => openParts(space, above));
    if (pieces.length === 0) return;
    for (const group of ringGroups(unionOutline(pieces))) {
      const { rings, kinds } = cutTails(classify(group, above));
      if (rings.length > 0) outlines.push({ storey: index, top: storey.top, rings, kinds });
    }
  });
  return outlines;
}

/** Where on the storey above a point lies. */
function coverAt(spaces: readonly ResolvedRoom[], point: Point): RoofEdgeKind | undefined {
  for (const space of spaces) {
    if (!holds(space, point)) continue;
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
  const cuts = above.flatMap(heldParts).flat();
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

/** What is left between two walls that are almost in line is no roof where it is narrower than this, mm. */
const TAIL_WIDTH = 50;
/** A corner sharper than this, degrees, runs to a point many overhangs out once its eaves stand out from the walls. */
const TAIL_ANGLE = 15;

/**
 * Cuts the thin tails off a roof's outline. Where a slanted wall of the storey above stands almost in line with one of
 * this storey, a wedge some millimetres wide is left between them, and its eaves would meet far out from the house. A
 * tail goes as far as it is narrower than TAIL_WIDTH: back to the outline's next corner, whose other edge runs on to
 * close it, or to a short end across it. An outline that is all tail has no rings left.
 */
function cutTails({ rings, kinds }: { rings: Point[][]; kinds: RoofEdgeKind[][] }): { rings: Point[][]; kinds: RoofEdgeKind[][] } {
  const cut = rings.map((ring, r) => cutRing(ring, kinds[r]!));
  // Without its outer ring, the first, there is no roof.
  const kept = cut[0]!.points.length < 3 ? [] : cut.filter(({ points }) => points.length >= 3);
  return { rings: kept.map(({ points }) => points), kinds: kept.map((ring) => ring.kinds) };
}

function cutRing(ring: readonly Point[], ringKinds: readonly RoofEdgeKind[]): { points: Point[]; kinds: RoofEdgeKind[] } {
  // Each corner with the kind of the edge from it to the next; the inside is on the left.
  let corners = ring.map((at, i) => ({ at, kind: ringKinds[i]! }));
  const towards = (from: Point, to: Point): { length: number; x: number; y: number } => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    return { length, x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  };
  const sharp = Math.tan((TAIL_ANGLE * Math.PI) / 180);
  // A cut leaves blunter corners than the one it takes; the count is only a guard.
  for (let step = 0; step < 4 * ring.length && corners.length >= 3; step += 1) {
    const tip = corners.findIndex(({ at }, i) => {
      const on = towards(at, corners[(i + 1) % corners.length]!.at);
      const back = towards(at, corners.at(i - 1)!.at);
      const sine = on.x * back.y - on.y * back.x;
      return sine >= 0 && sine < sharp * (on.x * back.x + on.y * back.y);
    });
    if (tip < 0) break;
    const [{ at, kind }, ...rest] = [...corners.slice(tip), ...corners.slice(0, tip)] as [typeof corners[number], ...typeof corners];
    const [next, last] = [rest[0]!, rest.at(-1)!];
    const [on, back] = [towards(at, next.at), towards(at, last.at)];
    const sine = on.x * back.y - on.y * back.x;
    const place = (edge: { x: number; y: number }, along: number): Point => ({ x: at.x + edge.x * along, y: at.y + edge.y * along });
    if (Math.min(on.length, back.length) * sine > TAIL_WIDTH) {
      // It widens before either edge ends: a short end across it.
      const along = TAIL_WIDTH / sine;
      corners = [{ at: place(back, along), kind: "eave" }, { at: place(on, along), kind }, ...rest];
      continue;
    }
    // Thin all along the shorter edge, which goes. The edge past it, `other`, runs on to the longer edge, moving its
    // corner by no more than two tail widths; where it would have to go further, a short end closes the outline there.
    const onward = on.length <= back.length;
    const [near, beyond, long] = onward ? [next, rest[1]!, back] : [last, rest.at(-2)!, on];
    const other = towards(near.at, beyond.at);
    const [dx, dy] = [near.at.x - at.x, near.at.y - at.y];
    const [along, off] = [dx * long.x + dy * long.y, dx * long.y - dy * long.x];
    const slant = other.x * long.y - other.y * long.x;
    const closes = Math.abs(off) <= 2 * TAIL_WIDTH * Math.abs(slant) && slant !== 0;
    const meets = closes ? along - (off * (other.x * long.x + other.y * long.y)) / slant : along;
    if (closes && meets >= long.length - 1) {
      // It meets the longer edge at its far corner, so that edge goes too.
      corners = onward ? [...rest.slice(1, -1), { at: last.at, kind: near.kind }] : rest.slice(0, -1);
    } else if (onward) {
      corners = closes ? [{ at: place(long, meets), kind: near.kind }, ...rest.slice(1)] : [{ at: place(long, along), kind: "eave" }, ...rest];
    } else {
      corners = [{ at: place(long, meets), kind }, ...rest.slice(0, -1), ...(closes ? [] : [{ at: near.at, kind: "eave" as const }])];
    }
  }
  return { points: corners.map(({ at }) => at), kinds: corners.map((corner) => corner.kind) };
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
    for (const outline of unionOutline(heldParts(space))) {
      outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length]!;
        if (sideOf(a, b) === side) edges.push([a, b]);
      });
    }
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
  for (const space of roofedSpaces(part)) {
    const room = space.compound;
    for (const side of ["TOP", "BOTTOM", "LEFT", "RIGHT", "DIAGONAL"] as const) {
      if (outlines.some((outline) => gableEdges(outline, { wall: "", room, side }, part).eaves.length > 0)) names.add(`${room}_${side}`);
    }
  }
  return [...names].sort();
}

/**
 * The ROOF checks that need the roof's shape: every wall in GABLES lies along an eave, no two gables meet at a
 * corner, a ROOF has something to roof, and each terrace in COVERS is open to the sky and touches what it roofs.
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
          ? `ROOF on ${where} covers nothing: storey ${above} stands over all of it. Move the ROOF into STOREY NAME=${above}, or remove it.`
          : `ROOF on ${where} covers nothing: it has no rooms, stairs or voids. Remove the ROOF.`,
        severity: "warning",
        location: roof.location
      });
      continue;
    }
    diagnostics.push(...checkJoined(storey.part, roof, own, storeys[index + 1]));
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
          : `it is not on the edge of the roof: there is a room${roof.covers ? " or a terrace under this roof" : ""} on its other side, or the storey above stands over it`;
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

/** The terraces in a ROOF line's COVERS: each open to the sky somewhere, and joined to a room this roof covers. */
function checkJoined(part: ResolvedPlan, roof: ResolvedRoof, outlines: readonly RoofOutline[], upper: { name?: string; part: ResolvedPlan } | undefined): Diagnostic[] {
  const above = upper ? allSpaces(upper.part) : [];
  const size = (pieces: Point[][]): number => pieces.reduce((sum, polygon) => sum + polygonArea(polygon), 0);
  // The outline a space's open part lies in: one for all its pieces' middles that are found.
  const outlinesOf = (space: ResolvedRoom): RoofOutline[] => openParts(space, above).filter((piece) => polygonArea(piece) > 1e4)
    .flatMap((piece) => outlines.filter((outline) => containsStrictly(outline.rings[0]!, centreOf(piece))));
  const rooms = allSpaces(part).filter((space) => ROOFED.has(space.type));
  const housed = new Set(rooms.flatMap(outlinesOf));
  const diagnostics: Diagnostic[] = [];
  for (const name of roof.covers ?? []) {
    const members = part.terraces.filter((terrace) => terrace.compound === name);
    if (upper && size(members.flatMap((member) => openParts(member, above))) <= 1e4) {
      diagnostics.push({
        code: "ROOF_NOTHING_TO_COVER",
        message: `ROOF COVERS names ${name}, but STOREY ${upper.name} stands over all of it, and that storey's floor is the roof there. Take ${name} out of COVERS.`,
        severity: "warning",
        location: roof.location,
        place: { ...(roof.storey !== undefined ? { storey: roof.storey } : {}), outlines: members.map((member) => anticlockwise(spaceOutline(member))) }
      });
      continue;
    }
    if (members.some((member) => outlinesOf(member).some((outline) => housed.has(outline)))) continue;
    // A room beside it, under the storey above, is under that storey's roof, not this one.
    const beside = upper && rooms.find((room) => members.some((member) => heldParts(room).some((part) => sharedEdge(part, spaceOutline(member)) > 1)));
    diagnostics.push({
      code: "ROOF_TERRACE_APART",
      message: `ROOF COVERS names ${name}, but ${name} is not beside any room this roof covers${beside ? `: STOREY ${upper.name} stands over ${beside.name}` : ""}. Give ${name} a roof of its own, ROOF OVER=${name}, and take it out of COVERS${beside ? "" : ", or move it against the house"}.`,
      severity: "error",
      location: roof.location
    });
  }
  return diagnostics;
}

/** How long two outlines lie along each other, mm. */
function sharedEdge(one: readonly Point[], two: readonly Point[]): number {
  let shared = 0;
  one.forEach((a, i) => {
    const b = one[(i + 1) % one.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    two.forEach((c, k) => {
      const d = two[(k + 1) % two.length]!;
      if ([c, d].some((p) => Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux) > 1)) return;
      const [s, t] = [c, d].map((p) => (p.x - a.x) * ux + (p.y - a.y) * uy) as [number, number];
      shared += Math.max(0, Math.min(length, Math.max(s, t)) - Math.max(0, Math.min(s, t)));
    });
  });
  return shared;
}

function m(value: number): string {
  return `${Number((value / 1000).toFixed(2))}m`;
}

/**
 * A roof over a terrace compound (a plot's carport's, or one a ROOF OVER line puts over a terrace), with its heights. The
 * language says nothing about heights, so these are for the 3D view: the roof's eaves, over the posts on its open
 * edges, are TERRACE_ROOF_HEIGHT up (a carport's CARPORT_HEIGHT), and it rises from them at its pitch. Where it leans on
 * a wall of the house its top stays TERRACE_ROOF_GAP under the house's eaves, or 150mm under the sills of the windows
 * of the storey above where that storey's wall stands on it: first its eaves come down, to TERRACE_ROOF_MIN_HEIGHT at
 * the lowest, then it is made flatter. A carport's eaves never come down, so a car can drive in: it is only made
 * flatter, to pass under the eaves of the buildings beside it (carport-roofs.ts), and flat where no slope would.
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

/** Every terrace compound of a plan with a roof of its own (not the plans a site places), with its shape and heights. */
export function terraceRoofs(plan: ResolvedPlan): TerraceRoofShape[] {
  const storeys = plan.storeys
    ? plan.storeys.map((storey) => ({ name: storey.name as string | undefined, part: storeyPlan(plan, storey.name), floor: storey.elevation, top: storey.elevation + storey.height }))
    : [{ name: undefined as string | undefined, part: plan, floor: 0, top: DEFAULT_STOREY_HEIGHT }];
  const shapes: TerraceRoofShape[] = [];
  storeys.forEach((storey, index) => {
    const above = index + 1 < storeys.length ? allSpaces(storeys[index + 1]!.part) : [];
    for (const root of storey.part.terraces) {
      if (!root.roof || root.roof.joined || root.compound !== root.name) continue;
      const members = storey.part.terraces.filter((space) => space.compound === root.name);
      shapes.push(...terraceRoofShapes(root, members, { index, floor: storey.floor, top: storey.top, above, house: roofOf(plan, storey.name), outer: plan.defaults.outerThickness }));
    }
  });
  return shapes;
}

/** The storey a terrace's roof stands on, for its heights: its levels, what stands over it, and its own roof. */
export interface TerraceRoofStorey {
  index: number;
  floor: number;
  top: number;
  above: readonly ResolvedRoom[];
  house: Pick<ResolvedRoof, "type" | "pitch" | "overhang">;
  /** The outer walls' thickness, mm. */
  outer: number;
}

/** The roof of one terrace compound, a shape for each separate piece of its ground. */
export function terraceRoofShapes(root: ResolvedRoom, members: readonly ResolvedRoom[], storey: TerraceRoofStorey): TerraceRoofShape[] {
  const pieces = members.flatMap((member) => member.outline?.pieces ?? []);
  if (pieces.length === 0) return [];
  const edges = members.flatMap((member) => (member.outline?.edges ?? []).filter((edge) => edge.beyond !== "MEMBER"));
  return ringGroups(unionOutline(pieces)).map((group) => {
    const { rings, kinds } = groundKinds(group, edges);
    return fitTerraceRoof(root, storey, rings, kinds);
  });
}

/** How high the underside of a terrace's roof is over a point near the edge of its ground, as over a post there, mm. */
export function terraceRoofHeight(shape: TerraceRoofShape, at: Point): number {
  if (shape.type === "FLAT") return shape.eaves;
  const slopes = terraceRoofSlopes(shape.rings, shape.kinds, shape.type, shape.down);
  // It rises from the nearest eave below the point.
  const run = Math.min(...shape.rings.flatMap((ring, r) => ring.flatMap((a, i) => {
    if (!slopes[r]![i]) return [];
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const along = (at.x - a.x) * ux + (at.y - a.y) * uy;
    const inside = (at.y - a.y) * ux - (at.x - a.x) * uy;
    return along > -1 && along < length + 1 && inside > -1 ? [inside] : [];
  })));
  return Number.isFinite(run) ? shape.eaves + run * Math.tan((shape.pitch * Math.PI) / 180) : shape.eaves;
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

/** The way an outline's edge from `a` to `b` faces, the inside on its left. */
function facing(a: Point, b: Point): Point {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.y - a.y) / length, y: -(b.x - a.x) / length };
}

/**
 * The eaves a SHED roof's slope rises from: those that face DOWN squarely. A diagonal wall at the end of such an eave cuts
 * its slope off, as an upright side. A diagonal has an eave and a slope of its own only where that slope would not end at
 * it: where no square eave lies at its lower end, or where the house goes on past its upper one, as beside a bay, and an
 * upright side would run on into the roof. One parallel to it then slopes too, as in a sawtooth: the skeleton cannot part
 * a face that moves from one in line with it that stands.
 */
export function shedEaves(rings: readonly (readonly Point[])[], kinds: readonly (readonly RoofEdgeKind[])[], down: WallSide): boolean[][] {
  const want = ROOF_GROUND_SIDES.find(([side]) => side === down)![1];
  const outs = rings.map((ring) => ring.map((a, i) => facing(a, ring[(i + 1) % ring.length]!)));
  // How far each eave faces DOWN: 1 squarely, 0 or less not at all, between them a diagonal.
  const faces = outs.map((ring, r) => ring.map((out, i) => (kinds[r]![i] === "eave" ? out.x * want.x + out.y * want.y : 0)));
  const square = (face: number): boolean => face > 0.999;
  const diagonal = (face: number): boolean => face > 1e-6 && !square(face);
  const own: Point[] = [];
  rings.forEach((ring, r) => {
    const n = ring.length;
    const face = faces[r]!;
    const out = outs[r]!;
    // Whether an edge's far end is its lower one, and whether the corner at its far end is an inside one.
    const falls = ring.map((a, i) => (ring[(i + 1) % n]!.x - a.x) * want.x + (ring[(i + 1) % n]!.y - a.y) * want.y > 0);
    const inside = out.map((from, i) => from.x * out[(i + 1) % n]!.y - from.y * out[(i + 1) % n]!.x < -1e-6);
    /** From a diagonal along any more that go on the same way: the edge after them, and whether an inside corner is passed. */
    const follow = (i: number, step: 1 | -1): { end: number; turns: boolean } => {
      let end = i;
      let turns = false;
      do {
        turns ||= inside[step > 0 ? end : (end + n - 1) % n]!;
        end = (end + step + n) % n;
      } while (end !== i && diagonal(face[end]!) && falls[end] === falls[i]);
      return { end, turns };
    };
    ring.forEach((_, i) => {
      if (!diagonal(face[i]!)) return;
      const lower = follow(i, falls[i] ? 1 : -1);
      const upper = follow(i, falls[i] ? -1 : 1);
      if (!square(face[lower.end]!) || lower.turns || upper.turns) own.push(out[i]!);
    });
  });
  return faces.map((ring, r) => ring.map((face, i) => square(face)
    || (diagonal(face) && own.some((out) => out.x * outs[r]![i]!.x + out.y * outs[r]![i]!.y > 1 - 1e-6))));
}

/**
 * The open edges of a GABLE roof over a terrace against the house that end in a gable: the front, opposite the side where
 * most of the terrace meets the house, and any other edge parallel to it, so the ridge runs straight out from the wall
 * and the roof slopes up from the open sides between. None for a terrace standing free, whose gables are at its short
 * ends, nor where the front is a wall too or nothing would be left to slope.
 */
export function terraceGables(rings: readonly (readonly Point[])[], kinds: readonly (readonly RoofEdgeKind[])[]): Set<string> {
  const edges = rings.flatMap((ring, r) => ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return { key: `${r}:${i}`, out: facing(a, b), length: Math.hypot(b.x - a.x, b.y - a.y), open: kinds[r]![i] === "eave" };
  }));
  let house: Point | undefined;
  let most = 1;
  for (const [, side] of ROOF_GROUND_SIDES) {
    const along = edges.reduce((sum, { out, length, open }) => sum + (open ? 0 : length * Math.max(0, out.x * side.x + out.y * side.y)), 0);
    if (along > most + 1) [house, most] = [side, along];
  }
  if (!house) return new Set();
  const { x, y } = house;
  const across = edges.filter(({ out, open }) => open && Math.abs(out.x * x + out.y * y) > 0.999);
  const front = across.some(({ out }) => out.x * x + out.y * y < 0);
  const slopes = edges.filter(({ open }) => open).length > across.length;
  return new Set(front && slopes ? across.map(({ key }) => key) : []);
}

/**
 * Which edges of a terrace roof slope up from their eave: every open edge, for a lean-to those its slope falls to, and for a
 * GABLE roof against the house those that are no gable.
 */
export function terraceRoofSlopes(rings: Point[][], kinds: RoofEdgeKind[][], type: RoofType, down: WallSide): boolean[][] {
  if (type === "SHED") return shedEaves(rings, kinds, down);
  const gables = type === "GABLE" ? terraceGables(rings, kinds) : new Set<string>();
  return kinds.map((ring, r) => ring.map((kind, i) => type !== "FLAT" && kind === "eave" && !gables.has(`${r}:${i}`)));
}

/**
 * How far a roof over a rectangle has run up from its eaves at the highest it is over a part of it, for a slope of 45°;
 * below 0 past the ground's edge. A gable roof's gables are at its short ends, at either pair of ends of a square.
 */
function runOver(ground: Bounds, part: Bounds, type: RoofType, down: WallSide): number {
  const across = (low: number, high: number, from: number, to: number): number => {
    const at = Math.min(to, Math.max(from, (low + high) / 2));
    return Math.min(at - low, high - at);
  };
  if (type === "SHED") return down === "BOTTOM" ? part.maxY - ground.minY : down === "TOP" ? ground.maxY - part.minY : down === "LEFT" ? part.maxX - ground.minX : ground.maxX - part.minX;
  const x = across(ground.minX, ground.maxX, part.minX, part.maxX);
  const y = across(ground.minY, ground.maxY, part.minY, part.maxY);
  if (type === "HIP") return Math.min(x, y);
  const wider = ground.maxX - ground.minX - (ground.maxY - ground.minY);
  return Math.abs(wider) < 1 ? Math.max(x, y) : wider > 0 ? y : x;
}

/** A carport's roof made to pass under the eaves beside it: its slope and its eaves, or undefined when no slope would. */
function carportSlope(ground: Bounds, roof: ResolvedTerraceRoof, type: RoofType, down: WallSide): { pitch: number; eaves: number } | undefined {
  // Its lowest edge, out at its overhang, stays a door's height up.
  const eaves = (pitch: number): number => Math.max(CARPORT_HEIGHT, Math.ceil(TERRACE_ROOF_MIN_HEIGHT + roof.overhang * Math.tan((pitch * Math.PI) / 180)));
  const fits = (pitch: number): boolean => (roof.beside ?? []).every(({ area, limit }) =>
    eaves(pitch) + runOver(ground, area, type, down) * Math.tan((pitch * Math.PI) / 180) + TERRACE_ROOF_THICKNESS / Math.cos((pitch * Math.PI) / 180) <= limit + 1e-6);
  if (fits(roof.pitch)) return { pitch: roof.pitch, eaves: eaves(roof.pitch) };
  for (let tenths = Math.ceil(roof.pitch * 10) - 1; tenths >= 10; tenths -= 1) if (fits(tenths / 10)) return { pitch: tenths / 10, eaves: eaves(tenths / 10) };
  return undefined;
}

function fitTerraceRoof(
  root: ResolvedRoom,
  storey: TerraceRoofStorey,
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
  const { above, house } = storey;
  const reach = storey.outer + 100;
  rings.forEach((ring, r) => ring.forEach((a, i) => {
    if (kinds[r]![i] !== "abut") return;
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    // Just inside the house, beyond the edge (the ground is on the edge's left).
    const probe = { x: (a.x + b.x) / 2 + ((b.y - a.y) / length) * reach, y: (a.y + b.y) / 2 - ((b.x - a.x) / length) * reach };
    const over = above.find((space) => holds(space, probe));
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
  let overhang = written.overhang;
  if (root.terraceType === "CARPORT" && type !== "FLAT") {
    const xs = rings[0]!.map((point) => point.x);
    const ys = rings[0]!.map((point) => point.y);
    const fitted = carportSlope({ minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }, written, type, down);
    if (fitted) ({ pitch, eaves } = fitted);
    else [type, pitch, overhang] = ["FLAT", 0, 0];
  }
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
    storey: storey.index,
    floor: storey.floor,
    rings,
    kinds,
    type,
    pitch,
    overhang,
    down,
    thickness,
    eaves,
    top: highest(eaves, pitch),
    ...(limit !== undefined ? { limit } : {})
  };
}

/**
 * The checks on roofs over terraces that need their shape or the storeys: a GABLE roof over a terrace with fewer than two
 * open sides, which leaves no place for a gable, and a ROOF OVER a terrace whose cells the storey above stands over
 * completely, whose floor is its roof already.
 */
export function checkTerraceRoofs(plan: ResolvedPlan): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const open = new Map<ResolvedRoom, Set<WallName>>();
  for (const { terrace, rings, kinds } of terraceRoofs(plan)) {
    if (terrace.roof?.type !== "GABLE" || !terrace.roof.location) continue;
    const sides = open.get(terrace) ?? new Set<WallName>();
    open.set(terrace, sides);
    rings.forEach((ring, r) => ring.forEach((a, i) => {
      if (kinds[r]![i] === "eave") sides.add(sideOf(a, ring[(i + 1) % ring.length]!));
    }));
  }
  for (const [{ name, roof }, sides] of open) {
    if (sides.size > 1) continue;
    const [side] = sides;
    diagnostics.push({
      code: "ROOF_GABLE_NOT_EAVE",
      message: `ROOF OVER=${name} TYPE=GABLE has no place for a gable: ${side
        ? `${name} is open on 1 side, ${side}, and has walls of the house on the others, so its roof is one slope falling towards ${side}. Write TYPE=SHED DOWN=${side}.`
        : `${name} has walls of the house on every side, with none for a slope to fall to. Write TYPE=FLAT.`}`,
      severity: "error",
      location: roof!.location!
    });
  }
  if (!plan.storeys) return diagnostics;
  plan.storeys.forEach((storey, index) => {
    const upper = plan.storeys![index + 1];
    if (!upper) return;
    const part = storeyPlan(plan, storey.name);
    const above = allSpaces(storeyPlan(plan, upper.name));
    for (const root of part.terraces) {
      if (!root.roof?.location || root.roof.joined || root.compound !== root.name) continue;
      // Its cells, not the 350mm its ground reaches past them: a storey over the cells leaves only that lip outside.
      let open = part.terraces.filter((space) => space.compound === root.name).map((member) => anticlockwise(spaceOutline(member)));
      for (const cover of above.flatMap(heldParts)) open = open.flatMap((polygon) => subtractConvex(polygon, cover));
      if (open.reduce((sum, polygon) => sum + polygonArea(polygon), 0) > 1e4) continue;
      diagnostics.push({
        code: "ROOF_NOTHING_TO_COVER",
        message: `ROOF OVER=${root.name} covers nothing: storey ${upper.name} stands over all of ${root.name}, and its floor is the roof there. Remove the ROOF.`,
        severity: "warning",
        location: root.roof.location
      });
    }
  });
  return diagnostics;
}
