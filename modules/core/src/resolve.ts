import { markGlassDoors, readApartment } from "./apartment.js";
import { locateDiagnostics, withoutEchoes } from "./json/locate.js";
import {
  BASIN_CLEARANCE,
  BASIN_ROOMS,
  CURTAIN_DEPTH,
  CURTAIN_STACK,
  DEFAULT_STOREY_HEIGHT,
  DEFAULT_WALLS,
  DOUBLE_BED_WIDTH,
  tableChairs,
  FURNITURE_CLEARANCES,
  clearanceRule,
  benchTiers,
  defaultDepth,
  ROUND_PLANTS,
  TREE_TRUNK,
  COT_BESIDE_BED,
  COT_MIN_LENGTH,
  FOOT_BENCH_DEPTH,
  footBenchWidth,
  NIGHTSTAND_WIDTH,
  doorFrame,
  doorLeafWidth,
  PASSAGE_CLEARANCE,
  STORAGE_CLEARANCE,
  WORKTOP_ROOMS,
  ROOF_OVERHANG,
  ROOF_OVERHANG_MAX,
  ROOF_PITCH_MAX,
  ROOF_PITCH_MIN,
  CARPORT_POST_SPACING,
  TERRACE_POST_SPACING,
  TERRACE_ROOF_OVERHANG,
  TERRACE_ROOF_TYPE,
  SHOWER_SHAPE_RULES,
  SOFA_INSIDE,
  SOFA_RETURNS,
  WALL_HUNG,
  WINDOW_CLEARANCE,
  FIREPLACE_CLEARANCE,
  SHAFT_SIZES,
  STOVE_PADDING,
  STAIR_MIN_GOING
} from "./defaults.js";
import { CORNER_UNIT_END, CORNER_UNIT_MIN, cornerUnit } from "./corner-unit.js";
import { cutEndsClearance, cutEndsOutline } from "./cut-ends.js";
import { bodyParts, CORNER_DESK, DESK_RETURN_DEPTH, DESK_SEAT_MIN, deskGeometry } from "./desk.js";
import { cornerFireplace, flueOf, localToPlan } from "./fireplace.js";
import { applySelection, checkedSelections, defaultSelection, describePicked, hasOptions, normalizeSelection, optionSetup, pickedBeyond, recordSelections } from "./options.js";
import type { ResolvedSelection } from "./options.js";
import { acrossWall, stackedCells, stackProblem, wallFrom, wallRooms } from "./stacked-stairs.js";
import { stairPassage, describeFreeFloor, freeFloors, givenUp, layOutFlights, openingReaches, stairBeside, takenCells, wallInStair, winderCount } from "./stairs.js";
import { placeOnWall, recordStretches, runOnFromWall, stretchOffsets } from "./stretches.js";
import type { WallStretch } from "./stretches.js";
import { claimOverStair, claimUnderStair, keptFloor } from "./under-stair.js";
import { railedAcross } from "./open-edges.js";
import { showerGeometry } from "./shower.js";
import { tableGeometry } from "./table.js";
import { ISLAND_SEATING_CLEARANCE, islandSeats } from "./island.js";
import { bathGeometry, CORNER_BASIN, CORNER_BATH_CLEARANCE } from "./bath.js";
import { COLUMN_SIZE, columnOutline } from "./column.js";
import { RAILING_HEIGHT, SLAB_THICKNESS } from "./heights.js";
import { carriesRoof, partitionThickness } from "./partition.js";
import { boxIn, insetFacing, worktopUnit } from "./worktop.js";
import type { WorktopInset } from "./worktop.js";
import type { LocalPoint } from "./shower.js";
import { analyzePlan, attachedParts } from "./analyze.js";
import { turnFootprint, turnVector, wallAxes } from "./turn.js";
import { slideRoom, slidesInFrame } from "./sliding.js";
import { setDoorsInWindows } from "./glazing.js";
import { OUTSIDE } from "./types.js";
import { BASE_VERSION } from "./version.js";
import { didYouMean } from "./names.js";
import { addGridLines, findLine, lineLabel, lineNames, rangeLabel } from "./gridlines.js";
import { defaultPitch, terraceRoofHeight, terraceRoofShapes } from "./roofs.js";
import type { TerraceRoofShape } from "./roofs.js";
import type { GableWall, GarageDoorType, OutlineEdge, ResolvedOutline, ResolvedRoof, ResolvedTerraceRoof, RoofDefinition, RoofType } from "./types.js";
import type {
  Definition,
  Diagnostic,
  GridLineDefinition,
  GridLineRef,
  DoorHinge,
  DoorSwing,
  FurnitureEnd,
  FurnitureDefinition,
  FurnitureFace,
  FurnitureType,
  OpeningDefinition,
  PartitionDefinition,
  PlotDefinition,
  PlanDocument,
  Point,
  ResolvedClearance,
  ResolvedColumn,
  ResolvedConnection,
  ResolvedFurniture,
  ResolvedGrid,
  ResolvedGate,
  ResolvedOpening,
  ResolvedPartition,
  ResolvedPlan,
  ResolvedPlot,
  ResolvedRoom,
  ResolvedShaft,
  ResolvedSteps,
  ResolvedStorey,
  ResolvedWall,
  RoomDefinition,
  Scalar,
  StoreyDefinition,
  SourceLocation,
  WallDefaults,
  WallName,
  WallSide
} from "./types.js";
import { carportFrame, carportFrames, carWays } from "./carport.js";
import type { FramedRoof } from "./carport.js";
import { doorSteps, openSides, terraceRailings, terraceSteps } from "./terrace-edges.js";
import type { StepsLevel, TerraceEdge, TerraceSides } from "./terrace-edges.js";
import { edgeSide, outlineHolds, outlines } from "./outline.js";
import type { Box, OutlineIndoor } from "./outline.js";
import { diagonalEnds, halfLegs, halfTriangle, isDiagonal, leftAtEnd as leftAtEndOf, openingInward, otherHalf } from "./half.js";
import { overlapArea } from "./analyze.js";
import { area as polygonArea } from "./polygons.js";
import { insidePolygon } from "./route.js";
import { recordOuterBounds } from "./compose.js";
import { halfGround, recordGround, recordStoreyGrids } from "./ground.js";
import { resolvePlot } from "./plot.js";
import type { ResolveOptions } from "./compose.js";
import { CAR_DOOR_SPAN } from "./defaults.js";
import { resolveBasements } from "./basements.js";
import { allSpaces, groundStorey } from "./storeys.js";

const EPSILON = 1e-7;

function mmText(value: number): string {
  return `${Number(value.toFixed(1))}mm`;
}

function report(
  diagnostics: Diagnostic[],
  code: string,
  message: string,
  location?: SourceLocation
): void {
  diagnostics.push({ code, message, severity: "error", location });
}

function length(
  scalar: Scalar,
  label: string,
  diagnostics: Diagnostic[],
  allowZero = false
): number {
  if (scalar.unit === "sqm") {
    report(diagnostics, "INVALID_UNIT", `${label} must be a length, not an area.`, scalar.location);
    return 0;
  }
  const multiplier = scalar.unit === "m" ? 1000 : scalar.unit === "cm" ? 10 : 1;
  const value = scalar.value * multiplier;
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    report(diagnostics, "INVALID_LENGTH", `${label} must be ${allowZero ? "zero or greater" : "greater than zero"}.`, scalar.location);
    return 0;
  }
  return value;
}

/**
 * Resolves GRID LINES_X or LINES_Y into coordinates, starting with the implicit line at 0: each entry is where its
 * line lies from line 0. A line measured from another is a GRIDLINE.
 */
function gridLines(entries: Scalar[], field: string, diagnostics: Diagnostic[]): number[] {
  const result = [0];
  let reported = false;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]!;
    const previous = result[result.length - 1]!;
    let line = length(entry, `${field}[${index}] (${entry.raw})`, diagnostics, true);
    if (!reported && line <= previous) {
      report(
        diagnostics,
        "GRID_LINE_ORDER",
        `${field}[${index}] (${entry.raw}) resolves to ${line}mm, which is not after the previous line at ${previous}mm. Grid lines must increase, and the grid always starts with a line at 0.`,
        entry.location
      );
      reported = true;
      line = previous + 1;
    }
    result.push(line);
  }
  return result;
}

function overlaps(a: ResolvedRoom, b: ResolvedRoom): boolean {
  return Math.min(a.x[1], b.x[1]) > Math.max(a.x[0], b.x[0])
    && Math.min(a.y[1], b.y[1]) > Math.max(a.y[0], b.y[0]);
}

function wallPolygon(wall: ResolvedWall): Point[] {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dy);
  const along = { x: dx / length, y: dy / length };
  const left = { x: -along.y, y: along.x };
  const shift = (point: Point, amount: number): Point => ({ x: point.x + left.x * amount, y: point.y + left.y * amount });
  if (wall.type === "OUTER") {
    const interiorAmount = wall.interiorSide === "LEFT" ? wall.inside : -wall.inside;
    const exteriorAmount = wall.interiorSide === "LEFT" ? -wall.outside : wall.outside;
    return [
      shift(wall.start, interiorAmount),
      shift(wall.end, interiorAmount),
      shift(wall.end, exteriorAmount),
      shift(wall.start, exteriorAmount)
    ];
  }
  const half = wall.thickness / 2;
  return [shift(wall.start, half), shift(wall.end, half), shift(wall.end, -half), shift(wall.start, -half)];
}

export function wallPoints(wall: ResolvedWall): Point[] {
  return wallPolygon(wall);
}

type Bounds = ResolvedRoom["bounds"];

/** Whether two boxes share more than a strip as wide as a wall. */
const overlapsBox = (a: Bounds, b: Bounds): boolean => Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 200 && Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > 200;

/** A compass word written for a side: sides are the drawing's, since a plan turns with its building; name the one meant. */
const COMPASS_SIDES: Readonly<Record<string, WallSide>> = { NORTH: "TOP", SOUTH: "BOTTOM", WEST: "LEFT", EAST: "RIGHT" };

function wallReferenceMessage(wall: string): string {
  const compass = wall.match(/^(.*)_(NORTH|SOUTH|EAST|WEST)$/);
  if (compass) return `${wall}: wall sides are TOP, BOTTOM, LEFT, and RIGHT, not compass directions; write ${compass[1]}_${COMPASS_SIDES[compass[2]!]}.`;
  return `${wall} must use RoomName_TOP, BOTTOM, LEFT, or RIGHT.`;
}

/** Unit vector from a wall into the room whose side it is: a BOTTOM wall faces up. */
export function inwardOf(side: WallSide): Point {
  if (side === "BOTTOM") return { x: 0, y: 1 };
  if (side === "TOP") return { x: 0, y: -1 };
  if (side === "LEFT") return { x: 1, y: 0 };
  return { x: -1, y: 0 };
}

/**
 * A rectangle in a wall's own coordinates: a0..a1 along the wall from origin (in the direction of along),
 * d0..d1 into the room from origin. Corners in the order near-start, near-end, far-end, far-start.
 */
function wallRectangle(origin: Point, along: Point, inward: Point, a0: number, a1: number, d0: number, d1: number): Point[] {
  const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
  return [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)];
}

/** A clearance rectangle: its near edge a-b, reaching depth along out. Corners in the order a, b, far b, far a. */
function edgeRectangle(a: Point, b: Point, out: Point, depth: number): Point[] {
  return [a, b, { x: b.x + out.x * depth, y: b.y + out.y * depth }, { x: a.x + out.x * depth, y: a.y + out.y * depth }];
}

/** The free wall beside each end of a piece; for a turned one, the free floor at its ends and its back. */
interface FreeWall {
  start: number;
  end: number;
  back?: number;
}

/**
 * The clear floor a piece of furniture needs, from its footprint: depth deep, or for a TABLE `depth` on the sides
 * with chairs and the rule's walkway on the others, unless `override` (CLEARANCE=length) sets every side.
 * `room` is the free wall beside each end of the piece, which picks the side a single bed is used from (singleBedSides
 * turns it to the other where furniture stands on that one). A TABLE's
 * side without chairs nearer a wall than the walkway (its PADDING behind it, the free wall beyond an end) keeps no
 * clearance: nobody walks there, so a table can stand against its wall or in a corner. An ISLAND's side with stools
 * keeps ISLAND_SEATING_CLEARANCE, to sit and to walk past behind the sitters.
 * Where two sides that meet at a corner both have a clearance, a corner piece fills the gap between them; not at a
 * TABLE's, where nobody sits and people cut across.
 * A bed's bench counts as the end of the bed: the clearance at its foot starts from the bench, and its sides' run as far.
 * A single bed keeps none at its foot, unless a bench stands there.
 * A cot keeps one long side: its front, or end-on to its wall the end `room` picks, as for a single bed.
 */
function furnitureClearance(
  furniture: ResolvedFurniture,
  depth: number,
  override: number | undefined,
  room: FreeWall
): ResolvedClearance[] {
  const rule = clearanceRule(furniture);
  const [origin, alongEnd, , inwardEnd] = furniture.footprint as [Point, Point, Point, Point];
  const along = { x: (alongEnd.x - origin.x) / furniture.width, y: (alongEnd.y - origin.y) / furniture.width };
  const inward = { x: (inwardEnd.x - origin.x) / furniture.depth, y: (inwardEnd.y - origin.y) / furniture.depth };
  const at = (a: number, d: number): Point => ({ x: origin.x + along.x * a + inward.x * d, y: origin.y + along.y * a + inward.y * d });
  const back = (vector: Point): Point => ({ x: -vector.x, y: -vector.y });
  const { width } = furniture;
  const itemDepth = furniture.depth + (furniture.footBench?.depth ?? 0);
  // How deep each side is, 0 where it has none.
  const chairs = furniture.chairs;
  const gap: Record<FurnitureFace, number> = { FRONT: Infinity, BACK: room.back ?? furniture.padding, START: room.start, END: room.end };
  const sideDepth = (face: FurnitureFace): number => {
    // An island's stools: their side keeps room to sit and to walk past behind the sitters.
    if (furniture.stools?.side === face) return override ?? ISLAND_SEATING_CLEARANCE;
    if (!chairs || chairs.includes(face)) return override ?? depth;
    const walkway = rule.walkway ?? depth;
    return gap[face] < walkway - EPSILON ? 0 : override ?? walkway;
  };
  const double = width >= DOUBLE_BED_WIDTH - EPSILON;
  const singleEnd: FurnitureEnd = room.start > room.end + EPSILON ? "START" : "END";
  const endOn = rule.longSide === true && itemDepth > width + EPSILON;
  const hasEnd = (end: FurnitureEnd): boolean => rule.ends === true || (rule.ends === "BED" && (double || end === singleEnd)) || (endOn && end === singleEnd);
  if (furniture.type === "CAR") {
    // A car: a strip across its nose, toward its wall, and one beside each long side where the doors open. They do
    // not meet round the corners, so a carport's corner posts may stand by its bonnet and its tail.
    const nose = rule.back ? override ?? depth : 0;
    const side = override ?? depth;
    const from = itemDepth * CAR_DOOR_SPAN.from;
    const to = itemDepth * CAR_DOOR_SPAN.to;
    return [
      ...(nose > 0 ? [{ where: "BACK" as const, depth: nose, area: edgeRectangle(at(0, 0), at(width, 0), back(inward), nose) }] : []),
      ...(side > 0 ? [
        { where: "START" as const, depth: side, area: edgeRectangle(at(0, from), at(0, to), back(along), side) },
        { where: "END" as const, depth: side, area: edgeRectangle(at(width, from), at(width, to), along, side) }
      ] : [])
    ];
  }
  if (furniture.wing && furniture.otherWing) {
    // A sofa in a U: the floor inside it, for the legs of all who sit round it, and its open side, where they get in. That
    // starts where its shorter side ends.
    const inside = [furniture.depth, width - furniture.depth] as const;
    const mouth = Math.min(furniture.wing.reach, furniture.otherWing.reach);
    const legs = override ?? Math.max(depth, mouth - itemDepth);
    const way = override ?? depth;
    return [
      ...(legs > 0 ? [{ where: "FRONT" as const, depth: legs, area: edgeRectangle(at(inside[0], itemDepth), at(inside[1], itemDepth), inward, legs) }] : []),
      ...(way > 0 ? [{ where: "MOUTH" as const, depth: way, area: edgeRectangle(at(inside[0], mouth), at(inside[1], mouth), inward, way) }] : [])
    ];
  }
  const front = rule.front && !endOn && !(rule.ends === "BED" && !double && !furniture.footBench) ? sideDepth("FRONT") : 0;
  const behind = rule.back ? sideDepth("BACK") : 0;
  const start = hasEnd("START") ? sideDepth("START") : 0;
  const end = hasEnd("END") ? sideDepth("END") : 0;
  if (furniture.shape) {
    // A round or oval table: a ring round its top, each part as deep as the side it lies beside.
    const depths: Record<FurnitureFace, number> = { FRONT: front, BACK: behind, START: start, END: end };
    return tableGeometry(width, itemDepth, furniture.shape, chairs ?? [])
      .ring((face) => depths[face])
      .map((piece) => ({ where: piece.where, depth: depths[piece.where], area: piece.area.map(({ a, d }) => at(a, d)) }));
  }
  const result: ResolvedClearance[] = [];
  // A squat pan or a bidet: the activity space's width runs on back beside it to the wall. These come first, so a side wall is
  // reported where it stands, beside the pan.
  const beside = rule.beside && front > 0 ? ((rule.minWidth ?? 0) - width) / 2 : 0;
  if (beside > EPSILON && start === 0 && end === 0) {
    result.push({ where: "START", depth: beside, area: edgeRectangle(at(0, 0), at(0, itemDepth), back(along), beside) });
    result.push({ where: "END", depth: beside, area: edgeRectangle(at(width, 0), at(width, itemDepth), along, beside) });
  }
  if (front > 0) {
    const frontWidth = Math.max(width, rule.minWidth ?? 0);
    const from = (width - frontWidth) / 2;
    result.push({ where: "FRONT", depth: front, area: edgeRectangle(at(from, itemDepth), at(from + frontWidth, itemDepth), inward, front) });
  }
  if (behind > 0) result.push({ where: "BACK", depth: behind, area: edgeRectangle(at(0, 0), at(width, 0), back(inward), behind) });
  if (start > 0) result.push({ where: "START", depth: start, area: edgeRectangle(at(0, 0), at(0, itemDepth), back(along), start) });
  if (end > 0) result.push({ where: "END", depth: end, area: edgeRectangle(at(width, 0), at(width, itemDepth), along, end) });
  if (furniture.type === "TABLE") return result;
  // Corners: each carries the front or back clearance on past the end, as deep as it and as wide as the end's.
  if (front > 0 && start > 0) result.push({ where: "FRONT_START", depth: front, area: edgeRectangle(at(0, itemDepth), at(-start, itemDepth), inward, front) });
  if (front > 0 && end > 0) result.push({ where: "FRONT_END", depth: front, area: edgeRectangle(at(width, itemDepth), at(width + end, itemDepth), inward, front) });
  if (behind > 0 && start > 0) result.push({ where: "BACK_START", depth: behind, area: edgeRectangle(at(0, 0), at(-start, 0), back(inward), behind) });
  if (behind > 0 && end > 0) result.push({ where: "BACK_END", depth: behind, area: edgeRectangle(at(width, 0), at(width + end, 0), back(inward), behind) });
  return result;
}

/** The clear floor a piece needs on a plot's land, where only the buildings' walls cut the free ground round it short. */
export function landClearance(item: ResolvedFurniture, walls: readonly Point[][]): ResolvedClearance[] {
  const open: FreeWall = { start: Infinity, end: Infinity, back: Infinity };
  return furnitureClearance(item, clearanceRule(item).depth, undefined, freeOfPartitions(item, walls.map((footprint) => ({ footprint })), open));
}

/** The free wall round a piece, cut short by the partitions standing on that side of it. */
function freeOfPartitions(item: ResolvedFurniture, partitions: ReadonlyArray<Pick<ResolvedPartition, "footprint">>, room: FreeWall): FreeWall {
  const free = { ...room };
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  for (const partition of partitions) {
    const corners = partition.footprint.map((point) => ({
      a: ((point.x - origin.x) * (alongEnd.x - origin.x) + (point.y - origin.y) * (alongEnd.y - origin.y)) / item.width,
      d: ((point.x - origin.x) * (inwardEnd.x - origin.x) + (point.y - origin.y) * (inwardEnd.y - origin.y)) / item.depth
    }));
    const [a0, a1] = [Math.min(...corners.map(({ a }) => a)), Math.max(...corners.map(({ a }) => a))];
    const [d0, d1] = [Math.min(...corners.map(({ d }) => d)), Math.max(...corners.map(({ d }) => d))];
    if (Math.min(d1, item.depth) - Math.max(d0, 0) > 1) {
      if (a1 <= 1) free.start = Math.min(free.start, Math.max(0, -a1));
      if (a0 >= item.width - 1) free.end = Math.min(free.end, Math.max(0, a0 - item.width));
    }
    if (Math.min(a1, item.width) - Math.max(a0, 0) > 1 && d1 <= 1) free.back = Math.min(free.back ?? item.padding, Math.max(0, -d1));
  }
  return free;
}

interface SingleBed { bed: ResolvedFurniture; depth: number; override: number | undefined; room: FreeWall }

/**
 * A single bed is got into from one side: where furniture stands on the side with more free wall and the other side is
 * freer, from that one. How free a side is, is the longest stretch of it with nothing on the floor beside it. A cot
 * end-on to its wall is used from one side in the same way.
 */
function singleBedSides(furniture: readonly ResolvedFurniture[], singles: readonly SingleBed[], partitions: readonly ResolvedPartition[] = []): void {
  const onFloor: Array<Pick<ResolvedFurniture, "storey" | "outline" | "footprint" | "width" | "depth" | "desktop">> = [...furniture.filter((item) => !WALL_HUNG.includes(item.type)), ...partitions];
  for (const { bed, depth, override, room } of singles) {
    const deep = override ?? depth;
    const [origin, alongEnd, , inwardEnd] = bed.footprint as [Point, Point, Point, Point];
    const along = { x: (alongEnd.x - origin.x) / bed.width, y: (alongEnd.y - origin.y) / bed.width };
    const inward = { x: (inwardEnd.x - origin.x) / bed.depth, y: (inwardEnd.y - origin.y) / bed.depth };
    const free = (end: FurnitureEnd): number => {
      if ((end === "START" ? room.start : room.end) < deep - 1) return 0;
      const [from, to] = end === "START" ? [-deep, 0] : [bed.width, bed.width + deep];
      const taken = onFloor.filter((item) => item !== bed && (item.storey ?? "") === (bed.storey ?? "")).flatMap((item) => {
        // An L-shaped or corner desk part by part: the floor inside it is free.
        return bodyParts(item).flatMap((part) => {
          const corners = part.map((point) => ({
            a: (point.x - origin.x) * along.x + (point.y - origin.y) * along.y,
            d: (point.x - origin.x) * inward.x + (point.y - origin.y) * inward.y
          }));
          const [a0, a1] = [Math.min(...corners.map(({ a }) => a)), Math.max(...corners.map(({ a }) => a))];
          const [d0, d1] = [Math.max(0, Math.min(...corners.map(({ d }) => d))), Math.min(bed.depth, Math.max(...corners.map(({ d }) => d)))];
          return Math.min(a1, to) - Math.max(a0, from) > 1 && d1 - d0 > 1 ? [[d0, d1] as const] : [];
        });
      }).sort((x, y) => x[0] - y[0]);
      let longest = 0;
      let reached = 0;
      for (const [low, high] of taken) {
        longest = Math.max(longest, low - reached);
        reached = Math.max(reached, high);
      }
      return Math.max(longest, bed.depth - reached);
    };
    const usual: FurnitureEnd = room.start > room.end + EPSILON ? "START" : "END";
    const other: FurnitureEnd = usual === "START" ? "END" : "START";
    if (free(other) > free(usual) + 1) bed.clearance = furnitureClearance(bed, depth, override, other === "START" ? { start: 1, end: 0 } : { start: 0, end: 1 });
  }
}

/**
 * How far a cot's long side is from the side of a bed it stands along, mm, the two given in either order; undefined
 * where it stands along none, as at the foot, turned across, or at an angle to the bed: only a side along the bed's lets
 * the child be reached from it. A cot and a bed turned alike stand side by side as two square ones do. Within COT_BESIDE_BED it is a bedside cot: the child is
 * reached from the bed, so the cot needs no clear side of its own and is not in the bed's way.
 */
export function bedsideGap(a: ResolvedFurniture, b: ResolvedFurniture): number | undefined {
  const [bed, cot] = a.type === "BED" ? [a, b] : [b, a];
  if (bed.type !== "BED" || cot.type !== "COT" || (bed.storey ?? "") !== (cot.storey ?? "")) return undefined;
  const [origin, alongEnd, , inwardEnd] = bed.footprint as [Point, Point, Point, Point];
  const [corner, cotEnd] = cot.footprint as [Point, Point];
  const across = ((cotEnd.x - corner.x) * (alongEnd.x - origin.x) + (cotEnd.y - corner.y) * (alongEnd.y - origin.y)) / (cot.width * bed.width);
  // Square to each other or not: less than half a degree out, as every angle is a whole one.
  if (Math.abs(across) > 0.008 && Math.abs(across) < 1 - 0.00004) return undefined;
  const as = cot.footprint.map((point) => ((point.x - origin.x) * (alongEnd.x - origin.x) + (point.y - origin.y) * (alongEnd.y - origin.y)) / bed.width);
  const ds = cot.footprint.map((point) => ((point.x - origin.x) * (inwardEnd.x - origin.x) + (point.y - origin.y) * (inwardEnd.y - origin.y)) / bed.depth);
  const [a0, a1, d0, d1] = [Math.min(...as), Math.max(...as), Math.min(...ds), Math.max(...ds)];
  const gap = Math.max(-a1, a0 - bed.width);
  if (gap < -1 || d1 - d0 <= a1 - a0 || Math.min(d1, bed.depth) - Math.max(d0, 0) < (d1 - d0) / 2) return undefined;
  return Math.max(0, gap);
}

/** The wall pieces an opening cuts through: same grid line, overlapping span, bordering the opening's room. */
export function openingHostWalls(plan: ResolvedPlan, opening: ResolvedOpening): ResolvedWall[] {
  const own = (room: string): boolean => room === opening.component;
  if (opening.side === "DIAGONAL") return plan.walls.filter((wall) => isDiagonal(wall) && wall.rooms.includes(opening.component));
  const horizontal = opening.side === "TOP" || opening.side === "BOTTOM";
  const along = (point: Point): number => horizontal ? point.x : point.y;
  return plan.walls.filter((wall) => {
    if (!wallRooms(wall).includes(opening.component) || isDiagonal(wall)) return false;
    const wallFixed = horizontal ? wall.start.y : wall.start.x;
    const openingFixed = horizontal ? opening.start.y : opening.start.x;
    if (Math.abs(wallFixed - openingFixed) > EPSILON) return false;
    return Math.min(along(wall.end), along(opening.end)) - Math.max(along(wall.start), along(opening.start)) > EPSILON;
  }).map((wall) => wallFrom(wall, own));
}

interface WallSegment extends WallStretch {
  room: ResolvedRoom;
  availableDepth: number;
}

/** Stair flight data passed into a storey's layout: where it comes from and goes to, and how high it climbs. */
interface StairPart {
  definition: RoomDefinition;
  part: "BOTTOM" | "TOP";
  from: string;
  to: string;
  rise: number;
}

interface LayoutContext {
  /** Set when the plan has STOREY blocks; omitted for a single implicit storey. */
  storey?: string;
  /** Names of spaces on other storeys, for clearer errors when a line refers to one. */
  elsewhere?: Map<string, string>;
  /** Stairs on this storey, both the flights that start here and the stairwells of flights from below. */
  stairs?: StairPart[];
  /** Where the storey is; on the ground without it. */
  level?: StepsLevel;
  /** The storey's height, and the layout of the one above it. */
  height?: number;
  above?: ResolvedPlan;
}

const indoor = (room: ResolvedRoom | undefined): boolean => room !== undefined && room.type !== "TERRACE" && !room.stair?.outside;

function resolveLayout(document: PlanDocument, diagnostics: Diagnostic[], context: LayoutContext): ResolvedPlan {
  const defaults: WallDefaults = { ...DEFAULT_WALLS };
  const plan: ResolvedPlan = {
    version: document.version?.value ?? BASE_VERSION,
    defaults,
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

  const gridDefinitions = document.definitions.filter((definition) => definition.kind === "grid");
  if (gridDefinitions.length === 0) {
    report(diagnostics, "MISSING_GRID", "A plan needs a GRID: the lines its walls stand on, such as GRID LINES_X=[5000mm,8000mm] LINES_Y=[5000mm].");
    return plan;
  }
  if (gridDefinitions.length > 1) {
    for (const duplicate of gridDefinitions.slice(1)) {
      report(diagnostics, "DUPLICATE_GRID", "A plan has only one GRID.", duplicate.location);
    }
  }

  let sawDefault = false;
  let defaultLocation: SourceLocation | undefined;
  const written = new Set<string>();
  const singles: SingleBed[] = [];
  for (const definition of document.definitions) {
    if (definition.kind !== "default") continue;
    if (sawDefault) report(diagnostics, "DUPLICATE_DEFAULT", "DEFAULT may appear only once.", definition.location);
    sawDefault = true;
    defaultLocation ??= definition.location;
    if (definition.innerThickness) defaults.innerThickness = length(definition.innerThickness, "INNER_THICKNESS", diagnostics);
    if (definition.bearingThickness) defaults.bearingThickness = length(definition.bearingThickness, "BEARING_THICKNESS", diagnostics);
    if (definition.outerThickness) defaults.outerThickness = length(definition.outerThickness, "OUTER_THICKNESS", diagnostics);
    if (definition.innerThickness) written.add("INNER_THICKNESS");
    if (definition.bearingThickness) written.add("BEARING_THICKNESS");
    if (definition.outerThickness) written.add("OUTER_THICKNESS");
  }
  // Walls never get thinner from inner to bearing to outer: INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS.
  const thicknessText = (name: string, value: number): string => `${name} ${mmText(value)}${written.has(name) ? "" : " (the default)"}`;
  const ordered: Array<[string, number]> = [
    ["INNER_THICKNESS", defaults.innerThickness],
    ["BEARING_THICKNESS", defaults.bearingThickness],
    ["OUTER_THICKNESS", defaults.outerThickness]
  ];
  for (const [index, [thinName, thin]] of ordered.slice(0, -1).entries()) {
    const [thickName, thick] = ordered[index + 1]!;
    if (thin > thick + EPSILON) {
      report(
        diagnostics,
        "INVALID_THICKNESS_ORDER",
        `${thicknessText(thinName, thin)} is thicker than ${thicknessText(thickName, thick)}, but walls must not get thinner from inner to bearing to outer (INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS). Make ${thinName} at most ${mmText(thick)}, or ${thickName} at least ${mmText(thin)}.`,
        defaultLocation ?? gridDefinitions[0]!.location
      );
    }
  }

  const gridDefinition = gridDefinitions[0]!;
  // GRID's own lines, then the named lines GRIDLINE adds among them: indices from here on count them all.
  const gridLineDefinitions = document.definitions.filter((definition): definition is GridLineDefinition => definition.kind === "gridline");
  const added = addGridLines(gridLineDefinitions, {
    x: gridLines(gridDefinition.linesX, "LINES_X", diagnostics),
    y: gridLines(gridDefinition.linesY, "LINES_Y", diagnostics)
  }, diagnostics);
  const x = added.x.lines;
  const y = added.y.lines;
  const names = gridLineDefinitions.length > 0 ? { x: added.x.names, y: added.y.names } : undefined;
  const lines = { x, y, ...(names ? { names } : {}) };
  /** The index of a line X, Y, BEARING or COLUMN names: GRID's index or a GRIDLINE's NAME. 0, with an error, for none. */
  const gridIndex = (ref: GridLineRef, axis: "X" | "Y", label: string, location: SourceLocation): number => {
    const found = findLine(lines, axis, ref);
    if (typeof found === "number") return found;
    if (typeof ref !== "string") {
      report(diagnostics, "INVALID_GRID_INDEX", `${label} must be a whole number from 0 to ${found.count}${names ? `, or the NAME of a GRIDLINE on ${axis}` : ""}.`, ref.location);
    } else if (found.problem === "axis") {
      report(diagnostics, "GRID_LINE_AXIS", `${label} ${ref} is a ${axis === "X" ? "Y" : "X"} line, but ${axis} takes ${axis} lines. Write an ${axis} line, or move GRIDLINE ${ref} to ${axis}.`, location);
    } else if (!gridLineDefinitions.some((definition) => definition.name === ref && definition.axis === axis)) {
      // A GRIDLINE that could not be placed has its error already.
      report(diagnostics, "UNKNOWN_GRID_LINE", `${label} is ${ref}, which names no ${axis} grid line.${didYouMean(ref, lineNames(lines, axis))} Write one of the ${axis} grid lines by its index, 0 to ${found.count}, or add one to the plan: "gridline:${ref}":{"${axis.toLowerCase()}":<millimetres from line 0>}.`, location);
    }
    return 0;
  };
  const countX = x.length - 1;
  const countY = y.length - 1;
  const bearingX = new Set<number>();
  const bearingY = new Set<number>();
  for (const definition of document.definitions) {
    if (definition.kind !== "bearing") continue;
    for (const entry of definition.x) bearingX.add(gridIndex(entry, "X", "BEARING X", definition.location));
    for (const entry of definition.y) bearingY.add(gridIndex(entry, "Y", "BEARING Y", definition.location));
  }

  const insideAt = (axis: "X" | "Y", index: number): number => {
    const bearing = axis === "X" ? bearingX.has(index) : bearingY.has(index);
    return (bearing ? defaults.bearingThickness : defaults.innerThickness) / 2;
  };
  const outsideAt = (axis: "X" | "Y", index: number): number => defaults.outerThickness - insideAt(axis, index);
  const minX = x[0]! - outsideAt("X", 0);
  const maxX = x[x.length - 1]! + outsideAt("X", countX);
  const minY = y[0]! - outsideAt("Y", 0);
  const maxY = y[y.length - 1]! + outsideAt("Y", countY);
  const outerDimensions: [number, number] = [maxX - minX, maxY - minY];
  const grid: ResolvedGrid = {
    x,
    y,
    ...(names ? { names } : {}),
    outerDimensions,
    outerArea: outerDimensions[0] * outerDimensions[1],
    perimeter: 2 * (outerDimensions[0] + outerDimensions[1]),
    location: gridDefinition.location
  };
  plan.grid = grid;
  recordOuterBounds(grid, { minX, maxX, minY, maxY });

  const elsewhere = (name: string): string | undefined => context.elsewhere?.get(name);
  const wrongStorey = (name: string, location: SourceLocation): boolean => {
    const storey = elsewhere(name);
    if (!storey) return false;
    report(diagnostics, "WRONG_STOREY", `${name} is on storey ${storey}, not ${context.storey}. Move it into STOREY NAME=${storey}.`, location);
    return true;
  };

  const spaces: ResolvedRoom[] = [];
  const spaceByName = new Map<string, ResolvedRoom>();
  const stairParts = new Map<RoomDefinition, StairPart>();
  const spaceDefinitions: RoomDefinition[] = [];
  for (const definition of document.definitions) {
    if (definition.kind === "room" || definition.kind === "terrace" || definition.kind === "void") spaceDefinitions.push(definition);
    if (definition.kind === "stair") {
      const part = context.stairs?.find((candidate) => candidate.definition === definition && candidate.part === "BOTTOM");
      if (part) {
        spaceDefinitions.push(definition);
        stairParts.set(definition, part);
      }
    }
  }
  for (const part of context.stairs ?? []) {
    if (part.part !== "TOP") continue;
    // The stairwell is a separate space object on the upper storey, sharing the stair's name and source line.
    const definition = { ...part.definition };
    spaceDefinitions.push(definition);
    stairParts.set(definition, part);
  }
  for (const definition of spaceDefinitions) {
    if (spaceByName.has(definition.name)) {
      report(diagnostics, "DUPLICATE_ROOM", `Duplicate room or terrace name: ${definition.name}.`, definition.location);
      continue;
    }
    const xRange: [number, number] = [
      gridIndex(definition.x[0], "X", `${definition.name} X start`, definition.location),
      gridIndex(definition.x[1], "X", `${definition.name} X end`, definition.location)
    ];
    const yRange: [number, number] = [
      gridIndex(definition.y[0], "Y", `${definition.name} Y start`, definition.location),
      gridIndex(definition.y[1], "Y", `${definition.name} Y end`, definition.location)
    ];
    if (xRange[0] >= xRange[1] || yRange[0] >= yRange[1]) {
      report(diagnostics, "INVALID_ROOM_RANGE", `${definition.name} takes no cells: X and Y each go from one grid line to a later one, such as [0,2], which takes the cells between them.`, definition.location);
      continue;
    }
    const kind = ({ room: "ROOM", terrace: "TERRACE", stair: "STAIR", void: "VOID" } as const)[definition.kind];
    const room: ResolvedRoom = {
      name: definition.name,
      ...(definition.label !== undefined ? { label: definition.label } : {}),
      type: kind,
      roomType: definition.kind === "room" ? definition.roomType : undefined,
      ...(definition.kind === "terrace" && definition.terraceType ? { terraceType: definition.terraceType } : {}),
      x: xRange,
      y: yRange,
      bounds: { minX: x[xRange[0]]!, maxX: x[xRange[1]]!, minY: y[yRange[0]]!, maxY: y[yRange[1]]! },
      merge: [...definition.merge],
      compound: definition.name,
      area: 0,
      location: definition.location
    };
    if (definition.overhang) room.overhang = true;
    if (definition.half) room.half = definition.half;
    const stairPart = stairParts.get(definition);
    if (stairPart) {
      const shape = definition.shape ?? "STRAIGHT";
      room.stair = {
        up: definition.up!,
        shape,
        ...(definition.turn ? { turn: definition.turn } : {}),
        ...(definition.outside ? { outside: true } : {}),
        flights: shape === "STRAIGHT" || shape === "SPIRAL" ? 1 : shape === "C" ? 3 : 2,
        winders: definition.winders ? winderCount(shape) : 0,
        part: stairPart.part,
        from: stairPart.from,
        to: stairPart.to,
        rise: stairPart.rise,
        run: 0,
        width: 0,
        landing: 0,
        floor: 0,
        risers: 0,
        riser: 0,
        going: 0
      };
    }
    spaces.push(room);
    spaceByName.set(room.name, room);
    ({ ROOM: plan.rooms, TERRACE: plan.terraces, STAIR: plan.stairs, VOID: plan.voids })[room.type].push(room);
  }

  // A stair stands between walls on all four sides of its rectangle, so its flights are laid out before anything else:
  // a room may take the cells under the ones high enough.
  const layOutStair = (room: ResolvedRoom, reported: Diagnostic[]): boolean => {
    const flight = room.stair!;
    room.innerDimensions = [
      room.bounds.maxX - room.bounds.minX - insideAt("X", room.x[0]) - insideAt("X", room.x[1]),
      room.bounds.maxY - room.bounds.minY - insideAt("Y", room.y[0]) - insideAt("Y", room.y[1])
    ];
    const alongX = flight.up === "RIGHT" || flight.up === "LEFT";
    const run = alongX ? room.innerDimensions[0] : room.innerDimensions[1];
    const across = alongX ? room.innerDimensions[1] : room.innerDimensions[0];
    const definition = spaceDefinitions.find((candidate) => candidate.name === room.name);
    const width = definition?.stairWidth ? length(definition.stairWidth, `STAIR ${room.name} WIDTH`, reported) : undefined;
    if (flight.shape === "L" && width !== undefined && (width >= across - EPSILON || width >= run - EPSILON)) {
      report(
        reported,
        "INVALID_STAIR",
        `STAIR ${room.name} WIDTH=${definition!.stairWidth!.raw} leaves no room for an L: its flights run along two sides of a ${Math.round(run)} x ${Math.round(across)}mm clear rectangle, so WIDTH must be less than both.`,
        room.location
      );
      return false;
    }
    if (flight.shape === "C" && width !== undefined && (2 * width >= across - EPSILON || width >= run - EPSILON)) {
      report(
        reported,
        "INVALID_STAIR",
        `STAIR ${room.name} WIDTH=${definition!.stairWidth!.raw} leaves no room for a C: its flights run along three sides of a ${Math.round(run)} x ${Math.round(across)}mm clear rectangle, so WIDTH must be less than half its width (${Math.round(across)}mm) and less than its length (${Math.round(run)}mm).`,
        room.location
      );
      return false;
    }
    if (flight.shape === "SPIRAL" && Math.abs(room.bounds.maxX - room.bounds.minX - (room.bounds.maxY - room.bounds.minY)) > EPSILON) {
      report(reported, "INVALID_STAIR", `STAIR ${room.name} SHAPE=SPIRAL needs a square on the grid. Make both spans ${Math.round(room.bounds.maxX - room.bounds.minX)}mm or change SHAPE.`, room.location);
      return false;
    }
    if (flight.shape === "SPIRAL" && Math.min(run, across) < 1000) {
      report(reported, "INVALID_STAIR", "A spiral stair needs at least 1000mm clear for the post and steps. Enlarge both grid spans.", room.location);
      return false;
    }
    if (run <= 0 || across <= 0) return false;
    layOutFlights(flight, run, across, width);
    const short = definition?.shortFlight;
    if (short) {
      const key = short.flight;
      const own = length(short.length, `STAIR ${room.name} ${key}`, reported);
      const side = run - flight.landing;
      if (own === undefined) return false;
      if (own < STAIR_MIN_GOING - EPSILON || own >= side - EPSILON) {
        report(
          reported,
          "INVALID_STAIR",
          `STAIR ${room.name} ${key}=${short.length.raw} is not the length of a shorter flight: the other one is ${Math.round(side)}mm long, the stair's ${Math.round(run)}mm less the turn, so ${key} is from ${STAIR_MIN_GOING}mm, one tread, to less than ${Math.round(side)}mm. For the longer flight, leave ${key} out and write ${key === "FIRST" ? "LAST" : "FIRST"} for the shorter one; for flights of the same length, write neither.`,
          room.location
        );
        return false;
      }
      layOutFlights(flight, run, across, width, { flight: key, length: own });
    }
    return true;
  };

  // The two halves of one rectangle share it, and a room may stand under a stair's higher flights; nothing else may.
  const sameRectangle = (a: ResolvedRoom, b: ResolvedRoom): boolean => a.x[0] === b.x[0] && a.x[1] === b.x[1] && a.y[0] === b.y[0] && a.y[1] === b.y[1];
  const halves = (a: ResolvedRoom, b: ResolvedRoom): boolean => Boolean(a.half && b.half === otherHalf(a.half) && sameRectangle(a, b));
  // A stair may go on up over the one that arrives here (stacked-stairs.ts).
  const stacks = new Set<string>();
  for (const lower of plan.stairs) for (const upper of plan.stairs) {
    if (lower.stair!.part !== "TOP" || upper.stair!.part !== "BOTTOM" || !overlaps(lower, upper)) continue;
    stacks.add(`${lower.name}|${upper.name}`);
    if (!layOutStair(lower, []) || !layOutStair(upper, [])) continue;
    const problem = stackProblem(lower, upper);
    if (problem !== undefined) report(diagnostics, "ROOM_OVERLAP", problem, upper.location);
    const claim = stackedCells(lower, upper, lines);
    lower.stacked = [...lower.stacked ?? [], claim];
    upper.stacked = [...upper.stacked ?? [], { ...claim, room: lower.name }];
  }
  const stacked = (a: ResolvedRoom, b: ResolvedRoom): boolean => stacks.has(`${a.name}|${b.name}`) || stacks.has(`${b.name}|${a.name}`);
  for (let index = 0; index < spaces.length; index += 1) {
    for (let other = index + 1; other < spaces.length; other += 1) {
      if (stacked(spaces[index]!, spaces[other]!)) continue;
      if (overlaps(spaces[index]!, spaces[other]!) && !halves(spaces[index]!, spaces[other]!)) {
        const flights = [spaces[index]!, spaces[other]!].find((space) => space.stair?.part === "BOTTOM");
        const taker = flights === spaces[index] ? spaces[other]! : spaces[index]!;
        // Over another stair's well, the well says what floor there is (below), and this one only what it leaves of it.
        const well = flights?.stacked?.map(({ room }) => plan.stairs.find((stair) => stair.name === room)!).find((stair) => overlaps(stair, taker));
        if (well && (taker.type === "ROOM" || taker.type === "VOID" || taker.type === "TERRACE") && !taker.half && layOutStair(well, []) && typeof claimOverStair(well, taker, { grid: lines, wall: defaults.innerThickness / 2, up: flights!.name }) === "string") continue;
        if (flights && taker.type === "ROOM" && !taker.half && layOutStair(flights, [])) {
          const claim = claimUnderStair(flights, taker, { grid: lines, inset: insideAt });
          if (typeof claim !== "string") flights.under = [...flights.under ?? [], claim];
          else report(diagnostics, "ROOM_OVERLAP", claim, spaces[other]!.location);
          continue;
        }
        // A void may run on up the floor inside both of two stairs, one over the other.
        if (flights && well && taker.type === "VOID" && layOutStair(flights, [])) {
          const claim = claimOverStair(flights, taker, { grid: lines, wall: defaults.innerThickness / 2, up: well.name });
          if (typeof claim !== "string") flights.under = [...flights.under ?? [], claim];
          else report(diagnostics, "ROOM_OVERLAP", claim, taker.location);
          continue;
        }
        const stairwell = [spaces[index]!, spaces[other]!].find((space) => space.stair?.part === "TOP");
        const over = stairwell === spaces[index] ? spaces[other]! : spaces[index]!;
        if (stairwell && (over.type === "ROOM" || over.type === "VOID" || over.type === "TERRACE") && !over.half && layOutStair(stairwell, [])) {
          const up = stairwell.stacked?.find(({ room }) => overlaps(plan.stairs.find((stair) => stair.name === room && stair !== stairwell)!, over))?.room;
          const claim = claimOverStair(stairwell, over, { grid: lines, wall: defaults.innerThickness / 2, ...(up !== undefined ? { up } : {}) });
          if (typeof claim !== "string") stairwell.given = [...stairwell.given ?? [], claim];
          else report(diagnostics, "ROOM_OVERLAP", claim, over.location);
          continue;
        }
        const half = [spaces[other]!, spaces[index]!].find((space) => space.half);
        const why = stairwell
          ? ` ${stairwell.name} rises from ${stairwell.stair!.from} through X=${rangeLabel(lines, "X", stairwell.x)} Y=${rangeLabel(lines, "Y", stairwell.y)}, so those cells stay free on ${stairwell.stair!.to}.`
          : half
          ? ` ${half.name} is HALF=${half.half} of X=${rangeLabel(lines, "X", half.x)} Y=${rangeLabel(lines, "Y", half.y)}: only a room with HALF=${otherHalf(half.half!)} and the same X and Y may share that rectangle.`
          : "";
        report(diagnostics, "ROOM_OVERLAP", `${spaces[index]!.name} and ${spaces[other]!.name} overlap.${why}`, spaces[other]!.location);
      }
    }
  }

  const parentByChild = new Map<string, string>();
  const childrenByParent = new Map<string, string[]>();
  for (const room of spaces) {
    const seen = new Set<string>();
    for (const childName of room.merge) {
      if (seen.has(childName)) {
        report(diagnostics, "DUPLICATE_MERGE", `${room.name} merges ${childName} more than once.`, room.location);
        continue;
      }
      seen.add(childName);
      const child = spaceByName.get(childName);
      if (!child) {
        if (!wrongStorey(childName, room.location)) report(diagnostics, "UNKNOWN_MERGE", `${room.name} merges unknown room ${childName}.${didYouMean(childName, spaceByName.keys())}`, room.location);
        continue;
      }
      if (room.type === "STAIR" || room.type === "VOID" || child.type === "STAIR" || child.type === "VOID") {
        report(diagnostics, "INVALID_MERGE_TYPE", `Stairs and voids cannot be merged: ${room.name} merges ${child.name}. Connect them with an OPENING instead.`, room.location);
        continue;
      }
      if (child.name === room.name) {
        report(diagnostics, "SELF_MERGE", `${room.name} cannot merge itself.`, room.location);
        continue;
      }
      if (child.type !== room.type) {
        report(diagnostics, "INVALID_MERGE_TYPE", `${room.name} and ${child.name} must both be rooms or both be terraces.`, room.location);
        continue;
      }
      // A member without a TYPE is part of its parent's garden (below).
      if (child.terraceType !== room.terraceType && !(room.terraceType === "GARDEN" && !child.terraceType)) {
        report(diagnostics, "INVALID_MERGE_TYPE", child.terraceType === "GARDEN"
          ? `${room.name} merges ${child.name}, which is a garden, and merged terraces are one ground. Write TYPE=GARDEN on ${room.name} to make all of it garden, or take ${child.name} out of ${room.name}'s MERGE: two terraces side by side lie open to each other as they are.`
          : `${room.name} and ${child.name} must both be carports or both be open terraces. Join a carport to a terrace with an OPENING instead.`, room.location);
        continue;
      }
      const previousParent = parentByChild.get(childName);
      if (previousParent && previousParent !== room.name) {
        report(diagnostics, "MULTIPLE_MERGE_PARENTS", `${childName} is already merged by ${previousParent}.`, room.location);
        continue;
      }
      parentByChild.set(childName, room.name);
      const children = childrenByParent.get(room.name) ?? [];
      children.push(childName);
      childrenByParent.set(room.name, children);
    }
  }

  const rootCache = new Map<string, string>();
  const cyclic = new Set<string>();
  const rootFor = (name: string, trail: string[] = []): string => {
    const cached = rootCache.get(name);
    if (cached) return cached;
    const cycleStart = trail.indexOf(name);
    if (cycleStart >= 0) {
      for (const cyclicName of trail.slice(cycleStart)) cyclic.add(cyclicName);
      return name;
    }
    const parent = parentByChild.get(name);
    const root = parent ? rootFor(parent, [...trail, name]) : name;
    rootCache.set(name, root);
    return root;
  };
  for (const room of spaces) room.compound = rootFor(room.name);
  for (const room of spaces) if (room.type === "TERRACE" && spaceByName.get(room.compound)?.terraceType === "GARDEN") room.terraceType = "GARDEN";
  for (const name of cyclic) {
    const room = spaceByName.get(name);
    if (room) report(diagnostics, "MERGE_CYCLE", `Room merge cycle includes ${name}.`, room.location);
  }

  const holds = (room: ResolvedRoom, xIndex: number, yIndex: number): boolean =>
    room.x[0] <= xIndex && room.x[1] > xIndex && room.y[0] <= yIndex && room.y[1] > yIndex;
  const wellAt = (xIndex: number, yIndex: number): ResolvedRoom | undefined =>
    spaces.find((room) => room.stacked && room.stair!.part === "TOP" && holds(room, xIndex, yIndex) && !givenUp(room, xIndex, yIndex));
  // The stair that goes up from a cell where another one arrives.
  const stairOverWell = (xIndex: number, yIndex: number): ResolvedRoom | undefined =>
    wellAt(xIndex, yIndex) && spaces.find((room) => room.stacked && room.stair!.part === "BOTTOM" && holds(room, xIndex, yIndex));
  // The space in a cell that meets the side of the cell facing the one asking. In a rectangle split by a diagonal that
  // is the half whose leg that side is, or none when that half is outside.
  const spaceAtCell = (xIndex: number, yIndex: number, facing: WallSide): ResolvedRoom | undefined => {
    if (xIndex < 0 || yIndex < 0 || xIndex >= countX || yIndex >= countY) return undefined;
    // Under a stair's higher flights the floor is the room's that takes it, not the stair's.
    const first = spaces.find((room) => holds(room, xIndex, yIndex) && !givenUp(room, xIndex, yIndex));
    // Of a stair over a stair, the well of the one that arrives here.
    const found = first?.stacked && first.stair!.part === "BOTTOM" ? wellAt(xIndex, yIndex) ?? first : first;
    if (!found?.half) return found;
    return spaces.find((room) => room.half && halfLegs(room.half).includes(facing) && holds(room, xIndex, yIndex));
  };
  /** Two cells inside one rectangle split by a diagonal: no wall on the grid line between them. */
  const oneSplit = (a: [number, number], b: [number, number]): boolean =>
    spaces.some((room) => room.half && holds(room, ...a) && holds(room, ...b));
  const sameCompound = (a: ResolvedRoom | undefined, b: ResolvedRoom | undefined): boolean => Boolean(a && b && a.compound === b.compound);
  /** Whether a room runs on into a cell: it is its own compound's there, or for a stair over or under another one, its own. */
  const joins = (room: ResolvedRoom, xIndex: number, yIndex: number, facing: WallSide): boolean =>
    sameCompound(room, spaceAtCell(xIndex, yIndex, facing)) || Boolean(room.stacked && holds(room, xIndex, yIndex) && !givenUp(room, xIndex, yIndex));
  const opposite = (side: WallSide): WallSide => side === "TOP" ? "BOTTOM" : side === "BOTTOM" ? "TOP" : side === "LEFT" ? "RIGHT" : "LEFT";

  // A half room's floor: its triangle less the inside of each wall round it, as for a rectangle. A leg counts as open
  // only when the rest of its compound lies along all of it. The diagonal's inner face, between the legs' faces, is
  // where OFFSET runs along Room_DIAGONAL.
  interface HalfFloor {
    /** The right-angle corner, then the diagonal face's ends on the LEFT/RIGHT leg and on the TOP/BOTTOM leg. */
    floor: [Point, Point, Point];
    /** The space across the diagonal, if any, and whether a wall stands there (none inside one compound). */
    across?: ResolvedRoom;
    wall: boolean;
    /** Unit vector from the diagonal into the room, and how far its inner face is from the grid diagonal. */
    inward: Point;
    inset: number;
  }
  const halfFloors = new Map<string, HalfFloor>();
  const legOpen = (room: ResolvedRoom, side: WallSide): boolean => {
    const cells: Array<[number, number]> = [];
    if (side === "LEFT" || side === "RIGHT") {
      for (let yIndex = room.y[0]; yIndex < room.y[1]; yIndex += 1) cells.push([side === "LEFT" ? room.x[0] - 1 : room.x[1], yIndex]);
    } else {
      for (let xIndex = room.x[0]; xIndex < room.x[1]; xIndex += 1) cells.push([xIndex, side === "BOTTOM" ? room.y[0] - 1 : room.y[1]]);
    }
    return cells.every(([xIndex, yIndex]) => joins(room, xIndex, yIndex, opposite(side)));
  };
  const halfFloor = (room: ResolvedRoom): HalfFloor => {
    const known = halfFloors.get(room.name);
    if (known) return known;
    const [vertical, horizontal] = halfLegs(room.half!);
    const across = spaces.find((other) => other.half === otherHalf(room.half!) && sameRectangle(room, other));
    const wall = !sameCompound(room, across);
    const [corner, a, b] = halfTriangle(room.bounds, room.half!) as [Point, Point, Point];
    const xInset = legOpen(room, horizontal) ? 0 : insideAt("X", horizontal === "LEFT" ? room.x[0] : room.x[1]);
    const yInset = legOpen(room, vertical) ? 0 : insideAt("Y", vertical === "BOTTOM" ? room.y[0] : room.y[1]);
    const inset = wall ? defaults.innerThickness / 2 : 0;
    const c = { x: corner.x + (horizontal === "LEFT" ? xInset : -xInset), y: corner.y + (vertical === "BOTTOM" ? yInset : -yInset) };
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    const along = { x: (b.x - a.x) / span, y: (b.y - a.y) / span };
    const normal = { x: -along.y, y: along.x };
    const inward = normal.x * (corner.x - a.x) + normal.y * (corner.y - a.y) > 0 ? normal : { x: -normal.x, y: -normal.y };
    const face = { x: a.x + inward.x * inset, y: a.y + inward.y * inset };
    const atX = (value: number): Point => ({ x: value, y: face.y + along.y * (value - face.x) / along.x });
    const atY = (value: number): Point => ({ x: face.x + along.x * (value - face.y) / along.y, y: value });
    const result: HalfFloor = { floor: [c, atX(c.x), atY(c.y)], across, wall, inward, inset };
    halfFloors.set(room.name, result);
    return result;
  };
  /** The usable stretch of a half room's diagonal on the grid diagonal, from its low-X end. Undefined without a wall. */
  const diagonalFace = (room: ResolvedRoom): { start: Point; along: Point; length: number; inward: Point; room: ResolvedRoom } | undefined => {
    const half = halfFloor(room);
    if (!half.wall) return undefined;
    const ends = [half.floor[1], half.floor[2]].sort((p, q) => p.x - q.x)
      .map((point) => ({ x: point.x - half.inward.x * half.inset, y: point.y - half.inward.y * half.inset }));
    const [start, end] = ends as [Point, Point];
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    return { start, along: { x: (end.x - start.x) / length, y: (end.y - start.y) / length }, length, inward: half.inward, room };
  };
  // The ground of each terrace and carport: past its grid lines as far as the outer walls reach past theirs, up to
  // the building's outer faces.
  const outsideOf = (axis: "X" | "Y", index: number): number => outsideAt(axis, index);
  const terraces = spaces.filter((space) => space.type === "TERRACE");
  const rangeOf = ([low, high]: readonly [number, number]): number[] => Array.from({ length: high - low }, (_, at) => low + at);
  // Of a stair with a terrace over its first steps, the cells it keeps.
  const housed: OutlineIndoor[] = spaces.filter(indoor).flatMap((space) => space.given?.some(({ room }) => terraces.some(({ name }) => name === room))
    ? rangeOf(space.x).flatMap((i) => rangeOf(space.y).filter((j) => !givenUp(space, i, j)).map((j) => ({ i: [i, i + 1] as [number, number], j: [j, j + 1] as [number, number] })))
    : [{
      i: space.x,
      j: space.y,
      ...(space.half ? { legs: halfLegs(space.half), triangle: halfTriangle(space.bounds, space.half) } : {})
    }]);
  const grounds = outlines({
    x,
    y,
    outside: outsideOf,
    indoor: housed,
    items: terraces.map((space) => ({ i: space.x, j: space.y, compound: space.compound })),
    walkways: spaces.filter(s => s.stair?.outside).map(s => ({ i: s.x, j: s.y }))
  });
  terraces.forEach((space, index) => { space.outline = grounds[index]!; });
  // What the building itself stands on, for the plot it is put on.
  const grownBox = ({ x: [i0, i1], y: [j0, j1] }: { x: readonly [number, number]; y: readonly [number, number] }): Box => ({
    minX: x[i0]! - outsideOf("X", i0), maxX: x[i1]! + outsideOf("X", i1), minY: y[j0]! - outsideOf("Y", j0), maxY: y[j1]! + outsideOf("Y", j1)
  });
  recordGround(grid, {
    boxes: housed.filter((space) => !space.triangle).map((space) => grownBox({ x: space.i, y: space.j })),
    cut: spaces.filter((space) => space.half && space.type !== "TERRACE").map((space) => halfGround(space.bounds, space.half!, grownBox(space), defaults.outerThickness - defaults.innerThickness / 2))
  });

  const ownAreas = new Map<string, number>();
  const invalidInterior = new Set<string>();

  /** The grid lines of the walls on either side of a cell's floor, through the cells open to it, when the walls fill all of it. */
  const tightRun = (room: ResolvedRoom, xIndex: number, yIndex: number): { axis: "X" | "Y"; low: number; high: number; walls: number } | undefined => {
    if (room.type === "TERRACE") return undefined;
    for (const axis of ["X", "Y"] as const) {
      const [lines, cell, before, after] = axis === "X" ? [x, xIndex, "RIGHT", "LEFT"] as const : [y, yIndex, "TOP", "BOTTOM"] as const;
      const open = (at: number, facing: WallSide): boolean => axis === "X" ? joins(room, at, yIndex, facing) : joins(room, xIndex, at, facing);
      let low = cell;
      let high = cell + 1;
      while (open(low - 1, before)) low -= 1;
      while (open(high, after)) high += 1;
      const walls = insideAt(axis, low) + insideAt(axis, high);
      if (lines[high]! - lines[low]! <= walls) return { axis, low, high, walls };
    }
    return undefined;
  };
  const noFloor = (room: ResolvedRoom, { axis, low, high, walls }: { axis: "X" | "Y"; low: number; high: number; walls: number }): string => {
    const lines = axis === "X" ? x : y;
    const line = (index: number): string => `${lineLabel(grid, axis, index)} at ${mmText(lines[index]!)}`;
    return `${room.name} has no floor between ${axis} line ${line(low)} and ${axis} line ${line(high)}: they are ${mmText(lines[high]! - lines[low]!)} apart, and the walls take ${mmText(walls)} between them. Put the two lines more than ${mmText(walls)} apart.`;
  };

  for (const room of spaces) {
    if (room.half) {
      const { floor: [c, onX, onY] } = halfFloor(room);
      // The floor keeps the triangle's shape only while its corner stays on the corner's side of the diagonal face.
      const area = ((onX.x - c.x) * (onY.y - c.y) - (onY.x - c.x) * (onX.y - c.y)) / 2;
      // The grid triangle in the same order: its corner, then its diagonal's end on the corner's X.
      const [k, a, b] = halfTriangle(room.bounds, room.half) as [Point, Point, Point];
      const [p, q] = a.x === k.x ? [a, b] : [b, a];
      const orientation = Math.sign((p.x - k.x) * (q.y - k.y) - (q.x - k.x) * (p.y - k.y));
      if (area * orientation <= 0) {
        report(diagnostics, "INVALID_ROOM_INTERIOR", `${room.name} has no positive interior dimensions after wall thickness is applied.`, room.location);
        ownAreas.set(room.name, 0);
        continue;
      }
      ownAreas.set(room.name, Math.abs(area));
      if (room.merge.length === 0) room.innerDimensions = [Math.abs(onY.x - c.x), Math.abs(onX.y - c.y)];
      continue;
    }
    let area = 0;
    for (let xIndex = room.x[0]; xIndex < room.x[1]; xIndex += 1) {
      for (let yIndex = room.y[0]; yIndex < room.y[1]; yIndex += 1) {
        if (givenUp(room, xIndex, yIndex)) continue;
        const leftOpen = joins(room, xIndex - 1, yIndex, "RIGHT");
        const rightOpen = joins(room, xIndex + 1, yIndex, "LEFT");
        const southOpen = joins(room, xIndex, yIndex - 1, "TOP");
        const northOpen = joins(room, xIndex, yIndex + 1, "BOTTOM");
        const inset = (open: boolean, amount: number): number => room.type === "TERRACE" || open ? 0 : amount;
        const width = x[xIndex + 1]! - x[xIndex]!
          - inset(leftOpen, insideAt("X", xIndex)) - inset(rightOpen, insideAt("X", xIndex + 1));
        const depth = y[yIndex + 1]! - y[yIndex]!
          - inset(southOpen, insideAt("Y", yIndex)) - inset(northOpen, insideAt("Y", yIndex + 1));
        // A wall may be thicker than the cell beside it, when the next grid line of the room is close: what it takes past
        // that line comes off the next cell, which the negative width does. Only the floor from wall to wall must be there.
        const tight = tightRun(room, xIndex, yIndex);
        if (tight) {
          // A strip of a stair beside the wall of a room that takes the rest of it.
          if (takenCells(room).length > 0) continue;
          if (!invalidInterior.has(room.name)) {
            report(diagnostics, "INVALID_ROOM_INTERIOR", noFloor(room, tight), room.location);
            invalidInterior.add(room.name);
          }
        } else {
          area += width < 0 && depth < 0 ? -width * depth : width * depth;
        }
      }
    }
    // A merge member all inside the wall beside it has no floor of its own.
    if (area <= 0 && room.type !== "TERRACE" && !invalidInterior.has(room.name)) {
      const across = room.bounds.maxX - room.bounds.minX <= room.bounds.maxY - room.bounds.minY ? "X" : "Y";
      const [low, high] = across === "X" ? room.x : room.y;
      report(diagnostics, "INVALID_ROOM_INTERIOR", noFloor(room, { axis: across, low, high, walls: Math.max(insideAt(across, low), insideAt(across, high)) }), room.location);
      invalidInterior.add(room.name);
    }
    ownAreas.set(room.name, room.type === "TERRACE" && room.outline ? room.outline.area : area);

    if (room.merge.length === 0) {
      const sideFullyOpen = (side: WallSide): boolean => {
        if (side === "LEFT" || side === "RIGHT") {
          const xIndex = side === "LEFT" ? room.x[0] - 1 : room.x[1];
          for (let yIndex = room.y[0]; yIndex < room.y[1]; yIndex += 1) {
            if (!joins(room, xIndex, yIndex, opposite(side))) return false;
          }
        } else {
          const yIndex = side === "BOTTOM" ? room.y[0] - 1 : room.y[1];
          for (let xIndex = room.x[0]; xIndex < room.x[1]; xIndex += 1) {
            if (!joins(room, xIndex, yIndex, opposite(side))) return false;
          }
        }
        return true;
      };
      const west = sideFullyOpen("LEFT") ? 0 : insideAt("X", room.x[0]);
      const east = sideFullyOpen("RIGHT") ? 0 : insideAt("X", room.x[1]);
      const south = sideFullyOpen("BOTTOM") ? 0 : insideAt("Y", room.y[0]);
      const north = sideFullyOpen("TOP") ? 0 : insideAt("Y", room.y[1]);
      room.innerDimensions = room.type === "TERRACE"
        ? room.outline
          ? [room.outline.bounds.maxX - room.outline.bounds.minX, room.outline.bounds.maxY - room.outline.bounds.minY]
          : [room.bounds.maxX - room.bounds.minX, room.bounds.maxY - room.bounds.minY]
        : [room.bounds.maxX - room.bounds.minX - west - east, room.bounds.maxY - room.bounds.minY - south - north];
    }
  }

  const aggregateArea = (name: string, visited = new Set<string>()): number => {
    if (visited.has(name)) return 0;
    visited.add(name);
    let area = ownAreas.get(name) ?? 0;
    for (const child of childrenByParent.get(name) ?? []) area += aggregateArea(child, visited);
    return area;
  };
  for (const room of spaces) room.area = aggregateArea(room.name);

  for (const room of spaces) if (room.stair && !invalidInterior.has(room.name)) layOutStair(room, diagnostics);
  for (const room of spaces) if (room.given || room.stacked && room.stair!.part === "TOP") room.stair!.floor = keptFloor(room, defaults.innerThickness / 2);

  const makeWall = (
    a: ResolvedRoom | undefined,
    b: ResolvedRoom | undefined,
    start: Point,
    end: Point,
    bearing: boolean,
    interiorSide?: "LEFT" | "RIGHT",
    // The stairs that go up from these cells over the well of another.
    [upA, upB]: readonly [ResolvedRoom | undefined, ResolvedRoom | undefined] = [undefined, undefined]
  ): ResolvedWall | null => {
    if (!a && !b) return null;
    if (sameCompound(a, b)) return null;
    // Nor does one stand across a stair that is over another one's well in part.
    if (upA && (upA === b || upA === upB) || upB && upB === a) return null;
    // A void on the floor a stair leaves free and the stairwell beside it are one hole.
    const well = a?.stair?.part === "TOP" ? a : b?.stair?.part === "TOP" ? b : undefined;
    if (well && (a?.type === "VOID" || b?.type === "VOID") && stairBeside(well, { start, end }) === "STEPS") return null;
    const rooms = [a?.name, b?.name].filter((name): name is string => name !== undefined);
    const aRoom = indoor(a);
    const bRoom = indoor(b);
    const type = aRoom && bRoom ? "INNER" : aRoom || bRoom ? "OUTER" : "TERRACE";
    const thickness = type === "INNER"
      ? bearing ? defaults.bearingThickness : defaults.innerThickness
      : type === "OUTER" ? defaults.outerThickness : 0;
    const inside = type === "OUTER" ? (bearing ? defaults.bearingThickness : defaults.innerThickness) / 2 : thickness / 2;
    return {
      start,
      end,
      type,
      bearing,
      thickness,
      inside,
      outside: type === "OUTER" ? thickness - inside : thickness / 2,
      interiorSide: type === "OUTER" ? interiorSide : undefined,
      rooms,
      ...(upA || upB ? { stacked: { ...(upA ? { [a!.name]: upA.name } : {}), ...(upB ? { [b!.name]: upB.name } : {}) } } : {})
    };
  };

  for (let xIndex = 0; xIndex <= countX; xIndex += 1) {
    for (let yIndex = 0; yIndex < countY; yIndex += 1) {
      if (oneSplit([xIndex - 1, yIndex], [xIndex, yIndex])) continue;
      const west = spaceAtCell(xIndex - 1, yIndex, "RIGHT");
      const east = spaceAtCell(xIndex, yIndex, "LEFT");
      const interiorSide = indoor(west) ? "LEFT" : indoor(east) ? "RIGHT" : undefined;
      const wall = makeWall(
        west,
        east,
        { x: x[xIndex]!, y: y[yIndex]! },
        { x: x[xIndex]!, y: y[yIndex + 1]! },
        bearingX.has(xIndex),
        interiorSide,
        [stairOverWell(xIndex - 1, yIndex), stairOverWell(xIndex, yIndex)]
      );
      if (wall) plan.walls.push(wall);
    }
  }
  for (let yIndex = 0; yIndex <= countY; yIndex += 1) {
    for (let xIndex = 0; xIndex < countX; xIndex += 1) {
      if (oneSplit([xIndex, yIndex - 1], [xIndex, yIndex])) continue;
      const south = spaceAtCell(xIndex, yIndex - 1, "TOP");
      const north = spaceAtCell(xIndex, yIndex, "BOTTOM");
      const interiorSide = indoor(north) ? "LEFT" : indoor(south) ? "RIGHT" : undefined;
      const wall = makeWall(
        south,
        north,
        { x: x[xIndex]!, y: y[yIndex]! },
        { x: x[xIndex + 1]!, y: y[yIndex]! },
        bearingY.has(yIndex),
        interiorSide,
        [stairOverWell(xIndex, yIndex - 1), stairOverWell(xIndex, yIndex)]
      );
      if (wall) plan.walls.push(wall);
    }
  }
  // Diagonals, never bearing: between the two halves of a rectangle, or a half and the outside. Each runs from its low-X end.
  for (const room of spaces) {
    if (!room.half) continue;
    const { across } = halfFloor(room);
    if (across && spaces.indexOf(across) < spaces.indexOf(room)) continue;
    const [start, end] = diagonalEnds(room.bounds, room.half);
    // The left of the diagonal, seen from its low-X end, is above it.
    const interiorSide = halfLegs(room.half)[0] === "TOP" ? "LEFT" : "RIGHT";
    const wall = makeWall(room, across, start, end, false, interiorSide);
    if (wall) plan.walls.push(wall);
  }

  /**
   * The outer edge on the stretch of a grid line beside cell row (or column) `along`: an outer wall, whatever is
   * outside it, or the open side of a terrace. `side` is +1 when its outer side faces the high end of the axis, and
   * `reach` how far its outer face is past the grid line. Undefined for an inner wall, two terraces, or no edge.
   */
  const outerEdge = (axis: "X" | "Y", line: number, along: number): { side: number; reach: number } | undefined => {
    const before: [number, number] = axis === "X" ? [line - 1, along] : [along, line - 1];
    const after: [number, number] = axis === "X" ? [line, along] : [along, line];
    if (oneSplit(before, after)) return undefined;
    const low = spaceAtCell(...before, axis === "X" ? "RIGHT" : "TOP");
    const high = spaceAtCell(...after, axis === "X" ? "LEFT" : "BOTTOM");
    if (indoor(low) || indoor(high)) return indoor(low) && indoor(high) ? undefined : { side: indoor(low) ? 1 : -1, reach: outsideAt(axis, line) };
    if (Boolean(low) === Boolean(high)) return undefined;
    // A terrace's ground: on the grid line at a half room's rectangle.
    const side = low ? 1 : -1;
    const [i, j] = low ? after : before;
    const meets = spaces.some((space) => space.half && holds(space, i, j));
    return { side, reach: meets ? 0 : Math.max(0, outsideOf(axis, line)) };
  };
  /**
   * Where a column `size` across stands on this axis. On an outer edge its outer face lines up with the edge's, as an
   * outer wall's does; elsewhere it is centred on the grid line, as an inner wall is. The edge may run from the
   * crossing either way; edges that face opposite ways (two rooms corner to corner) leave it centred.
   */
  const columnCentre = (axis: "X" | "Y", line: number, crossing: number, size: number): number => {
    const at = (axis === "X" ? x : y)[line]!;
    const edges = [outerEdge(axis, line, crossing - 1), outerEdge(axis, line, crossing)].filter((edge) => edge !== undefined);
    const side = edges[0]?.side;
    if (side === undefined || edges.some((edge) => edge.side !== side)) return at;
    return at + side * (Math.max(...edges.map((edge) => edge.reach)) - size / 2);
  };

  // COLUMN: where two grid lines cross, one of them bearing.
  const columns: ResolvedColumn[] = [];
  for (const definition of document.definitions) {
    if (definition.kind !== "column") continue;
    const problems = diagnostics.length;
    const xIndex = gridIndex(definition.x, "X", "COLUMN X", definition.location);
    const yIndex = gridIndex(definition.y, "Y", "COLUMN Y", definition.location);
    const width = definition.width ? length(definition.width, "COLUMN WIDTH", diagnostics) : COLUMN_SIZE;
    const depth = definition.depth ? length(definition.depth, "COLUMN DEPTH", diagnostics) : width;
    if (diagnostics.length > problems) continue;
    const at = { x: x[xIndex]!, y: y[yIndex]! };
    const twin = columns.find((column) => column.x === xIndex && column.y === yIndex);
    if (twin) {
      report(diagnostics, "DUPLICATE_COLUMN", `A COLUMN already stands at X=${lineLabel(lines, "X", xIndex)} Y=${lineLabel(lines, "Y", yIndex)}, on line ${twin.location.line}. Remove one of them.`, definition.location);
      continue;
    }
    if (!bearingX.has(xIndex) && !bearingY.has(yIndex)) {
      const metres = (value: number): string => `${Number((value / 1000).toFixed(3))}m`;
      const [xAt, yAt] = [lineLabel(lines, "X", xIndex), lineLabel(lines, "Y", yIndex)];
      report(
        diagnostics,
        "COLUMN_NOT_ON_BEARING_LINE",
        `COLUMN X=${xAt} Y=${yAt} stands where X line ${xAt} (${metres(at.x)}) crosses Y line ${yAt} (${metres(at.y)}), and neither line is in BEARING. A column carries a bearing line: add BEARING X=[${xAt}] or BEARING Y=[${yAt}]${context.storey === undefined ? "" : " to the plan, outside its storeys"}.`,
        definition.location
      );
      continue;
    }
    const centre = { x: columnCentre("X", xIndex, yIndex, width), y: columnCentre("Y", yIndex, xIndex, depth) };
    columns.push({ x: xIndex, y: yIndex, at, centre, width, depth, ...(definition.shape ? { shape: definition.shape } : {}), outline: columnOutline(centre, width, depth, definition.shape === "ROUND"), location: definition.location });
  }
  if (columns.length > 0) plan.columns = columns;

  // ROOF OVER: a roof over a terrace (a veranda, a covered patio, a porch) or a carport, on posts like a carport's.
  const roofsOver = new Map<string, { definition: RoofDefinition; type: RoofType; pitch: number; overhang: number }>();
  for (const definition of document.definitions) {
    if (definition.kind !== "roof" || definition.over === undefined) continue;
    const name = definition.over;
    const space = spaceByName.get(name);
    if (!space || space.type !== "TERRACE") {
      if (!space && wrongStorey(name, definition.location)) continue;
      const terraces = spaces.filter((candidate) => candidate.type === "TERRACE").map((candidate) => candidate.name);
      const what = space
        ? `${name} is a ${space.type === "ROOM" ? "room" : space.type.toLowerCase()}, and a room's roof is its storey's ROOF line.`
        : `there is no terrace ${name} here.${didYouMean(name, terraces)}`;
      report(diagnostics, "UNKNOWN_ROOF_TERRACE", `ROOF OVER=${name}: OVER names the TERRACE the roof covers, and ${what}${terraces.length > 0 ? ` Terraces: ${terraces.join(", ")}.` : " Add the TERRACE first."}`, definition.location);
      continue;
    }
    const root = space.compound;
    const before = roofsOver.get(root);
    if (before) {
      report(diagnostics, "DUPLICATE_ROOF", `${root} already has a ROOF on line ${before.definition.location.line}: one ROOF covers a terrace and every terrace merged with it. Remove this one, or merge the two.`, definition.location);
      continue;
    }
    const type = definition.type ?? TERRACE_ROOF_TYPE;
    const pitch = definition.pitch?.value ?? defaultPitch(type);
    if (definition.pitch && (pitch < ROOF_PITCH_MIN || pitch > ROOF_PITCH_MAX)) {
      report(diagnostics, "ROOF_PITCH_RANGE", `ROOF PITCH=${definition.pitch.raw} is outside ${ROOF_PITCH_MIN} to ${ROOF_PITCH_MAX} degrees. Write PITCH=${Math.min(ROOF_PITCH_MAX, Math.max(ROOF_PITCH_MIN, Math.round(pitch)))}${pitch < ROOF_PITCH_MIN ? ", or TYPE=FLAT for a flat roof" : ""}.`, definition.location);
    }
    const overhang = definition.overhang ? length(definition.overhang, "ROOF OVERHANG", diagnostics, true) : type === "FLAT" ? 0 : TERRACE_ROOF_OVERHANG;
    if (overhang > ROOF_OVERHANG_MAX) {
      report(diagnostics, "ROOF_OVERHANG_RANGE", `ROOF OVERHANG=${definition.overhang!.raw} is more than ${mmText(ROOF_OVERHANG_MAX)}: a roof over a ${space.terraceType === "CARPORT" ? "carport" : "terrace"} reaches at most ${ROOF_OVERHANG_MAX / 1000}m past its ground. Write OVERHANG=${mmText(ROOF_OVERHANG_MAX)} or less, or make the ${space.terraceType === "CARPORT" ? "CARPORT" : "TERRACE"} larger.`, definition.location);
    }
    roofsOver.set(root, { definition, type, pitch, overhang });
  }
  // ROOF COVERS: the storey's own roof carried on over terraces. It stands on columns and posts there as a ROOF OVER
  // does. Whether each touches the rooms it covers needs the roof's shape: see checkRoofs().
  const houseRoof = document.definitions.find((definition): definition is RoofDefinition => definition.kind === "roof" && definition.over === undefined);
  const joined = new Map<string, string>();
  for (const name of houseRoof?.covers ?? []) {
    const location = houseRoof!.location;
    const space = spaceByName.get(name);
    if (!space || space.type !== "TERRACE") {
      const storey = space ? undefined : elsewhere(name);
      if (storey) {
        report(diagnostics, "WRONG_STOREY", `ROOF COVERS names ${name}, which is on storey ${storey}, not ${context.storey}. A storey's roof covers its own terraces: name ${name} in the COVERS of the ROOF in STOREY NAME=${storey}.`, location);
        continue;
      }
      const terraces = spaces.filter((candidate) => candidate.type === "TERRACE").map((candidate) => candidate.name);
      const what = space
        ? `${name} is a ${space.type === "ROOM" ? "room" : space.type.toLowerCase()}, which this roof covers already. Take it out of COVERS.`
        : `there is no terrace ${name} here.${didYouMean(name, terraces)}${terraces.length > 0 ? "" : " Add the TERRACE first."}`;
      report(diagnostics, "UNKNOWN_ROOF_TERRACE", `ROOF COVERS names ${name}. COVERS lists terraces, and ${what}${!space && terraces.length > 0 ? ` Terraces: ${terraces.join(", ")}.` : ""}`, location);
      continue;
    }
    const root = space.compound;
    const twin = joined.get(root);
    if (twin !== undefined) {
      report(diagnostics, "DUPLICATE_NAME", twin === name
        ? `ROOF COVERS names ${name} twice. Remove one.`
        : `ROOF COVERS names ${twin} and ${name}, which are merged: one of them covers both. Remove ${name}.`, location);
      continue;
    }
    const own = roofsOver.get(root);
    if (own) {
      report(diagnostics, "DUPLICATE_ROOF", `${root} has two roofs: the house's (COVERS on line ${location.line}) and one of its own (ROOF OVER on line ${own.definition.location.line}). Remove the ROOF with OVER to put it under the house's roof, or take ${name} out of COVERS.`, location);
      continue;
    }
    joined.set(root, name);
  }
  // A sloping roof of its own overhangs its ground, but not where it meets another covered terrace: the two would run into
  // each other, so there it ends at its ground unless OVERHANG is written.
  const groundOf = (root: string): ResolvedRoom[] => spaces.filter((space) => space.compound === root);
  const coveredRoots = [...new Set(spaces.filter((space) => space.type === "TERRACE" && (roofsOver.has(space.compound) || joined.has(space.compound) || spaceByName.get(space.compound)?.terraceType === "CARPORT")).map((space) => space.compound))];
  for (const [root, cover] of roofsOver) {
    if (!cover.definition.overhang && coveredRoots.some((other) => other !== root && groundsMeet(groundOf(root), groundOf(other)))) cover.overhang = 0;
  }
  // A carport's roof, and a covered terrace's, stands on the plan's columns along its open edges, and on posts of its own.
  const framed: Array<FramedRoof & { root: ResolvedRoom }> = [];
  const houseType = houseRoof?.type ?? "HIP";
  const house = {
    type: houseType,
    pitch: houseType === "FLAT" ? 0 : houseRoof?.pitch?.value ?? defaultPitch(houseType),
    overhang: houseRoof?.overhang ? length(houseRoof.overhang, "ROOF OVERHANG", [], true) : houseType === "FLAT" ? 0 : ROOF_OVERHANG
  };
  const standing = columns.map((column) => ({ column, reach: { x: outsideOf("X", column.x), y: outsideOf("Y", column.y) } }));
  for (const root of spaces) {
    if (root.type !== "TERRACE" || root.compound !== root.name) continue;
    const cover = roofsOver.get(root.name);
    const carport = root.terraceType === "CARPORT";
    const joins = joined.has(root.name);
    if (!carport && !cover && !joins) continue;
    const members = spaces.filter((space) => space.compound === root.name);
    const spacing = carport ? CARPORT_POST_SPACING : TERRACE_POST_SPACING;
    // Its posts are set below, with those of every other roof (frameRoofs).
    let shapes: TerraceRoofShape[] | undefined;
    const heightOver = (post: readonly Point[]): number => {
      const top = context.height ?? DEFAULT_STOREY_HEIGHT;
      // Under the house's own roof it stands up to the ceiling.
      if (joins) return top - SLAB_THICKNESS;
      shapes ??= terraceRoofShapes(root, members, { index: 0, floor: 0, top, above: context.above ? allSpaces(context.above) : [], house, outer: defaults.outerThickness });
      const middle = { x: (post[0]!.x + post[2]!.x) / 2, y: (post[0]!.y + post[2]!.y) / 2 };
      const shape = shapes.find(({ rings }) => insidePolygon(middle, rings[0]!)) ?? shapes[0];
      return shape ? terraceRoofHeight(shape, middle) : 0;
    };
    framed.push({ root, members, spacing, heightOver, carport });
    if (carport) root.carport = { posts: [], entry: 0 };
    if (joins) {
      root.roof = {
        joined: true,
        ...house,
        ...(houseType === "SHED" ? { down: houseRoof!.down ?? "BOTTOM" } : {}),
        posts: [],
        location: houseRoof!.location
      };
      continue;
    }
    const type = cover?.type ?? "FLAT";
    const roof: ResolvedTerraceRoof = { type, pitch: cover?.pitch ?? 0, overhang: cover?.overhang ?? 0, posts: [] };
    if (type === "SHED") {
      const written = cover!.definition.down;
      const down = written ?? awayFromHouse(members);
      if (!fallsToOpen(members, down)) {
        const open = (["BOTTOM", "TOP", "LEFT", "RIGHT"] as const).filter((side) => fallsToOpen(members, side));
        report(
          diagnostics,
          "ROOF_DOWN_TO_WALL",
          `ROOF OVER=${cover!.definition.over}${written ? ` DOWN=${written}` : ""} falls towards ${down}, and every edge of ${root.name} on that side is a wall of the house, which would take its rain. ${open.length > 0 ? `Write DOWN=${open[0]}, a side open to the air${open.length > 1 ? ` (open sides: ${open.join(", ")})` : ""}.` : "It has no open side to fall towards: write TYPE=FLAT."}`,
          cover!.definition.location
        );
      }
      roof.down = down;
    }
    if (cover) roof.location = cover.definition.location;
    root.roof = roof;
  }
  // Every roof on posts framed at once: where two meet at a small step, or in line, they share a post.
  const frameRoofs = (steps: readonly ResolvedSteps[] = [], walls: readonly (readonly Point[])[] = []): void => carportFrames(framed, standing, steps, walls).forEach((frame, index) => {
    const { root } = framed[index]!;
    if (root.carport) root.carport = frame;
    if (root.roof) root.roof.posts = frame.posts;
  });
  frameRoofs();

  const descendants = (name: string): ResolvedRoom[] => {
    const root = spaceByName.get(name);
    if (!root) return [];
    const members = new Set<string>([name]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const room of spaces) {
        if (members.has(room.name)) continue;
        const parent = parentByChild.get(room.name);
        if (parent && members.has(parent)) {
          members.add(room.name);
          changed = true;
        }
      }
    }
    return spaces.filter((room) => members.has(room.name));
  };

  // The side of a terrace an edge of its ground lies on: its ground is on the edge's left (outlines run anticlockwise).
  const edgeSide = (edge: OutlineEdge): WallSide => {
    if (Math.abs(edge.start.y - edge.end.y) <= EPSILON) return edge.end.x > edge.start.x ? "BOTTOM" : "TOP";
    return edge.end.y > edge.start.y ? "RIGHT" : "LEFT";
  };
  // The grid line an edge of a terrace's ground belongs to: the wall's line where it meets the building (it lies the
  // wall's outer part in from it), the line it grew past where it faces the open, the line itself elsewhere.
  const edgeLine = (edge: OutlineEdge, side: WallSide): number => {
    const horizontal = side === "BOTTOM" || side === "TOP";
    const lines = horizontal ? y : x;
    const fixed = horizontal ? edge.start.y : edge.start.x;
    // Out of the ground, away from the terrace: down for its BOTTOM, left for its LEFT.
    const out = side === "BOTTOM" || side === "LEFT" ? -1 : 1;
    const shift = (index: number): number => edge.beyond === "BUILDING" ? -out : edge.beyond === "OUTSIDE" ? out : 0;
    const found = lines.findIndex((line, index) => Math.abs(line + shift(index) * outsideOf(horizontal ? "Y" : "X", index) - fixed) <= EPSILON);
    return found >= 0 ? lines[found]! : fixed;
  };
  // How deep a terrace's ground runs in from one of its edges across the whole of the edge's span, mm.
  const groundDepth = (outline: ResolvedOutline, side: WallSide, fixed: number, start: number, end: number): number => {
    const horizontal = side === "BOTTOM" || side === "TOP";
    const inward = side === "BOTTOM" || side === "LEFT" ? 1 : -1;
    const boxes = outline.pieces.map((piece) => ({ minX: piece[0]!.x, minY: piece[0]!.y, maxX: piece[2]!.x, maxY: piece[2]!.y }));
    const covered = (deep: number): number => boxes.reduce((sum, box) => {
      const [a0, a1] = horizontal ? [box.minX, box.maxX] : [box.minY, box.maxY];
      const [d0, d1] = (horizontal ? [box.minY, box.maxY] : [box.minX, box.maxX]).map((value) => (value - fixed) * inward).sort((p, q) => p - q);
      return sum + Math.max(0, Math.min(a1, end) - Math.max(a0, start)) * Math.max(0, Math.min(d1!, deep) - Math.max(d0!, 0));
    }, 0);
    const depths = [...new Set(boxes.flatMap((box) => (horizontal ? [box.minY, box.maxY] : [box.minX, box.maxX]).map((value) => (value - fixed) * inward)))]
      .filter((deep) => deep > EPSILON).sort((p, q) => p - q);
    let deepest = 0;
    for (const deep of depths) {
      if (covered(deep) + 1 < (end - start) * deep) break;
      deepest = deep;
    }
    return deepest;
  };

  const segmentsFor = (members: ResolvedRoom[], side: WallSide): WallSegment[] => {
    const segments: WallSegment[] = [];
    const inset = (room: ResolvedRoom, open: boolean, amount: number): number => room.type === "TERRACE" || open ? 0 : amount;
    const push = (segment: WallSegment): void => {
      const previous = segments[segments.length - 1];
      if (previous && previous.room.name === segment.room.name
        && Math.abs(previous.end - segment.start) <= EPSILON
        && Math.abs(previous.fixed - segment.fixed) <= EPSILON
        && Math.abs(previous.centerFixed - segment.centerFixed) <= EPSILON) {
        previous.end = segment.end;
        previous.availableDepth = Math.min(previous.availableDepth, segment.availableDepth);
      } else {
        segments.push(segment);
      }
    };
    for (const room of members) {
      if (room.type === "TERRACE" && room.outline) {
        // A terrace's sides are the edges of its ground: past the grid line where it faces the open, at the wall's
        // outer face where it meets the building, on the grid line where it meets another terrace or a walkway.
        for (const edge of room.outline.edges) {
          if (edge.beyond === "MEMBER" || edgeSide(edge) !== side) continue;
          const horizontal = side === "BOTTOM" || side === "TOP";
          const fixed = horizontal ? edge.start.y : edge.start.x;
          const ends = horizontal ? [edge.start.x, edge.end.x] : [edge.start.y, edge.end.y];
          const [start, end] = [Math.min(...ends), Math.max(...ends)];
          push({ start, end, fixed, centerFixed: edgeLine(edge, side), room, availableDepth: groundDepth(room.outline, side, fixed, start, end) });
        }
        continue;
      }
      if (room.half) {
        // A leg runs from the corner to the diagonal, a piece for each cell it has a wall in. Its floor narrows toward
        // the diagonal, so furniture on it is always checked against the floor.
        if (!halfLegs(room.half).includes(side)) continue;
        const { floor: [corner, onX, onY] } = halfFloor(room);
        const horizontal = side === "BOTTOM" || side === "TOP";
        const ends = horizontal ? [corner.x, onY.x] : [corner.y, onX.y];
        const [low, high] = [Math.min(...ends), Math.max(...ends)];
        const lines = horizontal ? x : y;
        const [first, last] = horizontal ? room.x : room.y;
        for (let index = first; index < last; index += 1) {
          const neighbour = horizontal
            ? spaceAtCell(index, side === "BOTTOM" ? room.y[0] - 1 : room.y[1], opposite(side))
            : spaceAtCell(side === "LEFT" ? room.x[0] - 1 : room.x[1], index, opposite(side));
          const start = Math.max(low, lines[index]!);
          const end = Math.min(high, lines[index + 1]!);
          if (sameCompound(room, neighbour) || end - start <= EPSILON) continue;
          const centerFixed = side === "BOTTOM" ? room.bounds.minY : side === "TOP" ? room.bounds.maxY : side === "LEFT" ? room.bounds.minX : room.bounds.maxX;
          push({ start, end, fixed: horizontal ? corner.y : corner.x, centerFixed, room, availableDepth: 0 });
        }
        continue;
      }
      if (side === "BOTTOM" || side === "TOP") {
        const yIndex = side === "BOTTOM" ? room.y[0] : room.y[1] - 1;
        const neighborY = side === "BOTTOM" ? yIndex - 1 : yIndex + 1;
        for (let xIndex = room.x[0]; xIndex < room.x[1]; xIndex += 1) {
          if (givenUp(room, xIndex, yIndex) || joins(room, xIndex, neighborY, opposite(side))) continue;
          const westOpen = joins(room, xIndex - 1, yIndex, "RIGHT");
          const eastOpen = joins(room, xIndex + 1, yIndex, "LEFT");
          const southOpen = joins(room, xIndex, room.y[0] - 1, "TOP");
          const northOpen = joins(room, xIndex, room.y[1], "BOTTOM");
          const west = inset(room, westOpen, insideAt("X", xIndex));
          const east = inset(room, eastOpen, insideAt("X", xIndex + 1));
          const south = inset(room, southOpen, insideAt("Y", room.y[0]));
          const north = inset(room, northOpen, insideAt("Y", room.y[1]));
          push({
            start: x[xIndex]! + west,
            end: x[xIndex + 1]! - east,
            fixed: side === "BOTTOM" ? room.bounds.minY + south : room.bounds.maxY - north,
            centerFixed: side === "BOTTOM" ? room.bounds.minY : room.bounds.maxY,
            room,
            availableDepth: room.bounds.maxY - room.bounds.minY - south - north
          });
        }
      } else {
        const xIndex = side === "LEFT" ? room.x[0] : room.x[1] - 1;
        const neighborX = side === "LEFT" ? xIndex - 1 : xIndex + 1;
        for (let yIndex = room.y[0]; yIndex < room.y[1]; yIndex += 1) {
          if (givenUp(room, xIndex, yIndex) || joins(room, neighborX, yIndex, opposite(side))) continue;
          const southOpen = joins(room, xIndex, yIndex - 1, "TOP");
          const northOpen = joins(room, xIndex, yIndex + 1, "BOTTOM");
          const westOpen = joins(room, room.x[0] - 1, yIndex, "RIGHT");
          const eastOpen = joins(room, room.x[1], yIndex, "LEFT");
          const west = inset(room, westOpen, insideAt("X", room.x[0]));
          const east = inset(room, eastOpen, insideAt("X", room.x[1]));
          const south = inset(room, southOpen, insideAt("Y", yIndex));
          const north = inset(room, northOpen, insideAt("Y", yIndex + 1));
          push({
            start: y[yIndex]! + south,
            end: y[yIndex + 1]! - north,
            fixed: side === "LEFT" ? room.bounds.minX + west : room.bounds.maxX - east,
            centerFixed: side === "LEFT" ? room.bounds.minX : room.bounds.maxX,
            room,
            availableDepth: room.bounds.maxX - room.bounds.minX - west - east
          });
        }
      }
    }
    // Two stretches that start level come as they are read on the drawing: the upper, or the one further left, first.
    const across = side === "TOP" || side === "BOTTOM" ? -1 : 1;
    segments.sort((a, b) => a.start - b.start || across * (a.fixed - b.fixed));
    // A stair's side goes on past what a void or a room has taken from the middle of it: OFFSET counts from its corner.
    for (const [index, segment] of segments.entries()) {
      const before = segments[index - 1];
      if (segment.room.type === "STAIR" && before?.room === segment.room && before.centerFixed === segment.centerFixed) segment.gap = segment.start - before.end;
    }
    return segments;
  };

  // Steps down from the terraces to the ground, and what may stand along their edges.
  const terraceSides: TerraceSides = {
    isTerrace: (wall, name, what, location) => {
      const space = spaceByName.get(name);
      if (space?.type === "TERRACE") return true;
      if (!space && wrongStorey(name, location)) return false;
      const terraces = spaces.filter((candidate) => candidate.type === "TERRACE").map((candidate) => candidate.name);
      const why = space ? `${name} is a ${space.type === "ROOM" ? "room" : space.type.toLowerCase()}` : `there is no terrace ${name} here`;
      report(diagnostics, "INVALID_WALL_REFERENCE", `${what} WALL=${wall}: ${what === "STEPS" ? "outside steps go down" : "a railing stands"} ${what === "STEPS" ? "from" : "along"} the edge of a TERRACE, and ${why}.${didYouMean(name, terraces)}${terraces.length > 0 ? ` Terraces: ${terraces.join(", ")}.` : ""}`, location);
      return false;
    },
    compound: (name) => spaceByName.get(name)!.compound,
    edges: (name, side) => {
      const horizontal = side === "BOTTOM" || side === "TOP";
      const found: TerraceEdge[] = [];
      const segments = segmentsFor(descendants(name), side);
      const offsets = stretchOffsets(segments);
      for (const [index, segment] of segments.entries()) {
        const pieces = (segment.room.outline?.edges ?? []).filter((edge) => edge.beyond !== "MEMBER" && edgeSide(edge) === side).map((edge) => {
          const values = horizontal ? [edge.start.x, edge.end.x] : [edge.start.y, edge.end.y];
          return { fixed: horizontal ? edge.start.y : edge.start.x, from: Math.max(segment.start, Math.min(...values)), to: Math.min(segment.end, Math.max(...values)), beyond: edge.beyond };
        }).filter((edge) => Math.abs(edge.fixed - segment.fixed) <= EPSILON && edge.to - edge.from > EPSILON).sort((a, b) => a.from - b.from);
        for (const piece of pieces) {
          const last = found.at(-1);
          if (last && last.beyond === piece.beyond && Math.abs(last.fixed - piece.fixed) <= EPSILON && Math.abs(last.to - piece.from) <= EPSILON) last.to = piece.to;
          else found.push({ side, ...piece, offset: offsets[index]! + piece.from - segment.start });
        }
      }
      return found;
    },
    millimetres: (value, label, allowZero) => length(value, label, diagnostics, allowZero),
    report: (code, message, location) => report(diagnostics, code, message, location)
  };
  const outsideSteps = terraceSteps(document.definitions.filter((definition) => definition.kind === "steps"), terraceSides, context.level ?? "GROUND");
  // The posts of a roof over steps stand clear of them.
  if (outsideSteps.length > 0) frameRoofs(outsideSteps);

  // The floor of a compound space: each member cell inset by the walls around it, and open where it meets
  // another member, so furniture hung on one member's wall may stand across into the rest of the space.
  const compoundFloor = (compound: string): Array<{ minX: number; maxX: number; minY: number; maxY: number }> => {
    const cells: Array<{ minX: number; maxX: number; minY: number; maxY: number }> = [];
    for (const room of spaces) {
      if (room.compound !== compound || room.half) continue;
      // A terrace's floor is its ground, which reaches past its grid lines as the outer walls do.
      if (room.type === "TERRACE" && room.outline) {
        for (const piece of room.outline.pieces) cells.push({ minX: piece[0]!.x, minY: piece[0]!.y, maxX: piece[2]!.x, maxY: piece[2]!.y });
        continue;
      }
      const inset = (open: boolean, amount: number): number => room.type === "TERRACE" || open ? 0 : amount;
      for (let xIndex = room.x[0]; xIndex < room.x[1]; xIndex += 1) {
        for (let yIndex = room.y[0]; yIndex < room.y[1]; yIndex += 1) {
          cells.push({
            minX: x[xIndex]! + inset(joins(room, xIndex - 1, yIndex, "RIGHT"), insideAt("X", xIndex)),
            maxX: x[xIndex + 1]! - inset(joins(room, xIndex + 1, yIndex, "LEFT"), insideAt("X", xIndex + 1)),
            minY: y[yIndex]! + inset(joins(room, xIndex, yIndex - 1, "TOP"), insideAt("Y", yIndex)),
            maxY: y[yIndex + 1]! - inset(joins(room, xIndex, yIndex + 1, "BOTTOM"), insideAt("Y", yIndex + 1))
          });
        }
      }
    }
    return cells;
  };

  /** Whether the union of cells, and of the half rooms' triangles, covers a rectangle. */
  const covers = (
    cells: Array<{ minX: number; maxX: number; minY: number; maxY: number }>,
    rect: { minX: number; maxX: number; minY: number; maxY: number },
    triangles: Point[][] = []
  ): boolean => {
    if (triangles.length > 0) {
      // The floor's pieces do not overlap, so they cover the rectangle when their overlaps with it add up to its area.
      const corners = (box: typeof rect): Point[] => [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];
      const area = (rect.maxX - rect.minX) * (rect.maxY - rect.minY);
      const covered = [...cells.map(corners), ...triangles].reduce((sum, piece) => sum + overlapArea(corners(rect), piece), 0);
      return area - covered <= area * 1e-9;
    }
    const cuts = (low: number, high: number, edges: number[]): number[] =>
      [low, ...edges.filter((edge) => edge > low + EPSILON && edge < high - EPSILON), high].sort((a, b) => a - b);
    const xs = cuts(rect.minX, rect.maxX, cells.flatMap((cell) => [cell.minX, cell.maxX]));
    const ys = cuts(rect.minY, rect.maxY, cells.flatMap((cell) => [cell.minY, cell.maxY]));
    for (let i = 0; i + 1 < xs.length; i += 1) {
      for (let j = 0; j + 1 < ys.length; j += 1) {
        const px = (xs[i]! + xs[i + 1]!) / 2;
        const py = (ys[j]! + ys[j + 1]!) / 2;
        const inside = cells.some((cell) => px >= cell.minX - EPSILON && px <= cell.maxX + EPSILON && py >= cell.minY - EPSILON && py <= cell.maxY + EPSILON);
        if (!inside) return false;
      }
    }
    return true;
  };

  /** The floor of a compound space as convex pieces that do not overlap. */
  const floorPieces = (compound: string): Point[][] => [
    ...compoundFloor(compound).map(({ minX, minY, maxX, maxY }) => [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }]),
    ...spaces.filter((space) => space.half && space.compound === compound).map((space) => halfFloor(space).floor)
  ];
  /** Whether a convex shape lies wholly on some floor: all but 1 mm² of it. */
  const onFloor = (shape: Point[], floor: readonly Point[][]): boolean =>
    polygonArea(shape) - floor.reduce((sum, piece) => sum + overlapArea(shape, piece), 0) <= 1;

  /** How much floor is free at the ends and the back of a turned piece, before a wall cuts any of it off: up to 3m, to 10mm. */
  const floorRound = (item: ResolvedFurniture, compound: string): FreeWall => {
    const floor = floorPieces(compound);
    const [a, b, , d] = item.footprint as [Point, Point, Point, Point];
    const c = item.footprint[2]!;
    const free = (from: Point, to: Point, out: Point, length: number): number => {
      let deep = 0;
      while (deep < 3000 && onFloor(edgeRectangle(from, to, { x: out.x / length, y: out.y / length }, deep + 10), floor)) deep += 10;
      return deep;
    };
    return {
      start: free(a, d, { x: a.x - b.x, y: a.y - b.y }, item.width),
      end: free(b, c, { x: b.x - a.x, y: b.y - a.y }, item.width),
      back: free(a, b, { x: a.x - d.x, y: a.y - d.y }, item.depth)
    };
  };

  /**
   * A turned piece whose corners swing out past its room's floor, into a wall: an error, with the OFFSET and PADDING
   * that hold it once turned. First those that keep it clear of the walls it is placed from, then the shortest move
   * along its wall or out from it.
   */
  const reportTurned = (item: ResolvedFurniture, segment: WallSegment, definition: FurnitureDefinition): void => {
    const floor = floorPieces(segment.room.compound);
    const parts = [...bodyParts(item), ...attachedParts(item)];
    const { along, inward } = wallAxes(item);
    const stands = (by: number, out: number): boolean => item.offset + by >= 0 && item.padding + out >= 0
      && parts.every((part) => onFloor(part.map((point) => ({ x: point.x + along.x * by + inward.x * out, y: point.y + along.y * by + inward.y * out })), floor));
    if (stands(0, 0)) return;
    const horizontal = item.side === "BOTTOM" || item.side === "TOP";
    const points = parts.flat();
    const alongs = points.map((point) => horizontal ? point.x : point.y);
    const outs = points.map((point) => ((horizontal ? point.y : point.x) - segment.fixed) * (horizontal ? inward.y : inward.x));
    const [low, high, near, far] = [Math.min(...alongs), Math.max(...alongs), Math.min(...outs), Math.max(...outs)];
    // To a round 10mm in the direction of the move.
    const step = (from: number, by: number): number => Math.abs(by) < 0.1 ? 0 : (by > 0 ? Math.ceil((from + by) / 10 - 1e-3) : Math.floor((from + by) / 10 + 1e-3)) * 10 - from;
    const into = (least: number, most: number): number => least > 0 ? least : Math.min(0, most);
    const moves: Array<[by: number, out: number]> = [];
    // Off its own wall first; and off the wall across from it, where that is as near as this stretch of floor is deep.
    for (const most of [Infinity, segment.availableDepth - far]) {
      const clear: [number, number] = [step(item.offset, into(segment.start - low, segment.end - high)), step(item.padding, into(-near, most))];
      if (moves.length === 0 && stands(...clear)) moves.push(clear);
    }
    for (const [x, y] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
      if (moves.length > 0) break;
      for (let by = 10; by <= 3000; by += 10) {
        const move: [number, number] = [x === 0 ? 0 : step(item.offset, x * by), y === 0 ? 0 : step(item.padding, y * by)];
        if (!stands(...move)) continue;
        moves.push(move);
        break;
      }
    }
    const move = moves[0];
    const compound = segment.room.compound;
    const fix = move
      ? `Write ${[...(move[0] !== 0 ? [`OFFSET=${mmText(item.offset + move[0])}`] : []), ...(move[1] !== 0 ? [`PADDING=${mmText(item.padding + move[1])}`] : [])].join(" ")}.`
      : `There is no room for it near there: turn it less, make it smaller, ${item.footBench ? "leave out FOOT_BENCH=TRUE, " : ""}or stand it elsewhere in ${compound}.`;
    report(diagnostics, "FURNITURE_OUTSIDE_ROOM", `${item.type} on ${item.wall} does not fit once turned: with ROTATE=${item.rotate} about its middle it reaches ${mmText(Math.ceil(high - low))} along that wall and ${mmText(Math.ceil(far - near))} out from it, and its corners stand past the floor of ${compound}. ${fix}`, definition.location);
  };

  /** The largest OFFSET, to 10mm, at which a piece turned on a wall `along` long keeps its corners off the next one. */
  const swungWithin = (along: number, width: number, depth: number, rotate: number): number => {
    const { x, y } = turnVector({ x: 1, y: 0 }, rotate);
    const swing = Math.max(0, (Math.abs(x) * width + Math.abs(y) * depth - width) / 2);
    return Math.max(0, Math.floor((along - width - swing) / 10) * 10);
  };

  /** A PARTITION as a piece of furniture for the loop below to place: with its thickness, and its height read. */
  const asPiece = (definition: PartitionDefinition): FurnitureDefinition | undefined => {
    const terrace = spaceByName.get(definition.wall.replace(/_(TOP|BOTTOM|LEFT|RIGHT)$/, ""));
    const outside = terrace?.type === "TERRACE";
    const thickness = partitionThickness(definition.partitionType, defaults.innerThickness, outside);
    const written = { value: thickness, unit: "mm" as const, raw: mmText(thickness), location: definition.location };
    const flat = !(definition.padding && definition.padding.value > 0);
    if (outside && !definition.depth && flat) {
      // Along an open edge of a terrace it stands on the edge; along the house it would lie flat against its wall.
      const [offset, width] = [length(definition.offset, "PARTITION OFFSET", [], true), length(definition.width!, "PARTITION WIDTH", [])];
      const along = terraceSides.edges(terrace.name, definition.wall.slice(definition.wall.lastIndexOf("_") + 1) as WallSide);
      const house = along.filter((edge) => edge.beyond === "BUILDING" && Math.min(offset + width, edge.offset + edge.to - edge.from) - Math.max(offset, edge.offset) > 1);
      if (house.length > 0) {
        const open = along.filter((edge) => edge.beyond !== "BUILDING").sort((a, b) => b.to - b.from - (a.to - a.from))[0];
        const [from, to] = [Math.min(...house.map((edge) => edge.offset)), Math.max(...house.map((edge) => edge.offset + edge.to - edge.from))];
        report(diagnostics, "INVALID_PARAMETER", `PARTITION on ${definition.wall} runs along the house's wall, which takes that side from ${mmText(from)} to ${mmText(to)}, and lies flat against it. ${open ? `Keep it on the open part of the side, from OFFSET ${mmText(open.offset)} with WIDTH at most ${mmText(open.to - open.from)}, or write` : "Write"} DEPTH=${definition.width!.raw} instead of WIDTH for one that runs out from the wall, or PADDING, how far it stands from the wall.`, definition.location);
        return undefined;
      }
    }
    if (!outside && !definition.depth && flat) {
      const size = definition.width!.raw;
      report(diagnostics, "INVALID_PARAMETER", `PARTITION on ${definition.wall} runs along its wall and lies flat against it. Write DEPTH=${size} instead of WIDTH for one that runs out from the wall, or PADDING, how far it stands from the wall.`, definition.location);
      return undefined;
    }
    const { kind, partitionType, height, width, depth, ...rest } = definition;
    return { ...rest, kind: "furniture", furnitureType: "PARTITION" as FurnitureType, width: width ?? written, depth: depth ?? written };
  };
  const partitions: ResolvedPartition[] = [];
  // The partitions first: they are walls to the furniture round them.
  const placedLines = [...document.definitions].sort((a, b) => Number(b.kind === "partition") - Number(a.kind === "partition"));
  for (const line of placedLines) {
    const definition = line.kind === "partition" ? asPiece(line) : line;
    if (definition?.kind !== "furniture") continue;
    const diagonal = spaceByName.get(definition.wall.replace(/_DIAGONAL$/, ""));
    if (line.kind === "partition" && definition.wall.endsWith("_DIAGONAL") && diagonal) {
      report(diagnostics, "INVALID_WALL_REFERENCE", `A PARTITION is square to the grid, so it is not placed from ${definition.wall}. Place it from a straight wall of ${diagonal.name}.`, definition.location);
      continue;
    }
    if (definition.wall.endsWith("_DIAGONAL") && diagonal) {
      const legs = descendants(diagonal.name).filter((member) => member.half).flatMap((member) => halfLegs(member.half!).map((side) => `${member.name}_${side}`));
      report(diagnostics, "FURNITURE_ON_DIAGONAL", `${definition.furnitureType} cannot stand on ${definition.wall}: furniture stands against straight walls only. Put it on ${legs.join(" or ") || `a side of ${diagonal.name}`}.`, definition.location);
      continue;
    }
    const match = definition.wall.match(/^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/);
    if (!match || !match[1]) {
      report(diagnostics, "INVALID_WALL_REFERENCE", wallReferenceMessage(definition.wall), definition.location);
      continue;
    }
    const roomName = match[1];
    const side = match[2] as WallSide;
    const room = spaceByName.get(roomName);
    if (!room) {
      if (!wrongStorey(roomName, definition.location)) report(diagnostics, "UNKNOWN_FURNITURE_WALL", `Unknown room wall ${definition.wall}.${didYouMean(roomName, spaceByName.keys()).replace(/\?$/, `_${side}?`)}`, definition.location);
      continue;
    }
    if (line.kind === "partition" && room.type !== "ROOM" && room.type !== "TERRACE") {
      report(diagnostics, "INVALID_WALL_REFERENCE", `A PARTITION stands in a ROOM or on a TERRACE, and ${roomName} is a ${room.type.toLowerCase()}. Write it in a room or a terrace, or leave it out.`, definition.location);
      continue;
    }
    const offset = length(definition.offset, `${definition.furnitureType} OFFSET`, diagnostics, true);
    const padding = definition.padding
      ? length(definition.padding, `${definition.furnitureType} PADDING`, diagnostics, true)
      : definition.fireplace?.type === "FREESTANDING" ? STOVE_PADDING : 0;
    const width = length(definition.width, `${definition.furnitureType} WIDTH`, diagnostics);
    const tableShape = definition.furnitureType === "TABLE" ? definition.shape : undefined;
    // A BENCH in a SAUNA has two tiers unless TIERS says otherwise, and its DEPTH covers them all.
    const tiers = benchTiers(definition.furnitureType, definition.tiers, room.roomType);
    const depth = definition.depth
      ? length(definition.depth, `${definition.furnitureType} DEPTH`, diagnostics)
      : tableShape === "ROUND" || definition.corner || definition.unitCorner || (definition.desktop?.at && !definition.reach) || definition.fireplace?.type === "CORNER" || ROUND_PLANTS.includes(definition.furnitureType) ? width : defaultDepth(definition.furnitureType, tiers, definition);
    // A round top is as deep as it is wide; an oval one is longer along its wall than it is deep.
    if (tableShape === "ROUND" && Math.abs(depth - width) > EPSILON) {
      report(diagnostics, "INVALID_PARAMETER", `A ROUND TABLE is WIDTH across both ways, but its DEPTH ${mmText(depth)} differs from its WIDTH ${mmText(width)}. Leave DEPTH out, or write SHAPE=OVAL for a table longer than it is deep.`, definition.location);
      continue;
    }
    if (tableShape === "OVAL" && width <= depth + EPSILON) {
      const written = definition.depth ? "" : ` (the default for an OVAL${definition.tableType ? " coffee table" : ""})`;
      const fix = Math.abs(width - depth) <= EPSILON
        ? "Write SHAPE=ROUND for a table as deep as it is wide."
        : "An oval runs along its wall: to turn it the other way, stand it on a wall at right angles.";
      report(diagnostics, "INVALID_PARAMETER", `An OVAL TABLE's WIDTH ${mmText(width)} must be longer than its DEPTH ${mmText(depth)}${written}. ${fix}`, definition.location);
      continue;
    }
    if (definition.furnitureType === "COT" && Math.max(width, depth) < COT_MIN_LENGTH - EPSILON) {
      report(diagnostics, "INVALID_PARAMETER", `A COT is at least ${mmText(COT_MIN_LENGTH)} long, and this one's longer side is ${mmText(Math.max(width, depth))}. Write WIDTH=1250mm with its long side on the wall, or WIDTH=700mm DEPTH=1250mm to stand it end-on.`, definition.location);
      continue;
    }
    const pieceKind = definition.furnitureType.toLowerCase();
    if (definition.unitCorner && Math.min(width, depth) < CORNER_UNIT_MIN - EPSILON) {
      const written = width < CORNER_UNIT_MIN - EPSILON ? `WIDTH ${mmText(width)}` : `DEPTH ${mmText(depth)}`;
      report(diagnostics, "INVALID_PARAMETER", `A corner ${pieceKind}'s ${written} is too small: WIDTH runs along its wall from the corner and DEPTH along the other wall, and its ends are ${mmText(CORNER_UNIT_END)} deep, as the units beside it are. Make WIDTH at least ${mmText(CORNER_UNIT_MIN)}, usually 900mm, and leave DEPTH out to make it the same.${pieceKind === "sink" ? " A small hand basin in a corner has a shape too: SHAPE=QUADRANT or SHAPE=PENTAGON." : ""}`, definition.location);
      continue;
    }
    if (definition.furnitureType === "SINK" && definition.corner && (Math.min(width, depth) < CORNER_BASIN.min - EPSILON || Math.max(width, depth) > CORNER_BASIN.max + EPSILON)) {
      const small = Math.min(width, depth) < CORNER_BASIN.min - EPSILON;
      const wrong = small ? width < CORNER_BASIN.min - EPSILON : width > CORNER_BASIN.max + EPSILON;
      report(diagnostics, "INVALID_PARAMETER", `A corner basin's ${wrong ? `WIDTH ${mmText(width)}` : `DEPTH ${mmText(depth)}`} is too ${small ? "small" : "large"}: a SINK SHAPE=${definition.corner.shape} is a hand basin, ${CORNER_BASIN.min}-${mmText(CORNER_BASIN.max)} along each wall, usually 400mm. ${small ? "Make it larger." : `Make it smaller, or for a sink between kitchen units in a corner leave SHAPE out: WIDTH=900 CORNER=${definition.corner.at}.`}`, definition.location);
      continue;
    }
    const desktop: ResolvedFurniture["desktop"] = definition.desktop && { ...definition.desktop, ...(definition.reach ? { reach: length(definition.reach, "DESK RETURN", diagnostics) } : {}) };
    if (desktop?.at && desktop.reach === undefined && Math.min(width, depth) < CORNER_DESK.min - EPSILON) {
      const written = width < CORNER_DESK.min - EPSILON ? `WIDTH ${mmText(width)}` : `DEPTH ${mmText(depth)}`;
      report(diagnostics, "INVALID_PARAMETER", `A corner desk's ${written} is too small: WIDTH runs along its wall from the corner and DEPTH along the other wall, and one sits facing the corner between them. Make each at least ${mmText(CORNER_DESK.min)}, usually 1200mm, and leave DEPTH out to make it the same as WIDTH. For a desk with a second top along the other wall, write RETURN, how far that reaches.`, definition.location);
      continue;
    }
    if (desktop?.reach !== undefined) {
      if (desktop.reach <= depth + EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `An L-shaped desk's RETURN ${mmText(desktop.reach)} must be more than its DEPTH ${mmText(depth)}: it is how far the second top reaches from the wall, usually 1200-1500mm. For a plain desk remove RETURN and CORNER.`, definition.location);
        continue;
      }
      const second = Math.min(DESK_RETURN_DEPTH, depth);
      if (width - second < DESK_SEAT_MIN - EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `An L-shaped desk's WIDTH ${mmText(width)} leaves ${mmText(Math.max(0, width - second))} to sit at beside its second top, which is ${mmText(second)} deep. Make WIDTH at least ${mmText(second + DESK_SEAT_MIN)}.`, definition.location);
        continue;
      }
    }
    const footBench = definition.footBench ? { width: footBenchWidth(width), depth: FOOT_BENCH_DEPTH } : undefined;
    // Nightstands stand on the wall beside the bed, so the wall must hold them too.
    const nightstands: FurnitureEnd[] = definition.nightstands === "BOTH" ? ["START", "END"] : definition.nightstands ? [definition.nightstands] : [];
    let wing: ResolvedFurniture["wing"];
    if (definition.wing) {
      const reach = definition.reach
        ? length(definition.reach, `${definition.furnitureType} RETURN`, diagnostics)
        : SOFA_RETURNS[definition.wing.shape];
      if (reach <= depth + EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `SOFA RETURN ${mmText(reach)} must be deeper than the sofa's DEPTH ${mmText(depth)}.`, definition.location);
        continue;
      }
      if (width < 2 * depth - EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `A ${definition.wing.shape} SOFA needs WIDTH at least twice its DEPTH (${mmText(2 * depth)}).`, definition.location);
        continue;
      }
      wing = { ...definition.wing, reach };
    }
    let otherWing: ResolvedFurniture["otherWing"];
    if (wing && definition.otherWing) {
      const reach = definition.otherReach ? length(definition.otherReach, "SOFA RETURN", diagnostics) : definition.reach ? wing.reach : SOFA_RETURNS[definition.otherWing.shape];
      if (reach <= depth + EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `SOFA RETURN ${mmText(reach)} must be deeper than the sofa's DEPTH ${mmText(depth)}.`, definition.location);
        continue;
      }
      if (width < 2 * depth + SOFA_INSIDE - EPSILON) {
        report(diagnostics, "INVALID_PARAMETER", `A SOFA with a side at both ends has its two sides, each as deep as its DEPTH, and the seats between them: WIDTH ${mmText(width)} leaves ${mmText(Math.max(0, width - 2 * depth))} between the sides, and legs need ${mmText(SOFA_INSIDE)}. Make WIDTH at least ${mmText(2 * depth + SOFA_INSIDE)}, usually 2700-3600mm.`, definition.location);
        continue;
      }
      otherWing = { ...definition.otherWing, reach };
    }
    const segments = segmentsFor(descendants(roomName), side);
    const { rotate } = definition;
    // Turned, a bed takes its nightstands with it off the wall: only the bed is placed along it.
    const before = !rotate && nightstands.includes("START") ? NIGHTSTAND_WIDTH : 0;
    const after = !rotate && nightstands.includes("END") ? NIGHTSTAND_WIDTH : 0;
    const fitted = placeOnWall(segments, offset - before, width + before + after);
    const placed = fitted ?? runOnFromWall(segments, offset - before);
    if (!placed) {
      const what = before + after > 0 ? `${definition.furnitureType} with its nightstands` : definition.furnitureType;
      const room = [before ? `${NIGHTSTAND_WIDTH}mm before OFFSET` : "", after ? `${NIGHTSTAND_WIDTH}mm after the bed` : ""].filter(Boolean).join(" and ");
      const hint = room ? ` The nightstands need ${room} on the same wall.` : "";
      // The numbers that make it fit: on a plain wall its length, and the WIDTH or OFFSET it leaves room for; on a
      // wall in stretches, how long each one is.
      const lengths = segments.map((segment) => segment.end - segment.start);
      let fix = "";
      if (lengths.length === 1) {
        const along = lengths[0]!;
        fix = width + before + after > along + EPSILON
          ? ` ${definition.wall} is ${mmText(along)} long: make WIDTH at most ${mmText(Math.max(0, along - before - after))}${before ? ` with OFFSET ${mmText(before)}` : " with OFFSET 0"}.`
          : ` ${definition.wall} is ${mmText(along)} long: make OFFSET at most ${mmText(rotate ? swungWithin(along, width, depth, rotate) : along - width - after)}${rotate ? `, its corners swinging out with ROTATE=${rotate}` : ""}.`;
      } else if (lengths.length > 1) fix = ` ${definition.wall} runs in stretches ${lengths.map(mmText).join(", ")} long, and a piece stands on one of them.`;
      report(diagnostics, "FURNITURE_OUTSIDE_WALL", `${what} does not fit on ${definition.wall} at OFFSET ${definition.offset.raw}.${fix}${hint}`, definition.location);
      continue;
    }
    const { segment } = placed;
    const reach = padding + Math.max(depth + (footBench?.depth ?? 0), wing?.reach ?? 0, otherWing?.reach ?? 0, desktop?.reach ?? 0);
    // A round piece is as deep as it is wide, and its WIDTH is what is written.
    const across = ROUND_PLANTS.includes(definition.furnitureType) || tableShape === "ROUND";
    // A turned piece is checked where it stands once turned, below.
    if (!rotate && (!fitted || reach > segment.availableDepth + EPSILON)) {
      // Past its own member, a piece may still stand in the rest of a compound space: a sofa hung on the far wall
      // of an open kitchen, standing in the living room it faces, or one that runs on past where its wall steps
      // back, across the opening into the kitchen.
      const along = fitted
        ? [segment.start + placed.localOffset + before, segment.start + placed.localOffset + before + width]
        : [segment.start + placed.localOffset, segment.start + placed.localOffset + before + width + after];
      const horizontal = side === "BOTTOM" || side === "TOP";
      const inward = side === "BOTTOM" || side === "LEFT" ? 1 : -1;
      const rectFor = (alongStart: number, alongEnd: number, deep: number, from = 0) => {
        const into = [segment.fixed + inward * from, segment.fixed + inward * deep].sort((a, b) => a - b);
        return horizontal
          ? { minX: alongStart, maxX: alongEnd, minY: into[0]!, maxY: into[1]! }
          : { minX: into[0]!, maxX: into[1]!, minY: alongStart, maxY: alongEnd };
      };
      const floor = compoundFloor(segment.room.compound);
      const triangles = spaces.filter((space) => space.half && space.compound === segment.room.compound).map((space) => halfFloor(space).floor);
      // The floor inside an L-shaped desk is not the desk's: where its long top stands, only its second one is left to ask of.
      if (desktop?.reach !== undefined && fitted && covers(floor, rectFor(along[0]!, along[1]!, padding + depth), triangles)) {
        const second = Math.min(DESK_RETURN_DEPTH, depth);
        if (desktop.at === "START") along[1] = along[0]! + second;
        else along[0] = along[1]! - second;
      }
      // Past the shorter side of a U-shaped sofa, only the longer one is left to ask of.
      const [first, last] = [wing?.reach ?? 0, otherWing?.reach ?? 0];
      if (otherWing && Math.abs(first - last) > EPSILON && fitted && covers(floor, rectFor(along[0]!, along[1]!, padding + Math.min(first, last)), triangles)) {
        if (first > last) along[1] = along[0]! + depth;
        else along[0] = along[1]! - depth;
      }
      // One that stands off its wall and runs on past it, where the wall steps out behind it, needs only its own floor.
      const steppedOver = !fitted && padding > 0 && covers(floor, rectFor(along[0]!, along[1]!, reach, padding), triangles);
      if (!steppedOver && !covers(floor, rectFor(along[0]!, along[1]!, reach), triangles)) {
        // Say how much floor there is, so the fix is a number: the deepest the piece may reach from its wall, or
        // how far it runs on past the end of the floor along the wall.
        const edges = (axisX: boolean) => floor.flatMap((cell) => (axisX ? [cell.minX, cell.maxX] : [cell.minY, cell.maxY]));
        let deepest = Math.max(0, ...edges(!horizontal)
          .map((edge) => (edge - segment.fixed) * inward)
          .filter((deep) => deep > EPSILON && deep < reach && covers(floor, rectFor(along[0]!, along[1]!, deep), triangles)));
        // A diagonal ends the floor between grid lines: find how deep it goes to the millimetre.
        if (triangles.length > 0) {
          let [low, high] = [deepest, reach];
          while (high - low > 0.01) {
            const middle = (low + high) / 2;
            if (covers(floor, rectFor(along[0]!, along[1]!, middle), triangles)) low = middle;
            else high = middle;
          }
          deepest = Math.floor(low + 0.02);
        }
        const body = reach - padding;
        const wingReach = (otherWing ? Math.max(wing!.reach, otherWing.reach) : wing?.reach) ?? (deepest > padding + depth + EPSILON ? desktop?.reach : undefined) ?? 0;
        const compound = segment.room.compound;
        const label = `${definition.furnitureType} on ${definition.wall} (OFFSET ${definition.offset.raw}, WIDTH ${definition.width.raw})`;
        let message: string;
        if (deepest >= body - EPSILON && padding > EPSILON) {
          const parts = `PADDING ${mmText(padding)} and ${wingReach > depth ? `RETURN ${mmText(wingReach)}` : `${across ? "WIDTH" : "DEPTH"} ${mmText(depth)}`}${footBench ? ` with the ${mmText(footBench.depth)} bench at its foot` : ""}`;
          message = `${label} reaches ${mmText(reach)} from its wall (${parts}), but ${compound} has only ${mmText(deepest)} of floor in front of it. Make PADDING at most ${mmText(deepest - body)}.`;
        } else if (!fitted) {
          const ends = edges(horizontal).filter((edge) => edge > along[0]! + EPSILON && edge < along[1]! - EPSILON && covers(floor, rectFor(along[0]!, edge, body), triangles));
          const over = along[1]! - Math.max(along[0]!, ...ends);
          message = `${label} runs ${mmText(over)} past the end of ${compound}'s floor along ${definition.wall}. Make WIDTH at most ${mmText(Math.max(0, width - over))}${offset - over >= -EPSILON ? `, or OFFSET at most ${mmText(offset - over)}` : ""}.`;
        } else {
          message = footBench
            ? `${label} is ${mmText(body)} deep with the bench at its foot, but ${compound} has only ${mmText(deepest)} of floor in front of it. ${deepest >= depth - EPSILON ? "Leave out FOOT_BENCH=TRUE" : `Leave out FOOT_BENCH=TRUE and make DEPTH at most ${mmText(deepest)}`}, or put it on another wall.`
            : `${label} is ${mmText(body)} ${across ? "across" : "deep"}, but ${compound} has only ${mmText(deepest)} of floor in front of it. Make ${wingReach > depth ? "RETURN" : across ? "WIDTH" : "DEPTH"} at most ${mmText(deepest)}${padding > EPSILON ? " with no PADDING" : ""}, or put it on another wall.`;
        }
        report(diagnostics, "FURNITURE_OUTSIDE_ROOM", message, definition.location);
      }
    }
    const localOffset = placed.localOffset + before;
    const alongStart = segment.start + localOffset;
    const alongEnd = alongStart + width;
    let footprint: Point[];
    if (side === "BOTTOM") {
      const near = segment.fixed + padding;
      footprint = [{ x: alongStart, y: near }, { x: alongEnd, y: near }, { x: alongEnd, y: near + depth }, { x: alongStart, y: near + depth }];
    } else if (side === "TOP") {
      const near = segment.fixed - padding;
      footprint = [{ x: alongStart, y: near }, { x: alongEnd, y: near }, { x: alongEnd, y: near - depth }, { x: alongStart, y: near - depth }];
    } else if (side === "LEFT") {
      const near = segment.fixed + padding;
      footprint = [{ x: near, y: alongStart }, { x: near, y: alongEnd }, { x: near + depth, y: alongEnd }, { x: near + depth, y: alongStart }];
    } else {
      const near = segment.fixed - padding;
      footprint = [{ x: near, y: alongStart }, { x: near, y: alongEnd }, { x: near - depth, y: alongEnd }, { x: near - depth, y: alongStart }];
    }
    if (line.kind === "partition") {
      const height = line.height ? length(line.height, "PARTITION HEIGHT", diagnostics) : undefined;
      partitions.push({
        ...(line.partitionType ? { type: line.partitionType } : {}),
        wall: definition.wall, room: roomName, side, offset, padding, width, depth,
        ...(height !== undefined ? { height } : {}),
        ...(room.type === "TERRACE" ? { outside: true as const } : {}),
        footprint, location: definition.location
      });
      continue;
    }
    if (rotate) footprint = turnFootprint(footprint, rotate);
    const resolved: ResolvedFurniture = {
      type: definition.furnitureType,
      wall: definition.wall,
      room: roomName,
      side,
      offset,
      padding,
      width,
      depth,
      ...(rotate ? { rotate } : {}),
      footprint,
      clearance: [],
      ...(nightstands.length > 0 ? { nightstands } : {}),
      ...(footBench ? { footBench } : {}),
      ...(wing ? { wing } : {}),
      ...(otherWing ? { otherWing } : {}),
      ...(definition.furnitureType === "TABLE"
        ? { chairs: tableShape ? [...(definition.chairs ?? ["FRONT", "BACK", "START", "END"])] : tableChairs(width, depth, definition.chairs).sides }
        : {}),
      ...(tableShape ? { shape: tableShape } : {}),
      ...(definition.tableType ? { tableType: definition.tableType } : {}),
      ...(definition.flowers ? { flowers: true as const } : {}),
      ...(definition.deskType ? { deskType: definition.deskType } : {}),
      ...(desktop ? { desktop } : {}),
      ...(definition.steps ? { steps: definition.steps } : {}),
      ...(definition.plantType ? { plantType: definition.plantType } : {}),
      ...(definition.furnitureType === "MIRROR" && definition.tall ? { tall: true } : {}),
      ...(definition.furnitureType === "TOILET" && definition.toiletType ? { toiletType: definition.toiletType } : {}),
      ...(definition.bidetType ? { bidetType: definition.bidetType } : {}),
      ...(definition.boxed ? { boxed: true as const } : {}),
      ...(tiers > 1 || (definition.furnitureType === "BENCH" && room.roomType === "SAUNA") ? { tiers } : {}),
      ...(definition.fireplace ? { fireplace: { ...definition.fireplace } } : {}),
      ...(definition.stools ? { stools: { side: definition.stools, count: definition.seats?.value ?? islandSeats(width) } } : {}),
      location: definition.location
    };
    const roomType = segment.room.roomType ?? room.roomType;
    const standardClearance = definition.furnitureType === "SINK" && roomType && BASIN_ROOMS.includes(roomType)
      ? BASIN_CLEARANCE
      : definition.furnitureType === "CABINET" && !(roomType && WORKTOP_ROOMS.includes(roomType)) ? STORAGE_CLEARANCE
      : clearanceRule({ type: definition.furnitureType, toiletType: definition.toiletType }).depth;
    const override = definition.clearance
      ? length(definition.clearance, `${definition.furnitureType} CLEARANCE`, diagnostics, true)
      : undefined;
    // Room along the wall past the piece's END: to the end of its stretch, or for a piece that runs on past it, to
    // the end of the furthest stretch it reaches.
    const reached = fitted ? segment : segments.filter((other) => other.start < alongEnd - EPSILON).reduce((far, other) => other.end > far.end ? other : far, segment);
    const wallLength = reached.end - segment.start;
    const freeWall = freeOfPartitions(resolved, partitions, rotate ? floorRound(resolved, segment.room.compound) : { start: localOffset, end: wallLength - localOffset - width });
    if (definition.fireplace?.type === "CORNER") {
      // A corner fireplace: its front across the corner, and its hearth's clearance square in front of that.
      const geometry = cornerFireplace(width, depth, definition.fireplace.at);
      const [origin, alongEnd, , inwardEnd] = footprint as [Point, Point, Point, Point];
      const toPlan = ({ a, d }: LocalPoint): Point => {
        const along = geometry.mirrored ? width - a : a;
        return {
          x: origin.x + (alongEnd.x - origin.x) * along / width + (inwardEnd.x - origin.x) * d / depth,
          y: origin.y + (alongEnd.y - origin.y) * along / width + (inwardEnd.y - origin.y) * d / depth
        };
      };
      resolved.outline = geometry.outline.map(toPlan);
      const clearDepth = override ?? FIREPLACE_CLEARANCE;
      resolved.clearance = clearDepth === 0 ? [] : [{ where: "FRONT", depth: clearDepth, area: geometry.clearance(clearDepth).map(toPlan) }];
    } else if (definition.unitCorner) {
      // A corner cabinet or sink: its front across the corner, and the work aisle square in front of that.
      resolved.unitCorner = definition.unitCorner;
      const geometry = cornerUnit(width, depth, definition.unitCorner);
      const toPlan = localToPlan(resolved, geometry.mirrored);
      resolved.outline = geometry.outline.map(toPlan);
      const clearDepth = override ?? standardClearance;
      resolved.clearance = clearDepth === 0 ? [] : [{ where: "FRONT", depth: clearDepth, area: geometry.clearance(clearDepth).map(toPlan) }];
    } else if (desktop) {
      // An L-shaped, corner or curved desk: its real top, and the floor to pull the chair out from the edge one sits at.
      const geometry = deskGeometry(width, depth, desktop);
      const toPlan = localToPlan(resolved, geometry.mirrored);
      resolved.outline = geometry.outline.map(toPlan);
      const clearDepth = override ?? standardClearance;
      resolved.clearance = clearDepth === 0 ? [] : [{ where: "FRONT", depth: clearDepth, area: geometry.clearance(clearDepth).map(toPlan) }];
    } else if (definition.cutEnds) {
      // A wardrobe or a cabinet with an end cut: its real floor, and the floor in front of it and of an angled end.
      resolved.cutEnds = { ...definition.cutEnds };
      resolved.outline = cutEndsOutline(resolved, definition.cutEnds);
      resolved.clearance = override === 0 ? [] : [
        ...furnitureClearance(resolved, standardClearance, override, freeWall),
        ...cutEndsClearance(resolved, definition.cutEnds, override ?? standardClearance, freeWall)
      ];
    } else if (definition.enclosure || definition.corner) {
      // A shaped shower, or a corner bath or basin: its outline, and the activity space in front of its entry or its front only.
      if (definition.enclosure) resolved.enclosure = { ...definition.enclosure };
      if (definition.corner) resolved.corner = { ...definition.corner };
      const geometry = definition.enclosure
        ? showerGeometry(width, depth, definition.enclosure.shape, definition.enclosure.at)
        : bathGeometry(width, depth, definition.corner!.shape, definition.corner!.at);
      const [origin, alongEnd, , inwardEnd] = footprint as [Point, Point, Point, Point];
      const toPlan = ({ a, d }: LocalPoint): Point => {
        const along = geometry.mirrored ? width - a : a;
        return {
          x: origin.x + (alongEnd.x - origin.x) * along / width + (inwardEnd.x - origin.x) * d / depth,
          y: origin.y + (alongEnd.y - origin.y) * along / width + (inwardEnd.y - origin.y) * d / depth
        };
      };
      const shape = (definition.enclosure ?? definition.corner)!.shape;
      if (shape === "QUADRANT" || shape === "PENTAGON") resolved.outline = geometry.outline.map(toPlan);
      const clearDepth = override ?? (definition.enclosure ? SHOWER_SHAPE_RULES[shape].depth : definition.furnitureType === "SINK" ? BASIN_CLEARANCE : CORNER_BATH_CLEARANCE);
      // At a basin one stands before its front, no wider than it is.
      const wide = definition.furnitureType === "SINK" && "across" in geometry ? [Math.min(CORNER_BATH_CLEARANCE, geometry.across)] : [];
      resolved.clearance = clearDepth === 0 ? [] : [{ where: "FRONT", depth: clearDepth, area: geometry.clearance(clearDepth, ...wide).map(toPlan) }];
    } else {
      // A round piece, a table or a potted plant, stands on the floor inside its outline, not on its box's corners.
      const shape = tableShape ?? (definition.furnitureType === "PLANT" ? "ROUND" : undefined);
      if (shape) {
        const [origin, alongEnd, , inwardEnd] = footprint as [Point, Point, Point, Point];
        resolved.outline = tableGeometry(width, depth, shape, resolved.chairs ?? []).outline.map(({ a, d }) => ({
          x: origin.x + (alongEnd.x - origin.x) * a / width + (inwardEnd.x - origin.x) * d / depth,
          y: origin.y + (alongEnd.y - origin.y) * a / width + (inwardEnd.y - origin.y) * d / depth
        }));
      }
      resolved.clearance = override === 0 ? [] : furnitureClearance(resolved, standardClearance, override, freeWall);
    }
    const oneSided = resolved.type === "BED" ? width < DOUBLE_BED_WIDTH - EPSILON : resolved.type === "COT" && depth > width + EPSILON;
    if (oneSided && override !== 0) singles.push({ bed: resolved, depth: standardClearance, override, room: freeWall });
    if (rotate) reportTurned(resolved, segment, definition);
    plan.furniture.push(resolved);
  }
  if (partitions.length > 0) plan.partitions = partitions;
  // Walls on the terraces: steps along a whole side leave them out, and a roof rests on them in place of its posts.
  const outsideWalls = partitions.filter((partition) => partition.outside);
  if (outsideWalls.length > 0) {
    if (outsideSteps.length > 0) {
      const lines = document.definitions.filter((definition) => definition.kind === "steps");
      outsideSteps.splice(0, outsideSteps.length, ...terraceSteps(lines, { ...terraceSides, walls: outsideWalls, report: () => {} }, context.level ?? "GROUND"));
    }
    frameRoofs(outsideSteps, outsideWalls.filter(carriesRoof).map(({ footprint }) => footprint));
  }
  // A carport's posts stand clear of its cars' doors, of the way past their noses and of the way in.
  for (const { root, members, spacing } of framed) {
    const cars = plan.furniture.filter((item) => item.type === "CAR" && members.some((member) => member.outline && item.footprint.some((corner) => outlineHolds(member.outline!, corner, EPSILON))));
    if (!root.carport || cars.length === 0) continue;
    root.carport = carportFrame(members, spacing, standing, [...outsideSteps, ...carWays(members, cars)], outsideWalls.filter(carriesRoof).map(({ footprint }) => footprint));
    if (root.roof) root.roof.posts = root.carport.posts;
  }
  singleBedSides(plan.furniture, singles, partitions);
  for (const cot of plan.furniture) {
    if (cot.type === "COT" && plan.furniture.some((bed) => (bedsideGap(bed, cot) ?? Infinity) <= COT_BESIDE_BED + EPSILON)) cot.clearance = [];
  }

  // CHIMNEY and VENT: a shaft in a room's wall, WIDTH along it from OFFSET as furniture is, through the whole wall and
  // DEPTH out from its inner face into the room. Without DEPTH it stands out as far as it needs to be its type's least
  // size deep, its wall counted: not at all from a thick outer wall.
  const shafts: ResolvedShaft[] = [];
  for (const definition of document.definitions) {
    if (definition.kind !== "shaft") continue;
    const what = definition.shaftType;
    const match = definition.wall.match(/^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/);
    if (!match || !match[1]) {
      report(diagnostics, "INVALID_WALL_REFERENCE", wallReferenceMessage(definition.wall), definition.location);
      continue;
    }
    const roomName = match[1];
    const side = match[2] as WallSide;
    const room = spaceByName.get(roomName);
    if (!room) {
      if (!wrongStorey(roomName, definition.location)) report(diagnostics, "UNKNOWN_FURNITURE_WALL", `Unknown room wall ${definition.wall}.${didYouMean(roomName, spaceByName.keys()).replace(/\?$/, `_${side}?`)}`, definition.location);
      continue;
    }
    if (room.type !== "ROOM") {
      report(diagnostics, "INVALID_WALL_REFERENCE", `A ${what} stands in a wall of a ROOM, and ${roomName} is a ${room.type.toLowerCase()}. Put it in the wall of a room beside it.`, definition.location);
      continue;
    }
    const offset = length(definition.offset, `${what} OFFSET`, diagnostics, true);
    const width = length(definition.width, `${what} WIDTH`, diagnostics);
    const least = SHAFT_SIZES[what].least;
    if (width < least - EPSILON) {
      report(diagnostics, "INVALID_PARAMETER", `A ${what} is at least ${mmText(least)} wide, to hold its ${mmText(SHAFT_SIZES[what].flue)} flue in its walls, and this one is ${mmText(width)}. Make WIDTH at least ${mmText(least)}.`, definition.location);
      continue;
    }
    const segments = segmentsFor(descendants(roomName), side);
    const placed = placeOnWall(segments, offset, width);
    if (!placed) {
      const lengths = segments.map((segment) => segment.end - segment.start);
      const fix = lengths.length === 1
        ? ` ${definition.wall} is ${mmText(lengths[0]!)} long: make OFFSET at most ${mmText(Math.max(0, lengths[0]! - width))}.`
        : lengths.length > 1 ? ` ${definition.wall} runs in stretches ${lengths.map(mmText).join(", ")} long, and a shaft stands on one of them.` : "";
      report(diagnostics, "FURNITURE_OUTSIDE_WALL", `${what} does not fit on ${definition.wall} at OFFSET ${definition.offset.raw}.${fix}`, definition.location);
      continue;
    }
    const { segment } = placed;
    const alongStart = segment.start + placed.localOffset;
    const alongEnd = alongStart + width;
    const horizontal = side === "BOTTOM" || side === "TOP";
    const inward = side === "BOTTOM" || side === "LEFT" ? 1 : -1;
    // The wall it stands in: the one on its grid line that runs along most of it.
    let wallThickness = 0;
    let best = 0;
    for (const wall of plan.walls) {
      const onLine = horizontal
        ? Math.abs(wall.start.y - segment.centerFixed) < 1 && Math.abs(wall.end.y - segment.centerFixed) < 1
        : Math.abs(wall.start.x - segment.centerFixed) < 1 && Math.abs(wall.end.x - segment.centerFixed) < 1;
      if (!onLine || wall.thickness <= 0) continue;
      const [a, b] = horizontal ? [wall.start.x, wall.end.x] : [wall.start.y, wall.end.y];
      const shared = Math.min(Math.max(a, b), alongEnd) - Math.max(Math.min(a, b), alongStart);
      if (shared > best + EPSILON) {
        best = shared;
        wallThickness = wall.thickness;
      }
    }
    const depth = definition.depth ? length(definition.depth, `${what} DEPTH`, diagnostics, true) : Math.max(0, least - wallThickness);
    if (wallThickness + depth < least - EPSILON) {
      report(diagnostics, "INVALID_PARAMETER", `A ${what} is at least ${mmText(least)} deep with its wall, and the wall ${definition.wall} is ${mmText(wallThickness)} thick. Make DEPTH at least ${mmText(least - wallThickness)}, or leave it out.`, definition.location);
      continue;
    }
    if (depth > segment.availableDepth + EPSILON) {
      report(diagnostics, "FURNITURE_OUTSIDE_ROOM", `${what} on ${definition.wall} stands ${mmText(depth)} out into ${roomName}, which is ${mmText(segment.availableDepth)} across there. Make DEPTH at most ${mmText(segment.availableDepth)}.`, definition.location);
      continue;
    }
    const far = segment.fixed - inward * wallThickness;
    const near = segment.fixed + inward * depth;
    const [low, high] = [Math.min(far, near), Math.max(far, near)];
    const footprint = horizontal
      ? [{ x: alongStart, y: low }, { x: alongEnd, y: low }, { x: alongEnd, y: high }, { x: alongStart, y: high }]
      : [{ x: low, y: alongStart }, { x: high, y: alongStart }, { x: high, y: alongEnd }, { x: low, y: alongEnd }];
    shafts.push({ type: what, wall: definition.wall, room: roomName, side, offset, width, depth, wallThickness, footprint, flue: flueOf(what, footprint), location: definition.location });
  }
  if (shafts.length > 0) plan.shafts = shafts;
  // A SINK or COOKTOP wholly inside a CABINET or ISLAND is set into its worktop. The floor in front of the unit serves
  // it; where the unit keeps less than it needs, it keeps its own strip, from the unit's edge.
  for (const item of plan.furniture) {
    const unit = worktopUnit(item, plan.furniture);
    if (!unit) continue;
    const box = boxIn(unit, item);
    const facing = insetFacing(unit, box);
    item.setInto = { type: unit.type as "CABINET" | "ISLAND", facing };
    (unit.insets ??= []).push({ type: item.type as WorktopInset["type"], ...box, facing });
    const own = item.clearance[0]?.depth ?? 0;
    const served = unit.clearance.find((clearance) => clearance.where === facing)?.depth ?? 0;
    if (own <= served + EPSILON) {
      item.clearance = [];
      continue;
    }
    const [origin, along, , inward] = unit.footprint as [Point, Point, Point, Point];
    const at = (a: number, d: number): Point => ({
      x: origin.x + (along.x - origin.x) * a / unit.width + (inward.x - origin.x) * d / unit.depth,
      y: origin.y + (along.y - origin.y) * a / unit.width + (inward.y - origin.y) * d / unit.depth
    });
    const edge = facing === "FRONT" ? unit.depth : 0;
    const far = facing === "FRONT" ? edge + own : -own;
    item.clearance = [{ where: facing, depth: own, area: [at(box.a0, edge), at(box.a1, edge), at(box.a1, far), at(box.a0, far)] }];
  }
  // With a COOKTOP in the same open space, an OVEN is a built-in one, with no hob of its own.
  const compoundOf = (item: ResolvedFurniture): string => spaceByName.get(item.room)?.compound ?? item.room;
  const cooktops = new Set(plan.furniture.filter((item) => item.type === "COOKTOP").map(compoundOf));
  for (const item of plan.furniture) {
    if (item.type === "OVEN" && cooktops.has(compoundOf(item))) item.hob = false;
  }

  const oppositeSide = (side: WallName): WallName => side === "DIAGONAL" ? side : side === "TOP" ? "BOTTOM" : side === "BOTTOM" ? "TOP" : side === "RIGHT" ? "LEFT" : "RIGHT";
  const alongValue = (point: Point, side: WallSide): number => side === "TOP" || side === "BOTTOM" ? point.x : point.y;
  const openingPoints = (segment: WallSegment, side: WallSide, start: number, end: number): { start: Point; end: Point } => ({
    start: side === "TOP" || side === "BOTTOM" ? { x: start, y: segment.centerFixed } : { x: segment.centerFixed, y: start },
    end: side === "TOP" || side === "BOTTOM" ? { x: end, y: segment.centerFixed } : { x: segment.centerFixed, y: end }
  });
  const hostWalls = (opening: ResolvedOpening): ResolvedWall[] => openingHostWalls(plan, opening);
  // Where the wall faces are, and the clear floor on each side of an opening that has a space there.
  const finishOpening = (opening: ResolvedOpening, hosts: ResolvedWall[], clearanceDepth: number | undefined): void => {
    const space = spaceByName.get(opening.component);
    let inside = 0;
    let outside = 0;
    for (const wall of hosts) {
      const indoorSide = wall.type !== "OUTER" || indoor(space);
      inside = Math.max(inside, wall.type === "OUTER" ? (indoorSide ? wall.inside : wall.outside) : wall.thickness / 2);
      outside = Math.max(outside, wall.type === "OUTER" ? (indoorSide ? wall.outside : wall.inside) : wall.thickness / 2);
    }
    opening.faces = { inside, outside };
    const depth = clearanceDepth ?? (opening.type === "WINDOW" ? WINDOW_CLEARANCE : PASSAGE_CLEARANCE);
    opening.clearance = [];
    if (depth <= 0 || opening.edge) return;
    // Nobody walks through an opening with a railing across all of it.
    if (clearanceDepth === undefined && railedAcross(plan, opening)) return;
    const horizontal = opening.side === "TOP" || opening.side === "BOTTOM";
    const span = opening.side === "DIAGONAL"
      ? Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y)
      : horizontal ? opening.end.x - opening.start.x : opening.end.y - opening.start.y;
    const along = opening.side === "DIAGONAL"
      ? { x: (opening.end.x - opening.start.x) / span, y: (opening.end.y - opening.start.y) / span }
      : horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const inward = openingInward(opening);
    // A door's leaf sweeps as far as the leaf is wide, so the landing on the side it swings into reaches at least that far.
    const hinged = opening.type === "DOOR" && !opening.overhead && !opening.slide;
    const leaf = hinged ? doorLeafWidth(opening.width) / (opening.leaves ?? 1) : 0;
    // Nobody walks through a door's frame: a hinged door's landing is as wide as the way through, between its jambs.
    const jamb = hinged ? doorFrame(opening.width) : 0;
    const front = opening.swing === "OUTWARD" ? depth : Math.max(depth, leaf);
    const back = opening.swing === "OUTWARD" ? Math.max(depth, leaf) : depth;
    opening.clearance.push({ where: "FRONT", depth: front, area: wallRectangle(opening.start, along, inward, jamb, span - jamb, inside, inside + front) });
    // Doors and openings lead somewhere: keep a landing on the far side too, when a space is there.
    const beyond = hosts.some((wall) => wall.rooms.some((name) => name !== opening.component && spaceByName.get(name)?.compound !== space?.compound));
    if (opening.type !== "WINDOW" && beyond) {
      const away = { x: -inward.x, y: -inward.y };
      const near = (a: number): Point => ({ x: opening.start.x + along.x * a + away.x * outside, y: opening.start.y + along.y * a + away.y * outside });
      opening.clearance.push({ where: "BACK", depth: back, area: edgeRectangle(near(jamb), near(span - jamb), away, back) });
    }
  };

  // BETWEEN=[A,B]: find the longest run of wall shared by A and B (or A and the outside), and place the
  // opening on the wall of the space it swings into (B, or the indoor space when one side is OUTSIDE).
  const neighbourList = (name: string): string => {
    const members = new Set(descendants(name).map((room) => room.name));
    const found: string[] = [];
    for (const wall of plan.walls) {
      const own = wallRooms(wall).filter((room) => members.has(room));
      if (own.length === 0) continue;
      const others = acrossWall(wall, (room) => members.has(room));
      for (const other of others.length > 0 ? others : wall.type === "OUTER" ? [OUTSIDE] : []) {
        if (!found.includes(other)) found.push(other);
      }
    }
    return found.length > 0 ? found.join(", ") : "none";
  };
  // A room under a stair's higher flights has a wall to the rest of the stair, with steps behind it: no way through.
  const stairInside = (rooms: readonly string[]): ResolvedRoom | undefined => rooms.map((name) => spaceByName.get(name)).find((space) => space && takenCells(space).length > 0);
  const againstSteps = (wall: Pick<ResolvedWall, "start" | "end" | "rooms">): boolean => {
    const stair = stairInside(wall.rooms);
    return stair !== undefined && stairBeside(stair, wall) === "STEPS";
  };
  const noDoorUnderStair = (room: string, stair: string, swapped = false): string => {
    const space = spaceByName.get(stair);
    const flight = space?.stair;
    // On the floor inside an L, say, it stands neither under the stair nor over it.
    const claims = space ? takenCells(space).filter((claim) => descendants(room).some(({ name }) => name === claim.room)) : [];
    const beside = space && claims.length > 0 && claims.every(({ bounds }) => freeFloors(space).some((box) => overlapsBox(box, bounds))) ? `${room} stands on the floor ${describeFreeFloor(space)} of ${stair}` : undefined;
    if (flight?.part === "TOP") return `${beside ?? `${room} stands over the first steps of ${stair}`}: behind the wall between them is the drop to the stair, so nobody can go through it. Put the door of ${room} in another of its walls. To leave the stairwell open to ${room}, write an OPENING there instead: a railing stands across it.`;
    const inner = flight && flight.floor > 0 && swapped ? ` To open onto the floor ${flight.shape === "U" ? "in front of its short flight" : `inside the ${flight.shape}`}, name the stair first: BETWEEN=[${stair},${room}] OPENING=OUTWARD.` : "";
    return `${beside ?? `${room} is under ${stair}`}: the wall between them has the stair's steps behind it, so nobody can go through it. Put the door of ${room} in another of its walls${beside ? "" : ", at the end where the stair is high"}. To leave the steps open to ${room} instead, write an OPENING there: it takes the wall away, and nobody goes through.${inner}`;
  };
  const placeBetween = (definition: OpeningDefinition, width: number, turned = false): { wall: string; offset: number; hinge?: DoorHinge; swing?: DoorSwing } | undefined => {
    const [first, second] = definition.between!;
    for (const name of [first, second]) {
      if (name !== OUTSIDE && !spaceByName.has(name)) {
        if (wrongStorey(name, definition.location)) return undefined;
        report(diagnostics, "UNKNOWN_ROOM", `${definition.openingType} BETWEEN names unknown room ${name}.${didYouMean(name, [...spaceByName.keys(), OUTSIDE]) || " Use a ROOM or TERRACE name, or OUTSIDE."}`, definition.location);
        return undefined;
      }
    }
    if (first === second || (first === OUTSIDE && second === OUTSIDE)) {
      report(diagnostics, "INVALID_BETWEEN", `${definition.openingType} BETWEEN needs two different spaces.`, definition.location);
      return undefined;
    }
    const into = second === OUTSIDE ? first : second;
    const from = into === second ? first : second;
    const intoMembers = new Set(descendants(into).map((room) => room.name));
    const fromMembers = from === OUTSIDE ? undefined : new Set(descendants(from).map((room) => room.name));
    const intoRoom = spaceByName.get(into)!;
    if (fromMembers && spaceByName.get(from)!.compound === intoRoom.compound) {
      report(diagnostics, "INVALID_BETWEEN", `${from} and ${into} are merged into one space, so there is no wall between them.`, definition.location);
      return undefined;
    }
    interface Run { vertical: boolean; fixed: number; side: WallSide; start: number; end: number; /** Of the two spaces named themselves, not of rooms merged into them. */ own?: boolean }
    const pieces: Run[] = [];
    // Walls with steps behind them: an OPENING may take one away, but it is no way through.
    const closed: Run[] = [];
    let diagonal: ReturnType<typeof diagonalFace>;
    let underFlight = false;
    for (const seen of plan.walls) {
      // Of two stairs in the same cells, the one this opening names.
      const wall = wallFrom(wallFrom(seen, (room) => intoMembers.has(room)), (room) => fromMembers?.has(room) === true && !intoMembers.has(room));
      const own = wall.rooms.filter((room) => intoMembers.has(room));
      if (own.length !== 1) continue;
      const others = wall.rooms.filter((room) => !intoMembers.has(room));
      const matches = fromMembers ? others.length === 1 && fromMembers.has(others[0]!) : others.length === 0 && wall.type === "OUTER";
      if (!matches) continue;
      const member = spaceByName.get(own[0]!)!;
      const steps = againstSteps(wall);
      if (steps || member.type === "STAIR" && wallInStair(member, wall)) {
        underFlight = true;
        if (definition.openingType !== "OPENING" || member.type === "STAIR") continue;
      }
      if (isDiagonal(wall)) {
        diagonal = diagonalFace(member);
        continue;
      }
      const vertical = Math.abs(wall.start.x - wall.end.x) <= EPSILON;
      const fixed = vertical ? wall.start.x : wall.start.y;
      const side: WallSide = vertical
        ? Math.abs(member.bounds.minX - fixed) <= EPSILON ? "LEFT" : "RIGHT"
        : Math.abs(member.bounds.minY - fixed) <= EPSILON ? "BOTTOM" : "TOP";
      const a = vertical ? wall.start.y : wall.start.x;
      const b = vertical ? wall.end.y : wall.end.x;
      (steps ? closed : pieces).push({ vertical, fixed, side, start: Math.min(a, b), end: Math.max(a, b), own: own[0] === into && (from === OUTSIDE || others[0] === from) });
    }
    if (pieces.length === 0 && !diagonal && underFlight && definition.openingType === "OPENING" && intoRoom.type === "STAIR") {
      // Inside its rectangle a stair has no side to measure along: the opening is measured on the room's.
      const { betweenSide, ...rest } = definition;
      return placeBetween({ ...rest, between: [into, from], ...(betweenSide ? { betweenSide: oppositeSide(betweenSide) } : {}) }, width, true);
    }
    if (definition.betweenSide) {
      const wanted = definition.betweenSide;
      const sides = [...new Set<WallName>([...[...pieces, ...closed].map((piece) => piece.side), ...(diagonal ? ["DIAGONAL" as const] : [])])];
      const kept = pieces.filter((piece) => piece.side === wanted);
      if (wanted !== "DIAGONAL") diagonal = undefined;
      closed.splice(0, closed.length, ...closed.filter((piece) => piece.side === wanted));
      if (sides.length > 0 && kept.length === 0 && closed.length === 0 && !diagonal) {
        report(diagnostics, "ROOMS_NOT_ADJACENT", turned
          // Named the other way round in the plan: the sides are the stair's, across the wall.
          ? `${from} meets ${into} only on its ${sides.map(oppositeSide).join(", ")} side, not ${oppositeSide(wanted)}.`
          : `${into} meets ${from === OUTSIDE ? "the outside" : from} only on its ${sides.join(", ")} side, not ${wanted}.`, definition.location);
        return undefined;
      }
      pieces.splice(0, pieces.length, ...kept);
    }
    // The way onto the stair where there is one, or else the side of its steps.
    if (pieces.length === 0 && !diagonal) pieces.push(...closed);
    if (pieces.length === 0 && !diagonal && underFlight) {
      const [under, stair] = intoRoom.type === "STAIR" ? [from, into] : [into, from];
      report(diagnostics, "ROOMS_NOT_ADJACENT", noDoorUnderStair(under, stair, intoRoom.type === "STAIR"), definition.location);
      return undefined;
    }
    if (pieces.length === 0 && !diagonal) {
      const target = from === OUTSIDE ? "no outer wall" : `no wall shared with ${from}`;
      report(diagnostics, "ROOMS_NOT_ADJACENT", `${into} has ${target}. ${into} borders: ${neighbourList(into)}.`, definition.location);
      return undefined;
    }
    pieces.sort((a, b) => Number(a.vertical) - Number(b.vertical) || a.fixed - b.fixed || a.side.localeCompare(b.side) || a.start - b.start);
    // By where they lie, whichever of the two is named first.
    const runsOf = (pieces: readonly Run[]): Run[] => {
      const runs: Run[] = [];
      for (const piece of pieces) {
        const last = runs[runs.length - 1];
        if (last && last.vertical === piece.vertical && Math.abs(last.fixed - piece.fixed) <= EPSILON && last.side === piece.side
          && Math.abs(last.end - piece.start) <= EPSILON) {
          last.end = piece.end;
        } else {
          runs.push({ ...piece });
        }
      }
      return runs.sort((a, b) => Number(a.vertical) - Number(b.vertical) || a.fixed - b.fixed || a.start - b.start);
    };
    // The stretches the two share: free on the inner face of the room it swings into and on the wall's other face, where
    // a wall may end sooner or a corner stand further in, so the order of the two names says nothing about where it is.
    // A stretch runs on past the line where two merged rooms meet, but the door or opening lies in the wall of one: its
    // `spots` are the pieces of the stretch in the wall of one room on either face.
    interface Piece { start: number; end: number; offset: number }
    interface Shared { run: Run; low: number; high: number; spots: Piece[]; into: Piece[]; from: Piece[] }
    const piecesOn = (name: string, side: WallSide, fixed: number): Piece[] => {
      const segments = segmentsFor(descendants(name), side);
      const offsets = stretchOffsets(segments);
      return segments.flatMap(({ start, end, centerFixed }, index) => (Math.abs(centerFixed - fixed) <= EPSILON ? [{ start, end, offset: offsets[index]! }] : []));
    };
    const joined = (pieces: readonly Piece[]): Array<[number, number]> => pieces.reduce<Array<[number, number]>>((all, { start, end }) => {
      const last = all.at(-1);
      if (last && Math.abs(last[1] - start) <= EPSILON) last[1] = end;
      else all.push([start, end]);
      return all;
    }, []);
    const sharedOn = (runs: readonly Run[]): Shared[] => runs.flatMap((run) => {
      const intoPieces = piecesOn(into, run.side, run.fixed);
      const fromPieces = fromMembers ? piecesOn(from, opposite(run.side), run.fixed) : [];
      return joined(intoPieces).flatMap(([start, end]): Shared[] => {
        const low = Math.max(start, run.start);
        const high = Math.min(end, run.end);
        // Toward the outside, or steps, which have no face to measure along: clear of the wall that ends the stretch.
        const half = defaults.innerThickness / 2;
        const faces: Array<[number, number]> = fromPieces.length > 0 ? joined(fromPieces) : [[run.start > start + EPSILON ? low + half : low, run.end < end - EPSILON ? high - half : high]];
        return faces.flatMap(([faceLow, faceHigh]): Shared[] => {
          const [from, to] = [Math.max(low, faceLow), Math.min(high, faceHigh)];
          if (to - from <= EPSILON) return [];
          const within = ({ start: a, end: b, offset }: Piece, start = from, end = to): Piece[] => {
            const piece = { start: Math.max(a, start), end: Math.min(b, end), offset: offset + Math.max(a, start) - a };
            return piece.end - piece.start > EPSILON ? [piece] : [];
          };
          const [inner, outer] = [intoPieces.flatMap((piece) => within(piece)), fromPieces.flatMap((piece) => within(piece))];
          return [{ run, low: from, high: to, into: inner, from: outer, spots: outer.length > 0 ? inner.flatMap((piece) => outer.flatMap((other) => within(piece, other.start, other.end))) : inner }];
        });
      });
    });
    const fits = ({ start, end }: Pick<Piece, "start" | "end">): boolean => end - start + EPSILON >= width;
    // An opening too wide for the wall of one room may still stand across the walls of two merged rooms, seen from the
    // other side, which check warns about.
    const spotsOf = (stretch: Shared): { spots: Piece[]; across?: true } => stretch.spots.some(fits) || definition.openingType !== "OPENING" ? { spots: stretch.spots.filter(fits) }
      : stretch.into.some(fits) ? { spots: stretch.into.filter(fits) }
        : { spots: stretch.from.filter(fits), across: true };
    // The longest it fits on.
    const longestOf = (shared: readonly Shared[]): Shared | undefined => shared.reduce<Shared | undefined>((most, stretch) => {
      const [here, there] = [spotsOf(stretch).spots.length > 0, most !== undefined && spotsOf(most).spots.length > 0];
      return !most || (here && !there) || (here === there && stretch.high - stretch.low > most.high - most.low + EPSILON) ? stretch : most;
    }, undefined);
    const whole = longestOf(sharedOn(runsOf(pieces)));
    // Of that, the part that is the named rooms' own, where it fits: BETWEEN=[Hall,Living] is not the kitchen's wall while
    // Living, which merges Kitchen, has room for it.
    const best = longestOf(whole ? sharedOn(runsOf(pieces.filter((piece) => piece.own)))
      .filter(({ run, low, high, spots }) => run.fixed === whole.run.fixed && run.side === whole.run.side && low >= whole.low - EPSILON && high <= whole.high + EPSILON && spots.some(fits)) : []) ?? whole;
    // A diagonal is one stretch, used when it is longer than the longest straight one: the part free on both its faces.
    if (diagonal) {
      const other = [...fromMembers ?? []].map((name) => spaceByName.get(name)!).filter((member) => member.half && member.x.join() === diagonal!.room.x.join() && member.y.join() === diagonal!.room.y.join()).map(diagonalFace).find((found) => found !== undefined);
      const along = (point: Point): number => (point.x - diagonal!.start.x) * diagonal!.along.x + (point.y - diagonal!.start.y) * diagonal!.along.y;
      const from = other ? Math.max(0, along(other.start)) : 0;
      const clear = (other ? Math.min(diagonal.length, along(other.start) + other.length) : diagonal.length) - from;
      if (clear > (whole ? whole.high - whole.low : 0) + EPSILON) {
        if (clear + EPSILON < width) {
          report(diagnostics, "BETWEEN_TOO_NARROW", `The wall shared by ${first} and ${second} has ${Math.round(clear)}mm clear, but the ${definition.openingType.toLowerCase()} is ${Math.round(width)}mm wide.`, definition.location);
          return undefined;
        }
        const at = definition.at ?? "START";
        const margin = Math.min(100, (clear - width) / 2);
        const offset = from + (at === "START" ? margin : at === "END" ? clear - margin - width : (clear - width) / 2);
        const wall = `${diagonal.room.name}_DIAGONAL`;
        if (definition.openingType !== "DOOR" || definition.doorType) return { wall, offset };
        const start = { x: diagonal.start.x + diagonal.along.x * offset, y: diagonal.start.y + diagonal.along.y * offset };
        const end = { x: start.x + diagonal.along.x * width, y: start.y + diagonal.along.y * width };
        const leftAtEnd = leftAtEndOf({ side: "DIAGONAL", normal: diagonal.inward, start, end });
        return { wall, offset, hinge: definition.hinge ?? ((at === "END") === leftAtEnd ? "LEFT" : "RIGHT"), swing: definition.swing ?? "INWARD" };
      }
    }
    const { spots, across } = best ? spotsOf(best) : { spots: [] };
    if (!best || spots.length === 0) {
      const longest = Math.max(0, ...(best?.spots ?? []).map(({ start, end }) => end - start));
      const length = best ? best.high - best.low : 0;
      const merged = best && length + EPSILON >= width ? [...new Set([into, from].flatMap((name) => descendants(name).length > 1 ? [name] : []))] : [];
      report(
        diagnostics,
        "BETWEEN_TOO_NARROW",
        `The wall shared by ${first} and ${second} has ${Math.round(longest)}mm clear${merged.length > 0 ? ` in the wall of one room: its ${Math.round(length)}mm are the walls of rooms merged into ${merged.join(" and ")}, and a ${definition.openingType.toLowerCase()} lies in one of them` : ""}, ${merged.length > 0 ? "and" : "but"} the ${definition.openingType.toLowerCase()} is ${Math.round(width)}mm wide.`,
        definition.location
      );
      return undefined;
    }
    const at = definition.at ?? "START";
    const clearance = Math.min(100, (best.high - best.low - width) / 2);
    const wanted = at === "START" ? best.low + clearance : at === "END" ? best.high - clearance - width : (best.low + best.high - width) / 2;
    // There, or as near as the wall of one room allows.
    const [{ offset }] = spots.map((spot) => {
      const position = Math.min(spot.end - width, Math.max(spot.start, wanted));
      return { position, offset: spot.offset + position - spot.start };
    }).sort((a, b) => Math.abs(a.position - wanted) - Math.abs(b.position - wanted) || a.position - b.position) as [{ position: number; offset: number }];
    const side = best.run.side;
    if (definition.openingType !== "DOOR" || definition.doorType) return across ? { wall: `${from}_${opposite(side)}`, offset } : { wall: `${into}_${side}`, offset };
    const leftAtEnd = side === "BOTTOM" || side === "RIGHT";
    const hingeAtEnd = at === "END";
    return {
      wall: `${into}_${side}`,
      offset,
      hinge: definition.hinge ?? (hingeAtEnd === leftAtEnd ? "LEFT" : "RIGHT"),
      swing: definition.swing ?? "INWARD"
    };
  };

  // STEPS on a door or opening: down to the ground from its outer face.
  const layDoorSteps = (opening: ResolvedOpening, definition: OpeningDefinition, hosts: ResolvedWall[]): void => {
    const what = `This ${definition.openingType}'s STEPS=${definition.steps}`;
    if (context.level && context.level !== "GROUND") {
      report(diagnostics, "STEPS_NO_GROUND", `${what} ${context.level === "ABOVE" ? "would start above" : "would start below"} the ground: outside steps go down to the ground, from the ground storey only. Remove STEPS.`, definition.location);
      return;
    }
    const names = [...new Set(hosts.flatMap((wall) => wall.rooms))];
    const terrace = names.map((name) => spaceByName.get(name)!).find((space) => space.type === "TERRACE");
    if (terrace) {
      report(diagnostics, "STEPS_NOT_OUTSIDE", `${what} would go down onto the terrace ${terrace.name}, which is level with the floor. Remove STEPS here; where the terrace needs steps down to the ground, write STEPS WALL=${terrace.name}_${openSides(terraceSides, terrace.name)[0] ?? "BOTTOM"}, the side they go down from.`, definition.location);
      return;
    }
    if (hosts.length === 0 || hosts.some((wall) => wall.type !== "OUTER")) {
      report(diagnostics, "STEPS_NOT_OUTSIDE", `${what} would go down inside the house: it leads to ${names.filter((name) => name !== opening.component).join(" and ") || "no outside"}. Outside steps go down to the ground from a door in an outer wall. Remove STEPS.`, definition.location);
      return;
    }
    const building = [
      ...plan.walls.filter((wall) => wall.type === "OUTER").map(wallPoints),
      ...spaces.filter((space) => space.type === "TERRACE").flatMap((space) => space.outline?.pieces ?? [])
    ];
    outsideSteps.push(doorSteps(opening, definition.steps!, building));
  };

  for (const definition of document.definitions) {
    if (definition.kind !== "opening") continue;
    const width = length(definition.width, `${definition.openingType} WIDTH`, diagnostics);
    let wallName: string;
    let offset: number;
    let hingeChoice = definition.hinge;
    let swingChoice = definition.swing;
    if (definition.between) {
      const between = placeBetween(definition, width);
      if (!between) continue;
      wallName = between.wall;
      offset = between.offset;
      hingeChoice = between.hinge;
      swingChoice = between.swing;
    } else {
      wallName = definition.wall!;
      offset = length(definition.offset!, `${definition.openingType} OFFSET`, diagnostics, true);
    }
    const match = wallName.match(/^(.*)_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/);
    if (!match || !match[1]) {
      report(diagnostics, "INVALID_WALL_REFERENCE", wallReferenceMessage(wallName), definition.location);
      continue;
    }
    const roomName = match[1];
    const side = match[2] as WallName;
    if (!spaceByName.has(roomName)) {
      if (wrongStorey(roomName, definition.location)) continue;
      report(diagnostics, "UNKNOWN_OPENING_WALL", `Unknown room wall ${wallName}.${didYouMean(roomName, spaceByName.keys()).replace(/\?$/, `_${side}?`) || ` Rooms: ${spaces.map((room) => room.name).join(", ")}.`}`, definition.location);
      continue;
    }
    // On a DIAGONAL the opening runs along the one diagonal face of the half room (or of the compound's only half).
    let face: ReturnType<typeof diagonalFace>;
    if (side === "DIAGONAL") {
      const faces = descendants(roomName).filter((member) => member.half).map(diagonalFace).filter((found) => found !== undefined);
      face = faces[0];
      const problem = faces.length > 1
        ? `${roomName} has ${faces.length} diagonals; name the half room it is in: ${faces.map((found) => `${found.room.name}_DIAGONAL`).join(" or ")}.`
        : !face ? `${roomName} has no diagonal wall: only a ROOM with HALF has one, and none stands between two halves merged into one space.`
        : offset + width > face.length + EPSILON ? `${definition.openingType} does not fit on ${wallName} at OFFSET ${Math.round(offset)}mm with WIDTH ${Math.round(width)}mm. Usable wall length: ${Math.round(face.length)}mm.`
        : undefined;
      if (problem) {
        report(diagnostics, "OPENING_OUTSIDE_WALL", problem, definition.location);
        continue;
      }
    }
    const segmentsOnWall = side === "DIAGONAL" ? [] : segmentsFor(descendants(roomName), side);
    const placed = face ? { segment: undefined, localOffset: offset } : placeOnWall(segmentsOnWall, offset, width);
    if (!placed) {
      const usable = segmentsOnWall.map((segment) => Math.round(segment.end - segment.start));
      const offsets = stretchOffsets(segmentsOnWall);
      // What parts the wall there, and the nearest OFFSET on either side of it.
      const rooms = [...new Set(segmentsOnWall.map(({ room }) => room.name))];
      const parted = segmentsOnWall.some(({ gap }) => gap !== undefined)
        ? ` Another space has taken the rest of that side.`
        : rooms.length > 1 ? ` These are the walls of ${rooms.slice(0, -1).join(", ")} and ${rooms.at(-1)}, merged, one after another, and a ${definition.openingType.toLowerCase()} lies in the wall of one of them.` : "";
      const spots = parted ? segmentsOnWall.flatMap((segment, index) => {
        const [low, high] = [offsets[index]!, offsets[index]! + segment.end - segment.start - width];
        return high >= low - EPSILON ? [Math.ceil(low - EPSILON), Math.floor(high + EPSILON)].map((at) => Math.max(low, Math.min(high, at))) : [];
      }) : [];
      const nearest = [Math.max(...spots.filter((at) => at <= offset)), Math.min(...spots.filter((at) => at > offset))].filter(Number.isFinite);
      report(
        diagnostics,
        "OPENING_OUTSIDE_WALL",
        `${definition.openingType} does not fit on ${wallName} at OFFSET ${Math.round(offset)}mm with WIDTH ${Math.round(width)}mm. Usable wall lengths: ${usable.length === 0 ? "none (no wall on that side)" : parted && segmentsOnWall.some(({ gap }) => gap !== undefined) ? segmentsOnWall.map((segment, index) => `${usable[index]}mm from OFFSET ${Math.round(offsets[index]!)}mm`).join(" and ") : usable.map((value) => `${value}mm`).join(" + ")}.${parted}${nearest.length > 0 ? ` The nearest that fits: ${nearest.map((at) => `OFFSET=${Math.round(at * 10) / 10}mm`).join(" or ")}.` : parted ? ` Make WIDTH at most ${Math.max(...usable)}mm.` : ""}`,
        definition.location
      );
      continue;
    }
    const alongStart = (placed.segment?.start ?? 0) + placed.localOffset;
    const at = (distance: number): Point => ({ x: face!.start.x + face!.along.x * distance, y: face!.start.y + face!.along.y * distance });
    const points = placed.segment ? openingPoints(placed.segment, side as WallSide, alongStart, alongStart + width) : { start: at(offset), end: at(offset + width) };
    // A garage door opens overhead, a SLIDING or POCKET one along its wall: they have no hinge and no swing.
    const swinging = definition.openingType === "DOOR" && !definition.doorType;
    const pair = swinging && definition.leaves === 2;
    const leaves = pair ? 2 : undefined;
    const sliding = definition.doorType === "SLIDING" || definition.doorType === "POCKET" ? definition.doorType : undefined;
    const opening: ResolvedOpening = {
      type: definition.openingType,
      wall: wallName,
      room: roomName,
      component: (placed.segment?.room ?? face!.room).name,
      side,
      ...(face ? { normal: face.inward } : {}),
      offset,
      width,
      hinge: swinging && !pair ? hingeChoice ?? "LEFT" : undefined,
      ...(definition.hinge && swinging && !pair ? { hingeWritten: true as const } : {}),
      swing: swinging ? swingChoice ?? "INWARD" : undefined,
      ...(leaves ? { leaves } : {}),
      ...(sliding
        ? { slide: { type: sliding, to: definition.leaves === 2 ? "BOTH" as const : definition.slide ?? "START", ...(sliding === "SLIDING" ? { face: definition.swing ?? "INWARD" } : {}) } }
        : definition.doorType ? { overhead: definition.doorType as GarageDoorType } : {}),
      ...(definition.tall && definition.openingType === "WINDOW" ? { tall: true as const } : {}),
      ...(definition.ceiling && definition.openingType === "WINDOW" ? { ceiling: true as const } : {}),
      ...(definition.glass && definition.openingType === "DOOR" ? { glass: true as const } : {}),
      ...(definition.entrance && definition.openingType === "DOOR" ? { entrance: true as const } : {}),
      start: points.start,
      end: points.end,
      wallThickness: 0,
      faces: { inside: 0, outside: 0 },
      clearance: [],
      inferred: definition.isInferred,
      between: definition.between,
      location: definition.location
    };
    const hosts = hostWalls(opening);
    opening.wallThickness = Math.max(0, ...hosts.map((wall) => wall.thickness));
    const inside = opening.type === "OPENING" ? stairInside(hosts.flatMap((wall) => wall.rooms)) : undefined;
    if (inside && stairBeside(inside, opening, true) === "STEPS") opening.edge = true;
    const clearanceDepth = definition.clearance ? length(definition.clearance, `${definition.openingType} CLEARANCE`, diagnostics, true) : undefined;
    finishOpening(opening, hosts, clearanceDepth);
    if (definition.curtains && face) {
      const low = Math.max(0, offset - CURTAIN_STACK);
      const high = Math.min(face.length, offset + width + CURTAIN_STACK);
      opening.curtains = wallRectangle(face.start, face.along, face.inward, low, high, opening.faces.inside, opening.faces.inside + CURTAIN_DEPTH);
    } else if (definition.curtains && placed.segment) {
      // The curtains hang along the inner wall face and run on past the window, as far as the wall goes.
      const inward = inwardOf(side as WallSide);
      const low = Math.max(placed.segment.start, alongStart - CURTAIN_STACK);
      const high = Math.min(placed.segment.end, alongStart + width + CURTAIN_STACK);
      const horizontal = side === "TOP" || side === "BOTTOM";
      const origin = horizontal ? { x: 0, y: placed.segment.centerFixed } : { x: placed.segment.centerFixed, y: 0 };
      const along = horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 };
      opening.curtains = wallRectangle(origin, along, inward, low, high, opening.faces.inside, opening.faces.inside + CURTAIN_DEPTH);
    }
    plan.openings.push(opening);
    if (definition.steps) layDoorSteps(opening, definition, hosts);

    if (opening.type !== "DOOR" || opening.inferred || hosts.length === 0 || hosts.some((wall) => wall.type !== "INNER")) continue;
    const otherNames = new Set(hosts.flatMap((wall) => wall.rooms).filter((name) => name !== opening.component));
    if (otherNames.size !== 1) continue;
    const otherName = otherNames.values().next().value!;
    // On a stair's side of the wall of a room under it there is no side of the stair to measure along.
    const beside = spaceByName.get(otherName);
    if (beside?.type === "STAIR" && wallInStair(beside, opening)) continue;
    const otherSide = oppositeSide(side);
    if (face) {
      // The other half's face lies on the same grid diagonal, so the door keeps its place and measures from there.
      const other = diagonalFace(spaceByName.get(otherName)!)!;
      const otherOffset = (opening.start.x - other.start.x) * other.along.x + (opening.start.y - other.start.y) * other.along.y;
      if (otherOffset < -EPSILON || otherOffset + width > other.length + EPSILON) {
        // The other half's usable stretch, measured along this wall.
        const low = Math.max(0, offset - otherOffset);
        const high = Math.min(face!.length, offset - otherOffset + other.length);
        report(diagnostics, "DOOR_COUNTERPART_FIT", `The door on ${wallName} at OFFSET ${Math.round(offset)}mm does not fit the adjoining room ${otherName}, whose side of the diagonal runs from ${Math.round(low)}mm to ${Math.round(high)}mm along ${wallName}. Use an OFFSET from ${Math.ceil(low)}mm to ${Math.floor(high - width)}mm.`, definition.location);
        continue;
      }
      const counterpart: ResolvedOpening = {
        ...opening,
        wall: `${otherName}_DIAGONAL`,
        room: otherName,
        component: otherName,
        normal: other.inward,
        offset: otherOffset,
        hinge: opening.hinge && (opening.hinge === "LEFT" ? "RIGHT" : "LEFT"),
        swing: opening.swing && (opening.swing === "INWARD" ? "OUTWARD" : "INWARD"),
        ...otherFace(opening),
        inferred: true,
        inferredFrom: wallName
      };
      finishOpening(counterpart, hostWalls(counterpart), clearanceDepth);
      plan.openings.push(counterpart);
      continue;
    }
    const targetSegments = segmentsFor(descendants(otherName), otherSide as WallSide);
    const targetOffsets = stretchOffsets(targetSegments);
    let target: { segment: WallSegment; offset: number } | undefined;
    // The room's stretch on this wall, not another of its walls that runs past the same place.
    const line = side === "TOP" || side === "BOTTOM" ? opening.start.y : opening.start.x;
    for (const [index, segment] of targetSegments.entries()) {
      if (alongStart >= segment.start - EPSILON && alongStart + width <= segment.end + EPSILON
        && (!target || Math.abs(segment.centerFixed - line) < Math.abs(target.segment.centerFixed - line) - EPSILON)) {
        target = { segment, offset: targetOffsets[index]! + alongStart - segment.start };
      }
    }
    if (!target) {
      report(diagnostics, "DOOR_COUNTERPART_FIT", `${wallName} does not fit the adjoining room ${otherName}.`, definition.location);
      continue;
    }
    const duplicate = plan.openings.some((candidate) => candidate.type === "DOOR" && candidate.room === otherName
      && candidate.side === otherSide && Math.abs(candidate.offset - target!.offset) <= EPSILON && Math.abs(candidate.width - width) <= EPSILON);
    if (duplicate) continue;
    const counterpart: ResolvedOpening = {
      ...opening,
      wall: `${otherName}_${otherSide}`,
      room: otherName,
      component: target.segment.room.name,
      side: otherSide,
      offset: target.offset,
      hinge: opening.hinge && (opening.hinge === "LEFT" ? "RIGHT" : "LEFT"),
      swing: opening.swing && (opening.swing === "INWARD" ? "OUTWARD" : "INWARD"),
      ...otherFace(opening),
      inferred: true,
      inferredFrom: wallName
    };
    finishOpening(counterpart, hostWalls(counterpart), clearanceDepth);
    plan.openings.push(counterpart);
  }

  const uniqueOpenings = new Map<string, ResolvedOpening>();
  for (const opening of plan.openings) {
    const key = [opening.type, opening.room, opening.side, Math.round(opening.offset * 1e7), Math.round(opening.width * 1e7)].join(":");
    const existing = uniqueOpenings.get(key);
    if (!existing || existing.inferred && !opening.inferred) uniqueOpenings.set(key, opening);
  }
  plan.openings = [...uniqueOpenings.values()];
  setDoorsInWindows(plan.openings);

  // A building has one main entrance.
  const [mainDoor, ...moreMain] = plan.openings.filter((opening) => opening.entrance && !opening.inferred);
  for (const door of moreMain) {
    report(diagnostics, "SEVERAL_ENTRANCES", `The DOOR on ${door.wall} is a second main entrance: the one on ${mainDoor!.wall} at OFFSET ${Math.round(mainDoor!.offset)}mm is marked too. A building has one: leave ENTRANCE=TRUE on the door people come in by, and remove it from the other.`, door.location);
  }

  // A SLIDING or POCKET door without SLIDE slides toward the end with more free wall beside it; START when they tie.
  const unsaid = new Set(document.definitions.filter((definition) => definition.kind === "opening" && definition.doorType && !definition.slide).map((definition) => definition.location.line));
  for (const opening of plan.openings) {
    const slide = opening.slide;
    if (!slide || slide.to === "BOTH" || opening.inferred || !unsaid.has(opening.location.line)) continue;
    const to = slideRoom(plan, opening, slide, "END").free > slideRoom(plan, opening, slide, "START").free + 1 ? "END" : "START";
    for (const same of plan.openings) if (same.slide && same.location.line === opening.location.line) same.slide = { ...same.slide, to };
  }

  for (const opening of plan.openings) {
    if (opening.inWindow === undefined || !opening.slide) continue;
    const window = plan.openings.find((candidate) => candidate.type === "WINDOW" && candidate.location.line === opening.inWindow);
    if (slidesInFrame(opening, window)) opening.slide = { ...opening.slide, inFrame: true };
  }

  // Connections: each physical door or opening once, with the spaces on both sides.
  const seenPassages = new Set<string>();
  for (const opening of plan.openings) {
    if (opening.type === "WINDOW") continue;
    const key = [Math.round(opening.start.x), Math.round(opening.start.y), Math.round(opening.end.x), Math.round(opening.end.y)].join(":");
    if (seenPassages.has(key)) continue;
    seenPassages.add(key);
    const hosts = hostWalls(opening);
    const others = [...new Set(hosts.flatMap((wall) => wall.rooms).filter((name) => name !== opening.component))];
    let other: string;
    if (others.length === 0) other = OUTSIDE;
    else if (others.length === 1) other = others[0]!;
    else {
      diagnostics.push({
        code: "OPENING_SPANS_ROOMS",
        message: `The ${opening.type.toLowerCase()} on ${opening.wall} at OFFSET ${Math.round(opening.offset)}mm spans the walls of ${others.join(" and ")}. Move it so it opens onto one room.`,
        severity: "warning",
        location: opening.location
      });
      continue;
    }
    if (opening.edge) continue;
    if (opening.type === "DOOR" && hosts.some(againstSteps)) {
      const [room, stair] = spaceByName.get(opening.component)?.type === "STAIR" ? [other, opening.component] : [opening.component, other];
      report(diagnostics, "ROOMS_NOT_ADJACENT", noDoorUnderStair(room, stair), opening.location);
      continue;
    }
    // Onto two stairs in the same cells: the one it names, and each whose foot or head it is in front of.
    const partner = (name: string): string | undefined => hosts.map((wall) => wall.stacked?.[name]).find((found) => found !== undefined);
    const named = (name: string): boolean => name === opening.component || opening.between?.includes(name) === true;
    const sides = [opening.component, other].map((name) => {
      const pair = [name, partner(name)].filter((found) => found !== undefined);
      if (pair.length < 2) return pair;
      const reached = pair.filter((found) => named(found) || openingReaches(spaceByName.get(found)!, opening, spaceByName.get(found)!.stair!.part === "TOP" ? "HEAD" : "FOOT"));
      return reached.length > 0 ? reached.sort((a, b) => Number(named(b)) - Number(named(a))) : [name];
    });
    for (const own of sides[0]!) for (const across of sides[1]!) {
      const connection: ResolvedConnection = {
        type: opening.type,
        rooms: [own, across],
        wall: opening.wall,
        location: opening.location
      };
      if (opening.type === "DOOR" && opening.swing) connection.swingsInto = opening.swing === "INWARD" ? own : across;
      plan.connections.push(connection);
    }
  }

  // An exterior flight meets a terrace or the land directly. A head over open
  // air is not an exit, nor is the foot of a stair above the ground.
  for (const stair of plan.stairs) {
    if (!stair.stair?.outside) continue;
    const passage = stairPassage(stair, defaults.innerThickness / 2);
    const axis = passage.start.y === passage.end.y ? "x" : "y";
    const fixed = axis === "x" ? "y" : "x";
    const low = Math.min(passage.start[axis], passage.end[axis]);
    const high = Math.max(passage.start[axis], passage.end[axis]);
    const spans = new Map<string, number>();
    for (const wall of plan.walls) {
      if (wall.thickness || !wall.rooms.includes(stair.name) || wall.start[fixed] !== passage.start[fixed] || wall.end[fixed] !== passage.start[fixed]) continue;
      const adjacent = wall.rooms.find((name) => name !== stair.name);
      if (adjacent ? spaceByName.get(adjacent)?.type !== "TERRACE" : stair.stair.part !== "BOTTOM" || context.level !== "GROUND") continue;
      const other = adjacent ?? OUTSIDE;
      const overlap = Math.min(high, wall.end[axis]) - Math.max(low, wall.start[axis]);
      if (overlap > 0) spans.set(other, (spans.get(other) ?? 0) + overlap);
    }
    for (const [other, span] of spans) {
      if (span >= 600) plan.connections.push({ type: "OPENING", rooms: [stair.name, other], passage, wall: stair.name, location: stair.location });
    }
  }

  if (outsideSteps.length > 0) plan.steps = outsideSteps;
  const railingLines = document.definitions.filter((definition) => definition.kind === "railing");
  if (railingLines.length > 0) {
    // A railing leaves out the steps, and every door and opening in or beside its edge, whichever face of the wall that is on.
    const gaps = plan.openings.filter((opening) => opening.type !== "WINDOW").flatMap((opening) => {
      const inward = openingInward(opening);
      return [0, opening.faces.inside, -opening.faces.outside].map((by) => ({
        start: { x: opening.start.x + inward.x * by, y: opening.start.y + inward.y * by },
        end: { x: opening.end.x + inward.x * by, y: opening.end.y + inward.y * by }
      }));
    });
    const posts = [...framed.flatMap(({ root }) => root.roof?.posts ?? root.carport?.posts ?? []), ...columns.map((column) => column.outline),
      // A wall as high as a railing stands in its place.
      ...outsideWalls.filter(({ height }) => (height ?? Infinity) >= RAILING_HEIGHT).map(({ footprint }) => footprint)];
    const railings = terraceRailings(railingLines, terraceSides, [...outsideSteps, ...gaps, ...plan.connections.flatMap(c => c.passage ? [c.passage] : [])], posts, defaults.outerThickness);
    if (railings.length > 0) plan.railings = railings;
  }

  // What OFFSET runs along on each side of each space: its usable wall pieces laid end to end.
  for (const space of spaces) {
    const lengths: Partial<Record<WallName, number>> = {};
    const own = (side: WallSide): WallSegment[] => segmentsFor(descendants(space.name), side);
    const stretches = { TOP: own("TOP"), BOTTOM: own("BOTTOM"), LEFT: own("LEFT"), RIGHT: own("RIGHT") };
    for (const side of ["TOP", "BOTTOM", "LEFT", "RIGHT"] as const) {
      lengths[side] = stretches[side].reduce((sum, segment) => sum + (segment.gap ?? 0) + segment.end - segment.start, 0);
    }
    recordStretches(space, stretches);
    const diagonals = descendants(space.name).filter((member) => member.half).map(diagonalFace).filter((found) => found !== undefined);
    if (diagonals.length === 1) lengths.DIAGONAL = diagonals[0]!.length;
    space.wallLengths = lengths;
  }

  // ROOF: one a storey, its pitch and overhang in range, and the walls GABLES names on this storey.
  const roofs: ResolvedRoof[] = [];
  for (const definition of document.definitions) {
    if (definition.kind !== "roof" || definition.over !== undefined) continue;
    if (roofs.length > 0) {
      const where = context.storey ? `STOREY ${context.storey}` : "The plan";
      report(diagnostics, "DUPLICATE_ROOF", `${where} already has a ROOF on line ${roofs[0]!.location.line}: one ROOF covers every part of a storey with nothing above it. Remove this one, or merge the two.`, definition.location);
      continue;
    }
    const type = definition.type ?? "HIP";
    const pitch = definition.pitch?.value ?? defaultPitch(type);
    if (definition.pitch && (pitch < ROOF_PITCH_MIN || pitch > ROOF_PITCH_MAX)) {
      report(diagnostics, "ROOF_PITCH_RANGE", `ROOF PITCH=${definition.pitch.raw} is outside ${ROOF_PITCH_MIN} to ${ROOF_PITCH_MAX} degrees. Write PITCH=${Math.min(ROOF_PITCH_MAX, Math.max(ROOF_PITCH_MIN, Math.round(pitch)))}${pitch < ROOF_PITCH_MIN ? ", or TYPE=FLAT for a flat roof" : ""}.`, definition.location);
    }
    const overhang = definition.overhang ? length(definition.overhang, "ROOF OVERHANG", diagnostics, true) : type === "FLAT" ? 0 : ROOF_OVERHANG;
    if (overhang > ROOF_OVERHANG_MAX) {
      report(diagnostics, "ROOF_OVERHANG_RANGE", `ROOF OVERHANG=${definition.overhang!.raw} is more than ${mmText(ROOF_OVERHANG_MAX)}: eaves stand out at most ${ROOF_OVERHANG_MAX / 1000}m past the walls. Write OVERHANG=${mmText(ROOF_OVERHANG_MAX)} or less; for a covered space beyond, draw a TERRACE TYPE=CARPORT.`, definition.location);
    }
    const gables: GableWall[] = [];
    for (const wall of definition.gables ?? []) {
      const match = wall.match(/^(.*)_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/);
      if (!match || !match[1]) {
        report(diagnostics, "INVALID_WALL_REFERENCE", `ROOF GABLES: ${wallReferenceMessage(wall)}`, definition.location);
        continue;
      }
      const space = spaceByName.get(match[1]);
      if (!space) {
        if (wrongStorey(match[1], definition.location)) continue;
        report(diagnostics, "UNKNOWN_ROOF_WALL", `ROOF GABLES names ${wall}, but there is no ${match[1]} here.${didYouMean(match[1], spaceByName.keys()).replace(/\?$/, `_${match[2]}?`) || ` Rooms: ${spaces.map((room) => room.name).join(", ")}.`}`, definition.location);
        continue;
      }
      if (gables.some((gable) => gable.wall === wall)) {
        report(diagnostics, "DUPLICATE_NAME", `ROOF GABLES names ${wall} twice. Remove one.`, definition.location);
        continue;
      }
      gables.push({ wall, room: space.compound, side: match[2] as WallName });
    }
    const kneeWall = definition.kneeWall && length(definition.kneeWall, "ROOF KNEE_WALL", diagnostics);
    if (kneeWall !== undefined && (context.above || context.level !== "ABOVE" || kneeWall >= context.height!)) {
      report(diagnostics, "INVALID_KNEE_WALL", `Use KNEE_WALL only on the top storey above ground, below its ${context.height ?? DEFAULT_STOREY_HEIGHT}mm height. Move the roof there or leave KNEE_WALL out.`, definition.location);
    }
    roofs.push({
      ...(kneeWall !== undefined ? { kneeWall } : {}),
      type,
      pitch,
      overhang,
      ...(type === "SHED" ? { down: definition.down ?? "BOTTOM" } : {}),
      gables,
      ...(joined.size > 0 ? { covers: [...joined.keys()] } : {}),
      ...(context.storey ? { storey: context.storey } : {}),
      location: definition.location
    });
  }

  if (roofs.length > 0) plan.roofs = roofs;
  return plan;
}

/** A SLIDING door seen from its other side: its leaf hangs on the same face of the wall, which that room calls the other way. */
function otherFace(opening: ResolvedOpening): Pick<ResolvedOpening, "slide"> {
  const slide = opening.slide;
  return slide?.face ? { slide: { ...slide, face: slide.face === "INWARD" ? "OUTWARD" : "INWARD" } } : {};
}

const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", LEFT: "RIGHT", RIGHT: "LEFT" };

/**
 * The side a lean-to over a terrace falls towards: away from the house wall it leans on, the side of the terrace with
 * the most of its edge against the house, or BOTTOM for a terrace on its own.
 */
function awayFromHouse(members: ResolvedRoom[]): WallSide {
  const against: Record<WallSide, number> = { TOP: 0, BOTTOM: 0, LEFT: 0, RIGHT: 0 };
  for (const member of members) {
    for (const edge of member.outline?.edges ?? []) {
      if (edge.beyond === "BUILDING") against[edgeSide(edge)] += Math.hypot(edge.end.x - edge.start.x, edge.end.y - edge.start.y);
    }
  }
  let house: WallSide | undefined;
  for (const side of ["TOP", "BOTTOM", "LEFT", "RIGHT"] as const) {
    if (against[side] > EPSILON && (house === undefined || against[side] > against[house] + EPSILON)) house = side;
  }
  return house ? OPPOSITE[house] : "BOTTOM";
}

/** Whether the grounds of two terrace compounds share a stretch of an edge. */
function groundsMeet(one: ResolvedRoom[], other: ResolvedRoom[]): boolean {
  const edges = (members: ResolvedRoom[]): OutlineEdge[] => members.flatMap((member) => (member.outline?.edges ?? []).filter((edge) => edge.beyond === "TERRACE"));
  const shared = (a: OutlineEdge, b: OutlineEdge, along: "x" | "y", across: "x" | "y"): boolean =>
    [a.start, a.end, b.start, b.end].every((point) => Math.abs(point[across] - a.start[across]) < 1)
    && Math.min(Math.max(a.start[along], a.end[along]), Math.max(b.start[along], b.end[along])) - Math.max(Math.min(a.start[along], a.end[along]), Math.min(b.start[along], b.end[along])) > 1;
  return edges(one).some((a) => edges(other).some((b) => shared(a, b, "x", "y") || shared(a, b, "y", "x")));
}

/** Whether some edge of a terrace compound's ground on side `down` is open to the air, for a lean-to to fall towards. */
function fallsToOpen(members: ResolvedRoom[], down: WallSide): boolean {
  return members.some((member) => (member.outline?.edges ?? []).some((edge) => edge.beyond !== "BUILDING" && edge.beyond !== "MEMBER" && edgeSide(edge) === down));
}

const SPACE_KINDS = new Set(["room", "terrace", "stair", "void"]);
const STOREY_KINDS = new Set(["room", "terrace", "stair", "void", "opening", "furniture", "roof", "column", "shaft", "partition", "steps", "railing"]);

function hasErrors(diagnostics: Diagnostic[]): boolean {
  return diagnostics.some((diagnostic) => diagnostic.severity === "error");
}

/**
 * Measures the house by its outer walls: the rectangle round their outer faces, on every storey. A terrace, porch or
 * carport has no outer walls of its own, so it is not counted. Without outer walls the grid's own measure stays.
 */
function measureHouse(plan: ResolvedPlan): void {
  const faces = plan.walls.filter((wall) => wall.type === "OUTER").flatMap(wallPoints);
  if (!plan.grid || faces.length === 0) return;
  const xs = faces.map((point) => point.x);
  const ys = faces.map((point) => point.y);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  const dimensions: [number, number] = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
  plan.grid.outerDimensions = dimensions;
  plan.grid.outerBounds = bounds;
  plan.grid.outerArea = dimensions[0] * dimensions[1];
  plan.grid.perimeter = 2 * (dimensions[0] + dimensions[1]);
}

/**
 * Resolves a parsed plan: a building's grid, spaces, walls, openings and furniture, then the checks; or a plot spec's
 * land, sockets with the buildings plugged into them (through options.placed), paths and plants (plot.ts).
 * Diagnostics are in plan.diagnostics.
 */
/**
 * Resolve a parsed plan into its rooms, walls, openings and furniture, and check it. A plan with options is resolved as
 * `options.selection` picks them, or else as they are picked by default, and then checked in every selection
 * checkedSelections lists, so each option is checked once against the defaults: a problem only another selection has is
 * reported with the options it was found with.
 */
/**
 * Resolves a plan read by parsePlan: its rooms, walls, doors, windows and furniture with their geometry, and every
 * diagnostic, given at the plan's JSON (its line, column and pointer).
 */
export function resolvePlan(document: PlanDocument, parseDiagnostics: Diagnostic[] = [], options: ResolveOptions = {}): ResolvedPlan {
  const plan = resolveDocument(document, parseDiagnostics, options);
  if (document.json) plan.diagnostics = withoutEchoes(locateDiagnostics(plan.diagnostics, document.json), parseDiagnostics);
  else if (document.unread) plan.diagnostics = [...parseDiagnostics];
  return plan;
}

function resolveDocument(document: PlanDocument, parseDiagnostics: Diagnostic[] = [], options: ResolveOptions = {}): ResolvedPlan {
  if (!hasOptions(document)) return resolveSelected(document, parseDiagnostics, options);
  const setup = optionSetup(document);
  const written = [...parseDiagnostics, ...setup.diagnostics];
  const valid = !setup.diagnostics.some((diagnostic) => diagnostic.severity === "error");
  const picks = valid ? checkedSelections(setup, document) : [defaultSelection(setup)];
  const documents = picks.map((picked) => applySelection(document, picked));
  // The first selection with each line: the one whose INFER values it is held to, as plandl infer writes them.
  const home = new Map<number, number>();
  documents.forEach((selected, index) => {
    for (const definition of selected.definitions) if (!home.has(definition.location.line)) home.set(definition.location.line, index);
  });
  if (options.selection !== undefined) {
    const picked = normalizeSelection(setup, options.selection);
    const plan = resolveSelected(applySelection(document, picked), written, options);
    plan.options = { groups: setup.groups, picked };
    // A line's INFER holds the facts of its home selection, as plandl infer writes them, so check --option holds it to
    // those, whatever this selection makes of the line: it agrees with plain check on a plan plandl infer wrote.
    // Only lines with INFER values matter, so a plan without them is resolved once, as before.
    const same = (a: readonly string[], b: readonly string[]): boolean => [...a].sort().join("\n") === [...b].sort().join("\n");
    const homeOf = (line: number): number | undefined => {
      const index = home.get(line);
      return index === undefined || same(picks[index]!, picked) ? undefined : index;
    };
    const inferring = new Set(
      applySelection(document, picked)
        .definitions.filter((definition) => "inferred" in definition && Object.keys(definition.inferred).length > 0)
        .map((definition) => definition.location.line)
        .filter((line) => homeOf(line) !== undefined)
    );
    if (inferring.size === 0) return plan;
    const kept = plan.diagnostics.filter((diagnostic) => diagnostic.code !== "INFER_MISMATCH" || !inferring.has(diagnostic.location?.line ?? -1));
    const elsewhere = [...new Set([...inferring].map((line) => homeOf(line)!))].sort((a, b) => a - b);
    for (const index of elsewhere) {
      for (const diagnostic of resolveSelected(documents[index]!, [], options).diagnostics) {
        const line = diagnostic.location?.line ?? -1;
        if (diagnostic.code === "INFER_MISMATCH" && inferring.has(line) && homeOf(line) === index) kept.push(diagnostic);
      }
    }
    plan.diagnostics = kept;
    return plan;
  }
  const selections: ResolvedSelection[] = picks.map((picked, index) => {
    const selected = documents[index]!;
    return { picked, document: selected, plan: resolveSelected(selected, index === 0 ? written : [], options) };
  });
  const plan = selections[0]!.plan;
  // While the defaults have errors, the warnings they hide would be reported as other options': report only errors.
  const defaultsValid = !hasErrors(plan.diagnostics);
  const belongs = (diagnostic: Diagnostic, index: number): boolean => {
    if (index > 0 && !defaultsValid && diagnostic.severity !== "error") return false;
    if (diagnostic.code === "INFER_MISMATCH" && diagnostic.location) return home.get(diagnostic.location.line) === index;
    return true;
  };
  const seen = new Set<string>();
  const merged: Diagnostic[] = [];
  selections.forEach((selection, index) => {
    const beyond = pickedBeyond(setup, selection.picked);
    for (const diagnostic of selection.plan.diagnostics) {
      const key = diagnosticKey(diagnostic);
      if (seen.has(key) || !belongs(diagnostic, index)) continue;
      seen.add(key);
      merged.push(index === 0 ? diagnostic : { ...diagnostic, message: `${capitalize(describePicked(beyond))}: ${diagnostic.message}`, options: beyond });
    }
  });
  plan.diagnostics = merged;
  plan.options = { groups: setup.groups, picked: selections[0]!.picked };
  recordSelections(plan, selections);
  return plan;
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Resolve the lines of one selection, or of a plan without options, and check them. */
function resolveSelected(document: PlanDocument, parseDiagnostics: Diagnostic[], options: ResolveOptions): ResolvedPlan {
  if (document.plot) {
    const plot = resolvePlot(document, parseDiagnostics, options);
    if (!hasErrors(plot.diagnostics)) analyzePlan(plot, document);
    return plot;
  }
  const storeyDefinitions = document.definitions.filter((definition) => definition.kind === "storey");
  if (storeyDefinitions.length === 0) {
    // A single implicit storey: the plan resolves exactly as it always has, with no storey fields.
    const diagnostics = [...parseDiagnostics];
    for (const definition of document.definitions) {
      if (definition.kind === "stair" || definition.kind === "void") {
        const command = definition.kind.toUpperCase();
        report(
          diagnostics,
          "STOREY_REQUIRED",
          `${command} ${definition.name} needs storeys: ${definition.kind === "stair" ? "a stair rises to the storey above" : "a void opens onto the storey below"}. Start each storey with STOREY NAME=... HEIGHT=3m and put its rooms after it.`,
          definition.location
        );
      }
    }
    const apartment = readApartment(document.definitions, diagnostics);
    const plan = resolveLayout(document, diagnostics, {});
    if (apartment) plan.apartment = apartment;
    markGlassDoors(plan);
    measureHouse(plan);
    if (!hasErrors(diagnostics)) analyzePlan(plan, document);
    return plan;
  }
  return resolveStoreys(document, parseDiagnostics);
}

function resolveStoreys(document: PlanDocument, parseDiagnostics: Diagnostic[]): ResolvedPlan {
  const diagnostics = [...parseDiagnostics];
  const storeyDefinitions = document.definitions.filter((definition): definition is StoreyDefinition => definition.kind === "storey");

  // Assign every line to the STOREY block it follows. GRID, GRIDLINE, DEFAULT and BEARING apply to all storeys and come first.
  const storeyNames: string[] = [];
  const heights: number[] = [];
  const basements: boolean[] = [];
  const storeyOf = new Map<Definition, number>();
  let current = -1;
  for (const definition of document.definitions) {
    if (definition.kind === "storey") {
      if (storeyNames.includes(definition.name)) {
        report(diagnostics, "DUPLICATE_STOREY", `Duplicate storey name: ${definition.name}.`, definition.location);
      }
      storeyNames.push(definition.name);
      basements.push(definition.basement === true);
      heights.push(definition.height ? length(definition.height, `STOREY ${definition.name} HEIGHT`, diagnostics) : DEFAULT_STOREY_HEIGHT);
      current = storeyNames.length - 1;
      continue;
    }
    if (STOREY_KINDS.has(definition.kind)) {
      if (current < 0) {
        report(diagnostics, "PART_OUTSIDE_STOREY", `This plan has storeys, so every space, opening, furniture, COLUMN and ROOF line belongs under a STOREY line. Move this line below STOREY NAME=${storeyDefinitions[0]!.name}.`, definition.location);
        continue;
      }
      storeyOf.set(definition, current);
    } else if (current >= 0 && (definition.kind === "default" || definition.kind === "apartment" || definition.kind === "bearing" || definition.kind === "gridline")) {
      report(diagnostics, "GLOBAL_IN_STOREY", `${definition.kind.toUpperCase()} applies to every storey. Move it out of the storey, into the plan.`, definition.location);
    }
  }

  // The lines have the storeys lowest first, by their levels; the first that is no basement is the ground storey.
  const groundIndex = Math.max(0, basements.indexOf(false));

  // Names are unique across the whole building, so RoomName_SIDE and BETWEEN never need a storey prefix.
  // A stair keeps its name on both storeys it joins.
  const nameStorey = new Map<string, string>();
  for (const definition of document.definitions) {
    if (!SPACE_KINDS.has(definition.kind) || !storeyOf.has(definition)) continue;
    const space = definition as RoomDefinition;
    const storey = storeyNames[storeyOf.get(definition)!]!;
    const previous = nameStorey.get(space.name);
    if (previous !== undefined) {
      report(diagnostics, "DUPLICATE_ROOM", `${space.name} is already defined${previous === storey ? "" : ` on storey ${previous}`}. Names are unique across all storeys.`, space.location);
      continue;
    }
    nameStorey.set(space.name, storey);
  }

  const parts: StairPart[][] = storeyNames.map(() => []);
  for (const definition of document.definitions) {
    if (definition.kind === "stair" && storeyOf.has(definition)) {
      const index = storeyOf.get(definition)!;
      if (index === storeyNames.length - 1) {
        report(diagnostics, "STAIR_NO_STOREY_ABOVE", `STAIR ${definition.name} is on ${storeyNames[index]}, the top storey, but a stair rises to the next STOREY. Declare a STOREY after this one, or move the stair to the storey it starts from.`, definition.location);
        continue;
      }
      parts[index]!.push({ definition, part: "BOTTOM", from: storeyNames[index]!, to: storeyNames[index + 1]!, rise: heights[index]! });
      parts[index + 1]!.push({ definition, part: "TOP", from: storeyNames[index]!, to: storeyNames[index + 1]!, rise: heights[index]! });
    }
    if (definition.kind === "void" && storeyOf.get(definition) === 0) {
      report(diagnostics, "VOID_ON_FIRST_STOREY", `VOID ${definition.name} is on the first storey, so there is nothing below it to open onto. Put it on the storey above the double-height room.`, definition.location);
    }
  }

  const seen = new Set(diagnostics.map((diagnostic) => diagnosticKey(diagnostic)));
  // From the top down, as the roofs over a storey's terraces come down under what stands above them; the problems are
  // still told from the bottom up.
  const layouts: ResolvedPlan[] = [];
  const problems: Diagnostic[][] = [];
  for (let index = storeyNames.length - 1; index >= 0; index -= 1) {
    const storey = storeyNames[index]!;
    const subset: PlanDocument = {
      definitions: document.definitions.filter((definition) =>
        definition.kind === "grid" || definition.kind === "gridline" || definition.kind === "default" || definition.kind === "bearing" || storeyOf.get(definition) === index)
    };
    const elsewhere = new Map([...nameStorey].filter(([, owner]) => owner !== storey));
    for (const part of parts[index]!) elsewhere.delete(part.definition.name);
    const local: Diagnostic[] = [];
    const layout = resolveLayout(subset, local, { storey, elsewhere, stairs: parts[index]!, level: index === groundIndex ? "GROUND" : index > groundIndex ? "ABOVE" : "BELOW", height: heights[index]!, ...(layouts[index + 1] ? { above: layouts[index + 1]! } : {}) });
    layouts[index] = layout;
    problems[index] = local;
  }
  for (const local of problems) {
    // GRID, DEFAULT and BEARING are resolved once per storey: report each of their problems once.
    for (const diagnostic of local) {
      const key = diagnosticKey(diagnostic);
      if (seen.has(key)) continue;
      seen.add(key);
      diagnostics.push(diagnostic);
    }
  }

  const first = layouts[0]!;
  const plan: ResolvedPlan = {
    version: document.version?.value ?? BASE_VERSION,
    grid: first.grid,
    defaults: first.defaults,
    storeys: [],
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
  if (first.grid) recordStoreyGrids(first.grid, new Map(layouts.flatMap((layout, index) => (layout.grid ? [[storeyNames[index]!, layout.grid] as const] : []))));
  // The ground storey's floor is at 0, and the basements' below it.
  let elevation = 0 - heights.slice(0, groundIndex).reduce((sum, height) => sum + height, 0);
  layouts.forEach((layout, index) => {
    const storey = storeyNames[index]!;
    const tag = <T extends { storey?: string }>(items: T[], target: T[]): void => {
      for (const item of items) {
        item.storey = storey;
        target.push(item);
      }
    };
    tag(layout.rooms, plan.rooms);
    tag(layout.terraces, plan.terraces);
    tag(layout.stairs, plan.stairs);
    tag(layout.voids, plan.voids);
    tag(layout.walls, plan.walls);
    tag(layout.furniture, plan.furniture);
    tag(layout.openings, plan.openings);
    tag(layout.connections, plan.connections);
    if (layout.roofs) tag(layout.roofs, (plan.roofs ??= []));
    if (layout.columns) tag(layout.columns, (plan.columns ??= []));
    if (layout.shafts) tag(layout.shafts, (plan.shafts ??= []));
    if (layout.steps) tag(layout.steps, (plan.steps ??= []));
    if (layout.railings) tag(layout.railings, (plan.railings ??= []));
    if (layout.partitions) tag(layout.partitions, (plan.partitions ??= []));
    const definition = storeyDefinitions[index]!;
    const area = layout.rooms.filter((room) => room.compound === room.name).reduce((sum, room) => sum + room.area, 0)
      + layout.stairs.filter((stair) => stair.stair?.part === "BOTTOM" && !stair.stair.outside).reduce((sum, stair) => sum + stair.area, 0)
      // The floor inside an L stair is floor on the upper storey too.
      + layout.stairs.filter((stair) => stair.stair?.part === "TOP" && !stair.stair.outside).reduce((sum, stair) => sum + stair.stair!.floor, 0);
    const resolved: ResolvedStorey = {
      name: storey,
      ...(definition.label !== undefined ? { label: definition.label } : {}),
      height: heights[index]!,
      elevation,
      ...(basements[index] ? { basement: true as const } : {}),
      area,
      location: definition.location
    };
    plan.storeys!.push(resolved);
    elevation += heights[index]!;
  });
  const apartment = readApartment(document.definitions, diagnostics);
  if (apartment) plan.apartment = apartment;
  markGlassDoors(plan);
  markDrops(plan);
  riseShafts(plan);
  plan.totalArea = plan.storeys!.reduce((sum, storey) => sum + storey.area, 0);
  const ground = layouts[groundIndex]!;
  measureHouse(plan);
  if (!hasErrors(diagnostics)) resolveBasements(plan, diagnostics);

  if (!hasErrors(diagnostics)) analyzePlan(plan, document);
  return plan;
}

/**
 * Doors above the ground storey with no floor outside: a Juliet balcony each, with a guard across it, so not a way in.
 * When the ground storey itself has no way in from outside, it is taken for a basement, and the doors above it are the
 * entrances they were written as. An apartment's way in is its front door alone: upstairs there is no other.
 */
function markDrops(plan: ResolvedPlan): void {
  const first = groundStorey(plan)!.name;
  const below = new Set(plan.storeys!.filter((storey) => storey.basement).map((storey) => storey.name));
  const grounds = new Set([OUTSIDE, ...plan.terraces.filter((terrace) => terrace.storey === first).map((terrace) => terrace.name)]);
  const entered = plan.connections.some((connection) => connection.storey === first && connection.rooms.some((name) => grounds.has(name)) && connection.rooms.some((name) => !grounds.has(name)));
  if (!entered && !plan.apartment) return;
  plan.connections = plan.connections.filter((connection) => {
    if (connection.storey === first || below.has(connection.storey!) || connection.type !== "DOOR" || !connection.rooms.includes(OUTSIDE)) return true;
    const doors = plan.openings.filter((opening) => opening.type === "DOOR" && !opening.overhead && opening.storey === connection.storey && opening.location.line === connection.location.line);
    for (const door of doors) door.drop = true;
    return doors.length === 0;
  });
}

/**
 * The storeys each CHIMNEY and VENT rises through: its own, then each storey above while that storey stands over it,
 * a room, stair or void of it, or their walls, round the middle of the shaft. It leaves the roof over the last. Past a
 * basement that does not stand over it, it goes on up through the ground.
 */
function riseShafts(plan: ResolvedPlan): void {
  const storeys = plan.storeys ?? [];
  const reach = plan.defaults.outerThickness;
  for (const shaft of plan.shafts ?? []) {
    const xs = shaft.footprint.map((corner) => corner.x);
    const ys = shaft.footprint.map((corner) => corner.y);
    const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    const start = storeys.findIndex((storey) => storey.name === shaft.storey);
    const passes = [shaft.storey!];
    for (let index = start + 1; index < storeys.length; index += 1) {
      const name = storeys[index]!.name;
      const over = [...plan.rooms, ...plan.stairs, ...plan.voids].some((space) => space.storey === name
        && middle.x >= space.bounds.minX - reach && middle.x <= space.bounds.maxX + reach && middle.y >= space.bounds.minY - reach && middle.y <= space.bounds.maxY + reach
        && (middle.x >= space.bounds.minX && middle.x <= space.bounds.maxX || middle.y >= space.bounds.minY && middle.y <= space.bounds.maxY));
      if (over) passes.push(name);
      else if (!storeys[index]!.basement) break;
    }
    shaft.storeys = passes;
  }
}

function diagnosticKey(diagnostic: Diagnostic): string {
  return [diagnostic.code, diagnostic.message, diagnostic.location?.line ?? "", diagnostic.location?.column ?? ""].join("|");
}
