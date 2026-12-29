// Pictures of floor plans whose plan is known, to test skills/trace-floor-plan with: a plan drawn by PlanDL, or by the plain
// draughtsman below in another style, and then spoilt (scaled, blurred, turned grey, saved as a poor JPEG).
import { readFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { resolveSource, storeyPlan } from "@plandl/core";
import { renderSvg } from "@plandl/svg";
import { Resvg } from "@resvg/resvg-js";

/** Each kind of picture: how it is drawn, and what is done to it. */
export const VARIANTS = {
  "as drawn": {},
  "800 px wide": { width: 800 },
  "2600 px wide": { width: 2600 },
  "no labels": { labels: false },
  "with dimensions": { grid: true },
  "black walls": { wall: "#000" },
  "grey walls": { wall: "#8a8a8a" },
  "pale grey walls": { wall: "#b0b0b0", mono: true },
  "no colours": { mono: true },
  "slight blur": { blur: 2 },
  "noise": { noise: 40 },
  "poor JPEG": { jpeg: 30 },
  "800 px JPEG": { width: 800, jpeg: 45 },
  "blur, grey, small": { width: 1000, wall: "#8a8a8a", mono: true, blur: 1, noise: 16 },
  "thin walls": { thickness: { inner_thickness: 80, bearing_thickness: 100, outer_thickness: 120 } },
  "draughtsman": { style: "plain" },
  "draughtsman, thin": { style: "plain", thickness: { inner_thickness: 80, bearing_thickness: 100, outer_thickness: 120 } },
  "draughtsman, grey": { style: "plain", wall: "#999", blur: 1, noise: 16 }
};

const box = (points) => { const xs = points.map((p) => p.x), ys = points.map((p) => p.y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

/** The box a wall fills, in millimetres. "interiorSide" is told from its start to its end: LEFT of a wall that runs right is above it. */
export function wallBox(w, reach = 0) {
  const [x0, y0, x1, y1] = box([w.start, w.end]), level = y0 === y1;
  const forward = level ? w.end.x > w.start.x : w.end.y > w.start.y;
  const inner = !w.interiorSide || w.inside === undefined ? 0 : ((w.interiorSide === "LEFT") === forward ? 1 : -1) * (level ? 1 : -1);
  const [low, high] = inner === 0 ? [w.thickness / 2, w.thickness / 2] : inner > 0 ? [w.outside, w.inside] : [w.inside, w.outside];
  return level ? [x0 - reach, y0 - low, x1 + reach, y0 + high] : [x0 - low, y0 - reach, x0 + high, y1 + reach];
}

/** The storeys of a resolved plan, or the plan itself, each with its name. */
export const storeysOf = (plan) => (plan.storeys?.length ? plan.storeys.map(({ name }) => ({ ...storeyPlan(plan, name), name, defaults: plan.defaults })) : [plan]);

/** What a trace of one storey should find, in millimetres, y up. */
export function truthOf(storey) {
  const spaces = [...storey.rooms, ...storey.stairs, ...storey.voids];
  const rooms = new Map();
  for (const space of spaces) { const name = space.compound ?? space.name; if (!rooms.has(name)) rooms.set(name, []); rooms.get(name).push(space.bounds); }
  // A door in an inner wall is listed for both rooms: once is enough. A window with a door in it is seen as the door.
  const holding = new Set(storey.openings.map((o) => o.inWindow));
  const openings = storey.openings.filter((o) => !o.inferred).map((o) => {
    const level = o.start.y === o.end.y, { inside, outside } = o.faces ?? { inside: o.wallThickness / 2, outside: o.wallThickness / 2 };
    const up = { TOP: 1, BOTTOM: -1, RIGHT: 1, LEFT: -1 }[o.side] ?? 1;
    const across = up > 0 ? [-inside, outside] : [-outside, inside];
    const b = box([o.start, o.end]);
    const connection = o.type === "WINDOW" ? undefined : storey.connections.find((c) => c.location?.line === o.location?.line && c.type === o.type);
    return { kind: o.type.toLowerCase(), holdsDoor: o.type === "WINDOW" && holding.has(o.location?.line), sliding: Boolean(o.slide), leaves: o.leaves, box: level ? [b[0], b[1] + across[0], b[2], b[1] + across[1]] : [b[0] + across[0], b[1], b[0] + across[1], b[3]], level, into: connection?.swingsInto, raw: o };
  });
  // An opening as wide as the side it is in leaves nothing to see: its two spaces are one to the eye.
  const sideOf = (b, o) => (o.level ? { TOP: b.maxY, BOTTOM: b.minY } : { RIGHT: b.maxX, LEFT: b.minX });
  const joined = [];
  const seen = openings.filter((o) => {
    if (o.kind !== "opening") return true;
    const line = o.level ? o.raw.start.y : o.raw.start.x, [lo, hi] = o.level ? [o.box[0], o.box[2]] : [o.box[1], o.box[3]];
    const whole = spaces.some((s) => Object.values(sideOf(s.bounds, o)).includes(line) && lo - (o.level ? s.bounds.minX : s.bounds.minY) < 95 && (o.level ? s.bounds.maxX : s.bounds.maxY) - hi < 95 && lo < (o.level ? s.bounds.maxX : s.bounds.maxY) && hi > (o.level ? s.bounds.minX : s.bounds.minY));
    if (whole) joined.push(o.raw.between ?? [o.raw.room, spaces.find((s) => s.name !== o.raw.room && Object.values(sideOf(s.bounds, o)).includes(line) && lo < (o.level ? s.bounds.maxX : s.bounds.maxY) && hi > (o.level ? s.bounds.minX : s.bounds.minY))?.name]);
    return !whole;
  });
  const compound = (name) => { const space = spaces.find((s) => s.name === name); return space?.compound ?? name; };
  for (const pair of joined) {
    const [a, b] = pair.map(compound).map((name) => [...rooms.keys()].find((key) => key.split(" + ").includes(name)));
    if (!a || !b || a === b) continue;
    rooms.set(`${a} + ${b}`, [...rooms.get(a), ...rooms.get(b)]);
    rooms.delete(a); rooms.delete(b);
  }
  return { rooms, openings: seen, gone: openings.filter((o) => !seen.includes(o)), walls: storey.walls };
}

const COLOUR = { "#2d3748": "wall", "#4a5568": "wall" };

/** PlanDL's own drawing of a storey, changed as the variant says. */
function plandlSvg(plan, name, variant) {
  let svg = renderSvg(plan, { storey: name, labels: variant.labels !== false, grid: variant.grid });
  if (variant.wall) svg = svg.replace(/fill="(#[0-9a-f]{6})" stroke="none"/g, (whole, colour) => (COLOUR[colour] ? `fill="${variant.wall}" stroke="none"` : whole));
  return svg;
}

/** Another draughtsman's drawing: black on white, walls filled, windows three lines, doors a line and a whole arc, furniture outlined. */
function plainSvg(storey, variant) {
  const { openings } = truthOf(storey);
  const b = storey.grid.outerBounds, pad = 1500, W = b.maxX - b.minX + 2 * pad, H = b.maxY - b.minY + 2 * pad;
  const X = (x) => x - b.minX + pad, Y = (y) => b.maxY + pad - y;
  const line = 22, out = [];
  const rect = ([x0, y0, x1, y1], more) => `<rect x="${X(x0)}" y="${Y(y1)}" width="${x1 - x0}" height="${y1 - y0}" ${more}/>`;
  for (const f of storey.furniture) out.push(`<polygon points="${f.footprint.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}" fill="none" stroke="#000" stroke-width="${line * 0.7}"/>`);
  for (const w of storey.walls) {
    out.push(rect(wallBox(w, w.type === "OUTER" ? 50 : w.thickness / 2), `fill="${variant.wall ?? "#000"}"`));
  }
  // The outer corners.
  for (const x of [b.minX, b.maxX]) for (const y of [b.minY, b.maxY]) { const o = storey.defaults.outerThickness, i = [x === b.minX ? x : x - o, y === b.minY ? y : y - o]; if (storey.walls.some((w) => w.type === "OUTER" && [w.start, w.end].some((p) => Math.abs(p.x - x) < o && Math.abs(p.y - y) < o))) out.push(rect([i[0], i[1], i[0] + o, i[1] + o], `fill="${variant.wall ?? "#000"}"`)); }
  for (const o of openings) {
    out.push(rect(o.box, `fill="#fff"`));
    const [x0, y0, x1, y1] = o.box;
    const stroke = `stroke="#000" stroke-width="${line}" fill="none"`;
    if (o.kind === "window") for (const t of [0, 0.5, 1]) out.push(o.level ? `<path d="M${X(x0)} ${Y(y0 + (y1 - y0) * t)}H${X(x1)}" ${stroke}/>` : `<path d="M${X(x0 + (x1 - x0) * t)} ${Y(y0)}V${Y(y1)}" ${stroke}/>`);
    if (o.kind !== "door" || o.sliding) continue;
    const s = swingOf(storey, o);
    for (const { hinge, way, r } of s.leaves) {
      const p = (along, off) => (o.level ? [X(along), Y(s.face + s.side * off)] : [X(s.face + s.side * off), Y(along)]);
      const [ax, ay] = p(hinge, 0), [bx, by] = p(hinge, r), [cx, cy] = p(hinge + way * r, 0);
      const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      out.push(`<path d="M${ax} ${ay}L${bx} ${by}A${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${cx} ${cy}" ${stroke}/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#fff"/>${out.join("")}</svg>`;
}

/** Where a hinged door's leaves hang: the side of the wall (1 the higher), and each leaf's hinge along the wall. */
export function swingOf(storey, o) {
  const { raw } = o, high = { TOP: true, RIGHT: true }[raw.side] ?? false;
  const inward = raw.swing !== "OUTWARD";
  const side = (high ? -1 : 1) * (inward ? 1 : -1);
  const [lo, hi] = o.level ? [o.box[0], o.box[2]] : [o.box[1], o.box[3]];
  const face = o.level ? (side > 0 ? o.box[3] : o.box[1]) : side > 0 ? o.box[2] : o.box[0];
  if (raw.leaves === 2) return { side, face, pair: true, leaves: [{ hinge: lo, way: 1, r: (hi - lo) / 2 }, { hinge: hi, way: -1, r: (hi - lo) / 2 }] };
  // "left" as seen from inside the room: on the top wall that is the low x end, on the bottom one the high.
  const leftIsLow = { TOP: true, BOTTOM: false, LEFT: true, RIGHT: false }[raw.side];
  const low = (raw.hinge === "RIGHT") !== leftIsLow;
  return { side, face, low, leaves: [{ hinge: low ? lo : hi, way: low ? 1 : -1, r: hi - lo }] };
}

/** A picture of a storey of a plan. Returns its PNG and `px`, which turns the plan's millimetres into the picture's pixels. */
export function pictureOf(file, storeyIndex, variant) {
  let source = readFileSync(file, "utf8");
  if (variant.thickness) {
    const json = JSON.parse(source);
    for (const [key, plan] of Object.entries(json)) if (key.startsWith("plan:")) plan.default = { ...plan.default, ...variant.thickness };
    source = JSON.stringify(json);
  }
  const { plan } = resolveSource(source);
  const errors = plan.diagnostics.filter((d) => d.severity === "error");
  if (errors.length) return undefined;
  const storey = storeysOf(plan)[storeyIndex];
  const plain = variant.style === "plain";
  const svg = plain ? plainSvg(storey, variant) : plandlSvg(plan, plan.storeys?.length ? storey.name : undefined, variant);
  const [, vw, vh] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
  // A room's floor is the first polygon drawn: it says where the plan's millimetres are on the sheet.
  let shift;
  if (plain) shift = [1500 - storey.grid.outerBounds.minX, storey.grid.outerBounds.maxY + 1500];
  else {
    const points = /<polygon points="([^"]+)"/.exec(svg)[1].trim().split(/\s+/).map((p) => p.split(",").map(Number));
    const room = [...storey.rooms, ...storey.stairs][0].bounds;
    const turn = /class="plandl-storey"[^>]*translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(svg) ?? [0, 0, 0];
    shift = [Math.min(...points.map((p) => p[0])) + Number(turn[1]) - room.minX, Math.max(...points.map((p) => p[1])) + Number(turn[2]) + room.minY];
  }
  const width = variant.width ?? 1600, k = width / vw;
  let image = new Resvg(svg, { fitTo: { mode: "width", value: width }, background: "#fff", font: { loadSystemFonts: true } }).render();
  const W = image.width, H = image.height, pixels = Uint8Array.from(image.pixels);
  if (variant.mono) for (let i = 0; i < pixels.length; i += 4) pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
  for (let pass = 0; pass < (variant.blur ?? 0); pass++) blur(pixels, W, H);
  if (variant.noise) { let seed = 7; for (let i = 0; i < pixels.length; i += 4) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const d = ((seed >> 8) % variant.noise) - variant.noise / 2; for (let c = 0; c < 3; c++) pixels[i + c] = Math.max(0, Math.min(255, pixels[i + c] + d)); } }
  if (variant.jpeg) jpeg(pixels, W, H, variant.jpeg);
  return { width: W, height: H, pixels, mmPerPx: 1 / k, truth: truthOf(storey), storey, px: (x, y) => [(x + shift[0]) * k, (shift[1] - y) * k] };
}

/** The picture as a JPEG would give it back: whole blocks of eight, their fine detail rounded away as at this quality. */
function jpeg(pixels, W, H, quality) {
  const table = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  const k = (quality < 50 ? 5000 / quality : 200 - 2 * quality) / 100, step = table.map((v) => Math.max(1, Math.round(v * k)));
  const cos = Array.from({ length: 64 }, (_, i) => Math.cos(((2 * (i % 8) + 1) * (i >> 3) * Math.PI) / 16) * (i < 8 ? Math.SQRT1_2 : 1) / 2);
  const a = new Float64Array(64), b = new Float64Array(64);
  for (let c = 0; c < 3; c++) for (let y0 = 0; y0 < H; y0 += 8) for (let x0 = 0; x0 < W; x0 += 8) {
    const at = (i) => (Math.min(H - 1, y0 + (i >> 3)) * W + Math.min(W - 1, x0 + (i & 7))) * 4 + c;
    for (let i = 0; i < 64; i++) a[i] = pixels[at(i)] - 128;
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let sum = 0; for (let i = 0; i < 8; i++) sum += a[v * 8 + i] * cos[u * 8 + i]; b[v * 8 + u] = sum; }
    for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { let sum = 0; for (let i = 0; i < 8; i++) sum += b[i * 8 + u] * cos[v * 8 + i]; const q = step[v * 8 + u]; a[v * 8 + u] = Math.round(sum / q) * q; }
    for (let v = 0; v < 8; v++) for (let i = 0; i < 8; i++) { let sum = 0; for (let u = 0; u < 8; u++) sum += a[v * 8 + u] * cos[u * 8 + i]; b[v * 8 + i] = sum; }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { if (y0 + j >= H || x0 + i >= W) continue; let sum = 0; for (let v = 0; v < 8; v++) sum += b[v * 8 + i] * cos[v * 8 + j]; pixels[((y0 + j) * W + x0 + i) * 4 + c] = Math.max(0, Math.min(255, Math.round(sum + 128))); }
  }
}

function blur(pixels, W, H) {
  const from = Uint8Array.from(pixels);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += from[((y + dy) * W + x + dx) * 4 + c];
    pixels[(y * W + x) * 4 + c] = Math.round(sum / 9);
  }
}

/** The picture as a PNG file's bytes. */
export function pngOf({ width: W, height: H, pixels: rgba }) {
  const rows = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) rows[y * (1 + W * 3) + 1 + x * 3 + c] = rgba[(y * W + x) * 4 + c];
  const chunk = (type, data) => { const head = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(head.length + 8); out.writeUInt32BE(data.length, 0); head.copy(out, 4); out.writeUInt32BE(crc32(head), head.length + 4); return out; };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(W, 0); header.writeUInt32BE(H, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
