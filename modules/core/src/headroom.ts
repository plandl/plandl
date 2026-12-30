import { hostWallsOf, indexSpaces, namesIn, occupiedFloor, overlapArea, physicalOpenings, sweepsFor } from "./analyze.js";
import { bodyParts } from "./desk.js";
import { HEADROOM_SEATED, HEADROOM_STANDING, LOW_FLOOR_EMPTY } from "./defaults.js";
import { DOOR_HEAD, furnitureHeight, WINDOW_HEAD } from "./heights.js";
import { swingsOpen } from "./leaves.js";
import { openingOutline, openingPlace, pieceOutline, piecePlace } from "./place.js";
import { rectangle, subtractConvex, area as polygonArea } from "./polygons.js";
import { undersideAbove } from "./stairs.js";
import { lowCeilings, lowestOver, lowFloor, partName } from "./under-stair.js";
import type { LowCeiling } from "./under-stair.js";
import { wallAxes } from "./turn.js";
import { OUTSIDE } from "./types.js";
import type { FurnitureType, Point, ResolvedFurniture, ResolvedPlan, SourceLocation, WallSide } from "./types.js";
import type { Placed } from "./place.js";

// Headroom under a stair: whether people can use what stands in a room that takes the floor under a stair's landing or
// higher flights, walk through its doors, and stand where they have to. Only there does check know how high a ceiling is.

const EPSILON = 1e-6;
/** The cistern at the back of a toilet, which nobody's head is over, mm. */
const CISTERN = 200;
/** A piece moved further than this from its wall is better off with a new wall there, mm. */
const MOVED_OFF = 300;
/** Pieces people sit, lie or wash at. */
const SAT_AT: readonly FurnitureType[] = ["TOILET", "BIDET", "SINK", "BATHTUB", "BED", "SOFA", "ARMCHAIR", "DESK", "TABLE", "ISLAND", "SHOE_BENCH", "BENCH", "LOUNGER"];
/** Pieces used standing at them, in the middle of the clear floor in front. */
const STOOD_AT: readonly FurnitureType[] = ["TOILET", "BIDET", "SINK", "BATHTUB", "SHOWER", "CABINET", "OVEN", "COOKTOP", "DISHWASHER", "ISLAND"];
/** Pieces opened from the far edge of the clear floor in front, past their doors. */
const OPENED: readonly FurnitureType[] = ["WARDROBE", "FRIDGE", "WASHER", "HOOKS"];
const VERB: Readonly<Partial<Record<FurnitureType, string>>> = { SINK: "to lean over it", BED: "to sit up in it", BATHTUB: "to sit in it" };
const OPPOSITE: Readonly<Record<WallSide, WallSide>> = { TOP: "BOTTOM", BOTTOM: "TOP", LEFT: "RIGHT", RIGHT: "LEFT" };
const TO: Readonly<Record<WallSide, Point>> = { RIGHT: { x: 1, y: 0 }, LEFT: { x: -1, y: 0 }, TOP: { x: 0, y: 1 }, BOTTOM: { x: 0, y: -1 } };

export interface HeadroomProblem {
  code: "LOW_HEADROOM" | "LOW_FLOOR_EMPTY";
  message: string;
  location: SourceLocation;
  place: Placed;
}

/** A height people need over an area, and what for. */
interface Need {
  area: Point[];
  height: number;
  why: string;
}

const mm = (value: number): string => `${Math.floor(value + EPSILON)}mm`;
const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);
const spot = (point: Point): Point[] => rectangle(point.x - 10, point.y - 10, point.x + 10, point.y + 10);

/** The heights a piece needs: over itself, and over the floor its user stands on. */
function needsOf(item: ResolvedFurniture, store: boolean): Need[] {
  const own = bodyParts(item);
  const needs: Need[] = [];
  const squat = item.type === "TOILET" && item.toiletType === "SQUAT";
  if (item.type === "SHOWER" || squat) needs.push(...own.map((area) => ({ area, height: HEADROOM_STANDING, why: squat ? "over it, to stand up from it" : "over it, to stand in it" })));
  else if (SAT_AT.includes(item.type)) {
    // Nobody's head is over the cistern.
    const [a, b, c, d] = item.footprint as [Point, Point, Point, Point];
    const back = item.type === "TOILET" ? CISTERN / item.depth : 0;
    const past = (from: Point, to: Point): Point => ({ x: from.x + (to.x - from.x) * back, y: from.y + (to.y - from.y) * back });
    const seats = back > 0 ? [[past(a, d), past(b, c), c, d]] : occupiedFloor(item);
    needs.push(...seats.map((area) => ({ area, height: HEADROOM_SEATED, why: `over it, ${VERB[item.type] ?? "to sit there"}` })));
  }
  // A wardrobe is built to the slope, with its rail where it is high enough.
  const tall = furnitureHeight(item);
  if (item.type !== "WARDROBE") needs.push(...own.map((area) => ({ area, height: tall, why: `for its own height` })));
  const front = item.clearance.find(({ where }) => where === "FRONT");
  if (front && !store && (STOOD_AT.includes(item.type) || OPENED.includes(item.type))) {
    const [a, b, c, d] = front.area as [Point, Point, Point, Point];
    const reach = OPENED.includes(item.type) ? 1 : 0.5;
    needs.push({
      area: spot({ x: (a.x + b.x) / 2 * (1 - reach) + (c.x + d.x) / 2 * reach, y: (a.y + b.y) / 2 * (1 - reach) + (c.y + d.y) / 2 * reach }),
      height: HEADROOM_STANDING,
      why: "in front of it, to stand there"
    });
  }
  return needs;
}

const moved = (area: readonly Point[], by: Point): Point[] => area.map((point) => ({ x: point.x + by.x, y: point.y + by.y }));

/** Checks the rooms under the stairs of one storey. */
export function checkHeadroom(part: ResolvedPlan): HeadroomProblem[] {
  const ceilings = lowCeilings(part);
  if (ceilings.length === 0) return [];
  const index = indexSpaces(part);
  const names = namesIn(part, index);
  const problems: HeadroomProblem[] = [];
  const isStore = (room: string): boolean => index.typeOf(index.root(room)?.name ?? room) === "STORAGE" || index.typeOf(room) === "STORAGE";
  /** The clear floor of a room and everything merged with it, near enough: its cells less half a wall at its edges. */
  const solid = part.walls.filter((wall) => wall.thickness > 0).map((wall) => {
    const [x0, x1] = [wall.start.x, wall.end.x].sort((a, b) => a - b) as [number, number];
    const [y0, y1] = [wall.start.y, wall.end.y].sort((a, b) => a - b) as [number, number];
    const half = wall.type === "OUTER" ? wall.inside : wall.thickness / 2;
    return x0 === x1 ? rectangle(x0 - half, y0, x1 + half, y1) : rectangle(x0, y0 - half, x1, y1 + half);
  });
  const onFloor = (item: ResolvedFurniture, area: Point[]): boolean => {
    const members = index.members(index.root(item.room)?.name ?? item.room);
    const covered = members.reduce((sum, { bounds: b }) => sum + overlapArea(area, rectangle(b.minX, b.minY, b.maxX, b.maxY)), 0);
    return covered > polygonArea(area) - 100 && solid.every((wall) => overlapArea(area, wall) < 100);
  };
  const standing = part.furniture.filter((item) => !item.setInto);
  const lacking = (needs: readonly Need[], by: Point = { x: 0, y: 0 }): Array<{ need: Need; height: number; ceiling: LowCeiling }> => needs.flatMap((need) => {
    const found = lowestOver(ceilings, moved(need.area, by));
    return found && found.height < need.height - 1 ? [{ need, ...found }] : [];
  });

  /** Where to put a piece so it has the height it needs: a new OFFSET or PADDING, the shortest that does. */
  const moveTo = (item: ResolvedFurniture, needs: readonly Need[]): string => {
    if (item.rotate) return "";
    const { along, inward } = wallAxes(item);
    const others = standing.filter((other) => other !== item && index.root(other.room) === index.root(item.room)).flatMap(occupiedFloor);
    const swings = physicalOpenings(part).filter(swingsOpen).flatMap((opening) => sweepsFor(part, opening, hostWallsOf(part)(opening), index.root(opening.component)?.name ?? opening.component).map(({ area }) => area));
    const body = occupiedFloor(item);
    const now = swings.map((swing) => body.reduce((sum, area) => sum + overlapArea(area, swing), 0));
    for (let step = 10; step <= 3000; step += 10) {
      for (const [axis, sign] of [[along, 1], [along, -1], [inward, 1], [inward, -1]] as const) {
        const from = axis === along ? item.offset : item.padding;
        const to = sign > 0 ? Math.floor(from / 10) * 10 + step : Math.ceil(from / 10) * 10 - step;
        if (to < 0) continue;
        const by = { x: axis.x * (to - from), y: axis.y * (to - from) };
        const place = body.map((area) => moved(area, by));
        if (!place.every((area) => onFloor(item, area)) || lacking(needs, by).length > 0) continue;
        if (place.some((area) => others.some((other) => overlapArea(area, other) > 100) || swings.some((swing, at) => overlapArea(area, swing) > now[at]! + 100))) continue;
        if (axis === along) return ` Move it: OFFSET=${to}mm.`;
        // Far off its wall, it is better that the wall comes with it: the room ends there.
        const room = index.byName.get(item.room);
        if (to - item.padding <= MOVED_OFF || !room) return ` Move it: PADDING=${to}mm.`;
        const { minX, maxX, minY, maxY } = room.bounds;
        const [letter, line] = item.side === "LEFT" ? ["x", minX + to] : item.side === "RIGHT" ? ["x", maxX - to] : item.side === "BOTTOM" ? ["y", minY + to] : ["y", maxY - to];
        return ` End ${room.name} ${to}mm sooner, at a wall for it on "gridline:End${room.name}":{"${letter}":${Math.round(line)}}, or move it out from the wall: PADDING=${to}mm.`;
      }
    }
    return "";
  };
  /** Where under the stair it is high enough: "Stair is 2000mm up or higher where x is 3400mm or more, toward the right". */
  const whereHigh = ({ part: under, stair }: LowCeiling, height: number): string => {
    if (!under.toward) return `The underside of ${partName(stair, under)} is level, so nothing there is higher: put it where ${stair.name} is higher, or out from under it.`;
    const high = undersideAbove(under, height);
    if (!high) return `${capitalize(partName(stair, under).replace(/^its /, "that "))} is at most ${mm(under.high)} up: put it out from under ${stair.name}.`;
    const upright = under.toward === "TOP" || under.toward === "BOTTOM";
    const at = under.toward === "RIGHT" ? high.minX : under.toward === "LEFT" ? high.maxX : under.toward === "TOP" ? high.minY : high.maxY;
    const [value, beyond] = under.toward === "RIGHT" || under.toward === "TOP" ? [Math.ceil(at), "more"] : [Math.floor(at), "less"];
    return `${stair.name} is ${height}mm up or higher where ${upright ? "y" : "x"} is ${value}mm or ${beyond}, toward the ${under.toward.toLowerCase()}: put it there, or out from under the stair.`;
  };

  for (const item of standing) {
    const needs = needsOf(item, isStore(item.room));
    const found = lacking(needs).sort((a, b) => (b.need.height - b.height) - (a.need.height - a.height));
    if (found.length === 0) continue;
    const said = [...new Map(found.map((entry) => [entry.need.why, entry])).values()].slice(0, 2);
    const { stair } = said[0]!.ceiling;
    const has = said.map(({ height, need }) => `only ${mm(height)} ${need.why.startsWith("in front") ? "in front of it" : "over it"}`);
    const wants = said.map(({ need }) => `${mm(need.height)} ${need.why}`);
    const move = moveTo(item, needs);
    problems.push({
      code: "LOW_HEADROOM",
      message: `${capitalize(names.piece(item))} is under ${stair.name}, with ${[...new Set(has)].join(" and ")}. Keep ${wants.join(", and ")}.${move || ` ${whereHigh(said[0]!.ceiling, Math.max(...said.map(({ need }) => need.height)))}`}`,
      location: item.location,
      place: { ...piecePlace(item), areas: said.map(({ need }) => need.area).filter((area) => polygonArea(area) > 1000) }
    });
  }

  const hosts = hostWallsOf(part);
  for (const opening of physicalOpenings(part)) {
    if (opening.edge) continue;
    const outline = openingOutline(opening);
    const found = lowestOver(ceilings, outline);
    const window = opening.type === "WINDOW";
    const need = window ? WINDOW_HEAD : HEADROOM_STANDING;
    const rooms = [...new Set(hosts(opening).flatMap((wall) => wall.rooms))];
    const under = rooms.filter((name) => ceilings.some((ceiling) => ceiling.room === name));
    const store = !window && under.length > 0 && rooms.some(isStore);
    const word = capitalize(names.opening(opening));
    if (found && found.height < need - 1 && !store) {
      const fix = window ? `Move it to where the stair is higher, or to a wall out from under it.` : `Only the door of a store may be lower, made to fit: if ${under.map((name) => index.label(index.root(name)?.name ?? name)).join(" and ") || "the room"} is one, write TYPE=STORAGE.`;
      problems.push({
        code: "LOW_HEADROOM",
        message: `${word} is under ${found.ceiling.stair.name}, with only ${mm(found.height)} of height there, and it needs ${mm(need)}${window ? "" : " to walk through"}. ${whereHigh(found.ceiling, need)} ${fix}`,
        location: opening.location,
        place: openingPlace(opening)
      });
      continue;
    }
    // A leaf as high as its doorway, that swings in under where the stair comes lower, stops against it.
    if (!swingsOpen(opening)) continue;
    const into = opening.swing === "OUTWARD" ? rooms.find((name) => name !== opening.component) ?? OUTSIDE : opening.component;
    const leaf = Math.min(DOOR_HEAD, found?.height ?? DOOR_HEAD);
    for (const { area } of sweepsFor(part, opening, hosts(opening), into)) {
      const over = lowestOver(ceilings, area);
      if (!over || over.height >= Math.min(leaf, HEADROOM_STANDING) - 50) continue;
      problems.push({
        code: "LOW_HEADROOM",
        message: `${word} opens in under ${over.ceiling.stair.name}, which comes down to ${mm(over.height)} where its leaf swings, lower than the ${mm(leaf)} leaf. Write OPENING=${opening.swing === "OUTWARD" ? "INWARD" : "OUTWARD"}, so it opens the other way${opening.type === "DOOR" ? ", or make it a sliding door" : ""}.`,
        location: opening.location,
        place: { ...openingPlace(opening), areas: [area] }
      });
      break;
    }
  }

  // Floor nobody can stand or sit on: a hall is walked all over, and elsewhere something should stand there.
  for (const root of index.spaces.filter((space) => space.type === "ROOM" && space.compound === space.name)) {
    const members = index.members(root.name).filter((member) => ceilings.some(({ room }) => room === member.name));
    if (members.length === 0) continue;
    const size = (areas: Point[][]): number => areas.reduce((sum, area) => sum + polygonArea(area), 0);
    const names = new Set(members.map((member) => member.name));
    const stair = ceilings.find(({ room }) => names.has(room))!.stair;
    const hall = members.some((member) => (member.roomType ?? root.roomType) === "CIRCULATION");
    const limit = hall ? HEADROOM_STANDING : HEADROOM_SEATED;
    if (isStore(root.name) || members.every((member) => isStore(member.name))) continue;
    const low = lowFloor(part, names, limit);
    const pieces = part.furniture.filter((item) => index.root(item.room) === root).flatMap(pieceOutline);
    // A hall's floor is walked on wherever nothing stands; elsewhere a piece on a stretch of it is use enough.
    const areas = low.map((box) => rectangle(box.minX, box.minY, box.maxX, box.maxY)).flatMap((floor) => hall ? pieces.reduce<Point[][]>((left, piece) => left.flatMap((area) => subtractConvex(area, piece)), [floor])
      : pieces.some((piece) => overlapArea(floor, piece) > 1e4) ? [] : [floor]);
    if (size(areas) <= (hall ? 1e5 : LOW_FLOOR_EMPTY)) continue;
    const lowest = Math.min(...areas.map((area) => lowestOver(ceilings, area)?.height ?? limit));
    const label = index.label(root.name);
    const square = `${Number((size(areas) / 1e6).toFixed(2))} m²`;
    const member = members[0]!;
    problems.push(hall ? {
      code: "LOW_HEADROOM",
      message: `${label} has ${square} of floor under ${stair.name} less than ${mm(limit)} high, down to ${mm(lowest)}, where people walk into the stair. ${whereHigh([...ceilings].filter(({ room }) => names.has(room)).sort((a, b) => b.part.high - a.part.high)[0]!, limit).replace(/: put it (there|where).*$/, ": end the hall there")}, and give the rest to a room of TYPE=STORAGE or leave it to the stair.`,
      location: member.location,
      place: { storey: member.storey, areas }
    } : {
      code: "LOW_FLOOR_EMPTY",
      message: `${label} takes ${square} of floor under ${stair.name} less than ${mm(limit)} high, down to ${mm(lowest)}, with nothing on it: too low to stand or sit, it is only good to store things. Put a WARDROBE or a CABINET there, or make it a ROOM of its own with TYPE=STORAGE, or leave it to the stair.`,
      location: member.location,
      place: { storey: member.storey, areas }
    });
  }
  return problems;
}
