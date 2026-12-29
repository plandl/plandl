// Lays a finished plan over the picture it was traced from, and says in numbers where the two differ.
import { draw, escape, piece } from "./picture.mjs";

const bounds = (points) => { const xs = points.map((p) => p.x), ys = points.map((p) => p.y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

/** The box of a wall. Its interiorSide is told from its start to its end: LEFT of one that runs right is above it. */
function wallBox(w) {
  const [x0, y0, x1, y1] = bounds([w.start, w.end]), level = y0 === y1;
  if (x0 !== x1 && !level) return undefined;
  const forward = level ? w.end.x > w.start.x : w.end.y > w.start.y;
  const inner = w.interiorSide && w.inside !== undefined ? ((w.interiorSide === "LEFT") === forward ? 1 : -1) * (level ? 1 : -1) : 0;
  const t = w.thickness / 2, [low, high] = inner === 0 ? [t, t] : inner > 0 ? [w.outside, w.inside] : [w.inside, w.outside], reach = Math.min(t, 50);
  return level ? [x0 - reach, y0 - low, x1 + reach, y0 + high] : [x0 - low, y0 - reach, x0 + high, y1 + reach];
}

/** The boxes of a storey's walls, and the squares where two outer walls meet at a corner. */
function wallBoxes(walls) {
  const boxes = walls.map(wallBox).filter(Boolean), outer = walls.filter((w) => w.interiorSide && w.inside !== undefined && wallBox(w));
  for (const a of outer.filter((w) => w.start.y === w.end.y)) for (const b of outer.filter((w) => w.start.x === w.end.x)) {
    if (![a.start, a.end].some((p) => [b.start, b.end].some((q) => p.x === q.x && p.y === q.y))) continue;
    const { x } = b.start, { y } = a.start, [, y0, , y1] = wallBox(a), [x0, , x1] = wallBox(b);
    boxes.push([x - x0 > x1 - x ? x0 : x, y - y0 > y1 - y ? y0 : y, x - x0 > x1 - x ? x : x1, y - y0 > y1 - y ? y : y1]);
  }
  return boxes;
}

/**
 * Compares one storey, already resolved, with its picture. `toPx` turns the plan's millimetres into pixels, `lines` are the
 * walls measured. Returns the walls that agree, the places that do not, and the gaps with nothing in them.
 */
export function compare(storey, measured, toPx, perPx, { openingOutline }) {
  const { width: W, height: H } = measured, plan = new Uint8Array(W * H), seen = new Uint8Array(W * H);
  const fill = (mask, [x0, y0, x1, y1], v) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) mask[y * W + x] = v; };
  const box = ([x0, y0, x1, y1]) => { const [a, b] = toPx(x0, y1), [c, d] = toPx(x1, y0); return [a, b, c, d]; };
  const slanted = storey.walls.some((w) => !wallBox(w));
  for (const b of wallBoxes(storey.walls)) fill(plan, box(b), 1);
  for (const o of storey.openings) fill(plan, box(bounds(openingOutline(o))), 0);
  for (const { wall, faces: [a, b], walls } of measured.lines) for (const [s, e] of walls) fill(seen, wall === "level" ? [s, a, e, b] : [a, s, b, e], 1);
  let both = 0, either = 0;
  const only = [new Uint8Array(W * H), new Uint8Array(W * H)];
  for (let p = 0; p < plan.length; p++) { if (plan[p] || seen[p]) either++; if (plan[p] && seen[p]) both++; else if (plan[p]) only[0][p] = 1; else if (seen[p]) only[1][p] = 1; }

  // Places where one has a wall and the other none, thicker than the pixel or two that rounding costs.
  const places = [], least = Math.max(4, 45 / perPx), cell = 8;
  only.forEach((mask, which) => {
    const nx = Math.ceil(W / cell), ny = Math.ceil(H / cell), on = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let n = 0; for (let y = j * cell; y < Math.min(H, (j + 1) * cell); y++) for (let x = i * cell; x < Math.min(W, (i + 1) * cell); x++) n += mask[y * W + x]; if (n >= Math.min(cell * cell * 0.45, least * cell * 0.7)) on[j * nx + i] = 1; }
    for (let c0 = 0; c0 < on.length; c0++) {
      if (!on[c0]) continue;
      const stack = [c0], b = [nx, ny, 0, 0];
      let n = 0;
      on[c0] = 0;
      while (stack.length) { const c = stack.pop(), i = c % nx, j = (c - i) / nx; n++; b[0] = Math.min(b[0], i); b[1] = Math.min(b[1], j); b[2] = Math.max(b[2], i + 1); b[3] = Math.max(b[3], j + 1); for (const d of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (on[d]) { on[d] = 0; stack.push(d); } }
      if (n >= 3) places.push({ size: n, text: `${which ? "a wall in the picture, none in the plan" : "a wall in the plan, none in the picture"}: ${b.map((v) => v * cell).join(",")}` });
    }
  });
  places.sort((p, q) => q.size - p.size);

  const holes = storey.openings.filter((o) => !o.inferred).map((o) => ({ o, box: box(bounds(openingOutline(o))) }));
  const over = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > -3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > -3;
  const missing = [], shifted = [];
  const covered = (a, b) => (Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * (Math.min(a[3], b[3]) - Math.max(a[1], b[1])) / ((a[2] - a[0]) * (a[3] - a[1]));
  for (const gap of measured.gaps) if (!holes.some((h) => over(gap.box, h.box) && covered(gap.box, h.box) > 0.3)) missing.push(`${gap.id} (${gap.kind}, ${gap.box.map(Math.round).join(",")}) has no door, opening or window in the plan`);
  for (const h of holes) {
    const level = h.o.start.y === h.o.end.y, ends = level ? [0, 2] : [1, 3];
    const near = measured.gaps.filter((g) => (g.wall === "level") === level && over(g.box, h.box)).map((g) => Math.max(...ends.map((i) => Math.abs(g.box[i] - h.box[i]))) * perPx).sort((a, b) => a - b)[0];
    if (near > 80 && !h.o.inWindow && !measured.gaps.some((g) => covered(h.box, g.box) > 0.9)) shifted.push(`${h.o.room}'s ${h.o.type.toLowerCase()} at ${h.box.map(Math.round).join(",")} is ${Math.round(near)} mm off the gap in the wall`);
  }
  return { agree: either ? both / either : 0, places: places.map(({ text }) => text), missing, shifted, slanted };
}

/** The picture, faded, with the plan over it: walls blue, doors red with their swing, windows green, furniture violet. */
export function overlay(storey, picture, [W, H], toPx, { openingOutline, attachedParts }) {
  const at = (p) => toPx(p.x, p.y).map((v) => v.toFixed(1)).join(",");
  const shape = (points, more) => `<polygon points="${points.map(at).join(" ")}" ${more}/>`;
  const out = [piece(picture, [0, 0, picture.width, picture.height], W, H), `<rect width="${W}" height="${H}" fill="#fff" opacity="0.35"/>`];
  const corners = ([x0, y0, x1, y1]) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  // The holes are cut out of the walls, so that the picture shows through them.
  const holes = storey.openings.map((o) => shape(openingOutline(o), 'fill="#000"')).join("");
  const walls = [
    ...wallBoxes(storey.walls).map((b) => shape(corners(b), 'fill="#fff"')),
    ...storey.walls.filter((w) => !wallBox(w)).map((w) => `<path d="M${at(w.start)}L${at(w.end)}" stroke="#fff" stroke-width="8"/>`),
  ].join("");
  out.push(`<mask id="walls" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${walls}${holes}</mask><rect width="${W}" height="${H}" fill="#0a50ff" opacity="0.55" mask="url(#walls)"/>`);
  for (const f of [...storey.furniture, ...(storey.partitions ?? [])]) for (const part of [f.footprint, ...(f.type && f.nightstands ? attachedParts(f) : [])]) out.push(shape(part, 'fill="#8b2fc9" fill-opacity="0.10" stroke="#8b2fc9" stroke-width="2.5"'));
  for (const s of storey.stairs) out.push(shape(corners([s.bounds.minX, s.bounds.minY, s.bounds.maxX, s.bounds.maxY]), 'fill="none" stroke="#c06a00" stroke-width="2" stroke-dasharray="8 5"'));
  for (const t of storey.terraces) for (const polygon of t.outline?.polygons ?? []) out.push(shape(polygon, 'fill="none" stroke="#c06a00" stroke-width="2.5"'));
  for (const o of storey.openings) {
    if (o.inferred) continue;
    const window = o.type === "WINDOW";
    out.push(shape(openingOutline(o), `fill="none" stroke="${window ? "#00913f" : "#e0003c"}" stroke-width="2.5"`));
    if (o.type !== "DOOR" || o.slide) continue;
    const level = o.start.y === o.end.y, high = ["TOP", "RIGHT"].includes(o.side), out1 = o.swing === "OUTWARD";
    const side = (high ? -1 : 1) * (out1 ? -1 : 1), [x0, y0, x1, y1] = bounds(openingOutline(o));
    const face = level ? (side > 0 ? y1 : y0) : side > 0 ? x1 : x0, [lo, hi] = level ? [x0, x1] : [y0, y1];
    const leaves = o.leaves === 2 ? [[lo, 1, (hi - lo) / 2], [hi, -1, (hi - lo) / 2]] : [(o.hinge === "RIGHT") !== ["TOP", "LEFT"].includes(o.side) ? [lo, 1, hi - lo] : [hi, -1, hi - lo]];
    for (const [hinge, way, r] of leaves) {
      const p = (along, off) => (level ? { x: along, y: face + side * off } : { x: face + side * off, y: along });
      const arc = Array.from({ length: 13 }, (_, i) => p(hinge + way * r * Math.sin((i * Math.PI) / 24), r * Math.cos((i * Math.PI) / 24)));
      out.push(`<polyline points="${[p(hinge, 0), ...arc].map(at).join(" ")}" fill="none" stroke="#e0003c" stroke-width="2.5"/>`);
    }
  }
  const size = Math.round(Math.min(W, H) / 75);
  for (const r of [...storey.rooms, ...storey.stairs]) { const [x, y] = toPx((r.bounds.minX + r.bounds.maxX) / 2, (r.bounds.minY + r.bounds.maxY) / 2); out.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#0a2a80" stroke="#fff" stroke-width="3" paint-order="stroke">${escape(r.name)}</text>`); }
  return draw(W, H, out.join(""));
}

const COLOURS = { door: "#e0003c", window: "#00913f", opening: "#c06a00" };

/** What was measured, drawn over the picture: walls, each gap with its number and what it seems to be, each room with its number. */
export function annotate(measured, picture) {
  const { width: W, height: H } = measured, size = Math.round(Math.min(W, H) / 70), out = [piece(picture, [0, 0, picture.width, picture.height], W, H), `<rect width="${W}" height="${H}" fill="#fff" opacity="0.35"/>`];
  const rect = ([x0, y0, x1, y1], more) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" ${more}/>`;
  for (const { wall, faces: [a, b], walls } of measured.lines) for (const [s, e] of walls) out.push(rect(wall === "level" ? [s, a, e, b] : [a, s, b, e], 'fill="#0a50ff" fill-opacity="0.5"'));
  const label = (x, y, text, colour, k = 1) => `<text x="${x}" y="${y}" font-size="${size * k}" font-weight="bold" text-anchor="middle" fill="${colour}" stroke="#fff" stroke-width="4" paint-order="stroke">${text}</text>`;
  for (const g of measured.gaps) {
    out.push(rect(g.box, `fill="${COLOURS[g.kind]}" fill-opacity="0.25" stroke="${COLOURS[g.kind]}" stroke-width="2.5"`));
    if (g.kind === "door" && g.hinge_side) {
      const [x0, y0, x1, y1] = g.box, level = g.wall === "level", up = g.into === g.between[0], r = level ? x1 - x0 : y1 - y0;
      const x = level ? (g.hinge_side === "left" ? x0 : x1) : up ? x0 : x1, y = level ? (up ? y0 : y1) : g.hinge_side === "top" ? y0 : y1;
      out.push(`<path d="M${x} ${y}${level ? `V${y + (up ? -r : r)}` : `H${x + (up ? -r : r)}`}" stroke="${COLOURS.door}" stroke-width="4"/>`);
    }
    out.push(label((g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2 + size * 0.35, g.id, COLOURS[g.kind]));
  }
  for (const m of measured.missing) if (!m.closed) out.push(rect(m.box, 'fill="none" stroke="#888" stroke-width="2" stroke-dasharray="6 5"'), label((m.box[0] + m.box[2]) / 2, (m.box[1] + m.box[3]) / 2 + size * 0.35, m.id, "#666"));
  for (const r of measured.rooms) out.push(label((r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, r.id, "#0a2a80", 1.8));
  return draw(W, H, out.join(""));
}
