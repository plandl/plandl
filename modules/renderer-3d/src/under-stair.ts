import { lowestOver, openEdges, stairUnderside, undersideAbove, undersideAt } from "@plandl/core/internal";
import type { LowCeiling, Point, ResolvedPlan, ResolvedRoom } from "@plandl/core/internal";
import { anticlockwise as ccw, area as areaOf, clipConvex, subtractConvex } from "./geometry.js";
import type { Material, Part, Solid, Surface } from "./scene.js";

// A stair with rooms under it: the steps over them are a thin flight with a sloping underside, not blocks down to the
// floor, the walls under the flight end inside it, and what stands there is cut down to fit.

/** A piece under a flight stops this far short of it, mm. */
const FIT = 10;
/** A step over a room is at least this thick, mm. */
const LEAST_STEP = 40;

/** One step of a stair, or the part of it over the floor it keeps or over a room. */
export interface StepPiece {
  footprint: Point[];
  /** Above the storey's floor, mm. */
  bottom: number;
  top: number;
  /** For a step over a room: its shape, `surfaces` as the viewer draws them, their heights above the storey's floor. */
  surfaces?: Surface[];
}

const rectangleOf = ({ minX, maxX, minY, maxY }: { minX: number; maxX: number; minY: number; maxY: number }): Point[] =>
  [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];

/** Whether a point is in a convex polygon, either way round. */
function inside(point: Point, polygon: readonly Point[]): boolean {
  const turns = polygon.map((p, k) => {
    const q = polygon[(k + 1) % polygon.length]!;
    return (q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x);
  });
  return turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0);
}

/**
 * A prism with a level top and an underside of its own height at each corner, as triangles seen from outside. Its top is
 * `tread`, and so is its riser, the side facing the step before it (`previous`); the rest is plastered.
 */
function slopedBlock(polygon: Point[], under: readonly number[], top: number, tread: Material, previous?: readonly Point[]): Surface[] {
  const sides: number[] = [];
  const riser: number[] = [];
  const treads: number[] = [];
  const soffit: number[] = [];
  polygon.forEach((p, k) => {
    const next = (k + 1) % polygon.length;
    const q = polygon[next]!;
    const [zp, zq] = [under[k]!, under[next]!];
    const span = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const ahead = { x: (p.x + q.x) / 2 + (q.y - p.y) / span * 20, y: (p.y + q.y) / 2 - (q.x - p.x) / span * 20 };
    (previous && inside(ahead, previous) ? riser : sides).push(p.x, p.y, zp, q.x, q.y, zq, q.x, q.y, top, p.x, p.y, zp, q.x, q.y, top, p.x, p.y, top);
    if (k === 0 || next === 0) return;
    const o = polygon[0]!;
    treads.push(o.x, o.y, top, p.x, p.y, top, q.x, q.y, top);
    soffit.push(o.x, o.y, under[0]!, q.x, q.y, zq, p.x, p.y, zp);
  });
  return [{ material: tread, positions: [...treads, ...riser] }, { material: "inner-wall" as Material, positions: sides }, { material: "ceiling" as Material, positions: soffit }].filter(({ positions }) => positions.length > 0);
}

/** The pieces of a stair's step `top` high, after the step `previous`: one block down to the floor, but over a room under the stair a thin one. */
export function stepPieces(stair: ResolvedRoom, footprint: Point[], top: number, previous?: readonly Point[]): StepPiece[] {
  if (!stair.under) return [{ footprint, bottom: 0, top }];
  const undersides = stairUnderside(stair);
  let solid = [footprint];
  const over: StepPiece[] = [];
  for (const { bounds } of stair.under) {
    const box = rectangleOf(bounds);
    for (const part of undersides) {
      const piece = ccw(clipConvex(clipConvex(footprint, box), rectangleOf(part.box)));
      if (piece.length < 3 || areaOf(piece) < 100) continue;
      const under = piece.map((point) => Math.min(top - LEAST_STEP, undersideAt(part, point)));
      over.push({ footprint: piece, bottom: Math.min(...under), top, surfaces: slopedBlock(piece, under, top, "stair", previous) });
    }
    solid = solid.flatMap((piece) => subtractConvex(piece, box));
  }
  return [...solid.filter((piece) => areaOf(piece) > 100).map((piece) => ({ footprint: piece, bottom: 0, top })), ...over];
}

/**
 * A piece of wall cut where it stands under a stair's flight: there it ends inside the step over it. Its other half,
 * beside the flight, ends level with the step too. What stands outside the stair keeps its height.
 */
export function wallUnder(stairs: ReadonlyArray<{ stair: ResolvedRoom; pieces: readonly StepPiece[] }>, footprint: Point[], top: number, inset: number): Array<{ footprint: Point[]; top: number }> {
  let left = [footprint];
  const cut: Array<{ footprint: Point[]; top: number }> = [];
  for (const { stair, pieces } of stairs) {
    const { minX, maxX, minY, maxY } = stair.bounds;
    const inner = rectangleOf({ minX: minX + inset, maxX: maxX - inset, minY: minY + inset, maxY: maxY - inset });
    let within = left.map((piece) => clipConvex(piece, inner)).filter((piece) => piece.length >= 3 && areaOf(piece) > 100);
    if (within.length === 0) continue;
    left = left.flatMap((piece) => subtractConvex(piece, inner)).filter((piece) => areaOf(piece) > 1);
    const steps = pieces.filter((piece) => piece.surfaces);
    for (const grow of [0, inset + 1]) {
      for (const step of steps) {
        const xs = step.footprint.map((point) => point.x);
        const ys = step.footprint.map((point) => point.y);
        const area = grow === 0 ? step.footprint : rectangleOf({ minX: Math.min(...xs) - grow, maxX: Math.max(...xs) + grow, minY: Math.min(...ys) - grow, maxY: Math.max(...ys) + grow });
        cut.push(...within.map((piece) => clipConvex(piece, area)).filter((piece) => piece.length >= 3 && areaOf(piece) > 1).map((piece) => ({ footprint: piece, top: Math.min(top, step.top - 1) })));
        within = within.flatMap((piece) => subtractConvex(piece, area)).filter((piece) => areaOf(piece) > 1);
      }
    }
    left.push(...within);
  }
  return [...left.map((piece) => ({ footprint: piece, top })), ...cut];
}

/**
 * The wall that closes a stair off from a room running on under it: over the edge of the flight, up from each step to
 * `ceiling`, and below that the flight's own edge, down to its underside. It stops at the walls `standing` there.
 */
export function wallOver(plan: ResolvedPlan, stair: ResolvedRoom, pieces: readonly StepPiece[], ceiling: number, inset: number, standing: readonly Point[][]): StepPiece[] {
  const undersides = stairUnderside(stair);
  return openEdges(plan, stair).flatMap(({ start, end }) => {
    const vertical = Math.abs(start.x - end.x) < 1;
    const strip = rectangleOf(vertical ? { minX: start.x - inset, maxX: start.x + inset, minY: Math.min(start.y, end.y), maxY: Math.max(start.y, end.y) }
      : { minX: Math.min(start.x, end.x), maxX: Math.max(start.x, end.x), minY: start.y - inset, maxY: start.y + inset });
    // Each step reaches the wall's face: carried on through the wall, it says how high the wall starts there.
    return pieces.filter((piece) => piece.surfaces).flatMap((step) => {
      const xs = step.footprint.map((point) => point.x);
      const ys = step.footprint.map((point) => point.y);
      const reach = 2 * inset + 1;
      const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
      const { bounds } = stair;
      // Into the corners too, where the step stops at the face of the next wall.
      const grown = { minX: box.minX - (vertical || box.minX - bounds.minX < reach ? reach : 0), maxX: box.maxX + (vertical || bounds.maxX - box.maxX < reach ? reach : 0), minY: box.minY - (!vertical || box.minY - bounds.minY < reach ? reach : 0), maxY: box.maxY + (!vertical || bounds.maxY - box.maxY < reach ? reach : 0) };
      const footprints = standing.reduce<Point[][]>((left, wall) => left.flatMap((piece) => subtractConvex(piece, wall)), [clipConvex(strip, rectangleOf(grown))]).filter((piece) => piece.length >= 3 && areaOf(piece) >= 100).map(ccw);
      const middle = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
      const part = undersides.find(({ box: { minX, maxX, minY, maxY } }) => middle.x > minX && middle.x < maxX && middle.y > minY && middle.y < maxY);
      return footprints.flatMap((footprint) => {
        const under = footprint.map((point) => part ? Math.min(step.top - LEAST_STEP, undersideAt(part, point)) : step.bottom);
        return [
          { footprint, bottom: step.top, top: ceiling },
          { footprint, bottom: Math.min(...under), top: step.top, surfaces: slopedBlock(footprint, under, step.top, "inner-wall") }
        ];
      });
    });
  });
}

/**
 * A plain part cut along the underside over it: whole where that is higher, with a sloping top (a `loft`) under a flight,
 * and gone where the part has no room left. Undefined for a part of another form or outline, cut level instead.
 */
function slopeUnder(part: Part, ceilings: readonly LowCeiling[], floor: number): Part[] | undefined {
  if (part.form || part.footprint.length !== 4) return undefined;
  let left = [part.footprint];
  const cut: Part[] = [];
  const boxed = (footprint: Point[], box: Parameters<typeof rectangleOf>[0]): Point[] | undefined => {
    const piece = ccw(clipConvex(footprint, rectangleOf(box)));
    return piece.length >= 3 && areaOf(piece) > 1 ? piece : undefined;
  };
  for (const { part: under, box } of ceilings) {
    const over = left.map((piece) => boxed(piece, box)).filter((piece) => piece !== undefined);
    if (over.length === 0) continue;
    left = left.flatMap((piece) => subtractConvex(piece, rectangleOf(box))).filter((piece) => areaOf(piece) > 1);
    const whole = undersideAbove(under, part.top - floor + FIT);
    const some = undersideAbove(under, part.bottom - floor + 2 * FIT);
    for (const piece of over) {
      const full = whole && boxed(piece, whole);
      if (full) cut.push({ ...part, footprint: full });
      const rest = (whole ? subtractConvex(piece, rectangleOf(whole)) : [piece]).map((low) => some && boxed(low, some)).filter((low) => low !== undefined);
      for (const footprint of rest) {
        const heights = footprint.map((point) => Math.min(part.top, floor + undersideAt(under, point) - FIT));
        const top = Math.max(...heights);
        const low = Math.min(...heights);
        // Turned to the slope, a part's outline has corners a loft cannot take: it is cut level.
        if (top - low < 1 || footprint.length !== 4) cut.push({ ...part, footprint, top: low });
        else {
          const [a, b, c, d] = heights.map((height) => (height - part.bottom) / (top - part.bottom)) as [number, number, number, number];
          cut.push({ ...part, footprint, top, form: { shape: "loft", sections: [{ v: 0, ring: [[0, 0], [1, 0], [1, b], [0, a]] }, { v: 1, ring: [[0, 0], [1, 0], [1, c], [0, d]] }] } });
        }
      }
    }
  }
  return [...left.map((footprint) => ({ ...part, footprint })), ...cut];
}

/** A piece of furniture cut down to fit under the stair over it: its plain parts to the slope, the others level. */
export function fitUnder(solid: Solid, ceilings: readonly LowCeiling[], floor: number): Solid {
  const limit = (footprint: readonly Point[]): number => {
    const over = lowestOver(ceilings, footprint);
    return over ? floor + over.height - FIT : Infinity;
  };
  if (solid.top <= limit(solid.footprint)) return solid;
  const fit = (parts: Part[]): Part[] => parts.flatMap((part) => {
    const high = limit(part.footprint);
    if (part.top <= high) return [part];
    return slopeUnder(part, ceilings, floor) ?? (part.bottom >= high - FIT ? [] : [{ ...part, top: high }]);
  });
  const parts = solid.parts && fit(solid.parts);
  const top = Math.max(solid.bottom + FIT, parts && parts.length > 0 ? Math.min(solid.top, Math.max(...parts.map((part) => part.top))) : Math.min(solid.top, limit(solid.footprint)));
  // A leaf swings out from under the stair as it stands shut: as high as it is there.
  const open = solid.open && solid.parts ? solid.open.flatMap((part, k) => {
    const shut = solid.parts![k] ? fit([solid.parts![k]!]) : [part];
    return shut.length > 0 ? [{ ...part, top: Math.min(part.top, Math.max(...shut.map((piece) => piece.top))) }] : [];
  }) : undefined;
  return { ...solid, top, ...(parts ? { parts } : {}), ...(open ? { open } : {}), ...(solid.grip ? { grip: { ...solid.grip, top: Math.min(solid.grip.top, top) } } : {}) };
}
