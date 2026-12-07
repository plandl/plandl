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
const B_PILLAR = { from: 0.553, to: 0.573 };
const C_PILLAR = { from: 0.765, to: 0.905 };
/** The door shut lines, and the door handles. */
const SEAMS = [0.3, 0.563, 0.79];
const HANDLES = [0.5, 0.745];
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

/** An oval ring round (a, z), in `count` points. */
function oval(a: number, z: number, ra: number, rz: number, count = 10): LocalRing {
  return Array.from({ length: count }, (_, k) => {
    const angle = (2 * Math.PI * k) / count;
    return { a: a + ra * Math.cos(angle), z: z + rz * Math.sin(angle) };
  });
}

export function car(frame: LocalFrame, H: number): Part[] {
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
  const parts: Part[] = [frame.loft("car", bodyStations.map((d) => ({ d, ring: bodyRing(d) })))];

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
  parts.push(frame.loft("tint", glassStations(glassFrom, glassTo).map((t) => ({ d: dOf(t), ring: glassRing(t) }))));
  const over = (span: { from: number; to: number }, first: number, last: number, before: number, after: number, lift = 7): Part =>
    frame.loft("car", glassStations(span.from, span.to).map((t) => ({ d: dOf(t), ring: strip(glassRing(t), first, last, before, after, lift) })));
  // Ring points: 0 and 1 the bottom corners, 2-5 the right roof corner, 6 the crown, 7-10 the left roof corner.
  parts.push(over(ROOF, 2, 10, 40, 40));
  parts.push(over(A_PILLAR, 2, 4, 35, 25), over(A_PILLAR, 8, 10, 25, 35));
  for (const span of [B_PILLAR, C_PILLAR]) parts.push(over(span, 1, 4, 10, 25), over(span, 8, 0, 25, 10));

  // Shut lines round the doors, and their handles.
  for (const t of SEAMS) {
    const d = dOf(t);
    // Body ring points: 3 and 15 the foot of each side, 5 and 13 where it rounds over to the top.
    for (const [first, last, before, after] of [[3, 5, 1, 10], [13, 15, 10, 1]] as const) {
      parts.push(frame.loft("dark", [d, d + 5].map((at) => ({ d: at, ring: strip(bodyRing(at), first, last, before, after, 1.5) }))));
    }
  }
  for (const t of HANDLES) {
    const d = dOf(t), z = 0.5 * H;
    parts.push(frame.box("metal", W - 2, d, W + 12, d + 0.026 * L, z, z + 0.022 * H));
    parts.push(frame.box("metal", -12, d, 2, d + 0.026 * L, z, z + 0.022 * H));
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

  // Mirrors at the foot of each A pillar, on a short arm out from the door.
  const mirrorT = 0.335, mirrorD = dOf(mirrorT), mirrorZ = top(mirrorT) * H + 0.075 * H;
  for (const side of [1, -1] as const) {
    const a = side > 0 ? W + 20 : -20;
    // Narrow at its front, full at its back, where its glass faces the driver.
    const sections = ([[0, 0.55], [0.0095, 1], [0.023, 0.92]] as const).map(([d, scale]) => {
      return { d: mirrorD + d * L, ring: oval(a, mirrorZ, Math.min(0.042 * W, 75) * scale, 0.04 * H * scale) };
    });
    parts.push(frame.loft("car", sections));
    const [a0, a1] = side > 0 ? [W - 0.06 * W, W - 40] : [40, 0.06 * W];
    parts.push(frame.box("dark", a0, mirrorD + 0.006 * L, a1, mirrorD + 0.018 * L, mirrorZ - 0.025 * H, mirrorZ - 0.005 * H));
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
  return parts;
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
