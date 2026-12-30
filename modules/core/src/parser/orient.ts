import { allSpaces } from "../storeys.js";
import { formatString, maskQuoted, splitComment } from "../names.js";
import { isPicked, optionSetup, pickOption, planFor, selectionsFor, selectionsValid } from "../options.js";
import { resolvePlan } from "../resolve.js";
import { findLine, lineLabel } from "../gridlines.js";
import { OUTSIDE } from "../types.js";
import type { Definition, GridLineRef, HalfCorner, PlanDocument, Point, ResolvedPlan, Scalar, WallName, WallSide } from "../types.js";
import { writingsOnWall } from "./orient-walls.js";
import type { TurnedPair, TurnGeometry, Writing } from "./orient-walls.js";
import { parseLines } from "./parser.js";

// Turns a plan to suit its site by rewriting its source, so the wall named _TOP is always the one drawn at the top.
// The plan is mirrored left to right first (when asked), then turned clockwise by quarter turns. Every grid line,
// grid index, wall side, OFFSET, AT, START/END and hinge is rewritten; INFER facts are dropped, since they no longer
// hold. A GRIDLINE keeps its NAME, and every line that refers to it keeps referring to it, but it is written from line
// 0 on its new axis, without FROM. Comments are kept as written. A plan with errors is returned unchanged.
//
// An OFFSET counts a wall's stretches, which a compound space's wall may have several of, and options may change them.
// So the turned plan is resolved, each piece is measured on its walls (orient-walls.ts), and a line whose piece would
// stand elsewhere is written again.

type Step = "MIRROR" | "TURN";

const TURNED: Readonly<Record<WallSide, WallSide>> = { TOP: "RIGHT", RIGHT: "BOTTOM", BOTTOM: "LEFT", LEFT: "TOP" };
const MIRRORED: Readonly<Record<WallSide, WallSide>> = { TOP: "TOP", BOTTOM: "BOTTOM", LEFT: "RIGHT", RIGHT: "LEFT" };
const OTHER_END: Readonly<Record<string, string>> = { START: "END", END: "START", LEFT: "RIGHT", RIGHT: "LEFT" };

function stepsFor(quarterTurns: number, mirror: boolean): Step[] {
  const turns = ((Math.round(quarterTurns) % 4) + 4) % 4;
  return [...(mirror ? ["MIRROR" as const] : []), ...Array.from({ length: turns }, () => "TURN" as const)];
}

function mapSide<Side extends WallName>(side: Side, steps: Step[]): Side {
  if (side === "DIAGONAL") return side;
  return steps.reduce((current, step) => (step === "MIRROR" ? MIRRORED : TURNED)[current as WallSide], side as WallSide) as Side;
}

/** A half room's corner after the steps: both of its legs turn with the plan. */
function mapHalf(half: HalfCorner, steps: Step[]): HalfCorner {
  const legs = half.split("_").map((side) => mapSide(side as WallSide, steps));
  const vertical = legs.find((side) => side === "TOP" || side === "BOTTOM")!;
  return `${vertical}_${legs.find((side) => side !== vertical)}` as HalfCorner;
}

/**
 * Whether a wall on this side runs the other way after the steps, so its low X or Y end becomes its high end. A
 * diagonal counts from its low-X end, so it reverses when that end is no longer on the left.
 */
function reverses(side: WallName, steps: Step[], diagonal?: { x: number; y: number }): boolean {
  let along = diagonal ?? (side === "TOP" || side === "BOTTOM" ? { x: 1, y: 0 } : { x: 0, y: 1 });
  for (const step of steps) along = step === "MIRROR" ? { x: -along.x, y: along.y } : { x: along.y, y: -along.x };
  return diagonal ? along.x < 0 : along.x + along.y < 0;
}

interface GridState {
  x: number[];
  y: number[];
  /** The NAME of each line a GRIDLINE adds, as ResolvedGrid.names has them. */
  names?: { x: Array<string | undefined>; y: Array<string | undefined> };
}

/**
 * Grid lines (absolute, from 0) after the steps. Turning clockwise puts the old Y lines along X. A named line goes
 * with its position, so GRID's line 0 is still at 0 and GRID's own lines still start there.
 */
function orientGrid(grid: GridState, steps: Step[]): GridState {
  let { x, y } = grid;
  let names = grid.names;
  for (const step of steps) {
    // GRID's last line on X: the mirror image of line 0, so the new line 0 is at 0.
    const width = names ? x.filter((_, index) => names!.x[index] === undefined).at(-1)! : x[x.length - 1]!;
    const flipped = x.map((value) => width - value).reverse();
    const flippedNames = names?.x.slice().reverse();
    if (step === "MIRROR") {
      x = flipped;
      if (names) names = { x: flippedNames!, y: names.y };
    } else {
      [x, y] = [y, flipped];
      if (names) names = { x: names.y, y: flippedNames! };
    }
  }
  return { x, y, ...(names ? { names } : {}) };
}

/** Where a point of the plan is after the steps, as orientGrid moves the lines it stands between. */
function orientPoint(grid: GridState, steps: Step[]): (point: Point) => Point {
  const widths = steps.map((_, at) => {
    const { x, names } = orientGrid(grid, steps.slice(0, at));
    return x.filter((_, index) => names?.x[index] === undefined).at(-1)!;
  });
  return (point) => steps.reduce(({ x, y }, step, at) => (step === "MIRROR" ? { x: widths[at]! - x, y } : { x: y, y: widths[at]! - x }), point);
}

/** Grid-index ranges after the steps; counts are the number of grid lines on each axis, minus one. */
function orientRange(x: [number, number], y: [number, number], counts: [number, number], steps: Step[]): { x: [number, number]; y: [number, number] } {
  let [nx, ny] = counts;
  for (const step of steps) {
    const flipped: [number, number] = [nx - x[1], nx - x[0]];
    if (step === "MIRROR") x = flipped;
    else {
      [x, y] = [y, flipped];
      [nx, ny] = [ny, nx];
    }
  }
  return { x, y };
}

function orientIndices(x: number[], y: number[], counts: [number, number], steps: Step[]): { x: number[]; y: number[] } {
  let [nx, ny] = counts;
  for (const step of steps) {
    const flipped = x.map((index) => nx - index);
    if (step === "MIRROR") x = flipped;
    else {
      [x, y] = [y, flipped];
      [nx, ny] = [ny, nx];
    }
  }
  return { x: [...x].sort((a, b) => a - b), y: [...y].sort((a, b) => a - b) };
}

function inMillimetres(length: Scalar): number {
  return length.value * (length.unit === "m" ? 1000 : length.unit === "cm" ? 10 : 1);
}

function mm(value: number): string {
  return `${Number(value.toFixed(1))}mm`;
}

/** Grid lines read best in metres when they fall on a whole 100 mm: 3.5m, but 3795mm. */
function gridLength(value: number): string {
  const rounded = Number(value.toFixed(1));
  return rounded % 100 === 0 ? `${rounded / 1000}m` : mm(rounded);
}

/** The words of a definition line, keeping quoted strings and bracketed arrays whole. */
function words(content: string): string[] {
  const result: string[] = [];
  const masked = maskQuoted(content);
  let current = "";
  let depth = 0;
  for (let index = 0; index < content.length; index += 1) {
    const char = masked[index]!;
    if (char === "[") depth += 1;
    if (char === "]") depth -= 1;
    if (depth === 0 && /\s/.test(char)) {
      if (current) result.push(current);
      current = "";
    } else {
      current += content[index]!;
    }
  }
  if (current) result.push(current);
  return result;
}

class Line {
  readonly keyword: string;
  private readonly fields: Array<[string, string]>;

  constructor(content: string) {
    const [keyword = "", ...rest] = words(content);
    this.keyword = keyword;
    const inferAt = rest.indexOf("INFER");
    this.fields = (inferAt >= 0 ? rest.slice(0, inferAt) : rest).map((word) => {
      const equals = word.indexOf("=");
      return equals < 0 ? [word, ""] : [word.slice(0, equals), word.slice(equals + 1)];
    });
  }

  get(key: string): string | undefined {
    return this.fields.find(([name]) => name === key)?.[1];
  }

  /** Rename keys in place, keeping their order: `rename` returns a key's new name. */
  renameKeys(rename: (key: string) => string): void {
    for (const field of this.fields) field[0] = rename(field[0]);
  }

  copy(): Line {
    const copy = new Line(this.keyword);
    copy.replace(this);
    return copy;
  }

  /** Takes the keyword's fields from another line: a line written anew. */
  replace(other: Line): void {
    this.fields.splice(0, this.fields.length, ...other.fields.map(([key, value]): [string, string] => [key, value]));
  }

  remove(...keys: string[]): void {
    for (const key of keys) {
      const at = this.fields.findIndex(([name]) => name === key);
      if (at >= 0) this.fields.splice(at, 1);
    }
  }

  set(key: string, value: string): void {
    const field = this.fields.find(([name]) => name === key);
    if (field) field[1] = value;
    else this.fields.push([key, value]);
  }

  toString(): string {
    return [this.keyword, ...this.fields.map(([key, value]) => (value === "" ? key : `${key}=${value}`))].join(" ");
  }
}

/** A line's OFFSET in millimetres; undefined for a line without one. */
function offsetOf(line: Line): number | undefined {
  const [, value, unit] = /^([\d.]+)(mm|cm|m)?$/.exec(line.get("OFFSET") ?? "") ?? [];
  return value === undefined ? undefined : Number(value) * (unit === "m" ? 1000 : unit === "cm" ? 10 : 1);
}

function wallLength(plan: ResolvedPlan, room: string, side: WallName, storey: string | undefined): number | undefined {
  const space = allSpaces(plan).find((candidate) => candidate.name === room && candidate.storey === storey && candidate.wallLengths)
    ?? allSpaces(plan).find((candidate) => candidate.name === room && candidate.wallLengths);
  return space?.wallLengths?.[side];
}

/** Ends named by NIGHTSTANDS, the CORNER of a sofa, a desk, a sink, a fireplace, a shower or a bath, a sofa's CHAISE,
 * an ANGLED or ROUNDED wardrobe or cabinet, a walk-in shower's ENTRY, a POOL's STEPS and a table's CHAIRS, each now the other one. */
function swapEnds(line: Line): void {
  for (const key of ["NIGHTSTANDS", "CORNER", "CHAISE", "ANGLED", "ROUNDED", "ENTRY", "STEPS"]) {
    const end = line.get(key);
    if (end && OTHER_END[end]) line.set(key, OTHER_END[end]!);
  }
  // A U-shaped sofa's sides, each with a length of its own: [start,end].
  const reach = /^\[([^,\]]+),([^,\]]+)\]$/.exec(line.get("RETURN") ?? "");
  if (reach) line.set("RETURN", `[${reach[2]!.trim()},${reach[1]!.trim()}]`);
  const chairs = line.get("CHAIRS");
  if (chairs) line.set("CHAIRS", chairs.replace(/\b(START|END)\b/g, (end) => OTHER_END[end]!));
}

/** A line of the turned plan written so that its piece stands where it should. */
function writeOnWall(line: Line, { room, side, offset, padding, turn, swapEnds: swapped }: Writing): void {
  // A door BETWEEN two spaces that the compiler would now find another wall for is written on its own.
  line.remove("BETWEEN", "SIDE", "AT");
  line.set("WALL", formatString(`${room}_${side}`));
  line.set("OFFSET", mm(offset));
  if (padding !== undefined) line.set("PADDING", mm(padding));
  if (turn) {
    const rotate = (Number(line.get("ROTATE") ?? 0) + turn) % 360;
    if (rotate === 0) line.remove("ROTATE");
    else line.set("ROTATE", String(rotate));
  }
  if (swapped) swapEnds(line);
}

/** The plan and the plan turned, for each selection of options either is checked in, and with each checkbox that starts picked cleared. */
function selectionPairs(document: PlanDocument, plan: ResolvedPlan, turned: string): TurnedPair[] {
  const parsed = parseLines(turned);
  const after = selectionsFor(resolvePlan(parsed.document, parsed.diagnostics), parsed.document);
  const pairs = selectionsFor(plan, document).flatMap((selection, index): TurnedPair[] => {
    const same = after[index];
    return same ? [{ before: selection.plan, after: same.plan, has: (definition) => isPicked(definition, selection.picked) }] : [];
  });
  const setup = optionSetup(document);
  const first = setup.groups.flatMap((group) => group.defaults);
  for (const option of setup.groups.flatMap((group) => (group.pick === "ANY" ? group.defaults : []))) {
    const picked = pickOption(setup, first, option, false);
    pairs.push({
      before: resolvePlan(document, [], { selection: picked }),
      after: resolvePlan(parsed.document, parsed.diagnostics, { selection: picked }),
      has: (definition) => isPicked(definition, picked)
    });
  }
  return pairs;
}

function rewrite(definition: Definition, line: Line, plan: ResolvedPlan, steps: Step[], counts: [number, number], mirror: boolean): boolean {
  const atLine = (candidate: { location: { line: number } }): boolean => candidate.location.line === definition.location.line;
  const grid = plan.grid!;
  const turned = orientGrid(grid, steps);
  // A line as the plan refers to it, by the resolved grid's index, and back as the turned plan writes it.
  const index = (ref: GridLineRef, axis: "X" | "Y"): number => findLine(grid, axis, ref) as number;
  const label = (axis: "X" | "Y") => (at: number): string => lineLabel(turned, axis, at);
  switch (definition.kind) {
    case "grid": {
      const own = (axis: "x" | "y"): number[] => turned[axis].filter((_, at) => turned.names?.[axis][at] === undefined);
      line.set("LINES_X", `[${own("x").slice(1).map(gridLength).join(",")}]`);
      line.set("LINES_Y", `[${own("y").slice(1).map(gridLength).join(",")}]`);
      return true;
    }
    case "gridline": {
      const axis = turned.names!.x.includes(definition.name) ? "x" : "y";
      const at = turned[axis][turned.names![axis].indexOf(definition.name)]!;
      const written = new Line(`GRIDLINE NAME=${definition.name}`);
      written.set(axis.toUpperCase(), gridLength(at));
      line.replace(written);
      return true;
    }
    case "room":
    case "terrace":
    case "stair":
    case "void": {
      const range = orientRange(
        [index(definition.x[0], "X"), index(definition.x[1], "X")],
        [index(definition.y[0], "Y"), index(definition.y[1], "Y")],
        counts,
        steps
      );
      line.set("X", `[${range.x.map(label("X")).join(",")}]`);
      line.set("Y", `[${range.y.map(label("Y")).join(",")}]`);
      if (definition.kind === "room" && definition.half) line.set("HALF", mapHalf(definition.half, steps));
      if (definition.kind === "stair") {
        if (definition.up) line.set("UP", mapSide(definition.up, steps));
        if (definition.turn && mirror) line.set("TURN", OTHER_END[definition.turn]!);
      }
      return true;
    }
    case "bearing": {
      const indices = orientIndices(definition.x.map((value) => index(value, "X")), definition.y.map((value) => index(value, "Y")), counts, steps);
      if (indices.x.length > 0) line.set("X", `[${indices.x.map(label("X")).join(",")}]`);
      if (indices.y.length > 0) line.set("Y", `[${indices.y.map(label("Y")).join(",")}]`);
      if (indices.x.length === 0 && line.get("X") !== undefined) line.set("X", "[]");
      if (indices.y.length === 0 && line.get("Y") !== undefined) line.set("Y", "[]");
      return true;
    }
    case "column": {
      const indices = orientIndices([index(definition.x, "X")], [index(definition.y, "Y")], counts, steps);
      line.set("X", label("X")(indices.x[0]!));
      line.set("Y", label("Y")(indices.y[0]!));
      // Turned a quarter, its size along X is along Y. A square or round one has only WIDTH and stays as it is.
      if (definition.depth && steps.filter((step) => step !== "MIRROR").length % 2 === 1) {
        const size = plan.columns?.find(atLine);
        if (!size) return false;
        line.set("WIDTH", mm(size.depth));
        line.set("DEPTH", mm(size.width));
      }
      return true;
    }
    case "opening": {
      const opening = plan.openings.find((candidate) => !candidate.inferred && atLine(candidate));
      if (!opening) return false;
      const flip = reverses(opening.side, steps, opening.side === "DIAGONAL" ? { x: opening.end.x - opening.start.x, y: opening.end.y - opening.start.y } : undefined);
      const hinge = opening.hinge && (mirror ? OTHER_END[opening.hinge]! : opening.hinge);
      if (definition.between) {
        // Beside a stair's steps it is measured on the room's side, whichever is named first; SIDE is the second one's.
        const into = opening.between?.[1] === OUTSIDE ? opening.between[0] : opening.between?.[1];
        line.set("SIDE", mapSide(opening.edge && into !== undefined && opening.room !== into ? mapSide(opening.side, stepsFor(2, false)) : opening.side, steps));
        const at = definition.at ?? "START";
        line.set("AT", flip ? OTHER_END[at] ?? at : at);
      } else {
        const room = opening.wall.slice(0, opening.wall.length - opening.side.length - 1);
        const total = wallLength(plan, room, opening.side, opening.storey);
        if (total === undefined) return false;
        line.set("WALL", formatString(`${room}_${mapSide(opening.side, steps)}`));
        line.set("OFFSET", mm(flip ? total - opening.offset - opening.width : opening.offset));
      }
      if (hinge && (opening.type === "DOOR" || opening.leaves === 1)) line.set("HINGE", hinge);
      // SLIDE names an end of the wall, as AT does; written out, since a default tied between the ends would not turn.
      if (opening.slide && opening.slide.to !== "BOTH") line.set("SLIDE", flip ? OTHER_END[opening.slide.to]! : opening.slide.to);
      return true;
    }
    case "furniture": {
      const item = plan.furniture.find(atLine);
      if (!item) return false;
      const flip = reverses(item.side, steps);
      const room = item.wall.slice(0, item.wall.length - item.side.length - 1);
      const total = wallLength(plan, room, item.side, item.storey);
      if (total === undefined) return false;
      line.set("WALL", formatString(`${room}_${mapSide(item.side, steps)}`));
      line.set("OFFSET", mm(flip ? total - item.offset - item.width : item.offset));
      // A mirror turns every angle the other way; a quarter turn of the plan carries a turned piece with it.
      if (mirror && item.rotate) line.set("ROTATE", String(360 - item.rotate));
      if (flip) swapEnds(line);
      return true;
    }
    case "steps":
    case "railing": {
      const match = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT)$/.exec(definition.wall);
      // A railing on every open side has no side to turn.
      if (!match) return true;
      const side = match[2] as WallSide;
      line.set("WALL", formatString(`${match[1]}_${mapSide(side, steps)}`));
      if (definition.offset && reverses(side, steps)) {
        const total = plan.terraces.find((terrace) => terrace.name === match[1])?.wallLengths?.[side];
        if (total === undefined) return false;
        line.set("OFFSET", mm(total - inMillimetres(definition.offset) - inMillimetres(definition.width!)));
      }
      return true;
    }
    case "partition": {
      const partition = plan.partitions?.find(atLine);
      if (!partition) return false;
      const total = wallLength(plan, partition.room, partition.side, partition.storey);
      if (total === undefined) return false;
      line.set("WALL", formatString(`${partition.room}_${mapSide(partition.side, steps)}`));
      line.set("OFFSET", mm(reverses(partition.side, steps) ? total - partition.offset - partition.width : partition.offset));
      return true;
    }
    case "shaft": {
      const shaft = plan.shafts?.find(atLine);
      if (!shaft) return false;
      const room = shaft.wall.slice(0, shaft.wall.length - shaft.side.length - 1);
      const total = wallLength(plan, room, shaft.side, shaft.storey);
      if (total === undefined) return false;
      line.set("WALL", formatString(`${room}_${mapSide(shaft.side, steps)}`));
      line.set("OFFSET", mm(reverses(shaft.side, steps) ? total - shaft.offset - shaft.width : shaft.offset));
      return true;
    }
    case "roof": {
      // The side a shed roof falls to, and the gable walls' sides, turn with the plan.
      if (definition.down) line.set("DOWN", mapSide(definition.down, steps));
      if (definition.gables) {
        line.set("GABLES", `[${definition.gables.map((wall) => {
          const match = /^(.*)_(TOP|BOTTOM|LEFT|RIGHT|DIAGONAL)$/.exec(wall);
          return match ? formatString(`${match[1]}_${mapSide(match[2] as WallName, steps)}`) : formatString(wall);
        }).join(",")}]`);
      }
      return true;
    }
    default:
      return true;
  }
}

/**
 * The source of the same plan mirrored left to right (when `mirror`) and then turned `quarterTurns` × 90° clockwise,
 * as drawn. Returns the source unchanged when it has errors or there is nothing to turn.
 */
export function orientSource(source: string, quarterTurns: number, mirror = false): string {
  return orient(source, quarterTurns, mirror) ?? source;
}

/**
 * The source of a placed plan mirrored and turned, as orientSource writes it; undefined when it cannot be turned (it
 * has errors).
 */
export function orientPlacedSource(source: string, quarterTurns: number, mirror: boolean): string | undefined {
  return orient(source, quarterTurns, mirror);
}

function orient(source: string, quarterTurns: number, mirror: boolean): string | undefined {
  const steps = stepsFor(quarterTurns, mirror);
  if (steps.length === 0) return source;
  const parsed = parseLines(source);
  if (parsed.document.plot) {
    // A plot has no grid: its corners are where the land's are, and north is where its surveyor drew it.
    throw new Error("a plot spec cannot be turned or mirrored: its corners are the land's, measured on the ground. Turn its buildings with ROTATE and MIRROR on their BUILDING lines instead.");
  }
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  if (!plan.grid || plan.diagnostics.some((diagnostic) => diagnostic.severity === "error") || !selectionsValid(plan)) return undefined;
  const counts: [number, number] = [plan.grid.x.length - 1, plan.grid.y.length - 1];
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const drop = new Set<number>();
  const written = new Map<Definition, { index: number; line: Line; text(): string }>();
  for (const definition of parsed.document.definitions) {
    const index = definition.location.line - 1;
    // Generated counterparts (lines that start with INFER) are recomputed from the turned plan.
    if (definition.kind === "opening" && definition.isInferred) {
      drop.add(index);
      continue;
    }
    const [content, comment] = splitComment(lines[index] ?? "");
    const line = new Line(content.trim());
    // A line of an option is turned with a selection that picks it.
    if (!rewrite(definition, line, planFor(plan, definition), steps, counts, mirror)) return undefined;
    const indent = /^\s*/.exec(content)?.[0] ?? "";
    written.set(definition, { index, line, text: () => `${indent}${line.toString()}${comment ? ` ${comment.trim()}` : ""}` });
  }
  const write = (): string[] => {
    for (const { index, text } of written.values()) lines[index] = text();
    return lines.map((line, index) => (drop.has(index) ? "" : line));
  };
  // Measured on the turned plan's own walls, line for line the same.
  const pairs = selectionPairs(parsed.document, plan, write().join("\n"));
  const geometry: TurnGeometry = {
    point: orientPoint(plan.grid, steps),
    side: (side) => mapSide(side, steps),
    reverses: (side) => reverses(side, steps),
    rotate: (degrees) => (mirror ? (360 - degrees) % 360 : degrees)
  };
  const asFound = new Set<Definition>();
  // A door BETWEEN two spaces without SIDE is on the longest wall they share, which an option may make another: it is
  // left to the compiler there too, when that finds it where it should be with every selection.
  for (const [definition, { line }] of written) {
    if (definition.kind !== "opening" || !definition.between || definition.betweenSide) continue;
    const sides = pairs.flatMap(({ before, has }) => (has(definition) ? before.openings.filter((opening) => !opening.inferred && opening.location.line === definition.location.line).map(({ side }) => side) : []));
    if (new Set(sides).size < 2) continue;
    const asTurned = line.copy();
    const found = (["START", "CENTER", "END"] as const).some((at) => {
      line.replace(asTurned.copy());
      line.remove("SIDE", ...(definition.hinge || at === "CENTER" ? [] : ["HINGE"]));
      line.set("AT", at);
      return writingsOnWall(definition, undefined, selectionPairs(parsed.document, plan, write().join("\n")), geometry).length === 0;
    });
    if (found) asFound.add(definition);
    else line.replace(asTurned);
  }
  let moved = [...written].flatMap(([definition, { index, line }]) => {
    if (asFound.has(definition)) return [];
    const ways = writingsOnWall(definition, offsetOf(line), pairs, geometry);
    return ways.length > 0 ? [{ at: index + 1, line, asTurned: line.copy(), ways, way: 0 }] : [];
  });
  // The compiler may refuse a way to write a piece that stands where it should, as off its wall across a corner of the
  // building: then the next is tried, and the best kept when it refuses them all.
  while (moved.length > 0) {
    for (const { line, asTurned, ways, way } of moved) {
      line.replace(asTurned.copy());
      writeOnWall(line, ways[way] ?? ways[0]!);
    }
    const { document, diagnostics } = parseLines(write().join("\n"));
    const refused = new Set(resolvePlan(document, diagnostics).diagnostics.flatMap(({ severity, location }) => (severity === "error" && location ? [location.line] : [])));
    moved = moved.filter(({ at, ways, way }) => refused.has(at) && way < ways.length).map((one) => ({ ...one, way: one.way + 1 }));
  }
  return write().filter((_, index) => !drop.has(index)).join("\n");
}
