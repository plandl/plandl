import type { Point, ResolvedOpening, ResolvedPlan } from "./types.js";
import { HEADROOM_STANDING } from "./defaults.js";
import { area, clipConvex } from "./polygons.js";
import { openingInward, spaceOutline } from "./half.js";
import { roofShapes } from "./roof-shape.js";

/** The clear height above the attic floor. Intersect each planar face with the
 * actual floor so that overhangs, courtyards and terraces get no headroom line. */
export function atticProfile(part: ResolvedPlan) {
  const storey = part.storeys?.at(-1);
  if (!storey || !part.roofs?.some(r => r.kneeWall !== undefined && r.storey === storey.name)) return;
  const faces = roofShapes(part).flatMap(roof => {
    if (!("shape" in roof) || roof.storey !== part.storeys!.length - 1) return [];
    const { skeleton, eaveHeight, weights } = roof.shape;
    return (skeleton?.facets ?? []).flatMap(({ ring, edge, points }) => {
      if (!weights?.[ring]?.[edge] || area(points) < 1) return [];
      const [a, b, c] = points;
      if (!a || !b || !c) return [];
      const det = (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);
      if (Math.abs(det) < 1e-6) return [];
      const xSlope = ((b.z-a.z)*(c.y-a.y) - (c.z-a.z)*(b.y-a.y)) / det;
      const ySlope = ((c.z-a.z)*(b.x-a.x) - (b.z-a.z)*(c.x-a.x)) / det;
      const height = (p: Point) => eaveHeight - storey.elevation + a.z + (p.x-a.x)*xSlope + (p.y-a.y)*ySlope;
      return [{ points, height }];
    });
  });
  const lowest = (outline: readonly Point[]) => Math.min(...faces.flatMap(({ points, height }) => clipConvex(outline, points).map(height)));
  const lines: [Point, Point][] = [];
  for (const room of part.rooms) {
    if (room.storey !== storey.name) continue;
    for (const { points, height } of faces) {
      const poly = clipConvex(spaceOutline(room), points);
      const hits: Point[] = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length]!;
        const h = height(p), k = height(q);
        if ((h >= HEADROOM_STANDING) === (k >= HEADROOM_STANDING)) return;
        const t = (HEADROOM_STANDING - h) / (k - h);
        hits.push({ x: p.x + t*(q.x - p.x), y: p.y + t*(q.y - p.y) });
      });
      if (hits.length === 2) lines.push([hits[0]!, hits[1]!]);
    }
  }
  const breaks = faces.flatMap(face => face.points);
  const soffit = (p: Point) => {
    const face = faces.find(({ points }) => points.every((a, i) => {
      const b = points[(i+1)%points.length]!;
      return (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x) >= -0.001;
    }));
    return face?.height(p);
  };
  const windowHead = (o: ResolvedOpening, sill: number) => gableHead(o, breaks, soffit, sill);
  return { lowest, lines, windowHead };
}

// Keep a band of wall for a curtain track and enough room for both frame rails and glass.
export const GABLE_HEAD_CLEARANCE = 300;
export const GABLE_MIN_HEIGHT = GABLE_HEAD_CLEARANCE + 240;
export type GableHead = { at: number; z: number }[];

/** A gable is sloped along the opening but level through the wall. Check
 * both faces so a hip, valley or ordinary low eave never becomes a gable. */
export function gableHead(o: ResolvedOpening, breaks: Point[], soffit: (point: Point) => number | undefined, sill: number): GableHead | undefined {
  const { start, end, width, faces } = o;
  const normal = openingInward(o);
  const u = { x: (end.x-start.x)/width, y: (end.y-start.y)/width };
  const projection = (p: Point) => (p.x-start.x)*u.x + (p.y-start.y)*u.y;
  const cuts = [0, ...breaks.map(projection).filter(x => x > 1 && x < width-1), width].sort((a, b) => a-b);
  const profile: GableHead = [];
  for (const at of cuts) {
    if (profile.length && at-profile.at(-1)!.at < 0.1) continue;
    const height = (d: number) => soffit({ x: start.x+at*u.x+d*normal.x, y: start.y+at*u.y+d*normal.y });
    const z = height(faces.inside), outside = height(-faces.outside);
    if (z === undefined || outside === undefined || Math.abs(z-outside) > 1 || z-sill < GABLE_MIN_HEIGHT) return;
    // Drop points that merely split a planar face into triangles.
    const a = profile.at(-2), b = profile.at(-1);
    if (a && b && Math.abs(b.z - (a.z + (z-a.z)*(b.at-a.at)/(at-a.at))) < 0.5) profile.pop();
    profile.push({ at, z });
  }
  if (profile.length === 2 && Math.abs(profile[0]!.z-profile[1]!.z) > 1) return profile;
  if (profile.length === 3 && profile[1]!.z > Math.max(profile[0]!.z, profile[2]!.z)) return profile;
}
