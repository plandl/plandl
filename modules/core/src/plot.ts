import { turnFootprint } from "./turn.js";
import { BARBECUE_HOUSE_DISTANCE, CARPORT_MIN_SIZE, CARPORT_TWO_CARS, DEFAULT_WALLS, DRIVEWAY_GATE_MIN_WIDTH, FURNITURE_CLEARANCES, FURNITURE_DEFAULT_WIDTHS, FURNITURE_DEPTHS, POOL_DECK, ROUND_PLANTS, tableChairs, TREE_TRUNK, WALKWAY_MIN_WIDTH } from "./defaults.js";
import { checkLand, polygonDistance } from "./analyze.js";
import { fitCarportRoofs } from "./carport-roofs.js";
import { outerBounds } from "./compose.js";
import type { ResolveOptions } from "./compose.js";
import { openingInward } from "./half.js";
import { boxed, buildingGround, coveredArea } from "./ground.js";
import type { BuildingGround } from "./ground.js";
import { didYouMean } from "./names.js";
import { area, clipConvex, signedArea } from "./polygons.js";
import { RAMP_MIN_HEIGHT, rampGround } from "./ramps.js";
import { alongLine, band, boxOf, boxOverlap, boxPoints, convexInside, convexPieces, insidePolygon, lineLength, pathPolygons, routeCost, routePath, selfCrossing } from "./route.js";
import type { Box, RouteEnd } from "./route.js";
import { groundStorey, storeyPlan } from "./storeys.js";
import { enclosedCourtyards } from "./courtyards.js";
import { selectionsFor } from "./options.js";
import { without } from "./terrace-edges.js";
import { terraceWays } from "./terrace-ways.js";
import type {
  Corner,
  Diagnostic,
  FenceDefinition,
  FurnitureType,
  GateDefinition,
  LandDefinition,
  PathDefinition,
  PlanDocument,
  Point,
  ResolvedFurniture,
  ResolvedGate,
  ResolvedOpening,
  ResolvedPath,
  ResolvedPlacement,
  ResolvedPlan,
  ResolvedPlot,
  ResolvedPlotEdge,
  ResolvedSocket,
  RoofDefinition,
  Scalar,
  SocketDefinition,
  SourceLocation,
  WallSide
} from "./types.js";
import { BASE_VERSION, SPEC_VERSION } from "./version.js";
// Late-bound: plot.ts and resolve.ts import each other, so these are used only inside functions.
import { parseLines } from "./parser/parser.js";
import { orientPlacedSource } from "./parser/orient.js";
import { formatString } from "./names.js";
import { planIdSync } from "./plan-id.js";
import { landClearance, resolvePlan, wallPoints } from "./resolve.js";

// A plot spec: the land, a polygon with a fence round it, gates in the fence, sockets the buildings plug into, paths
// routed between gates, the sockets' entrances and their terraces, and the plants and garden furniture. Buildings are plans of their
// own; a socket takes one by its hash (options.placed finds it) and takes its size and its front door from it, and the
// sockets bound to it, the paths and what stands along them follow.

const EPSILON = 1e-6;
/** A path's width when its line gives none, mm; a drive to a carport is a car's gate wide. */
export const PATH_WIDTH = 1200;

type Bounds = Box;

/** An apartment is no building of its own, so a plot has none. */
function onPlot(diagnostics: Diagnostic[], what: string, location: SourceLocation): Diagnostic {
  const diagnostic: Diagnostic = { code: "APARTMENT_PART", message: `${what} is an apartment, one home in a building of many, and a plot's buildings are built to the plan of a whole one. Check and draw the apartment in a file of its own, without a plot, or take APARTMENT out of its plan.`, severity: "error", location };
  diagnostics.push(diagnostic);
  return diagnostic;
}

function report(diagnostics: Diagnostic[], code: string, message: string, location?: SourceLocation): void {
  diagnostics.push({ code, message, severity: "error", location });
}

function warn(diagnostics: Diagnostic[], code: string, message: string, location?: SourceLocation): void {
  diagnostics.push({ code, message, severity: "warning", location });
}

/** A length in mm: unitless is mm. */
function mm(scalar: Scalar): number {
  const factor = scalar.unit === "m" ? 1000 : scalar.unit === "cm" ? 10 : 1;
  return scalar.value * factor;
}

function length(scalar: Scalar, label: string, diagnostics: Diagnostic[], allowZero = false): number {
  if (scalar.unit === "sqm") {
    report(diagnostics, "INVALID_UNIT", `${label} must be a length, not an area.`, scalar.location);
    return 0;
  }
  const value = mm(scalar);
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    report(diagnostics, "INVALID_LENGTH", `${label} must be ${allowZero ? "zero or greater" : "greater than zero"}.`, scalar.location);
    return 0;
  }
  return value;
}

/** A length as people write it: 12.5m, 900mm. */
export function metres(value: number): string {
  const rounded = Math.round(value);
  return Math.abs(rounded) >= 1000 && rounded % 100 === 0 ? `${rounded / 1000}m` : `${rounded}mm`;
}

const pointText = (point: Point): string => `(${metres(point.x)},${metres(point.y)})`;
const sizeText = (bounds: Bounds): string => `${metres(bounds.maxX - bounds.minX)} × ${metres(bounds.maxY - bounds.minY)}`;

const SIDE_OUT: Record<WallSide, Point> = { BOTTOM: { x: 0, y: -1 }, TOP: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
const OPPOSITE: Record<WallSide, WallSide> = { BOTTOM: "TOP", TOP: "BOTTOM", LEFT: "RIGHT", RIGHT: "LEFT" };

/** The side of a box a direction points out of. */
function sideOf(out: Point): WallSide {
  return Math.abs(out.x) > Math.abs(out.y) ? (out.x > 0 ? "RIGHT" : "LEFT") : out.y > 0 ? "TOP" : "BOTTOM";
}

/** The side a piece stands against, as the drawings read it: against a wall to its BOTTOM when it faces up. */
function standingSide(inward: Point): WallSide {
  return OPPOSITE[sideOf(inward)];
}

function cornerOf(bounds: Bounds, corner: Corner): Point {
  return {
    x: corner.endsWith("LEFT") ? bounds.minX : bounds.maxX,
    y: corner.startsWith("BOTTOM") ? bounds.minY : bounds.maxY
  };
}

/** A side of a box: from its low end (left or bottom) to its high end, and out of the box. */
function sideLine(bounds: Bounds, side: WallSide): { start: Point; along: Point; length: number; out: Point } {
  if (side === "BOTTOM") return { start: { x: bounds.minX, y: bounds.minY }, along: { x: 1, y: 0 }, length: bounds.maxX - bounds.minX, out: SIDE_OUT.BOTTOM };
  if (side === "TOP") return { start: { x: bounds.minX, y: bounds.maxY }, along: { x: 1, y: 0 }, length: bounds.maxX - bounds.minX, out: SIDE_OUT.TOP };
  if (side === "LEFT") return { start: { x: bounds.minX, y: bounds.minY }, along: { x: 0, y: 1 }, length: bounds.maxY - bounds.minY, out: SIDE_OUT.LEFT };
  return { start: { x: bounds.maxX, y: bounds.minY }, along: { x: 0, y: 1 }, length: bounds.maxY - bounds.minY, out: SIDE_OUT.RIGHT };
}

/** Whether two sets of convex pieces overlap by more than a hair. */
const overlapping = (a: readonly Point[][], b: readonly Point[][]): boolean =>
  a.some((one) => b.some((other) => boxOverlap(boxed(one), boxed(other)) > 1 && area(clipConvex(one, other)) > 1));

/** How far some pieces move each way to clear others: right, left, up and down. */
function movesClear(moving: readonly Point[][], fixed: readonly Point[][]): Record<"right" | "left" | "up" | "down", number> {
  const moves = { right: 0, left: 0, up: 0, down: 0 };
  for (const a of moving.map(boxed)) {
    for (const b of fixed.map(boxed)) {
      if (Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > EPSILON) {
        moves.right = Math.max(moves.right, b.maxX - a.minX);
        moves.left = Math.max(moves.left, a.maxX - b.minX);
      }
      if (Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > EPSILON) {
        moves.up = Math.max(moves.up, b.maxY - a.minY);
        moves.down = Math.max(moves.down, a.maxY - b.minY);
      }
    }
  }
  return moves;
}

/**
 * Straight out from a point of a building, through what stands there, to the open: the point on the edge of the boxes
 * a path goes round, and, `foot`, the wall itself where it lies further in, a half room's diagonal one.
 */
function wayOut(from: Point, side: WallSide, ground: readonly Point[][]): { point: Point; foot?: Point } {
  const out = SIDE_OUT[side];
  const flat = out.x === 0;
  const along = flat ? from.x : from.y;
  const at = (line: number): Point => (flat ? { x: along, y: line } : { x: line, y: along });
  let line = flat ? from.y : from.x;
  let wall = line;
  for (let guard = 0; guard <= ground.length; guard += 1) {
    const probe = at(line + (out.x + out.y));
    const piece = ground.find((candidate) => {
      const box = boxed(candidate);
      return probe.x > box.minX - EPSILON && probe.x < box.maxX + EPSILON && probe.y > box.minY - EPSILON && probe.y < box.maxY + EPSILON;
    });
    if (!piece) break;
    const box = boxed(piece);
    const edge = side === "LEFT" ? box.minX : side === "RIGHT" ? box.maxX : side === "BOTTOM" ? box.minY : box.maxY;
    if ((edge - line) * (out.x + out.y) <= EPSILON) break;
    const hits = piece.flatMap((a, index) => {
      const b = piece[(index + 1) % piece.length]!;
      const [a0, b0] = flat ? [a.x, b.x] : [a.y, b.y];
      if (Math.abs(a0 - b0) < EPSILON || (along - a0) * (along - b0) > EPSILON) return [];
      const share = (along - a0) / (b0 - a0);
      return [(flat ? a.y : a.x) + ((flat ? b.y : b.x) - (flat ? a.y : a.x)) * share];
    });
    wall = hits.length === 0 ? edge : out.x + out.y > 0 ? Math.max(...hits) : Math.min(...hits);
    line = edge;
  }
  return { point: at(line), ...(Math.abs(wall - line) >= 1 ? { foot: at(wall) } : {}) };
}

/**
 * How far a lone terrace's ground reaches past its grid lines, mm: an outer wall's outside part. A carport's or pool's
 * grid is this much smaller on every side, so its ground is WIDTH x DEPTH.
 */
const GROUND_REACH = DEFAULT_WALLS.outerThickness - DEFAULT_WALLS.innerThickness / 2;
/** The least side of a CARPORT or POOL socket, mm: its grid keeps a cell. */
const BUILTIN_MIN = 2 * GROUND_REACH + 500;

/** A carport's "roof" as the ROOF line over its terrace, its lengths as written. */
function roofSource(name: string, { type, pitch, overhang, down }: RoofDefinition): string {
  return [`ROOF OVER=${name}`, type && `TYPE=${type}`, pitch && `PITCH=${pitch.raw}`, overhang && `OVERHANG=${overhang.raw}`, down && `DOWN=${down}`].filter(Boolean).join(" ");
}

/**
 * The cars a carport this size parks, side by side along its back: how far each stands from its start, and their width.
 * Two where they fit (CARPORT_TWO_CARS), else one in the middle. Each is as wide as a CAR is by default, or as leaves
 * room to open its doors, but no narrower than a family car. Two share the room between them, and what is left over is
 * shared equally between and beside them.
 */
function carsAcross(across: number, deep: number): { offsets: number[]; width: number } {
  const room = FURNITURE_CLEARANCES.CAR.depth;
  const count = across >= CARPORT_TWO_CARS.across && deep >= CARPORT_TWO_CARS.deep ? 2 : 1;
  const width = Math.min(FURNITURE_DEFAULT_WIDTHS.CAR, Math.max(1800, (across - (count + 1) * room) / count));
  const apart = Math.max(room, (across - count * width) / (count + 1));
  const start = (across - count * width - (count - 1) * apart) / 2;
  return { offsets: start < 0 ? [] : Array.from({ length: count }, (_, index) => start + index * (width + apart)), width };
}

/** The building a CARPORT or POOL line stands for: a plan core writes and resolves itself. */
function builtinSource(definition: SocketDefinition, size: [number, number], deck: number, roof?: RoofDefinition): string {
  const name = definition.name;
  const label = definition.label === undefined ? "" : ` LABEL=${formatString(definition.label)}`;
  const grid = (length: number): string => `${Math.round(length - 2 * GROUND_REACH)}mm`;
  if (definition.socketType === "CARPORT") {
    // The cars park nose to the side away from the way in.
    const entry = definition.entrance ?? "BOTTOM";
    const back = OPPOSITE[entry];
    const across = back === "TOP" || back === "BOTTOM" ? size[0] : size[1];
    const deep = back === "TOP" || back === "BOTTOM" ? size[1] : size[0];
    const cars = carsAcross(across, deep);
    // As long as a CAR is by default, or as leaves room to walk past its nose.
    const carDepth = Math.min(FURNITURE_DEPTHS.CAR, Math.max(1000, deep - 800));
    return [
      `VERSION ${SPEC_VERSION}`,
      `GRID LINES_X=[${grid(size[0])}] LINES_Y=[${grid(size[1])}]`,
      `TERRACE NAME=${name} TYPE=CARPORT X=[0,1] Y=[0,1]${label}`,
      ...cars.offsets.map((offset) => `CAR WALL=${name}_${back} OFFSET=${Math.round(offset)}mm PADDING=${Math.round(Math.min(700, Math.max(0, deep - carDepth - 100)))}mm WIDTH=${Math.round(cars.width)}mm DEPTH=${Math.round(carDepth)}mm`),
      roof ? roofSource(name, roof) : "",
      ""
    ].filter((line, index, lines) => line !== "" || index === lines.length - 1).join("\n");
  }
  return [
    `VERSION ${SPEC_VERSION}`,
    `GRID LINES_X=[${grid(size[0] + 2 * deck)}] LINES_Y=[${grid(size[1] + 2 * deck)}]`,
    `TERRACE NAME=${name} X=[0,1] Y=[0,1]${label}`,
    `POOL WALL=${name}_BOTTOM OFFSET=${deck}mm PADDING=${deck}mm WIDTH=${size[0]}mm DEPTH=${size[1]}mm${definition.steps ? ` STEPS=${definition.steps}` : ""}`,
    ""
  ].join("\n");
}

/**
 * The front door of a building plugged into a socket, in the plot's coordinates: of the doors from a room of its first
 * storey to the outside or to a terrace, the one marked ENTRANCE=TRUE; without a mark, a hall's first and a garage's last; of those as fitting, the one on the side
 * ENTRANCE names, then one to the outside before one to a terrace, then the widest, then the lowest and leftmost,
 * whatever order they are written in. `point` is where the way in meets the open ground: the outer face of its wall, the edge of the terrace it
 * opens onto, or the foot of the steps up to it. Undefined for a building without one.
 */
function frontDoor(plan: ResolvedPlan, offset: Point, ground: readonly Point[][], preferred: WallSide | undefined): { side: WallSide; point: Point; foot?: Point; terrace?: string; garage?: true } | undefined {
  const storey = groundStorey(plan);
  const part = storey ? storeyPlan(plan, storey.name) : plan;
  const rooms = new Map(part.rooms.filter((room) => room.type === "ROOM").map((room) => [room.name, room]));
  // Nobody comes from the plot into a courtyard the building closes in.
  const courtyards = enclosedCourtyards(plan);
  const terraces = new Set(part.terraces.filter((terrace) => !courtyards.has(terrace.compound)).map((terrace) => terrace.name));
  const found: Array<{ side: WallSide; middle: Point; rank: number; opening: ResolvedOpening; terrace?: string }> = [];
  part.openings.forEach((opening) => {
    if (opening.type === "WINDOW") return;
    const connection = part.connections.find((candidate) => candidate.location.line === opening.location.line && candidate.type === opening.type);
    if (!connection) return;
    const [one, other] = connection.rooms;
    const indoor = rooms.get(one) ?? rooms.get(other);
    const outdoor = [one, other].find((name) => name === "OUTSIDE" || terraces.has(name));
    if (!indoor || !outdoor) return;
    const inward = openingInward(opening);
    const out = rooms.has(opening.room) || rooms.has(opening.component) ? { x: -inward.x, y: -inward.y } : inward;
    const side = sideOf(out);
    const middle = { x: (opening.start.x + opening.end.x) / 2 + offset.x, y: (opening.start.y + opening.end.y) / 2 + offset.y };
    // Each counts for more than all that follow it.
    const rank = (opening.entrance ? 32 : 0) + (opening.overhead || indoor.roomType === "GARAGE" ? -16 : 0) + (opening.type === "OPENING" ? -8 : 0)
      + (indoor.roomType === "CIRCULATION" ? 4 : 0) + (side === preferred ? 2 : 0) + (outdoor === "OUTSIDE" ? 1 : 0);
    found.push({ side, middle, rank, opening, ...(outdoor === "OUTSIDE" ? {} : { terrace: outdoor }) });
  });
  found.sort((a, b) => b.rank - a.rank || b.opening.width - a.opening.width || a.middle.y - b.middle.y || a.middle.x - b.middle.x);
  const door = found[0];
  if (!door) return undefined;
  const straight = { side: door.side, ...wayOut(door.middle, door.side, ground), ...(door.terrace === undefined ? {} : { terrace: door.terrace }), ...(door.opening.overhead ? { garage: true as const } : {}) };
  if (!part.steps) return straight;
  // Where steps go up to the front door, or to its terrace, the way in is at their foot: those on the door's own side
  // first, then the nearest.
  const root = (name: string): string => part.terraces.find((terrace) => terrace.name === name)?.compound ?? name;
  const middle = { x: (door.opening.start.x + door.opening.end.x) / 2, y: (door.opening.start.y + door.opening.end.y) / 2 };
  const ways = part.steps
    .filter((steps) => door.terrace === undefined ? steps.terrace === undefined && steps.location.line === door.opening.location.line : steps.terrace !== undefined && root(steps.terrace) === root(door.terrace))
    .map((steps) => {
      const width = Math.hypot(steps.end.x - steps.start.x, steps.end.y - steps.start.y);
      const along = { x: (steps.end.x - steps.start.x) / width, y: (steps.end.y - steps.start.y) / width };
      const reach = Math.max(...steps.outline.map((point) => (point.x - steps.start.x) * steps.out.x + (point.y - steps.start.y) * steps.out.y));
      const side = sideOf(steps.out);
      // Straight ahead of the door where the steps are that wide, else in their middle.
      const ahead = (middle.x - steps.start.x) * along.x + (middle.y - steps.start.y) * along.y;
      const room = Math.min(width / 2, PATH_WIDTH / 2);
      const at = side === door.side ? Math.min(width - room, Math.max(room, ahead)) : width / 2;
      const foot = { x: steps.start.x + along.x * at + steps.out.x * reach + offset.x, y: steps.start.y + along.y * at + steps.out.y * reach + offset.y };
      return { side, foot, away: Math.hypot(foot.x - offset.x - middle.x, foot.y - offset.y - middle.y) };
    })
    .sort((a, b) => Number(b.side === door.side) - Number(a.side === door.side) || a.away - b.away);
  const way = ways[0];
  if (!way) return straight;
  return { side: way.side, point: way.foot, ...(door.terrace === undefined ? {} : { terrace: door.terrace }) };
}

/**
 * The end of a path: where it is routed from, and the foot it is paved on to when that is further in. `building` is
 * whose edge it is at: where no route gets to it, in a recess too narrow to turn in, one to the edge of the rectangle
 * round that building does, and is paved straight on from there.
 */
interface PathEnd extends RouteEnd {
  foot?: Point;
  building?: string;
}

/** A path's end that is a terrace of a building, House.Deck, or one side of it, House.Deck.left. */
interface TerraceRef {
  building: string;
  terrace: string;
  side?: WallSide;
}

function terraceRef(name: string): TerraceRef | undefined {
  const match = /^([^.]+)\.([^.]+?)(?:_(TOP|BOTTOM|LEFT|RIGHT))?$/.exec(name);
  return match ? { building: match[1]!, terrace: match[2]!, ...(match[3] ? { side: match[3] as WallSide } : {}) } : undefined;
}

/** The building, carport, pool or gate a path's end is at: a terrace's building. */
const endBase = (name: string): string => terraceRef(name)?.building ?? name;
/** A path's end as a line writes it: a terrace's in quotes. */
const endText = (name: string): string => (name.includes(".") ? `"${name}"` : name);

const CLOCKWISE: readonly WallSide[] = ["TOP", "RIGHT", "BOTTOM", "LEFT"];
/** The side a side of a placed plan is in the plan as written, before it was mirrored left to right and turned clockwise. */
function writtenSide(side: WallSide, { rotate, mirror }: Pick<ResolvedPlacement, "rotate" | "mirror">): WallSide {
  const turned = CLOCKWISE[(CLOCKWISE.indexOf(side) + 4 - rotate / 90) % 4]!;
  return mirror && (turned === "LEFT" || turned === "RIGHT") ? OPPOSITE[turned] : turned;
}

/** Resolves a plot spec. */
export function resolvePlot(document: PlanDocument, parseDiagnostics: Diagnostic[], options: ResolveOptions = {}): ResolvedPlan {
  const diagnostics = [...parseDiagnostics];
  const plan: ResolvedPlan = {
    version: document.version?.value ?? BASE_VERSION,
    defaults: { ...DEFAULT_WALLS },
    rooms: [],
    terraces: [],
    stairs: [],
    voids: [],
    walls: [],
    furniture: [],
    openings: [],
    connections: [],
    diagnostics
  };
  const definitions = document.definitions;
  const plotDefinitions = definitions.filter((definition) => definition.kind === "plot");
  for (const duplicate of plotDefinitions.slice(1)) {
    report(diagnostics, "DUPLICATE_PLOT", `A file has one PLOT, and ${plotDefinitions[0]!.name} is already defined on line ${plotDefinitions[0]!.location.line}. Write each plot in a file of its own.`, duplicate.location);
  }
  const plotDefinition = plotDefinitions[0];
  if (!plotDefinition || definitions[0] !== plotDefinition) {
    return plan;
  }

  // The land: its corners, in order round it.
  for (const [index, point] of plotDefinition.points.entries()) {
    for (const scalar of [point.x, point.y]) {
      if (scalar.unit === "sqm") report(diagnostics, "INVALID_UNIT", `PLOT POINTS corner ${index + 1} is two lengths, not areas.`, scalar.location);
    }
  }
  const points = plotDefinition.points.map((point) => ({ x: mm(point.x), y: mm(point.y) }));
  const where = `PLOT ${plotDefinition.name}`;
  const negative = points.findIndex((point) => point.x < 0 || point.y < 0);
  if (negative >= 0) {
    report(diagnostics, "INVALID_PLOT_SHAPE", `${where}: corner ${negative + 1} is at ${pointText(points[negative]!)}, but corners are measured from the plot's origin at its bottom left, so x and y are 0 or more. Move every corner by the same amount so none is below 0.`, plotDefinition.location);
  }
  const repeated = points.findIndex((point, index) => points.some((other, k) => k < index && Math.hypot(other.x - point.x, other.y - point.y) < 1));
  if (repeated >= 0) report(diagnostics, "INVALID_PLOT_SHAPE", `${where}: corner ${repeated + 1} is at ${pointText(points[repeated]!)}, the same place as an earlier corner. List each corner once, in order round the plot.`, plotDefinition.location);
  const crossing = selfCrossing(points);
  if (crossing) report(diagnostics, "INVALID_PLOT_SHAPE", `${where}: edge ${crossing[0]} crosses edge ${crossing[1]}. List the corners in order round the plot, so its edges only meet at its corners.`, plotDefinition.location);
  if (area(points) < 1e6 && repeated < 0 && !crossing) report(diagnostics, "INVALID_PLOT_SHAPE", `${where} has almost no area: its corners lie in a line. List at least three corners round the land.`, plotDefinition.location);
  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) return plan;

  const turning = signedArea(points) > 0 ? 1 : -1;
  const edges: ResolvedPlotEdge[] = points.map((start, index) => {
    const end = points[(index + 1) % points.length]!;
    const edgeLength = Math.hypot(end.x - start.x, end.y - start.y);
    // Inside is on the left of an edge of a plot listed anticlockwise, on its right of one listed clockwise.
    // + 0 turns a -0 into 0.
    const inward = { x: (-(end.y - start.y) / edgeLength) * turning + 0, y: ((end.x - start.x) / edgeLength) * turning + 0 };
    return { index: index + 1, start, end, length: edgeLength, inward, fence: plotDefinition.fence ?? "SOLID", ...(plotDefinition.beyond ? { beyond: plotDefinition.beyond } : {}) };
  });
  const edgeAt = (scalar: Scalar, line: string, location: SourceLocation): ResolvedPlotEdge | undefined => {
    const edge = edges[scalar.value - 1];
    if (!edge) report(diagnostics, "UNKNOWN_EDGE", `${line}: ${where} has ${edges.length} edges, numbered 1 to ${edges.length} from its first corner, so there is no edge ${scalar.value}.`, location);
    return edge;
  };
  const fenced = new Map<number, FenceDefinition>();
  for (const definition of definitions) {
    if (definition.kind !== "fence") continue;
    const edge = edgeAt(definition.edge, `FENCE EDGE=${definition.edge.value}`, definition.location);
    if (!edge) continue;
    const earlier = fenced.get(edge.index);
    if (earlier) {
      report(diagnostics, "DUPLICATE_FENCE", `FENCE EDGE=${edge.index} is already described on line ${earlier.location.line}. Write one FENCE for an edge, with its TYPE and BEYOND.`, definition.location);
      continue;
    }
    fenced.set(edge.index, definition);
    if (definition.type) edge.fence = definition.type;
    if (definition.beyond) edge.beyond = definition.beyond;
  }

  const plot: ResolvedPlot = {
    name: plotDefinition.name,
    ...(plotDefinition.label !== undefined ? { label: plotDefinition.label } : {}),
    points,
    edges,
    fence: [],
    gates: [],
    bounds: boxOf(points),
    gardenArea: 0,
    area: area(points),
    ...(plotDefinition.north !== undefined ? { north: plotDefinition.north } : {}),
    location: plotDefinition.location
  };
  plan.plot = plot;
  const bounds = plot.bounds;
  // Its grid, for what measures a plan by one: two lines on each axis, at the plot's extremes.
  plan.grid = {
    x: [bounds.minX, bounds.maxX],
    y: [bounds.minY, bounds.maxY],
    outerDimensions: [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY],
    outerBounds: { ...bounds },
    outerArea: (bounds.maxX - bounds.minX) * (bounds.maxY - bounds.minY),
    perimeter: edges.reduce((sum, edge) => sum + edge.length, 0),
    location: plotDefinition.location
  };

  // Names: of the plot, its gates, sockets and paths, each once.
  const named = new Map<string, { what: string; line: number }>([[plot.name, { what: "the PLOT", line: plot.location.line }]]);
  const claim = (name: string | undefined, what: string, location: SourceLocation): boolean => {
    if (name === undefined) return true;
    const earlier = named.get(name);
    if (earlier) {
      report(diagnostics, "DUPLICATE_NAME", `${what} ${name}: ${name} already names ${earlier.what} on line ${earlier.line}. Names are unique across the plot, its gates, buildings, carports, pools and paths.`, location);
      return false;
    }
    named.set(name, { what: `${what.split(" ")[0]}`, line: location.line });
    return true;
  };

  // Gates fixed along their edge by OFFSET; a gate without one waits for its paths, and stands where they meet the fence.
  const routedGates: Array<{ definition: GateDefinition; edge: ResolvedPlotEdge }> = [];
  for (const definition of definitions) {
    if (definition.kind !== "gate") continue;
    resolveGate(definition);
  }
  function gateLabel(definition: GateDefinition): string {
    return `GATE${definition.name ? ` ${definition.name}` : ""}`;
  }
  function placeGate(definition: GateDefinition, edge: ResolvedPlotEdge, offset: number, width: number, routed: boolean): void {
    const along = { x: (edge.end.x - edge.start.x) / edge.length, y: (edge.end.y - edge.start.y) / edge.length };
    const at = (distance: number): Point => ({ x: edge.start.x + along.x * distance, y: edge.start.y + along.y * distance });
    const gate: ResolvedGate = { ...(definition.name ? { name: definition.name } : {}), edge: edge.index, offset, width, start: at(offset), end: at(offset + width), inward: edge.inward, ...(routed ? { routed: true } : {}), location: definition.location };
    plot.gates.push(gate);
  }
  function resolveGate(definition: GateDefinition): void {
    if (!claim(definition.name, "GATE", definition.location)) return;
    const edge = edgeAt(definition.edge, `${gateLabel(definition)} EDGE=${definition.edge.value}`, definition.location);
    if (!edge) return;
    if (!definition.offset) {
      routedGates.push({ definition, edge });
      return;
    }
    const offset = length(definition.offset, "GATE OFFSET", diagnostics, true);
    const width = definition.width ? length(definition.width, "GATE WIDTH", diagnostics) : PATH_WIDTH;
    if (offset + width > edge.length + EPSILON) {
      report(diagnostics, "GATE_OUTSIDE_FENCE", `${gateLabel(definition)} on edge ${edge.index} runs past its end: OFFSET ${metres(offset)} + WIDTH ${metres(width)} is ${metres(offset + width)}, but edge ${edge.index} is ${metres(edge.length)} long. Make OFFSET at most ${metres(Math.max(0, edge.length - width))}.`, definition.location);
      return;
    }
    const clash = plot.gates.find((gate) => gate.edge === edge.index && Math.min(gate.offset + gate.width, offset + width) - Math.max(gate.offset, offset) > EPSILON);
    if (clash) {
      report(diagnostics, "GATE_OVERLAP", `${gateLabel(definition)} on edge ${edge.index} (OFFSET ${metres(offset)} to ${metres(offset + width)}) overlaps the gate on line ${clash.location.line} (OFFSET ${metres(clash.offset)} to ${metres(clash.offset + clash.width)}). Move one along the fence.`, definition.location);
      return;
    }
    placeGate(definition, edge, offset, width, false);
  }
  function buildFence(): void {
    for (const edge of edges) {
      const along = { x: (edge.end.x - edge.start.x) / edge.length, y: (edge.end.y - edge.start.y) / edge.length };
      const at = (distance: number): Point => ({ x: edge.start.x + along.x * distance, y: edge.start.y + along.y * distance });
      let cursor = 0;
      for (const gate of plot.gates.filter((candidate) => candidate.edge === edge.index).sort((a, b) => a.offset - b.offset)) {
        if (gate.offset > cursor + EPSILON) plot.fence.push({ start: at(cursor), end: at(gate.offset), edge: edge.index, type: edge.fence });
        cursor = gate.offset + gate.width;
      }
      if (edge.length > cursor + EPSILON) plot.fence.push({ start: at(cursor), end: edge.end, edge: edge.index, type: edge.fence });
    }
  }

  // Trees first: they stand where they grow, and the sockets must keep off their trunks.
  const lands = definitions.filter((definition): definition is LandDefinition => definition.kind === "land");
  const trunkOf = (center: Point): Bounds => ({ minX: center.x - TREE_TRUNK / 2, maxX: center.x + TREE_TRUNK / 2, minY: center.y - TREE_TRUNK / 2, maxY: center.y + TREE_TRUNK / 2 });

  // The buildings' plans written in this file, its PLAN sections: each resolved as written, its diagnostics at the
  // file's own lines, whether a BUILDING places it or not.
  const embedded = new Map<string, { plan?: ResolvedPlan; nested?: SourceLocation; source: string; failed: boolean; location: SourceLocation }>();
  for (const section of document.plans ?? []) {
    const parsed = parseLines(section.padded);
    const nested = parsed.document.plot ? parsed.document.definitions[0]?.location ?? section.location : undefined;
    if (nested) {
      embedded.set(section.name, { nested, source: section.source, failed: true, location: section.location });
      continue;
    }
    const resolved = resolvePlan(parsed.document, parsed.diagnostics);
    const own = resolved.diagnostics.filter((diagnostic) => diagnostic.code !== "MISSING_VERSION");
    diagnostics.push(...own);
    if (resolved.apartment) own.push(onPlot(diagnostics, `PLAN ${section.name}`, resolved.apartment.location));
    embedded.set(section.name, { plan: resolved, source: section.source, failed: own.some((diagnostic) => diagnostic.severity === "error"), location: section.location });
  }

  // The carports' roofs, by the carport's name.
  const carportRoofs = new Map<string, RoofDefinition>();
  for (const definition of definitions) {
    if (definition.kind !== "roof" || definition.over === undefined) continue;
    const earlier = carportRoofs.get(definition.over);
    if (earlier) report(diagnostics, "DUPLICATE_ROOF", `${definition.over} already has a roof, on line ${earlier.location.line}. A carport has one: remove this one.`, definition.location);
    else carportRoofs.set(definition.over, definition);
  }

  // Sockets: in the order they can be placed, each after the socket its FROM names.
  const socketDefinitions = definitions.filter((definition): definition is SocketDefinition => definition.kind === "socket");
  for (const definition of socketDefinitions) claim(definition.name, definition.socketType, definition.location);
  const byName = new Map(socketDefinitions.map((definition) => [definition.name, definition]));
  const sockets = new Map<string, ResolvedSocket>();
  const placements: ResolvedPlacement[] = [];
  /** What each socket covers: a building its own outline, an empty one, a carport or a pool its rectangle. */
  const grounds = new Map<string, BuildingGround>();
  /** Where a way in is paved on to, for one past the edge its path is routed to. */
  const doorFeet = new Map<string, Point>();
  /** The terrace a building's front door opens onto, by the building's name. */
  const doorTerraces = new Map<string, string>();
  /** The garage buildings: those whose way in is a garage door, for want of any but a garage's. A path to one is a drive. */
  const garages = new Set<string>();
  /** The buildings whose plan was not found: they stand empty, and nothing more is said of what their plan would have. */
  const unfound = new Set<string>();
  const failed = new Set<string>();
  const visiting = new Set<string>();
  const placeSocket = (definition: SocketDefinition): ResolvedSocket | undefined => {
    const done = sockets.get(definition.name);
    if (done) return done;
    if (failed.has(definition.name)) return undefined;
    if (visiting.has(definition.name)) {
      report(diagnostics, "BUILDING_CYCLE", `${definition.socketType} ${definition.name} is placed FROM=${definition.from}, which is placed from ${definition.name} in turn. Place one of them AT a point of the plot, without FROM.`, definition.location);
      failed.add(definition.name);
      return undefined;
    }
    visiting.add(definition.name);
    const socket = resolveSocket(definition);
    visiting.delete(definition.name);
    if (socket) sockets.set(definition.name, socket);
    else failed.add(definition.name);
    return socket;
  };

  function resolveSocket(definition: SocketDefinition): ResolvedSocket | undefined {
    const what = `${definition.socketType} ${definition.name}`;
    // A BUILDING with PLAN and no WIDTH and DEPTH takes its plan's size.
    const size: [number, number] = definition.size ? [length(definition.size[0], `${definition.socketType} WIDTH`, diagnostics), length(definition.size[1], `${definition.socketType} DEPTH`, diagnostics)] : [0, 0];
    const deck = definition.deck ? length(definition.deck, "POOL DECK", diagnostics, true) : POOL_DECK;
    if (definition.size && (size[0] <= 0 || size[1] <= 0)) return undefined;
    // Where AT is measured from.
    let origin = { x: 0, y: 0 };
    if (definition.from) {
      const match = /^(.*)_(BOTTOM_LEFT|BOTTOM_RIGHT|TOP_LEFT|TOP_RIGHT)$/.exec(definition.from)!;
      const other = byName.get(match[1]!);
      if (!other) {
        report(diagnostics, "UNKNOWN_BUILDING", `${what} FROM=${definition.from}: no building, carport or pool is named ${match[1]}.${didYouMean(match[1]!, byName.keys())}`, definition.location);
        return undefined;
      }
      const base = placeSocket(other);
      if (!base) return undefined;
      origin = cornerOf(base.bounds, match[2] as Corner);
    }
    const at = { x: origin.x + mm(definition.at.x), y: origin.y + mm(definition.at.y) };

    // What is plugged in: a plan found by its hash, or the carport or pool this line stands for.
    let child: ResolvedPlan | undefined;
    let source = "";
    let hash = definition.hash ?? "";
    let childBounds: Bounds | undefined;
    // Whether the plan is the one the plot names, not another the caller tries in its place.
    let own = true;
    const found = definition.socketType === "BUILDING" ? options.placed?.(definition) : undefined;
    if (definition.socketType === "BUILDING" && definition.plan !== undefined && !found?.found) {
      const entry = embedded.get(definition.plan);
      if (!entry) {
        report(diagnostics, "UNKNOWN_PLAN", `${what} names "plan":"${definition.plan}", but this file has no "plan:${definition.plan}".${didYouMean(definition.plan, embedded.keys())} Add the plan to the file, next to the plot, or name one it has.`, definition.location);
        return undefined;
      }
      if (entry.nested) {
        report(diagnostics, "PLAN_NESTED", `${what}: PLAN ${definition.plan} on line ${entry.location.line} holds a PLOT, on line ${entry.nested.line}. A BUILDING is built to a plan of a building, which has a GRID.`, definition.location);
        return undefined;
      }
      // Its own errors are reported at its lines.
      if (entry.failed || !entry.plan) return undefined;
      child = entry.plan;
      if (definition.rotate !== 0 || definition.mirror) {
        const turned = orientPlacedSource(entry.source, definition.rotate / 90, definition.mirror === true);
        const parsed = turned === undefined ? undefined : parseLines(turned);
        const plan = parsed ? resolvePlan(parsed.document, parsed.diagnostics) : undefined;
        if (!plan || plan.diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
          report(diagnostics, "PLAN_INVALID", `${what}: PLAN ${definition.plan} could not be mirrored or turned as written. Place it unturned, without ROTATE and MIRROR, and turn the plan's own lines instead.`, definition.location);
          return undefined;
        }
        child = plan;
      }
      source = `plan:${definition.plan}`;
      hash = planIdSync(entry.source);
      childBounds = child.grid ? outerBounds(child.grid) : undefined;
    } else if (definition.socketType === "BUILDING") {
      if (!found?.found) {
        // An empty socket keeps its WIDTH and DEPTH, and so does one whose plan is not found.
        if (definition.hash) {
          unfound.add(definition.name);
        report(
          diagnostics,
          "PLAN_NOT_FOUND",
          !options.placed
            ? `${what}: the plan with HASH=${definition.hash} cannot be looked up here, since this tool reads one plan on its own. Check the plot with the plandl CLI (plandl check), which finds the plans by their hash.`
            : `${what}: no plan has HASH=${definition.hash}. Looked ${found && "searched" in found ? found.searched : ""}. A plan's hash changes with every edit to it: run plandl hash on the building's file and write what it prints in HASH.`,
          definition.location
        );
        }
      } else {
        own = !found.given;
        const label = `${definition.name} (${found.source})`;
        const rehash = own ? "; the fixed plan has a new hash, so update HASH" : "";
        if (found.nested) {
          report(diagnostics, "PLAN_NESTED", `${what}: ${label} is a file with a plot, on line ${found.nested.line}. A BUILDING is built to a plan of a building alone, which has a GRID.`, definition.location);
          return undefined;
        }
        const childErrors = found.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
        if (childErrors.length > 0 || !found.plan) {
          report(
            diagnostics,
            "PLAN_INVALID",
            childErrors.length > 0
              ? `${what}: ${label} has ${childErrors.length} error${childErrors.length === 1 ? "" : "s"}, so it cannot be placed. The first is ${firstOf(childErrors)} Run plandl check on it and fix them${rehash}.`
              : `${what}: ${label} could not be mirrored or turned as written. Check it with plandl orient on its file; place it unturned meanwhile.`,
            definition.location
          );
          return undefined;
        }
        const childWarnings = found.diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
        if (childWarnings.length > 0) {
          warn(diagnostics, "PLAN_WARNINGS", `${what}: ${label} has ${childWarnings.length} warning${childWarnings.length === 1 ? "" : "s"}. The first is ${firstOf(childWarnings)} Run plandl check on it to see them all${rehash}.`, definition.location);
        }
        if (found.plan.apartment) {
          onPlot(diagnostics, `${what}: ${label}`, definition.location);
          return undefined;
        }
        child = found.plan;
        source = found.source;
        childBounds = child.grid ? outerBounds(child.grid) : undefined;
      }
    } else {
      const ground = definition.socketType === "POOL" ? [size[0] + 2 * deck, size[1] + 2 * deck] : size;
      if (Math.min(...ground) < BUILTIN_MIN) {
        report(diagnostics, "INVALID_SIZE", `${what}: WIDTH=${metres(size[0])} DEPTH=${metres(size[1])}${definition.socketType === "POOL" ? ` with its ${metres(deck)} deck` : ""} is too small: each side is at least ${metres(BUILTIN_MIN)}.`, definition.location);
        return undefined;
      }
      const text = builtinSource(definition, size, deck, carportRoofs.get(definition.name));
      const parsed = parseLines(text, { builtin: true });
      child = resolvePlan(parsed.document, parsed.diagnostics);
      source = definition.socketType.toLowerCase();
      const mine = child.diagnostics.filter((diagnostic) => diagnostic.severity !== "advice" && !["NO_ENTRANCE", "MISSING_VERSION", "CARPORT_TOO_SMALL"].includes(diagnostic.code));
      // What is wrong with its roof is told at the roof.
      const roofLine = text.split("\n").findIndex((line) => line.startsWith("ROOF ")) + 1;
      const ofRoof = mine.filter((diagnostic) => roofLine > 0 && diagnostic.location?.line === roofLine);
      if (ofRoof.length > 0) {
        diagnostics.push(...ofRoof.map((diagnostic) => ({ ...diagnostic, location: carportRoofs.get(definition.name)!.location })));
        return undefined;
      }
      if (mine.some((diagnostic) => diagnostic.severity === "error")) {
        report(diagnostics, "INVALID_SIZE", `${what}: WIDTH=${metres(size[0])} DEPTH=${metres(size[1])} does not make a ${definition.socketType.toLowerCase()}: ${firstOf(mine.filter((diagnostic) => diagnostic.severity === "error"))}`, definition.location);
        return undefined;
      }
      if (definition.socketType === "CARPORT") checkCarportSize(definition, size);
      for (const diagnostic of mine) warn(diagnostics, diagnostic.code, `${what}: ${diagnostic.message}`, definition.location);
      childBounds = child.grid ? outerBounds(child.grid) : undefined;
    }

    // Its size: its building's, or its WIDTH and DEPTH while empty. The anchor corner lies at AT.
    const width = childBounds ? childBounds.maxX - childBounds.minX : size[0];
    const depth = childBounds ? childBounds.maxY - childBounds.minY : size[1];
    const minX = definition.anchor.endsWith("LEFT") ? at.x : at.x - width;
    const minY = definition.anchor.startsWith("BOTTOM") ? at.y : at.y - depth;
    const socketBounds = { minX, maxX: minX + width, minY, maxY: minY + depth };

    // Its way in: the building's front door, or ENTRANCE (the middle of its BOTTOM side by default).
    const written = definition.entrance ?? "BOTTOM";
    let entrance: ResolvedSocket["entrance"] | undefined;
    const offset = childBounds ? { x: socketBounds.minX - childBounds.minX, y: socketBounds.minY - childBounds.minY } : { x: 0, y: 0 };
    const moved = (pieces: Point[][]): Point[][] => pieces.map((piece) => piece.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y })));
    if (own && childBounds && definition.size && definition.socketType === "BUILDING" && Math.max(Math.abs(width - size[0]), Math.abs(depth - size[1])) > 1) {
      warn(diagnostics, "BUILDING_SIZE_MISMATCH", `${what} says WIDTH=${metres(size[0])} DEPTH=${metres(size[1])}, but the plan it is built to is ${metres(width)} x ${metres(depth)} outside its walls${definition.rotate % 180 === 90 ? ", turned as it stands" : ""}, and takes that ground. Write WIDTH=${metres(width)} DEPTH=${metres(depth)}${definition.plan === undefined ? "" : ", or leave them out"}.`, definition.location);
    }
    const covered = child && definition.socketType === "BUILDING" ? buildingGround(child) : undefined;
    const all = [boxPoints(socketBounds)];
    const covers: BuildingGround = covered ? { indoor: moved(covered.indoor), ground: moved(covered.ground), whole: moved(covered.whole) } : { indoor: definition.socketType === "BUILDING" ? all : [], ground: all, whole: all };
    grounds.set(definition.name, covers);
    if (child && definition.socketType === "BUILDING") {
      const door = frontDoor(child, offset, covers.ground, definition.entrance);
      if (door?.foot) doorFeet.set(definition.name, door.foot);
      if (door) entrance = { side: door.side, point: door.point, door: true };
      if (door?.terrace !== undefined) doorTerraces.set(definition.name, door.terrace);
      if (door?.garage) garages.add(definition.name);
    }
    if (!entrance) {
      const line = sideLine(socketBounds, written);
      const along = definition.entranceOffset ? Math.min(line.length, length(definition.entranceOffset, `${definition.socketType} ENTRANCE_OFFSET`, diagnostics, true)) : line.length / 2;
      entrance = { side: written, point: { x: line.start.x + line.along.x * along, y: line.start.y + line.along.y * along }, door: false };
    }
    if (definition.entranceOffset && childBounds === undefined) {
      const line = sideLine(socketBounds, written);
      if (mm(definition.entranceOffset) > line.length + EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `${what} ENTRANCE_OFFSET=${metres(mm(definition.entranceOffset))} is past the end of its ${written} side, which is ${metres(line.length)} long. Make it at most ${metres(line.length)}.`, definition.location);
      }
    }

    const surroundWidth = definition.surround ? length(definition.surround, `${definition.socketType} SURROUND`, diagnostics) : 0;
    const resolved: ResolvedSocket = {
      name: definition.name,
      ...(definition.label !== undefined ? { label: definition.label } : {}),
      type: definition.socketType,
      size,
      bounds: socketBounds,
      ...(covers.ground.reduce((sum, piece) => sum + area(piece), 0) < area(all[0]!) - 1 ? { ground: covers.ground } : {}),
      anchor: definition.anchor,
      entrance,
      ...(surroundWidth > 0 ? { surround: { width: surroundWidth, polygons: surroundOf(socketBounds, surroundWidth) } } : {}),
      ...(child?.ramps ? { ramps: child.ramps.map((ramp) => {
        const ground = boxOf(rampGround(ramp));
        return {
          ground: { minX: ground.minX + offset.x, maxX: ground.maxX + offset.x, minY: ground.minY + offset.y, maxY: ground.maxY + offset.y },
          top: { x: ramp.top.x + offset.x, y: ramp.top.y + offset.y },
          side: sideOf(ramp.out),
          length: ramp.length,
          rise: ramp.rise
        };
      }) } : {}),
      ...(child?.steps ? { steps: child.steps.map((steps) => {
        const ground = boxOf(steps.outline);
        return { ground: { minX: ground.minX + offset.x, maxX: ground.maxX + offset.x, minY: ground.minY + offset.y, maxY: ground.maxY + offset.y } };
      }) } : {}),
      filled: child !== undefined,
      location: definition.location
    };
    if (child && childBounds) {
      placements.push({
        name: definition.name,
        ...(definition.label !== undefined ? { label: definition.label } : {}),
        hash,
        source,
        rotate: definition.rotate,
        mirror: definition.mirror === true,
        offset,
        bounds: socketBounds,
        outerDimensions: [width, depth],
        area: child.totalArea ?? netArea(child),
        plan: child,
        location: definition.location
      });
    }
    return resolved;
  }

  /** A car drives into a carport at its way in, so it lies along that depth, whichever side of the carport is the longer. */
  function checkCarportSize(definition: SocketDefinition, size: [number, number]): void {
    const upright = definition.entrance === undefined || definition.entrance === "TOP" || definition.entrance === "BOTTOM";
    const [across, deep] = upright ? size : [size[1], size[0]];
    const { narrow, long } = CARPORT_MIN_SIZE;
    if (across + EPSILON >= narrow && deep + EPSILON >= long) return;
    const entrance = definition.entrance ?? "BOTTOM";
    const [w, d] = upright ? [Math.max(across, narrow), Math.max(deep, long)] : [Math.max(deep, long), Math.max(across, narrow)];
    const turned = deep + EPSILON >= narrow && across + EPSILON >= long ? ` Or let the car in at another side, with ENTRANCE=${upright ? "LEFT or ENTRANCE=RIGHT" : "BOTTOM or ENTRANCE=TOP"}.` : "";
    warn(diagnostics, "CARPORT_TOO_SMALL", `CARPORT ${definition.name} is too small for a car: from its ${entrance.toLowerCase()} side, where the car drives in, it is ${metres(across)} wide and ${metres(deep)} deep, and one car needs at least ${metres(narrow)} x ${metres(long)}: a 1.8m car with room to open its doors, and 4.7m long with room to walk round it. Make it WIDTH=${metres(w)} DEPTH=${metres(d)}.${turned}`, definition.location);
  }

  /** The paving round a socket, a band `width` wide on every side, on the plot's land. */
  function surroundOf(box: Bounds, width: number): Point[][] {
    const ring = [
      { minX: box.minX - width, maxX: box.maxX + width, minY: box.minY - width, maxY: box.minY },
      { minX: box.minX - width, maxX: box.maxX + width, minY: box.maxY, maxY: box.maxY + width },
      { minX: box.minX - width, maxX: box.minX, minY: box.minY, maxY: box.maxY },
      { minX: box.maxX, maxX: box.maxX + width, minY: box.minY, maxY: box.maxY }
    ];
    return clipToPlot(ring.map(boxPoints));
  }

  const plotPieces = convexPieces(points);
  function clipToPlot(polygons: Point[][]): Point[][] {
    return polygons.flatMap((polygon) => convexInside(polygon, points) ? [polygon] : plotPieces.map((piece) => clipConvex(polygon, piece)).filter((part) => part.length >= 3 && area(part) > 1));
  }

  for (const definition of socketDefinitions) placeSocket(definition);
  // A building of any option is built to its plan: one the selection leaves out too.
  const placesPlan = new Set([...socketDefinitions, ...(document.unpicked ?? [])].flatMap((definition) => (definition.kind === "socket" ? [definition.plan] : [])));
  for (const [name, entry] of embedded) {
    if (!placesPlan.has(name)) warn(diagnostics, "UNUSED_PLAN", `"plan:${name}" is the plan of no building of the plot. Build it with a building in the plot, "building:${name}":{"plan":"${name}","at":["x","y"]}, or remove it.`, entry.location);
  }
  const placed = socketDefinitions.map((definition) => sockets.get(definition.name)).filter((socket): socket is ResolvedSocket => socket !== undefined);
  if (placed.length > 0) plan.sockets = placed;
  if (placements.length > 0) plan.plans = placements;

  diagnostics.push(...fitCarportRoofs(plan, carportRoofs));

  const groundOf = (socket: ResolvedSocket): Point[][] => grounds.get(socket.name)!.ground;
  const wholeOf = (socket: ResolvedSocket): Point[][] => grounds.get(socket.name)!.whole;

  // Each socket on the plot, clear of the others and of the trees' trunks.
  for (const socket of placed) {
    const what = `${socket.type} ${socket.name}${socket.filled && socket.type === "BUILDING" ? ` (${sizeText(socket.bounds)} with its plan)` : ` (${sizeText(socket.bounds)})`}`;
    if (!wholeOf(socket).every((piece) => convexInside(piece, points))) {
      const corners = wholeOf(socket).length === 1 ? wholeOf(socket)[0]! : wholeOf(socket).flat();
      const outside = corners.filter((corner, index) => !insidePolygon(corner, points) && corners.findIndex((other) => Math.hypot(other.x - corner.x, other.y - corner.y) < 1) === index);
      report(
        diagnostics,
        "BUILDING_OUTSIDE_PLOT",
        `${what}, from ${pointText({ x: socket.bounds.minX, y: socket.bounds.minY })} to ${pointText({ x: socket.bounds.maxX, y: socket.bounds.maxY })}, reaches outside ${where}${outside.length > 0 ? `: its corner${outside.length === 1 ? "" : "s"} at ${outside.map(pointText).join(", ")} ${outside.length === 1 ? "is" : "are"} past the fence` : ", across its fence"}. Move it with AT${socket.filled ? ", or give it a smaller plan" : ", or make its WIDTH or DEPTH smaller"}.`,
        socket.location
      );
    }
  }
  // The ramp down to a building's basement garage: on the plot, clear of the other buildings and their ramps. A drive to
  // one that is not has no way there either, which its own error already says.
  const badRamps = new Set<string>();
  for (const socket of placed) {
    for (const ramp of socket.ramps ?? []) {
      const what = `The ramp down to ${socket.name}'s basement garage, ${metres(ramp.length)} long from its ${ramp.side} side, from ${pointText({ x: ramp.ground.minX, y: ramp.ground.minY })} to ${pointText({ x: ramp.ground.maxX, y: ramp.ground.maxY })}`;
      if (!convexInside(boxPoints(ramp.ground), points)) {
        badRamps.add(socket.name);
        const past = Math.max(bounds.minX - ramp.ground.minX, ramp.ground.maxX - bounds.maxX, bounds.minY - ramp.ground.minY, ramp.ground.maxY - bounds.maxY);
        const lower = ramp.rise > RAMP_MIN_HEIGHT + 1 ? `, make the basement lower (each 100mm of its HEIGHT takes 0.5m off the ramp; ${metres(RAMP_MIN_HEIGHT)} is the least)` : "";
        report(diagnostics, "BUILDING_OUTSIDE_PLOT", `${what}, reaches ${past > 1 ? `${metres(Math.ceil(past / 10) * 10)} past the edge of` : "outside"} ${where}. Move ${socket.name} away from that edge with AT${lower}, or turn the garage door to a longer side of the plot, with its SIDE or the building's ROTATE.`, socket.location);
      }
      for (const other of placed) {
        const beside = other === socket ? [] : [...wholeOf(other).filter((piece) => overlapping([piece], [boxPoints(ramp.ground)])).map((piece) => ({ box: boxed(piece), name: `${other.type} ${other.name}` })).slice(0, 1), ...(other.ramps ?? []).filter(() => placed.indexOf(other) < placed.indexOf(socket)).map((near) => ({ box: near.ground, name: `the ramp of ${other.type} ${other.name}` }))];
        for (const { box, name } of beside) {
          if (boxOverlap(box, ramp.ground) <= 1) continue;
          badRamps.add(socket.name);
          const dx = Math.min(box.maxX, ramp.ground.maxX) - Math.max(box.minX, ramp.ground.minX);
          const dy = Math.min(box.maxY, ramp.ground.maxY) - Math.max(box.minY, ramp.ground.minY);
          report(diagnostics, "BUILDING_OVERLAP", `${what}, runs into ${name} by ${metres(dx)} × ${metres(dy)}. Move one of them ${metres(dx)} apart on X or ${metres(dy)} on Y.`, other.location.line > socket.location.line ? other.location : socket.location);
        }
      }
    }
  }
  // The outside steps of a building: on the plot, clear of the other buildings. A path to steps that are not has no way
  // there either, which their own error already says.
  const badSteps = new Set<string>();
  for (const socket of placed) {
    for (const { ground } of socket.steps ?? []) {
      const what = `The outside steps of ${socket.name}, from ${pointText({ x: ground.minX, y: ground.minY })} to ${pointText({ x: ground.maxX, y: ground.maxY })}`;
      if (!convexInside(boxPoints(ground), points)) {
        badSteps.add(socket.name);
        report(diagnostics, "BUILDING_OUTSIDE_PLOT", `${what}, reach outside ${where}. Move ${socket.name} away from that edge with AT, or write fewer treads.`, socket.location);
      }
      for (const other of placed) {
        if (other === socket) continue;
        const blocked = overlapping(wholeOf(other), [boxPoints(ground)]) ? `${other.type} ${other.name}` : other.ramps?.some((ramp) => boxOverlap(ramp.ground, ground) > 1) ? `the ramp of ${other.type} ${other.name}` : undefined;
        if (!blocked) continue;
        badSteps.add(socket.name);
        report(diagnostics, "BUILDING_OVERLAP", `${what}, run into ${blocked}. Move one of them with AT.`, other.location.line > socket.location.line ? other.location : socket.location);
      }
    }
  }
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i]!;
      const b = placed[j]!;
      if (!overlapping(wholeOf(a), wholeOf(b))) continue;
      const clear = movesClear(wholeOf(b), wholeOf(a));
      const dx = Math.min(clear.right, clear.left);
      const dy = Math.min(clear.up, clear.down);
      report(
        diagnostics,
        "BUILDING_OVERLAP",
        `${b.type} ${b.name} (${sizeText(b.bounds)}, from ${pointText({ x: b.bounds.minX, y: b.bounds.minY })}) overlaps ${a.type} ${a.name} (${sizeText(a.bounds)}, from ${pointText({ x: a.bounds.minX, y: a.bounds.minY })}) by ${metres(dx)} × ${metres(dy)}. Move one of them ${metres(dx)} apart on X or ${metres(dy)} on Y${b.location.line > 0 ? `, or place ${b.name} FROM a corner of ${a.name} so it moves with it` : ""}.`,
        b.location
      );
    }
  }
  for (const definition of lands) {
    if (definition.furnitureType !== "TREE" || !definition.at) continue;
    const center = { x: mm(definition.at.x), y: mm(definition.at.y) };
    const trunk = trunkOf(center);
    for (const socket of placed) {
      if (socket.ramps?.some((ramp) => boxOverlap(trunk, ramp.ground) > 1)) {
        report(diagnostics, "BUILDING_ON_TREE", `The ramp down to ${socket.name}'s basement garage is dug where the tree at ${pointText(center)} grows, line ${definition.location.line}. Move ${socket.name} with AT, or remove the tree.`, socket.location);
      }
      if (socket.steps?.some(({ ground }) => boxOverlap(trunk, ground) > 1)) {
        report(diagnostics, "BUILDING_ON_TREE", `The outside steps of ${socket.name} are where the tree at ${pointText(center)} grows, line ${definition.location.line}. Move ${socket.name} with AT, or remove the tree.`, socket.location);
      }
      if (!overlapping(wholeOf(socket), [boxPoints(trunk)])) continue;
      const [way, by] = Object.entries(movesClear(wholeOf(socket), [boxPoints(trunk)])).sort((p, q) => p[1] - q[1])[0]!;
      report(
        diagnostics,
        "BUILDING_ON_TREE",
        `${socket.type} ${socket.name} (${sizeText(socket.bounds)}, from ${pointText({ x: socket.bounds.minX, y: socket.bounds.minY })}) covers the trunk of the tree at ${pointText(center)}, line ${definition.location.line}. A tree stands where it grows: move ${socket.name} ${metres(by)} ${way} with AT${socket.filled ? ", give it a smaller plan" : ""}, or remove the tree.`,
        socket.location
      );
    }
  }

  // Plants and furniture placed AT a point, from the fence or from a socket; then the paths round them; then what is
  // placed along the paths.
  const furniture: Array<{ item: ResolvedFurniture; ground: Bounds; definition: LandDefinition }> = [];
  // The walls that stand on the land: those of each building's ground storey, and all of one without a plan.
  const walls: Point[][] = placed.filter((socket) => socket.type === "BUILDING").flatMap((socket) => {
    const placement = placements.find((candidate) => candidate.name === socket.name);
    if (!placement) return [boxPoints(socket.bounds)];
    const storey = groundStorey(placement.plan)?.name;
    return placement.plan.walls.filter((wall) => wall.thickness > 0 && wall.storey === storey)
      .map((wall) => wallPoints(wall).map((point) => ({ x: point.x + placement.offset.x, y: point.y + placement.offset.y })));
  });
  const sideNames = new Map<string, { kind: "socket"; socket: ResolvedSocket } | { kind: "path"; path: ResolvedPath }>();
  for (const socket of placed) sideNames.set(socket.name, { kind: "socket", socket });
  const pathFirst = (definition: LandDefinition): boolean => {
    const name = /^(.*)_(LEFT|RIGHT)$/.exec(definition.wall ?? "")?.[1];
    return name !== undefined && pathNames.has(name);
  };
  const pathDefinitions = definitions.filter((definition): definition is PathDefinition => definition.kind === "path");
  const pathNames = new Set(pathDefinitions.flatMap((definition) => definition.name ? [definition.name] : []));
  for (const definition of lands) if (!pathFirst(definition)) placeLand(definition);

  // Paths: routed from end to end round the sockets, the trunks and what stands on the land.
  const ends = new Map<string, () => PathEnd | undefined>();
  const gateEnd = (gate: ResolvedGate): RouteEnd => ({ point: { x: (gate.start.x + gate.end.x) / 2, y: (gate.start.y + gate.end.y) / 2 }, out: gate.inward });
  for (const gate of plot.gates) if (gate.name) ends.set(gate.name, () => gateEnd(gate));
  for (const socket of placed) {
    const foot = doorFeet.get(socket.name);
    ends.set(socket.name, () => ({ point: socket.entrance.point, out: SIDE_OUT[socket.entrance.side], building: socket.name, ...(foot ? { foot } : {}) }));
  }
  // The ways onto a building's terrace, for a path this wide: the middle of each flight of steps' foot, or of each free
  // stretch of its edge that nothing on the plot stands before. The lowest and leftmost first, whatever order they are
  // written in.
  const terraceEnds = (ref: TerraceRef, width: number): PathEnd[] => {
    const placement = placements.find((candidate) => candidate.name === ref.building);
    if (!placement || !groundTerrace(placement.plan, ref.terrace)) return [];
    const { offset } = placement;
    return (terraceWays(placement.plan, ref.terrace, ref.side).ways ?? []).flatMap((way) => {
      const flat = way.side === "BOTTOM" || way.side === "TOP";
      const out = SIDE_OUT[way.side];
      const [along, across] = flat ? [offset.x, offset.y] : [offset.y, offset.x];
      const edge = way.fixed + across;
      const before = [edge, edge + (out.x + out.y) * width].sort((p, q) => p - q) as [number, number];
      const taken = way.steps ? [] : obstacles().flatMap((box): Array<[number, number]> => {
        const [low, high, near, far] = flat ? [box.minX, box.maxX, box.minY, box.maxY] : [box.minY, box.maxY, box.minX, box.maxX];
        return near < before[1] - 1 && far > before[0] + 1 ? [[low, high]] : [];
      });
      const stretch = { side: way.side, fixed: edge, from: way.from + along, to: way.to + along, offset: 0, beyond: "OUTSIDE" as const };
      return without(stretch, taken).filter(({ from, to }) => way.steps || to - from >= WALKWAY_MIN_WIDTH - EPSILON).map(({ from, to }): PathEnd => {
        const at = (from + to) / 2;
        return { point: flat ? { x: at, y: edge } : { x: edge, y: at }, out, building: ref.building };
      });
    }).sort((p, q) => p.point.y - q.point.y || p.point.x - q.point.x);
  };
  // Where a path may end at a name: a gate, a way in, or any of a terrace's ways. A path as wide as a car's drive to a
  // building with a garage in its basement is that garage's drive: it ends at the top of the ramp, the nearest to where
  // it comes from when there are more. A narrower one leads to the front door. At a carport, open on every side, a path
  // too narrow for a car is a walk: it leaves by any side with room between the posts, not only where the car drives in.
  const pathEnds = (name: string, width: number, other: string): PathEnd[] => {
    const ref = terraceRef(name);
    if (ref) return terraceEnds(ref, width);
    const socket = sockets.get(name);
    if (socket?.type === "CARPORT" && width + EPSILON < DRIVEWAY_GATE_MIN_WIDTH) {
      const sides = terraceEnds({ building: name, terrace: name }, width);
      if (sides.length > 0) return sides;
    }
    if (!socket?.ramps || width + EPSILON < DRIVEWAY_GATE_MIN_WIDTH) return [ends.get(name)?.()].filter((end) => end !== undefined);
    const otherRef = terraceRef(other);
    const start = (otherRef ? terraceEnds(otherRef, width)[0] : ends.get(other)?.())?.point ?? socket.entrance.point;
    const near = (point: Point): number => Math.abs(point.x - start.x) + Math.abs(point.y - start.y);
    const ramp = [...socket.ramps].sort((a, b) => near(a.top) - near(b.top))[0]!;
    return [{ point: ramp.top, out: SIDE_OUT[ramp.side] }];
  };
  /** An end at the edge of the rectangle round its building, straight out from where it is, paved on to it; the end itself where there is no way straight on. */
  const atEdge = (end: PathEnd): PathEnd => {
    const socket = end.building === undefined ? undefined : sockets.get(end.building);
    if (!socket) return end;
    const side = sideOf(end.out);
    const point = {
      x: side === "LEFT" ? Math.min(end.point.x, socket.bounds.minX) : side === "RIGHT" ? Math.max(end.point.x, socket.bounds.maxX) : end.point.x,
      y: side === "BOTTOM" ? Math.min(end.point.y, socket.bounds.minY) : side === "TOP" ? Math.max(end.point.y, socket.bounds.maxY) : end.point.y
    };
    if (Math.hypot(point.x - end.point.x, point.y - end.point.y) < 1) return end;
    const strip = boxed(band(end.point, point, 50));
    if (obstacles().some((box) => boxOverlap(box, strip) > 1)) return end;
    return { ...end, point, foot: end.foot ?? end.point };
  };
  /** The cheapest route between any of the ends at one place and any at another; the first of those that cost the same. */
  const routeBetween = (froms: readonly PathEnd[], tos: readonly PathEnd[], width: number): { from: PathEnd; to: PathEnd; route: Point[]; cost: number } | undefined => {
    const extra = ({ point, foot }: PathEnd): number => (foot ? Math.hypot(foot.x - point.x, foot.y - point.y) : 0);
    const among = (starts: readonly PathEnd[], goals: readonly PathEnd[]): ReturnType<typeof routeBetween> => {
      let best: ReturnType<typeof routeBetween>;
      for (const from of starts) {
        for (const to of goals) {
          const route = routePath({ from, to, width, obstacles: obstacles(), polygon: points });
          if (!route) continue;
          const cost = routeCost(route) + extra(from) + extra(to);
          if (!best || cost < best.cost - EPSILON) best = { from, to, route, cost };
        }
      }
      return best;
    };
    return among(froms, tos) ?? among(froms.map(atEdge), tos.map(atEdge));
  };
  // A drive starts at a gate: a path from a carport or a garage to the house or the garden is a walk.
  const gateNames = new Set(definitions.flatMap((definition) => (definition.kind === "gate" && definition.name ? [definition.name] : [])));
  const pathWidth = (definition: PathDefinition): number => {
    const target = sockets.get(definition.to) ?? sockets.get(definition.from);
    return definition.width ? length(definition.width, "PATH WIDTH", []) : target && (gateNames.has(definition.from) || gateNames.has(definition.to)) && (target.type === "CARPORT" || garages.has(target.name)) ? DRIVEWAY_GATE_MIN_WIDTH : PATH_WIDTH;
  };
  const obstacles = (): Bounds[] => [...placed.flatMap((socket) => groundOf(socket).map(boxed)), ...placed.flatMap((socket) => (socket.ramps ?? []).map((ramp) => ramp.ground)), ...placed.flatMap((socket) => (socket.steps ?? []).map((steps) => steps.ground)), ...furniture.map((entry) => entry.ground)];

  // A gate without OFFSET stands where its paths come out of the fence: of the places along its edge, the one whose
  // paths are shortest, with fewest turns; the nearest its edge's first corner of those that cost the same.
  for (const { definition, edge } of routedGates) {
    const name = definition.name!;
    const own = pathDefinitions.filter((path) => (path.from === name) !== (path.to === name));
    const others = own.flatMap((path) => {
      const other = path.from === name ? path.to : path.from;
      const ends = pathEnds(other, pathWidth(path), name);
      return ends.length > 0 ? [{ ends, width: pathWidth(path) }] : [];
    });
    if (own.length === 0) {
      report(diagnostics, "GATE_NO_PATH", `${gateLabel(definition)} has no OFFSET, so it stands where its path meets the fence, but no PATH starts or ends at it. Lead one from it, PATH FROM=${name} TO=... to a building, or fix the gate along edge ${edge.index} with OFFSET.`, definition.location);
      continue;
    }
    const width = definition.width ? length(definition.width, "GATE WIDTH", diagnostics) : Math.max(PATH_WIDTH, ...own.map(pathWidth));
    if (width > edge.length + EPSILON) {
      report(diagnostics, "GATE_OUTSIDE_FENCE", `${gateLabel(definition)} is ${metres(width)} wide, wider than edge ${edge.index}, which is ${metres(edge.length)} long. Make it narrower, or put it on a longer edge.`, definition.location);
      continue;
    }
    const along = { x: (edge.end.x - edge.start.x) / edge.length, y: (edge.end.y - edge.start.y) / edge.length };
    const project = (point: Point): number => (point.x - edge.start.x) * along.x + (point.y - edge.start.y) * along.y;
    // The gate's middle may stand straight across from the far ends, just clear of each obstacle, or every metre.
    const middles = new Set<number>();
    const add = (value: number): void => {
      const clamped = Math.min(edge.length - width / 2, Math.max(width / 2, value));
      middles.add(Math.round(clamped / 10) * 10);
    };
    for (const { ends } of others) for (const end of ends) add(project(end.point));
    for (const box of obstacles()) {
      for (const corner of boxPoints(box)) {
        for (const { width: pathWide } of others) {
          add(project(corner) - pathWide / 2);
          add(project(corner) + pathWide / 2);
        }
      }
    }
    for (let at = 0; at <= edge.length; at += 1000) add(at);
    let best: { middle: number; cost: number } | undefined;
    for (const middle of [...middles].sort((a, b) => a - b)) {
      const offset = middle - width / 2;
      if (plot.gates.some((gate) => gate.edge === edge.index && Math.min(gate.offset + gate.width, offset + width) - Math.max(gate.offset, offset) > EPSILON)) continue;
      const point = { x: edge.start.x + along.x * middle, y: edge.start.y + along.y * middle };
      let cost = 0;
      for (const { ends, width: pathWide } of others) {
        cost += routeBetween([{ point, out: edge.inward }], ends, pathWide)?.cost ?? Infinity;
        if (cost === Infinity) break;
      }
      if (!best || cost < best.cost - EPSILON) best = { middle, cost };
    }
    if (!best) {
      report(diagnostics, "GATE_OVERLAP", `${gateLabel(definition)} finds no room on edge ${edge.index} between the gates there. Move one of them, or put this gate on another edge.`, definition.location);
      continue;
    }
    const gate = (placeGate(definition, edge, best.middle - width / 2, width, true), plot.gates[plot.gates.length - 1]!);
    ends.set(name, () => gateEnd(gate));
  }
  buildFence();
  const paths: ResolvedPath[] = [];
  /** The paths' paving, which the garden loses. */
  const paving: Point[][] = [];
  for (const definition of pathDefinitions) {
    if (!claim(definition.name, "PATH", definition.location)) continue;
    const label = `PATH${definition.name ? ` ${definition.name}` : ""} FROM=${endText(definition.from)} TO=${endText(definition.to)}`;
    // A name that is no end, or a terrace no path reaches; a building that failed has its own error.
    const missing = [definition.from, definition.to].filter((name) => !ends.has(endBase(name)));
    if (missing.length > 0) {
      const known = [...ends.keys()];
      const unknownName = missing[0]!;
      const base = endBase(unknownName);
      const side = /^(.+)_(TOP|BOTTOM|LEFT|RIGHT|TOP_LEFT|TOP_RIGHT|BOTTOM_LEFT|BOTTOM_RIGHT)$/.exec(unknownName)?.[1];
      const knownElsewhere = byName.has(base) || plot.gates.some((gate) => gate.name === base);
      if (!knownElsewhere || !failed.has(base)) {
        const hint = side !== undefined && ends.has(side) ? ` A path ends at the way in, not at a side: write ${side}${sockets.get(side)?.type === "BUILDING" && placements.some(({ name, plan: child }) => name === side && child.terraces.length > 0) ? `, or one of its terraces, ${side}.${placements.find(({ name }) => name === side)!.plan.terraces[0]!.name}` : ""}.${sockets.get(side)?.type === "CARPORT" ? " A walk leaves a carport by whichever open side is nearest." : ""}` : didYouMean(base, known);
        report(diagnostics, "UNKNOWN_PATH_END", `${label}: ${base} is no named gate, building, carport or pool. A path runs from a gate (GATE NAME=...), a building's entrance or its terrace to another.${hint}`, definition.location);
      }
      continue;
    }
    if (definition.from === definition.to) {
      report(diagnostics, "UNKNOWN_PATH_END", `${label} starts and ends at ${definition.from}. Lead it from a gate to a building, or from one building to another.`, definition.location);
      continue;
    }
    if ([definition.from, definition.to].some((name) => terraceRef(name) && unfound.has(endBase(name)))) continue;
    const refused = [definition.from, definition.to].map((name) => terraceProblem(name)).find((problem) => problem !== undefined);
    if (refused) {
      report(diagnostics, refused.code, `${label}: ${refused.message}`, definition.location);
      continue;
    }
    const width = definition.width ? length(definition.width, "PATH WIDTH", diagnostics) : pathWidth(definition);
    if (width <= 0) continue;
    const froms = pathEnds(definition.from, width, definition.to);
    const tos = pathEnds(definition.to, width, definition.from);
    const foot = (end: PathEnd): Point => end.foot ?? end.point;
    // Round one building, from its front door to a terrace: the two may be the same steps.
    if (endBase(definition.from) === endBase(definition.to) && froms.length > 0 && tos.every((to) => froms.every((from) => Math.hypot(foot(from).x - foot(to).x, foot(from).y - foot(to).y) < width))) {
      report(diagnostics, "UNKNOWN_PATH_END", `${label} starts and ends at the same place, ${pointText(foot(froms[0]!))}. Lead it to another terrace or building, or remove it.`, definition.location);
      continue;
    }
    const found = routeBetween(froms, tos, width);
    if (!found) {
      if (width + EPSILON >= DRIVEWAY_GATE_MIN_WIDTH && (badRamps.has(definition.from) || badRamps.has(definition.to))) continue;
      if (badSteps.has(endBase(definition.from)) || badSteps.has(endBase(definition.to))) continue;
      const covered = [{ name: definition.from, at: froms }, { name: definition.to, at: tos }].find(({ at }) => at.length === 0);
      if (covered) report(diagnostics, "PATH_NO_ROUTE", `${label}: what stands on the plot leaves no ${metres(WALKWAY_MIN_WIDTH)} of the free edge of ${covered.name} open. Move the pool, building or plants before it, or give the terrace steps on another side.`, definition.location);
      else report(diagnostics, "PATH_NO_ROUTE", `${label} finds no way ${metres(width)} wide from ${pointText(froms[0]!.point)} to ${pointText(tos[0]!.point)}: buildings, trees or the fence close it off. Move what stands in the way, or make the path narrower.`, definition.location);
      continue;
    }
    // Paved on to the door or the steps where they lie further in, straight on.
    const { route } = found;
    const line = [...route];
    if (found.from.foot) line[0] = found.from.foot;
    if (found.to.foot) line[line.length - 1] = found.to.foot;
    paving.push(...pathPolygons(line, width));
    const path: ResolvedPath = {
      ...(definition.name ? { name: definition.name } : {}),
      from: definition.from,
      to: definition.to,
      width,
      points: line,
      polygons: pathPolygons(line, width),
      length: lineLength(line),
      location: definition.location
    };
    paths.push(path);
    if (definition.name) sideNames.set(definition.name, { kind: "path", path });
  }
  if (paths.length > 0) plan.paths = paths;
  for (const definition of lands) if (pathFirst(definition)) placeLand(definition);
  plan.furniture = furniture.map((entry) => entry.item);

  /** Why no path ends at a name that is a terrace of a building; undefined where one does, or the name is no terrace. */
  function terraceProblem(name: string): { code: string; message: string } | undefined {
    const ref = terraceRef(name);
    if (!ref) return undefined;
    const { building, terrace, side } = ref;
    const unknown = (message: string): { code: string; message: string } => ({ code: "UNKNOWN_PATH_END", message });
    const socket = sockets.get(building);
    if (socket?.type !== "BUILDING") return unknown(`${building} is a ${socket ? socket.type.toLowerCase() : "gate"} and has no terraces to name. Write ${building} alone.`);
    const placement = placements.find((candidate) => candidate.name === building);
    if (!placement) return unknown(`${building} has no plan yet, so it has no terrace ${terrace}. Give it a PLAN, or lead the path to ${building}, its entrance.`);
    const child = placement.plan;
    const written = (placed: WallSide): WallSide => writtenSide(placed, placement);
    const reached = groundTerraces(child).filter((candidate) => terraceWays(child, candidate.name).ways).map((candidate) => `${building}.${candidate.name}`).filter((candidate) => candidate !== `${building}.${terrace}`);
    const others = reached.length > 0 ? `A path reaches ${reached.join(", ")} and ${building}, its front door.` : `Or lead the path to ${building}, its front door.`;
    if (!groundTerrace(child, terrace)) {
      const above = child.terraces.find((candidate) => candidate.name === terrace);
      const storey = child.storeys?.find((candidate) => candidate.name === above?.storey);
      if (storey) return { code: "PATH_NO_ROUTE", message: `${terrace} is on the storey ${storey.name} of ${building}, ${metres(Math.abs(storey.elevation))} ${storey.elevation > 0 ? "above" : "below"} the ground, and a path stays on the ground. ${others}` };
      const space = [...child.rooms, ...child.stairs, ...child.voids].find((candidate) => candidate.name === terrace);
      const option = selectionsFor(child, document).find(({ plan: picked }) => picked.terraces.some((candidate) => candidate.name === terrace))?.picked;
      const why = space ? `${terrace} is a ${space.type.toLowerCase()} of ${building}, not a terrace`
        : option ? `${building} has the terrace ${terrace} only with ${option.length > 1 ? "options" : "option"} ${option.join(", ")} picked, and a building takes its plan with the plan's own defaults`
          : `${building} has no terrace ${terrace}`;
      return unknown(`${why}.${space || option ? "" : didYouMean(terrace, groundTerraces(child).map((candidate) => candidate.name))} ${reached.length > 0 ? others : `It has no terrace a path reaches: lead the path to ${building}, its front door.`}`);
    }
    const access = terraceWays(child, terrace, side, written);
    if (access.ways) return undefined;
    return { code: "PATH_NO_ROUTE", message: `no path reaches ${building}.${terrace}: ${access.why}.${access.fix ? ` ${access.fix}.` : ""} ${others}` };
  }

  function placeLand(definition: LandDefinition): void {
    const type = definition.furnitureType;
    const width = length(definition.width, `${type} WIDTH`, diagnostics);
    const depth = definition.depth ? length(definition.depth, `${type} DEPTH`, diagnostics) : ROUND_PLANTS.includes(type) ? width : FURNITURE_DEPTHS[type];
    if (width <= 0 || depth <= 0) return;
    const label = definition.at ? `${type} AT=${pointText({ x: mm(definition.at.x), y: mm(definition.at.y) })}` : `${type} on ${definition.wall} (OFFSET ${definition.offset?.raw ?? "0"}, WIDTH ${definition.width.raw})`;
    let origin: Point;
    let along: Point;
    let inward: Point;
    let wall = definition.wall ?? "";
    let room = plot.name;
    let span: number | undefined;
    const offset = definition.offset ? length(definition.offset, `${type} OFFSET`, diagnostics, true) : 0;
    const padding = definition.padding ? length(definition.padding, `${type} PADDING`, diagnostics, true) : 0;
    if (definition.at) {
      const center = { x: mm(definition.at.x), y: mm(definition.at.y) };
      origin = { x: center.x - width / 2, y: center.y - depth / 2 };
      along = { x: 1, y: 0 };
      inward = { x: 0, y: 1 };
    } else {
      const edgeMatch = /^EDGE(\d+)$/.exec(wall);
      const sideMatch = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/.exec(wall);
      if (edgeMatch) {
        const edge = edges[Number(edgeMatch[1]) - 1];
        if (!edge) {
          report(diagnostics, "UNKNOWN_FURNITURE_WALL", `${label}: ${where} has ${edges.length} edges, EDGE1 to EDGE${edges.length}, counted from its first corner.`, definition.location);
          return;
        }
        along = { x: (edge.end.x - edge.start.x) / edge.length, y: (edge.end.y - edge.start.y) / edge.length };
        inward = edge.inward;
        origin = { x: edge.start.x + along.x * offset + inward.x * padding, y: edge.start.y + along.y * offset + inward.y * padding };
        span = edge.length;
      } else if (sideMatch && sideNames.get(sideMatch[1]!)?.kind === "socket") {
        const socket = (sideNames.get(sideMatch[1]!) as { socket: ResolvedSocket }).socket;
        const line = sideLine(socket.bounds, sideMatch[2] as WallSide);
        along = line.along;
        inward = line.out;
        origin = { x: line.start.x + along.x * offset + inward.x * padding, y: line.start.y + along.y * offset + inward.y * padding };
        span = line.length;
        room = socket.name;
      } else if (sideMatch && (sideMatch[2] === "LEFT" || sideMatch[2] === "RIGHT") && sideNames.get(sideMatch[1]!)?.kind === "path") {
        const path = (sideNames.get(sideMatch[1]!) as { path: ResolvedPath }).path;
        const at = alongLine(path.points, offset);
        if (!at) {
          report(diagnostics, "FURNITURE_OUTSIDE_WALL", `${label}: PATH ${sideMatch[1]} is only ${metres(path.length)} long as routed, from ${path.from} to ${path.to}. Make OFFSET at most ${metres(Math.max(0, path.length - width))}.`, definition.location);
          return;
        }
        along = at.direction;
        // LEFT and RIGHT as one walks the path from FROM to TO.
        inward = sideMatch[2] === "LEFT" ? { x: -at.direction.y, y: at.direction.x } : { x: at.direction.y, y: -at.direction.x };
        const out = path.width / 2 + padding;
        origin = { x: at.point.x + inward.x * out, y: at.point.y + inward.y * out };
        span = path.length;
        room = path.name ?? plot.name;
      } else {
        const names = [...edges.map((edge) => `EDGE${edge.index}`), ...[...sideNames.keys()]];
        report(diagnostics, "UNKNOWN_FURNITURE_WALL", `${label}: WALL is an edge of the plot (EDGE1 to EDGE${edges.length}), a side of a building, carport or pool (House_LEFT) or a side of a named path (Walk_LEFT or Walk_RIGHT).${didYouMean(sideMatch?.[1] ?? wall, names)}`, definition.location);
        return;
      }
      if (span !== undefined && offset + width > span + EPSILON) {
        report(diagnostics, "FURNITURE_OUTSIDE_WALL", `${label} runs past the end of ${wall}: OFFSET + WIDTH is ${metres(offset + width)}, but it is ${metres(span)} long. Make OFFSET at most ${metres(Math.max(0, span - width))}.`, definition.location);
        return;
      }
    }
    // [near start, near end, far end, far start], as furniture against a wall is; ROTATE turns it about its middle.
    const square: Point[] = [
      origin,
      { x: origin.x + along.x * width, y: origin.y + along.y * width },
      { x: origin.x + along.x * width + inward.x * depth, y: origin.y + along.y * width + inward.y * depth },
      { x: origin.x + inward.x * depth, y: origin.y + inward.y * depth }
    ];
    const footprint = definition.rotate ? turnFootprint(square, definition.rotate) : square;
    const middle = { x: (footprint[0]!.x + footprint[2]!.x) / 2, y: (footprint[0]!.y + footprint[2]!.y) / 2 };
    const ground = type === "TREE" ? trunkOf(middle) : boxOf(footprint);
    // It stands on the land: a tree's trunk inside the fence; anything else wholly inside it, off the sockets.
    const standing = type === "TREE" ? boxPoints(ground) : footprint;
    if (!convexInside(standing, points)) {
      report(diagnostics, "OUTSIDE_PLOT", `${label} ${type === "TREE" ? "has its trunk" : "reaches"} outside ${where}, at ${pointText(middle)}. Move it onto the land, inside the fence.`, definition.location);
      return;
    }
    if (type !== "TREE") {
      const on = placed.find((socket) => overlapping(groundOf(socket), [footprint]));
      if (on) {
        report(diagnostics, "ON_BUILDING", `${label} stands on ${on.type} ${on.name} (${sizeText(on.bounds)}, from ${pointText({ x: on.bounds.minX, y: on.bounds.minY })}). Plants and garden furniture stand on the land round the buildings: move it clear${definition.wall && !/^EDGE/.test(definition.wall) ? `, with a larger PADDING` : ""}.`, definition.location);
        return;
      }
    }
    const cut = type === "TREE" ? undefined : placed.find((socket) => socket.ramps?.some((ramp) => boxOverlap(ramp.ground, ground) > 1 && (!definition.rotate || area(clipConvex(footprint, boxPoints(ramp.ground))) > 1)));
    if (cut) {
      report(diagnostics, "ON_BUILDING", `${label} stands on the ramp down to ${cut.name}'s basement garage. Move it clear of the ramp, onto the land beside it.`, definition.location);
      return;
    }
    const stepped = type === "TREE" ? undefined : placed.find((socket) => socket.steps?.some((steps) => boxOverlap(steps.ground, ground) > 1 && (!definition.rotate || area(clipConvex(footprint, boxPoints(steps.ground))) > 1)));
    if (stepped) {
      report(diagnostics, "ON_BUILDING", `${label} stands on the outside steps of ${stepped.name}. Move it clear of them, onto the land beside them.`, definition.location);
      return;
    }
    const item: ResolvedFurniture = {
      type: type as FurnitureType,
      wall,
      room,
      side: standingSide(inward),
      offset,
      padding,
      width,
      depth,
      ...(definition.rotate ? { rotate: definition.rotate } : {}),
      footprint,
      clearance: [],
      ...(type === "TABLE" ? { chairs: tableChairs(width, depth, definition.chairs).sides } : {}),
      ...(definition.flowers ? { flowers: true as const } : {}),
      ...(definition.plantType ? { plantType: definition.plantType } : {}),
      location: definition.location
    };
    item.clearance = landClearance(item, walls);
    furniture.push({ item, ground, definition });
  }

  // The garden: the land the sockets, their surrounds and the paths leave.
  const boxesOn = (pick: (socket: ResolvedSocket) => Array<{ ground: Bounds }> | undefined): Point[][] => placed.flatMap((socket) => (pick(socket) ?? []).map(({ ground }) => boxPoints(ground)));
  const paved = [...placed.flatMap(groundOf), ...boxesOn(({ ramps }) => ramps), ...boxesOn(({ steps }) => steps), ...placed.flatMap((socket) => socket.surround?.polygons ?? []), ...paving];
  plot.gardenArea = Math.max(0, plot.area - coveredArea(clipToPlot(paved)));

  if (!diagnostics.some((diagnostic) => diagnostic.severity === "error")) checkPlot(plan, furniture.map((entry) => ({ item: entry.item, ground: entry.ground })), doorTerraces, grounds, garages);
  if (!diagnostics.some((diagnostic) => diagnostic.severity === "error")) checkLand(plan, furniture.map(({ item }) => item), { walls, at: landAt(), stands });
  return plan;

  function landAt(): Map<ResolvedFurniture, Point> {
    return new Map(furniture.flatMap(({ item, definition }) => (definition.at ? [[item, { x: mm(definition.at.x), y: mm(definition.at.y) }] as const] : [])));
  }

  /** Whether a piece may be moved there: onto the land, off the buildings and the paths, and still along what it stands along. */
  function stands(item: ResolvedFurniture, by: number, _out: number, body: Point[][]): boolean {
    const { definition } = furniture.find((entry) => entry.item === item)!;
    if (!definition.at && by !== 0) {
      const side = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/.exec(item.wall);
      const socket = side ? sockets.get(side[1]!) : undefined;
      const edge = /^EDGE(\d+)$/.exec(item.wall);
      // Along a path a piece turns with it, so no move along one is worked out.
      const run = edge ? edges[Number(edge[1]) - 1]!.length : socket ? sideLine(socket.bounds, side![2] as WallSide).length : 0;
      if (item.offset + by + item.width > run + EPSILON) return false;
    }
    const taken = [...placed.flatMap(groundOf), ...boxesOn(({ ramps }) => ramps), ...boxesOn(({ steps }) => steps), ...paving];
    return body.every((outline) => convexInside(outline, points)) && !overlapping(taken, body);
  }
}

/** The terraces of a building's ground storey. */
function groundTerraces(plan: ResolvedPlan): ResolvedPlan["terraces"] {
  const ground = groundStorey(plan)?.name;
  return plan.terraces.filter((terrace) => terrace.storey === ground);
}

const groundTerrace = (plan: ResolvedPlan, name: string): boolean => groundTerraces(plan).some((terrace) => terrace.name === name);

function firstOf(diagnostics: Diagnostic[]): string {
  const first = [...diagnostics].sort((a, b) => (a.location?.line ?? 0) - (b.location?.line ?? 0))[0]!;
  return `${first.location ? `line ${first.location.line}: ` : ""}${first.code} ${first.message}`;
}

function netArea(plan: ResolvedPlan): number {
  // Of merged rooms the one they are named after has the area of them all.
  return plan.rooms.filter((room) => room.type === "ROOM" && room.compound === room.name).reduce((sum, room) => sum + room.area, 0) + plan.stairs.filter((stair) => stair.stair?.part !== "TOP").reduce((sum, stair) => sum + stair.area, 0);
}

/** The warnings of a plot spec: gates, paths to every building, drives, and what stands on the paths. */
function checkPlot(plan: ResolvedPlan, furniture: Array<{ item: ResolvedFurniture; ground: Bounds }>, doorTerraces: ReadonlyMap<string, string>, grounds: ReadonlyMap<string, BuildingGround>, garages: ReadonlySet<string>): void {
  const plot = plan.plot!;
  const diagnostics = plan.diagnostics;
  const sockets = plan.sockets ?? [];
  const paths = plan.paths ?? [];
  const gates = plot.gates;

  // A fence needs a gate.
  if (gates.length === 0 && plot.fence.length > 0) {
    const street = plot.edges.find((edge) => edge.beyond === "ROAD" || edge.beyond === "FOOTPATH") ?? plot.edges.reduce((a, b) => (b.length > a.length ? b : a));
    warn(diagnostics, "PLOT_NO_GATE", `The fence round ${plot.name} has no gate, so nobody can come in from ${street.beyond === "ROAD" ? "the road" : street.beyond === "FOOTPATH" ? "the footpath" : "the street"}. Add GATE NAME=Front EDGE=${street.index}, and PATH FROM=Front TO=${sockets[0]?.name ?? "House"}: the gate stands where the path meets the fence.`, plot.location);
  }
  // Where the plot meets a road or a footpath, a gate opens onto it.
  const streets = plot.edges.filter((edge) => edge.beyond === "ROAD" || edge.beyond === "FOOTPATH");
  if (gates.length > 0 && streets.length > 0 && !gates.some((gate) => streets.some((edge) => edge.index === gate.edge))) {
    const edge = streets[0]!;
    warn(diagnostics, "PLOT_NO_STREET_GATE", `No gate of ${plot.name} opens onto the ${edge.beyond === "ROAD" ? "road" : "footpath"} past edge ${edge.index}: its gates are on edges ${[...new Set(gates.map((gate) => gate.edge))].join(", ")}, past which ${[...new Set(gates.map((gate) => plot.edges[gate.edge - 1]!.beyond ?? "nothing is written"))].map((beyond) => beyond.toLowerCase().replace("neighbour", "a neighbour's plot")).join(" and ")}. Move a gate to EDGE=${edge.index}.`, plot.location);
  }

  // Every building, carport and pool is reached by a path from a gate, directly or through others.
  const reached = new Set<string>();
  const queue = gates.flatMap((gate) => gate.name ? [gate.name] : []);
  queue.forEach((name) => reached.add(name));
  while (queue.length > 0) {
    const name = queue.shift()!;
    for (const path of paths) {
      // A terrace is its building: one walks in at the front door and out at the back.
      const [from, to] = [endBase(path.from), endBase(path.to)];
      const other = from === name ? to : to === name ? from : undefined;
      if (other && !reached.has(other)) {
        reached.add(other);
        queue.push(other);
      }
    }
  }
  for (const socket of sockets) {
    if (reached.has(socket.name) || gates.length === 0) continue;
    const gate = gates.find((candidate) => candidate.name) ?? gates[0]!;
    const gateName = gate.name ?? "Front";
    const drives = socket.type === "CARPORT" || garages.has(socket.name);
    warn(
      diagnostics,
      "BUILDING_NO_PATH",
      `No path leads from a gate to ${socket.type} ${socket.name}'s ${socket.type === "CARPORT" ? "way in" : garages.has(socket.name) ? "garage door" : "entrance"}, so ${drives ? "no car can drive in" : "people walk over the garden to reach it"}. Add PATH FROM=${gateName} TO=${socket.name}${drives ? ` WIDTH=${metres(DRIVEWAY_GATE_MIN_WIDTH)}` : ""}${gate.name ? "" : ", and give the gate on line " + gate.location.line + " NAME=Front"}.`,
      socket.location
    );
  }

  // Paths that lead to a building's terraces alone leave its front door without one, unless it opens onto one of those.
  for (const socket of sockets) {
    if (!reached.has(socket.name) || !socket.entrance.door) continue;
    const child = plan.plans?.find((placement) => placement.name === socket.name)?.plan;
    const compound = (terrace: string | undefined): string | undefined => child?.terraces.find((candidate) => candidate.name === terrace)?.compound;
    const at = paths.flatMap((path) => [path.from, path.to]).filter((name) => endBase(name) === socket.name);
    if (at.length === 0 || at.some((name) => name === socket.name || (doorTerraces.has(socket.name) && compound(terraceRef(name)!.terrace) === compound(doorTerraces.get(socket.name))))) continue;
    const gate = gates.find((candidate) => candidate.name)?.name ?? "Front";
    warn(diagnostics, "BUILDING_NO_PATH", `The paths to ${socket.type} ${socket.name} lead to its terrace${new Set(at).size > 1 ? "s" : ""} ${[...new Set(at)].join(", ")}, and none to its front door. Add PATH FROM=${gate} TO=${socket.name}.`, socket.location);
  }

  // A garage in a basement needs a drive to its ramp, and the front door still a path of its own.
  for (const socket of sockets.filter((candidate) => candidate.ramps && reached.has(candidate.name))) {
    const own = paths.filter((path) => path.to === socket.name || path.from === socket.name);
    const gate = gates.find((candidate) => candidate.name)?.name ?? "Front";
    const wide = own.filter((path) => path.width + EPSILON >= DRIVEWAY_GATE_MIN_WIDTH);
    if (wide.length === 0) {
      warn(diagnostics, "PLOT_NO_DRIVEWAY", `No drive leads to the ramp down to ${socket.name}'s basement garage. Add PATH FROM=${gate} TO=${socket.name} WIDTH=${metres(DRIVEWAY_GATE_MIN_WIDTH)}: a path that wide ends at the top of the ramp, a narrower one at the front door.`, socket.location);
    } else if (own.length > 0 && wide.length === own.length && socket.entrance.door) {
      warn(diagnostics, "BUILDING_NO_PATH", `The only path to ${socket.type} ${socket.name} is ${metres(wide[0]!.width)} wide, so it is the drive and ends at the top of the ramp; no path leads to the front door. Add PATH FROM=${gate} TO=${socket.name} WIDTH=${metres(PATH_WIDTH)}.`, socket.location);
    }
  }

  // A carport, a garage or a ramp is driven into from a road, through a gate and along a drive a car's width. Of
  // several paths to one, one good drive is enough, and the others are walks.
  const drivesIn = (socket: ResolvedSocket): boolean => socket.type === "CARPORT" || garages.has(socket.name);
  const problemOf = (drive: ResolvedPath, target: string, socketName: string): { rank: number; report?: () => void } => {
    const gate = gates.find((candidate) => candidate.name !== undefined && (candidate.name === drive.from || candidate.name === drive.to));
    const least = metres(DRIVEWAY_GATE_MIN_WIDTH);
    if (!gate && drive.width + EPSILON < DRIVEWAY_GATE_MIN_WIDTH) {
      const start = gates.find((candidate) => candidate.name && candidate.width + EPSILON >= DRIVEWAY_GATE_MIN_WIDTH) ?? gates.find((candidate) => candidate.name);
      return { rank: 4, report: () => warn(diagnostics, "PLOT_NO_DRIVEWAY", `No drive leads from a gate to ${target}: PATH${drive.name ? ` ${drive.name}` : ""} from ${drive.from} to ${drive.to} is a walk. Add PATH FROM=${start?.name ?? "Front"} TO=${socketName} WIDTH=${least}.`, drive.location) };
    }
    if (drive.width + EPSILON < DRIVEWAY_GATE_MIN_WIDTH) {
      return { rank: 3, report: () => warn(diagnostics, "PLOT_NO_DRIVEWAY", `PATH${drive.name ? ` ${drive.name}` : ""} to ${target} is ${metres(drive.width)} wide, and a car needs ${least}: make its WIDTH at least ${least}.`, drive.location) };
    }
    if (gate && gate.width + EPSILON < DRIVEWAY_GATE_MIN_WIDTH) {
      return { rank: 2, report: () => warn(diagnostics, "PLOT_NO_DRIVEWAY", `GATE ${gate.name}, where the drive to ${target} starts, is ${metres(gate.width)} wide, and a car needs ${least}: make its WIDTH at least ${least}.`, gate.location) };
    }
    const beyond = gate && plot.edges[gate.edge - 1]!.beyond;
    if (gate && beyond && beyond !== "ROAD") {
      return { rank: 1, report: () => warn(diagnostics, "DRIVE_NOT_FROM_ROAD", `The drive to ${target} starts at GATE ${gate.name}, on edge ${gate.edge}, past which is ${beyond.toLowerCase().replace("neighbour", "a neighbour's plot")}, not a road. Put the gate on an edge with BEYOND=ROAD.`, gate.location) };
    }
    return { rank: 0 };
  };
  for (const socket of sockets.filter((candidate) => drivesIn(candidate) || candidate.ramps)) {
    const target = socket.type === "CARPORT" ? `CARPORT ${socket.name}` : garages.has(socket.name) ? `the garage door of ${socket.name}` : `${socket.name}'s ramp`;
    paths.filter((path) => (path.to === socket.name || path.from === socket.name) && (drivesIn(socket) || path.width + EPSILON >= DRIVEWAY_GATE_MIN_WIDTH))
      .map((path) => problemOf(path, target, socket.name)).sort((x, y) => x.rank - y.rank)[0]?.report?.();
  }

  // Nothing stands on a path; a barbecue keeps its smoke away from the buildings.
  for (const { item, ground } of furniture) {
    const path = paths.find((candidate) => candidate.polygons.some((polygon) => boxOverlap(boxOf(polygon), ground) > 1 && clipConvex(polygon, item.rotate ? item.footprint : boxPoints(ground)).length > 0));
    if (path) {
      warn(diagnostics, "PATH_BLOCKED", `${item.type === "TREE" ? "The trunk of the tree" : `The ${item.type.toLowerCase()}`} on line ${item.location.line} stands on PATH${path.name ? ` ${path.name}` : ""} from ${path.from} to ${path.to}. Move it off the path, with a larger PADDING or another OFFSET.`, item.location);
    }
    if (item.type === "BARBECUE") {
      for (const socket of sockets.filter((candidate) => candidate.type === "BUILDING")) {
        const gap = Math.min(...grounds.get(socket.name)!.indoor.map((piece) => (area(clipConvex(piece, item.footprint)) > 1 ? 0 : polygonDistance(piece, item.footprint))));
        if (gap + EPSILON < BARBECUE_HOUSE_DISTANCE) {
          warn(diagnostics, "BARBECUE_NEAR_HOUSE", `The barbecue on line ${item.location.line} stands ${metres(gap)} from the outer walls of ${socket.name}, and its smoke and heat should stay ${metres(BARBECUE_HOUSE_DISTANCE)} from them: move it ${metres(BARBECUE_HOUSE_DISTANCE - gap)} further away.`, item.location);
          break;
        }
      }
    }
  }
  // Plants and garden furniture stand apart: a tree by its trunk, every other piece by its footprint.
  const shapes = furniture.map(({ item, ground }) => (item.type === "TREE" ? boxPoints(ground) : item.footprint));
  for (let i = 0; i < furniture.length; i += 1) {
    for (let j = i + 1; j < furniture.length; j += 1) {
      const overlap = clipConvex(shapes[i]!, shapes[j]!);
      if (overlap.length < 3 || area(overlap) < 10_000) continue;
      const [a, b] = [furniture[i]!.item, furniture[j]!.item];
      const box = boxOf(overlap);
      warn(diagnostics, "FURNITURE_OVERLAP", `The ${a.type.toLowerCase()} on line ${a.location.line} and the ${b.type.toLowerCase()} on line ${b.location.line} overlap by ${metres(box.maxX - box.minX)} x ${metres(box.maxY - box.minY)}. Move one of them clear, with another AT, OFFSET or PADDING.`, b.location);
    }
  }
  for (const path of paths) {
    if (path.width + EPSILON < WALKWAY_MIN_WIDTH) {
      warn(diagnostics, "PATH_TOO_NARROW", `PATH${path.name ? ` ${path.name}` : ""} from ${path.from} to ${path.to} is ${metres(path.width)} wide, and a path needs at least ${metres(WALKWAY_MIN_WIDTH)}: make its WIDTH ${metres(WALKWAY_MIN_WIDTH)} or more.`, path.location);
    }
  }
}
