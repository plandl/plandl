import type { Point } from "@plandl/core";
import { CAR_DOOR_SPAN, FURNITURE_CLEARANCES } from "@plandl/core/geometry";
import { LocalFrame, type LocalRing } from "./furniture.js";
import type { Material, Part } from "./scene.js";

// A CAR in 3D: a black luxury SUV seen from outside, built in its piece's frame with the nose at d = 0 against its wall:
// a long upright box with a short nose, a waistline all but level, large spoked wheels, and a flat roof that seems to
// float on its dark glass, the pillars as dark as the windows. Black paint shows its shape by what it reflects, so the
// sides are gently barrelled, the edges rounded, and thin satin trim draws the waist and the foot of the doors.
// Every length is a share of its WIDTH (W, mirrors not counted), its DEPTH (L, its length) or its standard height (H),
// so a 4.2m small car and a 5m large one are the same car drawn to their sizes, and it stays inside its footprint but
// for its mirrors and door handles. The body and the glasshouse are lofts: cross-sections along its length, joined.

/** Straight lines through (t, value) points, t from 0 to 1 along the car: the value at t. */
function curve(points: ReadonlyArray<readonly [number, number]>): (t: number) => number {
  return (t) => {
    if (t <= points[0]![0]) return points[0]![1];
    for (let index = 1; index < points.length; index += 1) {
      const [t1, v1] = points[index]!;
      const [t0, v0] = points[index - 1]!;
      if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0 || 1);
    }
    return points[points.length - 1]![1];
  };
}

/** The body's side view as shares of H: its shoulder, along the bonnet's edge, the waist and the tail; and its underside. */
const BODY_TOP: ReadonlyArray<readonly [number, number]> = [
  [0, 0.558], [0.004, 0.577], [0.012, 0.589], [0.026, 0.597], [0.08, 0.613], [0.14, 0.627], [0.2, 0.637], [0.32, 0.645],
  [0.6, 0.65], [0.93, 0.655], [0.985, 0.65], [0.996, 0.639], [1, 0.627]
];
/** How far the bonnet's middle domes over its edges, a share of H: a curve up to `rise` at the foot of the windscreen, gone by `to` behind it. */
const BONNET = { rise: 0.058, top: 0.27, to: 0.3 };
const bonnet = (t: number): number => BONNET.rise * (t < BONNET.top ? 1 - (1 - t / BONNET.top) ** 2 : Math.max(0, 1 - (t - BONNET.top) / (BONNET.to - BONNET.top)));
const BODY_BOTTOM: ReadonlyArray<readonly [number, number]> = [[0, 0.21], [0.012, 0.185], [0.05, 0.15], [0.88, 0.15], [0.985, 0.24], [1, 0.25]];
/** The body's half width, as a share of W / 2: round at the corners of the nose and the tail. */
const BODY_HALF: ReadonlyArray<readonly [number, number]> = [
  [0, 0.85], [0.004, 0.895], [0.012, 0.935], [0.026, 0.968], [0.05, 0.99], [0.08, 1], [0.93, 1], [0.965, 0.985], [0.985, 0.955], [0.996, 0.92], [1, 0.89]
];
/** The side's own curve, seen from the front: its half width as a share of the body's, by height as a share of H. */
const FLANK: ReadonlyArray<readonly [number, number]> = [[0.13, 0.95], [0.2, 0.98], [0.32, 1], [0.52, 1], [0.66, 0.98]];
/** The glasshouse's top as a share of H: up the windscreen, along under the roof and down the upright rear window. */
const GLASS_TOP: ReadonlyArray<readonly [number, number]> = [
  [0.262, 0.64], [0.3, 0.735], [0.34, 0.832], [0.38, 0.918], [0.402, 0.95], [0.43, 0.962], [0.5, 0.966], [0.75, 0.955], [0.925, 0.92], [0.942, 0.868], [0.984, 0.634]
];
/** The roof: a slab over the glass, from the top of the windscreen to a lip over the rear window, and its top. */
const ROOF_TOP: ReadonlyArray<readonly [number, number]> = [
  [0.394, 0.947], [0.402, 0.963], [0.425, 0.979], [0.48, 0.988], [0.56, 0.991], [0.7, 0.983], [0.85, 0.962], [0.932, 0.942], [0.948, 0.935]
];
const ROOF_THICK = 0.042;
/** The glass set in the roof, seen from above. */
const SUNROOF = { from: 0.47, to: 0.85, half: 0.55 };
/**
 * The axles, as shares of the length from the nose: short overhangs, the rear one cut up underneath (BODY_BOTTOM), and the
 * front wheels well ahead of the front doors (CAR_DOOR_SPAN), a long gap that a luxury car has, about a fifth of its wheelbase.
 */
const AXLES = [0.13, 0.79];
/** The pillars, dark over the glass: B between the doors, and C behind the rear ones. */
const B_PILLAR = { from: 0.508, to: 0.532 };
const C_PILLAR = { from: 0.72, to: 0.745 };
/**
 * The doors: on each side a front and a rear door over the stretch the car's clearance keeps free beside its doors
 * (CAR_DOOR_SPAN, shares of its length from the nose), meeting under the B pillar. A handle stands this far, as a share
 * of the length, in from the back of its door.
 */
const DOOR_MEET = (B_PILLAR.from + B_PILLAR.to) / 2;
const HANDLE_IN = 0.056;
/** The widest a car door swings open, radians. */
const CAR_DOOR_WIDEST = (75 * Math.PI) / 180;
/** A door's skin, mm thick. */
const SKIN = 30;
/** How far round a door handle a click takes hold of it, mm. */
const CAR_HANDLE_GRIP = 70;
/** The slim band across the nose that holds the headlights and the grille, shares of H; and the lamps' inner ends, a share across. */
const NOSE_BAND = { from: 0.462, to: 0.536 };
const HEAD_INNER = 0.6;
/** The tail lamps: tall and dark, a thin red light down each. */
const TAIL_LAMP = { from: 0.335, to: 0.598, inner: 0.8, band: 0.54 };
/** The spokes of a wheel. */
const SPOKES = 10;
/** The gap kept at the nose and the tail for the lamps standing proud of the body. */
const LAMP_GAP = 10;

/** A point a share s of the way from p to q. */
const between = (p: { a: number; z: number }, q: { a: number; z: number }, s: number): { a: number; z: number } => ({ a: p.a + (q.a - p.a) * s, z: p.z + (q.z - p.z) * s });

/** The outward normal of a ring's side from p to q: rings run anticlockwise, a to the right and z up. */
function outward(p: { a: number; z: number }, q: { a: number; z: number }): { a: number; z: number } {
  const length = Math.hypot(q.a - p.a, q.z - p.z) || 1;
  return { a: (q.z - p.z) / length, z: -(q.a - p.a) / length };
}

/**
 * A strip laid on a ring, `lift` proud of it: from `before` short of point `first` round to `after` past point `last`
 * (running on round the ring), as a thin closed ring. The same points of every section, so strips loft cleanly: a
 * pillar, the roof panel, a shut line.
 */
function strip(ring: LocalRing, first: number, last: number, before: number, after: number, lift: number): LocalRing {
  const n = ring.length;
  const point = (k: number) => ring[((k % n) + n) % n]!;
  const indices: number[] = [];
  for (let k = first; ; k += 1) {
    indices.push(k);
    if (((k - last) % n + n) % n === 0) break;
  }
  // Short of `first` along the side coming into it, and past `last` along the side going out of it.
  const along = (p: { a: number; z: number }, q: { a: number; z: number }, from: { a: number; z: number }, distance: number) => {
    const length = Math.hypot(q.a - p.a, q.z - p.z);
    const share = length > 0 ? Math.min(distance, length * 0.9) / length : 0;
    const to = from === p ? q : p;
    return { at: between(from, to, share), normal: outward(p, q) };
  };
  const start = along(point(first - 1), point(first), point(first), before);
  const end = along(point(last), point(last + 1), point(last), after);
  const vertexNormal = (k: number) => {
    const a = outward(point(k - 1), point(k));
    const b = outward(point(k), point(k + 1));
    const length = Math.hypot(a.a + b.a, a.z + b.z) || 1;
    return { a: (a.a + b.a) / length, z: (a.z + b.z) / length };
  };
  const samples = [start, ...indices.map((k) => ({ at: point(k), normal: vertexNormal(k) })), end];
  const outer = samples.map(({ at, normal }) => ({ a: at.a + normal.a * lift, z: at.z + normal.z * lift }));
  const inner = [...samples].reverse().map(({ at, normal }) => ({ a: at.a - normal.a * lift, z: at.z - normal.z * lift }));
  return [...outer, ...inner];
}

/**
 * The part of a ring from point `first` round to point `last`, as a closed ring `out` outside it and `inward` inside it:
 * a door's skin cut from the body, so that shut it is the body. Neighbouring bands meet along the same line.
 */
function band(ring: LocalRing, first: number, last: number, out: number, inward: number): LocalRing {
  const n = ring.length;
  const point = (k: number) => ring[((k % n) + n) % n]!;
  const samples: Array<{ at: { a: number; z: number }; normal: { a: number; z: number } }> = [];
  for (let k = first; ; k += 1) {
    const a = outward(point(k - 1), point(k)), b = outward(point(k), point(k + 1));
    const length = Math.hypot(a.a + b.a, a.z + b.z) || 1;
    samples.push({ at: point(k), normal: { a: (a.a + b.a) / length, z: (a.z + b.z) / length } });
    if (((k - last) % n + n) % n === 0) break;
  }
  const outer = samples.map(({ at, normal }) => ({ a: at.a + normal.a * out, z: at.z + normal.z * out }));
  const inner = [...samples].reverse().map(({ at, normal }) => ({ a: at.a - normal.a * inward, z: at.z - normal.z * inward }));
  return [...outer, ...inner];
}

/**
 * A door of a piece of furniture (a car's, a wardrobe's), as it stands shut: its leaf's parts, the upright through
 * `pivot` the leaf turns `angle` radians anticlockwise about to stand open, and the box round its handle that a click
 * takes hold of. `footprint`, `bottom` and `top` are the box round its leaf.
 */
export interface FurnitureDoor {
  parts: Part[];
  hinge: { pivot: Point; angle: number };
  grip: { footprint: Point[]; bottom: number; top: number };
  footprint: Point[];
  bottom: number;
  top: number;
}

/** A car as it stands shut: all its parts, its doors' with them. */
export function car(frame: LocalFrame, H: number): Part[] {
  const { body, doors } = carParts(frame, H);
  return [...body, ...doors.flatMap((door) => door.parts)];
}

/**
 * A car: its `body`, which stays put, and its four side `doors`, each a leaf that swings open on its front hinge with
 * its window, handle and shut line, the front ones with their mirrors. Open, each door's back edge stands `reach` mm out
 * from the car's side, the depth of its clearance beside the doors, so the open doors show the floor that clearance
 * keeps. Behind the doors a dark cabin, seen when one is open: a floor, seats, a dashboard and a steering wheel.
 */
export function carParts(frame: LocalFrame, H: number, reach: number = FURNITURE_CLEARANCES.CAR.depth): { body: Part[]; doors: FurnitureDoor[] } {
  const { width: W, depth: L } = frame;
  const c = W / 2;
  const top = curve(BODY_TOP), bottom = curve(BODY_BOTTOM), half = curve(BODY_HALF), glassTop = curve(GLASS_TOP), flank = curve(FLANK);
  const length = L - 2 * LAMP_GAP;
  const dOf = (t: number): number => LAMP_GAP + t * length;
  const tOf = (d: number): number => (d - LAMP_GAP) / length;
  /** The points of a curve from `from` to `to` along the car, with both. */
  const stops = (points: ReadonlyArray<readonly [number, number]>, from: number, to: number): number[] => [from, ...points.map(([t]) => t).filter((t) => t > from + 0.002 && t < to - 0.002), to];
  // Wheels: large, and round whatever the car's proportions, a little in from its sides, under arches a little larger.
  const R = Math.min(0.24 * H, 0.078 * L, 0.215 * W);
  const tyre = Math.min(0.12 * W, 0.7 * R);
  const inset = 0.014 * W;
  const arch = R * 1.1;
  const notch = tyre + inset + 0.03 * W;
  const archTop = (d: number, floor: number): number => {
    let z = floor;
    for (const axle of AXLES) {
      const off = Math.abs(d - dOf(axle));
      if (off <= arch) z = Math.max(z, R + Math.sqrt(arch * arch - off * off));
    }
    return z;
  };
  /** How far out from the middle the body's side stands at t and height z. */
  const sideOf = (t: number, z: number): number => half(t) * c * flank(z / H);

  // The body: below the windows, nose to tail. Each section an upright box with rounded shoulders, a bonnet or a waist on
  // top with a crease along each side of its middle, and a notch cut from its lower corners where it passes over a
  // wheel, so the arches are open. Ring points: 3 and 21 the foot of each side, 6 to 9 and 15 to 18 the shoulders, 10 to
  // 14 the top.
  const RIGHT = { foot: 3, round: 7, top: 9 }, LEFT = { foot: 21, round: 17, top: 15 };
  const bodyRing = (d: number): LocalRing => {
    const t = tOf(d);
    const x = half(t) * c, zb = bottom(t) * H, zt = top(t) * H;
    // The shoulder's radius, tighter where the nose and the tail are cut off square.
    const rt = Math.min(0.042 * H, (zt - zb) * 0.3, x * 0.3) * Math.min(1, 0.35 + Math.min(t, 1 - t) / 0.04);
    const za = Math.min(archTop(d, zb), zt - rt - 0.03 * H);
    const at = (side: 1 | -1, share: number) => {
      const z = za + share * (zt - rt - za);
      return { a: c + side * sideOf(t, z), z };
    };
    const shoulder = sideOf(t, zt - rt);
    const arc = (side: 1 | -1) => [0, 1, 2, 3].map((k) => {
      const angle = (Math.PI / 6) * k;
      return { a: c + side * (shoulder - rt + rt * Math.cos(angle)), z: zt - rt + rt * Math.sin(angle) };
    });
    const rise = bonnet(t) * H;
    return [
      { a: c - x + notch, z: zb }, { a: c + x - notch, z: zb }, { a: c + x - notch, z: za }, at(1, 0), at(1, 0.4), at(1, 0.75), ...arc(1),
      { a: c + 0.68 * x, z: zt + 1 + 0.5 * rise }, { a: c + 0.63 * x, z: zt + 1 + 0.75 * rise }, { a: c, z: zt + 2 + rise }, { a: c - 0.63 * x, z: zt + 1 + 0.75 * rise }, { a: c - 0.68 * x, z: zt + 1 + 0.5 * rise },
      ...arc(-1).reverse(), at(-1, 0.75), at(-1, 0.4), at(-1, 0), { a: c - x + notch, z: za }
    ];
  };
  const stations = new Set<number>([...BODY_TOP.concat(BODY_BOTTOM, BODY_HALF).map(([t]) => t), BONNET.top, BONNET.to].map((t) => Math.round(dOf(t))));
  const archStations: number[][] = [];
  for (const axle of AXLES) {
    const centre = dOf(axle);
    const here: number[] = [];
    for (let k = 0; k <= 10; k += 1) here.push(centre - arch * Math.cos((Math.PI * k) / 10));
    archStations.push(here);
    for (const d of [centre - arch - 1, ...here, centre + arch + 1]) stations.add(d);
  }
  const bodyStations = [...stations].sort((p, q) => p - q).filter((d, k, all) => k === 0 || d - all[k - 1]! > 0.5);
  const front = CAR_DOOR_SPAN.from * L, middle = dOf(DOOR_MEET), back = CAR_DOOR_SPAN.to * L;
  /** The body's stations from `from` to `to`, with both. */
  const span = (from: number, to: number): number[] => [from, ...bodyStations.filter((d) => d > from + 0.5 && d < to - 0.5), to];
  const loftOf = (material: Material, ds: readonly number[], ring: (d: number) => LocalRing): Part => frame.loft(material, ds.map((d) => ({ d, ring: ring(d) })));
  // The body whole ahead of the doors and behind them. Between, only its floor and sills, and its top ahead of the
  // windscreen; the doors' skins stand on them, cut from the same rings, so shut they are the body. A door over a
  // wheel's arch is cut round it.
  const cowl = dOf(BONNET.to);
  const parts: Part[] = [
    loftOf("car", span(bodyStations[0]!, front), bodyRing),
    loftOf("car", span(back, bodyStations[bodyStations.length - 1]!), bodyRing),
    loftOf("car", span(front, back), (d) => band(bodyRing(d), LEFT.foot, RIGHT.foot, 0, SKIN)),
    ...(cowl > front ? [loftOf("car", span(front, cowl), (d) => band(bodyRing(d), RIGHT.top, LEFT.top, 0, SKIN))] : [])
  ];
  // The doors, front and rear on each side, each its skin.
  const leaves = ([[front, middle], [middle, back]] as const).flatMap(([from, to]) => ([1, -1] as const).map((side) => ({ from, to, side, parts: [] as Part[], grip: undefined as FurnitureDoor["grip"] | undefined })));
  const leafAt = (d: number, side: 1 | -1) => leaves.find((leaf) => leaf.side === side && d >= leaf.from - 0.5 && d < leaf.to - 0.5);
  const skinOf = (side: 1 | -1) => (side > 0 ? [RIGHT.foot, RIGHT.top] as const : [LEFT.top, LEFT.foot] as const);
  for (const leaf of leaves) {
    const [first, last] = skinOf(leaf.side);
    const ds = span(leaf.from, leaf.to);
    leaf.parts.push(loftOf("car", ds, (d) => band(bodyRing(d), first, last, 0, SKIN)));
  }
  // The B pillar below the windows, inside the doors, seen when one of them is open.
  for (const side of [1, -1] as const) {
    const [first, last] = skinOf(side);
    parts.push(loftOf("car", span(middle - 0.01 * L, middle + 0.01 * L), (d) => band(bodyRing(d), first, last, -SKIN - 1, SKIN + 50)));
  }

  // The wheel arches' inner walls, dark, behind the tyres.
  for (const here of archStations) {
    for (const side of [1, -1] as const) {
      parts.push(frame.loft("dark", here.map((d) => {
        const zb = bottom(tOf(d)) * H;
        const za = Math.max(zb + 1, archTop(d, zb) - 2);
        const wall = c + side * (half(tOf(d)) * c - notch);
        const outer = wall + side * 30;
        const [left, right] = side > 0 ? [wall, outer] : [outer, wall];
        return { d, ring: [{ a: left, z: zb }, { a: right, z: zb }, { a: right, z: za }, { a: left, z: za }] };
      })));
    }
  }

  // The glasshouse: tinted glass standing on the shoulders and leaning in a little to the roof.
  const belt = 0.64 * H;
  const taper = curve([[0.9, 1], [1, 0.95]]);
  const sideAt = (t: number, z: number): number => c * (0.915 + (0.79 - 0.915) * (z - belt) / (H - belt)) * (taper(t));
  const glassRing = (t: number): LocalRing => {
    const zb = top(t) * H - 0.03 * H, zt = glassTop(t) * H;
    const rr = Math.min(0.03 * H, (zt - zb) * 0.45);
    const corner = sideAt(t, zt - rr);
    const arc = (side: 1 | -1) => [0, 1, 2].map((k) => {
      const angle = (Math.PI / 4) * k;
      return { a: c + side * (corner - rr + rr * Math.cos(angle)), z: zt - rr + rr * Math.sin(angle) };
    });
    return [{ a: c - sideAt(t, zb), z: zb }, { a: c + sideAt(t, zb), z: zb }, ...arc(1), { a: c, z: zt + 0.004 * H }, ...arc(-1).reverse()];
  };
  const glassStations = (from: number, to: number): number[] => stops(GLASS_TOP, from, to);
  const glassFrom = GLASS_TOP[0]![0], glassTo = GLASS_TOP[GLASS_TOP.length - 1]![0];
  // Glass ring points: 0 and 1 the bottom corners, 2-4 the right top corner, 5 the crown, 6-8 the left top corner.
  // The windscreen and the rear window stay; each side window goes with its door.
  parts.push(frame.loft("tint", glassStations(glassFrom, glassTo).map((t) => ({ d: dOf(t), ring: band(glassRing(t), 2, 8, 3, 3) }))));
  for (const leaf of leaves) {
    const [first, last] = leaf.side > 0 ? [1, 2] : [8, 0];
    const from = Math.max(glassFrom, tOf(leaf.from)), to = Math.min(glassTo, tOf(leaf.to));
    leaf.parts.push(frame.loft("tint", glassStations(from, to).map((t) => ({ d: dOf(t), ring: band(glassRing(t), first, last, 3, 3) }))));
  }
  // Behind the rear doors the side windows stay.
  if (tOf(back) < glassTo) {
    for (const [first, last] of [[1, 2], [8, 0]] as const) {
      parts.push(frame.loft("tint", glassStations(tOf(back), glassTo).map((t) => ({ d: dOf(t), ring: band(glassRing(t), first, last, 3, 3) }))));
    }
  }
  for (const pillar of [B_PILLAR, C_PILLAR]) {
    for (const [first, last] of [[1, 2], [8, 0]] as const) {
      parts.push(frame.loft("tint", glassStations(pillar.from, pillar.to).map((t) => ({ d: dOf(t), ring: strip(glassRing(t), first, last, 0, 0, 7) }))));
    }
  }
  // The roof, in the body's colour, a little wider than the glass under it all round, so it stands off as a slab; and the
  // glass set in it.
  const roofTop = curve(ROOF_TOP);
  const roofFrom = ROOF_TOP[0]![0], roofTo = ROOF_TOP[ROOF_TOP.length - 1]![0];
  const crown = 0.007 * H;
  const roofRing = (t: number): LocalRing => {
    const zt = roofTop(t) * H, thick = ROOF_THICK * H, zb = zt - thick;
    const x = sideAt(t, zb) + 0.014 * W, r = thick * 0.6;
    const edge = (side: 1 | -1) => [{ a: c + side * (x - 0.02 * W), z: zb }, { a: c + side * x, z: zb + 0.3 * thick }, { a: c + side * (x - 0.3 * r), z: zt - 0.3 * r }, { a: c + side * (x - 1.6 * r), z: zt }];
    return [...edge(1), { a: c, z: zt + crown }, ...edge(-1).reverse()];
  };
  parts.push(frame.loft("car", stops(ROOF_TOP, roofFrom, roofTo).map((t) => ({ d: dOf(t), ring: roofRing(t) }))));
  parts.push(frame.loft("tint", stops(ROOF_TOP, SUNROOF.from, SUNROOF.to).map((t) => {
    const zt = roofTop(t) * H, x = sideAt(t, zt) + 0.014 * W, a = SUNROOF.half * c;
    const edge = zt + crown * (1 - a / x);
    return { d: dOf(t), ring: [{ a: c - a, z: edge - 5 }, { a: c + a, z: edge - 5 }, { a: c + a, z: edge + 2 }, { a: c, z: zt + crown + 2 }, { a: c - a, z: edge + 2 }] };
  })));

  // A strip laid on the body's side from t0 to t1 and z0 to z1, `lift` proud of it: trim, a lamp round a corner.
  const laid = (material: Material, side: 1 | -1, t0: number, t1: number, z0: number, z1: number, lift: number): Part =>
    frame.loft(material, stops(BODY_HALF, t0, t1).map((t) => {
      const at = (z: number, out: number) => ({ a: c + side * (sideOf(t, z) + out), z });
      const heights = [z0, ...FLANK.map(([z]) => z * H).filter((z) => z > z0 && z < z1), z1];
      return { d: dOf(t), ring: [at(z0, -15), ...heights.map((z) => at(z, lift)), at(z1, -15)] };
    }));
  for (const side of [1, -1] as const) {
    // Satin trim under the windows, from the windscreen to the tail, and along the foot of the doors: each door carries its own.
    const waist = (from: number, to: number): Part => frame.loft("trim", stops(GLASS_TOP, from, to).map((t) => {
      const z = top(t) * H, a = c + side * sideAt(t, z);
      return { d: dOf(t), ring: [{ a: a - side * 5, z: z - 4 }, { a: a + side * 9, z: z - 4 }, { a: a + side * 8, z: z + 0.011 * H }, { a: a - side * 5, z: z + 0.011 * H }] };
    }));
    for (const leaf of leaves) {
      if (leaf.side !== side) continue;
      const from = tOf(leaf.from), to = tOf(leaf.to);
      leaf.parts.push(waist(Math.max(from, 0.285), to));
      leaf.parts.push(laid("trim", side, from + 0.004, Math.min(to, AXLES[1]! - arch / length) - 0.004, 0.2 * H, 0.212 * H, 4));
    }
    parts.push(waist(tOf(back), 0.972));
    // Two upright blades joined at the foot, behind the front wheel, on the front door.
    const t0 = tOf(front) + 0.004, blades = leafAt(front, side)!.parts;
    for (const t of [t0, t0 + 0.02]) blades.push(laid("trim", side, t, t + 0.007, 0.3 * H, 0.575 * H, 3));
    blades.push(laid("trim", side, t0, t0 + 0.027, 0.285 * H, 0.3 * H, 3));
    // The clamshell bonnet's shut line, along the side below the shoulder, on from the waist.
    parts.push(frame.loft("dark", stops(BODY_TOP, 0.026, tOf(front)).map((t) => {
      const z = (top(t) - 0.046) * H, a = c + side * sideOf(t, z);
      return { d: dOf(t), ring: [{ a: a - side * 10, z }, { a: a + side * 1.5, z }, { a: a + side * 1.5, z: z + 5 }, { a: a - side * 10, z: z + 5 }] };
    })));
  }

  // Shut lines round the doors, on the door behind each but the last, and their handles, each with the box round it
  // that a click takes hold of.
  for (const d of [front, middle, back]) {
    for (const [first, last, before, after, side] of [[RIGHT.foot, RIGHT.round, 1, 10, 1], [LEFT.round, LEFT.foot, 10, 1, -1]] as const) {
      const line = frame.loft("dark", [d, d + 5].map((at) => ({ d: at, ring: strip(bodyRing(at), first, last, before, after, 1.5) })));
      (leafAt(d, side)?.parts ?? parts).push(line);
    }
  }
  for (const end of [middle, back]) {
    const d = end - HANDLE_IN * L, z = 0.555 * H, d1 = d + 0.034 * L, z1 = z + 0.016 * H;
    for (const side of [1, -1] as const) {
      const leaf = leafAt(d, side)!;
      leaf.parts.push(side > 0 ? frame.box("metal", W - 14, d, W + 5, d1, z, z1) : frame.box("metal", -5, d, 14, d1, z, z1));
      const [a0, a1] = side > 0 ? [W - 30, W + 12 + CAR_HANDLE_GRIP] : [-12 - CAR_HANDLE_GRIP, 30];
      const grip = frame.box("metal", a0, d - CAR_HANDLE_GRIP, a1, d1 + CAR_HANDLE_GRIP, z - CAR_HANDLE_GRIP, z1 + CAR_HANDLE_GRIP);
      leaf.grip = { footprint: grip.footprint, bottom: grip.bottom, top: grip.top };
    }
  }

  // The nose: slim lamps at its corners, running round onto the sides, a dark grille between them with two satin bars,
  // and a wide dark intake below with a satin lip.
  const nose = half(0) * c, tail = half(1) * c;
  /** A plate on the nose, `proud` mm out from it, and one on the tail. */
  const onNose = (material: Material, a0: number, a1: number, z0: number, z1: number, proud: number): Part => frame.box(material, a0, LAMP_GAP - proud, a1, LAMP_GAP + 1, z0, z1);
  const onTail = (material: Material, a0: number, a1: number, z0: number, z1: number, proud: number): Part => frame.box(material, a0, L - LAMP_GAP - 1, a1, L - LAMP_GAP + proud, z0, z1);
  const n0 = NOSE_BAND.from * H, n1 = NOSE_BAND.to * H;
  parts.push(onNose("dark", c - HEAD_INNER * nose, c + HEAD_INNER * nose, n0, n1, 3));
  for (const share of [0.22, 0.5, 0.78]) parts.push(onNose("trim", c - HEAD_INNER * nose + 12, c + HEAD_INNER * nose - 12, n0 + share * (n1 - n0) - 3, n0 + share * (n1 - n0) + 3, 6));
  parts.push(onNose("dark", c - 0.8 * nose, c + 0.8 * nose, 0.235 * H, 0.35 * H, 3));
  parts.push(onNose("trim", c - 0.8 * nose, c + 0.8 * nose, 0.29 * H, 0.297 * H, 5));
  parts.push(onNose("trim", c - 0.8 * nose, c + 0.8 * nose, 0.225 * H, 0.235 * H, 5));
  // The tail: tall dark lamps at its corners, each with a thin red light, a dark band joining them at the top, the number
  // plate, satin trim across the tailgate under it, the tailgate's shut line and a dark bumper with a satin lip.
  const z0 = TAIL_LAMP.from * H, z1 = TAIL_LAMP.to * H;
  for (const side of [1, -1] as const) {
    const across = (from: number, to: number, x: number): [number, number] => (side > 0 ? [c + from * x, c + to * x] : [c - to * x, c - from * x]);
    parts.push(onNose("tint", ...across(HEAD_INNER, 0.995, nose), n0, n1, 3), laid("tint", side, 0, 0.034, n0, n1, 2));
    parts.push(onNose("lens", ...across(HEAD_INNER + 0.02, 0.995, nose), n0 + 0.4 * (n1 - n0), n1 - 0.004 * H, 6));
    parts.push(laid("lens", side, 0, 0.026, n0 + 0.4 * (n1 - n0), n1 - 0.004 * H, 4));
    parts.push(onTail("tint", ...across(TAIL_LAMP.inner, 0.99, tail), z0, z1, 4));
    parts.push(laid("tint", side, 0.968, 1, z0, z1, 3));
    parts.push(onTail("brake", ...across(0.9, 0.945, tail), z0 + 0.012 * H, z1 - 0.012 * H, 7));
  }
  parts.push(onTail("tint", c - TAIL_LAMP.inner * tail, c + TAIL_LAMP.inner * tail, TAIL_LAMP.band * H, z1, 4));
  parts.push(onTail("dark", c - 0.99 * tail, c + 0.99 * tail, 0.318 * H, 0.318 * H + 5, 2));
  parts.push(onTail("trim", c - TAIL_LAMP.inner * tail, c + TAIL_LAMP.inner * tail, 0.37 * H, 0.38 * H, 4));
  parts.push(onTail("dark", c - 0.8 * tail, c + 0.8 * tail, 0.26 * H, 0.298 * H, 3));
  parts.push(onTail("trim", c - 0.8 * tail, c + 0.8 * tail, 0.253 * H, 0.262 * H, 5));
  {
    const plate = Math.min(520, 0.3 * W);
    parts.push(onTail("linen", c - plate / 2, c + plate / 2, 0.42 * H, 0.42 * H + plate * 0.21, 5));
  }

  // Mirrors at the foot of the windscreen, on a short arm out from the door, which they swing open with.
  const mirrorT = 0.325, mirrorD = dOf(mirrorT), mirrorZ = top(mirrorT) * H + 0.065 * H;
  for (const side of [1, -1] as const) {
    const leaf = leafAt(mirrorD, side)!;
    const a = side > 0 ? W + 18 : -18;
    const ra = Math.min(0.045 * W, 80), rz = 0.04 * H;
    // Narrow at its front, full at its back, where its glass faces the driver: a box with its corners cut.
    const sections = ([[0, 0.6], [0.008, 0.95], [0.022, 1]] as const).map(([d, scale]) => ({
      d: mirrorD + d * L,
      ring: ([[0.6, -1], [1, -0.55], [1, 0.55], [0.6, 1], [-0.6, 1], [-1, 0.55], [-1, -0.55], [-0.6, -1]] as const).map(([u, v]) => ({ a: a + u * ra * scale, z: mirrorZ + v * rz * scale }))
    }));
    leaf.parts.push(frame.loft("car", sections));
    const [a0, a1] = side > 0 ? [W - 0.06 * W, W - 40] : [40, 0.06 * W];
    leaf.parts.push(frame.box("dark", a0, mirrorD + 0.006 * L, a1, mirrorD + 0.018 * L, mirrorZ - 0.035 * H, mirrorZ - 0.005 * H));
  }

  // Wheels: a dark tyre, a bright rim standing a little proud of it round a dark dish, and slim spokes across the dish.
  // The spokes are cut in the plane of the wheel, so they are lofted in the car's frame turned a quarter: along its
  // length, then across it.
  const flat = new LocalFrame([frame.at(0, 0), frame.at(0, L), frame.at(W, L), frame.at(W, 0)], L, W, frame.floor);
  for (const axle of AXLES) {
    const d = dOf(axle);
    for (const side of [1, -1] as const) {
      const outer = side > 0 ? W - inset : inset;
      // A disc of radius `r` from `from` to `to` in from the tyre's outer face (negative: standing proud of it).
      const disc = (material: Material, r: number, from: number, to: number, segments: number): Part => {
        const p = outer - side * from, q = outer - side * to;
        return frame.box(material, Math.min(p, q), d - r, Math.max(p, q), d + r, R - r, R + r, { shape: "roller", segments });
      };
      parts.push(disc("dark", R, 0, tyre, 26));
      parts.push(disc("trim", 0.77 * R, -3, tyre * 0.2, 24));
      parts.push(disc("dark", 0.71 * R, -4, 0, 20));
      // Each spoke runs from the hub to the rim, narrowing on the way: round the wheel, out along one edge, back the other.
      const star: LocalRing = Array.from({ length: SPOKES }, (_, k) => {
        const angle = (2 * Math.PI * (k + 0.5)) / SPOKES;
        const at = (turn: number, r: number) => ({ a: d + r * R * Math.sin(angle + turn), z: R + r * R * Math.cos(angle + turn) });
        return [at(-0.26, 0.2), at(-0.055, 0.73), at(0.055, 0.73), at(0.26, 0.2)];
      }).flat();
      const [p, q] = [outer - side * 2, outer + side * 12].sort((m, n) => m - n) as [number, number];
      parts.push(flat.loft("trim", [{ d: p, ring: star }, { d: q, ring: star }]));
      parts.push(disc("dark", 0.1 * R, -15, 0, 12));
    }
  }

  // The cabin, seen when a door is open: a dark floor up to the rear wheels, a dashboard under the windscreen, two
  // seats in front and a bench behind, between the rear wheels' arches, and a steering wheel on the driver's side: the
  // left as the car faces forward, in the scene as the viewer draws it.
  const wall = SKIN + 2;
  const floor = 0.24 * H;
  const inner = notch + 20;
  parts.push(frame.box("dark", wall, Math.max(front, dOf(AXLES[0]!) + arch), W - wall, dOf(AXLES[1]!) - arch, bottom(0.5) * H, floor));
  parts.push(frame.box("dark", inner, front, W - inner, dOf(0.4), 0.33 * H, 0.58 * H));
  for (const side of [1, -1] as const) {
    const [a0, a1] = [c + side * 0.09 * W, c + side * 0.35 * W].sort((p, q) => p - q) as [number, number];
    parts.push(frame.box("soft", a0, dOf(0.46), a1, dOf(0.55), floor, 0.36 * H));
    parts.push(frame.box("soft", a0, dOf(0.53), a1, dOf(0.56), floor, 0.68 * H));
  }
  const benchBack = Math.min(back, dOf(0.775));
  parts.push(frame.box("soft", inner, benchBack - 0.12 * L, W - inner, benchBack - 0.02 * L, bottom(0.7) * H, 0.38 * H));
  parts.push(frame.box("soft", inner, benchBack - 0.035 * L, W - inner, benchBack, bottom(0.75) * H, 0.66 * H));
  const ahead = { x: frame.at(c, 0).x - frame.at(c, 100).x, y: frame.at(c, 0).y - frame.at(c, 100).y };
  const across = { x: frame.at(W, 0).x - frame.at(0, 0).x, y: frame.at(W, 0).y - frame.at(0, 0).y };
  const driver = -ahead.y * across.x + ahead.x * across.y > 0 ? 1 : -1;
  const wheel = c + driver * 0.21 * W, wheelR = Math.min(185, 0.11 * W), wheelZ = 0.6 * H;
  parts.push(frame.box("dark", wheel - wheelR, dOf(0.43), wheel + wheelR, dOf(0.43) + 35, wheelZ - wheelR, wheelZ + wheelR, { shape: "roller", segments: 16 }, true));

  // Each door turns on the upright at the front of its skin, its back swinging out from the car until it stands `reach`
  // out from the side: the open doors cover the floor the clearance keeps beside them.
  const doors = leaves.map((leaf): FurnitureDoor => {
    const a = c + leaf.side * half(tOf(leaf.from)) * c;
    const pivot = frame.at(a, leaf.from), behind = frame.at(a, leaf.to), out = frame.at(a + leaf.side * 100, leaf.from);
    const turn = (behind.x - pivot.x) * (out.y - pivot.y) - (behind.y - pivot.y) * (out.x - pivot.x);
    const open = Math.min(CAR_DOOR_WIDEST, Math.asin(Math.min(1, reach / (leaf.to - leaf.from))));
    const skin = leaf.parts[0]!;
    return { parts: leaf.parts, hinge: { pivot, angle: Math.sign(turn) * open }, grip: leaf.grip!, footprint: skin.footprint, bottom: skin.bottom, top: skin.top };
  });
  return { body: parts, doors };
}

/** How far a headlight's pool of light reaches across the floor at most, mm, and how much it spreads to each side. */
const BEAM_REACH = 2500;
const BEAM_SPREAD = 0.15;

/**
 * The pools of light the headlights throw on the floor ahead at night, one under each lamp, out to `clear` mm ahead of
 * the nose (the gap to its wall, its PADDING), at most BEAM_REACH. Each is four points, its first edge across the
 * nose, where the light is brightest, and widening a little to its far edge. None when the nose is at its wall.
 */
export function headlightPools(frame: LocalFrame, H: number, clear: number): Array<Array<{ x: number; y: number }>> {
  const reach = Math.min(clear, BEAM_REACH);
  if (reach < 200) return [];
  const { width: W } = frame;
  const c = W / 2;
  // The middle of a lamp, across from the car's middle.
  const across = ((HEAD_INNER + 1) / 2) * curve(BODY_HALF)(0) * c;
  const half = 0.37 * W;
  const spread = BEAM_SPREAD * reach;
  // From a little under the nose, so the pool meets the car without a line.
  const start = 0.02 * frame.depth;
  return [1, -1].map((side) => {
    const a = c + side * across;
    return [frame.at(a - half, start), frame.at(a + half, start), frame.at(a + half + spread, -reach), frame.at(a - half - spread, -reach)];
  });
}
