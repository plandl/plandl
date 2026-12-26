import { HEADROOM_STANDING, HEADROOM_STORE, STAIR_DEPTH } from "./defaults.js";
import { lineNames, rangeLabel } from "./gridlines.js";
import { SLAB_THICKNESS, TERRACE_FLOOR } from "./heights.js";
import { area as polygonArea, clipConvex, rectangle, subtractConvex } from "./polygons.js";
import { clearOver, describeFreeFloor, freeFloors, heightOver, stairUnderside, takenCells, undersideAbove, undersideAt, wallInStair } from "./stairs.js";
import type { StairUnderside } from "./stairs.js";
import type { Point, ResolvedGrid, ResolvedPlan, ResolvedRoom } from "./types.js";

// The space under a stair. On the storey a stair starts from, a room may take the cells of the stair's rectangle under
// its landing and higher flights: nothing marks it but the room's own "x" and "y". It takes them only where the stair's
// underside is HEADROOM_STORE or more above the floor; anywhere else two spaces in one cell are an error, which says
// where the room could stand instead. headroom.ts checks what stands and who walks there.

type Box = StairUnderside["box"];
type Grid = Pick<ResolvedGrid, "x" | "y" | "names">;

const EPSILON = 1e-6;
const ORDINALS = ["first", "second", "third"] as const;

const sizeOf = (box: Box): number => Math.max(0, box.maxX - box.minX) * Math.max(0, box.maxY - box.minY);
const shared = (a: Box, b: Box): Box => ({ minX: Math.max(a.minX, b.minX), maxX: Math.min(a.maxX, b.maxX), minY: Math.max(a.minY, b.minY), maxY: Math.min(a.maxY, b.maxY) });

/** "its second flight", "its landing", "the turn of its winders". */
export function partName(stair: ResolvedRoom, part: StairUnderside): string {
  const flight = stair.stair!;
  if (part.part === "FLIGHT") return flight.flights === 1 ? "its flight" : `its ${ORDINALS[part.number - 1]} flight`;
  const which = flight.shape === "C" ? `${ORDINALS[part.number - 1]} ` : "";
  return flight.winders > 0 ? `its ${which}turn` : `its ${which}landing`;
}

/**
 * The rectangles under a stair with `height` or more over the floor, joined where two make a larger one: also the floor
 * it leaves free, which has nothing over it.
 */
export function clearUnder(stair: ResolvedRoom, height: number): Box[] {
  const boxes = stairUnderside(stair).map((part) => undersideAbove(part, height)).filter((box) => box !== undefined).concat(freeFloors(stair));
  const same = (a: number, b: number): boolean => Math.abs(a - b) < EPSILON;
  for (let first = 0; first < boxes.length; first += 1) {
    const second = boxes.findIndex((b, at) => {
      const a = boxes[first]!;
      return at > first && (same(a.minX, b.minX) && same(a.maxX, b.maxX) && (same(a.maxY, b.minY) || same(b.maxY, a.minY))
        || same(a.minY, b.minY) && same(a.maxY, b.maxY) && (same(a.maxX, b.minX) || same(b.maxX, a.minX)));
    });
    if (second < 0) continue;
    const [a, b] = [boxes[first]!, boxes[second]!];
    boxes[first] = { minX: Math.min(a.minX, b.minX), maxX: Math.max(a.maxX, b.maxX), minY: Math.min(a.minY, b.minY), maxY: Math.max(a.maxY, b.maxY) };
    boxes.splice(second, 1);
    first = -1;
  }
  return boxes;
}

/** "X 3.4–4.4m, Y 2–4.9m", in the plan's coordinates. */
function describeBox(box: Box): string {
  const at = (low: number, high: number): string => `${Math.round(low)}–${Math.round(high)}mm`;
  return `x ${at(box.minX, box.maxX)}, y ${at(box.minY, box.maxY)}`;
}

/**
 * The cells of a stair's rectangle a room takes, or, where the stair is too low over some of them, the message that
 * says so: how low it is, where under this stair a room may stand, and the cells or the new grid line to write.
 */
export function claimUnderStair(
  stair: ResolvedRoom,
  room: ResolvedRoom,
  { grid, inset }: { grid: Grid; inset: (axis: "X" | "Y", index: number) => number }
): NonNullable<ResolvedRoom["under"]>[number] | string {
  const parts = stairUnderside(stair);
  const free = clearUnder(stair, HEADROOM_STORE);
  // A wall stands half on each side of its grid line, so a line may miss the edge of a flight by that much.
  const floorOf = (x: readonly [number, number], y: readonly [number, number]): Box => ({
    minX: grid.x[x[0]]! + inset("X", x[0]), maxX: grid.x[x[1]]! - inset("X", x[1]),
    minY: grid.y[y[0]]! + inset("Y", y[0]), maxY: grid.y[y[1]]! - inset("Y", y[1])
  });
  const fits = (x: readonly [number, number], y: readonly [number, number]): boolean => {
    const floor = floorOf(x, y);
    return sizeOf(floor) - free.reduce((sum, box) => sum + sizeOf(shared(floor, box)), 0) <= 1;
  };
  const x: [number, number] = [Math.max(stair.x[0], room.x[0]), Math.min(stair.x[1], room.x[1])];
  const y: [number, number] = [Math.max(stair.y[0], room.y[0]), Math.min(stair.y[1], room.y[1])];
  if (fits(x, y)) return { room: room.name, x, y, bounds: { minX: grid.x[x[0]]!, maxX: grid.x[x[1]]!, minY: grid.y[y[0]]!, maxY: grid.y[y[1]]! } };

  // --- what is in the way: the lowest part over the room ---
  const floor = floorOf(x, y);
  const over = parts.map((part) => ({ part, box: shared(floor, part.box) })).filter(({ box }) => box.maxX - box.minX > EPSILON && box.maxY - box.minY > EPSILON);
  const lowest = over.map(({ part, box }) => ({ part, height: Math.min(...rectangle(box.minX, box.minY, box.maxX, box.maxY).map((point) => undersideAt(part, point))) })).sort((a, b) => a.height - b.height)[0];
  const why = lowest && lowest.height < HEADROOM_STORE - EPSILON
    ? lowest.height < 1 ? `${partName(stair, lowest.part)} comes down to the floor there` : `the underside of ${partName(stair, lowest.part)} is only ${Math.floor(lowest.height)}mm above the floor there`
    : "the stair is there";
  const lead = `${room.name} and ${stair.name} overlap, and ${why}.`;
  if (free.length === 0) return `${lead} No part of ${stair.name} is ${HEADROOM_STORE}mm high underneath, so no room fits under it: move ${room.name} off its cells.`;

  // --- where a room may stand, and what to write ---
  const where = `A room may take the floor under a stair where the underside is at least ${HEADROOM_STORE}mm up${describeFreeFloor(stair) ? ", " : ": "}${describeFreeFloor(stair) ? `and the floor ${describeFreeFloor(stair)}: ` : ""}under ${stair.name}, ${free.map(describeBox).join("; ")}.`;
  return `${lead} ${where} ${placeOn(stair, room, { grid, inset, free, fits, floorOf, name: `Under${stair.name}` })}`;
}

/** What to write so that a room keeps to the free cells of a stair's rectangle: the cells, or the new grid lines. */
function placeOn(stair: ResolvedRoom, room: ResolvedRoom, { grid, inset, free, fits, floorOf, name: base }: {
  grid: Grid;
  /** How far past the edge of the free part a grid line may be, for the wall on it. */
  inset: (axis: "X" | "Y", index: number) => number;
  free: readonly Box[];
  fits: (x: readonly [number, number], y: readonly [number, number]) => boolean;
  floorOf: (x: readonly [number, number], y: readonly [number, number]) => Box;
  name: string;
}): string {
  const floor = floorOf([Math.max(stair.x[0], room.x[0]), Math.min(stair.x[1], room.x[1])], [Math.max(stair.y[0], room.y[0]), Math.min(stair.y[1], room.y[1])]);
  let best: { x: [number, number]; y: [number, number]; own: number; score: number } | undefined;
  for (let x0 = stair.x[0]; x0 < stair.x[1]; x0 += 1) for (let x1 = x0 + 1; x1 <= stair.x[1]; x1 += 1) {
    for (let y0 = stair.y[0]; y0 < stair.y[1]; y0 += 1) for (let y1 = y0 + 1; y1 <= stair.y[1]; y1 += 1) {
      if (!fits([x0, x1], [y0, y1])) continue;
      const own = sizeOf(shared(floorOf([x0, x1], [y0, y1]), floor));
      // The most of what the room asked for and no more than that, or if none of it is free, the most there is.
      const score = own > 1 ? own * 1000 - sizeOf(floorOf([x0, x1], [y0, y1])) : sizeOf(floorOf([x0, x1], [y0, y1])) / 1000;
      if (!best || score > best.score) best = { x: [x0, x1], y: [y0, y1], own, score };
    }
  }
  // Cells it did not ask for are no answer where a part of those it did is free: a grid line there is.
  const part = (box: Box): number => {
    const both = shared(box, floor);
    return both.maxX - both.minX < STAIR_DEPTH || both.maxY - both.minY < STAIR_DEPTH ? 0 : sizeOf(both);
  };
  const some = free.some((box) => part(box) > 0);
  if (best && (best.own > 1 || !some)) return `Of its cells, take only X=${rangeLabel(grid, "X", best.x)} Y=${rangeLabel(grid, "Y", best.y)}, or move ${room.name} off the stair.`;
  // The largest rectangle of it, or the one with the most of what the room asked for, across the edges of its parts.
  const edges = (low: "minX" | "minY", high: "maxX" | "maxY"): number[] => [...new Set(free.flatMap((box) => [box[low], box[high]]))].sort((a, b) => a - b);
  const [xs, ys] = [edges("minX", "maxX"), edges("minY", "maxY")];
  const better = (box: Box, than: Box): boolean => Math.abs(part(box) - part(than)) > 1 ? part(box) > part(than) : sizeOf(box) > sizeOf(than) + 1;
  let largest = free[0]!;
  for (const minX of xs) for (const maxX of xs) for (const minY of ys) for (const maxY of ys) {
    const box = { minX, maxX, minY, maxY };
    if (maxX > minX && maxY > minY && better(box, largest) && sizeOf(box) - free.reduce((sum, part) => sum + sizeOf(shared(box, part)), 0) <= 1) largest = box;
  }
  const lines = (["x", "y"] as const).flatMap((axis) => {
    const [low, high] = axis === "x" ? [largest.minX, largest.maxX] : [largest.minY, largest.maxY];
    const [first, last] = stair[axis].map((index) => grid[axis][index]!) as [number, number];
    // Into the free part, to the next 10mm.
    return [low, high].map((value, end) => ({ axis, value, round: (end === 0 ? Math.ceil(value / 10 - EPSILON) : Math.floor(value / 10 + EPSILON)) * 10 }))
      .filter(({ value }) => value > first + EPSILON && value < last - EPSILON && !grid[axis].some((line, index) => Math.abs(line - value) <= inset(axis === "x" ? "X" : "Y", index)))
      .map(({ axis, round }) => ({ axis, value: round }));
  });
  const taken = new Set([...lineNames(grid, "X"), ...lineNames(grid, "Y")]);
  const written = lines.map(({ axis, value }, at) => {
    let name = `${base}${lines.length > 1 ? at + 1 : ""}`;
    while (taken.has(name)) name += "_";
    return `"gridline:${name}":{"${axis}":${value}}`;
  });
  return `${written.length > 0 ? `No grid line runs along that part: add ${written.join(" and ")} to the plan, and end ${room.name} on it` : `End ${room.name} there`}, or move ${room.name} off the stair.`;
}

/**
 * The cells of a stair's rectangle a room or a void of the storey it rises to takes: over its first steps (a room only,
 * since a void is open to them anyway), and on the floor the stair leaves free. Where it reaches further, the message
 * that says so: the height left over the steps, where it may be, and what to write. Where another stair, `up`, goes on up
 * over this one, only the free floor is left.
 */
export function claimOverStair(stair: ResolvedRoom, space: ResolvedRoom, { grid, wall, up }: { grid: Grid; wall: number; up?: string }): NonNullable<ResolvedRoom["given"]>[number] | string {
  const { bounds } = stair;
  const room = space.type !== "VOID" && up === undefined;
  const [kind, floor] = space.type === "TERRACE" ? ["terrace", TERRACE_FLOOR] : ["room", SLAB_THICKNESS];
  const steps = room ? clearOver(stair, HEADROOM_STANDING, wall, floor) : [];
  const floors = freeFloors(stair);
  // A line may miss the edge of a flight by half a wall, as under the stair.
  const free = [...steps, ...floors.map((box) => ({ minX: Math.max(bounds.minX, box.minX - wall), maxX: Math.min(bounds.maxX, box.maxX + wall), minY: Math.max(bounds.minY, box.minY - wall), maxY: Math.min(bounds.maxY, box.maxY + wall) }))];
  const cells = (x: readonly [number, number], y: readonly [number, number]): Box => ({ minX: grid.x[x[0]]!, maxX: grid.x[x[1]]!, minY: grid.y[y[0]]!, maxY: grid.y[y[1]]! });
  const fits = (x: readonly [number, number], y: readonly [number, number]): boolean => {
    const { minX, maxX, minY, maxY } = cells(x, y);
    return free.reduce<Point[][]>((left, box) => left.flatMap((piece) => subtractConvex(piece, rectangle(box.minX, box.minY, box.maxX, box.maxY))), [rectangle(minX, minY, maxX, maxY)])
      .reduce((sum, piece) => sum + polygonArea(piece), 0) <= 1;
  };
  const x: [number, number] = [Math.max(stair.x[0], space.x[0]), Math.min(stair.x[1], space.x[1])];
  const y: [number, number] = [Math.max(stair.y[0], space.y[0]), Math.min(stair.y[1], space.y[1])];
  if (fits(x, y)) return { room: space.name, x, y, bounds: cells(x, y) };
  const flight = stair.stair!;
  const inside = describeFreeFloor(stair);
  // The wall at its edge stands over the steps past its grid line.
  const { minX, maxX, minY, maxY } = cells(x, y);
  const left = heightOver(stair, { minX: minX - wall, maxX: maxX + wall, minY: minY - wall, maxY: maxY + wall }, floor);
  const lead = up !== undefined ? `${space.name} and ${stair.name} overlap: the steps of ${stair.name} and ${up} are there, one over the other, with no floor between them.` : room
    ? `${space.name} and ${stair.name} overlap: ${stair.name} rises from ${flight.from} there, and ${left > 0 ? `leaves only ${Math.floor(left)}mm over its steps` : "comes up through the floor"}.`
    : `${space.name} and ${stair.name} overlap: ${stair.name} rises from ${flight.from} there, and over its steps the floor is open already.`;
  const over = `over a stair's first steps only where ${HEADROOM_STANDING}mm or more is left between them and the underside of its floor, ${floor}mm thick`;
  const rule = up !== undefined ? inside ? `A room or a void may take the floor ${inside}` : undefined : !room ? inside ? `A void of ${flight.to} may take the floor ${inside}` : undefined
    : inside ? `A ${kind} of ${flight.to} may take the floor ${inside}, and reach ${over}` : `A ${kind} of ${flight.to} may reach ${over}`;
  if (free.length === 0) return room ? `${lead} ${rule}: ${stair.name} has no such step. Move ${space.name} off its cells.` : up !== undefined ? `${lead} Move ${space.name} off both stairs.` : `${lead} End ${space.name} beside the stair.`;
  return `${lead} ${rule}: ${room && !inside ? "over" : "in"} ${stair.name}, ${[...steps, ...floors].map(describeBox).join("; ")}. ${placeOn(stair, space, { grid, inset: () => 0, free: [...steps, ...floors], fits, floorOf: cells, name: `${room && !inside ? "Over" : "Beside"}${stair.name}` })}`;
}

/** A piece of the low ceiling a stair makes over a room: one flight or turn, over the cells the room takes. */
export interface LowCeiling {
  stair: ResolvedRoom;
  /** The room, or the part of a merged room, that takes the cells. */
  room: string;
  part: StairUnderside;
  /** Where it is, between the grid lines. */
  box: Box;
}

/** The low ceilings a plan's stairs make over its rooms: none unless a room stands under a stair. */
export function lowCeilings(plan: Pick<ResolvedPlan, "stairs">): LowCeiling[] {
  return plan.stairs.flatMap((stair) => (stair.under ?? []).flatMap(({ room, bounds }) => stairUnderside(stair)
    .map((part) => ({ stair, room, part, box: shared(bounds, part.box) }))
    .filter(({ box }) => box.maxX - box.minX > EPSILON && box.maxY - box.minY > EPSILON)));
}

/** The lowest of some low ceilings over a convex area, and where: undefined when it lies under none. */
export function lowestOver(ceilings: readonly LowCeiling[], area: readonly Point[]): { height: number; ceiling: LowCeiling } | undefined {
  let lowest: { height: number; ceiling: LowCeiling } | undefined;
  for (const ceiling of ceilings) {
    const { minX, maxX, minY, maxY } = ceiling.box;
    const under = clipConvex(area, rectangle(minX, minY, maxX, maxY));
    if (under.length < 3 || polygonArea(under) < 100) continue;
    const height = Math.min(...under.map((point) => undersideAt(ceiling.part, point)));
    if (!lowest || height < lowest.height) lowest = { height, ceiling };
  }
  return lowest;
}

/** The floor of some rooms lower than `height` under a stair, inside their walls: its boxes. */
export function lowFloor(plan: Pick<ResolvedPlan, "stairs" | "walls">, rooms: ReadonlySet<string>, height: number): Box[] {
  return lowCeilings(plan).filter(({ room }) => rooms.has(room)).flatMap(({ stair, part, box }) => {
    const high = undersideAbove(part, height);
    const low = high === undefined ? box
      : part.toward === "RIGHT" ? { ...box, maxX: Math.min(box.maxX, high.minX) } : part.toward === "LEFT" ? { ...box, minX: Math.max(box.minX, high.maxX) }
      : part.toward === "TOP" ? { ...box, maxY: Math.min(box.maxY, high.minY) } : part.toward === "BOTTOM" ? { ...box, minY: Math.max(box.minY, high.maxY) } : undefined;
    if (!low || low.maxX - low.minX <= EPSILON || low.maxY - low.minY <= EPSILON) return [];
    // Less what each wall along its edges takes of it. The height may cut it off inside a wall, a little past its line.
    const inset = (vertical: boolean, at: number, into: 1 | -1): number => Math.max(0, ...plan.walls.filter((wall) => wall.storey === stair.storey && wall.thickness > 0
      && (vertical ? Math.abs(wall.start.x - wall.end.x) < EPSILON && Math.min(wall.end.y, low.maxY) - Math.max(wall.start.y, low.minY) > EPSILON
        : Math.abs(wall.start.y - wall.end.y) < EPSILON && Math.min(wall.end.x, low.maxX) - Math.max(wall.start.x, low.minX) > EPSILON))
      .map((wall) => ({ past: ((vertical ? wall.start.x : wall.start.y) - at) * into, inside: wall.inside }))
      .filter(({ past, inside }) => Math.abs(past) < inside).map(({ past, inside }) => inside + past));
    const floor = { minX: low.minX + inset(true, low.minX, 1), maxX: low.maxX - inset(true, low.maxX, -1), minY: low.minY + inset(false, low.minY, 1), maxY: low.maxY - inset(false, low.maxY, -1) };
    return sizeOf(floor) > 1 ? [floor] : [];
  });
}

/** What a stair keeps to itself on its storey, on the grid lines, as convex pieces: its rectangle less what rooms take of it. */
export function stairFloor(stair: ResolvedRoom): Point[][] {
  const box = ({ minX, maxX, minY, maxY }: Box): Point[] => rectangle(minX, minY, maxX, maxY);
  return takenCells(stair).reduce<Point[][]>((left, { bounds }) => left.flatMap((piece) => subtractConvex(piece, box(bounds))), [box(stair.bounds)]);
}

/** The free floor a stair keeps on its storey, mm²: inside an L or C and in front of a short flight, less what others take of it, out to `wall` past their grid lines. */
export function keptFloor(stair: ResolvedRoom, wall: number): number {
  const taken = takenCells(stair).map(({ bounds: { minX, maxX, minY, maxY } }) => rectangle(minX - wall, minY - wall, maxX + wall, maxY + wall));
  // Under a stair that goes on up from here it is counted with that one.
  if (stair.stair!.part === "TOP") for (const { bounds: { minX, maxX, minY, maxY } } of stair.stacked ?? []) taken.push(rectangle(minX, minY, maxX, maxY));
  return freeFloors(stair, true).flatMap((box) => taken.reduce<Point[][]>((left, cut) => left.flatMap((piece) => subtractConvex(piece, cut)), [rectangle(box.minX, box.minY, box.maxX, box.maxY)]))
    .reduce((sum, piece) => sum + polygonArea(piece), 0);
}

/** Whether a wall inside a stair's rectangle stands under a flight or a turn, over a space that takes some of its cells. */
export function wallUnderFlight(stair: ResolvedRoom, wall: { start: Point; end: Point }): boolean {
  if (!stair.under || !wallInStair(stair, wall)) return false;
  const upright = Math.abs(wall.start.x - wall.end.x) <= EPSILON;
  const [x, y] = [(wall.start.x + wall.end.x) / 2, (wall.start.y + wall.end.y) / 2];
  return [-1, 1].some((sign) => {
    const at = upright ? { x: x + sign * 60, y } : { x, y: y + sign * 60 };
    const holds = ({ minX, maxX, minY, maxY }: Box): boolean => at.x > minX && at.x < maxX && at.y > minY && at.y < maxY;
    return stair.under!.some(({ bounds }) => holds(bounds)) && stairUnderside(stair).some(({ box }) => holds(box));
  });
}

/**
 * The flights and turns of a stair over another one that cross over a wall inside its rectangle, where a space takes its
 * cells: such a wall may stand under one for a part of its length.
 */
export function flightsAcross(stair: ResolvedRoom, wall: { start: Point; end: Point }): Box[] {
  if (!stair.stacked || !stair.under || !wallInStair(stair, wall)) return [];
  const upright = Math.abs(wall.start.x - wall.end.x) <= EPSILON;
  // Not a flight whose edge the wall stands along, half a wall off it at most.
  return stairUnderside(stair).map(({ box }) => box).filter(({ minX, maxX, minY, maxY }) => upright ? wall.start.x > minX + 60 && wall.start.x < maxX - 60 : wall.start.y > minY + 60 && wall.start.y < maxY - 60);
}

/**
 * Where a room runs on under a stair with no wall between: the stretches of the stair's edge over its floor, on the
 * grid lines. In the drawing nothing stands there; above, the stair is closed off from the room at that edge.
 */
export function openEdges(plan: Pick<ResolvedPlan, "walls">, stair: ResolvedRoom): Array<{ start: Point; end: Point }> {
  const { minX, maxX, minY, maxY } = stair.bounds;
  return (stair.under ?? []).flatMap(({ bounds: box }) => [
    { vertical: true, at: minX, here: box.minX }, { vertical: true, at: maxX, here: box.maxX },
    { vertical: false, at: minY, here: box.minY }, { vertical: false, at: maxY, here: box.maxY }
  ].filter(({ at, here }) => Math.abs(at - here) < EPSILON).flatMap(({ vertical, at }) => {
    let open: Array<[number, number]> = [vertical ? [box.minY, box.maxY] : [box.minX, box.maxX]];
    for (const wall of plan.walls) {
      const [across, along] = vertical ? ["x", "y"] as const : ["y", "x"] as const;
      if (wall.storey !== stair.storey || Math.abs(wall.start[across] - at) > EPSILON || Math.abs(wall.end[across] - at) > EPSILON) continue;
      const [low, high] = [wall.start[along], wall.end[along]].sort((a, b) => a - b) as [number, number];
      open = open.flatMap(([from, to]) => ([[from, Math.min(to, low)], [Math.max(from, high), to]] as Array<[number, number]>).filter(([a, b]) => b - a > 1));
    }
    // Only under a flight: over the floor the stair leaves free nothing ends at its edge.
    const flights = stairUnderside(stair).map(({ box: part }) => shared(box, part)).filter((part) => sizeOf(part) > 1 && (vertical ? part.minX <= at + EPSILON && part.maxX >= at - EPSILON : part.minY <= at + EPSILON && part.maxY >= at - EPSILON))
      .map((part): [number, number] => vertical ? [part.minY, part.maxY] : [part.minX, part.maxX]).sort((a, b) => a[0] - b[0]);
    const joined = flights.reduce<Array<[number, number]>>((runs, [from, to]) => {
      const last = runs.at(-1);
      if (last && from <= last[1] + EPSILON) last[1] = Math.max(last[1], to);
      else runs.push([from, to]);
      return runs;
    }, []);
    open = open.flatMap(([from, to]) => joined.map(([low, high]): [number, number] => [Math.max(from, low), Math.min(to, high)]).filter(([a, b]) => b - a > 1));
    return open.map(([from, to]) => vertical ? { start: { x: at, y: from }, end: { x: at, y: to } } : { start: { x: from, y: at }, end: { x: to, y: at } });
  }));
}
