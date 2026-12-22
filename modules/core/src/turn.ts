import { FIXED_FURNITURE } from "./defaults.js";
import type { FurnitureEnd, FurnitureType, Point, ResolvedFurniture, WallSide } from "./types.js";
import { FURNITURE_WORDS, withArticle } from "./wording.js";

// ROTATE: a piece of furniture turned about the middle of its WIDTH x DEPTH. OFFSET, PADDING, WIDTH and DEPTH place it
// square to its wall first, its back to the wall, and ROTATE then turns it on the spot, clockwise as drawn, in whole
// degrees. Its footprint keeps its order (near start, near end, far end, far start), so everything drawn or measured
// in a piece's own frame turns with it. `side`, `offset` and `padding` stay those of the wall it was placed from.

/** Sine and cosine of whole degrees: exact at quarter turns, and rounded, so output is the same on every platform. */
function sinCos(degrees: number): { sin: number; cos: number } {
  const turn = ((degrees % 360) + 360) % 360;
  if (turn % 90 === 0) return [{ sin: 0, cos: 1 }, { sin: 1, cos: 0 }, { sin: 0, cos: -1 }, { sin: -1, cos: 0 }][turn / 90]!;
  const round = (value: number): number => Math.round(value * 1e9) / 1e9;
  return { sin: round(Math.sin(turn * Math.PI / 180)), cos: round(Math.cos(turn * Math.PI / 180)) };
}

/** A direction turned clockwise as drawn (Y up). */
export function turnVector({ x, y }: Point, degrees: number): Point {
  const { sin, cos } = sinCos(degrees);
  return { x: x * cos + y * sin, y: y * cos - x * sin };
}

/** A footprint (near start, near end, far end, far start) turned clockwise about its middle. */
export function turnFootprint(footprint: readonly Point[], degrees: number): Point[] {
  const middle = { x: (footprint[0]!.x + footprint[2]!.x) / 2, y: (footprint[0]!.y + footprint[2]!.y) / 2 };
  const round = (value: number): number => Math.round(value * 1e4) / 1e4 + 0;
  return footprint.map((point) => {
    const turned = turnVector({ x: point.x - middle.x, y: point.y - middle.y }, degrees);
    return { x: round(middle.x + turned.x), y: round(middle.y + turned.y) };
  });
}

/** Whether a piece stands at an angle to the walls, rather than square to them. */
export function isAngled(item: Pick<ResolvedFurniture, "rotate">): boolean {
  return (item.rotate ?? 0) % 90 !== 0;
}

/** The directions a piece moves in with a larger OFFSET (along its wall) and a larger PADDING (away from it), however it is turned. */
export function wallAxes(item: Pick<ResolvedFurniture, "footprint" | "width" | "depth" | "rotate">): { along: Point; inward: Point } {
  const [origin, alongEnd, , inwardEnd] = item.footprint as [Point, Point, Point, Point];
  const along = { x: (alongEnd.x - origin.x) / item.width, y: (alongEnd.y - origin.y) / item.width };
  const inward = { x: (inwardEnd.x - origin.x) / item.depth, y: (inwardEnd.y - origin.y) / item.depth };
  return item.rotate ? { along: turnVector(along, -item.rotate), inward: turnVector(inward, -item.rotate) } : { along, inward };
}

const CLOCKWISE: readonly WallSide[] = ["TOP", "RIGHT", "BOTTOM", "LEFT"];

/** The side of the room a piece's back is to, once turned; undefined for one at an angle. */
export function backSide(item: Pick<ResolvedFurniture, "side" | "rotate">): WallSide | undefined {
  if (!item.rotate) return item.side;
  return isAngled(item) ? undefined : CLOCKWISE[(CLOCKWISE.indexOf(item.side) + item.rotate / 90) % 4];
}

/** An end of a piece as drawn: the way it lies from the piece's middle, or most nearly does. */
export function endAsDrawn(item: Pick<ResolvedFurniture, "side" | "rotate">, end: FurnitureEnd): "left" | "right" | "lower" | "upper" {
  const along = item.side === "TOP" || item.side === "BOTTOM" ? { x: 1, y: 0 } : { x: 0, y: 1 };
  const { x, y } = turnVector(along, item.rotate ?? 0);
  const way = end === "END" ? 1 : -1;
  if (Math.abs(x) >= Math.abs(y)) return x * way > 0 ? "right" : "left";
  return y * way > 0 ? "upper" : "lower";
}

/** Why a kind of furniture takes no ROTATE, and what to write instead. */
export function cannotTurn(type: FurnitureType): string {
  const lead = `${withArticle(FURNITURE_WORDS[type])} ${FIXED_FURNITURE[type]}, so it takes no ROTATE. Remove ROTATE`;
  const elsewhere = ["POOL", "CAR", "TREE", "BUSH", "PLANT"].includes(type) ? "" : "; to face it another way, put it on another wall";
  return `${lead[0]!.toUpperCase()}${lead.slice(1)}${elsewhere}.`;
}
