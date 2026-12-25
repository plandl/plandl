import { DEFAULT_WALLS, ROOF_OVERHANG_MAX, TERRACE_ROOF_OVERHANG } from "./defaults.js";
import { TERRACE_ROOF_GAP } from "./heights.js";
import { area, clipConvex } from "./polygons.js";
import { roofOf, roofOutlines } from "./roofs.js";
// Late-bound, as in plot.ts: used only inside functions.
import { wallPoints } from "./resolve.js";
import { boxOf, boxPoints, convexPieces } from "./route.js";
import type { Box } from "./route.js";
import { groundStorey } from "./storeys.js";
import type { Diagnostic, Point, ResolvedPlacement, ResolvedPlan, ResolvedRoom, ResolvedSocket, RoofDefinition, WallSide } from "./types.js";

// The roof a plot's carport has from its "roof", beside what stands next to it. In a plan, a roof over a terrace leans on
// the house wall it meets and ends at its ground beside another covered terrace. A carport is a plan of its own, resolved
// alone, so once everything on the plot has its place this gives its roof the same manners:
// - Without OVERHANG it ends at its ground where its eaves would reach a wall or another roof on posts. A written
//   OVERHANG that would is an error.
// - A lean-to without DOWN falls away from the building beside it, and none falls towards a side that is all wall.
// - The eaves of the buildings' roofs that reach over it are kept (`beside`), for roofs.ts to keep it under them.

const SIDES = ["TOP", "BOTTOM", "LEFT", "RIGHT"] as const;
const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", LEFT: "RIGHT", RIGHT: "LEFT" };

/** A wall, or the ground of another roof on posts, with how far that roof reaches past it: in the plot's coordinates. */
interface Neighbour {
  /** Whose it is. */
  name: string;
  outline: Point[];
  overhang: number;
  /** A carport whose roof has no OVERHANG written: it gives way. */
  yields: boolean;
  wall: boolean;
}

const grown = (box: Box, by: number): Box => ({ minX: box.minX - by, maxX: box.maxX + by, minY: box.minY - by, maxY: box.maxY + by });
const moved = (points: readonly Point[], offset: Point): Point[] => points.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y }));
const meets = (box: Box, outline: readonly Point[]): boolean => area(clipConvex(outline, boxPoints(box))) > 1;

/** How far a box may grow on every side before it reaches the outline, whole mm, up to `most`. */
function roomTo(box: Box, outline: readonly Point[], most: number): number {
  let low = 0;
  let high = most + 1;
  if (!meets(grown(box, high), outline)) return most;
  while (high - low > 0.01) {
    const middle = (low + high) / 2;
    if (meets(grown(box, middle), outline)) high = middle;
    else low = middle;
  }
  return Math.min(most, Math.floor(high + 0.02));
}

/** What a carport's eaves may run into: each building's walls above the ground, and the roofs on posts. */
function neighboursOf(sockets: readonly ResolvedSocket[], placements: ReadonlyMap<string, ResolvedPlacement>, roofs: ReadonlyMap<string, RoofDefinition>): Neighbour[] {
  return sockets.flatMap((socket): Neighbour[] => {
    if (socket.type === "POOL") return [];
    const placement = placements.get(socket.name);
    // A building with no plan yet: all of its size.
    if (!placement) return [{ name: socket.name, outline: boxPoints(socket.bounds), overhang: 0, yields: false, wall: true }];
    const { plan, offset } = placement;
    const under = new Set(plan.storeys?.filter((storey) => storey.basement).map((storey) => storey.name));
    const ground = groundStorey(plan)?.name;
    const walls = plan.walls.filter((wall) => wall.type === "OUTER" && !(wall.storey !== undefined && under.has(wall.storey)));
    const covered = plan.terraces.filter((terrace) => terrace.storey === ground && roofOver(plan, terrace));
    return [
      ...walls.map((wall) => ({ name: socket.name, outline: moved(wallPoints(wall), offset), overhang: 0, yields: false, wall: true })),
      ...covered.flatMap((terrace) => {
        const roof = roofOver(plan, terrace)!;
        return (terrace.outline?.pieces ?? []).map((piece) => ({ name: socket.name, outline: moved(piece, offset), overhang: roof.joined ? 0 : roof.overhang, yields: socket.type === "CARPORT" && roof.overhang > 0 && !roofs.get(socket.name)?.overhang, wall: false }));
      })
    ];
  });
}

function roofOver(plan: ResolvedPlan, terrace: ResolvedRoom): ResolvedRoom["roof"] {
  return plan.terraces.find((root) => root.name === terrace.compound)?.roof;
}

/** The least open length that is a side open to the air, mm: walls end short of the corners they make. */
const OPEN_MIN = 2 * DEFAULT_WALLS.outerThickness;

/** How much of each side of a box has a wall within `distance` outside it, mm. */
function walled(box: Box, walls: readonly Neighbour[], distance: number): Record<WallSide, number> {
  const strips: Record<WallSide, Box> = {
    TOP: { ...box, minY: box.maxY, maxY: box.maxY + distance },
    BOTTOM: { ...box, minY: box.minY - distance, maxY: box.minY },
    LEFT: { ...box, minX: box.minX - distance, maxX: box.minX },
    RIGHT: { ...box, minX: box.maxX, maxX: box.maxX + distance }
  };
  const along = (side: WallSide): number => {
    const spans = walls.map((wall) => clipConvex(wall.outline, boxPoints(strips[side]))).filter((part) => part.length >= 3 && area(part) > 1)
      .map((part): [number, number] => { const { minX, maxX, minY, maxY } = boxOf(part); return side === "TOP" || side === "BOTTOM" ? [minX, maxX] : [minY, maxY]; })
      .sort((a, b) => a[0] - b[0]);
    let total = 0;
    let reached = -Infinity;
    for (const [from, to] of spans) {
      total += Math.max(0, to - Math.max(from, reached));
      reached = Math.max(reached, to);
    }
    return total;
  };
  return { TOP: along("TOP"), BOTTOM: along("BOTTOM"), LEFT: along("LEFT"), RIGHT: along("RIGHT") };
}

/** The parts of a box the eaves of the buildings' roofs reach over, and the level under each, less a gap. */
function eavesOver(box: Box, placements: Iterable<ResolvedPlacement>): Array<{ area: Box; limit: number }> {
  return [...placements].flatMap(({ plan, offset }) => roofOutlines(plan).flatMap((outline) => {
    const roof = roofOf(plan, plan.storeys?.[outline.storey]?.name);
    if (roof.type === "FLAT") return [];
    // The outline runs on the grid lines; the eaves stand out past the walls' outer faces.
    const reach = plan.defaults.outerThickness - plan.defaults.innerThickness / 2 + roof.overhang;
    const limit = outline.top - roof.overhang * Math.tan((roof.pitch * Math.PI) / 180) - TERRACE_ROOF_GAP;
    return convexPieces(outline.rings[0]!).flatMap((piece) => {
      const near = clipConvex(moved(piece, offset), boxPoints(grown(box, reach)));
      if (near.length < 3 || area(near) <= 1) return [];
      const over = grown(boxOf(near), reach);
      return [{ area: { minX: Math.max(box.minX, over.minX), maxX: Math.min(box.maxX, over.maxX), minY: Math.max(box.minY, over.minY), maxY: Math.min(box.maxY, over.maxY) }, limit }];
    });
  }));
}

/** Fits the roofs of a plot's carports to what stands beside them, and reports those that cannot be as written. */
export function fitCarportRoofs(plan: ResolvedPlan, roofs: ReadonlyMap<string, RoofDefinition>): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (roofs.size === 0) return diagnostics;
  const sockets = plan.sockets ?? [];
  const placements = new Map((plan.plans ?? []).map((placement) => [placement.name, placement]));
  const neighbours = neighboursOf(sockets, placements, roofs);
  const buildings = [...placements.values()].filter((placement) => sockets.some((socket) => socket.name === placement.name && socket.type === "BUILDING"));
  const report = (code: string, message: string, roof: RoofDefinition): void => {
    diagnostics.push({ code, message, severity: "error", location: roof.location });
  };
  for (const [name, definition] of roofs) {
    const placement = placements.get(name);
    const root = placement?.plan.terraces.find((terrace) => terrace.name === name);
    const roof = root?.roof;
    if (!placement || !roof) continue;
    // Its child plan knew its line by the lines core wrote; from here on it is the plot's.
    roof.location = definition.location;
    if (roof.type === "FLAT") continue;
    const box = placement.bounds;
    const others = neighbours.filter((neighbour) => neighbour.name !== name);
    const walls = others.filter((neighbour) => neighbour.wall);

    if (!definition.overhang) {
      if (others.some((other) => meets(grown(box, roof.overhang + other.overhang), other.outline))) roof.overhang = 0;
    } else if (roof.overhang > 0) {
      // A carport whose overhang is not written ends at its ground here, and of two that are, the later one is told.
      const tight = others.filter((other) => !roofs.has(other.name) || other.yields || !roofs.get(other.name)!.overhang || roofs.get(other.name)!.location.line < definition.location.line)
        .map((other) => ({ other, room: roomTo(box, other.outline, ROOF_OVERHANG_MAX * 2) - (other.yields ? 0 : other.overhang) }))
        .sort((a, b) => a.room - b.room)[0];
      if (tight && tight.room < roof.overhang) {
        const most = Math.max(0, tight.room);
        report("ROOF_OVERHANG_RANGE", `ROOF OVERHANG=${definition.overhang.raw} takes the roof of ${name} into ${tight.other.wall ? `a wall of ${tight.other.name}` : `the roof of ${tight.other.name}`}: there is room for ${most}mm. Write OVERHANG=${most}mm${most > 0 ? " or less" : ""}, or move ${name} ${Math.ceil(roof.overhang - tight.room)}mm away.`, definition);
      }
    }

    if (roof.type === "SHED") {
      const against = walled(box, walls, TERRACE_ROOF_OVERHANG);
      const open = (side: WallSide): boolean => against[side] < (side === "TOP" || side === "BOTTOM" ? box.maxX - box.minX : box.maxY - box.minY) - OPEN_MIN;
      const house = SIDES.reduce<WallSide | undefined>((most, side) => (against[side] > (most ? against[most] : 0) + 1 ? side : most), undefined);
      const free = (["BOTTOM", "TOP", "LEFT", "RIGHT"] as const).filter(open);
      if (!definition.down) {
        const away = house ? OPPOSITE[house] : "BOTTOM";
        roof.down = open(away) ? away : free[0] ?? away;
      } else if (!open(definition.down)) {
        report("ROOF_DOWN_TO_WALL", `ROOF DOWN=${definition.down}: the ${definition.down} side of ${name} is all along a wall of ${walls.find((wall) => walled(box, [wall], TERRACE_ROOF_OVERHANG)[definition.down!] > 0)!.name}, which would take the roof's rain. ${free.length > 0 ? `Write DOWN=${free[0]}, a side open to the air${free.length > 1 ? ` (open sides: ${free.join(", ")})` : ""}.` : "It has no open side to fall towards: write TYPE=FLAT."}`, definition);
      }
    }

    const beside = eavesOver(grown(box, roof.overhang), buildings);
    if (beside.length > 0) {
      const { x, y } = placement.offset;
      roof.beside = beside.map(({ area: { minX, maxX, minY, maxY }, limit }) => ({ area: { minX: minX - x, maxX: maxX - x, minY: minY - y, maxY: maxY - y }, limit }));
    }
  }
  return diagnostics;
}
