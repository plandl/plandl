import { CAR_DOOR_SPAN, FURNITURE_CLEARANCES, type Point } from "@plandl/core/internal";
import type { LocalFrame, LocalRing } from "./furniture.js";
import type { Material, Part } from "./scene.js";

// A CAR in 3D: a family hatchback seen from outside, built in its piece's frame with the nose at d = 0 against its wall.
// Every length is a share of its WIDTH (W, mirrors not counted), its DEPTH (L, its length) or its standard height (H),
// so a 1.7m small car and a 5m large one are the same car drawn to their sizes, and it stays inside its footprint but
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

/** The body's side view as shares of H: the top of the bonnet, the waist and the boot; and its underside. */
const BODY_TOP: ReadonlyArray<readonly [number, number]> = [
  [0, 0.47], [0.015, 0.52], [0.04, 0.545], [0.09, 0.56], [0.2, 0.585], [0.3, 0.615], [0.32, 0.62], [0.6, 0.635],
  [0.88, 0.655], [0.93, 0.655], [0.965, 0.635], [0.99, 0.6], [1, 0.56]
];
const BODY_BOTTOM: ReadonlyArray<readonly [number, number]> = [[0, 0.24], [0.015, 0.17], [0.05, 0.125], [0.95, 0.125], [0.985, 0.17], [1, 0.25]];
/** The body's half width, as a share of W / 2: rounded in at the nose and the tail. */
const BODY_HALF: ReadonlyArray<readonly [number, number]> = [[0, 0.86], [0.015, 0.93], [0.045, 0.975], [0.1, 1], [0.92, 1], [0.965, 0.975], [0.99, 0.94], [1, 0.9]];
/** The glasshouse's top as a share of H: up the windscreen, along the roof and down the rear window. */
const GLASS_TOP: ReadonlyArray<readonly [number, number]> = [
  [0.305, 0.625], [0.35, 0.73], [0.4, 0.84], [0.44, 0.91], [0.48, 0.95], [0.53, 0.97], [0.62, 0.975], [0.71, 0.968],
  [0.78, 0.945], [0.82, 0.905], [0.86, 0.81], [0.89, 0.71], [0.905, 0.665]
];
/** The axles, as shares of the length from the nose. */
const AXLES = [0.2, 0.8];
/** Where the windscreen meets the roof, the roof the rear window, and the B pillar between the doors. */
const ROOF = { from: 0.475, to: 0.795 };
const A_PILLAR = { from: 0.31, to: 0.48 };
const B_PILLAR = { from: 0.51, to: 0.53 };
const C_PILLAR = { from: 0.765, to: 0.905 };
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
/** A headlight's outline: shares across from the middle towards the side, and down from the top by its corner's radius. */
const HEAD_SHAPE = [[0.45, 0.8], [1, 0.75], [1, 0.05], [0.5, 0.25]] as const;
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

/** An oval ring round (a, z), in `count` points. */
function oval(a: number, z: number, ra: number, rz: number, count = 10): LocalRing {
  return Array.from({ length: count }, (_, k) => {
    const angle = (2 * Math.PI * k) / count;
    return { a: a + ra * Math.cos(angle), z: z + rz * Math.sin(angle) };
  });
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
  const top = curve(BODY_TOP), bottom = curve(BODY_BOTTOM), half = curve(BODY_HALF), glassTop = curve(GLASS_TOP);
  const length = L - 2 * LAMP_GAP;
  const dOf = (t: number): number => LAMP_GAP + t * length;
  const tOf = (d: number): number => (d - LAMP_GAP) / length;
  // Wheels: round whatever the car's proportions, a little in from its sides, under arches a little larger.
  const R = Math.min(0.225 * H, 0.07 * L, 0.2 * W);
  const tyre = Math.min(0.12 * W, 0.7 * R);
  const inset = 0.014 * W;
  const arch = R * 1.14;
  const notch = tyre + inset + 0.03 * W;
  const crown = 0.012 * H;
  const archTop = (d: number, floor: number): number => {
    let z = floor;
    for (const axle of AXLES) {
      const off = Math.abs(d - dOf(axle));
      if (off <= arch) z = Math.max(z, R + Math.sqrt(arch * arch - off * off));
    }
    return z;
  };

  // The body: below the windows, nose to tail. Each section a rounded box, with a notch cut from its lower corners
  // where it passes over a wheel, so the arches are open.
  const bodyRing = (d: number): LocalRing => {
    const t = tOf(d);
    const x = half(t) * c, zb = bottom(t) * H, zt = top(t) * H;
    const rt = Math.min(0.1 * H, (zt - zb) * 0.45, x * 0.4);
    const za = Math.min(archTop(d, zb), zt - rt - 0.03 * H);
    const shoulder = za + 0.5 * (zt - rt - za);
    const arc = (side: 1 | -1) => [0, 1, 2, 3].map((k) => {
      const angle = (Math.PI / 6) * k;
      const cos = Math.cos(angle) * side, sin = Math.sin(angle);
      return { a: c + side * (x - rt) + rt * cos, z: zt - rt + rt * sin };
    });
    return [
      { a: c - x + notch, z: zb }, { a: c + x - notch, z: zb }, { a: c + x - notch, z: za }, { a: c + x * 0.99, z: za },
      { a: c + x, z: shoulder }, ...arc(1), { a: c, z: zt + crown }, ...arc(-1).reverse(),
      { a: c - x, z: shoulder }, { a: c - x * 0.99, z: za }, { a: c - x + notch, z: za }
    ];
  };
  const stations = new Set<number>(BODY_TOP.concat(BODY_BOTTOM, BODY_HALF).map(([t]) => Math.round(dOf(t))));
  const archStations: number[][] = [];
  for (const axle of AXLES) {
    const centre = dOf(axle);
    const here: number[] = [];
    for (let k = 0; k <= 8; k += 1) here.push(centre - arch * Math.cos((Math.PI * k) / 8));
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
  // wheel's arch is cut round it. Body ring points: 3 and 15 the foot of each side, 8 and 10 the top of each shoulder.
  const cowl = dOf(GLASS_TOP[0]![0] + 0.015);
  const parts: Part[] = [
    loftOf("car", span(bodyStations[0]!, front), bodyRing),
    loftOf("car", span(back, bodyStations[bodyStations.length - 1]!), bodyRing),
    loftOf("car", span(front, back), (d) => band(bodyRing(d), 15, 3, 0, SKIN)),
    ...(cowl > front ? [loftOf("car", span(front, cowl), (d) => band(bodyRing(d), 8, 10, 0, SKIN))] : [])
  ];
  // The doors, front and rear on each side, each its skin.
  const leaves = ([[front, middle], [middle, back]] as const).flatMap(([from, to]) => ([1, -1] as const).map((side) => ({ from, to, side, parts: [] as Part[], grip: undefined as FurnitureDoor["grip"] | undefined })));
  const leafAt = (d: number, side: 1 | -1) => leaves.find((leaf) => leaf.side === side && d >= leaf.from - 0.5 && d < leaf.to - 0.5);
  for (const leaf of leaves) {
    const [first, last] = leaf.side > 0 ? [3, 8] : [10, 15];
    const ds = span(leaf.from, leaf.to);
    leaf.parts.push(loftOf("car", ds, (d) => band(bodyRing(d), first, last, 0, SKIN)));
  }
  // The B pillar below the windows, inside the doors, seen when one of them is open.
  for (const [first, last] of [[3, 8], [10, 15]] as const) {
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

  // The glasshouse: tinted glass narrower than the body and leaning in to the roof, with the roof panel and the
  // pillars in the body's colour laid over it.
  const belt = 0.62 * H;
  const sideAt = (z: number): number => c * (0.905 + (0.72 - 0.905) * (z - belt) / (H - belt));
  const glassRing = (t: number): LocalRing => {
    const zb = top(t) * H - 0.04 * H, zt = glassTop(t) * H;
    const rr = Math.min(0.07 * H, (zt - zb) * 0.45);
    const corner = sideAt(zt - rr);
    const arc = (side: 1 | -1) => [0, 1, 2, 3].map((k) => {
      const angle = (Math.PI / 6) * k;
      return { a: c + side * (corner - rr + rr * Math.cos(angle)), z: zt - rr + rr * Math.sin(angle) };
    });
    return [{ a: c - sideAt(zb), z: zb }, { a: c + sideAt(zb), z: zb }, ...arc(1), { a: c, z: zt + crown * 0.8 }, ...arc(-1).reverse()];
  };
  const glassStations = (from: number, to: number): number[] => [from, ...GLASS_TOP.map(([t]) => t).filter((t) => t > from + 0.002 && t < to - 0.002), to];
  const glassFrom = GLASS_TOP[0]![0], glassTo = GLASS_TOP[GLASS_TOP.length - 1]![0];
  // Glass ring points: 0 and 1 the bottom corners, 2-5 the right roof corner, 6 the crown, 7-10 the left roof corner.
  // The windscreen, the roof and the rear window stay; each side window goes with its door.
  parts.push(frame.loft("tint", glassStations(glassFrom, glassTo).map((t) => ({ d: dOf(t), ring: band(glassRing(t), 2, 10, 3, 3) }))));
  for (const leaf of leaves) {
    const [first, last] = leaf.side > 0 ? [1, 2] : [10, 0];
    const from = Math.max(glassFrom, tOf(leaf.from)), to = Math.min(glassTo, tOf(leaf.to));
    leaf.parts.push(frame.loft("tint", glassStations(from, to).map((t) => ({ d: dOf(t), ring: band(glassRing(t), first, last, 3, 3) }))));
  }
  // Behind the rear doors, under the C pillar, the side windows stay.
  if (tOf(back) < glassTo) {
    for (const [first, last] of [[1, 2], [10, 0]] as const) {
      parts.push(frame.loft("tint", glassStations(tOf(back), glassTo).map((t) => ({ d: dOf(t), ring: band(glassRing(t), first, last, 3, 3) }))));
    }
  }
  const over = (span: { from: number; to: number }, first: number, last: number, before: number, after: number, lift = 7): Part =>
    frame.loft("car", glassStations(span.from, span.to).map((t) => ({ d: dOf(t), ring: strip(glassRing(t), first, last, before, after, lift) })));
  parts.push(over(ROOF, 2, 10, 40, 40));
  parts.push(over(A_PILLAR, 2, 4, 35, 25), over(A_PILLAR, 8, 10, 25, 35));
  for (const span of [B_PILLAR, C_PILLAR]) parts.push(over(span, 1, 4, 10, 25), over(span, 8, 0, 25, 10));

  // Shut lines round the doors, on the door behind each but the last, and their handles, each with the box round it
  // that a click takes hold of.
  for (const d of [front, middle, back]) {
    // Body ring points: 3 and 15 the foot of each side, 5 and 13 where it rounds over to the top.
    for (const [first, last, before, after, side] of [[3, 5, 1, 10, 1], [13, 15, 10, 1, -1]] as const) {
      const line = frame.loft("dark", [d, d + 5].map((at) => ({ d: at, ring: strip(bodyRing(at), first, last, before, after, 1.5) })));
      (leafAt(d, side)?.parts ?? parts).push(line);
    }
  }
  for (const end of [middle, back]) {
    const d = end - HANDLE_IN * L, z = 0.5 * H, d1 = d + 0.026 * L, z1 = z + 0.022 * H;
    for (const side of [1, -1] as const) {
      const leaf = leafAt(d, side)!;
      leaf.parts.push(side > 0 ? frame.box("metal", W - 2, d, W + 12, d1, z, z1) : frame.box("metal", -12, d, 2, d1, z, z1));
      const [a0, a1] = side > 0 ? [W - 30, W + 12 + CAR_HANDLE_GRIP] : [-12 - CAR_HANDLE_GRIP, 30];
      const grip = frame.box("metal", a0, d - CAR_HANDLE_GRIP, a1, d1 + CAR_HANDLE_GRIP, z - CAR_HANDLE_GRIP, z1 + CAR_HANDLE_GRIP);
      leaf.grip = { footprint: grip.footprint, bottom: grip.bottom, top: grip.top };
    }
  }

  // Lamps on the nose and the tail, each a lens bevelled back to the body, set inside the curve of its corner.
  // A lamp's outline: shares across from the middle towards the side, and down from just under the top by the corner's
  // radius, so it keeps inside the corner's curve at any size.
  const lamp = (t: number, side: 1 | -1, shape: ReadonlyArray<readonly [number, number]>): LocalRing => {
    const x = half(t) * c, zb = bottom(t) * H, zt = top(t) * H;
    const rt = Math.min(0.1 * H, (zt - zb) * 0.45, x * 0.4);
    return shape.map(([across, down]) => ({ a: c + side * across * (x - 0.32 * rt), z: zt - 0.45 * rt - down * rt }));
  };
  const TAIL = [[0.5, 0.95], [1, 1], [1, 0], [0.55, 0.1]] as const;
  /** The lens: its face at `face`, bevelled back by `bevel` to its full outline at `base`, on the body. */
  const lens = (ring: LocalRing, face: number, base: number, bevel: number): Array<{ d: number; ring: LocalRing }> => {
    const middle = ring.reduce((sum, p) => ({ a: sum.a + p.a / ring.length, z: sum.z + p.z / ring.length }), { a: 0, z: 0 });
    const shrunk = ring.map((p) => {
      const share = Math.max(0, 1 - bevel / (Math.hypot(p.a - middle.a, p.z - middle.z) || 1));
      return { a: middle.a + (p.a - middle.a) * share, z: middle.z + (p.z - middle.z) * share };
    });
    return [{ d: face, ring: shrunk }, { d: base, ring }];
  };
  for (const side of [1, -1] as const) {
    parts.push(frame.loft("lens", lens(lamp(0, side, HEAD_SHAPE), 2, LAMP_GAP + 1, 6)));
    parts.push(frame.loft("brake", lens(lamp(1, side, TAIL), L - 2, L - LAMP_GAP - 1, 6)));
  }
  // A dark grille between the headlights, and the number plate on the tail.
  {
    const t0 = 0, x = half(t0) * c, zb = bottom(t0) * H, zt = top(t0) * H;
    parts.push(frame.box("dark", c - 0.4 * x, 3, c + 0.4 * x, LAMP_GAP + 1, zb + 0.18 * (zt - zb), zb + 0.5 * (zt - zb), { shape: "rounded", radius: 6 }));
    const t1 = 1, zb1 = bottom(t1) * H, zt1 = top(t1) * H;
    const plate = Math.min(520, 0.32 * W);
    parts.push(frame.box("linen", c - plate / 2, L - LAMP_GAP - 1, c + plate / 2, L - 3, zb1 + 0.3 * (zt1 - zb1), zb1 + 0.3 * (zt1 - zb1) + plate * 0.21));
  }

  // Mirrors at the foot of each A pillar, on a short arm out from the door, which they swing open with.
  const mirrorT = 0.335, mirrorD = dOf(mirrorT), mirrorZ = top(mirrorT) * H + 0.075 * H;
  for (const side of [1, -1] as const) {
    const leaf = leafAt(mirrorD, side)!;
    const a = side > 0 ? W + 20 : -20;
    // Narrow at its front, full at its back, where its glass faces the driver.
    const sections = ([[0, 0.55], [0.0095, 1], [0.023, 0.92]] as const).map(([d, scale]) => {
      return { d: mirrorD + d * L, ring: oval(a, mirrorZ, Math.min(0.042 * W, 75) * scale, 0.04 * H * scale) };
    });
    leaf.parts.push(frame.loft("car", sections));
    const [a0, a1] = side > 0 ? [W - 0.06 * W, W - 40] : [40, 0.06 * W];
    leaf.parts.push(frame.box("dark", a0, mirrorD + 0.006 * L, a1, mirrorD + 0.018 * L, mirrorZ - 0.025 * H, mirrorZ - 0.005 * H));
  }

  // Wheels: a dark tyre, a lighter rim standing a little proud of it with a dark dish inside, and a hub.
  for (const axle of AXLES) {
    const d = dOf(axle);
    for (const side of [1, -1] as const) {
      const outer = side > 0 ? W - inset : inset;
      // A disc of radius `r` from `from` to `to` in from the tyre's outer face (negative: standing proud of it).
      const disc = (material: Material, r: number, from: number, to: number, segments: number): Part => {
        const p = outer - side * from, q = outer - side * to;
        return frame.box(material, Math.min(p, q), d - r, Math.max(p, q), d + r, R - r, R + r, { shape: "roller", segments });
      };
      parts.push(disc("dark", R, 0, tyre, 28));
      parts.push(disc("metal", 0.66 * R, -4, tyre * 0.35, 24));
      parts.push(disc("dark", 0.46 * R, -6, 0, 20));
      parts.push(disc("metal", 0.15 * R, -10, 0, 12));
    }
  }

  // The cabin, seen when a door is open: a dark floor up to the rear wheels, a dashboard under the windscreen, two
  // seats in front and a bench behind, between the rear wheels' arches, and a steering wheel on the driver's side: the
  // left as the car faces forward, in the scene as the viewer draws it.
  const wall = SKIN + 2;
  const floor = 0.24 * H;
  const inner = notch + 20;
  parts.push(frame.box("dark", wall, Math.max(front, dOf(AXLES[0]!) + arch), W - wall, dOf(AXLES[1]!) - arch, bottom(0.5) * H, floor));
  parts.push(frame.box("dark", inner, front, W - inner, dOf(0.4), 0.33 * H, 0.56 * H));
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
  const x = curve(BODY_HALF)(0) * c, zb = curve(BODY_BOTTOM)(0) * H, zt = curve(BODY_TOP)(0) * H;
  const rt = Math.min(0.1 * H, (zt - zb) * 0.45, x * 0.4);
  // The middle of a lamp, across from the car's middle, as its outline in car() puts it.
  const across = (HEAD_SHAPE.reduce((sum, [share]) => sum + share, 0) / HEAD_SHAPE.length) * (x - 0.32 * rt);
  const half = 0.42 * W;
  const spread = BEAM_SPREAD * reach;
  // From a little under the nose, so the pool meets the car without a line.
  const start = 0.02 * frame.depth;
  return [1, -1].map((side) => {
    const a = c + side * across;
    return [frame.at(a - half, start), frame.at(a + half, start), frame.at(a + half + spread, -reach), frame.at(a - half - spread, -reach)];
  });
}
