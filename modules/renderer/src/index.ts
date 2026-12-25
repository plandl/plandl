import { allSpaces, lineLabel, formatArea, formatLength, lengthValue, storeyPlan, groundStorey } from "@plandl/core";
import type { Diagnostic, Point, ResolvedFurniture, ResolvedOpening, ResolvedPlacement, ResolvedPlan, ResolvedPlot, ResolvedPlotEdge, ResolvedRamp, ResolvedRoom, ResolvedShaft, ResolvedWall, Units, ResolvedPartition, ResolvedRailing } from "@plandl/core";
import { railingOutlines, openCorners, stackedWith, stairCut, subtractConvex, rectangle, stepRailings, voidRailings, takenCells, openingReaches, wayOntoStair, area as polygonArea, glassSpans, offsetRingsWithSources, openEdges, rampGround, terraceRoofs, DOOR_LEAF_THICKNESS, FENCE_POST_SPACING, doorFrame, doorLeafWidth, GARAGE_DOOR_DRUM, GARAGE_DOOR_HEIGHT, GARAGE_DOOR_TILT_OUT, isDiagonal, leftAtEnd, openingHostWalls, openingInward, openingLeaves, POCKET_MIN_WALL, SLIDING_DOOR_REACH, slidingLeaves, spaceOutline, stairDrawing, stairFloor, WALL_HUNG, wallInStair, wallPoints, wellWalls, partitionSlats, LOW_PARTITION, runsOut, railingSlats } from "@plandl/core/geometry";
import { project } from "./frame.js";
import { AREA_SIZE, DIMENSION_SIZE, labelBox, labelObstacles, NAME_SIZE, placeLabel, textWidth } from "./labels.js";
import type { Frame } from "./frame.js";
import { renderFurniture } from "./furniture.js";
import { drawIssues, marksOn } from "./issues.js";
import type { LabelBox } from "./issues.js";

/** A window well: its pit, the gravel at its foot, and its low concrete retaining walls. */
const WELL_FILL = "#e2e8f0";
const WELL_WALL_FILL = "#718096";
/** The ramp down to a basement garage: its paving. */
const RAMP_FILL = "#edf2f7";

function format(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function pointsAttribute(points: Point[], frame: Frame): string {
  return points.map((point) => {
    const projected = project(point, frame);
    return `${format(projected.x)},${format(projected.y)}`;
  }).join(" ");
}

/**
 * A chimney or a vent channel, cut through as the walls are: a block hatched across, outlined, with its flue a hollow
 * square in its middle. It is drawn over the wall it stands in, so a shaft in a wall reads as part of it.
 */
function shaftSymbol(shaft: ResolvedShaft, frame: Frame): string {
  const xs = shaft.footprint.map((p) => p.x);
  const ys = shaft.footprint.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const parts = [polygon(shaft.footprint, frame, 'fill="#cbd5e0" stroke="none"')];
  // Hatching at 45°: the lines x - y = c that cross the block, cut at its edges.
  const step = shaft.type === "CHIMNEY" ? 70 : 55;
  for (let c = minX - maxY + step / 2; c < maxX - minY; c += step) {
    const from = { x: Math.max(minX, minY + c), y: Math.max(minY, minX - c) };
    const to = { x: Math.min(maxX, maxY + c), y: Math.min(maxY, maxX - c) };
    if (to.x - from.x < 1) continue;
    parts.push(line(from, to, frame, 'stroke="#4a5568" stroke-width="10"'));
  }
  parts.push(polygon(shaft.footprint, frame, 'fill="none" stroke="#2d3748" stroke-width="24"'));
  parts.push(polygon(shaft.flue, frame, `fill="${shaft.type === "CHIMNEY" ? "#4a5568" : "white"}" stroke="#2d3748" stroke-width="16"`));
  return `<g data-shaft="${shaft.type}">${parts.join("")}</g>`;
}

/**
 * A partition: a solid one filled as the inner walls are, or on a terrace as the outer ones, a low one in outline, since the plan is cut above it, a glass
 * one a line as a window's glass is, and a slatted one its slats.
 */
function partitionSymbol(partition: ResolvedPartition, frame: Frame): string {
  const drawn = (): string => {
    if (partition.type === "SLATS") return partitionSlats(partition).map((slat) => polygon(slat, frame, 'fill="#4a5568" stroke="none"')).join("");
    if (partition.type === "GLASS") {
      const [a, b, c, d] = partition.footprint as [Point, Point, Point, Point];
      const middle = (from: Point, to: Point): Point => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
      const [start, end] = runsOut(partition) ? [middle(a, b), middle(c, d)] : [middle(a, d), middle(b, c)];
      return line(start, end, frame, `stroke="#3182ce" stroke-width="${format(Math.max(24, Math.min(partition.width, partition.depth)))}"`);
    }
    return polygon(partition.footprint, frame, (partition.height ?? Infinity) <= LOW_PARTITION ? 'fill="white" stroke="#4a5568" stroke-width="16"' : `fill="${partition.outside ? "#2d3748" : "#4a5568"}" stroke="none"`);
  };
  return `<g data-partition="${partition.type ?? "SOLID"}">${drawn()}</g>`;
}

function polygon(points: Point[], frame: Frame, attributes: string): string {
  return `<polygon points="${pointsAttribute(points, frame)}" ${attributes}/>`;
}

function line(start: Point, end: Point, frame: Frame, attributes: string): string {
  const a = project(start, frame);
  const b = project(end, frame);
  return `<line x1="${format(a.x)}" y1="${format(a.y)}" x2="${format(b.x)}" y2="${format(b.y)}" ${attributes}/>`;
}

/** A label at a plan point, shifted down the sheet by dy, so stacked labels keep their spacing. */
function text(point: Point, frame: Frame, value: string, size = 160, weight = 400, dy = 0): string {
  const projected = project(point, frame);
  return `<text x="${format(projected.x)}" y="${format(projected.y + dy)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${format(size)}" font-weight="${weight}" fill="#1a202c" stroke="#f7fafc" stroke-width="${format(size * 0.25)}" stroke-linejoin="round" paint-order="stroke">${escapeXml(value)}</text>`;
}

function endpointKey(point: Point): string {
  return `${Math.round(point.x * 1e7)}:${Math.round(point.y * 1e7)}`;
}

const CARPORT_EDGE = 'stroke="#4a5568" stroke-width="22" stroke-dasharray="120 70"';
/** Grass: a plot's land, and a garden terrace. */
const LAWN_FILL = "#f0fff4";
const TERRACE_EDGE = 'stroke="#718096" stroke-width="18"';

/**
 * The edges of the terraces' ground, past the grid lines where they face the open: a line along each stretch not
 * against the building nor between two members of one compound, dashed for a carport or a covered terrace whose roof
 * ends over it (the roof's edge overhead). An edge two terraces share is drawn once, dashed if either is.
 */
function terraceEdges(spaces: ResolvedRoom[], carports: Set<string>, frame: Frame): string[] {
  const shared = new Map<string, { start: Point; end: Point; carport: boolean }>();
  const output: string[] = [];
  for (const room of spaces) {
    for (const edge of room.outline?.edges ?? []) {
      if (edge.beyond === "BUILDING" || edge.beyond === "MEMBER") continue;
      const carport = carports.has(room.name);
      if (edge.beyond !== "TERRACE") {
        output.push(line(edge.start, edge.end, frame, carport ? CARPORT_EDGE : TERRACE_EDGE));
        continue;
      }
      const key = [endpointKey(edge.start), endpointKey(edge.end)].sort().join("|");
      const seen = shared.get(key);
      if (seen) seen.carport ||= carport;
      else shared.set(key, { start: edge.start, end: edge.end, carport });
    }
  }
  for (const edge of shared.values()) output.push(line(edge.start, edge.end, frame, edge.carport ? CARPORT_EDGE : TERRACE_EDGE));
  return output;
}

/** What stands along a terrace's edge: bars as the railing across an opening over a drop, a parapet filled, glass, slats. */
function railingSymbol(railing: ResolvedRailing, frame: Frame): string {
  const shapes = railing.type === "SLATS" ? railingSlats(railing) : [railing.outline];
  const style = railing.type === "OPEN" ? RAILING : railing.type === "GLASS" ? GLASS_RAILING : 'fill="#4a5568" stroke="none"';
  return `<g class="plandl-railing" data-type="${railing.type.toLowerCase()}">${shapes.map((shape) => polygon(shape, frame, style)).join("")}</g>`;
}

function roomRectangle(room: ResolvedRoom): Point[] {
  return [
    { x: room.bounds.minX, y: room.bounds.minY },
    { x: room.bounds.maxX, y: room.bounds.minY },
    { x: room.bounds.maxX, y: room.bounds.maxY },
    { x: room.bounds.minX, y: room.bounds.maxY }
  ];
}

/**
 * Where a diagonal meets other walls, each pair of neighbouring walls (in turn round the point) is mitred: the faces
 * that look at each other are carried on until they meet. The join is the polygon through each wall's end corners
 * and those meeting points, so outer faces run on into a sharp corner and nothing pokes out of the inner faces.
 */
function mitredJoin(at: Point, ends: Array<{ wall: ResolvedWall; corners: [Point, Point] }>): Point[] {
  const arms = ends.map(({ wall, corners }) => {
    const far = endpointKey(wall.start) === endpointKey(at) ? wall.end : wall.start;
    const span = Math.hypot(far.x - at.x, far.y - at.y);
    const direction = { x: (far.x - at.x) / span, y: (far.y - at.y) / span };
    // The corner on the left of the arm, looking away from the join, first.
    const left = (point: Point): number => direction.x * (point.y - at.y) - direction.y * (point.x - at.x);
    const [right, leftCorner] = left(corners[0]) > left(corners[1]) ? [corners[1], corners[0]] : corners;
    return { direction, right, left: leftCorner, angle: Math.atan2(direction.y, direction.x), thickness: wall.thickness };
  }).sort((a, b) => a.angle - b.angle);
  const meet = (p: Point, d: Point, q: Point, e: Point): Point | undefined => {
    const cross = d.x * e.y - d.y * e.x;
    if (Math.abs(cross) < 1e-9) return undefined;
    const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / cross;
    return { x: p.x + d.x * t, y: p.y + d.y * t };
  };
  const points: Point[] = [];
  arms.forEach((arm, index) => {
    const next = arms[(index + 1) % arms.length]!;
    points.push(arm.right, arm.left);
    const mitre = meet(arm.left, arm.direction, next.right, next.direction);
    // A very sharp corner is cut off square rather than drawn out to a long spike.
    const limit = 3 * Math.max(arm.thickness, next.thickness);
    if (mitre && Math.hypot(mitre.x - at.x, mitre.y - at.y) <= limit) points.push(mitre);
  });
  return points;
}

function wallJoins(plan: ResolvedPlan): Point[][] {
  const open = openCorners(plan);
  const endpoints = new Map<string, { walls: number; points: Point[]; at: Point; ends: Array<{ wall: ResolvedWall; corners: [Point, Point] }> }>();
  for (const wall of plan.walls) {
    if (wall.thickness <= 0) continue;
    const points = wallPoints(wall);
    for (const [endpoint, indices] of [[wall.start, [0, 3]], [wall.end, [1, 2]]] as const) {
      const key = endpointKey(endpoint);
      const join = endpoints.get(key) ?? { walls: 0, points: [], at: endpoint, ends: [] };
      join.walls += 1;
      join.points.push(...indices.map((index) => points[index]!));
      join.ends.push({ wall, corners: [points[indices[0]]!, points[indices[1]]!] });
      endpoints.set(key, join);
    }
  }
  const joins: Point[][] = [];
  for (const join of endpoints.values()) {
    // Nothing stands in a corner that is open from every side.
    if (join.walls < 2 || open.some(({ at }) => endpointKey(at) === endpointKey(join.at))) continue;
    if (join.ends.some(({ wall }) => isDiagonal(wall))) {
      joins.push(mitredJoin(join.at, join.ends));
      continue;
    }
    const minX = Math.min(...join.points.map((point) => point.x));
    const maxX = Math.max(...join.points.map((point) => point.x));
    const minY = Math.min(...join.points.map((point) => point.y));
    const maxY = Math.max(...join.points.map((point) => point.y));
    joins.push([{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }]);
  }
  return joins;
}

/** The cut an opening makes through its wall, from the outer face to the inner face. */
function openingGap(opening: ResolvedOpening): Point[] {
  const inward = openingInward(opening);
  const inside = Math.max(5, opening.faces.inside + 1);
  const outside = Math.max(5, opening.faces.outside + 1);
  const shift = (point: Point, amount: number): Point => ({ x: point.x + inward.x * amount, y: point.y + inward.y * amount });
  return [shift(opening.start, inside), shift(opening.end, inside), shift(opening.end, -outside), shift(opening.start, -outside)];
}

/** One stretch of an opening, from `from` to `to` mm along it, as an opening of its own. */
function stretchOf(opening: ResolvedOpening, [from, to]: [number, number]): ResolvedOpening {
  const at = (a: number): Point => ({ x: opening.start.x + (opening.end.x - opening.start.x) * a / opening.width, y: opening.start.y + (opening.end.y - opening.start.y) * a / opening.width });
  return { ...opening, start: at(from), end: at(to), width: to - from };
}

interface DoorDrawing {
  /** The hinge: the inner edge of the hinge-side jamb, at the wall face on the side the door swings to. */
  hinge: Point;
  /** The open leaf's free end, and where that end rests when the door is shut (the latch-side jamb). */
  end: Point;
  closed: Point;
  /** The leaf open at 90 degrees, as thick as a leaf; and the two jambs, through the wall. */
  leaf: Point[];
  jambs: Point[][];
  radius: number;
}

/** A door in plan: its two jambs, the leaf open at 90 degrees, and the quarter circle the leaf sweeps. */
function doorDrawing(opening: ResolvedOpening): DoorDrawing {
  const atEnd = opening.hinge === "LEFT" ? leftAtEnd(opening) : !leftAtEnd(opening);
  const hingeEnd = atEnd ? opening.end : opening.start;
  const latchEnd = atEnd ? opening.start : opening.end;
  const span = Math.hypot(latchEnd.x - hingeEnd.x, latchEnd.y - hingeEnd.y) || 1;
  const along = { x: (latchEnd.x - hingeEnd.x) / span, y: (latchEnd.y - hingeEnd.y) / span };
  const inward = openingInward(opening);
  const direction = opening.swing === "INWARD" ? 1 : -1;
  const open = { x: inward.x * direction, y: inward.y * direction };
  const face = opening.swing === "INWARD" ? opening.faces.inside : opening.faces.outside;
  const frame = doorFrame(opening.width);
  const radius = doorLeafWidth(opening.width);
  const thickness = Math.min(DOOR_LEAF_THICKNESS, frame);
  const at = (base: Point, s: number, t: number): Point => ({ x: base.x + along.x * s + open.x * t, y: base.y + along.y * s + open.y * t });
  const hinge = at(hingeEnd, frame, face);
  // A jamb lines the reveal from face to face; in a wall too thin to show one, it keeps a token depth.
  const inner = Math.max(opening.faces.inside, frame / 2);
  const outer = Math.max(opening.faces.outside, frame / 2);
  const jamb = (from: Point, sign: number): Point[] => {
    const a = { x: from.x + inward.x * inner, y: from.y + inward.y * inner };
    const b = { x: from.x - inward.x * outer, y: from.y - inward.y * outer };
    const shift = (point: Point): Point => ({ x: point.x + along.x * frame * sign, y: point.y + along.y * frame * sign });
    return [a, shift(a), shift(b), b];
  };
  return {
    hinge,
    end: at(hinge, 0, radius),
    closed: at(hinge, radius, 0),
    // Swung open, the leaf's thickness lies on the latch side of the hinge, in the opening.
    leaf: [hinge, at(hinge, thickness, 0), at(hinge, thickness, radius), at(hinge, 0, radius)],
    jambs: [jamb(hingeEnd, 1), jamb(latchEnd, -1)],
    radius
  };
}

/** A leaf swung open at 90 degrees, as drawn: square to the wall at its hinge, as thick as a leaf. */
interface SwungLeaf { hinge: Point; end: Point; closed: Point; radius: number; leaf: Point[] }

/** The leaves of a double door, each drawn open. */
function swungLeaves(opening: ResolvedOpening): SwungLeaf[] {
  const face = opening.swing === "OUTWARD" ? opening.faces.outside : opening.faces.inside;
  return openingLeaves(opening).map((leaf) => {
    const at = (base: Point, s: number, t: number): Point => ({ x: base.x + leaf.closed.x * s + leaf.open.x * t, y: base.y + leaf.closed.y * s + leaf.open.y * t });
    const hinge = at(leaf.jamb, leaf.frame, face);
    const thick = Math.min(DOOR_LEAF_THICKNESS, leaf.frame);
    return {
      hinge,
      end: at(hinge, 0, leaf.width),
      closed: at(hinge, leaf.width, 0),
      radius: leaf.width,
      leaf: [hinge, at(hinge, thick, 0), at(hinge, thick, leaf.width), at(hinge, 0, leaf.width)]
    };
  });
}

/** How far the arrow beside a sliding leaf runs, and how wide its head is, mm. */
const SLIDE_ARROW = { gap: 90, length: 350, head: 70 };

/**
 * A SLIDING or POCKET door in plan. A SLIDING leaf is drawn open, along the face of the wall it hangs on, with the
 * place it shuts over dashed across the opening. A POCKET leaf is drawn half out of its pocket, the slot it slides
 * into left white in the wall. An arrow on the floor beside each leaf shows the way it opens.
 */
function slidingDoorDrawing(opening: ResolvedOpening): { pockets: Point[][]; shut: Point[][]; leaves: Point[][]; arrows: Array<{ line: [Point, Point]; head: Point[] }> } {
  const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y) || 1;
  const along = { x: (opening.end.x - opening.start.x) / span, y: (opening.end.y - opening.start.y) / span };
  const inward = openingInward(opening);
  const at = (a: number, d: number): Point => ({ x: opening.start.x + along.x * a + inward.x * d, y: opening.start.y + along.y * a + inward.y * d });
  const band = ([a0, a1]: [number, number], [d0, d1]: [number, number]): Point[] => [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)];
  const pocket = opening.slide!.type === "POCKET";
  const outward = opening.slide!.face === "OUTWARD";
  const result: ReturnType<typeof slidingDoorDrawing> = { pockets: [], shut: [], leaves: [], arrows: [] };
  for (const leaf of slidingLeaves(opening)) {
    const way = leaf.to === "START" ? -1 : 1;
    const width = leaf.closed[1] - leaf.closed[0];
    if (pocket) {
      const slack = Math.min(12, opening.wallThickness / POCKET_MIN_WALL * 12);
      result.pockets.push(band(leaf.open, [leaf.across[0] - slack, leaf.across[1] + slack]));
      result.leaves.push(band([leaf.closed[0] + way * width / 2, leaf.closed[1] + way * width / 2], leaf.across));
    } else {
      result.shut.push(band(leaf.closed, leaf.across));
      result.leaves.push(band(leaf.open, leaf.across));
    }
    const depth = outward ? -opening.faces.outside - SLIDING_DOOR_REACH - SLIDE_ARROW.gap : opening.faces.inside + (pocket ? 0 : SLIDING_DOOR_REACH) + SLIDE_ARROW.gap;
    const length = Math.min(SLIDE_ARROW.length, width * 0.6);
    const tail = (leaf.closed[0] + leaf.closed[1]) / 2 - way * length / 2;
    const tip = tail + way * length;
    const back = tip - way * SLIDE_ARROW.head;
    result.arrows.push({ line: [at(tail, depth), at(back, depth)], head: [at(tip, depth), at(back, depth - SLIDE_ARROW.head / 2), at(back, depth + SLIDE_ARROW.head / 2)] });
  }
  return result;
}

/** The quarter arc a leaf's free end sweeps, from the open leaf back to where it rests shut, dashed. */
function swingArc(leaf: { hinge: Point; end: Point; closed: Point; radius: number }, frame: Frame, stroke: string): string {
  const h = project(leaf.hinge, frame);
  const a = project(leaf.end, frame);
  const b = project(leaf.closed, frame);
  const sweep = (a.x - h.x) * (b.y - h.y) - (a.y - h.y) * (b.x - h.x) > 0 ? 1 : 0;
  return `<path d="M ${format(a.x)} ${format(a.y)} A ${format(leaf.radius)} ${format(leaf.radius)} 0 0 ${sweep} ${format(b.x)} ${format(b.y)}" fill="none" ${stroke} stroke-width="12" stroke-dasharray="40 30"/>`;
}

/** A door's leaves and their swing, in green; a glass door's (GLASS=TRUE), like a window, in the window blue. */
const DOOR_COLOUR = "#2f855a";
const GLASS_COLOUR = "#3182ce";
/** The railing across a doorless opening over a drop. */
const RAILING = 'fill="white" stroke="#4a5568" stroke-width="12"';
/** A terrace's glass railing: panes in the window blue. */
const GLASS_RAILING = `fill="#ebf8ff" stroke="${GLASS_COLOUR}" stroke-width="12"`;
/** Outside steps: their treads and landing. */
const OUTSIDE_STEPS = 'fill="#f7fafc" stroke="#4a5568" stroke-width="14"';
/** The guard across a door over a drop, a line outside the wall this far from its outer face, mm. */
const GUARD_OUT = 60;
/** The threshold of a tall window: where the floor runs out under the glass, a thin grey line. */
const TALL_WINDOW_THRESHOLD = 'stroke="#4a5568" stroke-width="12"';
/** How far inside the outer face a tall window's threshold is drawn, at most, mm. */
const TALL_WINDOW_THRESHOLD_INSET = 40;
/** The two lines of a tall window's doubled glass stand this far apart, at most, mm. */
const TALL_WINDOW_GLASS_GAP = 60;

/**
 * A tall window in plan, drawn like the other windows in their blue, but with no sill: the white gap between its
 * jambs, a thin grey threshold across it just inside the outer face, where the floor runs out under the glass, and
 * the glass doubled in the middle of the wall.
 */
function tallWindowDrawing(opening: ResolvedOpening): {
  threshold: [Point, Point];
  glass: Array<[Point, Point]>;
} {
  const inward = openingInward(opening);
  const across = (point: Point, depth: number): Point => ({ x: point.x + inward.x * depth, y: point.y + inward.y * depth });
  const thickness = opening.faces.inside + opening.faces.outside;
  const outer = -opening.faces.outside + Math.min(TALL_WINDOW_THRESHOLD_INSET, thickness / 4);
  const threshold: [Point, Point] = [across(opening.start, outer), across(opening.end, outer)];
  const middle = (opening.faces.inside - opening.faces.outside) / 2;
  const gap = Math.min(TALL_WINDOW_GLASS_GAP, thickness / 3) / 2;
  const glass = [middle - gap, middle + gap].map((depth): [Point, Point] => [across(opening.start, depth), across(opening.end, depth)]);
  return { threshold, glass };
}

/**
 * A garage door in plan: the shut door across the opening on the inside face, and dashed, the door open overhead. A
 * SECTIONAL door runs back under the ceiling as deep as it is tall; a ROLLER door rolls into a drum over the opening;
 * a TILT door lies under the ceiling for two thirds of its height and juts out past the wall for the last third.
 */
function garageDoorDrawing(opening: ResolvedOpening): { panel: Point[]; overhead: Point[][] } {
  const inward = openingInward(opening);
  const at = (base: Point, depth: number): Point => ({ x: base.x + inward.x * depth, y: base.y + inward.y * depth });
  const band = (from: number, to: number): Point[] => [at(opening.start, from), at(opening.end, from), at(opening.end, to), at(opening.start, to)];
  const face = opening.faces.inside;
  const panel = band(Math.max(0, face - DOOR_LEAF_THICKNESS * 1.5), face);
  if (opening.overhead === "ROLLER") return { panel, overhead: [band(face, face + GARAGE_DOOR_DRUM)] };
  if (opening.overhead === "TILT") {
    const out = GARAGE_DOOR_HEIGHT * GARAGE_DOOR_TILT_OUT;
    return { panel, overhead: [band(face, face + GARAGE_DOOR_HEIGHT - out), band(-opening.faces.outside, -opening.faces.outside - out)] };
  }
  return { panel, overhead: [band(face, face + GARAGE_DOOR_HEIGHT)] };
}

/** A curtain stack is drawn at least this wide where the wall ends close to the window, mm. */
const CURTAIN_MIN_STACK = 120;
/** Drawn open, each stack laps this far over the window's frame, mm, as curtains do. */
const CURTAIN_OVERLAP = 60;
/** The curtains' folds, drawn open: one this wide, mm. */
const CURTAIN_FOLD = 65;
const CURTAIN_TRACK = 'stroke="#718096" stroke-width="12" stroke-linecap="round"';
const CURTAIN_FILL = 'fill="#e2e8f0" stroke="none"';
const CURTAIN_FOLDS = 'fill="none" stroke="#4a5568" stroke-width="16" stroke-linejoin="round"';

/**
 * Curtains drawn open: the track along the wall face from one end of the curtains to the other, across the window, and
 * the fabric gathered in a zigzag stack at each side of it, as far as the curtains run past the window.
 */
function curtainSymbol(opening: ResolvedOpening, area: Point[], frame: Frame): string {
  const [a, b, , d] = area as [Point, Point, Point, Point];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const depth = Math.hypot(d.x - a.x, d.y - a.y);
  if (length <= 0 || depth <= 0) return "";
  const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const out = { x: (d.x - a.x) / depth, y: (d.y - a.y) / depth };
  const at = (s: number, t: number): Point => ({ x: a.x + along.x * s + out.x * t, y: a.y + along.y * s + out.y * t });
  // Where the window's glass lies along the curtains.
  const position = (point: Point): number => (point.x - a.x) * along.x + (point.y - a.y) * along.y;
  const glassFrom = Math.max(0, Math.min(position(opening.start), position(opening.end)));
  const glassTo = Math.min(length, Math.max(position(opening.start), position(opening.end)));
  // Each stack covers the wall beside the window and laps over its frame, and reaches further onto the glass where the
  // wall stops short of it.
  const reach = Math.min(CURTAIN_MIN_STACK, length / 2);
  const overlap = Math.min(CURTAIN_OVERLAP, (glassTo - glassFrom) / 4);
  const stacks: Array<[number, number]> = [
    [0, Math.min(Math.max(glassFrom + overlap, reach), length / 2)],
    [Math.max(Math.min(glassTo - overlap, length - reach), length / 2), length]
  ];
  const stack = ([from, to]: [number, number]): string => {
    const folds = Math.max(2, Math.round((to - from) / CURTAIN_FOLD));
    const points: Point[] = [];
    for (let index = 0; index <= folds; index += 1) points.push(at(from + (to - from) * index / folds, index % 2 === 0 ? depth * 0.15 : depth * 0.9));
    return polygon([...points, at(to, depth * 0.15)], frame, CURTAIN_FILL) + `<polyline points="${pointsAttribute(points, frame)}" ${CURTAIN_FOLDS}/>`;
  };
  return [
    '<g class="plandl-curtains">',
    line(at(0, depth * 0.5), at(length, depth * 0.5), frame, CURTAIN_TRACK),
    ...stacks.map(stack),
    "</g>"
  ].join("");
}

/**
 * One piece of furniture's clearance: its side and corner rectangles filled, and a dashed outline round the
 * whole, without the edges where one of its rectangles meets the next (a side and the corner beyond it).
 */
function furnitureClearanceShape(areas: Point[][], frame: Frame, fill: string, stroke: string): string {
  const key = (point: Point): string => `${Math.round(point.x)},${Math.round(point.y)}`;
  const edges = areas.flatMap((area) => area.map((point, index) => [point, area[(index + 1) % area.length]!] as const));
  const count = new Map<string, number>();
  const edgeKey = ([a, b]: readonly [Point, Point]): string => [key(a), key(b)].sort().join(" ");
  for (const edge of edges) count.set(edgeKey(edge), (count.get(edgeKey(edge)) ?? 0) + 1);
  const outline = edges.filter((edge) => count.get(edgeKey(edge)) === 1).map(([a, b]) => line(a, b, frame, ""));
  return [
    ...areas.map((area) => polygon(area, frame, `fill="${fill}" fill-opacity="0.16" stroke="none"`)),
    `<g stroke="${stroke}" stroke-width="10" stroke-dasharray="50 35">${outline.join("")}</g>`
  ].join("");
}

/**
 * Every clearance, translucent so that where two overlap the floor shows darker, with a dashed edge:
 * amber for furniture, green for the landings at doors and openings, blue in front of windows.
 */
function clearanceOverlay(plan: ResolvedPlan, frame: Frame): string {
  const style = (fill: string, stroke: string): string => `fill="${fill}" fill-opacity="0.16" stroke="${stroke}" stroke-width="10" stroke-dasharray="50 35"`;
  const output = ['<g class="plandl-clearances">'];
  for (const item of plan.furniture) {
    if (item.clearance.length > 0) output.push(furnitureClearanceShape(item.clearance.map((clearance) => clearance.area), frame, "#d69e2e", "#b7791f"));
  }
  for (const opening of plan.openings) {
    if (opening.inferred) continue;
    const colours = opening.type === "WINDOW" ? style("#4299e1", "#3182ce") : style("#48bb78", "#2f855a");
    for (const clearance of opening.clearance) output.push(polygon(clearance.area, frame, colours));
  }
  output.push("</g>");
  return output.join("");
}

/** Sunlit floor: warm translucent patches, so the floor and anything drawn on it still show through. */
function sunlightOverlay(plan: ResolvedPlan, patches: NonNullable<RenderOptions["sunlight"]>, frame: Frame): string {
  const storey = plan.storeys?.[0]?.name;
  const shapes = patches
    .filter((patch) => patch.storey === storey)
    .map((patch) => polygon(patch.polygon, frame, 'fill="#f6ad55" fill-opacity="0.5" stroke="#dd6b20" stroke-width="10" stroke-opacity="0.6"'));
  return ['<g class="plandl-sunlight">', ...shapes, "</g>"].join("");
}

/**
 * Where the compass goes on a sheet `width` x `height`: the bottom-right corner, a square `corner` on a side that holds
 * neither the plan nor a grid label (the labels run along the top and down the left). Its centre and radius.
 */
export function compassPlacement(width: number, height: number, corner: number): { x: number; y: number; radius: number } {
  return { x: width - corner / 2, y: height - corner / 2, radius: corner * 0.38 };
}

/**
 * A compass: a ring, a needle whose dark half points north, and an upright N beyond its tip. `north` is degrees
 * clockwise from the top of the drawing; the plan is not turned.
 */
function compass(north: number, place: { x: number; y: number; radius: number }): string {
  const r = place.radius;
  const turn = (((north % 360) + 360) % 360);
  const angle = (turn * Math.PI) / 180;
  const letter = { x: Math.sin(angle) * r * 0.72, y: -Math.cos(angle) * r * 0.72 };
  const needle = r * 0.5;
  const width = r * 0.2;
  return [
    `<g class="plandl-compass" data-north="${format(turn)}" transform="translate(${format(place.x)} ${format(place.y)})">`,
    `<title>North ${format(turn)}° clockwise from the top of the drawing</title>`,
    `<circle r="${format(r)}" fill="white" fill-opacity="0.92" stroke="#4a5568" stroke-width="${format(r * 0.05)}"/>`,
    `<g transform="rotate(${format(turn)})">`,
    `<polygon points="0,${format(-needle)} ${format(width)},0 ${format(-width)},0" fill="#c53030"/>`,
    `<polygon points="0,${format(needle)} ${format(width)},0 ${format(-width)},0" fill="#a0aec0"/>`,
    "</g>",
    `<text x="${format(letter.x)}" y="${format(letter.y)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="${format(r * 0.36)}" font-weight="700" fill="#c53030">N</text>`,
    "</g>"
  ].join("");
}

export interface RenderOptions {
  /** Draw the grid lines, labelled as gridLabels says (along the top and down the left). Off by default. */
  grid?: boolean;
  /**
   * How the grid lines are labelled when drawn: "dimensions" (the default), the distance between neighbouring lines
   * and the overall distance outside to outside, in the drawing's units; or "numbers", each line's index in a bubble, the numbers
   * "x" and "y" use, for learning the language. The band kept for them (keepGridSpace) follows the choice.
   */
  gridLabels?: GridLabels;
  /** For a plan with storeys: draw only this storey. Without it every storey is drawn side by side, lowest first. */
  storey?: string;
  /** Shade the clear floor furniture, doors and windows need (their clearances). Off by default. */
  clearances?: boolean;
  /**
   * Keep room for the grid's labels on every side even when the grid is off, so turning the grid on and off neither
   * moves nor rescales the plan. Used by the interactive viewers.
   */
  keepGridSpace?: boolean;
  /** Draw each room's name (or LABEL) and area. On by default; false leaves the plan unlabelled. */
  labels?: boolean;
  /**
   * The units the drawing shows: "metric" (the default) shows room areas in m² and lengths in metres; "us" shows areas
   * in whole ft² and lengths in feet and inches, to the nearest inch. The plan itself is unchanged.
   */
  units?: Units;
  /**
   * Floor patches to draw as sunlit, over the floors and under the walls: each a polygon in plan millimetres, on the
   * named storey (or on the plan without storeys). @plandl/renderer-3d's sunPatches computes them. None by default.
   */
  sunlight?: ReadonlyArray<{ storey?: string; plan?: string; polygon: Point[] }>;
  /**
   * Draw a compass in the sheet's bottom-right corner, clear of the plan and the grid's labels, its needle pointing
   * this many degrees clockwise from the top of the drawing. The plan itself is not turned. No compass by default.
   */
  north?: number;
  /**
   * Mark these diagnostics on the plan, over everything else: each one's place (Diagnostic.place) in red, its areas
   * filled and its things outlined, with a round badge numbered by its position in this list, counted from 1. Pass the
   * list the reader sees, such as diagnosticsByLine(plan.diagnostics), so the numbers agree. One without a place, or on
   * a storey not drawn, keeps its number and has no mark. For a plan drawn turned, orientDiagnostic turns its warnings.
   * No marks by default.
   */
  issues?: readonly Diagnostic[];
}

/**
 * The walking line of a stair from the doorway you use: through the opening that reaches the foot (lower storey) or
 * head (upper storey), into the stair, then along the flights. On the upper storey it runs down the stair.
 */
function walkingRoute(plan: ResolvedPlan, stair: ResolvedRoom, path: Point[], going: number): Point[] {
  const flight = stair.stair!;
  const route = flight.part === "BOTTOM" ? [...path] : [...path].reverse();
  const target = flight.part === "BOTTOM" ? "FOOT" : "HEAD";
  const middle = (opening: ResolvedOpening): Point => ({ x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 });
  const doorways = plan.openings
    .filter((opening) => opening.type !== "WINDOW")
    // Not a door from the floor inside the stair into a cupboard.
    .filter((opening) => wayOntoStair(plan, stair, opening, [opening.component, ...openingHostWalls(plan, opening).flatMap((wall) => wall.rooms)]))
    .filter((opening) => opening.component === stair.name || openingHostWalls(plan, opening).some((wall) => wall.rooms.includes(stair.name)))
    .filter((opening) => openingReaches(stair, opening, target))
    .map((opening) => ({ point: middle(opening), open: opening.type === "OPENING", upright: Math.abs(opening.start.x - opening.end.x) < 1 }));
  if (doorways.length === 0) return route;
  const first = route[0]!;
  const next = route[1]!;
  const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
  // The floor in front of a short flight may hold a room's door too: the way to the stair is then the open one.
  const ways = flight.short && doorways.some(({ open }) => open) ? doorways.filter(({ open }) => open) : doorways;
  const { point: door, upright: doorOnVerticalWall } = ways.sort((a, b) => distance(a.point, first) - distance(b.point, first))[0]!;
  // Walk straight through the doorway, square to its wall, to the line of the first flight.
  const flightAlongX = Math.abs(first.y - next.y) < 1;
  if (doorOnVerticalWall === flightAlongX) {
    // The doorway is in an end wall of the first flight: enter along the flight's own line.
    const square = { x: flightAlongX ? door.x : first.x, y: flightAlongX ? first.y : door.y };
    return [door, square, ...route].filter((point, index, all) => index === 0 || distance(point, all[index - 1]!) > 1);
  }
  // The doorway is in a side wall of the first flight: step in square to the wall, onto the flight where it stands.
  const elbow = flightAlongX ? { x: door.x, y: first.y } : { x: first.x, y: door.y };
  const along = (point: Point): number => flightAlongX ? point.x : point.y;
  const forward = Math.sign(along(next) - along(first));
  const ahead = (along(elbow) - along(first)) * forward;
  if (ahead >= -going * 0.5 && ahead <= Math.abs(along(next) - along(first))) return [door, elbow, ...route.slice(1)];
  return [door, elbow, ...route];
}

/** The lines of a stair's higher flights over a room that takes the floor under them: overhead, so dashed and pale. */
const FLIGHT_OVERHEAD = 'stroke="#a0aec0" stroke-width="12" stroke-dasharray="60 50"';

/** A line split where it runs over some boxes: the stretches outside them all, and those inside one. */
function splitByBoxes(a: Point, b: Point, boxes: readonly Bounds[]): { outside: Array<[Point, Point]>; inside: Array<[Point, Point]> } {
  const at = (t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const spans = boxes.flatMap(({ minX, maxX, minY, maxY }) => {
    let [from, to] = [0, 1];
    for (const [start, delta, low, high] of [[a.x, b.x - a.x, minX, maxX], [a.y, b.y - a.y, minY, maxY]] as const) {
      if (Math.abs(delta) < 1e-9) {
        if (start <= low || start >= high) return [];
        continue;
      }
      const [enter, leave] = [(low - start) / delta, (high - start) / delta].sort((p, q) => p - q) as [number, number];
      [from, to] = [Math.max(from, enter), Math.min(to, leave)];
    }
    return to - from > 1e-9 ? [[from, to] as [number, number]] : [];
  }).sort((p, q) => p[0] - q[0]);
  const outside: Array<[Point, Point]> = [];
  let done = 0;
  for (const [from, to] of [...spans, [1, 1] as [number, number]]) {
    if (from - done > 1e-9) outside.push([at(done), at(from)]);
    done = Math.max(done, to);
  }
  return { outside, inside: spans.map(([from, to]) => [at(from), at(to)]) };
}

/**
 * What of a stair's rectangle shows another stair in the same cells: of two, one over the other, the one going up is
 * drawn as far as the break line, and past it the one that comes from below.
 */
function otherStair(plan: ResolvedPlan, stair: ResolvedRoom, inset: number): Bounds[] {
  return stackedWith(plan, stair).flatMap(({ stair: other, bounds }) => {
    if (stair.stair!.part === "TOP") {
      const { shown, gap } = stairCut(other, stair, inset);
      return [...shown, ...gap];
    }
    return stairCut(stair, other, inset).hidden.flatMap((box) => {
      const both = { minX: Math.max(box.minX, bounds.minX), maxX: Math.min(box.maxX, bounds.maxX), minY: Math.max(box.minY, bounds.minY), maxY: Math.min(box.maxY, bounds.maxY) };
      return both.maxX > both.minX && both.maxY > both.minY ? [both] : [];
    });
  });
}

/** What of a stair's rectangle its own steps are drawn in, as convex pieces: less what other spaces take, and another stair. */
function drawnFloor(plan: ResolvedPlan, stair: ResolvedRoom, inset: number): Point[][] {
  return otherStair(plan, stair, inset).reduce<Point[][]>((left, { minX, maxX, minY, maxY }) => left.flatMap((piece) => subtractConvex(piece, rectangle(minX, minY, maxX, maxY))), stairFloor(stair));
}

/** Tread lines, the walking line with its arrow, and UP or DN, for one part of a stair; where that word stands is added to `words`. */
function stairSymbol(plan: ResolvedPlan, stair: ResolvedRoom, inset: number, frame: Frame, labelSize: number, words: Point[][] = []): string {
  const flight = stair.stair!;
  const drawing = stairDrawing(stair, inset);
  const output = ['<g class="plandl-stair">'];
  // Over a room that takes the floor under it the stair is overhead, out to the faces of the walls round that room: its
  // own lines stop there, and stairOverhead draws the rest under the room's furniture.
  const taken = [...takenBoxes(plan, stair, inset), ...otherStair(plan, stair, inset)];
  const draw = (lines: ReadonlyArray<[Point, Point]>, style: string): void => {
    for (const [a, b] of lines) for (const [from, to] of taken.length > 0 ? splitByBoxes(a, b, taken).outside : [[a, b] as const]) output.push(line(from, to, frame, style));
  };
  draw(drawing.treads, 'stroke="#4a5568" stroke-width="14"');
  draw(drawing.edges, 'stroke="#4a5568" stroke-width="22"');
  // Where an opening takes the wall beside the steps away, they reach the grid line, and their own edge closes them there.
  for (const opening of plan.openings.filter((candidate) => candidate.edge && flight.part === "BOTTOM" && wallInStair(stair, candidate))) {
    const { start, end } = opening;
    const upright = Math.abs(start.x - end.x) < 1;
    const strip = (stair.under ?? []).some(({ bounds: b }) => upright ? Math.abs(b.minX - start.x) < 1 : Math.abs(b.minY - start.y) < 1) ? [-inset, 0] as const : [0, inset] as const;
    const box = upright ? { minX: start.x + strip[0], maxX: start.x + strip[1], minY: start.y, maxY: end.y } : { minX: start.x, maxX: end.x, minY: start.y + strip[0], maxY: start.y + strip[1] };
    for (const [a, b] of drawing.treads) for (const [from, to] of splitByBoxes(a, b, [box]).inside) output.push(line(from, to, frame, 'stroke="#4a5568" stroke-width="14"'));
    output.push(line(start, end, frame, 'stroke="#4a5568" stroke-width="22"'));
    for (const { outline } of stepRailings(plan, opening)) output.push(polygon(outline, frame, RAILING));
  }
  if (flight.part === "TOP" || stair.stacked) for (const outline of voidRailings(plan, stair)) output.push(polygon(outline, frame, RAILING));
  for (const { stair: well } of flight.part === "BOTTOM" ? stackedWith(plan, stair) : []) {
    const cut = stairCut(stair, well, inset);
    if (cut.line.length > 0) output.push(`<polyline points="${pointsAttribute(cut.line, frame)}" stroke="#2d3748" stroke-width="18" fill="none" stroke-linejoin="round"/>`);
  }
  let route = walkingRoute(plan, stair, drawing.path, drawing.going);
  const whole = [...route];
  // The walking line ends, with its arrow, at the wall the flight climbs over.
  for (let leg = 0; taken.length > 0 && leg + 1 < route.length; leg += 1) {
    // From a doorway in the wall of a room on the stair's cells the line starts in that wall.
    const [clear] = splitByBoxes(route[leg]!, route[leg + 1]!, taken.some(({ minX, maxX, minY, maxY }) => route[leg]!.x > minX && route[leg]!.x < maxX && route[leg]!.y > minY && route[leg]!.y < maxY) ? takenBoxes(plan, stair, 0) : taken).outside;
    const end = clear && Math.hypot(clear[0].x - route[leg]!.x, clear[0].y - route[leg]!.y) < 1 ? clear[1] : route[leg]!;
    if (Math.hypot(end.x - route[leg + 1]!.x, end.y - route[leg + 1]!.y) < 1) continue;
    // A little short of the wall, but not back past where this leg starts.
    const length = Math.hypot(end.x - route[leg]!.x, end.y - route[leg]!.y);
    const share = Math.max(0, length - 80) / (length || 1);
    route.splice(leg + 1, route.length, ...(length > 1 ? [{ x: route[leg]!.x + (end.x - route[leg]!.x) * share, y: route[leg]!.y + (end.y - route[leg]!.y) * share }] : []));
  }
  const across = Math.min(flight.width, stair.bounds.maxX - stair.bounds.minX, stair.bounds.maxY - stair.bounds.minY);
  const head = Math.min(drawing.going * 0.9, across * 0.25);
  const arrow = 'stroke="#2d3748" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  output.push(`<polyline points="${pointsAttribute(route, frame)}" ${arrow}/>`);
  if (route.length < 2) route = whole;
  const tip = route[route.length - 1]!;
  const before = route[route.length - 2]!;
  const span = Math.hypot(tip.x - before.x, tip.y - before.y) || 1;
  const back = { x: (before.x - tip.x) / span, y: (before.y - tip.y) / span };
  const side = { x: -back.y, y: back.x };
  const barb = (sign: number): Point => ({ x: tip.x + back.x * head + side.x * head * 0.6 * sign, y: tip.y + back.y * head + side.y * head * 0.6 * sign });
  output.push(`<polyline points="${pointsAttribute([barb(1), tip, barb(-1)], frame)}" ${arrow}/>`);
  const origin = project(route[0]!, frame);
  output.push(`<circle cx="${format(origin.x)}" cy="${format(origin.y)}" r="55" fill="#2d3748"/>`);
  // UP or DN sits beside the start of the walking line, a little way into the stair.
  const legLength = (index: number): number => Math.hypot(route[index + 1]!.x - route[index]!.x, route[index + 1]!.y - route[index]!.y);
  let startIndex = 0;
  while (startIndex < route.length - 2 && legLength(startIndex) < drawing.going * 2) startIndex += 1;
  const from = route[startIndex]!;
  const to = route[startIndex + 1] ?? tip;
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const normal = { x: -direction.y, y: direction.x };
  const step = Math.min(length * 0.5, Math.max(drawing.going * 1.5, labelSize * 1.2));
  const offset = across * 0.25;
  const labelAt = { x: from.x + direction.x * step + normal.x * offset, y: from.y + direction.y * step + normal.y * offset };
  const half = textWidth("UP", labelSize) / 2;
  words.push(rectangle(labelAt.x - half, labelAt.y - labelSize / 2, labelAt.x + half, labelAt.y + labelSize / 2));
  output.push(text(labelAt, frame, flight.part === "BOTTOM" ? "UP" : "DN", labelSize, 600, labelSize * 0.35));
  output.push("</g>");
  return output.join("");
}

/**
 * The ramp down to a garage in a basement: its paving between its retaining walls, a line across it where its slope
 * changes, the drain in front of the garage door, and an arrow along it as a stair has: UP from the door on the
 * basement's plan, DN to it on the ground storey's and the plot's.
 */
function rampSymbol(ramp: ResolvedRamp, up: boolean, frame: Frame, labelSize: number): string {
  const { foot, out, width, length, profile } = ramp;
  const at = (distance: number, aside: number): Point => ({ x: foot.x + out.x * distance - out.y * aside, y: foot.y + out.y * distance + out.x * aside });
  const half = width / 2;
  const output = ['<g class="plandl-ramp">', polygon(ramp.outline, frame, `fill="${RAMP_FILL}" stroke="none"`)];
  for (const wall of ramp.walls) output.push(polygon(wall, frame, `fill="${WELL_WALL_FILL}" stroke="none"`));
  for (const [distance] of profile.slice(1, -1)) output.push(line(at(distance, -half), at(distance, half), frame, 'stroke="#a0aec0" stroke-width="14" stroke-dasharray="120 70"'));
  output.push(line(at(length, -half), at(length, half), frame, 'stroke="#4a5568" stroke-width="18"'));
  output.push(polygon([at(150, -half), at(150, half), at(300, half), at(300, -half)], frame, 'fill="#cbd5e0" stroke="#4a5568" stroke-width="12"'));
  // From just past the drain to just short of the top, or back down.
  const line2 = up ? [at(900, 0), at(length - 400, 0)] : [at(length - 400, 0), at(900, 0)];
  const sign = up ? 1 : -1;
  const tip = up ? length - 400 : 900;
  const head = 420;
  const arrow = 'stroke="#2d3748" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  output.push(`<polyline points="${pointsAttribute(line2, frame)}" ${arrow}/>`);
  output.push(`<polyline points="${pointsAttribute([at(tip - sign * head, head * 0.6), at(tip, 0), at(tip - sign * head, -head * 0.6)], frame)}" ${arrow}/>`);
  const origin = project(line2[0]!, frame);
  output.push(`<circle cx="${format(origin.x)}" cy="${format(origin.y)}" r="55" fill="#2d3748"/>`);
  output.push(text(at(up ? 900 + labelSize * 2 : length - 400 - labelSize * 2, half * 0.5), frame, up ? "UP" : "DN", labelSize, 600, labelSize * 0.35));
  output.push("</g>");
  return output.join("");
}

/** What other spaces take of a stair's cells, out to the far faces of the walls round it: none stands round a void. */
function takenBoxes(plan: ResolvedPlan, stair: ResolvedRoom, wall: number): Bounds[] {
  return takenCells(stair).map(({ room, bounds }) => ({ ...bounds, inset: plan.voids.some(({ name }) => name === room) ? 0 : wall })).map(({ minX, maxX, minY, maxY, inset }) => ({ minX: minX - inset, maxX: maxX + inset, minY: minY - inset, maxY: maxY + inset }));
}

/** The treads of a stair's higher flights that pass over a room, between the faces of its walls, and their edge where the room runs on out from under them. */
function stairOverhead(plan: ResolvedPlan, stair: ResolvedRoom, inset: number, frame: Frame): string {
  if (!stair.under) return "";
  const boxes = stair.under.map(({ bounds: { minX, maxX, minY, maxY } }) => ({ minX: minX + inset, maxX: maxX - inset, minY: minY + inset, maxY: maxY - inset }));
  const { treads } = stairDrawing(stair, inset);
  const edges = openEdges(plan, stair).map(({ start, end }) => [start, end] as const);
  return `<g class="plandl-stair-overhead">${[...treads.flatMap(([a, b]) => splitByBoxes(a, b, boxes).inside), ...edges].map(([a, b]) => line(a, b, frame, FLIGHT_OVERHEAD)).join("")}</g>`;
}

/** The two diagonals drawn across an opening in the floor. */
function voidSymbol(space: ResolvedRoom, inset: number, frame: Frame): string {
  const { minX, maxX, minY, maxY } = space.bounds;
  const style = 'stroke="#718096" stroke-width="14" stroke-dasharray="80 50"';
  return [
    line({ x: minX + inset, y: minY + inset }, { x: maxX - inset, y: maxY - inset }, frame, style),
    line({ x: minX + inset, y: maxY - inset }, { x: maxX - inset, y: minY + inset }, frame, style)
  ].join("");
}

/**
 * How the grid lines are labelled. "dimensions" (the default) writes the distance between each pair of neighbouring
 * lines, and the overall distance outside to outside, along the top and down the left, as on a builder's drawing.
 * "numbers" puts each line's index in a bubble, the numbers "x" and "y" use: for learning the language and
 * writing plans.
 */
export type GridLabels = "dimensions" | "numbers";

export const GRID_LABELS: readonly GridLabels[] = ["dimensions", "numbers"];

/** "dimensions" or "numbers" (any case) from a flag or a stored choice, or undefined for anything else. */
export function parseGridLabels(value: string | null | undefined): GridLabels | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized === "dimensions" || normalized === "numbers" ? normalized : undefined;
}

/** The sizes the grid's labels are drawn at, and the band they take outside the plan on the top and left. */
interface GridStyle {
  labels: GridLabels;
  /** A numbered marker's radius; the stroke of the grid lines follows it in both styles. */
  radius: number;
  /** The text size of a dimension string. */
  textSize: number;
  /** The band outside the plan the labels need, on the top and on the left. */
  band: number;
}

const GRID_COLOUR = "#c05621";
const GRID_TEXT = "#9c4221";

/** Where each part of a dimension string lies, outward from the plan's edge, in multiples of its text size. */
const DIMENSION = {
  /** The spacings' line. */
  chain: 1.3,
  /** The overall line. */
  overall: 2.9,
  /** Text stands this far off its line. */
  lift: 0.35,
  /** Extension lines and dimension lines run on past what they meet by this much. */
  overrun: 0.35,
  /** The whole band: the overall text's top, and a little air. */
  band: 4.2
};

function gridStyle(labels: GridLabels, bounds: Bounds, site: boolean, longestY = 0): GridStyle {
  const radius = Math.max(140, (bounds.maxX - bounds.minX) / 70);
  // The size of a room's area. A site is much wider than a house, and its few spacings are long: their text follows it.
  const textSize = site ? Math.max(DIMENSION_SIZE, (bounds.maxX - bounds.minX) / 60) : DIMENSION_SIZE;
  // A Y line's GRIDLINE NAME is a pill that stretches away from the plan, so the band down the left widens to hold it.
  const numbers = Math.max(radius * 3.4, radius * 1.4 + 2 * bubbleHalfWidth(longestY, radius));
  return { labels, radius, textSize, band: labels === "numbers" ? numbers : textSize * DIMENSION.band };
}

/** Half the width of a numbered marker: a circle for an index, a pill as long as a GRIDLINE's NAME. */
function bubbleHalfWidth(characters: number, radius: number): number {
  return Math.max(radius, characters * radius * 0.36 + radius * 0.45);
}

/**
 * A grid spacing as its dimension string writes it: metres to the millimetre with trailing zeros dropped ("3.6 m",
 * "0.925 m"), or feet and inches to the nearest inch ("11′ 10″").
 */
export function dimensionText(millimetres: number, units: Units = "metric"): string {
  return units === "us" ? lengthValue(millimetres, "us") : `${Number((millimetres / 1000).toFixed(3))} m`;
}

/**
 * Centres for labels of the given widths, in order along a line, each wanting to sit at its own centre, so that no two
 * overlap and each moves as little as it can: overlapping labels are gathered into a run, laid side by side `gap` apart
 * and centred where their own centres average. Then they are kept between `low` and `high` where there is room, without
 * overlapping again. Deterministic.
 */
export function spreadLabels(wanted: number[], widths: number[], gap: number, low = -Infinity, high = Infinity): number[] {
  interface Run { first: number; count: number; start: number; width: number }
  const runs: Run[] = [];
  const place = (run: Run): void => {
    // Centre the run so its labels' offsets from their wanted centres sum to nothing.
    let offset = 0;
    let shift = 0;
    for (let index = run.first; index < run.first + run.count; index += 1) {
      shift += wanted[index]! - (offset + widths[index]! / 2);
      offset += widths[index]! + gap;
    }
    run.start = shift / run.count;
    run.width = offset - gap;
  };
  wanted.forEach((_, index) => {
    const run: Run = { first: index, count: 1, start: 0, width: 0 };
    place(run);
    runs.push(run);
    while (runs.length > 1) {
      const last = runs[runs.length - 1]!;
      const before = runs[runs.length - 2]!;
      if (before.start + before.width + gap <= last.start) break;
      runs.pop();
      before.count += last.count;
      place(before);
    }
  });
  const centres: number[] = [];
  for (const run of runs) {
    let at = run.start;
    for (let index = run.first; index < run.first + run.count; index += 1) {
      centres.push(at + widths[index]! / 2);
      at += widths[index]! + gap;
    }
  }
  // Push right off the low end, then left off the high end; only a line too crowded for them all leaves one past low.
  let floor = low;
  centres.forEach((centre, index) => {
    centres[index] = Math.max(centre, floor + widths[index]! / 2);
    floor = centres[index]! + widths[index]! / 2 + gap;
  });
  let ceiling = high;
  for (let index = centres.length - 1; index >= 0; index -= 1) {
    centres[index] = Math.min(centres[index]!, ceiling - widths[index]! / 2);
    ceiling = centres[index]! - widths[index]! / 2 - gap;
  }
  return centres;
}

/**
 * The grid lines, dashed across the plan, and their labels: by default a dimension string along the top and down the
 * left, or with "numbers" a numbered bubble at the end of each line. Every grid line is drawn before any label, X lines
 * first, so the first line of the group is X line 0 and the one after the last X line is Y line 0.
 */
/**
 * A plot spec has no grid: its dimensions are the plot's, across its corners on X and on Y, with dashed lines at its
 * extremes as their extension lines, drawn as grid lines are (the viewer finds plan (0, 0) on the sheet from them).
 */
function plotDimensions(plot: ResolvedPlot, frame: Frame, bounds: Bounds, style: GridStyle, units: Units): string {
  const stroke = Math.max(12, style.radius / 9);
  const lineStyle = `stroke="${GRID_COLOUR}" stroke-width="${format(stroke)}" stroke-dasharray="${format(stroke * 8)} ${format(stroke * 5)}" stroke-opacity="0.7"`;
  const gap = style.radius * 1.1;
  const reach = style.textSize * (DIMENSION.chain + DIMENSION.overrun);
  const { minX, maxX, minY, maxY } = plot.bounds;
  const name = `Plot ${plot.label ?? plot.name}`;
  const output = [`<g class="plandl-grid" data-labels="dimensions">`];
  for (const x of [minX, maxX]) output.push(line({ x, y: bounds.minY - gap }, { x, y: bounds.maxY + reach }, frame, lineStyle));
  for (const y of [minY, maxY]) output.push(line({ x: bounds.minX - reach, y }, { x: bounds.maxX + gap, y }, frame, lineStyle));
  output.push(dimensionString([minX, maxX], [minX, maxX], "X", frame, bounds, style.textSize, stroke, units, name));
  output.push(dimensionString([minY, maxY], [minY, maxY], "Y", frame, bounds, style.textSize, stroke, units, name));
  output.push("</g>");
  return output.join("\n");
}

function gridOverlay(plan: ResolvedPlan, frame: Frame, bounds: Bounds, style: GridStyle, units: Units): string {
  const grid = plan.grid!;
  const stroke = Math.max(12, style.radius / 9);
  const lineStyle = `stroke="${GRID_COLOUR}" stroke-width="${format(stroke)}" stroke-dasharray="${format(stroke * 8)} ${format(stroke * 5)}" stroke-opacity="0.7"`;
  const gap = style.radius * 1.1;
  const dimensions = style.labels === "dimensions";
  const size = style.textSize;
  // With dimensions the lines run out to the spacings' line, where they are the extension lines.
  const reach = dimensions ? size * (DIMENSION.chain + DIMENSION.overrun) : gap;
  const output = [`<g class="plandl-grid" data-labels="${style.labels}">`];
  for (const x of grid.x) output.push(line({ x, y: bounds.minY - gap }, { x, y: bounds.maxY + reach }, frame, lineStyle));
  for (const y of grid.y) output.push(line({ x: bounds.minX - reach, y }, { x: bounds.maxX + gap, y }, frame, lineStyle));
  if (dimensions) {
    // The overall distance is the house's, outside to outside, as the grid's OUTER_DIMENSIONS are: to its outer walls'
    // outer faces, without its terraces, porches, carports and plot. A plan with no outer walls (a site, a terrace
    // alone) is measured to its ground's edges where they reach beyond the outer grid lines, or else to those lines.
    const house = grid.outerBounds;
    const faces = [
      ...plan.walls.filter((wall) => wall.type !== "TERRACE").flatMap(wallPoints),
      ...allSpaces(plan).flatMap((room) => room.outline?.polygons.flat() ?? [])
    ];
    const extent = (lines: number[], along: (point: Point) => number): [number, number] => [
      Math.min(lines[0]!, ...faces.map(along)),
      Math.max(lines[lines.length - 1]!, ...faces.map(along))
    ];
    const outsideX: [number, number] = house ? [house.minX, house.maxX] : extent(grid.x, (point) => point.x);
    const outsideY: [number, number] = house ? [house.minY, house.maxY] : extent(grid.y, (point) => point.y);
    output.push(dimensionString(grid.x, outsideX, "X", frame, bounds, size, stroke, units));
    output.push(dimensionString(grid.y, outsideY, "Y", frame, bounds, size, stroke, units));
  } else {
    const radius = style.radius;
    const bubble = (center: Point, label: string, tooltip: string, left = false): string => {
      // A GRIDLINE's NAME is longer than an index: its marker is a pill, which on the left stretches away from the plan.
      const half = bubbleHalfWidth(label.length, radius);
      const projected = project(left ? { x: center.x - (half - radius), y: center.y } : center, frame);
      const shape = half > radius
        ? `<rect x="${format(projected.x - half)}" y="${format(projected.y - radius)}" width="${format(2 * half)}" height="${format(2 * radius)}" rx="${format(radius)}" fill="white" stroke="${GRID_COLOUR}" stroke-width="${format(stroke)}"/>`
        : `<circle cx="${format(projected.x)}" cy="${format(projected.y)}" r="${format(radius)}" fill="white" stroke="${GRID_COLOUR}" stroke-width="${format(stroke)}"/>`;
      return [
        "<g>",
        `<title>${escapeXml(tooltip)}</title>`,
        shape,
        `<text x="${format(projected.x)}" y="${format(projected.y)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="${format(radius * 1.1)}" font-weight="600" fill="${GRID_TEXT}">${escapeXml(label)}</text>`,
        "</g>"
      ].join("");
    };
    grid.x.forEach((x, index) => {
      const label = lineLabel(grid, "X", index);
      output.push(bubble({ x, y: bounds.maxY + gap + radius }, label, `X grid line ${label} at ${formatLength(x, units)}`));
    });
    grid.y.forEach((y, index) => {
      const label = lineLabel(grid, "Y", index);
      output.push(bubble({ x: bounds.minX - gap - radius, y }, label, `Y grid line ${label} at ${formatLength(y, units)}`, true));
    });
  }
  output.push("</g>");
  return output.join("\n");
}

/**
 * One axis's dimension string, outside the plan: X along the top, Y down the left, its text reading up the sheet. A line
 * with a slash at every grid line and each spacing written between its two lines; a spacing too narrow for its text
 * shares the room of its neighbours, and one moved off its own span gets a leader back to it. Beyond it, the overall
 * line across `outside`, from one outer face of the house to the other, with extension lines from the faces; it is left
 * out when it would only repeat a single spacing.
 */
function dimensionString(lines: number[], outside: [number, number], axis: "X" | "Y", frame: Frame, bounds: Bounds, size: number, stroke: number, units: Units, across?: string): string {
  if (lines.length < 2) return "";
  // u runs along the axis, v outward from the plan's edge.
  const at = (u: number, v: number): Point => axis === "X" ? { x: u, y: bounds.maxY + v } : { x: bounds.minX - v, y: u };
  const thin = `stroke="${GRID_COLOUR}" stroke-width="${format(stroke * 0.8)}"`;
  const tick = `stroke="${GRID_COLOUR}" stroke-width="${format(stroke * 1.8)}" stroke-linecap="round"`;
  const lift = size * DIMENSION.lift;
  const overrun = size * DIMENSION.overrun;
  const label = (u: number, v: number, value: string, tooltip: string, textSize = size): string => {
    const point = project(at(u, v + lift), frame);
    const place = axis === "X" ? `x="${format(point.x)}" y="${format(point.y)}"` : `x="0" y="0" transform="translate(${format(point.x)} ${format(point.y)}) rotate(-90)"`;
    return `<g><title>${escapeXml(tooltip)}</title><text ${place} text-anchor="middle" font-family="system-ui, sans-serif" font-size="${format(textSize)}" font-weight="500" fill="${GRID_TEXT}">${escapeXml(value)}</text></g>`;
  };
  const slash = (u: number, v: number): string => line(at(u - size * 0.22, v - size * 0.22), at(u + size * 0.22, v + size * 0.22), frame, tick);
  const first = lines[0]!;
  const last = lines[lines.length - 1]!;
  const chain = size * DIMENSION.chain;
  const output = [`<g class="plandl-dimensions" data-axis="${axis}">`];
  output.push(line(at(first - overrun, chain), at(last + overrun, chain), frame, thin));
  for (const u of lines) output.push(slash(u, chain));
  const spans = lines.slice(1).map((end, index) => ({ index, start: lines[index]!, end, text: dimensionText(end - lines[index]!, units) }));
  // Labels stay within the plan's extent along their axis, out of the corner the two strings share and on the sheet:
  // where there are too many for it, they are all drawn smaller.
  const [low, high] = axis === "X" ? [bounds.minX, bounds.maxX] : [bounds.minY, bounds.maxY];
  const needed = spans.reduce((sum, span) => sum + textWidth(span.text, size), 0) + (spans.length - 1) * size * 0.8;
  const small = size * Math.min(1, (high - low) / needed);
  const widths = spans.map((span) => textWidth(span.text, small));
  const centres = spreadLabels(spans.map((span) => (span.start + span.end) / 2), widths, small * 0.8, low, high);
  spans.forEach((span, index) => {
    const centre = centres[index]!;
    const middle = (span.start + span.end) / 2;
    if (centre < span.start || centre > span.end) output.push(line(at(middle, chain), at(centre, chain + lift * 0.8), frame, thin));
    output.push(label(centre, chain, span.text, across ? `${across}, ${axis === "X" ? "left to right" : "bottom to top"}: ${formatLength(span.end - span.start, units)}` : `${axis} grid lines ${span.index} to ${span.index + 1}: ${formatLength(span.end - span.start, units)} apart`, small));
  });
  const [from, to] = outside;
  const walled = Math.abs(from - first) > 1 || Math.abs(to - last) > 1;
  if (lines.length > 2 || walled) {
    const overall = size * DIMENSION.overall;
    // An outer grid line runs on out to the overall line; an outer face beyond it has an extension line of its own,
    // from just off the building. A face inside the outer grid lines, where a terrace or the plot runs on past the house,
    // has a short one past the spacings' text, which stands between it and the house.
    for (const [face, grid, outward] of [[from, first, -1], [to, last, 1]] as const) {
      const start = Math.abs(face - grid) <= 1 ? chain + overrun : (face - grid) * outward > 0 ? size * 0.3 : overall - overrun;
      output.push(line(at(face, start), at(face, overall + overrun), frame, thin));
    }
    output.push(line(at(from - overrun, overall), at(to + overrun, overall), frame, thin));
    output.push(slash(from, overall), slash(to, overall));
    const what = walled ? "outside to outside" : `grid lines 0 to ${lines.length - 1}`;
    output.push(label((from + to) / 2, overall, dimensionText(to - from, units), `${axis} overall, ${what}: ${formatLength(to - from, units)}`));
  }
  output.push("</g>");
  return output.join("");
}

const FENCE = 'stroke="#975a16" stroke-width="40" stroke-linecap="square"';
/** An open fence: a thin rail with pickets along it, seen from above, so it reads as see-through beside a solid one. */
const OPEN_FENCE_RAIL = 'stroke="#975a16" stroke-width="12" stroke-linecap="square"';
const OPEN_FENCE_PICKETS = 'stroke="#975a16" stroke-width="40" stroke-dasharray="40 110"';
const FENCE_POST = 160;
const GATE_LEAF = 'stroke="#975a16" stroke-width="30" stroke-linecap="round"';
const GATE_SWING = 'fill="none" stroke="#975a16" stroke-width="14" stroke-dasharray="80 60"';

function boxPoints(box: { minX: number; maxX: number; minY: number; maxY: number }): Point[] {
  return [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];
}

function post(at: Point, frame: Frame): string {
  const half = FENCE_POST / 2;
  return polygon(boxPoints({ minX: at.x - half, maxX: at.x + half, minY: at.y - half, maxY: at.y + half }), frame, 'fill="#744210" stroke="none"');
}

/** What lies past each edge of a plot, drawn as a band this deep outside its fence. */
export const BEYOND_DEPTH = 3000;
const BEYOND_FILL: Record<string, string> = {
  ROAD: 'fill="#cbd5e0" stroke="none"',
  FOOTPATH: 'fill="#e2e8f0" stroke="none"',
  FIELD: 'fill="#fefcbf" stroke="none"',
  FOREST: 'fill="#9ae6b4" stroke="none"',
  NEIGHBOUR: 'fill="url(#plandl-neighbour)" stroke="none"'
};
const PATH_FILL = 'fill="#edf2f7" stroke="none"';
const SOCKET_EDGE = 'fill="#fffaf0" stroke="#975a16" stroke-width="30" stroke-dasharray="200 100"';

/** The band outside an edge of the plot, as deep as BEYOND_DEPTH: a quadrilateral between the edge and its outer parallel. */
function beyondBand(edge: ResolvedPlotEdge, depth = BEYOND_DEPTH): Point[] {
  const out = { x: -edge.inward.x * depth, y: -edge.inward.y * depth };
  return [edge.start, edge.end, { x: edge.end.x + out.x, y: edge.end.y + out.y }, { x: edge.start.x + out.x, y: edge.start.y + out.y }];
}

/** The points a plot's drawing reaches: its corners, what lies past them, its sockets and its paths. */
function plotPoints(plan: ResolvedPlan): Point[] {
  const plot = plan.plot!;
  return [
    ...plot.points,
    ...plot.edges.filter((edge) => edge.beyond).flatMap((edge) => beyondBand(edge)),
    ...(plan.sockets ?? []).flatMap((socket) => [...boxPoints(socket.bounds), ...(socket.surround?.polygons.flat() ?? [])]),
    ...(plan.paths ?? []).flatMap((path) => path.polygons.flat())
  ];
}

/**
 * The plot's land: what lies past each edge, the lawn inside the fence, the paving round the sockets and the paths,
 * and each socket nothing is plugged into, dashed, with its name and its way in.
 */
function plotGround(plan: ResolvedPlan, frame: Frame, nameSize: number): string {
  const plot = plan.plot!;
  const output = ['<g class="plandl-plot">'];
  output.push('<defs><pattern id="plandl-neighbour" width="400" height="400" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="400" height="400" fill="#f7fafc"/><line x1="0" y1="0" x2="0" y2="400" stroke="#cbd5e0" stroke-width="60"/></pattern></defs>');
  for (const edge of plot.edges) {
    if (edge.beyond) output.push(`<g class="plandl-beyond" data-beyond="${edge.beyond}">${polygon(beyondBand(edge), frame, BEYOND_FILL[edge.beyond]!)}</g>`);
  }
  output.push(`<g class="plandl-land">${polygon(plot.points, frame, `fill="${LAWN_FILL}" stroke="none"`)}</g>`);
  const sockets = plan.sockets ?? [];
  for (const socket of sockets) for (const piece of socket.surround?.polygons ?? []) output.push(polygon(piece, frame, PATH_FILL));
  // A path: its edges, then its paving over them, so the paving's mitred turns stay square.
  for (const path of plan.paths ?? []) {
    const points = path.points.map((point) => project(point, frame));
    output.push(`<path d="M ${points.map((point) => `${format(point.x)} ${format(point.y)}`).join(" L ")}" fill="none" stroke="#a0aec0" stroke-width="${format(path.width + 16)}" stroke-linejoin="miter" stroke-opacity="0.35"/>`);
    output.push(`<path d="M ${points.map((point) => `${format(point.x)} ${format(point.y)}`).join(" L ")}" fill="none" stroke="#edf2f7" stroke-width="${format(path.width - 16)}" stroke-linejoin="miter"/>`);
  }
  for (const socket of sockets) {
    if (socket.filled) continue;
    output.push(`<g class="plandl-socket" data-socket="${escapeXml(socket.name)}">`);
    output.push(polygon(boxPoints(socket.bounds), frame, SOCKET_EDGE));
    const middle = { x: (socket.bounds.minX + socket.bounds.maxX) / 2, y: (socket.bounds.minY + socket.bounds.maxY) / 2 };
    output.push(text(middle, frame, socket.label ?? socket.name, nameSize, 700));
    const size = `${formatLength(socket.bounds.maxX - socket.bounds.minX, "metric")} × ${formatLength(socket.bounds.maxY - socket.bounds.minY, "metric")}`;
    output.push(text({ x: middle.x, y: middle.y - nameSize * 1.3 }, frame, size, nameSize * 0.75));
    output.push("</g>");
  }
  // Each socket's way in: a small arrow pointing in at its entrance.
  for (const socket of sockets) {
    const out = socket.entrance.side === "BOTTOM" ? { x: 0, y: -1 } : socket.entrance.side === "TOP" ? { x: 0, y: 1 } : socket.entrance.side === "LEFT" ? { x: -1, y: 0 } : { x: 1, y: 0 };
    const at = socket.entrance.point;
    const size = 450;
    const tip = { x: at.x + out.x * 60, y: at.y + out.y * 60 };
    const back = { x: at.x + out.x * (size + 60), y: at.y + out.y * (size + 60) };
    const side = { x: -out.y * size * 0.5, y: out.x * size * 0.5 };
    output.push(`<g class="plandl-entrance">${polygon([tip, { x: back.x + side.x, y: back.y + side.y }, { x: back.x - side.x, y: back.y - side.y }], frame, 'fill="#975a16" stroke="none"')}</g>`);
  }
  output.push("</g>");
  return output.join("");
}

/**
 * The fence round the plot, with a post at each end of a piece and about every FENCE_POST_SPACING; gates dashed. A
 * solid fence is a thick line, an open one a thin rail with pickets.
 */
function plotFence(plot: ResolvedPlot, frame: Frame): string {
  const output: string[] = [];
  for (const piece of plot.fence) {
    if (piece.type === "OPEN") output.push(line(piece.start, piece.end, frame, OPEN_FENCE_RAIL), line(piece.start, piece.end, frame, OPEN_FENCE_PICKETS));
    else output.push(line(piece.start, piece.end, frame, FENCE));
    const span = Math.hypot(piece.end.x - piece.start.x, piece.end.y - piece.start.y);
    const posts = Math.max(1, Math.round(span / FENCE_POST_SPACING));
    for (let index = 0; index <= posts; index += 1) {
      output.push(post({ x: piece.start.x + (piece.end.x - piece.start.x) * index / posts, y: piece.start.y + (piece.end.y - piece.start.y) * index / posts }, frame));
    }
  }
  // A gate is drawn open, swung into the plot: one leaf, or two meeting in the middle for a gate wider than 1.5m.
  for (const gate of plot.gates) {
    const inward = gate.inward;
    const leaves: Array<[Point, Point]> = gate.width > 1500
      ? [[gate.start, gate.end], [gate.end, gate.start]].map(([hinge, other]) => [hinge!, { x: (hinge!.x + other!.x) / 2, y: (hinge!.y + other!.y) / 2 }] as [Point, Point])
      : [[gate.start, gate.end]];
    for (const [hinge, closed] of leaves) {
      const reach = Math.hypot(closed.x - hinge.x, closed.y - hinge.y);
      const open = { x: hinge.x + inward.x * reach, y: hinge.y + inward.y * reach };
      output.push(line(hinge, open, frame, GATE_LEAF));
      const from = project(closed, frame);
      const to = project(open, frame);
      const centre = project(hinge, frame);
      const cross = (from.x - centre.x) * (to.y - centre.y) - (from.y - centre.y) * (to.x - centre.x);
      output.push(`<path d="M ${format(from.x)} ${format(from.y)} A ${format(reach)} ${format(reach)} 0 0 ${cross > 0 ? 1 : 0} ${format(to.x)} ${format(to.y)}" ${GATE_SWING}/>`);
    }
    output.push(post(gate.start, frame), post(gate.end, frame));
  }
  return output.join("");
}

function storeyLabel(plan: ResolvedPlan, name: string, units: Units): string {
  const storey = plan.storeys?.find((candidate) => candidate.name === name);
  return storey ? `${storey.label ?? storey.name} · ${formatLength(storey.height, units)} · ${formatArea(storey.area, units)}` : name;
}

function planPoints(plan: ResolvedPlan, joins: Point[][]): Point[] {
  const grid = plan.grid!;
  return [
    // The whole grid stays in view, even where the plan does not reach its outer lines.
    { x: 0, y: 0 },
    { x: grid.x[grid.x.length - 1]!, y: grid.y[grid.y.length - 1]! },
    ...allSpaces(plan).flatMap(roomRectangle),
    ...allSpaces(plan).flatMap((room) => room.outline?.polygons.flat() ?? []),
    ...plan.walls.flatMap(wallPoints),
    ...plan.walls.flatMap((wall) => [wall.start, wall.end]),
    ...joins.flat(),
    ...(plan.columns ?? []).flatMap((column) => column.outline),
    ...(plan.shafts ?? []).flatMap((shaft) => shaft.footprint),
    ...(plan.partitions ?? []).flatMap((partition) => partition.footprint),
    ...plan.furniture.flatMap((furniture) => furniture.footprint),
    ...plan.openings.flatMap(openingGap),
    ...plan.openings.flatMap((opening) => [...opening.well?.outline ?? [], ...wellWalls(opening).flat()]),
    ...(plan.ramps ?? []).flatMap(rampGround),
    ...(plan.steps ?? []).flatMap((steps) => steps.outline),
    ...plan.openings.filter((opening) => opening.type === "DOOR" && !opening.overhead).flatMap((opening) => {
      if (opening.slide) {
        const door = slidingDoorDrawing(opening);
        return [...door.leaves.flat(), ...door.arrows.flatMap((arrow) => arrow.head)];
      }
      if (opening.leaves === 2) return swungLeaves(opening).flatMap((leaf) => [leaf.hinge, leaf.end]);
      const door = doorDrawing(opening);
      return [door.hinge, door.end];
    }),
    ...plan.openings.filter((opening) => opening.overhead).flatMap((opening) => garageDoorDrawing(opening).overhead.flat())
  ];
}

interface Bounds { minX: number; maxX: number; minY: number; maxY: number }

/** A placed plan drawn on the site: its first storey, which stands on the ground. */
interface PlacedDrawing {
  placement: ResolvedPlacement;
  part: ResolvedPlan;
  joins: Point[][];
  /** Its name, just above it: the size follows the house's width, as it is read from the whole site. */
  labelAt: Point;
  labelSize: number;
}

function placedDrawings(plan: ResolvedPlan): PlacedDrawing[] {
  return (plan.plans ?? []).map((placement) => {
    const child = placement.plan;
    const part = child.storeys ? storeyPlan(child, groundStorey(child)!.name) : child;
    const sheet = placement.bounds.maxX - placement.bounds.minX + 1000;
    const nameSize = Math.max(180, sheet / 32);
    return {
      placement,
      part,
      joins: wallJoins(part),
      // A label's point is its baseline: the name stands on a line just above the house.
      labelAt: { x: (placement.bounds.minX + placement.bounds.maxX) / 2, y: Math.max(placement.bounds.maxY, ...(placement.plan.steps ?? []).flatMap((steps) => steps.outline.map((point) => point.y + placement.offset.y))) + nameSize * 0.5 },
      labelSize: nameSize * 1.5
    };
  });
}

/** A placed plan's points, moved onto the site, and the top of its name. */
function placedPoints(drawing: PlacedDrawing): Point[] {
  const { offset } = drawing.placement;
  return [
    ...planPoints(drawing.part, drawing.joins).map((point) => ({ x: point.x + offset.x, y: point.y + offset.y })),
    { x: drawing.labelAt.x, y: drawing.labelAt.y + drawing.labelSize }
  ];
}

function placedLabel(placement: ResolvedPlacement): string {
  const storeys = placement.plan.storeys?.length ?? 1;
  return `${placement.label ?? placement.name}${storeys > 1 ? ` · ${storeys} storeys` : ""}`;
}

/**
 * Renders a plan as SVG. A plan without storeys is one drawing. A plan with storeys is drawn storey by storey,
 * side by side and lowest first, each labelled with its name, height and area; options.storey draws just one.
 * All storeys share one frame, so the same grid line sits at the same place in every drawing.
 */
export function renderSvg(plan: ResolvedPlan, options: RenderOptions = {}): string {
  // A plan with errors is drawn only to mark them: with every error among options.issues.
  const unmarked = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"
    && !options.issues?.some((issue) => issue.severity === "error" && issue.code === diagnostic.code && issue.location?.line === diagnostic.location?.line));
  if (unmarked.length > 0) {
    throw new Error("Cannot render a plan with validation errors.");
  }
  if (!plan.grid) throw new Error("Cannot render a plan without a grid.");

  const storeys = plan.storeys ? (options.storey ? [options.storey] : plan.storeys.map((storey) => storey.name)) : [undefined];
  const parts = storeys.map((name) => name === undefined ? plan : storeyPlan(plan, name));
  const joins = parts.map(wallJoins);
  // A site's placed plans: the label size used to place their names follows the site's own extent.
  const placed = placedDrawings(plan);
  const allPoints = [...parts.flatMap((part, index) => planPoints(part, joins[index]!)), ...placed.flatMap(placedPoints), ...(plan.plot ? plotPoints(plan) : [])];
  const planBounds: Bounds = {
    minX: Math.min(...allPoints.map((point) => point.x)),
    maxX: Math.max(...allPoints.map((point) => point.x)),
    minY: Math.min(...allPoints.map((point) => point.y)),
    maxY: Math.max(...allPoints.map((point) => point.y))
  };
  // A site, which places plans, is wider than a house: its labels are half as large, so the houses' rooms still read.
  const siteScale = plan.plot ? 2 : 1;
  // The grid's labels sit outside the plan: X's above it, Y's to its left.
  const longestY = Math.max(0, ...(plan.grid?.names?.y ?? []).map((name) => name?.length ?? 0));
  const style = gridStyle(options.gridLabels ?? "dimensions", planBounds, siteScale > 1, longestY);
  const gridSpace = options.grid || options.keepGridSpace ? style.band : 0;
  // keepGridSpace keeps the same band on the far sides too, so the plan stays centred and the sheet keeps its size
  // whether or not the grid is drawn.
  const farSpace = options.keepGridSpace ? gridSpace : 0;
  const panelWidth = planBounds.maxX - planBounds.minX + gridSpace + farSpace;
  const gap = parts.length > 1 ? Math.max(1200, panelWidth * 0.12) : 0;
  // What stands outside the rooms, a storey's title and the issue badges, follows the drawing's width, so it stays
  // readable once the SVG is scaled to fit a page. So do a site's own names, in spaces far larger than a room.
  const sheetSize = Math.max(180, (panelWidth + 1000) / 32 / siteScale);
  const nameSize = siteScale > 1 ? Math.max(NAME_SIZE, sheetSize) : NAME_SIZE;
  const areaSize = nameSize * AREA_SIZE / NAME_SIZE;
  const titleSpace = plan.storeys ? sheetSize * 2.2 : 0;
  const minX = planBounds.minX - gridSpace;
  const minY = planBounds.minY - farSpace;
  const maxY = planBounds.maxY + gridSpace + titleSpace;
  const margin = 500;
  // To turn a plan to suit a site, turn its source (orientSource in @plandl/core) and draw that.
  const frame: Frame = { minX, maxY, margin };
  const panelHeight = planBounds.maxY + gridSpace - minY;
  const width = Math.max(1, panelWidth * parts.length + gap * (parts.length - 1) + margin * 2);
  const height = Math.max(1, titleSpace + panelHeight + margin * 2);
  const pixelHeight = Math.max(1, Math.round(1200 * height / width));
  const output: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${pixelHeight}" viewBox="0 0 ${format(width)} ${format(height)}" role="img" aria-labelledby="title">`,
    `<title id="title">PlanDL floor plan</title>`,
    `<rect width="100%" height="100%" fill="white"/>`
  ];
  const marks: string[] = [];
  parts.forEach((part, index) => {
    const offset = index * (panelWidth + gap);
    const labels: LabelBox[] = [];
    const storey = storeys[index];
    if (storey !== undefined) {
      output.push(`<g class="plandl-storey" data-storey="${escapeXml(storey)}" transform="translate(${format(offset)} 0)">`);
      const label = text({ x: planBounds.minX - gridSpace, y: planBounds.maxY + gridSpace + titleSpace * 0.35 }, frame, storeyLabel(plan, storey, options.units ?? "metric"), sheetSize * 1.1, 700);
      output.push(label.replace('text-anchor="middle"', 'text-anchor="start"'));
    }
    // On a site, each placed plan draws its own sunlit patches, which are in its own coordinates.
    const own = placed.length > 0 && options.sunlight ? { ...options, sunlight: options.sunlight.filter((patch) => patch.plan === undefined) } : options;
    output.push(drawPart(part, joins[index]!, frame, own, planBounds, style, nameSize, areaSize, placed.length > 0, labels));
    for (const drawing of placed) {
      // Drawn in its own coordinates, moved by its offset: the sheet's Y runs down, so the offset's Y is negated.
      const { offset, name } = drawing.placement;
      output.push(`<g class="plandl-plan" data-plan="${escapeXml(name)}" transform="translate(${format(offset.x)} ${format(-offset.y)})">`);
      const sunlight = options.sunlight?.filter((patch) => patch.plan === name);
      output.push(drawPart(drawing.part, drawing.joins, frame, { ...options, grid: false, ...(sunlight ? { sunlight } : {}) }, planBounds, style, NAME_SIZE, AREA_SIZE));
      output.push("</g>");
    }
    if (options.labels !== false) {
      // A carport or pool names itself on its ground; a building's name stands above it.
      for (const drawing of placed) if (drawing.placement.hash !== "" || drawing.placement.source === "") output.push(text(drawing.labelAt, frame, placedLabel(drawing.placement), drawing.labelSize, 700));
    }
    if (storey !== undefined) output.push("</g>");
    const marked = options.issues ? marksOn(options.issues, storey, index === 0) : [];
    if (marked.length === 0) return;
    for (const { placement, labelAt, labelSize } of options.labels !== false ? placed : []) {
      const half = textWidth(placedLabel(placement), labelSize) / 2;
      labels.push({ minX: labelAt.x - half, maxX: labelAt.x + half, minY: labelAt.y, maxY: labelAt.y + labelSize });
    }
    // The grid's labels, along the top and down the left.
    if (options.grid) {
      labels.push({ minX: planBounds.minX - gridSpace, maxX: planBounds.maxX, minY: planBounds.maxY + style.band * 0.15, maxY: planBounds.maxY + gridSpace });
      labels.push({ minX: planBounds.minX - gridSpace, maxX: planBounds.minX - style.band * 0.15, minY: planBounds.minY, maxY: planBounds.maxY });
    }
    // Storeys side by side shrink the drawing on the page, and a site's names are small, so badges grow a little there.
    const radius = sheetSize * (siteScale > 1 ? 1.3 : 1) * 0.65 * Math.min(1.5, 1 + (parts.length - 1) * 0.25);
    const sheet: Bounds = { minX: planBounds.minX - gridSpace - margin, maxX: planBounds.maxX + farSpace + margin, minY: minY - margin, maxY: planBounds.maxY + gridSpace + (titleSpace > 0 ? 0 : margin) };
    marks.push(`<g class="plandl-issues"${offset > 0 ? ` transform="translate(${format(offset)} 0)"` : ""}>${drawIssues(part, marked, frame, radius, sheet, labels)}</g>`);
  });
  if (options.north !== undefined && Number.isFinite(options.north)) {
    output.push(compass(options.north, compassPlacement(width, height, farSpace + margin)));
  }
  output.push(...marks, "</svg>");
  return `${output.join("\n")}\n`;
}

function drawPart(
  plan: ResolvedPlan,
  joins: Point[][],
  frame: Frame,
  options: RenderOptions,
  planBounds: Bounds,
  gridStyle: GridStyle,
  /** The sizes room names and areas are drawn at where they fit. */
  fullName: number,
  fullArea: number,
  site = false,
  /** Filled with where the labels are drawn, when given. */
  labelled?: LabelBox[]
): string {
  const output: string[] = [];
  const spaces = allSpaces(plan);
  const inset = plan.defaults.innerThickness / 2;
  // A plot's land under everything.
  if (plan.plot) output.push(plotGround(plan, frame, fullName));
  // A carport, or a terrace a ROOF OVER covers, has a roof on posts: a darker floor, and its open edges dashed as the
  // roof's edge above. A roof with OVERHANG reaches past the ground: its edge is dashed where it is, out there. One
  // under the house's roof (ROOF COVERS) is dashed along its ground: the house's eaves are not drawn anywhere.
  const roots = new Map(spaces.map((room) => [room.name, room]));
  const roofOf = (room: ResolvedRoom) => roots.get(room.compound)?.roof;
  const covered = new Set(spaces.filter((room) => room.type === "TERRACE" && roofOf(room)).map((room) => room.name));
  const carports = new Set([...covered].filter((name) => roofOf(roots.get(name)!)!.joined || roofOf(roots.get(name)!)!.overhang === 0));
  for (const room of spaces) {
    const fill = room.terraceType === "GARDEN" ? LAWN_FILL : covered.has(room.name) ? "#e2e8f0" : room.type === "TERRACE" ? "#edf2f7" : room.type === "VOID" ? "white" : "#f7fafc";
    // A terrace's ground reaches past its grid lines where it faces the open, flush with the outer walls' faces.
    // A stair's rectangle ends where a terrace lies over its first steps.
    const terraces = room.stair ? room.given?.filter((claim) => roots.get(claim.room)?.type === "TERRACE") ?? [] : [];
    const shapes = room.outline ? room.outline.polygons
      : terraces.reduce((left, { bounds: { minX, maxX, minY, maxY } }) => left.flatMap((piece) => subtractConvex(piece, rectangle(minX, minY, maxX, maxY))), [room.half ? spaceOutline(room) : roomRectangle(room)]);
    for (const shape of shapes) output.push(polygon(shape, frame, `fill="${fill}" stroke="none"`));
  }
  for (const room of spaces) {
    if (room.type === "VOID") output.push(voidSymbol(room, inset, frame));
  }
  if (options.sunlight) output.push(sunlightOverlay(plan, options.sunlight, frame));
  for (const stair of plan.stairs) if (stair.under) output.push(stairOverhead(plan, stair, inset, frame));
  // A basement window's well, outside its wall: the pit, and its retaining walls round it.
  const wells = plan.openings.filter((opening) => opening.well);
  if (wells.length > 0) {
    output.push('<g class="plandl-wells">');
    for (const opening of wells) {
      output.push(polygon(opening.well!.outline, frame, `fill="${WELL_FILL}" stroke="none"`));
      for (const wall of wellWalls(opening)) output.push(polygon(wall, frame, `fill="${WELL_WALL_FILL}" stroke="none"`));
    }
    output.push("</g>");
  }
  for (const ramp of plan.ramps ?? []) output.push(rampSymbol(ramp, plan.storeys?.[0]?.name === ramp.storey, frame, fullArea));
  // Outside steps lie on the ground: the walls and the terrace's edge are drawn over them.
  for (const steps of plan.steps ?? []) {
    output.push(`<g class="plandl-steps">${[...(steps.landing ? [steps.landing] : []), ...steps.treads].map((tread) => polygon(tread, frame, OUTSIDE_STEPS)).join("")}</g>`);
  }
  for (const wall of plan.walls) {
    // A terrace's edges are drawn from its ground below, where they lie; a wall of the building over them.
    if (wall.type === "TERRACE" && spaces.some((room) => room.outline && wall.rooms.includes(room.name))) continue;
    if (wall.type === "TERRACE" && wall.rooms.some((name) => carports.has(name))) {
      output.push(line(wall.start, wall.end, frame, CARPORT_EDGE));
    } else if (wall.type === "TERRACE") {
      output.push(line(wall.start, wall.end, frame, TERRACE_EDGE));
    } else {
      output.push(polygon(wallPoints(wall), frame, `fill="${wall.type === "OUTER" ? "#2d3748" : "#4a5568"}" stroke="none"`));
    }
  }
  output.push(...terraceEdges(spaces, carports, frame));
  for (const roof of terraceRoofs(plan)) {
    if (roof.overhang <= 0) continue;
    const eaves = offsetRingsWithSources(roof.rings, roof.kinds.map((ring) => ring.map((kind) => (kind === "eave" ? roof.overhang : 0))));
    for (const ring of eaves) {
      ring.points.forEach((start, i) => {
        const [r, k] = ring.sources[i]!;
        if (roof.kinds[r]![k] !== "eave") return;
        output.push(line(start, ring.points[(i + 1) % ring.points.length]!, frame, CARPORT_EDGE));
      });
    }
  }
  for (const railing of plan.railings ?? []) output.push(railingSymbol(railing, frame));
  for (const join of joins) {
    output.push(polygon(join, frame, 'fill="#2d3748" stroke="none"'));
  }
  const corners = openCorners(plan);
  for (const { square } of corners) output.push(polygon(square, frame, 'fill="white" stroke="white" stroke-width="4"'));
  for (const room of spaces) {
    for (const post of room.roof?.posts ?? room.carport?.posts ?? []) output.push(polygon(post, frame, 'fill="#2d3748" stroke="none"'));
  }
  if (plan.plot) output.push(plotFence(plan.plot, frame));
  // A window with doors set into it is drawn as the stretches of glass beside them; the doors draw their own places.
  const drawn = plan.openings.flatMap((opening) => opening.doors ? glassSpans(opening).map((span) => stretchOf(opening, span)) : [opening]);
  // Before the doors, whose sliding leaves may run over the glass.
  if (plan.openings.some((opening) => opening.doors)) drawn.sort((a, b) => Number(b.doors !== undefined) - Number(a.doors !== undefined));
  for (const opening of drawn) {
    const gap = openingGap(opening);
    output.push(polygon(gap, frame, 'fill="white" stroke="none"'));
    const cornered = (end: "start" | "end"): boolean => corners.some(({ ends }) => ends.some((other) => other.opening === opening && other.end === end));
    if (!cornered("start")) output.push(line(gap[0]!, gap[3]!, frame, 'stroke="#4a5568" stroke-width="18"'));
    if (!cornered("end")) output.push(line(gap[1]!, gap[2]!, frame, 'stroke="#4a5568" stroke-width="18"'));
    // The railing across an opening over a drop, onto a void or beside a stairwell: two thin lines, closed at its ends.
    if (!opening.inferred) for (const railing of railingOutlines(plan, opening, corners)) output.push(polygon(railing, frame, RAILING));
    if (opening.type === "WINDOW" && opening.tall) {
      const tall = tallWindowDrawing(opening);
      output.push(line(tall.threshold[0], tall.threshold[1], frame, TALL_WINDOW_THRESHOLD));
      for (const [from, to] of tall.glass) output.push(line(from, to, frame, 'stroke="#3182ce" stroke-width="18"'));
    } else if (opening.type === "WINDOW") {
      output.push(line(opening.start, opening.end, frame, 'stroke="#3182ce" stroke-width="24"'));
      if (opening.wallThickness > 0) {
        output.push(line(gap[0]!, gap[1]!, frame, 'stroke="#3182ce" stroke-width="18"'));
        output.push(line(gap[3]!, gap[2]!, frame, 'stroke="#3182ce" stroke-width="18"'));
      }
    } else if (opening.overhead) {
      const door = garageDoorDrawing(opening);
      for (const area of door.overhead) output.push(polygon(area, frame, 'fill="none" stroke="#2f855a" stroke-width="12" stroke-dasharray="40 30"'));
      output.push(polygon(door.panel, frame, 'fill="#2f855a" stroke="none"'));
    } else if (opening.type === "DOOR") {
      const door = doorDrawing(opening);
      const colour = opening.glass ? GLASS_COLOUR : DOOR_COLOUR;
      if (opening.drop) {
        // Across the door, or all of the tall window it is set into, as the guard stands in the 3D view.
        const window = plan.openings.find((other) => other.type === "WINDOW" && other.tall && other.location.line === opening.inWindow && other.storey === opening.storey) ?? opening;
        const inward = openingInward(opening);
        const out = (point: Point): Point => ({ x: point.x - inward.x * (opening.faces.outside + GUARD_OUT), y: point.y - inward.y * (opening.faces.outside + GUARD_OUT) });
        output.push(line(out(window.start), out(window.end), frame, `stroke="${GLASS_COLOUR}" stroke-width="30"`));
      }
      for (const jamb of door.jambs) output.push(polygon(jamb, frame, 'fill="white" stroke="#2f855a" stroke-width="10"'));
      if (opening.slide) {
        const slide = slidingDoorDrawing(opening);
        for (const slot of slide.pockets) output.push(polygon(slot, frame, 'fill="white" stroke="none"'));
        for (const shut of slide.shut) output.push(polygon(shut, frame, `fill="none" stroke="${colour}" stroke-width="10" stroke-dasharray="40 30"`));
        for (const leaf of slide.leaves) output.push(polygon(leaf, frame, `fill="${colour}" stroke="none"`));
        // Once: the same door seen from its other side would draw a second arrow there.
        for (const arrow of opening.inferred ? [] : slide.arrows) {
          output.push(line(arrow.line[0], arrow.line[1], frame, `stroke="${colour}" stroke-width="12"`));
          output.push(polygon(arrow.head, frame, `fill="${colour}" stroke="none"`));
        }
        continue;
      }
      for (const leaf of opening.leaves === 2 ? swungLeaves(opening) : [door]) {
        output.push(swingArc(leaf, frame, `stroke="${colour}"`));
        output.push(polygon(leaf.leaf, frame, `fill="${colour}" stroke="none"`));
      }
    }
  }
  // Columns are cut through as the walls are, in the colour of their joins, so one in a wall is part of it.
  for (const column of plan.columns ?? []) output.push(polygon(column.outline, frame, 'fill="#2d3748" stroke="none"'));
  // Chimneys and vent channels on every storey they rise through: a hatched block over the wall, with its flue.
  for (const shaft of plan.shafts ?? []) output.push(shaftSymbol(shaft, frame));
  for (const partition of plan.partitions ?? []) if (partition.type !== "GLASS") output.push(partitionSymbol(partition, frame));
  // Stairs go over the openings, so the walking line can start in the doorway it is entered from.
  // Two stairs that share their cells have little room for their names: UP and DN stand in the way there.
  const words: Point[][] = [];
  for (const room of spaces) {
    if (room.stair) output.push(stairSymbol(plan, room, inset, frame, fullArea, room.stacked ? words : undefined));
  }
  for (const opening of plan.openings) {
    if (opening.curtains) output.push(curtainSymbol(opening, opening.curtains, frame));
  }
  if (options.clearances) output.push(clearanceOverlay(plan, frame));
  // Sinks and cooktops over the worktops that hold them, then hooks, wall cabinets and hoods on the wall over the pieces beneath them, and trees last: their crowns spread overhead.
  const overhead = (item: ResolvedFurniture): number => item.type === "TREE" ? 2 : WALL_HUNG.includes(item.type) || item.type === "HOOKS" ? 1 : item.setInto ? 0.5 : 0;
  for (const furniture of [...plan.furniture].sort((a, b) => overhead(a) - overhead(b))) {
    output.push(renderFurniture(furniture, frame, plan));
  }
  // A sheet of glass is thinner than the outline of the shower beside it, so it is drawn over it.
  for (const partition of plan.partitions ?? []) if (partition.type === "GLASS") output.push(partitionSymbol(partition, frame));
  if (options.grid) output.push(plan.plot ? plotDimensions(plan.plot, frame, planBounds, gridStyle, options.units ?? "metric") : gridOverlay(plan, frame, planBounds, gridStyle, options.units ?? "metric"));

  const walls = options.labels === false ? [] : [...plan.walls.filter((wall) => wall.type !== "TERRACE").map(wallPoints), ...joins];
  const obstacles = options.labels === false ? [] : labelObstacles(plan, words);
  const mergedChildren = new Set(spaces.flatMap((room) => room.merge));
  for (const room of spaces) {
    if (options.labels === false) break;
    if (mergedChildren.has(room.name)) continue;
    const members = spaces.filter((candidate) => candidate.compound === room.compound);
    let weight = 0;
    const center = { x: 0, y: 0 };
    for (const member of members) {
      if (takenCells(member).length > 0 || member.stacked) {
        // A stair with a room under it or over its first steps, or with another stair over it: what it keeps.
        for (const piece of drawnFloor(plan, member, inset)) {
          const area = polygonArea(piece);
          center.x += piece.reduce((sum, point) => sum + point.x, 0) / piece.length * area;
          center.y += piece.reduce((sum, point) => sum + point.y, 0) / piece.length * area;
          weight += area;
        }
        continue;
      }
      // A half room weighs half its rectangle, at the triangle's centroid.
      const outline = member.half ? spaceOutline(member) : undefined;
      const area = (member.bounds.maxX - member.bounds.minX) * (member.bounds.maxY - member.bounds.minY) / (outline ? 2 : 1);
      center.x += (outline ? outline.reduce((sum, point) => sum + point.x, 0) / 3 : (member.bounds.minX + member.bounds.maxX) / 2) * area;
      center.y += (outline ? outline.reduce((sum, point) => sum + point.y, 0) / 3 : (member.bounds.minY + member.bounds.maxY) / 2) * area;
      weight += area;
    }
    if (weight > 0) {
      center.x /= weight;
      center.y /= weight;
    }
    // A space's LABEL is drawn in place of its NAME; a merged member's is not drawn, only its compound's.
    // A stairwell and a void are holes in this floor: they have no floor area of their own here.
    const note = room.type === "VOID" ? "open below" : room.stair?.part === "TOP" ? undefined : formatArea(room.area, options.units ?? "metric");
    const shapes = members.flatMap((member) => takenCells(member).length > 0 || member.stacked ? drawnFloor(plan, member, inset) : [spaceOutline(member)]);
    const label = placeLabel({ value: room.label ?? room.name, note, centre: center, members, shapes, inset, walls, obstacles, nameSize: fullName, areaSize: fullArea });
    const { at, lines, nameSize, areaSize } = label;
    const lineHeight = nameSize * 1.15;
    const top = -(lines.length - 1) * lineHeight / 2;
    lines.forEach((value, index) => output.push(text(at, frame, value, nameSize, 600, top + index * lineHeight)));
    labelled?.push(labelBox(label, at, note));
    if (note) output.push(text(at, frame, note, areaSize, 400, top + (lines.length - 1) * lineHeight + nameSize * 1.25));
  }
  return output.join("\n");
}
