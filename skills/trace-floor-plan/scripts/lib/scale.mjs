// From pixels to millimetres. A picture's place is two lists, "x" and "y", each of one or two [pixel, millimetre] pairs: x runs
// right from the left outer face of the building, y runs up from its bottom outer face.
import { InputError } from "./runtime.mjs";

/** Turns a picture's pairs into functions: x(px), y(px) to mm, and back; perPx, how many mm a pixel is. */
export function placeOf(name, { x, y }) {
  const pairs = (list, axis) => {
    if (!Array.isArray(list) || !list.length || !list.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) throw new InputError(`picture ${name}: "${axis}" must be [pixel, millimetre] pairs, such as [[98,0],[1557,12400]].`);
    return list;
  };
  const xs = pairs(x, "x"), ys = pairs(y, "y");
  const slope = ([p, q]) => (q ? (q[1] - p[1]) / (q[0] - p[0]) : undefined);
  const kx = slope(xs) ?? -slope(ys), ky = slope(ys) ?? -slope(xs);
  if (!(kx > 0) || !(ky < 0)) throw new InputError(`picture ${name}: x must grow to the right and y must grow up the picture, so that the lower pixel has the lower y. Give two pairs for at least one of them.`);
  return {
    x: (px) => xs[0][1] + (px - xs[0][0]) * kx, y: (px) => ys[0][1] + (px - ys[0][0]) * ky,
    px: (mm) => xs[0][0] + (mm - xs[0][1]) / kx, py: (mm) => ys[0][0] + (mm - ys[0][1]) / ky,
    perPx: (kx - ky) / 2, uneven: Math.abs(kx / -ky - 1)
  };
}

/** Millimetres per pixel across and up the picture, from what the user knows: outer sizes, one length, or the rooms' areas. */
export function scaleOf(measured, { width, height, length, areas, door } = {}) {
  const [x0, y0, x1, y1] = measured.box, notes = [];
  let kx = width && width / (x1 - x0), ky = height && height / (y1 - y0);
  if (length) {
    const [a, b, c, d, mm] = length, px = Math.hypot(c - a, d - b);
    if (!(px > 10) || !(mm > 0)) throw new InputError("--length is x0,y0,x1,y1=mm: two points at least 10 pixels apart, and the millimetres between them.");
    if (Math.abs(c - a) > 5 * Math.abs(d - b)) kx ??= mm / px;
    else if (Math.abs(d - b) > 5 * Math.abs(c - a)) ky ??= mm / px;
    else kx ??= mm / px;
  }
  const known = Object.entries(areas ?? {}).map(([id, area]) => {
    const room = measured.rooms.find((r) => r.id === id);
    if (!room) throw new InputError(`--areas: there is no room ${id}; the rooms are ${measured.rooms.map((r) => r.id).join(", ")}.`);
    return { id, area, k: Math.sqrt((area * 1e6) / room.area) };
  });
  if (known.length) {
    const ks = known.map(({ k }) => k).sort((a, b) => a - b), k = ks[Math.floor(ks.length / 2)];
    if (!kx && !ky) kx = ky = k;
    const off = known.filter((room) => Math.abs(room.k / Math.sqrt((kx ?? ky) * (ky ?? kx)) - 1) > 0.025);
    for (const room of off) notes.push(`${room.id}: its printed ${room.area} m² does not fit the scale; it measures ${((measured.rooms.find((r) => r.id === room.id).area * (kx ?? ky) * (ky ?? kx)) / 1e6).toFixed(2)} m². A wall was read wrongly, or the area counts something else.`);
  }
  if (!kx && !ky) {
    if (!door && measured.gaps.filter((g) => g.kind === "door").length < 2) throw new InputError("no scale: give --width or --height (outer face to outer face, in mm), --length x0,y0,x1,y1=mm, or --areas R1=12.4,R2=9.8.");
    kx = ky = (door ?? 900) / measured.door;
    notes.push(`The scale is a guess: ordinary doors were taken to be ${door ?? 900} mm wide. Every size may be 10% out. Give --width, --length or --areas when any size is known.`);
  }
  kx ??= ky; ky ??= kx;
  if (Math.abs(kx / ky - 1) > 0.02) notes.push(`Across, a pixel is ${kx.toFixed(2)} mm, and up the picture ${ky.toFixed(2)} mm. They should agree within 2%, unless the picture is stretched: check what each size spans.`);
  return { kx, ky, notes };
}
