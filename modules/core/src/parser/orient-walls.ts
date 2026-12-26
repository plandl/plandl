import { FIXED_FURNITURE, NIGHTSTAND_WIDTH, ROUND_PLANTS } from "../defaults.js";
import { allSpaces } from "../storeys.js";
import { placeOnWall, runOnFromWall, stretchOffsets, wallStretches } from "../stretches.js";
import type { WallStretch } from "../stretches.js";
import { turnVector } from "../turn.js";
import type { Definition, FurnitureEnd, Point, ResolvedPlan, Scalar, WallSide } from "../types.js";

// Where a piece stands on a wall that runs in several stretches, before a plan is turned and after. OFFSET counts the
// stretches of a compound space's wall from the one that starts lowest, so turned they are not always counted in the
// opposite order: two that start together, or lie beside each other, may swap or keep their places. And an option may
// take a stretch of a wall away, or shorten it, so that one OFFSET counts to two places. So a turned plan's walls are
// read from the turned plan itself, once for each selection of its options, and every piece on them is measured there.

/** A piece on a wall of a resolved plan, as its line places it. */
interface Standing {
  storey: string | undefined;
  room: string;
  side: WallSide;
  offset: number;
  padding: number;
  width: number;
  depth: number;
  /** A turned piece's ROTATE, whole degrees. */
  rotate: number;
  /** How much wall a bed's nightstands take at its START and END, while its back is to that wall. */
  start: number;
  end: number;
  /** What holds it: one stretch, stretches that meet on one line (steps), or one it may run on from (furniture). */
  on: "ONE" | "LINE" | "RUN_ON";
  /** Doors and windows are in the wall's line, everything else at its face. */
  inLine: boolean;
  /** Whether it may be placed from another wall: with ROTATE, or as it is, being round. */
  turns: "ROTATE" | "ROUND" | undefined;
}

/** Where a piece is: its low end along its wall, and how far across the plan its back is. */
interface Place {
  low: number;
  line: number;
}

/** How a piece's line is written so that it stands where it should. */
export interface Writing {
  room: string;
  side: WallSide;
  offset: number;
  /** Only when it is not the one it had. */
  padding?: number;
  /** How much further the piece is turned about its middle than it was, degrees: it is placed from another wall. */
  turn?: number;
  /** Whether what it says of its START and END changes places. */
  swapEnds?: boolean;
}

/** A plan and the plan turned, resolved with the same options picked. */
export interface TurnedPair {
  before: ResolvedPlan;
  after: ResolvedPlan;
  has(definition: Definition): boolean;
}

/** What the turn does to a point of the plan, to a side, and to a piece's ROTATE. */
export interface TurnGeometry {
  point(point: Point): Point;
  side(side: WallSide): WallSide;
  /** Whether a wall on this side then runs the other way, its low X or Y end the high one. */
  reverses(side: WallSide): boolean;
  rotate(degrees: number): number;
}

/** Lengths are written to a tenth of a millimetre: a piece this near is where it should be. */
const NEAR = 0.15;

const millimetres = (length: Scalar): number => length.value * (length.unit === "m" ? 1000 : length.unit === "cm" ? 10 : 1);
const level = (side: WallSide): boolean => side === "TOP" || side === "BOTTOM";
const inward = (side: WallSide): 1 | -1 => (side === "BOTTOM" || side === "LEFT" ? 1 : -1);
const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", LEFT: "RIGHT", RIGHT: "LEFT" };

function stretchesOn(plan: ResolvedPlan, room: string, side: WallSide, storey: string | undefined): readonly WallStretch[] {
  const named = allSpaces(plan).filter((space) => space.name === room);
  const space = named.find((candidate) => candidate.storey === storey) ?? named[0];
  return space ? wallStretches(space, side) : [];
}

const lineOf = (stretch: WallStretch, inLine: boolean): number => (inLine ? stretch.centerFixed : stretch.fixed);

/** Where a piece written with this OFFSET and PADDING stands; undefined when no stretch holds it. */
function placeAt(stretches: readonly WallStretch[], piece: Standing, side: WallSide, offset: number, padding: number): Place | undefined {
  // Turned, a bed takes its nightstands off the wall with it.
  const [before, after] = piece.rotate ? [0, 0] : [piece.start, piece.end];
  // Stretches that meet on one line hold steps and a railing together.
  const joined = piece.on !== "LINE" ? stretches : stretches.reduce<WallStretch[]>((all, stretch) => {
    const last = all.at(-1);
    if (last && Math.abs(last.end - stretch.start) < 1e-6 && Math.abs(last.fixed - stretch.fixed) < 1e-6) all[all.length - 1] = { ...last, end: stretch.end };
    else all.push(stretch);
    return all;
  }, []);
  const placed = placeOnWall(joined, offset - before, before + piece.width + after)
    ?? (piece.on === "RUN_ON" ? runOnFromWall(joined, offset - before) : undefined);
  if (!placed) return undefined;
  return { low: placed.segment.start + placed.localOffset + before, line: lineOf(placed.segment, piece.inLine) + inward(side) * padding };
}

/** The piece a line puts on a wall of this plan; undefined for any other line, and one that has no place in it. */
function standing(plan: ResolvedPlan, definition: Definition): Standing | undefined {
  const own = <Item extends { location: { line: number } }>(items: readonly Item[] | undefined): Item | undefined => items?.find((item) => item.location.line === definition.location.line);
  const plain = { padding: 0, depth: 0, rotate: 0, start: 0, end: 0, on: "ONE", inLine: false, turns: undefined } as const;
  switch (definition.kind) {
    case "furniture": {
      const item = own(plan.furniture);
      if (!item) return undefined;
      const { storey, room, side, offset, padding, width, depth, rotate = 0, nightstands = [] } = item;
      const stand = (end: FurnitureEnd): number => (nightstands.includes(end) ? NIGHTSTAND_WIDTH : 0);
      const turns = ROUND_PLANTS.includes(item.type) ? "ROUND" : item.type in FIXED_FURNITURE ? undefined : "ROTATE";
      return { storey, room, side, offset, padding, width, depth, rotate, start: stand("START"), end: stand("END"), on: "RUN_ON", inLine: false, turns };
    }
    case "partition": {
      const item = own(plan.partitions);
      return item && { ...plain, storey: item.storey, room: item.room, side: item.side, offset: item.offset, padding: item.padding, width: item.width, depth: item.depth, on: "RUN_ON" };
    }
    case "shaft": {
      const item = own(plan.shafts);
      return item && { ...plain, storey: item.storey, room: item.room, side: item.side, offset: item.offset, width: item.width };
    }
    case "opening": {
      const item = plan.openings.find((opening) => !opening.inferred && opening.location.line === definition.location.line);
      if (!item || item.side === "DIAGONAL" || item.edge) return undefined;
      return { ...plain, storey: item.storey, room: item.room, side: item.side, offset: item.offset, width: item.width, inLine: true };
    }
    case "steps":
    case "railing": {
      const match = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/.exec(definition.wall);
      const terrace = match && plan.terraces.find((space) => space.name === match[1]);
      if (!terrace || !definition.offset || !definition.width) return undefined;
      return { ...plain, storey: terrace.storey, room: terrace.name, side: match[2] as WallSide, offset: millimetres(definition.offset), width: millimetres(definition.width), on: "LINE" };
    }
    default:
      return undefined;
  }
}

/** What a line should come to with one selection picked: the piece as it is once turned, and where. */
interface Wanted {
  after: ResolvedPlan;
  piece: Standing;
  place: Place;
  /** The middle of the piece, for one placed from another wall. */
  middle: Point;
}

function wantedIn({ before, after }: TurnedPair, definition: Definition, turned: TurnGeometry): Wanted | undefined {
  const piece = standing(before, definition);
  if (!piece) return undefined;
  const { side, width, depth } = piece;
  const place = placeAt(stretchesOn(before, piece.room, side, piece.storey), piece, side, piece.offset, piece.padding);
  if (!place) return undefined;
  const at = (along: number, out: number): Point => {
    const across = place.line + inward(side) * out;
    return turned.point(level(side) ? { x: along, y: across } : { x: across, y: along });
  };
  const [start, end] = [at(place.low, 0), at(place.low + width, 0)];
  const now = turned.side(side);
  const swapped = turned.reverses(side) ? { start: piece.end, end: piece.start } : {};
  return {
    after,
    piece: { ...piece, ...swapped, side: now, rotate: turned.rotate(piece.rotate) },
    place: level(now) ? { low: Math.min(start.x, end.x), line: start.y } : { low: Math.min(start.y, end.y), line: start.x },
    middle: at(place.low + width / 2, depth / 2)
  };
}

/** The piece as it is when its line is written so. */
function pieceFor(piece: Standing, { turn = 0, swapEnds }: Writing): Standing {
  return { ...piece, rotate: (piece.rotate + turn) % 360, ...(swapEnds ? { start: piece.end, end: piece.start } : {}) };
}

/** How far from its place a piece is when written so, mm: Infinity when it does not stand at all. */
function missedBy(wanted: Wanted, writing: Writing): number {
  const { after, piece, middle, place } = wanted;
  const stretches = stretchesOn(after, writing.room, writing.side, piece.storey);
  const found = placeAt(stretches, pieceFor(piece, writing), writing.side, writing.offset, writing.padding ?? piece.padding);
  if (!found) return Infinity;
  const aim = writing.side === piece.side ? place : placeFrom(writing.side, piece, middle);
  return Math.max(Math.abs(found.low - aim.low), Math.abs(found.line - aim.line));
}

/** Where a piece about this middle is placed on another side, square to it before it is turned. */
const placeFrom = (side: WallSide, { width, depth }: Standing, { x, y }: Point): Place => (level(side)
  ? { low: x - width / 2, line: y - inward(side) * depth / 2 }
  : { low: y - width / 2, line: x - inward(side) * depth / 2 });

/**
 * The ways to write a piece from one side that put it in its place with this selection, the least changed first; or
 * with `slid`, as near it as each stretch has room for it.
 */
function writingsOn(wanted: Wanted, side: WallSide, slid = false): Writing[] {
  const { after, piece, middle } = wanted;
  const from = side === piece.side ? {} : aboutFace(piece, side);
  const aim = side === piece.side ? wanted.place : placeFrom(side, piece, middle);
  const found: Writing[] = [];
  const stretches = stretchesOn(after, piece.room, side, piece.storey);
  const offsets = stretchOffsets(stretches);
  for (const [index, stretch] of stretches.entries()) {
    const low = slid ? Math.max(stretch.start, Math.min(aim.low, stretch.end - piece.width)) : aim.low;
    const offset = offsets[index]! + low - stretch.start;
    const padding = (aim.line - lineOf(stretch, piece.inLine)) * inward(side);
    const same = Math.abs(padding - piece.padding) <= NEAR;
    // Only furniture and partitions stand off their wall.
    if (offset < -NEAR || !same && (piece.on !== "RUN_ON" || padding < -NEAR)) continue;
    // Rounded to a tenth, a piece may no longer fit at the end of its stretch: rounded the other way it does.
    const writing = [Math.round, Math.floor, Math.ceil]
      .map((round): Writing => ({ room: piece.room, side, offset: Math.max(0, round(offset * 10) / 10), ...(same ? {} : { padding: Math.max(0, Math.round(padding * 10) / 10) }), ...from }))
      .find((candidate) => missedBy(wanted, candidate) <= Math.abs(low - aim.low) + NEAR);
    if (writing) found.push(writing);
  }
  return found.sort((a, b) => Math.abs((a.padding ?? piece.padding) - piece.padding) - Math.abs((b.padding ?? piece.padding) - piece.padding));
}

/** What a piece placed from another side needs to face the way it did: the turn, and whether its ends change places. */
function aboutFace({ side: was, turns }: Standing, side: WallSide): Pick<Writing, "turn" | "swapEnds"> {
  if (turns === "ROUND") return {};
  const vectors = (of: WallSide): { along: Point; into: Point } => (level(of)
    ? { along: { x: 1, y: 0 }, into: { x: 0, y: inward(of) } }
    : { along: { x: 0, y: 1 }, into: { x: inward(of), y: 0 } });
  const [from, to] = [vectors(was), vectors(side)];
  const facing = (a: Point, b: Point): boolean => a.x * b.x + a.y * b.y > 0.5;
  const turn = [90, 180, 270].find((degrees) => facing(turnVector(to.into, degrees), from.into))!;
  return { turn, swapEnds: !facing(turnVector(to.along, turn), from.along) };
}

/**
 * The ways to write a line of the turned plan so that its piece stands where it stood, turned, the best first. Those
 * right with each selection that has the piece: on its own wall where that will do, from further off where the wall
 * steps back, or for furniture that may be turned, from another wall of its room with the ROTATE that faces it the same
 * way. Then those right with the first selection that has it, the plan's defaults where they do, and as near as can be
 * with the rest: all there is for a window in a wall that an option shortens from its low end, since one OFFSET cannot
 * count to one place from two. Failing those, the nearest there is on its wall. None when `written`, the OFFSET the
 * line has in the turned plan now, is right already or as near as any, or the line puts nothing on a wall.
 */
export function writingsOnWall(definition: Definition, written: number | undefined, pairs: readonly TurnedPair[], turned: TurnGeometry): Writing[] {
  const wanted = pairs.flatMap((pair) => (pair.has(definition) ? wantedIn(pair, definition, turned) ?? [] : []));
  const first = wanted[0];
  if (!first) return [];
  const { room, side, turns } = first.piece;
  // How many selections it does not stand in at all, and how far from its place it is at most in the others.
  const worth = (misses: readonly number[]): [number, number] => {
    const near = misses.filter((miss) => miss !== Infinity);
    return [misses.length - near.length, Math.max(0, ...near.map((miss) => (miss <= NEAR ? 0 : miss)))];
  };
  const order = (a: [number, number], b: [number, number]): number => a[0] - b[0] || a[1] - b[1];
  // A door BETWEEN two spaces is where the compiler finds their wall.
  const now = wanted.map((one) => (written !== undefined ? missedBy(one, { room, side, offset: written }) : missedBetween(one, definition)));
  const asWritten = worth(now);
  if (order(asWritten, [0, 0]) === 0) return [];
  const across: WallSide[] = level(side) ? ["LEFT", "RIGHT"] : ["BOTTOM", "TOP"];
  const exact = [side, ...(turns ? [OPPOSITE[side], ...across] : [])].flatMap((from) => writingsOn(first, from));
  // One that ends in the thickness of a wall between two stretches cannot start there: it is moved along to the next.
  const found = (exact.length > 0 ? exact : writingsOn(first, side, true))
    .map((writing) => ({ writing, worth: worth(wanted.map((one) => missedBy(one, writing))) }))
    .sort((a, b) => order(a.worth, b.worth));
  return (now[0]! <= NEAR ? found.filter((one) => order(one.worth, asWritten) < 0) : found).map(({ writing }) => writing);
}

/** How far from its place the turned plan has a door BETWEEN two spaces, mm. */
function missedBetween({ after, piece: { side }, place }: Wanted, definition: Definition): number {
  const piece = standing(after, definition);
  const found = piece?.side === side ? placeAt(stretchesOn(after, piece.room, side, piece.storey), piece, side, piece.offset, 0) : undefined;
  return found ? Math.max(Math.abs(found.low - place.low), Math.abs(found.line - place.line)) : Infinity;
}
