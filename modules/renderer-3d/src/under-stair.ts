import type { Point, ResolvedPlan, ResolvedRoom } from "@plandl/core";
import { lowestOver, openEdges, STAIR_DEPTH, STAIR_RAILING_HEIGHT, stairUnderside, undersideAbove, undersideAt } from "@plandl/core/geometry";
import type { LowCeiling } from "@plandl/core/geometry";
import { anticlockwise as ccw, area as areaOf, clipConvex, subtractConvex } from "./geometry.js";
import type { Material, Part, Solid, Surface } from "./scene.js";

// A stair's steps, a thin flight with a sloping underside, open to the floor. Where rooms take the floor under it, their
// walls end inside the flight, and what stands there is cut down to fit.

/** A piece under a flight stops this far short of it, mm. */
const FIT = 10;
/** A step of a thin flight is at least this thick, mm. */
const LEAST_STEP = 40;
/** How far a riser stands in front of the walls that end inside its step, mm. */
const PROUD = 1;

/** A railing on a step is left out where less than this of it is open, mm. */
const LEAST_RAILING = 100;

/** One step of a stair: its outline, and how high the flight's underside is over a point of it, above the storey's floor, mm. */
export interface StairStep {
  outline: Point[];
  under: (point: Point) => number;
}

/** One step of a stair, or the part of it over the floor it keeps or over a room. */
export interface StepPiece {
  footprint: Point[];
  /** Above the storey's floor, mm. */
  bottom: number;
  top: number;
  /** Its shape, `surfaces` as the viewer draws them, their heights above the storey's floor; a plain block without. */
  surfaces?: Surface[];
  /** Whether it is over a room. */
  overRoom?: true;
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

/** How far along the edge from `p` to `q` a point on it is, as a share of the edge; undefined off it, or within 1mm of its ends. */
function shareAlong(point: Point, p: Point, q: Point): number | undefined {
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  if (length < 2) return undefined;
  const off = ((q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x)) / length;
  const along = ((point.x - p.x) * (q.x - p.x) + (point.y - p.y) * (q.y - p.y)) / length;
  return Math.abs(off) < 1 && along > 1 && along < length - 1 ? along / length : undefined;
}

/**
 * A prism with a level top and an underside of its own height at each corner, as triangles seen from outside. Its top is
 * `tread`, and so is its riser, the side facing the step before it (`previous`); the rest is plastered. The riser stands
 * `proud` of that side, so the end of a wall inside the step, in the same plane, does not show through it.
 */
function slopedBlock(polygon: Point[], under: readonly number[], top: number, tread: Material, previous?: readonly Point[], proud = 0): Surface[] {
  const sides: number[] = [];
  const riser: number[] = [];
  const treads: number[] = [];
  const soffit: number[] = [];
  const side = (p: Point, zp: number, q: Point, zq: number): void => {
    const span = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const ahead = { x: (p.x + q.x) / 2 + (q.y - p.y) / span * 20, y: (p.y + q.y) / 2 - (q.x - p.x) / span * 20 };
    const face = (to: number[], a: Point, b: Point): void => void to.push(a.x, a.y, zp, b.x, b.y, zq, b.x, b.y, top, a.x, a.y, zp, b.x, b.y, top, a.x, a.y, top);
    if (!previous || !inside(ahead, previous)) {
      face(sides, p, q);
      return;
    }
    const [dx, dy] = [(q.y - p.y) / span * proud, (p.x - q.x) / span * proud];
    const [a, b] = [{ x: p.x + dx, y: p.y + dy }, { x: q.x + dx, y: q.y + dy }];
    face(riser, a, b);
    if (proud > 0) treads.push(p.x, p.y, top, a.x, a.y, top, b.x, b.y, top, p.x, p.y, top, b.x, b.y, top, q.x, q.y, top);
  };
  polygon.forEach((p, k) => {
    const next = (k + 1) % polygon.length;
    const q = polygon[next]!;
    const [zp, zq] = [under[k]!, under[next]!];
    // A half-turn's landing meets both flights along one side: only the half at the flight below is a riser.
    const share = previous?.map((corner) => shareAlong(corner, p, q)).find((value) => value !== undefined);
    if (share === undefined) side(p, zp, q, zq);
    else {
      const m = { x: p.x + (q.x - p.x) * share, y: p.y + (q.y - p.y) * share };
      const zm = zp + (zq - zp) * share;
      side(p, zp, m, zm);
      side(m, zm, q, zq);
    }
    if (k === 0 || next === 0) return;
    const o = polygon[0]!;
    treads.push(o.x, o.y, top, p.x, p.y, top, q.x, q.y, top);
    soffit.push(o.x, o.y, under[0]!, q.x, q.y, zq, p.x, p.y, zp);
  });
  return [{ material: tread, positions: [...treads, ...riser] }, { material: "inner-wall" as Material, positions: sides }, { material: "ceiling" as Material, positions: soffit }].filter(({ positions }) => positions.length > 0);
}

/**
 * The pieces of a stair's step `top` high, after `previous`, the step before it or the floor at its foot: a thin piece of
 * the flight over the floor the stair keeps, and one over each room under it.
 */
export function stepPieces(stair: ResolvedRoom, step: StairStep, top: number, previous?: readonly Point[]): StepPiece[] {
  let open = [step.outline];
  const over: StepPiece[] = [];
  const undersides = stair.under ? stairUnderside(stair) : [];
  for (const { bounds } of stair.under ?? []) {
    const box = rectangleOf(bounds);
    for (const part of undersides) {
      const piece = ccw(clipConvex(clipConvex(step.outline, box), rectangleOf(part.box)));
      if (piece.length < 3 || areaOf(piece) < 100) continue;
      const under = piece.map((point) => Math.min(top - LEAST_STEP, undersideAt(part, point)));
      over.push({ footprint: piece, bottom: Math.min(...under), top, surfaces: slopedBlock(piece, under, top, "stair", previous, PROUD), overRoom: true });
    }
    open = open.flatMap((piece) => subtractConvex(piece, box));
  }
  return [...open.filter((piece) => areaOf(piece) > 100).map(ccw).map((footprint) => {
    const under = footprint.map((point) => Math.min(top - LEAST_STEP, step.under(point)));
    // At the foot the underside runs on down into the floor's slab, out of sight: the step stands on the floor.
    return { footprint, bottom: Math.max(0, Math.min(...under)), top, surfaces: slopedBlock(footprint, under, top, "stair", previous, stair.under ? PROUD : 0) };
  }), ...over];
}

/**
 * A railing along the edge of a flight, `outline` on its steps, a piece for each tread: from the tread up to
 * STAIR_RAILING_HEIGHT over the line through the nosings, which its top follows, or over a landing or a winder. With
 * `limit`, how high over the storey's floor something closes the side at a point, it ends there.
 */
export function stepRailingPieces(stair: ResolvedRoom, outline: readonly Point[], steps: readonly StairStep[], limit?: (point: Point) => number): StepPiece[] {
  const { rise, risers } = stair.stair!;
  return steps.flatMap((step, k) => {
    const footprint = ccw(clipConvex(outline, step.outline));
    if (footprint.length < 3 || areaOf(footprint) < 100) return [];
    const bottom = rise / risers * (k + 1);
    const tops = footprint.map((point) => Math.max(bottom, Math.min(Math.max(bottom, step.under(point) + STAIR_DEPTH) + STAIR_RAILING_HEIGHT, limit?.(point) ?? Infinity)));
    if (Math.max(...tops) - bottom < LEAST_RAILING) return [];
    const positions: number[] = [];
    footprint.forEach((p, i) => {
      const j = (i + 1) % footprint.length;
      const q = footprint[j]!;
      // One sheet of glass: no face stands between two pieces of it.
      const joint = inside({ x: (p.x + q.x) / 2 + (q.y - p.y) / 40, y: (p.y + q.y) / 2 - (q.x - p.x) / 40 }, outline);
      if (!joint) positions.push(p.x, p.y, bottom, q.x, q.y, bottom, q.x, q.y, tops[j]!, p.x, p.y, bottom, q.x, q.y, tops[j]!, p.x, p.y, tops[i]!);
      if (i > 0 && j > 0) positions.push(footprint[0]!.x, footprint[0]!.y, tops[0]!, p.x, p.y, tops[i]!, q.x, q.y, tops[j]!);
    });
    return [{ footprint, bottom, top: Math.max(...tops), surfaces: [{ material: "railing" as Material, positions }] }];
  });
}

/**
 * A piece of wall cut where it stands under a stair's flight: there it ends inside the step over it. Its other half,
 * beside the flight, ends level with the step too, or where the wall crosses the flight, inside the step on that side. What stands outside the stair keeps its height.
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
    const steps = pieces.filter((piece) => piece.overRoom);
    const riser = stair.stair!.rise / stair.stair!.risers;
    for (const grow of [0, inset + 1]) {
      for (const step of steps) {
        const xs = step.footprint.map((point) => point.x);
        const ys = step.footprint.map((point) => point.y);
        const area = grow === 0 ? step.footprint : rectangleOf({ minX: Math.min(...xs) - grow, maxX: Math.max(...xs) + grow, minY: Math.min(...ys) - grow, maxY: Math.max(...ys) + grow });
        let here = within.map((piece) => clipConvex(piece, area)).filter((piece) => piece.length >= 3 && areaOf(piece) > 1);
        // Across a flight, the half under the step before this one ends inside that step, not above its tread.
        for (const before of grow === 0 ? [] : pieces.filter((piece) => !piece.overRoom && piece.top <= step.top && step.top - piece.top < 1.5 * riser)) {
          cut.push(...here.map((piece) => clipConvex(piece, before.footprint)).filter((piece) => piece.length >= 3 && areaOf(piece) > 1).map((piece) => ({ footprint: piece, top: Math.min(top, before.top - 1) })));
          here = here.flatMap((piece) => subtractConvex(piece, before.footprint)).filter((piece) => areaOf(piece) > 1);
        }
        cut.push(...here.map((piece) => ({ footprint: piece, top: Math.min(top, step.top - 1) })));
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
    return pieces.filter((piece) => piece.overRoom).flatMap((step) => {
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
