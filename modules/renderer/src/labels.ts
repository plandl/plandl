import { allSpaces } from "@plandl/core";
import type { Point, ResolvedPlan, ResolvedRoom } from "@plandl/core";
import { area, clipConvex, occupiedFloor, openingLeaves } from "@plandl/core/geometry";
import type { LabelBox } from "./issues.js";

// Where a space's name and area are written, and how large: on free floor near the middle of the space, at a size that
// fits it.

/**
 * Text belongs to the plan, as a wall or a bed does, so it is sized in plan millimetres whatever the drawing's width: a
 * 2 x 3m room has space for its name in a cottage and in a mansion. A name still too wide for its room is drawn smaller.
 */
export const NAME_SIZE = 260;
export const AREA_SIZE = 200;
export const DIMENSION_SIZE = 200;
/** The least a name is shrunk to. */
const LEAST_NAME_SIZE = 110;

/** A rough width for a line of text, for laying labels out: narrow glyphs (space, point, feet and inch marks) count less. */
export function textWidth(value: string, size: number): number {
  let width = widths.get(value);
  if (width === undefined) {
    width = 0;
    for (const char of value) width += " .′″,".includes(char) ? 0.3 : 0.58;
    if (widths.size > 1000) widths.clear();
    widths.set(value, width);
  }
  return width * size;
}
/** The widths of texts already measured, at size 1: placing a label asks for the same few over and over. */
const widths = new Map<string, number>();

/**
 * A room's label broken at spaces into lines that fit the room's width, using a rough width per character.
 * A label without spaces, or one that fits, stays on one line; a single word wider than the room is never split.
 */
function labelLines(value: string, width: number, size: number): string[] {
  const fits = (candidate: string): boolean => textWidth(candidate, size) <= width;
  if (fits(value) || !value.includes(" ")) return [value];
  const lines: string[] = [];
  for (const word of value.split(/ +/)) {
    const last = lines.at(-1);
    if (last !== undefined && fits(`${last} ${word}`)) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export interface LabelLayout { lines: string[]; nameSize: number; areaSize: number; scale: number }

/** The stretches of floor across a space at a height: where its convex parts meet, they run on as one. */
function floorAcross(shapes: readonly Point[][], y: number): Array<[low: number, high: number]> {
  const spans = shapes.map((shape): [number, number] => {
    const xs = shape.flatMap((a, index) => {
      const b = shape[(index + 1) % shape.length]!;
      if (Math.max(a.y, b.y) < y || Math.min(a.y, b.y) > y) return [];
      return a.y === b.y ? [a.x, b.x] : [a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)];
    });
    return [Math.min(...xs), Math.max(...xs)];
  }).filter(([low, high]) => high > low).sort((a, b) => a[0] - b[0]);
  const joined: Array<[number, number]> = [];
  for (const [low, high] of spans) {
    const last = joined.at(-1);
    if (last && low <= last[1] + 1) last[1] = Math.max(last[1], high);
    else joined.push([low, high]);
  }
  return joined;
}

/**
 * A space's name, broken into lines, and the note under it, at sizes that fit the floor across the point they are
 * centred on: `across` gives the floor at a height, and walls reach `inset` into it at either side.
 */
function fitLabel(value: string, note: string | undefined, at: Point, across: (y: number) => Array<[number, number]>, inset: number, nameSize: number, areaSize: number): LabelLayout {
  // How far the space runs on from the point to the nearer side, along the name and along the note under it.
  const reach = (y: number): number => {
    const floor = across(y).find(([low, high]) => low <= at.x && at.x <= high);
    return floor ? Math.min(at.x - floor[0], floor[1] - at.x) : 0;
  };
  const beside = [reach(at.y), reach(at.y - nameSize)].filter((half) => half > 0);
  // Off the space altogether, as between the arms of a U: nothing to fit it to.
  if (beside.length === 0) return { lines: labelLines(value, Infinity, nameSize), nameSize, areaSize, scale: 0 };
  const width = Math.max(1, 2 * (Math.min(...beside) - inset) - nameSize * 0.3);
  const lines = labelLines(value, width, nameSize);
  const wide = Math.max(...lines.map((text) => textWidth(text, nameSize)), note ? textWidth(note, areaSize) : 0);
  const scale = Math.max(LEAST_NAME_SIZE / nameSize, Math.min(1, width / wide));
  return { lines, nameSize: nameSize * scale, areaSize: areaSize * scale, scale: Math.min(1, width / wide) };
}

/** A polygon with the box round it, and whether it is that box. */
interface Shape { shape: Point[]; box: LabelBox; square: boolean }

/** What a label should not cover, and how bad it is to: `cost` for lying wholly on it. */
export interface LabelObstacle extends Shape { cost: number }

/** Clear floor kept round a label, mm. */
const AIR = 50;
/** The sizes tried, as shares of the full one, and what a step down costs beside covering furniture. */
const SCALES = [1, 0.85, 0.7];
const COST = { covered: 10, away: 0.3, smaller: 1.5 };

function boundsOf(points: readonly Point[]): LabelBox {
  const [xs, ys] = [points.map((point) => point.x), points.map((point) => point.y)];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

const apart = (a: LabelBox, b: LabelBox): boolean => a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY;
const corners = (box: LabelBox): Point[] => [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];

function shapeOf(shape: Point[]): Shape {
  const box = boundsOf(shape);
  return { shape, box, square: Math.abs((box.maxX - box.minX) * (box.maxY - box.minY) - area(shape)) < 1 };
}

/** How much of a label's box lies in a shape, from 0 to 1. */
function share(label: LabelBox, { shape, box, square }: Shape): number {
  if (apart(label, box)) return 0;
  const whole = (label.maxX - label.minX) * (label.maxY - label.minY);
  if (square) return (Math.min(label.maxX, box.maxX) - Math.max(label.minX, box.minX)) * (Math.min(label.maxY, box.maxY) - Math.max(label.minY, box.minY)) / whole;
  const part = clipConvex(shape, corners(label));
  return part.length < 3 ? 0 : area(part) / whole;
}

/** What stands on one storey's floor: its furniture with its chairs, its columns and posts, and the doors' swings. */
export function labelObstacles(plan: ResolvedPlan, words: readonly Point[][] = []): LabelObstacle[] {
  const obstacle = (shape: Point[], cost: number): LabelObstacle => ({ ...shapeOf(shape), cost });
  return [
    // A tree is drawn with its crown.
    ...plan.furniture.filter((item) => item.type !== "MIRROR").flatMap((item) => item.type === "TREE" ? [item.outline ?? item.footprint] : occupiedFloor(item)).map((shape) => obstacle(shape, 1)),
    ...words.map((shape) => obstacle(shape, 1.5)),
    ...(plan.columns ?? []).map((column) => obstacle(column.outline, 1.5)),
    ...(plan.partitions ?? []).map((partition) => obstacle(partition.footprint, 1.5)),
    ...allSpaces(plan).flatMap((room) => room.roof?.posts ?? room.carport?.posts ?? []).map((post) => obstacle(post, 1.5)),
    ...plan.openings.filter((opening) => !opening.inferred && !opening.slide).flatMap(openingLeaves).map((leaf) => {
      const at = (along: number, out: number): Point => ({ x: leaf.jamb.x + (leaf.closed.x * along + leaf.open.x * out) * leaf.width, y: leaf.jamb.y + (leaf.closed.y * along + leaf.open.y * out) * leaf.width });
      return obstacle([leaf.jamb, at(0, 1), at(Math.SQRT1_2, Math.SQRT1_2), at(1, 0)], 0.3);
    })
  ];
}

/** The box round a label whose middle line of text stands at `at`. */
export function labelBox({ lines, nameSize, areaSize }: LabelLayout, at: Point, note: string | undefined): LabelBox {
  const half = Math.max(...lines.map((value) => textWidth(value, nameSize)), note ? textWidth(note, areaSize) : 0) / 2;
  const down = (lines.length - 1) * nameSize * 1.15;
  return {
    minX: at.x - half,
    maxX: at.x + half,
    maxY: at.y + down / 2 + nameSize * 0.8,
    minY: at.y - down / 2 - (note ? nameSize * 1.25 : 0) - areaSize * 0.25
  };
}

export interface LabelRequest {
  value: string;
  note: string | undefined;
  /** The middle of the space, its parts, and the parts' convex outlines. */
  centre: Point;
  members: readonly ResolvedRoom[];
  shapes: Point[][];
  inset: number;
  walls: readonly Point[][];
  obstacles: readonly LabelObstacle[];
  nameSize: number;
  areaSize: number;
}

/**
 * Where a space's label goes. In the middle of the space, when the floor is free there; where the name does not fit
 * there, as at the bend of an L, in the middle of the part that has the most room for it. With something standing
 * there, at the nearest free floor that holds it, a little smaller in a crowded room; and where no floor is free, where
 * it covers least. Deterministic, and independent of what else is drawn.
 */
export function placeLabel(request: LabelRequest): LabelLayout & { at: Point } {
  const { value, note, members, shapes, inset, nameSize, areaSize } = request;
  const rows = new Map<number, Array<[number, number]>>();
  const across = (y: number): Array<[number, number]> => {
    const known = rows.get(y) ?? floorAcross(shapes, y);
    rows.set(y, known);
    return known;
  };
  const layout = (at: Point, scale = 1): LabelLayout => fitLabel(value, note, at, across, inset, nameSize * scale, areaSize * scale);
  let home = request.centre;
  let label = layout(home);
  if (label.scale < 1 && members.length > 1) {
    for (const member of [...members].sort((a, b) => b.area - a.area)) {
      if (member.half) continue;
      const at = { x: (member.bounds.minX + member.bounds.maxX) / 2, y: (member.bounds.minY + member.bounds.maxY) / 2 };
      const other = layout(at);
      if (other.scale <= label.scale + 1e-6) continue;
      [label, home] = [other, at];
    }
  }
  const space = boundsOf(shapes.flat());
  const floors = shapes.map(shapeOf);
  const walls = request.walls.map(shapeOf).filter(({ box }) => !apart(box, space));
  const obstacles = request.obstacles.filter(({ box }) => !apart(box, space));
  const covered = (box: LabelBox): number => {
    const airy = { minX: box.minX - AIR, maxX: box.maxX + AIR, minY: box.minY - AIR, maxY: box.maxY + AIR };
    return obstacles.reduce((sum, obstacle) => sum + share(airy, obstacle) * obstacle.cost, 0);
  };
  const onFloor = (box: LabelBox): boolean => floors.reduce((sum, floor) => sum + share(box, floor), 0) > 0.999
    && walls.every((wall) => share(box, wall) < 0.001);
  const hidden = covered(labelBox(label, home, note));
  if (hidden < 0.001) return { ...label, at: home };
  let best = { ...label, at: home };
  let least = hidden * COST.covered + (1 - label.nameSize / nameSize) * COST.smaller;
  const [width, height] = [space.maxX - space.minX, space.maxY - space.minY];
  const far = Math.hypot(width, height) / 2;
  // Steps of 100mm, longer in a large space: at most about 50 each way.
  const step = Math.max(100, Math.max(width, height) / 50);
  const steps = (low: number, high: number, from: number): number[] => {
    const first = Math.ceil((low - from) / step);
    return Array.from({ length: Math.max(0, Math.floor((high - from) / step) - first + 1) }, (_, index) => from + (first + index) * step);
  };
  // The nearest first, so the search ends once every spot left is further than the best one is worth.
  const columns = steps(space.minX, space.maxX, home.x);
  const spots = steps(space.minY, space.maxY, home.y)
    .flatMap((y) => columns.map((x) => ({ at: { x, y }, away: Math.hypot(x - home.x, y - home.y) / far * COST.away })))
    .sort((a, b) => a.away - b.away);
  // A name that fits nowhere at these sizes may still find free floor at the size it was shrunk to.
  const shrunk = label.nameSize / nameSize;
  for (const scale of shrunk < SCALES.at(-1)! ? [...SCALES, shrunk] : SCALES) {
    const smaller = (1 - scale) * COST.smaller;
    for (const { at, away } of spots) {
      if (smaller + away >= least - 1e-9) break;
      const other = layout(at, scale);
      if (other.scale < 1) continue;
      const box = labelBox(other, at, note);
      const total = smaller + away + covered(box) * COST.covered;
      if (total >= least - 1e-9 || !onFloor(box)) continue;
      least = total;
      best = { ...other, at };
    }
  }
  return best;
}
