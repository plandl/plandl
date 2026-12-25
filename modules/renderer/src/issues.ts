import { allSpaces } from "@plandl/core";
import type { Diagnostic, Point, ResolvedPlan } from "@plandl/core";
import { openingOutline, openingLeaves, spaceOutline, wallPoints } from "@plandl/core/geometry";
import { project } from "./frame.js";
import type { Frame } from "./frame.js";

// The marks of renderSvg's `issues` option: where each diagnostic is (Diagnostic.place), in red, with its number. An
// area is filled, a thing at fault has a dashed outline, and a round badge beside them carries the number the
// diagnostic has in the list, counted from 1. Drawn over everything else; nothing under them changes. Advice is marked
// more quietly than a warning: in blue, its area paler and its outline thinner.

const RED = "#e02424";
const BLUE = "#3b6fb6";

/** How a mark is drawn: its colour, how opaque its area is and how wide its outline. */
function inkOf(diagnostic: Diagnostic): { colour: string; fill: number; outline: number } {
  return diagnostic.severity === "advice" ? { colour: BLUE, fill: 0.22, outline: 0.7 } : { colour: RED, fill: 0.38, outline: 1 };
}

/** The sizes of the marks, as shares of the badge's radius. */
const STROKE = { area: 0.19, outline: 0.24, dash: 0.67, gap: 0.42, ring: 0.18, leader: 0.12 };

/** A label on the drawing, in plan coordinates: badges keep off it where they can. */
export interface LabelBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface Mark {
  number: number;
  diagnostic: Diagnostic;
  areas: Point[][];
  outlines: Point[][];
}

/** What a badge should not cover, and how bad it is to: `cost` for covering it wholly. */
interface Obstacle {
  shape: Point[];
  cost: number;
}

function format(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * The marks to draw on one storey's drawing. A place on no storey in a plan that has them (a grid line, which runs
 * through all of them) is marked on the first drawing.
 */
export function marksOn(issues: readonly Diagnostic[], storey: string | undefined, first: boolean): Mark[] {
  return issues.flatMap((diagnostic, index) => {
    const { place } = diagnostic;
    if (!place || (place.storey === undefined ? !first : place.storey !== storey)) return [];
    return [{ number: index + 1, diagnostic, areas: place.areas ?? [], outlines: place.outlines ?? [] }];
  });
}

/** Rings as one path, so a ring that runs the other way is a hole; two points are an open line. */
function pathOf(rings: readonly (readonly Point[])[], frame: Frame): string {
  return rings.map((ring) => `M ${ring.map((point) => {
    const at = project(point, frame);
    return `${format(at.x)} ${format(at.y)}`;
  }).join(" L ")}${ring.length > 2 ? " Z" : ""}`).join(" ");
}

function contains(polygon: readonly Point[], point: Point): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [a, b] = [polygon[i]!, polygon[j]!];
    if (a.y > point.y !== b.y > point.y && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The point of a polygon's edges nearest to `point`. */
function nearestOnEdge(polygon: readonly Point[], point: Point): Point {
  let best = polygon[0]!;
  let least = Infinity;
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!;
    const span = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = span === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / span));
    const at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance < least - 1e-6) [best, least] = [at, distance];
  });
  return best;
}

/** Whether the line from `a` to `b` crosses the one from `c` to `d`. */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (from: Point, to: Point, at: Point): number => (to.x - from.x) * (at.y - from.y) - (to.y - from.y) * (at.x - from.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** How much of a circle lies over a polygon, roughly: 0 clear of it, 1 with its middle inside. */
function covers(polygon: readonly Point[], centre: Point, radius: number): number {
  if (contains(polygon, centre)) return 1;
  const near = nearestOnEdge(polygon, centre);
  return Math.max(0, 1 - Math.hypot(near.x - centre.x, near.y - centre.y) / radius);
}

function boundsOf(points: readonly Point[]): LabelBox {
  const [xs, ys] = [points.map((point) => point.x), points.map((point) => point.y)];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

const centreOf = (points: readonly Point[]): Point => {
  const box = boundsOf(points);
  return { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
};

const corners = (box: LabelBox): Point[] => [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];

/**
 * Places for a mark's badge, the nearest and best first: round its area (or its outline, without one) from the top
 * on, then further out; for something as large as a room, inside it along its edge.
 */
function candidates(target: readonly Point[], radius: number): Array<{ at: Point; cost: number }> {
  const box = boundsOf(target);
  const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
  const found: Array<{ at: Point; cost: number }> = [];
  const ringRound = (distance: number, cost: number): void => {
    const [left, right, bottom, top] = [box.minX - distance, box.maxX + distance, box.minY - distance, box.maxY + distance];
    const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    const along = (low: number, high: number): number[] => {
      const steps = Math.min(8, Math.max(2, Math.round(Math.abs(high - low) / (radius * 2))));
      return Array.from({ length: steps - 1 }, (_, index) => low + (high - low) * (index + 1) / steps);
    };
    const spots: Point[] = [
      { x: cx, y: top }, { x: left, y: top }, { x: right, y: top }, { x: right, y: cy }, { x: left, y: cy },
      { x: cx, y: bottom }, { x: left, y: bottom }, { x: right, y: bottom },
      ...along(left, right).flatMap((x) => [{ x, y: top }, { x, y: bottom }]),
      ...along(top, bottom).flatMap((y) => [{ x: left, y }, { x: right, y }])
    ];
    spots.forEach((at, index) => found.push({ at, cost: cost + index * 0.01 }));
  };
  const roomy = target.length > 2 && Math.min(width, height) > radius * 7;
  if (roomy) {
    for (const [step, inset] of [1.5, 3.8].entries()) ringRound(-radius * inset, step * 0.5);
    ringRound(radius * 1.35, 1);
    // In an L-shaped room, not in the part of its rectangle that another room has.
    return found.filter(({ at }) => contains(target, at) || !contains(corners(box), at));
  }
  for (const [step, distance] of [1.35, 2.2, 3.6, 5.2, 7].entries()) ringRound(radius * distance, step * 0.9);
  return found;
}

/** What is on one storey's drawing that a badge would hide: its pieces, openings with their leaves, stairs and labels. */
function obstaclesOf(plan: ResolvedPlan, labels: readonly LabelBox[]): Obstacle[] {
  return [
    ...labels.map((label) => ({ shape: corners(label), cost: 6 })),
    ...plan.furniture.map((item) => ({ shape: item.outline ?? item.footprint, cost: 1.6 })),
    ...plan.openings.filter((opening) => !opening.inferred).flatMap((opening) => [
      { shape: openingOutline(opening), cost: 1.6 },
      ...openingLeaves(opening).map((leaf) => {
        const tip = { x: leaf.jamb.x + leaf.open.x * leaf.width, y: leaf.jamb.y + leaf.open.y * leaf.width };
        return { shape: [leaf.jamb, tip, { x: leaf.jamb.x + leaf.closed.x * leaf.width, y: leaf.jamb.y + leaf.closed.y * leaf.width }], cost: 0.6 };
      })
    ]),
    ...allSpaces(plan).filter((space) => space.type === "STAIR").map((space) => ({ shape: spaceOutline(space), cost: 0.8 }))
  ];
}

/**
 * One storey's marks as SVG: every shape, then every badge, so no shape runs over a number. Badges are placed one
 * after the other, each where it hides least: never over another badge while there is room, off its own area, then off
 * other areas, labels, furniture and doors. One that had to go further away has a line to what it marks.
 */
export function drawIssues(plan: ResolvedPlan, marks: readonly Mark[], frame: Frame, radius: number, sheet: LabelBox, labels: readonly LabelBox[]): string {
  const shapes: string[] = [];
  const badges: string[] = [];
  const placed: Point[] = [];
  const obstacles = obstaclesOf(plan, labels);
  // A badge across an inner wall from its mark would seem to be about the next room.
  const dividers = plan.walls.filter((wall) => wall.type === "INNER" && wall.thickness > 0).map(wallPoints);
  const divided = (from: Point, to: Point): boolean => dividers.some((wall) => contains(wall, to)
    || wall.some((a, index) => crosses(from, to, a, wall[(index + 1) % wall.length]!)));
  const size = (share: number): string => format(radius * share);
  const spaces = allSpaces(plan).filter((space) => space.type !== "VOID").map(spaceOutline);
  for (const mark of marks) {
    const { number, diagnostic, areas, outlines } = mark;
    const open = `data-issue="${number}" data-code="${escapeXml(diagnostic.code)}" data-severity="${escapeXml(diagnostic.severity)}"`;
    const ink = inkOf(diagnostic);
    const title = `<title>${number}. ${escapeXml(`${diagnostic.code} ${diagnostic.message}`)}</title>`;
    shapes.push([
      `<g class="plandl-issue" ${open}>${title}`,
      outlines.length > 0 ? `<path class="plandl-issue-outline" d="${pathOf(outlines, frame)}" fill="none" stroke="${ink.colour}" stroke-width="${size(STROKE.outline * ink.outline)}" stroke-dasharray="${size(STROKE.dash)} ${size(STROKE.gap)}"/>` : "",
      areas.length > 0 ? `<path class="plandl-issue-area" d="${pathOf(areas, frame)}" fill="${ink.colour}" fill-opacity="${ink.fill}" stroke="${ink.colour}" stroke-width="${size(STROKE.area * ink.outline)}" stroke-linejoin="round"/>` : "",
      "</g>"
    ].join(""));

    const extent = (ring: readonly Point[]): number => {
      const box = boundsOf(ring);
      return (box.maxX - box.minX) + (box.maxY - box.minY);
    };
    const largest = (rings: readonly Point[][]): Point[] | undefined => [...rings].sort((a, b) => extent(b) - extent(a))[0];
    // A thin strip, such as the part of a wall a clearance runs into, is hard to point at: the badge goes by the piece.
    const thin = (ring: readonly Point[]): boolean => {
      const box = boundsOf(ring);
      return Math.min(box.maxX - box.minX, box.maxY - box.minY) < radius * 0.8;
    };
    const area = largest(areas);
    const piece = outlines.find((outline) => outline.length > 2 && extent(outline) < radius * 60);
    const target = (area && thin(area) && piece) ? piece : area ?? outlines[0]!;
    // A mark on the floor of a room has its badge in the house, not outside it.
    const indoors = spaces.some((space) => contains(space, centreOf(target)));
    const others = marks.filter((other) => other !== mark);
    const cost = (at: Point): number => {
      let total = 0;
      for (const badge of placed) {
        const near = Math.hypot(badge.x - at.x, badge.y - at.y) / (2.15 * radius);
        if (near < 1) total += 60 + 60 * (1 - near);
      }
      const outside = Math.max(sheet.minX + radius - at.x, at.x + radius - sheet.maxX, sheet.minY + radius - at.y, at.y + radius - sheet.maxY);
      if (outside > 0) total += 200 + outside / radius;
      const reach = radius * 1.12;
      for (const area of areas) total += 30 * covers(area, at, reach);
      for (const other of others) for (const area of other.areas) total += 8 * covers(area, at, reach);
      for (const obstacle of obstacles) total += obstacle.cost * covers(obstacle.shape, at, reach);
      if (divided(nearestOnEdge(target, at), at)) total += 1.6;
      if (indoors && !spaces.some((space) => contains(space, at))) total += 2.5;
      // Beside the piece at fault rather than on it.
      if (areas.length > 0) for (const outline of outlines) if (outline.length > 2 && extent(outline) < radius * 60) total += 1.5 * covers(outline, at, reach);
      return total;
    };
    const best = candidates(target, radius).map((candidate) => ({ at: candidate.at, total: candidate.cost + cost(candidate.at) }))
      .reduce((least, candidate) => candidate.total < least.total - 1e-9 ? candidate : least);
    placed.push(best.at);

    const centre = project(best.at, frame);
    const edge = project(nearestOnEdge(target, best.at), frame);
    const distance = Math.hypot(edge.x - centre.x, edge.y - centre.y);
    const digits = String(number).length;
    badges.push([
      `<g class="plandl-issue-badge" ${open}>${title}`,
      distance > radius * 1.7
        ? `<line x1="${format(centre.x)}" y1="${format(centre.y)}" x2="${format(edge.x)}" y2="${format(edge.y)}" stroke="${ink.colour}" stroke-width="${size(STROKE.leader)}"/>`
        : "",
      `<circle cx="${format(centre.x)}" cy="${format(centre.y)}" r="${format(radius)}" fill="${ink.colour}" stroke="white" stroke-width="${size(STROKE.ring)}"/>`,
      `<text x="${format(centre.x)}" y="${format(centre.y + radius * (digits > 2 ? 0.33 : 0.45))}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${size(digits > 2 ? 0.92 : digits > 1 ? 1.15 : 1.27)}" font-weight="700" fill="white">${number}</text>`,
      "</g>"
    ].join(""));
  }
  return [...shapes, ...badges].join("\n");
}
