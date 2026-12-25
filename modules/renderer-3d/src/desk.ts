import type { Point } from "@plandl/core";
import type { LocalPoint } from "@plandl/core/geometry";
import type { LocalFrame } from "./furniture.js";
import { hash } from "./mesh.js";
import type { Form, Material, Part } from "./scene.js";

// A desk to work at, in 3D only: the office chair in front of it, and the laptop and stationery on its top. A plan
// says nothing about any of them. The chair keeps to the square the desk's chair always took, and what lies on the
// top is laid out from the desk's own size and place, so a plan looks the same every time.

/** An outline across a piece, in its frame: `d` from its back, `z` up from its floor. */
type Profile = ReadonlyArray<{ d: number; z: number }>;

const ROUND: Form = { shape: "round" };

/** A skin through outlines at places along `a`, as LocalFrame.loft is through outlines along `d`. */
function skin(frame: LocalFrame, material: Material, sections: ReadonlyArray<{ a: number; ring: Profile }>): Part {
  const as = sections.map((section) => section.a);
  const ds = sections.flatMap((section) => section.ring.map((point) => point.d));
  const zs = sections.flatMap((section) => section.ring.map((point) => point.z));
  const [a0, a1, d0, d1, z0, z1] = [Math.min(...as), Math.max(...as), Math.min(...ds), Math.max(...ds), Math.min(...zs), Math.max(...zs)];
  const form: Form = {
    shape: "loft",
    sections: sections.map((section) => ({ v: (section.a - a0) / (a1 - a0), ring: section.ring.map((point) => [(point.d - d0) / (d1 - d0), (point.z - z0) / (z1 - z0)] as [number, number]) }))
  };
  return frame.box(material, a0, d0, a1, d1, z0, z1, form, true);
}

/** One outline carried straight from a0 to a1: a slab that leans, a bent bar. */
const extruded = (frame: LocalFrame, material: Material, a0: number, a1: number, ring: Profile): Part => skin(frame, material, [{ a: a0, ring }, { a: a1, ring }]);

/** The top of an office chair's back, mm. */
export const OFFICE_CHAIR_BACK = 920;
/** Half the width of what an office chair has under the desk's top, its seat, mm: a desk leaves that free of legs and drawers. */
export const OFFICE_CHAIR_KNEES = 180;
/** An office chair's castors: how far out they stand, their radius and their width, mm. */
const CASTOR = { out: 188, radius: 26, width: 34 } as const;

/**
 * An office chair with its seat at `seat`, in a square frame of its own whose back edge, d = 0, is under the desk and
 * whose front edge is behind the sitter: a five-star base on castors, a gas column, a padded seat, a back curved round
 * the sitter and leaning away, and armrests, which stand clear of the desk's edge.
 */
export function officeChair(frame: LocalFrame, seat: number): Part[] {
  const size = frame.width;
  const c = size / 2;
  const [s0, s1] = [c - OFFICE_CHAIR_KNEES, c + OFFICE_CHAIR_KNEES];
  const parts: Part[] = [];
  for (let k = 0; k < 5; k += 1) {
    // One leg points straight back, so two stand under the desk and none in the way of the feet between them.
    const angle = Math.PI / 2 + (2 * Math.PI * k) / 5;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (out: number, side: number): LocalPoint => ({ a: c + out * cos - side * sin, d: c + out * sin + side * cos });
    const { out, radius, width } = CASTOR;
    parts.push(
      frame.polygon("dark", [at(18, -19), at(out + 8, -11), at(out + 8, 11), at(18, 19)], 2 * radius, 2 * radius + 26),
      frame.polygon("dark", [at(out - radius, -width / 2), at(out - radius, width / 2), at(out + radius, width / 2), at(out + radius, -width / 2)], 0, 2 * radius, { shape: "roller", segments: 10 })
    );
  }
  parts.push(
    frame.ellipse("dark", c, c, 36, 36, 44, 96, { shape: "round", taper: 0.8 }, 14),
    frame.ellipse("dark", c, c, 25, 25, 96, 230, ROUND, 12),
    frame.ellipse("metal", c, c, 14, 14, 230, seat - 76, ROUND, 12),
    // The tilt mechanism, the seat's pan and its cushion.
    frame.box("dark", c - 70, c - 85, c + 70, c + 95, seat - 78, seat - 58),
    frame.box("dark", s0 + 12, 24, s1 - 12, 370, seat - 60, seat - 44),
    frame.box("soft", s0, 12, s1, 382, seat - 46, seat + 12, { shape: "rounded", radius: 27 })
  );
  // The back: a pad in a shell, each a skin from side to side. Its sides come forward and round off at the corners.
  const steps = 6;
  const back = (material: Material, inner: number, outer: number, inset: number, heights: readonly number[]): Part => skin(frame, material, Array.from({ length: steps + 1 }, (_, k) => {
    // Closer together towards the sides, where it curves most.
    const t = Math.sin((Math.PI / 2) * ((2 * k) / steps - 1));
    const low = seat + 70 + inset + 46 * t ** 4;
    const high = OFFICE_CHAIR_BACK - inset - 70 * t ** 4;
    // Fullest at the small of the back, and leaning away above it.
    const line = (w: number): number => 386 - 52 * t * t - 12 * Math.sin(Math.PI * Math.min(1, w * 1.6)) + 20 * w * w;
    const thin = 1 - 0.45 * t * t;
    const side = (offset: number, w: number): { d: number; z: number } => ({ d: line(w) + offset * thin, z: low + (high - low) * w });
    return { a: c + (OFFICE_CHAIR_KNEES - inset) * t, ring: [...heights.map((w) => side(inner * (w === 0 || w === 1 ? 0.4 : 1), w)), ...[...heights].reverse().map((w) => side(outer, w))] };
  }));
  parts.push(back("soft", -26, 6, 9, [0, 0.12, 0.35, 0.65, 0.9, 1]), back("dark", 4, 18, 0, [0, 0.35, 0.7, 1]));
  // The bar that carries it, from under the seat up behind the shell.
  parts.push(extruded(frame, "dark", c - 24, c + 24, [
    { d: c + 60, z: seat - 76 }, { d: 424, z: seat - 76 }, { d: 432, z: seat - 66 }, { d: 432, z: seat + 200 }, { d: 398, z: seat + 200 }, { d: 412, z: seat - 58 }, { d: c + 60, z: seat - 58 }
  ]));
  for (const side of [-1, 1]) {
    const box = (from: number, to: number, d0: number, d1: number, z0: number, z1: number, form?: Form): Part => frame.box("dark", c + Math.min(side * from, side * to), d0, c + Math.max(side * from, side * to), d1, z0, z1, form);
    parts.push(box(60, 212, c - 5, c + 35, seat - 74, seat - 60), box(198, 212, c - 5, c + 35, seat - 60, seat + 190), box(186, 222, 122, 338, seat + 190, seat + 212));
  }
  return parts;
}

/** How far everything on a desk keeps from its edges and from each other, and from the wall behind it, where a window's board or a mirror may stand out, mm. */
const EDGE = 30;
const APART = 22;
const BEHIND = 45;

/** A laptop, open: its width, its base's depth and thickness, its lid's height and thickness, how far the lid leans back, radians, and the smallest it may be drawn, as a share of this. */
const LAPTOP = { width: 320, base: 220, thick: 15, lid: 208, lidThick: 7, lean: 0.33, smallest: 0.8 } as const;
/** The depth an open laptop takes, its lid leaning over behind its base. */
const LAPTOP_DEPTH = LAPTOP.base + LAPTOP.lid * Math.sin(LAPTOP.lean) + LAPTOP.lidThick;

/** An open laptop, `scale` of full size, its base's front edge at `front` and its middle at `a`, facing the chair. */
function laptop(frame: LocalFrame, a: number, front: number, z: number, scale: number): Part[] {
  const half = LAPTOP.width / 2 * scale;
  const hinge = front - LAPTOP.base * scale;
  const top = z + LAPTOP.thick * scale;
  const [sin, cos] = [Math.sin(LAPTOP.lean), Math.cos(LAPTOP.lean)];
  // A slab of the lid: `up` it from the hinge, `out` of it towards the chair.
  const slab = (material: Material, a0: number, a1: number, up0: number, up1: number, out0: number, out1: number): Part => {
    const at = (up: number, out: number): { d: number; z: number } => ({ d: hinge + (out * cos - up * sin) * scale, z: top + (up * cos + out * sin) * scale });
    return extruded(frame, material, a + a0 * half, a + a1 * half, [at(up0, out0), at(up1, out0), at(up1, out1), at(up0, out1)]);
  };
  const at = (share: number): number => hinge + LAPTOP.base * scale * share;
  return [
    frame.box("metal", a - half, hinge, a + half, front, z + 2, top),
    frame.box("dark", a - half * 0.88, at(0.1), a + half * 0.88, at(0.56), top, top + 1.5),
    frame.box("appliance", a - half * 0.32, at(0.63), a + half * 0.32, at(0.94), top, top + 1),
    slab("metal", -1, 1, 0, LAPTOP.lid, -LAPTOP.lidThick, 0),
    slab("tint", -0.965, 0.965, 10, LAPTOP.lid - 6, 0, 1.2),
    // What it shows: a page of a document, with a heading and a picture on it.
    slab("lacquer", -0.5, 0.5, 24, LAPTOP.lid - 20, 1.2, 1.8),
    slab("dark", -0.4, 0.12, LAPTOP.lid - 44, LAPTOP.lid - 34, 1.8, 2.2),
    slab("soft", -0.4, 0.4, 62, LAPTOP.lid - 58, 1.8, 2.2),
    slab("appliance", -0.4, 0.3, 38, 46, 1.8, 2.2)
  ];
}

/** What covers a book or a notebook comes in, all of them materials the furniture and the plants already use. */
const COVERS: readonly Material[] = ["dark", "potted", "flower", "pot"];

/** A closed book lying flat from (a0, d0) to (a1, d1): its pages between two covers. Its spine is along its a0 side. */
function book(frame: LocalFrame, cover: Material, a0: number, d0: number, a1: number, d1: number, z: number, thick: number): Part[] {
  return [
    frame.box("linen", a0 + 3, d0 + 4, a1 - 4, d1 - 4, z + 2, z + thick - 2),
    frame.box(cover, a0, d0, a1, d1, z, z + 2),
    frame.box(cover, a0, d0, a1, d1, z + thick - 2, z + thick),
    frame.box(cover, a0, d0, a0 + 3, d1, z + 2, z + thick - 2)
  ];
}

/** A notebook and the pen lying on it. */
const NOTEBOOK = { width: 148, depth: 210, height: 24 } as const;
function notebook(frame: LocalFrame, a: number, d: number, z: number, cover: Material): Part[] {
  const [mid, front] = [a + NOTEBOOK.width * 0.62, d + NOTEBOOK.depth * 0.82];
  return [
    ...book(frame, cover, a, d, a + NOTEBOOK.width, d + NOTEBOOK.depth, z, 14),
    frame.box("metal", mid - 5, front - 128, mid + 5, front, z + 14, z + NOTEBOOK.height, { shape: "roller", segments: 8 }, true)
  ];
}

/** A pen pot with pencils, a pen and a ruler standing in it. */
const PEN_POT = { width: 84, height: 180 } as const;
function penPot(frame: LocalFrame, a: number, d: number, z: number): Part[] {
  const r = PEN_POT.width / 2;
  const [ca, cd] = [a + r, d + r];
  const upright = (material: Material, da: number, dd: number, height: number): Part => frame.ellipse(material, ca + da, cd + dd, 4.5, 4.5, z + 90, z + height, ROUND, 6);
  return [
    frame.ellipse("pot", ca, cd, r - 4, r - 4, z, z + 96, ROUND, 18),
    frame.ellipse("dark", ca, cd, r - 9, r - 9, z + 96, z + 97, ROUND, 18),
    upright("flower-eye", -16, 6, 172), upright("flower-eye", 14, 14, 158), upright("dark", 4, -18, 150), upright("flower", -6, -4, 164),
    frame.box("metal", ca + 10, cd - 8, ca + 13, cd + 10, z + 90, z + PEN_POT.height)
  ];
}

/** Books lying in a stack, the largest at the bottom, each a little out of line with the one under it. */
const BOOKS = { long: 235, short: 165, height: 90 } as const;
function books(frame: LocalFrame, a: number, d: number, width: number, depth: number, z: number, seed: number, first: number): Part[] {
  const count = hash(seed, 89) < 0.5 ? 2 : 3;
  const parts: Part[] = [];
  let from = z;
  for (let k = 0; k < count; k += 1) {
    const thick = 20 + Math.round(9 * hash(seed, k, 101));
    const [da, dd] = [k * (4 + 10 * hash(seed, k, 103)), k * (4 + 8 * hash(seed, k, 107))];
    parts.push(...book(frame, COVERS[(first + k) % COVERS.length]!, a + da, d + dd, a + width - k * 16 + da * 0.4, d + depth - k * 12 + dd * 0.4, from, thick));
    from += thick;
  }
  return parts;
}

/** A desk lamp: a round foot, a post, and an arm reaching `reach` along the desk, towards `way`, with its shade at the end. */
const LAMP = { foot: 130, least: 230, most: 340, height: 420 } as const;
function deskLamp(frame: LocalFrame, a: number, d: number, reach: number, way: number, z: number): Part[] {
  const r = LAMP.foot / 2;
  const shade = 58;
  const cd = d + r;
  const post = way > 0 ? a + r : a + reach - r;
  const head = way > 0 ? a + reach - shade : a + shade;
  // The arm rises from the post's top to over the shade.
  const [low, high] = [z + 340, z + LAMP.height - 6];
  const arm = [{ a: post, z: low - 8 }, { a: head, z: high - 12 }, { a: head, z: high }, { a: post, z: low + 6 }];
  return [
    frame.ellipse("dark", post, cd, r, r, z, z + 14, { shape: "round", taper: 0.92 }, 20),
    frame.ellipse("metal", post, cd, 7, 7, z + 14, low + 6, ROUND, 8),
    frame.loft("metal", [{ d: cd - 6, ring: arm }, { d: cd + 6, ring: arm }]),
    frame.ellipse("dark", head, cd, shade, shade, z + 320, high, { shape: "round", taper: 0.45 }, 18),
    frame.ellipse("linen", head, cd, shade - 14, shade - 14, z + 317, z + 320, ROUND, 14)
  ];
}

/**
 * What lies on a desk's top, `H` up: an open laptop in front of the chair, a notebook with a pen beside it, a pen pot,
 * a few books and a lamp, in that order while there is room. Each keeps EDGE inside the top, BEHIND from its back and
 * APART from the others, by the box round all of it, and none reaches over `headroom`, what is over that point (a stair
 * the desk stands under). `seed`, from the plan, says which side is which and the books' covers.
 */
export function deskThings(frame: LocalFrame, H: number, seed: number, headroom: (point: Point) => number): Part[] {
  const { width: W, depth: D } = frame;
  const parts: Part[] = [];
  const taken: Array<{ a0: number; a1: number; d0: number; d1: number }> = [];
  const place = (width: number, depth: number, height: number, spots: ReadonlyArray<readonly [number, number]>, draw: (a: number, d: number) => Part[]): boolean => {
    for (const [a, d] of spots) {
      const [a1, d1] = [a + width, d + depth];
      if (a < EDGE - 1e-6 || d < BEHIND - 1e-6 || a1 > W - EDGE + 1e-6 || d1 > D - EDGE + 1e-6) continue;
      if (taken.some((other) => a < other.a1 + APART && a1 > other.a0 - APART && d < other.d1 + APART && d1 > other.d0 - APART)) continue;
      if ([[a, d], [a1, d], [a1, d1], [a, d1]].some(([x, y]) => headroom(frame.at(x!, y!)) < H + height)) continue;
      taken.push({ a0: a, a1, d0: d, d1 });
      parts.push(...draw(a, d));
      return true;
    }
    return false;
  };
  const scale = Math.min(1, (W - 2 * EDGE) / LAPTOP.width, (D - EDGE - BEHIND) / LAPTOP_DEPTH);
  if (scale < LAPTOP.smallest) return parts;
  const [wide, deep] = [LAPTOP.width * scale, LAPTOP_DEPTH * scale];
  // The front edge of what is used from the chair: a hand's breadth in, less on a shallow desk.
  const front = D - Math.max(EDGE, Math.min(70, D - BEHIND - deep));
  place(wide, deep, LAPTOP.lid * scale + LAPTOP.thick, [[(W - wide) / 2, front - deep]], (a) => laptop(frame, a + wide / 2, front, H, scale));

  // The writing side, with the notebook and the books behind it, and the lamp's side, with the pen pot in front of it.
  const writing = hash(seed, 79) < 0.5 ? -1 : 1;
  // The books' covers run on from this one, and the notebook's is the one a stack of three leaves out.
  const first = Math.floor(hash(seed, 97) * COVERS.length);
  const beside = (side: number, width: number): number => side < 0 ? (W - wide) / 2 - APART - 8 - width : (W + wide) / 2 + APART + 8;
  const outer = (side: number, width: number): number => side < 0 ? EDGE + 12 : W - EDGE - 12 - width;
  place(NOTEBOOK.width, NOTEBOOK.depth, NOTEBOOK.height, [writing, -writing].map((side) => [beside(side, NOTEBOOK.width), front - NOTEBOOK.depth] as const), (a, d) => notebook(frame, a, d, H, COVERS[(first + 3) % COVERS.length]!));
  const pot = PEN_POT.width;
  place(pot, pot, PEN_POT.height, [
    [outer(-writing, pot), BEHIND + LAMP.foot + APART + 10], [outer(-writing, pot), BEHIND], [outer(writing, pot), BEHIND], [EDGE, BEHIND], [W - EDGE - pot, BEHIND]
  ], (a, d) => penPot(frame, a, d, H));
  const flat = place(BOOKS.long, BOOKS.short, BOOKS.height, [[outer(writing, BOOKS.long), BEHIND]], (a, d) => books(frame, a, d, BOOKS.long, BOOKS.short, H, seed, first));
  if (!flat) place(BOOKS.short, BOOKS.long, BOOKS.height, [[outer(writing, BOOKS.short), BEHIND]], (a, d) => books(frame, a, d, BOOKS.short, BOOKS.long, H, seed, first));
  const reach = Math.min(LAMP.most, (W - wide) / 2 - EDGE - APART - 1);
  if (reach >= LAMP.least) place(reach, LAMP.foot, LAMP.height, [[-writing < 0 ? EDGE : W - EDGE - reach, BEHIND]], (a, d) => deskLamp(frame, a, d, reach, writing, H));
  return parts;
}
